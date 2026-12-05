import assert from 'node:assert/strict';
import { lstat, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createTestClaim, getTestClaimRedisPrefix, writeTestClaim } from 'vona-core';

import {
  cleanTestClaim,
  prepareCleanupProcess,
} from '../../../../../../../scripts/testClaimCleanup.ts';

// A fake source config exercises child registration/current resolution/IPC but
// never opens a database, Redis connection, listener, migration or seed.
test('cleanup helper launches via process.execPath and resolves only fake source config', async () => {
  const project = await mkdtemp(path.join(await realpath(os.tmpdir()), 'cleanup-helper-'));
  const runId = '20261011010203-deadbeef';
  try {
    const configDir = path.join(project, 'src/backend/config/config');
    await mkdir(configDir, { recursive: true });
    await writeFile(path.join(project, 'package.json'), '{"type":"module"}');
    await writeFile(
      path.join(project, 'tsconfig.json'),
      '{"compilerOptions":{"module":"NodeNext","moduleResolution":"NodeNext","target":"ESNext","allowImportingTsExtensions":true}}',
    );
    const configPath = path.join(configDir, 'config.ts');
    const configSource = `export default async function(app) {
      if (app.server || !app.options.configResolutionOnly) throw new Error('Started application');
      await app.options.modulesMeta().then(() => { throw new Error('Module loading permitted'); }, () => {});
      return { meta: { mode: 'test', flavor: 'normal' }, database: { testDatabase: true }, redis: { base: { host: '127.0.0.1', port: 6379, db: 0 }, clients: { cache: { keyPrefix: true } } } };
    }`;
    await writeFile(configPath, configSource);
    const { claimPath, manifest } = await createTestClaim(project, runId, 'unit', {
      pid: process.pid,
      startTime: 'fake',
      host: os.hostname(),
    });
    manifest.redis.push({
      clientName: 'cache',
      ...getTestClaimRedisPrefix(runId, 'cache')!,
      endpoint: { transport: 'tcp', host: '127.0.0.1', port: 6379, db: 0, tls: false },
      released: false,
    });
    await writeTestClaim(claimPath, manifest);
    const session = await prepareCleanupProcess(manifest, claimPath);
    await session.close();

    for (const failure of ['drift', 'unknown']) {
      await writeFile(
        configPath,
        failure === 'drift'
          ? 'export default () => ({ meta: { mode: "test", flavor: "normal" }, database: { testDatabase: true }, redis: { clients: { cache: { host: "different", port: 6379, db: 0, keyPrefix: true } } } });'
          : 'export default () => { throw new Error("memory-only-secret://private-host/private-path"); };',
      );
      const warnings: string[] = [];
      const result = await cleanTestClaim(claimPath, {
        expiredBefore: Date.parse(manifest.createdAt) + 1,
        warn: message => warnings.push(message),
      });
      const reason =
        failure === 'drift'
          ? 'cleanup Redis endpoint or namespace drift'
          : 'unsafe roots, configuration drift, or inspection failure';
      assert.deepEqual(result, { status: 'skipped', reason });
      assert.deepEqual(warnings, [`Retained test claim ${path.basename(claimPath)}: ${reason}`]);
    }

    // Fail only when the IPC channel closes, after the close request has been acknowledged.
    await writeFile(
      configPath,
      `process.prependOnceListener('disconnect', () => process.exit(23));\n${configSource}`,
    );
    manifest.redis[0].released = true;
    for (const local of manifest.locals) {
      await mkdir(local.path);
      await writeFile(path.join(local.path, '.vona-test-owner'), `${runId}\n`);
      local.stage = 'owned';
    }
    await writeTestClaim(claimPath, manifest);
    assert.deepEqual(
      await cleanTestClaim(claimPath, {
        currentRun: { projectPath: project, claimPath, runId, isCancelled: () => false },
      }),
      { status: 'failed', reason: 'cleanup failed; remaining resources journaled for retry' },
    );
    assert.equal(JSON.parse(await readFile(claimPath, 'utf8')).status, 'cleaning');
    for (const local of manifest.locals) await lstat(local.path);
  } finally {
    await rm(project, { recursive: true, force: true });
  }
});
