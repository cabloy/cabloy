import * as dotenv from '@cabloy/dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const E2E_ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const E2E_CONFIG_FILE = resolve(E2E_ROOT_DIR, 'repo-e2e', 'config', 'playwright.config.ts');
export const E2E_SPECS_DIR = resolve(E2E_ROOT_DIR, 'repo-e2e', 'specs');

function assertLocalE2eTarget(env: NodeJS.ProcessEnv) {
  if (env.E2E_BASE_URL !== undefined) {
    throw new Error(
      'E2E_BASE_URL is unsupported; the E2E runner manages a local test-mode target.',
    );
  }
}

function managedListenPort(env: NodeJS.ProcessEnv) {
  const timestamp = /^(\d{14})-[a-f0-9]{8}$/.exec(env.VONA_TEST_RUN_ID ?? '')?.[1];
  const date = timestamp
    ? new Date(
        `${timestamp.slice(0, 4)}-${timestamp.slice(4, 6)}-${timestamp.slice(6, 8)}T${timestamp.slice(8, 10)}:${timestamp.slice(10, 12)}:${timestamp.slice(12, 14)}Z`,
      )
    : undefined;
  if (
    !timestamp ||
    !date ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 19).replace(/[-:T]/g, '') !== timestamp
  ) {
    throw new Error('Invalid isolated test run ID: expected a UTC timestamp plus eight hex digits');
  }
  return env.SERVER_LISTEN_PORT;
}

function resolveListenTarget(listenPort: string | undefined) {
  const port = Number(listenPort);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error('Missing or invalid SERVER_LISTEN_PORT for local E2E target');
  }
  return { port, baseURL: `http://127.0.0.1:${port}` };
}

export function resolveManagedE2eTarget(env: NodeJS.ProcessEnv) {
  assertLocalE2eTarget(env);
  const target = resolveListenTarget(managedListenPort(env));
  if (env.APP_NAME !== `cabtest${env.VONA_TEST_RUN_ID}`) {
    throw new Error('Managed E2E test identity does not match its run ID');
  }
  return target;
}

export function loadE2eTarget() {
  assertLocalE2eTarget(process.env);
  const vonaEnv = dotenv.loadEnvs(
    { flavor: 'normal', mode: 'test', local: 'local' },
    resolve(E2E_ROOT_DIR, 'vona', 'env'),
    '.env',
  );
  return resolveListenTarget(
    process.env.VONA_TEST_RUN_ID ? managedListenPort(process.env) : vonaEnv?.SERVER_LISTEN_PORT,
  );
}
