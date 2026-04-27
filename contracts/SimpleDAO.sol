// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract SimpleDAO is Ownable {
    IERC20 public immutable governanceToken;
    uint256 public votingPeriod;
    uint256 public proposalCount;

    struct Proposal {
        string description;
        uint256 voteCount;
        uint256 endTime;
        bool executed;
    }

    mapping(uint256 => Proposal) public proposals;
    mapping(uint256 => mapping(address => bool)) public hasVoted;

    event ProposalCreated(uint256 indexed proposalId, string description, uint256 endTime);
    event Voted(uint256 indexed proposalId, address indexed voter, uint256 weight);
    event ProposalExecuted(uint256 indexed proposalId);
    event VotingPeriodUpdated(uint256 newPeriod);

    constructor(address token, uint256 period) Ownable(msg.sender) {
        require(token != address(0), "token=0");
        require(period > 0, "period=0");
        governanceToken = IERC20(token);
        votingPeriod = period;
    }

    // Ownable allows the protocol owner to manage execution flow safely.
    function createProposal(string calldata description) external returns (uint256) {
        require(governanceToken.balanceOf(msg.sender) > 0, "no voting power");
        proposalCount += 1;
        proposals[proposalCount] = Proposal({
            description: description,
            voteCount: 0,
            endTime: block.timestamp + votingPeriod,
            executed: false
        });
        emit ProposalCreated(proposalCount, description, proposals[proposalCount].endTime);
        return proposalCount;
    }

    function vote(uint256 proposalId) external {
        Proposal storage proposal = proposals[proposalId];
        require(proposal.endTime != 0, "invalid proposal");
        require(block.timestamp <= proposal.endTime, "voting ended");
        require(!hasVoted[proposalId][msg.sender], "already voted");

        uint256 weight = governanceToken.balanceOf(msg.sender);
        require(weight > 0, "no voting power");

        hasVoted[proposalId][msg.sender] = true;
        proposal.voteCount += weight;
        emit Voted(proposalId, msg.sender, weight);
    }

    function execute(uint256 proposalId) external onlyOwner {
        Proposal storage proposal = proposals[proposalId];
        require(proposal.endTime != 0, "invalid proposal");
        require(block.timestamp > proposal.endTime, "voting active");
        require(!proposal.executed, "executed");
        proposal.executed = true;
        emit ProposalExecuted(proposalId);
    }

    function setVotingPeriod(uint256 newPeriod) external onlyOwner {
        require(newPeriod > 0, "period=0");
        votingPeriod = newPeriod;
        emit VotingPeriodUpdated(newPeriod);
    }
}
