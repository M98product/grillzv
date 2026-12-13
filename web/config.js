// ─────────────────────────────────────────────────────────────────────────────
//  Grillzv — configuration du site
//  1. Déploie le contrat (page « Déployer » du site, ou `npm run deploy:testnet`)
//  2. Colle son adresse ci-dessous, à la ligne du bon réseau
//  Tant qu'aucune adresse n'est renseignée, le site tourne en MODE DÉMO (faux ETH).
// ─────────────────────────────────────────────────────────────────────────────
window.GRILLZV_CONFIG = {
  // Réseau utilisé par le site : 46630 = Robinhood Chain Testnet, 4663 = Robinhood Chain (mainnet)
  chainId: 46630,

  contracts: {
    46630: "", // ← adresse du contrat sur le testnet
    4663: "", //  ← adresse du contrat sur le mainnet
  },

  chains: {
    46630: {
      name: "Robinhood Chain Testnet",
      short: "Testnet",
      rpc: "https://rpc.testnet.chain.robinhood.com",
      explorer: "https://explorer.testnet.chain.robinhood.com",
      faucet: "https://faucet.testnet.chain.robinhood.com",
      testnet: true,
    },
    4663: {
      name: "Robinhood Chain",
      short: "Mainnet",
      rpc: "https://rpc.mainnet.chain.robinhood.com",
      explorer: "https://robinhoodchain.blockscout.com",
      testnet: false,
    },
    // Chaîne locale pour le développement (`npx hardhat node`), activée avec ?chain=31337
    31337: { name: "Local dev", short: "Local", rpc: "http://127.0.0.1:8545", explorer: "", testnet: true },
  },

  // Catégories proposées à la création d'un marché
  categories: ["Crypto", "Stocks", "Tech", "Sports", "Culture", "World"],
};
