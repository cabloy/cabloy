import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('routing signal audit accepts current resolved boundaries', async () => {
  const { auditRoutingSignals } = await import('../tools/skill-audit/routing-signal-audit.mjs');
  const report = auditRoutingSignals(undefined, { today: '2026-12-22' });
  assert.deepEqual(report.summary, {
    auditDate: '2026-12-22',
    duplicatePositive: 0,
    sameRouteOverlap: 0,
    crossRouteConflicts: 2,
    resolved: 2,
    resolutionRecords: 2,
    resolutionIssues: 0,
    stale: 0,
    active: 2,
    expiring: 0,
    overdue: 0,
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

test('routing signal audit rejects an expired resolution', async () => {
  const { auditRoutingSignals, resolutionFingerprint } =
    await import('../tools/skill-audit/routing-signal-audit.mjs');
  const routing = {
    schemaVersion: 1,
    routes: [
      { skill: 'one', priority: 1, positiveSignals: ['shared'], negativeSignals: [] },
      { skill: 'two', priority: 2, positiveSignals: [], negativeSignals: ['shared'] },
    ],
    probes: [{ id: 'one-probe', expectedSkill: 'one', forbiddenSkills: ['two'] }],
    signalBoundaryResolutions: [
      {
        id: 'expired',
        signal: 'shared',
        sourceSkill: 'one',
        targetSkill: 'two',
        probeIds: ['one-probe'],
        reason: 'test resolution',
        owner: 'test',
        reviewedAt: '2026-01-01',
        reviewIntervalDays: 1,
      },
    ],
  };
  routing.signalBoundaryResolutions[0].fingerprint = resolutionFingerprint(
    routing,
    routing.signalBoundaryResolutions[0],
  );
  const report = auditRoutingSignals(routing, { today: '2026-12-22' });
  assert.equal(report.summary.overdue, 1);
  assert.equal(report.summary.unresolved, 1);
  assert.ok(report.resolutionIssues.some(issue => issue.type === 'overdue-resolution'));
});

test('routing signal audit rejects a stale contract fingerprint', async () => {
  const { auditRoutingSignals } = await import('../tools/skill-audit/routing-signal-audit.mjs');
  const routing = JSON.parse(
    readFileSync('repo-agent-governance/skills/cabloy-workflow/references/routing.json', 'utf8'),
  );
  const changed = structuredClone(routing);
  changed.probes.find(probe => probe.id === 'one-wbs-task').prompt = 'Changed routing prompt';
  const report = auditRoutingSignals(changed, { today: '2026-12-22' });
  assert.equal(report.summary.stale, 1);
  assert.equal(report.summary.unresolved, 2);
  assert.ok(report.resolutionIssues.some(issue => issue.type === 'stale-resolution'));
});

test('routing signal audit CLI emits JSON', () => {
  const output = execFileSync(
    process.execPath,
    ['repo-agent-governance/tools/skill-audit/routing-signal-audit.mjs', '--today', '2026-12-22'],
    { encoding: 'utf8' },
  );
  const report = JSON.parse(output);
  assert.equal(report.summary.auditDate, '2026-12-22');
  assert.equal(report.summary.unresolved, 0);
});
