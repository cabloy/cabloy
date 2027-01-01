import assert from 'node:assert/strict';
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { createEmbeddedSsrDevRuntime } from '../src/embeddedSsrDevRuntime.ts';

test('Embedded SSR disposes pre-existing generated roots only for its own Site', async () => {
  const tempRoot = await realpath(tmpdir());
  const projectPath = await mkdtemp(path.join(tempRoot, 'zova-embedded-test-'));
  try {
    const dependencies = fileURLToPath(new URL('../../../node_modules', import.meta.url));
    await symlink(dependencies, path.join(projectPath, 'node_modules'), 'junction');
    await writeFile(
      path.join(projectPath, 'package.json'),
      JSON.stringify({
        name: 'embedded-ssr-fixture',
        type: 'module',
        dependencies: { 'quasar': '*', 'vue': '*', 'vue-router': '*' },
      }),
    );
    await writeFile(path.join(projectPath, 'quasar.config.js'), 'export default () => ({});');
    await writeFile(
      path.join(projectPath, 'index.html'),
      '<!doctype html><html><head></head><body><!-- quasar:entry-point --></body></html>',
    );
    await mkdir(path.join(projectPath, 'src-ssr'));
    await mkdir(path.join(projectPath, 'src', 'boot'), { recursive: true });
    await writeFile(path.join(projectPath, 'src', 'boot', 'main.js'), 'export default () => {};');
    await writeFile(
      path.join(projectPath, 'src', 'App.vue'),
      '<template><div>fixture</div></template>',
    );

    const prefixes = ['.quasar-embedded-', '.zova-build-embedded-', '.zova-embedded-'];
    const ownedDirs = prefixes.map(prefix => `${prefix}fixture-web`);
    const otherSiteDirs = prefixes.map(prefix => `${prefix}fixture-admin`);
    const marker = 'previous-run.txt';
    for (const dir of [...ownedDirs, ...otherSiteDirs]) {
      await mkdir(path.join(projectPath, dir));
      await writeFile(path.join(projectPath, dir, marker), dir);
    }

    const runtime = await createEmbeddedSsrDevRuntime({
      app: { projectPath, server: createServer(), config: { server: {} } },
      siteOptions: { siteId: 'web', dev: { projectPath, flavor: 'fixture' } },
      siteName: 'web',
      moduleName: 'embedded-ssr-fixture',
      siteAssetDir: projectPath,
    });
    try {
      for (const dir of ownedDirs) {
        assert.equal(await readFile(path.join(projectPath, dir, marker), 'utf8'), dir);
      }
    } finally {
      await runtime.dispose();
    }

    const remaining = await readdir(projectPath);
    for (const dir of ownedDirs) assert.ok(!remaining.includes(dir), `${dir} was not removed`);
    for (const dir of otherSiteDirs) {
      assert.equal(await readFile(path.join(projectPath, dir, marker), 'utf8'), dir);
    }
  } finally {
    await rm(projectPath, { recursive: true, force: true });
  }
});
