import assert from 'node:assert/strict';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  OwnedBuildChildren,
  generatedBuildEnv,
  outputPlanEnv,
  readOutputPlan,
  withBuildLock,
} from './buildZovaIsolated.ts';
import { clearZovaBuildClaims } from './zovaBuildClaim.ts';

const nativeOptions = { skip: process.platform !== 'win32', timeout: 30_000 };

function fixture() {
  return realpathSync.native(mkdtempSync(path.join(tmpdir(), 'cabloy build Windows 空格 ')));
}

function write(file: string, content: string) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

function childEnv(): NodeJS.ProcessEnv {
  return Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) => !/^(?:NODE_OPTIONS$|NODE_PATH$|VONA_TEST_|TEST_CLAIM_)/i.test(key),
    ),
  );
}

test(
  'Windows spawns the output-plan helper under paths with spaces and propagates failure',
  nativeOptions,
  async () => {
    const dir = fixture();
    try {
      const helper = path.join(dir, 'build plan helper.ts');
      copyFileSync(fileURLToPath(new URL('./buildZovaOutputPlan.ts', import.meta.url)), helper);
      const plan = {
        appVersion: '9.8.7',
        buildOutDir: 'dist/custom web',
        buildCopyDist: '',
        buildCopyRelease: '',
        buildRestCopyDist: '',
      };
      for (const fails of [false, true]) {
        const checkout = path.join(dir, fails ? 'failure checkout' : 'success checkout');
        const previous = path.join(checkout, 'published/sentinel');
        write(previous, 'previous paired output');
        let ownedRun = '';
        const children = new OwnedBuildChildren();
        const running = withBuildLock(checkout, async (runDir, roots) => {
          ownedRun = runDir;
          const appDir = path.join(checkout, 'zova');
          const loader = path.join(appDir, 'packages-utils/zova-vite/src/configUtils.ts');
          write(
            loader,
            fails
              ? 'process.exit(7);\n'
              : `export function createConfigUtils(meta, options) {
  if (meta.flavor !== 'cabloyBasicWeb' || options.appDir !== ${JSON.stringify(appDir)} || options.runtimeDir !== ${JSON.stringify(path.basename(roots.runtime))}) throw new Error('wrong application/runtime configuration');
  return { loadEnvs() {
    Object.assign(process.env, ${JSON.stringify({
      APP_VERSION: plan.appVersion,
      BUILD_OUTDIR: plan.buildOutDir,
      BUILD_COPY_DIST: plan.buildCopyDist,
      BUILD_COPY_RELEASE: plan.buildCopyRelease,
      BUILD_REST_COPY_DIST: plan.buildRestCopyDist,
      SYNTHETIC_PRIVATE_VALUE: 'must never be serialized',
    })});
    console.log('{"appVersion":"stdout is not a control message"}');
  }};
}\n`,
          );
          const resultFile = path.join(runDir, 'output plan.json');
          await children.run(
            [helper, appDir, 'cabloyBasicWeb', resultFile],
            appDir,
            outputPlanEnv(generatedBuildEnv(childEnv(), roots), 'cabloyBasicWeb'),
          );
          assert.deepEqual(await readOutputPlan(resultFile), plan);
          assert.equal(
            readFileSync(resultFile, 'utf8').includes('must never be serialized'),
            false,
          );
          writeFileSync(previous, 'new paired output');
        });
        if (fails) {
          await assert.rejects(running, { exitCode: 7, retainRun: true });
        } else {
          await running;
        }
        assert.equal(
          readFileSync(previous, 'utf8'),
          fails ? 'previous paired output' : 'new paired output',
        );
        assert.equal(existsSync(ownedRun), fails);
        assert.equal(existsSync(path.join(checkout, 'run/zova-build.lock')), false);
      }
    } finally {
      // The fixture scripts do not start descendants.
      rmSync(dir, { recursive: true, force: true });
    }
  },
);

test(
  'Windows build cancellation retains the run but releases the lock',
  nativeOptions,
  async () => {
    const dir = fixture();
    const children = new OwnedBuildChildren();
    const ready = path.join(dir, 'child ready');
    let ownedRun = '';
    let published = false;
    const running = withBuildLock(dir, async runDir => {
      ownedRun = runDir;
      await children.run(
        [
          '-e',
          'require("node:fs").writeFileSync(process.argv[1], "ready"); setInterval(() => {}, 1000)',
          ready,
        ],
        dir,
        childEnv(),
      );
      published = true;
    });
    try {
      const deadline = Date.now() + 10_000;
      const completed = running.catch(() => {});
      while (!existsSync(ready)) {
        if (Date.now() >= deadline) assert.fail('Build child did not reach readiness');
        await Promise.race([
          new Promise(resolve => setTimeout(resolve, 50)),
          completed.then(() => {
            assert.fail('Build exited before cancellation');
          }),
        ]);
      }
      children.onSignal('SIGTERM');
      await assert.rejects(running, {
        message: 'Build interrupted by SIGTERM',
        signal: 'SIGTERM',
        retainRun: true,
      });
      assert.equal(published, false);
      assert.equal(existsSync(ownedRun), true);
      assert.equal(existsSync(path.join(dir, 'run/zova-build.lock')), false);
      const store = path.join(dir, 'zova/.zova-build-claim');
      const id = path.basename(ownedRun).slice('zova-build-'.length);
      assert.equal(existsSync(path.join(store, `${id}.json`)), true);
      assert.equal(
        await clearZovaBuildClaims(dir, { ttl: '86400', now: Date.now() + 2 * 86400_000 }),
        true,
      );
      assert.equal(existsSync(ownedRun), false);
      assert.deepEqual(readdirSync(store), []);
    } finally {
      children.onSignal('SIGTERM');
      await running.catch(() => {});
      rmSync(dir, { recursive: true, force: true });
    }
  },
);
