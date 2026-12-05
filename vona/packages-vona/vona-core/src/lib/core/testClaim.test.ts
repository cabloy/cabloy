import '@cabloy/json5';
import type { Socket } from 'node:net';

import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { createServer, request } from 'node:http';
import { hostname, tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import type { TestClaimEnv } from './testClaim.ts';

import {
  assertTestClaimDatabaseClient,
  assertTestClaimRedisClient,
  buildTestClaimResourceInventory,
  createTestClaim,
  getTestClaimCreatedAt,
  getTestClaimPaths,
  hasTestClaimTransport,
  loadTestClaim,
  mergeTestClaimRedisOptions,
  normalizeTestClaimDatabaseEndpoint,
  normalizeTestClaimRedisEndpoint,
  registerTestClaimDatabaseCreation,
  registerTestClaimResourceInventory,
  sendTestClaimEvent,
  startTestClaimBroker,
  validateTestClaim,
  writeTestClaim,
} from './testClaim.ts';
import { assertTestClaimPrivateDirectory, readTestClaimFile } from './testClaimFilesystem.ts';
import { getTestAppName } from './testIsolation.ts';

function setUnsafePermissions(file: string, directory = false) {
  if (process.platform === 'win32') {
    // icacls receives exact argv: no CMD/PowerShell string interpolation.
    execFileSync('icacls.exe', [file, '/grant', '*S-1-1-0:(R)'], {
      windowsHide: true,
      stdio: 'pipe',
    });
  } else {
    chmodSync(file, directory ? 0o755 : 0o644);
  }
}

const runId = '20261013010203-a1b2c3d4';
const owner = { pid: process.pid, startTime: 'test-process-start', host: hostname() };
function fixture() {
  const root = mkdtempSync(path.join(realpathSync(tmpdir()), 'vona-test-claim-'));
  const projectPath = path.join(root, 'vona');
  mkdirSync(projectPath);
  return { root, projectPath, dispose: () => rmSync(root, { recursive: true, force: true }) };
}
function appFixture(projectPath: string) {
  return {
    projectPath,
    name: getTestAppName(runId),
    meta: { env: { META_MODE: 'test', VONA_TEST_RUN_ID: runId } },
    config: {
      database: {
        defaultClient: 'pg',
        base: {},
        clients: {
          pg: {
            client: 'pg',
            connection: {
              host: '127.0.0.1',
              port: 5432,
              database: 'postgres',
              password: 'SECRET_DB',
              user: 'owner',
            },
          },
        },
      },
      instance: { instances: { isolated: { isolate: true, isolateClient: 'pg' } } },
      redis: {
        base: { host: '127.0.0.1', port: 6379, password: 'SECRET_REDIS' },
        clients: {
          cache: { keyPrefix: true, db: 2 },
          queue: {},
          redlock: {},
          redlockOther: { port: 6380 },
          broadcast: {},
        },
      },
    },
  };
}
function transportEnv(env: TestClaimEnv): TestClaimEnv {
  return { ...env, META_MODE: 'test', VONA_TEST_RUN_ID: runId };
}

test('exclusive central claim has canonical immutable UTC creation time and private modes', async () => {
  const f = fixture();
  try {
    const { claimPath, manifest } = await createTestClaim(f.projectPath, runId, 'unit', owner);
    assert.equal(claimPath, path.join(f.projectPath, '.vona-test-claim', `${runId}.json`));
    assert.equal(manifest.createdAt, '2026-10-13T01:02:03.000Z');
    assert.ok(JSON.parse('{"createdAt":"2026-10-13T01:02:03.000Z"}').createdAt instanceof Date);
    if (process.platform === 'win32') {
      assert.equal(await assertTestClaimPrivateDirectory(path.dirname(claimPath), false), true);
      assert.equal(typeof (await readTestClaimFile(claimPath)), 'string');
    } else {
      assert.equal(lstatSync(claimPath).mode & 0o777, 0o600);
      assert.equal(lstatSync(path.dirname(claimPath)).mode & 0o777, 0o700);
    }
    await assert.rejects(createTestClaim(f.projectPath, runId, 'unit', owner), { code: 'EEXIST' });
    const contractClaim = await createTestClaim(
      f.projectPath,
      '20261013010203-deadbeef',
      'contract',
      owner,
    );
    assert.equal((await loadTestClaim(contractClaim.claimPath)).kind, 'contract');
    assert.deepEqual(
      manifest.locals.map(item => item.kind),
      ['generated', 'data'],
    );
    assert.deepEqual(await loadTestClaim(claimPath), manifest);
    for (const id of [
      '20260230010203-a1b2c3d4',
      '20261013240203-a1b2c3d4',
      '20261013010203-A1B2C3D4',
    ])
      assert.throws(() => getTestClaimCreatedAt(id));
  } finally {
    f.dispose();
  }
});

test('claim creation rejects symlink paths and permissive shared directories', async () => {
  const f = fixture();
  try {
    const directory = getTestClaimPaths(f.projectPath, runId).claimDirectory;
    mkdirSync(path.join(f.root, 'outside'));
    symlinkSync(
      path.join(f.root, 'outside'),
      directory,
      process.platform === 'win32' ? 'junction' : 'dir',
    );
    await assert.rejects(createTestClaim(f.projectPath, runId, 'unit', owner), /Unsafe/);
    rmSync(directory, { recursive: true, force: true });
    mkdirSync(directory, { mode: 0o755 });
    setUnsafePermissions(directory, true);
    await assert.rejects(createTestClaim(f.projectPath, runId, 'unit', owner), /Unsafe/);
    rmSync(directory, { recursive: true, force: true });
    const { claimPath } = await createTestClaim(f.projectPath, runId, 'unit', owner);
    setUnsafePermissions(claimPath);
    await assert.rejects(loadTestClaim(claimPath), /Unsafe/);
  } finally {
    f.dispose();
  }
});

test('manifest validation rejects filename drift, secret snapshots and arbitrary resources', async () => {
  const f = fixture();
  try {
    const { manifest, claimPath } = await createTestClaim(f.projectPath, runId, 'unit', owner);
    assert.throws(() => validateTestClaim(manifest, `${claimPath}.other`));
    assert.throws(() => validateTestClaim({ ...manifest, kind: 'unknown' }));
    assert.throws(() => validateTestClaim({ ...manifest, password: 'secret' }));
    assert.throws(() => validateTestClaim({ ...manifest, createdAt: '2026-10-14T01:02:03.000Z' }));
    assert.throws(() =>
      validateTestClaim({
        ...manifest,
        locals: [{ ...manifest.locals[0], path: f.root }, manifest.locals[1]],
      }),
    );
    assert.throws(() =>
      validateTestClaim({
        ...manifest,
        processes: [{ id: 'x', role: 'browser', stage: 'registered', pid: 1, pgid: 1 }],
      }),
    );
    assert.throws(() =>
      validateTestClaim({
        ...manifest,
        processes: [{ id: 'x', role: 'browser', stage: 'pending', profilePath: f.root }],
      }),
    );
    const inventory = buildTestClaimResourceInventory(appFixture(f.projectPath));
    manifest.databases = inventory.databases.map(item => ({ ...item, creations: [] }));
    manifest.redis = inventory.redis;
    assert.throws(() =>
      validateTestClaim({ ...manifest, redis: [{ ...manifest.redis[0], prefix: 'cache_' }] }),
    );
    assert.throws(() =>
      validateTestClaim({
        ...manifest,
        databases: [
          { ...manifest.databases[0], creations: [{ name: 'development', stage: 'intent' }] },
        ],
      }),
    );
  } finally {
    f.dispose();
  }
});

test('normalization whitelists endpoint identity and exact physical Redis prefixes', () => {
  const app = appFixture('/project/vona');
  const inventory = buildTestClaimResourceInventory(app);
  assert.equal(inventory.databases.length, 2);
  assert.equal(inventory.databases[1].scope, 'isolate-isolated');
  assert.equal(inventory.redis.length, 4);
  assert.equal(
    inventory.redis.find(item => item.clientName === 'queue')!.prefix,
    `bull_${app.name}_local:queue:`,
  );
  assert.equal(
    inventory.redis.find(item => item.clientName === 'redlockOther')!.prefix,
    `redlock_${app.name}_local:`,
  );
  assert.equal(
    inventory.redis.find(item => item.clientName === 'redlockOther')!.endpoint.port,
    6380,
  );
  assert.equal(JSON.stringify(inventory).includes('SECRET'), false);
  assert.equal(JSON.stringify(inventory).includes('password'), false);
  const options = mergeTestClaimRedisOptions(
    { host: 'base', port: 6379 },
    { host: undefined, port: 6380 },
  );
  assert.deepEqual(normalizeTestClaimRedisEndpoint(options), {
    transport: 'tcp',
    host: 'base',
    port: 6380,
    tls: false,
    db: 0,
  });
  const socketPath = path.resolve('/run/redis.sock');
  assert.deepEqual(normalizeTestClaimRedisEndpoint({ path: socketPath, db: 2 }), {
    transport: 'socket',
    socketPath,
    db: 2,
    tls: false,
  });
  assert.throws(() => normalizeTestClaimRedisEndpoint({ path: 'relative/redis.sock' }), /socket/);
  if (process.platform === 'win32') {
    assert.throws(() => normalizeTestClaimRedisEndpoint({ path: '/run/redis.sock' }), /socket/);
  }
});

test('normalization rejects unresolved or custom targets and captures pg socket port', () => {
  assert.throws(
    () =>
      normalizeTestClaimDatabaseEndpoint(
        { client: 'pg', connection: { database: 'postgres' } },
        '/vona',
        runId,
      ),
    /explicit/,
  );
  const socketPath = path.resolve('/run/postgresql');
  const socketEndpoint = {
    dialect: 'pg',
    transport: 'socket',
    socketPath,
    port: 5433,
    tls: false,
    adminDatabase: 'postgres',
  };
  assert.deepEqual(
    normalizeTestClaimDatabaseEndpoint(
      { client: 'pg', connection: { socketPath, port: 5433 } },
      '/vona',
      runId,
    ),
    socketEndpoint,
  );
  const unixHost = { client: 'pg', connection: { host: '/run/postgresql', port: 5433 } };
  if (process.platform === 'win32') {
    assert.throws(() => normalizeTestClaimDatabaseEndpoint(unixHost, '/vona', runId), /socket/);
  } else {
    assert.deepEqual(normalizeTestClaimDatabaseEndpoint(unixHost, '/vona', runId), socketEndpoint);
  }
  for (const connection of [{ socketPath }, { host: '/run/postgresql' }]) {
    assert.throws(() =>
      normalizeTestClaimDatabaseEndpoint({ client: 'pg', connection }, '/vona', runId),
    );
  }
  assert.throws(() =>
    normalizeTestClaimDatabaseEndpoint(
      { client: 'pg', connection: { socketPath: 'relative/postgresql', port: 5433 } },
      '/vona',
      runId,
    ),
  );
  for (const extra of [{ connectionString: 'postgres://secret' }, { stream: () => {} }]) {
    assert.throws(() =>
      normalizeTestClaimDatabaseEndpoint(
        { client: 'pg', connection: { host: 'localhost', port: 5432, ...extra } },
        '/vona',
        runId,
      ),
    );
  }
  for (const options of [
    { Connector: class {} },
    { nodes: [{}] },
    { host: 'redis://password@host' },
    { db: -1 },
    { port: 0 },
  ])
    assert.throws(() => normalizeTestClaimRedisEndpoint(options));
});

test('broker serializes simultaneous updates and acknowledges durable intent before allocation', async () => {
  const f = fixture();
  let broker: Awaited<ReturnType<typeof startTestClaimBroker>> | undefined;
  try {
    const { claimPath } = await createTestClaim(f.projectPath, runId, 'unit', owner);
    broker = await startTestClaimBroker(claimPath);
    const env = transportEnv(broker.env);
    const inventory = buildTestClaimResourceInventory(appFixture(f.projectPath));
    await sendTestClaimEvent(env, { type: 'inventory', ...inventory });
    const db = inventory.databases[0];
    await Promise.all(
      Array.from({ length: 15 }, (_, i) =>
        sendTestClaimEvent(env, {
          type: 'database',
          database: db,
          name: `${db.prefix}20261013-0102${String(i).padStart(2, '0')}`,
          stage: 'intent',
        }),
      ),
    );
    const manifest = await loadTestClaim(claimPath);
    assert.equal(manifest.databases[0].creations.length, 15);
    assert.equal(readFileSync(claimPath, 'utf8').includes(broker.env.VONA_TEST_CLAIM_TOKEN), false);
    assert.equal(readFileSync(claimPath, 'utf8').includes('SECRET'), false);
    await assert.rejects(
      sendTestClaimEvent(
        { ...env, VONA_TEST_CLAIM_TOKEN: '0'.repeat(64) },
        { type: 'status', status: 'failed' },
      ),
      /registration failed/,
    );
    await assert.rejects(
      sendTestClaimEvent(env, {
        type: 'database',
        database: db,
        name: 'development',
        stage: 'intent',
      }),
    );
    assert.equal((await loadTestClaim(claimPath)).databases[0].creations.length, 15);
  } finally {
    await broker?.close();
    f.dispose();
  }
});

test('an abandoned event body does not write or block subsequent broker updates', async () => {
  const f = fixture();
  let broker: Awaited<ReturnType<typeof startTestClaimBroker>> | undefined;
  try {
    const { claimPath, manifest } = await createTestClaim(f.projectPath, runId, 'unit', owner);
    broker = await startTestClaimBroker(claimPath);
    const env = transportEnv(broker.env);
    const body = JSON.stringify({ type: 'status', status: 'failed' });
    const { promise: disconnected, resolve, reject } = Promise.withResolvers<void>();
    const req = request(env.VONA_TEST_CLAIM_URL!, {
      method: 'POST',
      headers: {
        'authorization': `Bearer ${env.VONA_TEST_CLAIM_TOKEN}`,
        'content-length': Buffer.byteLength(body) + 1,
        'expect': '100-continue',
      },
      signal: AbortSignal.timeout(10000),
    });
    req.once('error', reject);
    req.once('continue', () => {
      // The delivered bytes parse, but the client closes before the HTTP body is complete.
      req.write(body, error => {
        if (error) return reject(error);
        req.off('error', reject);
        req.once('error', () => {});
        req.once('close', resolve);
        req.destroy();
      });
    });
    req.flushHeaders();
    await disconnected;
    await sendTestClaimEvent(env, { type: 'local', kind: 'data', stage: 'owned' });
    const owned = await loadTestClaim(claimPath);
    assert.equal(owned.status, manifest.status);
    assert.equal(owned.locals.find(item => item.kind === 'data')?.stage, 'owned');
  } finally {
    await broker?.close();
    f.dispose();
  }
});

test('broker close drains accepted updates and rejects new updates', async () => {
  const f = fixture();
  let broker: Awaited<ReturnType<typeof startTestClaimBroker>> | undefined;
  try {
    const { claimPath } = await createTestClaim(f.projectPath, runId, 'unit', owner);
    broker = await startTestClaimBroker(claimPath);
    const accepted = broker.update({ type: 'status', status: 'running' });
    const closed = broker.close();
    const rejected = broker.update({ type: 'status', status: 'failed' });
    broker = undefined;
    await Promise.all([closed, assert.rejects(rejected, /broker is closed/)]);
    assert.equal((await loadTestClaim(claimPath)).status, 'running');
    await accepted;
  } finally {
    await broker?.close();
    f.dispose();
  }
});

test('broker reports safe failure phases without acknowledging invalid or unreadable claims', async () => {
  const f = fixture();
  let broker: Awaited<ReturnType<typeof startTestClaimBroker>> | undefined;
  try {
    const { claimPath } = await createTestClaim(f.projectPath, runId, 'unit', owner);
    broker = await startTestClaimBroker(claimPath);
    const env = transportEnv(broker.env);
    const before = await readTestClaimFile(claimPath);
    await assert.rejects(
      sendTestClaimEvent(env, { type: 'status', status: 'SECRET_INVALID_STATUS' as any }),
      { message: 'Managed test allocation registration failed (HTTP 409, validate)' },
    );
    assert.equal(await readTestClaimFile(claimPath), before);
    await assert.rejects(
      sendTestClaimEvent(
        { ...env, VONA_TEST_CLAIM_TOKEN: '0'.repeat(64) },
        { type: 'status', status: 'running' },
      ),
      { message: 'Managed test allocation registration failed (HTTP 403)' },
    );
    rmSync(claimPath);
    await assert.rejects(sendTestClaimEvent(env, { type: 'status', status: 'running' }), {
      message:
        /^Managed test allocation registration failed \(HTTP 409, read, ENOENT(?:, native [23])?\)$/,
    });
  } finally {
    await broker?.close();
    f.dispose();
  }
});

test(
  'registration uses fresh connections after a blocked startup without replaying events',
  { timeout: 45000 },
  async () => {
    const requests: {
      connection: string | undefined;
      authorization: string | undefined;
      event: unknown;
      socket: Socket;
    }[] = [];
    const server = createServer(async (req, res) => {
      let body = '';
      for await (const chunk of req) body += chunk.toString();
      requests.push({
        connection: req.headers.connection,
        authorization: req.headers.authorization,
        event: JSON.parse(body),
        socket: req.socket,
      });
      res.writeHead(204).end();
    });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    let child: ReturnType<typeof spawn> | undefined;
    let exited: Promise<number | null> | undefined;
    let spawnError: Error | undefined;
    try {
      const address = server.address();
      assert.ok(address && typeof address !== 'string');
      const env = transportEnv({
        VONA_TEST_CLAIM_URL: `http://127.0.0.1:${address.port}/event`,
        VONA_TEST_CLAIM_TOKEN: 'a'.repeat(64),
      });
      const events = [
        { type: 'status', status: 'running' },
        { type: 'status', status: 'failed' },
      ];
      const script = `
      import { setImmediate } from 'node:timers/promises';
      import { sendTestClaimEvent } from ${JSON.stringify(new URL('./testClaim.ts', import.meta.url).href)};
      const [env, events] = JSON.parse(process.argv[1]);
      await sendTestClaimEvent(env, events[0]);
      await setImmediate();
      // Let the parent broker expire an idle connection while startup blocks this event loop.
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 6500);
      await sendTestClaimEvent(env, events[1]);
    `;
      child = spawn(
        process.execPath,
        ['--input-type=module', '-e', script, JSON.stringify([env, events])],
        {
          stdio: 'ignore',
          windowsHide: true,
          timeout: 30000,
          killSignal: 'SIGKILL',
        },
      );
      child.once('error', error => {
        spawnError = error;
      });
      exited = new Promise(resolve => child!.once('close', code => resolve(code)));
      assert.equal(await exited, 0, 'claim client child failed');
      assert.equal(spawnError, undefined);
      assert.deepEqual(
        requests.map(request => request.event),
        events,
      );
      assert.deepEqual(
        requests.map(request => request.connection),
        ['close', 'close'],
      );
      assert.ok(
        requests.every(request => request.authorization === `Bearer ${env.VONA_TEST_CLAIM_TOKEN}`),
      );
      assert.notEqual(requests[0].socket, requests[1].socket);
    } finally {
      if (child && child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
      await exited;
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) =>
        server.close(error => (error ? reject(error) : resolve())),
      );
    }
  },
);

test('registration waits beyond ten seconds for acknowledgement without replaying the event', async () => {
  const received = Promise.withResolvers<() => void>();
  let requests = 0;
  const server = createServer((req, res) => {
    requests++;
    req.resume();
    req.on('end', () => received.resolve(() => res.writeHead(204).end()));
  });
  let registration: Promise<void> | undefined;
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const env = transportEnv({
      VONA_TEST_CLAIM_URL: `http://127.0.0.1:${address.port}/event`,
      VONA_TEST_CLAIM_TOKEN: 'a'.repeat(64),
    });
    let settled = false;
    registration = sendTestClaimEvent(env, { type: 'status', status: 'running' });
    void registration.then(
      () => {
        settled = true;
      },
      () => {
        settled = true;
      },
    );
    const acknowledge = await received.promise;
    await new Promise(resolve => setTimeout(resolve, 11000));
    assert.equal(settled, false);
    assert.equal(requests, 1);
    acknowledge();
    await registration;
    assert.equal(requests, 1);
  } finally {
    server.closeAllConnections();
    await registration?.catch(() => {});
    await new Promise<void>((resolve, reject) =>
      server.close(error => (error ? reject(error) : resolve())),
    );
  }
});

test(
  'registration has a finite acknowledgement deadline and fails closed without replay',
  { concurrency: false },
  async t => {
    const controller = new AbortController();
    const timeout = AbortSignal.timeout.bind(AbortSignal);
    let requests = 0;
    const server = createServer(req => {
      requests++;
      req.resume();
      req.on('end', () => {
        timeout(20).addEventListener('abort', () => controller.abort(), { once: true });
      });
    });
    const deadlines: number[] = [];
    let registration: Promise<void> | undefined;
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const mock = t.mock.method(AbortSignal, 'timeout', (milliseconds: number) => {
      deadlines.push(milliseconds);
      return controller.signal;
    });
    try {
      const address = server.address();
      assert.ok(address && typeof address !== 'string');
      const env = transportEnv({
        VONA_TEST_CLAIM_URL: `http://127.0.0.1:${address.port}/event`,
        VONA_TEST_CLAIM_TOKEN: 'a'.repeat(64),
      });
      registration = sendTestClaimEvent(env, { type: 'status', status: 'running' });
      await assert.rejects(registration, {
        message: 'Managed test allocation registration failed (transport)',
      });
      assert.deepEqual(deadlines, [120000]);
      assert.equal(requests, 1);
    } finally {
      mock.mock.restore();
      server.closeAllConnections();
      await registration?.catch(() => {});
      await new Promise<void>((resolve, reject) =>
        server.close(error => (error ? reject(error) : resolve())),
      );
    }
  },
);

test('registration diagnostics accept only categorical headers and never response bodies', async () => {
  let headers: Record<string, string> = {
    'x-vona-claim-phase': 'write',
    'x-vona-claim-code': 'EBUSY',
    'x-vona-claim-native-code': '32',
  };
  const server = createServer((req, res) => {
    req.resume();
    res.writeHead(409, headers).end('SECRET_RESPONSE_BODY');
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const env = transportEnv({
      VONA_TEST_CLAIM_URL: `http://127.0.0.1:${address.port}/event`,
      VONA_TEST_CLAIM_TOKEN: 'a'.repeat(64),
    });
    await assert.rejects(sendTestClaimEvent(env, { type: 'status', status: 'running' }), {
      message: 'Managed test allocation registration failed (HTTP 409, write, EBUSY, native 32)',
    });
    headers = {
      'x-vona-claim-phase': 'SECRET_PATH',
      'x-vona-claim-code': 'SECRET_TOKEN',
      'x-vona-claim-native-code': '999999',
    };
    await assert.rejects(sendTestClaimEvent(env, { type: 'status', status: 'running' }), {
      message: 'Managed test allocation registration failed (HTTP 409)',
    });
    await new Promise<void>((resolve, reject) =>
      server.close(error => (error ? reject(error) : resolve())),
    );
    await assert.rejects(sendTestClaimEvent(env, { type: 'status', status: 'running' }), {
      message: 'Managed test allocation registration failed (transport)',
    });
  } finally {
    if (server.listening) {
      await new Promise<void>((resolve, reject) =>
        server.close(error => (error ? reject(error) : resolve())),
      );
    }
  }
});

test('database confirmations cannot precede allocation intent', async () => {
  const f = fixture();
  let broker: Awaited<ReturnType<typeof startTestClaimBroker>> | undefined;
  try {
    const { claimPath } = await createTestClaim(f.projectPath, runId, 'unit', owner);
    broker = await startTestClaimBroker(claimPath);
    const inventory = buildTestClaimResourceInventory(appFixture(f.projectPath));
    await broker.update({ type: 'inventory', ...inventory });
    const db = inventory.databases[0];
    const name = `${db.prefix}20261013-010203`;
    await assert.rejects(
      broker.update({ type: 'database', database: db, name, stage: 'created' }),
      /write-ahead/,
    );
    await broker.update({ type: 'database', database: db, name, stage: 'intent' });
    await broker.update({ type: 'database', database: db, name, stage: 'created' });
    await assert.rejects(
      broker.update({ type: 'database', database: db, name, stage: 'intent' }),
      /regression/,
    );
  } finally {
    await broker?.close();
    f.dispose();
  }
});

test('cleanup editor persists partial progress but may not replace claim identity', async () => {
  const f = fixture();
  try {
    const { claimPath, manifest } = await createTestClaim(f.projectPath, runId, 'unit', owner);
    manifest.status = 'cleaning';
    manifest.cleanup.processes = true;
    manifest.locals[0].stage = 'released';
    await writeTestClaim(claimPath, manifest);
    assert.deepEqual(await loadTestClaim(claimPath), manifest);
    await assert.rejects(
      writeTestClaim(claimPath, { ...manifest, owner: { ...owner, pid: 1 } }),
      /immutable/,
    );
  } finally {
    f.dispose();
  }
});

test('v1 manifests round-trip legacy POSIX and Windows process records', async () => {
  const f = fixture();
  try {
    const { claimPath, manifest } = await createTestClaim(f.projectPath, runId, 'e2e', owner);
    const guardian = {
      id: 'windows-guardian',
      role: 'guardian',
      stage: 'pending' as const,
      containment: 'windows-job' as const,
      jobId: '12345678-1234-1234-1234-123456789abc',
    };
    const drained = {
      ...guardian,
      id: 'drained-guardian',
      jobId: '12345678-1234-1234-1234-123456789abd',
      stage: 'drained' as const,
      pid: 42,
      startTime: '133000000000000000',
      host: hostname(),
    };
    const browser = {
      id: 'browser',
      role: 'browser',
      stage: 'registered' as const,
      pid: 123,
      pgid: 123,
      startTime: 'posix-start',
      host: hostname(),
      profilePath: path.join(getTestClaimPaths(f.projectPath, runId).dataRoot, 'tmp', 'profile'),
    };
    manifest.processes = [guardian, drained, browser];
    await writeTestClaim(claimPath, manifest);
    assert.equal(manifest.version, 1);
    assert.deepEqual(await loadTestClaim(claimPath), manifest);
    for (const invalid of [
      { ...guardian, pgid: 42 },
      { ...guardian, containment: undefined },
      { ...guardian, role: 'browser' },
      { ...guardian, jobId: 'not-a-job' },
      { ...drained, startTime: 'posix-start' },
      { ...drained, host: undefined },
      { ...browser, pgid: undefined },
    ]) {
      assert.throws(() => validateTestClaim({ ...manifest, processes: [invalid] }, claimPath));
    }
  } finally {
    f.dispose();
  }
});

test('broker rejects retired containment routes and process events', async () => {
  const f = fixture();
  let broker: Awaited<ReturnType<typeof startTestClaimBroker>> | undefined;
  try {
    const { claimPath, manifest } = await createTestClaim(f.projectPath, runId, 'e2e', owner);
    broker = await startTestClaimBroker(claimPath);
    const url = broker.env.VONA_TEST_CLAIM_URL;
    const post = (endpoint: URL, body: unknown) =>
      fetch(endpoint, {
        method: 'POST',
        headers: {
          'authorization': `Bearer ${broker!.env.VONA_TEST_CLAIM_TOKEN}`,
          'connection': 'close',
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    const containment = await post(new URL('/containment', url), {
      runId,
      guardianId: 'guardian',
      process: owner,
    });
    assert.equal(containment.status, 403);
    const processEvent = await post(new URL(url), {
      type: 'process',
      process: { id: 'guardian', role: 'guardian', stage: 'pending' },
    });
    await processEvent.body?.cancel();
    assert.equal(processEvent.status, 409);
    assert.equal(processEvent.headers.get('x-vona-claim-phase'), 'validate');
    assert.deepEqual(await loadTestClaim(claimPath), manifest);
  } finally {
    await broker?.close();
    f.dispose();
  }
});

test('manual isolation remains transport-free, partial and non-test transport fail closed', async () => {
  assert.equal(hasTestClaimTransport({}), false);
  await sendTestClaimEvent({}, { type: 'status', status: 'running' });
  assert.throws(
    () => hasTestClaimTransport({ VONA_TEST_CLAIM_TOKEN: '0'.repeat(64) }),
    /Incomplete/,
  );
  assert.throws(
    () =>
      hasTestClaimTransport({
        VONA_TEST_CLAIM_URL: 'http://127.0.0.1:1/event',
        VONA_TEST_CLAIM_TOKEN: '0'.repeat(64),
      }),
    /identity/,
  );
  assert.throws(
    () =>
      hasTestClaimTransport({
        ...transportEnv({
          VONA_TEST_CLAIM_URL: 'http://remote:1/event',
          VONA_TEST_CLAIM_TOKEN: '0'.repeat(64),
        }),
      }),
    /Invalid/,
  );
  await assert.rejects(
    sendTestClaimEvent(
      transportEnv({
        VONA_TEST_CLAIM_URL: 'http://127.0.0.1:1/event',
        VONA_TEST_CLAIM_TOKEN: '0'.repeat(64),
      }),
      { type: 'status', status: 'running' },
    ),
    /registration failed/,
  );
});

test(
  'managed resource gates reject drift and allocation before broker acknowledgement',
  { concurrency: false },
  async () => {
    const f = fixture();
    const old = {
      META_MODE: process.env.META_MODE,
      VONA_TEST_RUN_ID: process.env.VONA_TEST_RUN_ID,
      VONA_TEST_CLAIM_URL: process.env.VONA_TEST_CLAIM_URL,
      VONA_TEST_CLAIM_TOKEN: process.env.VONA_TEST_CLAIM_TOKEN,
    };
    let broker: Awaited<ReturnType<typeof startTestClaimBroker>> | undefined;
    try {
      const { claimPath } = await createTestClaim(f.projectPath, runId, 'unit', owner);
      broker = await startTestClaimBroker(claimPath);
      Object.assign(process.env, transportEnv(broker.env));
      const app = appFixture(f.projectPath);
      const client = app.config.database.clients.pg;
      assert.throws(() => assertTestClaimDatabaseClient(app, 'pg', client), /Unregistered/);
      await registerTestClaimResourceInventory(app);
      assertTestClaimDatabaseClient(app, 'pg', client);
      assert.throws(() => assertTestClaimDatabaseClient(app, 'dynamic_admin', client), /endpoint/);
      assert.throws(
        () =>
          assertTestClaimDatabaseClient(app, 'pg', {
            ...client,
            connection: { ...client.connection, port: 5433 },
          }),
        /Unregistered/,
      );
      const plan = buildTestClaimResourceInventory(app).databases[0];
      const name = `${plan.prefix}20261013-010203`;
      const allocatedClient = { ...client, connection: { ...client.connection, database: name } };
      const aliases = ['dynamic_123', 'index-recovery-test'];
      assert.throws(() => assertTestClaimDatabaseClient(app, 'pg', allocatedClient), /allocation/);
      for (const alias of aliases) {
        assert.throws(
          () => assertTestClaimDatabaseClient(app, alias, allocatedClient),
          /allocation/,
        );
      }
      await registerTestClaimDatabaseCreation(app, client, name, 'intent');
      assertTestClaimDatabaseClient(app, 'pg', allocatedClient);
      for (const alias of aliases) assertTestClaimDatabaseClient(app, alias, allocatedClient);
      assert.equal((await loadTestClaim(claimPath)).databases[0].creations[0].stage, 'intent');
      await registerTestClaimDatabaseCreation(app, client, name, 'created');
      for (const alias of aliases) {
        assertTestClaimDatabaseClient(app, alias, allocatedClient);
        assert.throws(
          () =>
            assertTestClaimDatabaseClient(app, alias, {
              ...allocatedClient,
              connection: { ...allocatedClient.connection, port: 5433 },
            }),
          /endpoint/,
        );
        assert.throws(
          () =>
            assertTestClaimDatabaseClient(app, alias, {
              ...allocatedClient,
              connection: {
                ...allocatedClient.connection,
                database: `${plan.prefix}20261013-010205`,
              },
            }),
          /allocation/,
        );
      }
      const isolatePlan = buildTestClaimResourceInventory(app).databases[1];
      const isolateName = `${isolatePlan.prefix}20261013-010203`;
      await registerTestClaimDatabaseCreation(app, client, isolateName, 'intent');
      assertTestClaimDatabaseClient(app, 'dynamic_isolated', {
        ...client,
        connection: { ...client.connection, database: isolateName },
      });
      assert.ok((await loadTestClaim(claimPath)).databases.every(item => item.clientName === 'pg'));
      const sqliteApp = appFixture(f.projectPath);
      const sqliteClient = { client: 'better-sqlite3', connection: { filename: '' } };
      sqliteApp.config.database = {
        ...sqliteApp.config.database,
        defaultClient: 'sqlite3',
        clients: { sqlite3: sqliteClient } as any,
      };
      sqliteApp.config.instance.instances = {} as any;
      await registerTestClaimResourceInventory(sqliteApp);
      const sqlitePlan = buildTestClaimResourceInventory(sqliteApp).databases[0];
      const copyName = `${sqlitePlan.prefix}20261013-010206`;
      const copyClient = {
        ...sqliteClient,
        connection: {
          filename: path.join(getTestClaimPaths(f.projectPath, runId).sqliteRoot, `${copyName}.db`),
        },
      };
      assert.throws(
        () => assertTestClaimDatabaseClient(sqliteApp, 'index-recovery-copy', copyClient),
        /allocation/,
      );
      await registerTestClaimDatabaseCreation(sqliteApp, sqliteClient, copyName, 'intent');
      assertTestClaimDatabaseClient(sqliteApp, 'index-recovery-copy', copyClient);
      assert.throws(
        () =>
          assertTestClaimDatabaseClient(sqliteApp, 'index-recovery-copy', {
            ...copyClient,
            connection: { filename: `${copyName}.db` },
          }),
        /allocation/,
      );
      assert.throws(
        () => assertTestClaimDatabaseClient(sqliteApp, 'dynamic_admin', sqliteClient),
        /endpoint/,
      );
      await registerTestClaimDatabaseCreation(sqliteApp, sqliteClient, copyName, 'created');
      const manifest = await loadTestClaim(claimPath);
      assert.equal(
        manifest.databases.find(item => item.clientName === 'sqlite3')!.creations[0].stage,
        'created',
      );
      const redis = { host: '127.0.0.1', port: 6379, db: 2, keyPrefix: `cache_${app.name}_local:` };
      assertTestClaimRedisClient(app, 'cache', redis);
      assert.throws(
        () => assertTestClaimRedisClient(app, 'cache', { ...redis, db: 0 }),
        /Unregistered/,
      );
      assert.throws(
        () => assertTestClaimRedisClient(app, 'cache', { ...redis, keyPrefix: 'cache_' }),
        /prefix/,
      );
      await broker.close();
      broker = undefined;
      await assert.rejects(
        registerTestClaimDatabaseCreation(app, client, `${plan.prefix}20261013-010204`, 'intent'),
        /registration failed/,
      );
      assert.throws(
        () =>
          assertTestClaimDatabaseClient(app, 'dynamic_rejected', {
            ...client,
            connection: { ...client.connection, database: `${plan.prefix}20261013-010204` },
          }),
        /allocation/,
      );
    } finally {
      for (const [key, value] of Object.entries(old)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      await broker?.close();
      f.dispose();
    }
  },
);
