const test = require("node:test");
const assert = require("node:assert/strict");
const { ethers } = require("ethers");
const M = require("../artifacts/CallitMarkets.json");
const H = require("../artifacts/CallitHub.json");
const V = require("../artifacts/QuorumRewards.json");
const provider = new ethers.JsonRpcProvider(process.env.RPC_URL || "http://127.0.0.1:8545", undefined, { cacheTimeout: -1 });
const E = ethers.parseEther;

test("vault: points follow rank, boost multiplies XP, claim, partial when low, owner only", async () => {
  const s = await Promise.all([0, 1, 2, 3].map((i) => provider.getSigner(i)));
  const m = await (await new ethers.ContractFactory(M.abi, M.bytecode, s[0]).deploy([], [], [], [])).waitForDeployment();
  const h = await (await new ethers.ContractFactory(H.abi, H.bytecode, s[0]).deploy(await m.getAddress())).waitForDeployment();
  const v = await (await new ethers.ContractFactory(V.abi, V.bytecode, s[0]).deploy(await h.getAddress(), E("0.000001"))).waitForDeployment();
  // 1100 XP: Iron 100×1 + Bronze 200×1.2 + Silver 400×1.5 + Gold 400×2 = 1740
  await (await h.addXp(s[1].address, 1100)).wait();
  assert.equal(await v.pointsOf(s[1].address), 1740n);
  // +50% boost → 1650 XP: … + Gold 800×2 + Platinum 150×2.5 = 2915
  await (await h.setBoost(s[1].address, 50)).wait();
  assert.equal(await v.pointsOf(s[1].address), 2915n);
  await assert.rejects(v.connect(s[1]).claim()); // empty vault
  await (await s[0].sendTransaction({ to: await v.getAddress(), value: E("0.001") })).wait(); // covers 1000 points
  const b0 = await provider.getBalance(s[1].address);
  const rc = await (await v.connect(s[1]).claim()).wait();
  const b1 = await provider.getBalance(s[1].address);
  assert.equal(b1 - b0 + rc.gasUsed * rc.gasPrice, E("0.001"));
  assert.equal(await v.unclaimedPoints(s[1].address), 1915n);
  await (await v.fund({ value: E("0.01") })).wait();
  await (await v.connect(s[1]).claim()).wait();
  assert.equal(await v.unclaimedPoints(s[1].address), 0n);
  await assert.rejects(v.connect(s[1]).claim());
  await assert.rejects(v.connect(s[1]).setRate(5));
  await assert.rejects(v.connect(s[1]).withdraw(1));
  const left = await provider.getBalance(await v.getAddress());
  await (await v.withdraw(left)).wait();
  assert.equal(await provider.getBalance(await v.getAddress()), 0n);
});
