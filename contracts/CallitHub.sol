// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface ICallitMarkets {
    function accounts(address)
        external
        view
        returns (uint128 volume, uint32 trades, uint32 marketsCreated, uint128 creatorVolume, uint128 creatorEarned, bool listed);
}

/// @title Callit Hub — usernames, referrals and XP for CallitMarkets
/// @notice Sits next to an already deployed CallitMarkets contract and reads its activity.
///         It holds no funds.
///         - Names: one unique handle per wallet (a–z, 0–9, _; 3 to 16 characters).
///         - Referrals: a wallet can be bound to one referrer, once, forever.
///         - XP and levels: computed from activity on CallitMarkets plus referrals, plus XP granted by the admin.
///         - Admin (owner): grant XP, set a reward boost, change or clear a username, import profiles from an older hub.
contract CallitHub {
    ICallitMarkets public markets;
    address public owner;
    mapping(address => uint256) public bonusXp; // XP granted by the admin
    mapping(address => uint16) public boostPct; // extra reward multiplier in percent (50 = +50%)

    uint32[8] public LEVEL_XP = [0, 100, 300, 700, 1500, 3000, 6000, 12000];

    struct Profile {
        string name;
        address referrer;
        uint32 referrals;
    }

    mapping(address => Profile) private _profiles;
    mapping(bytes32 => address) public nameOwner; // keccak(lowercase name) => wallet
    uint256 public profileCount;

    event NameSet(address indexed account, string name);
    event ReferrerSet(address indexed account, address indexed referrer);
    event BonusXp(address indexed account, uint256 total);
    event Boost(address indexed account, uint16 pct);
    event OwnershipTransferred(address indexed from, address indexed to);

    error BadName();
    error NameTaken();
    error BadParams();
    error NotOwner();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address markets_) {
        if (markets_ == address(0)) revert BadParams();
        markets = ICallitMarkets(markets_);
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    // ───────── admin ─────────
    /// @notice Point the hub at another markets contract (after an upgrade).
    function setMarkets(address markets_) external onlyOwner {
        if (markets_ == address(0)) revert BadParams();
        markets = ICallitMarkets(markets_);
    }

    function transferOwnership(address to) external onlyOwner {
        if (to == address(0)) revert BadParams();
        emit OwnershipTransferred(owner, to);
        owner = to;
    }

    /// @notice Add XP to a wallet (use a negative-free model: setBonusXp to lower it).
    function addXp(address account, uint256 amount) external onlyOwner {
        bonusXp[account] += amount;
        emit BonusXp(account, bonusXp[account]);
    }

    function setBonusXp(address account, uint256 total) external onlyOwner {
        bonusXp[account] = total;
        emit BonusXp(account, total);
    }

    /// @notice Extra reward multiplier, in percent, on top of the rank multiplier (max +1000%).
    function setBoost(address account, uint16 pct) external onlyOwner {
        if (pct > 1000) revert BadParams();
        boostPct[account] = pct;
        emit Boost(account, pct);
    }

    /// @notice Change a wallet's username, or clear it with an empty string.
    function adminSetName(address account, string calldata name) external onlyOwner {
        _assign(account, name);
    }

    /// @notice Copy profiles from an older hub: names (skipped if invalid or taken) and referrers.
    function importProfiles(address[] calldata accounts, string[] calldata names, address[] calldata referrers) external onlyOwner {
        if (accounts.length != names.length || accounts.length != referrers.length) revert BadParams();
        for (uint256 i = 0; i < accounts.length; i++) {
            address a = accounts[i];
            if (bytes(names[i]).length > 0 && bytes(_profiles[a].name).length == 0 && _validName(names[i]) && nameOwner[keccak256(bytes(names[i]))] == address(0)) {
                _assign(a, names[i]);
            }
            _bind(a, referrers[i]);
        }
    }

    /// @notice Set or change your name. Optionally bind a referrer (only the first time one is given).
    function setName(string calldata name, address referrer) external {
        _assign(msg.sender, name);
        _bind(msg.sender, referrer);
    }

    /// @notice Bind a referrer without setting a name.
    function setReferrer(address referrer) external {
        _bind(msg.sender, referrer);
    }

    /// @notice XP = 100 per market opened, 10 per trade, 1 per 0.01 ETH traded,
    ///         2 per 0.01 ETH traded on your markets, 150 per referral.
    function xpOf(address account) public view returns (uint256) {
        (uint128 volume, uint32 trades, uint32 created, uint128 creatorVolume,,) = markets.accounts(account);
        return uint256(created) * 100 + uint256(trades) * 10 + uint256(volume) / 1e16 + (uint256(creatorVolume) / 1e16) * 2
            + uint256(_profiles[account].referrals) * 150 + bonusXp[account];
    }

    function levelOf(address account) public view returns (uint256 level) {
        uint256 xp = xpOf(account);
        level = 1;
        for (uint256 i = 1; i < 8; i++) if (xp >= LEVEL_XP[i]) level = i + 1;
    }

    function profileOf(address account)
        external
        view
        returns (string memory name, address referrer, uint32 referrals, uint256 xp, uint256 level)
    {
        Profile storage p = _profiles[account];
        return (p.name, p.referrer, p.referrals, xpOf(account), levelOf(account));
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

    function levelTable() external view returns (uint32[8] memory) {
        return LEVEL_XP;
    }

    function _assign(address account, string calldata name) private {
        Profile storage p = _profiles[account];
        if (bytes(name).length == 0) {
            if (bytes(p.name).length == 0) return;
            delete nameOwner[keccak256(bytes(p.name))];
            p.name = "";
            profileCount -= 1;
            emit NameSet(account, "");
            return;
        }
        bytes32 key = _checkName(name);
        address cur = nameOwner[key];
        if (cur != address(0) && cur != account) revert NameTaken();
        if (bytes(p.name).length > 0) delete nameOwner[keccak256(bytes(p.name))];
        else profileCount += 1;
        nameOwner[key] = account;
        p.name = name;
        emit NameSet(account, name);
    }

    function _validName(string calldata name) private pure returns (bool) {
        bytes memory b = bytes(name);
        if (b.length < 3 || b.length > 16) return false;
        for (uint256 i = 0; i < b.length; i++) {
            bytes1 c = b[i];
            if (!((c >= 0x61 && c <= 0x7a) || (c >= 0x30 && c <= 0x39) || c == 0x5f)) return false;
        }
        return true;
    }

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
}
