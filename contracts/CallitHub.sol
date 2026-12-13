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
///         - XP and levels: computed from activity on CallitMarkets plus referrals.
contract CallitHub {
    ICallitMarkets public immutable markets;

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

    error BadName();
    error NameTaken();
    error BadParams();

    constructor(address markets_) {
        if (markets_ == address(0)) revert BadParams();
        markets = ICallitMarkets(markets_);
    }

    /// @notice Set or change your name. Optionally bind a referrer (only the first time one is given).
    function setName(string calldata name, address referrer) external {
        bytes32 key = _checkName(name);
        address cur = nameOwner[key];
        if (cur != address(0) && cur != msg.sender) revert NameTaken();
        Profile storage p = _profiles[msg.sender];
        if (bytes(p.name).length > 0) delete nameOwner[keccak256(bytes(p.name))];
        else profileCount += 1;
        nameOwner[key] = msg.sender;
        p.name = name;
        emit NameSet(msg.sender, name);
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
            + uint256(_profiles[account].referrals) * 150;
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
