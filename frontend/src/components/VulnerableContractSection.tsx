import React, { useState } from 'react';
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, RefreshCw, ShieldAlert } from 'lucide-react';
import { CodeViewer } from './CodeViewer';
import { VULNERABLE_BANK_SOURCE, VULNERABLE_LINES } from '../data/contractSources';
import { ExecutionMode, LabSimState, WalletState } from '../types';
import { depositLive, getContractBalanceLive, withdrawLive } from '../services/web3Client';

interface VulnerableContractSectionProps {
  mode: ExecutionMode;
  simState: LabSimState;
  wallet: WalletState;
  onSimDeposit: (amountEth: number) => void;
  onSimWithdraw: () => void;
}

export const VulnerableContractSection: React.FC<VulnerableContractSectionProps> = ({
  mode,
  simState,
  wallet,
  onSimDeposit,
  onSimWithdraw,
}) => {
  const [depositEth, setDepositEth] = useState('1.0');
  const [liveAddress, setLiveAddress] = useState(simState.vulnerableBankAddress);
  const [liveBalance, setLiveBalance] = useState<string | null>(null);
  const [txStatus, setTxStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const highlights = Object.fromEntries(
    Object.entries(VULNERABLE_LINES).map(([line, info]) => [
      Number(line),
      {
        tone: info.severity === 'critical' ? ('red' as const) : ('amber' as const),
        note: info.note,
      },
    ])
  );

  const handleDeposit = async () => {
    const val = parseFloat(depositEth);
    if (isNaN(val) || val <= 0) return;

    if (mode === 'simulation') {
      onSimDeposit(val);
      setTxStatus(`Simulated deposit of ${val.toFixed(2)} ETH into VulnerableBank.`);
      return;
    }

    if (!wallet.connected) {
      setTxStatus('Connect MetaMask first to send a live transaction.');
      return;
    }

    setBusy(true);
    setTxStatus('Sending deposit() transaction...');
    try {
      const hash = await depositLive(liveAddress, depositEth);
      setTxStatus(`Deposit confirmed: ${hash}`);
      const bal = await getContractBalanceLive(liveAddress);
      setLiveBalance(bal);
    } catch (err) {
      setTxStatus(err instanceof Error ? err.message : 'Transaction failed');
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async () => {
    if (mode === 'simulation') {
      onSimWithdraw();
      setTxStatus('Executed simulated withdraw() on VulnerableBank.');
      return;
    }

    if (!wallet.connected) {
      setTxStatus('Connect MetaMask first to send a live transaction.');
      return;
    }

    setBusy(true);
    setTxStatus('Sending withdraw() transaction...');
    try {
      const hash = await withdrawLive(liveAddress);
      setTxStatus(`Withdraw confirmed: ${hash}`);
      const bal = await getContractBalanceLive(liveAddress);
      setLiveBalance(bal);
    } catch (err) {
      setTxStatus(err instanceof Error ? err.message : 'Transaction failed');
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshLiveBalance = async () => {
    if (!wallet.connected) return;
    setBusy(true);
    try {
      const bal = await getContractBalanceLive(liveAddress);
      setLiveBalance(bal);
    } catch (err) {
      setTxStatus(err instanceof Error ? err.message : 'Failed to fetch balance');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-red-500" />
            <h1 className="text-xl font-semibold text-zinc-900 dark:text-white">
              VulnerableBank.sol
            </h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-red-600/15 text-red-600 dark:text-red-400">
              CEI VIOLATION
            </span>
          </div>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Intentionally vulnerable contract that sends ETH before updating{' '}
            <code className="font-mono text-xs">balances[msg.sender]</code>.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <CodeViewer
            source={VULNERABLE_BANK_SOURCE}
            filename="contracts/VulnerableBank.sol"
            highlights={highlights}
            maxHeightClass="max-h-[540px]"
          />
        </div>

        <div className="space-y-4">
          {/* CEI Explanation Card */}
          <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-red-600 dark:text-red-400">
              <AlertTriangle className="w-4 h-4" />
              Why It Is Vulnerable
            </div>
            <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
              In <code className="font-mono">withdraw()</code>, line 28 executes{' '}
              <code className="font-mono">payable(msg.sender).call&#123;value: bal&#125;(&quot;&quot;)</code>{' '}
              <strong>before</strong> line 33 sets <code className="font-mono">balances[msg.sender] = 0</code>.
            </p>
            <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
              Because <code className="font-mono">.call()</code> forwards all available gas, a malicious contract&apos;s{' '}
              <code className="font-mono">receive()</code> hook can call <code className="font-mono">withdraw()</code>{' '}
              again while <code className="font-mono">balances[msg.sender]</code> is still non-zero.
            </p>
          </div>

          {/* Interactive Contract Panel */}
          <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                Interact ({mode === 'simulation' ? 'Local Lab Sim' : 'MetaMask Live'})
              </h2>
              <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                {mode === 'simulation' ? 'In-Memory EVM' : wallet.networkName}
              </span>
            </div>

            {mode === 'metamask' && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Deployed VulnerableBank Address
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={liveAddress}
                    onChange={(e) => setLiveAddress(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-charcoal-600 bg-zinc-50 dark:bg-charcoal-900 font-mono text-xs text-zinc-900 dark:text-zinc-100"
                  />
                  <button
                    onClick={handleRefreshLiveBalance}
                    disabled={busy || !wallet.connected}
                    className="p-2 rounded-lg border border-zinc-300 dark:border-charcoal-600 hover:bg-zinc-100 dark:hover:bg-charcoal-700 disabled:opacity-50"
                    title="Refresh contract balance"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-charcoal-900 border border-zinc-200 dark:border-charcoal-700">
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Bank Balance</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-zinc-900 dark:text-white">
                  {mode === 'simulation'
                    ? `${simState.vulnerableBankBalance.toFixed(2)} ETH`
                    : liveBalance !== null
                    ? `${liveBalance} ETH`
                    : '-- ETH'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-charcoal-900 border border-zinc-200 dark:border-charcoal-700">
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Your Deposit</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-zinc-900 dark:text-white">
                  {mode === 'simulation'
                    ? `${simState.userBalanceInVulnerable.toFixed(2)} ETH`
                    : 'On-chain'}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Deposit Amount (ETH)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.5"
                  min="0.1"
                  value={depositEth}
                  onChange={(e) => setDepositEth(e.target.value)}
                  className="w-28 px-3 py-2 rounded-lg border border-zinc-300 dark:border-charcoal-600 bg-zinc-50 dark:bg-charcoal-900 font-mono text-sm text-zinc-900 dark:text-white"
                />
                <button
                  onClick={handleDeposit}
                  disabled={busy}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 text-xs font-medium disabled:opacity-50"
                >
                  <ArrowDownToLine className="w-3.5 h-3.5" />
                  deposit()
                </button>
              </div>
            </div>

            <button
              onClick={handleWithdraw}
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-charcoal-600 hover:bg-zinc-100 dark:hover:bg-charcoal-700 text-xs font-medium text-zinc-900 dark:text-zinc-100 disabled:opacity-50"
            >
              <ArrowUpFromLine className="w-3.5 h-3.5" />
              withdraw() (Legitimate)
            </button>

            {txStatus && (
              <div className="p-2.5 rounded-lg bg-zinc-100 dark:bg-charcoal-900 border border-zinc-200 dark:border-charcoal-700 font-mono text-[11px] text-zinc-700 dark:text-zinc-300 break-all">
                {txStatus}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
