import type { AddressInfo } from 'node:net';

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, it } from 'node:test';
import { app } from 'vona-mock';

describe(
  'embedded SSR Web/Admin integration smoke',
  { concurrency: false, timeout: 180_000 },
  () => {
    it('serves both Sites and keeps API, Socket, and HMR paths isolated', async () => {
      assert.equal(process.env.CABLOY_EMBEDDED_SSR_SMOKE, 'true');
      const address = app.server?.address();
      assert.ok(address && typeof address !== 'string');
      const origin = `http://127.0.0.1:${(address as AddressInfo).port}`;
      try {
        const api = await request(origin, '/health/live', 'api');
        assert.notEqual(api.status, 404);
        assert.doesNotMatch(api.body, /Vite HMR is available/);

        const menuApi = await request(origin, '/api/home/base/menu', 'menu api', 10_000);
        assert.equal(
          menuApi.status,
          200,
          `menu api status=${menuApi.status} body=${menuApi.body.slice(0, 240)}`,
        );

        const webClient = await request(origin, '/@vite/client', 'web client');
        assert.equal(
          webClient.status,
          200,
          `web client status=${webClient.status} body=${webClient.body.slice(0, 160)}`,
        );
        await assertViteClient(webClient, origin, '/bundledDevClient.mjs', /__zova_hmr\/web/);

        const adminClient = await request(origin, '/admin/@vite/client', 'admin client');
        assert.equal(
          adminClient.status,
          200,
          `admin client status=${adminClient.status} body=${adminClient.body.slice(0, 160)}`,
        );
        await assertViteClient(
          adminClient,
          origin,
          '/admin/bundledDevClient.mjs',
          /__zova_hmr\/admin/,
        );

        if (process.env.CABLOY_EMBEDDED_SSR_SMOKE_WS === 'true') {
          const webHmr = await openWebSocket(
            `${origin.replace('http', 'ws')}/__zova_hmr/web`,
            'vite-hmr',
          );
          const adminHmr = await openWebSocket(
            `${origin.replace('http', 'ws')}/admin/__zova_hmr/admin`,
            'vite-hmr',
          );
          try {
            const sourceFile = path.resolve(
              app.projectPath,
              '..',
              'zova/src/suite/a-home/modules/home-base/src/component/siteEntryTables/controller.tsx',
            );
            const source = await fs.readFile(sourceFile, 'utf8');
            const marker = `HMR-CHECK-${Date.now()}`;
            const changed = source.replace(
              "locale.VonaIntegratedSsr(), baseUrl: 'http://localhost:7102'",
              '`' +
                '${locale.VonaIntegratedSsr()} ' +
                marker +
                "`, baseUrl: 'http://localhost:7102'",
            );
            assert.notEqual(changed, source, 'HMR regression source marker was not applied');
            await fs.writeFile(sourceFile, changed, 'utf8');
            try {
              const [webUpdate, adminUpdate] = await Promise.all([
                waitForHmrUpdate(webHmr, 'web'),
                waitForHmrUpdate(adminHmr, 'admin'),
              ]);
              assert.equal(webUpdate.type, 'full-reload');
              assert.equal(adminUpdate.type, 'full-reload');
              const changedWebPage = await request(origin, '/', 'changed web page');
              const changedAdminPage = await request(origin, '/admin/', 'changed admin page');
              assert.match(changedWebPage.body, new RegExp(marker));
              if (changedAdminPage.status === 302) {
                assert.match(changedAdminPage.location || '', /^\/admin\//);
              } else {
                assert.match(changedAdminPage.body, new RegExp(marker));
              }
            } finally {
              await fs.writeFile(sourceFile, source, 'utf8');
              await waitForFileChange();
            }
            const restoredWebPage = await request(origin, '/', 'restored web page');
            const restoredAdminPage = await request(origin, '/admin/', 'restored admin page');
            assert.doesNotMatch(restoredWebPage.body, new RegExp(marker));
            if (restoredAdminPage.status === 200) {
              assert.doesNotMatch(restoredAdminPage.body, new RegExp(marker));
            } else {
              assert.equal(restoredAdminPage.status, 302);
              assert.match(restoredAdminPage.location || '', /^\/admin\//);
            }
          } finally {
            webHmr.close();
            adminHmr.close();
            await Promise.all([waitForWebSocketClose(webHmr), waitForWebSocketClose(adminHmr)]);
          }
          const socketScope = app.scope('a-socket');
          const socketUrl = new URL(
            `${origin.replace('http', 'ws')}${socketScope.config.globalPrefix}/`,
          );
          socketUrl.searchParams.set(socketScope.config.queryKey.instanceName, '');
          await openAndCloseWebSocket(socketUrl.href);
        }
      } finally {
        for (const [siteId, beanFullName] of [
          ['web', 'basic-siteweb.ssrSite.web'],
          ['admin', 'basic-siteadmin.ssrSite.admin'],
        ] as const) {
          const bean = app.bean._getBean(beanFullName as any);
          if (bean) {
            try {
              await app.bean._removeBean(bean as any);
            } catch (error) {
              throw new Error(`embedded Site dispose failed: ${siteId}`, { cause: error });
            }
          }
        }
      }
    });

    it('renders both SSR Sites when the cold module-graph smoke is explicitly enabled', async t => {
      if (process.env.CABLOY_EMBEDDED_SSR_SMOKE_SSR !== 'true') {
        t.skip('set CABLOY_EMBEDDED_SSR_SMOKE_SSR=true to run the cold SSR module-graph smoke');
        return;
      }
      const address = app.server?.address();
      assert.ok(address && typeof address !== 'string');
      const origin = `http://127.0.0.1:${(address as AddressInfo).port}`;
      const webPage = await request(origin, '/', 'web page');
      assert.equal(webPage.status, 200);
      assert.match(webPage.body, /id="q-app"/);
      assert.match(webPage.body, /<style vite-css-module-id="[^"]+">[^<]+<\/style>/);
      const adminPage = await request(origin, '/admin/', 'admin page');
      if (adminPage.status === 302) {
        assert.match(adminPage.location || '', /^\/admin\/login/);
      } else {
        assert.equal(adminPage.status, 200);
        assert.match(adminPage.body, /id="q-app"/);
        assert.match(adminPage.body, /<style vite-css-module-id="[^"]+">[^<]+<\/style>/);
        assert.match(adminPage.body, /SITE_ID:"admin"/);
        assert.match(adminPage.body, /APP_PUBLIC_PATH:"admin"/);
        assert.match(adminPage.body, /home-layoutadmin/);
        assert.doesNotMatch(adminPage.body, /home-layoutweb/);
      }
    });
  },
);

async function request(origin: string, pathname: string, label: string, timeoutMs = 300_000) {
  const started = Date.now();
  try {
    const response = await fetch(`${origin}${pathname}`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    });
    return {
      status: response.status,
      location: response.headers.get('location'),
      body: await response.text(),
    };
  } catch (error) {
    throw new Error(`${label} request failed after ${Date.now() - started}ms: ${String(error)}`, {
      cause: error,
    });
  }
}

async function assertViteClient(
  client: { body: string },
  origin: string,
  bundledPath: string,
  hmrPattern: RegExp,
) {
  if (/export \* from ["'].*bundledDevClient\.mjs/.test(client.body)) {
    const bundled = await request(origin, bundledPath, 'bundled Vite client');
    assert.equal(bundled.status, 200, `bundled Vite client status=${bundled.status}`);
    assert.match(
      bundled.body,
      hmrPattern,
      `bundled Vite client body=${bundled.body.slice(0, 240)}`,
    );
  } else {
    assert.match(client.body, hmrPattern, `Vite client body=${client.body.slice(0, 240)}`);
  }
}

async function openWebSocket(url: string, protocol?: string) {
  const SocketClient = (globalThis as any).WebSocket;
  assert.equal(typeof SocketClient, 'function');
  const socket = new SocketClient(url, protocol);
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error(`WebSocket handshake timed out: ${url}`));
    }, 10_000);
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener(
      'error',
      event =>
        reject(new Error(`WebSocket error at ${url}: ${String((event as any).error ?? event)}`)),
      { once: true },
    );
    socket.addEventListener('open', () => clearTimeout(timer), { once: true });
  });
  return socket;
}

async function openAndCloseWebSocket(url: string, protocol?: string) {
  const socket = await openWebSocket(url, protocol);
  socket.close();
  await waitForWebSocketClose(socket);
}

async function waitForHmrUpdate(socket: WebSocket, label: string) {
  return await new Promise<{ type?: string }>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`HMR update timed out: ${label}`)), 10_000);
    socket.addEventListener(
      'message',
      event => {
        const data = String((event as MessageEvent).data);
        let message: { type?: string };
        try {
          message = JSON.parse(data);
        } catch {
          return;
        }
        if (message.type !== 'full-reload') return;
        clearTimeout(timer);
        resolve(message);
      },
      { once: true },
    );
    socket.addEventListener(
      'error',
      event => {
        clearTimeout(timer);
        reject(new Error(`HMR update socket error: ${label}: ${String(event)}`));
      },
      { once: true },
    );
  });
}

async function waitForWebSocketClose(socket: WebSocket) {
  if (socket.readyState === 3) return;
  await new Promise<void>(resolve =>
    socket.addEventListener('close', () => resolve(), { once: true }),
  );
}

async function waitForFileChange() {
  await new Promise(resolve => setTimeout(resolve, 1_000));
}
