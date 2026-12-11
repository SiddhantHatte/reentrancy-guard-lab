import React from 'react';
import { GitCompare, ShieldAlert, ShieldCheck } from 'lucide-react';

const VULNERABLE_WITHDRAW_LINES = [
  { num: 47, code: 'function withdraw() external {', tone: 'red', note: 'Missing nonReentrant modifier' },
  { num: 49, code: '    uint256 bal = balances[msg.sender];', tone: 'none', note: 'Check: read balance' },
  { num: 50, code: '    require(bal > 0, "Insufficient balance");', tone: 'none', note: 'Check: require > 0' },
  { num: 51, code: '', tone: 'none', note: '' },
  { num: 53, code: '    (bool success, ) = payable(msg.sender).call{value: bal}("");', tone: 'red', note: 'INTERACTION BEFORE EFFECT: hands control to attacker!' },
  { num: 54, code: '    require(success, "ETH transfer failed");', tone: 'amber', note: 'Waits for recursive calls to unwind' },
  { num: 57, code: '    balances[msg.sender] = 0;', tone: 'red', note: 'EFFECT TOO LATE: balance was still `bal` during re-entry' },
  { num: 59, code: '    emit Withdrawn(msg.sender, bal);', tone: 'none', note: '' },
  { num: 60, code: '}', tone: 'none', note: '' },
];

const SECURE_WITHDRAW_LINES = [
  { num: 44, code: 'function withdraw() external nonReentrant {', tone: 'emerald', note: 'Mutex lock prevents recursive re-entry' },
  { num: 46, code: '    uint256 bal = balances[msg.sender];', tone: 'none', note: '1. CHECK: read balance' },
  { num: 47, code: '    if (bal == 0) revert InsufficientBalance();', tone: 'none', note: '1. CHECK: custom error if 0' },
  { num: 48, code: '', tone: 'none', note: '' },
  { num: 50, code: '    balances[msg.sender] = 0;', tone: 'emerald', note: '2. EFFECT FIRST: state zeroed before external call' },
  { num: 51, code: '', tone: 'none', note: '' },
  { num: 53, code: '    (bool success, ) = payable(msg.sender).call{value: bal}("");', tone: 'slate', note: '3. INTERACTION LAST: safe to transfer ETH' },
  { num: 54, code: '    if (!success) revert TransferFailed();', tone: 'none', note: '' },
  { num: 56, code: '    emit Withdrawn(msg.sender, bal);', tone: 'emerald', note: 'Emit event after transfer succeeds' },
  { num: 57, code: '}', tone: 'none', note: '' },
];

export const ComparisonSection: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <GitCompare className="w-5 h-5 text-red-500" />
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-white">
            Side-by-Side Comparison: withdraw()
          </h1>
        </div>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Line-by-line comparison of <code className="font-mono text-xs">VulnerableBank.withdraw()</code> vs{' '}
          <code className="font-mono text-xs">SecureBank.withdraw()</code>.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Vulnerable Side */}
        <div className="rounded-xl border border-red-500/30 bg-white dark:bg-charcoal-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-200 dark:border-charcoal-700 bg-red-500/10 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-red-600 dark:text-red-400">
              <ShieldAlert className="w-4 h-4" />
              VulnerableBank.withdraw()
            </div>
            <span className="text-xs font-mono text-red-600 dark:text-red-400">
              Checks -&gt; Interactions -&gt; Effects (Broken)
            </span>
          </div>
          <div className="p-3 font-mono text-xs space-y-1 bg-zinc-50 dark:bg-[#0D0F13]">
            {VULNERABLE_WITHDRAW_LINES.map((l) => (
              <div
                key={l.num}
                className={`rounded px-2 py-1 ${
                  l.tone === 'red'
                    ? 'bg-red-500/10 border-l-2 border-red-500'
                    : l.tone === 'amber'
                    ? 'bg-amber-500/10 border-l-2 border-amber-500'
                    : ''
                }`}
              >
                <div className="flex">
                  <span className="w-8 shrink-0 text-zinc-400 select-none">{l.num}</span>
                  <pre className="whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">
                    {l.code || ' '}
                  </pre>
                </div>
                {l.note && (
                  <div className="ml-8 mt-0.5 font-sans text-[11px] text-zinc-500 dark:text-zinc-400">
                    {l.note}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Secure Side */}
        <div className="rounded-xl border border-emerald-500/30 bg-white dark:bg-charcoal-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-200 dark:border-charcoal-700 bg-emerald-500/10 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              SecureBank.withdraw()
            </div>
            <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
              Checks -&gt; Effects -&gt; Interactions + nonReentrant
            </span>
          </div>
          <div className="p-3 font-mono text-xs space-y-1 bg-zinc-50 dark:bg-[#0D0F13]">
            {SECURE_WITHDRAW_LINES.map((l) => (
              <div
                key={l.num}
                className={`rounded px-2 py-1 ${
                  l.tone === 'emerald'
                    ? 'bg-emerald-500/10 border-l-2 border-emerald-500'
                    : l.tone === 'slate'
                    ? 'bg-zinc-500/10 border-l-2 border-zinc-400'
                    : ''
                }`}
              >
                <div className="flex">
                  <span className="w-8 shrink-0 text-zinc-400 select-none">{l.num}</span>
                  <pre className="whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">
                    {l.code || ' '}
                  </pre>
                </div>
                {l.note && (
                  <div className="ml-8 mt-0.5 font-sans text-[11px] text-zinc-500 dark:text-zinc-400">
                    {l.note}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Key Takeaways Table */}
      <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-zinc-50 dark:bg-charcoal-900 border-b border-zinc-200 dark:border-charcoal-700 text-zinc-500 dark:text-zinc-400">
            <tr>
              <th className="px-4 py-3 font-medium">Security Dimension</th>
              <th className="px-4 py-3 font-medium">VulnerableBank</th>
              <th className="px-4 py-3 font-medium">SecureBank</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-charcoal-700">
            <tr>
              <td className="px-4 py-3 font-medium text-zinc-900 dark:text-white">
                State Update Timing
              </td>
              <td className="px-4 py-3 text-red-600 dark:text-red-400">
                After external ETH transfer
              </td>
              <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400">
                Before external ETH transfer (CEI)
              </td>
            </tr>
            <tr>
              <td className="px-4 py-3 font-medium text-zinc-900 dark:text-white">
                Reentrancy Mutex
              </td>
              <td className="px-4 py-3 text-red-600 dark:text-red-400">None</td>
              <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400">
                OpenZeppelin ReentrancyGuard (nonReentrant)
              </td>
            </tr>
            <tr>
              <td className="px-4 py-3 font-medium text-zinc-900 dark:text-white">
                Recursive Attack Outcome
              </td>
              <td className="px-4 py-3 text-red-600 dark:text-red-400">
                Bank drained in a single transaction
              </td>
              <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400">
                Reverts with ReentrancyGuardReentrantCall()
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
