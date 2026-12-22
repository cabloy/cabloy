import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

test('routing probe replay passes the recorded observations', async () => {
  const { createRoutingProbeReplayReport } =
    await import('../tools/skill-audit/routing-probe-replay.mjs');
  const report = createRoutingProbeReplayReport();
  assert.equal(report.summary.probes, 14);
  assert.equal(report.summary.passed, 14);
  assert.equal(report.summary.failed, 0);
  assert.deepEqual(report.failures, []);
});

test('routing probe replay rejects missing and incorrect observations', async () => {
  const { createRoutingProbeReplayReport } =
    await import('../tools/skill-audit/routing-probe-replay.mjs');
  const routing = {
    schemaVersion: 1,
    routes: [{ skill: 'cabloy-backend-scaffold' }, { skill: 'cabloy-frontend-scaffold' }],
    probes: [
      {
        id: 'backend',
        expectedSkill: 'cabloy-backend-scaffold',
        forbiddenSkills: ['cabloy-frontend-scaffold'],
      },
      {
        id: 'frontend',
        expectedSkill: 'cabloy-frontend-scaffold',
        forbiddenSkills: ['cabloy-backend-scaffold'],
      },
    ],
  };
  const report = createRoutingProbeReplayReport({
    routing,
    fixture: {
      schemaVersion: 1,
      experimental: true,
      provider: 'fixture',
      cases: [{ id: 'backend', observedSkill: 'cabloy-frontend-scaffold' }],
    },
  });
  assert.equal(report.summary.failed, 2);
  assert.ok(
    report.results.some(
      result =>
        result.id === 'backend' &&
        result.failures.includes(
          'observed=cabloy-frontend-scaffold, expected=cabloy-backend-scaffold',
        ),
    ),
  );
  assert.ok(
    report.results.some(
      result => result.id === 'frontend' && result.failures.includes('missing observation'),
    ),
  );
  assert.equal(report.summary.failures, 2);
});

test('routing probe replay CLI emits JSON', () => {
  const output = execFileSync(
    process.execPath,
    ['repo-agent-governance/tools/skill-audit/routing-probe-replay.mjs'],
    { encoding: 'utf8' },
  );
  const report = JSON.parse(output);
  assert.equal(report.summary.passRate, 1);
});
