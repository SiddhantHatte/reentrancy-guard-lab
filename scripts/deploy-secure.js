const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log(`Deploying SecureBank with account: ${deployer.address}`);
  console.log(`Network: ${hre.network.name}`);

  const SecureBank = await hre.ethers.getContractFactory("SecureBank");
  const secureBank = await SecureBank.deploy();
  await secureBank.waitForDeployment();

  const bankAddress = await secureBank.getAddress();
  console.log(`SecureBank deployed to: ${bankAddress}`);

  if (process.env.DEPLOY_ATTACKER === "true") {
    const ReentrancyAttacker = await hre.ethers.getContractFactory("ReentrancyAttacker");
    const attacker = await ReentrancyAttacker.deploy(bankAddress);
    await attacker.waitForDeployment();
    console.log(`ReentrancyAttacker (targeting SecureBank) deployed to: ${await attacker.getAddress()}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
