import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { createCommandReport } from './command-report.mjs';
import { createContextReport } from './context-report.mjs';
import { createFixtureReport } from './eval-fixtures.mjs';
import { createGovernanceReport } from './governance-report.mjs';
import { createModelReplayReport } from './model-replay.mjs';
import { createRoutingProbeReplayReport } from './routing-probe-replay.mjs';
import { auditRoutingSignals } from './routing-signal-audit.mjs';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const BASELINE_CHANGES_PATH = join(ROOT_DIR, 'repo-agent-governance/baseline-changes.json');

function runSkillAudit() {
  try {
    execFileSync(process.execPath, ['repo-agent-governance/tools/skill-audit/audit.mjs'], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
    });
    return { status: 'passed' };
  } catch (error) {
    return { status: 'failed', detail: error.stderr?.trim() || error.message };
  }
}

export function validateBaselineChanges({ commands, context, ledger } = {}) {
  const value = ledger ?? JSON.parse(readFileSync(BASELINE_CHANGES_PATH, 'utf8'));
  const entries = Array.isArray(value.entries) ? value.entries : [];
  const failures = [];
  const ids = new Set();
  const current = {
    command: new Set(commands?.references?.map(item => item.fingerprint) ?? []),
    context: new Set(context?.similarPairs?.map(item => item.fingerprint) ?? []),
  };
  const seen = new Set();
  for (const entry of entries) {
    if (!entry || typeof entry.id !== 'string' || ids.has(entry.id))
      failures.push({ type: 'invalid-baseline-entry', id: entry?.id ?? null });
    ids.add(entry?.id);
    if (
      !['command', 'context'].includes(entry?.scope) ||
      !['add', 'remove'].includes(entry?.action)
    ) {
      failures.push({ type: 'invalid-baseline-scope', id: entry?.id ?? null });
    }
    if (
      typeof entry?.fingerprint !== 'string' ||
      !entry.fingerprint ||
      typeof entry?.reason !== 'string' ||
      !entry.reason ||
      typeof entry?.owner !== 'string' ||
      !entry.owner ||
      !/^\d{4}-\d{2}-\d{2}$/.test(entry?.reviewedAt ?? '')
    ) {
      failures.push({ type: 'incomplete-baseline-entry', id: entry?.id ?? null });
    }
    if (
      ['command', 'context'].includes(entry?.scope) &&
      ['add', 'remove'].includes(entry?.action)
    ) {
      const key = `${entry.scope}:${entry.fingerprint}`;
      if (seen.has(key)) failures.push({ type: 'duplicate-baseline-fingerprint', id: entry.id });
      seen.add(key);
      if (entry.action === 'add' && !current[entry.scope].has(entry.fingerprint)) {
        failures.push({ type: 'added-fingerprint-not-current', id: entry.id });
      }
      if (entry.action === 'remove' && current[entry.scope].has(entry.fingerprint)) {
        failures.push({ type: 'removed-fingerprint-still-current', id: entry.id });
      }
    }
  }
  return {
    schemaVersion: value.schemaVersion,
    entries,
    failures,
    accepted: entries.length - failures.length,
    invalid: failures.length,
  };
}

export function buildGovernanceGateReport({
  skillAudit,
  fixtures,
  modelReplay = {
    summary: { fixtures: 0, matched: 0, expectedByStatus: {}, overallPassRate: 1, failures: 0 },
    failures: [],
  },
  routingProbes = {
    summary: { probes: 0, passed: 0, failed: 0, passRate: 1, failures: 0 },
    failures: [],
  },
  routingSignals = {
    summary: {
      duplicatePositive: 0,
      sameRouteOverlap: 0,
      crossRouteConflicts: 0,
      unresolved: 0,
      review: 0,
    },
  },
  governance,
  context,
  commands,
  baselineChanges = { entries: [], failures: [], accepted: 0, invalid: 0 },
}) {
  const failures = [];
  const warnings = [];
  const review = [];
  if (skillAudit.status !== 'passed')
    failures.push({ type: 'skill-audit', detail: skillAudit.detail });
  if (fixtures.summary.failed || fixtures.summary.notRun) {
    failures.push({ type: 'fixtures', detail: fixtures.summary });
  }
  if (modelReplay.failures?.length) {
    failures.push({ type: 'model-replay', detail: modelReplay.failures });
  }
  if (routingProbes.summary.failed || routingProbes.failures?.length) {
    failures.push({ type: 'routing-probes', detail: routingProbes });
  }
  if (routingSignals.summary.unresolved) {
    failures.push({ type: 'routing-signal-conflict', detail: routingSignals });
  }
  if (governance.review.overdue)
    failures.push({ type: 'review-overdue', count: governance.review.overdue });
  if (governance.adapters.some(adapter => adapter.status !== 'current')) {
    failures.push({
      type: 'adapter-drift',
      adapters: governance.adapters.filter(adapter => adapter.status !== 'current'),
    });
  }
  if (
    commands.summary.missing ||
    commands.summary.wrapperIssues ||
    commands.summary.semanticIssues ||
    commands.summary.allowlistIssues
  ) {
    failures.push({ type: 'command-integrity', summary: commands.summary });
  }
  if (context.summary.unallowlistedExactDuplicates || context.summary.unresolvedSimilarPairs) {
    failures.push({ type: 'context-conflict', summary: context.summary });
  }
  if (commands.baseline.newReferences || commands.baseline.removedReferences) {
    warnings.push({ type: 'command-baseline-delta', baseline: commands.baseline });
  }
  if (context.baseline.newSimilarPairs || context.baseline.removedSimilarPairs) {
    warnings.push({ type: 'context-baseline-delta', baseline: context.baseline });
  }
  if (commands.summary.editionSpecific)
    review.push({ type: 'edition-specific-commands', count: commands.summary.editionSpecific });
  if (baselineChanges.failures?.length) failures.push(...baselineChanges.failures);
  return {
    schemaVersion: 1,
    status: failures.length ? 'failed' : 'passed',
    failures,
    warnings,
    review,
    summary: {
      behaviorCases: governance.review.behaviorCases,
      fixtures: fixtures.summary,
      modelReplay: modelReplay.summary,
      routingProbes: routingProbes.summary,
      routingSignals: routingSignals.summary,
      commands: commands.summary,
      context: context.summary,
      baselineChanges: { accepted: baselineChanges.accepted, invalid: baselineChanges.invalid },
    },
    reports: {
      governance,
      context,
      commands,
      fixtures,
      modelReplay,
      routingProbes,
      routingSignals,
      skillAudit,
    },
    baselineChanges,
  };
}

function parseArgs(argv) {
  const args = { json: false };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--json') args.json = true;
    else if (argv[index] === '--reports-dir' && argv[index + 1]) args.reportsDir = argv[++index];
    else if (argv[index] === '--today' && argv[index + 1]) args.today = argv[++index];
    else throw new Error(`Unknown argument: ${argv[index]}`);
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const reports = {
    skillAudit: runSkillAudit(),
    fixtures: createFixtureReport(),
    modelReplay: createModelReplayReport(),
    routingProbes: createRoutingProbeReplayReport(),
    routingSignals: auditRoutingSignals(undefined, { today: args.today }),
    governance: createGovernanceReport(),
    context: createContextReport(),
    commands: createCommandReport(),
  };
  reports.baselineChanges = validateBaselineChanges({
    commands: reports.commands,
    context: reports.context,
  });
  const report = buildGovernanceGateReport(reports);
  if (args.reportsDir) {
    const directory = resolve(ROOT_DIR, args.reportsDir);
    mkdirSync(directory, { recursive: true });
    writeFileSync(
      join(directory, 'governance.json'),
      `${JSON.stringify(reports.governance, null, 2)}\n`,
    );
    writeFileSync(join(directory, 'context.json'), `${JSON.stringify(reports.context, null, 2)}\n`);
    writeFileSync(
      join(directory, 'commands.json'),
      `${JSON.stringify(reports.commands, null, 2)}\n`,
    );
    writeFileSync(
      join(directory, 'fixtures.json'),
      `${JSON.stringify(reports.fixtures, null, 2)}\n`,
    );
    writeFileSync(
      join(directory, 'model-replay.json'),
      `${JSON.stringify(reports.modelReplay, null, 2)}\n`,
    );
    writeFileSync(
      join(directory, 'routing-probes.json'),
      `${JSON.stringify(reports.routingProbes, null, 2)}\n`,
    );
    writeFileSync(
      join(directory, 'routing-signals.json'),
      `${JSON.stringify(reports.routingSignals, null, 2)}\n`,
    );
  }
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (report.status === 'failed') process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
