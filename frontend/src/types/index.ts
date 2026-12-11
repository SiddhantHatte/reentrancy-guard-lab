export type SectionId =
  | 'overview'
  | 'vulnerable'
  | 'attack'
  | 'secure'
  | 'scanner'
  | 'comparison'
  | 'docs';

export type ThemeMode = 'dark' | 'light';

export type ExecutionMode = 'simulation' | 'metamask';

export type Severity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
export type Confidence = 'HIGH' | 'MEDIUM' | 'LOW';

export interface ScanFinding {
  id: string;
  ruleId: string;
  ruleName: string;
  severity: Severity;
  confidence: Confidence;
  contractName: string;
  functionName: string;
  line: number;
  endLine: number;
  snippet: string;
  explanation: string;
  remediation: string;
  secureExample: string;
}

export interface ScanReport {
  scannedAt: string;
  sourceName: string;
  linesScanned: number;
  functionsAnalyzed: number;
  riskStatus: 'VULNERABLE' | 'WARNING' | 'SECURE';
  summary: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
    total: number;
  };
  findings: ScanFinding[];
}

export interface WalletState {
  connected: boolean;
  address: string | null;
  chainId: number | null;
  networkName: string;
  balanceEth: string;
  error: string | null;
}

export interface LabEvent {
  id: string;
  timestamp: string;
  contract: 'VulnerableBank' | 'ReentrancyAttacker' | 'SecureBank' | 'EVM';
  eventName: string;
  details: string;
  type: 'info' | 'attack' | 'success' | 'revert';
  txHash?: string;
}

export interface AttackStepTrace {
  step: number;
  depth: number;
  caller: string;
  target: string;
  action: string;
  amountEth: number;
  bankBalanceAfter: number;
  attackerBalanceAfter: number;
  recordedBalanceInMapping: number;
  status: 'EXECUTED' | 'REVERTED';
  note: string;
}

export interface LabSimState {
  vulnerableBankAddress: string;
  secureBankAddress: string;
  attackerAddress: string;
  vulnerableBankBalance: number;
  secureBankBalance: number;
  attackerLootBalance: number;
  userBalanceInVulnerable: number;
  userBalanceInSecure: number;
  victimBalanceInVulnerable: number;
  victimBalanceInSecure: number;
  attackExecutedOnVulnerable: boolean;
  attackAttemptedOnSecure: boolean;
  events: LabEvent[];
  traces: AttackStepTrace[];
}
