const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("VulnerableBank & ReentrancyAttacker", function () {
  async function deployFixture() {
    const [deployer, victim, otherUser, attackerOwner] = await ethers.getSigners();

    const VulnerableBank = await ethers.getContractFactory("VulnerableBank", deployer);
    const bank = await VulnerableBank.deploy();
    await bank.waitForDeployment();

    const ReentrancyAttacker = await ethers.getContractFactory(
      "ReentrancyAttacker",
      attackerOwner
    );
    const attacker = await ReentrancyAttacker.deploy(await bank.getAddress());
    await attacker.waitForDeployment();

    return { bank, attacker, deployer, victim, otherUser, attackerOwner };
  }

  it("allows deposits and tracks user and contract balances", async function () {
    const { bank, victim } = await deployFixture();
    const depositAmount = ethers.parseEther("2.5");

    await expect(bank.connect(victim).deposit({ value: depositAmount }))
      .to.emit(bank, "Deposited")
      .withArgs(victim.address, depositAmount);

    expect(await bank.balances(victim.address)).to.equal(depositAmount);
    expect(await bank.getBalance()).to.equal(depositAmount);
  });

  it("allows normal withdrawals for honest users", async function () {
    const { bank, victim } = await deployFixture();
    const depositAmount = ethers.parseEther("3");

    await bank.connect(victim).deposit({ value: depositAmount });

    await expect(bank.connect(victim).withdraw())
      .to.emit(bank, "Withdrawn")
      .withArgs(victim.address, depositAmount);

    expect(await bank.balances(victim.address)).to.equal(0);
    expect(await bank.getBalance()).to.equal(0);
  });

  it("allows ReentrancyAttacker to drain VulnerableBank and increase attacker balance", async function () {
    const { bank, attacker, victim, attackerOwner } = await deployFixture();

    const victimDeposit = ethers.parseEther("5");
    const attackSeed = ethers.parseEther("1");

    await bank.connect(victim).deposit({ value: victimDeposit });
    expect(await bank.getBalance()).to.equal(victimDeposit);

    const tx = await attacker.connect(attackerOwner).attack({ value: attackSeed });
    await expect(tx)
      .to.emit(attacker, "AttackStarted")
      .withArgs(await bank.getAddress(), attackSeed, victimDeposit)
      .and.to.emit(attacker, "ReentrancyStep")
      .and.to.emit(attacker, "AttackCompleted")
      .withArgs(await bank.getAddress(), victimDeposit + attackSeed, 5);

    expect(await bank.getBalance()).to.equal(0);
    expect(await attacker.getBalance()).to.equal(victimDeposit + attackSeed);

    const ownerBalBefore = await ethers.provider.getBalance(attackerOwner.address);
    const lootTx = await attacker.connect(attackerOwner).withdrawLoot();
    const lootReceipt = await lootTx.wait();
    const gasCost = lootReceipt.gasUsed * lootReceipt.gasPrice;
    const ownerBalAfter = await ethers.provider.getBalance(attackerOwner.address);

    expect(await attacker.getBalance()).to.equal(0);
    expect(ownerBalAfter - ownerBalBefore + gasCost).to.equal(victimDeposit + attackSeed);
  });

  it("enforces attacker safety controls (onlyOwner, maxIterations cap, target-only receive)", async function () {
    const { bank, attacker, otherUser, attackerOwner } = await deployFixture();

    await expect(
      attacker.connect(otherUser).attack({ value: ethers.parseEther("1") })
    ).to.be.revertedWith("Only owner");

    await expect(attacker.connect(otherUser).withdrawLoot()).to.be.revertedWith("Only owner");

    await expect(attacker.connect(attackerOwner).setMaxIterations(21)).to.be.revertedWith(
      "Iterations out of bounds"
    );

    await expect(
      otherUser.sendTransaction({
        to: await attacker.getAddress(),
        value: ethers.parseEther("0.1"),
      })
    ).to.be.revertedWith("Only target bank");

    expect(await bank.getBalance()).to.equal(0);
  });
});
