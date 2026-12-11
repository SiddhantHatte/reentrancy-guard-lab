import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ReentrancyDetector, scanSource, scanFiles } from '../scanner.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');
const vulnerablePath = path.join(repoRoot, 'contracts', 'VulnerableBank.sol');
const securePath = path.join(repoRoot, 'contracts', 'SecureBank.sol');

const REQUIRED_FINDING_FIELDS = [
  'vulnerabilityName',
  'fileName',
  'functionName',
  'line',
  'sourceSnippet',
  'severity',
  'confidence',
  'explanation',
  'whyDangerous',
  'remediation',
  'secureExample',
];

function assertValidFindingSchema(finding) {
  for (const field of REQUIRED_FINDING_FIELDS) {
    assert.ok(field in finding, `Finding missing required field: ${field}`);
    assert.notEqual(finding[field], undefined, `Finding field ${field} is undefined`);
    assert.notEqual(finding[field], '', `Finding field ${field} is empty`);
  }
  assert.equal(typeof finding.line, 'number');
  assert.ok(finding.line >= 1, 'Line number must be 1-based');
  assert.ok(['Critical', 'High', 'Medium', 'Low'].includes(finding.severity));
  assert.ok(['High', 'Medium', 'Low'].includes(finding.confidence));
}

test('RULE 1-3: detects classic withdrawal CEI violation with High confidence', () => {
  const source = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract MiniBank {
    mapping(address => uint256) public balances;

    function deposit() external payable {
        balances[msg.sender] += msg.value;
    }

    function withdraw() external {
        uint256 bal = balances[msg.sender];
        require(bal > 0, "No balance");
        (bool ok, ) = payable(msg.sender).call{value: bal}("");
        require(ok, "Failed");
        balances[msg.sender] = 0;
    }
}`;

  const report = scanSource(source, 'MiniBank.sol');
  assert.equal(report.findings.length, 1);
  const f = report.findings[0];
  assertValidFindingSchema(f);
  assert.equal(f.fileName, 'MiniBank.sol');
  assert.equal(f.functionName, 'MiniBank.withdraw()');
  assert.equal(f.line, 14);
  assert.equal(f.severity, 'Critical');
  assert.equal(f.confidence, 'High');
  assert.match(f.sourceSnippet, /\.call\{value: bal\}/);
  assert.match(report.disclaimer, /does not prove/i);
});

test('RULE 6: detects external contract interaction followed by state update', () => {
  const source = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface ICallback {
    function onClaim(address user) external;
}

contract ActionVault {
    mapping(address => bool) public executed;

    function executeWithCallback(address target) external {
        require(!executed[msg.sender], "Already executed");
        ICallback(target).onClaim(msg.sender);
        executed[msg.sender] = true;
    }
}`;

  const report = scanSource(source, 'RewardVault.sol');
  assert.equal(report.findings.length, 1);
  const f = report.findings[0];
  assertValidFindingSchema(f);
  assert.equal(f.ruleId, 'RULE-6');
  assert.equal(f.severity, 'High');
  assert.equal(f.confidence, 'High');
});

test('RULE 4 & 5: flags low-level call{value:...}() without nonReentrant even when no state write follows', () => {
  const source = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract Forwarder {
    uint256 public totalSent;

    function forward(address payable to) external payable {
        totalSent += msg.value;
        (bool ok, ) = to.call{value: msg.value}("");
        require(ok);
    }
}`;

  const report = scanSource(source, 'Forwarder.sol');
  assert.equal(report.findings.length, 1);
  const f = report.findings[0];
  assertValidFindingSchema(f);
  assert.equal(f.severity, 'Low');
  assert.equal(f.confidence, 'Low');
});

test('RULE 7: false-positive reduction for CEI + nonReentrant', () => {
  const source = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract SafeBank is ReentrancyGuard {
    mapping(address => uint256) public balances;

    function withdraw() external nonReentrant {
        uint256 bal = balances[msg.sender];
        require(bal > 0);
        balances[msg.sender] = 0;
        (bool ok, ) = payable(msg.sender).call{value: bal}("");
        require(ok);
    }
}`;

  const report = scanSource(source, 'SafeBank.sol');
  assert.equal(report.findings.length, 0);
});

test('RULE 7: false-positive reduction for inline mutex lock + CEI', () => {
  const source = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract MutexBank {
    mapping(address => uint256) public balances;
    bool private locked;

    function withdraw() external {
        require(!locked, "Reentrant");
        locked = true;
        uint256 bal = balances[msg.sender];
        balances[msg.sender] = 0;
        (bool ok, ) = payable(msg.sender).call{value: bal}("");
        require(ok);
        locked = false;
    }
}`;

  const report = scanSource(source, 'MutexBank.sol');
  assert.equal(report.findings.length, 0);
});

test('RULE 7: excludes view/pure functions and ignores comments/strings', () => {
  const source = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract ReadOnlyAndComments {
    mapping(address => uint256) public balances;

    // payable(msg.sender).call{value: 1 ether}("");
    /* balances[msg.sender] = 0; */
    function getHint() external pure returns (string memory) {
        return "payable(msg.sender).call{value: bal}()";
    }

    function getBalance(address user) external view returns (uint256) {
        return balances[user];
    }
}`;

  const report = scanSource(source, 'ReadOnlyAndComments.sol');
  assert.equal(report.findings.length, 0);
});

test('Integration: flags contracts/VulnerableBank.sol with High confidence', (t) => {
  if (!fs.existsSync(vulnerablePath)) {
    t.skip('contracts/VulnerableBank.sol not created yet');
    return;
  }
  const detector = new ReentrancyDetector();
  const report = detector.scanFiles(vulnerablePath);
  assert.ok(report.findings.length >= 1, 'Expected at least 1 finding in VulnerableBank.sol');
  const highConf = report.findings.filter((f) => f.confidence === 'High');
  assert.ok(highConf.length >= 1, 'Expected at least 1 High-confidence finding in VulnerableBank.sol');
  for (const f of report.findings) {
    assertValidFindingSchema(f);
  }
});

test('Integration: does not falsely flag contracts/SecureBank.sol as vulnerable', (t) => {
  if (!fs.existsSync(securePath)) {
    t.skip('contracts/SecureBank.sol not created yet');
    return;
  }
  const report = scanFiles(securePath);
  assert.equal(
    report.findings.length,
    0,
    `Expected 0 findings in SecureBank.sol, got: ${JSON.stringify(report.findings, null, 2)}`
  );
});
