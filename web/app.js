/* Grillzv — prediction markets on Robinhood Chain. No build step: plain JS + ethers v6. */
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
  const DEMO = !ADDRESS;
  const WAD = 10n ** 18n;
  const YES = 1, NO = 2, INVALID = 3;
  const GRACE = 30 * 86400;
  const SLIPPAGE_BPS = 100n; // 1%

  // ═════════════════════════════ i18n ═════════════════════════════
  const T = {
    fr: {
      markets: "Marchés", create: "Créer", portfolio: "Portefeuille", openApp: "Ouvrir l'app", connect: "Connecter",
      claim1: "Le marché", claim2: "des prédictions",
      lede: "Achète Oui ou Non sur n'importe quelle question, réglé en ETH sur Robinhood Chain. <b>Chaque avis a un prix.</b>",
      explore: "Explorer les marchés", createMarket: "Créer un marché",
      fVolume: "Volume", fMarkets: "Marchés", fLiquidity: "En jeu", fNetwork: "Réseau",
      demoBanner: "<b>Mode démo</b> — ETH fictif, rien n'est envoyé sur la blockchain.", deployLink: "Déployer le contrat →",
      localBanner: "<b>Contrat local à ce navigateur.</b> Colle son adresse dans <code>config.js</code> pour que tout le monde le voie.",
      marketsTitle: "Tous les marchés", marketsSub: "Le prix d'une part Oui est la probabilité que donne le marché. Une part gagnante vaut 1 ETH.",
      all: "Tous", search: "Rechercher un marché…", sVolume: "Volume", sNew: "Récents", sEnding: "Fin proche", sLiquidity: "Liquidité",
      fOpen: "Ouverts", fResolved: "Résolus", fAll: "Tous états",
      yes: "Oui", no: "Non", chance: "de chances", buyYes: "Acheter Oui", buyNo: "Acheter Non",
      vol: "Vol.", ends: "Fin", ended: "Terminé", closedWait: "En attente du résultat", resolved: "Résolu", cancelled: "Annulé",
      noMarkets: "Aucun marché ici", noMarketsSub: "Sois le premier à poser une question.", noMatch: "Aucun marché ne correspond à ce filtre.",
      back: "Tous les marchés", by: "par", liquidity: "Liquidité", volume: "Volume", trades: "Trades", closes: "Clôture", fee: "Frais",
      rules: "Règles de résolution", noRules: "Le créateur n'a pas précisé de règles. Le résultat est déclaré par l'admin de Grillzv.",
      activity: "Activité", noActivity: "Aucun trade pour l'instant.", trader: "Trader", action: "Action", shares: "Parts", amount: "Montant", price: "Prix Oui", when: "Quand",
      bought: "Achat", sold: "Vente", buy: "Acheter", sell: "Vendre",
      amountEth: "Montant", amountShares: "Parts à vendre", balance: "Solde", max: "Max", youHave: "Tu as",
      avgPrice: "Prix moyen", sharesOut: "Parts reçues", feeLine: "Frais", toWin: "Gain si {side}", youGet: "Tu reçois", slipNote: "Tolérance de glissement : 1 %",
      connectWallet: "Connecter le wallet", enterAmount: "Saisis un montant", insufficient: "Solde insuffisant", notEnoughShares: "Pas assez de parts", tooSmall: "Montant trop petit",
      tradingClosed: "Les échanges sont clos", outcome: "Résultat", outcomeYes: "Oui gagne", outcomeNo: "Non gagne", outcomeInvalid: "Marché annulé — 0,5 ETH par part",
      claim: "Réclamer {amt} ETH", claimed: "Gains réclamés", yourPosition: "Ta position", value: "Valeur", none: "Aucune position",
      adminTitle: "Admin — déclarer le résultat", adminSub: "Action définitive. Les gagnants pourront réclamer aussitôt.", resYes: "Oui gagne", resNo: "Non gagne", resInvalid: "Annuler", confirm: "Confirmer : {x}", cancel: "Retour",
      expiredTitle: "Marché non résolu depuis 30 jours", expiredBtn: "Annuler et rembourser",
      createTitle: "Créer un marché", createSub: "Pose une question fermée (Oui / Non). Ta mise devient la liquidité du marché : tu la récupères à la résolution et tu touches {fee} % de chaque trade.",
      qLabel: "Question", qHint: "8 à 200 caractères", qPh: "Ex. : L'ETH clôturera-t-il au-dessus de 5 000 $ le 31 mars ?",
      dLabel: "Règles de résolution", dHint: "optionnel", dPh: "Quelle source fait foi ? Que se passe-t-il en cas d'ambiguïté ?",
      cLabel: "Catégorie", iLabel: "Image (URL https)", iHint: "optionnel", tLabel: "Clôture des échanges", lLabel: "Liquidité initiale (ETH)", lHint: "minimum {min} ETH",
      lNote: "Plus la liquidité est élevée, moins les prix bougent à chaque trade. Le marché démarre à 50 %.",
      submitCreate: "Créer le marché", errQ: "La question doit faire entre 8 et 200 caractères.", errT: "La date de clôture doit être dans le futur.", errL: "Liquidité minimale : {min} ETH.", errImg: "L'image doit être une URL https://",
      pfTitle: "Portefeuille", pfConnect: "Connecte ton wallet pour voir tes positions.", kValue: "Valeur des positions", kClaim: "À réclamer", kFees: "Frais créateur", withdraw: "Retirer",
      positions: "Positions", market: "Marché", side: "Côté", status: "État", open: "Ouvert", noPositions: "Tu n'as encore aucune position.",
      myMarkets: "Mes marchés", noMyMarkets: "Tu n'as créé aucun marché.", toClaim: "Réclamer", won: "Gagné", lost: "Perdu",
      adminPanel: "Administration", protoFees: "Frais protocole", toResolve: "À résoudre", nothingToResolve: "Aucun marché en attente.", view: "Voir",
      deployTitle: "Déployer Grillzv", deploySub: "Trois étapes pour passer du mode démo au vrai contrat sur {net}.",
      d1: "Connecte ton wallet", d1p: "Ce wallet deviendra l'admin : c'est lui qui déclare les résultats et touche les frais protocole.",
      d2: "Récupère de l'ETH de test", d2p: "Il faut un peu d'ETH sur {net} pour payer le gas.", faucet: "Ouvrir le faucet", d2main: "Il faut de l'ETH sur {net} pour payer le gas.",
      d3: "Déploie le contrat", d3p: "Une seule transaction. L'adresse est enregistrée dans ce navigateur.", deployBtn: "Déployer sur {net}", deploying: "Déploiement…",
      dDone: "Contrat déployé", dDoneP: "Colle cette adresse dans web/config.js (ligne {id}) pour que tous les visiteurs utilisent ce contrat :", openSite: "Ouvrir le site sur ce contrat",
      haveAddr: "J'ai déjà une adresse de contrat", useAddr: "Utiliser", backDemo: "Oublier l'adresse locale (retour démo)", badAddr: "Adresse invalide.", connectedAs: "Connecté : {a}", bal: "Solde : {b} ETH",
      noWallet: "Aucun wallet détecté. Installe MetaMask ou Robinhood Wallet.", rejected: "Transaction annulée.", sent: "Transaction envoyée…", viewTx: "Voir",
      okBuy: "Achat confirmé", okSell: "Vente confirmée", okCreate: "Marché créé", okResolve: "Marché résolu", okClaim: "Gains reçus", okWithdraw: "Frais retirés",
      footNote: "Contrats non audités. Rien ici n'est un conseil financier.", contract: "Contrat", demo: "Démo", disconnect: "Déconnecter", loading: "Chargement…",
      rpcError: "Impossible de joindre le réseau. Nouvel essai…", notFound: "Marché introuvable.",
      E_MarketClosed: "Ce marché est clos.", E_Slippage: "Le prix a bougé, réessaie.", E_InsufficientShares: "Pas assez de parts.", E_NothingToClaim: "Rien à réclamer.", E_NotOwner: "Réservé à l'admin.", E_BadParams: "Paramètres invalides.", E_AlreadyResolved: "Marché déjà résolu.", E_TooEarly: "Trop tôt.", E_funds: "Fonds insuffisants pour cette transaction.",
    },
    en: {
      markets: "Markets", create: "Create", portfolio: "Portfolio", openApp: "Open app", connect: "Connect",
      claim1: "The Prediction", claim2: "Market",
      lede: "Buy Yes or No on any question, settled in ETH on Robinhood Chain. <b>Every opinion has a price.</b>",
      explore: "Explore markets", createMarket: "Create a market",
      fVolume: "Volume", fMarkets: "Markets", fLiquidity: "At stake", fNetwork: "Network",
      demoBanner: "<b>Demo mode</b> — play ETH, nothing is sent on-chain.", deployLink: "Deploy the contract →",
      localBanner: "<b>Contract saved in this browser only.</b> Paste its address in <code>config.js</code> so everyone sees it.",
      marketsTitle: "All markets", marketsSub: "The price of a Yes share is the probability the market gives. A winning share pays 1 ETH.",
      all: "All", search: "Search markets…", sVolume: "Volume", sNew: "Newest", sEnding: "Ending soon", sLiquidity: "Liquidity",
      fOpen: "Open", fResolved: "Resolved", fAll: "Any status",
      yes: "Yes", no: "No", chance: "chance", buyYes: "Buy Yes", buyNo: "Buy No",
      vol: "Vol.", ends: "Ends", ended: "Ended", closedWait: "Awaiting result", resolved: "Resolved", cancelled: "Cancelled",
      noMarkets: "No markets here yet", noMarketsSub: "Be the first to ask a question.", noMatch: "No market matches this filter.",
      back: "All markets", by: "by", liquidity: "Liquidity", volume: "Volume", trades: "Trades", closes: "Closes", fee: "Fee",
      rules: "Resolution rules", noRules: "The creator gave no rules. The result is declared by the Grillzv admin.",
      activity: "Activity", noActivity: "No trades yet.", trader: "Trader", action: "Action", shares: "Shares", amount: "Amount", price: "Yes price", when: "When",
      bought: "Bought", sold: "Sold", buy: "Buy", sell: "Sell",
      amountEth: "Amount", amountShares: "Shares to sell", balance: "Balance", max: "Max", youHave: "You hold",
      avgPrice: "Avg price", sharesOut: "Shares", feeLine: "Fee", toWin: "Payout if {side}", youGet: "You receive", slipNote: "Slippage tolerance: 1%",
      connectWallet: "Connect wallet", enterAmount: "Enter an amount", insufficient: "Insufficient balance", notEnoughShares: "Not enough shares", tooSmall: "Amount too small",
      tradingClosed: "Trading is closed", outcome: "Result", outcomeYes: "Yes wins", outcomeNo: "No wins", outcomeInvalid: "Market cancelled — 0.5 ETH per share",
      claim: "Claim {amt} ETH", claimed: "Winnings claimed", yourPosition: "Your position", value: "Value", none: "No position",
      adminTitle: "Admin — declare the result", adminSub: "This is final. Winners can claim right away.", resYes: "Yes wins", resNo: "No wins", resInvalid: "Cancel market", confirm: "Confirm: {x}", cancel: "Back",
      expiredTitle: "Unresolved for 30 days", expiredBtn: "Cancel and refund",
      createTitle: "Create a market", createSub: "Ask a Yes / No question. Your stake becomes the market's liquidity: you get it back at resolution and earn {fee}% of every trade.",
      qLabel: "Question", qHint: "8–200 characters", qPh: "e.g. Will ETH close above $5,000 on March 31?",
      dLabel: "Resolution rules", dHint: "optional", dPh: "Which source decides? What happens if it's ambiguous?",
      cLabel: "Category", iLabel: "Image (https URL)", iHint: "optional", tLabel: "Trading closes", lLabel: "Initial liquidity (ETH)", lHint: "minimum {min} ETH",
      lNote: "More liquidity means prices move less on each trade. The market starts at 50%.",
      submitCreate: "Create market", errQ: "The question must be 8–200 characters.", errT: "The closing date must be in the future.", errL: "Minimum liquidity: {min} ETH.", errImg: "Image must be an https:// URL",
      pfTitle: "Portfolio", pfConnect: "Connect your wallet to see your positions.", kValue: "Positions value", kClaim: "To claim", kFees: "Creator fees", withdraw: "Withdraw",
      positions: "Positions", market: "Market", side: "Side", status: "Status", open: "Open", noPositions: "You have no positions yet.",
      myMarkets: "My markets", noMyMarkets: "You haven't created a market.", toClaim: "Claim", won: "Won", lost: "Lost",
      adminPanel: "Admin", protoFees: "Protocol fees", toResolve: "To resolve", nothingToResolve: "No market waiting.", view: "View",
      deployTitle: "Deploy Grillzv", deploySub: "Three steps from demo mode to the real contract on {net}.",
      d1: "Connect your wallet", d1p: "This wallet becomes the admin: it declares results and collects protocol fees.",
      d2: "Get test ETH", d2p: "You need a little ETH on {net} to pay gas.", faucet: "Open the faucet", d2main: "You need ETH on {net} to pay gas.",
      d3: "Deploy the contract", d3p: "One transaction. The address is saved in this browser.", deployBtn: "Deploy to {net}", deploying: "Deploying…",
      dDone: "Contract deployed", dDoneP: "Paste this address in web/config.js (line {id}) so every visitor uses this contract:", openSite: "Open the site on this contract",
      haveAddr: "I already have a contract address", useAddr: "Use", backDemo: "Forget the local address (back to demo)", badAddr: "Invalid address.", connectedAs: "Connected: {a}", bal: "Balance: {b} ETH",
      noWallet: "No wallet detected. Install MetaMask or Robinhood Wallet.", rejected: "Transaction cancelled.", sent: "Transaction sent…", viewTx: "View",
      okBuy: "Purchase confirmed", okSell: "Sale confirmed", okCreate: "Market created", okResolve: "Market resolved", okClaim: "Winnings received", okWithdraw: "Fees withdrawn",
      footNote: "Unaudited contracts. Nothing here is financial advice.", contract: "Contract", demo: "Demo", disconnect: "Disconnect", loading: "Loading…",
      rpcError: "Can't reach the network. Retrying…", notFound: "Market not found.",
      E_MarketClosed: "This market is closed.", E_Slippage: "Price moved, try again.", E_InsufficientShares: "Not enough shares.", E_NothingToClaim: "Nothing to claim.", E_NotOwner: "Admin only.", E_BadParams: "Invalid parameters.", E_AlreadyResolved: "Already resolved.", E_TooEarly: "Too early.", E_funds: "Insufficient funds for this transaction.",
    },
  };
  let lang = LS.get("grillzv.lang") || ((navigator.language || "fr").toLowerCase().startsWith("fr") ? "fr" : "en");
  const t = (k, v) => {
    let s = (T[lang] && T[lang][k]) ?? T.en[k] ?? k;
    if (v) for (const [a, b] of Object.entries(v)) s = s.replaceAll("{" + a + "}", b);
    return s;
  };

  // ═════════════════════════════ helpers ═════════════════════════════
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (sel) => document.querySelector(sel);
  const nowS = () => Math.floor(Date.now() / 1000);
  const short = (a) => (a ? a.slice(0, 6) + "…" + a.slice(-4) : "");
  const same = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

  function fmtUnits(v, dp = 4) {
    v = BigInt(v);
    const neg = v < 0n; if (neg) v = -v;
    const scale = 10n ** BigInt(18 - dp);
    const r = v / scale; // truncated
    let int = (r / 10n ** BigInt(dp)).toString();
    let frac = (r % 10n ** BigInt(dp)).toString().padStart(dp, "0").replace(/0+$/, "");
    int = int.replace(/\B(?=(\d{3})+(?!\d))/g, lang === "fr" ? " " : ",");
    const sep = lang === "fr" ? "," : ".";
    if (v > 0n && r === 0n) return "<" + "0" + sep + "0".repeat(dp - 1) + "1";
    return (neg ? "-" : "") + int + (frac ? sep + frac : "");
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
    async signer() {
      await this.ensureChain();
      return new ethers.BrowserProvider(this.eth).getSigner();
    },
  };

  // ═════════════════════════════ backends ═════════════════════════════
  // Both expose: loadMarkets(), loadInfo(), loadTrades(id), loadAccount(addr), connect(), restore(), send(method, args, value)

  function chainBackend() {
    const provider = new ethers.JsonRpcProvider(CHAIN.rpc, CHAIN_ID, { staticNetwork: true });
    const read = new ethers.Contract(ADDRESS, ABI, provider);
    const toMarket = (v) => ({
      id: Number(v.id), creator: v.creator, createdAt: Number(v.createdAt), closeTime: Number(v.closeTime), resolvedAt: Number(v.resolvedAt),
      outcome: Number(v.outcome), liquidityClaimed: v.liquidityClaimed, feeBps: Number(v.feeBps), poolYes: v.poolYes, poolNo: v.poolNo,
      collateral: v.collateral, volume: v.volume, liquidity: v.liquidity, priceYes: v.priceYes, tradeCount: Number(v.tradeCount),
      question: v.question, description: v.description, category: v.category, imageURI: v.imageURI,
    });
    const PAGE = 40;
    return {
      async loadMarkets() {
        const n = Number(await read.marketCount());
        const pages = [];
        for (let o = 0; o < n; o += PAGE) pages.push(read.getMarkets(o, PAGE));
        return (await Promise.all(pages)).flat().map(toMarket);
      },
      async loadInfo() {
        const [owner, minLiquidity, cf, pf, protocolFees, totalVolume] = await Promise.all([
          read.owner(), read.minLiquidity(), read.creatorFeeBps(), read.protocolFeeBps(), read.protocolFees(), read.totalVolume(),
        ]);
        return { owner, minLiquidity, creatorFeeBps: Number(cf), protocolFeeBps: Number(pf), protocolFees, totalVolume };
      },
      async loadTrades(id, count) {
        const pages = [];
        const from = Math.max(0, count - 400); // chart + activity use the latest 400 trades
        for (let o = from; o < count; o += 200) pages.push(read.getTrades(id, o, 200));
        return (await Promise.all(pages)).flat().map((x) => ({ trader: x.trader, time: Number(x.time), isYes: x.isYes, isBuy: x.isBuy, eth: x.eth, shares: x.shares, priceYes: x.priceYes }));
      },
      async loadAccount(addr, marketCount) {
        const pages = [];
        for (let o = 0; o < marketCount; o += 200) pages.push(read.positionsOf(addr, o, 200));
        const [eth, creatorFees, res] = await Promise.all([provider.getBalance(addr), read.creatorFees(addr), Promise.all(pages)]);
        const positions = new Map();
        let i = 0;
        for (const [ys, ns] of res) for (let k = 0; k < ys.length; k++, i++) if (ys[k] > 0n || ns[k] > 0n) positions.set(i, { yes: ys[k], no: ns[k] });
        return { eth, creatorFees, positions };
      },
      connect: () => Wallet.connect(),
      restore: async () => (LS.get("grillzv.connected") ? Wallet.silent() : null),
      async send(method, args, value) {
        const c = read.connect(await Wallet.signer());
        const tx = await c[method](...args, value ? { value } : {});
        toast(t("sent"), txUrl(tx.hash));
        const rc = await tx.wait();
        let id = null;
        for (const log of rc.logs) {
          try { const p = c.interface.parseLog(log); if (p && p.name === "MarketCreated") id = Number(p.args.id); } catch {}
        }
        return { hash: tx.hash, id };
      },
    };
  }

  function demoBackend() {
    const KEY = "grillzv.demo.v1";
    const ME = "0x00000000000000000000000000000000000D3a00";
    const enc = (o) => JSON.stringify(o, (_, v) => (typeof v === "bigint" ? "§" + v.toString() : v));
    const dec = (s) => JSON.parse(s, (_, v) => (typeof v === "string" && v[0] === "§" ? BigInt(v.slice(1)) : v));
    let st;
    const E = (x) => ethers.parseEther(String(x));
    const fail = (name) => { const e = new Error(name); e.revertName = name; return e; };
    const bal = (id, a) => ((st.bal[id] ||= {})[a.toLowerCase()] ||= { yes: 0n, no: 0n });
    const save = () => LS.set(KEY, enc(st));

    function create(from, q, d, cat, img, closeTime, value, at) {
      const id = st.markets.length;
      st.markets.push({ id, creator: from, createdAt: at ?? nowS(), closeTime, resolvedAt: 0, outcome: 0, liquidityClaimed: false, feeBps: 200, poolYes: value, poolNo: value, collateral: value, volume: 0n, liquidity: value, question: q, description: d, category: cat, imageURI: img });
      st.trades[id] = [];
      return id;
    }
    function trade(from, id, isYes, isBuy, amt, at) {
      const m = st.markets[id];
      const b = bal(id, from);
      let eth, shares, fee;
      if (isBuy) {
        const q = quoteBuy(m, isYes, amt);
        eth = amt; shares = q.shares; fee = q.fee;
        if (isYes) { m.poolYes = m.poolYes + q.net - shares; m.poolNo += q.net; b.yes += shares; } else { m.poolNo = m.poolNo + q.net - shares; m.poolYes += q.net; b.no += shares; }
        m.collateral += q.net;
      } else {
        const q = quoteSell(m, isYes, amt);
        eth = q.gross; shares = amt; fee = q.fee;
        if (isYes) { m.poolYes = m.poolYes + amt - q.gross; m.poolNo -= q.gross; b.yes -= amt; } else { m.poolNo = m.poolNo + amt - q.gross; m.poolYes -= q.gross; b.no -= amt; }
        m.collateral -= q.gross;
      }
      const half = fee / 2n;
      st.creatorFees[m.creator.toLowerCase()] = (st.creatorFees[m.creator.toLowerCase()] || 0n) + half;
      st.protocolFees += fee - half;
      m.volume += eth; st.totalVolume += eth;
      st.trades[id].push({ trader: from, time: at ?? nowS(), isYes, isBuy, eth, shares, priceYes: priceYes(m.poolYes, m.poolNo) });
      return { eth, shares, fee };
    }
    function seed() {
      st = { markets: [], trades: {}, bal: {}, eth: { [ME.toLowerCase()]: E(10) }, creatorFees: {}, protocolFees: 0n, totalVolume: 0n, owner: ME, minLiquidity: E("0.001") };
      const now = nowS(), D = 86400;
      const bots = Array.from({ length: 7 }, (_, i) => "0x" + (i + 1).toString(16).repeat(40));
      let seedN = 7;
      const rnd = () => { seedN = (seedN * 1103515245 + 12345) & 0x7fffffff; return seedN / 0x7fffffff; };
      const fr = lang === "fr";
      const defs = [
        [fr ? "L'ETH clôturera-t-il au-dessus de 5 000 $ le 31 mars 2027 ?" : "Will ETH close above $5,000 on March 31, 2027?", "Crypto", 108, 3, 0.62, 46],
        [fr ? "Le Bitcoin battra-t-il son record historique avant juillet 2027 ?" : "Will Bitcoin set a new all-time high before July 2027?", "Crypto", 200, 5, 0.41, 60],
        [fr ? "Le S&P 500 finira-t-il le 1er trimestre 2027 en hausse ?" : "Will the S&P 500 finish Q1 2027 higher than it started?", "Stocks", 108, 2, 0.57, 28],
        [fr ? "Une action tokenisée dépassera-t-elle 1 Md$ de capitalisation on-chain d'ici juin 2027 ?" : "Will a tokenized stock pass $1B in on-chain market cap by June 2027?", "Stocks", 190, 1.5, 0.33, 22],
        [fr ? "Un vol habité fera-t-il le tour de la Lune avant 2028 ?" : "Will a crewed mission fly around the Moon before 2028?", "Tech", 380, 2.5, 0.74, 34],
        [fr ? "La France gagnera-t-elle le Tournoi des Six Nations 2027 ?" : "Will France win the 2027 Six Nations?", "Sports", 95, 1, 0.38, 18],
        [fr ? "Un film dépassera-t-il 2 Md$ au box-office mondial en 2027 ?" : "Will a film gross over $2B worldwide in 2027?", "Culture", 380, 0.8, 0.27, 14],
        [fr ? "Démo : la pièce tombera-t-elle sur face ?" : "Demo: will the coin land on heads?", "World", -2, 0.5, 0.5, 10],
      ];
      const rulesTxt = fr ? "Marché d'exemple du mode démo. Le résultat est déclaré par l'admin à partir d'une source publique vérifiable." : "Sample market for demo mode. The result is declared by the admin from a verifiable public source.";
      for (const [q, cat, days, liq, target, n] of defs) {
        const start = now - 21 * D;
        const id = create(bots[0], q, rulesTxt, cat, "", now + days * D, E(liq), start);
        const m = st.markets[id];
        const end = days < 0 ? now + days * D : now;
        for (let i = 0; i < n; i++) {
          const at = Math.floor(start + ((end - start) * (i + 1)) / (n + 1) + (rnd() - 0.5) * 3600);
          const p = Number(priceYes(m.poolYes, m.poolNo)) / 1e18;
          const drift = target - p + (rnd() - 0.5) * 0.25;
          const isYes = drift > 0;
          const size = E((liq * (0.02 + rnd() * 0.16) * Math.min(1, Math.abs(drift) * 6 + 0.2)).toFixed(5));
          trade(bots[1 + Math.floor(rnd() * 6)], id, isYes, true, size, at);
        }
        if (days < 0) { m.outcome = YES; m.resolvedAt = now + days * D + 3600; }
      }
      save();
    }
    function load() {
      const raw = LS.get(KEY);
      if (raw) { try { st = dec(raw); if (st && st.markets) return; } catch {} }
      seed();
    }
    load();
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const view = (m) => ({ ...m, priceYes: m.outcome === YES && m.poolYes + m.poolNo === 0n ? WAD : m.outcome === NO && m.poolYes + m.poolNo === 0n ? 0n : priceYes(m.poolYes, m.poolNo), tradeCount: st.trades[m.id].length });

    const methods = {
      createMarket([q, d, cat, img, closeTime], value, from) {
        if (q.length < 8 || q.length > 200 || closeTime <= nowS() || value < st.minLiquidity) throw fail("BadParams");
        return { id: create(from, q, d, cat, img, closeTime, value) };
      },
      buy([id, isYes, minOut], value, from) {
        const m = st.markets[id];
        if (m.outcome !== 0 || nowS() >= m.closeTime) throw fail("MarketClosed");
        const q = quoteBuy(m, isYes, value);
        if (q.shares === 0n || q.shares < minOut) throw fail("Slippage");
        trade(from, id, isYes, true, value);
      },
      sell([id, isYes, sharesIn, minOut], _v, from) {
        const m = st.markets[id];
        if (m.outcome !== 0 || nowS() >= m.closeTime) throw fail("MarketClosed");
        const b = bal(id, from);
        if ((isYes ? b.yes : b.no) < sharesIn) throw fail("InsufficientShares");
        const q = quoteSell(m, isYes, sharesIn);
        if (q.eth === 0n || q.eth < minOut) throw fail("Slippage");
        trade(from, id, isYes, false, sharesIn);
        return { credit: q.eth };
      },
      resolve([id, outcome], _v, from) {
        const m = st.markets[id];
        if (!same(from, st.owner)) throw fail("NotOwner");
        if (m.outcome !== 0) throw fail("AlreadyResolved");
        m.outcome = outcome; m.resolvedAt = nowS();
      },
      resolveExpired([id]) {
        const m = st.markets[id];
        if (m.outcome !== 0) throw fail("AlreadyResolved");
        if (nowS() < m.closeTime + GRACE) throw fail("TooEarly");
        m.outcome = INVALID; m.resolvedAt = nowS();
      },
      claim([id], _v, from) {
        const m = st.markets[id];
        const b = bal(id, from);
        const amount = claimableOf(m, b, from);
        if (amount === 0n) throw fail("NothingToClaim");
        if (same(from, m.creator) && !m.liquidityClaimed) { m.liquidityClaimed = true; m.poolYes = 0n; m.poolNo = 0n; }
        b.yes = 0n; b.no = 0n; m.collateral -= amount;
        return { credit: amount };
      },
      withdrawCreatorFees(_a, _v, from) {
        const amount = st.creatorFees[from.toLowerCase()] || 0n;
        if (amount === 0n) throw fail("NothingToClaim");
        st.creatorFees[from.toLowerCase()] = 0n;
        return { credit: amount };
      },
      withdrawProtocolFees(_a, _v, from) {
        if (!same(from, st.owner)) throw fail("NotOwner");
        const amount = st.protocolFees;
        if (amount === 0n) throw fail("NothingToClaim");
        st.protocolFees = 0n;
        return { credit: amount };
      },
    };

    return {
      async loadMarkets() { return st.markets.map(view); },
      async loadInfo() { return { owner: st.owner, minLiquidity: st.minLiquidity, creatorFeeBps: 100, protocolFeeBps: 100, protocolFees: st.protocolFees, totalVolume: st.totalVolume }; },
      async loadTrades(id) { return (st.trades[id] || []).slice(-400); },
      async loadAccount(addr) {
        const positions = new Map();
        for (const m of st.markets) { const b = (st.bal[m.id] || {})[addr.toLowerCase()]; if (b && (b.yes > 0n || b.no > 0n)) positions.set(m.id, { yes: b.yes, no: b.no }); }
        return { eth: st.eth[addr.toLowerCase()] || 0n, creatorFees: st.creatorFees[addr.toLowerCase()] || 0n, positions };
      },
      async connect() { return ME; },
      async restore() { return LS.get("grillzv.connected") ? ME : null; },
      async send(method, args, value) {
        await wait(500);
        const from = ME, k = from.toLowerCase();
        value = value || 0n;
        if ((st.eth[k] || 0n) < value) { const e = new Error("funds"); e.code = "INSUFFICIENT_FUNDS"; throw e; }
        const backup = enc(st);
        try {
          const r = methods[method](args, value, from) || {};
          st.eth[k] = (st.eth[k] || 0n) - value + (r.credit || 0n);
          save();
          return { hash: "", id: r.id ?? null };
        } catch (e) { st = dec(backup); throw e; }
      },
    };
  }

  const api = DEMO ? demoBackend() : chainBackend();

  // ═════════════════════════════ state ═════════════════════════════
  const S = {
    account: null, eth: 0n, creatorFees: 0n, positions: new Map(),
    markets: [], loaded: false, loadError: false,
    info: { owner: "", minLiquidity: 10n ** 15n, creatorFeeBps: 100, protocolFeeBps: 100, protocolFees: 0n, totalVolume: 0n },
    trades: {}, // id -> array
    ui: { cat: "all", q: "", sort: "volume", state: "open", tab: "buy", side: "yes", amount: "", confirm: null, err: "" },
    busy: null,
    form: { q: "", d: "", cat: (CFG.categories || ["Crypto"])[0], img: "", t: "", l: "", err: "" },
    dep: { account: null, bal: null, address: LOCAL_ADDR && !isAddr(CONFIG_ADDR) ? LOCAL_ADDR : "", busy: false, err: "", manual: "" },
  };
  const isOwner = () => same(S.account, S.info.owner);
  const marketById = (id) => S.markets.find((m) => m.id === id);

  async function refresh() {
    try {
      const [markets, info] = await Promise.all([api.loadMarkets(), api.loadInfo()]);
      S.markets = markets; S.info = info; S.loaded = true; S.loadError = false;
      if (S.account) {
        const a = await api.loadAccount(S.account, markets.length);
        S.eth = a.eth; S.creatorFees = a.creatorFees; S.positions = a.positions;
      }
      const r = route();
      if (r.name === "market") {
        const m = marketById(r.id);
        if (m) S.trades[m.id] = await api.loadTrades(m.id, m.tradeCount);
      }
    } catch (e) {
      console.error(e);
      S.loadError = true;
    }
    render();
  }

  function errText(e) {
    if (!e) return "";
    const name = e.revertName || (e.revert && e.revert.name) || "";
    if (name && T.en["E_" + name]) return t("E_" + name);
    if (e.code === "ACTION_REJECTED" || e.code === 4001 || (e.info && e.info.error && e.info.error.code === 4001)) return t("rejected");
    if (e.code === "INSUFFICIENT_FUNDS") return t("E_funds");
    if (e.data && typeof e.data === "string" && e.data.length >= 10) {
      try { const p = new ethers.Interface(ABI).parseError(e.data); if (p && T.en["E_" + p.name]) return t("E_" + p.name); } catch {}
    }
    return e.shortMessage || e.message || String(e);
  }

  async function act(key, fn, okMsg) {
    if (S.busy) return;
    S.busy = key; S.ui.err = ""; render();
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
    S.busy = null;
    await refresh();
    return res;
  }

  async function connect() {
    try {
      S.account = await api.connect();
      LS.set("grillzv.connected", "1");
      await refresh();
    } catch (e) { toast(errText(e), "", true); }
  }
  function disconnect() {
    S.account = null; S.positions = new Map(); S.eth = 0n; S.creatorFees = 0n;
    LS.del("grillzv.connected");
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
    const h = location.hash.replace(/^#\/?/, "");
    const [a, b] = h.split("/");
    if (!a) return { name: "home" };
    if (a === "markets") return { name: "markets" };
    if (a === "market" && /^\d+$/.test(b || "")) return { name: "market", id: Number(b) };
    if (a === "create") return { name: "create" };
    if (a === "portfolio") return { name: "portfolio" };
    if (a === "deploy") return { name: "deploy" };
    return { name: "home" };
  }
  const go = (h) => { location.hash = h; };

  // ═════════════════════════════ icons ═════════════════════════════
  const LOGO = `<svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="16" fill="var(--ink)"/><path d="M9 11.5h14M9 16h14M9 20.5h8" stroke="var(--paper)" stroke-width="2.6" stroke-linecap="round"/></svg>`;
  const I = {
    theme: `<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 1.8a6.2 6.2 0 0 1 0 12.4z" fill="currentColor"/></svg>`,
    globe: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><circle cx="8" cy="8" r="6.3"/><path d="M1.7 8h12.6M8 1.7c2 2.2 2 10.4 0 12.6M8 1.7c-2 2.2-2 10.4 0 12.6"/></svg>`,
    back: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M7.5 2L3.5 6l4 4"/></svg>`,
  };
  const CAT_ICON = {
    Crypto: ["#6f5bd8", `<path d="M16 7l6 9-6 9-6-9z" fill="#fff"/>`],
    Stocks: ["#0a8f5d", `<path d="M8 21l5-6 4 3 7-9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`],
    Tech: ["#1f6fe0", `<rect x="10.5" y="10.5" width="11" height="11" rx="2" fill="none" stroke="#fff" stroke-width="2.2"/><path d="M14 7v3M18 7v3M14 22v3M18 22v3M7 14h3M7 18h3M22 14h3M22 18h3" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`],
    Sports: ["#e8742a", `<circle cx="16" cy="16" r="8" fill="none" stroke="#fff" stroke-width="2.2"/><path d="M8.5 13c5 1 10 1 15 0M8.5 19c5-1 10-1 15 0" fill="none" stroke="#fff" stroke-width="1.8"/>`],
    Culture: ["#d64a8b", `<path d="M16 7.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" fill="#fff"/>`],
    World: ["#12958f", `<circle cx="16" cy="16" r="8" fill="none" stroke="#fff" stroke-width="2.2"/><ellipse cx="16" cy="16" rx="3.6" ry="8" fill="none" stroke="#fff" stroke-width="1.8"/><path d="M8 16h16" stroke="#fff" stroke-width="1.8"/>`],
  };
  const catIcon = (c, size = 30) => {
    const d = CAT_ICON[c];
    return d ? `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="16" fill="${d[0]}"/>${d[1]}</svg>` : "";
  };
  const ORBITS = (() => {
    let s = "";
    for (let i = 1; i <= 16; i++) s += `<ellipse cx="800" cy="450" rx="${i * 52}" ry="${i * 27}" fill="none" stroke="currentColor" stroke-width="${i % 4 === 0 ? 1.6 : 1}"/>`;
    return `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s}</svg>`;
  })();
  function thumb(m, cls = "mk-img") {
    const u = safeImg(m.imageURI);
    if (u) return `<img class="${cls}" src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-fallback="${esc((m.category || m.question || "?")[0].toUpperCase())}">`;
    const ic = catIcon(m.category, 64);
    return `<span class="${cls}">${ic ? ic.replace(/width="64" height="64"/, 'width="100%" height="100%"') : esc((m.category || m.question || "?")[0].toUpperCase())}</span>`;
  }

  // ═════════════════════════════ chrome ═════════════════════════════
  function renderBar(r) {
    const cur = (n) => (r.name === n || (n === "markets" && r.name === "market") ? ' aria-current="page"' : "");
    const links = `<a href="#/markets"${cur("markets")}>${t("markets")}</a><a href="#/create"${cur("create")}>${t("create")}</a><a href="#/portfolio"${cur("portfolio")}>${t("portfolio")}</a>`;
    const chip = DEMO ? `<span class="net-chip demo"><i></i>${t("demo")}</span>` : `<span class="net-chip"><i></i>${esc(CHAIN.name)}</span>`;
    let right;
    if (r.name === "home") right = `<a class="pill" href="#/markets">${t("openApp")}</a>`;
    else if (S.account) right = `<button class="pill ghost" data-act="disconnect" title="${t("disconnect")}"><span class="num">${fmtEth(S.eth, 3)} ETH</span><span class="dim">${short(S.account)}</span></button>`;
    else right = `<button class="pill" data-act="connect">${t("connect")}</button>`;
    $("#bar").innerHTML = `
      <a class="brand" href="#/" aria-label="Grillzv">${LOGO}<span>Grillzv</span></a>
      <nav class="nav">${links}</nav>
      <div class="tools">
        ${r.name === "home" ? "" : chip}
        <button class="lang-btn" data-act="lang" aria-label="Language">${I.globe}${lang.toUpperCase()}</button>
        <button class="icon-btn" data-act="theme" aria-label="Theme">${I.theme}</button>
        ${right}
      </div>`;
    $("#mnav").innerHTML = r.name === "home" ? "" : links;
    $("#mnav").hidden = r.name === "home";
  }
  const banner = () =>
    DEMO
      ? `<div class="banner"><span>${t("demoBanner")}</span><a href="#/deploy">${t("deployLink")}</a></div>`
      : !isAddr(CONFIG_ADDR)
      ? `<div class="banner"><span>${t("localBanner")}</span><a href="#/deploy">${t("contract")} →</a></div>`
      : "";
  const footer = () => `
    <footer class="foot">
      <span>© Grillzv · ${t("footNote")}</span>
      <span>${DEMO ? t("demo") : `${t("contract")} <a href="${esc(addrUrl(ADDRESS))}" target="_blank" rel="noopener">${short(ADDRESS)} ↗</a> · ${esc(CHAIN.name)}`}</span>
    </footer>`;

  // ═════════════════════════════ pages ═════════════════════════════
  function pageHome() {
    const words = (s) => s.split(" ").map((w, i) => `<span class="lp-w"><span style="animation-delay:${i * 60}ms">${esc(w)}</span></span>`).join("");
    const staked = S.markets.reduce((a, m) => a + m.collateral, 0n);
    const cats = (CFG.categories || []).filter((c) => CAT_ICON[c]).slice(0, 6);
    const fig = (k, v) => `<div class="lp-fig"><dt>${k}</dt><dd class="num">${v}</dd></div>`;
    return `
      <section class="lp">
        <div class="lp-pattern">${ORBITS}</div><div class="lp-veil"></div>
        <div class="lp-main">
          <h1 class="lp-claim">${words(t("claim1"))}<br>${words(t("claim2"))}</h1>
          <p class="lp-lede">${t("lede")}</p>
          <div class="lp-cta"><a class="lp-go" href="#/markets">${t("explore")}</a><a class="lp-ghost" href="#/create">${t("createMarket")} →</a></div>
          <ul class="lp-worlds">${cats.map((c) => `<li class="lp-world"><a href="#/markets" data-act="cat" data-cat="${esc(c)}" title="${esc(c)}" aria-label="${esc(c)}">${catIcon(c)}</a></li>`).join("")}</ul>
        </div>
        <div class="lp-foot"><dl class="lp-figs">
          ${fig(t("fVolume"), S.loaded ? fmtEth(S.info.totalVolume, 2) + " ETH" : "—")}
          ${fig(t("fMarkets"), S.loaded ? S.markets.length : "—")}
          ${fig(t("fLiquidity"), S.loaded ? fmtEth(staked, 2) + " ETH" : "—")}
          ${fig(t("fNetwork"), DEMO ? t("demo") : esc(CHAIN.name))}
        </dl></div>
      </section>`;
  }

  function statusTag(m) {
    const s = statusOf(m);
    if (s === "resolved") return m.outcome === YES ? `<span class="tag yes">${t("resolved")} · ${t("yes")}</span>` : m.outcome === NO ? `<span class="tag no">${t("resolved")} · ${t("no")}</span>` : `<span class="tag warn">${t("cancelled")}</span>`;
    if (s === "closed") return `<span class="tag warn">${t("closedWait")}</span>`;
    return "";
  }
  function marketCard(m) {
    const s = statusOf(m);
    const p = pctNum(m.priceYes);
    const btns = s === "open"
      ? `<div class="mk-btns"><a class="btn yes sm" href="#/market/${m.id}" data-act="pick" data-side="yes">${t("yes")} <span class="num">${fmtEth(m.priceYes, 2)}</span></a><a class="btn no sm" href="#/market/${m.id}" data-act="pick" data-side="no">${t("no")} <span class="num">${fmtEth(WAD - m.priceYes, 2)}</span></a></div>`
      : `<div>${statusTag(m)}</div>`;
    return `
      <article class="card mk">
        <div class="mk-top">${thumb(m)}<h3 class="mk-q"><a href="#/market/${m.id}">${esc(m.question)}</a></h3>
          <div class="mk-pct"><b class="num">${pct(m.priceYes)}</b><span>${t("chance")}</span></div></div>
        <div class="meter"><i style="width:${p}%"></i></div>
        ${btns}
        <div class="mk-meta"><span class="num">${fmtEth(m.volume, 2)} ETH ${t("vol")}</span><span>${s === "open" ? t("ends") + " " + fmtDate(m.closeTime, false) : t("ended") + " " + fmtDate(m.closeTime, false)}</span></div>
      </article>`;
  }
  function filteredMarkets() {
    const u = S.ui, q = u.q.trim().toLowerCase();
    let list = S.markets.filter((m) => {
      if (u.cat !== "all" && m.category !== u.cat) return false;
      const s = statusOf(m);
      if (u.state === "open" && s === "resolved") return false;
      if (u.state === "resolved" && s !== "resolved") return false;
      return !q || m.question.toLowerCase().includes(q);
    });
    const by = { volume: (a, b) => (b.volume > a.volume ? 1 : b.volume < a.volume ? -1 : 0), new: (a, b) => b.createdAt - a.createdAt, ending: (a, b) => a.closeTime - b.closeTime, liquidity: (a, b) => (b.collateral > a.collateral ? 1 : b.collateral < a.collateral ? -1 : 0) };
    return list.sort(by[u.sort] || by.volume);
  }
  function gridHtml() {
    if (!S.loaded) return S.loadError ? `<div class="empty"><b>${t("rpcError")}</b></div>` : `<div class="grid">${'<div class="skel"></div>'.repeat(6)}</div>`;
    const list = filteredMarkets();
    if (!list.length) return S.markets.length ? `<div class="empty">${t("noMatch")}</div>` : `<div class="empty"><b>${t("noMarkets")}</b>${t("noMarketsSub")}<br><a class="btn primary" href="#/create">${t("createMarket")}</a></div>`;
    return `<div class="grid">${list.map(marketCard).join("")}</div>`;
  }
  function pageMarkets() {
    const u = S.ui;
    const present = new Set(S.markets.map((m) => m.category).filter(Boolean));
    const cats = [...new Set([...(CFG.categories || []), ...present])].filter((c) => present.has(c) || (CFG.categories || []).includes(c));
    const chip = (v, label) => `<button class="chip" data-act="cat" data-cat="${esc(v)}" aria-pressed="${u.cat === v}">${esc(label)}</button>`;
    const opt = (v, l, cur) => `<option value="${v}"${cur === v ? " selected" : ""}>${l}</option>`;
    return `
      <div class="wrap">${banner()}
        <div class="page-head"><div><h1 class="title">${t("marketsTitle")}</h1><p class="sub">${t("marketsSub")}</p></div><a class="btn primary" href="#/create">${t("createMarket")}</a></div>
        <div class="filters">
          ${chip("all", t("all"))}${cats.map((c) => chip(c, c)).join("")}
          <input class="search" id="q" data-in="q" type="search" placeholder="${t("search")}" value="${esc(u.q)}" autocomplete="off">
          <select class="chip" data-in="state" aria-label="${t("status")}">${opt("open", t("fOpen"), u.state)}${opt("resolved", t("fResolved"), u.state)}${opt("all", t("fAll"), u.state)}</select>
          <select class="chip" data-in="sort" aria-label="Sort">${opt("volume", t("sVolume"), u.sort)}${opt("new", t("sNew"), u.sort)}${opt("ending", t("sEnding"), u.sort)}${opt("liquidity", t("sLiquidity"), u.sort)}</select>
        </div>
        <div id="grid">${gridHtml()}</div>
      </div>${footer()}`;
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
        if (q.shares === 0n) { label = t("tooSmall"); disabled = true; }
        else if (S.account && amt > S.eth) { label = t("insufficient"); disabled = true; }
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
        ? ["0.01", "0.05", "0.1", "0.5"].map((v) => `<button data-act="amt" data-v="${v}">${v.replace(".", lang === "fr" ? "," : ".")}</button>`).join("")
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
    if (!S.loaded) return `<div class="wrap"><div class="skel" style="height:420px;margin-top:24px"></div></div>`;
    const m = marketById(id);
    if (!m) return `<div class="wrap"><a class="back" href="#/markets">${I.back}${t("back")}</a><div class="empty"><b>${t("notFound")}</b></div></div>`;
    const trades = S.trades[id] || [];
    const st = statusOf(m);
    const rows = trades.slice(-30).reverse().map((x) => `
      <tr><td><a class="lnk" ${CHAIN.explorer && !DEMO ? `href="${esc(addrUrl(x.trader))}" target="_blank" rel="noopener"` : ""}>${short(x.trader)}</a></td>
      <td><span class="tag ${x.isYes ? "yes" : "no"}">${x.isBuy ? t("bought") : t("sold")} ${x.isYes ? t("yes") : t("no")}</span></td>
      <td class="r num">${fmtShares(x.shares)}</td><td class="r num">${fmtEth(x.eth, 4)} ETH</td><td class="r num">${pct(x.priceYes)}</td><td class="dim">${esc(ago(x.time))}</td></tr>`).join("");
    return `
      <div class="wrap">${banner()}
        <a class="back" href="#/markets">${I.back}${t("back")}</a>
        <div class="mp">
          <div>
            <div class="mp-head">${thumb(m)}<div><h1>${esc(m.question)}</h1>
              <div class="mp-tags">${m.category ? `<span class="tag">${esc(m.category)}</span>` : ""}${statusTag(m)}<span>${t("by")} ${short(m.creator)}</span><span>·</span><span>${st === "open" ? t("closes") : t("ended")} ${fmtDate(m.closeTime)}</span></div></div></div>
            <div class="card pad">
              <div class="chance"><b class="num up">${pct(m.priceYes)}</b><span>${t("chance")} · ${t("yes")}</span></div>
              ${chartSvg(m, trades)}
              <dl class="stats">
                <div><dt>${t("volume")}</dt><dd class="num">${fmtEth(m.volume, 3)} ETH</dd></div>
                <div><dt>${t("liquidity")}</dt><dd class="num">${fmtEth(m.liquidity, 3)} ETH</dd></div>
                <div><dt>${t("trades")}</dt><dd class="num">${m.tradeCount}</dd></div>
                <div><dt>${t("fee")}</dt><dd class="num">${m.feeBps / 100}%</dd></div>
              </dl>
            </div>
            <div class="section"><h2 class="h">${t("rules")}</h2><p class="rules">${m.description ? esc(m.description) : t("noRules")}</p></div>
            <div class="section"><h2 class="h">${t("activity")}</h2>
              ${rows ? `<div class="scroll-x"><table class="tb"><thead><tr><th>${t("trader")}</th><th>${t("action")}</th><th class="r">${t("shares")}</th><th class="r">${t("amount")}</th><th class="r">${t("price")}</th><th>${t("when")}</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="soft">${t("noActivity")}</p>`}
            </div>
          </div>
          ${tradePanel(m)}
        </div>
      </div>${footer()}`;
  }

  function pageCreate() {
    const f = S.form, min = fmtEth(S.info.minLiquidity, 4);
    if (!f.t) { const d = new Date(Date.now() + 30 * 86400e3); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); f.t = d.toISOString().slice(0, 16); }
    if (!f.l) f.l = "0.05";
    const cats = CFG.categories || [];
    return `
      <div class="wrap">${banner()}
        <div class="page-head"><div><h1 class="title">${t("createTitle")}</h1><p class="sub">${t("createSub", { fee: String(S.info.creatorFeeBps / 100) })}</p></div></div>
        <form class="form" id="createForm" novalidate>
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
          <p class="hint" style="margin-top:-8px">${t("lNote")}</p>
          ${f.err ? `<p class="err" style="text-align:left;margin:0">${esc(f.err)}</p>` : ""}
          <div>${S.account
            ? `<button class="btn primary" type="submit" ${S.busy ? "disabled" : ""}>${S.busy === "create" ? '<span class="spin"></span>' : ""}${t("submitCreate")}</button>`
            : `<button class="btn primary" type="button" data-act="connect">${t("connectWallet")}</button>`}</div>
        </form>
      </div>${footer()}`;
  }

  function pagePortfolio() {
    if (!S.account) return `<div class="wrap">${banner()}<div class="page-head"><h1 class="title">${t("pfTitle")}</h1></div><div class="empty"><b>${t("pfConnect")}</b><button class="btn primary" data-act="connect">${t("connectWallet")}</button></div></div>${footer()}`;
    let total = 0n, claimTotal = 0n;
    const rows = [];
    const ids = new Set([...S.positions.keys()]);
    for (const m of S.markets) if (same(m.creator, S.account) && m.outcome !== 0 && !m.liquidityClaimed) ids.add(m.id);
    for (const id of [...ids].sort((a, b) => b - a)) {
      const m = marketById(id); if (!m) continue;
      const pos = S.positions.get(id) || { yes: 0n, no: 0n };
      const val = positionValue(m, pos), owed = claimableOf(m, pos, S.account);
      if (m.outcome === 0) total += val;
      claimTotal += owed;
      const sides = [pos.yes > 0n ? `<span class="tag yes">${t("yes")}</span> <span class="num">${fmtShares(pos.yes)}</span>` : "", pos.no > 0n ? `<span class="tag no">${t("no")}</span> <span class="num">${fmtShares(pos.no)}</span>` : ""].filter(Boolean).join(" &nbsp; ") || `<span class="tag">${t("liquidity")}</span>`;
      const stt = m.outcome === 0 ? (statusOf(m) === "open" ? `<span class="tag">${t("open")}</span>` : statusTag(m)) : owed > 0n ? `<button class="btn primary sm" data-act="claim" data-id="${id}" ${S.busy ? "disabled" : ""}>${t("toClaim")}</button>` : statusTag(m);
      rows.push(`<tr><td><a class="lnk" href="#/market/${id}">${esc(m.question)}</a></td><td>${sides}</td><td class="r num">${fmtEth(m.outcome === 0 ? val : owed, 4)} ETH</td><td>${stt}</td></tr>`);
    }
    const mine = S.markets.filter((m) => same(m.creator, S.account)).reverse();
    const mineRows = mine.map((m) => `<tr><td><a class="lnk" href="#/market/${m.id}">${esc(m.question)}</a></td><td class="r num">${pct(m.priceYes)}</td><td class="r num">${fmtEth(m.volume, 3)} ETH</td><td>${statusTag(m) || `<span class="tag">${t("open")}</span>`}</td></tr>`).join("");
    let admin = "";
    if (isOwner()) {
      const waiting = S.markets.filter((m) => statusOf(m) === "closed");
      admin = `<div class="section"><h2 class="h">${t("adminPanel")}</h2>
        <div class="kpis"><dl class="card kpi" style="margin:0"><dt>${t("protoFees")}</dt><dd class="num">${fmtEth(S.info.protocolFees, 5)} ETH</dd><button class="btn sm" data-act="wproto" ${S.info.protocolFees === 0n || S.busy ? "disabled" : ""}>${t("withdraw")}</button></dl></div>
        <h2 class="h">${t("toResolve")}</h2>
        ${waiting.length ? `<table class="tb"><tbody>${waiting.map((m) => `<tr><td><a class="lnk" href="#/market/${m.id}">${esc(m.question)}</a></td><td class="dim">${t("ended")} ${fmtDate(m.closeTime)}</td><td><a class="btn sm" href="#/market/${m.id}">${t("view")}</a></td></tr>`).join("")}</tbody></table>` : `<p class="soft">${t("nothingToResolve")}</p>`}</div>`;
    }
    return `
      <div class="wrap">${banner()}
        <div class="page-head"><h1 class="title">${t("pfTitle")}</h1></div>
        <div class="kpis">
          <dl class="card kpi" style="margin:0"><dt>${t("kValue")}</dt><dd class="num">${fmtEth(total, 4)} ETH</dd></dl>
          <dl class="card kpi" style="margin:0"><dt>${t("kClaim")}</dt><dd class="num ${claimTotal > 0n ? "up" : ""}">${fmtEth(claimTotal, 4)} ETH</dd></dl>
          <dl class="card kpi" style="margin:0"><dt>${t("kFees")}</dt><dd class="num">${fmtEth(S.creatorFees, 5)} ETH</dd><button class="btn sm" data-act="wcreator" ${S.creatorFees === 0n || S.busy ? "disabled" : ""}>${t("withdraw")}</button></dl>
        </div>
        <div class="section"><h2 class="h">${t("positions")}</h2>
          ${rows.length ? `<div class="scroll-x"><table class="tb"><thead><tr><th>${t("market")}</th><th>${t("side")}</th><th class="r">${t("value")}</th><th>${t("status")}</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>` : `<div class="empty">${t("noPositions")}<br><a class="btn primary" href="#/markets">${t("explore")}</a></div>`}</div>
        <div class="section"><h2 class="h">${t("myMarkets")}</h2>
          ${mineRows ? `<div class="scroll-x"><table class="tb"><thead><tr><th>${t("market")}</th><th class="r">${t("yes")}</th><th class="r">${t("volume")}</th><th>${t("status")}</th></tr></thead><tbody>${mineRows}</tbody></table></div>` : `<p class="soft">${t("noMyMarkets")}</p>`}</div>
        ${admin}
      </div>${footer()}`;
  }

  function pageDeploy() {
    const d = S.dep, net = esc(CHAIN.name);
    const done1 = !!d.account, done3 = !!d.address;
    return `
      <div class="wrap">
        <div class="page-head"><div><h1 class="title">${t("deployTitle")}</h1><p class="sub">${t("deploySub", { net })}</p></div></div>
        <ol class="steps" style="max-width:680px">
          <li class="card ${done1 ? "done" : ""}"><b>${t("d1")}</b><p>${t("d1p")}</p>
            ${done1 ? `<span class="tag yes">${t("connectedAs", { a: short(d.account) })}</span> <span class="tag">${t("bal", { b: d.bal == null ? "…" : fmtEth(d.bal, 4) })}</span>` : `<button class="btn primary sm" data-act="dconnect">${t("connectWallet")}</button>`}</li>
          <li class="card ${done1 && d.bal > 0n ? "done" : ""}"><b>${t("d2")}</b><p>${CHAIN.faucet ? t("d2p", { net }) : t("d2main", { net })}</p>
            ${CHAIN.faucet ? `<a class="btn sm" href="${esc(CHAIN.faucet)}" target="_blank" rel="noopener">${t("faucet")} ↗</a>` : ""}</li>
          <li class="card ${done3 ? "done" : ""}"><b>${done3 ? t("dDone") : t("d3")}</b>
            ${done3
              ? `<p>${t("dDoneP", { id: String(CHAIN_ID) })}</p><code class="addr">${esc(d.address)}</code><button class="btn primary sm" data-act="reload">${t("openSite")}</button> <button class="btn sm" data-act="dforget">${t("backDemo")}</button>`
              : `<p>${t("d3p")}</p><button class="btn primary sm" data-act="deploy" ${!done1 || d.busy ? "disabled" : ""}>${d.busy ? `<span class="spin"></span>${t("deploying")}` : t("deployBtn", { net })}</button>`}
            ${d.err ? `<p class="err" style="text-align:left">${esc(d.err)}</p>` : ""}</li>
        </ol>
        ${done3 ? "" : `<div class="section" style="max-width:680px"><div class="fld"><label for="manual">${t("haveAddr")}</label>
          <div style="display:flex;gap:8px"><input class="field" id="manual" data-in="manual" placeholder="0x…" value="${esc(d.manual)}"><button class="btn" data-act="duse">${t("useAddr")}</button></div></div></div>`}
      </div>${footer()}`;
  }

  // ═════════════════════════════ render ═════════════════════════════
  function render() {
    const r = route();
    const ae = document.activeElement;
    const keep = ae && ae.id && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA") ? { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd } : null;
    document.documentElement.lang = lang;
    renderBar(r);
    const html = r.name === "home" ? pageHome() : r.name === "markets" ? pageMarkets() : r.name === "market" ? pageMarket(r.id) : r.name === "create" ? pageCreate() : r.name === "portfolio" ? pagePortfolio() : pageDeploy();
    $("#app").innerHTML = html;
    if (keep) {
      const el = document.getElementById(keep.id);
      if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(keep.s, keep.e); } catch {} }
    }
  }
  let lastRoute = "";
  async function onRoute() {
    const r = route(), key = JSON.stringify(r);
    if (key !== lastRoute) {
      lastRoute = key;
      S.ui.err = ""; S.ui.confirm = null;
      if (r.name === "market" && S.ui._for !== r.id) { S.ui.amount = ""; S.ui.tab = "buy"; S.ui._for = r.id; }
      window.scrollTo(0, 0);
    }
    render();
    if (r.name === "market" && S.loaded) {
      const m = marketById(r.id);
      if (m) { try { S.trades[m.id] = await api.loadTrades(m.id, m.tradeCount); } catch {} render(); }
    }
  }

  // ═════════════════════════════ events ═════════════════════════════
  const actions = {
    connect, disconnect,
    lang() { lang = lang === "fr" ? "en" : "fr"; LS.set("grillzv.lang", lang); render(); },
    theme() { const d = document.documentElement.classList.toggle("dark"); LS.set("grillzv.theme", d ? "dark" : "light"); },
    cat(el) { S.ui.cat = el.dataset.cat; if (route().name === "markets") render(); },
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
          return api.send("buy", [m.id, isYes, (q.shares * (10000n - SLIPPAGE_BPS)) / 10000n], amt);
        }
        const q = quoteSell(m, isYes, amt);
        return api.send("sell", [m.id, isYes, amt, (q.eth * (10000n - SLIPPAGE_BPS)) / 10000n]);
      }, u.tab === "buy" ? t("okBuy") : t("okSell"));
      if (res) { S.ui.amount = ""; render(); }
    },
    resolve(el) { const o = Number(el.dataset.o); return act("resolve", () => api.send("resolve", [Number(el.dataset.id), o]), t("okResolve")).then(() => { S.ui.confirm = null; render(); }); },
    expire(el) { return act("resolve", () => api.send("resolveExpired", [Number(el.dataset.id)]), t("okResolve")); },
    claim(el) { return act("claim", () => api.send("claim", [Number(el.dataset.id)]), t("okClaim")); },
    wcreator() { return act("w", () => api.send("withdrawCreatorFees", []), t("okWithdraw")); },
    wproto() { return act("w", () => api.send("withdrawProtocolFees", [S.account]), t("okWithdraw")); },
    reload() { location.href = location.pathname + location.search + "#/markets"; location.reload(); },
    // deploy page (always talks to the real wallet)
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
      const d = S.dep; d.err = ""; d.busy = true; render();
      try {
        const signer = await Wallet.signer();
        const c = await new ethers.ContractFactory(ABI, BYTECODE, signer).deploy();
        toast(t("sent"), txUrl(c.deploymentTransaction().hash));
        await c.waitForDeployment();
        d.address = await c.getAddress();
        LS.set("grillzv.contract." + CHAIN_ID, d.address);
      } catch (e) { console.error(e); d.err = errText(e); }
      d.busy = false; render();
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
    const el = ev.target.closest("[data-act]");
    if (!el) return;
    const fn = actions[el.dataset.act];
    if (!fn) return;
    if (el.tagName !== "A") ev.preventDefault();
    Promise.resolve(fn(el)).catch((e) => { console.error(e); toast(errText(e), "", true); });
  });
  document.addEventListener("input", (ev) => {
    const el = ev.target;
    if (el.dataset.in === "amount") {
      S.ui.amount = el.value; S.ui.err = "";
      const m = marketById(route().id), box = $("#sum");
      if (m && box) box.innerHTML = tradeSummary(m);
    } else if (el.dataset.in === "q") {
      S.ui.q = el.value; $("#grid").innerHTML = gridHtml();
    } else if (el.dataset.in === "manual") {
      S.dep.manual = el.value;
    } else if (el.dataset.form) {
      S.form[el.dataset.form] = el.value;
    }
  });
  document.addEventListener("change", (ev) => {
    const el = ev.target;
    if (el.dataset.in === "sort" || el.dataset.in === "state") { S.ui[el.dataset.in] = el.value; $("#grid").innerHTML = gridHtml(); }
  });
  document.addEventListener("submit", async (ev) => {
    if (ev.target.id !== "createForm") return;
    ev.preventDefault();
    const f = S.form, q = f.q.trim(), liq = parseAmount(f.l), close = Math.floor(new Date(f.t).getTime() / 1000);
    const qBytes = new TextEncoder().encode(q).length;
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
  if (!DEMO && window.ethereum && window.ethereum.on) {
    window.ethereum.on("accountsChanged", (a) => { if (!a.length) disconnect(); else if (S.account) { S.account = ethers.getAddress(a[0]); refresh(); } });
    window.ethereum.on("chainChanged", () => refresh());
  }

  // ═════════════════════════════ boot ═════════════════════════════
  (async () => {
    onRoute();
    try { S.account = await api.restore(); } catch {}
    await refresh();
    onRoute();
    setInterval(() => { if (!document.hidden && !S.busy) refresh(); }, DEMO ? 30000 : 15000);
  })();
})();
