import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ALLOWLIST_PATH = join(ROOT_DIR, 'repo-agent-governance/command-allowlist.json');
const BASELINE_PATH = join(ROOT_DIR, 'repo-agent-governance/command-baseline.json');
const SOURCES = ['repo-agent-governance/skills', 'repo-docs'];

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function filesUnder(root) {
  const output = [];
  function walk(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && path.endsWith('.md')) output.push(path);
    }
  }
  walk(join(ROOT_DIR, root));
  return output;
}

function lineNumber(content, offset) {
  return content.slice(0, offset).split('\n').length;
}

function manifests() {
  const readScripts = relativePath => readJson(join(ROOT_DIR, relativePath)).scripts ?? {};
  return {
    root: readScripts('package.json'),
    // Workspace package.json files are generated and ignored. The authored
    // package.original.json manifests are the durable command sources and are
    // available in a clean checkout.
    vona: readScripts('vona/package.original.json'),
    zova: readScripts('zova/package.original.json'),
  };
}

export function semanticChecks(root, vona, zova) {
  const issues = [];
  const rootValue = (name, expected) => {
    if (root[name] !== expected)
      issues.push({ type: 'root-wrapper', command: name, expected, actual: root[name] ?? null });
  };
  rootValue('deps:vona', 'pnpm --dir vona run vona :tools:deps');
  rootValue('deps:zova', 'pnpm --dir zova run zova :tools:deps');
  rootValue('tsc', 'npm run tsc:zova && npm run tsc:vona');
  for (const [name, value] of Object.entries(root)) {
    if (name.startsWith('build:zova') && !value.includes('scripts/buildZovaIsolated.ts')) {
      issues.push({ type: 'build-coordinator', command: name, actual: value });
    }
  }
  for (const [name, value] of Object.entries(zova)) {
    const match = name.match(/^build:(ssr|rest):(.+)$/);
    if (!match) continue;
    const operation = match[1];
    const flavor = match[2];
    if (flavor.endsWith('Batch')) continue;
    const expected = `npm run build:isolated -- --operation ${operation} ${flavor}`;
    if (value !== expected)
      issues.push({ type: 'paired-build', command: name, expected, actual: value });
  }
  return issues;
}

function commandEditionSpecific(command) {
  return /cabloy(?:Basic|Start)/.test(command);
}

function referenceFingerprint(source, context, command) {
  return createHash('sha256')
    .update(`${source}\0${context}\0${command}`)
    .digest('hex')
    .slice(0, 16);
}

function wrapperIssues() {
  const root = readJson(join(ROOT_DIR, 'package.json')).scripts ?? {};
  const issues = [];
  for (const [name, value] of Object.entries(root)) {
    const match = typeof value === 'string' && value.match(/^cd (vona|zova) && npm run ([\w:-]+)$/);
    if (!match) continue;
    const workspace = readJson(join(ROOT_DIR, `${match[1]}/package.original.json`)).scripts ?? {};
    if (!workspace[match[2]]) issues.push({ wrapper: name, context: match[1], target: match[2] });
  }
  return issues;
}

function classify(command, context, scripts, allowlist) {
  const key = `${context}:${command}`;
  const allowed = allowlist.entries.find(entry => entry.key === key);
  if (allowed) return { status: 'allowlisted', reason: allowed.reason };
  if (scripts[context].has(command)) return { status: 'current' };
  if (commandEditionSpecific(command)) return { status: 'edition-specific' };
  return { status: 'missing' };
}

function allowlistReview(allowlist, references) {
  const today = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  const allowedCategories = new Set([
    'nested-workspace',
    'illustrative-example',
    'edition-specific',
    'legacy-compatibility',
  ]);
  const issues = [];
  const used = new Set(
    references
      .filter(item => item.status === 'allowlisted')
      .map(item => `${item.context}:${item.command}`),
  );
  for (const entry of allowlist.entries) {
    const label = entry.key ?? 'unknown';
    if (
      !entry.reason ||
      !entry.owner ||
      !entry.category ||
      !allowedCategories.has(entry.category)
    ) {
      issues.push({ type: 'invalid-metadata', key: label });
    }
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(entry.lastReviewed ?? '') ||
      !Number.isInteger(entry.reviewIntervalDays) ||
      entry.reviewIntervalDays < 1
    ) {
      issues.push({ type: 'invalid-review', key: label });
    } else if (
      Date.parse(`${entry.lastReviewed}T00:00:00Z`) + entry.reviewIntervalDays * 86400000 <
      today
    ) {
      issues.push({ type: 'overdue', key: label });
    }
    if (
      !Array.isArray(entry.editionScope) ||
      entry.editionScope.some(item => !['basic', 'start'].includes(item))
    ) {
      issues.push({ type: 'invalid-edition-scope', key: label });
    }
    if (!used.has(entry.key)) issues.push({ type: 'unused', key: label });
  }
  return issues;
}

export function createCommandReport() {
  const manifestsValue = manifests();
  const scripts = {
    root: new Set(Object.keys(manifestsValue.root)),
    vona: new Set(Object.keys(manifestsValue.vona)),
    zova: new Set(Object.keys(manifestsValue.zova)),
  };
  const allowlist = readJson(ALLOWLIST_PATH);
  if (allowlist.schemaVersion !== 1 || !Array.isArray(allowlist.entries)) {
    throw new Error('Invalid command allowlist');
  }
  const references = [];
  for (const source of SOURCES) {
    for (const path of filesUnder(source)) {
      const content = readFileSync(path, 'utf8');
      const patterns = [
        /(?:cd\s+(vona|zova)\s*&&\s*)?npm\s+run\s+(?:--silent\s+)?([\w:-]+)/g,
        /pnpm\s+--dir\s+(vona|zova)\s+run\s+([\w:-]+)/g,
      ];
      for (const pattern of patterns) {
        for (const match of content.matchAll(pattern)) {
          const context = match[1] ?? 'root';
          const command = match[2];
          const classification = classify(command, context, scripts, allowlist);
          references.push({
            source: relative(ROOT_DIR, path),
            line: lineNumber(content, match.index),
            context,
            command,
            editionSpecific: commandEditionSpecific(command),
            fingerprint: referenceFingerprint(relative(ROOT_DIR, path), context, command),
            ...classification,
          });
        }
      }
    }
  }
  references.sort(
    (a, b) =>
      a.source.localeCompare(b.source) || a.line - b.line || a.command.localeCompare(b.command),
  );
  const summary = {
    total: references.length,
    current: references.filter(item => item.status === 'current').length,
    allowlisted: references.filter(item => item.status === 'allowlisted').length,
    editionSpecific: references.filter(item => item.status === 'edition-specific').length,
    missing: references.filter(item => item.status === 'missing').length,
    wrapperIssues: wrapperIssues().length,
  };
  const allowlistIssues = allowlistReview(allowlist, references);
  summary.allowlistIssues = allowlistIssues.length;
  const semanticIssues = semanticChecks(
    manifestsValue.root,
    manifestsValue.vona,
    manifestsValue.zova,
  );
  summary.semanticIssues = semanticIssues.length;
  const baseline = readJson(BASELINE_PATH);
  if (baseline.schemaVersion !== 1 || !Array.isArray(baseline.fingerprints)) {
    throw new Error('Invalid command baseline');
  }
  const currentFingerprints = new Set(references.map(item => item.fingerprint));
  const baselineFingerprints = new Set(baseline.fingerprints);
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    manifests: {
      rootScripts: Object.keys(manifestsValue.root).length,
      vonaScripts: Object.keys(manifestsValue.vona).length,
      zovaScripts: Object.keys(manifestsValue.zova).length,
    },
    summary,
    baseline: {
      newReferences: references.filter(item => !baselineFingerprints.has(item.fingerprint)).length,
      removedReferences: baseline.fingerprints.filter(item => !currentFingerprints.has(item))
        .length,
    },
    wrapperIssues: wrapperIssues(),
    semanticIssues,
    allowlistIssues,
    unresolvedMissing: references.filter(item => item.status === 'missing'),
    references,
  };
}

function main() {
  const report = createCommandReport();
  if (process.argv.includes('--json')) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    process.stdout.write('Command reference report\n');
    process.stdout.write(`References: ${report.summary.total}\n`);
    process.stdout.write(`Current: ${report.summary.current}\n`);
    process.stdout.write(`Allowlisted: ${report.summary.allowlisted}\n`);
    process.stdout.write(`Edition-specific: ${report.summary.editionSpecific}\n`);
    process.stdout.write(`Missing: ${report.summary.missing}\n`);
    process.stdout.write(`Semantic issues: ${report.summary.semanticIssues}\n`);
    process.stdout.write(`Allowlist issues: ${report.summary.allowlistIssues}\n`);
    for (const item of report.unresolvedMissing) {
      process.stdout.write(
        `Missing ${item.context}:${item.command} at ${item.source}:${item.line}\n`,
      );
    }
  }
  if (report.summary.missing || report.summary.semanticIssues || report.summary.allowlistIssues)
    process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
