# Remix IDE Guide — Deploy & Reproduce the Reentrancy Attack

This beginner-friendly guide walks you through deploying `VulnerableBank`, `ReentrancyAttacker`, and `SecureBank` in **Remix IDE** (`https://remix.ethereum.org/`) using the built-in Remix VM (no real ETH or MetaMask setup required).

---

## 1. Load Contracts into Remix

1. Open [https://remix.ethereum.org/](https://remix.ethereum.org/).
2. In the **File Explorer** (left sidebar), create a folder or upload the three files from `contracts/`:
   - `VulnerableBank.sol`
   - `ReentrancyAttacker.sol`
   - `SecureBank.sol`
   *(Note: `SecureBank.sol` imports `@openzeppelin/contracts/utils/ReentrancyGuard.sol`. Remix automatically resolves `@openzeppelin/contracts` imports via NPM/GitHub when compiling!)*

---

## 2. Compile the Contracts

1. Open the **Solidity Compiler** tab (left sidebar, compiler icon).
2. Select compiler version **`0.8.20`** (or any `0.8.20+` matching `pragma solidity ^0.8.20`).
3. Compile `VulnerableBank.sol`, `ReentrancyAttacker.sol`, and `SecureBank.sol`.
4. Confirm there are no compiler errors (green checkmark).

---

## 3. Deploy to Remix VM (Local Sandbox)

1. Open the **Deploy & Run Transactions** tab.
2. Under **ENVIRONMENT**, select **Remix VM (Cancun)** (or **Remix VM (Shanghai)**).
3. You will see several test accounts, each pre-funded with **100 ETH**.

### Step A: Deploy `VulnerableBank`
1. Select **Account #1** (the bank deployer / victim).
2. In the **CONTRACT** dropdown, choose `VulnerableBank`.
3. Click **Deploy** and copy the deployed `VulnerableBank` address.

### Step B: Fund `VulnerableBank` (Victim Deposit)
1. Still using **Account #1** (or **Account #2**), set **VALUE** to `5` and unit to **`Ether`**.
2. Expand the deployed `VulnerableBank` instance and click **`deposit`**.
3. Click **`getBalance`** to confirm `VulnerableBank` now holds `5000000000000000000` wei (`5 ETH`).

### Step C: Deploy `ReentrancyAttacker`
1. Switch **ACCOUNT** to **Account #3** (the attacker).
2. In the **CONTRACT** dropdown, choose `ReentrancyAttacker`.
3. Paste the `VulnerableBank` address into the constructor input field.
4. Click **Deploy**.

---

## 4. Execute the Reentrancy Attack

1. Ensure **ACCOUNT** is still **Account #3** (the `owner` of `ReentrancyAttacker`).
2. Set **VALUE** to `1` and unit to **`Ether`**.
3. Expand the deployed `ReentrancyAttacker` instance and click **`attack`**.
4. Observe the results:
   - Check `VulnerableBank.getBalance()` → drained (e.g., `0 ETH` or reduced by `maxIterations * 1 ETH`).
   - Check `ReentrancyAttacker` balance (or Account #3 after calling `withdrawLoot()`) → holds the victim's ETH plus the attacker's 1 ETH!
   - Inspect the transaction logs in the Remix terminal to see `AttackStarted`, `ReentrancyStep`, and `AttackCompleted` events.

### Recover Lab Funds
1. With **Account #3** selected, click **`withdrawLoot`** on `ReentrancyAttacker` to transfer the ETH back to Account #3.

---

## 5. Verify `SecureBank` Blocks the Attack

1. Switch **ACCOUNT** to **Account #1**, select `SecureBank` in **CONTRACT**, and click **Deploy**.
2. Set **VALUE** to `5 Ether` and call `SecureBank.deposit()`.
3. Switch **ACCOUNT** to **Account #3**, deploy a new `ReentrancyAttacker` with the `SecureBank` address as the constructor argument.
4. Set **VALUE** to `1 Ether` and click **`attack`**.
5. **Result:** The transaction **reverts**! `SecureBank`'s `nonReentrant` guard (and Checks-Effects-Interactions ordering) blocks the recursive `withdraw()` call, leaving the `5 ETH` in `SecureBank` completely safe.
