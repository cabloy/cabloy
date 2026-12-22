import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

test('routing signal audit accepts current resolved boundaries', async () => {
  const { auditRoutingSignals } = await import('../tools/skill-audit/routing-signal-audit.mjs');
  const report = auditRoutingSignals();
  assert.deepEqual(report.summary, {
    duplicatePositive: 0,
    sameRouteOverlap: 0,
    crossRouteConflicts: 2,
    resolved: 2,
    resolutionRecords: 2,
    resolutionIssues: 0,
    unresolved: 0,
    review: 0,
  });
});

test('routing signal audit detects duplicate and unresolved signals', async () => {
  const { auditRoutingSignals } = await import('../tools/skill-audit/routing-signal-audit.mjs');
  const report = auditRoutingSignals({
    schemaVersion: 1,
    routes: [
      {
        skill: 'one',
        priority: 1,
        positiveSignals: ['shared', 'self-conflict'],
        negativeSignals: ['self-conflict'],
      },
      {
        skill: 'two',
        priority: 1,
        positiveSignals: ['shared'],
        negativeSignals: ['other'],
      },
    ],
    probes: [],
  });
  assert.equal(report.summary.duplicatePositive, 1);
  assert.equal(report.summary.sameRouteOverlap, 1);
  assert.equal(report.summary.resolutionRecords, 0);
  assert.equal(report.summary.unresolved, 2);
});

test('routing signal audit CLI emits JSON', () => {
  const output = execFileSync(
    process.execPath,
    ['repo-agent-governance/tools/skill-audit/routing-signal-audit.mjs'],
    { encoding: 'utf8' },
  );
  const report = JSON.parse(output);
  assert.equal(report.summary.unresolved, 0);
});
