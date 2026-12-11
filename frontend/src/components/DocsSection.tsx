import React from 'react';
import { BookOpen, Terminal, Globe, AlertTriangle, Wrench } from 'lucide-react';

export const DocsSection: React.FC = () => {
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-red-500" />
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-white">
            Documentation &amp; Lab Guides
          </h1>
        </div>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Beginner-friendly walkthroughs for understanding reentrancy, reproducing the exploit in
          Remix IDE, and deploying safely to Hardhat Localhost or Sepolia Testnet.
        </p>
      </div>

      {/* Safety Notice */}
      <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
        <div className="text-xs text-zinc-700 dark:text-zinc-300 space-y-1">
          <div className="font-semibold text-red-600 dark:text-red-400">
            Educational Lab Disclaimer
          </div>
          <p>
            Only deploy and test <code className="font-mono">VulnerableBank</code> and{' '}
            <code className="font-mono">ReentrancyAttacker</code> on local Hardhat networks or
            authorized testnets (Sepolia). Never target third-party or mainnet contracts, and never
            commit private keys to <code className="font-mono">.env</code> or Git.
          </p>
        </div>
      </div>

      {/* 1. Attack Walkthrough */}
      <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-5 space-y-3">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
          1. Step-by-Step Attack Walkthrough
        </h2>
        <ol className="list-decimal pl-5 space-y-2 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
          <li>
            <strong>Seed the Victim Pool:</strong> Honest users deposit 5 ETH into{' '}
            <code className="font-mono">VulnerableBank</code>.
          </li>
          <li>
            <strong>Initiate Exploit:</strong> The attacker calls{' '}
            <code className="font-mono">ReentrancyAttacker.attack(5)</code> with 1 ETH. The
            attacker deposits 1 ETH into <code className="font-mono">VulnerableBank</code>, setting{' '}
            <code className="font-mono">balances[attacker] = 1 ETH</code>.
          </li>
          <li>
            <strong>Trigger Fallback:</strong> <code className="font-mono">attack()</code> calls{' '}
            <code className="font-mono">VulnerableBank.withdraw()</code>. The bank sends 1 ETH
            using <code className="font-mono">.call&#123;value: 1 ether&#125;(&quot;&quot;)</code>,
            which invokes <code className="font-mono">ReentrancyAttacker.receive()</code>.
          </li>
          <li>
            <strong>Recursive Re-entry:</strong> Inside <code className="font-mono">receive()</code>
            , <code className="font-mono">balances[attacker]</code> is still 1 ETH because line 33
            has not run yet. <code className="font-mono">receive()</code> calls{' '}
            <code className="font-mono">withdraw()</code> again, draining another 1 ETH per
            iteration.
          </li>
          <li>
            <strong>Recover Lab Funds:</strong> Call{' '}
            <code className="font-mono">ReentrancyAttacker.withdrawLoot()</code> as owner to return
            test ETH to your wallet.
          </li>
        </ol>
      </div>

      {/* 2. Remix IDE Guide */}
      <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Wrench className="w-4 h-4 text-red-500" />
          <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
            2. Remix IDE Reproduction Guide
          </h2>
        </div>
        <ol className="list-decimal pl-5 space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
          <li>Open <span className="font-mono">remix.ethereum.org</span> and create <code className="font-mono">VulnerableBank.sol</code>, <code className="font-mono">ReentrancyAttacker.sol</code>, and <code className="font-mono">SecureBank.sol</code>.</li>
          <li>Compile all contracts with Solidity compiler <code className="font-mono">0.8.20+</code>.</li>
          <li>Select <strong>Remix VM (Cancun)</strong> in Deploy &amp; Run Transactions.</li>
          <li>Deploy <code className="font-mono">VulnerableBank</code>, switch to Account #1, and call <code className="font-mono">deposit()</code> with <code className="font-mono">5 Ether</code>.</li>
          <li>Switch to Account #2, deploy <code className="font-mono">ReentrancyAttacker</code> passing the <code className="font-mono">VulnerableBank</code> address, then call <code className="font-mono">attack(5)</code> with <code className="font-mono">1 Ether</code>.</li>
          <li>Verify <code className="font-mono">VulnerableBank.getBalance()</code> drops to 0 ETH and <code className="font-mono">ReentrancyAttacker</code> holds 6 ETH.</li>
          <li>Repeat against <code className="font-mono">SecureBank</code> and observe the transaction revert with <code className="font-mono">ReentrancyGuardReentrantCall</code>.</li>
        </ol>
      </div>

      {/* 3. Sepolia & Hardhat Deployment Guide */}
      <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-red-500" />
          <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
            3. Hardhat &amp; Sepolia Testnet Deployment
          </h2>
        </div>
        <div className="space-y-2 text-xs text-zinc-700 dark:text-zinc-300">
          <p>
            Configure <code className="font-mono">.env</code> from{' '}
            <code className="font-mono">.env.example</code> with your Sepolia RPC URL (Alchemy /
            Infura) and a funded test wallet private key (get free Sepolia ETH from a public faucet).
          </p>
          <pre className="p-3 rounded-lg bg-zinc-50 dark:bg-[#0D0F13] border border-zinc-200 dark:border-charcoal-700 font-mono text-[11px] overflow-x-auto text-zinc-800 dark:text-zinc-200">
{`# Local Hardhat Node + Deployment
npx hardhat node
npx hardhat run scripts/deploy-vulnerable.js --network localhost
npx hardhat run scripts/deploy-secure.js --network localhost

# Sepolia Testnet Deployment
npx hardhat run scripts/deploy-vulnerable.js --network sepolia
npx hardhat run scripts/deploy-secure.js --network sepolia`}
          </pre>
        </div>
      </div>

      {/* 4. Static Detector Limitations */}
      <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-5 space-y-2">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-red-500" />
          <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
            4. Static Analyzer Scope &amp; Limitations
          </h2>
        </div>
        <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
          The built-in 7-rule TypeScript scanner and Node.js CLI perform fast, dependency-free
          pattern &amp; ordering analysis (ideal for learning and CI pre-checks). For production
          audits, pair this lab with full AST/CFG tools such as <strong>Slither</strong>,{' '}
          <strong>Mythril</strong>, or formal verification.
        </p>
      </div>
    </div>
  );
};
