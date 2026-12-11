# ReentrancyGuard Lab — Learn. Exploit. Detect. Defend.

An interactive, full-stack Ethereum smart contract security workbench for learning **reentrancy attacks**, reproducing a DAO-style exploit locally or on Sepolia, running an **automated 7-rule Solidity static analyzer**, and verifying **OpenZeppelin `ReentrancyGuard` + Checks-Effects-Interactions** defenses.

> [!WARNING]
> **Educational & Authorized Testing Only:** All contracts and exploit scripts in this repository are strictly for local Hardhat networks and authorized testnets (such as Sepolia). Never target mainnet contracts or protocols you do not own.

---

## Architecture Overview

```mermaid
flowchart LR
    A["Smart Contracts\n(VulnerableBank, ReentrancyAttacker, SecureBank)"] --> B["Hardhat Tests & Exploit Demo\n(test/, scripts/)"]
    A --> C["Automated Detector CLI\n(detector/cli.js — 7 Rules)"]
    A --> D["React Security Dashboard\n(frontend/ — Simulator + Scanner)"]
    C --> E["Scan Reports\n(reports/)"]
```

For a deeper breakdown of every module and data flow, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Repository Structure

```text
.
├── contracts/                  # Solidity ^0.8.20 smart contracts
│   ├── VulnerableBank.sol      # Intentionally vulnerable vault (CEI violation)
│   ├── ReentrancyAttacker.sol  # Educational recursive reentrancy attacker
│   └── SecureBank.sol          # Hardened vault (ReentrancyGuard + CEI)
├── scripts/                    # Hardhat deployment & local exploit demo scripts
│   ├── deploy-vulnerable.js    # Deploy VulnerableBank & ReentrancyAttacker
│   ├── deploy-secure.js        # Deploy SecureBank
│   └── demo-exploit.js         # End-to-end local exploit & defense demo
├── test/                       # Hardhat Mocha/Chai test suites
│   ├── vulnerable-bank.test.js # Proves deposits, withdrawals, & exploit drain
│   └── secure-bank.test.js     # Proves SecureBank blocks reentrancy
├── detector/                   # Zero-dependency Node.js static analyzer
│   ├── scanner.js              # ReentrancyDetector engine
│   ├── cli.js                  # CLI runner & report generator
│   ├── rules/                  # 7 reentrancy detection rules
│   └── test/                   # Detector unit tests
├── reports/                    # Sample JSON & Markdown scan reports
├── frontend/                   # React + Vite + TypeScript + ethers.js dashboard
├── docs/                       # Detailed guides & technical documentation
├── hardhat.config.cjs          # Hardhat config (localhost + Sepolia)
└── .env.example                # Environment template (never commit .env!)
```

---

## Prerequisites

- **Node.js** v18+ and **npm**
- **Git**
- *(Optional)* **MetaMask** browser extension for Sepolia or local Hardhat wallet interaction

---

## Installation

1. **Install root dependencies (Hardhat, OpenZeppelin, ethers):**
   ```bash
   npm install
   ```

2. **Install frontend dependencies:**
   ```bash
   cd frontend
   npm install
   cd ..
   ```

---

## Quick Start Commands

### 1. Compile Contracts & Run Hardhat Tests
```bash
npx hardhat compile
npx hardhat test
```

### 2. Run the Local Exploit Demo
Simulates victims depositing into `VulnerableBank`, `ReentrancyAttacker` draining funds recursively, and `SecureBank` rejecting the exact same attack:
```bash
npx hardhat run scripts/demo-exploit.js
```

### 3. Run the Automated Reentrancy Detector
Scan the `contracts/` directory from the CLI:
```bash
node detector/cli.js contracts/
```
Output JSON or Markdown reports (or save with `--out`):
```bash
node detector/cli.js contracts/ --json
node detector/cli.js contracts/ --md --out reports/scan-report.md
```
Run the detector's own unit tests (8/8 passing):
```bash
node detector/test/detector.test.js
```

### 4. Launch the Frontend Security Dashboard
```bash
cd frontend
npm run dev
```
Open the local Vite URL printed in the terminal to explore the interactive exploit simulator, in-browser Solidity scanner, side-by-side code comparison, and deployment guides.

---

## Documentation Guides

- [System Architecture](docs/ARCHITECTURE.md) — Module breakdown and data flow
- [Exploit Walkthrough](docs/EXPLOIT_WALKTHROUGH.md) — Step-by-step DAO-style reentrancy mechanics, CEI violation, recursive accounting, and fund recovery
- [Sepolia Deployment Guide](docs/SEPOLIA_DEPLOYMENT.md) — Faucets, RPC setup, `.env` safety, Hardhat deploy, Etherscan verification, and MetaMask connection
- [Remix IDE Guide](docs/REMIX_GUIDE.md) — Beginner walkthrough for deploying and reproducing the attack in Remix VM
- [Limitations & Slither](docs/LIMITATIONS.md) — Known limitations of lightweight static analysis, confidence levels, and optional Slither setup

---

## Known Limitations

The built-in detector (`detector/` and the browser scanner) uses lightweight structural/regex static analysis rather than a full compiler AST/CFG. It is ideal for rapid feedback and education, but may miss indirect reentrancy across internal helper functions or read-only reentrancy. See [docs/LIMITATIONS.md](docs/LIMITATIONS.md) for details and instructions on running **Slither** for deeper analysis.
