const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("Staking", function () {
  async function deployStakingFixture() {
    const [owner, user] = await ethers.getSigners();
    const token = await ethers.deployContract("SimpleToken");
    const feed = await ethers.deployContract("MockV3Aggregator", [8, 3000n * 10n ** 8n]);
    await token.waitForDeployment();
    await feed.waitForDeployment();

    const staking = await ethers.deployContract("Staking", [
      await token.getAddress(),
      await feed.getAddress()
    ]);
    await staking.waitForDeployment();

    const depositAmount = ethers.parseUnits("1000", 18);
    await token.mint(user.address, depositAmount);
    await token.transferOwnership(await staking.getAddress());

    return { staking, token, owner, user };
  }

  it("stores the staked amount after approve and stake", async function () {
    const { staking, token, user } = await deployStakingFixture();
    const amount = ethers.parseUnits("100", 18);

    await token.connect(user).approve(await staking.getAddress(), amount);
    await staking.connect(user).stake(amount);

    const stakeInfo = await staking.stakes(user.address);
    expect(stakeInfo.amount).to.equal(amount);
  });

  it("accrues and claims rewards over time", async function () {
    const { staking, token, user } = await deployStakingFixture();
    const stakeAmount = ethers.parseUnits("100", 18);

    await token.connect(user).approve(await staking.getAddress(), stakeAmount);
    await staking.connect(user).stake(stakeAmount);
    await time.increase(24 * 60 * 60);

    const pendingReward = await staking.pendingReward(user.address);
    expect(pendingReward).to.be.gt(0);

    const balanceBefore = await token.balanceOf(user.address);
    await staking.connect(user).claimReward();
    const balanceAfter = await token.balanceOf(user.address);

    expect(balanceAfter).to.be.gt(balanceBefore);
    expect((await staking.stakes(user.address)).rewardStored).to.equal(0);
  });

  it("allows withdraw after staking", async function () {
    const { staking, token, user } = await deployStakingFixture();
    const stakeAmount = ethers.parseUnits("50", 18);
    const withdrawAmount = ethers.parseUnits("20", 18);

    await token.connect(user).approve(await staking.getAddress(), stakeAmount);
    await staking.connect(user).stake(stakeAmount);
    await staking.connect(user).withdraw(withdrawAmount);

    const stakeInfo = await staking.stakes(user.address);
    expect(stakeInfo.amount).to.equal(stakeAmount - withdrawAmount);
  });
});