import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

test('governance gate passes the current repository', async () => {
  const module = await import('../tools/skill-audit/governance-gate.mjs');
  const { createGovernanceReport } = await import('../tools/skill-audit/governance-report.mjs');
  const { createContextReport } = await import('../tools/skill-audit/context-report.mjs');
  const { createCommandReport } = await import('../tools/skill-audit/command-report.mjs');
  const { createFixtureReport } = await import('../tools/skill-audit/eval-fixtures.mjs');
  const report = module.buildGovernanceGateReport({
    skillAudit: { status: 'passed' },
    governance: createGovernanceReport(),
    context: createContextReport(),
    commands: createCommandReport(),
    fixtures: createFixtureReport(),
  });
  assert.equal(report.status, 'passed');
  assert.deepEqual(report.failures, []);
});

test('governance gate turns integrity failures into a failed status', async () => {
  const { buildGovernanceGateReport } = await import('../tools/skill-audit/governance-gate.mjs');
  const report = buildGovernanceGateReport({
    skillAudit: { status: 'passed' },
    governance: { review: { overdue: 0, behaviorCases: 1 }, adapters: [] },
    context: {
      summary: { unallowlistedExactDuplicates: 0, unresolvedSimilarPairs: 0 },
      baseline: { newSimilarPairs: 0, removedSimilarPairs: 0 },
    },
    commands: {
      summary: {
        missing: 1,
        wrapperIssues: 0,
        semanticIssues: 0,
        allowlistIssues: 0,
        editionSpecific: 0,
      },
      baseline: { newReferences: 0, removedReferences: 0 },
    },
    fixtures: { summary: { failed: 0, notRun: 0, total: 1, passed: 1 } },
  });
  assert.equal(report.status, 'failed');
  assert.ok(report.failures.some(failure => failure.type === 'command-integrity'));
});

test('governance gate CLI emits JSON', () => {
  const output = execFileSync(
    process.execPath,
    ['repo-agent-governance/tools/skill-audit/governance-gate.mjs', '--json'],
    { encoding: 'utf8' },
  );
  const report = JSON.parse(output);
  assert.equal(report.schemaVersion, 1);
  assert.equal(report.status, 'passed');
});
