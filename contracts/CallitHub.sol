// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface ICallitMarkets {
    function marketCount() external view returns (uint256);
    function accounts(address)
        external
        view
        returns (uint128 volume, uint32 trades, uint32 marketsCreated, uint128 creatorVolume, uint128 creatorEarned, bool listed);
}

/// @title Callit Hub — names, referrals, XP and paid placement for CallitMarkets
/// @notice Sits next to an already deployed CallitMarkets contract and reads its activity.
///         - Names: one unique handle per wallet (a–z, 0–9, _; 3 to 16 characters).
///         - Referrals: a wallet can be bound to one referrer, once, forever.
///         - XP: computed from activity on CallitMarkets plus activity here. Higher levels
///           pay less for Callit Paid and earn a bigger cut on their referrals' payments.
///         - Callit Paid: pay to pin a market at the top of the site for `paidDuration`.
contract CallitHub {
    ICallitMarkets public immutable markets;

    address public owner;
    address public pendingOwner;
    uint256 public paidPrice; // wei, before the level discount
    uint40 public paidDuration = 24 hours;

    // level thresholds and perks (index 0 = level 1)
    uint32[8] public LEVEL_XP = [0, 100, 300, 700, 1500, 3000, 6000, 12000];
    uint16[8] public DISCOUNT_BPS = [0, 200, 400, 600, 900, 1200, 1600, 2000];
    uint16[8] public REF_BPS = [1000, 1200, 1400, 1600, 1900, 2200, 2600, 3000];

    struct Profile {
        string name;
        address referrer;
        uint32 referrals;
        uint32 paidBought;
        uint128 refEarned; // lifetime referral earnings
        uint128 refBalance; // withdrawable
    }

    struct Paid {
        uint256 marketId;
        address buyer;
        uint40 time;
        uint40 until;
        uint128 amount;
    }

    mapping(address => Profile) private _profiles;
    mapping(bytes32 => address) public nameOwner; // keccak(lowercase name) => wallet
    mapping(uint256 => uint40) public paidUntil; // marketId => timestamp
    Paid[] private _paid;
    uint256 public revenue; // withdrawable by the owner
    uint256 public totalPaid;

    uint256 private _lock = 1;

    event NameSet(address indexed account, string name);
    event ReferrerSet(address indexed account, address indexed referrer);
    event PaidPlacement(uint256 indexed marketId, address indexed buyer, uint256 amount, uint40 until, address referrer, uint256 referrerCut);
    event ReferralWithdrawn(address indexed account, uint256 amount);
    event RevenueWithdrawn(address indexed to, uint256 amount);
    event PriceUpdated(uint256 price, uint40 duration);
    event OwnershipTransferred(address indexed from, address indexed to);

    error NotOwner();
    error Reentrancy();
    error BadName();
    error NameTaken();
    error BadParams();
    error NoSuchMarket();
    error Underpaid();
    error NothingToWithdraw();
    error TransferFailed();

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

    constructor(address markets_, uint256 price_) {
        if (markets_ == address(0) || price_ == 0) revert BadParams();
        markets = ICallitMarkets(markets_);
        owner = msg.sender;
        paidPrice = price_;
        emit OwnershipTransferred(address(0), msg.sender);
        emit PriceUpdated(price_, paidDuration);
    }

    // ───────────────────────────── profile ─────────────────────────────

    /// @notice Set or change your name. Optionally bind a referrer (only the first time one is given).
    function setName(string calldata name, address referrer) external {
        bytes32 key = _checkName(name);
        address cur = nameOwner[key];
        if (cur != address(0) && cur != msg.sender) revert NameTaken();
        Profile storage p = _profiles[msg.sender];
        if (bytes(p.name).length > 0) delete nameOwner[keccak256(bytes(p.name))];
        nameOwner[key] = msg.sender;
        p.name = name;
        emit NameSet(msg.sender, name);
        _bind(msg.sender, referrer);
    }

    /// @notice Bind a referrer without setting a name.
    function setReferrer(address referrer) external {
        _bind(msg.sender, referrer);
    }

    // ───────────────────────────── Callit Paid ─────────────────────────────

    /// @notice Price `account` pays for Callit Paid right now (level discount applied).
    function priceFor(address account) public view returns (uint256) {
        return (paidPrice * (10_000 - DISCOUNT_BPS[levelOf(account) - 1])) / 10_000;
    }

    /// @notice Pin `marketId` to the top for `paidDuration` (stacks if already pinned).
    ///         Any ETH above the price is refunded.
    function buyPaid(uint256 marketId, address referrer) external payable nonReentrant {
        if (marketId >= markets.marketCount()) revert NoSuchMarket();
        _bind(msg.sender, referrer);
        uint256 price = priceFor(msg.sender);
        if (msg.value < price) revert Underpaid();

        uint40 start = paidUntil[marketId] > block.timestamp ? paidUntil[marketId] : uint40(block.timestamp);
        uint40 until = start + paidDuration;
        paidUntil[marketId] = until;

        Profile storage p = _profiles[msg.sender];
        p.paidBought += 1;
        address ref = p.referrer;
        uint256 cut;
        if (ref != address(0)) {
            cut = (price * REF_BPS[levelOf(ref) - 1]) / 10_000;
            Profile storage r = _profiles[ref];
            r.refEarned += uint128(cut);
            r.refBalance += uint128(cut);
        }
        revenue += price - cut;
        totalPaid += price;
        _paid.push(Paid({marketId: marketId, buyer: msg.sender, time: uint40(block.timestamp), until: until, amount: uint128(price)}));
        emit PaidPlacement(marketId, msg.sender, price, until, ref, cut);

        if (msg.value > price) _send(msg.sender, msg.value - price);
    }

    function withdrawReferral() external nonReentrant {
        Profile storage p = _profiles[msg.sender];
        uint256 amount = p.refBalance;
        if (amount == 0) revert NothingToWithdraw();
        p.refBalance = 0;
        emit ReferralWithdrawn(msg.sender, amount);
        _send(msg.sender, amount);
    }

    // ───────────────────────────── XP ─────────────────────────────

    /// @notice XP = 100 per market opened, 10 per trade, 1 per 0.01 ETH traded,
    ///         2 per 0.01 ETH traded on your markets, 300 per Callit Paid, 150 per referral.
    function xpOf(address account) public view returns (uint256 xp) {
        (uint128 volume, uint32 trades, uint32 created, uint128 creatorVolume,,) = markets.accounts(account);
        Profile storage p = _profiles[account];
        xp = uint256(created) * 100 + uint256(trades) * 10 + uint256(volume) / 1e16 + (uint256(creatorVolume) / 1e16) * 2
            + uint256(p.paidBought) * 300 + uint256(p.referrals) * 150;
    }

    function levelOf(address account) public view returns (uint256 level) {
        uint256 xp = xpOf(account);
        level = 1;
        for (uint256 i = 1; i < 8; i++) if (xp >= LEVEL_XP[i]) level = i + 1;
    }

    // ───────────────────────────── views ─────────────────────────────

    function profileOf(address account)
        external
        view
        returns (
            string memory name,
            address referrer,
            uint32 referrals,
            uint32 paidBought,
            uint256 refEarned,
            uint256 refBalance,
            uint256 xp,
            uint256 level,
            uint256 price
        )
    {
        Profile storage p = _profiles[account];
        return (p.name, p.referrer, p.referrals, p.paidBought, p.refEarned, p.refBalance, xpOf(account), levelOf(account), priceFor(account));
    }

    function nameOf(address account) external view returns (string memory) {
        return _profiles[account].name;
    }

    function addressOf(string calldata name) external view returns (address) {
        return nameOwner[keccak256(bytes(_lower(name)))];
    }

    /// @notice Names for a list of wallets (for leaderboards and activity lists).
    function namesOf(address[] calldata accounts) external view returns (string[] memory out) {
        out = new string[](accounts.length);
        for (uint256 i = 0; i < accounts.length; i++) out[i] = _profiles[accounts[i]].name;
    }

    function paidCount() external view returns (uint256) {
        return _paid.length;
    }

    /// @notice Placements still running, newest first (scans the latest `scan` purchases).
    function activePaid(uint256 scan) external view returns (uint256[] memory ids, uint40[] memory untils) {
        uint256 n = _paid.length;
        uint256 from = n > scan ? n - scan : 0;
        uint256[] memory tmpIds = new uint256[](n - from);
        uint40[] memory tmpUntil = new uint40[](n - from);
        uint256 k;
        for (uint256 i = n; i > from; i--) {
            uint256 id = _paid[i - 1].marketId;
            uint40 u = paidUntil[id];
            if (u <= block.timestamp) continue;
            bool seen;
            for (uint256 j = 0; j < k; j++) if (tmpIds[j] == id) { seen = true; break; }
            if (seen) continue;
            tmpIds[k] = id;
            tmpUntil[k] = u;
            k++;
        }
        ids = new uint256[](k);
        untils = new uint40[](k);
        for (uint256 i = 0; i < k; i++) { ids[i] = tmpIds[i]; untils[i] = tmpUntil[i]; }
    }

    function levelTable() external view returns (uint32[8] memory xp, uint16[8] memory discountBps, uint16[8] memory refBps) {
        return (LEVEL_XP, DISCOUNT_BPS, REF_BPS);
    }

    // ───────────────────────────── admin ─────────────────────────────

    function setPrice(uint256 price, uint40 duration) external onlyOwner {
        if (price == 0 || duration < 1 hours || duration > 30 days) revert BadParams();
        paidPrice = price;
        paidDuration = duration;
        emit PriceUpdated(price, duration);
    }

    function withdrawRevenue(address to) external onlyOwner nonReentrant {
        uint256 amount = revenue;
        if (amount == 0 || to == address(0)) revert NothingToWithdraw();
        revenue = 0;
        emit RevenueWithdrawn(to, amount);
        _send(to, amount);
    }

    function transferOwnership(address to) external onlyOwner {
        pendingOwner = to;
    }

    function acceptOwnership() external {
        if (msg.sender != pendingOwner) revert NotOwner();
        emit OwnershipTransferred(owner, msg.sender);
        owner = msg.sender;
        pendingOwner = address(0);
    }

    // ───────────────────────────── internals ─────────────────────────────

    function _bind(address account, address referrer) private {
        if (referrer == address(0) || referrer == account) return;
        Profile storage p = _profiles[account];
        if (p.referrer != address(0)) return;
        if (_profiles[referrer].referrer == account) return; // no 2-wallet loops
        p.referrer = referrer;
        _profiles[referrer].referrals += 1;
        emit ReferrerSet(account, referrer);
    }

    function _checkName(string calldata name) private pure returns (bytes32) {
        bytes memory b = bytes(name);
        if (b.length < 3 || b.length > 16) revert BadName();
        for (uint256 i = 0; i < b.length; i++) {
            bytes1 c = b[i];
            bool ok = (c >= 0x61 && c <= 0x7a) || (c >= 0x30 && c <= 0x39) || c == 0x5f; // a-z 0-9 _
            if (!ok) revert BadName();
        }
        return keccak256(b);
    }

    function _lower(string calldata s) private pure returns (string memory) {
        bytes memory b = bytes(s);
        for (uint256 i = 0; i < b.length; i++) if (b[i] >= 0x41 && b[i] <= 0x5a) b[i] = bytes1(uint8(b[i]) + 32);
        return string(b);
    }

    function _send(address to, uint256 amount) private {
        (bool ok,) = payable(to).call{value: amount}("");
        if (!ok) revert TransferFailed();
    }
}
