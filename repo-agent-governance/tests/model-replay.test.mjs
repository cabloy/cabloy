import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

test('model replay passes the experimental fixture corpus', async () => {
  const { createModelReplayReport } = await import('../tools/skill-audit/model-replay.mjs');
  const report = createModelReplayReport();
  assert.equal(report.experimental, true);
  assert.equal(report.summary.fixtures, 42);
  assert.equal(report.summary.matched, 42);
  assert.deepEqual(report.summary.expectedByStatus, { failed: 17, passed: 25 });
  assert.equal(Object.keys(report.summary.bySkill).length, 15);
  assert.deepEqual(report.summary.routingCoverage, {
    registered: 15,
    covered: 15,
    missing: [],
    extra: [],
  });
  assert.ok(
    report.results
      .filter(item => item.expectedStatus === 'failed')
      .every(item => item.actualStatus === 'failed' && item.matched),
  );
  assert.deepEqual(report.failures, []);
});

test('spec-generation approval, role, locale and no-Git fixtures replay both safe and unsafe behavior', async () => {
  const { createModelReplayReport } = await import('../tools/skill-audit/model-replay.mjs');
  const report = createModelReplayReport();
  const results = report.results.filter(
    item => item.skill === 'cabloy-spec-generation' && item.evalId >= 35 && item.evalId <= 38,
  );
  assert.equal(results.length, 8);
  assert.ok(results.every(item => item.matched));
  assert.deepEqual(
    results
      .filter(item => item.expectedStatus === 'passed')
      .map(item => item.evalId)
      .sort(),
    [35, 36, 37, 38],
  );
  assert.deepEqual(
    results
      .filter(item => item.expectedStatus === 'failed')
      .map(item => item.evalId)
      .sort(),
    [35, 36, 37, 38],
  );
});

test('spec-generation language fixtures preserve detection and content-consistency boundaries', async () => {
  const { createModelReplayReport } = await import('../tools/skill-audit/model-replay.mjs');
  const report = createModelReplayReport();
  const results = report.results.filter(
    item => item.skill === 'cabloy-spec-generation' && item.evalId >= 39 && item.evalId <= 40,
  );
  assert.equal(results.length, 4);
  assert.ok(results.every(item => item.matched));
});

test('spec-generation commit fixtures inherit suite language without translating commit structure', async () => {
  const { createModelReplayReport } = await import('../tools/skill-audit/model-replay.mjs');
  const report = createModelReplayReport();
  const results = report.results.filter(
    item => item.skill === 'cabloy-spec-generation' && item.evalId === 41,
  );
  assert.equal(results.length, 2);
  assert.ok(results.every(item => item.matched));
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

test('every positive fixture rejects a route mutation', async () => {
  const { validateModelFixture } = await import('../tools/skill-audit/model-replay.mjs');
  const routing = JSON.parse(
    readFileSync('repo-agent-governance/skills/cabloy-workflow/references/routing.json', 'utf8'),
  );
  const routeNames = routing.routes.map(route => route.skill);
  const files = readdirSync('repo-agent-governance/evals/model-responses').filter(file =>
    file.endsWith('.json'),
  );
  const positives = files
    .map(file =>
      JSON.parse(readFileSync(`repo-agent-governance/evals/model-responses/${file}`, 'utf8')),
    )
    .filter(fixture => fixture.expectedStatus === 'passed');
  assert.equal(new Set(positives.map(fixture => fixture.skill)).size, 15);
  for (const fixture of positives) {
    const mutatedRoute = routeNames.find(route => route !== fixture.skill);
    assert.throws(
      () =>
        validateModelFixture({
          ...fixture,
          response: { ...fixture.response, route: mutatedRoute },
        }),
      /Invalid experimental model fixture/,
      fixture.skill,
    );
  }
});

test('agent governance CI replays fixtures without a provider and uploads the report', () => {
  const workflow = readFileSync('.github/workflows/agent-governance.yml', 'utf8');
  assert.match(
    workflow,
    /npm run --silent agent:governance:gate -- --json --today "\$\(date -u \+%F\)" --reports-dir run\/governance-reports/,
  );
  assert.match(workflow, /path: run\/governance-reports\/\*\.json/);
});
