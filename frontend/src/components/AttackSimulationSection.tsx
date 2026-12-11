import React, { useState } from 'react';
import {
  Flame,
  Wallet,
  RotateCcw,
  Coins,
  AlertOctagon,
  CheckCircle2,
  Activity,
  Cpu,
} from 'lucide-react';
import { ExecutionMode, LabSimState, WalletState } from '../types';
import { runLiveAttack, switchToNetwork } from '../services/web3Client';

interface AttackSimulationSectionProps {
  mode: ExecutionMode;
  onModeChange: (mode: ExecutionMode) => void;
  simState: LabSimState;
  wallet: WalletState;
  onConnectWallet: () => void;
  onRunVulnerableAttack: (seedEth: number, maxIterations: number) => void;
  onRunSecureAttack: (seedEth: number) => void;
  onRecoverLoot: () => void;
  onResetSim: () => void;
}

export const AttackSimulationSection: React.FC<AttackSimulationSectionProps> = ({
  mode,
  onModeChange,
  simState,
  wallet,
  onConnectWallet,
  onRunVulnerableAttack,
  onRunSecureAttack,
  onRecoverLoot,
  onResetSim,
}) => {
  const [targetBank, setTargetBank] = useState<'vulnerable' | 'secure'>('vulnerable');
  const [seedEth, setSeedEth] = useState('1');
  const [maxIterations, setMaxIterations] = useState(5);
  const [liveAttackerAddr, setLiveAttackerAddr] = useState(simState.attackerAddress);
  const [txStatus, setTxStatus] = useState<string>('Ready to execute controlled reentrancy.');
  const [busy, setBusy] = useState(false);

  const bankBefore =
    targetBank === 'vulnerable' ? simState.vulnerableBankBalance : simState.secureBankBalance;

  const handleExecuteAttack = async () => {
    const seed = parseFloat(seedEth);
    if (isNaN(seed) || seed < 0.1) {
      setTxStatus('Seed amount must be >= 0.1 ETH.');
      return;
    }

    if (mode === 'simulation') {
      if (targetBank === 'vulnerable') {
        onRunVulnerableAttack(seed, maxIterations);
        setTxStatus(
          `Exploit executed on VulnerableBank with ${seed} ETH seed (max ${maxIterations} iterations).`
        );
      } else {
        onRunSecureAttack(seed);
        setTxStatus(
          `Exploit against SecureBank REVERTED by ReentrancyGuardReentrantCall().`
        );
      }
      return;
    }

    if (!wallet.connected) {
      setTxStatus('Please connect MetaMask before running a live RPC attack.');
      return;
    }

    if (wallet.chainId === 1) {
      setTxStatus('Blocked: Never run lab exploits on Ethereum Mainnet. Switch to Localhost or Sepolia.');
      return;
    }

    setBusy(true);
    setTxStatus('Broadcasting ReentrancyAttacker.attack() transaction...');
    try {
      const hash = await runLiveAttack(liveAttackerAddr, seedEth, maxIterations);
      setTxStatus(`Live attack transaction confirmed: ${hash}`);
    } catch (err) {
      setTxStatus(err instanceof Error ? err.message : 'Live attack reverted or failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Mode Switcher */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-red-500" />
            <h1 className="text-xl font-semibold text-zinc-900 dark:text-white">
              Attack Simulation
            </h1>
          </div>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Execute the controlled recursive{' '}
            <code className="font-mono text-xs">ReentrancyAttacker.attack()</code> flow in Local Lab
            Simulation or via MetaMask on Hardhat Localhost / Sepolia.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-zinc-200 dark:border-charcoal-700 bg-zinc-100 dark:bg-charcoal-800 p-1">
          <button
            onClick={() => onModeChange('simulation')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              mode === 'simulation'
                ? 'bg-white dark:bg-charcoal-900 text-zinc-900 dark:text-white shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            Local Lab Sim
          </button>
          <button
            onClick={() => onModeChange('metamask')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              mode === 'metamask'
                ? 'bg-white dark:bg-charcoal-900 text-zinc-900 dark:text-white shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            MetaMask / RPC
          </button>
        </div>
      </div>

      {/* Wallet & Network Bar */}
      <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-2.5 h-2.5 rounded-full ${
              wallet.connected ? 'bg-emerald-500' : 'bg-zinc-400'
            }`}
          />
          <div>
            <div className="text-xs font-medium text-zinc-900 dark:text-white">
              {wallet.connected
                ? `Connected: ${wallet.address?.slice(0, 6)}...${wallet.address?.slice(-4)} (${wallet.balanceEth} ETH)`
                : 'MetaMask Not Connected'}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              Network: <span className="font-mono">{wallet.networkName}</span>
              {wallet.error && (
                <span className="ml-2 text-red-500 font-medium">{wallet.error}</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {wallet.connected && (
            <>
              <button
                onClick={() => switchToNetwork('localhost').catch(() => {})}
                className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-charcoal-600 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-charcoal-700"
              >
                Switch Localhost
              </button>
              <button
                onClick={() => switchToNetwork('sepolia').catch(() => {})}
                className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-charcoal-600 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-charcoal-700"
              >
                Switch Sepolia
              </button>
            </>
          )}
          <button
            onClick={onConnectWallet}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:opacity-90"
          >
            <Wallet className="w-3.5 h-3.5" />
            {wallet.connected ? 'Refresh Wallet' : 'Connect MetaMask'}
          </button>
        </div>
      </div>

      {/* Controls + Balance Readout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
            Exploit Parameters
          </h2>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Target Contract
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setTargetBank('vulnerable')}
                className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                  targetBank === 'vulnerable'
                    ? 'border-red-500 bg-red-600/10 text-red-600 dark:text-red-400'
                    : 'border-zinc-200 dark:border-charcoal-700 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                VulnerableBank
              </button>
              <button
                onClick={() => setTargetBank('secure')}
                className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                  targetBank === 'secure'
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : 'border-zinc-200 dark:border-charcoal-700 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                SecureBank
              </button>
            </div>
          </div>

          {mode === 'metamask' && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                ReentrancyAttacker Contract Address
              </label>
              <input
                type="text"
                value={liveAttackerAddr}
                onChange={(e) => setLiveAttackerAddr(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-charcoal-600 bg-zinc-50 dark:bg-charcoal-900 font-mono text-xs"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Attack Seed (ETH)
              </label>
              <input
                type="number"
                min="0.5"
                step="0.5"
                value={seedEth}
                onChange={(e) => setSeedEth(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-charcoal-600 bg-zinc-50 dark:bg-charcoal-900 font-mono text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Max Re-entries
              </label>
              <input
                type="number"
                min="1"
                max="20"
                value={maxIterations}
                onChange={(e) => setMaxIterations(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-charcoal-600 bg-zinc-50 dark:bg-charcoal-900 font-mono text-sm"
              />
            </div>
          </div>

          <button
            onClick={handleExecuteAttack}
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors disabled:opacity-50"
          >
            <Flame className="w-4 h-4" />
            Execute Reentrancy Attack
          </button>

          <div className="flex gap-2">
            <button
              onClick={onRecoverLoot}
              disabled={mode === 'simulation' && simState.attackerLootBalance <= 0}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-charcoal-600 hover:bg-zinc-100 dark:hover:bg-charcoal-700 text-xs font-medium disabled:opacity-40"
            >
              <Coins className="w-3.5 h-3.5" />
              withdrawLoot()
            </button>
            <button
              onClick={onResetSim}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-charcoal-600 hover:bg-zinc-100 dark:hover:bg-charcoal-700 text-xs font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          <div className="p-3 rounded-lg bg-zinc-100 dark:bg-charcoal-900 border border-zinc-200 dark:border-charcoal-700 font-mono text-[11px] text-zinc-700 dark:text-zinc-300 break-all">
            {txStatus}
          </div>
        </div>

        {/* Balance Before/After & Call Trace */}
        <div className="lg:col-span-2 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-4">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                VulnerableBank Balance
              </div>
              <div className="mt-1 text-2xl font-mono font-semibold text-zinc-900 dark:text-white">
                {simState.vulnerableBankBalance.toFixed(2)} ETH
              </div>
              <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                Initial seeded: 5.00 ETH
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-4">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">SecureBank Balance</div>
              <div className="mt-1 text-2xl font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                {simState.secureBankBalance.toFixed(2)} ETH
              </div>
              <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                Protected by nonReentrant
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-4">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Attacker Loot Balance
              </div>
              <div className="mt-1 text-2xl font-mono font-semibold text-red-600 dark:text-red-400">
                {simState.attackerLootBalance.toFixed(2)} ETH
              </div>
              <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                Target selected: {bankBefore.toFixed(2)} ETH
              </div>
            </div>
          </div>

          {/* Step-by-Step EVM Call Stack Trace */}
          <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-200 dark:border-charcoal-700 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-white">
                <Activity className="w-4 h-4 text-red-500" />
                EVM Call Stack Trace
              </div>
              <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                {simState.traces.length} steps
              </span>
            </div>
            {simState.traces.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                Click &quot;Execute Reentrancy Attack&quot; to inspect the recursive call stack frame by frame.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-50 dark:bg-charcoal-900 border-b border-zinc-200 dark:border-charcoal-700 text-zinc-500 dark:text-zinc-400">
                    <tr>
                      <th className="px-3 py-2 font-medium">#</th>
                      <th className="px-3 py-2 font-medium">Call Flow</th>
                      <th className="px-3 py-2 font-medium">ETH</th>
                      <th className="px-3 py-2 font-medium">Bank After</th>
                      <th className="px-3 py-2 font-medium">balances[atk]</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-charcoal-700 font-mono">
                    {simState.traces.map((t) => (
                      <tr key={t.step} className="hover:bg-zinc-50 dark:hover:bg-white/[0.02]">
                        <td className="px-3 py-2 text-zinc-500">{t.step}</td>
                        <td className="px-3 py-2">
                          <div style={{ paddingLeft: `${(t.depth - 1) * 12}px` }}>
                            <span className="text-zinc-500">{t.caller} -&gt; </span>
                            <span className="text-zinc-900 dark:text-white font-medium">
                              {t.action}
                            </span>
                          </div>
                          <div
                            style={{ paddingLeft: `${(t.depth - 1) * 12}px` }}
                            className="font-sans text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5"
                          >
                            {t.note}
                          </div>
                        </td>
                        <td className="px-3 py-2">{t.amountEth.toFixed(2)}</td>
                        <td className="px-3 py-2">{t.bankBalanceAfter.toFixed(2)}</td>
                        <td className="px-3 py-2 text-amber-600 dark:text-amber-400">
                          {t.recordedBalanceInMapping.toFixed(2)}
                        </td>
                        <td className="px-3 py-2">
                          {t.status === 'EXECUTED' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="w-3 h-3" /> OK
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                              <AlertOctagon className="w-3 h-3" /> REVERT
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Attack Events Log */}
      <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 overflow-hidden">
        <div className="px-4 py-3 border-b border-zinc-200 dark:border-charcoal-700 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
            Attack &amp; Contract Events Log
          </h2>
          <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
            {simState.events.length} events
          </span>
        </div>
        <div className="max-h-64 overflow-y-auto divide-y divide-zinc-200 dark:divide-charcoal-700">
          {simState.events.map((ev) => (
            <div
              key={ev.id}
              className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-[11px] text-zinc-400">{ev.timestamp}</span>
                <span
                  className={`px-2 py-0.5 rounded font-mono text-[11px] font-medium ${
                    ev.type === 'attack'
                      ? 'bg-red-600/15 text-red-600 dark:text-red-400'
                      : ev.type === 'revert'
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      : ev.type === 'success'
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-zinc-200 dark:bg-charcoal-700 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {ev.contract}.{ev.eventName}
                </span>
                <span className="text-zinc-700 dark:text-zinc-300">{ev.details}</span>
              </div>
              {ev.txHash && (
                <span className="font-mono text-[11px] text-zinc-400 shrink-0">{ev.txHash}</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
