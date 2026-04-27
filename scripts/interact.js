const hre = require("hardhat");
require("dotenv").config();

async function main() {
  const [user] = await hre.ethers.getSigners();

  const tokenAddr = process.env.SIMPLE_TOKEN;
  const nftAddr = process.env.PARTICIPATION_NFT;
  const stakingAddr = process.env.STAKING;
  const daoAddr = process.env.SIMPLE_DAO;

  if (!tokenAddr || !nftAddr || !stakingAddr || !daoAddr) {
    throw new Error("Missing contract addresses in .env");
  }

  const token = await hre.ethers.getContractAt("SimpleToken", tokenAddr, user);
  const nft = await hre.ethers.getContractAt("ParticipationNFT", nftAddr, user);
  const staking = await hre.ethers.getContractAt("Staking", stakingAddr, user);
  const dao = await hre.ethers.getContractAt("SimpleDAO", daoAddr, user);

  const amount = hre.ethers.parseUnits("10", 18);
  await (await token.approve(stakingAddr, amount)).wait();
  await (await staking.stake(amount)).wait();

  await (await staking.claimReward()).wait();

  // Requires owner role for mint. Use deployer wallet for the demo.
  await (await nft.mint(user.address)).wait();

  await (await dao.createProposal("Simple proposal: reward rate discussion")).wait();
  const proposalId = await dao.proposalCount();
  await (await dao.vote(proposalId)).wait();

  console.log("Done");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
