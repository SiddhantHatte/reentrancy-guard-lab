#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { scanFiles, formatTextReport, formatMarkdownReport } from './scanner.js';

function printUsage() {
  console.log(`Usage: node detector/cli.js <file-or-dir> [more-paths...] [--json] [--md] [--out <path>]

Options:
  --json         Output report as JSON
  --md           Output report as Markdown
  --out <path>   Write report to file (infers .json or .md if format flag omitted)
  -h, --help     Show this help message`);
}

function parseArgs(argv) {
  const targets = [];
  let json = false;
  let md = false;
  let outPath = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      return { help: true };
    } else if (arg === '--json') {
      json = true;
    } else if (arg === '--md') {
      md = true;
    } else if (arg === '--out') {
      if (i + 1 >= argv.length) {
        throw new Error('Missing path after --out');
      }
      outPath = argv[++i];
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown option: ${arg}`);
    } else {
      targets.push(arg);
    }
  }

  return { help: false, targets, json, md, outPath };
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Error: ${err.message}`);
    printUsage();
    process.exit(1);
  }

  if (opts.help || opts.targets.length === 0) {
    printUsage();
    process.exit(opts.help ? 0 : 1);
  }

  let report;
  try {
    report = scanFiles(opts.targets);
  } catch (err) {
    console.error(`Scan failed: ${err.message}`);
    process.exit(1);
  }

  let format = 'text';
  if (opts.json) format = 'json';
  else if (opts.md) format = 'md';
  else if (opts.outPath && opts.outPath.endsWith('.json')) format = 'json';
  else if (opts.outPath && opts.outPath.endsWith('.md')) format = 'md';

  let output;
  if (format === 'json') {
    output = JSON.stringify(report, null, 2) + '\n';
  } else if (format === 'md') {
    output = formatMarkdownReport(report) + '\n';
  } else {
    output = formatTextReport(report) + '\n';
  }

  if (opts.outPath) {
    const resolvedOut = path.resolve(opts.outPath);
    fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
    fs.writeFileSync(resolvedOut, output, 'utf8');
    console.log(`Report written to ${opts.outPath} (${report.summary.totalFindings} finding(s))`);
  } else {
    process.stdout.write(output);
  }
}

main();
