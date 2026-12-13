/* Quorum — prediction markets on Robinhood Chain. No build step: plain JS + ethers v6.
   Everything shown on the site is read from the contract; there is no backend and no sample data. */
(() => {
  "use strict";

  // ═════════════════════════════ config ═════════════════════════════
  const CFG = window.GRILLZV_CONFIG;
  const ABI = window.GRILLZV_ABI;
  const BYTECODE = window.GRILLZV_BYTECODE;
  const { ethers } = window;
  const LS = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };
  const QS = new URLSearchParams(location.search);
  const CHAIN_ID = Number(QS.get("chain") || CFG.chainId);
  const CHAIN = CFG.chains[CHAIN_ID] || CFG.chains[CFG.chainId];
  const isAddr = (a) => /^0x[0-9a-fA-F]{40}$/.test(a || "");
  const CONFIG_ADDR = (CFG.contracts || {})[CHAIN_ID] || "";
  const LOCAL_ADDR = LS.get("grillzv.contract." + CHAIN_ID) || "";
  const ADDRESS = isAddr(CONFIG_ADDR) ? CONFIG_ADDR : isAddr(LOCAL_ADDR) ? LOCAL_ADDR : "";
  const LIVE = !!ADDRESS; // false until a contract address is configured
  const HUB_ABI = window.CALLIT_HUB_ABI, HUB_BYTECODE = window.CALLIT_HUB_BYTECODE;
  const CONFIG_HUB = (CFG.hub || {})[CHAIN_ID] || "";
  const LOCAL_HUB = LS.get("callit.hub." + CHAIN_ID) || "";
  const HUB = LIVE ? (isAddr(CONFIG_HUB) ? CONFIG_HUB : isAddr(LOCAL_HUB) ? LOCAL_HUB : "") : "";
  const AV_CFG = (CFG.avatars || {})[CHAIN_ID] || "", AV_LOCAL = LS.get("enrorax.avatars." + CHAIN_ID) || "";
  const AVATARS = isAddr(AV_CFG) ? AV_CFG : isAddr(AV_LOCAL) ? AV_LOCAL : "";
  const SITE_URL = String(CFG.siteUrl || "").replace(/\/+$/, "");
  const refLink = (name) => (SITE_URL || location.origin + location.pathname.replace(/\/index\.html$/, "").replace(/\/$/, "")) + "/?ref=" + encodeURIComponent(name);
  const V_CFG = (CFG.vault || {})[CHAIN_ID] || "", V_LOCAL = LS.get("quorum.vault." + CHAIN_ID) || "";
  const VAULT = isAddr(V_CFG) ? V_CFG : isAddr(V_LOCAL) ? V_LOCAL : "";
  const FROM_BLOCK = Number((CFG.fromBlock || {})[CHAIN_ID] || 0);
  const CA = isAddr((CFG.ca || "").trim()) ? CFG.ca.trim() : "";
  const SOCIAL = CFG.social || {};
  // referral: ?ref=name is remembered in this browser until it is used
  { const r = (QS.get("ref") || "").toLowerCase().replace(/[^a-z0-9_]/g, ""); if (r.length >= 3) LS.set("callit.ref", r); }
  const WAD = 10n ** 18n;
  const YES = 1, NO = 2, INVALID = 3;
  const GRACE = 30 * 86400;
  const SLIPPAGE_BPS = 100n; // 1%
  const DAY = 86400;

  // ═════════════════════════════ copy ═════════════════════════════
  const T = {
    markets: "Markets", create: "Create", portfolio: "Portfolio", leaders: "Leaderboard", openApp: "Open app", connect: "Connect",
    claim1: "Every take", claim2: "has a price",
    lede: "Open a Yes / No market on anything, back your take with ETH, and earn {cfee}% of every trade on the markets you create. <b>Built on Robinhood Chain.</b>",
    explore: "Explore markets", createMarket: "Open a market",
    fVolume: "Volume", fMarkets: "Markets", fTraders: "Traders", fLiquidity: "At stake",
    notLive: "Not deployed", notLiveTitle: "Quorum isn't live on {net} yet", notLiveSub: "No contract address is configured, so there is nothing to show. Deploy the contract to open the first market.", deployCta: "Deploy the contract",
    localBanner: "<b>Contract saved in this browser only.</b> Paste its address in <code>config.js</code> so every visitor sees it.",
    marketsTitle: "On the grill", marketsSub: "The price of a Yes share is the probability the market gives. A winning share pays 1 ETH.",
    all: "All", search: "Search markets…", sHot: "Hottest", sVolume: "Volume", sNew: "Newest", sEnding: "Ending soon", sLiquidity: "Liquidity",
    fOpen: "Open", fResolved: "Resolved", fAll: "Any status",
    yes: "Yes", no: "No", chance: "chance",
    vol: "vol", h24: "in 24h", ends: "Ends", ended: "Ended", closedWait: "Awaiting result", resolved: "Resolved", cancelled: "Cancelled",
    noMarkets: "Nothing on the grill yet", noMarketsSub: "Be the first to ask a question.", noMatch: "No market matches this filter.",
    back: "All markets", by: "by", liquidity: "Liquidity", volume: "Volume", trades: "Trades", tradersN: "Traders", closes: "Closes", fee: "Fee",
    rules: "Resolution rules", noRules: "The creator gave no rules. The result is declared by the Quorum admin.",
    takes: "Takes", takesSub: "Opinions with ETH behind them, posted on-chain with a purchase.", noTakes: "No takes yet. Buy a side and say why.",
    staked: "staked", takePh: "Add your take — public, on-chain (optional)", takeLong: "Take is too long (140 bytes max)",
    activity: "Activity", noActivity: "No trades yet.", trader: "Trader", action: "Action", shares: "Shares", amount: "Amount", price: "Yes price", when: "When",
    bought: "Bought", sold: "Sold", buy: "Buy", sell: "Sell",
    amountEth: "Amount", amountShares: "Shares to sell", balance: "Balance", youHave: "You hold",
    avgPrice: "Avg price", sharesOut: "Shares", feeLine: "Fee", toWin: "Payout if {side}", youGet: "You receive", slipNote: "Slippage tolerance: 1%",
    connectWallet: "Connect wallet", enterAmount: "Enter an amount", insufficient: "Insufficient balance", notEnoughShares: "Not enough shares", tooSmall: "Amount too small",
    tradingClosed: "Trading is closed", outcome: "Result", outcomeYes: "Yes wins", outcomeNo: "No wins", outcomeInvalid: "Market cancelled — 0.5 ETH per share",
    claim: "Claim {amt} ETH", yourPosition: "Your position", value: "Value",
    adminTitle: "Admin — declare the result", adminSub: "This is final. Winners can claim right away.", resYes: "Yes wins", resNo: "No wins", resInvalid: "Cancel market", confirm: "Confirm: {x}", cancel: "Back",
    expiredTitle: "Unresolved for 30 days", expiredBtn: "Cancel and refund",
    createTitle: "Open a market", createSub: "Ask a Yes / No question. Your stake becomes the market's liquidity: you get back what the pool holds at resolution and earn {fee}% of every trade.",
    qLabel: "Question", qHint: "8–200 characters", qPh: "e.g. Will ETH close above $5,000 on March 31?",
    dLabel: "Resolution rules", dHint: "optional", dPh: "Which source decides? What happens if it's ambiguous?",
    cLabel: "Category", iLabel: "Image (https URL)", iHint: "optional", tLabel: "Trading closes", lLabel: "Initial liquidity (ETH)", lHint: "minimum {min} ETH",
    lNote: "More liquidity means prices move less on each trade. The market starts at 50%.",
    submitCreate: "Open market", errQ: "The question must be 8–200 characters.", errT: "The closing date must be in the future.", errL: "Minimum liquidity: {min} ETH.", errImg: "Image must be an https:// URL",
    pfTitle: "Portfolio", pfConnect: "Connect your wallet to see your positions.", kValue: "Positions value", kClaim: "To claim", kFees: "Creator fees", withdraw: "Withdraw",
    positions: "Positions", market: "Market", side: "Side", status: "Status", open: "Open", noPositions: "You have no positions yet.",
    myMarkets: "My markets", noMyMarkets: "You haven't opened a market.", toClaim: "Claim",
    adminPanel: "Admin", protoFees: "Protocol fees", toResolve: "To resolve", nothingToResolve: "No market waiting.", view: "View",
    leadTitle: "Leaderboard", leadSub: "Ranked from on-chain activity. Nothing here is curated.", topTraders: "Top traders", topCreators: "Top creators",
    account: "Account", marketsN: "Markets", earned: "Fees earned", volOnMarkets: "Volume on their markets", noLeaders: "No activity yet.", you: "you",
    deployTitle: "Deploy Quorum", deploySub: "Three steps to put the contract on {net}.",
    d1: "Connect your wallet", d1p: "This wallet becomes the admin: it declares results and collects protocol fees.",
    d2: "Get test ETH", d2p: "You need a little ETH on {net} to pay gas.", faucet: "Open the faucet", d2main: "You need ETH on {net} to pay gas.",
    d3: "Deploy the contract", d3p: "One transaction. The address is saved in this browser.", deployBtn: "Deploy to {net}", deploying: "Deploying…",
    dDone: "Contract deployed", dDoneP: "Paste this address in web/config.js (contracts → {id}) so every visitor uses this contract:", openSite: "Open the site on this contract",
    haveAddr: "I already have a contract address", useAddr: "Use", backDemo: "Forget this address", badAddr: "Invalid address.", connectedAs: "Connected: {a}", bal: "Balance: {b} ETH",
    noWallet: "No browser wallet detected. Install MetaMask, or create a wallet in the Wallets tab.", rejected: "Transaction cancelled.", sent: "Transaction sent…", viewTx: "View",
    okBuy: "Purchase confirmed", okSell: "Sale confirmed", okCreate: "Market opened", okResolve: "Market resolved", okClaim: "Winnings received", okWithdraw: "Fees withdrawn",
    footNote: "Unaudited contracts. Nothing here is financial advice.", contract: "Contract", disconnect: "Disconnect",
    rpcError: "Can't reach the network. Retrying…", notFound: "Market not found.",
    hotNow: "Hottest right now", hotSub: "Ranked by ETH traded in the last 24 hours, read from the contract's trade feed.", seeAll: "See all markets →",
    howTitle: "How it works",
    how1: "Ask", how1p: "Write a Yes / No question, set a closing date and seed it with ETH. The market opens at 50% the moment your transaction lands.",
    how2: "Trade", how2p: "Buying Yes pushes its price up, selling pushes it down. The price is the crowd's probability, set by a market maker inside the contract.",
    how3: "Settle", how3p: "When the result is in, each winning share pays out 1 ETH straight from the contract. Losing shares pay nothing.",
    diffTitle: "Built differently",
    diff1: "Anyone can open a market", diff1p: "No listing committee. If you can phrase it as Yes or No, you can open it, and you earn {cfee}% of every trade on it.",
    diff2: "Takes with skin in the game", diff2p: "Attach a line of reasoning to a purchase. Every take shows how much ETH its author put behind it.",
    diff3: "Plain ETH, one chain", diff3p: "No stablecoin to acquire first. You stake ETH on Robinhood Chain and you are paid out in ETH.",
    diff4: "Funds can't get stuck", diff4p: "If a market is not resolved 30 days after it closes, anyone can cancel it and every share is refunded at 0.5 ETH.",
    diff5: "No backend", diff5p: "This site is static files reading one contract. Prices, trades, takes and leaderboards all come from the chain.",
    diff6: "Heat, not hype", diff6p: "Markets are ranked by ETH actually traded in the last 24 hours, not by an editor's pick.",
    verifyTitle: "Verify it yourself", verifySub: "Every number on this page is read live from this contract.", network: "Network", chainId: "Chain ID", tradeFee: "Trade fee", feeSplit: "{c}% creator + {p}% protocol", minLiq: "Minimum liquidity", admin: "Admin", totalTrades: "Trades", notDeployed: "Not deployed yet",
    faqTitle: "Questions",
    faq1: "What does a price mean?", faq1a: "A Yes share at 0.62 ETH means the market gives the outcome about a 62% chance. If you are right, the share pays 1 ETH; if not, 0.",
    faq2: "Who decides the result?", faq2a: "The Quorum admin wallet declares Yes, No or Cancelled, following the rules written on the market. That is a trust assumption: read the rules before you trade.",
    faq3: "What are the fees?", faq3a: "A percentage of each trade, split between the market's creator and the protocol. The exact figures for this contract are shown above and on every market.",
    faq4: "Can I leave before the market closes?", faq4a: "Yes. You can sell your shares back to the market maker at the current price at any time before trading closes.",
    live: "live", ticker: "Latest trades",
    heroTagLive: "Live on {net}", heroTagOff: "Built for Robinhood Chain · contract not deployed yet",
    heroL1: "Ask anything.", heroL2a: "Get paid", heroL2b: "when", heroL3: "they trade it.",
    heroSub: "Turn any question into a Yes / No market in one transaction. <b>You earn {cfee}% of every trade on it</b>, and traders win 1 ETH per correct share.",
    askPh: "Will … ?", askBtn: "Open market →", tryIdeas: "Try:",
    rwTop: "Creator rewards", rwYour: "Your market", rwQ: "Will my question go viral?", rwVol: "If it trades", rwEarn: "You earn", rwNote: "{cfee}% of volume, paid by the contract and withdrawable any time. Estimate from the fee setting, not a promise of volume.",
    chipYes: "Yes", chipNo: "No", chipFee: "+{cfee}% to the creator",
    ideas: "Need an idea? Start from a default question", ideasEmpty: "Open one of the default questions", useIdea: "Use",
    d4: "Open the default markets", d4p: "Optional. Opens the {n} default questions as real markets in one transaction. You are their creator: you earn the creator fee on every trade and get the liquidity back at resolution.",
    d4liq: "Liquidity per market (ETH)", d4btn: "Open {n} markets · {total} ETH", d4done: "{n} default markets are open.", d4none: "No default question with a future date in config.js.",
    storyEyebrow: "The life of a market", example: "Example", exampleQ: "Will it rain in Paris this Saturday?", demoOpen: "Open", demoResolved: "Resolved",
    demoBackTitle: "Yes wins", demoBackSub: "Each Yes share pays out 1 ETH from the contract. No shares pay nothing.", demoClaim: "Claim winnings",
    soFar: "The chain so far", soFarSub: "Read from the contract a few seconds ago.", bnVolume: "ETH traded", bnTrades: "Trades", bnMarkets: "Markets opened", bnTraders: "Traders", bnTakes: "Takes posted", bnStaked: "ETH at stake",
    takesTitle: "Latest takes", takesHomeSub: "Real opinions from the chain, each with the ETH its author staked.",
    bandWords: "Yes · No · Maybe not · Yes · No · Every take has a price ·",
    ctaTitle: "Got a take?", ctaSub: "Open a market in one transaction and earn {cfee}% of every trade on it.",
    E_MarketClosed: "This market is closed.", E_Slippage: "Price moved, try again.", E_InsufficientShares: "Not enough shares.", E_NothingToClaim: "Nothing to claim.", E_NotOwner: "Admin only.", E_BadParams: "Invalid parameters.", E_AlreadyResolved: "Already resolved.", E_TooEarly: "Too early.", E_funds: "Insufficient funds for this transaction.",
  };
  Object.assign(T, {
    rewardsNav: "Creator rewards", docs: "Docs", launch: "Launch", preLaunch: "Pre-launch",
    heroTagOff: "Pre-launch on Robinhood Chain",
    heroSub: "Write a Yes / No question and it becomes a market people can trade. <b>You get {cfee}% of every trade on it.</b>",
    rwNote: "{cfee}% of the volume traded on your market. This is a calculator, not a forecast.",
    marketsTitle: "Markets", marketsSub: "A Yes share at 0.62 ETH means the market thinks there is a 62% chance. If you are right, each share pays 1 ETH.",
    hotNow: "Most traded today", hotSub: "Sorted by ETH traded over the last 24 hours.",
    hotPre: "First questions", hotPreSub: "These open as markets the moment the contract is launched.",
    noMarkets: "No markets yet", takesSub: "Short notes people attach when they buy. The amount next to each one is what they put in.", noTakes: "Nobody has left a note yet.",
    takesTitle: "What people are saying", takesHomeSub: "Notes left by buyers, with the amount they put behind them.",
    soFar: "Numbers", soFarSub: "Straight from the contract.",
    storyEyebrow: "From question to payout",
    ctaTitle: "Your question here", ctaSub: "It takes one transaction. You keep {cfee}% of everything traded on it.",
    opensAtLaunch: "Opens at launch", previewNote: "The contract is not launched yet. These are the questions that will open with it.",
    localBanner: "<b>Only you can see these markets for now.</b> Add the contract address to <code>config.js</code> to make them public.",
    notLiveTitle: "Not launched yet", notLiveSub: "This needs the contract to be live on {net}.", deployCta: "Launch",
    // launch page
    lTitle: "Launch Quorum", lSub: "One transaction puts the contract on {net} and opens the {n} first markets.",
    lNoWallet: "You need a wallet in this browser", lNoWalletP: "A wallet is what signs the launch transaction and pays the network fee. MetaMask is free and takes a minute to set up.", lGetWallet: "Get MetaMask", lRetry: "I installed it",
    lConnect: "Connect wallet", lConnectP: "The wallet you connect becomes the admin. It settles markets and receives the protocol fee.",
    lNoEth: "This wallet has no ETH on {net}", lNoEthP: "You need a little ETH for the liquidity and the network fee. The faucet gives test ETH for free.", lCheck: "Check balance again",
    lLiq: "Liquidity per market (ETH)", lGo: "Launch · {total} ETH + gas", lGoing: "Waiting for the transaction…",
    lDone: "Quorum is live", lDoneP: "The contract is deployed and the {n} first markets are open. Right now only this browser knows the address. To make it public, put it in web/config.js (contracts → {id}).",
    copy: "Copy address", copied: "Copied", lWhy: "Why do I need a wallet?",
    lWhy1: "The markets are not stored on a server. They live in a contract on Robinhood Chain, and putting a contract there is a transaction someone has to sign and pay for.",
    lWhy2: "That is only needed once, by you. After that anyone can browse the site with no wallet at all. Visitors only connect one when they buy, sell or open a market, because that moves their own ETH.",
    lWhy3: "The liquidity is not spent. It sits in the markets and comes back to you when they are settled.",
    // rewards page
    rTitle: "Creator rewards", rSub: "Open a market and you earn {cfee}% of every trade on it, for as long as it trades.",
    rYours: "Your rewards", rAvail: "Ready to withdraw", rLife: "Earned so far", rMkts: "Markets opened", rVolOn: "Traded on your markets", rConnectP: "Connect your wallet to see what your markets have earned.", rPre: "Rewards start once the contract is launched.",
    rHow: "How it works",
    rHow1: "You open a market", rHow1p: "Write the question, pick a closing date and put in some ETH as liquidity. That ETH is not a fee: you get back what is left in the pool when the market is settled.",
    rHow2: "People trade it", rHow2p: "Every buy and every sell pays a {fee}% fee. {cfee}% goes to you, {pfee}% to the protocol.",
    rHow3: "You withdraw", rHow3p: "Your share adds up in the contract. Withdraw it whenever you want from this page, before or after the market closes.",
    rTips: "What makes a market get traded",
    rTip1: "One clear question with a Yes or No answer nobody can argue about.", rTip2: "A public source that decides the result, written in the rules.", rTip3: "A closing date that is not too far away. People like markets that end.", rTip4: "Enough liquidity that a normal trade does not move the price by 20 points.", rTip5: "Share the link. A market nobody sees does not trade.",
    rTop: "Top creators", rCalc: "Calculator",
    // docs
    dTitle: "Docs", dSub: "Everything about how Quorum works, in plain words.",
    dc1: "What is Quorum", dc2: "Prices", dc3: "Buying and selling", dc4: "Opening a market", dc5: "Fees", dc6: "Settlement", dc7: "Notes on trades", dc8: "The contract", dc9: "Risks",
  });
  Object.assign(T, {
    heroTagOff: "Coming to Robinhood Chain",
    opensAtLaunch: "Not open yet", previewNote: "The contract is not live yet. These starter questions can be opened as soon as it is.",
    hotPre: "Starter questions", hotPreSub: "Nobody has opened these yet. The first person to do it becomes the creator and earns the fee.",
    featured: "Featured", featuredSub: "Ranked by how much ETH the creator put in. Stake more, show up higher.", sFeatured: "Featured",
    boosted: "Boosted", stakedBy: "staked by creator",
    rankHint: "Markets are ranked by this amount. More ETH puts your question higher on the home page and the markets list.",
    rankNow: "With {amt} ETH your question would be #{rank} of {n} open markets right now.",
    lSub: "One transaction puts the contract on {net}. After that, people open markets themselves and pay their own network fees.",
    lNoEthP: "You need a small amount of ETH on {net} to pay the network fee for the launch.",
    lNoEthMain: "Send some ETH to this wallet on Robinhood Chain (from Robinhood Wallet, or by bridging from Ethereum), then check again.",
    lLiq: "Open the {n} starter questions too? ETH per question (0 = no)", lGo0: "Launch · network fee only", lGo: "Launch + {n} questions · {total} ETH + gas",
    lDoneP0: "The contract is deployed. Anyone can open markets now. Right now only this browser knows the address: put it in web/config.js (contracts → {id}) to make it public.",
    lWhy3: "You don't pay for other people's markets. Whoever opens a question pays its network fee and puts in its liquidity, and {pfee}% of every trade comes to this admin wallet.",
    caCopy: "Copy contract address", caSoon: "CA soon",
    fTag: "Ask a question, get paid when people trade it.", fProduct: "Product", fLearn: "Learn", fContract: "Contract", fHowPrices: "How prices work", fFees: "Fees", fRisks: "Risks", fSettle: "Settlement",
    fNotLive: "Not deployed yet", fExplorer: "View on explorer", fLegal: "Contracts are unaudited. Trading can lose money. Not financial advice. Not available where prediction markets are restricted.",
    dc4b: "Ranking",
  });
  Object.assign(T, {
    navBoard: "Board", navAsk: "Ask", navEarn: "Earn", navTop: "Top", navDocs: "Docs", navMe: "Portfolio", navWallets: "Wallets",
    heroTagLive: "Live on Robinhood Chain", heroL1: "Ask anything.", heroL2a: "Stake it", heroL2b: "to the top.", heroL3: "Earn on every trade.",
    heroSub: "Quorum turns Yes / No questions into markets on Robinhood Chain. Put ETH behind yours to rank it higher, and keep <b>{cfee}% of everything traded on it</b>.",
    chipFee: "+{cfee}% to the asker", caLabel: "Contract address", caCopyBtn: "Copy",
    boardTitle: "The board", boardSub: "Every question, live from the chain. The biggest stakes sit on top.",
    colNew: "New", colNewSub: "opened under {a} min ago", colMid: "Warming up", colMidSub: "{a} to {b} min old", colOld: "Established", colOldSub: "over {b} min old",
    fltTraders: "Min traders", fltVol: "Min volume", fltStake: "Min stake", fReset: "Reset", sStake: "Top stake", sTraders: "Most traders",
    colEmpty: "Nothing here right now.", stake: "stake", tradersShort: "traders",
    lLabel: "Your stake (ETH)", lHint: "any amount from {min} ETH",
    createSub: "Ask a Yes / No question and put ETH behind it. The stake is the market's liquidity, not a fee: you get back what the pool holds when it settles, and you earn {fee}% of every trade.",
    rankHint: "Bigger stakes rank higher on the board.",
  });
  Object.assign(T, {
    navRewards: "Rewards",
    heroL1: "Ask anything.", heroL2a: "Stake it", heroL2b: "to the top.", heroL3: "Earn on every trade.",
    boardNow: "On the board now", boardNowSub: "Live from the contract, biggest stakes first.", openBoard: "Open the board →",
    paid: "PAID", paidTitle: "Quorum Paid", paidPitch: "Pin this question at the very top of the board and the home page for {h} hours.",
    paidCost: "Costs {eth} ETH", paidUsdNow: "≈ ${usd} today", paidDiscount: "{pct}% level discount applied", paidBtn: "Pay ${usd} · pin it first", paidExtend: "Extend by {h}h", paidLive: "Pinned first until {t}",
    paidOpt: "Quorum Paid — pin it first for {h}h", paidOptSub: "${usd} plan · {eth} ETH, paid in a second transaction right after the market opens.",
    paidSoon: "Quorum Paid opens soon.", okPaid: "Pinned to the top", paidNote: "The site shows Paid markets first. The fee goes to Quorum, a share to whoever referred you.",
    rwTitle: "Rewards", rwSub: "Pick a username, share your link and level up. Every market you open, every trade and every person you bring in earns XP.",
    rwUser: "Your username", rwUserPh: "3–16 letters, numbers or _", rwSave: "Save username", rwSaved: "Username saved", rwNameTaken: "That username is taken.", rwNameBad: "3–16 characters: a–z, 0–9 and _ only.",
    rwLevel: "Level {n}", rwXp: "{xp} XP", rwNext: "{left} XP to level {n}", rwMax: "Max level",
    rwPerkDisc: "Quorum Paid discount", rwPerkRef: "Referral cut",
    rwRef: "Your referral link", rwRefNeed: "Save a username to get your link.", rwCopyLink: "Copy link", rwRefStats: "Referrals", rwRefEarned: "Earned from referrals", rwRefAvail: "Ready to withdraw",
    rwRefHow: "When someone you invited buys Quorum Paid, you get your level's cut of what they pay, straight from the contract.",
    rwInvited: "Invited by @{n}", rwFrom: "From", rwRefHow2: "Everyone who joins with your link and saves a username counts as your referral and gives you 150 XP.", rwCreator: "Creator fees", rwLevels: "Levels", rwEarnXp: "How to earn XP",
    xp1: "Open a market", xp1v: "+100 XP", xp2: "Make a trade", xp2v: "+10 XP", xp3: "Every 0.01 ETH you trade", xp3v: "+1 XP", xp4: "Every 0.01 ETH traded on your markets", xp4v: "+2 XP", xp5: "Buy Quorum Paid", xp5v: "+300 XP", xp6: "Someone joins with your link", xp6v: "+150 XP",
    lvNames: "Rookie,Caller,Sharp,Analyst,Oracle,Prophet,Legend,Outlaw",
    rwOff: "Usernames, referrals and XP open as soon as the rewards contract is live.", rwConnect: "Connect your wallet to pick a username and get your link.",
    hubTitle: "Rewards contract", hubSub: "Adds usernames, referral links and XP levels. It only reads your markets contract and holds no funds.",
    hubPrice: "Quorum Paid price (ETH)", hubPriceHint: "{usd} USD at today's ETH price", hubGo: "Deploy · network fee only", hubDone: "Rewards contract deployed", hubDoneP: "Send this address so it goes in web/config.js (hub → {id}). Until then only this browser uses it.",
    hubLive: "Rewards contract is live.", paidRev: "Quorum Paid revenue", reprice: "Set price to ${usd}",
    sbTraders: "traders", sbGas: "gwei", sbLive: "LIVE", sbDown: "OFFLINE", sbPre: "PRE-LAUNCH", sbTour: "Tutorial", sbTheme: "Theme", sbBlock: "Block {n}",
    caSoonShort: "soon", caCopied: "CA copied", caTitleSoon: "Contract address will be posted here at launch",
    tourStep: "Step {i} of {n}", tourClose: "Close", tourBack: "Back", tourNext: "Next", tourDone: "Done",
    tour1t: "Ask anything", tour1b: "Type a Yes / No question here and hit Open market. It takes you to the form with your question filled in.",
    tour2t: "The board at a glance", tour2b: "Live markets from the contract, the biggest stakes first.",
    tour3t: "Three columns by age", tour3b: "New questions on the left, the ones warming up in the middle, established markets on the right. Every row shows age, stake, volume and traders.",
    tour4t: "Filter like a terminal", tour4b: "Set a minimum number of traders, volume or stake, pick a category, or sort by what matters to you.",
    tour5t: "Your stake is your rank", tour5b: "Put any amount from the minimum up. The more ETH behind your question, the higher it sits. You get it back from the pool at settlement.",
    tour6t: "Quorum Paid", tour6b: "For ${usd}, pin your question above everything else for 24 hours. Tick it here and it is paid right after the market opens.",
    tour7t: "Your username and XP", tour7b: "Pick a username, then every market, trade and referral earns XP and moves you up the levels.",
    tour8t: "Your referral link", tour8b: "Share it. Everyone who joins with it and saves a username counts as your referral.",
    tour9t: "Status bar", tour9b: "Live traders, gas and network status. Replay this tutorial from here any time.",
  });
  Object.assign(T, {
    colSearch: "Search", colQb: "Quick buy amount (ETH). Set it and Yes / No buy instantly.", colFilters: "Filters",
    fAgeMin: "Min age (min)", fAgeMax: "Max age (min)", fDevMin: "Dev questions ≥", fDevMax: "Dev questions ≤", fTrMin: "Traders ≥", fVolMin: "Volume ≥ (ETH)", fStakeMin: "Stake ≥ (ETH)", fPMin: "Yes % ≥", fPMax: "Yes % ≤", fApply: "Done",
    devShort: "Dev", qbNeedWallet: "Connect your wallet to quick buy.", qbDone: "Bought {side} · {amt} ETH",
    rTabRewards: "Rewards", rTabBoard: "Leaderboard", rTabRanks: "Ranks", claimAll: "Claim all",
    rxRewards: "{x}X Rewards", rxRefs: "{n} referrals", pointsLbl: "Points", earnedLbl: "Earned",
    editRef: "Edit referral", shareRef: "Share referral", nextRank: "Next rank: {r} · {x}X rewards", almost: "Earn {xp} more XP to reach {r}", topRank: "Top rank reached",
    chartTitle: "Creator earnings", chartEmpty: "Open a market to start earning.", claimTitle: "Claim", claimBtn: "Claim ETH", claimNote: "Creator fees from your markets, paid by the contract to the connected wallet.",
    questsTitle: "Quests", q1: "Open {n} more market(s)", q2: "Make {n} more trade(s)", q3: "Bring {n} more referral(s)", q4: "Trade {n} more ETH",
    sbActive: "active (15m)", sbActiveTip: "Wallets that traded or opened a market in the last 15 minutes", ethOnRh: "ETH on Robinhood Chain",
    activity2: "Activity", refsTitle: "Referrals", refWallet: "Wallet", refJoined: "Date joined", refRank: "Rank", refPoints: "Points", refNone: "Nobody joined with your link yet.", refLogsOff: "The network did not return the referral history. The count above is still exact.",
    lbTitle: "Leaderboard", lbSub: "Points = XP earned in each rank × that rank's multiplier.", ranksSub: "Your rank comes from XP. Points earned inside a rank are multiplied by its multiplier.", fromXp: "From {xp} XP", multiplier: "Multiplier",
    connectToSee: "Connect your wallet to see your rank, points and referrals.",
  });
  const lang = "en";
  const t = (k, v) => {
    let s = T[k] ?? k;
    if (v) for (const [a, b] of Object.entries(v)) s = s.replaceAll("{" + a + "}", b);
    return s;
  };

  // ═════════════════════════════ helpers ═════════════════════════════
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (sel) => document.querySelector(sel);
  const nowS = () => Math.floor(Date.now() / 1000);
  const short = (a) => (a ? a.slice(0, 6) + "…" + a.slice(-4) : "");
  const same = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
  const byteLen = (s) => new TextEncoder().encode(s).length;

  function fmtUnits(v, dp = 4) {
    v = BigInt(v);
    const scale = 10n ** BigInt(18 - dp);
    const r = v / scale; // truncated
    const int = (r / 10n ** BigInt(dp)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const frac = (r % 10n ** BigInt(dp)).toString().padStart(dp, "0").replace(/0+$/, "");
    if (v > 0n && r === 0n) return "<0." + "0".repeat(dp - 1) + "1";
    return int + (frac ? "." + frac : "");
  }
  const fmtEth = (v, dp = 4) => fmtUnits(v, dp);
  const fmtShares = (v) => fmtUnits(v, BigInt(v) >= 100n * WAD ? 1 : 3);
  const pctNum = (p) => Number((BigInt(p) * 10000n) / WAD) / 100;
  function pct(p) {
    const n = pctNum(p);
    if (n > 0 && n < 1) return "<1%";
    if (n < 100 && n > 99) return ">99%";
    return Math.round(n) + "%";
  }
  function parseAmount(s) {
    s = String(s || "").trim().replace(",", ".");
    if (!/^\d*\.?\d{0,18}$/.test(s) || s === "" || s === ".") return null;
    try { return ethers.parseEther(s.startsWith(".") ? "0" + s : s); } catch { return null; }
  }
  const plain = (v) => ethers.formatEther(v).replace(/\.0$/, ""); // for <input> values
  function fmtDate(sec, withTime = true) {
    const o = withTime ? { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", year: "numeric" };
    return new Intl.DateTimeFormat(lang, o).format(new Date(sec * 1000));
  }
  function ago(sec) {
    const d = sec - nowS();
    const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto", style: "short" });
    const a = Math.abs(d);
    if (a < 60) return rtf.format(Math.round(d), "second");
    if (a < 3600) return rtf.format(Math.round(d / 60), "minute");
    if (a < 86400) return rtf.format(Math.round(d / 3600), "hour");
    if (a < 86400 * 60) return rtf.format(Math.round(d / 86400), "day");
    return fmtDate(sec, false);
  }
  const statusOf = (m) => (m.outcome !== 0 ? "resolved" : nowS() >= m.closeTime ? "closed" : "open");
  const safeImg = (u) => {
    u = String(u || "").trim();
    if (u.startsWith("ipfs://")) u = "https://ipfs.io/ipfs/" + u.slice(7);
    return /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : "";
  };
  const txUrl = (h) => (CHAIN.explorer && h ? CHAIN.explorer + "/tx/" + h : "");
  const addrUrl = (a) => (CHAIN.explorer ? CHAIN.explorer + "/address/" + a : "");
  // KOLs: from config.js and from the site database (Admin → KOLs)
  const KOL = new Map(((CFG.kols || []).filter((k) => k && isAddr(k.addr))).map((k) => [k.addr.toLowerCase(), k.label || ""]));
  const KOL_CFG = new Set(KOL.keys());
  try { Object.entries(JSON.parse(LS.get("quorum.kols.local")) || {}).forEach(([a, l]) => KOL.set(a, l)); } catch {}
  const TROPHY = `<svg class="kol-t" width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 1.500h8v4.300a4 4 0 0 1-8 0z" fill="#f5c243"/><path d="M4 3H1.800v1.300A2.700 2.700 0 0 0 4.300 7M12 3h2.200v1.300A2.700 2.700 0 0 1 11.700 7" fill="none" stroke="#f5c243" stroke-width="1.300"/><path d="M7 9.600h2v2.400h2.300v2.500H4.700V12H7z" fill="#f5c243"/><path d="M8 1.500h4v4.300a4 4 0 0 1-4 4z" fill="#000" opacity=".15"/></svg>`;
  const isKol = (a) => !!a && KOL.has(String(a).toLowerCase());
  const kolName = (a) => { const l = KOL.get(String(a).toLowerCase()); const n = a && S.names.get(String(a).toLowerCase()); return n ? "@" + n : l || short(a); };
  const nameHtml = (a, txt) => (isKol(a) ? `<span class="kol" title="KOL">${TROPHY}<b>${esc(txt || kolName(a))}</b></span>` : esc(txt || who(a)));
  async function loadKols() {
    try { const j = await Site.api("op=kols"); if (j && j.kols) { for (const k of [...KOL.keys()]) if (!KOL_CFG.has(k)) KOL.delete(k); j.kols.forEach((k) => KOL.set(k.addr.toLowerCase(), k.label || "")); } } catch {}
  }
  const addrLink = (a) => `<a class="lnk num${isKol(a) ? " kol-l" : ""}" href="#/tracker/${a}" title="Wallet profile">${nameHtml(a)}</a>${trackBtn(a)}`;

  // ═════════════════════════════ market maker math (mirrors the contract) ═════════════════════════════
  function sqrtUp(x) {
    if (x === 0n) return 0n;
    let r = x, y = (x + 1n) / 2n;
    while (y < r) { r = y; y = (x / y + y) / 2n; }
    if (r * r < x) r += 1n;
    return r;
  }
  function quoteBuy(m, isYes, ethIn) {
    const fee = (ethIn * BigInt(m.feeBps)) / 10000n;
    const net = ethIn - fee;
    const a = isYes ? m.poolYes : m.poolNo, b = isYes ? m.poolNo : m.poolYes;
    if (a === 0n || b === 0n) return { shares: 0n, fee, net };
    const newB = b + net;
    const newA = (a * b + newB - 1n) / newB;
    return { shares: a + net - newA, fee, net };
  }
  function quoteSell(m, isYes, sharesIn) {
    const a = isYes ? m.poolYes : m.poolNo, b = isYes ? m.poolNo : m.poolYes;
    if (a === 0n || b === 0n) return { eth: 0n, fee: 0n, gross: 0n };
    const sum = a + b + sharesIn;
    const root = sqrtUp(sum * sum - 4n * sharesIn * b);
    const gross = root >= sum ? 0n : (sum - root) / 2n;
    const fee = (gross * BigInt(m.feeBps)) / 10000n;
    return { eth: gross - fee, fee, gross };
  }
  const priceYes = (py, pn) => (py + pn === 0n ? WAD / 2n : (pn * WAD) / (py + pn));
  function claimableOf(m, pos, account) {
    if (m.outcome === 0) return 0n;
    let y = pos ? pos.yes : 0n, n = pos ? pos.no : 0n;
    if (same(account, m.creator) && !m.liquidityClaimed) { y += m.poolYes; n += m.poolNo; }
    return m.outcome === YES ? y : m.outcome === NO ? n : (y + n) / 2n;
  }
  function positionValue(m, pos) {
    if (!pos) return 0n;
    if (m.outcome === YES) return pos.yes;
    if (m.outcome === NO) return pos.no;
    if (m.outcome === INVALID) return (pos.yes + pos.no) / 2n;
    return (pos.yes * m.priceYes + pos.no * (WAD - m.priceYes)) / WAD;
  }

  // ═════════════════════════════ wallet (real, injected) ═════════════════════════════
  const Wallet = {
    get eth() { return window.ethereum; },
    async ensureChain() {
      const hex = "0x" + CHAIN_ID.toString(16);
      const cur = await this.eth.request({ method: "eth_chainId" });
      if (parseInt(cur, 16) === CHAIN_ID) return;
      try {
        await this.eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] });
      } catch (e) {
        if (e && (e.code === 4902 || e.code === -32603 || /unrecognized|not been added/i.test(e.message || ""))) {
          await this.eth.request({
            method: "wallet_addEthereumChain",
            params: [{ chainId: hex, chainName: CHAIN.name, nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: [CHAIN.rpc], blockExplorerUrls: CHAIN.explorer ? [CHAIN.explorer] : [] }],
          });
        } else throw e;
      }
    },
    async connect() {
      if (!this.eth) throw new Error(t("noWallet"));
      const acc = await this.eth.request({ method: "eth_requestAccounts" });
      await this.ensureChain();
      return ethers.getAddress(acc[0]);
    },
    async silent() {
      if (!this.eth) return null;
      try { const acc = await this.eth.request({ method: "eth_accounts" }); return acc[0] ? ethers.getAddress(acc[0]) : null; } catch { return null; }
    },
    async signer(addr) {
      const who = addr || S.account;
      if (who && Vault.isMine(who) && !(S.ext && same(who, S.ext))) return Vault.signer(who);
      await this.ensureChain();
      return new ethers.BrowserProvider(this.eth).getSigner();
    },
  };

  // ═════════════════════════════ in-site wallets ═════════════════════════════
  // Keys are created in this browser and stored encrypted (AES-GCM, key from your password with PBKDF2).
  // They never leave the browser. The password is kept in memory only until the tab is closed.
  const Vault = (() => {
    const KEY = "callit.wallets.v1";
    let mem = null; // CryptoKey after unlock
    const keys = new Map(); // addr(lower) -> private key, after unlock
    const b64 = (u8) => btoa(String.fromCharCode(...u8));
    const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    const load = () => { try { return JSON.parse(LS.get(KEY)) || { salt: "", check: null, list: [] }; } catch { return { salt: "", check: null, list: [] }; } };
    const save = (v) => LS.set(KEY, JSON.stringify(v));
    async function derive(pass, salt) {
      const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 250000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    }
    async function enc(key, text) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text))); return { iv: b64(iv), ct: b64(ct) }; }
    async function dec(key, o) { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(o.iv) }, key, unb64(o.ct))); }
    return {
      list: () => load().list,
      has: () => !!load().salt,
      unlocked: () => !!mem,
      nameOf(a) { const w = load().list.find((x) => same(x.addr, a)); return w ? w.name : ""; },
      isMine: (a) => load().list.some((x) => same(x.addr, a)),
      async unlock() {
        if (mem) return;
        const v = load();
        if (!v.salt) {
          const f = await Modal.form({ title: "Set a wallet password", text: "Your Quorum wallets are encrypted in this browser with this password. Nobody can recover it for you: if you lose it, you lose the wallets (back up each private key).", fields: [{ k: "p", label: "Password", type: "password" }, { k: "p2", label: "Repeat password", type: "password" }], ok: "Save password",
            check: (x) => (x.p.length < 8 ? "Use at least 8 characters." : x.p !== x.p2 ? "The two passwords are different." : "") });
          const salt = crypto.getRandomValues(new Uint8Array(16));
          mem = await derive(f.p, salt);
          v.salt = b64(salt); v.check = await enc(mem, "callit"); save(v);
          return;
        }
        await Modal.form({ title: "Unlock your wallets", text: "Enter the password you set for your Quorum wallets.", fields: [{ k: "p", label: "Password", type: "password" }], ok: "Unlock",
          check: async (x) => { try { const k = await derive(x.p, unb64(v.salt)); if ((await dec(k, v.check)) !== "callit") throw 0; mem = k; return ""; } catch { return "Wrong password."; } } });
      },
      async add(name, pk) {
        await this.unlock();
        const w = new ethers.Wallet(pk), v = load();
        if (v.list.some((x) => same(x.addr, w.address))) throw new Error("This wallet is already in your list.");
        v.list.push({ name: name || "Wallet " + (v.list.length + 1), addr: w.address, archived: false, enc: await enc(mem, w.privateKey) });
        save(v); keys.set(w.address.toLowerCase(), w.privateKey);
        return w.address;
      },
      async key(a) {
        await this.unlock();
        const k = keys.get(a.toLowerCase()); if (k) return k;
        const w = load().list.find((x) => same(x.addr, a)); if (!w) throw new Error("Unknown wallet");
        const pk = await dec(mem, w.enc); keys.set(a.toLowerCase(), pk); return pk;
      },
      async signer(a) { return new ethers.Wallet(await this.key(a), netProvider); },
      update(a, patch) { const v = load(); const w = v.list.find((x) => same(x.addr, a)); if (w) { Object.assign(w, patch); save(v); } },
    };
  })();

  // small modal used for passwords, names and keys (no browser dialogs)
  const Modal = {
    form({ title, text, fields = [], ok = "OK", check, html = "", cancel = "Cancel" }) {
      return new Promise((resolve, reject) => {
        const el = document.createElement("div");
        el.className = "modal-back";
        el.innerHTML = `<form class="modal" autocomplete="off"><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ""}${html}
          ${fields.map((f, i) => `<label><span>${esc(f.label)}</span>${f.type === "textarea" ? `<textarea name="${f.k}" rows="5" placeholder="${esc(f.ph || "")}">${esc(f.value || "")}</textarea>` : `<input name="${f.k}" type="${f.type || "text"}" value="${esc(f.value || "")}" placeholder="${esc(f.ph || "")}" ${i === 0 ? "autofocus" : ""} ${f.mono ? 'class="num"' : ""}>`}</label>`).join("")}
          <p class="modal-err"></p><div class="modal-btns">${cancel ? `<button type="button" class="btn" data-m="x">${esc(cancel)}</button>` : ""}<button class="btn primary" type="submit">${esc(ok)}</button></div></form>`;
        document.body.appendChild(el);
        const form = el.querySelector("form"), err = el.querySelector(".modal-err");
        const close = () => { el.remove(); document.removeEventListener("keydown", esc_); };
        const esc_ = (e) => { if (e.key === "Escape") { close(); reject(new Error("cancelled")); } };
        document.addEventListener("keydown", esc_);
        el.addEventListener("mousedown", (e) => { if (e.target === el) { close(); reject(new Error("cancelled")); } });
        el.querySelectorAll('[data-m="x"]').forEach((b) => b.addEventListener("click", () => { close(); reject(new Error("cancelled")); }));
        el.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", async () => { try { await navigator.clipboard.writeText(b.dataset.copy); } catch {} b.textContent = "Copied"; }));
        el.querySelectorAll("[data-dl]").forEach((b) => b.addEventListener("click", () => { const blob = new Blob([JSON.stringify(TK.list.map((w) => ({ addr: w.addr, label: w.label || "" })), null, 2)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "quorum-tracker.json"; a.click(); }));
        el.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", () => { const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,.txt,.csv,text/*"; inp.onchange = async () => { const fl = inp.files && inp.files[0]; if (fl) { const i = form.querySelector("textarea, input"); i.value = (await fl.text()).trim(); b.textContent = fl.name; } }; inp.click(); }));
        form.addEventListener("submit", async (e) => {
          e.preventDefault();
          const vals = Object.fromEntries(fields.map((f) => [f.k, form.elements[f.k].value.trim()]));
          const btn = form.querySelector('[type="submit"]'); btn.disabled = true;
          const msg = check ? await check(vals) : "";
          btn.disabled = false;
          if (msg) { err.textContent = msg; return; }
          close(); resolve(vals);
        });
        setTimeout(() => { const i = form.querySelector("input, textarea"); if (i) i.focus(); }, 20);
      });
    },
  };

  // ═════════════════════════════ wallets page ═════════════════════════════
  const WL = { q: "", arch: false, src: [], dst: "", dstIn: "", amt: "", max: true, bal: new Map(), hold: new Map(), busy: false, at: 0 };
  const WI = {
    eyeOff: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2 2l12 12M6.600 3.700A6.800 6.800 0 0 1 8 3.500c3.600 0 6 4.500 6 4.500a10.500 10.500 0 0 1-1.800 2.300M4.300 4.900C2.800 6 2 8 2 8s2.400 4.500 6 4.500c1 0 1.900-.3 2.700-.8"/><path d="M6.600 6.600a2 2 0 0 0 2.800 2.800"/></svg>`,
    up: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 15V4M7.500 8.500 12 4l4.500 4.500M4 14v4.500A1.500 1.500 0 0 0 5.500 20h13a1.500 1.500 0 0 0 1.500-1.500V14"/></svg>`,
    down: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 4v11M7.500 10.500 12 15l4.500-4.500M4 14v4.500A1.500 1.500 0 0 0 5.500 20h13a1.500 1.500 0 0 0 1.500-1.500V14"/></svg>`,
    pen: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M10.500 2.500l3 3L5 14H2v-3z"/></svg>`,
    key: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="5" cy="11" r="3"/><path d="M7.200 8.800 14 2M11 5l2 2M12.500 3.500l1.500 1.500"/></svg>`,
    box: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.500" y="2.500" width="13" height="3.500" rx="1"/><path d="M2.500 6v6.500a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V6M6.500 9h3"/></svg>`,
    to: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 8h11M9 4l4 4-4 4"/></svg>`,
    x: `<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 2l8 8M10 2l-8 8"/></svg>`,
  };
  const wlAll = () => [...(S.ext ? [{ name: "Browser wallet", addr: S.ext, ext: true }] : []), ...Vault.list()];
  const wlName = (a) => { if (S.ext && same(a, S.ext)) return "Browser wallet"; return Vault.nameOf(a) || short(a); };
  async function loadWalletData() {
    const list = wlAll().map((w) => w.addr);
    if (!list.length || !LIVE) return;
    const n = S.markets.length;
    await Promise.all(list.map(async (a) => {
      try {
        const [bal, acc] = await Promise.all([netProvider.getBalance(a), S.loaded ? api.loadAccount(a, n).catch(() => null) : null]);
        WL.bal.set(a.toLowerCase(), bal);
        if (acc) WL.hold.set(a.toLowerCase(), acc.positions.size);
      } catch (e) { console.error(e); }
    }));
    WL.at = Date.now();
  }
  function wlRow(w) {
    const k = w.addr.toLowerCase(), bal = WL.bal.get(k), hold = WL.hold.get(k);
    const using = S.account && same(w.addr, S.account), inSrc = WL.src.some((x) => same(x, w.addr)), isDst = WL.dst && same(WL.dst, w.addr);
    return `<div class="wl-row${using ? " on" : ""}${inSrc ? " sel" : ""}${isDst ? " dst" : ""}${w.archived ? " arch" : ""}" draggable="true" data-addr="${w.addr}" data-act="wlpick" title="Click to add as a source, drag to a box on the right">
      <div class="wl-w">${using ? `<i class="wl-on" title="Trading with this wallet"></i>` : ""}<b>${esc(w.name)}</b><button class="wl-ad num" data-act="copyv" data-v="${w.addr}" title="${t("copy")}">${short(w.addr)} ${I.copy}</button></div>
      <div><span class="wl-pill num">${I.eth}${bal == null ? "…" : fmtEth(bal, 4)}</span></div>
      <div><span class="wl-pill num" title="Markets where this wallet holds shares">${I.bets || MI.bets}${hold == null ? "…" : hold}</span></div>
      <div class="wl-acts">
        ${using ? `<span class="wl-using">Trading</span>` : `<button class="wl-use" data-act="wluse" data-v="${w.addr}">Trade with</button>`}
        <button class="wl-ib" data-act="wldst" data-v="${w.addr}" title="Set as destination">${WI.to}</button>
        ${w.ext ? "" : `<button class="wl-ib" data-act="wlname" data-v="${w.addr}" title="Rename">${WI.pen}</button>
        <button class="wl-ib" data-act="wlkey" data-v="${w.addr}" title="Show private key">${WI.key}</button>
        <button class="wl-ib" data-act="wlarchive" data-v="${w.addr}" title="${w.archived ? "Unarchive" : "Archive"}">${WI.box}</button>`}
      </div>
    </div>`;
  }
  function wlChip(a, zone) {
    const bal = WL.bal.get(a.toLowerCase());
    return `<div class="wl-chip"><b>${esc(wlName(a))}</b><span class="num dim">${short(a)}</span><span class="wl-pill num">${I.eth}${bal == null ? "…" : fmtEth(bal, 4)}</span><button class="wl-ib" data-act="wlrm" data-zone="${zone}" data-v="${a}" title="Remove">${WI.x}</button></div>`;
  }
  function pageWallets() {
    const q = WL.q.toLowerCase();
    const rows = wlAll().filter((w) => (WL.arch || !w.archived) && (!q || w.name.toLowerCase().includes(q) || w.addr.toLowerCase().includes(q)));
    const nArch = Vault.list().filter((w) => w.archived).length;
    const dstAddr = WL.dst || (isAddr(WL.dstIn) ? WL.dstIn : "");
    const srcs = WL.src.filter((a) => !dstAddr || !same(a, dstAddr));
    const can = !WL.busy && srcs.length && dstAddr && (WL.max || Number(WL.amt) > 0);
    const empty = !wlAll().length
      ? `<div class="wl-empty"><b>No wallets yet</b><p>Create a wallet here to trade without wallet pop-ups, or import one with its private key. Keys stay encrypted in this browser.</p><div><button class="btn sm" data-act="wlimport">Import</button><button class="btn primary sm" data-act="wlcreate">Create wallet</button></div></div>`
      : !rows.length ? `<p class="wl-none">No wallet matches.</p>` : "";
    return `<div class="wl-page">
      <section class="wl-left">
        <header class="wl-bar">
          <label class="col-search wl-search">${I.search}<input id="wl-q" data-wl="q" placeholder="Search wallet" value="${esc(WL.q)}" autocomplete="off"></label>
          <span class="sp"></span>
          ${nArch ? `<button class="wl-ghost${WL.arch ? " on" : ""}" data-act="wlshowarch">${WI.eyeOff}${WL.arch ? "Hide" : "Show"} archived <span class="num dim">${nArch}</span></button>` : ""}
          <button class="btn sm" data-act="wlimport">Import</button>
          <button class="btn primary sm" data-act="wlcreate">Create</button>
        </header>
        <div class="wl-th"><span>Wallet</span><span>Balance</span><span>Holdings</span><span class="r">Actions</span></div>
        <div class="wl-rows">${rows.map(wlRow).join("")}${empty}</div>
      </section>
      <section class="wl-right">
        <div class="wl-zone" data-zone="src">
          <header><b>Source wallets</b>${srcs.length ? `<span class="dim num">${srcs.length}</span>` : ""}</header>
          <div class="wl-zb">${srcs.length ? srcs.map((a) => wlChip(a, "src")).join("") : `<div class="wl-drop">${WI.up}<span>Drag wallets to transfer from, or click them</span></div>`}</div>
        </div>
        <div class="wl-zone" data-zone="dst">
          <header><b>Destination</b><button class="btn primary sm" data-act="wlsend" ${can ? "" : "disabled"}>${WL.busy ? "Sending…" : "Start Transfer"}</button></header>
          <div class="wl-zb">
            ${WL.dst ? wlChip(WL.dst, "dst") : `<div class="wl-drop">${WI.down}<span>Drag a wallet to transfer to</span></div>
            <label class="wl-in"><span>or paste any address</span><input id="wl-dst" data-wl="dstIn" class="num" placeholder="0x…" value="${esc(WL.dstIn)}" autocomplete="off"></label>`}
            <div class="wl-amt">
              <label class="wl-in"><span>Amount from each source</span><input id="wl-amt" data-wl="amt" class="num" inputmode="decimal" placeholder="0.01" value="${esc(WL.max ? "" : WL.amt)}" ${WL.max ? "disabled" : ""}></label>
              <button class="wl-max${WL.max ? " on" : ""}" data-act="wlmax">Max</button>
            </div>
            <p class="wl-note">${WL.max ? "Max sends each source's whole balance minus the network fee." : "Each source sends this amount in ETH."} Transfers are sent on ${esc(CHAIN.name)} and can't be undone.</p>
          </div>
        </div>
      </section>
    </div>`;
  }
  const wlPaint = () => { if (route().name === "portfolio") render(); };
  async function wlTransfer() {
    const dst = WL.dst || WL.dstIn.trim();
    if (!isAddr(dst)) throw new Error("Destination address is not valid.");
    const srcs = WL.src.filter((a) => !same(a, dst));
    WL.busy = true; wlPaint();
    let ok = 0;
    try {
      for (const a of srcs) {
        try {
          const signer = await Wallet.signer(a);
          if (!same(await signer.getAddress(), a)) throw new Error(`Switch your browser wallet to ${short(a)} first.`);
          const bal = await netProvider.getBalance(a);
          const fd = await netProvider.getFeeData();
          const gas = ((await netProvider.estimateGas({ from: a, to: dst, value: 1n })) * 13n) / 10n;
          const fee = fd.maxFeePerGas ? { maxFeePerGas: fd.maxFeePerGas, maxPriorityFeePerGas: fd.maxPriorityFeePerGas || 0n } : { gasPrice: fd.gasPrice };
          const reserve = gas * (fd.maxFeePerGas || fd.gasPrice);
          const value = WL.max ? bal - reserve : parseAmount(WL.amt);
          if (value == null || value <= 0n) throw new Error(`${wlName(a)}: not enough ETH to cover the network fee.`);
          if (value + reserve > bal) throw new Error(`${wlName(a)}: balance too low for ${fmtEth(value, 4)} ETH plus fee.`);
          const tx = await signer.sendTransaction({ to: dst, value, gasLimit: gas, ...(Vault.isMine(a) && !(S.ext && same(a, S.ext)) ? fee : {}) });
          toast(`${wlName(a)} → ${wlName(dst)}: ${fmtEth(value, 4)} ETH sent`, txUrl(tx.hash));
          await waitTx(tx); ok++;
        } catch (e) { if (errText(e) !== t("rejected")) toast(errText(e), "", true); }
      }
    } finally {
      WL.busy = false;
      if (ok) WL.src = [];
      await loadWalletData();
      refresh();
    }
  }
  async function useWallet(a) {
    if (S.ext && same(a, S.ext)) { S.active = null; LS.del("callit.active"); S.account = S.ext; }
    else { await Vault.unlock(); S.active = a; LS.set("callit.active", a); S.account = a; }
    S.positions = new Map(); S.eth = 0n; S.creatorFees = 0n; S.rwAt = 0;
    toast("Trading with " + wlName(a));
    await refresh();
  }

  // ═════════════════════════════ admin ═════════════════════════════
  // Shown only to the wallet whose account ID is `admin` in config.js. Every change is a transaction that the
  // rewards contract accepts only from its owner, so hiding the tab is not what protects it.
  const ADMIN_ID = String(CFG.admin || "");
  const HUB_OLD = (CFG.hubOld || {})[CHAIN_ID] || "";
  const isAdmin = () => !!(ADMIN_ID && S.account && idOf(S.account) === ADMIN_ID);
  const AD = { list: null, q: "", sel: null, det: null, owner: null, v2: null, busy: "", at: 0, imp: null };
  async function scanLogs(contract, filter, from = FROM_BLOCK) {
    try { return await contract.queryFilter(filter, from, "latest"); } catch (e) {
      const head = await netProvider.getBlockNumber(), out = [];
      for (let a = from; a <= head; a += 2000000) out.push(...(await contract.queryFilter(filter, a, Math.min(head, a + 1999999))));
      return out;
    }
  }
  async function loadAdmin(force) {
    if (!LIVE || !S.loaded) return;
    if (!force && AD.list && Date.now() - AD.at < 30000) return;
    try { await loadAdminInner(); } catch (e) { console.error(e); if (!AD.list) AD.list = []; toast("Could not load the people list. Press Refresh.", "", true); }
  }
  async function loadAdminInner() {
    if (hubRead) { try { AD.owner = await hubRead.owner(); AD.v2 = true; } catch { AD.v2 = false; AD.owner = null; } S.hubV2 = AD.v2; }
    try { AD.vault = await loadVault(null); } catch { AD.vault = null; }
    try { const m = new ethers.Contract(ADDRESS, ABI, netProvider); const [vault, share, paid] = await Promise.all([m.rewardsVault(), m.rewardsShareBps(), m.rewardsPaid()]); AD.auto = { v2: true, vault, share: Number(share), paid }; } catch { AD.auto = { v2: false }; }
    if (HUB_OLD && AD.oldCount == null) { try { AD.oldCount = Number(await new ethers.Contract(HUB_OLD, HUB_ABI, netProvider).profileCount()); } catch { AD.oldCount = 0; } }
    const n = S.info.accountCount || 0;
    const [addrs, stats] = n ? await Promise.all([api.loadAddrs(0, n), api.loadLeaders(n)]) : [[], []];
    const st = new Map(stats.map((x) => [x.addr.toLowerCase(), x]));
    // wallets that only picked a username (never traded) come from the rewards contract's events
    let extra = [];
    if (hubRead) {
      try {
        if (Site.on()) { const j = await Site.api("op=all"); (j.profiles || []).sort((a, b) => a.joined - b.joined).forEach((p) => { Site.cache.set(p.addr, p); extra.push(ethers.getAddress(p.addr)); }); }
        else { const c = new ethers.Contract(HUB, HUB_ABI, netProvider); extra = (await scanLogs(c, c.filters.NameSet())).map((l) => l.args[0]); }
      } catch (e) { console.warn("names", e); }
    }
    const seen = new Set(addrs.map((a) => a.toLowerCase()));
    if (S.account) extra.push(S.account);
    const all = [...addrs, ...extra.filter((a) => !seen.has(a.toLowerCase()) && seen.add(a.toLowerCase()))];
    const prof = [];
    for (let i = 0; i < all.length; i += 25) prof.push(...(await Promise.all(all.slice(i, i + 25).map((a) => (hubRead ? Promise.all([hubRead.profileOf(a).catch(() => null), boostOf(a), AD.v2 ? hubRead.bonusXp(a).then(Number).catch(() => 0) : 0]) : [null, 0, 0])))));
    AD.list = all.map((a, i) => {
      const s0 = st.get(a.toLowerCase()) || { trades: 0, volume: 0n, marketsCreated: 0, creatorEarned: 0n, creatorVolume: 0n };
      const [p, boost, bonus] = prof[i];
      const xp = p ? Number(p.xp) : 0;
      return { addr: a, order: i + 1, name: p ? p.name : "", refs: p ? Number(p.referrals) : 0, referrer: p ? p.referrer : "", xp, boost, bonus, eff: effXp(xp, boost), rank: rankOfXp(effXp(xp, boost)), ...s0, onChain: i < addrs.length };
    }).reverse();
    for (const x of AD.list) if (x.name) S.names.set(x.addr.toLowerCase(), x.name);
    AD.at = Date.now();
    if (AD.sel) await loadAdminDetail(AD.sel);
  }
  async function loadAdminDetail(a) {
    const [acc, bal] = await Promise.all([api.loadAccount(a, S.markets.length), netProvider.getBalance(a)]);
    AD.det = { addr: a, bal, positions: acc.positions, creatorFees: acc.creatorFees };
  }
  const adminCan = () => AD.v2 && AD.owner && same(AD.owner, S.account);
  function adminMarketsHtml() {
    if (!isOwner()) return "";
    const waiting = S.markets.filter((m) => statusOf(m) === "closed");
    return `<div class="ad-card"><h3>Markets</h3>
      <div class="ad-kv"><span>Protocol fees (your 1%)</span><b class="num">${fmtEth(S.info.protocolFees, 5)} ETH</b></div>
      <div class="ad-kv"><button class="btn sm" data-act="wproto" ${S.info.protocolFees === 0n || S.busy ? "disabled" : ""}>Withdraw to me</button>${VAULT ? `<button class="btn primary sm" data-act="wprotovault" ${S.info.protocolFees === 0n || S.busy ? "disabled" : ""}>Send all to XP rewards</button>` : ""}</div>
      ${VAULT ? `<form class="ad-f" data-adf="vsplit"><label>Or share them: % that goes to XP rewards (the rest goes to you)</label><div><input name="v" class="num" inputmode="numeric" value="${LS.get("quorum.split") || "20"}" ${S.info.protocolFees === 0n || S.busy ? "disabled" : ""}><button class="btn sm" ${S.info.protocolFees === 0n || S.busy ? "disabled" : ""}>Share fees</button></div></form>` : ""}
      <h4>${t("toResolve")}</h4>
      ${waiting.length ? waiting.map((m) => `<a class="ad-q" href="#/market/${m.id}">${esc(m.question)}<span class="dim">${t("ended")} ${fmtDate(m.closeTime)}</span></a>`).join("") : `<p class="soft">${t("nothingToResolve")}</p>`}</div>`;
  }
  function adminAvatarsHtml() {
    if (Site.on() || (AVATARS && !AD.avNew)) return "";
    const a = AD.avNew || "";
    return `<div class="ad-card${a ? "" : " warn"}"><h3>Profile pictures</h3>
      ${a ? `<p>Contract deployed. Put this address in <code>avatars</code> in config.js (or send it to me) so everyone sees the photos. On this browser they already work.</p><code class="addr">${esc(a)}</code><button class="btn primary sm" data-act="copyv" data-v="${esc(a)}">${t("copy")}</button>`
        : `<p>Photos are stored on-chain in a small contract. Deploy it once (you pay the network fee, then each user pays for their own photo).</p><button class="btn primary sm" data-act="avdeploy" ${AD.busy ? "disabled" : ""}>${AD.busy === "av" ? "Deploying…" : "Turn on profile pictures"}</button>`}</div>`;
  }
  const UP = (() => { try { return JSON.parse(LS.get("quorum.up")) || {}; } catch { return {}; } })();
  function adminAutoHtml() {
    if (Site.on()) return `<div class="ad-card"><h3>Profiles and XP</h3><p>Usernames, photos, referrals, XP and ranks are saved by the site: free for everyone, no wallet fee. XP from trades is counted automatically.</p></div>`;
    if (!isOwner() && !UP.markets) return "";
    if (AD.auto && AD.auto.v2) {
      const a = AD.auto;
      return `<div class="ad-card"><h3>Automatic XP rewards</h3><p>${a.vault && a.vault !== ethers.ZeroAddress ? `On every trade, <b>${a.share / 100}%</b> of the protocol fee goes straight to the XP rewards vault. Paid so far: <b class="num">${fmtEth(a.paid, 5)} ETH</b>.` : "No vault is linked yet."}</p>
        <form class="ad-f" data-adf="autoshare"><label>Share of your fees that goes to XP rewards (%)</label><div><input name="v" class="num" inputmode="numeric" value="${a.share / 100}" ${AD.busy ? "disabled" : ""}><button class="btn primary sm" ${AD.busy || !VAULT ? "disabled" : ""}>Save</button></div></form></div>`;
    }
    if (UP.done) return `<div class="ad-card"><h3>Upgrade done</h3><p>Send me these three addresses (or put them in config.js: <code>contracts</code>, <code>hub</code>, <code>vault</code>). Until then the site still uses the old contracts.</p>
      <code class="addr">Markets: ${esc(UP.markets)}\nRewards: ${esc(UP.hub)}\nVault: ${esc(UP.vault)}</code><button class="btn primary sm" data-act="copyv" data-v="Markets: ${esc(UP.markets)} Rewards: ${esc(UP.hub)} Vault: ${esc(UP.vault)}">Copy all</button></div>`;
    const step = UP.vault ? 3 : UP.hub ? 2 : UP.markets ? 1 : 0;
    return `<div class="ad-card warn"><h3>Make XP rewards automatic</h3>
      <p>Publishes a new version of the contracts where a share of your 1% goes to the XP rewards vault by itself on every trade, with no click from you. 4 transactions, you only pay the network fee. Nobody has traded yet, so nothing is lost; you will set your username again afterwards.</p>
      <form class="ad-f" data-adf="upgrade"><label>Share of your fees for XP rewards (%)</label><div><input name="v" class="num" inputmode="numeric" value="20" ${AD.busy ? "disabled" : ""}><button class="btn primary sm" ${AD.busy ? "disabled" : ""}>${AD.busy === "up" ? `Step ${AD.upStep || step + 1} of 4…` : step ? `Continue (step ${step + 1} of 4)` : "Upgrade"}</button></div></form></div>`;
  }
  async function runUpgrade(pct) {
    const save = () => LS.set("quorum.up", JSON.stringify(UP));
    const signer = await Wallet.signer();
    const dep = async (abi, code, args) => { const tx = await sendTx(signer, await new ethers.ContractFactory(abi, code, signer).getDeployTransaction(...args)); toast(t("sent"), txUrl(tx.hash)); const rc = await waitTx(tx); if (!rc || !rc.contractAddress || rc.status === 0) throw new Error("A deployment failed on-chain."); return rc.contractAddress; };
    AD.busy = "up";
    try {
      if (!UP.markets) { AD.upStep = 1; render(); UP.markets = await dep(ABI, BYTECODE, [[], [], [], []]); save(); }
      if (!UP.hub) { AD.upStep = 2; render(); UP.hub = await dep(HUB_ABI, HUB_BYTECODE, [UP.markets]); save(); }
      if (!UP.vault) { AD.upStep = 3; render(); UP.vault = await dep(V_ABI, V_BYTECODE, [UP.hub, AD.vault ? AD.vault.rate : 10n ** 12n]); save(); }
      AD.upStep = 4; render();
      const m = new ethers.Contract(UP.markets, ABI, signer);
      const tx = await sendTx(signer, await m.setRewards.populateTransaction(UP.vault, pct * 100)); toast(t("sent"), txUrl(tx.hash)); await waitTx(tx);
      UP.done = true; save(); toast("Upgrade complete");
    } finally { AD.busy = ""; AD.upStep = 0; render(); }
  }
  function adminVaultHtml() {
    if (!S.hub.on || AD.v2 === false || Site.on()) return "";
    const V = AD.vault;
    if (!VAULT) {
      const a = AD.vNew || "";
      return `<div class="ad-card${a ? "" : " warn"}"><h3>XP rewards vault</h3>
        ${a ? `<p>Vault deployed. Put this address in <code>vault</code> in config.js (or send it to me), then fund it here.</p><code class="addr">${esc(a)}</code><button class="btn primary sm" data-act="copyv" data-v="${esc(a)}">${t("copy")}</button>`
          : `<p>Lets everyone claim ETH for their points. Points follow the rank, and you fund the vault (for example with protocol fees). Set the starting rate:</p>
          <form class="ad-f" data-adf="vdeploy"><label>ETH paid per 1,000 points</label><div><input name="v" class="num" inputmode="decimal" value="0.001"><button class="btn primary sm" ${AD.busy ? "disabled" : ""}>${AD.busy === "vault" ? "Deploying…" : "Deploy vault"}</button></div></form>`}</div>`;
    }
    if (!V) return "";
    const own = same(V.owner, S.account), dis = !own || AD.busy ? "disabled" : "";
    return `<div class="ad-card"><h3>XP rewards vault</h3>
      <div class="ad-kv"><span>Balance</span><b class="num">${fmtEth(V.bal, 5)} ETH</b><span>Paid so far</span><b class="num">${fmtEth(V.paid, 5)} ETH</b></div>
      <form class="ad-f" data-adf="vrate"><label>ETH per 1,000 points (0 pauses claims)</label><div><input name="v" class="num" inputmode="decimal" value="${ethers.formatEther(V.rate * 1000n)}" ${dis}><button class="btn primary sm" ${dis}>Save</button></div></form>
      <form class="ad-f" data-adf="vfund"><label>Add ETH to the vault</label><div><input name="v" class="num" inputmode="decimal" placeholder="0.05" ${dis}><button class="btn primary sm" ${dis}>Fund</button></div></form>
      <form class="ad-f" data-adf="vwithdraw"><label>Take ETH back</label><div><input name="v" class="num" inputmode="decimal" placeholder="0.01" ${dis}><button class="btn sm" ${dis}>Withdraw</button></div></form>
      ${own ? "" : `<p>Owned by ${short(V.owner)}.</p>`}</div>`;
  }
  function adminSetupHtml() {
    if (!S.hub.on) return `<div class="ad-card warn"><h3>Rewards contract</h3><p>No rewards contract is set in config.js.</p></div>`;
    if (AD.v2 === null) return "";
    if (!AD.v2) {
      const d = S.hubDep;
      return `<div class="ad-card warn"><h3>Turn on admin controls</h3>
        <p>Your current rewards contract (${short(HUB)}) was deployed before admin controls existed, so XP, rewards and usernames can't be changed on it. Deploy the new version once: it gives your wallet those controls. Then copy its address into <code>hub</code> in config.js (or send it to me) and import the existing profiles here.</p>
        ${d.address ? `<code class="addr">${esc(d.address)}</code><div class="l-row"><button class="btn primary sm" data-act="copyv" data-v="${esc(d.address)}">${t("copy")}</button></div>`
          : `<button class="btn primary sm" data-act="deployhub" ${d.busy ? "disabled" : ""}>${d.busy ? "Deploying…" : "Deploy rewards contract v2"}</button>`}
        ${d.err ? `<p class="err">${esc(d.err)}</p>` : ""}</div>`;
    }
    if (!adminCan()) return `<div class="ad-card warn"><h3>Not the owner</h3><p>The rewards contract belongs to ${short(AD.owner)}. Switch to that wallet to edit XP, rewards and usernames.</p></div>`;
    if (HUB_OLD && !same(HUB_OLD, HUB) && AD.oldCount > 0 && !LS.get("callit.imported." + HUB.toLowerCase())) {
      return `<div class="ad-card"><h3>Import old profiles</h3><p>Copy usernames and referrals from the previous rewards contract (${short(HUB_OLD)}) into this one.</p>
        <button class="btn primary sm" data-act="adimport" ${AD.busy ? "disabled" : ""}>${AD.busy === "import" ? "Importing…" : "Import profiles"}</button>${AD.imp ? `<p class="soft">${esc(AD.imp)}</p>` : ""}</div>`;
    }
    return "";
  }
  function adminDetailHtml() {
    const a = AD.sel; if (!a) return `<div class="ad-empty">${WI.to}<span>Pick someone on the left to see their portfolio and edit their XP, rewards and username.</span></div>`;
    const x = (AD.list || []).find((y) => same(y.addr, a)) || { addr: a, xp: 0, rank: 0, boost: 0, bonus: 0, name: "", refs: 0, trades: 0, volume: 0n, marketsCreated: 0, creatorEarned: 0n };
    const d = AD.det && same(AD.det.addr, a) ? AD.det : null;
    let pos = '<div class="skel" style="height:120px"></div>';
    if (d) {
      const rows = [...d.positions.entries()].map(([id, p]) => { const m = marketById(id); if (!m) return ""; const v = positionValue(m, p); return `<tr><td><a class="lnk" href="#/market/${id}">${esc(m.question)}</a></td><td>${p.yes > 0n ? `<span class="tag yes">Yes</span> <span class="num">${fmtShares(p.yes)}</span>` : ""} ${p.no > 0n ? `<span class="tag no">No</span> <span class="num">${fmtShares(p.no)}</span>` : ""}</td><td class="r num">${fmtEth(v, 4)} ETH</td><td>${statusTag(m) || `<span class="tag">${t("open")}</span>`}</td></tr>`; }).join("");
      pos = rows ? `<table class="tb"><thead><tr><th>Market</th><th>Shares</th><th class="r">Value</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table>` : `<p class="soft">No open positions.</p>`;
    }
    const can = adminCan(), dis = !can || AD.busy ? "disabled" : "";
    const pts = pointsOf(effXp(x.xp, x.boost));
    return `<div class="ad-det">
      <div class="ad-who">${avatar(a, 52)}${isKol(a) ? '<span class="kol-badge">KOL</span>' : ""}${pfpUrl(a) ? `<button class="btn sm ad-rmpfp" data-act="adrmpfp" title="Remove this profile picture">Remove photo</button>` : ""}<div><b>${x.name ? "@" + esc(x.name) : short(a)}</b><div class="ad-notches">${notch("ID", idOf(a), "copyv", idOf(a), "Copy ID")}${notch("Address", short(a), "copyv", a, t("copy"))}<a class="btn sm" href="${esc(addrUrl(a))}" target="_blank" rel="noopener">Explorer ↗</a></div></div></div>
      <div class="ad-stats">
        <div><span>Balance</span><b class="num">${d ? fmtEth(d.bal, 4) : "…"} ETH</b></div>
        <div><span>Rank</span><b>${rankTag(x.rank)}</b></div>
        <div><span>XP</span><b class="num">${x.eff.toLocaleString("en-US")}</b><em class="num">${x.xp.toLocaleString("en-US")} base${x.bonus ? ` (+${x.bonus.toLocaleString("en-US")} admin)` : ""}${x.boost ? ` × ${(1 + x.boost / 100).toFixed(2)}` : ""}</em></div>
        <div><span>Points</span><b class="num">${pts.toLocaleString("en-US")}</b><em class="num">${RANKS[x.rank].x}X rank multiplier</em></div>
        <div><span>Trades</span><b class="num">${x.trades}</b></div>
        <div><span>Volume</span><b class="num">${fmtEth(x.volume, 3)} ETH</b></div>
        <div><span>Questions</span><b class="num">${x.marketsCreated}</b></div>
        <div><span>Creator earned</span><b class="num">${fmtEth(x.creatorEarned, 4)} ETH</b></div>
        <div><span>Referrals</span><b class="num">${x.refs}</b></div>
      </div>
      <div class="ad-edit">
        <h4>Edit this account</h4>
        <div class="ad-f"><label>KOL</label><div>${isKol(a) ? `<span class="kol-badge">${TROPHY} KOL</span><button type="button" class="btn sm" data-act="adkoloff" data-v="${a}" ${KOL_CFG.has(a.toLowerCase()) ? "disabled" : ""}>Remove KOL</button>` : `<button type="button" class="btn primary sm" data-act="adkolon" data-v="${a}">${TROPHY} Make KOL</button>`}</div></div>
        <form class="ad-f" data-adf="name"><label>Username</label><div><input id="ad-name" name="v" value="${esc(x.name)}" placeholder="a-z 0-9 _ (3 to 16)" ${dis}><button class="btn primary sm" ${dis}>Save</button>${x.name ? `<button type="button" class="btn sm" data-act="adclear" ${dis}>Remove</button>` : ""}</div></form>
        <form class="ad-f" data-adf="rank"><label>Rank</label><div><select name="v" ${dis}>${RANKS.map((r, i) => `<option value="${i}" ${i === x.rank ? "selected" : ""}>${r.n} · ${r.x}X · from ${xpTable()[i].toLocaleString("en-US")} XP</option>`).join("")}</select><button class="btn primary sm" ${dis}>Apply</button></div></form>
        <form class="ad-f" data-adf="xp"><label>Add XP</label><div><input id="ad-xp" name="v" inputmode="numeric" placeholder="500" ${dis}><button class="btn primary sm" ${dis}>Add</button><button type="button" class="btn sm" data-act="adresetxp" ${dis || (!x.bonus ? "disabled" : "")}>Reset to 0</button></div><small>Given by admin so far: ${x.bonus.toLocaleString("en-US")} XP</small></form>
        <form class="ad-f" data-adf="boost"><label>XP boost</label><div><input id="ad-boost" name="v" inputmode="numeric" value="${x.boost || ""}" placeholder="0" ${dis}><span class="ad-unit">%</span><button class="btn primary sm" ${dis}>Save</button></div><small>Multiplies all their XP: 100% doubles it. Raises rank and points together.</small></form>
        ${!can ? `<p class="ad-note warn">Connect the admin wallet to edit.</p>` : AD.busy ? `<p class="ad-note">${Site.on() ? "Sign the message in your wallet…" : "Confirm the transaction in your wallet…"}</p>` : `<p class="ad-note">${Site.on() ? "Free: you only sign a message." : "Each change is a transaction (network fee). Turn on free mode in Settings."}</p>`}
      </div>
      <h4>Portfolio</h4>${pos}
    </div>`;
  }
  function pageAdmin() {
    if (!isAdmin()) return `<div class="wrap"><div class="empty"><b>Not available</b></div></div>`;
    const tab = AD.tab || "people", site = Site.on();
    const q = AD.q.toLowerCase().trim();
    const list = (AD.list || []).filter((x) => !q || x.addr.toLowerCase().includes(q) || (x.name || "").toLowerCase().includes(q) || idOf(x.addr).includes(q));
    const waiting = S.markets.filter((m) => statusOf(m) === "closed").length;
    const tabs = [["people", "People", AD.list ? AD.list.length : ""], ["kols", "KOLs", KOL.size || ""], ["markets", "Markets", waiting || ""], ["settings", "Settings", ""]].map(([k, l, n]) => `<button data-act="adtab" data-v="${k}" aria-pressed="${tab === k}">${l}${n !== "" ? `<i class="num">${n}</i>` : ""}</button>`).join("");
    const head = `<header class="ad-top"><nav class="ad-tabs">${tabs}</nav><span class="sp"></span>
      <span class="ad-mode ${site ? "ok" : ""}" title="${site ? "Profile changes are saved by the site: free, you only sign." : "Each change is a transaction from your wallet."}"><i></i>${site ? "Free mode · site database" : "On-chain mode · each change is a transaction"}</span>
      <button class="btn sm" data-act="adreload">${AD.list ? "Refresh" : "Loading…"}</button></header>`;
    let body;
    if (tab === "kols") {
      const rows = [...KOL.entries()].map(([a, l]) => `<div class="ad-row kolr" data-act="adkolpick" data-v="${a}"><span class="kol-ic">${TROPHY}</span><span class="ad-u">${avatar(a, 28)}<span><b>${nameHtml(a, l ? l : "")}</b><i class="num">${short(a)}${KOL_CFG.has(a) ? " · from config.js" : ""}</i></span></span><span class="r">${KOL_CFG.has(a) ? "" : `<button class="btn sm" data-act="adkoloff" data-v="${a}">Remove</button>`}</span></div>`).join("");
      body = `<div class="ad-single"><div class="ad-card"><h3>${TROPHY} KOLs</h3><p>KOLs get a diamond username and a trophy on every trade, in the tracker and in the leaderboards. ${site ? "Changes are saved by the site and seen by everyone right away." : "The site database is not connected yet: KOLs you add here are only shown to you. Connect it (Settings) or send me the addresses to put in config.js."}</p>
        <form class="ad-f kol-f" data-adf="kol"><div><input name="v" placeholder="Wallet address 0x… or @username"><input name="l" placeholder="Display name (optional)"><button class="btn primary sm">Add KOL</button></div></form></div>
        <div class="ad-card kol-list">${rows || `<p>No KOL yet.</p>`}</div></div>`;
    }
    else if (tab === "markets") body = `<div class="ad-single">${adminMarketsHtml() || `<div class="ad-card"><h3>Markets</h3><p>Connect the wallet that owns the markets contract to withdraw fees and resolve questions.</p></div>`}</div>`;
    else if (tab === "settings") body = `<div class="ad-single">
        <div class="ad-card ${site ? "" : "warn"}"><h3>Free profiles and XP</h3>${site
          ? `<p>Connected. Usernames, photos, referrals, XP and ranks are saved by the site. Nobody pays a fee; XP from trades is counted automatically.</p>`
          : `<p>Not connected yet, so every username, photo and XP change is still a transaction with a network fee. To make it free and automatic:</p><ol><li>Vercel → project <b>grillzv-482q</b> → <b>Storage</b></li><li>Create an <b>Upstash Redis</b> database (free plan) and connect it to the project</li><li><b>Deployments</b> → ⋯ → <b>Redeploy</b></li></ol><p>The site switches by itself after that.</p>`}</div>
        ${site ? "" : adminSetupHtml() + adminAvatarsHtml() + adminVaultHtml()}</div>`;
    else {
      const rows = list.map((x) => `<div class="ad-row${same(x.addr, AD.sel) ? " sel" : ""}" data-act="adpick" data-v="${x.addr}">
        <span class="num dim">${x.order}</span>
        <span class="ad-u">${avatar(x.addr, 28)}<span><b>${nameHtml(x.addr, x.name ? "@" + x.name : "")}</b><i class="num">${short(x.addr)} · ID ${idOf(x.addr)}</i></span></span>
        <span>${rankTag(x.rank, 12)}</span>
        <span class="r num">${x.eff.toLocaleString("en-US")}</span>
        <span class="r num">${x.trades}</span>
        <span class="r num">${fmtEth(x.volume, 3)}</span>
        <span class="r num">${x.marketsCreated}</span>
      </div>`).join("");
      body = `<div class="ad-split"><section class="ad-left">
          <div class="ad-find"><label class="col-search">${I.search}<input id="ad-q" data-adq="1" placeholder="Search by name, address or ID" value="${esc(AD.q)}" autocomplete="off"></label><span class="dim num">${list.length} of ${AD.list ? AD.list.length : 0}</span></div>
          <div class="ad-th"><span>#</span><span>User</span><span>Rank</span><span class="r">XP</span><span class="r">Trades</span><span class="r">Volume</span><span class="r">Questions</span></div>
          <div class="ad-rows">${AD.list == null ? '<div class="skel" style="height:300px;margin:12px"></div>' : rows || `<p class="wl-none">${q ? "No match." : "Nobody yet."}</p>`}</div>
        </section>
        <section class="ad-right">${adminDetailHtml()}</section></div>`;
    }
    return `<div class="ad-page">${head}${body}</div>`;
  }
  async function setKol(addr, on, label) {
    const a = addr.toLowerCase();
    if (on) KOL.set(a, label || ""); else KOL.delete(a);
    const local = (() => { try { return JSON.parse(LS.get("quorum.kols.local")) || {}; } catch { return {}; } })();
    if (on) local[a] = label || ""; else delete local[a];
    LS.set("quorum.kols.local", JSON.stringify(local));
    render();
    if (Site.on()) { try { await Site.post("admin", "Quorum admin action", { target: addr, kol: !!on, kolLabel: label || "" }); toast(on ? "KOL added for everyone" : "KOL removed"); } catch (e) { toast(errText(e), "", true); } }
    else toast(on ? "KOL added (only on this browser until the site database is connected)" : "KOL removed");
  }
  async function vaultAdmin(method, args, value) {
    AD.busy = "vault"; render();
    try { await vaultSend(method, args, value); toast("Saved on-chain"); }
    finally { AD.busy = ""; try { AD.vault = await loadVault(null); } catch {} S.rwAt = 0; render(); }
  }
  async function adminTx(label, method, args, after) {
    if (!adminCan()) throw new Error("Only the rewards contract owner can do this.");
    AD.busy = label; render();
    try { await Hub.send(method, args); toast(Site.on() ? "Saved" : "Saved on-chain"); if (after) after(); }
    finally { AD.busy = ""; await loadAdmin(true); S.rwAt = 0; if (same(AD.sel, S.account) && hubRead) { try { Object.assign(S.hub, await Hub.load(S.account)); } catch {} } render(); }
  }
  async function adminImport() {
    const old = new ethers.Contract(HUB_OLD, HUB_ABI, netProvider);
    AD.busy = "import"; AD.imp = "Reading the old contract…"; render();
    try {
      let cands = (AD.list || []).map((x) => x.addr);
      try { cands = [...new Set([...cands, ...(await scanLogs(old, old.filters.NameSet())).map((l) => l.args[0])])]; } catch {}
      const profs = await Promise.all(cands.map((a) => old.profileOf(a).catch(() => null)));
      const rows = cands.map((a, i) => ({ a, p: profs[i] })).filter((x) => x.p && (x.p.name || x.p.referrer !== ethers.ZeroAddress));
      // referrers first so referral counts are rebuilt in order
      for (let i = 0; i < rows.length; i += 40) {
        const b = rows.slice(i, i + 40);
        AD.imp = `Importing ${Math.min(i + 40, rows.length)} of ${rows.length}…`; render();
        await Hub.send("importProfiles", [b.map((x) => x.a), b.map((x) => x.p.name), b.map((x) => x.p.referrer)]);
      }
      LS.set("callit.imported." + HUB.toLowerCase(), "1");
      toast(`Imported ${rows.length} profiles`);
      AD.imp = "";
    } finally { AD.busy = ""; await loadAdmin(true); render(); }
  }

  // ═════════════════════════════ portfolio: spot ═════════════════════════════
  // Everything here is rebuilt from your on-chain trades (latest 400 per market) and claims.
  const SP = { for: null, at: 0, trades: [], claims: [], range: LS.get("callit.pfrange") || "7d", tab: "active", view: "pnl", month: 0, day: "" };
  const RANGE = { "1d": 86400, "7d": 7 * 86400, "30d": 30 * 86400, max: Infinity };
  const toE = (w) => Number(ethers.formatEther(w || 0n));
  const loadSpotLists = (ms, who) => Promise.all(ms.map((m) => api.loadTrades(m.id, m.tradeCount).then((xs) => xs.filter((x) => same(x.trader, who)).map((x) => ({ ...x, marketId: m.id })))));
  async function loadSpot(force) {
    if (!S.account || !S.loaded) return;
    if (!force && SP.for === S.account && Date.now() - SP.at < 30000) return;
    const who = S.account;
    const ms = S.markets.filter((m) => m.tradeCount > 0);
    let lists;
    try { lists = await loadSpotLists(ms, who); SP.err = false; } catch (e) { console.error(e); if (who === S.account && SP.for !== who) { SP.err = true; } return; }
    let claims = [];
    try {
      const c = new ethers.Contract(ADDRESS, ABI, netProvider);
      const logs = await scanLogs(c, c.filters.Claimed(null, who));
      claims = await Promise.all(logs.map(async (l) => { const b = await netProvider.getBlock(l.blockNumber); return { marketId: Number(l.args[0]), eth: l.args[2], time: b ? b.timestamp : 0, hash: l.transactionHash }; }));
    } catch (e) { console.warn("claims", e); }
    if (who !== S.account) return;
    SP.trades = lists.flat().sort((a, b) => a.time - b.time); SP.claims = claims; SP.for = who; SP.at = Date.now();
  }
  // per market: bought, sold, realized and remaining cost, using average cost per side
  function spotBook(T) {
    T = T || { trades: SP.trades, claims: SP.claims, positions: S.positions, who: S.account };
    const book = new Map(), realizedPts = [];
    const get = (id) => { if (!book.has(id)) book.set(id, { id, bought: 0, sold: 0, claimed: 0, realized: 0, cost: { yes: 0, no: 0 }, sh: { yes: 0, no: 0 }, first: 0, last: 0, buys: 0, sells: 0 }); return book.get(id); };
    for (const x of T.trades) {
      const b = get(x.marketId), side = x.isYes ? "yes" : "no", eth = toE(x.eth), sh = toE(x.shares);
      if (!b.first) b.first = x.time; b.last = x.time;
      if (x.isBuy) { b.bought += eth; b.cost[side] += eth; b.sh[side] += sh; b.buys++; }
      else {
        const avg = b.sh[side] > 0 ? b.cost[side] / b.sh[side] : 0, out = Math.min(b.cost[side], avg * sh), r = eth - out;
        b.sold += eth; b.cost[side] -= out; b.sh[side] = Math.max(0, b.sh[side] - sh); b.realized += r; b.sells++;
        realizedPts.push({ time: x.time, v: r });
      }
    }
    for (const c of T.claims) {
      const b = get(c.marketId), eth = toE(c.eth), cost = b.cost.yes + b.cost.no, r = eth - cost;
      b.claimed += eth; b.realized += r; b.cost = { yes: 0, no: 0 }; b.last = Math.max(b.last, c.time);
      realizedPts.push({ time: c.time, v: r });
    }
    const rows = [];
    for (const b of book.values()) {
      const m = marketById(b.id); if (!m) continue;
      const pos = T.positions.get(b.id) || { yes: 0n, no: 0n };
      const value = toE(m.outcome === 0 ? positionValue(m, pos) : claimableOf(m, pos, T.who));
      const left = b.cost.yes + b.cost.no;
      const unreal = (pos.yes > 0n || pos.no > 0n) ? value - left : 0;
      const pnl = b.realized + unreal, pctv = b.bought > 0 ? (pnl / b.bought) * 100 : 0;
      rows.push({ ...b, m, pos, value, unreal, pnl, pct: pctv, open: pos.yes > 0n || pos.no > 0n });
    }
    return { rows: rows.sort((a, b) => b.last - a.last), realizedPts: realizedPts.sort((a, b) => a.time - b.time) };
  }
  const inEur = () => S.cur === "EUR" && S.eur > 0;
  const money = (eth, dp = 4) => {
    if (inEur()) { const e = eth * S.eur, a = Math.abs(e); return (e < 0 ? "-" : "") + (a >= 1e6 ? (a / 1e6).toFixed(2) + "M" : a >= 1e4 ? (a / 1e3).toFixed(1) + "K" : a.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })) + " €"; }
    return (+eth.toFixed(dp)).toLocaleString("en-US", { maximumFractionDigits: dp }) + " ETH";
  };
  const curBtn = () => `<button class="sp-cur" data-act="curswap" title="Switch between euro and ETH">⇅ <b>${S.cur === "EUR" ? "EUR" : "ETH"}</b>${S.cur === "EUR" && !S.eur ? '<i class="dim"> (price loading)</i>' : ""}</button>`;
  const signed = (eth) => (eth > 0 ? "+" : eth < 0 ? "-" : "") + money(Math.abs(eth));
  const pnlCls = (v) => (v > 1e-12 ? "up" : v < -1e-12 ? "down" : "dim");
  function pnlChart(pts, from) {
    const now = nowS(), start = from === -Infinity ? (pts.length ? pts[0].time - 3600 : now - 86400) : from;
    let acc = 0; const series = [[start, 0]];
    for (const p of pts) { if (p.time < start) { acc += p.v; series[0][1] = acc; continue; } acc += p.v; series.push([p.time, acc]); }
    series.push([now, acc]);
    const W = 760, H = 220, xs = series.map((p) => p[0]), ys = series.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs, x0 + 1), lo = Math.min(0, ...ys), hi = Math.max(0, ...ys), span = hi - lo || 1;
    const X = (x) => ((x - x0) / (x1 - x0)) * W, Y = (y) => H - 12 - ((y - lo) / span) * (H - 24);
    let d = ""; series.forEach(([x, y], i) => { d += (i ? `H${X(x).toFixed(1)}V${Y(y).toFixed(1)}` : `M${X(x).toFixed(1)} ${Y(y).toFixed(1)}`); });
    const up = acc >= 0, col = up ? "var(--up, #20c35a)" : "var(--down, #f2547d)";
    return `<svg class="sp-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="#2a2d33" stroke-dasharray="3 4"/><path d="${d}V${Y(0)}H0Z" fill="${col}" opacity=".08"/><path d="${d}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }
  function heatmap() {
    const now = nowS(), grid = Array.from({ length: 7 }, () => new Array(24).fill(0));
    for (const x of SP.trades) if (now - x.time < 7 * 86400) { const d = new Date(x.time * 1000); grid[(d.getDay() + 6) % 7][d.getHours()]++; }
    const max = Math.max(1, ...grid.flat()), nd = new Date(), cd = (nd.getDay() + 6) % 7, ch = nd.getHours();
    return `<div class="sp-heat"><div class="sp-hd">${["M", "T", "W", "T", "F", "S", "S"].map((l) => `<i>${l}</i>`).join("")}</div><div class="sp-hg">${grid.map((row, r) => row.map((v, h) => `<i class="${r === cd && h === ch ? "now" : ""}" style="--a:${v ? 0.25 + (v / max) * 0.75 : 0}" title="${v} trade${v === 1 ? "" : "s"}"></i>`).join("")).join("")}</div><div class="sp-hx"><span>12a</span><span>6a</span><span>12p</span><span>6p</span></div></div>`;
  }
  const PnlCard = (() => {
    let media = null, raf = 0, el = null;
    const W = 1200, H = 675;
    function draw(cv, d) {
      const g = cv.getContext("2d"), up = d.pnl >= 0, col = up ? "#2fe39a" : "#ff5c7c";
      g.clearRect(0, 0, W, H);
      const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, "#111a44"); bg.addColorStop(.55, "#090b16"); bg.addColorStop(1, "#04050a");
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      if (media) { const mw = media.videoWidth || media.naturalWidth, mh = media.videoHeight || media.naturalHeight; if (mw && mh) { const k = Math.max(W / mw, H / mh); g.drawImage(media, (W - mw * k) / 2, (H - mh * k) / 2, mw * k, mh * k); } }
      const sh = g.createLinearGradient(0, 0, W, 0); sh.addColorStop(0, media ? "rgba(4,5,10,.92)" : "rgba(4,5,10,0)"); sh.addColorStop(.62, media ? "rgba(4,5,10,.55)" : "rgba(4,5,10,0)"); sh.addColorStop(1, "rgba(4,5,10,0)");
      g.fillStyle = sh; g.fillRect(0, 0, W, H);
      if (!media) { const gl = g.createRadialGradient(950, 140, 0, 950, 140, 520); gl.addColorStop(0, up ? "rgba(47,227,154,.22)" : "rgba(255,92,124,.2)"); gl.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gl; g.fillRect(0, 0, W, H); }
      // logo
      g.strokeStyle = "#fcfcfc"; g.lineWidth = 9; g.beginPath(); g.arc(86, 84, 20, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 8; g.beginPath(); g.moveTo(92, 90); g.lineTo(112, 110); g.stroke();
      g.fillStyle = "#fcfcfc"; g.textBaseline = "middle"; g.font = "600 30px Geist, sans-serif"; try { g.letterSpacing = "6px"; } catch {}
      g.fillText("QUORUM", 128, 86); try { g.letterSpacing = "-1px"; } catch {}
      // title (2 lines max)
      g.font = "500 38px Geist, sans-serif"; g.fillStyle = "#d6d8e2";
      const words = d.title.split(" "), lines = [""];
      for (const w of words) { const tline = (lines[lines.length - 1] + " " + w).trim(); if (g.measureText(tline).width > 760 && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = tline; }
      lines.slice(0, 2).forEach((l, i) => g.fillText(i === 1 && lines.length > 2 ? l + "…" : l, 64, 200 + i * 48));
      // pnl
      g.fillStyle = col; g.font = "600 130px Geist, sans-serif"; try { g.letterSpacing = "-5px"; } catch {}
      const big = signed(d.pnl); g.fillText(big, 58, 360);
      const bw = g.measureText(big).width; try { g.letterSpacing = "0px"; } catch {}
      g.font = "600 34px Geist, sans-serif";
      const pt = (d.pct >= 0 ? "+" : "") + d.pct.toFixed(2) + "%", pw = g.measureText(pt).width + 36;
      g.globalAlpha = .16; g.beginPath(); g.roundRect(Math.min(70 + bw + 24, W - pw - 60), 330, pw, 58, 12); g.fill(); g.globalAlpha = 1;
      g.fillText(pt, Math.min(70 + bw + 24, W - pw - 60) + 18, 360);
      // rows
      d.rows.forEach((r, i) => { g.font = "400 24px Geist, sans-serif"; g.fillStyle = "#9a9db0"; g.fillText(r[0], 64 + i * 250, 480); g.font = "500 32px Geist, sans-serif"; g.fillStyle = "#fcfcfc"; g.fillText(r[1], 64 + i * 250, 522); });
      // footer
      g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(64, 586, W - 128, 1);
      const P = S.hub.profile, nm = P && P.name ? "@" + P.name : short(S.account || "");
      g.font = "500 26px Geist, sans-serif"; g.fillStyle = "#fcfcfc"; g.fillText(nm, 64, 628);
      g.fillStyle = "#9a9db0"; g.textAlign = "right"; g.fillText((P && P.name ? refLink(P.name) : SITE_URL || location.host).replace(/^https?:\/\//, ""), W - 64, 628); g.textAlign = "left";
    }
    function close() { cancelAnimationFrame(raf); if (media && media.pause) media.pause(); if (el) el.remove(); el = null; }
    return {
      open(d) {
        close();
        el = document.createElement("div"); el.className = "modal-back";
        el.innerHTML = `<div class="modal pnl-m"><canvas width="${W}" height="${H}"></canvas>
          <div class="pnl-b"><button class="btn sm" data-p="media">${CARD_IC} Add image or video</button><button class="btn sm" data-p="clear">Remove background</button><button class="btn sm" data-p="sound" hidden>Sound on</button><span class="sp"></span><button class="btn sm" data-p="copy">Copy</button><button class="btn primary sm" data-p="save">Download</button><button class="btn sm" data-p="x">Close</button></div></div>`;
        document.body.appendChild(el);
        const cv = el.querySelector("canvas");
        const loop = () => { draw(cv, d); raf = requestAnimationFrame(loop); }; document.fonts.ready.then(loop);
        el.addEventListener("mousedown", (e) => { if (e.target === el) close(); });
        el.addEventListener("click", async (e) => {
          const b = e.target.closest("[data-p]"); if (!b) return;
          const k = b.dataset.p;
          if (k === "x") close();
          else if (k === "clear") { if (media && media.pause) media.pause(); media = null; el.querySelector('[data-p="sound"]').hidden = true; el.querySelector('[data-p="save"]').textContent = "Download"; }
          else if (k === "sound") { if (media && media.play) { media.muted = !media.muted; b.textContent = media.muted ? "Sound off" : "Sound on"; } }
          else if (k === "save" && media && media.play && window.MediaRecorder) {
            // record the animated card (with the video's sound unless it is switched off)
            b.disabled = true; b.textContent = "Recording…";
            try {
              const stream = cv.captureStream(30), v = media;
              if (!v.muted) { try { (v.captureStream ? v.captureStream() : v.mozCaptureStream()).getAudioTracks().forEach((tr) => stream.addTrack(tr)); } catch {} }
              const type = ["video/mp4;codecs=avc1,mp4a", "video/webm;codecs=vp9,opus", "video/webm"].find((x) => MediaRecorder.isTypeSupported(x)) || "";
              const rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 6e6 } : undefined), chunks = [];
              rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
              const done = new Promise((r) => (rec.onstop = r));
              v.currentTime = 0; await v.play().catch(() => {}); rec.start();
              await new Promise((r) => setTimeout(r, Math.min(20, v.duration || 8) * 1000));
              rec.stop(); await done;
              const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })); a.download = "quorum-pnl." + (rec.mimeType.includes("mp4") ? "mp4" : "webm"); a.click();
            } catch (e) { toast("Recording is not available in this browser.", "", true); }
            b.disabled = false; b.textContent = "Download video";
          }
          else if (k === "media") {
            const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*,video/*";
            inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; const url = URL.createObjectURL(f);
              const sb = el.querySelector('[data-p="sound"]'), dl = el.querySelector('[data-p="save"]');
              if (media && media.pause) media.pause();
              if (f.type.startsWith("video")) { const v = document.createElement("video"); v.src = url; v.muted = false; v.loop = true; v.playsInline = true; v.play().catch(() => { v.muted = true; v.play().catch(() => {}); sb.textContent = "Sound off"; }); media = v; sb.hidden = false; sb.textContent = "Sound on"; dl.textContent = "Download video"; }
              else { const im = new Image(); im.src = url; media = im; sb.hidden = true; dl.textContent = "Download"; } };
            inp.click();
          } else {
            draw(cv, d);
            const blob = await new Promise((r) => cv.toBlob(r, "image/png"));
            if (k === "save") { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "quorum-pnl.png"; a.click(); }
            else { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); toast("PnL card copied"); } catch { toast("Copy is not available in this browser. Use Download.", "", true); } }
          }
        });
      },
    };
  })();
  const CARD_IC = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.500" y="2.500" width="13" height="11" rx="2"/><circle cx="5.500" cy="6.300" r="1.300"/><path d="M1.500 11.500 5.500 8.500l3 2.500 2.500-2 3.500 3"/></svg>`;
  const EYE_IC = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.500"><path d="M1.500 8s2.400-4.500 6.500-4.500S14.500 8 14.500 8 12.100 12.500 8 12.500 1.500 8 1.500 8Z"/><circle cx="8" cy="8" r="2"/></svg>`;
  const CUBE_IC = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linejoin="round"><path d="M8 1.500 13.800 4.800v6.400L8 14.500 2.200 11.200V4.800z"/><path d="M2.200 4.800 8 8l5.800-3.200M8 8v6.500"/></svg>`;
  const CAL_IC = `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="3" width="12" height="11" rx="2"/><path d="M2 6.500h12M5.500 1.500v3M10.500 1.500v3"/></svg>`;
  const dayKey = (ts) => { const d = new Date(ts * 1000); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const fmtDay = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); };
  function calendarHtml(realizedPts, C, tag) {
    C = C || SP; tag = tag || "";
    const now = new Date(), base = new Date(now.getFullYear(), now.getMonth() + (C.month || 0), 1);
    const y = base.getFullYear(), mo = base.getMonth(), days = new Date(y, mo + 1, 0).getDate(), lead = (base.getDay() + 6) % 7;
    const per = new Map();
    const cell = (k) => { if (!per.has(k)) per.set(k, { n: 0, pnl: 0, vol: 0 }); return per.get(k); };
    for (const x of C.trades) { const c = cell(dayKey(x.time)); c.n++; c.vol += toE(x.eth); }
    for (const c of C.claims) cell(dayKey(c.time)).n++;
    for (const p of realizedPts) cell(dayKey(p.time)).pnl += p.v;
    let monthN = 0, monthPnl = 0, cells = "";
    for (let i = 0; i < lead; i++) cells += `<i class="cal-pad"></i>`;
    const today = dayKey(Date.now() / 1000);
    for (let d = 1; d <= days; d++) {
      const k = `${y}-${String(mo + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`, c = per.get(k);
      if (c) { monthN += c.n; monthPnl += c.pnl; }
      const cls = c ? (c.pnl > 1e-12 ? "win" : c.pnl < -1e-12 ? "loss" : "flat") : "";
      cells += `<button class="cal-d ${cls}${k === today ? " today" : ""}${C.day === k ? " sel" : ""}" data-act="spday" data-t="${tag}" data-v="${c ? k : ""}" ${c ? "" : "disabled"} title="${c ? `${c.n} trade${c.n === 1 ? "" : "s"} · volume ${money(c.vol)} · realized ${signed(c.pnl)}` : ""}">
        <span>${d}</span>${c ? `<b class="num">${c.n}</b>${Math.abs(c.pnl) > 1e-12 ? `<em class="num">${signed(c.pnl)}</em>` : ""}` : ""}</button>`;
    }
    const title = base.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    return `<div class="cal">
      <div class="cal-h"><button class="sp-ib" data-act="spmonth" data-t="${tag}" data-v="-1" title="Previous month">‹</button><b>${title}</b><button class="sp-ib" data-act="spmonth" data-t="${tag}" data-v="1" ${(C.month || 0) >= 0 ? "disabled" : ""} title="Next month">›</button><span class="sp">&nbsp;</span><span class="dim num">${monthN} trade${monthN === 1 ? "" : "s"}</span><span class="num ${pnlCls(monthPnl)}">${signed(monthPnl)}</span></div>
      <div class="cal-w">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => `<i>${w}</i>`).join("")}</div>
      <div class="cal-g">${cells}</div>
    </div>`;
  }
  function pageSpot() {
    if ((S.accErr && S.accFor !== S.account) || (SP.err && SP.for !== S.account) || (S.loadError && !S.loaded)) return loadFail("your portfolio");
    if (!S.loaded || S.accFor !== S.account || SP.for !== S.account) return `<div class="sp-grid">${'<div class="skel" style="height:260px"></div>'.repeat(3)}</div><div class="skel" style="height:360px;margin-top:12px"></div>`;
    const { rows, realizedPts } = spotBook(), span = RANGE[SP.range], from = span === Infinity ? -Infinity : nowS() - span;
    const open = rows.filter((r) => r.open), hist = rows.filter((r) => !r.open);
    const posVal = open.reduce((a, r) => a + r.value, 0), unreal = open.reduce((a, r) => a + r.unreal, 0), bal = toE(S.eth);
    const inR = (t0) => t0 >= from;
    const realizedR = realizedPts.filter((p) => inR(p.time)).reduce((a, p) => a + p.v, 0);
    const txR = SP.trades.filter((x) => inR(x.time)), buys = txR.filter((x) => x.isBuy).length, sells = txR.length - buys;
    const bucket = [0, 0, 0, 0, 0];
    for (const r of rows) if (r.bought > 0 && r.last >= from) { const p = r.pct; bucket[p > 500 ? 0 : p > 200 ? 1 : p >= 0 ? 2 : p >= -50 ? 3 : 4]++; }
    const nb = bucket.reduce((a, b) => a + b, 0) || 1;
    const bl = [[">500%", "#16c784"], ["200% ~ 500%", "#3cd68c"], ["0% ~ 200%", "#7fe0ae"], ["0% ~ -50%", "#f08aa3"], ["< -50%", "#f2547d"]];
    const wallets = Vault.list().filter((w) => !w.archived), wsum = wallets.reduce((a, w) => a + toE(WL.bal.get(w.addr.toLowerCase()) || 0n), 0);
    const ranges = ["1d", "7d", "30d", "max"].map((k) => `<button data-act="pfrange" data-v="${k}" aria-pressed="${SP.range === k}">${k === "max" ? "Max" : k}</button>`).join("");
    const age = (t0) => (t0 ? ago(t0) : "—");
    const mkCell = (m) => `<a class="sp-mk" href="#/market/${m.id}">${thumb(m, "sp-th")}<span><b>${esc(m.question)}</b><i>${statusTag(m) || `<span class="tag">${t("open")}</span>`}</i></span></a>`;
    const owed = (r) => (r.m.outcome !== 0 && claimableOf(r.m, r.pos, S.account) > 0n);
    const posRows = (list) => list.map((r) => `<tr>
        <td>${mkCell(r.m)}</td>
        <td class="num"><b class="up">${money(r.bought)}</b><i>${r.buys} buy${r.buys === 1 ? "" : "s"}</i></td>
        <td class="num"><b class="down">${money(r.sold + r.claimed)}</b><i>${r.sells} sell${r.sells === 1 ? "" : "s"}${r.claimed ? " · claimed" : ""}</i></td>
        ${r.open ? `<td class="num"><b>${money(r.value)}</b><i>${fmtShares(r.pos.yes) !== "0" && r.pos.yes > 0n ? `Yes ${fmtShares(r.pos.yes)}` : ""} ${r.pos.no > 0n ? `No ${fmtShares(r.pos.no)}` : ""}</i></td>` : ""}
        <td class="num"><b class="${pnlCls(r.pnl)}">${signed(r.pnl)} <span>(${r.pct >= 0 ? "+" : ""}${r.pct.toFixed(2)}%)</span></b></td>
        <td class="num"><b>${age(r.first)}</b><i>last tx ${age(r.last)}</i></td>
        <td class="r sp-acts">${owed(r) ? `<button class="btn primary sm" data-act="claim" data-id="${r.id}" ${S.busy ? "disabled" : ""}>${t("toClaim")}</button>` : ""}<button class="sp-ib" data-act="pnlcard" data-id="${r.id}" title="PnL card">${CARD_IC}</button><a class="sp-ib" href="#/market/${r.id}" title="${t("view")}">${EYE_IC}</a></td>
      </tr>`).join("");
    const mine = S.markets.filter((m) => same(m.creator, S.account)).reverse();
    let left;
    if (SP.tab === "mine") left = mine.length ? `<table class="tb sp-tb"><thead><tr><th>Question</th><th class="r">Yes</th><th class="r">Volume</th><th class="r">Traders' trades</th><th>Status</th></tr></thead><tbody>${mine.map((m) => `<tr><td>${mkCell(m)}</td><td class="r num">${pct(m.priceYes)}</td><td class="r num">${fmtEth(m.volume, 3)} ETH</td><td class="r num">${m.tradeCount}</td><td>${statusTag(m) || `<span class="tag">${t("open")}</span>`}</td></tr>`).join("")}</tbody></table>` : `<p class="sp-none">${t("noMyMarkets")}</p>`;
    else {
      const list = SP.tab === "active" ? open : hist;
      left = list.length ? `<table class="tb sp-tb"><thead><tr><th>Market</th><th>Bought</th><th>Sold</th>${SP.tab === "active" ? "<th>Value</th>" : ""}<th>PnL</th><th>Opened</th><th class="r">Action</th></tr></thead><tbody>${posRows(list)}</tbody></table>`
        : `<p class="sp-none">${SP.tab === "active" ? t("noPositions") : "No closed positions yet."} <a class="lnk" href="#/markets">${t("explore")} →</a></p>`;
    }
    const acts = [...SP.trades.map((x) => ({ ...x, kind: x.isBuy ? "Buy" : "Sell" })), ...SP.claims.map((c) => ({ ...c, kind: "Claim" }))].filter((x) => (SP.day ? dayKey(x.time) === SP.day : inR(x.time))).sort((a, b) => b.time - a.time).slice(0, 200);
    const actRows = acts.map((x) => { const m = marketById(x.marketId); if (!m) return ""; return `<tr>
        <td><b class="${x.kind === "Sell" ? "down" : "up"}">${x.kind}</b></td>
        <td>${mkCell(m)}</td>
        <td class="num">${x.kind === "Claim" ? "—" : `<span class="tag ${x.isYes ? "yes" : "no"}">${x.isYes ? "Yes" : "No"}</span>`}</td>
        <td class="num">${inEur() ? "" : I.eth + " "}${money(toE(x.eth))}</td>
        <td class="num">${x.priceYes != null ? pct(x.isYes ? x.priceYes : WAD - x.priceYes) : "—"}</td>
        <td class="num dim">${ago(x.time)}</td>
        <td class="r sp-acts">${x.hash ? `<a class="sp-ib" href="${esc(txUrl(x.hash))}" target="_blank" rel="noopener" title="View transaction">${CUBE_IC}</a>` : ""}<a class="sp-ib" href="#/market/${m.id}" title="${t("view")}">${EYE_IC}</a></td></tr>`; }).join("");
    const realizedAll = realizedPts.reduce((a, p) => a + p.v, 0);
    const dayPts = SP.day ? realizedPts.filter((p) => dayKey(p.time) === SP.day).reduce((a, p) => a + p.v, 0) : 0;
    const boughtR = SP.trades.filter((x) => x.isBuy && (SP.day ? dayKey(x.time) === SP.day : inR(x.time))).reduce((a, x) => a + toE(x.eth), 0);
    SP.cards = new Map([["all", SP.day
      ? { title: "PnL · " + fmtDay(SP.day), pnl: dayPts, pct: boughtR ? (dayPts / boughtR) * 100 : 0, rows: [["Traded", money(boughtR)], ["Trades", String(SP.trades.filter((x) => dayKey(x.time) === SP.day).length)]] }
      : { title: "PnL · " + (SP.range === "max" ? "All time" : "Last " + SP.range), pnl: realizedR + unreal, pct: boughtR ? ((realizedR + unreal) / boughtR) * 100 : 0, rows: [["Realized", signed(realizedR)], ["Unrealized", signed(unreal)], ["Trades", `${buys + sells}`]] }]]);
    for (const r of rows) SP.cards.set(String(r.id), { title: r.m.question, pnl: r.pnl, pct: r.pct, rows: [["Bought", money(r.bought)], ["Sold", money(r.sold + r.claimed)], ["Holding", money(r.value)]] });
    return `
      <div class="sp-sub"><span class="sp-pill">${inEur() ? "" : I.eth}<b class="num">${money(toE(S.eth))}</b></span><span class="sp-pill" title="Open positions">${MI.bets}<b class="num">${open.length}</b></span><span class="sp">&nbsp;</span>${curBtn()}<div class="sp-range">${ranges}</div></div>
      <div class="sp-grid">
        <div class="card sp-card">
          <header><b>Balance</b>${curBtn()}</header>
          <div class="sp-bal">
            <div><span>Total value</span><b class="num big">${money(bal + posVal)}</b><span>Unrealized PnL</span><b class="num ${pnlCls(unreal)}">${signed(unreal)}</b></div>
            ${heatmap()}
          </div>
          <div class="sp-foot"><div><span>Tradeable balance</span><b class="num">${money(bal)}</b></div><div class="r"><span>Your Quorum wallets</span><a class="sp-pill" href="#/portfolio" data-act="pftab" data-v="wallets">${inEur() ? "" : I.eth}<b class="num">${money(wsum)}</b><em class="dim">${wallets.length}</em></a></div></div>
        </div>
        <div class="card sp-card">
          <header class="sp-ctabs"><b>Realized PnL</b><span class="num ${pnlCls(realizedR)}">${signed(realizedR)}</span><span class="sp">&nbsp;</span><button class="sp-ib${SP.view === "cal" ? " on" : ""}" data-act="spview" data-v="cal" title="Calendar: PnL day by day">${CAL_IC}</button><button class="sp-ib" data-act="pnlcard" data-id="all" title="PnL card">${CARD_IC}</button></header>
          ${pnlChart(realizedPts, from)}
        </div>
        ${SP.view === "cal" ? `<div class="cal-over" data-act="calclose"><div class="cal-big" data-act="noop"><header><b>${CAL_IC} Trading calendar</b><span class="sp"></span><button class="sp-ib" data-act="pnlcard" data-id="all" title="PnL card">${CARD_IC}</button><button class="btn sm" data-act="spview" data-v="pnl">Close</button></header>${calendarHtml(realizedPts)}<p class="cal-tip">Click a day to see its trades in Activity. The card icon makes a PnL card for the selected day.</p></div></div>` : ""}
        <div class="card sp-card">
          <header><b>Performance</b><span class="dim">${SP.range === "max" ? "All time" : SP.range}</span></header>
          <dl class="sp-perf">
            <div><dt>Total PnL</dt><dd class="num ${pnlCls(realizedR + unreal)}">${signed(realizedR + unreal)}</dd></div>
            <div><dt>Realized PnL</dt><dd class="num ${pnlCls(realizedR)}">${signed(realizedR)}</dd></div>
            <div><dt>TXNS</dt><dd class="num"><span class="up">${buys}</span> / <span class="down">${sells}</span></dd></div>
            <div><dt>Creator fees</dt><dd class="num">${money(toE(S.creatorFees), 5)} ${S.creatorFees > 0n ? `<button class="btn sm" data-act="wcreator" ${S.busy ? "disabled" : ""}>${t("withdraw")}</button>` : ""}</dd></div>
          </dl>
          <ul class="sp-dist">${bl.map(([l, c], i) => `<li><i style="background:${c}"></i>${l}<b class="num">${bucket[i]}</b></li>`).join("")}</ul>
          <div class="sp-bar">${bl.map(([, c], i) => (bucket[i] ? `<i style="flex:${bucket[i] / nb};background:${c}"></i>` : "")).join("") || '<i style="flex:1;background:#2a2d33"></i>'}</div>
        </div>
      </div>
      <div class="sp-low">
        <div class="card sp-pos">
          <header class="sp-tabs">${[["active", "Active Positions"], ["history", "History"], ["mine", "My Questions"]].map(([k, l]) => `<button data-act="sptab" data-v="${k}" aria-pressed="${SP.tab === k}">${l}</button>`).join("")}<span class="sp">&nbsp;</span><span class="dim num">All-time realized ${signed(realizedAll)}</span></header>
          <div class="sp-scroll">${left}</div>
        </div>
        <div class="card sp-act">
          <header class="sp-tabs"><button aria-pressed="true">Activity</button>${SP.day ? `<button class="sp-daychip" data-act="spday" data-v="">${fmtDay(SP.day)} ${WI.x}</button>` : ""}</header>
          <div class="sp-scroll">${actRows ? `<table class="tb sp-tb"><thead><tr><th>Type</th><th>Market</th><th>Side</th><th>Amount</th><th>Price</th><th>Age</th><th class="r"></th></tr></thead><tbody>${actRows}</tbody></table>` : `<p class="sp-none">${SP.day ? "No trades on " + fmtDay(SP.day) + "." : "No activity in this period."}</p>`}</div>
        </div>
      </div>
      ${isOwner() && !isAdmin() ? adminMarketsHtml() : ""}`;
  }

  // ═════════════════════════════ wallet tracker ═════════════════════════════
  // Tracked wallets are kept in this browser. Their trades are read from the public chain.
  const TK = (() => { let v = {}; try { v = JSON.parse(LS.get("quorum.track")) || {}; } catch {} return { list: v.list || [], notify: v.notify !== false, seen: v.seen || 0, sel: "", tab: "trades", month: 0, day: "", all: null, at: 0, det: new Map(), unread: v.unread || 0, add: "" }; })();
  const tkSave = () => LS.set("quorum.track", JSON.stringify({ list: TK.list, notify: TK.notify, seen: TK.seen, unread: TK.unread }));
  const tkHas = (a) => TK.list.some((w) => same(w.addr, a));
  const tkLabel = (a) => { const w = TK.list.find((x) => same(x.addr, a)); return (w && w.label) || (isKol(a) ? kolName(a) : who(a)); };
  const TRACK_IC = `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"><circle cx="8" cy="8" r="6.300"/><circle cx="8" cy="8" r="2.300"/><path d="M8 .500v2.200M8 13.300v2.200M.500 8h2.200M13.300 8h2.200"/></svg>`;
  const IMP_IC = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v8M4.800 6.800 8 10l3.200-3.200M2.500 11v1.500a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V11"/></svg>`;
  const EXP_IC = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"><path d="M8 10V2M4.800 5.200 8 2l3.200 3.200M2.500 11v1.500a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V11"/></svg>`;
  const BELL_IC = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.500"><path d="M4 11V7a4 4 0 0 1 8 0v4l1.200 1.500H2.800z"/><path d="M6.500 14a1.600 1.600 0 0 0 3 0"/></svg>`;
  const trackBtn = (a) => (a ? `<button class="tk-b${tkHas(a) ? " on" : ""}" data-act="tktoggle" data-v="${a}" title="${tkHas(a) ? "Tracked: click to stop" : "Track this wallet"}">${TRACK_IC}</button>` : "");
  const walletLink = (a) => `<a class="lnk num" href="#/tracker/${a}" title="Open wallet profile">${nameHtml(a)}</a>`;
  async function loadTracker(force) {
    if (!LIVE || !S.loaded) return;
    if (force || !TK.all || Date.now() - TK.at > 14000) {
      const ms = S.markets.filter((m) => m.tradeCount > 0);
      try { TK.all = (await Promise.all(ms.map((m) => api.loadTrades(m.id, m.tradeCount).then((xs) => xs.map((x) => ({ ...x, marketId: m.id })))))).flat().sort((a, b) => a.time - b.time); TK.at = Date.now(); TK.err = false; }
      catch (e) { console.error(e); if (!TK.all) { TK.all = []; TK.err = true; } }
    }
    const want = [...new Set([...TK.list.map((w) => w.addr), ...(TK.sel ? [TK.sel] : [])])];
    await Hub.names(want).catch(() => {});
    if (TK.sel) {
      const a = TK.sel, d = TK.det.get(a.toLowerCase());
      if (force || !d || Date.now() - d.at > 20000) {
        try {
          const c = new ethers.Contract(ADDRESS, ABI, netProvider);
          const [acc, bal, logs] = await Promise.all([api.loadAccount(a, S.markets.length), netProvider.getBalance(a), scanLogs(c, c.filters.Claimed(null, a)).catch(() => [])]);
          const claims = await Promise.all(logs.map(async (l) => { const b = await netProvider.getBlock(l.blockNumber); return { marketId: Number(l.args[0]), eth: l.args[2], time: b ? b.timestamp : 0, hash: l.transactionHash }; }));
          TK.det.set(a.toLowerCase(), { positions: acc.positions, bal, claims, rec: acc.rec, at: Date.now() });
        } catch (e) { console.error(e); if (!d) TK.det.set(a.toLowerCase(), { positions: new Map(), bal: null, claims: [], rec: null, at: Date.now(), err: true }); }
      }
    }
  }
  // new trades by tracked wallets → toast, browser notification, badge
  function tkCheck(feed) {
    if (!TK.list.length || !feed || !feed.length) return;
    const fresh = feed.filter((f) => f.time > TK.seen && tkHas(f.trader) && !same(f.trader, S.account)).sort((a, b) => a.time - b.time);
    const newest = Math.max(TK.seen, ...feed.map((f) => f.time));
    if (!TK.seen) { TK.seen = newest; tkSave(); return; }
    if (fresh.length) {
      if (!TK.mini || TK.min) TK.unread += fresh.length;
      if (TK.notify) for (const f of fresh.filter((x) => { const w = TK.list.find((y) => same(y.addr, x.trader)); return !(w && w.mute); }).slice(-3)) {
        const m = marketById(f.marketId), txt = `${tkLabel(f.trader)} ${f.isBuy ? "bought" : "sold"} ${f.isYes ? "Yes" : "No"} · ${fmtEth(f.eth, 4)} ETH${m ? " · " + m.question : ""}`;
        toast(txt, "", !f.isBuy);
        try { if (window.Notification && Notification.permission === "granted" && document.hidden) new Notification("Quorum tracker", { body: txt, icon: "/icon-192.png" }); } catch {}
      }
      TK.at = 0;
      if (route().name === "tracker") loadTracker(true).then(render); else renderBar(route());
    }
    if (newest !== TK.seen) { TK.seen = newest; tkSave(); }
  }
  const tkTrades = (a) => (TK.all || []).filter((x) => same(x.trader, a));
  function tkStats(a) {
    const trades = tkTrades(a), d = TK.det.get(a.toLowerCase());
    const T = { trades, claims: d ? d.claims : [], positions: d ? d.positions : new Map(), who: a };
    const book = spotBook(T), vol = trades.reduce((s, x) => s + toE(x.eth), 0);
    const realized = book.realizedPts.reduce((s, p) => s + p.v, 0), unreal = book.rows.filter((r) => r.open).reduce((s, r) => s + r.unreal, 0);
    return { T, book, trades, vol, realized, unreal, d };
  }
  function tkTradeRows(list, withWho) {
    return list.map((x) => { const m = marketById(x.marketId); if (!m) return ""; return `<tr class="${x.isBuy ? "buy" : "sell"}${isKol(x.trader) ? " kol-row" : ""}">
      ${withWho ? `<td><span class="lb-who">${avatar(x.trader, 22)}<a class="lnk" href="#/tracker/${x.trader}">${nameHtml(x.trader, tkLabel(x.trader))}</a></span></td>` : ""}
      <td><b class="${x.isBuy ? "up" : "down"}">${x.isBuy ? "Buy" : "Sell"}</b></td>
      <td><span class="tag ${x.isYes ? "yes" : "no"}">${x.isYes ? "Yes" : "No"}</span></td>
      <td><a class="sp-mk" href="#/market/${m.id}">${thumb(m, "sp-th")}<span><b>${esc(m.question)}</b></span></a></td>
      <td class="r num ${x.isBuy ? "up" : "down"}">${x.isBuy ? "-" : "+"}${fmtEth(x.eth, 4)} ETH</td>
      <td class="r num">${pct(x.isYes ? x.priceYes : WAD - x.priceYes)}</td>
      <td class="r num dim">${ago(x.time)}</td></tr>`; }).join("");
  }
  function tkDetailHtml() {
    const a = TK.sel, s = tkStats(a), tracked = tkHas(a), w = TK.list.find((x) => same(x.addr, a));
    const created = S.markets.filter((m) => same(m.creator, a)).reverse();
    const open = s.book.rows.filter((r) => r.open);
    const tabs = [["trades", "Trades", s.trades.length], ["positions", "Positions", open.length], ["questions", "Questions", created.length], ["calendar", "PnL calendar", ""]].map(([k, l, n]) => `<button data-act="tktab" data-v="${k}" aria-pressed="${TK.tab === k}">${l}${n !== "" ? `<i class="num">${n}</i>` : ""}</button>`).join("");
    let body;
    if (TK.tab === "positions") body = open.length ? `<table class="tb sp-tb"><thead><tr><th>Market</th><th>Holding</th><th class="r">Bought</th><th class="r">Value</th><th class="r">PnL</th></tr></thead><tbody>${open.map((r) => `<tr><td><a class="sp-mk" href="#/market/${r.id}">${thumb(r.m, "sp-th")}<span><b>${esc(r.m.question)}</b></span></a></td><td class="num">${r.pos.yes > 0n ? `<span class="tag yes">Yes</span> ${fmtShares(r.pos.yes)} ` : ""}${r.pos.no > 0n ? `<span class="tag no">No</span> ${fmtShares(r.pos.no)}` : ""}</td><td class="r num">${money(r.bought)}</td><td class="r num">${money(r.value)}</td><td class="r num ${pnlCls(r.pnl)}">${signed(r.pnl)}</td></tr>`).join("")}</tbody></table>` : `<p class="sp-none">${s.d ? "No open positions." : "Loading…"}</p>`;
    else if (TK.tab === "questions") body = created.length ? `<table class="tb sp-tb"><thead><tr><th>Question</th><th class="r">Yes</th><th class="r">Stake</th><th class="r">Volume</th><th>Status</th></tr></thead><tbody>${created.map((m) => `<tr><td><a class="sp-mk" href="#/market/${m.id}">${thumb(m, "sp-th")}<span><b>${esc(m.question)}</b></span></a></td><td class="r num">${pct(m.priceYes)}</td><td class="r num">${fmtEth(m.liquidity, 3)} ETH</td><td class="r num">${fmtEth(m.volume, 3)} ETH</td><td>${statusTag(m) || `<span class="tag">${t("open")}</span>`}</td></tr>`).join("")}</tbody></table>` : `<p class="sp-none">This wallet has not opened a question.</p>`;
    else if (TK.tab === "calendar") body = `<div class="tk-cal">${calendarHtml(s.book.realizedPts, { trades: s.trades, claims: s.T.claims, month: TK.month, day: TK.day }, "tk")}${TK.day ? `<table class="tb sp-tb"><tbody>${tkTradeRows(s.trades.filter((x) => dayKey(x.time) === TK.day).reverse(), false)}</tbody></table>` : ""}</div>`;
    else body = s.trades.length ? `<table class="tb sp-tb tk-tb"><thead><tr><th>Type</th><th>Side</th><th>Market</th><th class="r">Amount</th><th class="r">Price</th><th class="r">When</th></tr></thead><tbody>${tkTradeRows([...s.trades].reverse().slice(0, 200), false)}</tbody></table>` : `<p class="sp-none">${TK.all ? "No trades yet." : "Loading…"}</p>`;
    return `<div class="tk-det">
      <header class="tk-head">${avatar(a, 48)}<div><b>${nameHtml(a, tkLabel(a))}</b>${isKol(a) ? '<span class="kol-badge">KOL</span>' : ""}<div class="ad-notches">${notch("Address", short(a), "copyv", a, t("copy"))}${CHAIN.explorer ? `<a class="sp-ib" href="${esc(addrUrl(a))}" target="_blank" rel="noopener" title="Explorer">${CUBE_IC}</a>` : ""}</div></div><span class="sp"></span>
        ${tracked ? `<button class="btn sm" data-act="tkrename" data-v="${a}">Rename</button><button class="btn sm${w.mute ? "" : " on"}" data-act="tkmute" data-v="${a}" title="Alerts for this wallet">${BELL_IC} ${w.mute ? "Alerts off" : "Alerts on"}</button><button class="btn sm" data-act="tktoggle" data-v="${a}">Untrack</button>` : `<button class="btn primary sm" data-act="tktoggle" data-v="${a}">${TRACK_IC} Track wallet</button>`}
        <button class="btn sm" data-act="tkclose">Close</button></header>
      <div class="tk-stats">
        <div><span>Realized PnL</span><b class="num ${pnlCls(s.realized)}">${signed(s.realized)}</b></div>
        <div><span>Unrealized</span><b class="num ${pnlCls(s.unreal)}">${s.d ? signed(s.unreal) : "…"}</b></div>
        <div><span>Volume</span><b class="num">${money(s.vol)}</b></div>
        <div><span>Trades</span><b class="num"><span class="up">${s.trades.filter((x) => x.isBuy).length}</span> / <span class="down">${s.trades.filter((x) => !x.isBuy).length}</span></b></div>
        <div><span>Questions opened</span><b class="num">${created.length}</b></div>
        <div><span>Balance</span><b class="num">${s.d && s.d.bal != null ? fmtEth(s.d.bal, 4) + " ETH" : "…"}</b></div>
      </div>
      <nav class="ad-tabs tk-tabs">${tabs}</nav>
      <div class="tk-body">${body}</div></div>`;
  }
  function pageTracker() {
    if (!LIVE) return gate("Tracker");
    const rows = TK.list.map((w) => { const s = TK.all ? tkStats(w.addr) : null, last = s && s.trades.length ? s.trades[s.trades.length - 1] : null;
      return `<div class="tk-w${same(w.addr, TK.sel) ? " sel" : ""}" data-act="tkpick" data-v="${w.addr}">${avatar(w.addr, 30)}<div><b>${nameHtml(w.addr, tkLabel(w.addr))}</b><i class="num">${short(w.addr)}${last ? " · " + ago(last.time) : ""}</i></div>
        <span class="r"><b class="num ${s ? pnlCls(s.realized) : ""}">${s ? signed(s.realized) : "…"}</b><i class="num">${s ? s.trades.length + " trades" : ""}</i></span></div>`; }).join("");
    const feed = (TK.all || []).filter((x) => tkHas(x.trader)).reverse().slice(0, 150);
    const perm = window.Notification ? Notification.permission : "unsupported";
    const right = TK.sel ? tkDetailHtml() : `<div class="tk-feed"><header class="tk-fh"><b>Live trades from tracked wallets</b><span class="sb-st"><i></i>LIVE</span><span class="sp"></span><span class="dim num">${feed.length} trades</span></header>
        <div class="tk-body">${!TK.list.length ? `<div class="tk-empty">${TRACK_IC}<b>Track a wallet to follow its trades</b><p>Paste an address on the left, or press the target icon next to any trader on a market page or in the leaderboard.</p></div>`
          : feed.length ? `<table class="tb sp-tb tk-tb"><thead><tr><th>Wallet</th><th>Type</th><th>Side</th><th>Market</th><th class="r">Amount</th><th class="r">Price</th><th class="r">When</th></tr></thead><tbody>${tkTradeRows(feed, true)}</tbody></table>` : `<p class="sp-none">${TK.all ? "No trades from your tracked wallets yet. New ones appear here by themselves." : "Loading…"}</p>`}</div></div>`;
    TK.unread = 0;
    return `<div class="tk-page">
      <section class="tk-left">
        <header class="tk-lh"><b>Tracked wallets</b><span class="num dim">${TK.list.length}</span><span class="sp"></span>
          <button class="sp-ib" data-act="tkimport" title="Import a wallet list">${IMP_IC}</button><button class="sp-ib" data-act="tkexport" title="Export / share your list" ${TK.list.length ? "" : "disabled"}>${EXP_IC}</button>
          <button class="btn sm${TK.notify ? " on" : ""}" data-act="tknotify" title="Alerts when a tracked wallet trades">${BELL_IC} ${TK.notify ? "Alerts on" : "Alerts off"}</button></header>
        <form class="tk-add" data-adf="tkadd"><input name="v" id="tk-add" class="num" placeholder="Paste a wallet address (0x…) or @username" autocomplete="off"><button class="btn primary sm">Track</button></form>
        ${TK.notify && perm === "default" ? `<button class="tk-perm" data-act="tkperm">${BELL_IC} Also notify me when this tab is in the background</button>` : ""}
        <div class="tk-list">${rows || `<p class="wl-none">No wallet tracked yet.</p>`}</div>
      </section>
      <section class="tk-right">${right}</section></div>`;
  }
  function tkImport(txt) {
    txt = String(txt || "").trim(); let items = [];
    const m = txt.match(/import=([^&\s]+)/); if (m) txt = "QTRACK:" + decodeURIComponent(m[1]);
    if (txt.startsWith("QTRACK:")) { try { items = JSON.parse(decodeURIComponent(escape(atob(txt.slice(7))))); } catch { items = []; } }
    else if (txt.startsWith("[")) { try { items = JSON.parse(txt); } catch { items = []; } }
    else items = txt.split(/[\n;]+/).map((l) => { const [a, ...r] = l.split(","); return { addr: (a || "").trim(), label: r.join(",").trim() }; });
    let n = 0;
    for (const it of items) { const a = String((it && (it.addr || it)) || "").trim(); if (!isAddr(a) || tkHas(a)) continue; TK.list.push({ addr: ethers.getAddress(a.toLowerCase()), label: String(it.label || "").slice(0, 24), mute: false }); n++; }
    if (n) { if (!TK.seen) TK.seen = S.feed && S.feed.length ? Math.max(...S.feed.map((f) => f.time)) : 0; tkSave(); TK.at = 0; }
    return n;
  }
  function tkToggle(a, label) {
    if (tkHas(a)) { TK.list = TK.list.filter((w) => !same(w.addr, a)); toast("Stopped tracking " + who(a)); }
    else { TK.list.unshift({ addr: ethers.getAddress(a), label: label || "", mute: false }); toast("Tracking " + who(a)); if (!TK.seen) TK.seen = S.feed && S.feed.length ? Math.max(...S.feed.map((f) => f.time)) : 0; }
    tkSave(); TK.at = 0;
  }

  // ═════════════════════════════ chain backend ═════════════════════════════
  function chainBackend() {
    const provider = new ethers.JsonRpcProvider(CHAIN.rpc, CHAIN_ID, { staticNetwork: true });
    const read = new ethers.Contract(ADDRESS, ABI, provider);
    const toMarket = (v) => ({
      id: Number(v.id), creator: v.creator, createdAt: Number(v.createdAt), closeTime: Number(v.closeTime), resolvedAt: Number(v.resolvedAt),
      outcome: Number(v.outcome), liquidityClaimed: v.liquidityClaimed, feeBps: Number(v.feeBps), poolYes: v.poolYes, poolNo: v.poolNo,
      collateral: v.collateral, volume: v.volume, liquidity: v.liquidity, priceYes: v.priceYes, tradeCount: Number(v.tradeCount),
      takeCount: Number(v.takeCount), lastTradeAt: Number(v.lastTradeAt), traders: Number(v.traders),
      question: v.question, description: v.description, category: v.category, imageURI: v.imageURI,
    });
    const toTrade = (x) => ({ trader: x.trader, time: Number(x.time), isYes: x.isYes, isBuy: x.isBuy, eth: x.eth, shares: x.shares, priceYes: x.priceYes });
    const PAGE = 40;
    return {
      async loadMarkets() {
        const n = Number(await read.marketCount());
        const pages = [];
        for (let o = 0; o < n; o += PAGE) pages.push(read.getMarkets(o, PAGE));
        return (await Promise.all(pages)).flat().map(toMarket);
      },
      async loadInfo() {
        const s = await read.summary();
        return { owner: s[0], minLiquidity: s[1], creatorFeeBps: Number(s[2]), protocolFeeBps: Number(s[3]), protocolFees: s[4], totalVolume: s[5], totalTrades: Number(s[6]), accountCount: Number(s[8]) };
      },
      async loadFeed(limit) {
        return (await read.getRecentTrades(limit)).map((f) => ({ marketId: Number(f.marketId), ...toTrade(f.trade) }));
      },
      async loadTrades(id, count) {
        const pages = [];
        const from = Math.max(0, count - 400); // chart + activity use the latest 400 trades
        for (let o = from; o < count; o += 200) pages.push(read.getTrades(id, o, 200));
        return (await Promise.all(pages)).flat().map(toTrade);
      },
      async loadTakes(id, count) {
        if (!count) return [];
        const from = Math.max(0, count - 100);
        return (await read.getTakes(id, from, 100)).map((x) => ({ author: x.author, time: Number(x.time), isYes: x.isYes, eth: x.eth, text: x.text }));
      },
      async loadAddrs(from, to) {
        const pages = [];
        for (let o = from; o < to; o += 500) pages.push(read.getAccounts(o, Math.min(500, to - o)).then((r) => r[0]));
        return (await Promise.all(pages)).flat();
      },
      async loadLeaders(count) {
        const pages = [];
        for (let o = 0; o < count; o += 200) pages.push(read.getAccounts(o, 200));
        const out = [];
        for (const [addrs, data] of await Promise.all(pages)) addrs.forEach((a, i) => out.push({ addr: a, volume: data[i].volume, trades: Number(data[i].trades), marketsCreated: Number(data[i].marketsCreated), creatorVolume: data[i].creatorVolume, creatorEarned: data[i].creatorEarned }));
        return out;
      },
      async loadAccount(addr, marketCount) {
        const pages = [];
        for (let o = 0; o < marketCount; o += 200) pages.push(read.positionsOf(addr, o, 200));
        const [eth, creatorFees, rec, res] = await Promise.all([provider.getBalance(addr), read.creatorFees(addr), read.accounts(addr), Promise.all(pages)]);
        const positions = new Map();
        let i = 0;
        for (const [ys, ns] of res) for (let k = 0; k < ys.length; k++, i++) if (ys[k] > 0n || ns[k] > 0n) positions.set(i, { yes: ys[k], no: ns[k] });
        return { eth, creatorFees, positions, rec: { marketsCreated: Number(rec.marketsCreated), creatorVolume: rec.creatorVolume, creatorEarned: rec.creatorEarned } };
      },
      async send(method, args, value) {
        const signer = await Wallet.signer();
        const c = read.connect(signer);
        const tx = await sendTx(signer, await c[method].populateTransaction(...args, value ? { value } : {}));
        toast(t("sent"), txUrl(tx.hash));
        const rc = await waitTx(tx);
        let id = null;
        for (const log of rc.logs) {
          try { const p = c.interface.parseLog(log); if (p && p.name === "MarketCreated") id = Number(p.args.id); } catch {}
        }
        return { hash: tx.hash, id };
      },
    };
  }
  const api = LIVE ? chainBackend() : null;
  const netProvider = new ethers.JsonRpcProvider(CHAIN.rpc, CHAIN_ID, { staticNetwork: true });
  const hubChain = HUB ? new ethers.Contract(HUB, HUB_ABI, netProvider) : null;
  // Profiles, referrals and admin XP live in the site's database when it is connected (free, no gas):
  // users sign a message instead of paying for a transaction. XP from trades is still read from the chain.
  const Site = (() => {
    const cache = new Map(); let st = null;
    const api = (qs) => fetch("/api/q?" + qs).then((r) => r.json());
    const ready = LIVE ? api("op=status").then((j) => (st = j && j.on ? j : { on: false })).catch(() => (st = { on: false })) : Promise.resolve((st = { on: false }));
    ready.then((x) => { S.site = !!x.on; if (x.on) { PFP.clear(); S.rwAt = 0; loadKols().then(() => render()); } });
    const mRead = () => new ethers.Contract(ADDRESS, ABI, netProvider);
    async function get(addrs, fresh) {
      const list = [...new Set(addrs.map((a) => a.toLowerCase()))], need = list.filter((a) => fresh || !cache.has(a));
      for (let i = 0; i < need.length; i += 100) { const j = await api("op=get&a=" + need.slice(i, i + 100).join(",")); (j.profiles || []).forEach((p) => cache.set(p.addr, p)); }
      return list.map((a) => cache.get(a) || { addr: a, name: "", referrer: "", refs: 0, bonus: 0, boost: 0, pv: "" });
    }
    // one free signature per wallet opens a 30-day session; after that, saving needs no wallet window at all
    async function session(fresh) {
      const me = S.account.toLowerCase(), key = "quorum.session." + me;
      if (!fresh) { const tok = LS.get(key); if (tok && Number(tok.split(".")[1]) > Date.now() / 1000 + 60) return tok; }
      const signer = await Wallet.signer(), ts = Math.floor(Date.now() / 1000);
      const sig = await signer.signMessage(`Quorum: sign in (free, no transaction)\nTime: ${ts}`);
      const r = await fetch("/api/q", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "login", ts, sig }) });
      const j = await r.json().catch(() => ({})); if (!j.token || j.addr !== me) throw new Error(j.error || "Sign-in failed.");
      LS.set(key, j.token); return j.token;
    }
    async function post(op, prefix, data) {
      const body = JSON.stringify(data);
      for (const fresh of [false, true]) {
        const token = await session(fresh);
        const r = await fetch("/api/q", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op, data: body, token }) });
        const j = await r.json().catch(() => ({}));
        if (j.error === "session expired" && !fresh) continue;
        if (!r.ok || j.error) throw new Error(j.error || "The site could not save this.");
        return { hash: "" };
      }
    }
    const hub = {
      owner: async () => ethers.getAddress(st.admin),
      levelTable: async () => [0, 100, 300, 700, 1500, 3000, 6000, 12000],
      profileCount: async () => st.count || 0,
      namesOf: async (list) => (await get(list)).map((p) => p.name),
      addressOf: async (name) => { const j = await api("op=name&n=" + encodeURIComponent(name.toLowerCase())); return j.addr ? ethers.getAddress(j.addr) : ethers.ZeroAddress; },
      boostPct: async (a) => (await get([a]))[0].boost,
      bonusXp: async (a) => (await get([a]))[0].bonus,
      profileOf: async (a) => {
        const [[p], acc] = await Promise.all([get([a]), mRead().accounts(a).catch(() => null)]);
        const xp = (acc ? Number(acc.marketsCreated) * 100 + Number(acc.trades) * 10 + Number(acc.volume / 10n ** 16n) + Number(acc.creatorVolume / 10n ** 16n) * 2 : 0) + p.refs * 150 + p.bonus;
        return { name: p.name, referrer: p.referrer || ethers.ZeroAddress, referrals: p.refs, xp, level: rankOfXp(xp) + 1 };
      },
    };
    const send = (method, args) => {
      const m = { setName: () => post("set", "Quorum: update my profile", { name: args[0], ref: args[1] && args[1] !== ethers.ZeroAddress ? args[1] : "" }),
        adminSetName: () => post("admin", "Quorum admin action", { target: args[0], name: args[1] }),
        addXp: () => post("admin", "Quorum admin action", { target: args[0], addBonus: Number(args[1]) }),
        setBonusXp: () => post("admin", "Quorum admin action", { target: args[0], bonus: Number(args[1]) }),
        setBoost: () => post("admin", "Quorum admin action", { target: args[0], boost: Number(args[1]) }) }[method];
      if (!m) throw new Error("Not available");
      return m().then((r) => { cache.delete(String(args[0]).toLowerCase()); if (S.account) cache.delete(S.account.toLowerCase()); return r; });
    };
    return { ready, get, post, hub, send, api, cache, on: () => !!(st && st.on), clear: (a) => cache.delete(a.toLowerCase()) };
  })();
  const hubRead = HUB || LIVE ? new Proxy({}, { get: (_, m) => m === "then" || typeof m !== "string" ? undefined : async (...args) => { const x = await Site.ready; if (x.on) return Site.hub[m](...args); if (!hubChain) throw new Error("no rewards contract"); return hubChain[m](...args); } }) : null;
  // ── profile pictures (on-chain, QuorumAvatars): fetched in batches, cached as blob URLs
  const AV_ABI = window.AVATARS_ABI, AV_BYTECODE = window.AVATARS_BYTECODE;
  const V_ABI = window.VAULT_ABI, V_BYTECODE = window.VAULT_BYTECODE;
  const vRead = VAULT ? new ethers.Contract(VAULT, V_ABI, netProvider) : null;
  async function loadVault(who) {
    if (!vRead) return null;
    const [rate, bal, paid, owner, mine] = await Promise.all([vRead.weiPerPoint(), netProvider.getBalance(VAULT), vRead.totalPaid(), vRead.owner(), who ? vRead.claimable(who) : null]);
    return { rate, bal, paid, owner, pts: mine ? Number(mine[0]) : 0, amt: mine ? mine[1] : 0n, claimed: who ? Number(await vRead.claimedPoints(who)) : 0 };
  }
  async function vaultSend(method, args, value) {
    const signer = await Wallet.signer(), c = new ethers.Contract(VAULT, V_ABI, signer);
    const tx = await sendTx(signer, await c[method].populateTransaction(...args, value ? { value } : {}));
    toast(t("sent"), txUrl(tx.hash)); await waitTx(tx); return { hash: tx.hash };
  }
  const avRead = AVATARS ? new ethers.Contract(AVATARS, AV_ABI, netProvider) : null;
  const PFP = new Map(), pfpWant = new Set();
  let pfpT = null;
  const sniff = (b) => (b[0] === 0x89 ? "image/png" : b[0] === 0xff ? "image/jpeg" : b[0] === 0x47 ? "image/gif" : "image/webp");
  function pfpUrl(a) {
    if (!a || !(avRead || Site.on())) return "";
    const k = a.toLowerCase();
    if (PFP.has(k)) return PFP.get(k);
    pfpWant.add(k); clearTimeout(pfpT); pfpT = setTimeout(pfpFetch, 80);
    return "";
  }
  async function pfpFetch() {
    const list = [...pfpWant].filter((k) => !PFP.has(k)); pfpWant.clear();
    if (!list.length) return;
    list.forEach((k) => PFP.set(k, ""));
    let changed = false;
    if (Site.on()) {
      try { (await Site.get(list)).forEach((p) => { if (p.pv) { PFP.set(p.addr, "/api/q?op=pfp&a=" + p.addr + "&v=" + p.pv); changed = true; } }); } catch (e) { console.warn("avatars", e); list.forEach((k) => PFP.delete(k)); }
      if (changed) render();
      return;
    }
    for (let i = 0; i < list.length; i += 20) {
      const part = list.slice(i, i + 20);
      try {
        const res = await avRead.avatarsOf(part);
        res.forEach((hex, j) => { if (hex && hex !== "0x") { const b = ethers.getBytes(hex); PFP.set(part[j], URL.createObjectURL(new Blob([b], { type: sniff(b) }))); changed = true; } });
      } catch (e) { console.warn("avatars", e); part.forEach((k) => PFP.delete(k)); }
    }
    if (changed) render();
  }
  async function makePfp(file) {
    const bmp = await createImageBitmap(file);
    for (const size of [128, 96, 72]) {
      const c = document.createElement("canvas"); c.width = c.height = size;
      const g = c.getContext("2d"), side = Math.min(bmp.width, bmp.height);
      g.imageSmoothingQuality = "high";
      g.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
      for (const q of [0.85, 0.7, 0.55, 0.42, 0.3]) {
        let blob = await new Promise((r) => c.toBlob(r, "image/webp", q));
        if (!blob || blob.type !== "image/webp") blob = await new Promise((r) => c.toBlob(r, "image/jpeg", q));
        if (blob && blob.size <= 7800) return blob;
      }
    }
    throw new Error("This picture can't be made small enough. Try another one.");
  }
  function pickPfp() {
    if (!S.account) return toast(t("pfConnect"), "", true);
    if (!AVATARS && !Site.on()) return toast(isAdmin() ? "Turn on profile pictures in the Admin tab first." : "Profile pictures are coming soon.", "", true);
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/png,image/jpeg,image/webp,image/gif";
    inp.onchange = async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      try {
        const blob = await makePfp(f), bytes = new Uint8Array(await blob.arrayBuffer());
        const res = await act("pfp", async () => {
          if (Site.on()) { let b = ""; bytes.forEach((x) => (b += String.fromCharCode(x))); const r = await Site.post("set", "Quorum: update my profile", { pfp: btoa(b) }); Site.clear(S.account); return r; }
          const signer = await Wallet.signer(), c = new ethers.Contract(AVATARS, AV_ABI, signer);
          const tx = await sendTx(signer, await c.setAvatar.populateTransaction(bytes));
          toast(t("sent"), txUrl(tx.hash)); await waitTx(tx); return { hash: tx.hash };
        }, "Profile picture saved");
        if (res) { PFP.set(S.account.toLowerCase(), URL.createObjectURL(blob)); render(); }
      } catch (e) { toast(errText(e), "", true); }
    };
    inp.click();
  }
  const Hub = {
    async load(account) {
      const [table, count] = await Promise.all([hubRead.levelTable(), hubRead.profileCount()]);
      let profile = null;
      if (account) {
        const p = await hubRead.profileOf(account);
        profile = { name: p.name, referrer: p.referrer, referrals: Number(p.referrals), xp: Number(p.xp), level: Number(p.level), boost: await boostOf(account) };
      }
      return { profile, count: Number(count), table: { xp: table.map(Number) } };
    },
    async names(addrs) {
      const list = [...new Set(addrs.filter(Boolean).map((a) => a.toLowerCase()))].filter((a) => !S.names.has(a));
      if (!list.length) return;
      const out = await hubRead.namesOf(list);
      list.forEach((a, i) => S.names.set(a, out[i] || ""));
    },
    async send(method, args, value) {
      if (Site.on()) return Site.send(method, args);
      const signer = await Wallet.signer();
      const c = new ethers.Contract(HUB, HUB_ABI, signer);
      const tx = await sendTx(signer, await c[method].populateTransaction(...args, value ? { value } : {}));
      toast(t("sent"), txUrl(tx.hash));
      await waitTx(tx);
      return { hash: tx.hash };
    },
  };
  async function refAddress() {
    const name = LS.get("callit.ref");
    if (!name || !hubRead) return ethers.ZeroAddress;
    try { const a = await hubRead.addressOf(name); return a && !same(a, S.account) ? a : ethers.ZeroAddress; } catch { return ethers.ZeroAddress; }
  }

  // ═════════════════════════════ state ═════════════════════════════
  const S = {
    account: null, eth: 0n, creatorFees: 0n, positions: new Map(),
    markets: [], loaded: !LIVE, loadError: false,
    info: { owner: "", minLiquidity: 10n ** 15n, creatorFeeBps: 100, protocolFeeBps: 100, protocolFees: 0n, totalVolume: 0n, totalTrades: 0, accountCount: 0 },
    feed: [], heat: new Map(), // marketId -> ETH traded in the last 24h
    trades: {}, takes: {}, leaders: null, homeTakes: [],
    hub: { on: !!HUB || LIVE, paid: new Map(), profile: null, table: null, count: 0 },
    names: new Map(), usd: 0, eur: 0, cur: LS.get("callit.cur") === "ETH" ? "ETH" : "EUR", nActive: 0, pfTab: LS.get("callit.pftab") === "wallets" ? "wallets" : "spot", active: null, ext: null, accFor: null, hubFor: null, ids: new Map(), idsN: 0, rwAt: 0, rwBusy: null, net: { ok: null, gas: null, block: 0 },
    rw: { name: "", err: "", edit: false }, rwTab: "rewards", refs: null, series: null, lb: null,
    ui: { f: { traders: "", vol: "", stake: "" }, rw: 50, cat: "all", q: "", sort: "featured", state: "open", tab: "buy", side: "yes", amount: "", take: "", confirm: null, err: "" },
    busy: null,
    form: { q: "", d: "", cat: (CFG.categories || ["Crypto"])[0], img: "", t: "", l: "", err: "" },
    hubDep: { busy: false, err: "", address: LOCAL_HUB && !isAddr(CONFIG_HUB) ? LOCAL_HUB : "" },
    dep: { liq: CHAIN.testnet ? "0.005" : "0", seeding: false, seeded: 0, account: null, bal: null, address: LOCAL_ADDR && !isAddr(CONFIG_ADDR) ? LOCAL_ADDR : "", busy: false, err: "", manual: "" },
  };
  const DEFAULTS = (CFG.defaultMarkets || []).map((d, i) => ({ ...d, i, t: Math.floor(Date.parse(d.closes) / 1000) })).filter((d) => d.q && d.t > nowS() + 3600);
  const ideasLeft = () => { const open = new Set(S.markets.map((m) => m.question)); return DEFAULTS.filter((d) => !open.has(d.q)); };
  const ideasHtml = (title) => {
    const list = ideasLeft();
    return list.length ? `<div class="ideas"><p class="ideas-t">${title}</p><ul>${list.map((d) => `<li><button type="button" data-act="idea" data-i="${d.i}">${catIcon(d.category, 22)}<span>${esc(d.q)}</span><i>${t("useIdea")} →</i></button></li>`).join("")}</ul></div>` : "";
  };
  const rwEarn = () => ((S.ui.rw * S.info.creatorFeeBps) / 10000).toFixed(2);
  const isOwner = () => same(S.account, S.info.owner);
  const marketById = (id) => S.markets.find((m) => m.id === id);
  const heatOf = (m) => S.heat.get(m.id) || 0n;
  const paidUntilOf = (m) => { const u = S.hub.paid.get(m.id) || 0; return u > nowS() ? u : 0; };
  const byStake = (a, b) => {
    const pa = paidUntilOf(a) ? 1 : 0, pb = paidUntilOf(b) ? 1 : 0;
    if (pa !== pb) return pb - pa;
    return b.liquidity > a.liquidity ? 1 : b.liquidity < a.liquidity ? -1 : b.volume > a.volume ? 1 : b.volume < a.volume ? -1 : a.id - b.id;
  };
  const who = (a) => { const n = a && S.names.get(a.toLowerCase()); return n ? "@" + n : short(a); };
  const RANKS = [
    { n: "Iron", c: "#8b9099", x: 1 }, { n: "Bronze", c: "#c47a3d", x: 1.2 }, { n: "Silver", c: "#c9ced6", x: 1.5 }, { n: "Gold", c: "#f5c243", x: 2 },
    { n: "Platinum", c: "#5ec8ff", x: 2.5 }, { n: "Diamond", c: "#a98cff", x: 3 }, { n: "Master", c: "#ff7a66", x: 4 }, { n: "Legend", c: "#3cf0a8", x: 5 },
  ];
  const LV = () => RANKS.map((r) => r.n);
  const xpTable = () => (S.hub.table && S.hub.table.xp) || [0, 100, 300, 700, 1500, 3000, 6000, 12000];
  // the admin boost multiplies XP, so it moves the rank and the points together
  const effXp = (xp, boost) => Math.floor((xp * (100 + (boost || 0))) / 100);
  const rankOfXp = (xp) => { const tb = xpTable(); let r = 0; for (let i = 0; i < tb.length; i++) if (xp >= tb[i]) r = i; return r; };
  // points: XP earned inside each rank band × that rank's multiplier (like tax brackets, never goes down)
  const pointsOf = (xp) => { const tb = xpTable(); let p = 0; for (let i = 0; i < tb.length; i++) { const lo = tb[i], hi = i + 1 < tb.length ? tb[i + 1] : Infinity; if (xp > lo) p += (Math.min(xp, hi) - lo) * RANKS[i].x; } return Math.round(p); };
  // rank badges: flat, two tones, one shape family per tier (shields → gem → crown → crest)
  const RK_SHAPES = (() => {
    const D = "#0b0c0f";
    const shield = "M12 1.800 20.200 4.900v6.400c0 5.100-3.400 8.900-8.200 10.900C7.200 20.200 3.800 16.400 3.800 11.300V4.900z";
    const shieldR = "M12 1.800 20.200 4.900v6.400c0 5.100-3.400 8.900-8.200 10.900z";
    const chev = (y) => `<path d="M7.600 ${y}l4.400 3.200 4.400-3.200v2.600l-4.400 3.200-4.400-3.200z" fill="${D}"/>`;
    const base = (c, inner) => `<path d="${shield}" fill="${c}"/><path d="${shieldR}" fill="#000" opacity=".16"/>${inner}`;
    return [
      (c) => base(c, `<rect x="8" y="10" width="8" height="2.400" rx=".4" fill="${D}"/>`),
      (c) => base(c, chev(9)),
      (c) => base(c, chev(6.800) + chev(11.400)),
      (c) => base(c, chev(5.400) + chev(9.200) + chev(13)),
      (c) => `<path d="M12 1.500 21 6v7.200L12 22.500 3 13.200V6z" fill="${c}"/><path d="M12 1.500 21 6v7.200L12 22.500z" fill="#000" opacity=".16"/><path d="M12 6.300l1.300 3.900 3.900 1.300-3.900 1.300-1.300 3.900-1.300-3.900-3.900-1.300 3.900-1.300z" fill="${D}"/>`,
      (c) => `<path d="M6.200 3.500h11.600L22 9.300 12 21.800 2 9.300z" fill="${c}"/><path d="M12 3.500h5.800L22 9.300 12 21.800z" fill="#000" opacity=".16"/><path d="M2 9.300h20M8.400 3.500 7 9.300l5 12.500 5-12.500-1.400-5.800" fill="none" stroke="${D}" stroke-width="1.100" stroke-linejoin="round"/>`,
      (c) => `<path d="M2.800 7.200 7.600 11 12 3.800 16.400 11l4.800-3.800-2 11.600H4.800z" fill="${c}"/><path d="M12 3.800 16.400 11l4.800-3.800-2 11.600H12z" fill="#000" opacity=".16"/><rect x="4.800" y="19.600" width="14.400" height="2.200" rx=".5" fill="${c}"/><circle cx="12" cy="14.400" r="1.700" fill="${D}"/>`,
      (c) => `<path d="M1.500 8.500c2.600.2 4.500 1.500 5.600 3.600-2.700.3-4.600-.8-5.600-3.600zm21 0c-2.600.2-4.500 1.500-5.600 3.600 2.700.3 4.600-.8 5.600-3.600zM2.600 13.200c2.300-.1 4.100.8 5.300 2.600-2.400.6-4.200 0-5.300-2.600zm18.800 0c-2.300-.1-4.100.8-5.300 2.600 2.400.6 4.200 0 5.300-2.600z" fill="${c}" opacity=".85"/><circle cx="12" cy="12" r="6.600" fill="${c}"/><path d="M12 5.400a6.600 6.600 0 0 1 0 13.200z" fill="#000" opacity=".16"/><path d="M12 8.200l1.150 2.400 2.600.35-1.900 1.800.47 2.600L12 14.100l-2.320 1.250.47-2.600-1.900-1.800 2.600-.35z" fill="${D}"/>`,
    ];
  })();
  const rankIcon = (i, size = 18) => { const r = RANKS[i] || RANKS[0]; return `<svg class="rk" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${RK_SHAPES[i] ? RK_SHAPES[i](r.c) : ""}</svg>`; };
  const multOf = (rk, boost) => +(RANKS[rk].x * (1 + (boost || 0) / 100)).toFixed(2);
  const boostOf = (a) => (hubRead && S.hubV2 !== false ? hubRead.boostPct(a).then(Number).catch(() => 0) : Promise.resolve(0));
  const rankTag = (i, size = 14) => `<span class="rk-tag" style="--rk:${RANKS[i].c}">${rankIcon(i, size)}${RANKS[i].n}</span>`;
 const avatar = (addr, size = 72) => { const u = pfpUrl(addr); return u ? `<span class="ava pic" style="width:${size}px;height:${size}px"><img src="${u}" alt="" draggable="false"></span>` : avatarAnon(size); };
  const avatarAnon = (size) => `<span class="ava anon" style="width:${size}px;height:${size}px"><svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><rect width="64" height="64" fill="#2a2d33"/><circle cx="32" cy="25" r="11.500" fill="#8b9099"/><path d="M10 64c1.800-13.500 10.600-21 22-21s20.200 7.500 22 21z" fill="#8b9099"/></svg></span>`;
  const usdOf = (wei) => (S.usd ? Math.round(Number(ethers.formatEther(wei)) * S.usd).toLocaleString("en-US") : "");
  const boostRank = (m) => { if (paidUntilOf(m)) return 0; const i = S.markets.filter((x) => statusOf(x) === "open" && !paidUntilOf(x)).sort(byStake).findIndex((x) => x.id === m.id); return i >= 0 && i < 3 ? i + 1 : 0; };

  async function loadRouteData(force = true) {
    const r = route();
    if (r.name === "market") {
      const m = marketById(r.id);
      if (m) [S.trades[m.id], S.takes[m.id]] = await Promise.all([api.loadTrades(m.id, m.tradeCount), api.loadTakes(m.id, m.takeCount)]);
      if (m && hubRead) await Hub.names([m.creator, ...(S.trades[m.id] || []).slice(-30).map((x) => x.trader), ...(S.takes[m.id] || []).map((x) => x.author)]);
    } else if (r.name === "portfolio") {
      await Promise.all([S.pfTab === "wallets" && (force || Date.now() - WL.at > 14000) ? loadWalletData() : null, loadSpot(force)]);
    } else if (r.name === "tracker") {
      await loadTracker(force);
    } else if (r.name === "admin" && isAdmin()) {
      await loadAdmin(force);
    } else if (r.name === "rewards" && hubRead) {
      await warmRewards(false);
    } else if (r.name === "leaders" || r.name === "rewards") {
      if (!force && Date.now() - (S.ldAt || 0) < 60000) return;
      try { S.leaders = await api.loadLeaders(S.info.accountCount); } catch (e) { console.error(e); if (!S.leaders) S.leaders = []; S.rwErr = true; return; }
      if (hubRead) await Hub.names(S.leaders.map((x) => x.addr)).catch(() => {});
      S.ldAt = Date.now();
    } else if (r.name === "home") {
      const ms = S.markets.filter((m) => m.takeCount > 0).sort((a, b) => b.lastTradeAt - a.lastTradeAt).slice(0, 8);
      const lists = await Promise.all(ms.map((m) => api.loadTakes(m.id, m.takeCount).then((xs) => xs.slice(-3).map((x) => ({ ...x, marketId: m.id })))));
      S.homeTakes = lists.flat().sort((a, b) => b.time - a.time).slice(0, 9);
      if (hubRead) await Hub.names([...S.homeTakes.map((x) => x.author), ...S.feed.slice(0, 14).map((f) => f.trader)]);
    }
  }
  async function loadRewardsData() {
    // leaderboard: exact XP (incl. referrals) for the most active accounts
    const baseXp = (x) => x.marketsCreated * 100 + x.trades * 10 + Number(x.volume / 10n ** 16n) + Number(x.creatorVolume / 10n ** 16n) * 2;
    const top = [...(S.leaders || [])].sort((a, b) => baseXp(b) - baseXp(a)).slice(0, 40);
    const [profs, boosts] = await Promise.all([Promise.all(top.map((x) => hubRead.profileOf(x.addr).catch(() => null))), Promise.all(top.map((x) => boostOf(x.addr)))]);
    S.lb = top.map((x, i) => ({ addr: x.addr, boost: boosts[i], xp: profs[i] ? Number(profs[i].xp) : baseXp(x), refs: profs[i] ? Number(profs[i].referrals) : 0 })).map((x) => ({ ...x, pts: pointsOf(effXp(x.xp, x.boost)), rank: rankOfXp(effXp(x.xp, x.boost)) })).sort((a, b) => b.pts - a.pts);
    try { S.vault = await loadVault(S.account); } catch (e) { console.warn("vault", e); S.vault = null; }
    if (!S.account) { S.refs = null; S.series = null; return; }
    // referral history from the contract's events
    try {
      if (Site.on()) {
        const j = await Site.api("op=refs&a=" + S.account), list = (j.refs || []).map((a) => ethers.getAddress(a));
        const [ps, xps] = await Promise.all([Site.get(list), Promise.all(list.map((a) => hubRead.profileOf(a).then((p) => Number(p.xp)).catch(() => 0)))]);
        await Hub.names(list);
        S.refs = { ok: true, rows: list.map((a, i) => ({ addr: a, time: ps[i].joined, xp: xps[i] })).reverse() };
        throw { skip: true };
      }
      const c = new ethers.Contract(HUB, HUB_ABI, netProvider);
      const ck = "callit.refs." + HUB.toLowerCase() + "." + S.account.toLowerCase();
      let cache = { block: FROM_BLOCK - 1, rows: [] }; try { cache = JSON.parse(LS.get(ck)) || cache; } catch {}
      const head = await netProvider.getBlockNumber();
      const logs = await scanLogs(c, c.filters.ReferrerSet(null, S.account), Math.max(FROM_BLOCK, cache.block + 1));
      const fresh = await Promise.all(logs.map(async (l) => { const b = await netProvider.getBlock(l.blockNumber); return { addr: l.args[0], time: b ? b.timestamp : 0 }; }));
      const all = [...fresh.reverse(), ...cache.rows].slice(0, 50);
      LS.set(ck, JSON.stringify({ block: head, rows: all }));
      const xps = await Promise.all(all.map((x) => hubRead.profileOf(x.addr).then((p) => Number(p.xp)).catch(() => 0)));
      await Hub.names(all.map((x) => x.addr));
      S.refs = { ok: true, rows: all.map((x, i) => ({ ...x, xp: xps[i] })) };
    } catch (e) { if (!e || !e.skip) { console.error(e); S.refs = { ok: false, rows: [] }; } }
    // creator earnings over the last 14 days, from trades on your markets
    try {
      const mine = S.markets.filter((m) => same(m.creator, S.account) && m.tradeCount > 0).slice(-12);
      const lists = await Promise.all(mine.map((m) => api.loadTrades(m.id, m.tradeCount)));
      const day = 86400, end = Math.floor(nowS() / day) * day, start = end - 13 * day, pts = new Array(14).fill(0n);
      let before = 0n;
      lists.flat().forEach((tr) => { const fee = (tr.eth * BigInt(S.info.creatorFeeBps)) / 10000n; const d = Math.floor(tr.time / day) * day; if (d < start) before += fee; else pts[Math.min(13, (d - start) / day)] += fee; });
      let acc = before; S.series = { start, vals: pts.map((v) => (acc += v)) };
    } catch (e) { console.error(e); S.series = null; }
  }
  async function refreshNet() {
    try {
      const [fee, block] = await Promise.all([netProvider.getFeeData(), netProvider.getBlockNumber()]);
      S.net = { ok: true, gas: fee.gasPrice, block };
    } catch { S.net = { ok: false, gas: null, block: 0 }; }
    paintStatus();
  }
  async function refreshUsd() {
    try { const r = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd,eur"); const j = await r.json(); if (j && j.ethereum) { if (j.ethereum.usd) S.usd = Number(j.ethereum.usd); if (j.ethereum.eur) S.eur = Number(j.ethereum.eur); if (route().name === "portfolio") render(); } } catch {}
  }
  async function refresh() {
    refreshNet();
    if (!LIVE) return render();
    try {
      const [markets, info, feed] = await Promise.all([api.loadMarkets(), api.loadInfo(), api.loadFeed(200)]);
      S.markets = markets; S.info = info; S.feed = feed; S.loaded = true; S.loadError = false;
      const cutoff = nowS() - DAY, heat = new Map();
      for (const f of feed) if (f.time >= cutoff) heat.set(f.marketId, (heat.get(f.marketId) || 0n) + f.eth);
      S.heat = heat;
      S.nActive = activeCount(feed); tkCheck(feed);
      if (!refresh._first) { refresh._first = 1; render(); }
      const who = S.account;
      await Promise.all([
        who ? api.loadAccount(who, markets.length).then((a) => { if (who !== S.account) return; S.eth = a.eth; S.creatorFees = a.creatorFees; S.positions = a.positions; S.rec = a.rec; S.accFor = who; S.accErr = false; }).catch((e) => { console.error(e); if (who === S.account && S.accFor !== who) S.accErr = true; }) : Promise.resolve(),
        hubRead ? Hub.load(who).then((h) => { if (who !== S.account) return; Object.assign(S.hub, h); S.hubFor = who; S.hubErr = false; if (S.hub.profile && !S.rw.name) S.rw.name = S.hub.profile.name; }).catch((e) => { console.error(e); if (who === S.account && S.hubFor !== who) S.hubErr = true; }) : Promise.resolve(),
      ]);
      try { await loadRouteData(false); } catch (e) { console.error(e); }
    } catch (e) {
      console.error(e);
      S.loadError = true;
    }
    render();
    if (!refresh._pre && S.loaded && hubRead) { refresh._pre = 1; setTimeout(() => warmRewards(), 1500); }
  }
  // account ID = the order in which the wallet first traded or opened a market on the contract (permanent, on-chain)
  async function loadIds() {
    const n = S.info.accountCount || 0;
    if (n <= S.idsN || loadIds._busy) return;
    loadIds._busy = true;
    try {
      const from = S.idsN, addrs = await api.loadAddrs(from, n);
      addrs.forEach((a, i) => S.ids.set(a.toLowerCase(), from + i + 1));
      S.idsN = from + addrs.length;
      renderBar(route());
    } catch (e) { console.error(e); } finally { loadIds._busy = false; }
  }
  // rewards data is fetched in the background before you open the page, then refreshed at most once a minute
  function warmRewards(force) {
    if (!hubRead || !S.loaded) return Promise.resolve();
    if (S.rwBusy) return S.rwBusy;
    if (!force && Date.now() - S.rwAt < 60000 && S.rwFor === (S.account || "")) return Promise.resolve();
    S.rwBusy = (async () => {
      S.leaders = await api.loadLeaders(S.info.accountCount);
      await Promise.all([Hub.names(S.leaders.map((x) => x.addr)), loadRewardsData()]);
      S.rwAt = Date.now(); S.rwFor = S.account || ""; S.rwErr = false;
    })().catch((e) => { console.error(e); if (!S.leaders) S.leaders = []; if (S.lb == null) S.lb = []; S.rwErr = true; }).finally(() => { S.rwBusy = null; });
    return S.rwBusy;
  }

  function errText(e) {
    if (!e) return "";
    const name = e.revertName || (e.revert && e.revert.name) || "";
    if (name && T["E_" + name]) return t("E_" + name);
    if (name === "NameTaken") return t("rwNameTaken");
    if (name === "BadName") return t("rwNameBad");
    if (e.code === "ACTION_REJECTED" || e.code === 4001 || (e.info && e.info.error && e.info.error.code === 4001)) return t("rejected");
    if (e.code === "INSUFFICIENT_FUNDS") return t("E_funds");
    if (e.data && typeof e.data === "string" && e.data.length >= 10) {
      try { const p = new ethers.Interface(ABI).parseError(e.data); if (p && T["E_" + p.name]) return t("E_" + p.name); } catch {}
      try { const p = new ethers.Interface(HUB_ABI).parseError(e.data); if (p && p.name === "NameTaken") return t("rwNameTaken"); if (p && p.name === "BadName") return t("rwNameBad"); } catch {}
    }
    // wallets often wrap the real reason; dig it out instead of showing "could not coalesce error"
    const inner = [e.info && e.info.error && e.info.error.message, e.error && e.error.message, e.info && e.info.error && e.info.error.data && e.info.error.data.message, e.error && e.error.data && e.error.data.message, e.info && e.info.payload && e.info.payload.error && e.info.payload.error.message].find((x) => typeof x === "string" && x);
    const msg = e.shortMessage || e.message || String(e);
    if (inner && (/coalesce|unknown error|internal json-rpc/i.test(msg) || e.code === "UNKNOWN_ERROR")) return inner;
    if (/insufficient funds/i.test(inner || msg)) return t("E_funds");
    return msg;
  }
  // Estimate gas on the public RPC and hand the wallet a ready gas limit: some wallets fail their own estimate on deployments.
  async function waitTx(tx) {
    let rc = null;
    try { rc = await netProvider.waitForTransaction(tx.hash, 1, 120000); } catch { rc = null; }
    if (!rc) throw new Error("The network is slow to confirm this transaction. It may still go through: check your wallet, then refresh.");
    if (rc.status === 0) throw new Error("The transaction failed on-chain.");
    return rc;
  }
  async function sendTx(signer, req) {
    const from = await signer.getAddress();
    let gasLimit = null;
    try { gasLimit = ((await netProvider.estimateGas({ ...req, from })) * 13n) / 10n; }
    catch (e) { if (e.revert || (typeof e.data === "string" && e.data.length > 2)) throw e; }
    return signer.sendTransaction(gasLimit ? { ...req, gasLimit } : req);
  }

  async function act(key, fn, okMsg) {
    if (S.busy) return;
    S.busy = key; S.ui.err = ""; render();
    // never leave the buttons locked if a wallet window is closed without an answer
    clearTimeout(act._t); act._t = setTimeout(() => { if (S.busy === key) { S.busy = null; render(); toast("Still waiting for your wallet. Buttons are unlocked: try again if nothing happened.", "", true); } }, 150000);
    let res = null;
    try {
      res = await fn();
      if (okMsg) toast(okMsg, res && txUrl(res.hash));
    } catch (e) {
      console.error(e);
      const msg = errText(e);
      S.ui.err = msg;
      if (msg !== t("rejected")) toast(msg, "", true);
      res = null;
    }
    S.busy = null; clearTimeout(act._t);
    SP.at = 0; WL.at = 0; AD.at = 0; S.rwAt = 0;
    await refresh();
    if (res) setTimeout(() => { SP.at = 0; S.rwAt = 0; if (!S.busy) refresh(); }, 2500);
    return res;
  }

  async function connect() {
    try {
      S.ext = await Wallet.connect();
      LS.set("grillzv.connected", "1");
      if (!S.active) S.account = S.ext;
      await refresh();
    } catch (e) { toast(errText(e), "", true); }
  }
  function disconnect() {
    S.account = null; S.ext = null; S.active = null; S.positions = new Map(); S.eth = 0n; S.creatorFees = 0n;
    LS.del("grillzv.connected"); LS.del("callit.active");
    render();
  }

  // ═════════════════════════════ toasts ═════════════════════════════
  function toast(msg, url, bad) {
    const el = document.createElement("div");
    el.className = "toast" + (bad ? " bad" : "");
    el.innerHTML = esc(msg) + (url ? ` <a href="${esc(url)}" target="_blank" rel="noopener">${esc(t("viewTx"))} ↗</a>` : "");
    $("#toasts").appendChild(el);
    setTimeout(() => el.remove(), bad ? 7000 : 4500);
  }

  // ═════════════════════════════ router ═════════════════════════════
  function route() {
    const h = location.hash.replace(/^#\/?/, "").split("?")[0];
    const [a, b] = h.split("/");
    if (a === "markets") return { name: "markets" };
    if (a === "market" && /^\d+$/.test(b || "")) return { name: "market", id: Number(b) };
    if (a === "launch") return { name: "deploy" };
    if (a === "tracker") return { name: "tracker", addr: isAddr(b) ? ethers.getAddress(b.toLowerCase()) : "" };
    if (a === "create" || a === "portfolio" || a === "deploy" || a === "leaders" || a === "docs" || a === "rewards" || a === "admin") return { name: a };
    return { name: "home" };
  }
  const go = (h) => { location.hash = h; };

  // ═════════════════════════════ icons ═════════════════════════════
  const LOGO = `<svg class="logo" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><defs><mask id="q-m"><rect width="24" height="24" fill="#fff"/><path d="M12.200 12.200 23 23" stroke="#000" stroke-width="5.600"/></mask></defs><path mask="url(#q-m)" fill="currentColor" fill-rule="evenodd" d="M11 1.200a9.800 9.800 0 1 1 0 19.600 9.800 9.800 0 0 1 0-19.600Zm0 4.700a5.100 5.100 0 1 0 0 10.200 5.100 5.100 0 0 0 0-10.200Z"/><path d="M12.600 12.600 21.600 21.600" stroke="currentColor" stroke-width="3.200" stroke-linecap="butt"/></svg>`;
  const I = {
    theme: `<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 1.8a6.2 6.2 0 0 1 0 12.4z" fill="currentColor"/></svg>`,
    gas: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.300" aria-hidden="true"><path d="M2 11V2.500A1.500 1.500 0 0 1 3.500 1h3A1.500 1.500 0 0 1 8 2.500V11M1 11h8M2.500 4.500h5M8 5l1.700 1.300V9a.8.8 0 0 0 1.600 0V4.500L9.600 3"/></svg>`,
    help: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.300" aria-hidden="true"><circle cx="6" cy="6" r="5"/><path d="M4.600 4.700a1.500 1.500 0 1 1 2.100 1.400c-.5.200-.7.600-.7 1.100M6 8.800v.1" stroke-linecap="round"/></svg>`,
    docs: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.300" aria-hidden="true"><path d="M3 1h4.500L10 3.500V11H3zM7 1v3h3M4.800 6.500h3.300M4.800 8.500h3.300"/></svg>`,
    x: `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M7.100 5.100L11.400 0h-1L6.700 4.400 3.700 0H.3l4.500 6.600L.3 12h1l4-4.600 3.200 4.600h3.400zM5.700 6.800l-.5-.7L1.700.8h1.600l2.900 4.100.5.700 3.800 5.400H8.900z" fill="currentColor"/></svg>`,
    discord: `<svg width="13" height="12" viewBox="0 0 13 10" aria-hidden="true"><path d="M11 .8A10.700 10.700 0 0 0 8.300 0l-.3.700a9.900 9.900 0 0 0-3 0L4.700 0A10.700 10.700 0 0 0 2 .8 11.200 11.200 0 0 0 .1 8.400 10.800 10.800 0 0 0 3.400 10l.7-1.100a7 7 0 0 1-1.100-.5l.3-.2a7.700 7.700 0 0 0 6.400 0l.3.200a7 7 0 0 1-1.100.5l.7 1.100a10.700 10.700 0 0 0 3.300-1.600A11.200 11.200 0 0 0 11 .8zM4.400 6.900c-.6 0-1.200-.6-1.200-1.300s.5-1.300 1.200-1.300 1.200.6 1.200 1.300-.5 1.300-1.200 1.300zm4.300 0c-.6 0-1.200-.6-1.200-1.300s.5-1.300 1.200-1.300 1.200.6 1.200 1.300-.5 1.300-1.200 1.300z" fill="currentColor"/></svg>`,
    user: `<svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="3.600" r="2.600" fill="currentColor"/><path d="M1 11.500c.4-3 2.400-4.300 5-4.300s4.600 1.300 5 4.300z" fill="currentColor"/></svg>`,
    up: `<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1 9 6H6.300v3H3.700V6H1z" fill="currentColor"/></svg>`,
    chart: `<svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.400" aria-hidden="true"><rect x="1.500" y="1.500" width="11" height="11" rx="2"/><path d="M4 9.500 6.300 7l1.700 1.600L10.500 5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    spark: `<svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 .8 8.400 5.600 13.200 7 8.400 8.400 7 13.200 5.600 8.400.8 7 5.600 5.600z" fill="currentColor"/></svg>`,
    search: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.400" aria-hidden="true"><circle cx="5.200" cy="5.200" r="3.900"/><path d="M8.100 8.100 11 11" stroke-linecap="round"/></svg>`,
    sliders: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.400" stroke-linecap="round" aria-hidden="true"><path d="M2 3.500h6M11 3.500h1M2 10.500h1M6 10.500h6"/><circle cx="9.500" cy="3.500" r="1.500"/><circle cx="4.500" cy="10.500" r="1.500"/></svg>`,
    eth: `<span class="eth-ic" title="ETH on Robinhood Chain"><svg width="9" height="13" viewBox="0 0 9 14" aria-hidden="true"><path d="M4.500 0 0 7.300l4.500 2.600L9 7.300z" fill="currentColor"/><path d="M4.500 10.700 0 8.100 4.500 14 9 8.100z" fill="currentColor" opacity=".6"/></svg><i class="rh-b"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M9.600 1.400C6.400 1.600 3.900 3.800 3.200 7.400L2.300 10.600l.8.200.7-2.300c3.500-.4 5.600-3.200 5.800-7.100z" fill="#0b0d10"/><path d="M8.300 2.900 4.100 8.100" stroke="#00c805" stroke-width=".7" fill="none"/></svg></i></span>`,
    pts: `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1 14.100 4.500v7L8 15 1.900 11.500v-7z" fill="none" stroke="currentColor" stroke-width="1.500"/><path d="M8 5 11 10H5z" fill="currentColor"/></svg>`,
    bolt: `<svg width="9" height="12" viewBox="0 0 9 12" aria-hidden="true"><path d="M5.500 0L0 7h3.500L3 12l6-7.500H5.300z" fill="currentColor"/></svg>`,
    copy: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.500"/><path d="M8 4V2.500A1.500 1.500 0 0 0 6.500 1h-4A1.500 1.500 0 0 0 1 2.500v4A1.500 1.500 0 0 0 2.500 8H4"/></svg>`,
    back: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M7.5 2L3.5 6l4 4"/></svg>`,
    flame: `<svg width="11" height="13" viewBox="0 0 11 13" aria-hidden="true"><path d="M5.6 0c.3 2.2 4.9 3.900 4.900 7.800A5 5 0 0 1 .5 7.800c0-1.500.7-2.700 1.600-3.600.200 1.200.800 1.900 1.500 2.100C3.300 4 4.200 1.500 5.600 0z" fill="currentColor"/></svg>`,
    quote: `<svg width="14" height="12" viewBox="0 0 14 12" aria-hidden="true"><path d="M0 12V7.200C0 3.400 1.900.900 5.400 0l.6 1.500C4 2.200 3.100 3.500 3 5.400h2.700V12zm8 0V7.200C8 3.400 9.900.900 13.400 0l.6 1.500c-2 .7-2.900 2-3 3.900h2.700V12z" fill="currentColor"/></svg>`,
  };
  const CAT_ICON = {
    Crypto: ["#6f5bd8", `<path d="M16 7l6 9-6 9-6-9z" fill="#fff"/>`],
    Stocks: ["#0a8f5d", `<path d="M8 21l5-6 4 3 7-9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`],
    Tech: ["#1f6fe0", `<rect x="10.5" y="10.5" width="11" height="11" rx="2" fill="none" stroke="#fff" stroke-width="2.2"/><path d="M14 7v3M18 7v3M14 22v3M18 22v3M7 14h3M7 18h3M22 14h3M22 18h3" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`],
    Sports: ["#e8742a", `<circle cx="16" cy="16" r="8" fill="none" stroke="#fff" stroke-width="2.2"/><path d="M8.500 13c5 1 10 1 15 0M8.500 19c5-1 10-1 15 0" fill="none" stroke="#fff" stroke-width="1.8"/>`],
    Culture: ["#d64a8b", `<path d="M16 7.500l2.600 5.400 5.900.800-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.800z" fill="#fff"/>`],
    World: ["#12958f", `<circle cx="16" cy="16" r="8" fill="none" stroke="#fff" stroke-width="2.2"/><ellipse cx="16" cy="16" rx="3.600" ry="8" fill="none" stroke="#fff" stroke-width="1.8"/><path d="M8 16h16" stroke="#fff" stroke-width="1.8"/>`],
  };
  const catIcon = (c, size = 30) => {
    const d = CAT_ICON[c];
    return d ? `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="16" fill="${d[0]}"/>${d[1]}</svg>` : "";
  };
  function thumb(m, cls = "mk-img") {
    const u = safeImg(m.imageURI);
    const letter = esc((m.category || m.question || "?")[0].toUpperCase());
    if (u) return `<img class="${cls}" src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-fallback="${letter}">`;
    const ic = catIcon(m.category, 64);
    return `<span class="${cls}">${ic ? ic.replace('width="64" height="64"', 'width="100%" height="100%"') : letter}</span>`;
  }

  // ═════════════════════════════ chrome ═════════════════════════════
  function renderBar(r) {
    const cur = (n) => (r.name === n || (n === "markets" && r.name === "market") ? ' aria-current="page"' : "");
    const tab = (h, n, label) => `<a href="#/${h}"${cur(n)}>${label}</a>`;
    const links = tab("markets", "markets", t("navBoard")) + tab("create", "create", t("navAsk")) + tab("leaders", "leaders", t("navTop")) + `<a href="#/tracker"${cur("tracker")}>Tracker${TK.unread && r.name !== "tracker" ? `<i class="nav-n num">${TK.unread > 99 ? "99+" : TK.unread}</i>` : ""}</a>` + tab("portfolio", "portfolio", t("navMe")) + (isAdmin() ? tab("admin", "admin", "Admin") : "") + tab("rewards", "rewards", t("navRewards"));
    const chip = LIVE ? `<span class="net-chip"><i></i>${esc(CHAIN.name)}</span>` : `<span class="net-chip off"><i></i>${t("preLaunch")}</span>`;
    let right;
    if (r.name === "home") right = `<a class="pill" href="#/markets">${t("openApp")}</a>`;
    else if (!LIVE) right = r.name === "deploy" ? "" : `<a class="pill" href="#/launch">${t("launch")}</a>`;
    else if (S.account) right = `<div class="hd-acct">${notch(I.eth, fmtEth(S.eth, 4) + " ETH", "copyv", S.account, "Copy wallet address")}${profileMenu()}</div>`;
    else right = `<button class="pill" data-act="connect">${t("connect")}</button>`;
    $("#bar").innerHTML = `
      <a class="brand" href="#/" aria-label="Quorum">${LOGO}<span>QUORUM</span></a>
      <nav class="nav tabs">${links}</nav>
      <div class="tools">
        ${LIVE ? "" : chip}
        ${caChip("ca")}
        ${right}
      </div>`;
    $("#mnav").innerHTML = r.name === "home" ? "" : links;
    $("#mnav").hidden = r.name === "home";
  }
  // ── profile menu (top right, replaces the address pill)
  const MI = {
    acct: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="5.500" r="3"/><path d="M2.500 14.500c.6-3 2.800-4.500 5.500-4.500s4.900 1.500 5.500 4.500"/></svg>`,
    bets: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2.500" width="12" height="11" rx="2"/><path d="M5 10.500V8M8 10.500V5.500M11 10.500V7"/></svg>`,
    gear: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="2.200"/><path d="M8 1.500v2M8 12.500v2M1.500 8h2M12.500 8h2M3.400 3.400l1.400 1.400M11.200 11.200l1.400 1.400M3.400 12.600l1.400-1.400M11.200 4.800l1.400-1.400"/></svg>`,
    bell: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 11V7a4 4 0 0 1 8 0v4l1.200 1.500H2.800z"/><path d="M6.500 14a1.600 1.600 0 0 0 3 0"/></svg>`,
    friends: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="5" height="5" rx="1.500"/><rect x="9" y="2" width="5" height="5" rx="1.500"/><rect x="2" y="9" width="5" height="5" rx="1.500"/><circle cx="11.500" cy="11.500" r="2.500"/></svg>`,
    rocket: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9.500 2.500c2-1 4-1 4-1s0 2-1 4L8 10 6 8z"/><path d="M6 8 3.500 7.500 5 5.500h3M8 10l.5 2.500 2-1.500V8M4.500 11.500l-2 2"/></svg>`,
    bug: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4.500" y="4.500" width="7" height="9" rx="3.500"/><path d="M6 4.500a2 2 0 0 1 4 0M8 7.500v6M2 8.500h2.500M11.500 8.500H14M2.500 5l2 1.500M13.500 5l-2 1.500M2.500 13l2-1.500M13.500 13l-2-1.500"/></svg>`,
    wallet: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.500" y="3.500" width="13" height="10" rx="2"/><path d="M1.500 6.500h13M10.500 10h1.500"/></svg>`,
    out: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9.500 2.500h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-3M6.500 11 3.500 8l3-3M3.500 8h7"/></svg>`,
  };
  // notifications = real trades by other wallets on questions you created, newer than your last look
  const notifList = () => {
    if (!S.account) return [];
    return S.feed.filter((f) => { const m = marketById(f.marketId); return m && same(m.creator, S.account) && !same(f.trader, S.account); }).slice(0, 30);
  };
  const notifSeen = () => Number(LS.get("callit.seen." + (S.account || "").toLowerCase()) || 0);
  const notifNew = () => notifList().filter((f) => f.time > notifSeen()).length;
  // account ID: a permanent 9-digit number derived from the wallet address (same on every device)
  const PFP_IC = `<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 5.500A1.500 1.500 0 0 1 3.500 4h1.800l1.200-1.800h3l1.200 1.800h1.800A1.500 1.500 0 0 1 14 5.500v6A1.500 1.500 0 0 1 12.500 13h-9A1.500 1.500 0 0 1 2 11.500z"/><circle cx="8" cy="8.300" r="2.500"/></svg>`;
  const idOf = (a) => (a ? String((BigInt(ethers.keccak256(ethers.toUtf8Bytes("callit:" + a.toLowerCase()))) % 900000000n) + 100000000n) : "");
  const notch = (label, value, act, v, title) => `<button class="notch" data-act="${act}" data-v="${esc(v)}" title="${esc(title)}"><b>${label}</b><span class="num">${value}</span><i>${I.copy}</i></button>`;
  function profileMenu() {
    const open = S.ui.menu, P = S.hub.profile, nm = P && P.name ? "@" + P.name : Vault.nameOf(S.account) || short(S.account), n = notifNew();
    const bugHref = SOCIAL.discord || SOCIAL.x || "";
    const item = (icon, label, attrs, extra = "") => `<li><${attrs.startsWith("href") ? "a" : "button"} class="pm-i" ${attrs}>${MI[icon]}<span>${label}</span>${extra}</${attrs.startsWith("href") ? "a" : "button"}></li>`;
    let notes = "";
    if (open && S.ui.notif) {
      const list = notifList();
      notes = `<div class="pm-notes">${list.length ? list.slice(0, 8).map((f) => { const m = marketById(f.marketId); return `<a href="#/market/${m.id}" class="${f.time > notifSeen() ? "new" : ""}"><b>${esc(who(f.trader))}</b> ${f.isBuy ? "bought" : "sold"} <span class="${f.isYes ? "up" : "down"}">${f.isYes ? "Yes" : "No"}</span> · <span class="num">${fmtEth(f.eth, 3)} ETH</span><em>${esc(m.question)}</em><i>${esc(ago(f.time))}</i></a>`; }).join("") : `<p>No activity on your questions yet.</p>`}</div>`;
    }
    return `<div class="pm${open ? " open" : ""}">
      <button class="pm-btn" data-act="pmenu" aria-haspopup="true" aria-expanded="${open ? "true" : "false"}">${avatar(S.account, 30)}${n ? `<i class="pm-dot num">${n > 99 ? "99+" : n}</i>` : ""}</button>
      ${open ? `<div class="pm-pop" role="menu">
        <div class="pm-head"><button class="pm-pfp" data-act="pfpedit" title="Change profile picture">${avatar(S.account, 38)}<i>${PFP_IC}</i></button><div><b>${esc(nm)}</b><span class="num">${I.eth} ${fmtEth(S.eth, 4)} ETH</span></div></div>
        <div class="pm-notches">${notch("ID", idOf(S.account), "copyv", idOf(S.account), "Copy your account ID")}${notch("Address", short(S.account), "copyv", S.account, t("copy"))}</div>
        <ul>
          ${item("acct", "Account and Rewards", `href="#/rewards" data-act="pmclose"`)}
          ${item("bets", "Portfolio", `href="#/portfolio" data-act="pmclose"`)}
          ${item("wallet", "Wallets", `href="#/portfolio" data-act="pfwallets"`, S.active ? `<em>${esc(Vault.nameOf(S.active))}</em>` : "")}
          ${item("gear", "Theme", `data-act="pmtheme"`, `<em>${document.documentElement.classList.contains("dark") ? "Dark" : "Light"}</em>`)}
          ${item("bell", "Notifications", `data-act="pmnotif"`, n ? `<i class="pm-badge num">${n > 99 ? "99+" : n}</i>` : "")}
          ${notes}
          ${item("friends", "Invite Friends", `data-act="pminvite"`)}
          ${item("rocket", "Feature Updates", `href="#/docs" data-act="pmclose"`)}
          ${bugHref ? item("bug", "Report a Bug", `href="${esc(bugHref)}" target="_blank" rel="noopener" data-act="pmclose"`) : ""}
          <li class="pm-sep"></li>
          ${item("out", "Log Out", `data-act="pmlogout"`).replace('class="pm-i"', 'class="pm-i out"')}
        </ul>
      </div>` : ""}
    </div>`;
  }
  const loadFail = (what) => `<div class="empty"><b>Could not load ${what}</b>The network did not answer. Your funds and data are safe.<br><button class="btn primary" data-act="retry">Try again</button></div>`;
  const banner = () => (LIVE && !isAddr(CONFIG_ADDR) ? `<div class="banner"><span>${t("localBanner")}</span><a href="#/deploy">${t("contract")} →</a></div>` : "");
  const notLive = () => `<div class="empty"><b>${t("notLiveTitle")}</b>${t("notLiveSub", { net: esc(CHAIN.name) })}<br><a class="btn primary" href="#/launch">${t("launch")}</a></div>`;
  const gate = (title) => `<div class="wrap"><div class="page-head"><h1 class="title">${title}</h1></div>${notLive()}</div>${footer()}`;
  const footer = () => "";
  const caChip = (cls) => CA
    ? `<button class="${cls} ca2" data-act="copyca" title="${t("caCopy")}"><b>CA</b><span class="num">${short(CA)}</span><i>${I.copy}<em>${t("caCopyBtn")}</em></i></button>`
    : `<span class="${cls} ca2 off" title="${t("caTitleSoon")}"><b>CA</b><span>${t("caSoonShort")}</span><i>${I.copy}</i></span>`;
  function statusHtml() {
    const n = S.net, live = n.ok;
    const st = !LIVE ? `<span class="sb-st pre"><i></i>${t("sbPre")}</span>` : live === false ? `<span class="sb-st down"><i></i>${t("sbDown")}</span>` : `<span class="sb-st"><i></i>${t("sbLive")}</span>`;
    const gas = n.gas != null ? Number(ethers.formatUnits(n.gas, "gwei")) : null;
    return `
      <div class="sb-l">
        <span class="sb-i" title="${t("tradersN")}">${I.user}<span class="num live-n" data-n="traders">${LIVE && S.loaded ? compact(S.info.accountCount) : "—"}</span></span>
        <span class="sb-i" title="Gas">${I.gas}<span class="num">${gas == null ? "—" : gas < 0.01 ? gas.toFixed(4) : gas.toFixed(2)}</span><span class="dim">${t("sbGas")}</span></span>
        <span class="sb-sep"></span>
        <button class="sb-b sb-tk${TK.mini ? " on" : ""}" data-act="tkmini" title="Wallet tracker">${TRACK_IC}<span>Tracker</span>${TK.unread ? `<i class="nav-n num">${TK.unread > 99 ? "99+" : TK.unread}</i>` : ""}</button>
        <span class="sb-sep"></span>
        ${st}
        ${n.block ? `<span class="sb-i dim num" title="${esc(CHAIN.name)}">#${n.block.toLocaleString("en-US")}</span>` : ""}
      </div>
      <div class="sb-r">
        <button class="sb-b" data-act="theme" title="${t("sbTheme")}">${I.theme}</button>
        <button class="sb-b" data-act="tour" title="${t("sbTour")}">${I.help}<span>${t("sbTour")}</span></button>
        <span class="sb-sep"></span>
        ${SOCIAL.discord ? `<a class="sb-b" href="${esc(SOCIAL.discord)}" target="_blank" rel="noopener" title="Discord">${I.discord}</a>` : ""}
        ${SOCIAL.x ? `<a class="sb-b" href="${esc(SOCIAL.x)}" target="_blank" rel="noopener" title="X">${I.x}</a>` : ""}
        ${CA ? `<button class="sb-b" data-act="copyca" title="${t("caCopy")}"><b>CA</b><span class="num">${short(CA)}</span>${I.copy}</button>` : `<span class="sb-b dim" title="${t("caTitleSoon")}"><b>CA</b> ${t("caSoonShort")}</span>`}
        <a class="sb-b" href="#/docs">${I.docs}<span>${t("docs")}</span></a>
        <span class="sb-copy">© ${new Date().getFullYear()} quorum</span>
      </div>`;
  }
  const compact = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(1) + "K" : String(n));
  function paintMini() {
    let box = $("#tkmini");
    const root = document.documentElement;
    if (!TK.mini) { if (box) box.remove(); root.classList.remove("tk-dock-l", "tk-dock-r"); return; }
    const W0 = (() => { try { return JSON.parse(LS.get("quorum.tkwin")) || {}; } catch { return {}; } })();
    TK.dock = TK.dock ?? (W0.dock || ""); TK.min = TK.min ?? !!W0.min;
    if (!box) {
      box = document.createElement("div"); box.id = "tkmini"; document.body.appendChild(box);
      let r = null; try { r = JSON.parse(LS.get("quorum.tkwin")); } catch {}
      const W = innerWidth, H = innerHeight;
      r = r && r.w ? r : { x: 12, y: H - 44 - 460, w: 420, h: 460 };
      r.w = Math.min(Math.max(320, r.w), W - 20); r.h = Math.min(Math.max(200, r.h), H - 60);
      r.x = Math.min(Math.max(0, r.x), W - 120); r.y = Math.min(Math.max(0, r.y), H - 80);
      Object.assign(box.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px", bottom: "auto" });
      if ((r.dock || "") && !TK.dock) TK.dock = r.dock;
      if (TK.dock) { box.style.left = ""; box.style.top = ""; box.style.height = ""; box.style.width = (r.dw || 380) + "px"; document.documentElement.style.setProperty("--tkw", (r.dw || 380) + "px"); }
      const save = () => { if (TK.dock || TK.min) return; const b = box.getBoundingClientRect(); const r0 = (() => { try { return JSON.parse(LS.get("quorum.tkwin")) || {}; } catch { return {}; } })(); LS.set("quorum.tkwin", JSON.stringify({ ...r0, x: b.left, y: b.top, w: b.width, h: b.height })); };
      box._save = save;
      new ResizeObserver(() => { clearTimeout(box._t); box._t = setTimeout(() => { if (TK.dock && !TK.min) { const r0 = (() => { try { return JSON.parse(LS.get("quorum.tkwin")) || {}; } catch { return {}; } })(); const w = box.getBoundingClientRect().width; LS.set("quorum.tkwin", JSON.stringify({ ...r0, dw: w })); document.documentElement.style.setProperty("--tkw", w + "px"); } else save(); }, 150); }).observe(box);
      box.addEventListener("pointerdown", (e) => {
        const hd = e.target.closest("header"); if (!hd || e.target.closest("button, a")) return;
        e.preventDefault();
        if (TK.dock) { const r0 = (() => { try { return JSON.parse(LS.get("quorum.tkwin")) || {}; } catch { return {}; } })(); tkDock("", true); Object.assign(box.style, { left: Math.max(0, e.clientX - 120) + "px", top: Math.max(0, e.clientY - 20) + "px", width: (r0.w || 420) + "px", height: (r0.h || 460) + "px" }); }
        const b = box.getBoundingClientRect(), ox = e.clientX - b.left, oy = e.clientY - b.top;
        box.classList.add("drag");
        // drop against the left or right edge to dock it there
        const edge = (x) => (x < 40 ? "left" : x > innerWidth - 40 ? "right" : "");
        const mv = (ev) => { box.style.left = Math.min(Math.max(0, ev.clientX - ox), innerWidth - 120) + "px"; box.style.top = Math.min(Math.max(0, ev.clientY - oy), innerHeight - 50) + "px"; const e2 = edge(ev.clientX); root.classList.toggle("tk-hint-l", e2 === "left"); root.classList.toggle("tk-hint-r", e2 === "right"); };
        const up = (ev) => { box.classList.remove("drag"); root.classList.remove("tk-hint-l", "tk-hint-r"); removeEventListener("pointermove", mv); removeEventListener("pointerup", up); const e2 = edge(ev.clientX); if (e2) tkDock(e2); else { save(); const r0 = (() => { try { return JSON.parse(LS.get("quorum.tkwin")) || {}; } catch { return {}; } })(); LS.set("quorum.tkwin", JSON.stringify({ ...r0, dock: "" })); } };
        addEventListener("pointermove", mv); addEventListener("pointerup", up);
      });
    }
    const list = (S.feed || []).filter((f) => tkHas(f.trader)).slice(0, 14);
    const keep = box.querySelector(".tkm-b"), st = keep ? keep.scrollTop : 0;
    box.classList.toggle("min", !!TK.min); box.classList.toggle("dock-l", TK.dock === "left"); box.classList.toggle("dock-r", TK.dock === "right");
    root.classList.toggle("tk-dock-l", TK.dock === "left" && !TK.min); root.classList.toggle("tk-dock-r", TK.dock === "right" && !TK.min);
    box.innerHTML = `<header title="Drag to move · drop on the left or right edge to dock"><span class="tkm-grip">⋮⋮</span><b>${TRACK_IC} Tracker</b><i class="tkm-live" title="Live"></i>${TK.min && TK.unread ? `<i class="nav-n num">${TK.unread}</i>` : ""}<span class="sp"></span>
      <span class="tkm-dock"><button class="sp-ib${TK.dock === "left" ? " on" : ""}" data-act="tkdock" data-v="left" title="Dock left">${DOCK_L}</button><button class="sp-ib${!TK.dock ? " on" : ""}" data-act="tkdock" data-v="" title="Floating window">${DOCK_F}</button><button class="sp-ib${TK.dock === "right" ? " on" : ""}" data-act="tkdock" data-v="right" title="Dock right">${DOCK_R}</button></span>
      <button class="sp-ib" data-act="tkmin" title="${TK.min ? "Expand" : "Minimize"}">${TK.min ? MAX_IC : MIN_IC}</button><button class="sp-ib${TK.notify ? " on" : ""}" data-act="tknotify" title="Alerts ${TK.notify ? "on" : "off"}">${BELL_IC}</button><a class="sp-ib" href="#/tracker" data-act="tkminiopen" title="Open the full Tracker page">${OPEN_IC}</a><button class="sp-ib" data-act="tkmini" title="Close">${WI.x}</button></header>
      <div class="tkm-b">${!TK.list.length ? `<p>No wallet tracked yet. Press the target icon next to a trader, or open the Tracker to paste an address.</p>`
        : list.length ? list.map((f) => { const m = marketById(f.marketId); return m ? `<a class="tkm-r ${f.isBuy ? "buy" : "sell"}" href="#/market/${m.id}">${avatar(f.trader, 22)}<span><b>${nameHtml(f.trader, tkLabel(f.trader))}</b> <em class="${f.isBuy ? "up" : "down"}">${f.isBuy ? "bought" : "sold"}</em> <i class="tag ${f.isYes ? "yes" : "no"}">${f.isYes ? "Yes" : "No"}</i><small>${esc(m.question)}</small></span><span class="r"><b class="num ${f.isBuy ? "up" : "down"}">${fmtEth(f.eth, 4)}</b><small>${esc(ago(f.time))}</small></span></a>` : ""; }).join("")
        : `<p>Tracking ${TK.list.length} wallet${TK.list.length === 1 ? "" : "s"}. Their next trades show up here.</p>`}</div>`;
    const nb = box.querySelector(".tkm-b"); if (nb && st) nb.scrollTop = st;
  }
  const DOCK_L = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.400"><rect x="1.500" y="2.500" width="13" height="11" rx="1.500"/><rect x="1.500" y="2.500" width="5" height="11" rx="1.500" fill="currentColor" fill-opacity=".35"/></svg>`;
  const DOCK_R = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.400"><rect x="1.500" y="2.500" width="13" height="11" rx="1.500"/><rect x="9.500" y="2.500" width="5" height="11" rx="1.500" fill="currentColor" fill-opacity=".35"/></svg>`;
  const DOCK_F = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.400"><rect x="1.500" y="2.500" width="13" height="11" rx="1.500"/><rect x="5" y="5.500" width="7" height="5" rx="1" fill="currentColor" fill-opacity=".35"/></svg>`;
  const OPEN_IC = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"><path d="M9 2.500h4.500V7M13.500 2.500 7.500 8.500M12 9.500v3a1 1 0 0 1-1 1H3.500a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3"/></svg>`;
  const MIN_IC = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round"><path d="M3.500 8h9"/></svg>`;
  const MAX_IC = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.500"><rect x="3" y="3" width="10" height="10" rx="1.500"/></svg>`;
  function tkDock(side, keepOpen) {
    TK.dock = side || ""; if (!keepOpen) TK.min = false;
    const box = $("#tkmini"), r0 = (() => { try { return JSON.parse(LS.get("quorum.tkwin")) || {}; } catch { return {}; } })();
    LS.set("quorum.tkwin", JSON.stringify({ ...r0, dock: TK.dock, min: TK.min }));
    if (box) {
      if (TK.dock) { box.style.left = ""; box.style.top = ""; box.style.height = ""; box.style.width = (r0.dw || 380) + "px"; }
      else if (!keepOpen) { Object.assign(box.style, { left: (r0.x ?? 12) + "px", top: (r0.y ?? innerHeight - 504) + "px", width: (r0.w || 420) + "px", height: (r0.h || 460) + "px" }); }
    }
    paintMini();
  }
  function paintStatus() {
    paintMini();
    const el = $("#sbar"); if (!el) return;
    const prev = {}; el.querySelectorAll(".live-n").forEach((n) => (prev[n.dataset.n] = n.textContent));
    el.innerHTML = statusHtml();
    el.querySelectorAll(".live-n").forEach((n) => { if (prev[n.dataset.n] != null && prev[n.dataset.n] !== n.textContent) { n.classList.add("bump"); setTimeout(() => n.classList.remove("bump"), 900); } });
  }
  // light poll for the status bar: total traders, wallets active in the last 15 min, gas, block
  async function pollLive() {
    if (!LIVE || document.hidden) return refreshNet();
    try {
      const [info, feed] = await Promise.all([api.loadInfo(), api.loadFeed(200)]);
      const moved = info.totalTrades !== S.info.totalTrades;
      S.info = { ...S.info, accountCount: info.accountCount, totalTrades: info.totalTrades, totalVolume: info.totalVolume };
      if (moved && !S.busy && (route().name === "market" || route().name === "markets")) return refresh();
      S.nActive = activeCount(feed);
      S.feed = feed; tkCheck(feed);
    } catch {}
    refreshNet();
  }
  const activeCount = (feed) => { const cut = nowS() - 15 * 60, w = new Set(); for (const f of feed) if (f.time >= cut) w.add(f.trader.toLowerCase()); for (const m of S.markets) if (m.createdAt >= cut) w.add(m.creator.toLowerCase()); return w.size; };

  // ═════════════════════════════ pages ═════════════════════════════
  const openMarkets = () => S.markets.filter((m) => statusOf(m) === "open");
  const hotSort = (a, b) => {
    const ha = heatOf(a), hb = heatOf(b);
    if (ha !== hb) return hb > ha ? 1 : -1;
    return b.volume > a.volume ? 1 : b.volume < a.volume ? -1 : b.createdAt - a.createdAt;
  };

  function tickerHtml() {
    const items = S.feed.slice(0, 14).map((f) => {
      const m = marketById(f.marketId);
      if (!m) return "";
      return `<a class="tick" href="#/market/${m.id}"><span class="num dim">${nameHtml(f.trader)}</span> ${f.isBuy ? t("bought").toLowerCase() : t("sold").toLowerCase()} <b class="${f.isYes ? "up" : "down"}">${f.isYes ? t("yes") : t("no")}</b> <span class="num">${fmtEth(f.eth, 3)} ETH</span> <span class="tick-q">${esc(m.question)}</span> <span class="dim">${esc(ago(f.time))}</span></a>`;
    }).filter(Boolean);
    if (!items.length) return "";
    const row = items.join("");
    return `<div class="ticker" aria-label="${t("ticker")}"><div class="ticker-track">${row}${row}</div></div>`;
  }

  function pageHome() {
    const words = (s) => s.split(" ").map((w, i) => `<span class="lp-w"><span style="animation-delay:${i * 60}ms">${esc(w)}</span></span>`).join("");
    const staked = S.markets.reduce((a, m) => a + m.collateral, 0n);
    const cats = (CFG.categories || []).filter((c) => CAT_ICON[c]).slice(0, 6);
    const live = openMarkets();
    const ok = LIVE && S.loaded && !S.loadError;
    const fig = (k, v, n, dp = 0, suf = "") => `<div class="lp-fig"><dt>${k}</dt><dd class="num"${ok ? ` data-count="${n}" data-dp="${dp}" data-suf="${suf}"` : ""}>${v}</dd></div>`;
    const ethNum = (v) => Number(ethers.formatEther(v));
    const cfee = String(S.info.creatorFeeBps / 100), pfee = String(S.info.protocolFeeBps / 100);
    const hot = [...live].sort(byStake).slice(0, 6);
    const world = (c) => {
      const n = live.filter((m) => m.category === c).length;
      return `<li class="lp-world"><a href="#/markets" data-act="cat" data-cat="${esc(c)}" aria-label="${esc(c)}"><span class="lp-orb">${catIcon(c)}</span><b>${esc(c)}</b><small class="num">${ok ? `${n} ${t("live")}` : "—"}</small></a></li>`;
    };
    const fact = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    const feat = (n) => `<article class="feat"><span class="feat-n num">0${n}</span><h3>${t("diff" + n)}</h3><p>${t("diff" + n + "p", { cfee })}</p></article>`;
    const step = (n) => `<li class="card step"><span class="step-n num">${n}</span><h3>${t("how" + n)}</h3><p>${t("how" + n + "p")}</p></li>`;
    const faq = (n) => `<details class="faq"><summary>${t("faq" + n)}</summary><p>${t("faq" + n + "a")}</p></details>`;
    const takesTotal = S.markets.reduce((a, m) => a + m.takeCount, 0);
    const bn = (label, text, n, dp = 0) => `<div class="bn"><b class="num" data-count="${n}" data-dp="${dp}" data-lazy="1">${text}</b><span>${label}</span></div>`;
    return `
      <section class="hero h2v">
        <div class="hero-bg"></div>
        <div class="hero-in">
          <div class="hero-copy">
            <h1 class="hero-h"><span class="ln"><span>${t("heroL1")}</span></span><span class="ln"><span><mark>${t("heroL2a")}</mark> ${t("heroL2b")}</span></span><span class="ln"><span>${t("heroL3")}</span></span></h1>
            <p class="hero-sub">${t("heroSub", { cfee })}</p>
            <form class="ask" id="askForm"><input id="hq" data-in="hq" maxlength="200" autocomplete="off" placeholder="${t("askPh")}" value="${esc(S.form.q)}"><button type="submit">${t("askBtn")}</button></form>
            ${CA ? `<button class="ca-bar" data-act="copyca" title="${t("caCopy")}"><b>CA</b><span class="num">${esc(CA)}</span><i>${I.copy}${t("caCopyBtn")}</i></button>` : `<div class="ca-bar off"><b>CA</b><span>${t("caTitleSoon")}</span></div>`}
          </div>
          <div class="hero-board card">
            <header><div><b>${t("boardNow")}</b><span>${t("boardNowSub")}</span></div><a class="lp-ghost" href="#/markets">${t("openBoard")}</a></header>
            <div class="hb-rows">${!LIVE ? DEFAULTS.slice(0, 5).map(previewRow).join("") : !S.loaded ? '<div class="skel" style="height:320px;border-radius:0"></div>' : (live.length ? [...live].sort(byStake).slice(0, 5).map(boardRow).join("") : DEFAULTS.slice(0, 5).map(previewRow).join(""))}</div>
          </div>
        </div>
        <dl class="hero-figs lp-figs">
          ${fig(t("fVolume"), ok ? fmtEth(S.info.totalVolume, 2) + " ETH" : "—", ok && ethNum(S.info.totalVolume), 2, " ETH")}
          ${fig(t("fMarkets"), ok ? S.markets.length : "—", S.markets.length)}
          ${fig(t("fTraders"), ok ? S.info.accountCount : "—", S.info.accountCount)}
          ${fig(t("fLiquidity"), ok ? fmtEth(staked, 2) + " ETH" : "—", ok && ethNum(staked), 2, " ETH")}
        </dl>
      </section>
      ${ok ? tickerHtml() : ""}
      <div class="wrap home">
        <section class="hsec">
          <div class="hsec-head"><div><h2 class="h2">${split(t(LIVE ? "featured" : "hotPre"))}</h2><p class="sub">${t(LIVE ? "featuredSub" : "hotPreSub")}</p></div>${(ok && hot.length) || !LIVE ? `<a class="lp-ghost" href="#/markets">${t("seeAll")}</a>` : ""}</div>
          ${!LIVE ? `<div class="grid">${DEFAULTS.slice(0, 3).map(previewCard).join("")}</div>` : !S.loaded ? `<div class="grid">${'<div class="skel"></div>'.repeat(3)}</div>` : S.loadError ? `<div class="empty"><b>${t("rpcError")}</b></div>` : hot.length ? `<div class="grid">${hot.map(marketCard).join("")}</div>` : `<div class="empty"><b>${t("noMarkets")}</b>${t("noMarketsSub")}<br><a class="btn primary" href="#/create">${t("createMarket")}</a></div>`}
        </section>
      </div>
      ${bandHtml()}
      ${storyHtml()}
      <div class="wrap home">
        ${ok ? `<section class="hsec">
          <div class="hsec-head"><div><h2 class="h2">${split(t("soFar"))}</h2><p class="sub">${t("soFarSub")}</p></div></div>
          <div class="bignums">
            ${bn(t("bnVolume"), fmtEth(S.info.totalVolume, 2), ethNum(S.info.totalVolume), 2)}
            ${bn(t("bnTrades"), S.info.totalTrades, S.info.totalTrades)}
            ${bn(t("bnMarkets"), S.markets.length, S.markets.length)}
            ${bn(t("bnTraders"), S.info.accountCount, S.info.accountCount)}
            ${bn(t("bnTakes"), takesTotal, takesTotal)}
            ${bn(t("bnStaked"), fmtEth(staked, 2), ethNum(staked), 2)}
          </div>
        </section>` : ""}
        ${ok && S.homeTakes.length ? `<section class="hsec">
          <div class="hsec-head"><div><h2 class="h2">${split(t("takesTitle"))}</h2><p class="sub">${t("takesHomeSub")}</p></div></div>
          <div class="take-wall" data-scroll>${S.homeTakes.map(takeTile).join("")}</div>
        </section>` : ""}
      </div>
      <section class="cta" data-scroll>
        <div class="floor"><div class="floor-grid"></div></div>
        <div class="cta-glow"></div>
        <div class="cta-inner">
          <h2 class="cta-title">${split(t("ctaTitle"))}</h2>
          <p class="sub">${t("ctaSub", { cfee })}</p>
          <div class="lp-cta"><a class="lp-go" href="#/create">${t("createMarket")}</a><a class="lp-ghost" href="#/markets">${t("explore")} →</a></div>
        </div>
      </section>${footer()}`;
  }

  // ── home building blocks ──
  const split = (s) => s.split(" ").map((w, i) => `<span class="w"><span style="--wi:${i}">${esc(w)}</span></span>`).join(" ");
  function bandHtml() {
    const words = t("bandWords").split(" ").map((w) => (w === "Yes" ? `<em class="y">${w}</em>` : w === "No" ? `<em class="n">${w}</em>` : esc(w))).join(" ");
    const row = `<span>${words}</span>`.repeat(4);
    return `<div class="band" data-scroll aria-hidden="true"><div class="band-tilt"><div class="band-row r1">${row}</div><div class="band-row r2">${row}</div></div></div>`;
  }
  function storyHtml() {
    const steps = [1, 2, 3].map((n) => `<li data-n="${n - 1}"><span class="num">0${n}</span><div><h3>${t("how" + n)}</h3><p>${t("how" + n + "p")}</p></div></li>`).join("");
    const trade = (side, amt, cls) => `<li class="${cls}"><span class="tag ${side === "Yes" ? "yes" : "no"}">${side}</span><span class="num">+${amt} ETH</span></li>`;
    return `
      <section class="story" data-sticky>
        <div class="story-pin">
          <div class="story-copy">
            <p class="eyebrow">${t("storyEyebrow")}</p>
            <h2 class="h2">${t("howTitle")}</h2>
            <ol class="story-steps">${steps}</ol>
            <div class="story-bar"><i></i></div>
          </div>
          <div class="story-stage">
            <div class="demo-shadow"></div>
            <div class="demo-card">
              <div class="demo-face front">
                <div class="demo-top"><span class="tag">${t("example")}</span><span class="demo-live"><i></i>${t("demoOpen")}</span></div>
                <h3>${t("exampleQ")}</h3>
                <div class="demo-pct"><b class="num" data-demo="pct">50%</b><span>${t("chance")}</span></div>
                <div class="meter"><i></i></div>
                <ul class="demo-trades">${trade("Yes", "0.40", "t1")}${trade("No", "0.15", "t2")}${trade("Yes", "0.25", "t3")}</ul>
                <div class="demo-odds"><span class="odd yes"><span>${t("yes")}</span><b class="num" data-demo="yes">0.50</b></span><span class="odd no"><span>${t("no")}</span><b class="num" data-demo="no">0.50</b></span></div>
              </div>
              <div class="demo-face back">
                <span class="tag yes">${t("demoResolved")}</span>
                <b class="demo-win">${t("demoBackTitle")}</b>
                <p>${t("demoBackSub")}</p>
                <span class="btn primary">${t("demoClaim")}</span>
              </div>
            </div>
          </div>
        </div>
      </section>`;
  }
  function coinHtml() {
    let edge = "";
    for (let i = 0; i < 14; i++) edge += `<i style="--z:${i - 6.5}"></i>`;
    return `<div class="coin" data-scroll aria-hidden="true"><div class="coin-body">${edge}<div class="coin-face yes">${t("yes")}</div><div class="coin-face no">${t("no")}</div></div></div>`;
  }
  function takeTile(x) {
    const m = marketById(x.marketId);
    return `<a class="take tw ${x.isYes ? "yes" : "no"}" href="#/market/${x.marketId}"><p>${esc(x.text)}</p>
      <div class="take-meta"><span class="tag ${x.isYes ? "yes" : "no"}">${x.isYes ? t("yes") : t("no")}</span><span class="num"><b>${fmtEth(x.eth, 4)} ETH</b> ${t("staked")}</span><span class="num">${nameHtml(x.author)}</span></div>
      ${m ? `<span class="tw-q">${esc(m.question)}</span>` : ""}</a>`;
  }

  function statusTag(m) {
    const s = statusOf(m);
    if (s === "resolved") return m.outcome === YES ? `<span class="tag yes">${t("resolved")} · ${t("yes")}</span>` : m.outcome === NO ? `<span class="tag no">${t("resolved")} · ${t("no")}</span>` : `<span class="tag warn">${t("cancelled")}</span>`;
    if (s === "closed") return `<span class="tag warn">${t("closedWait")}</span>`;
    return "";
  }
  function marketCard(m) {
    const s = statusOf(m);
    const p = pctNum(m.priceYes), h = heatOf(m), br = s === "open" ? boostRank(m) : 0, pd = s === "open" ? paidUntilOf(m) : 0;
    const odds = s === "open"
      ? `<div class="odds"><a class="odd yes" style="flex:${Math.max(p, 12)}" href="#/market/${m.id}" data-act="pick" data-side="yes"><span>${t("yes")}</span><b class="num">${fmtEth(m.priceYes, 2)}</b></a><a class="odd no" style="flex:${Math.max(100 - p, 12)}" href="#/market/${m.id}" data-act="pick" data-side="no"><span>${t("no")}</span><b class="num">${fmtEth(WAD - m.priceYes, 2)}</b></a></div>`
      : `<div>${statusTag(m)}</div>`;
    return `
      <article class="card mk${pd ? " paid" : br ? " boosted" : ""}">
        ${pd ? `<span class="boost-tag paid">${I.bolt}${t("paid")}</span>` : br ? `<span class="boost-tag">${I.bolt}${t("boosted")} · <span class="num">${fmtEth(m.liquidity, 3)} ETH</span></span>` : ""}
        <div class="mk-top">${thumb(m)}<h3 class="mk-q"><a href="#/market/${m.id}">${esc(m.question)}</a></h3>
          <div class="mk-pct"><b class="num">${pct(m.priceYes)}</b><span>${t("chance")}</span></div></div>
        ${odds}
        <div class="mk-meta">
          <span class="mk-chips">${h > 0n ? `<span class="heat" title="${t("h24")}">${I.flame}<span class="num">${fmtEth(h, 2)} ETH</span> ${t("h24")}</span>` : `<span class="num">${fmtEth(m.volume, 2)} ETH ${t("vol")}</span>`}${m.takeCount ? `<span class="mk-takes">${I.quote}<span class="num">${m.takeCount}</span></span>` : ""}</span>
          <span>${s === "open" ? t("ends") : t("ended")} ${fmtDate(m.closeTime, false)}</span>
        </div>
      </article>`;
  }
  function previewCard(d) {
    const m = { category: d.category, question: d.q, imageURI: "" };
    return `
      <article class="card mk pre">
        <div class="mk-top">${thumb(m)}<h3 class="mk-q"><a href="#/launch">${esc(d.q)}</a></h3>
          <div class="mk-pct"><b class="num">50%</b><span>${t("chance")}</span></div></div>
        <div class="odds"><span class="odd yes" style="flex:50"><span>${t("yes")}</span><b class="num">0.5</b></span><span class="odd no" style="flex:50"><span>${t("no")}</span><b class="num">0.5</b></span></div>
        <div class="mk-meta"><span class="tag warn">${t("opensAtLaunch")}</span><span>${t("ends")} ${fmtDate(d.t, false)}</span></div>
      </article>`;
  }
  const BOARD = Object.assign({ newMinutes: 10, midMinutes: 20 }, CFG.board || {});
  const ageShort = (sec) => { const a = Math.max(0, nowS() - sec); return a < 60 ? a + "s" : a < 3600 ? Math.floor(a / 60) + "m" : a < 86400 ? Math.floor(a / 3600) + "h" : Math.floor(a / 86400) + "d"; };
  const COLS = ["new", "mid", "old"];
  const EMPTY_F = { ageMin: "", ageMax: "", devMin: "", devMax: "", trMin: "", volMin: "", stakeMin: "", pMin: "", pMax: "" };
  const AGE_DEF = { new: { ageMax: String(BOARD.newMinutes) }, mid: { ageMin: String(BOARD.newMinutes), ageMax: String(BOARD.midMinutes) }, old: { ageMin: String(BOARD.midMinutes) } };
  const colF = (key) => ({ ...EMPTY_F, ...AGE_DEF[key] });
  const colDefault = (key) => ({ q: "", open: false, f: colF(key), v: 2 });
  S.cols = (() => { try { const j = JSON.parse(LS.get("callit.cols") || "null"); if (j && j.new) { for (const k of COLS) { const old = j[k] || {}; j[k] = old.v === 2 ? { ...colDefault(k), ...old, open: false, f: { ...colF(k), ...(old.f || {}) } } : colDefault(k); } return j; } } catch {} return { new: colDefault("new"), mid: colDefault("mid"), old: colDefault("old") }; })();
  const saveCols = () => LS.set("callit.cols", JSON.stringify(S.cols));
  const devCount = () => { const c = new Map(); for (const m of S.markets) { const k = m.creator.toLowerCase(); c.set(k, (c.get(k) || 0) + 1); } return c; };
  function colList(key) {
    const C = S.cols[key], f = C.f, q = C.q.trim().toLowerCase(), now = nowS(), a = BOARD.newMinutes, b = BOARD.midMinutes, dev = devCount();
    const n = (v) => (v === "" || v == null || isNaN(Number(v)) ? null : Number(v));
    const e = (v) => (v === "" ? null : parseAmount(v));
    const ageMin = n(f.ageMin), ageMax = n(f.ageMax), devMin = n(f.devMin), devMax = n(f.devMax), trMin = n(f.trMin), pMin = n(f.pMin), pMax = n(f.pMax), volMin = e(f.volMin), stakeMin = e(f.stakeMin);
    return S.markets.filter((m) => {
      if (statusOf(m) !== "open") return false;
      const age = (now - m.createdAt) / 60;
      if (S.ui.cat !== "all" && m.category !== S.ui.cat) return false;
      if (ageMin != null && age < ageMin) return false;
      if (ageMax != null && age >= ageMax) return false;
      const d = dev.get(m.creator.toLowerCase()) || 0;
      if (devMin != null && d < devMin) return false;
      if (devMax != null && d > devMax) return false;
      if (trMin != null && m.traders < trMin) return false;
      if (volMin && m.volume < volMin) return false;
      if (stakeMin && m.liquidity < stakeMin) return false;
      const p = pctNum(m.priceYes);
      if (pMin != null && p < pMin) return false;
      if (pMax != null && p > pMax) return false;
      return !q || m.question.toLowerCase().includes(q) || (m.category || "").toLowerCase().includes(q);
    }).sort(byStake);
  }
  function boardRow(m, key) {
    const h = heatOf(m), br = boostRank(m), d = devCount().get(m.creator.toLowerCase()) || 0;
    const btn = (side) => `<a class="${side === "yes" ? "y" : "n"}" href="#/market/${m.id}" data-act="pick" data-side="${side}">${t(side)}</a>`;
    return `
      <article class="row${br ? " boosted" : ""}">
        ${thumb(m, "row-img")}
        <div class="row-main">
          <h3><a href="#/market/${m.id}">${esc(m.question)}</a></h3>
          <div class="row-meta">
            <span class="age num">${ageShort(m.createdAt)}</span>
            <span class="rm stake" title="${t("stakedBy")}">${I.bolt}<span class="num">${fmtEth(m.liquidity, 3)}</span></span>
            <span class="rm" title="${t("volume")}">V <span class="num">${fmtEth(m.volume, 3)}</span></span>
            <span class="rm" title="${t("tradersN")}">${I.user}<span class="num">${m.traders}</span></span>
            <span class="rm" title="${t("devShort")}">${t("devShort")} <span class="num">${d}</span></span>
            ${m.takeCount ? `<span class="rm" title="${t("takes")}">${I.quote}<span class="num">${m.takeCount}</span></span>` : ""}
            ${h > 0n ? `<span class="rm heat">${I.flame}<span class="num">${fmtEth(h, 2)}</span></span>` : ""}
          </div>
        </div>
        <div class="row-side">
          <b class="num">${pct(m.priceYes)}</b>
          <div class="row-btns">${btn("yes")}${btn("no")}</div>
        </div>
      </article>`;
  }
  function previewRow(d) {
    return `<article class="row pre">${thumb({ category: d.category, question: d.q, imageURI: "" }, "row-img")}
      <div class="row-main"><h3><a href="#/launch">${esc(d.q)}</a></h3><div class="row-meta"><span class="tag warn">${t("opensAtLaunch")}</span></div></div>
      <div class="row-side"><b class="num">50%</b></div></article>`;
  }
  function colBody(key) {
    if (!LIVE) return key === "new" ? DEFAULTS.map(previewRow).join("") : `<p class="col-empty">${t("colEmpty")}</p>`;
    if (!S.loaded) return S.loadError ? `<p class="col-empty">${t("rpcError")}</p>` : '<div class="skel" style="height:100%;border-radius:0"></div>';
    const list = colList(key);
    return list.length ? list.map((m) => boardRow(m, key)).join("") : `<p class="col-empty">${t("colEmpty")}</p>`;
  }
  function colFilters(key) {
    const f = S.cols[key].f;
    const fld = (k, label, ph) => `<label><span>${label}</span><input id="cf-${key}-${k}" data-cf="${key}" data-k="${k}" inputmode="decimal" placeholder="${ph}" value="${esc(f[k])}"></label>`;
    return `<div class="col-fp">
      ${fld("ageMin", t("fAgeMin"), "0")}${fld("ageMax", t("fAgeMax"), "∞")}
      ${fld("devMin", t("fDevMin"), "0")}${fld("devMax", t("fDevMax"), "∞")}
      ${fld("trMin", t("fTrMin"), "0")}${fld("volMin", t("fVolMin"), "0")}
      ${fld("stakeMin", t("fStakeMin"), "0")}<span></span>
      ${fld("pMin", t("fPMin"), "0")}${fld("pMax", t("fPMax"), "100")}
      <div class="col-fp-btns"><button class="btn sm" data-act="creset" data-col="${key}">${t("fReset")}</button><button class="btn primary sm" data-act="cfilters" data-col="${key}">${t("fApply")}</button></div>
    </div>`;
  }
  const activeFilters = (key) => { const d = colF(key), f = S.cols[key].f; return Object.keys(f).filter((k) => f[k] !== d[k]).length; };
  function colHtml(key, title) {
    const C = S.cols[key], nf = activeFilters(key), count = LIVE && S.loaded ? colList(key).length : key === "new" && !LIVE ? DEFAULTS.length : 0;
    return `<section class="col" data-col="${key}">
      <header>
        <div class="col-t"><h2>${title}<span class="num" id="cc-${key}">${count}</span></h2></div>
        <div class="col-tools">
          <label class="col-search">${I.search}<input id="cs-${key}" data-cs="${key}" placeholder="${t("colSearch")}" value="${esc(C.q)}" autocomplete="off"></label>
          <button class="col-fbtn${C.open ? " on" : ""}" data-act="cfilters" data-col="${key}" title="${t("colFilters")}">${I.sliders}${nf ? `<i class="num">${nf}</i>` : ""}</button>
        </div>
      </header>
      ${C.open ? colFilters(key) : ""}
      <div class="col-body" id="cb-${key}">${colBody(key)}</div>
    </section>`;
  }
  function gridHtml() {
    const a = String(BOARD.newMinutes), b = String(BOARD.midMinutes);
    return `<div class="board full">${colHtml("new", t("colNew"))}${colHtml("mid", t("colMid"))}${colHtml("old", t("colOld"))}</div>`;
  }
  function repaintCol(key) {
    const body = $("#cb-" + key), cc = $("#cc-" + key);
    if (body) body.innerHTML = colBody(key);
    if (cc) cc.textContent = LIVE && S.loaded ? colList(key).length : 0;
  }
  function pageMarkets() {
    const u = S.ui;
    const cats = [...new Set([...(CFG.categories || []), ...S.markets.map((m) => m.category).filter(Boolean)])];
    const chip = (v, label) => `<button class="chip" data-act="cat" data-cat="${esc(v)}" aria-pressed="${u.cat === v}">${esc(label)}</button>`;
    return `
      <div class="board-page">${banner()}
        <div class="board-top"><h1>${t("boardTitle")}</h1><div class="board-cats">${chip("all", t("all"))}${cats.map((c) => chip(c, c)).join("")}</div><a class="btn primary sm" href="#/create">${t("createMarket")}</a></div>
        <div id="grid">${gridHtml()}</div>
      </div>`;
  }

  function chartSvg(m, trades) {
    const W = 640, H = 240, L = 8, R = 44, Tp = 12, B = 24;
    const end = m.outcome !== 0 ? m.resolvedAt || m.closeTime : Math.min(nowS(), m.closeTime);
    const t0 = m.createdAt, t1 = Math.max(end, t0 + 60);
    const pts = [[t0, 50]];
    for (const tr of trades) pts.push([Math.min(Math.max(tr.time, t0), t1), pctNum(tr.priceYes)]);
    const last = pts[pts.length - 1][1];
    pts.push([t1, last]);
    const x = (v) => L + ((v - t0) / (t1 - t0)) * (W - L - R);
    const y = (v) => Tp + (1 - v / 100) * (H - Tp - B);
    let d = `M${x(pts[0][0]).toFixed(1)},${y(pts[0][1]).toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) d += `H${x(pts[i][0]).toFixed(1)}V${y(pts[i][1]).toFixed(1)}`;
    const area = d + `V${y(0)}H${x(t0)}Z`;
    const grid = [0, 25, 50, 75, 100].map((g) => `<line class="grid-l" x1="${L}" x2="${W - R}" y1="${y(g)}" y2="${y(g)}"/><text x="${W - R + 8}" y="${y(g) + 4}">${g}%</text>`).join("");
    const lbl = (v, anchor) => `<text x="${x(v)}" y="${H - 6}" text-anchor="${anchor}">${esc(fmtDate(v, false))}</text>`;
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t("price")}">${grid}<path class="ar" d="${area}"/><path class="ln" d="${d}"/><circle class="dot" cx="${x(t1)}" cy="${y(last)}" r="4"/>${lbl(t0, "start")}${lbl(t1, "end")}</svg>`;
  }

  function tradeSummary(m) {
    const u = S.ui, isYes = u.side === "yes", pos = S.positions.get(m.id);
    const amt = parseAmount(u.amount);
    let rows = "", label = "", disabled = false;
    const sideName = isYes ? t("yes") : t("no");
    if (u.tab === "buy") {
      label = `${t("buy")} ${sideName}`;
      if (amt && amt > 0n) {
        const q = quoteBuy(m, isYes, amt);
        const avg = q.shares > 0n ? (amt * WAD) / q.shares : 0n;
        const profit = q.shares > amt ? Number(((q.shares - amt) * 10000n) / amt) / 100 : 0;
        rows = `<div><span>${t("avgPrice")}</span><b class="num">${fmtEth(avg, 3)} ETH</b></div>
          <div><span>${t("sharesOut")}</span><b class="num">${fmtShares(q.shares)}</b></div>
          <div><span>${t("feeLine")} (${m.feeBps / 100}%)</span><b class="num">${fmtEth(q.fee, 5)} ETH</b></div>
          <div class="big"><span>${t("toWin", { side: sideName })}</span><b class="num">${fmtEth(q.shares, 4)} ETH <small>(+${profit.toFixed(0)}%)</small></b></div>`;
        // outcome calculator: what this trade (and your whole position) pays in each case, at the live price
        const other = isYes ? t("no") : t("yes"), gain = q.shares - amt;
        const eur = (w) => (S.eur ? ` <i>≈ ${(Number(ethers.formatEther(w < 0n ? -w : w)) * S.eur).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} €</i>` : "");
        const hy = pos ? pos.yes : 0n, hn = pos ? pos.no : 0n;
        const allWin = (isYes ? hy : hn) + q.shares, allLose = isYes ? hn : hy;
        rows += `<div class="calc"><h5>${I.spark || ""} If you buy now <em>live</em></h5>
          <div class="calc-r win"><span>If <b>${sideName}</b> wins</span><p><b class="num">+${fmtEth(gain > 0n ? gain : 0n, 4)} ETH</b>${eur(gain)}<small>you receive ${fmtEth(q.shares, 4)} ETH</small></p></div>
          <div class="calc-r lose"><span>If <b>${other}</b> wins</span><p><b class="num">-${fmtEth(amt, 4)} ETH</b>${eur(amt)}<small>you lose your stake</small></p></div>
          ${hy > 0n || hn > 0n ? `<div class="calc-n">With the shares you already hold: ${sideName} wins → you receive <b class="num">${fmtEth(allWin, 4)} ETH</b> · ${other} wins → <b class="num">${fmtEth(allLose, 4)} ETH</b></div>` : ""}
          <div class="calc-n">Break-even: ${sideName} must be more likely than <b class="num">${(Number((amt * 10000n) / (q.shares || 1n)) / 100).toFixed(1)}%</b>. Updates with every trade.</div></div>`;
        if (q.shares === 0n) { label = t("tooSmall"); disabled = true; }
        else if (S.account && amt > S.eth) { label = t("insufficient"); disabled = true; }
        else if (byteLen(u.take.trim()) > 140) { label = t("takeLong"); disabled = true; }
      } else { label = t("enterAmount"); disabled = true; }
    } else {
      const have = pos ? (isYes ? pos.yes : pos.no) : 0n;
      label = `${t("sell")} ${sideName}`;
      if (amt && amt > 0n) {
        const q = quoteSell(m, isYes, amt);
        const avg = (q.gross * WAD) / amt;
        rows = `<div><span>${t("avgPrice")}</span><b class="num">${fmtEth(avg, 3)} ETH</b></div>
          <div><span>${t("feeLine")} (${m.feeBps / 100}%)</span><b class="num">${fmtEth(q.fee, 5)} ETH</b></div>
          <div class="big"><span>${t("youGet")}</span><b class="num">${fmtEth(q.eth, 5)} ETH</b></div>`;
        if (S.account && amt > have) { label = t("notEnoughShares"); disabled = true; }
        else if (q.eth === 0n) { label = t("tooSmall"); disabled = true; }
      } else { label = t("enterAmount"); disabled = true; }
    }
    const busy = S.busy === "trade";
    const btn = !S.account
      ? `<button class="btn primary block" data-act="connect">${t("connectWallet")}</button>`
      : `<button class="btn primary block" data-act="trade" ${disabled || S.busy ? "disabled" : ""}>${busy ? '<span class="spin"></span>' : ""}${esc(label)}</button>`;
    return `<div class="sum">${rows}</div>${btn}${S.ui.err ? `<p class="err">${esc(S.ui.err)}</p>` : `<p class="note">${t("slipNote")}</p>`}`;
  }

  function tradePanel(m) {
    const u = S.ui, st = statusOf(m), pos = S.positions.get(m.id);
    const owed = S.account ? claimableOf(m, pos, S.account) : 0n;
    let body;
    if (st === "resolved") {
      const txt = m.outcome === YES ? t("outcomeYes") : m.outcome === NO ? t("outcomeNo") : t("outcomeInvalid");
      const cls = m.outcome === YES ? "up" : m.outcome === NO ? "down" : "";
      body = `<div class="result"><span class="dim">${t("outcome")}</span><b class="${cls}">${txt}</b></div>
        ${!S.account ? `<button class="btn primary block" data-act="connect">${t("connectWallet")}</button>`
          : owed > 0n ? `<button class="btn primary block" data-act="claim" data-id="${m.id}" ${S.busy ? "disabled" : ""}>${S.busy === "claim" ? '<span class="spin"></span>' : ""}${t("claim", { amt: fmtEth(owed, 5) })}</button>`
          : `<p class="note">${t("tradingClosed")}</p>`}`;
    } else if (st === "closed") {
      body = `<div class="result"><span class="dim">${t("ended")} ${fmtDate(m.closeTime)}</span><b>${t("closedWait")}</b></div><p class="note">${t("tradingClosed")}</p>`;
    } else {
      const isYes = u.side === "yes";
      const have = pos ? (isYes ? pos.yes : pos.no) : 0n;
      const quick = u.tab === "buy"
        ? ["0.01", "0.05", "0.1", "0.5"].map((v) => `<button data-act="amt" data-v="${v}">${v}</button>`).join("")
        : [25, 50, 100].map((v) => `<button data-act="amtpct" data-v="${v}">${v}%</button>`).join("");
      body = `
        <div class="seg"><button data-act="tab" data-v="buy" aria-pressed="${u.tab === "buy"}">${t("buy")}</button><button data-act="tab" data-v="sell" aria-pressed="${u.tab === "sell"}">${t("sell")}</button></div>
        <div class="sides">
          <button class="side" data-act="side" data-side="yes" aria-pressed="${isYes}">${t("yes")}<small class="num">${fmtEth(m.priceYes, 3)} ETH</small></button>
          <button class="side" data-act="side" data-side="no" aria-pressed="${!isYes}">${t("no")}<small class="num">${fmtEth(WAD - m.priceYes, 3)} ETH</small></button>
        </div>
        <div class="lbl"><span>${u.tab === "buy" ? t("amountEth") : t("amountShares")}</span>
          <span class="num">${u.tab === "buy" ? (S.account ? `${t("balance")} ${fmtEth(S.eth, 4)} ETH` : "") : `${t("youHave")} ${fmtShares(have)}`}</span></div>
        <div class="amt"><input id="amount" data-in="amount" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(u.amount)}"><span>${u.tab === "buy" ? "ETH" : t("shares")}</span></div>
        <div class="quick">${quick}</div>
        ${u.tab === "buy" ? `<textarea class="take-in" id="take" data-in="take" rows="2" maxlength="140" placeholder="${esc(t("takePh"))}">${esc(u.take)}</textarea>` : ""}
        <div id="sum">${tradeSummary(m)}</div>`;
    }
    let posHtml = "";
    if (S.account && pos && (pos.yes > 0n || pos.no > 0n)) {
      const row = (label, cls, sh, price) => (sh > 0n ? `<div class="row"><span><span class="tag ${cls}">${label}</span> <span class="num">${fmtShares(sh)}</span> ${t("shares").toLowerCase()}</span><b class="num">${fmtEth((sh * price) / WAD, 4)} ETH</b></div>` : "");
      const py = m.outcome === YES ? WAD : m.outcome === NO ? 0n : m.outcome === INVALID ? WAD / 2n : m.priceYes;
      posHtml = `<div class="card pos"><div class="lbl"><span>${t("yourPosition")}</span><span>${t("value")}</span></div>${row(t("yes"), "yes", pos.yes, py)}${row(t("no"), "no", pos.no, WAD - py)}</div>`;
    }
    let admin = "";
    if (m.outcome === 0 && isOwner()) {
      const c = S.ui.confirm;
      const names = { [YES]: t("resYes"), [NO]: t("resNo"), [INVALID]: t("resInvalid") };
      admin = `<div class="card admin"><b>${t("adminTitle")}</b><p class="hint">${t("adminSub")}</p>` +
        (c ? `<div class="row3" style="grid-template-columns:2fr 1fr"><button class="btn primary sm" data-act="resolve" data-id="${m.id}" data-o="${c}" ${S.busy ? "disabled" : ""}>${S.busy === "resolve" ? '<span class="spin"></span>' : ""}${t("confirm", { x: names[c] })}</button><button class="btn sm" data-act="unconfirm">${t("cancel")}</button></div>`
          : `<div class="row3"><button class="btn yes sm" data-act="confirm" data-o="${YES}">${t("resYes")}</button><button class="btn no sm" data-act="confirm" data-o="${NO}">${t("resNo")}</button><button class="btn sm" data-act="confirm" data-o="${INVALID}">${t("resInvalid")}</button></div>`) + `</div>`;
    } else if (m.outcome === 0 && nowS() >= m.closeTime + GRACE) {
      admin = `<div class="card admin"><b>${t("expiredTitle")}</b><div style="margin-top:10px"><button class="btn sm block" data-act="expire" data-id="${m.id}" ${S.busy ? "disabled" : ""}>${t("expiredBtn")}</button></div></div>`;
    }
    return `<aside><div class="card trade">${body}</div>${posHtml}${admin}</aside>`;
  }

  function pageMarket(id) {
    if (!LIVE) return gate(t("markets"));
    if (!S.loaded) return `<div class="wrap"><div class="skel" style="height:420px;margin-top:24px"></div></div>`;
    const m = marketById(id);
    if (!m) return `<div class="wrap"><a class="back" href="#/markets">${I.back}${t("back")}</a><div class="empty"><b>${t("notFound")}</b></div></div>`;
    const trades = S.trades[id] || [], takes = S.takes[id] || [];
    const st = statusOf(m), h = heatOf(m);
    const rows = trades.slice(-30).reverse().map((x) => `
      <tr${isKol(x.trader) ? ' class="kol-row"' : ""}><td>${addrLink(x.trader)}</td>
      <td><span class="tag ${x.isYes ? "yes" : "no"}">${x.isBuy ? t("bought") : t("sold")} ${x.isYes ? t("yes") : t("no")}</span></td>
      <td class="r num">${fmtShares(x.shares)}</td><td class="r num">${fmtEth(x.eth, 4)} ETH</td><td class="r num">${pct(x.priceYes)}</td><td class="dim">${esc(ago(x.time))}</td></tr>`).join("");
    const takeList = takes.slice().reverse().map((x) => `
      <li class="take ${x.isYes ? "yes" : "no"}"><p>${esc(x.text)}</p>
        <div class="take-meta"><span class="tag ${x.isYes ? "yes" : "no"}">${x.isYes ? t("yes") : t("no")}</span><span class="num"><b>${fmtEth(x.eth, 4)} ETH</b> ${t("staked")}</span><span>${addrLink(x.author)}</span><span class="dim">${esc(ago(x.time))}</span></div></li>`).join("");
    return `
      <div class="wrap">${banner()}
        <a class="back" href="#/markets">${I.back}${t("back")}</a>
        <div class="mp">
          <div>
            <div class="mp-head">${thumb(m)}<div><h1>${esc(m.question)}</h1>
              <div class="mp-tags">${m.category ? `<span class="tag">${esc(m.category)}</span>` : ""}${statusTag(m)}${h > 0n ? `<span class="heat">${I.flame}<span class="num">${fmtEth(h, 3)} ETH</span> ${t("h24")}</span>` : ""}<span>${t("by")} ${addrLink(m.creator)}</span><span>·</span><span>${st === "open" ? t("closes") : t("ended")} ${fmtDate(m.closeTime)}</span></div></div></div>
            <div class="card pad">
              <div class="chance"><b class="num up">${pct(m.priceYes)}</b><span>${t("chance")} · ${t("yes")}</span></div>
              ${chartSvg(m, trades)}
              <dl class="stats">
                <div><dt>${t("volume")}</dt><dd class="num">${fmtEth(m.volume, 3)} ETH</dd></div>
                <div><dt>${t("liquidity")}</dt><dd class="num">${fmtEth(m.liquidity, 3)} ETH</dd></div>
                <div><dt>${t("tradersN")}</dt><dd class="num">${m.traders}</dd></div>
                <div><dt>${t("fee")}</dt><dd class="num">${m.feeBps / 100}%</dd></div>
              </dl>
            </div>
            <div class="section"><h2 class="h">${t("takes")} <span class="dim num">${m.takeCount || ""}</span></h2><p class="sub" style="margin:-6px 0 12px">${t("takesSub")}</p>
              ${takeList ? `<ul class="takes">${takeList}</ul>` : `<p class="soft">${t("noTakes")}</p>`}</div>
            <div class="section"><h2 class="h">${t("rules")}</h2><p class="rules">${m.description ? esc(m.description) : t("noRules")}</p></div>
            <div class="section"><h2 class="h">${t("activity")} <span class="dim num">${m.tradeCount || ""}</span></h2>
              ${rows ? `<div class="scroll-x"><table class="tb"><thead><tr><th>${t("trader")}</th><th>${t("action")}</th><th class="r">${t("shares")}</th><th class="r">${t("amount")}</th><th class="r">${t("price")}</th><th>${t("when")}</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="soft">${t("noActivity")}</p>`}
            </div>
          </div>
          ${tradePanel(m)}
        </div>
      </div>${footer()}`;
  }

  function rankNowText() {
    const amt = parseAmount(S.form.l);
    if (!LIVE || !amt) return "";
    const open = S.markets.filter((x) => statusOf(x) === "open");
    const rank = open.filter((x) => x.liquidity >= amt).length + 1;
    return t("rankNow", { amt: plain(amt), rank: String(rank), n: String(open.length + 1) });
  }
  function pageCreate() {
    if (!LIVE) return gate(t("createTitle"));
    const f = S.form, min = fmtEth(S.info.minLiquidity, 4);
    if (!f.t) { const d = new Date(Date.now() + 30 * 86400e3); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); f.t = d.toISOString().slice(0, 16); }
    if (!f.l) f.l = plain(S.info.minLiquidity);
    const cats = CFG.categories || [];
    return `
      <div class="wrap">${banner()}
        <div class="page-head"><div><h1 class="title">${t("createTitle")}</h1><p class="sub">${t("createSub", { fee: String(S.info.creatorFeeBps / 100) })}</p></div></div>
        <div class="create-cols"><form class="form" id="createForm" novalidate>
          <div class="fld"><label for="f-q">${t("qLabel")}<span>${t("qHint")}</span></label><input class="field" id="f-q" data-form="q" maxlength="200" placeholder="${esc(t("qPh"))}" value="${esc(f.q)}"></div>
          <div class="fld"><label for="f-d">${t("dLabel")}<span>${t("dHint")}</span></label><textarea class="field" id="f-d" data-form="d" maxlength="2000" placeholder="${esc(t("dPh"))}">${esc(f.d)}</textarea></div>
          <div class="two">
            <div class="fld"><label for="f-cat">${t("cLabel")}</label><select class="field" id="f-cat" data-form="cat">${cats.map((c) => `<option${f.cat === c ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
            <div class="fld"><label for="f-t">${t("tLabel")}</label><input class="field" id="f-t" type="datetime-local" data-form="t" value="${esc(f.t)}"></div>
          </div>
          <div class="two">
            <div class="fld"><label for="f-l">${t("lLabel")}<span>${t("lHint", { min })}</span></label><input class="field num" id="f-l" inputmode="decimal" data-form="l" value="${esc(f.l)}"></div>
            <div class="fld"><label for="f-i">${t("iLabel")}<span>${t("iHint")}</span></label><input class="field" id="f-i" data-form="img" maxlength="300" placeholder="https://…" value="${esc(f.img)}"></div>
          </div>
          <p class="hint" style="margin-top:-8px">${t("rankHint")} <span id="rankNow">${rankNowText()}</span></p>
          ${f.err ? `<p class="err" style="text-align:left;margin:0">${esc(f.err)}</p>` : ""}
          <div>${S.account
            ? `<button class="btn primary" type="submit" ${S.busy ? "disabled" : ""}>${S.busy === "create" ? '<span class="spin"></span>' : ""}${t("submitCreate")}</button>`
            : `<button class="btn primary" type="button" data-act="connect">${t("connectWallet")}</button>`}</div>
        </form>
        ${ideasHtml(t("ideas"))}</div>
      </div>${footer()}`;
  }

  function pagePortfolio() {
    if (!LIVE) return gate(t("pfTitle"));
    const tabs = `<nav class="pf-cats">${[["spot", "Spot"], ["wallets", "Wallets"]].map(([k, l]) => `<button data-act="pftab" data-v="${k}" aria-pressed="${S.pfTab === k}">${l}</button>`).join("")}</nav>`;
    if (S.pfTab === "wallets") return `<div class="pf-shell">${banner()}${tabs}${pageWallets()}</div>`;
    const body = !S.account ? `<div class="empty"><b>${t("pfConnect")}</b><div class="l-row" style="justify-content:center"><button class="btn primary" data-act="connect">${t("connectWallet")}</button><button class="btn" data-act="pftab" data-v="wallets">Use a Quorum wallet</button></div></div>` : pageSpot();
    return `<div class="pf-wrap">${banner()}${tabs}${body}</div>${footer()}`;
  }

  function pageLeaders() {
    if (!LIVE) return gate(t("leadTitle"));
    const all = S.leaders;
    const me = (a) => (same(a, S.account) ? ` <span class="tag">${t("you")}</span>` : "");
    const big = (k) => (a, b) => (b[k] > a[k] ? 1 : b[k] < a[k] ? -1 : 0);
    let body;
    if (!all) body = `<div class="skel"></div>`;
    else {
      const traders = all.filter((x) => x.trades > 0).sort(big("volume")).slice(0, 25);
      const creators = all.filter((x) => x.marketsCreated > 0).sort(big("creatorVolume")).slice(0, 25);
      const medal = (i) => (i < 3 ? `<i class="medal m${i + 1}">${i + 1}</i>` : `<span class="dim num">${i + 1}</span>`);
      const tr = traders.map((x, i) => `<tr><td>${medal(i)}</td><td><span class="lb-who">${avatar(x.addr, 24)}${addrLink(x.addr)}${me(x.addr)}</span></td><td class="r num">${x.trades}</td><td class="r num">${fmtEth(x.volume, 3)} ETH</td></tr>`).join("");
      const cr = creators.map((x, i) => `<tr><td>${medal(i)}</td><td><span class="lb-who">${avatar(x.addr, 24)}${addrLink(x.addr)}${me(x.addr)}</span></td><td class="r num">${x.marketsCreated}</td><td class="r num">${fmtEth(x.creatorVolume, 3)} ETH</td><td class="r num">${fmtEth(x.creatorEarned, 4)} ETH</td></tr>`).join("");
      body = `<div class="two-col">
        <div class="card pad"><h2 class="h">${t("topTraders")}</h2>${tr ? `<div class="scroll-x"><table class="tb"><thead><tr><th>#</th><th>${t("account")}</th><th class="r">${t("trades")}</th><th class="r">${t("volume")}</th></tr></thead><tbody>${tr}</tbody></table></div>` : `<p class="soft">${t("noLeaders")}</p>`}</div>
        <div class="card pad"><h2 class="h">${t("topCreators")}</h2>${cr ? `<div class="scroll-x"><table class="tb"><thead><tr><th>#</th><th>${t("account")}</th><th class="r">${t("marketsN")}</th><th class="r">${t("volOnMarkets")}</th><th class="r">${t("earned")}</th></tr></thead><tbody>${cr}</tbody></table></div>` : `<p class="soft">${t("noLeaders")}</p>`}</div>
      </div>`;
    }
    return `<div class="wrap">${banner()}<div class="page-head"><div><h1 class="title">${t("leadTitle")}</h1><p class="sub">${t("leadSub")}</p></div></div>${body}</div>${footer()}`;
  }

  function hubDeployCard() {
    const d = S.hubDep;
    let body;
    if (d.address || HUB) {
      const a = d.address || HUB;
      body = `<span class="tag yes">${t("hubLive")}</span><h2 class="l-h">${t("hubDone")}</h2><p>${t("hubDoneP", { id: String(CHAIN_ID) })}</p><code class="addr">${esc(a)}</code>
        <div class="l-row"><button class="btn primary" data-act="copylink" data-v="${esc(a)}">${t("copy")}</button><button class="btn" data-act="reload">${t("openSite")}</button></div>`;
    } else if (!Wallet.eth) {
      body = `<h2 class="l-h">${t("lNoWallet")}</h2><p>${t("lNoWalletP")}</p><div class="l-row"><a class="btn primary" href="https://metamask.io/download/" target="_blank" rel="noopener">${t("lGetWallet")} ↗</a></div>`;
    } else if (!S.dep.account) {
      body = `<h2 class="l-h">${t("hubTitle")}</h2><p>${t("hubSub")}</p><div class="l-row"><button class="btn primary" data-act="dconnect">${t("lConnect")}</button></div>`;
    } else {
      body = `<span class="tag yes">${short(S.dep.account)} · <span class="num">${S.dep.bal == null ? "…" : fmtEth(S.dep.bal, 4)} ETH</span></span>
        <h2 class="l-h">${t("hubTitle")}</h2><p>${t("hubSub")}</p>
        <div class="l-row"><button class="btn primary l-go" data-act="deployhub" ${d.busy ? "disabled" : ""}>${d.busy ? `<span class="spin"></span>${t("lGoing")}` : t("hubGo")}</button></div>`;
    }
    return `<div class="card l-card">${body}${d.err ? `<p class="err" style="text-align:left">${esc(d.err)}</p>` : ""}</div>`;
  }
  function pageDeploy() {
    if (LIVE) return `<div class="wrap"><div class="page-head"><div><h1 class="title">${t("hubTitle")}</h1><p class="sub">${t("hubSub")}</p></div></div><div class="launch">${hubDeployCard()}<div class="l-why"><h3>${t("lWhy")}</h3><p>${t("lWhy1")}</p><p>${t("lWhy2")}</p></div></div></div>${footer()}`;
    const d = S.dep, net = esc(CHAIN.name), n = String(DEFAULTS.length);
    const each = parseAmount(d.liq) || 0n, seed = each > 0n && DEFAULTS.length > 0, total = plain(each * BigInt(DEFAULTS.length));
    const pfee = String(S.info.protocolFeeBps / 100);
    let body;
    if (d.address) {
      body = `<span class="tag yes">${t("lDone")}</span><h2 class="l-h">${t("lDone")}</h2><p>${d.seeded ? t("lDoneP", { n: String(d.seeded), id: String(CHAIN_ID) }) : t("lDoneP0", { id: String(CHAIN_ID) })}</p>
        <code class="addr">${esc(d.address)}</code>
        <div class="l-row"><button class="btn primary" data-act="reload">${t("openSite")}</button><button class="btn" data-act="copyaddr">${t("copy")}</button><button class="btn" data-act="dforget">${t("backDemo")}</button></div>`;
    } else if (!Wallet.eth) {
      body = `<h2 class="l-h">${t("lNoWallet")}</h2><p>${t("lNoWalletP")}</p>
        <div class="l-row"><a class="btn primary" href="https://metamask.io/download/" target="_blank" rel="noopener">${t("lGetWallet")} ↗</a><button class="btn" data-act="reload0">${t("lRetry")}</button></div>`;
    } else if (!d.account) {
      body = `<h2 class="l-h">${t("lConnect")}</h2><p>${t("lConnectP")}</p><div class="l-row"><button class="btn primary" data-act="dconnect">${t("lConnect")}</button></div>`;
    } else if (d.bal != null && d.bal === 0n) {
      body = `<span class="tag">${short(d.account)}</span><h2 class="l-h">${t("lNoEth", { net })}</h2><p>${t("lNoEthP", { net })} ${CHAIN.faucet ? "" : t("lNoEthMain")}</p>
        <div class="l-row">${CHAIN.faucet ? `<a class="btn primary" href="${esc(CHAIN.faucet)}" target="_blank" rel="noopener">${t("faucet")} ↗</a>` : ""}<button class="btn" data-act="dconnect">${t("lCheck")}</button></div>`;
    } else {
      body = `<span class="tag yes">${short(d.account)} · <span class="num">${d.bal == null ? "…" : fmtEth(d.bal, 4)} ETH</span></span>
        <h2 class="l-h">${t("lTitle")}</h2><p>${t("lSub", { net })}</p>
        <div class="fld" style="max-width:420px"><label for="dliq">${t("lLiq", { n })}</label><input class="field num" id="dliq" data-in="dliq" inputmode="decimal" value="${esc(d.liq)}"></div>
        <div class="l-row"><button class="btn primary l-go" data-act="deploy" ${d.busy ? "disabled" : ""}>${d.busy ? `<span class="spin"></span>${t("lGoing")}` : seed ? t("lGo", { total, n }) : t("lGo0")}</button></div>`;
    }
    return `
      <div class="wrap">
        <div class="page-head"><div><h1 class="title">${t("lTitle")}</h1><p class="sub">${t("lSub", { net })}</p></div></div>
        <div class="launch">
          <div class="card l-card">${body}${d.err ? `<p class="err" style="text-align:left">${esc(d.err)}</p>` : ""}</div>
          <div class="l-why"><h3>${t("lWhy")}</h3><p>${t("lWhy1")}</p><p>${t("lWhy2")}</p><p>${t("lWhy3", { pfee })}</p>
            ${d.address ? "" : `<div class="fld" style="margin-top:24px"><label for="manual">${t("haveAddr")}</label><div style="display:flex;gap:8px"><input class="field" id="manual" data-in="manual" placeholder="0x…" value="${esc(d.manual)}"><button class="btn" data-act="duse">${t("useAddr")}</button></div></div>`}
          </div>
        </div>
      </div>${footer()}`;
  }

  function rewardCalc() {
    const cfee = String(S.info.creatorFeeBps / 100);
    return `<div class="card rcalc"><div class="rw-top"><span>${t("rCalc")}</span></div>
      <div class="rw-row" style="margin-top:14px"><span>${t("rwVol")}</span><b class="num"><span id="rwVol">${S.ui.rw}</span> ETH</b></div>
      <input type="range" min="1" max="500" step="1" value="${S.ui.rw}" data-in="rw" aria-label="${t("rwVol")}">
      <div class="rw-earn"><span>${t("rwEarn")}</span><b><span id="rwEarn">${rwEarn()}</span> ETH</b></div>
      <p class="rw-note">${t("rwNote", { cfee })}</p></div>`;
  }
  function earnChart() {
    const sr = S.series;
    if (!sr || sr.vals[sr.vals.length - 1] === 0n) return `<div class="ch-empty">${t("chartEmpty")}</div>`;
    const W = 360, H = 170, L = 46, B = 22, max = sr.vals.reduce((a, v) => (v > a ? v : a), 1n);
    const x = (i) => L + (i / 13) * (W - L - 6), y = (v) => 8 + (1 - Number((v * 1000n) / max) / 1000) * (H - B - 8);
    const d = sr.vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
    const lbl = (i) => new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date((sr.start + i * 86400) * 1000));
    return `<svg class="ech" viewBox="0 0 ${W} ${H}"><text x="0" y="12">${fmtEth(max, 4)}</text><text x="0" y="${H - B}">0</text>
      <path class="ech-a" d="${d}V${H - B}H${L}Z"/><path class="ech-l" d="${d}"/>${[0, 4, 9, 13].map((i) => `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${lbl(i)}</text>`).join("")}</svg>`;
  }
  function ring(cur, goal, label, reward) {
    const p = Math.max(0, Math.min(1, goal ? cur / goal : 1)), r = 34, c = 2 * Math.PI * r;
    return `<div class="quest"><svg width="92" height="92" viewBox="0 0 92 92"><circle cx="46" cy="46" r="${r}" class="q-bg"/><circle cx="46" cy="46" r="${r}" class="q-fg" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 46 46)"/><text x="46" y="50" text-anchor="middle">${reward}</text></svg><span>${label}</span></div>`;
  }
  function pageRewards() {
    const tab = S.rwTab, H = S.hub, P = H.profile;
    const tabs = `<div class="rw-tabs">${[["rewards", t("rTabRewards")], ["board", t("rTabBoard")], ["ranks", t("rTabRanks")]].map(([k, l]) => `<button data-act="rwtab" data-v="${k}" aria-pressed="${tab === k}">${l}</button>`).join("")}</div>`;
    const vOk = !Site.on() && S.vault && S.vault.pts > 0 && S.vault.rate > 0n && S.vault.bal >= S.vault.rate;
    const claimAll = LIVE && S.account ? `<button class="btn claim-all" data-act="claimall" ${(S.creatorFees === 0n && !vOk) || S.busy ? "disabled" : ""}>${I.eth} ${t("claimAll")}</button>` : "";
    let body = "";
    if (tab === "ranks") {
      const tb = xpTable();
      body = `<p class="sub" style="margin:0 0 18px">${t("ranksSub")}</p><div class="rk-grid">${RANKS.map((r, i) => `<div class="card rk-card${P && rankOfXp(effXp(P.xp, P.boost)) === i ? " cur" : ""}" style="--rk:${r.c}">${rankIcon(i, 54)}<b>${r.n}</b><span class="num">${t("fromXp", { xp: tb[i].toLocaleString("en-US") })}</span><em class="num">${r.x}X</em></div>`).join("")}</div>`;
    } else if (tab === "board") {
      const rows = (S.lb || []).map((x, i) => `<tr${same(x.addr, S.account) ? ' class="cur"' : ""}><td>${i < 3 ? `<i class="medal m${i + 1}">${i + 1}</i>` : `<span class="dim num">${i + 1}</span>`}</td><td><span class="lb-who">${avatar(x.addr, 24)}${addrLink(x.addr)}</span></td><td>${rankTag(x.rank)}</td><td class="r num">${RANKS[x.rank].x}X</td><td class="r num">${x.refs}</td><td class="r num"><b>${x.pts.toLocaleString("en-US")}</b></td></tr>`).join("");
      body = `<p class="sub" style="margin:0 0 18px">${t("lbSub")}</p>${!H.on ? `<p class="soft">${t("rwOff")}</p>` : S.lb == null ? '<div class="skel"></div>' : rows ? `<div class="card scroll-x"><table class="tb lb"><thead><tr><th>#</th><th>${t("account")}</th><th>${t("refRank")}</th><th class="r">${t("multiplier")}</th><th class="r">${t("rwRefStats")}</th><th class="r">${t("pointsLbl")}</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="soft">${t("noLeaders")}</p>`}`;
    } else if (!LIVE || !H.on) {
      body = `<div class="empty"><b>${t("rwTitle")}</b>${t("rwOff")}</div>`;
    } else if (S.account && ((S.hubErr && S.hubFor !== S.account) || (S.loadError && !S.loaded))) {
      body = loadFail("your rewards");
    } else if (S.account && (!S.loaded || S.hubFor !== S.account)) {
      body = `<div class="rx-skel"><div class="skel" style="height:190px"></div><div class="skel" style="height:56px"></div><div class="skel" style="height:240px"></div></div>`;
    } else if (!S.account) {
      body = `<div class="empty"><b>${t("rwTitle")}</b>${t("connectToSee")}<br><button class="btn primary" data-act="connect">${t("connectWallet")}</button></div>`;
    } else {
      const boost = P ? P.boost || 0 : 0, xp = effXp(P ? P.xp : 0, boost), rk = rankOfXp(xp), R = RANKS[rk], tb = xpTable(), next = rk + 1 < RANKS.length ? rk + 1 : null;
      const prog = next == null ? 100 : Math.min(100, ((xp - tb[rk]) / (tb[next] - tb[rk])) * 100);
      const rec = S.rec || { marketsCreated: 0, creatorVolume: 0n, creatorEarned: 0n };
      const link = P && P.name ? refLink(P.name) : "";
      const pts = pointsOf(xp), V = Site.on() ? null : S.vault;
      const qs = [];
      const step = (v, s) => (Math.floor(v / s) + 1) * s;
      qs.push(ring(rec.marketsCreated, step(rec.marketsCreated, 3), t("q1", { n: String(step(rec.marketsCreated, 3) - rec.marketsCreated) }), "+" + (step(rec.marketsCreated, 3) - rec.marketsCreated) * 100));
      const tr = (S.lb || []).find((x) => same(x.addr, S.account)), trades = (S.leaders || []).find((x) => same(x.addr, S.account));
      const nTr = trades ? trades.trades : 0;
      qs.push(ring(nTr, step(nTr, 10), t("q2", { n: String(step(nTr, 10) - nTr) }), "+" + (step(nTr, 10) - nTr) * 10));
      const refs = P ? P.referrals : 0;
      qs.push(ring(refs, step(refs, 5), t("q3", { n: String(step(refs, 5) - refs) }), "+" + (step(refs, 5) - refs) * 150));
      const refRows = S.refs && S.refs.rows.length ? S.refs.rows.map((x) => { const r = rankOfXp(x.xp); return `<tr><td><span class="lb-who">${avatar(x.addr, 22)}${addrLink(x.addr)}</span></td><td class="dim">${x.time ? fmtDate(x.time) : "—"}</td><td>${rankTag(r)}</td><td class="r num">${pointsOf(x.xp).toLocaleString("en-US")}</td></tr>`; }).join("") : "";
      body = `
        <div class="rx-head">
          <div class="rx-ava"><button class="pm-pfp big" data-act="pfpedit" title="Change profile picture">${avatar(S.account, 84)}<i>${PFP_IC}</i></button><span class="rx-rk">${rankIcon(rk, 30)}</span></div>
          <b class="rx-name">${P && P.name ? esc("@" + P.name) : short(S.account)}</b>
          <h2 class="rx-mult">${t("rxRewards", { x: String(R.x) })}</h2>
          <p class="rx-sub">${rankTag(rk, 13)}<span class="dot">·</span>${I.user}<span class="num">${refs}</span> ${t("rwRefStats").toLowerCase()}</p>
        </div>
        <div class="rx-row">
          <div class="rx-stats"><span>${I.pts}<b class="num">${pts.toLocaleString("en-US")}</b> ${t("pointsLbl")}</span><span>${I.eth}<b class="num">${fmtEth(rec.creatorEarned, 5)}</b> ETH ${t("earnedLbl")}</span><span class="dim num">${xp.toLocaleString("en-US")} XP</span></div>
          <div class="rx-btns"><button class="btn sm" data-act="editref">${t("editRef")}</button>${link ? `<button class="btn primary sm" data-act="shareref" data-v="${esc(link)}">${I.copy} ${t("shareRef")}</button>` : ""}</div>
        </div>
        ${S.rw.edit || !(P && P.name) ? `<form class="rw-name rx-edit" id="nameForm"><label for="rwname">${t("rwUser")}</label><div><span class="at">@</span><input id="rwname" data-in="rwname" maxlength="16" autocomplete="off" placeholder="${t("rwUserPh")}" value="${esc(S.rw.name)}"><button class="btn primary sm" type="submit" ${S.busy ? "disabled" : ""}>${S.busy === "name" ? '<span class="spin"></span>' : ""}${t("rwSave")}</button></div>${S.rw.err ? `<p class="err" style="text-align:left">${esc(S.rw.err)}</p>` : `<p class="hint">${link ? esc(link) : t("rwRefNeed")}</p>`}</form>` : ""}
        <div class="rx-prog"><div class="rx-pl"><span>${next == null ? t("topRank") : `${I.up} ${t("nextRank", { r: RANKS[next].n, x: String(RANKS[next].x) })}`}</span><span class="dim">${next == null ? "" : t("almost", { xp: (tb[next] - xp).toLocaleString("en-US"), r: RANKS[next].n })}</span></div><div class="lv-bar"><i style="width:${prog.toFixed(1)}%;background:${R.c}"></i></div></div>
        <h2 class="h" style="margin-top:28px">${t("claimTitle")}</h2>
        <div class="rx-cards">
          <div class="card rx-card"><header>${I.chart} ${t("chartTitle")}</header>${earnChart()}</div>
          <div class="card rx-card rx-claim"><header>${I.eth} ${t("claimTitle")}</header>
            <div class="rx-cl">
              <div class="rx-cl-row" ${Site.on() ? "hidden" : ""}><span class="rx-pill">${I.pts}<b class="num">${(V ? V.pts : pts).toLocaleString("en-US")}</b></span><div><b>XP rewards</b><em>${V ? (V.rate > 0n ? `${V.pts.toLocaleString("en-US")} new points · ${fmtEth(V.amt, 6)} ETH${V.amt > V.bal ? ` (vault holds ${fmtEth(V.bal, 5)})` : ""}` : "Paused by the admin") : "XP rewards open soon"}</em></div>
                <button class="btn primary sm" data-act="vclaim" ${!V || V.pts === 0 || V.rate === 0n || V.bal < V.rate || S.busy ? "disabled" : ""}>Claim XP</button></div>
              <div class="rx-cl-row"><span class="rx-pill">${I.eth}<b class="num">+${fmtEth(S.creatorFees, 5)}</b></span><div><b>Creator fees</b><em>1% of every trade on your questions</em></div>
                <button class="btn sm" data-act="wcreator" ${S.creatorFees === 0n || S.busy ? "disabled" : ""}>${t("claimBtn")}</button></div>
            </div>
            <p class="hint" style="text-align:center">Points follow your rank: higher ranks earn more points per XP.${V && V.rate > 0n ? ` 1,000 points = ${fmtEth(V.rate * 1000n, 5)} ETH.` : ""}</p></div>
          <div class="card rx-card"><header>${I.spark} ${t("questsTitle")}</header><div class="quests">${qs.join("")}</div></div>
        </div>
        <h2 class="h" style="margin-top:28px">${t("activity2")}</h2>
        <div class="card rx-refs"><header><b>${t("refsTitle")}</b><span class="num">${I.user} ${refs}</span></header>
          ${refRows ? `<div class="scroll-x"><table class="tb"><thead><tr><th>${t("refWallet")}</th><th>${t("refJoined")}</th><th>${t("refRank")}</th><th class="r">${t("refPoints")}</th></tr></thead><tbody>${refRows}</tbody></table></div>` : `<p class="col-empty">${S.refs && !S.refs.ok && refs ? t("refLogsOff") : t("refNone")}</p>`}</div>`;
    }
    return `<div class="wrap rx">${banner()}<div class="rx-top">${tabs}${claimAll}</div>${body}</div>${footer()}`;
  }

  function pageDocs() {
    const i = S.info, cfee = i.creatorFeeBps / 100, pfee = i.protocolFeeBps / 100, fee = cfee + pfee;
    const secs = [
      ["dc1", `<p>Quorum is a place to trade on questions that have a Yes or No answer. Each question is a market. You buy Yes if you think it will happen, No if you think it won't. When the answer is known, every share on the right side pays 1 ETH and the other side pays nothing.</p>
        <p>Anyone can open a market, and whoever opens one earns a cut of every trade on it. There is no company in the middle holding the money: it sits in a contract on Robinhood Chain until the market is settled.</p>`],
      ["dc2", `<p>The price of a Yes share is always between 0 and 1 ETH, and Yes plus No always adds up to 1. A Yes price of 0.62 reads as "the market thinks this is 62% likely".</p>
        <p>Nobody sets the price by hand. Each market has a pool holding Yes and No shares, and the price comes from the balance between the two:</p>
        <pre class="formula">price of Yes = No in pool ÷ (Yes in pool + No in pool)</pre>
        <p>When someone buys Yes, there is less Yes left in the pool, so Yes gets more expensive. The pool keeps <code>Yes × No</code> constant, the same rule Uniswap uses. Bigger pools move less: with 1 ETH of liquidity a 0.5 ETH purchase moves the price a lot, with 50 ETH it barely moves.</p>`],
      ["dc3", `<p><b>Buying.</b> You send ETH and get shares. The trade panel shows the average price you pay, how many shares you get and what they pay if you are right, before you confirm.</p>
        <p><b>Selling.</b> You can sell your shares back to the pool at the current price any time before the market closes. You do not have to wait for the result.</p>
        <p><b>Slippage.</b> If the price moves more than 1% between your click and the transaction landing, the trade is cancelled and you keep your ETH.</p>
        <p><b>Example.</b> A market sits at 50%. You buy Yes with 0.5 ETH and receive about 0.82 shares. The price moves up to roughly 69%. If Yes wins you collect 0.82 ETH. If No wins you get nothing.</p>`],
      ["dc4", `<p>Go to <a class="lnk" href="#/create">Create</a>, write the question, add the rules that decide the answer, choose when trading closes and put in some ETH as liquidity (minimum <span class="num">${fmtEth(i.minLiquidity, 4)}</span> ETH). The market opens at 50%.</p>
        <p>The liquidity is what lets people trade from the first minute. It is not a fee. When the market is settled you get back whatever the pool still holds on the winning side. That can be more or less than you put in, depending on how people traded: if most traders bet on the right side, the pool pays them and you get back less.</p>
        <p>Write questions that can be settled without an argument: one event, one date, one public source.</p>
        <p><b>Ranking.</b> The home page and the markets list are sorted by how much ETH the creator put in. The three biggest stakes get a Boosted tag. If you want your question seen, stake more: it also makes the price steadier, which traders prefer.</p>
        <p><b>Network fees.</b> Whoever opens a market pays the network fee for it, and traders pay their own. Quorum does not pay gas for anyone.</p>`],
      ["dc5", `<p>Every buy and every sell pays <span class="num">${fee}%</span>:</p>
        <ul><li><span class="num">${cfee}%</span> goes to whoever opened the market.</li><li><span class="num">${pfee}%</span> goes to the protocol.</li></ul>
        <p>That is all. No fee to open a market, to claim winnings or to withdraw. A market keeps the fee it was opened with, so it can't change on you halfway through. See <a class="lnk" href="#/rewards">Creator rewards</a> for what creators earn.</p>`],
      ["dc6", `<p>When trading closes, the Quorum admin wallet reads the rules written on the market and declares the result: Yes, No, or Cancelled.</p>
        <ul><li><b>Yes or No:</b> each winning share pays 1 ETH. Click Claim on the market or in your portfolio.</li><li><b>Cancelled:</b> used when a question can't be settled fairly. Every share, Yes or No, pays 0.5 ETH.</li></ul>
        <p>If the admin has not settled a market 30 days after it closed, anyone can cancel it from the market page. Money can't stay locked because someone forgot.</p>`],
      ["dc7", `<p>When you buy, you can attach a note of up to 140 characters saying why. It is saved with the trade and shown on the market next to the amount you put in. Notes are public and can't be edited or deleted, so write accordingly.</p>`],
      ["dc8", `<p>The whole thing is one contract. This site only reads from it and sends your transactions to it. There is no database.</p>
        <dl class="card facts">
          <div><dt>${t("network")}</dt><dd>${esc(CHAIN.name)}</dd></div>
          <div><dt>${t("chainId")}</dt><dd class="num">${CHAIN_ID}</dd></div>
          ${LIVE && S.loaded ? `<div><dt>${t("totalTrades")}</dt><dd class="num">${i.totalTrades}</dd></div>` : ""}
        </dl>
        <p>Trading is paid in ETH, the native currency of Robinhood Chain. You need a wallet such as MetaMask or Robinhood Wallet only when you buy, sell, open a market or claim. Looking around needs nothing.</p>`],
      ["dc9", `<ul><li>The contract has tests but has not been audited by a security firm.</li><li>Results are declared by a single admin wallet. If you don't trust the rules of a market, don't trade it.</li><li>You can lose everything you put into a trade. Liquidity you provide as a creator can come back smaller.</li><li>Prediction markets are restricted in some countries. Check what applies where you live.</li></ul>`],
    ];
    return `
      <div class="wrap">
        <div class="page-head"><div><h1 class="title">${t("dTitle")}</h1><p class="sub">${t("dSub")}</p></div></div>
        <div class="docs">
          <nav class="docs-toc">${secs.map(([k]) => `<button data-act="jump" data-id="${k}">${t(k)}</button>`).join("")}</nav>
          <div class="docs-body">${secs.map(([k, html]) => `<section id="${k}"><h2>${t(k)}</h2>${html}</section>`).join("")}</div>
        </div>
      </div>${footer()}`;
  }

  // ═════════════════════════════ motion: 3D hero, tilt, scroll reveals ═════════════════════════════
  const Motion = (() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = matchMedia("(pointer: fine)").matches;
    const root = document.documentElement.style;
    const seen = new Set();
    let io = null, counted = false, page = "";
    // pointer + scroll drive a few CSS variables, smoothed in one rAF loop
    const target = { mx: 0, my: 0 }, cur = { mx: 0, my: 0, sp: -1 }, last = {};
    const put = (k, v) => { if (last[k] !== v) { last[k] = v; root.setProperty(k, v); } };
    function frame() {
      cur.mx += (target.mx - cur.mx) * 0.06;
      cur.my += (target.my - cur.my) * 0.06;
      const hero = document.querySelector(".hero");
      const h = hero ? hero.offsetHeight : innerHeight;
      const sp = Math.min(1, Math.max(0, scrollY / (h * 0.9)));
      cur.sp += (sp - cur.sp) * 0.18;
      const doc = document.documentElement.scrollHeight - innerHeight;
      if (hero) {
        put("--mx", cur.mx.toFixed(3)); put("--my", cur.my.toFixed(3)); put("--sp", cur.sp.toFixed(3));
        put("--tilt", (63 - cur.my * 7 + cur.sp * 16).toFixed(2) + "deg");
        put("--yaw", (cur.mx * 9).toFixed(2) + "deg");
        put("--spin", (cur.sp * 70).toFixed(2) + "deg");
      }
      put("--page", doc > 0 ? Math.min(1, scrollY / doc).toFixed(3) : "0");
      if (linked.length || story) scrollLinked();
      requestAnimationFrame(frame);
    }
    if (!reduced) {
      requestAnimationFrame(frame);
      addEventListener("pointermove", (e) => {
        target.mx = (e.clientX / innerWidth) * 2 - 1;
        target.my = (e.clientY / innerHeight) * 2 - 1;
      }, { passive: true });
    }
    // 3D tilt + glare on cards. The card's untilted rectangle is kept while hovering,
    // so tilting it never moves its edge out from under the pointer (no flicker).
    let tilted = null, base = null;
    const untilt = (el) => { el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); };
    const TILT = ".mk, .step, .tilt";
    const inside = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    if (!reduced && fine) {
      document.addEventListener("pointermove", (e) => {
        const x0 = e.clientX, y0 = e.clientY;
        let el = tilted && base && inside(base, x0, y0) ? tilted
          : (e.target.closest && e.target.closest(TILT)) || [...document.querySelectorAll(TILT)].find((c) => inside(c.getBoundingClientRect(), x0, y0)) || null;
        if (el !== tilted) {
          if (tilted) untilt(tilted);
          tilted = el;
          base = el ? el.getBoundingClientRect() : null;
        }
        if (!el) return;
        const x = (e.clientX - base.left) / base.width, y = (e.clientY - base.top) / base.height;
        const k = el.classList.contains("mk") ? 9 : 6;
        el.style.setProperty("--ry", ((x - 0.5) * k).toFixed(2) + "deg");
        el.style.setProperty("--rx", ((0.5 - y) * k).toFixed(2) + "deg");
        el.style.setProperty("--gx", (x * 100).toFixed(1) + "%");
        el.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
      }, { passive: true });
      const reset = () => { if (tilted) untilt(tilted); tilted = null; base = null; };
      addEventListener("scroll", reset, { passive: true });
      document.addEventListener("pointerout", (e) => { if (!e.relatedTarget && (e.clientX <= 0 || e.clientY <= 0 || e.clientX >= innerWidth - 1 || e.clientY >= innerHeight - 1)) reset(); });
    }
    // elements whose CSS follows scroll position: --p goes 0 → 1 as they cross the screen
    let linked = [], story = null;
    const clamp01 = (v) => Math.min(1, Math.max(0, v));
    const smooth = (a, b, v) => { const x = clamp01((v - a) / (b - a)); return x * x * (3 - 2 * x); };
    function collect() {
      linked = [...document.querySelectorAll("[data-scroll]")];
      const el = document.querySelector(".story");
      story = el ? { el, pct: el.querySelector('[data-demo="pct"]'), yes: el.querySelector('[data-demo="yes"]'), no: el.querySelector('[data-demo="no"]'), last: -1 } : null;
    }
    function scrollLinked() {
      const vh = innerHeight;
      const rects = linked.map((el) => el.getBoundingClientRect());
      const sr = story && story.el.getBoundingClientRect();
      linked.forEach((el, i) => el.style.setProperty("--p", clamp01((vh - rects[i].top) / (vh + rects[i].height)).toFixed(4)));
      if (!story) return;
      const p = clamp01(-sr.top / (sr.height - vh));
      const st = story.el.style;
      const gain = smooth(0.34, 0.62, p);
      st.setProperty("--p", p.toFixed(4));
      st.setProperty("--enter", smooth(0, 0.16, p).toFixed(4));
      st.setProperty("--gain", gain.toFixed(4));
      st.setProperty("--flip", smooth(0.7, 0.86, p).toFixed(4));
      story.el.dataset.step = p < 0.34 ? "0" : p < 0.68 ? "1" : "2";
      const pct = Math.round(50 + gain * 21);
      if (pct !== story.last) {
        story.last = pct;
        if (story.pct) story.pct.textContent = pct + "%";
        if (story.yes) story.yes.textContent = (pct / 100).toFixed(2);
        if (story.no) story.no.textContent = (1 - pct / 100).toFixed(2);
      }
    }
    // which elements reveal on scroll, and how
    const GROUPS = [
      [".ticker", "fade"],
      [".home .h2", "split"], [".hsec-head .sub, .hsec-head > .lp-ghost, .two-col > div > .sub", "up"],
      [".bignums > .bn", "card"], [".take-wall > .tw", "deep"], [".coin", "fade"],
      [".cta-title", "split"], [".cta-inner > .sub, .cta-inner > .lp-cta", "up"],
      [".hsec .grid > .mk, #grid .grid > .mk", "card"], [".hsec .empty", "up"],
      [".steps3 > .step", "flip"], [".feats > .feat", "rise"],
      [".facts", "card"], [".faqs > .faq", "up"],
      [".page-head", "up"], [".filters", "fade"],
      [".mp-head", "up"], [".mp .card.pad", "card"], [".mp aside", "side"], [".takes > .take", "rise"], [".mp .section > .h", "up"],
      [".kpis > .kpi", "card"], [".launch > *", "up"], [".docs-body > section", "up"], [".rhow > li, .rtips > li", "rise"], [".rcalc", "card"], [".two-col > .card", "card"], [".steps > li", "rise"],
    ];
    function reveal(name) {
      if (io) io.disconnect();
      io = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("in");
          seen.add(e.target.dataset.rvk);
          e.target.querySelectorAll("[data-lazy]").forEach(countEl);
          io.unobserve(e.target);
        }
      }, { rootMargin: "0px 0px -6% 0px", threshold: 0.08 });
      for (const [sel, kind] of GROUPS) {
        document.querySelectorAll(sel).forEach((el, i) => {
          const key = name + "|" + sel + "|" + i;
          el.dataset.rvk = key;
          el.classList.add("rv", "rv-" + kind);
          el.style.setProperty("--d", (i % 6) * 80 + "ms");
          if (seen.has(key)) el.classList.add("in", "rv-now");
          else io.observe(el);
        });
      }
    }
    function countEl(el) {
      if (el.dataset.counted) return;
      el.dataset.counted = "1";
      const n = Number(el.dataset.count) || 0, dp = Number(el.dataset.dp) || 0, final = el.textContent, t0 = performance.now(), dur = 1600;
      (function step(now) {
        const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
        if (!el.isConnected) return;
        el.textContent = p < 1 ? (n * e).toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp }) : final;
        if (p < 1) requestAnimationFrame(step);
      })(t0);
    }
    function countUp() {
      const els = document.querySelectorAll(".lp-figs dd[data-count]");
      if (counted || !els.length) return;
      counted = true;
      const t0 = performance.now(), dur = 1400;
      const items = [...els].map((el) => ({ el, n: Number(el.dataset.count) || 0, dp: Number(el.dataset.dp), suf: el.dataset.suf || "", final: el.textContent }));
      (function step(now) {
        const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
        for (const it of items) {
          if (!it.el.isConnected) continue;
          it.el.textContent = p < 1 ? (it.n * e).toLocaleString("en-US", { minimumFractionDigits: it.dp, maximumFractionDigits: it.dp }) + it.suf : it.final;
        }
        if (p < 1) requestAnimationFrame(step);
      })(t0);
    }
    return {
      afterRender(name) {
        if (reduced) return;
        if (name !== page) { page = name; tilted = null; base = null; }
        reveal(name);
        collect();
        scrollLinked();
        if (name === "home") countUp();
      },
    };
  })();

  // ═════════════════════════════ tutorial ═════════════════════════════
  const Tour = (() => {
    const STEPS = [
      { r: "#/", sel: ".ask", k: 1 }, { r: "#/", sel: ".hero-board", k: 2 },
      { r: "#/markets", sel: ".board", k: 3 }, { r: "#/markets", sel: ".filters.f2", k: 4 },
      { r: "#/create", sel: "#f-l", k: 5 },
      { r: "#/rewards", sel: ".rw-profile", k: 7 }, { r: "#/rewards", sel: ".rw-ref", k: 8 },
      { r: null, sel: "#sbar", k: 9 },
    ];
    let i = -1, el = null;
    const usd = "";
    function close() { i = -1; if (el) el.remove(); el = null; document.documentElement.classList.remove("touring"); LS.set("callit.tour", "1"); }
    function place() {
      if (i < 0) return;
      const st = STEPS[i], target = document.querySelector(st.sel);
      const hole = el.querySelector(".tour-hole"), pop = el.querySelector(".tour-pop");
      if (!target) { hole.style.cssText = "display:none"; pop.style.cssText = "left:50%;top:50%;transform:translate(-50%,-50%)"; return; }
      target.scrollIntoView({ block: "center", behavior: "instant" });
      const r = target.getBoundingClientRect(), pad = 8;
      hole.style.cssText = `display:block;left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px`;
      const pw = 360, ph = pop.offsetHeight || 200, vw = innerWidth, vh = innerHeight;
      let top = r.bottom + 16, left = Math.min(Math.max(16, r.left), vw - pw - 16);
      if (top + ph > vh - 48) top = Math.max(16, r.top - ph - 16);
      if (r.height > vh * 0.55) { top = Math.min(vh - ph - 56, r.top + 24); left = Math.min(vw - pw - 24, r.right - pw - 24); }
      pop.style.cssText = `left:${left}px;top:${top}px`;
    }
    function show() {
      const st = STEPS[i], n = STEPS.length;
      el.querySelector(".tour-pop").innerHTML = `
        <p class="tour-step">${t("tourStep", { i: String(i + 1), n: String(n) })}</p>
        <h3>${t("tour" + st.k + "t")}</h3><p>${t("tour" + st.k + "b", { usd })}</p>
        <div class="tour-btns"><button class="btn sm" data-tour="close">${t("tourClose")}</button><span></span>
          <button class="btn sm" data-tour="back" ${i === 0 ? "disabled" : ""}>${t("tourBack")}</button>
          <button class="btn primary sm" data-tour="next">${i === n - 1 ? t("tourDone") : t("tourNext")}</button></div>`;
      const go2 = () => setTimeout(place, 60);
      if (st.r && location.hash !== st.r && !(st.r === "#/" && (location.hash === "" || location.hash === "#"))) { location.hash = st.r; setTimeout(go2, 250); } else go2();
    }
    function start() {
      if (el) el.remove();
      el = document.createElement("div");
      el.className = "tour";
      el.innerHTML = `<div class="tour-hole"></div><div class="tour-pop" role="dialog" aria-live="polite"></div>`;
      document.body.appendChild(el);
      document.documentElement.classList.add("touring");
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-tour]");
        if (!b) return;
        const a = b.dataset.tour;
        if (a === "close") return close();
        if (a === "back" && i > 0) { i--; show(); }
        if (a === "next") { if (i === STEPS.length - 1) return close(); i++; show(); }
      });
      i = 0; show();
    }
    addEventListener("resize", () => { if (i >= 0) place(); });
    addEventListener("keydown", (e) => { if (i >= 0 && e.key === "Escape") close(); });
    return { start, place, active: () => i >= 0 };
  })();

  // ═════════════════════════════ render ═════════════════════════════
  function render() {
    const r = route();
    const ae = document.activeElement;
    const keep = ae && ae.id && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA") ? { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd } : null;
    const open = [...document.querySelectorAll("details.faq[open] summary")].map((x) => x.textContent);
    const colScroll = {}; document.querySelectorAll(".col-body").forEach((b) => (colScroll[b.id] = b.scrollTop));
    const fieldKey = (el) => el.id || (el.form && el.form.dataset.adf ? "adf:" + el.form.dataset.adf + ":" + el.name : "");
    const typed = new Map();
    document.querySelectorAll("#app input, #app textarea, #app select").forEach((el) => { const k = fieldKey(el); if (!k || el.type === "file") return; const def = el.tagName === "SELECT" ? [...el.options].find((o) => o.defaultSelected)?.value ?? "" : el.defaultValue; if (el.value !== def) typed.set(k, [el.value, def]); });
    const scrolls = [...document.querySelectorAll(".sp-scroll, .ad-rows, .ad-right, .wl-rows")].map((e) => [e.className, e.scrollTop]);
    renderBar(r);
    const pages = { docs: pageDocs, rewards: pageRewards, home: pageHome, markets: pageMarkets, create: pageCreate, portfolio: pagePortfolio, leaders: pageLeaders, deploy: pageDeploy, admin: pageAdmin, tracker: pageTracker };
    $("#app").innerHTML = r.name === "market" ? pageMarket(r.id) : pages[r.name]();
    if (keep) {
      const el = document.getElementById(keep.id);
      if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(keep.s, keep.e); } catch {} }
    }
    for (const [id, top] of Object.entries(colScroll)) { const b = document.getElementById(id); if (b) b.scrollTop = top; }
    if (typed.size) document.querySelectorAll("#app input, #app textarea, #app select").forEach((el) => { const k = fieldKey(el), v = k && typed.get(k); if (!v) return; const def = el.tagName === "SELECT" ? [...el.options].find((o) => o.defaultSelected)?.value ?? "" : el.defaultValue; if (def === v[1] && el.value !== v[0]) el.value = v[0]; });
    scrolls.forEach(([cls, top], i) => { const e = document.querySelectorAll("." + cls.split(" ")[0])[i] || document.querySelector("." + cls.split(" ")[0]); if (e && top) e.scrollTop = top; });
    document.documentElement.classList.toggle("board-mode", r.name === "markets" || r.name === "admin" || r.name === "tracker" || (r.name === "portfolio" && S.pfTab === "wallets"));
    if (open.length) document.querySelectorAll("details.faq").forEach((d) => { if (open.includes(d.querySelector("summary").textContent)) d.open = true; });
    Motion.afterRender(r.name);
    paintStatus();
    if (Tour.active()) setTimeout(Tour.place, 30);
  }
  let lastRoute = "";
  // cross-fade between two states of the page (Chrome / Edge); plain swap elsewhere
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function smooth(fn) {
    if (!document.startViewTransition || reducedMotion || document.hidden || smooth.busy) return fn();
    try {
      smooth.busy = true;
      const vt = document.startViewTransition(fn);
      const done = () => { smooth.busy = false; };
      vt.finished.then(done, done); vt.ready.catch(() => {}); vt.updateCallbackDone.catch(() => {});
    } catch { smooth.busy = false; fn(); }
  }
  async function onRoute() {
    const r = route(), key = JSON.stringify(r);
    const changed = key !== lastRoute;
    if (changed) {
      const first = !lastRoute;
      lastRoute = key;
      if (r.name === "tracker" && /import=/.test(location.hash)) { const code = location.hash.split("import=")[1]; history.replaceState(null, "", "#/tracker"); setTimeout(() => actions.tkimport(null, "QTRACK:" + decodeURIComponent(code)).catch(() => {}), 300); }
      if (r.name === "tracker") { if (TK.sel !== r.addr) { TK.sel = r.addr; TK.tab = "trades"; TK.day = ""; TK.month = 0; } }
      clearTimeout(onRoute._calm);
      if (r.name === "home") { document.documentElement.classList.remove("calm"); onRoute._calm = setTimeout(() => document.documentElement.classList.add("calm"), 1400); }
      else document.documentElement.classList.add("calm");
      onRoute._vt = !first;
      S.ui.err = ""; S.ui.confirm = null;
      if (r.name === "market" && S.ui._for !== r.id) { S.ui.amount = ""; S.ui.take = ""; S.ui.tab = "buy"; S.ui._for = r.id; }
    }
    if (changed && onRoute._vt) smooth(() => { window.scrollTo(0, 0); render(); });
    else { if (changed) window.scrollTo(0, 0); render(); }
    if (changed && LIVE && S.loaded && (r.name === "market" || r.name === "leaders" || r.name === "rewards" || r.name === "home" || r.name === "portfolio" || r.name === "admin" || r.name === "tracker")) {
      const before = S.rwAt;
      try { await loadRouteData(r.name !== "rewards"); } catch (e) { console.error(e); }
      if (route().name === r.name && (r.name !== "rewards" || S.rwAt !== before)) render();
    }
  }

  // ═════════════════════════════ events ═════════════════════════════
  const actions = {
    connect, disconnect,
    theme() { const d = document.documentElement.classList.toggle("dark"); LS.set("grillzv.theme", d ? "dark" : "light"); },
    cat(el) { S.ui.cat = el.dataset.cat; if (route().name === "markets") render(); },
    rwtab(el) { S.rwTab = el.dataset.v; smooth(render); },
    async shareref(el) { try { await navigator.clipboard.writeText(el.dataset.v); } catch {} toast(t("copied") + " · " + el.dataset.v); },
    editref() { S.rw.edit = !S.rw.edit; render(); setTimeout(() => { const i = $("#rwname"); if (i) i.focus(); }, 30); },
    pick(el) { S.ui.side = el.dataset.side; S.ui.tab = "buy"; },
    tab(el) { S.ui.tab = el.dataset.v; S.ui.amount = ""; S.ui.err = ""; render(); },
    side(el) { S.ui.side = el.dataset.side; S.ui.err = ""; render(); },
    amt(el) { S.ui.amount = el.dataset.v; render(); },
    amtpct(el) {
      const m = marketById(route().id), pos = S.positions.get(m.id);
      const have = pos ? (S.ui.side === "yes" ? pos.yes : pos.no) : 0n;
      S.ui.amount = have > 0n ? plain((have * BigInt(el.dataset.v)) / 100n) : "";
      render();
    },
    confirm(el) { S.ui.confirm = Number(el.dataset.o); render(); },
    unconfirm() { S.ui.confirm = null; render(); },
    async trade() {
      const m = marketById(route().id), u = S.ui, isYes = u.side === "yes", amt = parseAmount(u.amount);
      if (!m || !amt) return;
      const res = await act("trade", () => {
        if (u.tab === "buy") {
          const q = quoteBuy(m, isYes, amt);
          return api.send("buy", [m.id, isYes, (q.shares * (10000n - SLIPPAGE_BPS)) / 10000n, u.take.trim()], amt);
        }
        const q = quoteSell(m, isYes, amt);
        return api.send("sell", [m.id, isYes, amt, (q.eth * (10000n - SLIPPAGE_BPS)) / 10000n]);
      }, u.tab === "buy" ? t("okBuy") : t("okSell"));
      if (res) { S.ui.amount = ""; S.ui.take = ""; render(); }
    },
    resolve(el) { const o = Number(el.dataset.o); return act("resolve", () => api.send("resolve", [Number(el.dataset.id), o]), t("okResolve")).then(() => { S.ui.confirm = null; render(); }); },
    expire(el) { return act("resolve", () => api.send("resolveExpired", [Number(el.dataset.id)]), t("okResolve")); },
    claim(el) { return act("claim", () => api.send("claim", [Number(el.dataset.id)]), t("okClaim")); },
    wcreator() { return act("w", () => api.send("withdrawCreatorFees", []), t("okWithdraw")); },
    async vclaim() { const r = await act("vclaim", () => vaultSend("claim", []), "XP rewards claimed"); S.rwAt = 0; warmRewards(true).then(render); return r; },
    async claimall() {
      const vOk = S.vault && S.vault.pts > 0 && S.vault.rate > 0n && S.vault.bal >= S.vault.rate;
      if (vOk) await actions.vclaim();
      if (S.creatorFees > 0n) await actions.wcreator();
    },
    wproto() { return act("w", () => api.send("withdrawProtocolFees", [S.account]), t("okWithdraw")); },
    wprotovault() { return act("w", () => api.send("withdrawProtocolFees", [VAULT]), "Fees sent to the XP rewards vault"); },
    reload() { location.href = location.pathname + location.search + "#/markets"; location.reload(); },
    // deploy page
    async dconnect() {
      const d = S.dep; d.err = "";
      try {
        d.account = await Wallet.connect();
        render();
        d.bal = await new ethers.BrowserProvider(Wallet.eth).getBalance(d.account);
      } catch (e) { d.err = errText(e); }
      render();
    },
    async deploy() {
      const d = S.dep, each = parseAmount(d.liq) || 0n;
      const list = each > 0n ? DEFAULTS : [];
      d.err = ""; d.busy = true; render();
      try {
        const signer = await Wallet.signer();
        const req = await new ethers.ContractFactory(ABI, BYTECODE, signer).getDeployTransaction(
          list.map((x) => x.q), list.map((x) => x.rules || ""), list.map((x) => x.category || ""), list.map((x) => x.t),
          { value: each * BigInt(list.length) }
        );
        const tx = await sendTx(signer, req);
        toast(t("sent"), txUrl(tx.hash));
        const rc = await waitTx(tx);
        d.address = rc.contractAddress; d.seeded = list.length;
        LS.set("grillzv.contract." + CHAIN_ID, d.address);
      } catch (e) { console.error(e); d.err = errText(e); }
      d.busy = false; render();
    },
    reload0() { location.reload(); },
    async copylink(el) {
      try { await navigator.clipboard.writeText(el.dataset.v); toast(t("copied")); } catch { toast(el.dataset.v); }
    },
    async deployhub() {
      const d = S.hubDep;
      d.err = ""; d.busy = true; render();
      try {
        const signer = await Wallet.signer();
        const req = await new ethers.ContractFactory(HUB_ABI, HUB_BYTECODE, signer).getDeployTransaction(ADDRESS);
        const tx = await sendTx(signer, req);
        toast(t("sent"), txUrl(tx.hash));
        const rc = await waitTx(tx);
        if (!rc || !rc.contractAddress || rc.status === 0) throw new Error("The deployment transaction failed on-chain.");
        d.address = rc.contractAddress;
        LS.set("callit.hub." + CHAIN_ID, d.address);
      } catch (e) { console.error(e); d.err = errText(e); }
      d.busy = false; render();
    },
    tour() { Tour.start(); },
    async retry() { S.accErr = S.hubErr = SP.err = S.rwErr = false; SP.at = 0; S.rwAt = 0; AD.at = 0; render(); await refresh(); },
    pfpedit() { S.ui.menu = false; pickPfp(); },
    async avdeploy() {
      AD.busy = "av"; render();
      try {
        const signer = await Wallet.signer();
        const tx = await sendTx(signer, await new ethers.ContractFactory(AV_ABI, AV_BYTECODE, signer).getDeployTransaction());
        toast(t("sent"), txUrl(tx.hash));
        const rc = await waitTx(tx);
        if (!rc || !rc.contractAddress || rc.status === 0) throw new Error("The deployment transaction failed on-chain.");
        AD.avNew = rc.contractAddress; LS.set("enrorax.avatars." + CHAIN_ID, rc.contractAddress);
      } finally { AD.busy = ""; render(); }
    },
    async adrmpfp() {
      if (!AD.sel) return;
      await act("pfp", async () => { if (Site.on()) return Site.post("admin", "Quorum admin action", { target: AD.sel, rmPfp: true }); const signer = await Wallet.signer(), c = new ethers.Contract(AVATARS, AV_ABI, signer); const tx = await sendTx(signer, await c.adminRemove.populateTransaction(AD.sel)); await waitTx(tx); return { hash: tx.hash }; }, "Picture removed");
      PFP.delete(AD.sel.toLowerCase()); render();
    },
    async pftab(el) { S.pfTab = el.dataset.v; LS.set("callit.pftab", S.pfTab); if (route().name !== "portfolio") { location.hash = "#/portfolio"; return; } smooth(render); try { await loadRouteData(false); } catch (e) { console.error(e); } if (route().name === "portfolio") render(); },
    pfwallets() { S.pfTab = "wallets"; LS.set("callit.pftab", "wallets"); S.ui.menu = false; renderBar(route()); if (route().name === "portfolio") render(); },
    pfrange(el) { SP.range = el.dataset.v; LS.set("callit.pfrange", SP.range); render(); },
    sptab(el) { SP.tab = el.dataset.v; render(); },
    pnlcard(el) { const d = SP.cards && SP.cards.get(el.dataset.id); if (d) PnlCard.open(d); },
    noop() {},
    calclose(el) { SP.view = "pnl"; render(); },
    spview(el) { SP.view = el.dataset.v; render(); },
    spmonth(el) { const C = el.dataset.t === "tk" ? TK : SP; C.month = Math.min(0, (C.month || 0) + Number(el.dataset.v)); render(); },
    spday(el) { const C = el.dataset.t === "tk" ? TK : SP; C.day = C.day === el.dataset.v ? "" : el.dataset.v; render(); },
    tktoggle(el) { tkToggle(el.dataset.v); render(); if (route().name === "tracker") loadTracker(true).then(render); },
    async tkpick(el) { location.hash = "#/tracker/" + el.dataset.v; },
    tkclose() { location.hash = "#/tracker"; },
    async tkexport() {
      const data = TK.list.map((w) => ({ addr: w.addr, label: w.label || "" }));
      const code = "QTRACK:" + btoa(unescape(encodeURIComponent(JSON.stringify(data))));
      const link = (SITE_URL || location.origin) + "/#/tracker?import=" + encodeURIComponent(code.slice(7));
      await Modal.form({ title: "Share your tracked wallets", text: `${data.length} wallet${data.length === 1 ? "" : "s"}. Anyone can import this list into their own tracker.`,
        html: `<div class="modal-key num">${esc(link)}</div><div class="l-row"><button type="button" class="btn sm" data-copy="${esc(link)}">Copy link</button><button type="button" class="btn sm" data-copy="${esc(code)}">Copy code</button><button type="button" class="btn sm" data-dl="1">Download file</button></div>`, ok: "Done", cancel: "" }).catch(() => {});
    },
    async tkimport(el, preset) {
      const f = await Modal.form({ title: "Import tracked wallets", text: "Paste a share link, a share code, or a list of addresses (one per line, optional name after a comma). You can also pick a file.", fields: [{ k: "c", label: "Link, code or addresses", value: preset || "", type: "textarea", ph: "0x…, name\n0x…" }], ok: "Import",
        html: `<div class="l-row"><button type="button" class="btn sm" data-pick="1">Choose a file…</button></div>` });
      const n = tkImport(f.c); toast(n ? `Imported ${n} wallet${n === 1 ? "" : "s"}` : "Nothing new to import", "", !n); render(); if (n) loadTracker(true).then(render);
    },
    tkmini() { TK.mini = !TK.mini; if (TK.mini) { TK.unread = 0; tkSave(); } paintStatus(); renderBar(route()); },
    tkdock(el) { tkDock(el.dataset.v); },
    tkmin() { TK.min = !TK.min; if (!TK.min) TK.unread = 0; const r0 = (() => { try { return JSON.parse(LS.get("quorum.tkwin")) || {}; } catch { return {}; } })(); LS.set("quorum.tkwin", JSON.stringify({ ...r0, min: TK.min })); paintMini(); renderBar(route()); },
    tkminiopen() { TK.mini = false; paintStatus(); },
    tktab(el) { TK.tab = el.dataset.v; render(); },
    tknotify() { TK.notify = !TK.notify; tkSave(); render(); if (TK.notify) actions.tkperm(); },
    async tkperm() { try { if (window.Notification && Notification.permission === "default") await Notification.requestPermission(); } catch {} render(); },
    tkmute(el) { const w = TK.list.find((x) => same(x.addr, el.dataset.v)); if (w) { w.mute = !w.mute; tkSave(); render(); } },
    async tkrename(el) { const w = TK.list.find((x) => same(x.addr, el.dataset.v)); if (!w) return; const f = await Modal.form({ title: "Name this wallet", text: "Only you see this name.", fields: [{ k: "n", label: "Name", value: w.label || "" }], ok: "Save" }); w.label = f.n.slice(0, 24); tkSave(); render(); },
    curswap() { S.cur = S.cur === "EUR" ? "ETH" : "EUR"; LS.set("callit.cur", S.cur); if (S.cur === "EUR" && !S.eur) refreshUsd(); render(); },
    async adpick(el) { AD.sel = el.dataset.v; AD.det = null; render(); await loadAdminDetail(AD.sel); if (route().name === "admin") render(); },
    adtab(el) { AD.tab = el.dataset.v; render(); },
    async adkolon(el) { await setKol(el.dataset.v, true, ""); },
    async adkoloff(el) { await setKol(el.dataset.v, false); },
    adkolpick(el) { if (el.closest("button")) return; AD.tab = "people"; AD.sel = ethers.getAddress(el.dataset.v); AD.det = null; render(); loadAdminDetail(AD.sel).then(render); },
    async adreload() { AD.list = AD.list || null; await loadAdmin(true); render(); },
    async adclear() { await adminTx("name", "adminSetName", [AD.sel, ""]); },
    async adresetxp() { await adminTx("xp", "setBonusXp", [AD.sel, 0]); },
    async adimport() { await adminImport(); },
    async wlcreate() {
      await Vault.unlock();
      const f = await Modal.form({ title: "Create a wallet", text: "A new wallet is generated in your browser. Back up its private key: Quorum can't recover it.", fields: [{ k: "n", label: "Name", value: "Wallet " + (Vault.list().length + 1) }], ok: "Create" });
      const a = await Vault.add(f.n.slice(0, 24), ethers.Wallet.createRandom().privateKey);
      toast("Wallet created · " + short(a)); await loadWalletData(); wlPaint();
    },
    async wlimport() {
      await Vault.unlock();
      const f = await Modal.form({ title: "Import a wallet", text: "Paste the private key of a wallet you own. It is encrypted and stays in this browser.", fields: [{ k: "n", label: "Name", value: "Wallet " + (Vault.list().length + 1) }, { k: "pk", label: "Private key", type: "password", ph: "0x…", mono: true }], ok: "Import",
        check: (x) => { try { new ethers.Wallet(x.pk.startsWith("0x") ? x.pk : "0x" + x.pk); return ""; } catch { return "This is not a valid private key."; } } });
      const a = await Vault.add(f.n.slice(0, 24), f.pk.startsWith("0x") ? f.pk : "0x" + f.pk);
      toast("Wallet imported · " + short(a)); await loadWalletData(); wlPaint();
    },
    async wlname(el) {
      const f = await Modal.form({ title: "Rename wallet", fields: [{ k: "n", label: "Name", value: Vault.nameOf(el.dataset.v) }], ok: "Save", check: (x) => (x.n ? "" : "Enter a name.") });
      Vault.update(el.dataset.v, { name: f.n.slice(0, 24) }); render();
    },
    async wlkey(el) {
      const pk = await Vault.key(el.dataset.v);
      await Modal.form({ title: "Private key · " + Vault.nameOf(el.dataset.v), text: "Anyone with this key controls the wallet and its ETH. Never share it, never paste it on a site you don't trust.",
        html: `<div class="modal-key num">${esc(pk)}</div><button type="button" class="btn sm" data-copy="${esc(pk)}">Copy key</button>`, ok: "Done", cancel: "" });
    },
    wlarchive(el) {
      const a = el.dataset.v, w = Vault.list().find((x) => same(x.addr, a));
      if (!w) return;
      if (!w.archived && same(a, S.account)) return toast("Switch to another wallet before archiving this one.", "", true);
      Vault.update(a, { archived: !w.archived }); WL.src = WL.src.filter((x) => !same(x, a)); if (same(WL.dst, a)) WL.dst = ""; render();
    },
    wlshowarch() { WL.arch = !WL.arch; render(); },
    wlpick(el) { const a = el.dataset.addr; WL.src = WL.src.some((x) => same(x, a)) ? WL.src.filter((x) => !same(x, a)) : [...WL.src, a]; if (same(WL.dst, a)) WL.dst = ""; render(); },
    wldst(el) { WL.dst = el.dataset.v; WL.src = WL.src.filter((x) => !same(x, el.dataset.v)); render(); },
    wlrm(el) { if (el.dataset.zone === "dst") WL.dst = ""; else WL.src = WL.src.filter((x) => !same(x, el.dataset.v)); render(); },
    wlmax() { WL.max = !WL.max; render(); },
    async wluse(el) { await useWallet(el.dataset.v); },
    async wlsend() { await wlTransfer(); },
    async copyv(el) {
      try { await navigator.clipboard.writeText(el.dataset.v); } catch {}
      el.classList.add("done"); setTimeout(() => el.classList.remove("done"), 1200);
      toast(t("copied") + " · " + (el.dataset.v.length > 20 ? short(el.dataset.v) : el.dataset.v));
    },
    pmenu() { S.ui.menu = !S.ui.menu; S.ui.notif = false; renderBar(route()); },
    pmclose() { S.ui.menu = false; S.ui.notif = false; renderBar(route()); },
    pmtheme() { actions.theme(); renderBar(route()); },
    pmnotif() { S.ui.notif = !S.ui.notif; if (!S.ui.notif) { const l = notifList(); if (l.length) LS.set("callit.seen." + S.account.toLowerCase(), String(l[0].time)); } renderBar(route()); },
    async pmcopy() { try { await navigator.clipboard.writeText(S.account); } catch {} toast(t("copied") + " · " + short(S.account)); },
    async pminvite() {
      const P = S.hub.profile;
      if (P && P.name) { const link = refLink(P.name); try { await navigator.clipboard.writeText(link); } catch {} toast(t("copied") + " · " + link); }
      else { toast("Pick a username on the Rewards page to get your invite link"); location.hash = "#/rewards"; }
      S.ui.menu = false; renderBar(route());
    },
    pmlogout() { S.ui.menu = false; disconnect(); },
    cfilters(el) { const k = el.dataset.col; S.cols[k].open = !S.cols[k].open; saveCols(); $("#grid").innerHTML = gridHtml(); },
    creset(el) { const k = el.dataset.col; S.cols[k].f = colF(k); saveCols(); $("#grid").innerHTML = gridHtml(); },
    freset() { S.ui.f = { traders: "", vol: "", stake: "" }; S.ui.q = ""; S.ui.cat = "all"; S.ui.state = "open"; S.ui.sort = "featured"; render(); },
    async copyca(el) {
      if (!CA) return;
      try { await navigator.clipboard.writeText(CA); } catch {}
      toast(t("caCopied"));
      document.querySelectorAll("[data-act=copyca]").forEach((b) => { b.classList.add("done"); setTimeout(() => b.classList.remove("done"), 1400); });
    },
    async copyaddr(el) {
      try { await navigator.clipboard.writeText(S.dep.address); el.textContent = t("copied"); } catch { toast(S.dep.address); }
    },
    docjump(el) { setTimeout(() => { const x = document.getElementById(el.dataset.id); if (x) x.scrollIntoView({ block: "start" }); }, 80); },
    jump(el) { const x = document.getElementById(el.dataset.id); if (x) x.scrollIntoView({ behavior: "smooth", block: "start" }); },
    idea(el) {
      const d = DEFAULTS.find((x) => x.i === Number(el.dataset.i));
      if (!d) return;
      const dt = new Date(d.t * 1000); dt.setMinutes(dt.getMinutes() - dt.getTimezoneOffset());
      S.form = { ...S.form, q: d.q, d: d.rules || "", cat: d.category || S.form.cat, t: dt.toISOString().slice(0, 16), err: "" };
      if (route().name !== "create") go("#/create"); else { render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    },
    duse() {
      const d = S.dep, a = d.manual.trim();
      if (!isAddr(a)) { d.err = t("badAddr"); return render(); }
      d.address = ethers.getAddress(a.toLowerCase()); d.err = "";
      LS.set("grillzv.contract." + CHAIN_ID, d.address); render();
    },
    dforget() { LS.del("grillzv.contract." + CHAIN_ID); S.dep.address = ""; actions.reload(); },
  };

  document.addEventListener("click", (ev) => {
    if (S.ui.menu && !ev.target.closest(".pm")) { S.ui.menu = false; S.ui.notif = false; renderBar(route()); }
    const el = ev.target.closest("[data-act]");
    if (!el) return;
    const fn = actions[el.dataset.act];
    if (!fn) return;
    if (el.tagName !== "A") ev.preventDefault();
    Promise.resolve(fn(el)).catch((e) => { if (e && e.message === "cancelled") return; console.error(e); toast(errText(e), "", true); });
  });
  document.addEventListener("submit", (ev) => {
    const f = ev.target.closest("[data-adf]"); if (!f) return;
    ev.preventDefault();
    const v = f.elements.v.value.trim(), k = f.dataset.adf;
    let job;
    if (k === "name") { if (!/^[a-z0-9_]{3,16}$/.test(v)) return toast("Username: 3 to 16 characters, a-z, 0-9 or _", "", true); job = adminTx("name", "adminSetName", [AD.sel, v]); }
    else if (k === "xp") { const n = parseInt(v, 10); if (!(n > 0)) return toast("Enter a number of XP", "", true); job = adminTx("xp", "addXp", [AD.sel, n]); }
    else if (k === "vdeploy" || k === "vrate") {
      const w = parseAmount(v); if (w == null) return toast("Enter an amount in ETH", "", true);
      const perPoint = w / 1000n;
      if (k === "vrate") job = vaultAdmin("setRate", [perPoint]);
      else job = (async () => {
        AD.busy = "vault"; render();
        try {
          const signer = await Wallet.signer();
          const tx = await sendTx(signer, await new ethers.ContractFactory(V_ABI, V_BYTECODE, signer).getDeployTransaction(HUB, perPoint));
          toast(t("sent"), txUrl(tx.hash));
          const rc = await waitTx(tx);
          if (!rc || !rc.contractAddress || rc.status === 0) throw new Error("The deployment transaction failed on-chain.");
          AD.vNew = rc.contractAddress; LS.set("quorum.vault." + CHAIN_ID, rc.contractAddress);
        } finally { AD.busy = ""; render(); }
      })();
    }
    else if (k === "upgrade") { const pct = parseInt(v, 10); if (!(pct >= 0 && pct <= 100)) return toast("Enter a percentage from 0 to 100", "", true); job = runUpgrade(pct); }
    else if (k === "autoshare") { const pct = parseInt(v, 10); if (!(pct >= 0 && pct <= 100)) return toast("Enter a percentage from 0 to 100", "", true); job = (async () => { await act("w", () => api.send("setRewards", [VAULT, pct * 100]), "Saved on-chain"); AD.at = 0; await loadAdmin(true); render(); })(); }
    else if (k === "kol") {
      job = (async () => {
        let a = v.trim(); const label = (f.elements.l.value || "").trim();
        if (a.startsWith("@") || (!isAddr(a) && /^[a-z0-9_]{3,16}$/.test(a))) { const n = a.replace(/^@/, ""); a = hubRead ? await hubRead.addressOf(n).catch(() => "") : ""; if (!a || a === ethers.ZeroAddress) throw new Error("No wallet has this username."); }
        if (!isAddr(a)) throw new Error("Enter a wallet address or a username.");
        await setKol(ethers.getAddress(a.toLowerCase()), true, label); f.reset();
      })();
    }
    else if (k === "tkadd") {
      job = (async () => {
        let a = v.trim();
        if (a.startsWith("@") || (!isAddr(a) && /^[a-z0-9_]{3,16}$/.test(a))) { const n = a.replace(/^@/, ""); a = hubRead ? await hubRead.addressOf(n).catch(() => "") : ""; if (!a || a === ethers.ZeroAddress) throw new Error("No wallet has this username."); }
        if (!isAddr(a)) throw new Error("Paste a wallet address (0x… 42 characters) or a username.");
        if (tkHas(a)) throw new Error("You already track this wallet.");
        tkToggle(a); f.elements.v.value = ""; render(); await loadTracker(true); render();
      })();
    }
    else if (k === "vsplit") {
      const pct = parseInt(v, 10); if (!(pct >= 0 && pct <= 100)) return toast("Enter a percentage from 0 to 100", "", true);
      LS.set("quorum.split", String(pct));
      const part = (S.info.protocolFees * BigInt(pct)) / 100n;
      job = (async () => { await act("w", () => api.send("withdrawProtocolFees", [S.account]), t("okWithdraw")); if (part > 0n) await vaultAdmin("fund", [], part); })();
    }
    else if (k === "vfund") { const w = parseAmount(v); if (!w) return toast("Enter an amount in ETH", "", true); job = vaultAdmin("fund", [], w); }
    else if (k === "vwithdraw") { const w = parseAmount(v); if (!w) return toast("Enter an amount in ETH", "", true); job = vaultAdmin("withdraw", [w]); }
    else if (k === "rank") {
      const x = (AD.list || []).find((y) => same(y.addr, AD.sel)); if (!x) return;
      const target = xpTable()[Number(v)], base = x.xp - x.bonus;
      // base XP needed so that base × boost reaches the rank's threshold
      const need = Math.ceil((target * 100) / (100 + (x.boost || 0)));
      const bonus = Math.max(0, need - base);
      if (Number(v) < x.rank && need < base) return toast(`Their own activity already puts them above ${RANKS[Number(v)].n}. Lower the boost instead.`, "", true);
      job = adminTx("rank", "setBonusXp", [AD.sel, bonus]);
    }
    else if (k === "boost") { const n = parseInt(v || "0", 10); if (!(n >= 0 && n <= 1000)) return toast("Boost: 0 to 1000 %", "", true); job = adminTx("boost", "setBoost", [AD.sel, n]); }
    if (job) job.catch((e) => { if (errText(e) !== t("rejected")) toast(errText(e), "", true); });
  });
  document.addEventListener("dragstart", (ev) => { const r = ev.target.closest && ev.target.closest(".wl-row"); if (r) { ev.dataTransfer.setData("text/plain", r.dataset.addr); ev.dataTransfer.effectAllowed = "copy"; } });
  document.addEventListener("dragover", (ev) => { const z = ev.target.closest && ev.target.closest(".wl-zone"); if (z) { ev.preventDefault(); document.querySelectorAll(".wl-zone.over").forEach((x) => x !== z && x.classList.remove("over")); z.classList.add("over"); } });
  document.addEventListener("dragleave", (ev) => { const z = ev.target.closest && ev.target.closest(".wl-zone"); if (z && !z.contains(ev.relatedTarget)) z.classList.remove("over"); });
  document.addEventListener("drop", (ev) => {
    const z = ev.target.closest && ev.target.closest(".wl-zone"); if (!z) return;
    ev.preventDefault(); const a = ev.dataTransfer.getData("text/plain"); if (!isAddr(a)) return;
    if (z.dataset.zone === "dst") { WL.dst = a; WL.src = WL.src.filter((x) => !same(x, a)); }
    else if (!WL.src.some((x) => same(x, a))) { WL.src.push(a); if (same(WL.dst, a)) WL.dst = ""; }
    render();
  });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && S.ui.menu) { S.ui.menu = false; renderBar(route()); } });
  document.addEventListener("input", (ev) => {
    const el = ev.target;
    if (el.dataset.adq) { AD.q = el.value; render(); return; }
    if (el.dataset.wl) {
      WL[el.dataset.wl] = el.value;
      const b = document.querySelector('[data-act="wlsend"]');
      if (el.dataset.wl === "q") render();
      else if (b) { const dst = WL.dst || (isAddr(WL.dstIn.trim()) ? WL.dstIn.trim() : ""); b.disabled = WL.busy || !WL.src.filter((a) => !dst || !same(a, dst)).length || !dst || (!WL.max && !(Number(WL.amt) > 0)); }
      return;
    }
    const sum = () => { const m = marketById(route().id), box = $("#sum"); if (m && box) box.innerHTML = tradeSummary(m); };
    if (el.dataset.in === "amount") { S.ui.amount = el.value; S.ui.err = ""; sum(); }
    else if (el.dataset.in === "take") { S.ui.take = el.value; sum(); }
    else if (el.dataset.in === "q") { S.ui.q = el.value; $("#grid").innerHTML = gridHtml(); }
    else if (el.dataset.in === "hq") S.form.q = el.value;
    else if ((el.dataset.in || "").startsWith("f-")) { S.ui.f[el.dataset.in.slice(2)] = el.value; $("#grid").innerHTML = gridHtml(); }
    else if (el.dataset.in === "rw") { S.ui.rw = Number(el.value); $("#rwVol").textContent = el.value; $("#rwEarn").textContent = rwEarn(); }
    else if (el.dataset.in === "q" && !LIVE) { S.ui.q = el.value; $("#grid").innerHTML = gridHtml(); }
    else if (el.dataset.cs) { S.cols[el.dataset.cs].q = el.value; repaintCol(el.dataset.cs); }
    else if (el.dataset.cf) { S.cols[el.dataset.cf].f[el.dataset.k] = el.value.trim().replace(",", "."); saveCols(); repaintCol(el.dataset.cf); const b = document.querySelector(`[data-col="${el.dataset.cf}"] .col-fbtn`); if (b) { const n = activeFilters(el.dataset.cf); b.innerHTML = I.sliders + (n ? `<i class="num">${n}</i>` : ""); } }
    else if (el.dataset.in === "manual") S.dep.manual = el.value;
    else if (el.dataset.in === "rwname") { S.rw.name = el.value.toLowerCase(); S.rw.err = ""; }

    else if (el.dataset.in === "dliq") { S.dep.liq = el.value; render(); }
    else if (el.dataset.form) { S.form[el.dataset.form] = el.value; if (el.dataset.form === "l" && $("#rankNow")) $("#rankNow").textContent = rankNowText(); }
  });
  document.addEventListener("change", (ev) => {
    const el = ev.target;
    if (el.dataset.in === "sort" || el.dataset.in === "state") { S.ui[el.dataset.in] = el.value; $("#grid").innerHTML = gridHtml(); }
  });
  document.addEventListener("submit", async (ev) => {
    if (ev.target.id === "nameForm") {
      ev.preventDefault();
      const n = S.rw.name.trim().toLowerCase();
      if (!/^[a-z0-9_]{3,16}$/.test(n)) { S.rw.err = t("rwNameBad"); return render(); }
      try { const owner = await hubRead.addressOf(n); if (owner !== ethers.ZeroAddress && !same(owner, S.account)) { S.rw.err = t("rwNameTaken"); return render(); } } catch {}
      const ref = await refAddress();
      const res = await act("name", () => Hub.send("setName", [n, ref]), t("rwSaved"));
      if (res) { S.names.set(S.account.toLowerCase(), n); LS.del("callit.ref"); }
      return;
    }
    if (ev.target.id === "askForm") { ev.preventDefault(); S.form.q = S.form.q.trim(); S.form.err = ""; return go("#/create"); }
    if (ev.target.id !== "createForm") return;
    ev.preventDefault();
    const f = S.form, q = f.q.trim(), liq = parseAmount(f.l), close = Math.floor(new Date(f.t).getTime() / 1000);
    const qBytes = byteLen(q);
    f.err = "";
    if (qBytes < 8 || qBytes > 200) f.err = t("errQ");
    else if (!close || close <= nowS() + 60) f.err = t("errT");
    else if (!liq || liq < S.info.minLiquidity) f.err = t("errL", { min: fmtEth(S.info.minLiquidity, 4) });
    else if (f.img.trim() && !safeImg(f.img)) f.err = t("errImg");
    else if (S.account && liq > S.eth) f.err = t("insufficient");
    if (f.err) return render();
    const res = await act("create", () => api.send("createMarket", [q, f.d.trim(), f.cat, f.img.trim(), close], liq), t("okCreate"));
    if (res) {
      S.form = { q: "", d: "", cat: f.cat, img: "", t: "", l: "", err: "" };
      go(res.id != null ? "#/market/" + res.id : "#/markets");
    } else { f.err = S.ui.err; render(); }
  });
  // broken market images fall back to a letter tile
  document.addEventListener("error", (ev) => {
    const el = ev.target;
    if (el.tagName === "IMG" && el.dataset.fallback != null) {
      const s = document.createElement("span");
      s.className = el.className; s.textContent = el.dataset.fallback; el.replaceWith(s);
    }
  }, true);
  window.addEventListener("hashchange", onRoute);
  if (window.ethereum && window.ethereum.on) {
    window.ethereum.on("accountsChanged", (a) => {
      if (!a.length) { S.ext = null; if (!S.active) disconnect(); else render(); return; }
      if (!S.ext) return;
      S.ext = ethers.getAddress(a[0]); if (!S.active) S.account = S.ext; refresh();
    });
    window.ethereum.on("chainChanged", () => refresh());
  }

  // ═════════════════════════════ boot ═════════════════════════════
  (async () => {
    const act = LS.get("callit.active");
    if (act && Vault.isMine(act)) S.active = act;
    if (LIVE && LS.get("grillzv.connected")) { try { S.ext = await Wallet.silent(); } catch {} }
    S.account = S.active || S.ext || null;
    onRoute();
    await refresh();
    setInterval(() => { if (!document.hidden && !S.busy) refresh(); }, 15000);
    setInterval(pollLive, 5000);
    refreshUsd(); setInterval(refreshUsd, 60000);
  })();
})();
