const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SecureBank", function () {
  async function deployFixture() {
    const [deployer, victim, otherUser, attackerOwner] = await ethers.getSigners();

    const SecureBank = await ethers.getContractFactory("SecureBank", deployer);
    const secureBank = await SecureBank.deploy();
    await secureBank.waitForDeployment();

    const ReentrancyAttacker = await ethers.getContractFactory(
      "ReentrancyAttacker",
      attackerOwner
    );
    const attacker = await ReentrancyAttacker.deploy(await secureBank.getAddress());
    await attacker.waitForDeployment();

    return { secureBank, attacker, deployer, victim, otherUser, attackerOwner };
  }

  it("allows deposits and rejects zero-value deposits", async function () {
    const { secureBank, victim } = await deployFixture();
    const depositAmount = ethers.parseEther("2");

    await expect(secureBank.connect(victim).deposit({ value: depositAmount }))
      .to.emit(secureBank, "Deposited")
      .withArgs(victim.address, depositAmount);

    expect(await secureBank.balances(victim.address)).to.equal(depositAmount);
    expect(await secureBank.getBalance()).to.equal(depositAmount);

    await expect(
      secureBank.connect(victim).deposit({ value: 0 })
    ).to.be.revertedWithCustomError(secureBank, "ZeroDeposit");
  });

  it("allows legitimate withdrawals and rejects empty-balance withdrawals", async function () {
    const { secureBank, victim, otherUser } = await deployFixture();
    const depositAmount = ethers.parseEther("4");

    await secureBank.connect(victim).deposit({ value: depositAmount });

    await expect(secureBank.connect(victim).withdraw())
      .to.emit(secureBank, "Withdrawn")
      .withArgs(victim.address, depositAmount);

    expect(await secureBank.balances(victim.address)).to.equal(0);
    expect(await secureBank.getBalance()).to.equal(0);

    await expect(secureBank.connect(otherUser).withdraw()).to.be.revertedWithCustomError(
      secureBank,
      "InsufficientBalance"
    );
  });

  it("rejects reentrancy attack from ReentrancyAttacker and preserves victim funds", async function () {
    const { secureBank, attacker, victim, attackerOwner } = await deployFixture();
    const victimDeposit = ethers.parseEther("5");
    const attackSeed = ethers.parseEther("1");

    await secureBank.connect(victim).deposit({ value: victimDeposit });

    await expect(
      attacker.connect(attackerOwner).attack({ value: attackSeed })
    ).to.be.revertedWithCustomError(secureBank, "TransferFailed");

    expect(await secureBank.getBalance()).to.equal(victimDeposit);
    expect(await secureBank.balances(victim.address)).to.equal(victimDeposit);
    expect(await attacker.getBalance()).to.equal(0);
  });

  it("still allows legitimate withdrawals after a failed attack attempt", async function () {
    const { secureBank, attacker, victim, attackerOwner } = await deployFixture();
    const victimDeposit = ethers.parseEther("5");

    await secureBank.connect(victim).deposit({ value: victimDeposit });

    await expect(
      attacker.connect(attackerOwner).attack({ value: ethers.parseEther("1") })
    ).to.be.reverted;

    await expect(secureBank.connect(victim).withdraw())
      .to.emit(secureBank, "Withdrawn")
      .withArgs(victim.address, victimDeposit);

    expect(await secureBank.getBalance()).to.equal(0);
  });
});
