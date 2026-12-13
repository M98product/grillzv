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
  const h = await (await new ethers.ContractFactory(H.abi, H.bytecode, s[0]).deploy(await m.getAddress())).waitForDeployment();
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

test("XP follows trading activity", async () => {
  const { m, h } = await setup();
  await (await m.connect(s[2]).buy(0, true, 0, "", { value: E("0.05") })).wait();
  const p2 = await h.profileOf(s[2].address);
  assert.equal(p2.xp, 10n + 5n); // 1 trade + 0.05 ETH traded
  assert.equal(p2.level, 1n);
  const p1 = await h.profileOf(s[1].address); // opened 1 market + 0.05 ETH traded on it
  assert.equal(p1.xp, 100n + 10n);
  assert.equal(p1.level, 2n);
  assert.equal(await provider.getBalance(await h.getAddress()), 0n);
});
