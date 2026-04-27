const hre = require("hardhat");
require("dotenv").config();

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const network = await hre.ethers.provider.getNetwork();
  const balance = await hre.ethers.provider.getBalance(deployer.address);

  if (!process.env.PRIVATE_KEY) {
    throw new Error(
      "PRIVATE_KEY nao configurada no .env. O frontend usa MetaMask, mas o deploy pelo terminal com Hardhat ainda precisa de uma chave privada ou outro signer configurado."
    );
  }

  console.log("Network:", network.name, "(chainId:", network.chainId.toString() + ")");
  console.log("Deployer:", deployer.address);
  console.log("Balance:", hre.ethers.formatEther(balance), "ETH");
  console.log("Deployando com:", deployer.address);

  if (balance === 0n) {
    throw new Error(
      "Deployer wallet has 0 ETH on the selected network. O frontend usa a MetaMask, mas este deploy usa a PRIVATE_KEY do .env. Envie Sepolia ETH para esse endereco ou faca o deploy com outra chave."
    );
  }

  const SimpleToken = await hre.ethers.getContractFactory("SimpleToken");
  const token = await SimpleToken.deploy();
  await token.waitForDeployment();
  console.log("Token deployed to:", await token.getAddress());

  const ParticipationNFT = await hre.ethers.getContractFactory("ParticipationNFT");
  const nft = await ParticipationNFT.deploy();
  await nft.waitForDeployment();

  const priceFeed = process.env.ETH_USD_FEED;
  if (!priceFeed) {
    throw new Error("Missing ETH_USD_FEED in .env");
  }

  const Staking = await hre.ethers.getContractFactory("Staking");
  const staking = await Staking.deploy(await token.getAddress(), priceFeed);
  await staking.waitForDeployment();

  const SimpleDAO = await hre.ethers.getContractFactory("SimpleDAO");
  const dao = await SimpleDAO.deploy(await token.getAddress(), 3 * 24 * 60 * 60);
  await dao.waitForDeployment();

  const initialMint = hre.ethers.parseUnits("1000", 18);
  await (await token.mint(deployer.address, initialMint)).wait();

  await (await token.transferOwnership(await staking.getAddress())).wait();

  console.log("SimpleToken:", await token.getAddress());
  console.log("ParticipationNFT:", await nft.getAddress());
  console.log("Staking:", await staking.getAddress());
  console.log("SimpleDAO:", await dao.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
