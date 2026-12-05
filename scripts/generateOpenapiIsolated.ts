import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ROOT_DIR,
  runIsolatedProcess,
  withIsolatedVona,
  withIsolatedRun,
} from './runIsolatedTest.ts';
import { StrictGenerationError, strictGenerationFailure } from './strictGenerationDiagnostics.ts';

const OPENAPI_VERSION = 'V31';
const SOURCE_TIMEOUT_MS = 30_000;

class IsolatedOpenapiFlagError extends Error {}

export function getOpenapiSource(port: number) {
  return `http://127.0.0.1:${port}/swagger/json?version=${OPENAPI_VERSION}`;
}

export function parseIsolatedOpenapiArgs(args: string[]) {
  if (args.some(arg => /^--skip-expired-claim-reaping(?:=|$)/.test(arg))) {
    throw new IsolatedOpenapiFlagError('Replace --skip-expired-claim-reaping with --strict');
  }
  const flag = '--strict';
  if (args.some(arg => arg.startsWith(`${flag}=`))) {
    throw new IsolatedOpenapiFlagError(`${flag} must be a standalone flag`);
  }
  return {
    generatorArgs: args.filter(arg => arg !== flag),
    strict: args.includes(flag),
  };
}

export function getOpenapiGeneratorCommand(args: string[]) {
  if (args.some(arg => /^--projectPath(?:=|$)/.test(arg))) {
    throw new Error(
      'Isolated OpenAPI generation uses the current Zova project; projectPath overrides are unsupported',
    );
  }
  return {
    command: process.execPath,
    args: [
      './zova/packages-cli/cli/src/bin/zova.ts',
      '--projectPath=zova',
      ':openapi:generate',
      ...args,
    ],
    cwd: ROOT_DIR,
  };
}

export async function validateOpenapiSource(source: string, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(SOURCE_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(source, {
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
      redirect: 'error',
    });
  } catch (error) {
    throw new Error('Isolated OpenAPI source request failed', { cause: error });
  }
  if (!response.ok) {
    throw new Error(`Isolated OpenAPI source returned HTTP ${response.status}`);
  }
  let document: unknown;
  try {
    document = await response.json();
  } catch (error) {
    throw new Error('Isolated OpenAPI source returned invalid JSON', { cause: error });
  }
  if (!document || typeof document !== 'object' || Array.isArray(document)) {
    throw new Error('Isolated OpenAPI source returned an invalid document');
  }
  const record = document as Record<string, unknown>;
  if (
    (typeof record.openapi !== 'string' && typeof record.swagger !== 'string') ||
    !record.paths ||
    typeof record.paths !== 'object' ||
    Array.isArray(record.paths)
  ) {
    throw new Error('Isolated OpenAPI source returned an invalid document');
  }
}

export async function generateOpenapiIsolated(args: string[]) {
  const { generatorArgs, strict } = parseIsolatedOpenapiArgs(args);
  try {
    return await generateOpenapiIsolatedInternal(generatorArgs, strict);
  } catch (error) {
    throw strict ? strictGenerationFailure('run', error) : error;
  }
}

async function generateOpenapiIsolatedInternal(generatorArgs: string[], strict: boolean) {
  const command = getOpenapiGeneratorCommand(generatorArgs);
  if (process.env.E2E_BASE_URL !== undefined) {
    throw new Error(
      'E2E_BASE_URL is unsupported; isolated OpenAPI generation manages a local test-mode target.',
    );
  }
  return await withIsolatedRun(
    'contract',
    async ({ env, port, signal }) => {
      const source = getOpenapiSource(port);
      await withIsolatedVona(
        port,
        env,
        async () => {
          await validateOpenapiSource(source, signal);
          await runIsolatedProcess(
            command.command,
            command.args,
            command.cwd,
            {
              ...env,
              OPENAPI_SOURCE_URL: source,
              VONA_TEST_READY_KEY: undefined,
            },
            signal,
          );
        },
        signal,
      );
    },
    ROOT_DIR,
    { strict },
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    await generateOpenapiIsolated(process.argv.slice(2));
  } catch (error) {
    if (!(error instanceof IsolatedOpenapiFlagError || error instanceof StrictGenerationError))
      throw error;
    console.error(error.message);
    process.exitCode = 1;
  }
}
