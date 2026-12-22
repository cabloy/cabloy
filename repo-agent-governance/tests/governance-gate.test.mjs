import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

test('governance gate passes the current repository', async () => {
  const module = await import('../tools/skill-audit/governance-gate.mjs');
  const { createGovernanceReport } = await import('../tools/skill-audit/governance-report.mjs');
  const { createContextReport } = await import('../tools/skill-audit/context-report.mjs');
  const { createCommandReport } = await import('../tools/skill-audit/command-report.mjs');
  const { createFixtureReport } = await import('../tools/skill-audit/eval-fixtures.mjs');
  const { createModelReplayReport } = await import('../tools/skill-audit/model-replay.mjs');
  const { createRoutingProbeReplayReport } =
    await import('../tools/skill-audit/routing-probe-replay.mjs');
  const { auditRoutingSignals } = await import('../tools/skill-audit/routing-signal-audit.mjs');
  const report = module.buildGovernanceGateReport({
    skillAudit: { status: 'passed' },
    governance: createGovernanceReport(),
    context: createContextReport(),
    commands: createCommandReport(),
    fixtures: createFixtureReport(),
    modelReplay: createModelReplayReport(),
    routingProbes: createRoutingProbeReplayReport(),
    routingSignals: auditRoutingSignals(),
  });
  assert.equal(report.status, 'passed');
  assert.deepEqual(report.failures, []);
  assert.equal(report.summary.modelReplay.matched, 20);
  assert.equal(Object.keys(report.summary.modelReplay.bySkill).length, 15);
  assert.equal(report.summary.modelReplay.routingCoverage.covered, 15);
  assert.equal(report.summary.routingProbes.passed, 14);
  assert.equal(report.summary.routingSignals.unresolved, 0);
  assert.equal(report.summary.routingSignals.resolved, 2);
  assert.equal(report.summary.routingSignals.overdue, 0);
  assert.equal(report.summary.routingSignals.stale, 0);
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

test('governance gate turns a model replay baseline failure into a failed status', async () => {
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
        missing: 0,
        wrapperIssues: 0,
        semanticIssues: 0,
        allowlistIssues: 0,
        editionSpecific: 0,
      },
      baseline: { newReferences: 0, removedReferences: 0 },
    },
    fixtures: { summary: { failed: 0, notRun: 0, total: 1, passed: 1 } },
    modelReplay: {
      summary: {
        fixtures: 1,
        matched: 0,
        expectedByStatus: { failed: 1 },
        overallPassRate: 0,
        failures: 1,
      },
      failures: [{ type: 'overall-pass-rate' }],
    },
  });
  assert.equal(report.status, 'failed');
  assert.ok(report.failures.some(failure => failure.type === 'model-replay'));
});

test('governance gate turns a routing probe failure into a failed status', async () => {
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
        missing: 0,
        wrapperIssues: 0,
        semanticIssues: 0,
        allowlistIssues: 0,
        editionSpecific: 0,
      },
      baseline: { newReferences: 0, removedReferences: 0 },
    },
    fixtures: { summary: { failed: 0, notRun: 0, total: 1, passed: 1 } },
    routingProbes: {
      summary: { probes: 1, passed: 0, failed: 1, passRate: 0, failures: 0 },
      failures: [],
    },
  });
  assert.equal(report.status, 'failed');
  assert.ok(report.failures.some(failure => failure.type === 'routing-probes'));
});

test('governance gate turns an unresolved routing signal into a failed status', async () => {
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
        missing: 0,
        wrapperIssues: 0,
        semanticIssues: 0,
        allowlistIssues: 0,
        editionSpecific: 0,
      },
      baseline: { newReferences: 0, removedReferences: 0 },
    },
    fixtures: { summary: { failed: 0, notRun: 0, total: 1, passed: 1 } },
    routingSignals: {
      summary: {
        duplicatePositive: 0,
        sameRouteOverlap: 0,
        crossRouteConflicts: 1,
        unresolved: 1,
        review: 0,
      },
    },
  });
  assert.equal(report.status, 'failed');
  assert.ok(report.failures.some(failure => failure.type === 'routing-signal-conflict'));
});

test('governance gate rejects incomplete baseline change records', async () => {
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
        missing: 0,
        wrapperIssues: 0,
        semanticIssues: 0,
        allowlistIssues: 0,
        editionSpecific: 0,
      },
      baseline: { newReferences: 0, removedReferences: 0 },
    },
    fixtures: { summary: { failed: 0, notRun: 0, total: 1, passed: 1 } },
    baselineChanges: {
      entries: [],
      failures: [{ type: 'incomplete-baseline-entry', id: 'change-1' }],
    },
  });
  assert.equal(report.status, 'failed');
});

test('baseline change validation matches action to current fingerprints', async () => {
  const { validateBaselineChanges } = await import('../tools/skill-audit/governance-gate.mjs');
  const valid = validateBaselineChanges({
    commands: { references: [{ fingerprint: 'command-current' }] },
    context: { similarPairs: [{ fingerprint: 'context-current' }] },
    ledger: {
      schemaVersion: 1,
      entries: [
        {
          id: 'add-command',
          scope: 'command',
          action: 'add',
          fingerprint: 'command-current',
          reason: 'accepted',
          owner: 'test',
          reviewedAt: '2026-12-22',
        },
        {
          id: 'remove-context',
          scope: 'context',
          action: 'remove',
          fingerprint: 'context-removed',
          reason: 'removed',
          owner: 'test',
          reviewedAt: '2026-12-22',
        },
      ],
    },
  });
  assert.equal(valid.failures.length, 0);
  const invalid = validateBaselineChanges({
    commands: { references: [{ fingerprint: 'command-current' }] },
    context: { similarPairs: [] },
    ledger: {
      schemaVersion: 1,
      entries: [
        {
          id: 'bad-remove',
          scope: 'command',
          action: 'remove',
          fingerprint: 'command-current',
          reason: 'bad',
          owner: 'test',
          reviewedAt: '2026-12-22',
        },
      ],
    },
  });
  assert.ok(invalid.failures.some(failure => failure.type === 'removed-fingerprint-still-current'));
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
  assert.equal(report.summary.modelReplay.matched, 20);
  assert.equal(report.summary.routingProbes.passed, 14);
  assert.equal(report.summary.routingSignals.unresolved, 0);
});

test('governance summary renders a compact markdown report', async () => {
  const { renderGovernanceSummary } = await import('../tools/skill-audit/governance-summary.mjs');
  const output = renderGovernanceSummary({
    status: 'passed',
    failures: [],
    warnings: [],
    review: [{ type: 'edition-specific-commands', count: 1 }],
    summary: {
      behaviorCases: 2,
      fixtures: { passed: 1, total: 1 },
      modelReplay: {
        fixtures: 2,
        matched: 2,
        expectedByStatus: { passed: 1, failed: 1 },
        bySkill: {
          'cabloy-contract-loop': {
            total: 2,
            matched: 2,
            expected: { passed: 1, failed: 1 },
          },
        },
        routingCoverage: { registered: 1, covered: 1, missing: [], extra: [] },
      },
      routingProbes: { probes: 2, passed: 2, failed: 0, failures: 0 },
      routingSignals: {
        auditDate: '2026-12-22',
        duplicatePositive: 0,
        sameRouteOverlap: 0,
        crossRouteConflicts: 1,
        resolved: 1,
        resolutionRecords: 1,
        resolutionIssues: 0,
        stale: 0,
        active: 1,
        expiring: 0,
        overdue: 0,
        unresolved: 0,
        review: 0,
      },
      commands: { total: 3, missing: 0, semanticIssues: 0 },
      context: { similarPairs: 1, unresolvedSimilarPairs: 0 },
    },
  });
  assert.match(output, /## Agent governance/);
  assert.match(output, /edition-specific-commands/);
  assert.match(output, /Model replay matched/);
  assert.match(output, /Model replay expected rejections/);
  assert.match(output, /Model replay route coverage/);
  assert.match(output, /Routing probes passed/);
  assert.match(output, /Routing signal conflicts/);
  assert.match(output, /Routing resolutions active/);
  assert.match(output, /Routing resolutions overdue/);
  assert.match(output, /Routing resolution stale/);
  assert.match(output, /Routing signals resolved/);
  assert.match(output, /Routing signal resolutions/);
  assert.match(output, /Model replay by skill/);
});
