import React, { useState } from 'react';
import {
  ShieldCheck,
  ArrowDownToLine,
  ArrowUpFromLine,
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { CodeViewer } from './CodeViewer';
import { SECURE_BANK_SOURCE, SECURE_LINES } from '../data/contractSources';
import { ExecutionMode, LabSimState, WalletState } from '../types';
import { depositLive, getContractBalanceLive, withdrawLive } from '../services/web3Client';

interface SecureContractSectionProps {
  mode: ExecutionMode;
  simState: LabSimState;
  wallet: WalletState;
  onSimDeposit: (amountEth: number) => void;
  onSimWithdraw: () => void;
  onTestSecureAttack: () => void;
}

export const SecureContractSection: React.FC<SecureContractSectionProps> = ({
  mode,
  simState,
  wallet,
  onSimDeposit,
  onSimWithdraw,
  onTestSecureAttack,
}) => {
  const [depositEth, setDepositEth] = useState('1.0');
  const [liveAddress, setLiveAddress] = useState(simState.secureBankAddress);
  const [liveBalance, setLiveBalance] = useState<string | null>(null);
  const [txStatus, setTxStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const highlights = Object.fromEntries(
    Object.entries(SECURE_LINES).map(([line, info]) => [
      Number(line),
      {
        tone: info.type === 'interaction' ? ('slate' as const) : ('emerald' as const),
        note: info.note,
      },
    ])
  );

  const handleDeposit = async () => {
    const val = parseFloat(depositEth);
    if (isNaN(val) || val <= 0) return;

    if (mode === 'simulation') {
      onSimDeposit(val);
      setTxStatus(`Deposited ${val.toFixed(2)} ETH into SecureBank.`);
      return;
    }

    if (!wallet.connected) {
      setTxStatus('Connect MetaMask first to send a live transaction.');
      return;
    }

    setBusy(true);
    setTxStatus('Sending deposit() to SecureBank...');
    try {
      const hash = await depositLive(liveAddress, depositEth);
      setTxStatus(`Deposit confirmed: ${hash}`);
      setLiveBalance(await getContractBalanceLive(liveAddress));
    } catch (err) {
      setTxStatus(err instanceof Error ? err.message : 'Transaction failed');
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async () => {
    if (mode === 'simulation') {
      onSimWithdraw();
      setTxStatus('Executed legitimate withdraw() on SecureBank.');
      return;
    }

    if (!wallet.connected) {
      setTxStatus('Connect MetaMask first to send a live transaction.');
      return;
    }

    setBusy(true);
    setTxStatus('Sending withdraw() to SecureBank...');
    try {
      const hash = await withdrawLive(liveAddress);
      setTxStatus(`Legitimate withdraw confirmed: ${hash}`);
      setLiveBalance(await getContractBalanceLive(liveAddress));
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
      setLiveBalance(await getContractBalanceLive(liveAddress));
    } catch (err) {
      setTxStatus(err instanceof Error ? err.message : 'Failed to fetch balance');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-500" />
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-white">SecureBank.sol</h1>
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            CEI + REENTRANCY GUARD
          </span>
        </div>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Defense-in-depth using OpenZeppelin <code className="font-mono text-xs">nonReentrant</code>{' '}
          mutex and strict Checks-Effects-Interactions ordering.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <CodeViewer
            source={SECURE_BANK_SOURCE}
            filename="contracts/SecureBank.sol"
            highlights={highlights}
            maxHeightClass="max-h-[540px]"
          />
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              Two-Layer Protection
            </div>
            <ul className="text-xs text-zinc-700 dark:text-zinc-300 space-y-1.5 list-disc pl-4">
              <li>
                <strong>Layer 1 (CEI):</strong> <code className="font-mono">balances[msg.sender] = 0</code>{' '}
                executes before the ETH transfer.
              </li>
              <li>
                <strong>Layer 2 (nonReentrant):</strong> OpenZeppelin&apos;s{' '}
                <code className="font-mono">_status</code> mutex reverts any recursive call with{' '}
                <code className="font-mono">ReentrancyGuardReentrantCall()</code>.
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                Verify Defense ({mode === 'simulation' ? 'Local Lab Sim' : 'MetaMask Live'})
              </h2>
            </div>

            {mode === 'metamask' && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Deployed SecureBank Address
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={liveAddress}
                    onChange={(e) => setLiveAddress(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-charcoal-600 bg-zinc-50 dark:bg-charcoal-900 font-mono text-xs"
                  />
                  <button
                    onClick={handleRefreshLiveBalance}
                    disabled={busy || !wallet.connected}
                    className="p-2 rounded-lg border border-zinc-300 dark:border-charcoal-600 hover:bg-zinc-100 dark:hover:bg-charcoal-700 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-charcoal-900 border border-zinc-200 dark:border-charcoal-700">
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">SecureBank Balance</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-zinc-900 dark:text-white">
                  {mode === 'simulation'
                    ? `${simState.secureBankBalance.toFixed(2)} ETH`
                    : liveBalance !== null
                    ? `${liveBalance} ETH`
                    : '-- ETH'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-charcoal-900 border border-zinc-200 dark:border-charcoal-700">
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Your Deposit</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-zinc-900 dark:text-white">
                  {mode === 'simulation'
                    ? `${simState.userBalanceInSecure.toFixed(2)} ETH`
                    : 'On-chain'}
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="number"
                step="0.5"
                min="0.1"
                value={depositEth}
                onChange={(e) => setDepositEth(e.target.value)}
                className="w-28 px-3 py-2 rounded-lg border border-zinc-300 dark:border-charcoal-600 bg-zinc-50 dark:bg-charcoal-900 font-mono text-sm"
              />
              <button
                onClick={handleDeposit}
                disabled={busy}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 text-xs font-medium"
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
                deposit()
              </button>
            </div>

            <button
              onClick={handleWithdraw}
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-charcoal-600 hover:bg-zinc-100 dark:hover:bg-charcoal-700 text-xs font-medium"
            >
              <ArrowUpFromLine className="w-3.5 h-3.5" />
              Legitimate withdraw()
            </button>

            <button
              onClick={() => {
                onTestSecureAttack();
                setTxStatus(
                  'ReentrancyAttacker.attack() REVERTED with ReentrancyGuardReentrantCall(). Funds untouched!'
                );
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-red-600/10 hover:bg-red-600/20 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-medium transition-colors"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Test Same Exploit Against SecureBank
            </button>

            {simState.attackAttemptedOnSecure && (
              <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300">
                Exploit blocked! Atomic revert preserved {simState.secureBankBalance.toFixed(2)} ETH in
                SecureBank.
              </div>
            )}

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
