import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

import { inspectEnvironmentBaselines } from './check.mjs';

async function fixture(
  t,
  { localIgnore = true, trackedLocal = false, missingBaseline = false } = {},
) {
  const root = await mkdtemp(join(tmpdir(), 'cabloy-env-check-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(join(root, '__CABLOY_BASIC__'), '');
  await writeFile(join(root, '.gitignore'), localIgnore ? '**/env/.env*.local\n' : '');
  for (const directory of ['vona/env', 'zova/env'])
    await mkdir(join(root, directory), { recursive: true });
  if (!missingBaseline) {
    await writeFile(join(root, 'vona/env/.env'), 'BASELINE=1\n');
    await writeFile(join(root, 'zova/env/.env.web'), 'BASELINE=1\n');
  }
  await writeFile(join(root, 'vona/env/.env.local'), 'LOCAL=1\n');
  await writeFile(join(root, 'zova/env/.env.local'), 'LOCAL=1\n');
  execFileSync('git', ['init', '-q'], { cwd: root });
  execFileSync('git', ['config', 'user.email', 'test@example.invalid'], { cwd: root });
  execFileSync('git', ['config', 'user.name', 'Test'], { cwd: root });
  if (trackedLocal) {
    execFileSync('git', ['add', '-f', 'vona/env/.env.local'], { cwd: root });
  } else {
    const files = ['__CABLOY_BASIC__', '.gitignore'];
    if (!missingBaseline) files.push('vona/env/.env', 'zova/env/.env.web');
    execFileSync('git', ['add', ...files], { cwd: root });
  }
  execFileSync('git', ['commit', '-qm', 'fixture'], { cwd: root });
  return resolve(root);
}

test('accepts tracked non-local baselines and ignored local overrides', async t => {
  const root = await fixture(t);
  const report = inspectEnvironmentBaselines(root);
  assert.equal(report.ok, true);
  assert.deepEqual(report.baselineFiles, ['vona/env/.env', 'zova/env/.env.web']);
  assert.deepEqual(report.localFiles, ['vona/env/.env.local', 'zova/env/.env.local']);
});

test('rejects an untracked non-local baseline', async t => {
  const root = await fixture(t);
  await writeFile(join(root, 'zova/env/.env.admin'), 'BASELINE=1\n');
  const report = inspectEnvironmentBaselines(root);
  assert.equal(report.ok, false);
  assert.match(report.failures.join('\n'), /zova\/env\/\.env\.admin must be tracked/);
});

test('rejects tracked local overrides', async t => {
  const root = await fixture(t, { trackedLocal: true });
  const report = inspectEnvironmentBaselines(root);
  assert.equal(report.ok, false);
  assert.match(report.failures.join('\n'), /vona\/env\/\.env\.local must not be tracked/);
});

test('rejects local overrides that are not ignored', async t => {
  const root = await fixture(t, { localIgnore: false });
  const report = inspectEnvironmentBaselines(root);
  assert.equal(report.ok, false);
  assert.match(report.failures.join('\n'), /vona\/env\/\.env\.local must be ignored/);
});

test('rejects a missing environment baseline', async t => {
  const root = await fixture(t, { missingBaseline: true });
  const report = inspectEnvironmentBaselines(root);
  assert.equal(report.ok, false);
  assert.match(report.failures.join('\n'), /vona\/env has no non-local \.env baseline files/);
});

test('allow-untracked validates a no-Git checkout without requiring an index', async t => {
  const root = await mkdtemp(join(tmpdir(), 'cabloy-env-check-no-git-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(join(root, '__CABLOY_BASIC__'), '');
  await writeFile(join(root, '.gitignore'), '**/env/.env*.local\n');
  for (const directory of ['vona/env', 'zova/env'])
    await mkdir(join(root, directory), { recursive: true });
  await writeFile(join(root, 'vona/env/.env'), 'BASELINE=1\n');
  await writeFile(join(root, 'zova/env/.env.web'), 'BASELINE=1\n');
  await writeFile(join(root, 'vona/env/.env.local'), 'LOCAL=1\n');
  await writeFile(join(root, 'zova/env/.env.local'), 'LOCAL=1\n');
  const report = inspectEnvironmentBaselines(root, { allowUntracked: true });
  assert.equal(report.ok, true, report.failures.join('\n'));
  assert.ok(report.warnings.some(warning => /not yet tracked/.test(warning)));
});
