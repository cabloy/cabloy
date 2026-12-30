import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { createGitBaselinePreflight } from '../tools/environment/baseline-preflight.mjs';

async function fixture(t, { git = false, unborn = false, stage = true, nested = false } = {}) {
  const directory = await mkdtemp(join(tmpdir(), 'cabloy-baseline-preflight-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const root = nested ? join(directory, 'nested project') : directory;
  if (nested) await mkdir(root);
  await writeFile(join(root, '__CABLOY_BASIC__'), '');
  await writeFile(join(root, '.gitignore'), '**/env/.env*.local\n');
  await mkdir(join(root, 'vona/env'), { recursive: true });
  await mkdir(join(root, 'zova/env'), { recursive: true });
  await mkdir(join(root, 'node_modules/pkg'), { recursive: true });
  await mkdir(join(root, 'dist'), { recursive: true });
  await mkdir(join(root, 'run'), { recursive: true });
  await writeFile(join(root, 'vona/env/.env'), 'SECRET=do-not-read  \n');
  await writeFile(join(root, 'zova/env/.env.web'), 'BASELINE=1\n');
  await writeFile(join(root, 'vona/env/.env.local'), 'LOCAL=do-not-read\n');
  await writeFile(join(root, 'README.md'), 'baseline\n');
  await writeFile(join(root, 'file [x].md'), 'path test\n');
  await writeFile(join(root, 'node_modules/pkg/index.js'), 'dependency\n');
  await writeFile(join(root, 'dist/output.js'), 'build\n');
  await writeFile(join(root, 'run/runtime.log'), 'runtime\n');
  await writeFile(join(root, 'credentials.json'), '{ }\n');
  await writeFile(join(root, '.env.example.md'), 'SECRET=do-not-read  \n');
  if (git) {
    execFileSync('git', ['init', '-q'], { cwd: directory });
    execFileSync('git', ['config', 'user.email', 'test@example.invalid'], { cwd: root });
    execFileSync('git', ['config', 'user.name', 'Test'], { cwd: root });
    if (stage) {
      execFileSync(
        'git',
        [
          '--literal-pathspecs',
          'add',
          '--',
          '__CABLOY_BASIC__',
          '.gitignore',
          'README.md',
          'file [x].md',
          'vona/env/.env',
          'zova/env/.env.web',
        ],
        { cwd: root },
      );
    }
    if (!unborn) execFileSync('git', ['commit', '-qm', 'baseline'], { cwd: root });
  }
  return root;
}

test('no-Git preflight reports provisional explicit candidates without reading env contents', async t => {
  const root = await fixture(t);
  await writeFile(join(root, 'README.md'), 'baseline  \n');
  const result = createGitBaselinePreflight(root);
  assert.equal(result.git.state, 'absent');
  assert.equal(result.ok, true, result.blocking.join('\n'));
  assert.equal(result.decisionRequired, true);
  assert.ok(result.inventory.candidates.includes('README.md'));
  assert.ok(result.inventory.candidates.includes('file [x].md'));
  assert.ok(
    result.inventory.excluded.some(
      item => item.path === 'node_modules' && item.category === 'dependencies',
    ),
  );
  assert.ok(
    result.inventory.excluded.some(
      item => item.path === 'dist' && item.category === 'build-output',
    ),
  );
  assert.ok(
    result.inventory.excluded.some(item => item.path === 'run' && item.category === 'runtime-data'),
  );
  assert.ok(result.inventory.excluded.some(item => item.path === 'vona/env/.env.local'));
  assert.ok(
    result.inventory.excluded.some(
      item => item.path === 'credentials.json' && item.category === 'potential-secrets',
    ),
  );
  assert.ok(result.inventory.excluded.some(item => item.path === '.env.example.md'));
  assert.equal(result.whitespace.inherited, 1);
  assert.equal(result.whitespace.newlyIntroduced, null);
  assert.match(result.manifestHash, /^[0-9a-f]{64}$/);
  assert.ok(result.environment.provisional);
  assert.doesNotMatch(JSON.stringify(result), /do-not-read|SECRET|LOCAL/);
  assert.doesNotMatch(JSON.stringify(result), /cabloy-baseline-preflight-/);
});

test('existing enclosing Git checks staged non-env whitespace relative to HEAD', async t => {
  const root = await fixture(t, { git: true, nested: true });
  await writeFile(join(root, 'README.md'), 'staged  \n');
  await writeFile(join(root, 'vona/env/.env'), 'SECRET=changed-do-not-read  \n');
  execFileSync('git', ['add', '--', 'README.md', 'vona/env/.env'], { cwd: root });
  await writeFile(join(root, 'file [x].md'), 'unstaged  \n');
  const index = join(root, '../.git/index');
  const before = await readFile(index);
  const result = createGitBaselinePreflight(root);
  assert.equal(result.git.state, 'existing');
  assert.equal(result.ok, true, result.blocking.join('\n'));
  assert.equal(result.decisionRequired, false);
  assert.ok(result.inventory.candidates.includes('README.md'));
  assert.ok(result.environment.baselineFiles.includes('vona/env/.env'));
  assert.equal(result.environment.provisional, false);
  assert.deepEqual(result.git.staged, ['README.md', 'vona/env/.env']);
  assert.equal(result.whitespace.inherited, null);
  assert.equal(result.whitespace.newlyIntroduced, 1);
  assert.equal(result.whitespace.checkedPaths, 1);
  assert.doesNotMatch(JSON.stringify(result), /changed-do-not-read/);
  assert.deepEqual(await readFile(index), before);
});

test('unborn Git preflight preserves staged state and requires a baseline decision', async t => {
  const root = await fixture(t, { git: true, unborn: true });
  const index = join(root, '.git/index');
  const before = await readFile(index);
  const result = createGitBaselinePreflight(root);
  assert.equal(result.git.state, 'unborn');
  assert.equal(result.decisionRequired, true);
  assert.ok(result.git.staged.includes('README.md'));
  assert.equal(result.ok, false);
  assert.match(result.blocking.join('\n'), /already has index entries/);
  assert.deepEqual(await readFile(index), before);
});

test('clean unborn branch uses real Git ignore rules rather than the no-Git fallback', async t => {
  const root = await fixture(t, { git: true, unborn: true, stage: false });
  assert.equal(createGitBaselinePreflight(root).ok, true);
  await writeFile(join(root, '.gitignore'), '**/env/.env*.local\n!vona/env/.env.local\n');
  const invalid = createGitBaselinePreflight(root);
  assert.equal(invalid.git.state, 'unborn');
  assert.equal(invalid.ok, false);
  assert.match(invalid.blocking.join('\n'), /vona\/env\/\.env\.local must be ignored/);
  assert.ok(!invalid.inventory.candidates.includes('vona/env/.env.local'));
});

test('broken Git metadata is not mistaken for an absent repository', async t => {
  const root = await fixture(t);
  await mkdir(join(root, '.git'));
  const result = createGitBaselinePreflight(root);
  assert.equal(result.git.state, 'setup-issue');
  assert.equal(result.ok, false);
  assert.deepEqual(result.inventory.candidates, []);
});

test('baseline preflight CLI emits deterministic JSON and never writes the checkout', async t => {
  const root = await fixture(t);
  const before = await readFile(join(root, 'README.md'), 'utf8');
  const entries = (await readdir(root, { recursive: true })).sort();
  const args = [
    'repo-agent-governance/tools/environment/baseline-preflight.mjs',
    root,
    '--format',
    'json',
  ];
  const first = spawnSync(process.execPath, args, { cwd: process.cwd(), encoding: 'utf8' });
  const second = spawnSync(process.execPath, args, { cwd: process.cwd(), encoding: 'utf8' });
  assert.equal(first.status, 0, first.stderr);
  assert.equal(first.stderr, '');
  assert.equal(first.stdout, second.stdout);
  assert.doesNotThrow(() => JSON.parse(first.stdout));
  assert.equal(await readFile(join(root, 'README.md'), 'utf8'), before);
  assert.deepEqual((await readdir(root, { recursive: true })).sort(), entries);
  assert.ok(!entries.includes('.git'));
});
