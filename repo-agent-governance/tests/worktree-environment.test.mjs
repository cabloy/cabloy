import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { runLocalPorts } from '../tools/worktree-environment/local-ports.mjs';

const helper = fileURLToPath(
  new URL('../tools/worktree-environment/local-ports.mjs', import.meta.url),
);
const vona = 'vona/env/.env.local';
const zova = 'zova/env/.env.local';
const secret = 'synthetic-sensitive-value-never-print';

function fixture(t, { edition = 'BASIC', back, front } = {}) {
  const temp = fs.mkdtempSync(join(tmpdir(), 'cabloy-worktree-ports-test-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const root = join(temp, 'checkout with spaces');
  const localTemp = join(temp, 'temp');
  fs.mkdirSync(root);
  fs.mkdirSync(localTemp);
  const git = (...args) => execFileSync('git', args, { cwd: root, stdio: 'pipe' });
  const put = (path, input) => fs.writeFileSync(join(root, path), input);
  const read = path => fs.readFileSync(join(root, path), 'utf8');
  for (const target of [vona, zova]) fs.mkdirSync(join(root, dirname(target)), { recursive: true });
  git('init', '-q');
  put(`__CABLOY_${edition}__`, '');
  put('.gitignore', 'vona/env/.env.local\nzova/env/.env.local\n');
  if (back !== undefined) put(vona, back);
  if (front !== undefined) put(zova, front);
  function call(args, { cwd = root, failure } = {}) {
    const result = spawnSync(process.execPath, [helper, ...args], {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, TMPDIR: localTemp, TEMP: localTemp, TMP: localTemp },
    });
    assert.doesNotMatch(result.stdout + result.stderr, new RegExp(secret));
    if (failure) {
      assert.equal(result.status, 1);
      assert.equal(result.stdout, '');
      const error = JSON.parse(result.stderr);
      assert.equal(error.code, failure);
      return error;
    }
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, '');
    return JSON.parse(result.stdout);
  }
  return { root, git, put, read, call, localTemp, exists: path => fs.existsSync(join(root, path)) };
}

function apply(proposal) {
  return ['apply', proposal.token, ...proposal.ports.map(String)];
}

function addWorktree({ git, root }) {
  const linked = join(dirname(root), 'linked worktree');
  git('add', '.gitignore', '__CABLOY_BASIC__');
  git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.invalid',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-qm',
    'Fixture',
  );
  git('worktree', 'add', '--detach', '-q', linked, 'HEAD');
  return linked;
}

test('preview and next are read-only; apply preserves bytes outside the four managed values and can run again', t => {
  const back = `﻿# 注释\r\nAPP_NAME = original\r\nexport SERVER_LISTEN_PORT = "7200" # keep\r\nTOKEN=${secret}\r\n# SERVER_LISTEN_PORT=65001`;
  const front = `TOKEN='line\nDEV_SERVER_PORT=9999\n${secret}#here'\nDEV_SERVER_PORT: 9100\t# keep\nSTUFF=\`multiline\nAPI_BASE_URL=http://not-local\nname\`\nDEV_SERVER_HMR_PORT=\`24700\`\nAPI_BASE_URL='http://localhost:7200' # keep\n`;
  const env = fixture(t, { back, front });
  const first = env.call(['preview']);
  assert.deepEqual(first.startingPorts, [7200, 9100, 24700]);
  assert.deepEqual(first.sources, ['local-literal', 'local-literal', 'local-literal']);
  assert.deepEqual(first.ports, [7201, 9101, 24701]);
  const other = env.call(['next', first.token]);
  assert.deepEqual(other.ports, [7202, 9102, 24702]);
  assert.equal(other.batch, 1);
  env.call(apply(first), { failure: 'proposal-unavailable' });
  env.call(['apply', other.token, ...first.ports.map(String)], {
    failure: 'confirmation-mismatch',
  });
  assert.equal(env.read(vona), back);
  assert.equal(env.read(zova), front);
  assert.deepEqual(env.call(apply(other)).updated, [vona, zova]);
  assert.equal(env.read(vona), back.replace('"7200"', '"7202"'));
  assert.equal(
    env.read(zova),
    front
      .replace('9100\t', '9102\t')
      .replace('`24700`', '`24702`')
      .replace('localhost:7200', 'localhost:7202'),
  );
  env.call(apply(other), { failure: 'proposal-unavailable' });
  assert.deepEqual(env.call(['preview']).ports, [7203, 9103, 24703]);
});

test('absent and missing keys use explicit fallback ports or labeled defaults', t => {
  const env = fixture(t, {
    edition: 'START',
    back: `APP_NAME=${secret}\r\nSERVER_LISTEN_PORT=7200`,
  });
  const defaults = env.call(['preview']);
  assert.deepEqual(defaults.startingPorts, [7200, 9000, 24679]);
  assert.deepEqual(defaults.sources, ['local-literal', 'default', 'default']);
  const proposal = env.call(['preview', '--current', '7190', '9100', '24700']);
  assert.equal(proposal.edition, 'Cabloy Start');
  assert.deepEqual(proposal.startingPorts, [7200, 9100, 24700]);
  assert.deepEqual(proposal.sources, ['local-literal', 'user-supplied', 'user-supplied']);
  assert.equal(env.exists(zova), false);
  env.call(apply(proposal));
  assert.equal(env.read(vona), `APP_NAME=${secret}\r\nSERVER_LISTEN_PORT=7201`);
  assert.equal(
    env.read(zova),
    'API_BASE_URL = http://localhost:7201\nDEV_SERVER_PORT = 9101\nDEV_SERVER_HMR_PORT = 24701\n',
  );
  if (process.platform !== 'win32')
    assert.equal(fs.statSync(join(env.root, zova)).mode & 0o777, 0o600);
});

test('append a missing key without changing the existing CRLF content', t => {
  const front = `PASSWORD=\`multiline\r\nAPI_BASE_URL=http://elsewhere\r\n${secret}\`\r\nDEV_SERVER_PORT = 9000\r\nDEV_SERVER_HMR_PORT = 24679`;
  const env = fixture(t, { front });
  const proposal = env.call(['preview']);
  env.call(apply(proposal));
  assert.equal(env.read(vona), 'SERVER_LISTEN_PORT = 7103\n');
  assert.equal(
    env.read(zova),
    `${front.replace('9000', '9001').replace('24679', '24680')}\r\nAPI_BASE_URL = http://localhost:7103\r\n`,
  );
});

test('invalid managed values and ambiguous syntax stop with allowlisted diagnostics only', async t => {
  for (const [front, failure, key] of [
    [
      'DEV_SERVER_PORT=9000\nexport DEV_SERVER_PORT: 9001',
      'duplicate-managed-key',
      'DEV_SERVER_PORT',
    ],
    ['DEV_SERVER_HMR_PORT="$SECRET"', 'invalid-literal-port', 'DEV_SERVER_HMR_PORT'],
    [
      `API_BASE_URL=https://user:${secret}@remote.example:443`,
      'nonstandard-local-api-url',
      'API_BASE_URL',
    ],
    ['API_BASE_URL=http://localhost:70000', 'nonstandard-local-api-url', 'API_BASE_URL'],
    [`TOKEN="${secret}\nAPI_BASE_URL=http://localhost:7102`, 'unsupported-env-syntax'],
    [`TOKEN=\n  "${secret}\nDEV_SERVER_PORT=9100\n"`, 'unsupported-env-syntax'],
    [`TOKEN='${secret}\\'\nDEV_SERVER_PORT=9100\n'`, 'unsupported-env-syntax'],
    ['DEV_SERVER_HMR_PORT=65535', 'proposed-port-out-of-range'],
  ]) {
    await t.test(failure, child => {
      const env = fixture(child, { front });
      const error = env.call(['preview'], { failure });
      assert.equal(error.key, key);
      if (key) assert.equal(error.target, zova);
      assert.equal(env.read(zova), front);
      assert.equal(env.exists(vona), false);
    });
  }
});

test('changes to unrelated bytes or missing-file state invalidate the exact proposal', t => {
  const env = fixture(t, { front: `KEY=${secret}\n` });
  const first = env.call(['preview']);
  env.put(zova, `KEY=${secret}2\n`);
  assert.equal(env.call(apply(first), { failure: 'target-changed' }).target, zova);
  assert.equal(env.exists(vona), false);
  const second = env.call(['preview']);
  env.put(vona, '');
  assert.equal(env.call(['next', second.token], { failure: 'target-changed' }).target, vona);
  assert.equal(env.read(vona), '');
  assert.equal(env.read(zova), `KEY=${secret}2\n`);
});

test('registered linked candidates block only the overlapping primary batch; helper refuses linked checkouts', t => {
  const env = fixture(t);
  const linked = addWorktree(env);
  const first = env.call(['preview']);
  assert.deepEqual(first.overlap, [{ ordinal: 1, ports: [7103, 9001, 24680] }]);
  env.call(apply(first), { failure: 'linked-default-candidate-overlap' });
  const other = env.call(['next', first.token]);
  assert.deepEqual(other.ports, [7104, 9002, 24681]);
  assert.deepEqual(other.overlap, []);
  env.call(['preview'], { cwd: linked, failure: 'primary-checkout-required' });
  assert.equal(env.exists(vona), false);
  assert.equal(env.exists(zova), false);
});

test('check both targets for ignore rules before scanning and refuse tracked, negated, or linked paths', t => {
  const env = fixture(t, { back: `SERVER_LISTEN_PORT=${secret}`, front: `KEY=${secret}` });
  env.git('add', '-f', zova);
  assert.equal(env.call(['preview'], { failure: 'target-not-ignored' }).target, zova);
  env.git('rm', '--cached', '-f', zova);
  env.put('.gitignore', `*.local\n!${zova}\n`);
  assert.equal(env.call(['preview'], { failure: 'target-not-ignored' }).target, zova);
  env.put('.gitignore', '*.local\n');
  env.put(vona, 'SERVER_LISTEN_PORT=7102');
  fs.unlinkSync(join(env.root, zova));
  fs.linkSync(join(env.root, vona), join(env.root, zova));
  assert.equal(env.call(['preview'], { failure: 'unsafe-target' }).target, vona);
  fs.unlinkSync(join(env.root, zova));
  if (process.platform !== 'win32') {
    fs.symlinkSync(vona, join(env.root, zova));
    assert.equal(env.call(['preview'], { failure: 'unsafe-target' }).target, zova);
  }
});

test('second-write failure restores existing bytes and removes a newly created first target', async t => {
  for (const back of [undefined, `APP_NAME=${secret}\nSERVER_LISTEN_PORT=7102\n`]) {
    await t.test(back === undefined ? 'absent Vona target' : 'existing Vona target', child => {
      const front = `TOKEN=${secret}\nDEV_SERVER_PORT=9000`;
      const env = fixture(child, { back, front });
      // Keep the in-process fault injection on the same private proposal state as the CLI.
      const previous = process.env.TMPDIR;
      process.env.TMPDIR = env.localTemp;
      try {
        const proposal = runLocalPorts(['preview'], env.root);
        const write = fs.writeSync;
        let calls = 0;
        child.mock.method(fs, 'writeSync', (fd, bytes, offset, length, position) => {
          calls++;
          if (calls === 2) return write(fd, bytes, offset, Math.min(length, 4), position);
          if (calls === 3) throw new Error(secret);
          return write(fd, bytes, offset, length, position);
        });
        assert.throws(() => runLocalPorts(apply(proposal), env.root), {
          details: { code: 'write-failed', target: zova, key: undefined },
        });
        assert.equal(env.exists(vona), back !== undefined);
        if (back !== undefined) assert.equal(env.read(vona), back);
        assert.equal(env.read(zova), front);
      } finally {
        if (previous === undefined) delete process.env.TMPDIR;
        else process.env.TMPDIR = previous;
      }
    });
  }
});
