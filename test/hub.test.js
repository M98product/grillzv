// Run: npx hardhat node   (in another terminal)   then   npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const { ethers } = require("ethers");
const M = require("../artifacts/CallitMarkets.json");
const H = require("../artifacts/CallitHub.json");

const provider = new ethers.JsonRpcProvider(process.env.RPC_URL || "http://127.0.0.1:8545", undefined, { cacheTimeout: -1 });
const E = ethers.parseEther;
const iface = new ethers.Interface([...M.abi, ...H.abi].filter((x) => x.type === "error"));
let s;
async function reverts(p, name) {
  try { await (await p).wait?.(); } catch (e) {
    const got = e.revert?.name || (e.data && iface.parseError(e.data)?.name) || e.message;
    assert.ok(String(got).includes(name), `expected ${name}, got ${got}`);
    return;
  }
  assert.fail("expected revert " + name);
}
async function setup() {
  const m = await (await new ethers.ContractFactory(M.abi, M.bytecode, s[0]).deploy([], [], [], [])).waitForDeployment();
  const h = await (await new ethers.ContractFactory(H.abi, H.bytecode, s[0]).deploy(await m.getAddress(), E("0.1"))).waitForDeployment();
  const now = (await provider.getBlock("latest")).timestamp;
  await (await m.connect(s[1]).createMarket("Hub test market number one?", "", "Crypto", "", now + 86400 * 5, { value: E("0.01") })).wait();
  return { m, h };
}
test.before(async () => { s = await Promise.all([0, 1, 2, 3, 4].map((i) => provider.getSigner(i))); });

test("names: rules, uniqueness, rename frees the old one", async () => {
  const { h } = await setup();
  await reverts(h.connect(s[1]).setName("ab", ethers.ZeroAddress), "BadName");
  await reverts(h.connect(s[1]).setName("Bob", ethers.ZeroAddress), "BadName");
  await reverts(h.connect(s[1]).setName("bob-x", ethers.ZeroAddress), "BadName");
  await (await h.connect(s[1]).setName("robin_1", ethers.ZeroAddress)).wait();
  assert.equal(await h.addressOf("ROBIN_1"), s[1].address);
  await reverts(h.connect(s[2]).setName("robin_1", ethers.ZeroAddress), "NameTaken");
  await (await h.connect(s[1]).setName("sherwood", ethers.ZeroAddress)).wait();
  assert.equal(await h.addressOf("robin_1"), ethers.ZeroAddress);
  await (await h.connect(s[2]).setName("robin_1", ethers.ZeroAddress)).wait();
  assert.equal(await h.nameOf(s[2].address), "robin_1");
});

test("referrals bind once, no self or loops, count toward XP", async () => {
  const { h } = await setup();
  await (await h.connect(s[2]).setName("bob", s[1].address)).wait();
  await (await h.connect(s[2]).setReferrer(s[3].address)).wait(); // ignored: already bound
  await (await h.connect(s[1]).setReferrer(s[2].address)).wait(); // ignored: loop
  await (await h.connect(s[3]).setReferrer(s[3].address)).wait(); // ignored: self
  const p2 = await h.profileOf(s[2].address);
  assert.equal(p2.referrer, s[1].address);
  const p1 = await h.profileOf(s[1].address);
  assert.equal(p1.referrer, ethers.ZeroAddress);
  assert.equal(p1.referrals, 1n);
  // s1 opened 1 market (100) + 1 referral (150) = 250 XP → level 2
  assert.equal(p1.xp, 250n);
  assert.equal(p1.level, 2n);
});

test("Callit Paid: price, discount by level, referrer cut, stacking, refund, withdrawals", async () => {
  const { m, h } = await setup();
  await reverts(h.connect(s[2]).buyPaid(5, ethers.ZeroAddress, { value: E("0.1") }), "NoSuchMarket");
  await reverts(h.connect(s[2]).buyPaid(0, ethers.ZeroAddress, { value: E("0.09") }), "Underpaid");
  // s2 is level 1 → full price; referred by s1 (level 2 after the referral → 12%)
  const before = await provider.getBalance(s[2].address);
  const r = await (await h.connect(s[2]).buyPaid(0, s[1].address, { value: E("0.15") })).wait();
  const spent = before - (await provider.getBalance(s[2].address)) - r.gasUsed * r.gasPrice;
  assert.equal(spent, E("0.1"), "excess refunded");
  const p1 = await h.profileOf(s[1].address);
  assert.equal(p1.refBalance, E("0.012"));
  assert.equal(await h.revenue(), E("0.088"));
  const u1 = await h.paidUntil(0);
  const [ids] = await h.activePaid(50);
  assert.deepEqual([...ids], [0n]);
  // second purchase stacks 24h on top
  await (await h.connect(s[2]).buyPaid(0, ethers.ZeroAddress, { value: E("0.1") })).wait();
  assert.equal(await h.paidUntil(0), u1 + 86400n);
  // s1 has level 2 → 2% off
  assert.equal(await h.priceFor(s[1].address), E("0.098"));
  // withdrawals
  await reverts(h.connect(s[3]).withdrawReferral(), "NothingToWithdraw");
  await (await h.connect(s[1]).withdrawReferral()).wait();
  await reverts(h.connect(s[1]).withdrawRevenue(s[1].address), "NotOwner");
  await (await h.withdrawRevenue(s[0].address)).wait();
  assert.equal(await provider.getBalance(await h.getAddress()), 0n);
  // expiry
  await provider.send("evm_increaseTime", [3 * 86400]); await provider.send("evm_mine", []);
  const [ids2] = await h.activePaid(50);
  assert.equal(ids2.length, 0);
  // XP counts Paid purchases (300 each) and trading on the markets contract
  await (await m.connect(s[2]).buy(0, true, 0, "", { value: E("0.05") })).wait();
  const p2 = await h.profileOf(s[2].address);
  assert.equal(p2.xp, 600n + 10n + 5n); // 2 paid + 1 trade + 0.05 ETH traded
  assert.equal(p2.level, 3n);
});

test("admin: price and duration", async () => {
  const { h } = await setup();
  await reverts(h.connect(s[1]).setPrice(E("1"), 3600), "NotOwner");
  await reverts(h.setPrice(0, 3600), "BadParams");
  await (await h.setPrice(E("0.2"), 7 * 86400)).wait();
  assert.equal(await h.paidPrice(), E("0.2"));
  assert.equal(await h.paidDuration(), 604800n);
});
