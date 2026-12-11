import { AttackStepTrace, LabEvent, LabSimState } from '../types';

function nowTime(): string {
  return new Date().toLocaleTimeString([], { hour12: false });
}

function fakeTxHash(seed: number): string {
  const hex = (seed * 2654435761).toString(16).padStart(8, '0');
  return `0x${hex}${'a3f9c21e84b7d012'.slice(0, 8)}...${hex.slice(0, 4)}`;
}

export function createInitialSimState(): LabSimState {
  return {
    vulnerableBankAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
    secureBankAddress: '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512',
    attackerAddress: '0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0',
    vulnerableBankBalance: 5,
    secureBankBalance: 5,
    attackerLootBalance: 0,
    userBalanceInVulnerable: 0,
    userBalanceInSecure: 0,
    victimBalanceInVulnerable: 5,
    victimBalanceInSecure: 5,
    attackExecutedOnVulnerable: false,
    attackAttemptedOnSecure: false,
    events: [
      {
        id: 'init-1',
        timestamp: nowTime(),
        contract: 'EVM',
        eventName: 'LabInitialized',
        details: 'Seeded VulnerableBank (5.00 ETH) & SecureBank (5.00 ETH) from victim deposits.',
        type: 'info',
      },
    ],
    traces: [],
  };
}

export function simulateDeposit(
  state: LabSimState,
  target: 'vulnerable' | 'secure',
  amountEth: number
): LabSimState {
  if (amountEth <= 0) return state;

  const contractName = target === 'vulnerable' ? 'VulnerableBank' : 'SecureBank';
  const event: LabEvent = {
    id: `dep-${Date.now()}`,
    timestamp: nowTime(),
    contract: contractName,
    eventName: 'Deposited',
    details: `User deposited ${amountEth.toFixed(2)} ETH into ${contractName}.`,
    type: 'success',
    txHash: fakeTxHash(Date.now()),
  };

  if (target === 'vulnerable') {
    return {
      ...state,
      vulnerableBankBalance: +(state.vulnerableBankBalance + amountEth).toFixed(4),
      userBalanceInVulnerable: +(state.userBalanceInVulnerable + amountEth).toFixed(4),
      events: [event, ...state.events],
    };
  }

  return {
    ...state,
    secureBankBalance: +(state.secureBankBalance + amountEth).toFixed(4),
    userBalanceInSecure: +(state.userBalanceInSecure + amountEth).toFixed(4),
    events: [event, ...state.events],
  };
}

export function simulateWithdraw(
  state: LabSimState,
  target: 'vulnerable' | 'secure'
): LabSimState {
  const contractName = target === 'vulnerable' ? 'VulnerableBank' : 'SecureBank';
  const userBal =
    target === 'vulnerable' ? state.userBalanceInVulnerable : state.userBalanceInSecure;
  const bankBal =
    target === 'vulnerable' ? state.vulnerableBankBalance : state.secureBankBalance;

  if (userBal <= 0) {
    return {
      ...state,
      events: [
        {
          id: `wd-err-${Date.now()}`,
          timestamp: nowTime(),
          contract: contractName,
          eventName: 'Revert',
          details: 'withdraw() reverted: "Insufficient balance" (user balance is 0 ETH).',
          type: 'revert',
        },
        ...state.events,
      ],
    };
  }

  if (bankBal < userBal) {
    return {
      ...state,
      events: [
        {
          id: `wd-insolv-${Date.now()}`,
          timestamp: nowTime(),
          contract: contractName,
          eventName: 'Revert',
          details: `withdraw() reverted: Bank insolvent (has ${bankBal.toFixed(2)} ETH, user owed ${userBal.toFixed(2)} ETH).`,
          type: 'revert',
        },
        ...state.events,
      ],
    };
  }

  const event: LabEvent = {
    id: `wd-${Date.now()}`,
    timestamp: nowTime(),
    contract: contractName,
    eventName: 'Withdrawn',
    details: `User legitimately withdrew ${userBal.toFixed(2)} ETH from ${contractName}.`,
    type: 'success',
    txHash: fakeTxHash(Date.now()),
  };

  if (target === 'vulnerable') {
    return {
      ...state,
      vulnerableBankBalance: +(state.vulnerableBankBalance - userBal).toFixed(4),
      userBalanceInVulnerable: 0,
      events: [event, ...state.events],
    };
  }

  return {
    ...state,
    secureBankBalance: +(state.secureBankBalance - userBal).toFixed(4),
    userBalanceInSecure: 0,
    events: [event, ...state.events],
  };
}

export function simulateVulnerableAttack(
  state: LabSimState,
  seedEth: number,
  maxIterations: number
): LabSimState {
  const txHash = fakeTxHash(Date.now());
  const traces: AttackStepTrace[] = [];
  const newEvents: LabEvent[] = [];

  let bankBal = state.vulnerableBankBalance;
  let attackerBal = state.attackerLootBalance;

  newEvents.push({
    id: `atk-start-${Date.now()}`,
    timestamp: nowTime(),
    contract: 'ReentrancyAttacker',
    eventName: 'AttackStarted',
    details: `Target: VulnerableBank | Seed: ${seedEth.toFixed(2)} ETH | Initial Bank: ${bankBal.toFixed(2)} ETH`,
    type: 'attack',
    txHash,
  });

  // Step 1: Deposit seedEth
  bankBal = +(bankBal + seedEth).toFixed(4);
  traces.push({
    step: 1,
    depth: 1,
    caller: 'ReentrancyAttacker',
    target: 'VulnerableBank',
    action: 'deposit()',
    amountEth: seedEth,
    bankBalanceAfter: bankBal,
    attackerBalanceAfter: attackerBal,
    recordedBalanceInMapping: seedEth,
    status: 'EXECUTED',
    note: `Attacker deposits ${seedEth} ETH. balances[attacker] = ${seedEth} ETH.`,
  });

  // Step 2: Initial withdraw() + recursive re-entry
  let iter = 0;
  let stepNum = 2;

  while (iter <= maxIterations && bankBal >= seedEth) {
    const depth = iter + 1;
    bankBal = +(bankBal - seedEth).toFixed(4);
    attackerBal = +(attackerBal + seedEth).toFixed(4);

    traces.push({
      step: stepNum++,
      depth,
      caller: iter === 0 ? 'ReentrancyAttacker' : 'Attacker.receive()',
      target: 'VulnerableBank',
      action: iter === 0 ? 'withdraw()' : `re-enter withdraw() #${iter}`,
      amountEth: seedEth,
      bankBalanceAfter: bankBal,
      attackerBalanceAfter: attackerBal,
      recordedBalanceInMapping: seedEth, // Still NOT zeroed!
      status: 'EXECUTED',
      note:
        iter === 0
          ? `VulnerableBank sends ${seedEth} ETH BEFORE zeroing balances[attacker].`
          : `Re-entry #${iter}: balances[attacker] is STILL ${seedEth} ETH! Sends another ${seedEth} ETH.`,
    });

    if (iter > 0) {
      newEvents.push({
        id: `atk-step-${Date.now()}-${iter}`,
        timestamp: nowTime(),
        contract: 'ReentrancyAttacker',
        eventName: 'ReentrancyStep',
        details: `Iteration #${iter}: Drained ${seedEth.toFixed(2)} ETH | Remaining Bank: ${bankBal.toFixed(2)} ETH`,
        type: 'attack',
        txHash,
      });
    }

    if (bankBal < seedEth || iter >= maxIterations) {
      break;
    }
    iter++;
  }

  newEvents.push({
    id: `atk-done-${Date.now()}`,
    timestamp: nowTime(),
    contract: 'ReentrancyAttacker',
    eventName: 'AttackCompleted',
    details: `Drained VulnerableBank to ${bankBal.toFixed(2)} ETH! Total Attacker Loot: ${attackerBal.toFixed(2)} ETH (${iter} recursive re-entries).`,
    type: 'attack',
    txHash,
  });

  return {
    ...state,
    vulnerableBankBalance: bankBal,
    attackerLootBalance: attackerBal,
    attackExecutedOnVulnerable: true,
    events: [...newEvents.reverse(), ...state.events],
    traces,
  };
}

export function simulateSecureAttack(
  state: LabSimState,
  seedEth: number
): LabSimState {
  const txHash = fakeTxHash(Date.now() + 99);
  const bankBefore = state.secureBankBalance;

  const traces: AttackStepTrace[] = [
    {
      step: 1,
      depth: 1,
      caller: 'ReentrancyAttacker',
      target: 'SecureBank',
      action: 'deposit()',
      amountEth: seedEth,
      bankBalanceAfter: +(bankBefore + seedEth).toFixed(4),
      attackerBalanceAfter: state.attackerLootBalance,
      recordedBalanceInMapping: seedEth,
      status: 'EXECUTED',
      note: `Attacker deposits ${seedEth} ETH into SecureBank.`,
    },
    {
      step: 2,
      depth: 1,
      caller: 'ReentrancyAttacker',
      target: 'SecureBank',
      action: 'withdraw() [nonReentrant lock ACQUIRED]',
      amountEth: seedEth,
      bankBalanceAfter: bankBefore,
      attackerBalanceAfter: +(state.attackerLootBalance + seedEth).toFixed(4),
      recordedBalanceInMapping: 0,
      status: 'EXECUTED',
      note: `SecureBank sets balances[attacker] = 0 FIRST (CEI) and acquires _status = _ENTERED mutex before sending ${seedEth} ETH.`,
    },
    {
      step: 3,
      depth: 2,
      caller: 'Attacker.receive()',
      target: 'SecureBank',
      action: 're-enter withdraw()',
      amountEth: 0,
      bankBalanceAfter: bankBefore,
      attackerBalanceAfter: state.attackerLootBalance,
      recordedBalanceInMapping: 0,
      status: 'REVERTED',
      note: `REVERTED: ReentrancyGuardReentrantCall()! Entire transaction rolls back atomically; SecureBank keeps ${bankBefore.toFixed(2)} ETH.`,
    },
  ];

  const revertEvent: LabEvent = {
    id: `sec-rev-${Date.now()}`,
    timestamp: nowTime(),
    contract: 'SecureBank',
    eventName: 'TxReverted (ReentrancyGuard)',
    details: `Attack REJECTED: ReentrancyGuardReentrantCall(). SecureBank balance remains ${bankBefore.toFixed(2)} ETH.`,
    type: 'revert',
    txHash,
  };

  return {
    ...state,
    attackAttemptedOnSecure: true,
    events: [revertEvent, ...state.events],
    traces,
  };
}

export function simulateRecoverLoot(state: LabSimState): LabSimState {
  if (state.attackerLootBalance <= 0) return state;
  const loot = state.attackerLootBalance;
  return {
    ...state,
    attackerLootBalance: 0,
    events: [
      {
        id: `loot-${Date.now()}`,
        timestamp: nowTime(),
        contract: 'ReentrancyAttacker',
        eventName: 'LootRecovered',
        details: `Recovered ${loot.toFixed(2)} ETH from ReentrancyAttacker to owner wallet.`,
        type: 'info',
        txHash: fakeTxHash(Date.now()),
      },
      ...state.events,
    ],
  };
}
