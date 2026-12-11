const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log(`Deploying VulnerableBank with account: ${deployer.address}`);
  console.log(`Network: ${hre.network.name}`);

  const VulnerableBank = await hre.ethers.getContractFactory("VulnerableBank");
  const vulnerableBank = await VulnerableBank.deploy();
  await vulnerableBank.waitForDeployment();

  const bankAddress = await vulnerableBank.getAddress();
  console.log(`VulnerableBank deployed to: ${bankAddress}`);

  if (process.env.DEPLOY_ATTACKER !== "false") {
    const ReentrancyAttacker = await hre.ethers.getContractFactory("ReentrancyAttacker");
    const attacker = await ReentrancyAttacker.deploy(bankAddress);
    await attacker.waitForDeployment();
    console.log(`ReentrancyAttacker deployed to: ${await attacker.getAddress()}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
