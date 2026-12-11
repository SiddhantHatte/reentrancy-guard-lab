import React, { useRef, useState } from 'react';
import {
  SearchCode,
  Upload,
  Play,
  Download,
  Printer,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  FileCode2,
} from 'lucide-react';
import { SECURE_BANK_SOURCE, VULNERABLE_BANK_SOURCE } from '../data/contractSources';
import { scanSoliditySource } from '../services/reentrancyScanner';
import { ScanReport, Severity } from '../types';

const CUSTOM_TEMPLATE = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract CustomVault {
    mapping(address => uint256) public shares;

    function deposit() external payable {
        shares[msg.sender] += msg.value;
    }

    function claimPayout() external {
        uint256 amount = shares[msg.sender];
        require(amount > 0, "Nothing to claim");

        (bool ok, ) = payable(msg.sender).call{value: amount}("");
        require(ok, "Transfer failed");

        shares[msg.sender] = 0;
    }
}`;

export const ScannerSection: React.FC = () => {
  const [preset, setPreset] = useState<'vulnerable' | 'secure' | 'custom'>('vulnerable');
  const [sourceName, setSourceName] = useState('VulnerableBank.sol');
  const [code, setCode] = useState(VULNERABLE_BANK_SOURCE);
  const [report, setReport] = useState<ScanReport>(() =>
    scanSoliditySource(VULNERABLE_BANK_SOURCE, 'VulnerableBank.sol')
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadPreset = (target: 'vulnerable' | 'secure' | 'custom') => {
    setPreset(target);
    if (target === 'vulnerable') {
      setSourceName('VulnerableBank.sol');
      setCode(VULNERABLE_BANK_SOURCE);
      setReport(scanSoliditySource(VULNERABLE_BANK_SOURCE, 'VulnerableBank.sol'));
    } else if (target === 'secure') {
      setSourceName('SecureBank.sol');
      setCode(SECURE_BANK_SOURCE);
      setReport(scanSoliditySource(SECURE_BANK_SOURCE, 'SecureBank.sol'));
    } else {
      setSourceName('CustomVault.sol');
      setCode(CUSTOM_TEMPLATE);
      setReport(scanSoliditySource(CUSTOM_TEMPLATE, 'CustomVault.sol'));
    }
  };

  const handleScan = () => {
    setReport(scanSoliditySource(code, sourceName));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setPreset('custom');
      setSourceName(file.name);
      setCode(content);
      setReport(scanSoliditySource(content, file.name));
    };
    reader.readAsText(file);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sourceName.replace(/\.sol$/i, '')}-reentrancy-report.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const severityBadgeClass = (sev: Severity) => {
    switch (sev) {
      case 'CRITICAL':
        return 'bg-red-600 text-white';
      case 'HIGH':
        return 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30';
      case 'MEDIUM':
        return 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30';
      case 'LOW':
        return 'bg-zinc-200 dark:bg-charcoal-700 text-zinc-700 dark:text-zinc-300';
      default:
        return 'bg-zinc-100 dark:bg-charcoal-800 text-zinc-500';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <SearchCode className="w-5 h-5 text-red-500" />
            <h1 className="text-xl font-semibold text-zinc-900 dark:text-white">
              Solidity Reentrancy Static Scanner
            </h1>
          </div>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            In-browser TypeScript static analyzer implementing all 7 reentrancy &amp; CEI detection
            rules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-charcoal-600 hover:bg-zinc-100 dark:hover:bg-charcoal-700 text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
          <button
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-charcoal-600 hover:bg-zinc-100 dark:hover:bg-charcoal-700 text-xs font-medium"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / PDF Report
          </button>
        </div>
      </div>

      {/* Print-only Report Header */}
      <div className="hidden print-only border-b border-zinc-300 pb-4 mb-4">
        <h1 className="text-xl font-bold">ReentrancyGuard Lab — Static Analysis Report</h1>
        <p className="text-xs text-zinc-600 mt-1">
          File: {report.sourceName} | Scanned: {new Date(report.scannedAt).toLocaleString()} |
          Status: {report.riskStatus}
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Editor Column */}
        <div className="no-print xl:col-span-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-zinc-200 dark:border-charcoal-700 bg-zinc-100 dark:bg-charcoal-800 p-1">
              {(['vulnerable', 'secure', 'custom'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => loadPreset(p)}
                  className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                    preset === p
                      ? 'bg-white dark:bg-charcoal-900 text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {p === 'vulnerable'
                    ? 'VulnerableBank'
                    : p === 'secure'
                    ? 'SecureBank'
                    : 'Custom'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".sol"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-charcoal-600 hover:bg-zinc-100 dark:hover:bg-charcoal-700 text-xs font-medium"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload .sol
              </button>
              <button
                onClick={handleScan}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                Scan Source
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-zinc-50 dark:bg-[#0D0F13] overflow-hidden">
            <div className="px-4 py-2 border-b border-zinc-200 dark:border-charcoal-700 bg-zinc-100 dark:bg-charcoal-800 flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono text-xs text-zinc-700 dark:text-zinc-300">
                <FileCode2 className="w-3.5 h-3.5" />
                {sourceName}
              </div>
              <span className="text-[11px] font-mono text-zinc-500">
                {code.split(/\r?\n/).length} lines
              </span>
            </div>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              className="code-editor w-full h-[520px] p-4 bg-transparent text-xs leading-6 text-zinc-800 dark:text-zinc-200 focus:outline-none resize-y"
            />
          </div>
        </div>

        {/* Findings Column */}
        <div className="xl:col-span-6 space-y-4">
          {/* Summary Banner */}
          <div className="rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {report.riskStatus === 'VULNERABLE' ? (
                  <ShieldAlert className="w-5 h-5 text-red-500" />
                ) : report.riskStatus === 'WARNING' ? (
                  <AlertTriangle className="w-5 h-5 text-amber-500" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-emerald-500" />
                )}
                <div>
                  <div className="text-sm font-semibold text-zinc-900 dark:text-white">
                    Scan Status: {report.riskStatus}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    {report.linesScanned} lines · {report.functionsAnalyzed} functions analyzed ·{' '}
                    {report.summary.total} findings
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 font-mono text-xs">
                <span className="px-2 py-0.5 rounded bg-red-600 text-white">
                  CRIT: {report.summary.critical}
                </span>
                <span className="px-2 py-0.5 rounded bg-red-500/15 text-red-600 dark:text-red-400">
                  HIGH: {report.summary.high}
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  MED: {report.summary.medium}
                </span>
                <span className="px-2 py-0.5 rounded bg-zinc-200 dark:bg-charcoal-700 text-zinc-700 dark:text-zinc-300">
                  LOW: {report.summary.low}
                </span>
              </div>
            </div>
          </div>

          {/* Findings List */}
          {report.findings.length === 0 ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-6 text-center space-y-2">
              <ShieldCheck className="w-8 h-8 text-emerald-500 mx-auto" />
              <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                No Reentrancy Vulnerabilities Detected
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
                All 7 static analysis rules passed. State updates precede external calls (CEI) and
                functions are protected with <code className="font-mono">nonReentrant</code>.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
              {report.findings.map((f) => (
                <div
                  key={f.id}
                  className="print-break-inside-avoid rounded-xl border border-zinc-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider ${severityBadgeClass(
                          f.severity
                        )}`}
                      >
                        {f.severity}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-zinc-100 dark:bg-charcoal-900 text-zinc-600 dark:text-zinc-300">
                        Confidence: {f.confidence}
                      </span>
                      <span className="font-mono text-xs text-zinc-500">{f.ruleId}</span>
                    </div>
                    <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                      {f.contractName}.{f.functionName}() · Line {f.line}
                    </span>
                  </div>

                  <div className="text-sm font-semibold text-zinc-900 dark:text-white">
                    {f.ruleName}
                  </div>

                  <pre className="p-2.5 rounded-lg bg-zinc-50 dark:bg-[#0D0F13] border border-zinc-200 dark:border-charcoal-700 font-mono text-[11px] overflow-x-auto text-zinc-800 dark:text-zinc-200">
                    {f.snippet}
                  </pre>

                  <div className="space-y-1.5 text-xs">
                    <p className="text-zinc-700 dark:text-zinc-300">
                      <strong className="text-zinc-900 dark:text-white">Explanation: </strong>
                      {f.explanation}
                    </p>
                    <p className="text-zinc-700 dark:text-zinc-300">
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        Remediation:{' '}
                      </strong>
                      {f.remediation}
                    </p>
                  </div>

                  <details className="text-xs">
                    <summary className="cursor-pointer font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white">
                      View Secure Code Example
                    </summary>
                    <pre className="mt-2 p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20 font-mono text-[11px] overflow-x-auto text-zinc-800 dark:text-zinc-200">
                      {f.secureExample}
                    </pre>
                  </details>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
