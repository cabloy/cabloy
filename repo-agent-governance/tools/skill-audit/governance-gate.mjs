import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { createCommandReport } from './command-report.mjs';
import { createContextReport } from './context-report.mjs';
import { createFixtureReport } from './eval-fixtures.mjs';
import { createGovernanceReport } from './governance-report.mjs';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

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

export function buildGovernanceGateReport({ skillAudit, fixtures, governance, context, commands }) {
  const failures = [];
  const warnings = [];
  const review = [];
  if (skillAudit.status !== 'passed')
    failures.push({ type: 'skill-audit', detail: skillAudit.detail });
  if (fixtures.summary.failed || fixtures.summary.notRun) {
    failures.push({ type: 'fixtures', detail: fixtures.summary });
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
  return {
    schemaVersion: 1,
    status: failures.length ? 'failed' : 'passed',
    failures,
    warnings,
    review,
    summary: {
      behaviorCases: governance.review.behaviorCases,
      fixtures: fixtures.summary,
      commands: commands.summary,
      context: context.summary,
    },
    reports: { governance, context, commands, fixtures, skillAudit },
  };
}

function parseArgs(argv) {
  const args = { json: false };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--json') args.json = true;
    else if (argv[index] === '--reports-dir' && argv[index + 1]) args.reportsDir = argv[++index];
    else throw new Error(`Unknown argument: ${argv[index]}`);
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const reports = {
    skillAudit: runSkillAudit(),
    fixtures: createFixtureReport(),
    governance: createGovernanceReport(),
    context: createContextReport(),
    commands: createCommandReport(),
  };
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
  }
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (report.status === 'failed') process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
