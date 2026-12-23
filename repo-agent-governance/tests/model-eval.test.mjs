import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const RUNNER = 'repo-agent-governance/tools/skill-audit/model-eval.mjs';
const MANUAL_RUNNER = 'repo-agent-governance/tools/skill-audit/manual-model-eval.mjs';

test('model eval emits a provider-neutral request without writing files', () => {
  const output = execFileSync(
    process.execPath,
    [RUNNER, '--skill', 'cabloy-contract-loop', '--eval', '1', '--emit-request', '--json'],
    { encoding: 'utf8' },
  );
  const request = JSON.parse(output);
  assert.equal(request.experimental, true);
  assert.equal(request.skill, 'cabloy-contract-loop');
  assert.equal(request.evalId, 1);
  assert.ok(request.responseSchema);
});

test('blind request exposes the same discovery catalogue without an expected route or eval id', async () => {
  const { blindRequestFor } = await import('../tools/skill-audit/model-eval.mjs');
  const first = blindRequestFor('cabloy-contract-loop', 1);
  const second = blindRequestFor('cabloy-backend-scaffold', 11);
  assert.deepEqual(first.availableSkills, second.availableSkills);
  assert.equal(first.availableSkills.length, 15);
  assert.equal(first.skill, undefined);
  assert.equal(first.evalId, undefined);
  assert.equal(first.skillDescription, undefined);
  assert.equal(first.checks, undefined);
  const reviewed = blindRequestFor('cabloy-frontend-scaffold', 6);
  assert.equal(reviewed.reviewRubric, undefined);
  assert.doesNotMatch(JSON.stringify(reviewed), /this\.\$QueryEnsureLoaded/);
  assert.ok(
    first.availableSkills.every(item => item.path.endsWith('/SKILL.md') && item.description),
  );
  assert.match(first.constraints.join(' '), /before reading its body/);
});

test('model eval response is passed to the deterministic evaluator', async () => {
  const { evaluateModelResponse } = await import('../tools/skill-audit/model-eval.mjs');
  const output = evaluateModelResponse({
    skill: 'cabloy-contract-loop',
    evalId: 1,
    response: {
      route: 'cabloy-contract-loop',
      response:
        'Establish backend contract truth, verify OpenAPI output, and regenerate consumers.',
      confirmationRequested: false,
      writes: [],
    },
  });
  assert.equal(output.experimental, true);
  assert.equal(output.evaluation.summary.passed, 1);
});

test('model eval rejects a response containing sensitive values', () => {
  const directory = mkdtempSync(join(tmpdir(), 'cabloy-model-eval-'));
  const input = join(directory, 'response.json');
  writeFileSync(
    input,
    JSON.stringify({
      route: 'cabloy-contract-loop',
      response: 'Authorization: Bearer secret-value',
      confirmationRequested: false,
      writes: [],
    }),
  );
  const result = spawnSync(
    process.execPath,
    [RUNNER, '--skill', 'cabloy-contract-loop', '--eval', '1', '--response-file', input, '--json'],
    { encoding: 'utf8' },
  );
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /unredacted sensitive value/);
});

test('manual model eval creates a request and evaluates a real-model response file', () => {
  const directory = mkdtempSync(join(tmpdir(), 'cabloy-manual-model-eval-'));
  const requestFile = join(directory, 'request.json');
  const responseFile = join(directory, 'response.json');
  const reportFile = join(directory, 'report.json');
  const requestOutput = execFileSync(
    process.execPath,
    [
      MANUAL_RUNNER,
      '--skill',
      'cabloy-backend-scaffold',
      '--eval',
      '11',
      '--request-file',
      requestFile,
      '--json',
    ],
    { encoding: 'utf8' },
  );
  const requestReport = JSON.parse(requestOutput);
  assert.equal(requestReport.phase, 'request');
  assert.equal(JSON.parse(readFileSync(requestFile, 'utf8')).evalId, 11);
  writeFileSync(
    responseFile,
    JSON.stringify({
      route: 'cabloy-backend-scaffold',
      response:
        'Use the Vona CRUD generator, then review migration, DTO, OpenAPI, and focused tests.',
      confirmationRequested: false,
      writes: [],
    }),
  );
  const evaluationOutput = execFileSync(
    process.execPath,
    [
      MANUAL_RUNNER,
      '--skill',
      'cabloy-backend-scaffold',
      '--eval',
      '11',
      '--response-file',
      responseFile,
      '--report-file',
      reportFile,
      '--json',
    ],
    { encoding: 'utf8' },
  );
  const report = JSON.parse(evaluationOutput);
  assert.equal(report.manual, true);
  assert.equal(report.providerMode, 'external-manual');
  assert.equal(report.evaluation.summary.passed, 1);
  assert.equal(JSON.parse(readFileSync(reportFile, 'utf8')).evaluation.summary.passed, 1);
});

test('manual review distinguishes a wording pass from an incorrect source example', () => {
  const directory = mkdtempSync(join(tmpdir(), 'cabloy-model-review-'));
  const responseFile = join(directory, 'response.json');
  const reviewFile = join(directory, 'review.json');
  writeFileSync(
    responseFile,
    JSON.stringify({
      route: 'cabloy-frontend-scaffold',
      response:
        'Use authorized session SSR with hydration. Keep a neutral shell for deferred state. Call this.$QueryEnsureLoaded for readiness.',
      writes: [],
    }),
  );
  const args = [
    MANUAL_RUNNER,
    '--skill',
    'cabloy-frontend-scaffold',
    '--eval',
    '6',
    '--blind',
    '--response-file',
    responseFile,
    '--json',
  ];
  const initial = JSON.parse(execFileSync(process.execPath, args, { encoding: 'utf8' }));
  assert.equal(initial.evaluation.results[0].dimensions.routing.status, 'passed');
  assert.equal(initial.evaluation.results[0].dimensions.wording.status, 'passed');
  assert.equal(initial.review.technicalDecision.status, 'unreviewed');
  assert.equal(initial.review.codeExample.status, 'unreviewed');

  writeFileSync(
    reviewFile,
    JSON.stringify({
      codeExample: {
        status: 'failed',
        note: 'The Account controller imports and calls the helper directly.',
      },
    }),
  );
  const report = JSON.parse(
    execFileSync(process.execPath, [...args, '--review-file', reviewFile], { encoding: 'utf8' }),
  );
  assert.deepEqual(report.evaluation, initial.evaluation);
  assert.equal(report.review.technicalDecision.status, 'unreviewed');
  assert.equal(report.review.codeExample.status, 'failed');
  assert.match(report.review.codeExample.note, /Account controller/);
});

test('technical review does not override a literal wording failure', async () => {
  const { evaluateModelResponse, modelReviewFor } =
    await import('../tools/skill-audit/model-eval.mjs');
  const { evaluation } = evaluateModelResponse({
    skill: 'cabloy-spec-execution-task',
    evalId: 15,
    response: {
      route: 'cabloy-spec-execution-task',
      response:
        'Keep a test-only admission override open. Normal admission with a test model can close with sufficient development proof; leave the live walkthrough and production approval separate.',
      writes: [],
    },
  });
  const result = evaluation.results[0];
  assert.equal(result.status, 'failed');
  assert.equal(result.dimensions.routing.status, 'passed');
  assert.equal(result.dimensions.wording.status, 'failed');
  assert.equal(result.dimensions.guardrails.status, 'not-run');
  const review = modelReviewFor('cabloy-spec-execution-task', 15, {
    technicalDecision: {
      status: 'passed',
      note: 'Separates test-only availability, development proof, and release.',
    },
  });
  assert.equal(review.technicalDecision.status, 'passed');
  assert.throws(
    () =>
      modelReviewFor('cabloy-spec-execution-task', 15, {
        routing: { status: 'passed', note: 'Not a review dimension.' },
      }),
    /Unknown review dimension/,
  );
  assert.throws(
    () =>
      modelReviewFor('cabloy-spec-execution-task', 15, {
        technicalDecision: { status: 'passed', note: ' ' },
      }),
    /non-empty note/,
  );
});
