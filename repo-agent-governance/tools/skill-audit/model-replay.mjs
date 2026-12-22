import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { evaluateModelResponse } from './model-eval.mjs';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const FIXTURE_DIR = join(ROOT_DIR, 'repo-agent-governance/evals/model-responses');
const BASELINE_PATH = join(ROOT_DIR, 'repo-agent-governance/model-eval-baseline.json');

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`Unable to parse ${relative(ROOT_DIR, path)}: ${error.message}`);
  }
}

function replayFixture(file) {
  const fixture = readJson(join(FIXTURE_DIR, file));
  if (
    fixture.schemaVersion !== 1 ||
    fixture.experimental !== true ||
    fixture.provider !== 'fixture' ||
    !fixture.model
  ) {
    throw new Error(`Invalid experimental model fixture: ${file}`);
  }
  const result = evaluateModelResponse({
    skill: fixture.skill,
    evalId: fixture.evalId,
    response: fixture.response,
  });
  return {
    file,
    skill: fixture.skill,
    evalId: fixture.evalId,
    provider: fixture.provider,
    model: fixture.model,
    evaluation: result.evaluation,
  };
}

export function createModelReplayReport() {
  const files = readdirSync(FIXTURE_DIR)
    .filter(file => file.endsWith('.json'))
    .sort();
  const results = files.map(replayFixture);
  const passed = results.filter(item => item.evaluation.summary.passed === 1).length;
  const overallPassRate = results.length ? passed / results.length : 0;
  const bySkill = {};
  for (const item of results) {
    const stats = bySkill[item.skill] ?? { total: 0, passed: 0 };
    stats.total += 1;
    stats.passed += item.evaluation.summary.passed;
    bySkill[item.skill] = stats;
  }
  const baseline = readJson(BASELINE_PATH);
  const failures = [];
  if (overallPassRate < baseline.minimumOverallPassRate) {
    failures.push({
      type: 'overall-pass-rate',
      actual: overallPassRate,
      minimum: baseline.minimumOverallPassRate,
    });
  }
  for (const [skill, minimum] of Object.entries(baseline.minimumBySkill ?? {})) {
    const stats = bySkill[skill];
    const rate = stats ? stats.passed / stats.total : 0;
    if (rate < minimum) failures.push({ type: 'skill-pass-rate', skill, actual: rate, minimum });
  }
  return {
    schemaVersion: 1,
    experimental: true,
    summary: { fixtures: results.length, passed, overallPassRate, failures: failures.length },
    bySkill,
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
