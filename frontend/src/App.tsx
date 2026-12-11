import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  ShieldAlert,
  Flame,
  ShieldCheck,
  SearchCode,
  GitCompare,
  BookOpen,
  Sun,
  Moon,
  Menu,
  X,
  Wallet,
} from 'lucide-react';
import { ExecutionMode, LabSimState, SectionId, ThemeMode, WalletState } from './types';
import {
  createInitialSimState,
  simulateDeposit,
  simulateRecoverLoot,
  simulateSecureAttack,
  simulateVulnerableAttack,
  simulateWithdraw,
} from './services/labSimulator';
import { connectMetaMask } from './services/web3Client';
import { OverviewSection } from './components/OverviewSection';
import { VulnerableContractSection } from './components/VulnerableContractSection';
import { AttackSimulationSection } from './components/AttackSimulationSection';
import { SecureContractSection } from './components/SecureContractSection';
import { ScannerSection } from './components/ScannerSection';
import { ComparisonSection } from './components/ComparisonSection';
import { DocsSection } from './components/DocsSection';

const NAV_ITEMS: { id: SectionId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'vulnerable', label: 'Vulnerable Contract', icon: ShieldAlert },
  { id: 'attack', label: 'Attack Simulation', icon: Flame },
  { id: 'secure', label: 'Secure Contract', icon: ShieldCheck },
  { id: 'scanner', label: 'Vulnerability Scanner', icon: SearchCode },
  { id: 'comparison', label: 'Comparison', icon: GitCompare },
  { id: 'docs', label: 'Documentation', icon: BookOpen },
];

export function App() {
  const [activeSection, setActiveSection] = useState<SectionId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('reentrancy-lab-theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });

  const [mode, setMode] = useState<ExecutionMode>('simulation');
  const [simState, setSimState] = useState<LabSimState>(() => createInitialSimState());
  const [wallet, setWallet] = useState<WalletState>({
    connected: false,
    address: null,
    chainId: null,
    networkName: 'Not Connected',
    balanceEth: '0.0000',
    error: null,
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('reentrancy-lab-theme', theme);
  }, [theme]);

  const handleConnectWallet = async () => {
    const next = await connectMetaMask();
    setWallet(next);
  };

  const handleNavigate = (section: SectionId) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-charcoal-900 text-zinc-900 dark:text-zinc-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-black/50 lg:hidden no-print"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed lg:static inset-y-0 left-0 z-40 w-64 shrink-0 border-r border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 flex flex-col transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-14 px-4 border-b border-zinc-200 dark:border-charcoal-700 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-red-600 flex items-center justify-center text-white font-mono text-xs font-bold">
              RG
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-white leading-none">
                ReentrancyGuard
              </div>
              <div className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                Security Lab v1.0
              </div>
            </div>
          </div>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1 rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-charcoal-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  active
                    ? 'bg-red-600/10 text-red-600 dark:text-red-400'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-charcoal-700/60 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-zinc-200 dark:border-charcoal-700 space-y-2 text-[11px] text-zinc-500 dark:text-zinc-400">
          <div className="flex items-center justify-between">
            <span>Execution Mode</span>
            <span className="font-mono font-medium text-zinc-800 dark:text-zinc-200">
              {mode === 'simulation' ? 'Local Sim' : 'MetaMask'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Solidity Target</span>
            <span className="font-mono">^0.8.20</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="no-print h-14 px-4 sm:px-6 border-b border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 flex items-center justify-between gap-3 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-zinc-200 dark:border-charcoal-700 text-zinc-600 dark:text-zinc-300"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 hidden sm:inline">
              {NAV_ITEMS.find((n) => n.id === activeSection)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleConnectWallet}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-charcoal-700 bg-zinc-50 dark:bg-charcoal-900 hover:bg-zinc-100 dark:hover:bg-charcoal-700 text-xs font-medium"
            >
              <Wallet className="w-3.5 h-3.5 text-red-500" />
              {wallet.connected
                ? `${wallet.address?.slice(0, 6)}...${wallet.address?.slice(-4)}`
                : 'Connect Wallet'}
            </button>

            <button
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              className="p-2 rounded-lg border border-zinc-200 dark:border-charcoal-700 bg-zinc-50 dark:bg-charcoal-900 hover:bg-zinc-100 dark:hover:bg-charcoal-700 text-zinc-700 dark:text-zinc-300"
              aria-label="Toggle dark/light mode"
              title="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Section Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeSection === 'overview' && (
            <OverviewSection simState={simState} onNavigate={handleNavigate} />
          )}

          {activeSection === 'vulnerable' && (
            <VulnerableContractSection
              mode={mode}
              simState={simState}
              wallet={wallet}
              onSimDeposit={(amt) => setSimState((s) => simulateDeposit(s, 'vulnerable', amt))}
              onSimWithdraw={() => setSimState((s) => simulateWithdraw(s, 'vulnerable'))}
            />
          )}

          {activeSection === 'attack' && (
            <AttackSimulationSection
              mode={mode}
              onModeChange={setMode}
              simState={simState}
              wallet={wallet}
              onConnectWallet={handleConnectWallet}
              onRunVulnerableAttack={(seed, maxIter) =>
                setSimState((s) => simulateVulnerableAttack(s, seed, maxIter))
              }
              onRunSecureAttack={(seed) => setSimState((s) => simulateSecureAttack(s, seed))}
              onRecoverLoot={() => setSimState((s) => simulateRecoverLoot(s))}
              onResetSim={() => setSimState(createInitialSimState())}
            />
          )}

          {activeSection === 'secure' && (
            <SecureContractSection
              mode={mode}
              simState={simState}
              wallet={wallet}
              onSimDeposit={(amt) => setSimState((s) => simulateDeposit(s, 'secure', amt))}
              onSimWithdraw={() => setSimState((s) => simulateWithdraw(s, 'secure'))}
              onTestSecureAttack={() => setSimState((s) => simulateSecureAttack(s, 1))}
            />
          )}

          {activeSection === 'scanner' && <ScannerSection />}

          {activeSection === 'comparison' && <ComparisonSection />}

          {activeSection === 'docs' && <DocsSection />}
        </main>
      </div>
    </div>
  );
}

export default App;
