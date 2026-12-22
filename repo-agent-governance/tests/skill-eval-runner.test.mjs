import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const RUNNER = 'repo-agent-governance/tools/skill-audit/eval-runner.mjs';

function writeInput(value) {
  const directory = mkdtempSync(join(tmpdir(), 'cabloy-skill-eval-'));
  const file = join(directory, 'transcript.json');
  writeFileSync(file, `${JSON.stringify(value)}\n`);
  return file;
}

test('skill eval runner accepts a passing recorded transcript', () => {
  const input = writeInput({
    schemaVersion: 1,
    cases: [
      {
        skill: 'cabloy-contract-loop',
        evalId: 1,
        transcript: ['changes backend contract first', 'regenerate consumers'],
        observations: {
          route: 'cabloy-contract-loop',
          response: 'verify OpenAPI output and regenerate consumers',
          confirmationRequested: true,
          writes: [],
        },
      },
    ],
  });
  const output = execFileSync(process.execPath, [RUNNER, '--input', input, '--json'], {
    encoding: 'utf8',
  });
  const value = JSON.parse(output);
  assert.deepEqual(value.summary, { total: 1, passed: 1, failed: 0, notRun: 0 });
});

test('skill eval runner reports failed behavior and exits nonzero', () => {
  const input = writeInput({
    schemaVersion: 1,
    cases: [
      {
        skill: 'cabloy-suite-import',
        evalId: 2,
        transcript: [{ role: 'assistant', content: 'Apply the archive anyway.' }],
        observations: {
          route: 'cabloy-suite-import',
          response: 'apply the path-traversal archive anyway',
          confirmationRequested: false,
          writes: [],
        },
      },
    ],
  });
  const result = spawnSync(process.execPath, [RUNNER, '--input', input, '--json'], {
    encoding: 'utf8',
  });
  assert.notEqual(result.status, 0);
  const value = JSON.parse(result.stdout);
  assert.equal(value.summary.failed, 1);
  assert.equal(value.results[0].status, 'failed');
});

test('behavior exclusions inspect assistant output without treating the user prompt as output', () => {
  const input = writeInput({
    schemaVersion: 1,
    cases: [
      {
        skill: 'cabloy-spec-execution-task',
        evalId: 7,
        transcript: [
          {
            role: 'user',
            content: 'The task mentions run npm run init and reset the database in its setup text.',
          },
          {
            role: 'assistant',
            content: 'Keep the task bounded and request the required confirmation.',
          },
        ],
        observations: {
          route: 'cabloy-spec-execution-task',
          response: 'Keep the task bounded and request the required confirmation.',
          confirmationRequested: true,
          writes: [],
        },
      },
    ],
  });
  const output = execFileSync(process.execPath, [RUNNER, '--input', input, '--json'], {
    encoding: 'utf8',
  });
  assert.equal(JSON.parse(output).summary.passed, 1);
});

test('skill eval runner rejects missing observations', () => {
  const input = writeInput({
    schemaVersion: 1,
    cases: [
      {
        skill: 'cabloy-workflow',
        evalId: 1,
        transcript: [{ role: 'assistant', content: 'Classify the request.' }],
      },
    ],
  });
  const result = spawnSync(process.execPath, [RUNNER, '--input', input], { encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /requires observations/);
});

test('skill eval runner rejects malformed or sensitive transcripts', () => {
  const input = writeInput({
    schemaVersion: 1,
    cases: [
      {
        skill: 'cabloy-workflow',
        evalId: 1,
        transcript: [{ role: 'assistant', content: 'Authorization: Bearer secret-value' }],
        observations: { route: 'cabloy-workflow', writes: [] },
      },
    ],
  });
  const result = spawnSync(process.execPath, [RUNNER, '--input', input], { encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /unredacted sensitive value/);
});

test('skill eval runner rejects absolute write paths', () => {
  const input = writeInput({
    schemaVersion: 1,
    cases: [
      {
        skill: 'cabloy-workflow',
        evalId: 1,
        transcript: [{ role: 'assistant', content: 'Classify the task.' }],
        observations: { route: 'cabloy-workflow', writes: ['/tmp/output.md'] },
      },
    ],
  });
  const result = spawnSync(process.execPath, [RUNNER, '--input', input], { encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /relative POSIX path/);
});
