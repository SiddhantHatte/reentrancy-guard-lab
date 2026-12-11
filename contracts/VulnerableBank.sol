// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title VulnerableBank
 * @notice EDUCATIONAL CONTRACT ONLY — INTENTIONALLY VULNERABLE TO REENTRANCY.
 *         Do NOT deploy this contract with real funds on mainnet.
 *
 * @dev Demonstrates how violating the Checks-Effects-Interactions (CEI) pattern
 *      allows a malicious contract to re-enter `withdraw()` before its balance
 *      is updated, draining ETH that belongs to other depositors.
 */
contract VulnerableBank {
    /// @notice Tracks each depositor's ETH balance in wei.
    mapping(address => uint256) public balances;

    event Deposited(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);

    /**
     * @notice Deposit ETH into the bank.
     */
    function deposit() external payable {
        require(msg.value > 0, "Deposit must be greater than 0");
        balances[msg.sender] += msg.value;
        emit Deposited(msg.sender, msg.value);
    }

    /**
     * @notice Withdraw your entire deposited ETH balance.
     * @dev VULNERABILITY EXPLANATION:
     *      1. CHECK: `uint256 bal = balances[msg.sender]; require(bal > 0, ...);`
     *         At this point, the attacker's balance is still > 0.
     *      2. INTERACTION (WRONG ORDER!): `payable(msg.sender).call{value: bal}("")`
     *         Sending ETH via `.call` transfers execution control to `msg.sender`.
     *         If `msg.sender` is a smart contract, its `receive()` or `fallback()`
     *         function runs immediately. Inside `receive()`, the attacker can call
     *         `VulnerableBank.withdraw()` again!
     *      3. EFFECT (TOO LATE!): `balances[msg.sender] = 0;`
     *         Because state is updated AFTER the external call, every re-entrant
     *         call sees the original `balances[msg.sender]` and passes the check
     *         again, draining the contract's ETH until the bank is empty or the
     *         attacker stops.
     *         Note: Using `= 0` (assignment) instead of `-= bal` also avoids
     *         Solidity 0.8+ arithmetic underflow reverts when the call stack unwinds.
     */
    function withdraw() external {
        // 1. Check
        uint256 bal = balances[msg.sender];
        require(bal > 0, "Insufficient balance");

        // 2. Interaction BEFORE Effect (Reentrancy Vulnerability!)
        (bool success, ) = payable(msg.sender).call{value: bal}("");
        require(success, "ETH transfer failed");

        // 3. Effect (Updated too late — attacker already re-entered above)
        balances[msg.sender] = 0;

        emit Withdrawn(msg.sender, bal);
    }

    /**
     * @notice Returns the total ETH held by this contract.
     */
    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }
}
