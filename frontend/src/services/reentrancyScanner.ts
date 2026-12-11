import { ScanFinding, ScanReport } from '../types';

interface ParsedFunction {
  contractName: string;
  name: string;
  header: string;
  startLine: number;
  endLine: number;
  bodyLines: { lineNum: number; text: string }[];
  hasNonReentrant: boolean;
  isViewOrPure: boolean;
}

interface ExternalCallMatch {
  lineNum: number;
  text: string;
  kind: 'low-level-call-value' | 'low-level-call' | 'transfer-or-send' | 'external-interface-call';
}

interface StateMutationMatch {
  lineNum: number;
  text: string;
  variable: string;
}

const STATE_MUTATION_REGEX =
  /\b([a-zA-Z_]\w*(?:\[[^\]]+\])?)\s*(?:=|\+=|-=|\*=|\/=)\s*[^=]|delete\s+([a-zA-Z_]\w*(?:\[[^\]]+\])?)/;

const LOCAL_VAR_DECL_REGEX =
  /^\s*(?:uint\d*|int\d*|address|bool|bytes\d*|string|mapping)\b/;

function stripLineComment(line: string): string {
  const idx = line.indexOf('//');
  return idx >= 0 ? line.slice(0, idx) : line;
}

function parseContractsAndFunctions(source: string): {
  functions: ParsedFunction[];
  stateVars: Set<string>;
} {
  const lines = source.split(/\r?\n/);
  const functions: ParsedFunction[] = [];
  const stateVars = new Set<string>();

  let currentContract = 'Contract';
  let braceDepth = 0;
  let contractDepth = -1;
  let inBlockComment = false;

  let activeFn: ParsedFunction | null = null;
  let fnStartDepth = -1;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const lineNum = i + 1;
    let clean = rawLine;

    // Handle block comments
    if (inBlockComment) {
      const endIdx = clean.indexOf('*/');
      if (endIdx >= 0) {
        clean = clean.slice(endIdx + 2);
        inBlockComment = false;
      } else {
        if (activeFn) {
          activeFn.bodyLines.push({ lineNum, text: rawLine });
        }
        continue;
      }
    }

    while (clean.includes('/*')) {
      const startIdx = clean.indexOf('/*');
      const endIdx = clean.indexOf('*/', startIdx + 2);
      if (endIdx >= 0) {
        clean = clean.slice(0, startIdx) + clean.slice(endIdx + 2);
      } else {
        clean = clean.slice(0, startIdx);
        inBlockComment = true;
        break;
      }
    }

    clean = stripLineComment(clean);

    // Detect contract declaration
    const contractMatch = clean.match(/\b(?:contract|abstract\s+contract|library)\s+([A-Za-z_]\w*)/);
    if (contractMatch && !activeFn) {
      currentContract = contractMatch[1];
      contractDepth = braceDepth + 1;
    }

    // Collect contract-level state variables (at contract depth)
    if (braceDepth === contractDepth && !activeFn) {
      const varMatch = clean.match(
        /^\s*(?:mapping\s*\([^)]+\)|uint\d*|int\d*|address|bool|bytes\d*|string|[A-Z]\w*)\s+(?:public|private|internal)?\s*([a-zA-Z_]\w*)\s*(?:=|;)/
      );
      if (varMatch && !clean.includes('function ') && !clean.includes('event ')) {
        stateVars.add(varMatch[1]);
      }
    }

    // Detect function declaration
    const fnMatch = clean.match(/\bfunction\s+([A-Za-z_]\w*)?\s*\(/);
    if (fnMatch && !activeFn) {
      // Collect header until '{' or ';'
      let header = clean;
      let j = i;
      while (!header.includes('{') && !header.includes(';') && j + 1 < lines.length) {
        j++;
        header += ' ' + stripLineComment(lines[j]);
      }

      if (header.includes('{')) {
        const name = fnMatch[1] || 'fallback/receive';
        const hasNonReentrant = /\bnonReentrant\b/.test(header);
        const isViewOrPure = /\b(view|pure)\b/.test(header);

        activeFn = {
          contractName: currentContract,
          name,
          header: header.trim(),
          startLine: lineNum,
          endLine: lineNum,
          bodyLines: [],
          hasNonReentrant,
          isViewOrPure,
        };
        fnStartDepth = braceDepth;
      }
    }

    if (activeFn) {
      activeFn.bodyLines.push({ lineNum, text: rawLine });
    }

    // Update brace depth
    for (const ch of clean) {
      if (ch === '{') braceDepth++;
      else if (ch === '}') braceDepth--;
    }

    if (activeFn && braceDepth <= fnStartDepth && clean.includes('}')) {
      activeFn.endLine = lineNum;
      functions.push(activeFn);
      activeFn = null;
      fnStartDepth = -1;
    }
  }

  return { functions, stateVars };
}

function findExternalCalls(fn: ParsedFunction): ExternalCallMatch[] {
  const matches: ExternalCallMatch[] = [];

  for (const { lineNum, text } of fn.bodyLines) {
    const clean = stripLineComment(text).trim();
    if (!clean || clean.startsWith('emit ') || clean.startsWith('require(')) continue;

    if (/\.call\s*\{[^}]*value\s*:/.test(clean)) {
      matches.push({ lineNum, text: clean, kind: 'low-level-call-value' });
    } else if (/\.call\s*\(/.test(clean)) {
      matches.push({ lineNum, text: clean, kind: 'low-level-call' });
    } else if (/\.(transfer|send)\s*\(/.test(clean)) {
      matches.push({ lineNum, text: clean, kind: 'transfer-or-send' });
    } else if (
      /\b[a-zA-Z_]\w*\s*\.\s*[a-zA-Z_]\w*\s*(?:\{[^}]*\})?\s*\(/.test(clean) &&
      !/\b(abi|Strings|Math|SafeCast|Address|msg|block|tx|super)\./.test(clean) &&
      !/\bpayable\s*\(/.test(clean) &&
      !/\.(push|pop|length|encode|decode)\b/.test(clean)
    ) {
      matches.push({ lineNum, text: clean, kind: 'external-interface-call' });
    }
  }

  return matches;
}

function findStateMutations(fn: ParsedFunction, stateVars: Set<string>): StateMutationMatch[] {
  const mutations: StateMutationMatch[] = [];
  const localVars = new Set<string>(['sent', 'success', 'ok', 'data', 'bal', 'amount', 'loot']);

  for (const { lineNum, text } of fn.bodyLines) {
    const clean = stripLineComment(text).trim();
    if (!clean || clean.startsWith('require(') || clean.startsWith('emit ')) continue;

    // Track local variable declarations so we don't flag local assignments as state writes
    const localDecl = clean.match(LOCAL_VAR_DECL_REGEX);
    if (localDecl) {
      const nameMatch = clean.match(/\b([a-zA-Z_]\w*)\s*(?:=|;)/);
      if (nameMatch) localVars.add(nameMatch[1]);
      continue;
    }
    const tupleDecl = clean.match(/^\s*\(\s*bool\s+([a-zA-Z_]\w*)/);
    if (tupleDecl) {
      localVars.add(tupleDecl[1]);
      continue;
    }

    const mutMatch = clean.match(STATE_MUTATION_REGEX);
    if (mutMatch) {
      const target = mutMatch[1] || mutMatch[2] || '';
      const baseVar = target.split('[')[0].trim();
      if (!baseVar) continue;

      if (stateVars.has(baseVar) || (target.includes('[') && !localVars.has(baseVar))) {
        mutations.push({ lineNum, text: clean, variable: target });
      }
    }
  }

  return mutations;
}

function makeSnippet(lines: string[], targetLine: number, context = 2): string {
  const start = Math.max(0, targetLine - 1 - context);
  const end = Math.min(lines.length, targetLine + context);
  return lines
    .slice(start, end)
    .map((l, idx) => `${start + idx + 1}: ${l}`)
    .join('\n');
}

export function scanSoliditySource(source: string, sourceName = 'Contract.sol'): ScanReport {
  const lines = source.split(/\r?\n/);
  const { functions, stateVars } = parseContractsAndFunctions(source);
  const findings: ScanFinding[] = [];
  let findingCounter = 1;

  const addFinding = (params: Omit<ScanFinding, 'id'>) => {
    findings.push({
      id: `F-${String(findingCounter++).padStart(3, '0')}`,
      ...params,
    });
  };

  const SECURE_WITHDRAW_EXAMPLE = `function withdraw() external nonReentrant {
    uint256 bal = balances[msg.sender];
    require(bal > 0, "Insufficient balance");

    // Effects BEFORE Interactions (CEI)
    balances[msg.sender] = 0;

    (bool sent, ) = payable(msg.sender).call{value: bal}("");
    require(sent, "ETH transfer failed");
}`;

  for (const fn of functions) {
    if (fn.isViewOrPure) continue;

    const extCalls = findExternalCalls(fn);
    if (extCalls.length === 0) continue;

    const mutations = findStateMutations(fn, stateVars);
    const firstExtCall = extCalls[0];
    const mutationsAfterCall = mutations.filter((m) => m.lineNum > firstExtCall.lineNum);
    const isWithdrawLike = /withdraw|claim|redeem|payout|exit/i.test(fn.name);

    // RULE 1: External call detection
    if (!fn.hasNonReentrant && mutationsAfterCall.length > 0) {
      addFinding({
        ruleId: 'RULE-1',
        ruleName: 'External Call Transferring ETH or Control Flow',
        severity: 'MEDIUM',
        confidence: 'HIGH',
        contractName: fn.contractName,
        functionName: fn.name,
        line: firstExtCall.lineNum,
        endLine: firstExtCall.lineNum,
        snippet: makeSnippet(lines, firstExtCall.lineNum),
        explanation: `Function "${fn.name}()" performs an external call (${firstExtCall.text}) which transfers execution control to an external address or contract.`,
        remediation: 'Ensure all state updates occur before external calls and guard the function with nonReentrant.',
        secureExample: SECURE_WITHDRAW_EXAMPLE,
      });
    }

    // RULE 2: State variable updated after external call
    if (mutationsAfterCall.length > 0) {
      const firstLateMutation = mutationsAfterCall[0];
      addFinding({
        ruleId: 'RULE-2',
        ruleName: 'State Variable Modified After External Call',
        severity: fn.hasNonReentrant ? 'MEDIUM' : 'HIGH',
        confidence: 'HIGH',
        contractName: fn.contractName,
        functionName: fn.name,
        line: firstLateMutation.lineNum,
        endLine: firstLateMutation.lineNum,
        snippet: makeSnippet(lines, firstLateMutation.lineNum),
        explanation: `State variable "${firstLateMutation.variable}" is modified on line ${firstLateMutation.lineNum} AFTER the external call on line ${firstExtCall.lineNum}. An attacker can re-enter "${fn.name}()" while the old state still persists.`,
        remediation: `Move "${firstLateMutation.variable}" update above line ${firstExtCall.lineNum} so state is finalized before external execution.`,
        secureExample: SECURE_WITHDRAW_EXAMPLE,
      });
    }

    // RULE 3: Withdrawal function making external call before updating user balance
    if (isWithdrawLike && mutationsAfterCall.length > 0) {
      addFinding({
        ruleId: 'RULE-3',
        ruleName: 'Withdrawal Function Updates Balance After External Call',
        severity: 'CRITICAL',
        confidence: 'HIGH',
        contractName: fn.contractName,
        functionName: fn.name,
        line: firstExtCall.lineNum,
        endLine: mutationsAfterCall[0].lineNum,
        snippet: makeSnippet(lines, firstExtCall.lineNum, 3),
        explanation: `Withdrawal function "${fn.name}()" sends ETH on line ${firstExtCall.lineNum} before zeroing/updating user balance on line ${mutationsAfterCall[0].lineNum}. This is the exact DAO-style reentrancy pattern allowing recursive balance draining.`,
        remediation: 'Zero out balances[msg.sender] = 0 BEFORE calling payable(msg.sender).call{value: bal}("") and apply OpenZeppelin nonReentrant.',
        secureExample: SECURE_WITHDRAW_EXAMPLE,
      });
    }

    // RULE 4: Dangerous low-level call pattern
    for (const call of extCalls) {
      if (
        (call.kind === 'low-level-call-value' || call.kind === 'low-level-call') &&
        (!fn.hasNonReentrant || mutationsAfterCall.length > 0)
      ) {
        addFinding({
          ruleId: 'RULE-4',
          ruleName: 'Dangerous Low-Level .call{value: ...}() Pattern',
          severity: mutationsAfterCall.length > 0 ? 'HIGH' : 'MEDIUM',
          confidence: 'HIGH',
          contractName: fn.contractName,
          functionName: fn.name,
          line: call.lineNum,
          endLine: call.lineNum,
          snippet: makeSnippet(lines, call.lineNum),
          explanation: `Low-level .call() forwards all remaining gas by default, giving the recipient's receive()/fallback() enough gas to execute recursive reentrancy calls.`,
          remediation: 'Follow Checks-Effects-Interactions strictly and add OpenZeppelin ReentrancyGuard (nonReentrant) whenever using .call{value: ...}().',
          secureExample: SECURE_WITHDRAW_EXAMPLE,
        });
      }
    }

    // RULE 5: Missing reentrancy protection
    if (!fn.hasNonReentrant && (mutations.length > 0 || isWithdrawLike)) {
      addFinding({
        ruleId: 'RULE-5',
        ruleName: 'Missing ReentrancyGuard (nonReentrant) Modifier',
        severity: mutationsAfterCall.length > 0 ? 'HIGH' : 'LOW',
        confidence: mutationsAfterCall.length > 0 ? 'HIGH' : 'MEDIUM',
        contractName: fn.contractName,
        functionName: fn.name,
        line: fn.startLine,
        endLine: fn.startLine,
        snippet: makeSnippet(lines, fn.startLine, 1),
        explanation: `State-changing function "${fn.name}()" performs an external call without a "nonReentrant" mutex modifier.`,
        remediation: 'Inherit @openzeppelin/contracts/utils/ReentrancyGuard.sol and add the "nonReentrant" modifier to this function.',
        secureExample: SECURE_WITHDRAW_EXAMPLE,
      });
    }

    // RULE 6: Cross-function / external contract call reentrancy risk
    const ifaceCalls = extCalls.filter((c) => c.kind === 'external-interface-call');
    if (ifaceCalls.length > 0 && !fn.hasNonReentrant) {
      addFinding({
        ruleId: 'RULE-6',
        ruleName: 'Cross-Function / External Contract Call Reentrancy Risk',
        severity: mutationsAfterCall.length > 0 ? 'HIGH' : 'MEDIUM',
        confidence: 'MEDIUM',
        contractName: fn.contractName,
        functionName: fn.name,
        line: ifaceCalls[0].lineNum,
        endLine: ifaceCalls[0].lineNum,
        snippet: makeSnippet(lines, ifaceCalls[0].lineNum),
        explanation: `External contract invocation (${ifaceCalls[0].text}) in "${fn.name}()" without nonReentrant may allow cross-function reentrancy into sibling functions sharing state.`,
        remediation: 'Apply nonReentrant across all state-mutating functions that share accounting state.',
        secureExample: SECURE_WITHDRAW_EXAMPLE,
      });
    }

    // RULE 7: Checks-Effects-Interactions (CEI) Pattern Violation
    if (mutationsAfterCall.length > 0) {
      addFinding({
        ruleId: 'RULE-7',
        ruleName: 'Checks-Effects-Interactions (CEI) Pattern Violation',
        severity: fn.hasNonReentrant ? 'LOW' : 'CRITICAL',
        confidence: 'HIGH',
        contractName: fn.contractName,
        functionName: fn.name,
        line: firstExtCall.lineNum,
        endLine: mutationsAfterCall[0].lineNum,
        snippet: makeSnippet(lines, firstExtCall.lineNum, 3),
        explanation: `Function "${fn.name}()" violates Checks-Effects-Interactions: Interactions (line ${firstExtCall.lineNum}) precede Effects (line ${mutationsAfterCall[0].lineNum}).`,
        remediation: 'Reorder function body into: 1) Checks (require), 2) Effects (state updates), 3) Interactions (external ETH/contract calls).',
        secureExample: SECURE_WITHDRAW_EXAMPLE,
      });
    }
  }

  const summary = {
    critical: findings.filter((f) => f.severity === 'CRITICAL').length,
    high: findings.filter((f) => f.severity === 'HIGH').length,
    medium: findings.filter((f) => f.severity === 'MEDIUM').length,
    low: findings.filter((f) => f.severity === 'LOW').length,
    info: findings.filter((f) => f.severity === 'INFO').length,
    total: findings.length,
  };

  const riskStatus: ScanReport['riskStatus'] =
    summary.critical > 0 || summary.high > 0
      ? 'VULNERABLE'
      : summary.medium > 0 || summary.low > 0
      ? 'WARNING'
      : 'SECURE';

  return {
    scannedAt: new Date().toISOString(),
    sourceName,
    linesScanned: lines.length,
    functionsAnalyzed: functions.length,
    riskStatus,
    summary,
    findings,
  };
}
