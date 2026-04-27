const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("ParticipationNFT", function () {
  async function deployNftFixture() {
    const [owner, user] = await ethers.getSigners();
    const nft = await ethers.deployContract("ParticipationNFT");
    await nft.waitForDeployment();
    return { nft, owner, user };
  }

  it("mints sequential token ids", async function () {
    const { nft, user } = await deployNftFixture();

    await expect(nft.mint(user.address))
      .to.emit(nft, "Transfer")
      .withArgs(ethers.ZeroAddress, user.address, 1n);

    await expect(nft.mint(user.address))
      .to.emit(nft, "Transfer")
      .withArgs(ethers.ZeroAddress, user.address, 2n);

    expect(await nft.ownerOf(1n)).to.equal(user.address);
    expect(await nft.ownerOf(2n)).to.equal(user.address);
  });

  it("blocks non-owners from minting", async function () {
    const { nft, user } = await deployNftFixture();

    await expect(nft.connect(user).mint(user.address)).to.be.revertedWithCustomError(
      nft,
      "OwnableUnauthorizedAccount"
    );
  });
});