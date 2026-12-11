# System Architecture — ReentrancyGuard Lab

**ReentrancyGuard Lab** is a full-stack smart contract security workbench designed to demonstrate, exploit, statically detect, and defend against Ethereum reentrancy vulnerabilities.

---

## 1. High-Level Architecture

```mermaid
flowchart TB
    subgraph Contracts["1. Smart Contracts & Hardhat (contracts/, scripts/, test/)"]
        VB["VulnerableBank.sol\n(CEI Violation)"]
        RA["ReentrancyAttacker.sol\n(Recursive Exploit)"]
        SB["SecureBank.sol\n(ReentrancyGuard + CEI)"]
        RA -->|".deposit() + .withdraw() loop"| VB
        RA -.->|"Reverts on nonReentrant"| SB
    end

    subgraph Detector["2. Automated Detector Engine (detector/, reports/)"]
        CLI["detector/cli.js\n(CLI & JSON/MD Reports)"]
        SCAN["detector/scanner.js\n(ReentrancyDetector)"]
        RULES["detector/rules/reentrancyRules.js\n(7 Static Analysis Rules)"]
        CLI --> SCAN --> RULES
        SCAN -->|"Scans .sol files"| Contracts
    end

    subgraph Frontend["3. Interactive Dashboard (frontend/)"]
        UI["React + Vite + Tailwind UI"]
        W3["ethers.js / MetaMask\n(Local Hardhat or Sepolia)"]
        BROWSER_SCAN["reentrancyScanner.ts\n(In-Browser 7-Rule Scanner)"]
        UI --> W3 --> Contracts
        UI --> BROWSER_SCAN
    end
```

---

## 2. Module Breakdown

### A. Smart Contracts & Hardhat (`contracts/`, `scripts/`, `test/`)
- **`contracts/VulnerableBank.sol`**: Intentionally vulnerable ETH vault (`deposit()`, `withdraw()`, `getBalance()`, `balances` mapping). Sends ETH via `payable(msg.sender).call{value: bal}("")` **before** setting `balances[msg.sender] = 0`, violating Checks-Effects-Interactions.
- **`contracts/ReentrancyAttacker.sol`**: Educational exploit contract targeting a configured lab bank address. Uses `attack()` to deposit ETH and trigger `withdraw()`, while `receive()` recursively re-enters `withdraw()` up to `maxIterations`. Includes `withdrawLoot()` (`onlyOwner`) for fund recovery.
- **`contracts/SecureBank.sol`**: Hardened ETH vault inheriting OpenZeppelin's `ReentrancyGuard`. Uses both the `nonReentrant` modifier and strict Checks-Effects-Interactions ordering.
- **`scripts/`**:
  - `deploy-vulnerable.js`: Deploys `VulnerableBank` and `ReentrancyAttacker`.
  - `deploy-secure.js`: Deploys `SecureBank`.
  - `demo-exploit.js`: Runs an end-to-end local simulation draining `VulnerableBank` and proving `SecureBank` rejects the same attack.
- **`test/`**: Hardhat Mocha/Chai test suites (`vulnerable-bank.test.js`, `secure-bank.test.js`) verifying deposits, normal withdrawals, exploit success on `VulnerableBank`, and exploit rejection on `SecureBank`.

### B. Automated Reentrancy Detector (`detector/`, `reports/`)
- **`detector/scanner.js`**: Pure Node.js static analyzer (`ReentrancyDetector`) that parses Solidity source files, directories, or raw source strings into function blocks and evaluates them against 7 reentrancy rules.
- **`detector/rules/reentrancyRules.js`**: Implements all 7 detection rules:
  1. External ETH transfers & external contract calls (`.call{value:...}`, `.transfer()`, `.send()`, external calls)
  2. State variable updates occurring after external calls
  3. Withdrawal functions performing external calls before updating user balances
  4. Dangerous low-level call patterns (`call{value: amount}()`)
  5. Missing `nonReentrant` protection on state-changing external-call functions
  6. Cross-function / external-contract reentrancy risk
  7. Unsafe fallback / `receive()` reentrancy patterns
- **`detector/cli.js`**: CLI entrypoint supporting single-file or directory scanning, `--json` output, and Markdown/JSON report generation.
- **`reports/`**: Pre-generated sample scan reports (`sample-scan-report.json`, `sample-scan-report.md`).

### C. Frontend Security Dashboard (`frontend/`)
- Built with **React, TypeScript, Vite, Tailwind CSS, and ethers.js**.
- **Modules:**
  - **Overview & Exploit Simulator:** Interactive step-by-step visualization of recursive reentrancy and live on-chain interaction (local Hardhat or Sepolia via MetaMask).
  - **In-Browser Static Analyzer:** TypeScript implementation (`frontend/src/services/reentrancyScanner.ts`) of the 7 detection rules with preset loaders (`VulnerableBank`, `SecureBank`, custom paste/upload), severity & confidence badges, line-level highlights, and JSON / Print-PDF report export.
  - **Side-by-Side Comparison:** Annotated comparison of `VulnerableBank.withdraw()` vs. `SecureBank.withdraw()`.
  - **Built-in Guides:** Beginner-friendly walkthroughs for Remix IDE and Sepolia deployment.

---

## 3. Data Flow

1. **On-Chain Lab Flow:**
   - User or script deploys `VulnerableBank` / `SecureBank` / `ReentrancyAttacker` to Hardhat or Sepolia.
   - Frontend or Hardhat scripts send transactions (`deposit`, `attack`, `withdraw`, `withdrawLoot`) via `ethers.js` and display updated balances and emitted events (`Deposited`, `Withdrawn`, `AttackStarted`, `ReentrancyStep`, `AttackCompleted`, `LootRecovered`).
2. **Static Analysis Flow:**
   - **CLI:** `node detector/cli.js <target>` reads `.sol` files → `ReentrancyDetector` evaluates 7 rules → outputs terminal summary, JSON, or Markdown report.
   - **Browser:** User pastes/uploads `.sol` code or selects a preset → `reentrancyScanner.ts` evaluates the same 7 rules client-side → renders findings, remediation snippets, and downloadable JSON/PDF reports.
