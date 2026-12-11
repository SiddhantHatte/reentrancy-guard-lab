# Sepolia Testnet Deployment Guide

> [!CAUTION]
> **Safety Disclaimer:** Only deploy these contracts to **local Hardhat networks** or **public testnets (Sepolia)** using dedicated test wallets. **Never** use a mainnet wallet private key, **never** commit `.env` files to Git, and **never** target real protocols or addresses you do not control.

---

## 1. Prerequisites

- Node.js (v18+ recommended) and npm installed
- Dependencies installed in the repository root (`npm install`)
- A browser wallet such as **MetaMask**
- Free **Sepolia test ETH** (no real-world value)

---

## 2. Get Free Sepolia Test ETH

Create a fresh test account in MetaMask (separate from any account holding real funds) and request Sepolia ETH from one of these faucets:

- **Google Cloud Web3 Faucet:** https://cloud.google.com/application/web3/faucet/ethereum/sepolia
- **Alchemy Sepolia Faucet:** https://www.alchemy.com/faucets/ethereum-sepolia
- **Chainlink Faucet:** https://faucets.chain.link/sepolia
- **Sepolia PoW Faucet:** https://sepolia-faucet.pk910.de/

Wait for the faucet transaction to confirm, then verify your test balance in MetaMask (switch network to **Sepolia**).

---

## 3. Configure a Sepolia RPC URL

You need an Ethereum JSON-RPC endpoint for Sepolia:

- **Alchemy (Recommended):** Sign up at https://www.alchemy.com/, create an app on **Ethereum → Sepolia**, and copy the HTTPS URL (`https://eth-sepolia.g.alchemy.com/v2/<YOUR_API_KEY>`).
- **Infura:** Sign up at https://www.infura.io/, create a key, and copy the Sepolia HTTPS endpoint.
- **Public RPC (no signup, rate-limited):** `https://rpc.sepolia.org` or `https://ethereum-sepolia-rpc.publicnode.com`.

---

## 4. Configure `.env` (Never Commit Private Keys!)

Copy `.env.example` to `.env` in the repository root:

```bash
cp .env.example .env
```

Edit `.env` and fill in your values:

```env
SEPOLIA_RPC_URL="https://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY"
PRIVATE_KEY="0xYOUR_TEST_WALLET_PRIVATE_KEY"
```

> [!IMPORTANT]
> - `.env` is listed in `.gitignore` so it will not be committed. Double-check `git status` before committing anything.
> - Use a **dedicated testnet-only wallet** with zero mainnet funds.

---

## 5. Deploy to Sepolia with Hardhat

Compile the contracts first:

```bash
npx hardhat compile
```

Deploy `VulnerableBank` (and `ReentrancyAttacker`):

```bash
npx hardhat run scripts/deploy-vulnerable.js --network sepolia
```

Deploy `SecureBank`:

```bash
npx hardhat run scripts/deploy-secure.js --network sepolia
```

Save the printed contract addresses from the terminal output!

---

## 6. Verify Contracts on Sepolia Etherscan (Optional)

If you want to inspect and interact with your deployed contracts directly on https://sepolia.etherscan.io/:

1. Add `ETHERSCAN_API_KEY` to `.env` (from https://etherscan.io/myapikey) and add `etherscan: { apiKey: process.env.ETHERSCAN_API_KEY }` to `hardhat.config.cjs`.
2. Run Hardhat verify:
   ```bash
   npx hardhat verify --network sepolia <DEPLOYED_CONTRACT_ADDRESS>
   ```
   For `ReentrancyAttacker`, pass the target `VulnerableBank` address as the constructor argument:
   ```bash
   npx hardhat verify --network sepolia <ATTACKER_ADDRESS> <VULNERABLE_BANK_ADDRESS>
   ```

---

## 7. Connect the Frontend Dashboard to Sepolia

1. Open MetaMask and switch the active network to **Sepolia** (Chain ID `11155111`).
2. Start the frontend dashboard (`cd frontend && npm run dev`).
3. Click **Connect Wallet** in the dashboard header.
4. Paste your deployed Sepolia contract addresses into the dashboard's contract address inputs (or configure them in the UI) to test deposits, withdrawals, and reentrancy protection on-chain.

---

## 8. Recovering Test ETH

If you run `ReentrancyAttacker` against your own `VulnerableBank` on Sepolia, call `withdrawLoot()` from the deployer account to return all test ETH from `ReentrancyAttacker` back to your wallet.
