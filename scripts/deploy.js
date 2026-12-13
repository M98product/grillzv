// Déploie GrillzvMarkets depuis le terminal.
//   PRIVATE_KEY=0x... npm run deploy:testnet      (Robinhood Chain Testnet, 46630)
//   PRIVATE_KEY=0x... npm run deploy:mainnet      (Robinhood Chain, 4663)
// Le wallet qui déploie devient l'admin (résolution des marchés, frais protocole).
const { ethers } = require("ethers");
const artifact = require("../artifacts/GrillzvMarkets.json");

const NETWORKS = {
  testnet: { chainId: 46630, rpc: "https://rpc.testnet.chain.robinhood.com", explorer: "https://explorer.testnet.chain.robinhood.com" },
  mainnet: { chainId: 4663, rpc: "https://rpc.mainnet.chain.robinhood.com", explorer: "https://robinhoodchain.blockscout.com" },
  local: { chainId: 31337, rpc: "http://127.0.0.1:8545", explorer: "" },
};

(async () => {
  const name = process.argv[2] || "testnet";
  const net = NETWORKS[name];
  if (!net) throw new Error("Réseau inconnu : " + name);
  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL || net.rpc, net.chainId, { staticNetwork: true });
  let signer;
  if (process.env.PRIVATE_KEY) signer = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
  else if (name === "local") signer = await provider.getSigner(0);
  else throw new Error("Définis PRIVATE_KEY (clé du wallet admin). Ne la mets jamais dans un fichier du projet.");

  const from = await signer.getAddress();
  console.log(`Réseau : ${name} (${net.chainId})\nAdmin  : ${from}\nSolde  : ${ethers.formatEther(await provider.getBalance(from))} ETH`);
  const contract = await new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer).deploy();
  console.log("Tx     :", contract.deploymentTransaction().hash);
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  console.log(`\n✔ GrillzvMarkets déployé : ${address}`);
  if (net.explorer) console.log(`  ${net.explorer}/address/${address}`);
  console.log(`\nColle cette adresse dans web/config.js → contracts[${net.chainId}]`);
})().catch((e) => { console.error(e.shortMessage || e.message || e); process.exit(1); });
