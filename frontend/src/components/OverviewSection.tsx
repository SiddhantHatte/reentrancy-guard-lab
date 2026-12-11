import React from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  SearchCode,
  Terminal,
  ArrowRight,
  Layers,
  Cpu,
  BookOpen,
} from 'lucide-react';
import { LabSimState, SectionId } from '../types';

interface OverviewSectionProps {
  simState: LabSimState;
  onNavigate: (section: SectionId) => void;
}

export const OverviewSection: React.FC<OverviewSectionProps> = ({ simState, onNavigate }) => {
  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-red-600/10 text-red-600 dark:text-red-400 text-xs font-medium">
              <ShieldAlert className="w-3.5 h-3.5" />
              Smart Contract Security Workbench
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
              ReentrancyGuard Lab — Learn. Exploit. Detect. Defend.
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              An interactive developer workbench demonstrating how Solidity reentrancy vulnerabilities
              occur when external calls precede state updates, how recursive{' '}
              <code className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-charcoal-900 text-xs">
                receive()
              </code>{' '}
              callbacks drain funds, and how Checks-Effects-Interactions (CEI) + OpenZeppelin{' '}
              <code className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-charcoal-900 text-xs">
                ReentrancyGuard
              </code>{' '}
              neutralize the exploit.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              onClick={() => onNavigate('attack')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors"
            >
              Run Attack Lab
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => onNavigate('scanner')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-300 dark:border-charcoal-600 hover:bg-zinc-100 dark:hover:bg-charcoal-700 text-zinc-800 dark:text-zinc-200 text-sm font-medium transition-colors"
            >
              Open Static Scanner
            </button>
          </div>
        </div>
      </div>

      {/* Live Security Status Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              VulnerableBank
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-red-600/15 text-red-600 dark:text-red-400">
              VULNERABLE
            </span>
          </div>
          <div className="mt-3 text-2xl font-mono font-semibold text-zinc-900 dark:text-white">
            {simState.vulnerableBankBalance.toFixed(2)} ETH
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {simState.attackExecutedOnVulnerable
              ? 'Drained via recursive withdraw()'
              : 'Ready for controlled exploit'}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              SecureBank
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              PROTECTED
            </span>
          </div>
          <div className="mt-3 text-2xl font-mono font-semibold text-zinc-900 dark:text-white">
            {simState.secureBankBalance.toFixed(2)} ETH
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            CEI + OpenZeppelin nonReentrant
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Attacker Loot
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-zinc-100 dark:bg-charcoal-900 text-zinc-600 dark:text-zinc-300">
              Lab Pool
            </span>
          </div>
          <div className="mt-3 text-2xl font-mono font-semibold text-zinc-900 dark:text-white">
            {simState.attackerLootBalance.toFixed(2)} ETH
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Recoverable via withdrawLoot()
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Static Analyzer
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-zinc-100 dark:bg-charcoal-900 text-zinc-700 dark:text-zinc-300">
              7 RULES
            </span>
          </div>
          <div className="mt-3 text-2xl font-mono font-semibold text-zinc-900 dark:text-white">
            Active
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            In-browser AST-light Solidity scanner
          </p>
        </div>
      </div>

      {/* What is Reentrancy + Architecture */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-5 space-y-4">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-white font-semibold">
            <BookOpen className="w-4 h-4 text-red-500" />
            <h2>What is Reentrancy?</h2>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            In Ethereum, sending ETH via <code className="text-xs font-mono">call&#123;value: bal&#125;(&quot;&quot;)</code> transfers
            execution control to the recipient&apos;s <code className="text-xs font-mono">receive()</code> or{' '}
            <code className="text-xs font-mono">fallback()</code> function. If the sending contract has not yet
            updated its internal accounting (<code className="text-xs font-mono">balances[msg.sender] = 0</code>),
            the recipient can recursively call <code className="text-xs font-mono">withdraw()</code> before the
            first call finishes.
          </p>
          <div className="rounded-lg bg-zinc-50 dark:bg-charcoal-900 border border-zinc-200 dark:border-charcoal-700 p-3.5 font-mono text-xs space-y-1.5 text-zinc-700 dark:text-zinc-300">
            <div>1. Attacker calls VulnerableBank.deposit(1 ETH)</div>
            <div>2. Attacker calls VulnerableBank.withdraw()</div>
            <div className="text-red-600 dark:text-red-400">
              3. Bank sends 1 ETH -&gt; triggers Attacker.receive()
            </div>
            <div className="text-red-600 dark:text-red-400">
              4. receive() calls withdraw() again (balance still 1 ETH!)
            </div>
            <div>5. Loop repeats until bank is drained, then balances[attacker] = 0</div>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-5 space-y-4">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-white font-semibold">
            <Layers className="w-4 h-4 text-red-500" />
            <h2>Lab Architecture</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() => onNavigate('vulnerable')}
              className="text-left p-3.5 rounded-lg border border-zinc-200 dark:border-charcoal-700 hover:border-red-500/50 transition-colors bg-zinc-50 dark:bg-charcoal-900"
            >
              <div className="flex items-center gap-2 font-medium text-sm text-zinc-900 dark:text-white">
                <ShieldAlert className="w-4 h-4 text-red-500" />
                Smart Contracts
              </div>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                VulnerableBank.sol, ReentrancyAttacker.sol, and SecureBank.sol (Solidity ^0.8.20).
              </p>
            </button>

            <button
              onClick={() => onNavigate('attack')}
              className="text-left p-3.5 rounded-lg border border-zinc-200 dark:border-charcoal-700 hover:border-red-500/50 transition-colors bg-zinc-50 dark:bg-charcoal-900"
            >
              <div className="flex items-center gap-2 font-medium text-sm text-zinc-900 dark:text-white">
                <Cpu className="w-4 h-4 text-red-500" />
                Dual Execution Engine
              </div>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Run in Local Lab EVM Simulation OR connect MetaMask (Hardhat Localhost / Sepolia).
              </p>
            </button>

            <button
              onClick={() => onNavigate('scanner')}
              className="text-left p-3.5 rounded-lg border border-zinc-200 dark:border-charcoal-700 hover:border-red-500/50 transition-colors bg-zinc-50 dark:bg-charcoal-900"
            >
              <div className="flex items-center gap-2 font-medium text-sm text-zinc-900 dark:text-white">
                <SearchCode className="w-4 h-4 text-red-500" />
                7-Rule Static Scanner
              </div>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Paste or upload any .sol file for instant CEI &amp; ReentrancyGuard analysis + JSON/PDF export.
              </p>
            </button>

            <button
              onClick={() => onNavigate('secure')}
              className="text-left p-3.5 rounded-lg border border-zinc-200 dark:border-charcoal-700 hover:border-emerald-500/50 transition-colors bg-zinc-50 dark:bg-charcoal-900"
            >
              <div className="flex items-center gap-2 font-medium text-sm text-zinc-900 dark:text-white">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                Defense Verification
              </div>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Prove SecureBank rejects recursive re-entry while normal withdrawals continue working.
              </p>
            </button>
          </div>
        </div>
      </div>

      {/* Quick Lab Instructions */}
      <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-5">
        <div className="flex items-center gap-2 text-zinc-900 dark:text-white font-semibold mb-3">
          <Terminal className="w-4 h-4 text-red-500" />
          <h2>CLI &amp; Local Hardhat Quick Commands</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
          <div className="p-3 rounded-lg bg-zinc-50 dark:bg-charcoal-900 border border-zinc-200 dark:border-charcoal-700">
            <div className="text-zinc-500 dark:text-zinc-400 mb-1 font-sans font-medium">
              1. Compile &amp; Test Contracts
            </div>
            <div className="text-zinc-800 dark:text-zinc-200">npx hardhat compile</div>
            <div className="text-zinc-800 dark:text-zinc-200">npx hardhat test</div>
          </div>
          <div className="p-3 rounded-lg bg-zinc-50 dark:bg-charcoal-900 border border-zinc-200 dark:border-charcoal-700">
            <div className="text-zinc-500 dark:text-zinc-400 mb-1 font-sans font-medium">
              2. Run Local Exploit Demo
            </div>
            <div className="text-zinc-800 dark:text-zinc-200">
              npx hardhat run scripts/demo-exploit.js
            </div>
          </div>
          <div className="p-3 rounded-lg bg-zinc-50 dark:bg-charcoal-900 border border-zinc-200 dark:border-charcoal-700">
            <div className="text-zinc-500 dark:text-zinc-400 mb-1 font-sans font-medium">
              3. Run CLI Static Detector
            </div>
            <div className="text-zinc-800 dark:text-zinc-200">node detector/cli.js contracts/</div>
          </div>
        </div>
      </div>
    </div>
  );
};
