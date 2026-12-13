// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IQuorumHub {
    function xpOf(address account) external view returns (uint256);
    function levelTable() external view returns (uint32[8] memory);
    function boostPct(address account) external view returns (uint16);
}

/// @title Quorum Rewards vault — turn points into ETH
/// @notice Points follow the rank: XP earned inside each rank band counts × that rank's multiplier
///         (Iron 1x, Bronze 1.2x, Silver 1.5x, Gold 2x, Platinum 2.5x, Diamond 3x, Master 4x, Legend 5x).
///         The admin XP boost multiplies XP first, so it raises the rank and the points together. Each wallet can claim its new points at the current rate,
///         paid from ETH the owner deposits in this vault. Nothing is paid if the vault is empty.
contract QuorumRewards {
    IQuorumHub public immutable hub;
    address public owner;
    uint256 public weiPerPoint; // ETH paid per point (in wei)
    uint256 public totalPaid;
    mapping(address => uint256) public claimedPoints;
    uint16[8] public MULT_X100 = [100, 120, 150, 200, 250, 300, 400, 500];
    bool private _lock;

    event Claimed(address indexed account, uint256 points, uint256 amount);
    event RateSet(uint256 weiPerPoint);
    event Funded(address indexed from, uint256 amount);
    event Withdrawn(address indexed to, uint256 amount);
    event OwnershipTransferred(address indexed from, address indexed to);

    error NotOwner();
    error NothingToClaim();
    error VaultEmpty();
    error BadParams();
    error TransferFailed();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address hub_, uint256 weiPerPoint_) {
        if (hub_ == address(0)) revert BadParams();
        hub = IQuorumHub(hub_);
        owner = msg.sender;
        weiPerPoint = weiPerPoint_;
        emit OwnershipTransferred(address(0), msg.sender);
        emit RateSet(weiPerPoint_);
    }

    receive() external payable {
        emit Funded(msg.sender, msg.value);
    }

    function fund() external payable {
        emit Funded(msg.sender, msg.value);
    }

    /// @notice All-time points of a wallet (bracketed by rank, with the admin boost).
    function pointsOf(address account) public view returns (uint256) {
        uint256 boost;
        try hub.boostPct(account) returns (uint16 b) { boost = b; } catch {}
        uint256 xp = (hub.xpOf(account) * (100 + boost)) / 100;
        uint32[8] memory tb = hub.levelTable();
        uint256 p;
        for (uint256 i = 0; i < 8; i++) {
            uint256 lo = tb[i];
            if (xp <= lo) break;
            uint256 hi = i + 1 < 8 ? tb[i + 1] : type(uint256).max;
            uint256 top = xp < hi ? xp : hi;
            p += (top - lo) * MULT_X100[i];
        }
        return p / 100;
    }

    function unclaimedPoints(address account) public view returns (uint256) {
        uint256 p = pointsOf(account);
        uint256 c = claimedPoints[account];
        return p > c ? p - c : 0;
    }

    function claimable(address account) external view returns (uint256 points, uint256 amount) {
        points = unclaimedPoints(account);
        amount = points * weiPerPoint;
    }

    /// @notice Claim ETH for your new points. If the vault holds less than you are owed,
    ///         you get what it holds and the rest of your points stay claimable.
    function claim() external returns (uint256 amount) {
        if (_lock) revert BadParams();
        _lock = true;
        uint256 pts = unclaimedPoints(msg.sender);
        if (pts == 0 || weiPerPoint == 0) revert NothingToClaim();
        uint256 bal = address(this).balance;
        if (bal < weiPerPoint) revert VaultEmpty();
        uint256 payPts = pts;
        if (pts * weiPerPoint > bal) payPts = bal / weiPerPoint;
        claimedPoints[msg.sender] += payPts;
        amount = payPts * weiPerPoint;
        totalPaid += amount;
        (bool ok, ) = msg.sender.call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit Claimed(msg.sender, payPts, amount);
        _lock = false;
    }

    // ───────── admin ─────────
    function setRate(uint256 weiPerPoint_) external onlyOwner {
        weiPerPoint = weiPerPoint_;
        emit RateSet(weiPerPoint_);
    }

    function withdraw(uint256 amount) external onlyOwner {
        if (amount > address(this).balance) revert BadParams();
        (bool ok, ) = owner.call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit Withdrawn(owner, amount);
    }

    function transferOwnership(address to) external onlyOwner {
        if (to == address(0)) revert BadParams();
        emit OwnershipTransferred(owner, to);
        owner = to;
    }
}
