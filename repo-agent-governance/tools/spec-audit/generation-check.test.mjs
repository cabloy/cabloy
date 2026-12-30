import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { lstat, readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';

import { createSpecGenerationCheck } from './generation-check.mjs';

const ROOT = resolve('.');
const FIXTURES = resolve('repo-agent-governance/tests/fixtures');

test('generation check passes repaired fixture and exposes stable readiness sections', async () => {
  const result = await createSpecGenerationCheck({
    root: ROOT,
    target: resolve(FIXTURES, 'a-library-repaired'),
  });
  assert.equal(result.schemaVersion, 1);
  assert.equal(result.ok, true, JSON.stringify(result.blocking));
  assert.equal(result.blocking.length, 0);
  assert.equal(result.checks.audit.gateSummary.links.ok, true);
  assert.equal(result.checks.dispatch.next.id, 'WBS-LIB-20-01');
  assert.equal(result.checks.dispatch.finished, false);
});

test('generation check blocks initial fixture on lifecycle and dispatch readiness without writing', async () => {
  const directory = resolve(FIXTURES, 'a-library-initial');
  const files = [];
  for (const file of await readdir(directory)) {
    const path = resolve(directory, file);
    if ((await lstat(path)).isFile() && file.endsWith('.md')) files.push(file);
  }
  const before = new Map(
    await Promise.all(
      files.map(async file => [file, await readFile(resolve(directory, file), 'utf8')]),
    ),
  );
  const result = await createSpecGenerationCheck({ root: ROOT, target: directory });
  assert.equal(result.ok, false);
  assert.ok(result.blocking.some(item => item.code === 'semantic-scope'));
  assert.ok(result.blocking.some(item => item.code === 'dispatch-readiness'));
  for (const [file, content] of before)
    assert.equal(await readFile(resolve(directory, file), 'utf8'), content);
});

test('generation check CLI emits parseable deterministic JSON and nonzero for blocked input', () => {
  const script = 'repo-agent-governance/tools/spec-audit/generation-check.mjs';
  const target = 'repo-agent-governance/tests/fixtures/a-library-initial';
  const first = spawnSync(process.execPath, [script, target, '--format', 'json'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  const second = spawnSync(process.execPath, [script, target, '--format', 'json'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(first.status, 1, first.stderr);
  assert.equal(first.stderr, '');
  assert.doesNotThrow(() => JSON.parse(first.stdout));
  assert.equal(first.stdout, second.stdout);
  assert.match(first.stdout, /"semantic-scope"/);
});

test('generation check CLI rejects unknown repair/write flags without changing files', () => {
  const result = spawnSync(
    process.execPath,
    ['repo-agent-governance/tools/spec-audit/generation-check.mjs', 'a-library', '--fix'],
    { cwd: ROOT, encoding: 'utf8' },
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage: spec:generate:check/);
  assert.equal(result.stdout, '');
});

test('generation check propagates strict locale policy as a blocking audit gate', async () => {
  const result = await createSpecGenerationCheck({
    root: ROOT,
    target: resolve(FIXTURES, 'a-library-repaired'),
    strictLocale: true,
  });
  assert.equal(result.ok, false);
  assert.ok(result.blocking.some(item => item.code === 'locale-policy'));
});
