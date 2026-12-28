import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { test } from 'node:test';

import { createSpecPreflight } from '../tools/spec-audit/preflight.mjs';

test('preflight distinguishes observed and proposed source paths without executing commands', async t => {
  const root = await mkdtemp(resolve(tmpdir(), 'cabloy-spec-preflight-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(resolve(root, 'repo-specs/demo'), { recursive: true });
  await mkdir(resolve(root, 'vona/src/observed'), { recursive: true });
  await writeFile(resolve(root, 'vona/src/observed/owner.ts'), 'export {}\n');
  await writeFile(resolve(root, 'package.json'), JSON.stringify({ scripts: { vona: 'node cli' } }));
  await writeFile(
    resolve(root, 'repo-specs/demo/README.md'),
    '`npm run vona` `vona/src/observed/owner.ts` `vona/src/proposed/new.ts`',
  );
  const result = await createSpecPreflight({ root, target: 'demo' });
  assert.equal(result.ok, true);
  assert.equal(result.commands.diagnostics[0].state, 'observed-existing');
  assert.deepEqual(result.sources, [
    { path: 'vona/src/observed/owner.ts', state: 'observed-existing' },
    { path: 'vona/src/proposed/new.ts', state: 'proposed-or-unchecked' },
  ]);
});

test('preflight reports a referenced missing script', async t => {
  const root = await mkdtemp(resolve(tmpdir(), 'cabloy-spec-preflight-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(resolve(root, 'repo-specs/demo'), { recursive: true });
  await writeFile(resolve(root, 'package.json'), JSON.stringify({ scripts: {} }));
  await writeFile(resolve(root, 'repo-specs/demo/README.md'), '`npm run missing-script`');
  const result = await createSpecPreflight({ root, target: 'demo' });
  assert.equal(result.ok, true);
  assert.equal(result.commands.diagnostics[0].code, 'planned-or-unchecked-command');
  assert.equal(result.commands.diagnostics[0].state, 'planned-or-unchecked');
});
