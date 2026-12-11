# ReentrancyGuard Lab — Static Scan Report

- **Scanner:** ReentrancyDetector v1.0.0
- **Scanned At:** 2026-12-11T03:05:38.149Z
- **Files Scanned:** 3
- **Total Findings:** 6

> **Disclaimer:** Static pattern analysis identifies suspicious code patterns and potential reentrancy risks; it does not prove a contract is exploitable without manual review or dynamic testing.

## Summary

| Metric | Count |
| --- | ---: |
| Critical | 1 |
| High | 3 |
| Medium | 2 |
| Low | 0 |
| Files Clean | 1 |
| Files With Findings | 2 |

## Scanned Files

- `contracts/ReentrancyAttacker.sol`
- `contracts/SecureBank.sol`
- `contracts/VulnerableBank.sol`

## Findings

### 1. Potential Cross-Contract Reentrancy (State Modified After External Call) (`RULE-6`)

- **File:** `contracts/ReentrancyAttacker.sol` (Line 100)
- **Function:** `ReentrancyAttacker.attack()`
- **Severity:** **High** | **Confidence:** **High**

**Source Snippet:**
```solidity
targetBank.getBalance()
```

**Explanation:** Static analysis detected state modification of [attackActive, activeDepositAmount] (L109, L110) after an external call (getBalance) at line 100. Note: Static pattern analysis identifies suspicious code patterns and potential reentrancy risks; it does not prove exploitability without manual review or dynamic testing.

**Why It Is Dangerous:** Modifying contract state after an external interaction leaves state inconsistent during the external call, creating single-function or cross-function reentrancy risk.

**Remediation:** Move all state updates before external calls (Checks-Effects-Interactions) and protect state-changing external-call functions with nonReentrant.

<details>
<summary>Secure Example</summary>

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract SecureBank is ReentrancyGuard {
    mapping(address => uint256) public balances;

    function withdraw() external nonReentrant {
        uint256 bal = balances[msg.sender];
        require(bal > 0, "Insufficient balance");

        // Effects: update state BEFORE external interaction (CEI pattern)
        balances[msg.sender] = 0;

        // Interactions: external call happens last
        (bool ok, ) = payable(msg.sender).call{value: bal}("");
        require(ok, "Transfer failed");
    }
}
```
</details>

### 2. Potential Cross-Contract Reentrancy (State Modified After External Call) (`RULE-6`)

- **File:** `contracts/ReentrancyAttacker.sol` (Line 104)
- **Function:** `ReentrancyAttacker.attack()`
- **Severity:** **High** | **Confidence:** **High**

**Source Snippet:**
```solidity
targetBank.deposit{value: msg.value}();
```

**Explanation:** Static analysis detected state modification of [attackActive, activeDepositAmount] (L109, L110) after an external call (deposit) at line 104. Note: Static pattern analysis identifies suspicious code patterns and potential reentrancy risks; it does not prove exploitability without manual review or dynamic testing.

**Why It Is Dangerous:** Modifying contract state after an external interaction leaves state inconsistent during the external call, creating single-function or cross-function reentrancy risk.

**Remediation:** Move all state updates before external calls (Checks-Effects-Interactions) and protect state-changing external-call functions with nonReentrant.

<details>
<summary>Secure Example</summary>

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract SecureBank is ReentrancyGuard {
    mapping(address => uint256) public balances;

    function withdraw() external nonReentrant {
        uint256 bal = balances[msg.sender];
        require(bal > 0, "Insufficient balance");

        // Effects: update state BEFORE external interaction (CEI pattern)
        balances[msg.sender] = 0;

        // Interactions: external call happens last
        (bool ok, ) = payable(msg.sender).call{value: bal}("");
        require(ok, "Transfer failed");
    }
}
```
</details>

### 3. Potential Cross-Contract Reentrancy (State Modified After External Call) (`RULE-6`)

- **File:** `contracts/ReentrancyAttacker.sol` (Line 107)
- **Function:** `ReentrancyAttacker.attack()`
- **Severity:** **High** | **Confidence:** **High**

**Source Snippet:**
```solidity
targetBank.withdraw();
```

**Explanation:** Static analysis detected state modification of [attackActive, activeDepositAmount] (L109, L110) after an external call (withdraw) at line 107. Note: Static pattern analysis identifies suspicious code patterns and potential reentrancy risks; it does not prove exploitability without manual review or dynamic testing.

**Why It Is Dangerous:** Modifying contract state after an external interaction leaves state inconsistent during the external call, creating single-function or cross-function reentrancy risk.

**Remediation:** Move all state updates before external calls (Checks-Effects-Interactions) and protect state-changing external-call functions with nonReentrant.

<details>
<summary>Secure Example</summary>

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract SecureBank is ReentrancyGuard {
    mapping(address => uint256) public balances;

    function withdraw() external nonReentrant {
        uint256 bal = balances[msg.sender];
        require(bal > 0, "Insufficient balance");

        // Effects: update state BEFORE external interaction (CEI pattern)
        balances[msg.sender] = 0;

        // Interactions: external call happens last
        (bool ok, ) = payable(msg.sender).call{value: bal}("");
        require(ok, "Transfer failed");
    }
}
```
</details>

### 4. Unguarded External Contract Interaction (`RULE-6`)

- **File:** `contracts/ReentrancyAttacker.sol` (Line 137)
- **Function:** `ReentrancyAttacker.receive()`
- **Severity:** **Medium** | **Confidence:** **Low**

**Source Snippet:**
```solidity
targetBank.withdraw();
```

**Explanation:** Function 'receive' invokes external contract method 'withdraw' at line 137 in a state-changing function without nonReentrant. Note: Static pattern analysis identifies suspicious code patterns and potential reentrancy risks; it does not prove exploitability without manual review or dynamic testing.

**Why It Is Dangerous:** Untrusted or upgradeable external contracts can call back into this contract or other state-sharing functions mid-execution.

**Remediation:** Apply nonReentrant to state-changing functions that interact with external contracts and follow Checks-Effects-Interactions.

<details>
<summary>Secure Example</summary>

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract SecureBank is ReentrancyGuard {
    mapping(address => uint256) public balances;

    function withdraw() external nonReentrant {
        uint256 bal = balances[msg.sender];
        require(bal > 0, "Insufficient balance");

        // Effects: update state BEFORE external interaction (CEI pattern)
        balances[msg.sender] = 0;

        // Interactions: external call happens last
        (bool ok, ) = payable(msg.sender).call{value: bal}("");
        require(ok, "Transfer failed");
    }
}
```
</details>

### 5. Low-Level External Call Without Reentrancy Guard (`RULE-4`)

- **File:** `contracts/ReentrancyAttacker.sol` (Line 148)
- **Function:** `ReentrancyAttacker.withdrawLoot()`
- **Severity:** **Medium** | **Confidence:** **Medium**

**Source Snippet:**
```solidity
(bool success, ) = payable(owner).call{value: balance}("");
```

**Explanation:** Function 'withdrawLoot' performs a low-level .call() at line 148 without a nonReentrant modifier. Note: Static pattern analysis identifies suspicious code patterns and potential reentrancy risks; it does not prove exploitability without manual review or dynamic testing.

**Why It Is Dangerous:** Low-level .call{value: ...}() forwards all available gas by default, allowing the recipient contract to execute arbitrary logic or re-enter other unguarded functions.

**Remediation:** Add the nonReentrant modifier from OpenZeppelin ReentrancyGuard and verify the return value of .call().

<details>
<summary>Secure Example</summary>

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract SecureBank is ReentrancyGuard {
    mapping(address => uint256) public balances;

    function withdraw() external nonReentrant {
        uint256 bal = balances[msg.sender];
        require(bal > 0, "Insufficient balance");

        // Effects: update state BEFORE external interaction (CEI pattern)
        balances[msg.sender] = 0;

        // Interactions: external call happens last
        (bool ok, ) = payable(msg.sender).call{value: bal}("");
        require(ok, "Transfer failed");
    }
}
```
</details>

### 6. Reentrancy in Withdrawal Function (CEI Violation) (`RULE-3`)

- **File:** `contracts/VulnerableBank.sol` (Line 53)
- **Function:** `VulnerableBank.withdraw()`
- **Severity:** **Critical** | **Confidence:** **High**

**Source Snippet:**
```solidity
(bool success, ) = payable(msg.sender).call{value: bal}("");
```

**Explanation:** Static analysis detected an external call (call) in withdrawal function 'withdraw' at line 53 before state variable(s) [balances] are updated (L57). No nonReentrant guard was detected on this function. Note: Static pattern analysis identifies suspicious code patterns and potential reentrancy risks; it does not prove exploitability without manual review or dynamic testing.

**Why It Is Dangerous:** If the recipient is a smart contract, its receive() or fallback() function executes before the sender balance is reduced, potentially allowing recursive re-entry to drain funds.

**Remediation:** Follow the Checks-Effects-Interactions (CEI) pattern by updating user balances before making external calls, and add OpenZeppelin ReentrancyGuard (nonReentrant).

<details>
<summary>Secure Example</summary>

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract SecureBank is ReentrancyGuard {
    mapping(address => uint256) public balances;

    function withdraw() external nonReentrant {
        uint256 bal = balances[msg.sender];
        require(bal > 0, "Insufficient balance");

        // Effects: update state BEFORE external interaction (CEI pattern)
        balances[msg.sender] = 0;

        // Interactions: external call happens last
        (bool ok, ) = payable(msg.sender).call{value: bal}("");
        require(ok, "Transfer failed");
    }
}
```
</details>

