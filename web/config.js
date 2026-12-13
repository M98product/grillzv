// ─────────────────────────────────────────────────────────────────────────────
//  Grillzv — site configuration
//  1. Deploy the contract (the site's "Deploy" page, or `npm run deploy:testnet`)
//  2. Paste its address below, on the line of the matching network
//  Until an address is set the site shows "Not deployed": it never displays sample data.
// ─────────────────────────────────────────────────────────────────────────────
window.GRILLZV_CONFIG = {
  // Network the site uses: 46630 = Robinhood Chain Testnet, 4663 = Robinhood Chain (mainnet)
  chainId: 46630,

  contracts: {
    46630: "", // ← contract address on testnet
    4663: "", //  ← contract address on mainnet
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
    // Local chain for development (`npx hardhat node`), enabled with ?chain=31337
    31337: { name: "Local dev", short: "Local", rpc: "http://127.0.0.1:8545", explorer: "", testnet: true },
  },

  // Categories offered when opening a market
  categories: ["Crypto", "Stocks", "Tech", "Sports", "Culture", "World"],
};
