// Run: npx hardhat node   (in another terminal)   then   npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const { ethers } = require("ethers");
const artifact = require("../artifacts/GrillzvMarkets.json");

const RPC = process.env.RPC_URL || "http://127.0.0.1:8545";
const provider = new ethers.JsonRpcProvider(RPC, undefined, { cacheTimeout: -1 });
const E = ethers.parseEther;
const YES = 1, NO = 2, INVALID = 3;

let signers, owner;
async function deploy() {
  const f = new ethers.ContractFactory(artifact.abi, artifact.bytecode, owner);
  const c = await f.deploy([], [], [], []);
  await c.waitForDeployment();
  return c;
}
async function now() { return (await provider.getBlock("latest")).timestamp; }
async function warp(sec) { await provider.send("evm_increaseTime", [sec]); await provider.send("evm_mine", []); }
async function mk(c, from, liq = "1", dur = 3600) {
  const tx = await c.connect(from).createMarket("Will it rain tomorrow in Paris?", "rules", "Weather", "", (await now()) + dur, { value: E(liq) });
  await tx.wait();
  return (await c.marketCount()) - 1n;
}
// Contract balance must always equal collateral of every market + unpaid fees.
async function assertSolvent(c, creators) {
  const n = await c.marketCount();
  let owed = await c.protocolFees();
  for (let i = 0n; i < n; i++) owed += (await c.getMarket(i)).collateral;
  for (const a of creators) owed += await c.creatorFees(a);
  assert.equal(await provider.getBalance(c.target), owed);
}
async function reverts(p, name) {
  try { await (await p).wait?.(); } catch (e) {
    if (name) assert.ok(String(e.message + (e.revert?.name || "") + JSON.stringify(e.info || {}) + (e.data || "")).includes(name) || e.revert?.name === name || (e.data && c_iface.parseError(e.data)?.name === name), `expected ${name}, got ${e.message}`);
    return;
  }
  assert.fail("expected revert " + (name || ""));
}
const c_iface = new ethers.Interface(artifact.abi);

test.before(async () => {
  signers = await Promise.all([0, 1, 2, 3, 4, 5].map((i) => provider.getSigner(i)));
  owner = signers[0];
});

test("create → buy → sell → resolve → claim", async () => {
  const c = await deploy();
  const [, creator, alice, bob] = signers;
  const id = await mk(c, creator, "1");
  let m = await c.getMarket(id);
  assert.equal(m.priceYes, E("0.5"));

  const [q] = await c.quoteBuy(id, true, E("0.5"));
  await (await c.connect(alice).buy(id, true, q, "", { value: E("0.5") })).wait();
  assert.equal(await c.yesBalance(id, alice.address), q);
  m = await c.getMarket(id);
  assert.ok(m.priceYes > E("0.5"), "YES price moves up");
  assert.ok(q > E("0.5") && q < E("1"), "shares between stake and 2x stake");

  await (await c.connect(bob).buy(id, false, 0, "No chance, look at the forecast", { value: E("0.2") })).wait();
  const takes = await c.getTakes(id, 0, 10);
  assert.equal(takes.length, 1);
  assert.equal(takes[0].text, "No chance, look at the forecast");
  assert.equal(takes[0].author, bob.address);
  assert.equal(takes[0].eth, E("0.2"));
  await reverts(c.connect(bob).buy(id, false, 0, "x".repeat(141), { value: E("0.2") }), "BadParams");
  const feed = await c.getRecentTrades(10);
  assert.equal(feed.length, 2);
  assert.equal(feed[0].trade.trader, bob.address); // newest first
  assert.equal(feed[1].trade.trader, alice.address);
  const mv = await c.getMarket(id);
  assert.equal(mv.traders, 2n);
  assert.equal(mv.takeCount, 1n);
  const [addrs, data] = await c.getAccounts(0, 10);
  assert.deepEqual([...addrs], [creator.address, alice.address, bob.address]);
  assert.equal(data[0].marketsCreated, 1n);
  assert.equal(data[0].creatorVolume, E("0.7"));
  assert.equal(data[1].volume, E("0.5"));
  const sum = await c.summary();
  assert.equal(sum.totalTrades_, 2n);
  assert.equal(sum.accountCount_, 3n);
  await assertSolvent(c, [creator.address]);

  // round trip costs fees + never profits
  const half = q / 2n;
  const [ethOut] = await c.quoteSell(id, true, half);
  const before = await provider.getBalance(alice.address);
  const r = await (await c.connect(alice).sell(id, true, half, ethOut)).wait();
  const after = await provider.getBalance(alice.address);
  assert.equal(after - before + r.gasUsed * r.gasPrice, ethOut);
  await assertSolvent(c, [creator.address]);

  await reverts(c.connect(alice).claim(id), "MarketNotResolved");
  await reverts(c.connect(alice).resolve(id, YES), "NotOwner");
  await (await c.resolve(id, YES)).wait();
  await reverts(c.resolve(id, NO), "AlreadyResolved");
  await reverts(c.connect(alice).buy(id, true, 0, "", { value: 1000n }), "MarketClosed");

  const owedAlice = await c.claimable(id, alice.address);
  assert.equal(owedAlice, q - half);
  await (await c.connect(alice).claim(id)).wait();
  await reverts(c.connect(alice).claim(id), "NothingToClaim");
  await reverts(c.connect(bob).claim(id), "NothingToClaim"); // bob held NO
  await (await c.connect(creator).claim(id)).wait(); // liquidity back
  m = await c.getMarket(id);
  assert.equal(m.collateral, 0n, "everything paid out exactly");
  await (await c.connect(creator).withdrawCreatorFees()).wait();
  await (await c.withdrawProtocolFees(owner.address)).wait();
  assert.equal(await provider.getBalance(c.target), 0n);
});

test("slippage, closing time, expiry, admin", async () => {
  const c = await deploy();
  const [, creator, alice] = signers;
  await reverts(c.connect(creator).createMarket("short", "", "", "", (await now()) + 100, { value: E("1") }), "BadParams");
  await reverts(c.connect(creator).createMarket("Long enough question?", "", "", "", (await now()) + 100, { value: 1n }), "BadParams");
  await reverts(c.connect(creator).createMarket("Long enough question?", "", "", "", 1, { value: E("1") }), "BadParams");
  const id = await mk(c, creator, "1", 1000);
  const [q] = await c.quoteBuy(id, true, E("0.1"));
  await reverts(c.connect(alice).buy(id, true, q + 1n, "", { value: E("0.1") }), "Slippage");
  await (await c.connect(alice).buy(id, true, q, "", { value: E("0.1") })).wait();
  await reverts(c.connect(alice).sell(id, true, q + 1n, 0), "InsufficientShares");
  await reverts(c.connect(alice).sell(id, false, 1n, 0), "InsufficientShares");
  await reverts(c.resolve(id, 0), "BadOutcome");
  await reverts(c.resolve(99, YES), "NoSuchMarket");
  await warp(1001);
  await reverts(c.connect(alice).buy(id, true, 0, "", { value: E("0.1") }), "MarketClosed");
  await reverts(c.connect(alice).sell(id, true, q, 0), "MarketClosed");
  await reverts(c.connect(alice).resolveExpired(id), "TooEarly");
  await warp(30 * 86400);
  await (await c.connect(alice).resolveExpired(id)).wait();
  assert.equal((await c.getMarket(id)).outcome, BigInt(INVALID));
  await (await c.connect(alice).claim(id)).wait();
  await (await c.connect(creator).claim(id)).wait();
  assert.ok((await c.getMarket(id)).collateral <= 2n, "only rounding dust left");

  await reverts(c.connect(alice).setFees(0, 0), "NotOwner");
  await reverts(c.setFees(501, 0), "BadParams");
  await (await c.setFees(0, 0)).wait();
  const id2 = await mk(c, creator, "1");
  const [q2, fee2] = await c.quoteBuy(id2, false, E("1"));
  assert.equal(fee2, 0n);
  assert.equal(q2, E("1.5")); // x*y=k: 1 + 1 - (1*1)/2
  await (await c.transferOwnership(alice.address)).wait();
  await (await c.connect(alice).acceptOwnership()).wait();
  assert.equal(await c.owner(), alice.address);
});

test("batch creation splits liquidity evenly", async () => {
  const c = await deploy();
  const creator = signers[1];
  const close = (await now()) + 3600;
  const qs = ["First default question?", "Second default question?", "Third default question?"];
  await (await c.connect(creator).createMarkets(qs, ["r1", "r2", "r3"], ["Crypto", "Tech", "World"], [close, close, close], { value: E("0.3") })).wait();
  assert.equal(await c.marketCount(), 3n);
  const m = await c.getMarket(1);
  assert.equal(m.question, qs[1]);
  assert.equal(m.liquidity, E("0.1"));
  assert.equal(m.creator, creator.address);
  await reverts(c.connect(creator).createMarkets(qs, ["r1", "r2"], ["a", "b", "c"], [close, close, close], { value: E("0.3") }), "BadParams");
  await reverts(c.connect(creator).createMarkets(qs, ["", "", ""], ["", "", ""], [close, close, close], { value: 1000n }), "BadParams");
  await assertSolvent(c, [creator.address]);
});

test("constructor can open the first markets in the deployment transaction", async () => {
  const f = new ethers.ContractFactory(artifact.abi, artifact.bytecode, owner);
  const close = (await now()) + 3600;
  const c = await f.deploy(["Launch question number one?", "Launch question number two?"], ["r1", "r2"], ["Crypto", "World"], [close, close], { value: E("0.02") });
  await c.waitForDeployment();
  assert.equal(await c.marketCount(), 2n);
  const m = await c.getMarket(1);
  assert.equal(m.creator, owner.address);
  assert.equal(m.liquidity, E("0.01"));
  assert.equal(m.priceYes, E("0.5"));
  await (await c.connect(signers[2]).buy(1, true, 0, "", { value: E("0.01") })).wait();
  await assertSolvent(c, [owner.address]);
  assert.equal(await c.owner(), owner.address);
});

test("fuzz: solvency holds through random trading, every outcome pays out", async () => {
  let seed = 12345;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (const outcome of [YES, NO, INVALID]) {
    const c = await deploy();
    const creator = signers[1];
    const traders = signers.slice(2);
    const id = await mk(c, creator, ["0.001", "0.37", "5"][outcome - 1]);
    for (let i = 0; i < 60; i++) {
      const t = traders[rnd(traders.length)];
      const isYes = rnd(2) === 0;
      const bal = isYes ? await c.yesBalance(id, t.address) : await c.noBalance(id, t.address);
      if (rnd(3) === 0 && bal > 0n) {
        const amt = rnd(4) === 0 ? bal : (bal * BigInt(1 + rnd(99))) / 100n;
        const [out] = await c.quoteSell(id, isYes, amt);
        if (out > 0n) await (await c.connect(t).sell(id, isYes, amt, out)).wait();
      } else {
        const v = BigInt(1 + rnd(1000)) * 10n ** BigInt(6 + rnd(11));
        const [out] = await c.quoteBuy(id, isYes, v);
        if (out > 0n) await (await c.connect(t).buy(id, isYes, out, "", { value: v })).wait();
      }
      if (i % 10 === 0) await assertSolvent(c, [creator.address]);
      const m = await c.getMarket(id);
      assert.ok(m.poolYes > 0n && m.poolNo > 0n);
    }
    await assertSolvent(c, [creator.address]);
    await (await c.resolve(id, outcome)).wait();
    for (const a of [creator, ...traders]) {
      if ((await c.claimable(id, a.address)) > 0n) await (await c.connect(a).claim(id)).wait();
    }
    const m = await c.getMarket(id);
    assert.ok(m.collateral <= BigInt(traders.length + 1), `dust only, got ${m.collateral}`);
    await assertSolvent(c, [creator.address]);
    if ((await c.creatorFees(creator.address)) > 0n) await (await c.connect(creator).withdrawCreatorFees()).wait();
    if ((await c.protocolFees()) > 0n) await (await c.withdrawProtocolFees(owner.address)).wait();
    assert.equal(await provider.getBalance(c.target), m.collateral);
  }
});
