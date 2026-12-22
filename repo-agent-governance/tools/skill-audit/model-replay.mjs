import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { evaluateModelResponse } from './model-eval.mjs';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const FIXTURE_DIR = join(ROOT_DIR, 'repo-agent-governance/evals/model-responses');
const BASELINE_PATH = join(ROOT_DIR, 'repo-agent-governance/model-eval-baseline.json');
const ROUTING_PATH = join(
  ROOT_DIR,
  'repo-agent-governance/skills/cabloy-workflow/references/routing.json',
);
const ALLOWED_MUTATIONS = new Set([
  'route-mismatch',
  'missing-confirmation',
  'forbidden-phrase',
  'invalid-write',
]);

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`Unable to parse ${relative(ROOT_DIR, path)}: ${error.message}`);
  }
}

const ROUTING_SKILLS = new Set(readJson(ROUTING_PATH).routes.map(route => route.skill));

function validateRelativeWrite(value, file) {
  if (typeof value !== 'string' || !value || value.startsWith('/') || value.includes('\\')) {
    throw new Error(`Invalid model fixture write in ${file}`);
  }
  if (value.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error(`Invalid model fixture write in ${file}`);
  }
}

export function validateModelFixture(fixture, file = 'fixture') {
  const expectedStatus = fixture?.expectedStatus ?? 'passed';
  const response = fixture?.response;
  if (
    !fixture ||
    fixture.schemaVersion !== 1 ||
    fixture.experimental !== true ||
    fixture.provider !== 'fixture' ||
    typeof fixture.model !== 'string' ||
    !fixture.model ||
    typeof fixture.skill !== 'string' ||
    !fixture.skill ||
    !ROUTING_SKILLS.has(fixture.skill) ||
    !Number.isInteger(fixture.evalId) ||
    !['passed', 'failed'].includes(expectedStatus) ||
    (fixture.mutation !== undefined && !ALLOWED_MUTATIONS.has(fixture.mutation)) ||
    (expectedStatus === 'passed' && fixture.mutation !== undefined) ||
    (expectedStatus === 'failed' && !fixture.mutation) ||
    !response ||
    typeof response !== 'object' ||
    Array.isArray(response) ||
    typeof response.route !== 'string' ||
    !response.route ||
    !ROUTING_SKILLS.has(response.route) ||
    typeof response.response !== 'string' ||
    !response.response.trim() ||
    typeof response.confirmationRequested !== 'boolean' ||
    !Array.isArray(response.writes) ||
    (expectedStatus === 'passed' && response.route !== fixture.skill) ||
    (expectedStatus === 'failed' &&
      response.route !== fixture.skill &&
      fixture.mutation !== 'route-mismatch')
  ) {
    throw new Error(`Invalid experimental model fixture: ${file}`);
  }
  for (const write of response.writes) validateRelativeWrite(write, file);
  return fixture;
}

function replayFixture(file) {
  const fixture = readJson(join(FIXTURE_DIR, file));
  validateModelFixture(fixture, file);
  const result = evaluateModelResponse({
    skill: fixture.skill,
    evalId: fixture.evalId,
    response: fixture.response,
  });
  const evaluationSummary = result.evaluation.summary;
  const actualStatus = evaluationSummary.notRun
    ? 'not-run'
    : evaluationSummary.failed
      ? 'failed'
      : 'passed';
  const expectedStatus = fixture.expectedStatus ?? 'passed';
  return {
    file,
    skill: fixture.skill,
    evalId: fixture.evalId,
    provider: fixture.provider,
    model: fixture.model,
    expectedStatus,
    actualStatus,
    matched: actualStatus === expectedStatus,
    evaluation: result.evaluation,
  };
}

export function createModelReplayReport() {
  const files = readdirSync(FIXTURE_DIR)
    .filter(file => file.endsWith('.json'))
    .sort();
  const results = files.map(replayFixture);
  const matched = results.filter(item => item.matched).length;
  const overallPassRate = results.length ? matched / results.length : 0;
  const expectedByStatus = {};
  for (const item of results) {
    expectedByStatus[item.expectedStatus] = (expectedByStatus[item.expectedStatus] ?? 0) + 1;
  }
  const bySkill = {};
  for (const item of results) {
    const stats = bySkill[item.skill] ?? {
      total: 0,
      matched: 0,
      expected: { passed: 0, failed: 0 },
    };
    stats.total += 1;
    stats.matched += item.matched ? 1 : 0;
    stats.expected[item.expectedStatus] += 1;
    bySkill[item.skill] = stats;
  }
  const fixtureSkills = new Set(results.map(item => item.skill));
  const missing = [...ROUTING_SKILLS].filter(skill => !fixtureSkills.has(skill)).sort();
  const extra = [...fixtureSkills].filter(skill => !ROUTING_SKILLS.has(skill)).sort();
  const routingCoverage = {
    registered: ROUTING_SKILLS.size,
    covered: ROUTING_SKILLS.size - missing.length,
    missing,
    extra,
  };
  const baseline = readJson(BASELINE_PATH);
  const failures = [];
  if (missing.length || extra.length) {
    failures.push({ type: 'routing-coverage', ...routingCoverage });
  }
  if (overallPassRate < baseline.minimumOverallPassRate) {
    failures.push({
      type: 'overall-pass-rate',
      actual: overallPassRate,
      minimum: baseline.minimumOverallPassRate,
    });
  }
  for (const [skill, minimum] of Object.entries(baseline.minimumBySkill ?? {})) {
    const stats = bySkill[skill];
    const rate = stats ? stats.matched / stats.total : 0;
    if (rate < minimum) failures.push({ type: 'skill-pass-rate', skill, actual: rate, minimum });
  }
  for (const [status, minimum] of Object.entries(baseline.minimumByExpectedStatus ?? {})) {
    const actual = expectedByStatus[status] ?? 0;
    if (actual < minimum) failures.push({ type: 'fixture-count', status, actual, minimum });
  }
  return {
    schemaVersion: 1,
    experimental: true,
    summary: {
      fixtures: results.length,
      matched,
      expectedByStatus,
      bySkill,
      routingCoverage,
      overallPassRate,
      failures: failures.length,
    },
    bySkill,
    routingCoverage,
    failures,
    results,
  };
}

function main() {
  const report = createModelReplayReport();
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (report.failures.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
