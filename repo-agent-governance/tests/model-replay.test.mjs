import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('model replay passes the experimental fixture corpus', async () => {
  const { createModelReplayReport } = await import('../tools/skill-audit/model-replay.mjs');
  const report = createModelReplayReport();
  assert.equal(report.experimental, true);
  assert.equal(report.summary.fixtures, 10);
  assert.equal(report.summary.matched, 10);
  assert.deepEqual(report.summary.expectedByStatus, { failed: 4, passed: 6 });
  assert.ok(
    report.results
      .filter(item => item.expectedStatus === 'failed')
      .every(item => item.actualStatus === 'failed' && item.matched),
  );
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

test('agent governance CI replays fixtures without a provider and uploads the report', () => {
  const workflow = readFileSync('.github/workflows/agent-governance.yml', 'utf8');
  assert.match(
    workflow,
    /npm run --silent skill:eval:model:replay > run\/governance-reports\/model-replay\.json/,
  );
  assert.match(workflow, /path: run\/governance-reports\/\*\.json/);
  assert.match(workflow, /Model response replay/);
  assert.match(workflow, /Expected rejections/);
});
