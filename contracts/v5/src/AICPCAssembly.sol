// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {AICPCGenesis} from "./AICPCGenesis.sol";
import {AICPCToken} from "./AICPCToken.sol";
import {INFTBalance} from "./AICPCGenesis.sol";
import {AICPCTreasuryTimelock} from "../../v4/src/AICPCTreasuryTimelock.sol";

contract AICPCAssembly {
    uint256 public constant DEPOSIT = 1_100 ether;
    uint256 public constant VOTING_PERIOD = 3 days;
    uint256 public constant EXECUTION_DELAY = 2 days;
    AICPCGenesis public immutable genesis;
    AICPCTreasuryTimelock public immutable treasury;
    AICPCToken public immutable token;
    uint256 public proposalCount;

    struct Proposal {
        address author;
        address target;
        uint256 value;
        bytes data;
        uint256 deadline;
        uint256 quorum;
        uint256 snapshot;
        uint256 yes;
        uint256 no;
        uint256 depositPaid;
        bool refunded;
        bool executed;
    }
    mapping(uint256 => Proposal) public proposals;
    mapping(address => uint256) public lastProposal;
    mapping(uint256 => mapping(address => bool)) public voted;
    event Proposed(uint256 indexed id, address indexed author, bytes32 descriptionHash);
    event VoteCast(uint256 indexed id, address indexed voter, bool support);
    event Executed(uint256 indexed id);
    event Cancelled(uint256 indexed id);

    constructor(INFTBalance officialRegistry, address factory, address wrappedBNB) {
        treasury = new AICPCTreasuryTimelock();
        genesis = new AICPCGenesis(officialRegistry, payable(address(treasury)), factory, wrappedBNB);
        token = genesis.token();
    }

    function propose(address target, uint256 value, bytes calldata data, bytes32 descriptionHash)
        external returns (uint256 id)
    {
        require(genesis.genesisClosed(), "Genesis open");
        require(target != address(0), "invalid target");
        require(block.timestamp >= proposals[lastProposal[msg.sender]].deadline, "active proposal");
        require(genesis.memberId(msg.sender) != 0, "identity required");
        token.transferFrom(msg.sender, address(this), DEPOSIT);
        id = ++proposalCount;
        lastProposal[msg.sender] = id;
        Proposal storage p = proposals[id];
        p.author = msg.sender;
        p.depositPaid = DEPOSIT;
        p.target = target;
        p.value = value;
        p.data = data;
        p.deadline = block.timestamp + VOTING_PERIOD;
        p.snapshot = genesis.identitiesMinted();
        p.quorum = (p.snapshot * 7 + 9) / 10;
        emit Proposed(id, msg.sender, descriptionHash);
    }
    function vote(uint256 id, bool support) external {
        Proposal storage p = proposals[id];
        require(block.timestamp < p.deadline && genesis.memberId(msg.sender) != 0 && genesis.memberId(msg.sender) <= p.snapshot, "closed or ineligible");
        require(!voted[id][msg.sender], "already voted");
        voted[id][msg.sender] = true;
        if (support) ++p.yes;
        else ++p.no;
        emit VoteCast(id, msg.sender, support);
    }
    /// @notice Authors may withdraw an unvoted proposal without consuming voters' decisions.
    function cancel(uint256 id) external {
        Proposal storage p = proposals[id];
        require(msg.sender == p.author && block.timestamp < p.deadline, "not active author");
        require(p.yes + p.no == 0, "voting started");
        p.deadline = block.timestamp;
        emit Cancelled(id);
    }
    function refund(uint256 id) external {
        Proposal storage p = proposals[id];
        require(p.depositPaid != 0 && block.timestamp >= p.deadline && !p.refunded, "not refundable");
        p.refunded = true;
        token.transfer(p.author, p.depositPaid);
    }
    function execute(uint256 id) external {
        Proposal storage p = proposals[id];
        require(p.yes + p.no >= p.quorum && p.yes >= 2 * p.no, "not passed");
        require(!p.executed && block.timestamp >= p.deadline + EXECUTION_DELAY, "not executable");
        p.executed = true;
        treasury.execute(p.target, p.value, p.data);
        emit Executed(id);
    }
}
