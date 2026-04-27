const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SimpleToken", function () {
  async function deployTokenFixture() {
    const [owner, user] = await ethers.getSigners();
    const token = await ethers.deployContract("SimpleToken");
    await token.waitForDeployment();
    return { token, owner, user };
  }

  it("allows the owner to mint", async function () {
    const { token, user } = await deployTokenFixture();
    const amount = ethers.parseUnits("100", 18);

    await token.mint(user.address, amount);

    expect(await token.balanceOf(user.address)).to.equal(amount);
  });

  it("blocks non-owners from minting", async function () {
    const { token, user } = await deployTokenFixture();

    await expect(
      token.connect(user).mint(user.address, ethers.parseUnits("1", 18))
    ).to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
  });
});