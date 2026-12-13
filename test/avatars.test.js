const test = require("node:test");
const assert = require("node:assert/strict");
const { ethers } = require("ethers");
const A = require("../artifacts/EnroraxAvatars.json");
const provider = new ethers.JsonRpcProvider(process.env.RPC_URL || "http://127.0.0.1:8545", undefined, { cacheTimeout: -1 });

test("avatars: set, read in batch, size limit, moderation", async () => {
  const s = await Promise.all([0, 1, 2].map((i) => provider.getSigner(i)));
  const a = await (await new ethers.ContractFactory(A.abi, A.bytecode, s[0]).deploy()).waitForDeployment();
  const img = ethers.randomBytes(5000);
  await (await a.connect(s[1]).setAvatar(img)).wait();
  assert.equal(await a.avatarOf(s[1].address), ethers.hexlify(img));
  const both = await a.avatarsOf([s[1].address, s[2].address]);
  assert.equal(both[0], ethers.hexlify(img)); assert.equal(both[1], "0x");
  await assert.rejects(a.connect(s[2]).setAvatar(ethers.randomBytes(9000)));
  await assert.rejects(a.connect(s[2]).adminRemove(s[1].address));
  await (await a.adminRemove(s[1].address)).wait();
  assert.equal(await a.avatarOf(s[1].address), "0x");
});
