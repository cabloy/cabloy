import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  compilationEnv,
  copySnapshotTree,
  createBuildTargets,
  outputPlanEnv,
  parseBuildRequest,
  validateBuildArtifacts,
  publishBuildTargets,
  readOutputPlan,
  runPairedBuild,
  buildGeneratedRoots,
  generatedBuildEnv,
  validateBuildTargets,
  withBuildRun,
} from './buildZovaIsolated.ts';
import {
  BUILD_DIAGNOSTICS_DIRECTORY,
  clearZovaBuildClaims,
  clearZovaBuildDiagnostics,
} from './zovaBuildClaim.ts';

const root = fileURLToPath(new URL('../', import.meta.url));

function fixture() {
  return realpathSync.native(mkdtempSync(path.join(tmpdir(), 'cabloy-build-zova-')));
}

function write(file: string, content: string) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

function directoryLink(target: string, link: string) {
  symlinkSync(
    process.platform === 'win32' ? path.resolve(path.dirname(link), target) : target,
    link,
    process.platform === 'win32' ? 'junction' : 'dir',
  );
}

function fileLinkUnavailable(error: unknown) {
  return (
    process.platform === 'win32' &&
    ['EPERM', 'EACCES', 'ENOTSUP'].includes((error as NodeJS.ErrnoException).code ?? '')
  );
}

// Keep Windows startup prerequisites, but do not inherit application or test-mode
// overrides into a fixture whose dotenv files own those values.
function fixtureEnv() {
  return Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) =>
        !/^(?:APP_|BUILD_|SERVER_LISTEN_PORT$|NODE_ENV$|NODE_OPTIONS$|NODE_PATH$|FLAVOR$|META_|DEV$|PROD$|SSR$|VONA_TEST_|TEST_CLAIM_|ZOVA_BUILD_CLAIM_TTL_SECONDS$)/i.test(
          key,
        ),
    ),
  );
}

test('fixture roots use the same native path identity as the build coordinator', async () => {
  const dir = fixture();
  try {
    assert.equal(dir, await realpath(dir));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('build success, failure and cancellation need neither a checkout lock nor tools on PATH', () => {
  const dir = fixture();
  try {
    const scripts = path.join(dir, 'scripts');
    mkdirSync(scripts);
    for (const file of ['buildZovaIsolated.ts', 'zovaBuildClaim.ts'])
      copyFileSync(path.join(root, 'scripts', file), path.join(scripts, file));
    write(path.join(dir, 'package.json'), JSON.stringify({ type: 'module' }));
    const env = fixtureEnv();
    for (const key of Object.keys(env)) {
      if (key.toUpperCase() === 'PATH') delete env[key];
    }
    env.PATH = dir;
    const result = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '--eval',
        `import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { OwnedBuildChildren, withBuildRun } from './scripts/buildZovaIsolated.ts';
const run = (children, code, cancel = false) => withBuildRun(process.cwd(), async () => {
  assert.equal(existsSync('run/zova-build.lock'), false);
  const running = children.run(['-e', code], process.cwd(), process.env);
  if (cancel) children.onSignal('SIGTERM');
  await running;
});
await run(new OwnedBuildChildren(), 'process.exit(0)');
await assert.rejects(run(new OwnedBuildChildren(), 'process.exit(7)'), {
  exitCode: 7,
});
await assert.rejects(run(new OwnedBuildChildren(), 'setTimeout(() => {}, 5000)', true), {
  signal: 'SIGTERM', retainRun: true,
});
assert.equal(existsSync('run/zova-build.lock'), false);`,
      ],
      { cwd: dir, env: env as NodeJS.ProcessEnv, encoding: 'utf8', timeout: 15_000 },
    );
    assert.equal(result.error, undefined);
    assert.equal(result.status, 0, result.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('artifact staging copies current files without sharing writable files', async t => {
  const dir = fixture();
  try {
    const source = path.join(dir, 'zova');
    const snapshot = path.join(dir, 'snapshot');
    const files: Record<string, string> = {
      'src/current.ts': 'current dirty source',
      'src/untracked.ts': 'new untracked source',
      'src/.metadata/pages.ts': 'current generated metadata',
      'packages-utils/example/src/index.ts': 'workspace source',
      'packages-utils/example/types.d.ts': 'workspace declarations',
      'packages-utils/example/dist/index.js': 'workspace runtime dist',
      'packages-utils/example/node_modules/nested/dist/index.js': 'nested dependency runtime',
      'node_modules/dependency/dist/index.js': 'installed dependency runtime',
      'node_modules/dependency/node_modules/nested/index.js': 'deep installed dependency',
      'node_modules/.pnpm/package/node_modules/package/dist/index.js': 'installed store runtime',
    };
    for (const [file, content] of Object.entries(files)) write(path.join(source, file), content);
    const excluded = ['.zova', '.quasar', '.zova-rest', 'dist', 'dist-releases'];
    for (const name of excluded) write(path.join(source, name, 'dev-owned'), name);
    directoryLink('../packages-utils/example', path.join(source, 'node_modules/example'));
    directoryLink('example', path.join(source, 'node_modules/example-chain'));

    await copySnapshotTree(source, snapshot, { excludeTopLevel: new Set(excluded) });

    for (const [file, content] of Object.entries(files)) {
      assert.equal(readFileSync(path.join(snapshot, file), 'utf8'), content, file);
      assert.equal(lstatSync(path.join(snapshot, file)).isFile(), true, file);
    }
    for (const name of excluded) {
      assert.equal(existsSync(path.join(snapshot, name)), false, name);
      assert.equal(readFileSync(path.join(source, name, 'dev-owned'), 'utf8'), name);
    }
    for (const name of ['example', 'example-chain']) {
      assert.equal(lstatSync(path.join(snapshot, 'node_modules', name)).isSymbolicLink(), true);
      assert.equal(
        realpathSync(path.join(snapshot, 'node_modules', name)),
        path.join(snapshot, 'packages-utils/example'),
      );
    }
    if (process.platform === 'win32') {
      assert.equal(
        path.isAbsolute(readlinkSync(path.join(snapshot, 'node_modules/example'))),
        true,
      );
    } else {
      assert.equal(
        readlinkSync(path.join(snapshot, 'node_modules/example')),
        '../packages-utils/example',
      );
    }
    for (const [file, original] of [
      ['src/current.ts', files['src/current.ts']],
      ['node_modules/dependency/dist/index.js', files['node_modules/dependency/dist/index.js']],
      ['node_modules/example/types.d.ts', files['packages-utils/example/types.d.ts']],
    ]) {
      writeFileSync(path.join(snapshot, file), 'snapshot-only change');
      assert.equal(readFileSync(path.join(source, file), 'utf8'), original);
    }

    await t.test(
      'internal source file links are contained and independently writable',
      async fileTest => {
        const link = path.join(source, 'src/.metadata/modules.d.ts');
        try {
          symlinkSync(path.join(source, 'packages-utils/example/types.d.ts'), link, 'file');
        } catch (error) {
          if (!fileLinkUnavailable(error)) throw error;
          fileTest.skip('Creating source file symlinks requires Windows symlink privileges');
          return;
        }
        const fileSnapshot = path.join(dir, 'file-link-snapshot');
        await copySnapshotTree(source, fileSnapshot, { excludeTopLevel: new Set(excluded) });
        const copiedLink = path.join(fileSnapshot, 'src/.metadata/modules.d.ts');
        assert.equal(readFileSync(copiedLink, 'utf8'), files['packages-utils/example/types.d.ts']);
        if (process.platform === 'win32') {
          assert.equal(lstatSync(copiedLink).isSymbolicLink(), false);
          assert.equal(lstatSync(copiedLink).nlink, 1);
        } else {
          assert.equal(
            realpathSync(copiedLink),
            path.join(fileSnapshot, 'packages-utils/example/types.d.ts'),
          );
        }
        writeFileSync(copiedLink, 'file-link snapshot-only change');
        assert.equal(readFileSync(link, 'utf8'), files['packages-utils/example/types.d.ts']);
        if (process.platform === 'win32') {
          assert.equal(
            readFileSync(path.join(fileSnapshot, 'packages-utils/example/types.d.ts'), 'utf8'),
            files['packages-utils/example/types.d.ts'],
            'a Windows file-link copy must not alias even the snapshot target',
          );
        }
      },
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('rejects both relative and absolute symlinks escaping the snapshot source', async () => {
  const dir = fixture();
  try {
    const external = path.join(dir, 'external', 'index.js');
    write(external, 'external dependency must remain untouched');
    for (const [name, link] of [
      ['relative', '../../external'],
      ['absolute', path.dirname(external)],
    ]) {
      const source = path.join(dir, name);
      mkdirSync(path.join(source, 'node_modules'), { recursive: true });
      directoryLink(link, path.join(source, 'node_modules/external'));
      await assert.rejects(
        copySnapshotTree(source, path.join(dir, `${name}-snapshot`)),
        /external|outside|escape|symlink|link/i,
      );
      assert.equal(readFileSync(external, 'utf8'), 'external dependency must remain untouched');
    }
    for (const name of ['broken', 'cycle', 'chained-escape']) {
      const source = path.join(dir, name);
      mkdirSync(source);
      if (name === 'broken') {
        directoryLink('missing', path.join(source, 'link'));
      } else if (name === 'cycle') {
        directoryLink('second', path.join(source, 'first'));
        directoryLink('first', path.join(source, 'second'));
      } else {
        directoryLink(path.dirname(external), path.join(source, 'escape'));
        directoryLink('escape', path.join(source, 'link'));
      }
      await assert.rejects(copySnapshotTree(source, path.join(dir, `${name}-snapshot`)));
    }
    assert.equal(readFileSync(external, 'utf8'), 'external dependency must remain untouched');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('production compilation suppresses dotenv output-copy controls without changing application identity', () => {
  const dir = fixture();
  try {
    write(
      path.join(dir, 'env/.env'),
      [
        'APP_NAME=synthetic-build-test',
        'APP_VERSION=9.8.7',
        'SERVER_LISTEN_PORT=17102',
        'BUILD_OUTDIR=../must-not-write',
        'BUILD_COPY_DIST=../must-not-copy-dist',
        'BUILD_COPY_RELEASE=../must-not-copy-release',
        'BUILD_REST_COPY_DIST=../must-not-copy-rest',
      ].join('\n'),
    );
    write(path.join(dir, 'env/.env.production'), 'BUILD_TEST_MODE=production\n');
    write(path.join(dir, 'env/.env.development'), 'BUILD_TEST_MODE=development\n');
    const child = path.join(dir, 'load-environment.mjs');
    write(
      child,
      `import { createConfigUtils } from ${JSON.stringify(new URL('../zova/packages-utils/zova-vite/src/configUtils.ts', import.meta.url).href)};
const loaded = createConfigUtils(
  { mode: 'production', appMode: 'ssr', flavor: 'cabloyBasicWeb' },
  { appDir: process.cwd() },
).loadEnvs();
const keys = ['APP_NAME', 'APP_VERSION', 'SERVER_LISTEN_PORT', 'BUILD_TEST_MODE', 'NODE_ENV', 'META_MODE', 'META_APP_MODE', 'META_FLAVOR', 'BUILD_OUTDIR', 'BUILD_COPY_DIST', 'BUILD_COPY_RELEASE', 'BUILD_REST_COPY_DIST'];
process.stdout.write(JSON.stringify(Object.fromEntries(keys.map(key => [key, loaded[key]]))));
`,
    );
    const inherited = {
      ...fixtureEnv(),
      BUILD_COPY_DIST: 'inherited-copy',
      APP_VERSION: '9.8.7',
    };
    const before = { ...inherited };
    const privateOutDir = '.quasar-build-test123/output/ssr-cabloyBasicWeb';
    const env = compilationEnv(inherited, privateOutDir, 'cabloyBasicWeb');
    for (const invalidOutput of ['../must-not-write', path.join(dir, 'absolute-output')]) {
      assert.throws(
        () => compilationEnv(inherited, invalidOutput, 'cabloyBasicWeb'),
        /canonical private generated-root path/,
      );
    }
    assert.deepEqual(inherited, before);
    for (const key of ['SystemRoot', 'SYSTEMROOT', 'TEMP', 'TMP', 'PATH', 'Path']) {
      if (key in inherited) assert.equal(env[key], inherited[key]);
    }
    const result = spawnSync(process.execPath, [child], {
      cwd: dir,
      env: env as NodeJS.ProcessEnv,
      encoding: 'utf8',
      timeout: 15_000,
    });
    assert.equal(result.error, undefined);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), {
      APP_NAME: 'synthetic-build-test',
      APP_VERSION: '9.8.7',
      SERVER_LISTEN_PORT: '17102',
      BUILD_TEST_MODE: 'production',
      NODE_ENV: 'production',
      META_MODE: 'production',
      META_APP_MODE: 'ssr',
      META_FLAVOR: 'cabloyBasicWeb',
      BUILD_OUTDIR: privateOutDir,
      BUILD_COPY_DIST: '',
      BUILD_COPY_RELEASE: '',
      BUILD_REST_COPY_DIST: '',
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('output-plan results require one bounded regular file with exactly five strings', async t => {
  const dir = fixture();
  const plan = {
    appVersion: '9.8.7',
    buildOutDir: 'dist/custom web',
    buildCopyDist: '',
    buildCopyRelease: '',
    buildRestCopyDist: '',
  };
  try {
    const valid = path.join(dir, 'valid.json');
    write(valid, JSON.stringify(plan));
    assert.deepEqual(await readOutputPlan(valid), plan);
    const boundary = {
      ...plan,
      buildCopyDist: 'x'.repeat(64 * 1024 - Buffer.byteLength(JSON.stringify(plan))),
    };
    const boundaryFile = path.join(dir, 'boundary.json');
    write(boundaryFile, JSON.stringify(boundary));
    assert.equal(lstatSync(boundaryFile).size, 64 * 1024);
    assert.deepEqual(await readOutputPlan(boundaryFile), boundary);
    for (const [name, content] of [
      ['malformed', '{"appVersion":'],
      ['extra', JSON.stringify({ ...plan, unexpected: 'never expose loaded environment' })],
      ['missing-field', JSON.stringify({ ...plan, buildCopyRelease: undefined })],
      ['wrong-type', JSON.stringify({ ...plan, buildOutDir: 1 })],
      ['array', JSON.stringify(Object.values(plan))],
      ['null', 'null'],
      ['oversize', JSON.stringify({ ...boundary, buildCopyDist: `${boundary.buildCopyDist}x` })],
    ]) {
      const file = path.join(dir, `${name}.json`);
      write(file, content);
      await assert.rejects(readOutputPlan(file), name);
    }
    await assert.rejects(readOutputPlan(path.join(dir, 'absent.json')));
    await assert.rejects(readOutputPlan(dir));
    const hardlink = path.join(dir, 'hardlink.json');
    linkSync(valid, hardlink);
    await assert.rejects(readOutputPlan(hardlink), /single|link|regular/i);
    assert.equal(readFileSync(valid, 'utf8'), JSON.stringify(plan));

    await t.test(
      'rejects result file symlinks when source symlinks are available',
      async linkTest => {
        const symlink = path.join(dir, 'symlink.json');
        try {
          symlinkSync(valid, symlink, 'file');
        } catch (error) {
          if (!fileLinkUnavailable(error)) throw error;
          linkTest.skip('Creating source file symlinks requires Windows symlink privileges');
          return;
        }
        await assert.rejects(readOutputPlan(symlink), /link|regular/i);
      },
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test(
  'Windows controlled environment keys discard aliases without changing unrelated values',
  { skip: process.platform !== 'win32' },
  () => {
    const inherited = {
      ...fixtureEnv(),
      node_env: 'test',
      Node_Env: 'development',
      flavor: 'inherited',
      meta_flavor: 'inherited',
      Meta_Mode: 'test',
      meta_app_mode: 'spa',
      build_outdir: '../unsafe',
      Build_Copy_Dist: '../unsafe',
      build_copy_release: '../unsafe',
      build_rest_copy_dist: '../unsafe',
      APP_NAME: 'preserved identity',
      SERVER_LISTEN_PORT: '17102',
      TEMP: 'preserved temp',
      SystemRoot: 'preserved system root',
    };
    const before = { ...inherited };
    const controls = {
      NODE_ENV: 'production',
      FLAVOR: 'cabloyBasicWeb',
      META_FLAVOR: 'cabloyBasicWeb',
      META_MODE: 'production',
      META_APP_MODE: 'ssr',
    };
    for (const [env, expected] of [
      [outputPlanEnv(inherited, 'cabloyBasicWeb'), controls],
      [
        compilationEnv(
          inherited,
          '.quasar-build-test123/output/ssr-cabloyBasicWeb',
          'cabloyBasicWeb',
        ),
        {
          ...controls,
          BUILD_OUTDIR: '.quasar-build-test123/output/ssr-cabloyBasicWeb',
          BUILD_COPY_DIST: '',
          BUILD_COPY_RELEASE: '',
          BUILD_REST_COPY_DIST: '',
        },
      ],
    ] as const) {
      for (const [key, value] of Object.entries(expected)) {
        assert.deepEqual(
          Object.keys(env).filter(name => name.toUpperCase() === key),
          [key],
        );
        assert.equal(env[key], value);
      }
      for (const key of ['APP_NAME', 'SERVER_LISTEN_PORT', 'TEMP', 'SystemRoot']) {
        assert.equal(env[key], inherited[key]);
      }
    }
    assert.deepEqual(inherited, before);
  },
);

test('paired builds publish sequentially only after SSR and REST succeed and clean up only their owned run', async () => {
  const dir = fixture();
  try {
    const devSentinel = path.join(dir, 'zova/.zova/dev-owned');
    const unrelated = path.join(dir, 'unrelated-run/owned-by-someone-else');
    write(devSentinel, 'live development runtime');
    write(unrelated, 'do not remove');
    const oldLock = path.join(dir, 'run/zova-build.lock/owner.json');
    write(oldLock, 'legacy lock');
    for (const failAt of ['ssr', 'rest', undefined]) {
      const published = path.join(dir, 'published/sentinel');
      write(published, 'previous paired output');
      const events: string[] = [];
      let ownedRun = '';
      const run = withBuildRun(dir, async runDir => {
        ownedRun = runDir;
        assert.equal(existsSync(runDir), true);
        await runPairedBuild({
          flavor: 'cabloyBasicWeb',
          runSSR: async () => {
            events.push('ssr');
            write(path.join(runDir, 'ssr/index.js'), 'new SSR');
            await Promise.resolve();
            if (failAt === 'ssr') throw new Error('SSR fixture failure');
            events.push('ssr-complete');
          },
          runREST: async () => {
            events.push('rest');
            write(path.join(runDir, 'rest/index.js'), 'new REST');
            await Promise.resolve();
            if (failAt === 'rest') throw new Error('REST fixture failure');
            events.push('rest-complete');
          },
          publish: async () => {
            events.push('publish');
            writeFileSync(published, 'new paired output');
          },
        });
      });
      if (failAt) await assert.rejects(run, /fixture failure/);
      else await run;
      assert.deepEqual(
        events,
        failAt === 'ssr'
          ? ['ssr']
          : failAt === 'rest'
            ? ['ssr', 'ssr-complete', 'rest']
            : ['ssr', 'ssr-complete', 'rest', 'rest-complete', 'publish'],
      );
      assert.equal(
        readFileSync(published, 'utf8'),
        failAt ? 'previous paired output' : 'new paired output',
      );
      assert.equal(
        existsSync(ownedRun),
        false,
        'finished and failed runs must remove their scratch',
      );
      assert.equal(readFileSync(devSentinel, 'utf8'), 'live development runtime');
      assert.equal(readFileSync(unrelated, 'utf8'), 'do not remove');
      assert.equal(readFileSync(oldLock, 'utf8'), 'legacy lock');
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('generated roots share one run ID, route build paths and clean only their owned directories', async () => {
  const dir = fixture();
  let owned: string[] = [];
  let ownedTsconfig = '';
  try {
    const live = ['.zova', '.quasar', '.zova-rest'];
    for (const name of live) write(path.join(dir, 'zova', name, 'sentinel'), name);
    for (const fail of [false, true]) {
      const running = withBuildRun(dir, async (runDir, roots) => {
        assert.deepEqual(roots, buildGeneratedRoots(path.join(dir, 'zova'), runDir));
        owned = [runDir, ...Object.values(roots)];
        const id = path.basename(runDir).slice('zova-build-'.length);
        assert.match(id, /^\d{14}-[a-f0-9]{8}$/);
        const claim = JSON.parse(
          readFileSync(path.join(dir, `zova/.zova-build-claim/${id}.json`), 'utf8'),
        );
        assert.equal(claim.id, id);
        assert.equal(claim.createdAt.slice(0, 19).replace(/\D/g, ''), id.slice(0, 14));
        for (const directory of owned) {
          const owner = JSON.parse(readFileSync(path.join(directory, 'owner.json'), 'utf8'));
          assert.equal(owner.id, claim.id);
          assert.equal(owner.token, claim.token);
        }
        const inherited = {
          ZOVA_ISOLATED: 'false',
          ZOVA_RUNTIME_DIR: '.zova',
          APP_NAME: 'unchanged',
        };
        const env = generatedBuildEnv(inherited, roots);
        assert.equal(inherited.ZOVA_ISOLATED, 'false');
        assert.equal(env.APP_NAME, 'unchanged');
        assert.equal(env.ZOVA_ISOLATED, 'true');
        assert.equal(env.ZOVA_RUNTIME_DIR, path.basename(roots.runtime));
        assert.equal(env.ZOVA_REST_DIR, path.basename(roots.rest));
        assert.equal(
          env.ZOVA_REST_TSCONFIG,
          `.tsconfig.rest-build-${path.basename(runDir).slice('zova-build-'.length)}.json`,
        );
        ownedTsconfig = path.join(dir, 'zova', env.ZOVA_REST_TSCONFIG!);
        assert.equal(readFileSync(ownedTsconfig, 'utf8'), '{}\n');
        writeFileSync(ownedTsconfig, '{"compilerOptions":{}}\n');
        assert.equal(env.ZOVA_QUASAR_ROOT, roots.quasar);
        for (const key of ['ZOVA_QUASAR_CACHE', 'ZOVA_QUASAR_CONFIG_DIR'])
          assert.equal(existsSync(env[key]!), true);
        const source = path.join(roots.quasar, 'output/ssr-cabloyBasicWeb');
        write(path.join(source, 'sentinel'), 'private SSR');
        const target = { source, destination: path.join(dir, 'zova/dist/ssr-cabloyBasicWeb') };
        const options = {
          rootDir: dir,
          zovaDir: path.join(dir, 'zova'),
          runDir,
          artifactRoot: roots.quasar,
        };
        await validateBuildTargets([target], options);
        await assert.rejects(
          validateBuildTargets([{ ...target, source: path.join(dir, 'zova/.quasar') }], options),
        );
        if (fail) throw new Error('generated-root fixture failure');
        await publishBuildTargets([target], options);
      });
      if (fail) await assert.rejects(running, /fixture failure/);
      else await running;
      for (const directory of owned) assert.equal(existsSync(directory), false);
      assert.equal(existsSync(ownedTsconfig), false);
      assert.equal(existsSync(path.join(dir, 'run/zova-build.lock')), false);
      assert.deepEqual(readdirSync(path.join(dir, 'zova/.zova-build-claim')), []);
    }
    for (const name of live)
      assert.equal(readFileSync(path.join(dir, 'zova', name, 'sentinel'), 'utf8'), name);
    assert.equal(
      readFileSync(path.join(dir, 'zova/dist/ssr-cabloyBasicWeb/sentinel'), 'utf8'),
      'private SSR',
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('ordinary failures archive bounded diagnostics and clean generated scratch', async () => {
  const dir = fixture();
  try {
    let runId = '';
    let runRoot = '';
    await assert.rejects(
      withBuildRun(dir, async (runDir, _roots, diagnostics) => {
        runRoot = runDir;
        runId = path.basename(runDir).slice('zova-build-'.length);
        diagnostics.append('stderr', 'synthetic compiler failure\n');
        throw Object.assign(new Error('synthetic ordinary build failure'), { exitCode: 7 });
      }),
      /synthetic ordinary build failure/,
    );
    assert.equal(existsSync(runRoot), false);
    const archive = path.join(dir, 'zova', BUILD_DIAGNOSTICS_DIRECTORY, runId);
    assert.equal(
      readFileSync(path.join(archive, 'build.log'), 'utf8'),
      '[stderr] synthetic compiler failure\n',
    );
    assert.equal(
      JSON.parse(readFileSync(path.join(archive, 'build-result.json'), 'utf8')).status,
      'failed',
    );
    assert.equal(readdirSync(path.join(dir, 'zova/.zova-build-claim')).length, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('expired build diagnostics are cleaned independently from build claims', async () => {
  const dir = fixture();
  try {
    const id = '20261011010203-deadbeef';
    const archive = path.join(dir, 'zova', BUILD_DIAGNOSTICS_DIRECTORY, id);
    write(path.join(archive, '.zova-build-diagnostic-owner'), `${id}\n`);
    write(path.join(archive, 'build.log'), 'diagnostic');
    assert.equal(
      await clearZovaBuildDiagnostics(dir, {
        now: Date.parse('2026-10-13T01:02:03.000Z'),
        ttl: '86400',
      }),
      true,
    );
    assert.equal(existsSync(archive), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a failed build can retain its private scratch without blocking a retry', async () => {
  const dir = fixture();
  const lock = path.join(dir, 'run/zova-build.lock');
  let retained: string[] = [];
  try {
    await assert.rejects(
      withBuildRun(dir, async (runDir, roots) => {
        retained = [runDir, ...Object.values(roots)];
        throw Object.assign(new Error('synthetic build failure'), { retainRun: true });
      }),
      /synthetic build failure/,
    );
    assert.equal(existsSync(lock), false);
    await withBuildRun(dir, async runDir => assert.notEqual(runDir, retained[0]));
    for (const directory of retained) assert.equal(existsSync(directory), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const claimPath = (dir: string, runDir: string) =>
  path.join(
    dir,
    'zova/.zova-build-claim',
    `${path.basename(runDir).slice('zova-build-'.length)}.json`,
  );

async function retainedBuild(dir: string) {
  let retained!: { runDir: string; claim: string; resources: string[]; createdAt: number };
  await assert.rejects(
    withBuildRun(dir, async (runDir, roots) => {
      const claim = claimPath(dir, runDir);
      retained = {
        runDir,
        claim,
        resources: [
          ...Object.values(roots),
          path.join(dir, 'zova', generatedBuildEnv({}, roots).ZOVA_REST_TSCONFIG!),
          runDir,
        ],
        createdAt: Date.parse(JSON.parse(readFileSync(claim, 'utf8')).createdAt),
      };
      throw Object.assign(new Error('retain fixture scratch'), { retainRun: true });
    }),
    /retain fixture scratch/,
  );
  return retained;
}

test('clear removes strictly expired claims and ignores legacy locks and unregistered scratch', async () => {
  const dir = fixture();
  const info = () => {};
  try {
    const historical = await retainedBuild(dir);
    const unregistered = [
      'run/zova-build.lock/owner.json',
      'run/zova-build-unregistered/sentinel',
      'zova/.quasar/sentinel',
      'zova/.zova-rest/sentinel',
      'zova/dist/rest-web/sentinel',
      'zova/dist/.zova-publish-backup/previous/sentinel',
    ];
    for (const sentinel of unregistered) write(path.join(dir, sentinel), 'unrelated');
    const past = new Date(historical.createdAt - 2 * DAY);
    utimesSync(path.join(dir, 'run/zova-build.lock'), past, past);
    assert.equal(
      await clearZovaBuildClaims(dir, { ttl: '86400', now: historical.createdAt + DAY, info }),
      true,
    );
    assert.equal(existsSync(historical.claim), true);
    assert.equal(
      await clearZovaBuildClaims(dir, { ttl: '86400', now: historical.createdAt + DAY + 1, info }),
      true,
    );
    assert.equal(existsSync(historical.claim), false);
    for (const resource of historical.resources) assert.equal(existsSync(resource), false);
    for (const sentinel of unregistered)
      assert.equal(readFileSync(path.join(dir, sentinel), 'utf8'), 'unrelated');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('clear refuses changed ownership and retries a partially removed run', async () => {
  const dir = fixture();
  try {
    const retained = await retainedBuild(dir);
    const [quasar, runtime, rest, tsconfig] = retained.resources;
    const actual = `${tsconfig}-original`;
    const warnings: string[] = [];
    const options = {
      now: retained.createdAt + 1001,
      ttl: '1',
      info() {},
      warn: (s: string) => warnings.push(s),
    };
    await assert.rejects(clearZovaBuildClaims(dir, { ttl: '0' }), /positive safe integer/);
    renameSync(tsconfig!, actual);
    write(tsconfig!, 'replacement');
    assert.equal(await clearZovaBuildClaims(dir, options), false);
    assert.match(warnings.pop()!, /tsconfig ownership changed/);
    assert.equal(readFileSync(tsconfig!, 'utf8'), 'replacement');
    assert.equal(existsSync(retained.claim), true);
    assert.equal(existsSync(runtime!), true);

    rmSync(tsconfig!);
    renameSync(actual, tsconfig!);
    const marker = path.join(runtime!, 'owner.json');
    const owner = readFileSync(marker, 'utf8');
    writeFileSync(marker, JSON.stringify({ ...JSON.parse(owner), token: 'wrong owner' }));
    assert.equal(await clearZovaBuildClaims(dir, options), false);
    assert.match(warnings.pop()!, /directory ownership changed/);
    assert.equal(existsSync(retained.claim), true);
    writeFileSync(marker, owner);

    // Model a prior removal that deleted a directory and another root's marker
    // before failing. The remaining root and tsconfig are still identifiable.
    rmSync(quasar!, { recursive: true });
    rmSync(path.join(rest!, 'owner.json'));
    assert.equal(await clearZovaBuildClaims(dir, options), true);
    assert.equal(existsSync(retained.claim), false);
    for (const resource of retained.resources) assert.equal(existsSync(resource), false);
    assert.deepEqual(warnings, []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('replaced build directories are not removed during cleanup', async () => {
  const dir = fixture();
  try {
    let owned: string[] = [];
    let sentinel = '';
    await assert.rejects(
      withBuildRun(dir, async (runDir, roots) => {
        owned = [runDir, ...Object.values(roots)];
        const marker = path.join(roots.runtime, 'owner.json');
        const owner = readFileSync(marker, 'utf8');
        renameSync(roots.runtime, `${roots.runtime}-original`);
        write(marker, owner);
        sentinel = path.join(roots.runtime, 'sentinel');
        write(sentinel, 'replacement must survive');
      }),
      /ownership changed/,
    );
    for (const directory of owned) assert.equal(existsSync(directory), true);
    assert.equal(readFileSync(sentinel, 'utf8'), 'replacement must survive');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('artifact targets preserve output names, reject unsafe destinations and roll back failed handoffs', async () => {
  const dir = fixture();
  try {
    const rootDir = path.join(dir, 'checkout');
    const zovaDir = path.join(rootDir, 'zova');
    const runDir = path.join(rootDir, 'run');
    const sources = { ssr: path.join(runDir, 'ssr'), rest: path.join(runDir, 'rest') };
    const options = { rootDir, zovaDir, runDir };
    write(path.join(sources.ssr, 'sentinel'), 'new SSR');
    write(path.join(sources.rest, 'sentinel'), 'new REST');
    mkdirSync(zovaDir, { recursive: true });
    const plan = {
      appVersion: '9.8.7',
      buildOutDir: '',
      buildCopyDist: '../../copies,../../second-copies',
      buildCopyRelease: '../../releases',
      buildRestCopyDist: '../../rest-copies',
    };
    const targets = createBuildTargets(zovaDir, 'cabloyBasicWeb', plan, sources);
    assert.deepEqual(
      targets
        .map(target => [
          target.source,
          path.relative(dir, target.destination).split(path.sep).join('/'),
        ])
        .sort(),
      [
        [sources.ssr, 'checkout/zova/dist/ssr-cabloyBasicWeb'],
        [sources.ssr, 'checkout/zova/dist-releases/ssr-cabloyBasicWeb-9.8.7'],
        [sources.ssr, 'copies/ssr-cabloyBasicWeb'],
        [sources.ssr, 'second-copies/ssr-cabloyBasicWeb'],
        [sources.ssr, 'releases/ssr-cabloyBasicWeb-9.8.7'],
        [sources.rest, 'checkout/zova/dist/rest-cabloyBasicWeb'],
        [sources.rest, 'checkout/zova/dist-releases/rest-cabloyBasicWeb-9.8.7'],
        [sources.rest, 'rest-copies/cabloy-basic-web'],
      ].sort(),
    );
    const custom = createBuildTargets(
      zovaDir,
      'cabloyBasicWeb',
      { ...plan, buildOutDir: 'custom-output/web' },
      sources,
    );
    assert.ok(
      custom.some(target => target.destination === path.join(zovaDir, 'custom-output/web')),
    );
    assert.ok(custom.some(target => target.destination === path.join(dir, 'copies/web')));
    await validateBuildTargets(targets, options);
    for (const destination of [
      zovaDir,
      path.join(zovaDir, 'src'),
      path.join(zovaDir, 'node_modules/pkg'),
      path.join(zovaDir, '.zova'),
    ]) {
      await assert.rejects(validateBuildTargets([{ source: sources.ssr, destination }], options));
    }
    await assert.rejects(
      validateBuildTargets(
        [
          { source: sources.ssr, destination: path.join(dir, 'overlap') },
          { source: sources.rest, destination: path.join(dir, 'overlap/child') },
        ],
        options,
      ),
      /overlap|ancestor|contain/i,
    );

    const handoff = [
      { source: sources.ssr, destination: path.join(zovaDir, 'dist/ssr-cabloyBasicWeb') },
      { source: sources.rest, destination: path.join(zovaDir, 'dist/rest-cabloyBasicWeb') },
    ];
    for (const target of handoff)
      write(path.join(target.destination, 'sentinel'), 'previous output');
    await assert.rejects(
      publishBuildTargets(
        [handoff[0], { ...handoff[1], source: path.join(runDir, 'missing-rest') }],
        options,
      ),
    );
    for (const target of handoff) {
      assert.equal(
        readFileSync(path.join(target.destination, 'sentinel'), 'utf8'),
        'previous output',
      );
    }

    await assert.rejects(
      publishBuildTargets(handoff, {
        ...options,
        beforeReplace: async (_target, index) => {
          if (index === 1) throw new Error('handoff fixture failure');
        },
      }),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.match(error.message, /previous outputs restored/);
        assert.ok(error.cause instanceof Error);
        assert.equal(error.cause.message, 'handoff fixture failure');
        return true;
      },
    );
    for (const target of handoff) {
      assert.equal(
        readFileSync(path.join(target.destination, 'sentinel'), 'utf8'),
        'previous output',
      );
    }
    await publishBuildTargets(handoff, options);
    assert.equal(readFileSync(path.join(handoff[0].destination, 'sentinel'), 'utf8'), 'new SSR');
    assert.equal(readFileSync(path.join(handoff[1].destination, 'sentinel'), 'utf8'), 'new REST');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('publish Vona SSR sites after the other targets in the flavor', async () => {
  const dir = fixture();
  try {
    const rootDir = path.join(dir, 'checkout');
    const zovaDir = path.join(rootDir, 'zova');
    const runDir = path.join(rootDir, 'run');
    const sources = { ssr: path.join(runDir, 'ssr'), rest: path.join(runDir, 'rest') };
    const siteDir = '../vona/src/suite/cabloy-basic/modules/basic-siteweb/assets/site';
    const destinations = {
      site: path.resolve(zovaDir, siteDir, 'ssr-cabloyBasicWeb-9.8.7'),
      rest: path.join(rootDir, 'vona/.zova-rest/cabloy-basic-web'),
    };
    const options = { rootDir, zovaDir, runDir };
    mkdirSync(zovaDir, { recursive: true });
    write(path.join(sources.ssr, 'quasar.manifest.json'), 'new SSR');
    write(path.join(sources.rest, 'index.mjs'), 'new REST');
    write(path.join(destinations.site, 'quasar.manifest.json'), 'previous SSR');
    write(path.join(destinations.rest, 'index.mjs'), 'previous REST');
    const targets = createBuildTargets(
      zovaDir,
      'cabloyBasicWeb',
      {
        appVersion: '9.8.7',
        buildOutDir: '',
        buildCopyDist: '',
        buildCopyRelease: siteDir,
        buildRestCopyDist: '../vona/.zova-rest',
      },
      sources,
    );
    await publishBuildTargets(targets, {
      ...options,
      beforeReplace: async (target, index) => {
        if (target.destination !== destinations.site) return;
        assert.equal(index, targets.length - 1);
        assert.equal(readFileSync(path.join(destinations.rest, 'index.mjs'), 'utf8'), 'new REST');
        assert.equal(
          readFileSync(path.join(destinations.site, 'quasar.manifest.json'), 'utf8'),
          'previous SSR',
        );
      },
    });
    assert.equal(
      readFileSync(path.join(destinations.site, 'quasar.manifest.json'), 'utf8'),
      'new SSR',
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test(
  'Windows destinations reject protected case aliases, namespace paths and duplicate identities',
  { skip: process.platform !== 'win32' },
  async () => {
    const dir = fixture();
    try {
      const rootDir = path.join(dir, 'checkout');
      const zovaDir = path.join(rootDir, 'zova');
      const runDir = path.join(rootDir, 'run');
      const source = path.join(runDir, 'ssr');
      mkdirSync(zovaDir, { recursive: true });
      write(path.join(source, 'sentinel'), 'new SSR');
      const options = { rootDir, zovaDir, runDir };
      for (const destination of [
        path.join(dir, 'outside/NoDe_MoDuLeS/pkg'),
        path.join(dir, 'outside/.GiT/artifact'),
        path.join(dir, 'outside/.ZoVa/artifact'),
        path.join(dir, 'outside/RuN/artifact'),
        path.toNamespacedPath(path.join(dir, 'outside/artifact')),
        path.join(dir, 'outside/trailing-dot.'),
        path.join(dir, 'outside/trailing-space '),
      ]) {
        await assert.rejects(validateBuildTargets([{ source, destination }], options), destination);
      }
      await assert.rejects(
        validateBuildTargets(
          [
            { source, destination: path.join(dir, 'outside/Artifact') },
            { source, destination: path.join(dir, 'outside/artifact') },
          ],
          options,
        ),
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
);

test('root and workspace application builds use isolation without preparation or duplicate pairs', () => {
  const scripts: Record<string, string> = JSON.parse(
    readFileSync(path.join(root, 'package.json'), 'utf8'),
  ).scripts;
  const workspaceScripts: Record<string, string> = JSON.parse(
    readFileSync(path.join(root, 'zova/package.original.json'), 'utf8'),
  ).scripts;
  const hasBasic = existsSync(path.join(root, '__CABLOY_BASIC__'));
  const hasStart = existsSync(path.join(root, '__CABLOY_START__'));
  assert.notEqual(hasBasic, hasStart, 'Exactly one Cabloy edition marker is required');
  const prefix = hasBasic ? 'cabloyBasic' : 'cabloyStart';
  const flavors = [`${prefix}Admin`, `${prefix}Web`];
  const runner = 'node scripts/buildZovaIsolated.ts';
  const workspaceRunner = 'npm run build:isolated --';

  function pairedFlavors(command: string, entrypoint: string, name: string) {
    assert.ok(command?.startsWith(`${entrypoint} `), name);
    const request = parseBuildRequest(command.slice(entrypoint.length).trim().split(/\s+/));
    assert.equal(request.operation, 'pair', name);
    assert.equal(command, `${entrypoint} ${request.flavors.join(' ')}`, name);
    for (const flavor of request.flavors) {
      for (const mode of ['ssr', 'rest']) {
        assert.equal(
          workspaceScripts[`build:${mode}:${flavor}`],
          `${workspaceRunner} --operation ${mode} ${flavor}`,
          `${name}: ${mode} ${flavor}`,
        );
      }
    }
    return request.flavors;
  }

  assert.equal(scripts['build:zova'], `${runner} ${flavors.join(' ')}`);
  assert.equal(scripts['build:zova:isolated'], runner);
  assert.equal(workspaceScripts['build:isolated'], 'node ../scripts/buildZovaIsolated.ts');
  assert.equal(workspaceScripts.build, 'npm run build:ssr:admin');
  assert.equal(workspaceScripts['build:spa'], `${workspaceRunner} --operation spa admin`);
  assert.equal(
    workspaceScripts[`build:ssr:${prefix}Batch`],
    `${workspaceRunner} ${flavors.join(' ')}`,
  );
  for (const [name, flavor] of [
    ['admin', flavors[0]],
    ['web', flavors[1]],
  ]) {
    assert.equal(scripts[`build:zova:${name}`], `${runner} ${flavor}`);
    assert.equal(scripts[`dev:zova:${name}`], `cd zova && npm run dev:ssr:${flavor}`);
    assert.equal(
      workspaceScripts[`build:ssr:${name}`],
      `${workspaceRunner} --operation ssr ${name}`,
    );
  }
  for (const [name, command] of Object.entries(scripts)) {
    if (name !== 'build:zova' && !name.startsWith('build:zova:')) continue;
    if (name === 'build:zova:isolated') continue;
    const selected = pairedFlavors(
      name === 'build:zova:all' && command === 'npm run build:zova'
        ? scripts['build:zova']!
        : command,
      runner,
      name,
    );
    if (name === 'build:zova:all') {
      for (const flavor of flavors) assert.ok(selected.includes(flavor), flavor);
    }
    const dev = scripts[name.replace(/^build:/, 'dev:')];
    if (dev) {
      assert.equal(selected.length, 1, name);
      assert.equal(dev, `cd zova && npm run dev:ssr:${selected[0]}`, name);
    }
  }
  assert.ok(scripts['build:zova:all']);
  for (const [name, command] of Object.entries(workspaceScripts)) {
    if (!name.startsWith('build')) continue;
    assert.doesNotMatch(command, /prerun|quasar build|:bin:buildRest|\btsc\b/, name);
    const mode = /^build:(ssr|rest|spa)(?::(.+))?$/.exec(name);
    if (!mode) continue;
    const flavor = mode[2] ?? 'admin';
    if (flavor.endsWith('Batch')) {
      pairedFlavors(command, workspaceRunner, name);
    } else {
      assert.equal(command, `${workspaceRunner} --operation ${mode[1]} ${flavor}`, name);
    }
  }
  assert.match(workspaceScripts['dev:ssr:admin']!, /npm run prerun && quasar dev/);
  assert.match(workspaceScripts['tsc:native']!, /npm run prerun/);
  assert.equal(scripts.build, 'npm run build:zova:all && npm run build:vona');
  assert.equal(scripts['build:docker'], 'npm run build:zova:all && npm run build:vona:docker');
});

test('build request operations are explicit, validated and compatible with bare flavor pairs', () => {
  assert.deepEqual(parseBuildRequest(['cabloyBasicAdmin', 'cabloyBasicWeb']), {
    operation: 'pair',
    flavors: ['cabloyBasicAdmin', 'cabloyBasicWeb'],
    keepResources: false,
  });
  for (const operation of ['pair', 'ssr', 'rest', 'spa']) {
    assert.deepEqual(parseBuildRequest(['--operation', operation, 'admin']), {
      operation,
      flavors: ['admin'],
      keepResources: false,
    });
    assert.deepEqual(parseBuildRequest([`--operation=${operation}`, 'admin']), {
      operation,
      flavors: ['admin'],
      keepResources: false,
    });
  }
  assert.equal(parseBuildRequest(['--keep-build-resources', 'admin']).keepResources, true);
  for (const args of [
    [],
    ['--operation'],
    ['--operation', 'other', 'admin'],
    ['--operation', 'ssr'],
    ['admin', 'admin'],
    ['../admin'],
    ['--operation=spa', '--operation=ssr', 'admin'],
  ]) {
    assert.throws(() => parseBuildRequest(args));
  }
});

test('single-mode targets publish only selected artifacts and SPA uses its own output mode', () => {
  const dir = fixture();
  try {
    const plan = {
      appVersion: '1.0.0',
      buildOutDir: 'dist/custom',
      buildCopyDist: 'copies',
      buildCopyRelease: 'releases',
      buildRestCopyDist: 'rest-copies',
    };
    for (const mode of ['ssr', 'spa', 'rest'] as const) {
      const source = path.join(dir, 'private', mode);
      const targets = createBuildTargets(dir, 'admin', plan, { [mode]: source });
      assert.ok(targets.length >= 3);
      assert.ok(targets.every(target => target.source === source));
      assert.ok(
        targets.some(target => target.destination === path.join(dir, 'dist', `${mode}-admin`)),
      );
      assert.equal(
        targets.some(target => target.destination === path.join(dir, 'dist/custom')),
        mode !== 'rest',
      );
      assert.equal(
        targets.some(target => target.destination === path.join(dir, 'rest-copies/admin')),
        mode === 'rest',
      );
      for (const other of ['ssr', 'spa', 'rest'].filter(value => value !== mode)) {
        assert.equal(
          targets.some(target => target.destination === path.join(dir, 'dist', `${other}-admin`)),
          false,
        );
      }
    }
    const env = compilationEnv({}, '.quasar-build-fixture/output/spa-admin', 'admin', 'spa');
    assert.equal(env.META_APP_MODE, 'spa');
    assert.equal(env.BUILD_OUTDIR, '.quasar-build-fixture/output/spa-admin');
    assert.equal(env.BUILD_COPY_DIST, '');
    assert.throws(() =>
      compilationEnv({}, '.quasar-build-fixture/output/ssr-admin', 'admin', 'spa'),
    );
    assert.equal(outputPlanEnv({}, 'admin', 'spa').META_APP_MODE, 'spa');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('mode-specific artifacts reject missing output without requiring unrelated SSR or REST files', async () => {
  const dir = fixture();
  try {
    const spa = path.join(dir, 'spa');
    write(path.join(spa, 'index.html'), '<script src="/assets/app.js"></script>');
    await assert.rejects(validateBuildArtifacts({ spa }), /assets/);
    mkdirSync(path.join(spa, 'assets'));
    await assert.rejects(validateBuildArtifacts({ spa }), /no emitted assets/);
    write(path.join(spa, 'assets/app.js'), 'export {};');
    await validateBuildArtifacts({ spa });
    const rest = path.join(dir, 'rest');
    for (const file of ['index.mjs', 'index.d.mts', 'package.json'])
      write(path.join(rest, file), '{}');
    await validateBuildArtifacts({ rest });
    await assert.rejects(
      validateBuildArtifacts({ rest, ssr: path.join(dir, 'ssr') }),
      /handler.js/,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
