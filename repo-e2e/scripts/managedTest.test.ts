import type { Browser, BrowserServer, BrowserType, ConnectOptions } from '@playwright/test';
import type { ChildProcess } from 'node:child_process';

import { test as vanillaTest } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { discoverBrowserProfile, test as managedTest, useManagedBrowser } from './managedTest.ts';

const runId = '20261014010203-a1b2c3d4';

async function fixture(
  options: {
    fault?: 'launch' | 'connect' | 'close';
    profile?: string;
    noProfile?: boolean;
    platform?: NodeJS.Platform;
  } = {},
) {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'cabloy-managed-browser-')));
  const projectPath = join(root, 'vona');
  const dataRoot = join(projectPath, `.app-test-${runId}`);
  const temporaryRoot = join(dataRoot, 'tmp');
  await mkdir(temporaryRoot, { recursive: true });
  await writeFile(join(dataRoot, '.vona-test-owner'), `${runId}\n`);
  const calls: string[] = [];
  const profile = options.profile ?? join(temporaryRoot, 'playwright_chromiumdev_profile-fake');
  const browser = { newContext: async () => ({ close: async () => {} }) } as unknown as Browser;
  let launchedOptions: Parameters<BrowserType['launchServer']>[0];
  let connectedOptions: ConnectOptions | undefined;
  const server = {
    process: () =>
      ({
        spawnargs: options.noProfile
          ? ['webkit', '--no-startup-window']
          : ['chromium', `--user-data-dir=${profile}`],
      }) as ChildProcess,
    wsEndpoint: () => 'ws://127.0.0.1/fake-token-never-journaled',
    close: async () => {
      calls.push('close');
      if (options.fault === 'close') throw new Error('close failed');
    },
  } as unknown as BrowserServer;
  const browserType = {
    launchServer: async (launchOptions: Parameters<BrowserType['launchServer']>[0]) => {
      calls.push('launch');
      launchedOptions = launchOptions;
      if (options.fault === 'launch') throw new Error('launch failed after possible spawn');
      return server;
    },
    connect: async (_endpoint: string, connectOptions: ConnectOptions | undefined) => {
      calls.push('connect');
      connectedOptions = connectOptions;
      if (options.fault === 'connect') throw new Error('connect failed');
      return browser;
    },
  };
  const dependencies = {
    env: {
      NODE_ENV: 'test',
      META_FLAVOR: 'normal',
      META_MODE: 'test',
      VONA_TEST_RUN_ID: runId,
      VONA_TEST_CLAIM_URL: 'http://127.0.0.1:1234/event',
      VONA_TEST_CLAIM_TOKEN: 'a'.repeat(64),
      TMPDIR: temporaryRoot,
      ...(options.platform === 'win32' ? { TEMP: temporaryRoot, TMP: temporaryRoot } : {}),
    } satisfies NodeJS.ProcessEnv,
    platform: options.platform ?? 'linux',
    projectPath,
  };
  return {
    root,
    dataRoot,
    temporaryRoot,
    dependencies,
    calls,
    browser,
    browserOptions: { browserType, launchOptions: {}, headless: true, channel: undefined },
    launchedOptions: () => launchedOptions,
    connectedOptions: () => connectedOptions,
    dispose: () => rm(root, { recursive: true, force: true }),
  };
}

if (process.env.VONA_TEST_RUN_ID === undefined) {
  test('unmanaged application imports preserve the exact vanilla Playwright fixtures', () => {
    assert.equal(managedTest, vanillaTest);
  });
}

for (const platform of ['linux', 'win32'] as const) {
  test(`owns the browser from launch through close on ${platform} without process registration`, async () => {
    const f = await fixture({ platform });
    try {
      await useManagedBrowser(
        f.browserOptions,
        async browser => {
          f.calls.push('use');
          assert.equal(browser, f.browser);
          const extraContext = await browser.newContext();
          await extraContext.close();
        },
        f.dependencies,
      );
      assert.deepEqual(f.calls, ['launch', 'connect', 'use', 'close']);
    } finally {
      await f.dispose();
    }
  });
}

test('preserves public launch options, explicit headless/channel overrides, and slowMo', async () => {
  const f = await fixture();
  try {
    const args = ['--disable-dev-shm-usage'];
    const launchOptions = {
      args,
      channel: 'chrome',
      headless: true,
      slowMo: 17,
      timeout: 1234,
      env: { CUSTOM_BROWSER_ENV: 'keep', TMPDIR: '/unowned' },
    };
    await useManagedBrowser(
      { ...f.browserOptions, launchOptions, headless: false, channel: 'msedge' },
      async () => {},
      f.dependencies,
    );
    assert.deepEqual(f.launchedOptions(), {
      handleSIGINT: false,
      args,
      channel: 'msedge',
      headless: false,
      timeout: 1234,
      env: { CUSTOM_BROWSER_ENV: 'keep', TMPDIR: f.temporaryRoot },
    });
    assert.deepEqual(f.connectedOptions(), { slowMo: 17 });
    assert.equal(launchOptions.env.TMPDIR, '/unowned');
  } finally {
    await f.dispose();
  }
});

for (const [failure, calls] of [
  ['launch', ['launch']],
  ['connect', ['launch', 'connect', 'close']],
  ['use', ['launch', 'connect', 'use', 'close']],
  ['close', ['launch', 'connect', 'use', 'close']],
] as const) {
  test(`propagates ${failure} failure and closes any obtained server`, async () => {
    const f = await fixture({ fault: failure === 'use' ? undefined : failure });
    try {
      await assert.rejects(
        useManagedBrowser(
          f.browserOptions,
          async () => {
            f.calls.push('use');
            if (failure === 'use') throw new Error('use failed');
          },
          f.dependencies,
        ),
        new RegExp(`${failure} failed`),
      );
      assert.deepEqual(f.calls, calls);
    } finally {
      await f.dispose();
    }
  });
}

test('closes before connecting if the actual profile escapes the run area', async () => {
  const f = await fixture({ profile: '/tmp/unowned-browser-profile' });
  try {
    await assert.rejects(
      useManagedBrowser(f.browserOptions, async () => {}, f.dependencies),
      /outside its run-owned area/,
    );
    assert.deepEqual(f.calls, ['launch', 'close']);
  } finally {
    await f.dispose();
  }
});

for (const invalid of ['tmpdir', 'owner', 'transport', 'connect', 'symlink']) {
  test(`refuses invalid ${invalid} before launching`, async () => {
    const f = await fixture();
    try {
      if (invalid === 'tmpdir') f.dependencies.env.TMPDIR = '/tmp/unowned';
      if (invalid === 'owner')
        await writeFile(join(f.dataRoot, '.vona-test-owner'), 'another-run\n');
      if (invalid === 'transport') f.dependencies.env.VONA_TEST_CLAIM_TOKEN = '';
      if (invalid === 'symlink') {
        await rm(f.temporaryRoot, { recursive: true });
        await symlink(f.root, f.temporaryRoot, process.platform === 'win32' ? 'junction' : 'dir');
      }
      const options =
        invalid === 'connect'
          ? { ...f.browserOptions, connectOptions: { wsEndpoint: 'ws://external/browser' } }
          : f.browserOptions;
      await assert.rejects(useManagedBrowser(options, async () => {}, f.dependencies));
      assert.deepEqual(f.calls, []);
    } finally {
      await f.dispose();
    }
  });
}

test('uses the run-owned temp area for a browser with no argv profile flag', async () => {
  const f = await fixture({ noProfile: true });
  try {
    await useManagedBrowser(f.browserOptions, async () => {}, f.dependencies);
    assert.deepEqual(f.calls, ['launch', 'connect', 'close']);
  } finally {
    await f.dispose();
  }
});

for (const area of ['downloadsPath', 'tracesDir', 'artifactsDir'] as const) {
  test(`allows owned ${area} and rejects external ${area} before launch`, async () => {
    const f = await fixture();
    try {
      await assert.rejects(
        useManagedBrowser(
          { ...f.browserOptions, launchOptions: { [area]: '/unowned/browser-output' } },
          async () => {},
          f.dependencies,
        ),
        /outside its run-owned area/,
      );
      assert.deepEqual(f.calls, []);
      const owned = join(f.dataRoot, area);
      await useManagedBrowser(
        { ...f.browserOptions, launchOptions: { [area]: owned } },
        async () => {},
        f.dependencies,
      );
      assert.equal(f.launchedOptions()?.[area], owned);
    } finally {
      await f.dispose();
    }
  });
}

test('rejects an explicit external profile argument before launch', async () => {
  const f = await fixture();
  try {
    await assert.rejects(
      useManagedBrowser(
        {
          ...f.browserOptions,
          launchOptions: { args: ['--user-data-dir=/unowned/profile'], ignoreDefaultArgs: true },
        },
        async () => {},
        f.dependencies,
      ),
      /outside its run-owned area/,
    );
    assert.deepEqual(f.calls, []);
  } finally {
    await f.dispose();
  }
});

for (const variable of ['TEMP', 'TMP', 'TMPDIR', 'temp']) {
  test(`Windows rejects inherited ${variable} outside its run before browser launch`, async () => {
    const f = await fixture({ platform: 'win32' });
    try {
      const env: NodeJS.ProcessEnv = { ...f.dependencies.env, [variable]: '/unowned' };
      await assert.rejects(
        useManagedBrowser(f.browserOptions, async () => {}, { ...f.dependencies, env }),
        /run-owned temporary paths/,
      );
      assert.deepEqual(f.calls, []);
    } finally {
      await f.dispose();
    }
  });
}

test('Windows normalizes custom temporary environment names without mutating caller options', async () => {
  const f = await fixture({ platform: 'win32' });
  const env = { temp: '/unowned', Tmp: '/unowned', tmpdir: '/unowned', CUSTOM: 'keep' };
  try {
    await useManagedBrowser(
      { ...f.browserOptions, launchOptions: { env } },
      async () => {},
      f.dependencies,
    );
    assert.deepEqual(f.launchedOptions()?.env, {
      TEMP: f.temporaryRoot,
      TMP: f.temporaryRoot,
      TMPDIR: f.temporaryRoot,
      CUSTOM: 'keep',
    });
    assert.equal(env.temp, '/unowned');
    assert.equal(env.Tmp, '/unowned');
    assert.equal(env.tmpdir, '/unowned');
  } finally {
    await f.dispose();
  }
});

test('Windows closes a browser with an escaping actual profile without connecting', async () => {
  const f = await fixture({ platform: 'win32', profile: '/unowned/profile' });
  try {
    await assert.rejects(
      useManagedBrowser(f.browserOptions, async () => {}, f.dependencies),
      /outside its run-owned area/,
    );
    assert.deepEqual(f.calls, ['launch', 'close']);
  } finally {
    await f.dispose();
  }
});

test('discovers exact Chromium and Firefox argv profiles; uses the temporary area for WebKit', () => {
  assert.equal(
    discoverBrowserProfile(['browser', '--user-data-dir=/run/tmp/with spaces']),
    '/run/tmp/with spaces',
  );
  assert.equal(
    discoverBrowserProfile(['browser', '--user-data-dir', '/run/tmp/chromium']),
    '/run/tmp/chromium',
  );
  assert.equal(
    discoverBrowserProfile(['browser', '-profile', '/run/tmp/firefox']),
    '/run/tmp/firefox',
  );
  assert.equal(
    discoverBrowserProfile(['browser', '--profile=/run/tmp/firefox']),
    '/run/tmp/firefox',
  );
  assert.equal(
    discoverBrowserProfile(['browser', '--profile', '/run/tmp/firefox with spaces']),
    '/run/tmp/firefox with spaces',
  );
  assert.equal(discoverBrowserProfile(['browser', '--no-startup-window']), undefined);
});
