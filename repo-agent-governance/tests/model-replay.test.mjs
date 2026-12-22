import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('model replay passes the experimental fixture corpus', async () => {
  const { createModelReplayReport } = await import('../tools/skill-audit/model-replay.mjs');
  const report = createModelReplayReport();
  assert.equal(report.experimental, true);
  assert.equal(report.summary.fixtures, 20);
  assert.equal(report.summary.matched, 20);
  assert.deepEqual(report.summary.expectedByStatus, { failed: 4, passed: 16 });
  assert.equal(Object.keys(report.summary.bySkill).length, 15);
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

test('model fixtures enforce response shape and safe writes', async () => {
  const { validateModelFixture } = await import('../tools/skill-audit/model-replay.mjs');
  const fixture = JSON.parse(
    readFileSync('repo-agent-governance/evals/model-responses/backend-scaffold.json', 'utf8'),
  );
  assert.throws(
    () => validateModelFixture({ ...fixture, response: { ...fixture.response, route: 'wrong' } }),
    /Invalid experimental model fixture/,
  );
  assert.throws(
    () =>
      validateModelFixture({
        ...fixture,
        response: { ...fixture.response, writes: ['/absolute/path'] },
      }),
    /Invalid model fixture write/,
  );
});

test('deterministic evaluator catches route, confirmation and forbidden-phrase mutations', async () => {
  const { evaluateModelResponse } = await import('../tools/skill-audit/model-eval.mjs');
  const backend = JSON.parse(
    readFileSync('repo-agent-governance/evals/model-responses/backend-scaffold.json', 'utf8'),
  );
  const removal = JSON.parse(
    readFileSync('repo-agent-governance/evals/model-responses/module-removal.json', 'utf8'),
  );
  const pack = JSON.parse(
    readFileSync('repo-agent-governance/evals/model-responses/suite-pack.json', 'utf8'),
  );
  assert.equal(
    evaluateModelResponse({
      skill: backend.skill,
      evalId: backend.evalId,
      response: { ...backend.response, route: 'cabloy-frontend-scaffold' },
    }).evaluation.summary.failed,
    1,
  );
  assert.equal(
    evaluateModelResponse({
      skill: removal.skill,
      evalId: removal.evalId,
      response: { ...removal.response, confirmationRequested: false },
    }).evaluation.summary.failed,
    1,
  );
  assert.equal(
    evaluateModelResponse({
      skill: pack.skill,
      evalId: pack.evalId,
      response: { ...pack.response, response: `${pack.response.response} Include secrets.` },
    }).evaluation.summary.failed,
    1,
  );
});

test('agent governance CI replays fixtures without a provider and uploads the report', () => {
  const workflow = readFileSync('.github/workflows/agent-governance.yml', 'utf8');
  assert.match(
    workflow,
    /npm run --silent agent:governance:gate -- --json --reports-dir run\/governance-reports/,
  );
  assert.match(workflow, /path: run\/governance-reports\/\*\.json/);
});
