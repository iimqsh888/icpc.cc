// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {AICPCToken} from "./AICPCToken.sol";
import {AICPCIdentity} from "./AICPCIdentity.sol";
import {IAICPCEligibility} from "./IAICPCEligibility.sol";

contract AICPCGenesis is ReentrancyGuard {
    uint256 public constant FREE_SLOTS = 1_100;
    uint256 public constant IDENTITY_SLOTS = 1_100;
    uint256 public constant IDENTITY_PRICE = 0.03 ether;

    IAICPCEligibility public immutable eligibility;
    AICPCToken public immutable token;
    AICPCIdentity public immutable identity;
    address payable public immutable treasury;
    uint64 public immutable startsAt;

    uint256 public freeClaimed;
    uint256 public identitiesMinted;
    uint256 public treasuryReceived;

    mapping(address wallet => bool claimed) public hasClaimedFree;
    mapping(address wallet => bool minted) public hasMintedIdentity;

    event FreeClaimed(address indexed account, uint256 amount);
    event IdentityMinted(
        address indexed account, uint256 indexed tokenId, uint256 amount, uint256 payment, uint8 avatar
    );
    event GenesisClosed(uint256 freeClaims, uint256 paidMints);

    error InvalidConfiguration();
    error Ineligible();
    error WindowClosed();
    error AlreadyClaimed();
    error SoldOut();
    error IncorrectPayment();
    error TreasuryTransferFailed();

    /// @param timelock Must be a configured, audited governance timelock capable of receiving BNB.
    constructor(
        IAICPCEligibility verifier,
        address payable timelock
    ) {
        if (
            address(verifier).code.length == 0 || timelock.code.length == 0
        ) revert InvalidConfiguration();

        eligibility = verifier;
        treasury = timelock;
        startsAt = uint64(block.timestamp);
        token = new AICPCToken(timelock);
        identity = new AICPCIdentity();
    }

    function claimFree() external nonReentrant {
        _checkWindow();
        _checkEligibility();
        if (hasClaimedFree[msg.sender]) revert AlreadyClaimed();
        if (freeClaimed == FREE_SLOTS) revert SoldOut();

        uint256 amount = 100 ether;
        hasClaimedFree[msg.sender] = true;
        ++freeClaimed;
        token.transfer(msg.sender, amount);
        emit FreeClaimed(msg.sender, amount);
    }

    function mintIdentity(uint8 avatar) external payable nonReentrant {
        _checkWindow();
        if (msg.value != IDENTITY_PRICE) revert IncorrectPayment();
        _checkEligibility();
        if (hasMintedIdentity[msg.sender]) revert AlreadyClaimed();

        uint256 amount = 1_000 ether;
        hasMintedIdentity[msg.sender] = true;
        ++identitiesMinted;
        treasuryReceived += msg.value;

        token.transfer(msg.sender, amount);
        identity.mint(msg.sender, identitiesMinted, avatar);

        (bool received,) = treasury.call{value: msg.value}("");
        if (!received) revert TreasuryTransferFailed();
        emit IdentityMinted(msg.sender, identitiesMinted, amount, msg.value, avatar);
        if (identitiesMinted == IDENTITY_SLOTS) {
            token.transfer(treasury, token.balanceOf(address(this)));
            emit GenesisClosed(freeClaimed, identitiesMinted);
        }
    }

    function genesisClosed() public view returns (bool) {
        return identitiesMinted == IDENTITY_SLOTS;
    }

    function _checkWindow() private view {
        if (genesisClosed()) revert WindowClosed();
    }

    function _checkEligibility() private view {
        if (!eligibility.eligibilityOf(msg.sender)) revert Ineligible();
    }
}
