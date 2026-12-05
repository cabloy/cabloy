import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { hasTestClaimTransport } from '../vona/packages-vona/vona-core/src/lib/core/testClaim.ts';
import {
  assertTestAppIdentity,
  assertTestRunOwner,
  resolveVonaLocalPaths,
} from '../vona/packages-vona/vona-core/src/lib/core/testIsolation.ts';
import { requiresFreshTestResources } from '../vona/packages-vona/vona-core/src/lib/core/testStrictMode.ts';

const VONA_DIR = resolve(fileURLToPath(new URL('../vona/', import.meta.url)));

async function startIsolatedVona() {
  const env = process.env;
  const strict = requiresFreshTestResources(env);
  const port = Number(env.SERVER_LISTEN_PORT);
  const runId = assertTestAppIdentity(
    env.META_MODE ?? '',
    env.VONA_TEST_RUN_ID,
    env.APP_NAME ?? '',
  );
  if (
    resolve(process.cwd()) !== VONA_DIR ||
    !runId ||
    !hasTestClaimTransport(env) ||
    (env.META_FLAVOR !== undefined && env.META_FLAVOR !== 'normal') ||
    env.VONA_DB_RESET !== undefined ||
    env.VONA_TEST_SERVER_ORIGIN !== 'true' ||
    !/^[a-f0-9]{64}$/.test(env.VONA_TEST_READY_KEY ?? '') ||
    !Number.isInteger(port) ||
    port <= 0 ||
    port > 65535
  ) {
    throw new Error('Isolated Vona service requires the managed test runner');
  }
  const paths = resolveVonaLocalPaths(VONA_DIR, 'test', runId);
  assertTestRunOwner(paths.dataRoot, runId);
  assertTestRunOwner(paths.generatedRoot, runId);

  const { generateVonaMeta } =
    await import('../vona/packages-cli/cli-set-api/src/lib/bean/toolsBin/generateVonaMeta.ts');
  const { env: resolvedEnv } = await generateVonaMeta(
    { mode: 'test', flavor: 'normal' },
    { appDir: VONA_DIR, runtimeDir: paths.generatedDir, workers: 1 },
  );
  if (strict) {
    // Reproduce the former child env overlay before the value-free env.ts reads it.
    for (const [key, value] of Object.entries(resolvedEnv)) {
      if (value === undefined) delete env[key];
      else env[key] = value;
    }
  }

  await import(pathToFileURL(resolve(paths.generatedRoot, 'register.js')).href);
  // Keep the same worker lifecycle used by the signed stop endpoint without entering cluster.
  const { handleProcessWork } =
    await import('../vona/packages-vona/vona-core/src/lib/framework/processWorker.ts');
  handleProcessWork();
  const appUrl = pathToFileURL(resolve(paths.generatedRoot, 'app.ts'));
  const { createSingleApp } = await import(appUrl.href);
  await createSingleApp();
}

try {
  await startIsolatedVona();
} catch (error) {
  console.error(
    process.env.VONA_TEST_REQUIRE_FRESH_RESOURCES === undefined
      ? error
      : 'Isolated Vona startup failed',
  );
  // An application that failed after opening resources must not keep the service child alive.
  process.exit(1);
}
