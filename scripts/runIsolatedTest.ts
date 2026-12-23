import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { lstat, rename, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { hostname } from 'node:os';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { IsolatedChild, IsolatedChildExit } from './isolatedTestChild.ts';

import {
  assertTestClaimSafePath,
  createTestClaim,
  startTestClaimBroker,
} from '../vona/packages-vona/vona-core/src/lib/core/testClaim.ts';
import { ensureTestClaimPrivateDirectory } from '../vona/packages-vona/vona-core/src/lib/core/testClaimFilesystem.ts';
import { assertTestRunOwner } from '../vona/packages-vona/vona-core/src/lib/core/testIsolation.ts';
import { IsolatedChildFailure, startOwnedProcess, withTimeout } from './isolatedTestChild.ts';
import {
  reportIsolatedDiagnostic,
  strictGenerationFailure,
  usesStrictGeneration,
} from './strictGenerationDiagnostics.ts';
import { cleanTestClaim, TEST_DIAGNOSTICS_DIRECTORY } from './testClaimCleanup.ts';

export { IsolatedChildFailure, startOwnedProcess } from './isolatedTestChild.ts';

export const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OWNER_FILE = '.vona-test-owner';

function isNormalTestFailure(error: unknown): error is IsolatedChildFailure {
  return error instanceof IsolatedChildFailure;
}

const DIAGNOSTIC_DIRECTORIES = ['logs', 'test-results', 'playwright-report'] as const;

async function archiveTestDiagnostics(dataRoot: string, vonaDir: string, runId: string) {
  const archiveRoot = resolve(vonaDir, TEST_DIAGNOSTICS_DIRECTORY, runId);
  const archiveParent = dirname(archiveRoot);
  await ensureTestClaimPrivateDirectory(archiveParent);
  assertTestClaimSafePath(dataRoot, false);
  assertTestRunOwner(dataRoot, runId);
  await ensureTestClaimPrivateDirectory(archiveRoot);
  writeFileSync(resolve(archiveRoot, OWNER_FILE), `${runId}\n`, { flag: 'wx', mode: 0o600 });
  let archived = false;
  try {
    for (const directory of DIAGNOSTIC_DIRECTORIES) {
      const source = resolve(dataRoot, directory);
      let stat;
      try {
        stat = await lstat(source);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
        throw error;
      }
      if (stat.isSymbolicLink() || !stat.isDirectory())
        throw new Error(`Unsafe isolated diagnostic path: ${directory}`);
      await rename(source, resolve(archiveRoot, directory));
      archived = true;
    }
    if (!archived) {
      await rm(archiveRoot, { recursive: true, force: true });
      return undefined;
    }
    return archiveRoot;
  } catch (error) {
    if (!archived) await rm(archiveRoot, { recursive: true, force: true }).catch(() => {});
    throw error;
  }
}

export function createOwned(root: string, runId: string) {
  try {
    mkdirSync(root);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
      throw new Error(`Isolated test path already exists: ${root}`, { cause: error });
    }
    throw error;
  }
  writeFileSync(resolve(root, OWNER_FILE), `${runId}\n`, { flag: 'wx' });
}

export function createTestRunId(date = new Date()) {
  const timestamp = date.toISOString().slice(0, 19).replace(/[-:T]/g, '');
  return `${timestamp}-${randomBytes(4).toString('hex')}`;
}

export async function reserveTestRun(
  vonaDir: string,
  runId: string,
  kind: 'unit' | 'cov' | 'e2e' | 'contract' = 'unit',
) {
  const { claimPath } = await createTestClaim(vonaDir, runId, kind, {
    pid: process.pid,
    startTime: new Date(Date.now() - process.uptime() * 1000).toISOString(),
    host: hostname(),
  });
  return claimPath;
}

export async function allocateTestPort(): Promise<number> {
  const server = createServer();
  return await new Promise((resolvePromise, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close();
        reject(new Error('Could not allocate an isolated listener'));
        return;
      }
      server.close(error => (error ? reject(error) : resolvePromise(address.port)));
    });
  });
}

function toError(value: unknown) {
  return value instanceof Error ? value : new Error(String(value));
}

class IsolatedRunInterrupted extends Error {
  readonly signal: 'SIGINT' | 'SIGTERM';

  constructor(signal: 'SIGINT' | 'SIGTERM') {
    super(`Isolated run interrupted: ${signal}`);
    this.signal = signal;
  }
}

async function withRunSignal<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const interrupt = () => controller.abort(new IsolatedRunInterrupted('SIGINT'));
  const terminate = () => controller.abort(new IsolatedRunInterrupted('SIGTERM'));
  process.on('SIGINT', interrupt);
  process.on('SIGTERM', terminate);
  try {
    return await run(controller.signal);
  } finally {
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', terminate);
  }
}

function stopInterruptedChild(child: IsolatedChild, signal: AbortSignal) {
  const reason: unknown = signal.reason;
  return child.stop(reason instanceof IsolatedRunInterrupted ? reason.signal : 'SIGTERM');
}

function exitedNormally(result: IsolatedChildExit) {
  return result.code === 0 && result.signal === null;
}

export function getIsolatedVonaCommand(port: number, env: NodeJS.ProcessEnv, readyKey: string) {
  return {
    command: process.execPath,
    args: [resolve(ROOT_DIR, 'scripts/startIsolatedVona.ts')],
    cwd: resolve(ROOT_DIR, 'vona'),
    env: {
      ...env,
      META_FLAVOR: 'normal' as const,
      VONA_TEST_READY_KEY: readyKey,
      VONA_TEST_SERVER_ORIGIN: 'true',
      SERVER_SERVE_PROTOCOL: 'http',
      SERVER_SERVE_HOST: `127.0.0.1:${port}`,
    },
  };
}

interface IsolatedVonaDependencies {
  start: (...args: Parameters<typeof startOwnedProcess>) => IsolatedChild | Promise<IsolatedChild>;
  ready: typeof waitForReady;
  requestStop?: typeof requestIsolatedVonaStop;
  shutdownTimeoutMs?: number;
}

export async function requestIsolatedVonaStop(
  port: number,
  runId: string | undefined,
  key: string,
  timeoutMs = 1500,
) {
  if (!runId || !/^\d{14}-[a-f0-9]{8}$/.test(runId) || !/^[a-f0-9]{64}$/.test(key)) {
    throw new Error('Invalid isolated Vona shutdown identity');
  }
  const nonce = randomBytes(16).toString('hex');
  const payload = `${runId}\nPOST\n/health/test-stop\n${nonce}`;
  const response = await fetch(`http://127.0.0.1:${port}/health/test-stop`, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'x-vona-test-stop-nonce': nonce,
      'x-vona-test-stop-authorization': createHmac('sha256', key)
        .update(`vona-test-stop-request-v1\n${payload}`)
        .digest('hex'),
    },
  });
  const proof = response.headers.get('x-vona-test-stop-proof');
  const expected = createHmac('sha256', key).update(`vona-test-stop-ack-v1\n${payload}`).digest();
  if (
    response.status !== 200 ||
    !proof ||
    !/^[a-f0-9]{64}$/.test(proof) ||
    !timingSafeEqual(expected, Buffer.from(proof, 'hex')) ||
    ((await response.json()) as { status?: string }).status !== 'stopping'
  ) {
    throw new Error('Isolated Vona shutdown refused or acknowledgment proof was invalid');
  }
}

export async function withIsolatedVona<T>(
  port: number,
  env: NodeJS.ProcessEnv,
  callback: () => Promise<T>,
  signal?: AbortSignal,
  dependencies: IsolatedVonaDependencies = { start: startOwnedProcess, ready: waitForReady },
): Promise<T> {
  if (!signal) {
    return await withRunSignal(signal =>
      withIsolatedVona(port, env, callback, signal, dependencies),
    );
  }
  const strict = usesStrictGeneration(env);
  const readyKey = randomBytes(32).toString('hex');
  const command = getIsolatedVonaCommand(port, env, readyKey);
  let server: IsolatedChild;
  try {
    signal.throwIfAborted();
    server = await dependencies.start(command.command, command.args, command.cwd, command.env);
  } catch (error) {
    throw strict ? strictGenerationFailure('startup') : error;
  }
  const runSignal = signal;
  let interruptStop: Promise<void> | undefined;
  const onInterrupt = () => {
    interruptStop = stopInterruptedChild(server, runSignal);
    void interruptStop.catch(() => {});
  };
  runSignal.addEventListener('abort', onInterrupt, { once: true });
  if (runSignal.aborted) onInterrupt();
  let operationError: Error | undefined;
  let shutdownError: Error | undefined;
  let result: T | undefined;
  let ready = false;
  const shutdown = async () => {
    if (ready) {
      runSignal.throwIfAborted();
      if (server.exited) throw new Error('Isolated Vona server exited before shutdown');
      const stopped = await withTimeout(
        (async () => {
          await (dependencies.requestStop ?? requestIsolatedVonaStop)(
            port,
            env.VONA_TEST_RUN_ID,
            readyKey,
          );
          return await server.wait();
        })(),
        dependencies.shutdownTimeoutMs ?? 20_000,
        'Isolated Vona did not exit after cooperative shutdown in time',
      );
      runSignal.throwIfAborted();
      if (!exitedNormally(stopped)) throw new Error('Isolated Vona did not exit cleanly');
    } else {
      await (interruptStop ?? server.stop());
    }
  };
  try {
    runSignal.throwIfAborted();
    await dependencies.ready(port, server, readyKey, undefined, runSignal);
    runSignal.throwIfAborted();
    if (server.exited) throw new Error('Isolated Vona server exited before operation');
    ready = true;
    result = await callback();
    runSignal.throwIfAborted();
  } catch (error) {
    operationError = strict
      ? strictGenerationFailure(ready ? 'operation' : 'startup', error)
      : toError(error);
  } finally {
    try {
      await shutdown();
    } catch (error) {
      shutdownError = toError(error);
      if (ready) {
        try {
          await (interruptStop ?? server.stop());
        } catch (fallbackError) {
          shutdownError = new AggregateError(
            [error, fallbackError],
            'Isolated Vona cooperative shutdown and failure-stop failed',
          );
        }
      }
      if (strict) shutdownError = strictGenerationFailure('shutdown');
    } finally {
      runSignal.removeEventListener('abort', onInterrupt);
    }
  }
  if (operationError && shutdownError) {
    if (strict) throw strictGenerationFailure('operation-and-shutdown');
    throw new AggregateError(
      [operationError, shutdownError],
      'Isolated Vona operation and shutdown failed',
    );
  }
  if (shutdownError) throw shutdownError;
  if (operationError) throw operationError;
  return result as T;
}

export async function runIsolatedProcess(
  command: string,
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
  signal?: AbortSignal,
): Promise<void> {
  if (!signal)
    return await withRunSignal(signal => runIsolatedProcess(command, args, cwd, env, signal));
  const strict = usesStrictGeneration(env);
  const runSignal = signal;
  let onInterrupt: (() => void) | undefined;
  try {
    runSignal.throwIfAborted();
    const child = startOwnedProcess(command, args, cwd, env);
    const interrupted = new Promise<never>((_, reject) => {
      onInterrupt = () => {
        void stopInterruptedChild(child, runSignal).then(
          () => reject(runSignal.reason),
          error =>
            reject(
              new AggregateError(
                [runSignal.reason, error],
                'Isolated run interrupted and stop failed',
              ),
            ),
        );
      };
      runSignal.addEventListener('abort', onInterrupt, { once: true });
    });
    try {
      const exited = await Promise.race([child.wait(), interrupted]);
      if (!exitedNormally(exited)) {
        if (exited.signal === null && exited.code !== null && exited.code !== 0)
          throw new IsolatedChildFailure(exited.code);
        throw new Error(`Isolated test exited: ${exited.signal ?? exited.code}`);
      }
    } finally {
      // Cancellation completes the bounded stop even if close wins the race.
      if (runSignal.aborted) await interrupted;
    }
  } catch (error) {
    throw strict ? strictGenerationFailure('generator') : error;
  } finally {
    if (onInterrupt) runSignal.removeEventListener('abort', onInterrupt);
  }
}

export function verifyReadyProof(challenge: string, key: string, proof: string | null): boolean {
  if (!proof || !/^[a-f0-9]{64}$/.test(proof)) return false;
  const expected = createHmac('sha256', key).update(challenge).digest();
  return timingSafeEqual(expected, Buffer.from(proof, 'hex'));
}

export async function waitForReady(
  port: number,
  server: IsolatedChild,
  key: string,
  timeoutMs = 180_000,
  signal?: AbortSignal,
) {
  const deadline = Date.now() + timeoutMs;
  const url = `http://127.0.0.1:${port}/health/ready`;
  const exited = server.wait().then(() => {
    throw new Error('Isolated Vona server exited before readiness');
  });
  while (Date.now() < deadline) {
    signal?.throwIfAborted();
    const challenge = randomBytes(16).toString('hex');
    let response: Response;
    try {
      response = await Promise.race([
        fetch(url, {
          headers: { 'x-vona-test-challenge': challenge },
          redirect: 'error',
          signal: signal
            ? AbortSignal.any([signal, AbortSignal.timeout(1500)])
            : AbortSignal.timeout(1500),
        }),
        exited,
      ]);
    } catch (error) {
      signal?.throwIfAborted();
      if (server.exited) throw error;
      await Promise.race([new Promise(resolvePromise => setTimeout(resolvePromise, 200)), exited]);
      continue;
    }
    if (!verifyReadyProof(challenge, key, response.headers.get('x-vona-test-proof'))) {
      throw new Error('Isolated Vona listener does not belong to this test run');
    }
    if (response.ok && ((await response.json()) as { status?: string }).status === 'ok') return;
    await Promise.race([new Promise(resolvePromise => setTimeout(resolvePromise, 200)), exited]);
  }
  throw new Error('Isolated Vona server did not become ready with a valid ownership proof');
}

export function resolveNpmCli(
  env: { [key: string]: string | undefined } = process.env,
  execPath = process.execPath,
): string {
  const candidates = [
    env.npm_execpath,
    resolve(dirname(execPath), 'node_modules/npm/bin/npm-cli.js'),
    resolve(dirname(execPath), '../lib/node_modules/npm/bin/npm-cli.js'),
  ];
  for (const candidate of candidates) {
    if (!candidate || !existsSync(candidate)) continue;
    const file = realpathSync(candidate);
    if (basename(file) === 'npm-cli.js' && basename(dirname(dirname(file))) === 'npm') return file;
  }
  throw new Error('Cannot resolve npm CLI; run through npm or install npm beside Node.js');
}

export function getUnitTestCommands(args: string[]) {
  const vonaDir = resolve(ROOT_DIR, 'vona');
  return [
    { command: process.execPath, args: [resolveNpmCli(), 'run', 'prerun'], cwd: vonaDir },
    {
      command: process.execPath,
      args: [
        './packages-cli/cli/src/bin/vona.ts',
        ':bin:test',
        '--flavor=normal',
        ...args.map(arg => (arg === '--ci' ? '--ci=true' : arg)),
      ],
      cwd: vonaDir,
    },
  ];
}

export function resolveCabloyEdition(rootDir = ROOT_DIR): 'basic' | 'start' {
  const hasBasic = existsSync(resolve(rootDir, '__CABLOY_BASIC__'));
  const hasStart = existsSync(resolve(rootDir, '__CABLOY_START__'));
  if (hasBasic === hasStart) {
    throw new Error(
      hasBasic
        ? 'Ambiguous Cabloy edition: both __CABLOY_BASIC__ and __CABLOY_START__ markers are present'
        : 'Not a Cabloy project: no __CABLOY_BASIC__ or __CABLOY_START__ marker found',
    );
  }
  return hasBasic ? 'basic' : 'start';
}

export interface IsolatedRunContext {
  runId: string;
  vonaDir: string;
  dataRoot: string;
  generatedRoot: string;
  port: number;
  claimPath: string;
  broker: Awaited<ReturnType<typeof startTestClaimBroker>>;
  env: NodeJS.ProcessEnv;
  signal: AbortSignal;
}

export interface IsolatedRunOptions {
  strict?: boolean;
}

export async function withIsolatedRun<T>(
  kind: 'unit' | 'cov' | 'e2e' | 'contract',
  callback: (context: IsolatedRunContext) => Promise<T>,
  rootDir = ROOT_DIR,
  options: IsolatedRunOptions = {},
): Promise<T> {
  try {
    return await withRunSignal(signal =>
      withIsolatedRunInternal(kind, callback, rootDir, options, signal),
    );
  } catch (error) {
    throw kind === 'contract' && options.strict === true
      ? strictGenerationFailure('preparation', error)
      : error;
  }
}

async function withIsolatedRunInternal<T>(
  kind: 'unit' | 'cov' | 'e2e' | 'contract',
  callback: (context: IsolatedRunContext) => Promise<T>,
  rootDir: string,
  options: IsolatedRunOptions,
  signal: AbortSignal,
): Promise<T> {
  const strict = kind === 'contract' && options.strict === true;
  resolveCabloyEdition(rootDir);
  const vonaDir = resolve(rootDir, 'vona');
  const runId = createTestRunId();
  const dataRoot = resolve(vonaDir, `.app-test-${runId}`);
  const generatedRoot = resolve(vonaDir, `.vona-test-${runId}`);
  const port = await allocateTestPort();
  signal.throwIfAborted();
  const claimPath = await reserveTestRun(vonaDir, runId, kind);
  let broker: Awaited<ReturnType<typeof startTestClaimBroker>> | undefined;
  let completed = false;
  let cleanupEligible = false;
  let result: T | undefined;
  let runError: unknown;
  let failureStatusRecorded = true;
  try {
    broker = await startTestClaimBroker(claimPath);
    createOwned(dataRoot, runId);
    await broker.update({ type: 'local', kind: 'data', stage: 'owned' });
    createOwned(generatedRoot, runId);
    await broker.update({ type: 'local', kind: 'generated', stage: 'owned' });
    mkdirSync(resolve(dataRoot, 'tmp'));
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      ...broker.env,
      META_MODE: 'test',
      VONA_DB_RESET: undefined,
      VONA_TEST_RUN_ID: runId,
      CABLOY_AI_CHAT_IMAGE_REPLACEMENT_E2E: '0',
      VONA_TEST_REQUIRE_FRESH_RESOURCES: strict ? 'true' : undefined,
      VONA_TEST_READY_KEY: undefined,
      VONA_TEST_SERVER_ORIGIN: undefined,
      APP_NAME: `cabtest${runId}`,
      SERVER_LISTEN_PORT: String(port),
      SERVER_LISTEN_HOSTNAME: '127.0.0.1',
      SERVER_SERVE_PROTOCOL: undefined,
      SERVER_SERVE_HOST: undefined,
      TMPDIR: resolve(dataRoot, 'tmp'),
    };
    if (process.platform === 'win32') {
      for (const key of Object.keys(env)) {
        if (['TEMP', 'TMP', 'TMPDIR'].includes(key.toUpperCase())) delete env[key];
      }
      env.TEMP = env.TMP = env.TMPDIR = resolve(dataRoot, 'tmp');
    }
    await broker.update({ type: 'status', status: 'running' });
    signal.throwIfAborted();
    result = await callback({
      runId,
      vonaDir,
      dataRoot,
      generatedRoot,
      port,
      claimPath,
      broker,
      env,
      signal,
    });
    signal.throwIfAborted();
    completed = true;
  } catch (error) {
    runError = strict ? strictGenerationFailure('run', error) : error;
    try {
      await broker?.update({ type: 'status', status: 'failed' });
    } catch {
      failureStatusRecorded = false;
      console.error('Could not record failed test status; claim retained');
    }
    if (!strict && failureStatusRecorded && isNormalTestFailure(error)) {
      try {
        const archiveRoot = await archiveTestDiagnostics(dataRoot, vonaDir, runId);
        cleanupEligible = true;
        if (archiveRoot) {
          reportIsolatedDiagnostic(false, 'failed-diagnostics-retained', archiveRoot);
        }
      } catch (archiveError) {
        console.error(
          'Could not archive isolated test diagnostics; resources retained',
          archiveError,
        );
      }
    }
  } finally {
    if (!completed && !cleanupEligible) {
      reportIsolatedDiagnostic(
        strict,
        'failed-resources-retained',
        `Isolated test claim and resources retained for inspection: ${claimPath}`,
      );
    }
    await broker?.close();
  }
  if (runError && !cleanupEligible) throw runError;
  if (completed || cleanupEligible) {
    try {
      const cleanup = await cleanTestClaim(claimPath, {
        currentRun: { projectPath: vonaDir, claimPath, runId, isCancelled: () => signal.aborted },
        warn: message => reportIsolatedDiagnostic(strict, 'cleanup-warning', message),
      });
      if (cleanup.status !== 'cleaned') {
        reportIsolatedDiagnostic(
          strict,
          'cleanup-incomplete-claim-retained',
          `Isolated test claim retained for inspection: ${claimPath}`,
        );
        signal.throwIfAborted();
        throw new Error('Isolated test resource cleanup did not complete');
      }
    } catch (error) {
      throw strict ? strictGenerationFailure('cleanup') : error;
    }
  }
  if (runError) throw runError;
  signal.throwIfAborted();
  return result as T;
}

export async function runIsolatedTest(kind: 'unit' | 'e2e', args: string[]) {
  if (args.some(arg => /^--skip-expired-claim-reaping(?:=|$)/.test(arg))) {
    throw new Error(
      'Remove --skip-expired-claim-reaping: tests no longer clean historical claims on startup',
    );
  }
  if (process.env.E2E_BASE_URL !== undefined) {
    throw new Error(
      'E2E_BASE_URL is unsupported; the E2E runner manages a local test-mode target.',
    );
  }
  await withIsolatedRun(
    kind === 'unit' && args.includes('--coverage') ? 'cov' : kind,
    async ({ env, port, signal }) => {
      if (kind === 'unit') {
        for (const { command, args: commandArgs, cwd } of getUnitTestCommands(args)) {
          await runIsolatedProcess(command, commandArgs, cwd, env, signal);
        }
        return;
      }
      const serverEnv =
        resolveCabloyEdition() === 'start'
          ? { ...env, CABLOY_AI_CHAT_IMAGE_REPLACEMENT_E2E: '1' }
          : env;
      const { getManagedE2eCommand } = await import('../repo-e2e/scripts/runE2e.ts');
      const {
        command,
        args: commandArgs,
        cwd,
        env: e2eEnv,
      } = await getManagedE2eCommand(args, env);
      await withIsolatedVona(
        port,
        serverEnv,
        () => runIsolatedProcess(command, commandArgs, cwd, e2eEnv, signal),
        signal,
      );
    },
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [kind, ...args] = process.argv.slice(2);
  if (kind !== 'unit' && kind !== 'e2e') throw new Error('Expected unit or e2e test mode');
  await runIsolatedTest(kind, args);
}
