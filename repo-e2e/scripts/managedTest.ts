import type {
  Browser,
  BrowserType,
  ConnectOptions,
  LaunchOptions,
  PlaywrightWorkerOptions,
} from '@playwright/test';

import { expect, test as baseTest } from '@playwright/test';
import { lstatSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  assertTestClaimSafePath,
  getTestClaimPaths,
  hasTestClaimTransport,
} from '../../vona/packages-vona/vona-core/src/lib/core/testClaim.ts';
import { assertTestRunOwner } from '../../vona/packages-vona/vona-core/src/lib/core/testIsolation.ts';
import { BrowserDiagnostics } from './browserDiagnostics.ts';

const projectPath = fileURLToPath(new URL('../../vona', import.meta.url));

// Worker tests are sequential. Observe an existing or lazily requested browser
// without making API-only tests launch one just to collect diagnostics.
let workerBrowser: Browser | undefined;
let activeDiagnostics: BrowserDiagnostics | undefined;

interface ManagedBrowserType {
  launchServer: BrowserType['launchServer'];
  connect: (wsEndpoint: string, options?: ConnectOptions) => Promise<Browser>;
}
interface ManagedBrowserOptions {
  browserType: ManagedBrowserType;
  launchOptions: LaunchOptions;
  headless: boolean;
  channel: string | undefined;
  connectOptions?: PlaywrightWorkerOptions['connectOptions'];
}
interface ManagedBrowserDependencies {
  env: NodeJS.ProcessEnv;
  projectPath: string;
  platform?: NodeJS.Platform;
}

function assertWithin(root: string, target: string) {
  const tail = relative(root, target);
  if (
    !isAbsolute(target) ||
    resolve(target) !== target ||
    tail === '..' ||
    tail.startsWith(`..${sep}`) ||
    isAbsolute(tail)
  ) {
    throw new Error('Managed browser path is outside its run-owned area');
  }
  assertTestClaimSafePath(target);
}

/** Public ChildProcess.spawnargs preserves argument boundaries, unlike ps output. */
export function discoverBrowserProfile(spawnargs: readonly string[]): string | undefined {
  for (let index = 0; index < spawnargs.length; index++) {
    const argument = spawnargs[index];
    if (argument.startsWith('--user-data-dir=')) return argument.slice('--user-data-dir='.length);
    if (['--user-data-dir', '--profile', '-profile'].includes(argument))
      return spawnargs[index + 1];
    if (argument.startsWith('--profile=') || argument.startsWith('-profile='))
      return argument.slice(argument.indexOf('=') + 1);
  }
  // ps flattens argument boundaries and cannot prove a path containing spaces.
  // When no public argv flag is available (e.g. nonpersistent WebKit), retain
  // the inherited run-owned temporary area as the profile boundary.
  return undefined;
}

/** Shared by focused fake-launcher tests, approved managed integration proofs, and test below. */
export async function useManagedBrowser(
  options: ManagedBrowserOptions,
  use: (browser: Browser) => Promise<void>,
  dependencies: ManagedBrowserDependencies = { env: process.env, projectPath },
) {
  const { env } = dependencies;
  const windows = (dependencies.platform ?? process.platform) === 'win32';
  const runId = env.VONA_TEST_RUN_ID;
  if (!runId || !hasTestClaimTransport(env)) {
    throw new Error('Managed browser requires an isolated test claim transport');
  }
  if (options.connectOptions)
    throw new Error('Managed E2E cannot use an external browser connection');
  const { dataRoot } = getTestClaimPaths(dependencies.projectPath, runId);
  const temporaryRoot = resolve(dataRoot, 'tmp');
  assertTestRunOwner(dataRoot, runId);
  const tempKeys = windows
    ? Object.keys(env).filter(key => ['TEMP', 'TMP', 'TMPDIR'].includes(key.toUpperCase()))
    : ['TMPDIR'];
  if (
    (windows &&
      !['TEMP', 'TMP', 'TMPDIR'].every(name => tempKeys.some(key => key.toUpperCase() === name))) ||
    tempKeys.some(key => env[key] !== temporaryRoot) ||
    !lstatSync(temporaryRoot).isDirectory()
  ) {
    throw new Error('Managed browser requires inherited run-owned temporary paths');
  }
  assertWithin(dataRoot, temporaryRoot);

  const { slowMo, ...launchOptions } = options.launchOptions;
  const requestedProfile = discoverBrowserProfile(launchOptions.args ?? []);
  if (requestedProfile !== undefined) assertWithin(temporaryRoot, requestedProfile);
  for (const area of [
    launchOptions.downloadsPath,
    launchOptions.tracesDir,
    launchOptions.artifactsDir,
  ]) {
    if (area !== undefined) assertWithin(dataRoot, area);
  }
  // Browser profile creation happens in the Playwright worker's inherited
  // TMPDIR. A custom browser environment must not redirect child temp writes.
  if (launchOptions.env) {
    const browserEnv = { ...launchOptions.env };
    if (windows) {
      for (const key of Object.keys(browserEnv)) {
        if (['TEMP', 'TMP', 'TMPDIR'].includes(key.toUpperCase())) delete browserEnv[key];
      }
      browserEnv.TEMP = temporaryRoot;
      browserEnv.TMP = temporaryRoot;
    }
    launchOptions.env = { ...browserEnv, TMPDIR: temporaryRoot };
  }
  const server = await options.browserType.launchServer({
    handleSIGINT: false,
    ...launchOptions,
    headless: options.headless,
    ...(options.channel === undefined ? {} : { channel: options.channel }),
  });
  try {
    const profilePath = discoverBrowserProfile(server.process().spawnargs) ?? temporaryRoot;
    assertWithin(temporaryRoot, profilePath);
    const browser = await options.browserType.connect(server.wsEndpoint(), { slowMo });
    await use(browser);
  } finally {
    await server.close();
  }
}

export interface ManagedTestOptions {
  browserDiagnosticEvents: readonly string[];
}

type ManagedTestFixtures = ManagedTestOptions & {
  browserDiagnostics: Pick<BrowserDiagnostics, 'hasEvent'>;
};

// Unmanaged invocations keep Playwright's exact original fixtures. The option is
// consumed/defaulted only in managed mode; callers may define their own override.
export const test =
  process.env.VONA_TEST_RUN_ID === undefined
    ? (baseTest as ReturnType<typeof baseTest.extend<ManagedTestFixtures>>)
    : baseTest.extend<ManagedTestFixtures>({
        browserDiagnosticEvents: [[], { option: true }],
        browserDiagnostics: [
          async ({ browserDiagnosticEvents }, use, testInfo) => {
            const diagnostics = new BrowserDiagnostics(browserDiagnosticEvents);
            activeDiagnostics = diagnostics;
            if (workerBrowser) diagnostics.observeBrowser(workerBrowser);
            try {
              await use({ hasEvent: (page, event) => diagnostics.hasEvent(page, event) });
            } finally {
              activeDiagnostics = undefined;
              diagnostics.dispose();
              await diagnostics.report(testInfo, process.env.VONA_TEST_RUN_ID!);
            }
          },
          { auto: true },
        ],
        browser: [
          async (
            { playwright, browserName, launchOptions, headless, channel, connectOptions },
            use,
          ) => {
            await useManagedBrowser(
              {
                browserType: playwright[browserName],
                launchOptions,
                headless,
                channel,
                connectOptions,
              },
              async browser => {
                workerBrowser = browser;
                activeDiagnostics?.observeBrowser(browser);
                try {
                  await use(browser);
                } finally {
                  workerBrowser = undefined;
                }
              },
            );
          },
          { scope: 'worker', timeout: 0 },
        ],
      });
export { expect };
