// Opens the default questions (web/config.js → defaultMarkets) as real markets, in one transaction.
//   CONTRACT=0x... PRIVATE_KEY=0x... npm run seed:testnet        (LIQ=0.005 ETH per market by default)
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { ethers } = require("ethers");
const artifact = require("../artifacts/GrillzvMarkets.json");

const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../web/config.js"), "utf8"), sandbox);
const CFG = sandbox.window.GRILLZV_CONFIG;
const NETS = { testnet: 46630, mainnet: 4663, local: 31337 };

(async () => {
  const name = process.argv[2] || "testnet";
  const chainId = NETS[name];
  if (!chainId) throw new Error("Réseau inconnu : " + name);
  const address = process.env.CONTRACT || CFG.contracts[chainId];
  if (!address) throw new Error("Indique l'adresse du contrat : CONTRACT=0x... (ou remplis web/config.js)");
  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL || CFG.chains[chainId].rpc, chainId, { staticNetwork: true });
  const signer = process.env.PRIVATE_KEY ? new ethers.Wallet(process.env.PRIVATE_KEY, provider) : name === "local" ? await provider.getSigner(0) : null;
  if (!signer) throw new Error("Définis PRIVATE_KEY.");
  const now = Math.floor(Date.now() / 1000);
  const list = (CFG.defaultMarkets || []).map((d) => ({ ...d, t: Math.floor(Date.parse(d.closes) / 1000) })).filter((d) => d.t > now + 3600);
  if (!list.length) throw new Error("Aucune question par défaut à venir dans web/config.js");
  const each = ethers.parseEther(process.env.LIQ || "0.005");
  const c = new ethers.Contract(address, artifact.abi, signer);
  console.log(`${list.length} marchés × ${ethers.formatEther(each)} ETH sur ${name}…`);
  const tx = await c.createMarkets(list.map((d) => d.q), list.map((d) => d.rules || ""), list.map((d) => d.category || ""), list.map((d) => d.t), { value: each * BigInt(list.length) });
  console.log("Tx :", tx.hash);
  await tx.wait();
  console.log(`✔ ${list.length} marchés ouverts. Total : ${await c.marketCount()}`);
})().catch((e) => { console.error(e.shortMessage || e.message || e); process.exit(1); });
