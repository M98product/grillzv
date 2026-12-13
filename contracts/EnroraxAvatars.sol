// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Enrorax Avatars — profile pictures stored on-chain
/// @notice Each wallet stores one small image (WebP/PNG/JPEG bytes, max 8 KB). Anyone can read them.
///         The owner can remove a picture (moderation) but cannot set one for someone else.
contract EnroraxAvatars {
    uint256 public constant MAX_BYTES = 8192;
    address public owner;
    mapping(address => bytes) private _img;

    event AvatarSet(address indexed account, uint256 size);
    event AvatarRemoved(address indexed account, address indexed by);
    event OwnershipTransferred(address indexed from, address indexed to);

    error TooBig();
    error NotOwner();
    error BadParams();

    constructor() {
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    function setAvatar(bytes calldata data) external {
        if (data.length > MAX_BYTES) revert TooBig();
        _img[msg.sender] = data;
        emit AvatarSet(msg.sender, data.length);
    }

    function removeAvatar() external {
        delete _img[msg.sender];
        emit AvatarRemoved(msg.sender, msg.sender);
    }

    function adminRemove(address account) external {
        if (msg.sender != owner) revert NotOwner();
        delete _img[account];
        emit AvatarRemoved(account, msg.sender);
    }

    function transferOwnership(address to) external {
        if (msg.sender != owner) revert NotOwner();
        if (to == address(0)) revert BadParams();
        emit OwnershipTransferred(owner, to);
        owner = to;
    }

    function avatarOf(address account) external view returns (bytes memory) {
        return _img[account];
    }

    function avatarsOf(address[] calldata accounts) external view returns (bytes[] memory out) {
        out = new bytes[](accounts.length);
        for (uint256 i = 0; i < accounts.length; i++) out[i] = _img[accounts[i]];
    }
}
