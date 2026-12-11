/**
 * ReentrancyGuard Lab — Static Solidity Reentrancy Detection Rules (Rules 1-7)
 *
 * Pure Node.js static pattern analyzer.
 * IMPORTANT: Static pattern analysis identifies suspicious code patterns and
 * potential reentrancy risks; it does not prove a contract is exploitable.
 */

const SECURE_CEI_EXAMPLE = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract SecureBank is ReentrancyGuard {
    mapping(address => uint256) public balances;

    function withdraw() external nonReentrant {
        uint256 bal = balances[msg.sender];
        require(bal > 0, "Insufficient balance");

        // Effects: update state BEFORE external interaction (CEI pattern)
        balances[msg.sender] = 0;

        // Interactions: external call happens last
        (bool ok, ) = payable(msg.sender).call{value: bal}("");
        require(ok, "Transfer failed");
    }
}`;

const STATIC_DISCLAIMER =
  'Note: Static pattern analysis identifies suspicious code patterns and potential reentrancy risks; it does not prove exploitability without manual review or dynamic testing.';

/**
 * Strips comments (// and /* ... * /) and string literals while preserving
 * exact character indices and newline positions so 1-based line numbers remain exact.
 */
export function stripCommentsAndStrings(source) {
  const chars = source.split('');
  const len = chars.length;
  let i = 0;

  while (i < len) {
    // Single-line comment
    if (chars[i] === '/' && chars[i + 1] === '/') {
      chars[i] = ' ';
      chars[i + 1] = ' ';
      i += 2;
      while (i < len && chars[i] !== '\n') {
        chars[i] = ' ';
        i++;
      }
      continue;
    }

    // Multi-line comment
    if (chars[i] === '/' && chars[i + 1] === '*') {
      chars[i] = ' ';
      chars[i + 1] = ' ';
      i += 2;
      while (i < len && !(chars[i] === '*' && chars[i + 1] === '/')) {
        if (chars[i] !== '\n') chars[i] = ' ';
        i++;
      }
      if (i < len) {
        chars[i] = ' ';
        if (i + 1 < len) chars[i + 1] = ' ';
        i += 2;
      }
      continue;
    }

    // Double-quoted or single-quoted string literal
    if (chars[i] === '"' || chars[i] === "'") {
      const quote = chars[i];
      chars[i] = ' ';
      i++;
      while (i < len && chars[i] !== quote) {
        if (chars[i] === '\\' && i + 1 < len) {
          if (chars[i] !== '\n') chars[i] = ' ';
          if (chars[i + 1] !== '\n') chars[i + 1] = ' ';
          i += 2;
          continue;
        }
        if (chars[i] !== '\n') chars[i] = ' ';
        i++;
      }
      if (i < len) {
        chars[i] = ' ';
        i++;
      }
      continue;
    }

    i++;
  }

  return chars.join('');
}

/**
 * Returns 1-based line number for a character offset in source.
 */
export function getLineNumber(source, index) {
  let line = 1;
  for (let i = 0; i < index && i < source.length; i++) {
    if (source[i] === '\n') line++;
  }
  return line;
}

/**
 * Extracts a trimmed 1-based source line (or small context) from original source lines.
 */
export function getSourceSnippet(originalLines, lineNumber) {
  const idx = lineNumber - 1;
  if (idx < 0 || idx >= originalLines.length) return '';
  return originalLines[idx].trim();
}

/**
 * Finds matching closing brace '}' for an opening brace '{' at openIndex.
 */
function findMatchingBrace(text, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Extracts contracts and libraries (skipping interfaces) along with their
 * inheritance list and contract-level state variables.
 */
export function extractContracts(cleaned) {
  const contracts = [];
  const contractRegex = /\b(?:abstract\s+)?(?:contract|library)\s+([A-Za-z_]\w*)([^{;]*)\{/g;
  let match;

  while ((match = contractRegex.exec(cleaned)) !== null) {
    const name = match[1];
    const headerTail = match[2] || '';
    const openBraceIdx = match.index + match[0].length - 1;
    const closeBraceIdx = findMatchingBrace(cleaned, openBraceIdx);
    if (closeBraceIdx === -1) continue;

    const body = cleaned.slice(openBraceIdx + 1, closeBraceIdx);
    const inheritsReentrancyGuard = /\bReentrancyGuard\b/.test(headerTail);
    const stateVars = extractStateVariables(body);

    contracts.push({
      name,
      headerTail,
      inheritsReentrancyGuard,
      bodyStart: openBraceIdx + 1,
      bodyEnd: closeBraceIdx,
      body,
      stateVars,
    });

    contractRegex.lastIndex = closeBraceIdx + 1;
  }

  return contracts;
}

/**
 * Extracts contract-level state variable names at brace depth 0 of a contract body.
 */
function extractStateVariables(contractBody) {
  const stateVars = new Set();

  // Blank out brace-enclosed blocks (function/modifier/struct/enum bodies)
  let topLevel = '';
  let depth = 0;
  for (let i = 0; i < contractBody.length; i++) {
    const ch = contractBody[i];
    if (ch === '{') {
      depth++;
      topLevel += ' ';
    } else if (ch === '}') {
      depth = Math.max(0, depth - 1);
      topLevel += ' ';
    } else if (depth === 0) {
      topLevel += ch;
    } else {
      topLevel += ch === '\n' ? '\n' : ' ';
    }
  }

  const statements = topLevel.split(';');
  for (const rawStmt of statements) {
    const stmt = rawStmt.trim();
    if (!stmt) continue;
    // Skip non-state-variable declarations
    if (/^(?:using|event|error|type|pragma|import|function|modifier|constructor|receive|fallback|struct|enum|constant|immutable)\b/.test(stmt)) {
      continue;
    }
    if (/\b(?:constant|immutable)\b/.test(stmt)) continue;

    // Strip initializer `= ...` (ignoring `=>` in mapping declarations)
    const lhs = stmt.split(/(?<![=!<>])=(?![=>])/)[0].trim();
    const tokens = lhs.match(/[A-Za-z_]\w*/g);
    if (tokens && tokens.length >= 2) {
      const varName = tokens[tokens.length - 1];
      if (!['public', 'private', 'internal', 'memory', 'storage', 'calldata'].includes(varName)) {
        stateVars.add(varName);
      }
    }
  }

  return stateVars;
}

/**
 * Extracts functions, receive(), and fallback() with bodies from a contract.
 */
export function extractFunctions(cleaned, contract) {
  const functions = [];
  const fnRegex = /\b(?:(function)\s+([A-Za-z_]\w*)|(receive|fallback))\s*\(([^)]*)\)([^{;]*)\{/g;
  const slice = cleaned.slice(contract.bodyStart, contract.bodyEnd);
  let match;

  while ((match = fnRegex.exec(slice)) !== null) {
    const fnName = match[2] || match[3];
    const params = match[4] || '';
    const modifiersAndSpec = match[5] || '';

    // Ensure we are at top-level of contract body (not inside another function)
    const prefix = slice.slice(0, match.index);
    let depth = 0;
    for (let i = 0; i < prefix.length; i++) {
      if (prefix[i] === '{') depth++;
      else if (prefix[i] === '}') depth--;
    }
    if (depth !== 0) continue;

    const absOpenBrace = contract.bodyStart + match.index + match[0].length - 1;
    const absCloseBrace = findMatchingBrace(cleaned, absOpenBrace);
    if (absCloseBrace === -1) continue;

    const visibilityMatch = modifiersAndSpec.match(/\b(public|external|internal|private)\b/);
    const mutabilityMatch = modifiersAndSpec.match(/\b(view|pure|payable)\b/);
    const hasNonReentrant = /\b(?:nonReentrant|noReentrant|reentrancyGuard|nonReentrantLock)\b/.test(modifiersAndSpec);

    functions.push({
      name: fnName,
      params,
      visibility: visibilityMatch ? visibilityMatch[1] : 'public',
      mutability: mutabilityMatch ? mutabilityMatch[1] : 'nonpayable',
      modifiersRaw: modifiersAndSpec.trim(),
      hasNonReentrant,
      headerStart: contract.bodyStart + match.index,
      bodyStart: absOpenBrace + 1,
      bodyEnd: absCloseBrace,
      body: cleaned.slice(absOpenBrace + 1, absCloseBrace),
    });
  }

  return functions;
}

/**
 * RULE 1: Identify external calls that transfer ETH or invoke external contracts.
 */
function detectExternalCalls(cleaned, fn) {
  const calls = [];
  const body = fn.body;

  // 1a. Low-level calls: .call{value:...}(...), .call(...), .delegatecall(...)
  const lowLevelRegex = /\.\s*(call|delegatecall|staticcall)\s*(?:\{([^}]*)\})?\s*\(/g;
  let m;
  while ((m = lowLevelRegex.exec(body)) !== null) {
    const method = m[1];
    if (method === 'staticcall') continue; // read-only
    const options = m[2] || '';
    const hasValue = /\bvalue\s*:/.test(options);
    const absIndex = fn.bodyStart + m.index;
    calls.push({
      kind: hasValue ? 'call_value' : 'low_level_call',
      method,
      hasValue,
      absIndex,
      line: getLineNumber(cleaned, absIndex),
    });
  }

  // 1b. .transfer(...) and .send(...)
  const transferSendRegex = /([A-Za-z_]\w*(?:\([^)]*\))?(?:\.[A-Za-z_]\w*)*)\s*\.\s*(transfer|send)\s*\(([^)]*)\)/g;
  while ((m = transferSendRegex.exec(body)) !== null) {
    const receiver = m[1];
    const method = m[2];
    const args = m[3] || '';
    // Distinguish ERC20 token.transfer(to, amount) from ETH addr.transfer(amount)
    const argCount = args.trim() === '' ? 0 : args.split(',').length;
    const isEthTransfer = method === 'send' || (method === 'transfer' && argCount === 1);
    const absIndex = fn.bodyStart + m.index;
    calls.push({
      kind: isEthTransfer ? 'eth_transfer' : 'external_contract_call',
      method,
      target: receiver,
      hasValue: isEthTransfer,
      absIndex,
      line: getLineNumber(cleaned, absIndex),
    });
  }

  // 1c. External contract interface calls: IFoo(addr).bar(...) or target.bar(...)
  const ignoredTargets = new Set([
    'abi', 'msg', 'block', 'tx', 'this', 'super', 'type', 'console', 'Math', 'Strings',
  ]);
  const extCallRegex = /\b([A-Za-z_]\w*(?:\([^)]*\))?)\s*\.\s*([A-Za-z_]\w*)\s*(?:\{([^}]*)\})?\s*\(/g;
  while ((m = extCallRegex.exec(body)) !== null) {
    const targetExpr = m[1];
    const method = m[2];
    const baseName = targetExpr.split('(')[0];
    if (ignoredTargets.has(baseName)) continue;
    if (['call', 'delegatecall', 'staticcall', 'transfer', 'send', 'push', 'pop', 'encode', 'encodePacked', 'decode'].includes(method)) {
      continue;
    }
    // Check if it looks like an interface cast `IFoo(addr).method(` or state/param contract call
    const isInterfaceCast = /^[A-Z][A-Za-z0-9_]*\(/.test(targetExpr);
    const isCommonArrayOrStringMethod = ['length', 'concat'].includes(method);
    if (isCommonArrayOrStringMethod) continue;

    // Avoid matching `payable(x).call` or `payable(x).transfer` (already handled)
    if (baseName === 'payable') continue;

    // Heuristic: interface cast OR lowercase target variable calling a method
    if (isInterfaceCast || /^[a-z_]\w*$/.test(baseName)) {
      const absIndex = fn.bodyStart + m.index;
      // Avoid duplicate if already captured at same index
      if (!calls.some((c) => Math.abs(c.absIndex - absIndex) < 4)) {
        calls.push({
          kind: 'external_contract_call',
          method,
          target: targetExpr,
          hasValue: /\bvalue\s*:/.test(m[3] || ''),
          absIndex,
          line: getLineNumber(cleaned, absIndex),
        });
      }
    }
  }

  calls.sort((a, b) => a.absIndex - b.absIndex);
  return calls;
}

/**
 * RULE 2: Identify state variable modifications and their positions.
 */
function detectStateWrites(cleaned, fn, stateVars) {
  const writes = [];
  if (stateVars.size === 0) return writes;

  const body = fn.body;
  const varNames = Array.from(stateVars);
  const escaped = varNames.map((v) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const varGroup = escaped.join('|');

  // Match assignments: var = ..., var[...] = ..., var += ..., var++, delete var
  const assignRegex = new RegExp(
    `(?:\\bdelete\\s+(${varGroup})(?:\\[[^\\]]*\\])?|\\b(${varGroup})(?:\\[[^\\]]*\\])*(?:\\.[A-Za-z_]\\w*)?\\s*(?:(\\+\\+|--)|([+\\-*/%]?=)(?!=)|\\.(?:push|pop)\\s*\\())`,
    'g'
  );

  let m;
  while ((m = assignRegex.exec(body)) !== null) {
    const varName = m[1] || m[2];
    const absIndex = fn.bodyStart + m.index;
    writes.push({
      varName,
      absIndex,
      line: getLineNumber(cleaned, absIndex),
    });
  }

  writes.sort((a, b) => a.absIndex - b.absIndex);
  return writes;
}

/**
 * RULE 7: Check for inline mutex lock pattern (e.g., require(!locked); locked = true; ... locked = false;).
 * Returns the lock variable name if detected, or null.
 */
function detectInlineMutexGuard(fn, stateVars, firstCallIndex) {
  const lockVar = Array.from(stateVars).find((v) => /lock|reentr|entered|guard/i.test(v));
  if (!lockVar) return null;
  const beforeCall = fn.body.slice(0, Math.max(0, firstCallIndex - fn.bodyStart));
  const setsTrueBefore = new RegExp(`\\b${lockVar}\\s*=\\s*(?:true|1|2)\\b`).test(beforeCall);
  const checksBefore = new RegExp(`\\brequire\\s*\\([^)]*${lockVar}`).test(beforeCall);
  return setsTrueBefore && checksBefore ? lockVar : null;
}

/**
 * Runs all 7 rules on a single Solidity source string and returns findings.
 */
export function analyzeSoliditySource(source, fileName = 'InlineContract.sol') {
  const findings = [];
  const originalLines = source.split(/\r?\n/);
  const cleaned = stripCommentsAndStrings(source);
  const contracts = extractContracts(cleaned);

  for (const contract of contracts) {
    const functions = extractFunctions(cleaned, contract);

    for (const fn of functions) {
      // RULE 7: Exclude view/pure functions (cannot modify state or transfer ETH)
      if (fn.mutability === 'view' || fn.mutability === 'pure') {
        continue;
      }

      const externalCalls = detectExternalCalls(cleaned, fn);
      if (externalCalls.length === 0) {
        continue;
      }

      const stateWrites = detectStateWrites(cleaned, fn, contract.stateVars);
      const firstCall = externalCalls[0];
      const inlineLockVar = detectInlineMutexGuard(fn, contract.stateVars, firstCall.absIndex);
      const hasMutex = fn.hasNonReentrant || Boolean(inlineLockVar);

      const isWithdrawalName = /withdraw|claim|refund|redeem|payout|cashout|collect/i.test(fn.name);

      for (const extCall of externalCalls) {
        const writesAfter = stateWrites.filter(
          (w) => w.absIndex > extCall.absIndex && w.varName !== inlineLockVar
        );
        const snippet = getSourceSnippet(originalLines, extCall.line);
        const hasCeiViolation = writesAfter.length > 0;
        const isWithdrawalFn =
          isWithdrawalName ||
          (extCall.kind !== 'external_contract_call' &&
            writesAfter.some((w) => /balance|deposit|credit|reward|stake|owed|pending/i.test(w.varName)));

        // RULE 7: If ReentrancyGuard / nonReentrant is present AND CEI order is respected,
        // suppress false positives (e.g., SecureBank.sol).
        if (hasMutex && !hasCeiViolation) {
          continue;
        }

        // RULE 3: Withdrawal function making external call before updating user balances
        if (isWithdrawalFn && hasCeiViolation) {
          const affectedVars = [...new Set(writesAfter.map((w) => w.varName))].join(', ');
          const writeLines = [...new Set(writesAfter.map((w) => `L${w.line}`))].join(', ');

          findings.push({
            ruleId: 'RULE-3',
            vulnerabilityName: 'Reentrancy in Withdrawal Function (CEI Violation)',
            fileName,
            functionName: `${contract.name}.${fn.name}()`,
            line: extCall.line,
            sourceSnippet: snippet,
            severity: hasMutex ? 'Medium' : 'Critical',
            confidence: hasMutex ? 'Medium' : 'High',
            explanation: `Static analysis detected an external call (${extCall.method}) in withdrawal function '${fn.name}' at line ${extCall.line} before state variable(s) [${affectedVars}] are updated (${writeLines}). ${hasMutex ? 'A reentrancy guard modifier is present, which mitigates single-function reentry, though CEI order is still violated.' : 'No nonReentrant guard was detected on this function.'} ${STATIC_DISCLAIMER}`,
            whyDangerous:
              'If the recipient is a smart contract, its receive() or fallback() function executes before the sender balance is reduced, potentially allowing recursive re-entry to drain funds.',
            remediation:
              'Follow the Checks-Effects-Interactions (CEI) pattern by updating user balances before making external calls, and add OpenZeppelin ReentrancyGuard (nonReentrant).',
            secureExample: SECURE_CEI_EXAMPLE,
          });
          continue;
        }

        // RULE 2 & RULE 4: Non-withdrawal function with external call followed by state modification
        if (hasCeiViolation) {
          const affectedVars = [...new Set(writesAfter.map((w) => w.varName))].join(', ');
          const writeLines = [...new Set(writesAfter.map((w) => `L${w.line}`))].join(', ');

          findings.push({
            ruleId: extCall.kind === 'external_contract_call' ? 'RULE-6' : 'RULE-2',
            vulnerabilityName:
              extCall.kind === 'external_contract_call'
                ? 'Potential Cross-Contract Reentrancy (State Modified After External Call)'
                : 'Checks-Effects-Interactions (CEI) Violation',
            fileName,
            functionName: `${contract.name}.${fn.name}()`,
            line: extCall.line,
            sourceSnippet: snippet,
            severity: hasMutex ? 'Low' : 'High',
            confidence: hasMutex ? 'Low' : 'High',
            explanation: `Static analysis detected state modification of [${affectedVars}] (${writeLines}) after an external call (${extCall.method}) at line ${extCall.line}. ${STATIC_DISCLAIMER}`,
            whyDangerous:
              'Modifying contract state after an external interaction leaves state inconsistent during the external call, creating single-function or cross-function reentrancy risk.',
            remediation:
              'Move all state updates before external calls (Checks-Effects-Interactions) and protect state-changing external-call functions with nonReentrant.',
            secureExample: SECURE_CEI_EXAMPLE,
          });
          continue;
        }

        // RULE 4 & RULE 5: Dangerous low-level call{value:...}() without nonReentrant guard
        // (even if no state write was detected after the call in this function)
        if ((extCall.kind === 'call_value' || extCall.kind === 'low_level_call') && !hasMutex) {
          const writesBefore = stateWrites.filter((w) => w.absIndex < extCall.absIndex);
          const ceiFollowed = writesBefore.length > 0;
          findings.push({
            ruleId: extCall.kind === 'call_value' ? 'RULE-4' : 'RULE-5',
            vulnerabilityName: 'Low-Level External Call Without Reentrancy Guard',
            fileName,
            functionName: `${contract.name}.${fn.name}()`,
            line: extCall.line,
            sourceSnippet: snippet,
            severity: ceiFollowed ? 'Low' : 'Medium',
            confidence: ceiFollowed ? 'Low' : 'Medium',
            explanation: `Function '${fn.name}' performs a low-level .${extCall.method}() at line ${extCall.line} without a nonReentrant modifier.${ceiFollowed ? ' State updates appear to precede the call (CEI), reducing single-function risk, but cross-function reentrancy remains possible.' : ''} ${STATIC_DISCLAIMER}`,
            whyDangerous:
              'Low-level .call{value: ...}() forwards all available gas by default, allowing the recipient contract to execute arbitrary logic or re-enter other unguarded functions.',
            remediation:
              'Add the nonReentrant modifier from OpenZeppelin ReentrancyGuard and verify the return value of .call().',
            secureExample: SECURE_CEI_EXAMPLE,
          });
          continue;
        }

        // RULE 6: External contract interaction without nonReentrant when function also modifies state
        if (extCall.kind === 'external_contract_call' && !hasMutex && stateWrites.length > 0) {
          findings.push({
            ruleId: 'RULE-6',
            vulnerabilityName: 'Unguarded External Contract Interaction',
            fileName,
            functionName: `${contract.name}.${fn.name}()`,
            line: extCall.line,
            sourceSnippet: snippet,
            severity: 'Medium',
            confidence: 'Low',
            explanation: `Function '${fn.name}' invokes external contract method '${extCall.method}' at line ${extCall.line} in a state-changing function without nonReentrant. ${STATIC_DISCLAIMER}`,
            whyDangerous:
              'Untrusted or upgradeable external contracts can call back into this contract or other state-sharing functions mid-execution.',
            remediation:
              'Apply nonReentrant to state-changing functions that interact with external contracts and follow Checks-Effects-Interactions.',
            secureExample: SECURE_CEI_EXAMPLE,
          });
        }
      }
    }
  }

  return findings;
}
