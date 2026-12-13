import type { IMiddlewareSystemOptionsAggregate, RateLimitMode } from 'vona-module-a-ratelimit';

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { setTimeout } from 'node:timers/promises';
import { AppHmr, BeanContainer, cast, compose } from 'vona';
import { app } from 'vona-mock';
import { SymbolRouterMiddleware } from 'vona-module-a-executor';
import {
  MiddlewareSystemAggregate,
  ServiceRateLimit,
  ServiceRateLimitAggregate,
} from 'vona-module-a-ratelimit';
import { EventResolvePath, MiddlewareSystemStatic } from 'vona-module-a-static';
import { composeMiddlewareSystems } from 'vona-module-a-web';

const exemptPath = '/api/test/vona/performAction/rateLimitExempt';
const limitedPath = '/api/test/vona/performAction/rateLimit';

type AdmitCommand = (key: string, windowMs: string) => Promise<[number, number]>;

function createService(command: AdmitCommand) {
  const service = app.bean._newBean(ServiceRateLimit);
  Object.defineProperty(service, 'bean', {
    value: { redis: { get: () => ({ rateLimitAdmit: command }) } },
  });
  return service;
}

type Request = (path: string, options?: RequestInit) => Promise<Response>;

type StaticFixture = {
  dir: string;
  devProxy?: { isDev: boolean; target: string };
  onStatic?: (middleware: MiddlewareSystemStatic) => void;
  onFallbackResolver?: () => void;
  onRouter?: () => void;
};

function createDevProxyFixture(
  application: typeof app,
  fixture: NonNullable<StaticFixture['devProxy']>,
) {
  const { target, isDev } = fixture;
  const meta = Object.create(app.meta) as typeof app.meta;
  Object.defineProperties(meta, {
    isDev: { value: isDev },
    hmr: { value: app.bean._newBean(AppHmr) },
  });
  Object.defineProperty(application, 'meta', { value: meta });

  const scope = app.scope('a-ssr');
  // Use the application's stock root Site, but not its shared bean or options.
  const sites = scope.service.ssr
    .getSitesEnabled()
    .filter(site => site.name === 'basic-siteweb:web');
  assert.equal(sites.length, 1);
  const onion = Object.create(app.bean.onion) as typeof app.bean.onion;
  Object.defineProperty(onion, 'ssrSite', {
    value: {
      getOnionOptionsDynamic: (name: (typeof sites)[number]['name']) => {
        const options = app.bean.onion.ssrSite.getOnionOptionsDynamic(name);
        return { ...options, apiType: 'dev', dev: { host: target } };
      },
    },
  });
  Object.defineProperty(application.bean, 'onion', { value: onion });
  const ssr = {
    ...scope,
    config: scope.config,
    service: { ssr: { getSitesForStaticLookup: () => sites, getSitesEnabled: () => sites } },
  };
  const local = BeanContainer.create(application, undefined);
  const listener = 'a-ssr.eventListener.resolvePath';
  const site = sites[0].beanOptions.beanFullName;
  const useLocalBean = (name: string) => name === listener || name === site;
  const getFixtureBean = application.bean._getBean;
  Object.defineProperties(application.bean, {
    _getBean: {
      value: (name: string) =>
        useLocalBean(name)
          ? local._getBean(cast(name))
          : getFixtureBean.call(application.bean, cast(name)),
    },
    _peekBean: {
      value: (name: string) =>
        useLocalBean(name) ? local._peekBean(name) : app.bean._peekBean(name),
    },
    _getBeanSelector: { value: local._getBeanSelector.bind(local) },
  });
  const staticScope = { event: { resolvePath: local._getBean(EventResolvePath) } };
  Object.defineProperty(application.bean, 'scope', {
    value: (module: keyof import('vona').IBeanScopeRecord) => {
      if (module === 'a-ssr') return ssr;
      if (module === 'a-static') return staticScope;
      return app.scope(module);
    },
  });
  return () => local.dispose();
}

async function withGate(
  mode: RateLimitMode,
  limit: number,
  command: AdmitCommand,
  fn: (request: Request) => Promise<void>,
  staticFixture?: StaticFixture,
) {
  const policyName = `test-aggregate-${randomUUID()}`;
  let fixtureApp: typeof app | undefined;
  let disposeProxy: (() => Promise<void>) | undefined;
  const chain = await app.bean.executor.mockCtx(async () => {
    const aggregate = app.bean._newBean(ServiceRateLimitAggregate);
    Object.defineProperty(aggregate, 'scope', {
      value: { service: { rateLimit: createService(command) } },
    });
    const middleware = app.bean._newBean(MiddlewareSystemAggregate);
    Object.defineProperty(middleware, 'scope', {
      value: { service: { rateLimitAggregate: aggregate } },
    });
    // Keep admission and the static cache local to this fixture.
    if (staticFixture) {
      const staticMiddleware = app.bean._newBean(MiddlewareSystemStatic);
      staticFixture.onStatic?.(staticMiddleware);
      const beans = Object.create(app.bean) as typeof app.bean;
      Object.defineProperty(beans, '_getBean', {
        configurable: true,
        value: (beanFullName: string) => {
          if (beanFullName === middleware.$beanFullName) return middleware;
          if (beanFullName === staticMiddleware.$beanFullName) return staticMiddleware;
          return app.bean._getBean(cast(beanFullName));
        },
      });
      const application = Object.create(app) as typeof app;
      Object.defineProperty(application, 'bean', { value: beans });
      if (staticFixture.devProxy) {
        fixtureApp = application;
        disposeProxy = createDevProxyFixture(application, staticFixture.devProxy);
      }
      const onions = app.bean.onion.middlewareSystem.onionsGlobal.flatMap(item => {
        if (item.name === 'a-ratelimit:aggregate') {
          const options = { enable: true, rateLimit: { mode, limit } };
          return [{ ...item, beanOptions: { ...item.beanOptions, options } }];
        }
        if (item.name === 'a-static:static') {
          const options = {
            ...item.beanOptions.options!,
            dir: staticFixture.dir,
            dirs: [
              { dir: staticFixture.dir, prefix: '/aggregate-static/', getFullPath: undefined },
              ...(staticFixture.devProxy
                ? [{ dir: staticFixture.dir, prefix: '/aggregate-proxy/' }]
                : []),
            ],
            alias: { '/aggregate-alias.txt': '/aggregate-static/fixture.txt' },
            ...(staticFixture.onFallbackResolver && {
              getFullPath: async () => {
                staticFixture.onFallbackResolver!();
              },
            }),
          };
          return [{ ...item, beanOptions: { ...item.beanOptions, options } }];
        }
        return app.bean.onion.checkOnionOptionsEnabled(item.beanOptions.options!) ? [item] : [];
      });
      return compose([
        composeMiddlewareSystems(application, onions),
        (ctx, next) => {
          staticFixture.onRouter?.();
          return app[SymbolRouterMiddleware](ctx, next);
        },
      ]);
    }
    return compose([
      (_ctx, next) => middleware.execute({ rateLimit: { mode, limit } }, next),
      ...app.middleware,
    ]);
  });
  // Start outside mockCtx so each connection gets its own wire headers and instance selection.
  const server = createServer((req, res) => {
    void app.bean.executor
      .newCtx(
        () => {
          if (fixtureApp) Object.defineProperty(app.ctx, 'app', { value: fixtureApp });
          app.ctx.onionsDynamic = {
            interceptor: {
              'a-ratelimit:rateLimit': { rateLimit: { name: policyName } },
            },
          };
          return cast(app).handleRequest(app.ctx, chain);
        },
        { dbInfo: { level: 0 }, innerAccess: false, req, res },
      )
      .catch(error => res.destroy(error));
  });
  server.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    await fn((path, options) =>
      fetch(`http://127.0.0.1:${address.port}${path}`, {
        ...options,
        headers: { accept: 'application/json', ...options?.headers },
        signal: AbortSignal.timeout(10_000),
      }),
    );
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close(error => (error ? reject(error) : resolve()));
      server.closeAllConnections();
    });
    await disposeProxy?.();
    const redis = app.bean.redis.get('limiter');
    const prefix = redis.options.keyPrefix ?? '';
    const keys = await redis.keys(`${prefix}rate-limit:v1:*:${encodeURIComponent(policyName)}:*`);
    if (keys.length) await redis.del(...keys.map(key => key.slice(prefix.length)));
  }
}

async function withStaticDir(run: (dir: string) => Promise<void>) {
  const dir = await mkdtemp(path.join(tmpdir(), 'vona-aggregate-test-'));
  try {
    await writeFile(path.join(dir, 'fixture.txt'), 'aggregate static fixture\n');
    await run(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function counter(): AdmitCommand {
  let current = 0;
  return async () => [++current, 1_000];
}

describe('aggregateRateLimit.test.ts', { concurrency: false }, () => {
  it('shares an atomic Redis budget across request contexts and expires its counter', async () => {
    const key = `test:aggregate:${randomUUID()}`;
    const redis = cast(app.bean.redis.get('limiter'));
    const keys: string[] = [];
    // Isolate this test's bucket without changing the production key dimensions or TTL.
    const service = createService((actualKey, windowMs) => {
      keys.push(actualKey);
      return redis.rateLimitAdmit(key, windowMs);
    });
    try {
      const results = await Promise.all(
        [0, 1, 2, 3].map(index =>
          app.bean.executor.mockCtx(async () => {
            app.ctx.req.url = `/aggregate-${index}`;
            return service.admitAggregate({
              mode: 'enforce',
              limit: 2,
            });
          }),
        ),
      );
      assert.equal(results.filter(result => result.allowed).length, 2);
      assert.ok(keys.every(actualKey => /^rate-limit:aggregate:v1:\d+$/.test(actualKey)));
      assert.equal(await redis.get(key), '4');
      const ttl = await redis.pttl(key);
      assert.ok(ttl > 0 && ttl <= 1_000);
      await setTimeout(ttl + 20);
      assert.equal(await redis.get(key), null);
      await app.bean.executor.mockCtx(async () => {
        const result = await service.admitAggregate({
          mode: 'enforce',
          limit: 2,
        });
        assert.equal(result.allowed, true);
        assert.equal(result.remaining, 1);
      });
    } finally {
      await redis.del(key);
    }
  });

  it('counts health, preflight, unknown paths and identity-exempt actions in one HTTP budget', async () => {
    await withGate('enforce', 3, counter(), async request => {
      const health = await request('/health/live');
      assert.equal(health.status, 200);
      await health.text();
      const preflight = await request('/aggregate-unknown', {
        method: 'OPTIONS',
        headers: {
          'origin': 'https://example.test',
          'access-control-request-method': 'GET',
        },
      });
      assert.notEqual(preflight.status, 429);
      await preflight.text();
      const unknown = await request(`/aggregate-unknown-${randomUUID()}`);
      assert.equal(unknown.status, 404);
      await unknown.text();
      const rejected = await request(exemptPath);
      assert.equal(rejected.status, 429);
      assert.equal(rejected.headers.get('retry-after'), '1');
      assert.equal(rejected.headers.get('ratelimit-limit'), null);
      assert.deepEqual(await rejected.json(), {
        code: 429,
        message: 'Too Many Requests',
      });
    });
  });

  it(
    'observes excess requests without rejecting or replacing identity headers',
    { timeout: 30_000 },
    async () => {
      await withGate('observe', 1, counter(), async request => {
        for (let index = 0; index < 2; index++) {
          const response = await request(exemptPath);
          assert.equal(response.status, 200);
          assert.equal(response.headers.get('ratelimit-limit'), null);
          assert.equal(response.headers.get('retry-after'), null);
          await response.text();
        }
      });
      await withGate('enforce', 100, counter(), async request => {
        for (let index = 0; index < 2; index++) {
          const response = await request(limitedPath);
          assert.equal(response.status, 200);
          assert.equal(response.headers.get('ratelimit-limit'), '2');
          await response.text();
        }
        // A minute rollover can admit two requests in each of two identity windows.
        let rejected = false;
        for (let index = 0; index < 3; index++) {
          const response = await request(limitedPath);
          assert.equal(response.headers.get('ratelimit-limit'), '2');
          await response.text();
          if (response.status === 429) {
            rejected = true;
            break;
          }
          assert.equal(response.status, 200);
        }
        assert.equal(rejected, true, 'identity admission must reject within five requests');
      });
    },
  );

  it('fails open only in observe mode and preserves HTTP 503 for HTML callers', async () => {
    const unavailable: AdmitCommand = async () => {
      throw new Error('redis unavailable');
    };
    await withGate('observe', 1, unavailable, async request => {
      const response = await request('/health/live');
      assert.equal(response.status, 200);
      await response.text();
    });
    await withGate('enforce', 1, unavailable, async request => {
      const response = await request(exemptPath, {
        headers: { accept: 'text/html' },
      });
      assert.equal(response.status, 503);
      assert.match(response.headers.get('content-type')!, /application\/json/);
      assert.equal(response.headers.get('retry-after'), null);
      assert.deepEqual(await response.json(), {
        code: 503,
        message: 'Service Unavailable',
      });
    });
  });

  it('keeps competing gates and the shared application listener independent', async () => {
    await Promise.all([
      withGate(
        'enforce',
        1,
        async () => [2, 1_000],
        async request => {
          const response = await request('/health/live');
          assert.equal(response.status, 429);
          await response.text();
          const address = app.server.address();
          assert.ok(address && typeof address !== 'string');
          const shared = await fetch(`http://127.0.0.1:${address.port}/health/live`, {
            signal: AbortSignal.timeout(10_000),
          });
          assert.equal(shared.status, 200);
          await shared.text();
        },
      ),
      withGate(
        'enforce',
        1,
        async () => [1, 1_000],
        async request => {
          const response = await request('/health/live');
          assert.equal(response.status, 200);
          await response.text();
        },
      ),
    ]);
  });

  it('serves a cold built SSR asset and an aliased file without charging a saturated budget', async () => {
    await withStaticDir(async dir => {
      const site = app.bean.onion.ssrSite.getOnionOptions('basic-siteweb:web');
      assert.ok(site);
      const bundle = app.util.getAssetPathPhysical('basic-siteweb', 'site', site.bundlePath);
      assert.equal(await readFile(path.join(bundle, '.zova-static-client-v1'), 'utf8'), 'client\n');
      const assets = path.join(bundle, 'client', 'assets');
      const asset = (await readdir(assets, { withFileTypes: true })).find(
        entry => entry.isFile() && entry.name.endsWith('.js'),
      );
      assert.ok(asset);
      const route = `/assets/${encodeURIComponent(asset.name)}`;
      let calls = 0;
      await withGate(
        'enforce',
        1,
        async () => [++calls, 1_000],
        async request => {
          const first = await request('/health/live');
          assert.equal(first.status, 200);
          await first.text();
          assert.equal(calls, 1);

          const cold = await request(route);
          assert.equal(cold.status, 200);
          assert.equal(cold.headers.get('x-content-type-options'), 'nosniff');
          assert.deepEqual(
            Buffer.from(await cold.arrayBuffer()),
            await readFile(path.join(assets, asset.name)),
          );
          const head = await request(route, { method: 'HEAD' });
          assert.equal(head.status, 200);
          assert.equal(await head.text(), '');
          const etag = cold.headers.get('etag');
          assert.ok(etag);
          const conditional = await request(route, {
            cache: 'force-cache',
            headers: { 'if-none-match': etag },
          });
          assert.equal(conditional.status, 304);
          assert.equal(await conditional.text(), '');
          const alias = await request('/aggregate-alias.txt');
          assert.equal(alias.status, 200);
          assert.equal(await alias.text(), 'aggregate static fixture\n');
          const bytes = await readFile(path.join(assets, asset.name));
          const partial = await request(route, { headers: { range: 'bytes=0-9' } });
          assert.equal(partial.status, 206);
          assert.equal(partial.headers.get('content-range'), `bytes 0-9/${bytes.length}`);
          assert.deepEqual(Buffer.from(await partial.arrayBuffer()), bytes.subarray(0, 10));
          const malformed = await request(route, { headers: { range: 'not-a-range' } });
          assert.equal(malformed.status, 416);
          await malformed.text();
          assert.equal(calls, 1, 'proven responses do not call Redis');

          for (const [target, options] of [
            ['/assets/aggregate-missing.js', undefined],
            ['/', { headers: { accept: 'text/html' } }],
            [exemptPath, undefined],
            ['/aggregate-alias.txt', { method: 'OPTIONS' }],
            ['/health/live', undefined],
            ['/health/test-stop', undefined],
            ['/assets/aggregate-missing.js', { headers: { range: 'bytes=0-9' } }],
            [exemptPath, { headers: { range: 'bytes=0-9' } }],
            [route, { headers: { 'x-vona-instance-name': `missing-${randomUUID()}` } }],
          ] as const) {
            const previous = calls;
            const rejected = await request(target, options);
            assert.equal(rejected.status, 429, target);
            assert.equal(rejected.headers.get('retry-after'), '1');
            await rejected.text();
            assert.equal(calls, previous + 1, target);
          }
        },
        { dir },
      );
    });
  });

  for (const denied of [false, true]) {
    it(`admits once before stale file fallback (${denied ? 'denied' : 'allowed'})`, async () => {
      await withStaticDir(async dir => {
        const steps: string[] = [];
        await withGate(
          'enforce',
          1,
          async () => {
            steps.push('admit');
            return [denied ? 2 : 1, 1_000];
          },
          async request => {
            const response = await request('/aggregate-alias.txt', {
              headers: denied ? { range: 'bytes=0-9' } : undefined,
            });
            assert.equal(response.status, denied ? 429 : 404);
            assert.equal(response.headers.get('retry-after'), denied ? '1' : null);
            if (denied) {
              assert.equal(response.headers.get('content-range'), null);
              assert.deepEqual(await response.json(), { code: 429, message: 'Too Many Requests' });
            } else {
              await response.text();
            }
            assert.deepEqual(
              steps,
              denied ? ['proof', 'admit'] : ['proof', 'admit', 'resolve', 'route'],
            );
          },
          {
            dir,
            onStatic(middleware) {
              const prepare = middleware.prepareStaticProof.bind(middleware);
              middleware.prepareStaticProof = async (...args) => {
                assert.equal(await prepare(...args), true);
                steps.push('proof');
                await rm(path.join(dir, 'fixture.txt'));
                return true;
              };
            },
            onFallbackResolver: () => {
              steps.push('resolve');
            },
            onRouter: () => {
              steps.push('route');
            },
          },
        );
      });
    });
  }

  it('exempts only the selected development proxy and admits once on decline', async () => {
    const steps: string[] = [];
    const upstream = createServer((req, res) => {
      steps.push(`upstream:${req.url}`);
      if (req.url?.startsWith('/aggregate-proxy/asset.js')) {
        res.end('development asset');
      } else {
        res.statusCode = 404;
        res.end();
      }
    });
    upstream.listen(0, '127.0.0.1');
    try {
      await once(upstream, 'listening');
      const address = upstream.address();
      assert.ok(address && typeof address !== 'string');
      const target = `http://127.0.0.1:${address.port}`;
      await withStaticDir(async dir => {
        let decision: 'allow' | 'deny' | 'unavailable' = 'deny';
        const command: AdmitCommand = async () => {
          steps.push('admit');
          if (decision === 'unavailable') throw new Error('redis unavailable');
          return [decision === 'allow' ? 1 : 2, 1_000];
        };
        const onRouter = () => steps.push('route');
        const asset = '/aggregate-proxy/asset.js?version=1';
        const missing = '/aggregate-proxy/missing.js';
        await withGate(
          'enforce',
          1,
          command,
          async request => {
            const ranged = { headers: { range: 'bytes=0-9' } };
            const success = await request(asset);
            assert.equal(success.status, 200);
            assert.equal(await success.text(), 'development asset');
            assert.deepEqual(steps.splice(0), [`upstream:${asset}`]);

            const rejected = await request(missing, ranged);
            assert.equal(rejected.status, 429);
            assert.equal(rejected.headers.get('retry-after'), '1');
            assert.equal(rejected.headers.get('content-range'), null);
            assert.deepEqual(await rejected.json(), { code: 429, message: 'Too Many Requests' });
            assert.deepEqual(steps.splice(0), [`upstream:${missing}`, 'admit']);

            const malformed = await request(asset, { headers: { range: 'not-a-range' } });
            assert.equal(malformed.status, 429);
            await malformed.text();
            assert.deepEqual(steps.splice(0), ['admit']);

            const api = await request(exemptPath);
            assert.equal(api.status, 429);
            await api.text();
            assert.deepEqual(steps.splice(0), ['admit']);

            decision = 'unavailable';
            const unavailable = await request(missing, ranged);
            assert.equal(unavailable.status, 503);
            assert.equal(unavailable.headers.get('retry-after'), null);
            assert.equal(unavailable.headers.get('content-range'), null);
            assert.deepEqual(await unavailable.json(), {
              code: 503,
              message: 'Service Unavailable',
            });
            assert.deepEqual(steps.splice(0), [`upstream:${missing}`, 'admit']);

            decision = 'allow';
            const allowed = await request(missing);
            assert.equal(allowed.status, 404);
            await allowed.text();
            assert.deepEqual(steps.splice(0), [`upstream:${missing}`, 'admit', 'route']);
          },
          { dir, devProxy: { isDev: true, target }, onRouter },
        );

        decision = 'deny';
        await withGate(
          'enforce',
          1,
          command,
          async request => {
            const response = await request(asset);
            assert.equal(response.status, 429);
            await response.text();
            assert.deepEqual(steps.splice(0), ['admit']);
          },
          { dir, devProxy: { isDev: false, target }, onRouter },
        );
      });
    } finally {
      await new Promise<void>((resolve, reject) => {
        upstream.close(error => (error ? reject(error) : resolve()));
        upstream.closeAllConnections();
      });
    }
  });

  it('requires valid explicit configuration even in observe mode', async () => {
    await app.bean.executor.mockCtx(async () => {
      const aggregate = app.bean._newBean(ServiceRateLimitAggregate);
      Object.defineProperty(aggregate, 'scope', {
        value: {
          service: { rateLimit: createService(async () => [1, 1_000]) },
        },
      });
      const middleware = app.bean._newBean(MiddlewareSystemAggregate);
      Object.defineProperty(middleware, 'scope', {
        value: { service: { rateLimitAggregate: aggregate } },
      });
      let downstream = false;
      const next = async () => {
        downstream = true;
      };
      for (const options of [
        {},
        { rateLimit: { mode: 'observe', limit: 0 } },
        { rateLimit: { mode: 'observe', limit: 1.5 } },
        { rateLimit: { mode: 'invalid', limit: 1 } },
      ]) {
        await assert.rejects(
          middleware.execute(options as IMiddlewareSystemOptionsAggregate, next),
          /rate-limit aggregate/,
        );
      }
      assert.equal(downstream, false);
    });
  });
});
