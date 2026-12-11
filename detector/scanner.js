import fs from 'node:fs';
import path from 'node:path';
import { analyzeSoliditySource } from './rules/reentrancyRules.js';

const SCANNER_NAME = 'ReentrancyDetector';
const SCANNER_VERSION = '1.0.0';
const DISCLAIMER =
  'Static pattern analysis identifies suspicious code patterns and potential reentrancy risks; it does not prove a contract is exploitable without manual review or dynamic testing.';

const IGNORED_DIRS = new Set(['node_modules', '.git', 'artifacts', 'cache', 'dist', 'build']);

/**
 * Recursively collects .sol file paths from a file or directory path.
 */
function collectSolidityFiles(targetPath, out = []) {
  const resolved = path.resolve(targetPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Path does not exist: ${targetPath}`);
  }

  const stat = fs.statSync(resolved);
  if (stat.isFile()) {
    if (resolved.endsWith('.sol')) {
      out.push(resolved);
    }
    return out;
  }

  if (stat.isDirectory()) {
    const entries = fs.readdirSync(resolved, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name)) {
          collectSolidityFiles(path.join(resolved, entry.name), out);
        }
      } else if (entry.isFile() && entry.name.endsWith('.sol')) {
        out.push(path.join(resolved, entry.name));
      }
    }
  }

  return out;
}

/**
 * Computes summary counts across findings.
 */
function buildSummary(findings, filesScanned) {
  const bySeverity = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  const byConfidence = { High: 0, Medium: 0, Low: 0 };
  const filesWithFindings = new Set();

  for (const f of findings) {
    if (f.severity in bySeverity) bySeverity[f.severity]++;
    if (f.confidence in byConfidence) byConfidence[f.confidence]++;
    filesWithFindings.add(f.fileName);
  }

  return {
    totalFindings: findings.length,
    filesWithFindings: filesWithFindings.size,
    filesClean: Math.max(0, filesScanned.length - filesWithFindings.size),
    bySeverity,
    byConfidence,
  };
}

export class ReentrancyDetector {
  /**
   * Statically analyzes a raw Solidity source string.
   * @param {string} source
   * @param {string} [fileName='InlineContract.sol']
   */
  scanSource(source, fileName = 'InlineContract.sol') {
    if (typeof source !== 'string') {
      throw new TypeError('source must be a string');
    }
    const findings = analyzeSoliditySource(source, fileName);
    const scannedFiles = [fileName];
    return {
      scanner: SCANNER_NAME,
      version: SCANNER_VERSION,
      scannedAt: new Date().toISOString(),
      disclaimer: DISCLAIMER,
      filesScanned: scannedFiles,
      summary: buildSummary(findings, scannedFiles),
      findings,
    };
  }

  /**
   * Statically analyzes one or more Solidity files or directories.
   * @param {string | string[]} paths
   */
  scanFiles(paths) {
    const inputPaths = Array.isArray(paths) ? paths : [paths];
    const resolvedSet = new Set();

    for (const p of inputPaths) {
      for (const file of collectSolidityFiles(p)) {
        resolvedSet.add(file);
      }
    }

    const files = Array.from(resolvedSet).sort();
    const cwd = process.cwd();
    const scannedFiles = [];
    const allFindings = [];

    for (const absFile of files) {
      const rel = path.relative(cwd, absFile).replace(/\\/g, '/');
      const displayName = rel && !rel.startsWith('..') ? rel : absFile.replace(/\\/g, '/');
      const source = fs.readFileSync(absFile, 'utf8');
      const fileFindings = analyzeSoliditySource(source, displayName);
      scannedFiles.push(displayName);
      allFindings.push(...fileFindings);
    }

    return {
      scanner: SCANNER_NAME,
      version: SCANNER_VERSION,
      scannedAt: new Date().toISOString(),
      disclaimer: DISCLAIMER,
      filesScanned: scannedFiles,
      summary: buildSummary(allFindings, scannedFiles),
      findings: allFindings,
    };
  }
}

const defaultDetector = new ReentrancyDetector();

export function scanSource(source, fileName = 'InlineContract.sol') {
  return defaultDetector.scanSource(source, fileName);
}

export function scanFiles(paths) {
  return defaultDetector.scanFiles(paths);
}

/**
 * Formats a scan report as human-readable plain text.
 */
export function formatTextReport(report) {
  const lines = [];
  lines.push(`=== ${report.scanner} v${report.version} ===`);
  lines.push(`Scanned at: ${report.scannedAt}`);
  lines.push(`Files scanned (${report.filesScanned.length}): ${report.filesScanned.join(', ') || 'none'}`);
  lines.push(
    `Summary: ${report.summary.totalFindings} finding(s) ` +
      `[Critical: ${report.summary.bySeverity.Critical}, High: ${report.summary.bySeverity.High}, ` +
      `Medium: ${report.summary.bySeverity.Medium}, Low: ${report.summary.bySeverity.Low}]`
  );
  lines.push(`Disclaimer: ${report.disclaimer}`);
  lines.push('');

  if (report.findings.length === 0) {
    lines.push('No reentrancy risk patterns detected.');
    return lines.join('\n');
  }

  report.findings.forEach((f, idx) => {
    lines.push(`[${idx + 1}] ${f.vulnerabilityName} (${f.ruleId})`);
    lines.push(`    Location   : ${f.fileName}:${f.line} in ${f.functionName}`);
    lines.push(`    Severity   : ${f.severity} | Confidence: ${f.confidence}`);
    lines.push(`    Snippet    : ${f.sourceSnippet}`);
    lines.push(`    Explanation: ${f.explanation}`);
    lines.push(`    Why Danger : ${f.whyDangerous}`);
    lines.push(`    Remediation: ${f.remediation}`);
    lines.push('');
  });

  return lines.join('\n');
}

/**
 * Formats a scan report as Markdown.
 */
export function formatMarkdownReport(report) {
  const lines = [];
  lines.push(`# ReentrancyGuard Lab — Static Scan Report`);
  lines.push('');
  lines.push(`- **Scanner:** ${report.scanner} v${report.version}`);
  lines.push(`- **Scanned At:** ${report.scannedAt}`);
  lines.push(`- **Files Scanned:** ${report.filesScanned.length}`);
  lines.push(`- **Total Findings:** ${report.summary.totalFindings}`);
  lines.push('');
  lines.push(`> **Disclaimer:** ${report.disclaimer}`);
  lines.push('');
  lines.push('## Summary');
  lines.push('');
  lines.push('| Metric | Count |');
  lines.push('| --- | ---: |');
  lines.push(`| Critical | ${report.summary.bySeverity.Critical} |`);
  lines.push(`| High | ${report.summary.bySeverity.High} |`);
  lines.push(`| Medium | ${report.summary.bySeverity.Medium} |`);
  lines.push(`| Low | ${report.summary.bySeverity.Low} |`);
  lines.push(`| Files Clean | ${report.summary.filesClean} |`);
  lines.push(`| Files With Findings | ${report.summary.filesWithFindings} |`);
  lines.push('');

  lines.push('## Scanned Files');
  lines.push('');
  for (const file of report.filesScanned) {
    lines.push(`- \`${file}\``);
  }
  lines.push('');

  lines.push('## Findings');
  lines.push('');
  if (report.findings.length === 0) {
    lines.push('No reentrancy risk patterns detected.');
    return lines.join('\n');
  }

  report.findings.forEach((f, idx) => {
    lines.push(`### ${idx + 1}. ${f.vulnerabilityName} (\`${f.ruleId}\`)`);
    lines.push('');
    lines.push(`- **File:** \`${f.fileName}\` (Line ${f.line})`);
    lines.push(`- **Function:** \`${f.functionName}\``);
    lines.push(`- **Severity:** **${f.severity}** | **Confidence:** **${f.confidence}**`);
    lines.push('');
    lines.push('**Source Snippet:**');
    lines.push('```solidity');
    lines.push(f.sourceSnippet);
    lines.push('```');
    lines.push('');
    lines.push(`**Explanation:** ${f.explanation}`);
    lines.push('');
    lines.push(`**Why It Is Dangerous:** ${f.whyDangerous}`);
    lines.push('');
    lines.push(`**Remediation:** ${f.remediation}`);
    lines.push('');
    lines.push('<details>');
    lines.push('<summary>Secure Example</summary>');
    lines.push('');
    lines.push('```solidity');
    lines.push(f.secureExample);
    lines.push('```');
    lines.push('</details>');
    lines.push('');
  });

  return lines.join('\n');
}
