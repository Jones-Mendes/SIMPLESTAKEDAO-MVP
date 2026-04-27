const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("SimpleDAO", function () {
  async function deployDaoFixture() {
    const [owner, voter, other] = await ethers.getSigners();
    const token = await ethers.deployContract("SimpleToken");
    await token.waitForDeployment();

    const votingPeriod = 3 * 24 * 60 * 60;
    const dao = await ethers.deployContract("SimpleDAO", [await token.getAddress(), votingPeriod]);
    await dao.waitForDeployment();

    await token.mint(voter.address, ethers.parseUnits("100", 18));

    return { dao, token, owner, voter, other, votingPeriod };
  }

  it("creates proposals only for accounts with voting power", async function () {
    const { dao, voter, other } = await deployDaoFixture();

    await expect(dao.connect(other).createProposal("sem saldo")).to.be.revertedWith("no voting power");

    await expect(dao.connect(voter).createProposal("nova proposta")).to.emit(dao, "ProposalCreated");
  });

  it("counts votes by current token balance and blocks double voting", async function () {
    const { dao, token, voter } = await deployDaoFixture();
    const votingPower = await token.balanceOf(voter.address);

    await dao.connect(voter).createProposal("proposta 1");
    await expect(dao.connect(voter).vote(1))
      .to.emit(dao, "Voted")
      .withArgs(1n, voter.address, votingPower);

    const proposal = await dao.proposals(1);
    expect(proposal.voteCount).to.equal(votingPower);
    await expect(dao.connect(voter).vote(1)).to.be.revertedWith("already voted");
  });

  it("executes proposals only after the voting period ends", async function () {
    const { dao, voter, owner, votingPeriod } = await deployDaoFixture();

    await dao.connect(voter).createProposal("executar depois");
    await expect(dao.connect(owner).execute(1)).to.be.revertedWith("voting active");

    await time.increase(votingPeriod + 1);
    await expect(dao.connect(owner).execute(1)).to.emit(dao, "ProposalExecuted").withArgs(1n);

    const proposal = await dao.proposals(1);
    expect(proposal.executed).to.equal(true);
  });
});