# Static Analysis Limitations & Future Improvements

`ReentrancyGuard Lab` includes a lightweight, zero-dependency static analyzer (`detector/`) and an in-browser TypeScript scanner (`frontend/src/services/reentrancyScanner.ts`). This document explains what our static analyzer can and cannot detect, how it compares to full AST/CFG tools like **Slither**, and how you can extend your security workflow.

---

## 1. How the Built-In Detector Works

The built-in `ReentrancyDetector` uses **pattern matching and lightweight structural parsing** (line-by-line function boundary tracking, regex-based external call detection, state-write ordering analysis, and modifier checks) to evaluate Solidity source code against **7 reentrancy rules**.

### Why Lightweight Static Analysis?
- **Zero external dependencies:** Runs instantly in Node.js and directly inside the browser (React dashboard) without requiring Python, `solc`, or Docker.
- **Educational clarity:** Maps directly to human-readable rules (CEI violations, missing `nonReentrant`, dangerous `.call{value:...}()`, cross-function/cross-contract risks) with line numbers and remediation examples.

---

## 2. Known Limitations

Because regex / AST-light analysis does not build a full compiler Abstract Syntax Tree (AST), Control-Flow Graph (CFG), or Data-Flow Graph (DFG), it has important limitations:

| Limitation | Impact | Example |
| :--- | :--- | :--- |
| **No Full Call-Graph Resolution** | May miss indirect reentrancy through helper/internal functions | `withdraw()` calls `_sendFunds()` which calls `.call{value:...}("")` before `balances[msg.sender] = 0` |
| **No Cross-Contract Type Resolution** | Cannot resolve external interface implementations at runtime | An external token or hook (`IERC777`, ERC-721 `onERC721Received`) calling back into a different function |
| **Read-Only Reentrancy** | Harder to detect without cross-function view dependency tracking | A `view` function (e.g., `getSharePrice()`) reading stale state while another function is mid-execution |
| **String/Comment Edge Cases** | Multi-line comments or unusual formatting can occasionally confuse line-based heuristics | Complex inline assembly (`assembly { ... }`) or macro-like patterns |
| **No Symbolic Execution / Formal Verification** | Cannot prove mathematical invariants or reachability | Knowing whether an external call target is truly untrusted or guaranteed safe (e.g., a hardcoded trusted vault) |

### Confidence Levels vs. Formal Verification
Our detector assigns **Confidence** (`HIGH`, `MEDIUM`, `LOW`) alongside **Severity** (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFO`):
- **HIGH confidence:** Clear, direct pattern within a single function (e.g., `.call{value: ...}("")` followed by `balances[msg.sender] = 0` without `nonReentrant`).
- **MEDIUM / LOW confidence:** Heuristic signals (e.g., external contract call with potential shared state or missing `nonReentrant` on a function that might only interact with a trusted contract).
- **Important:** A clean scan (`0 findings`) does **not** mathematically prove a contract is bug-free. Production smart contracts require full AST/CFG analysis, fuzzing, and formal audits.

---

## 3. Optional: Running Slither for Deeper AST/CFG Analysis

For production-grade static analysis, we recommend pairing this lab with **[Slither](https://github.com/crytic/slither)** (by Trail of Bits), which builds a full Solidity AST and SSA IR (SlithIR).

### Installation
```bash
pip install slither-analyzer
```
*(Requires Python 3.8+ and `solc` / `solc-select`.)*

### Running Slither on This Repository
```bash
slither . --detect reentrancy-eth,reentrancy-no-eth,reentrancy-benign,reentrancy-events
```

Slither will analyze `VulnerableBank.sol` and `SecureBank.sol` using full control-flow and data-dependency graphs, catching cross-function and internal-call reentrancy paths.

---

## 4. Future Improvements

- **Full Solidity Parser (`@solidity-parser/parser`):** Upgrade `detector/` to walk a real Solidity AST for accurate cross-function call graphs and state-variable dependency tracking.
- **Read-Only Reentrancy Rules:** Detect `view` functions reading state variables modified after external calls in other functions.
- **ERC-777 / ERC-721 / ERC-1155 Hook Awareness:** Flag token transfer callbacks (`tokensReceived`, `onERC721Received`, `onERC1155Received`) as potential reentrancy vectors.
- **Foundry / Echidna Fuzzing Integration:** Add property-based invariant tests (`invariant_solvency`) alongside Hardhat unit tests.
