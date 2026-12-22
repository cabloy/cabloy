import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const RUNNER = 'repo-agent-governance/tools/skill-audit/model-eval.mjs';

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
