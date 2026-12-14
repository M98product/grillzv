// ─────────────────────────────────────────────────────────────────────────────
//  Quorum — site configuration
//  1. Deploy the contract (the site's "Deploy" page, or `npm run deploy:testnet`)
//  2. Paste its address below, on the line of the matching network
//  Until an address is set the site shows "Not deployed": it never displays sample data.
// ─────────────────────────────────────────────────────────────────────────────
window.GRILLZV_CONFIG = {
  // ═══════════════════════════════════════════════════════════════════
  //  CA — paste your contract address between the quotes when you launch.
  //  Example:  ca: "0x1234…abcd",
  //  Leave it empty ("") and the site shows "CA soon".
  // ═══════════════════════════════════════════════════════════════════
  ca: "0xc2ba43dd1e19ad0942ae0ca468495b639382eead",


  // Network the site uses: 46630 = Robinhood Chain Testnet, 4663 = Robinhood Chain (mainnet)
  chainId: 4663,

  contracts: {
    46630: "", // ← contract address on testnet
    4663: "0x5BD5351d413947EE492CA5db2C440ad5AC9edc1e", //  ← contract address on mainnet
  },

  // Rewards contract: usernames, referral links, XP (deployed from the site: #/launch). Empty = not live yet.
  hub: {
    46630: "",
    4663: "0xe992642D65ec92Ad5509EA37cA58E859d2765B9E",
  },

  // Previous rewards contract (profiles can be imported from it in the Admin tab).
  hubOld: {
    4663: "0x19507148f19913d638892cC093276f2C5eF02b39",
  },

  // Profile pictures contract (deployed from the Admin tab). Empty = photos not turned on yet.
  avatars: {
    4663: "0xaF17D3d6e409f713832e98001225f73274a92594",
  },

  // XP rewards vault: users claim ETH for their points (deployed from the Admin tab). Empty = not live yet.
  vault: {
    4663: "0x6166B9C58a177EDac9c2CA498A78d36DF269cA75",
  },

  // Public address of the site, used in referral links.
  siteUrl: "https://quorummarkets.xyz",

  // First block the site scans for on-chain events (the RPC refuses scans from block 0).
  fromBlock: {
    4663: 130000000,
  },

  // KOLs: highlighted everywhere with a diamond username and a trophy.
  // Add them from Admin → KOLs (saved by the site once its database is connected), or list them here:
  //   { addr: "0x…", label: "Name shown" },
  kols: [
  ],

  // Account ID that sees the Admin tab (your ID is in the profile menu, top right).
  admin: "358648640",

  // Links shown in the status bar. Leave empty to hide.
  social: { x: "", discord: "" },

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

  // Default questions. They are NOT markets until someone opens them on-chain:
  // the Deploy page (step 4) or `npm run seed:testnet` opens them all in one transaction,
  // and the Create page offers them as one-click ideas. Entries whose date has passed are skipped.
  defaultMarkets: [
    { q: "Will ETH close above $5,000 on March 31, 2027?", category: "Crypto", closes: "2027-03-31T20:00:00Z", rules: "Resolves Yes if the ETH/USD daily close on March 31, 2027 (UTC) is above $5,000 on CoinGecko. Otherwise No." },
    { q: "Will Bitcoin set a new all-time high before July 1, 2027?", category: "Crypto", closes: "2027-06-30T23:00:00Z", rules: "Resolves Yes if BTC/USD trades above its previous all-time high on CoinGecko at any time between this market's opening and June 30, 2027 (UTC). Otherwise No." },
    { q: "Will the S&P 500 finish Q1 2027 higher than it started?", category: "Stocks", closes: "2027-03-31T20:00:00Z", rules: "Resolves Yes if the S&P 500 close on March 31, 2027 is above its close on December 31, 2026. Otherwise No." },
    { q: "Will HOOD stock close higher on June 30, 2027 than on December 31, 2026?", category: "Stocks", closes: "2027-06-30T20:00:00Z", rules: "Compares the official Nasdaq closing prices of Robinhood Markets (HOOD) on the two dates. Resolves Yes if the June 30, 2027 close is higher. Otherwise No." },
    { q: "Will Apple announce a foldable iPhone before October 1, 2027?", category: "Tech", closes: "2027-09-30T23:00:00Z", rules: "Resolves Yes if Apple officially announces an iPhone with a folding display before October 1, 2027. Leaks and reports do not count. Otherwise No." },
    { q: "Will France win the 2027 Six Nations?", category: "Sports", closes: "2027-03-13T12:00:00Z", rules: "Resolves Yes if France finishes first in the 2027 Men's Six Nations Championship, according to the official final table. Otherwise No." },
    { q: "Will a film gross over $2 billion worldwide in 2027?", category: "Culture", closes: "2027-12-31T23:00:00Z", rules: "Resolves Yes if any film released in 2027 passes $2 billion in worldwide box office by December 31, 2027, according to Box Office Mojo. Otherwise No." },
    { q: "Will 2027 be the hottest year on record globally?", category: "World", closes: "2027-12-31T23:00:00Z", rules: "Resolves Yes if the Copernicus Climate Change Service annual report names 2027 the warmest calendar year on record. Otherwise No. Resolved when the report is published in January 2028." },
  ],

  // Categories offered when opening a market
  categories: ["Crypto", "Stocks", "Tech", "Sports", "Culture", "World"],
};
