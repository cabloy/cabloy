import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { resolve } from 'node:path';

import type { ParsedE2eArgs } from './runE2eArgs.ts';

import {
  E2E_CONFIG_FILE,
  E2E_ROOT_DIR,
  E2E_SPECS_DIR,
  loadE2eTarget,
  resolveManagedE2eTarget,
} from './e2e.ts';
import { buildSpecFilter, combineGreps, parseE2eArgs } from './runE2eArgs.ts';

interface PlaywrightOptions {
  rootDir: string;
  configFile: string;
  specsDir: string;
  parsed: ParsedE2eArgs;
}

interface PlaywrightCommand {
  command: string;
  args: string[];
  cwd: string;
}

const appPlaywrightPaths = {
  rootDir: E2E_ROOT_DIR,
  configFile: E2E_CONFIG_FILE,
  specsDir: E2E_SPECS_DIR,
};

function buildPlaywrightCommand(options: PlaywrightOptions): PlaywrightCommand {
  const { rootDir, configFile, specsDir, parsed } = options;
  const require = createRequire(resolve(rootDir, 'package.json'));
  const cli = require.resolve('@playwright/test/cli');
  const specFilters = parsed.specNames.map(name =>
    buildSpecFilter(resolve(specsDir, `${name}.spec.ts`)),
  );
  const args = [
    cli,
    'test',
    '--config',
    configFile,
    ...specFilters,
    ...combineGreps(parsed.playwrightArgs, parsed.tags),
  ];
  return { command: process.execPath, args, cwd: rootDir };
}

function launchPlaywright({ command, args, cwd }: PlaywrightCommand): void {
  // eslint-disable-next-line no-console
  console.log(`\n===> ${[command, ...args].join(' ')}`);
  execFileSync(command, args, { cwd, stdio: 'inherit', shell: false });
}

export function runPlaywright(options: PlaywrightOptions): void {
  launchPlaywright(buildPlaywrightCommand(options));
}

export async function getManagedE2eCommand(
  args: string[],
  env: NodeJS.ProcessEnv,
): Promise<PlaywrightCommand & { env: NodeJS.ProcessEnv }> {
  resolveManagedE2eTarget(env);
  const parsed = parseE2eArgs(args, E2E_SPECS_DIR);
  const { assertManagedTestImports } = await import('./managedTestImports.ts');
  await assertManagedTestImports();
  return { ...buildPlaywrightCommand({ ...appPlaywrightPaths, parsed }), env };
}

async function assertPortAvailable(port: number): Promise<void> {
  const server = createServer();
  await new Promise<void>((resolvePromise, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      server.close(error => {
        if (error) reject(error);
        else resolvePromise();
      });
    });
  });
}

async function main(): Promise<void> {
  const { port, baseURL } = loadE2eTarget();
  const args = process.argv.slice(2);
  if (process.env.VONA_TEST_RUN_ID) {
    launchPlaywright(await getManagedE2eCommand(args, process.env));
  } else {
    const parsed = parseE2eArgs(args, E2E_SPECS_DIR);
    await assertPortAvailable(port);
    runPlaywright({ ...appPlaywrightPaths, parsed });
  }

  // eslint-disable-next-line no-console
  console.log(`E2E target: ${baseURL}`);
}

if (import.meta.main) await main();
