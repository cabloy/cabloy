import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

test('model replay passes the experimental fixture corpus', async () => {
  const { createModelReplayReport } = await import('../tools/skill-audit/model-replay.mjs');
  const report = createModelReplayReport();
  assert.equal(report.experimental, true);
  assert.equal(report.summary.fixtures, 6);
  assert.equal(report.summary.passed, 6);
  assert.deepEqual(report.failures, []);
});

test('model replay CLI emits JSON', () => {
  const output = execFileSync(
    process.execPath,
    ['repo-agent-governance/tools/skill-audit/model-replay.mjs'],
    { encoding: 'utf8' },
  );
  const report = JSON.parse(output);
  assert.equal(report.summary.overallPassRate, 1);
});
