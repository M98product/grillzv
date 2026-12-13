// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Callit — binary prediction markets settled in ETH
/// @notice Anyone can open a YES/NO market by seeding it with ETH. Prices are set by a
///         constant-product market maker over the two outcome shares. Every share is backed
///         1:1 by ETH held in this contract: a winning share redeems for exactly 1 wei of ETH
///         per wei of share. The contract owner (admin) declares the result.
/// @dev    Accounting invariant, per market:  collateral == total YES supply == total NO supply
///         (users' balances + the pool's reserves). Shares are only ever minted or burned as
///         complete YES+NO sets against ETH, so the invariant holds by construction.
contract CallitMarkets {
    // ───────────────────────────── types ─────────────────────────────

    uint8 public constant UNRESOLVED = 0;
    uint8 public constant YES = 1;
    uint8 public constant NO = 2;
    uint8 public constant INVALID = 3; // cancelled: every share redeems for 0.5

    struct Market {
        address creator;
        uint40 createdAt;
        uint40 closeTime;
        uint8 outcome;
        bool liquidityClaimed;
        uint16 creatorFeeBps;
        uint16 protocolFeeBps;
        uint128 poolYes; // YES shares held by the market maker
        uint128 poolNo; // NO shares held by the market maker
        uint128 collateral; // ETH backing every outstanding share
        uint128 volume; // cumulative ETH traded
        uint128 liquidity; // ETH seeded by the creator
        uint40 resolvedAt;
        uint40 lastTradeAt;
        uint32 traders; // distinct addresses that traded this market
        string question;
        string description;
        string category;
        string imageURI;
    }

    /// @notice A short public note a buyer attaches to a purchase: an opinion with a stake behind it.
    struct Take {
        address author;
        uint40 time;
        bool isYes;
        uint96 eth; // what the author staked alongside the take
        string text;
    }

    struct Account {
        uint128 volume; // ETH traded
        uint32 trades;
        uint32 marketsCreated;
        uint128 creatorVolume; // ETH traded on markets this account created
        uint128 creatorEarned; // lifetime creator fees
        bool listed;
    }

    struct FeedItem {
        uint256 marketId;
        Trade trade;
    }

    struct Trade {
        address trader;
        uint40 time;
        bool isYes;
        bool isBuy;
        uint96 eth; // ETH paid (buy) or received before fees (sell)
        uint96 shares;
        uint64 priceYes; // YES price after the trade, 1e18 = 100%
    }

    struct MarketView {
        uint256 id;
        address creator;
        uint40 createdAt;
        uint40 closeTime;
        uint40 resolvedAt;
        uint8 outcome;
        bool liquidityClaimed;
        uint16 feeBps;
        uint128 poolYes;
        uint128 poolNo;
        uint128 collateral;
        uint128 volume;
        uint128 liquidity;
        uint256 priceYes;
        uint256 tradeCount;
        uint256 takeCount;
        uint40 lastTradeAt;
        uint32 traders;
        string question;
        string description;
        string category;
        string imageURI;
    }

    // ───────────────────────────── storage ─────────────────────────────

    address public owner;
    address public pendingOwner;

    uint16 public creatorFeeBps = 100; // 1% of each trade to the market creator
    uint16 public protocolFeeBps = 100; // 1% of each trade to the protocol
    uint16 public constant MAX_FEE_BPS = 500; // hard cap per side
    uint256 public minLiquidity = 0.001 ether;
    uint256 public constant RESOLUTION_GRACE = 30 days;

    Market[] private _markets;
    mapping(uint256 => Trade[]) private _trades;
    mapping(uint256 => mapping(address => uint256)) public yesBalance;
    mapping(uint256 => mapping(address => uint256)) public noBalance;

    mapping(address => uint256) public creatorFees;
    uint256 public protocolFees;
    address public rewardsVault; // receives a share of the protocol fee on every trade (XP rewards)
    uint16 public rewardsShareBps = 2000; // 20% of the protocol fee
    uint256 public rewardsPaid;
    uint256 public totalVolume;

    mapping(uint256 => Take[]) private _takes;
    mapping(uint256 => mapping(address => bool)) private _hasTraded;
    mapping(address => Account) public accounts;
    address[] private _accountList;
    uint64[] private _feed; // every trade, in order: (marketId << 32) | tradeIndex
    uint256 public constant MAX_TAKE_BYTES = 140;

    uint256 private _lock = 1;

    // ───────────────────────────── events ─────────────────────────────

    event MarketCreated(uint256 indexed id, address indexed creator, string question, uint40 closeTime, uint256 liquidity);
    event Traded(
        uint256 indexed id,
        address indexed trader,
        bool isYes,
        bool isBuy,
        uint256 eth,
        uint256 shares,
        uint256 fee,
        uint256 priceYes
    );
    event TakePosted(uint256 indexed id, address indexed author, bool isYes, uint256 eth, string text);
    event MarketResolved(uint256 indexed id, uint8 outcome, address indexed by);
    event Claimed(uint256 indexed id, address indexed account, uint256 amount);
    event CreatorFeesWithdrawn(address indexed creator, uint256 amount);
    event ProtocolFeesWithdrawn(address indexed to, uint256 amount);
    event FeesUpdated(uint16 creatorFeeBps, uint16 protocolFeeBps);
    event RewardsSet(address indexed vault, uint16 shareBps);
    event MinLiquidityUpdated(uint256 minLiquidity);
    event OwnershipTransferStarted(address indexed from, address indexed to);
    event OwnershipTransferred(address indexed from, address indexed to);

    // ───────────────────────────── errors ─────────────────────────────

    error NotOwner();
    error Reentrancy();
    error NoSuchMarket();
    error MarketClosed();
    error MarketNotResolved();
    error AlreadyResolved();
    error BadOutcome();
    error BadParams();
    error Slippage();
    error InsufficientShares();
    error NothingToClaim();
    error TooEarly();
    error TransferFailed();

    // ───────────────────────────── modifiers ─────────────────────────────

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrancy();
        _lock = 2;
        _;
        _lock = 1;
    }

    /// @notice Deploys the protocol and, optionally, opens a first set of markets in the same
    ///         transaction (`msg.value` is split evenly between them). Pass empty arrays for none.
    constructor(string[] memory questions, string[] memory descriptions, string[] memory categories, uint40[] memory closeTimes)
        payable
    {
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
        uint256 n = questions.length;
        if (n > 20 || descriptions.length != n || categories.length != n || closeTimes.length != n) revert BadParams();
        if (n == 0) {
            if (msg.value != 0) revert BadParams();
            return;
        }
        uint256 each = msg.value / n;
        if (each * n != msg.value) revert BadParams();
        for (uint256 i = 0; i < n; i++) _create(questions[i], descriptions[i], categories[i], "", closeTimes[i], each);
    }

    // ───────────────────────────── create ─────────────────────────────

    /// @notice Open a market. `msg.value` becomes its liquidity and the price starts at 50%.
    ///         The creator gets the liquidity back (whatever the pool still holds of the
    ///         winning side) after resolution, plus a fee on every trade.
    function createMarket(
        string calldata question,
        string calldata description,
        string calldata category,
        string calldata imageURI,
        uint40 closeTime
    ) external payable nonReentrant returns (uint256 id) {
        id = _create(question, description, category, imageURI, closeTime, msg.value);
    }

    /// @notice Open several markets in one transaction; `msg.value` is split evenly between them.
    function createMarkets(
        string[] calldata questions,
        string[] calldata descriptions,
        string[] calldata categories,
        uint40[] calldata closeTimes
    ) external payable nonReentrant returns (uint256 firstId) {
        uint256 n = questions.length;
        if (n == 0 || n > 20 || descriptions.length != n || categories.length != n || closeTimes.length != n) revert BadParams();
        uint256 each = msg.value / n;
        if (each * n != msg.value) revert BadParams();
        firstId = _markets.length;
        for (uint256 i = 0; i < n; i++) _create(questions[i], descriptions[i], categories[i], "", closeTimes[i], each);
    }

    function _create(
        string memory question,
        string memory description,
        string memory category,
        string memory imageURI,
        uint40 closeTime,
        uint256 value
    ) private returns (uint256 id) {
        uint256 qLen = bytes(question).length;
        if (qLen < 8 || qLen > 200) revert BadParams();
        if (bytes(description).length > 2000) revert BadParams();
        if (bytes(category).length > 32) revert BadParams();
        if (bytes(imageURI).length > 300) revert BadParams();
        if (closeTime <= block.timestamp) revert BadParams();
        if (value < minLiquidity || value > type(uint96).max) revert BadParams();

        id = _markets.length;
        Market storage m = _markets.push();
        m.creator = msg.sender;
        m.createdAt = uint40(block.timestamp);
        m.closeTime = closeTime;
        m.creatorFeeBps = creatorFeeBps;
        m.protocolFeeBps = protocolFeeBps;
        m.poolYes = uint128(value);
        m.poolNo = uint128(value);
        m.collateral = uint128(value);
        m.liquidity = uint128(value);
        m.question = question;
        m.description = description;
        m.category = category;
        m.imageURI = imageURI;
        _account(msg.sender).marketsCreated += 1;

        emit MarketCreated(id, msg.sender, question, closeTime, value);
    }

    // ───────────────────────────── trade ─────────────────────────────

    /// @notice Buy YES or NO shares with the ETH sent. `take` is an optional public note
    ///         (max 140 bytes) stored with the trade; pass "" for none.
    function buy(uint256 id, bool isYes, uint256 minSharesOut, string calldata take)
        external
        payable
        nonReentrant
        returns (uint256 sharesOut)
    {
        Market storage m = _open(id);
        if (msg.value == 0 || msg.value > type(uint96).max) revert BadParams();
        if (bytes(take).length > MAX_TAKE_BYTES) revert BadParams();

        uint256 fee;
        (sharesOut, fee) = _quoteBuy(m, isYes, msg.value);
        if (sharesOut == 0 || sharesOut < minSharesOut) revert Slippage();

        uint256 net = msg.value - fee;
        uint256 py = m.poolYes;
        uint256 pn = m.poolNo;
        // Mint `net` complete sets into the pool, then hand `sharesOut` of one side to the buyer.
        if (isYes) {
            py = py + net - sharesOut;
            pn = pn + net;
            yesBalance[id][msg.sender] += sharesOut;
        } else {
            pn = pn + net - sharesOut;
            py = py + net;
            noBalance[id][msg.sender] += sharesOut;
        }
        m.poolYes = uint128(py);
        m.poolNo = uint128(pn);
        m.collateral += uint128(net);
        _afterTrade(id, m, isYes, true, msg.value, sharesOut, fee);
        if (bytes(take).length > 0) {
            _takes[id].push(Take({author: msg.sender, time: uint40(block.timestamp), isYes: isYes, eth: uint96(msg.value), text: take}));
            emit TakePosted(id, msg.sender, isYes, msg.value, take);
        }
    }

    /// @notice Sell YES or NO shares back to the market maker for ETH.
    function sell(uint256 id, bool isYes, uint256 sharesIn, uint256 minEthOut) external nonReentrant returns (uint256 ethOut) {
        Market storage m = _open(id);
        if (sharesIn == 0 || sharesIn > type(uint96).max) revert BadParams();
        if (isYes) {
            if (yesBalance[id][msg.sender] < sharesIn) revert InsufficientShares();
            yesBalance[id][msg.sender] -= sharesIn;
        } else {
            if (noBalance[id][msg.sender] < sharesIn) revert InsufficientShares();
            noBalance[id][msg.sender] -= sharesIn;
        }

        uint256 fee;
        uint256 gross;
        (ethOut, fee) = _quoteSell(m, isYes, sharesIn);
        gross = ethOut + fee;
        if (ethOut == 0 || ethOut < minEthOut) revert Slippage();

        uint256 py = m.poolYes;
        uint256 pn = m.poolNo;
        uint256 k = py * pn;
        // The pool takes the shares, then burns `gross` complete sets to release ETH.
        if (isYes) {
            py = py + sharesIn - gross;
            pn = pn - gross;
        } else {
            pn = pn + sharesIn - gross;
            py = py - gross;
        }
        assert(py * pn >= k); // the market maker never loses on rounding
        m.poolYes = uint128(py);
        m.poolNo = uint128(pn);
        m.collateral -= uint128(gross);
        _afterTrade(id, m, isYes, false, gross, sharesIn, fee);

        _send(msg.sender, ethOut);
    }

    // ───────────────────────────── resolve & claim ─────────────────────────────

    /// @notice Admin declares the result: YES (1), NO (2) or INVALID (3, refunds 0.5 per share).
    function resolve(uint256 id, uint8 outcome) external onlyOwner {
        Market storage m = _get(id);
        if (m.outcome != UNRESOLVED) revert AlreadyResolved();
        if (outcome != YES && outcome != NO && outcome != INVALID) revert BadOutcome();
        m.outcome = outcome;
        m.resolvedAt = uint40(block.timestamp);
        emit MarketResolved(id, outcome, msg.sender);
    }

    /// @notice Safety valve: if the admin has not resolved a market 30 days after it closed,
    ///         anyone can cancel it so funds are never stuck.
    function resolveExpired(uint256 id) external {
        Market storage m = _get(id);
        if (m.outcome != UNRESOLVED) revert AlreadyResolved();
        if (block.timestamp < uint256(m.closeTime) + RESOLUTION_GRACE) revert TooEarly();
        m.outcome = INVALID;
        m.resolvedAt = uint40(block.timestamp);
        emit MarketResolved(id, INVALID, msg.sender);
    }

    /// @notice Redeem winnings. For the market creator this also returns the remaining liquidity.
    function claim(uint256 id) external nonReentrant returns (uint256 amount) {
        Market storage m = _get(id);
        uint8 o = m.outcome;
        if (o == UNRESOLVED) revert MarketNotResolved();

        uint256 y = yesBalance[id][msg.sender];
        uint256 n = noBalance[id][msg.sender];
        if (msg.sender == m.creator && !m.liquidityClaimed) {
            m.liquidityClaimed = true;
            y += m.poolYes;
            n += m.poolNo;
            m.poolYes = 0;
            m.poolNo = 0;
        }
        yesBalance[id][msg.sender] = 0;
        noBalance[id][msg.sender] = 0;

        amount = o == YES ? y : o == NO ? n : (y + n) / 2;
        if (amount == 0) revert NothingToClaim();
        m.collateral -= uint128(amount);
        emit Claimed(id, msg.sender, amount);
        _send(msg.sender, amount);
    }

    // ───────────────────────────── fees ─────────────────────────────

    function withdrawCreatorFees() external nonReentrant returns (uint256 amount) {
        amount = creatorFees[msg.sender];
        if (amount == 0) revert NothingToClaim();
        creatorFees[msg.sender] = 0;
        emit CreatorFeesWithdrawn(msg.sender, amount);
        _send(msg.sender, amount);
    }

    function withdrawProtocolFees(address to) external onlyOwner nonReentrant returns (uint256 amount) {
        amount = protocolFees;
        if (amount == 0 || to == address(0)) revert NothingToClaim();
        protocolFees = 0;
        emit ProtocolFeesWithdrawn(to, amount);
        _send(to, amount);
    }

    // ───────────────────────────── admin ─────────────────────────────

    /// @notice Applies to markets created afterwards; existing markets keep their fees.
    /// @notice Where the rewards share of the protocol fee goes, and how big it is (0 to 100% of the protocol fee).
    function setRewards(address vault, uint16 shareBps) external onlyOwner {
        if (shareBps > 10_000) revert BadParams();
        rewardsVault = vault;
        rewardsShareBps = shareBps;
        emit RewardsSet(vault, shareBps);
    }

    function setFees(uint16 creatorBps, uint16 protocolBps) external onlyOwner {
        if (creatorBps > MAX_FEE_BPS || protocolBps > MAX_FEE_BPS) revert BadParams();
        creatorFeeBps = creatorBps;
        protocolFeeBps = protocolBps;
        emit FeesUpdated(creatorBps, protocolBps);
    }

    function setMinLiquidity(uint256 value) external onlyOwner {
        if (value == 0) revert BadParams();
        minLiquidity = value;
        emit MinLiquidityUpdated(value);
    }

    function transferOwnership(address to) external onlyOwner {
        pendingOwner = to;
        emit OwnershipTransferStarted(owner, to);
    }

    function acceptOwnership() external {
        if (msg.sender != pendingOwner) revert NotOwner();
        emit OwnershipTransferred(owner, msg.sender);
        owner = msg.sender;
        pendingOwner = address(0);
    }

    // ───────────────────────────── views ─────────────────────────────

    function marketCount() external view returns (uint256) {
        return _markets.length;
    }

    function getMarket(uint256 id) public view returns (MarketView memory v) {
        Market storage m = _get(id);
        v.id = id;
        v.creator = m.creator;
        v.createdAt = m.createdAt;
        v.closeTime = m.closeTime;
        v.resolvedAt = m.resolvedAt;
        v.outcome = m.outcome;
        v.liquidityClaimed = m.liquidityClaimed;
        v.feeBps = m.creatorFeeBps + m.protocolFeeBps;
        v.poolYes = m.poolYes;
        v.poolNo = m.poolNo;
        v.collateral = m.collateral;
        v.volume = m.volume;
        v.liquidity = m.liquidity;
        v.priceYes = _priceYes(m);
        v.tradeCount = _trades[id].length;
        v.takeCount = _takes[id].length;
        v.lastTradeAt = m.lastTradeAt;
        v.traders = m.traders;
        v.question = m.question;
        v.description = m.description;
        v.category = m.category;
        v.imageURI = m.imageURI;
    }

    /// @notice Page through markets, oldest first.
    function getMarkets(uint256 offset, uint256 limit) external view returns (MarketView[] memory out) {
        uint256 total = _markets.length;
        if (offset >= total) return new MarketView[](0);
        uint256 end = offset + limit > total ? total : offset + limit;
        out = new MarketView[](end - offset);
        for (uint256 i = offset; i < end; i++) out[i - offset] = getMarket(i);
    }

    function tradeCount(uint256 id) external view returns (uint256) {
        return _trades[id].length;
    }

    /// @notice Page through a market's trades, oldest first.
    function getTrades(uint256 id, uint256 offset, uint256 limit) external view returns (Trade[] memory out) {
        Trade[] storage t = _trades[id];
        uint256 total = t.length;
        if (offset >= total) return new Trade[](0);
        uint256 end = offset + limit > total ? total : offset + limit;
        out = new Trade[](end - offset);
        for (uint256 i = offset; i < end; i++) out[i - offset] = t[i];
    }

    function takeCount(uint256 id) external view returns (uint256) {
        return _takes[id].length;
    }

    /// @notice Page through a market's takes, oldest first.
    function getTakes(uint256 id, uint256 offset, uint256 limit) external view returns (Take[] memory out) {
        Take[] storage t = _takes[id];
        uint256 total = t.length;
        if (offset >= total) return new Take[](0);
        uint256 end = offset + limit > total ? total : offset + limit;
        out = new Take[](end - offset);
        for (uint256 i = offset; i < end; i++) out[i - offset] = t[i];
    }

    function totalTrades() public view returns (uint256) {
        return _feed.length;
    }

    /// @notice The latest trades across every market, newest first.
    function getRecentTrades(uint256 limit) external view returns (FeedItem[] memory out) {
        uint256 total = _feed.length;
        uint256 n = limit > total ? total : limit;
        out = new FeedItem[](n);
        for (uint256 i = 0; i < n; i++) {
            uint64 ref = _feed[total - 1 - i];
            uint256 marketId = ref >> 32;
            out[i] = FeedItem({marketId: marketId, trade: _trades[marketId][uint32(ref)]});
        }
    }

    function accountCount() public view returns (uint256) {
        return _accountList.length;
    }

    /// @notice Page through every account that traded or created a market (for leaderboards).
    function getAccounts(uint256 offset, uint256 limit) external view returns (address[] memory addrs, Account[] memory data) {
        uint256 total = _accountList.length;
        if (offset >= total) return (new address[](0), new Account[](0));
        uint256 end = offset + limit > total ? total : offset + limit;
        addrs = new address[](end - offset);
        data = new Account[](end - offset);
        for (uint256 i = offset; i < end; i++) {
            addrs[i - offset] = _accountList[i];
            data[i - offset] = accounts[_accountList[i]];
        }
    }

    /// @notice Everything the site needs about the protocol in one call.
    function summary()
        external
        view
        returns (
            address owner_,
            uint256 minLiquidity_,
            uint16 creatorFeeBps_,
            uint16 protocolFeeBps_,
            uint256 protocolFees_,
            uint256 totalVolume_,
            uint256 totalTrades_,
            uint256 marketCount_,
            uint256 accountCount_
        )
    {
        return (owner, minLiquidity, creatorFeeBps, protocolFeeBps, protocolFees, totalVolume, _feed.length, _markets.length, _accountList.length);
    }

    /// @notice YES and NO balances of `account` for markets [offset, offset+limit).
    function positionsOf(address account, uint256 offset, uint256 limit)
        external
        view
        returns (uint256[] memory yes, uint256[] memory no)
    {
        uint256 total = _markets.length;
        if (offset >= total) return (new uint256[](0), new uint256[](0));
        uint256 end = offset + limit > total ? total : offset + limit;
        yes = new uint256[](end - offset);
        no = new uint256[](end - offset);
        for (uint256 i = offset; i < end; i++) {
            yes[i - offset] = yesBalance[i][account];
            no[i - offset] = noBalance[i][account];
        }
    }

    /// @notice What `account` would receive from `claim` right now (0 while unresolved).
    function claimable(uint256 id, address account) external view returns (uint256) {
        Market storage m = _get(id);
        uint8 o = m.outcome;
        if (o == UNRESOLVED) return 0;
        uint256 y = yesBalance[id][account];
        uint256 n = noBalance[id][account];
        if (account == m.creator && !m.liquidityClaimed) {
            y += m.poolYes;
            n += m.poolNo;
        }
        return o == YES ? y : o == NO ? n : (y + n) / 2;
    }

    function quoteBuy(uint256 id, bool isYes, uint256 ethIn) external view returns (uint256 sharesOut, uint256 fee) {
        return _quoteBuy(_get(id), isYes, ethIn);
    }

    function quoteSell(uint256 id, bool isYes, uint256 sharesIn) external view returns (uint256 ethOut, uint256 fee) {
        return _quoteSell(_get(id), isYes, sharesIn);
    }

    // ───────────────────────────── internals ─────────────────────────────

    function _get(uint256 id) private view returns (Market storage m) {
        if (id >= _markets.length) revert NoSuchMarket();
        m = _markets[id];
    }

    function _open(uint256 id) private view returns (Market storage m) {
        m = _get(id);
        if (m.outcome != UNRESOLVED || block.timestamp >= m.closeTime) revert MarketClosed();
    }

    function _priceYes(Market storage m) private view returns (uint256) {
        uint256 py = m.poolYes;
        uint256 pn = m.poolNo;
        if (py + pn == 0) {
            return m.outcome == YES ? 1e18 : m.outcome == NO ? 0 : 0.5e18;
        }
        return (pn * 1e18) / (py + pn);
    }

    function _quoteBuy(Market storage m, bool isYes, uint256 ethIn) private view returns (uint256 sharesOut, uint256 fee) {
        fee = (ethIn * (uint256(m.creatorFeeBps) + m.protocolFeeBps)) / 10_000;
        uint256 net = ethIn - fee;
        uint256 a = isYes ? m.poolYes : m.poolNo; // side being bought
        uint256 b = isYes ? m.poolNo : m.poolYes; // other side
        if (a == 0 || b == 0) return (0, fee);
        uint256 k = a * b;
        uint256 newB = b + net;
        uint256 newA = (k + newB - 1) / newB; // round up: favours the pool
        sharesOut = a + net - newA;
    }

    function _quoteSell(Market storage m, bool isYes, uint256 sharesIn) private view returns (uint256 ethOut, uint256 fee) {
        uint256 a = isYes ? m.poolYes : m.poolNo; // side being sold
        uint256 b = isYes ? m.poolNo : m.poolYes; // other side
        if (a == 0 || b == 0) return (0, 0);
        // Burn r complete sets so that (a + s - r)(b - r) = a·b  →  r² − (a+b+s)·r + s·b = 0
        uint256 sum = a + b + sharesIn;
        uint256 disc = sum * sum - 4 * sharesIn * b;
        uint256 root = _sqrtUp(disc);
        uint256 gross = root >= sum ? 0 : (sum - root) / 2; // rounded down: favours the pool
        fee = (gross * (uint256(m.creatorFeeBps) + m.protocolFeeBps)) / 10_000;
        ethOut = gross - fee;
    }

    function _afterTrade(uint256 id, Market storage m, bool isYes, bool isBuy, uint256 eth, uint256 shares, uint256 fee)
        private
    {
        uint256 totalBps = uint256(m.creatorFeeBps) + m.protocolFeeBps;
        if (fee > 0 && totalBps > 0) {
            uint256 toCreator = (fee * m.creatorFeeBps) / totalBps;
            creatorFees[m.creator] += toCreator;
            uint256 toProtocol = fee - toCreator;
            uint256 toRewards = rewardsVault == address(0) ? 0 : (toProtocol * rewardsShareBps) / 10_000;
            if (toRewards > 0) {
                // paid straight to the rewards vault; if that ever fails the amount stays with the protocol
                (bool ok,) = payable(rewardsVault).call{value: toRewards, gas: 40_000}("");
                if (ok) rewardsPaid += toRewards;
                else toRewards = 0;
            }
            protocolFees += toProtocol - toRewards;
            _account(m.creator).creatorEarned += uint128(toCreator);
        }
        m.volume += uint128(eth);
        m.lastTradeAt = uint40(block.timestamp);
        totalVolume += eth;
        Account storage acct = _account(msg.sender);
        acct.volume += uint128(eth);
        acct.trades += 1;
        _account(m.creator).creatorVolume += uint128(eth);
        if (!_hasTraded[id][msg.sender]) {
            _hasTraded[id][msg.sender] = true;
            m.traders += 1;
        }
        _feed.push((uint64(id) << 32) | uint64(_trades[id].length));
        uint256 price = _priceYes(m);
        _trades[id].push(
            Trade({
                trader: msg.sender,
                time: uint40(block.timestamp),
                isYes: isYes,
                isBuy: isBuy,
                eth: uint96(eth),
                shares: uint96(shares),
                priceYes: uint64(price)
            })
        );
        emit Traded(id, msg.sender, isYes, isBuy, eth, shares, fee, price);
    }

    function _account(address who) private returns (Account storage a) {
        a = accounts[who];
        if (!a.listed) {
            a.listed = true;
            _accountList.push(who);
        }
    }

    function _send(address to, uint256 amount) private {
        (bool ok,) = payable(to).call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    /// @dev Square root rounded up (Babylonian).
    function _sqrtUp(uint256 x) private pure returns (uint256 r) {
        if (x == 0) return 0;
        r = x;
        uint256 y = (x + 1) / 2;
        while (y < r) {
            r = y;
            y = (x / y + y) / 2;
        }
        if (r * r < x) r += 1;
    }
}
