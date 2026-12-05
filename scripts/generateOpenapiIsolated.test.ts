import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { test } from 'node:test';

import type { IsolatedChild, IsolatedChildExit } from './isolatedTestChild.ts';

import {
  getOpenapiGeneratorCommand,
  getOpenapiSource,
  parseIsolatedOpenapiArgs,
  validateOpenapiSource,
} from './generateOpenapiIsolated.ts';
import { getIsolatedVonaCommand, ROOT_DIR, withIsolatedVona } from './runIsolatedTest.ts';

const testEnv: NodeJS.ProcessEnv = { NODE_ENV: 'test', META_MODE: 'test', META_FLAVOR: 'normal' };

test('contract strict mode is explicit and not forwarded to the generator', () => {
  const original = ['training-student', '--strict', '--nometadata'];
  const parsed = parseIsolatedOpenapiArgs(original);
  assert.deepEqual(parsed, { generatorArgs: ['training-student', '--nometadata'], strict: true });
  assert.deepEqual(original, ['training-student', '--strict', '--nometadata']);
  assert.ok(!getOpenapiGeneratorCommand(parsed.generatorArgs).args.includes('--strict'));
  assert.deepEqual(parseIsolatedOpenapiArgs(['training-student']), {
    generatorArgs: ['training-student'],
    strict: false,
  });
  for (const value of ['true', 'false', '']) {
    assert.throws(() => parseIsolatedOpenapiArgs([`--strict=${value}`]), /standalone flag/);
  }
  for (const flag of ['--skip-expired-claim-reaping', '--skip-expired-claim-reaping=true']) {
    assert.throws(
      () => parseIsolatedOpenapiArgs([flag]),
      /Replace --skip-expired-claim-reaping with --strict/,
    );
  }
});

test('builds the isolated Swagger source from the allocated port', () => {
  assert.equal(getOpenapiSource(7123), 'http://127.0.0.1:7123/swagger/json?version=V31');
});

test('forwards OpenAPI module arguments to the existing Zova generator', () => {
  assert.deepEqual(getOpenapiGeneratorCommand(['training-student', '--nometadata']), {
    command: process.execPath,
    args: [
      './zova/packages-cli/cli/src/bin/zova.ts',
      '--projectPath=zova',
      ':openapi:generate',
      'training-student',
      '--nometadata',
    ],
    cwd: ROOT_DIR,
  });
});

test('rejects project overrides before provisioning isolated resources', () => {
  for (const args of [['--projectPath=other'], ['--projectPath', 'other']]) {
    assert.throws(() => getOpenapiGeneratorCommand(args), /projectPath overrides are unsupported/);
  }
});

test('launches only a loopback single-worker test-mode Vona service', () => {
  const command = getIsolatedVonaCommand(7123, { ...testEnv, CUSTOM: 'keep' }, 'test-key');
  assert.equal(command.command, process.execPath);
  assert.deepEqual(command.args, [resolve(ROOT_DIR, 'scripts/startIsolatedVona.ts')]);
  assert.equal(command.cwd, resolve(ROOT_DIR, 'vona'));
  assert.deepEqual(command.env, {
    CUSTOM: 'keep',
    ...testEnv,
    VONA_TEST_READY_KEY: 'test-key',
    VONA_TEST_SERVER_ORIGIN: 'true',
    SERVER_SERVE_PROTOCOL: 'http',
    SERVER_SERVE_HOST: '127.0.0.1:7123',
  });
});

function lifecycleFixture(options: { readyFailure?: boolean; stopFailure?: boolean } = {}) {
  const events: string[] = [];
  let exited = false;
  let finish!: (result: IsolatedChildExit) => void;
  const closed = new Promise<IsolatedChildExit>(resolve => {
    finish = result => {
      exited = true;
      resolve(result);
    };
  });
  const result: IsolatedChildExit = { code: 0, signal: null };
  const server: IsolatedChild = {
    get exited() {
      return exited;
    },
    wait: () => closed,
    stop: async () => {
      events.push('stop');
      finish(result);
    },
  };
  return {
    events,
    finish,
    result,
    dependencies: {
      start: async () => {
        events.push('start');
        return server;
      },
      ready: async () => {
        events.push('ready');
        if (options.readyFailure) throw new Error('readiness failed');
      },
      requestStop: async () => {
        events.push('cooperative-stop');
        if (options.stopFailure) throw new Error('shutdown failed');
        finish(result);
      },
    },
  };
}

test('stops Vona after generation succeeds or fails and removes signal handlers', async () => {
  for (const fail of [false, true]) {
    const f = lifecycleFixture();
    const listeners = process.listenerCount('SIGINT');
    const run = withIsolatedVona(
      7123,
      testEnv,
      async () => {
        f.events.push('generate');
        if (fail) throw new Error('generator failed');
        return 'generated';
      },
      undefined,
      f.dependencies,
    );
    if (fail) await assert.rejects(run, /generator failed/);
    else assert.equal(await run, 'generated');
    assert.deepEqual(f.events, ['start', 'ready', 'generate', 'cooperative-stop']);
    assert.equal(process.listenerCount('SIGINT'), listeners);
  }
});

test('readiness failure stops Vona without invoking the generator', async () => {
  const f = lifecycleFixture({ readyFailure: true });
  await assert.rejects(
    withIsolatedVona(
      7123,
      testEnv,
      async () => {
        f.events.push('generate');
      },
      undefined,
      f.dependencies,
    ),
    /readiness failed/,
  );
  assert.deepEqual(f.events, ['start', 'ready', 'stop']);
});

test('preserves both generation and shutdown errors', async () => {
  const f = lifecycleFixture({ stopFailure: true });
  await assert.rejects(
    withIsolatedVona(
      7123,
      testEnv,
      async () => {
        throw new Error('generator failed');
      },
      undefined,
      f.dependencies,
    ),
    (error: unknown) => {
      assert.ok(error instanceof AggregateError);
      assert.deepEqual(
        error.errors.map(item => item.message),
        ['generator failed', 'shutdown failed'],
      );
      return true;
    },
  );
});

test('an interrupted run or an early server exit cannot succeed', async () => {
  for (const interrupt of [false, true]) {
    const f = lifecycleFixture();
    await assert.rejects(
      withIsolatedVona(
        7123,
        testEnv,
        async () => {
          if (interrupt) {
            process.emit('SIGINT');
          } else {
            f.finish(f.result);
            await Promise.resolve();
          }
        },
        undefined,
        f.dependencies,
      ),
      (error: unknown) => {
        if (interrupt) {
          assert.ok(error instanceof AggregateError);
          assert.match(error.errors[0].message, /interrupted/);
        } else {
          assert.match(String(error), /exited before shutdown/);
        }
        return true;
      },
    );
  }
});

test('preflight distinguishes HTTP, JSON and OpenAPI shape failures', async () => {
  let status = 200;
  let body = JSON.stringify({ openapi: '3.1.0', info: {}, paths: {} });
  const server = createServer((_req, res) => {
    res.writeHead(status, status === 302 ? { location: '/redirect-target' } : {});
    res.end(body);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const source = getOpenapiSource(address.port);
  try {
    await validateOpenapiSource(source);
    status = 302;
    await assert.rejects(validateOpenapiSource(source), /source request failed/);
    status = 503;
    await assert.rejects(validateOpenapiSource(source), /HTTP 503/);
    status = 200;
    body = 'not-json';
    await assert.rejects(validateOpenapiSource(source), /invalid JSON/);
    for (const value of [null, [], {}, { openapi: '3.1.0', paths: [] }]) {
      body = JSON.stringify(value);
      await assert.rejects(validateOpenapiSource(source), /invalid document/);
    }
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close(error => (error ? reject(error) : resolve())),
    );
  }
});
