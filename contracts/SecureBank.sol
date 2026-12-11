// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title SecureBank
 * @notice Hardened bank contract protected against reentrancy attacks.
 *
 * @dev Uses defense-in-depth compared to `VulnerableBank`:
 *      1. Inherits OpenZeppelin's `ReentrancyGuard` and applies `nonReentrant` to `withdraw()`,
 *         which sets a storage mutex lock so any nested re-entry reverts immediately.
 *      2. Strictly follows the Checks-Effects-Interactions (CEI) pattern:
 *         `balances[msg.sender] = 0` is updated BEFORE the external `.call{value: bal}("")`.
 *         Even without `nonReentrant`, CEI prevents single-function reentrancy.
 */
contract SecureBank is ReentrancyGuard {
    /// @notice Tracks each depositor's ETH balance in wei.
    mapping(address => uint256) public balances;

    error ZeroDeposit();
    error InsufficientBalance();
    error TransferFailed();

    event Deposited(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);

    /**
     * @notice Deposit ETH into the bank.
     */
    function deposit() external payable {
        if (msg.value == 0) revert ZeroDeposit();
        balances[msg.sender] += msg.value;
        emit Deposited(msg.sender, msg.value);
    }

    /**
     * @notice Withdraw your entire deposited ETH balance safely.
     * @dev Compared to `VulnerableBank.withdraw()`:
     *      - `nonReentrant` blocks any recursive call into `withdraw()`.
     *      - State (`balances[msg.sender] = 0`) is updated BEFORE the external call,
     *        so even if an external call were somehow re-entered, balance is already 0.
     */
    function withdraw() external nonReentrant {
        // 1. Checks
        uint256 bal = balances[msg.sender];
        if (bal == 0) revert InsufficientBalance();

        // 2. Effects (State updated BEFORE external interaction)
        balances[msg.sender] = 0;

        // 3. Interactions (External call happens last)
        (bool success, ) = payable(msg.sender).call{value: bal}("");
        if (!success) revert TransferFailed();

        emit Withdrawn(msg.sender, bal);
    }

    /**
     * @notice Returns the total ETH held by this contract.
     */
    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }
}
