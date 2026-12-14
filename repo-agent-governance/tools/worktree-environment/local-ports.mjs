import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const targets = [
  { path: 'vona/env/.env.local', keys: ['SERVER_LISTEN_PORT'] },
  { path: 'zova/env/.env.local', keys: ['API_BASE_URL', 'DEV_SERVER_PORT', 'DEV_SERVER_HMR_PORT'] },
];
const portKeys = ['SERVER_LISTEN_PORT', 'DEV_SERVER_PORT', 'DEV_SERVER_HMR_PORT'];
const defaults = [7102, 9000, 24679];
const maxBytes = 1024 * 1024;
const proposalTtl = 30 * 60 * 1000;
const noFollow = fs.constants.O_NOFOLLOW ?? 0;
const nonBlocking = fs.constants.O_NONBLOCK ?? 0;
const tokenPattern = /^[a-f0-9]{64}$/;

class SetupError extends Error {
  constructor(code, target, key) {
    super(code);
    this.details = { code, target, key };
  }
}

function fail(code, target, key) {
  throw new SetupError(code, target, key);
}

function stage(code, target, perform) {
  try {
    return perform();
  } catch (error) {
    if (error instanceof SetupError) throw error;
    fail(code, target);
  }
}

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

function git(cwd, args, input) {
  return spawnSync('git', args, {
    cwd,
    input,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'ignore'],
  });
}

function gitOutput(root, args) {
  const result = git(root, args);
  if (result.status !== 0) fail('git-validation-failed');
  return result.stdout;
}

function checkout(cwd) {
  return stage('checkout-validation-failed', undefined, () => {
    const root = fs.realpathSync(cwd);
    function gitPath(flag) {
      const path = gitOutput(root, ['rev-parse', '--path-format=absolute', flag]);
      return fs.realpathSync(path.replace(/\r?\n$/, ''));
    }
    if (gitPath('--show-toplevel') !== root) fail('run-from-checkout-root');
    const gitDir = gitPath('--git-dir');
    if (gitDir !== gitPath('--git-common-dir')) fail('primary-checkout-required');
    const paths = gitOutput(root, ['worktree', 'list', '--porcelain', '-z'])
      .split('\0')
      .filter(field => field.startsWith('worktree '))
      .map(field => field.slice('worktree '.length));
    if (!paths.length || fs.realpathSync(paths[0]) !== root) fail('unregistered-primary-checkout');
    const basic = fs.existsSync(join(root, '__CABLOY_BASIC__'));
    const start = fs.existsSync(join(root, '__CABLOY_START__'));
    if (basic === start) fail('edition-marker-required');
    const edition = basic ? 'Cabloy Basic' : 'Cabloy Start';
    return {
      root,
      edition,
      linkedCount: paths.length - 1,
      membership: hash(JSON.stringify([root, gitDir, edition, paths])),
    };
  });
}

function identity(info) {
  return [info.dev, info.ino].join(':');
}

function stamp(info) {
  return [
    identity(info),
    info.mode,
    info.nlink,
    info.uid,
    info.gid,
    info.size,
    info.mtimeNs,
    info.ctimeNs,
  ].join(':');
}

function lstat(path) {
  return fs.lstatSync(path, { bigint: true, throwIfNoEntry: false });
}

function safeFile(info, target) {
  if (!info?.isFile() || info.nlink !== 1n) fail('unsafe-target', target);
  if (info.size > maxBytes) fail('target-too-large', target);
}

function checkedPaths(root) {
  return targets.map(spec =>
    stage('target-validation-failed', spec.path, () => {
      const match = git(root, ['check-ignore', '-v', '-z', '--stdin'], `${spec.path}\0`);
      const [source, line, rule, path] = match.stdout?.split('\0') ?? [];
      if (
        match.status !== 0 ||
        !source ||
        !line ||
        !rule ||
        rule.startsWith('!') ||
        path !== spec.path
      ) {
        fail('target-not-ignored', spec.path);
      }
      const pathOnDisk = join(root, spec.path);
      const parent = dirname(pathOnDisk);
      const info = lstat(parent);
      if (!info?.isDirectory() || fs.realpathSync(parent) !== parent)
        fail('unsafe-parent', spec.path);
      return { ...spec, pathOnDisk, parent, parentId: identity(info) };
    }),
  );
}

function requireParent(target) {
  const info = lstat(target.parent);
  if (
    !info?.isDirectory() ||
    identity(info) !== target.parentId ||
    fs.realpathSync(target.parent) !== target.parent
  ) {
    fail('unsafe-parent', target.path);
  }
}

function readFd(fd, target) {
  const before = fs.fstatSync(fd, { bigint: true });
  safeFile(before, target);
  const bytes = Buffer.alloc(Number(before.size));
  let offset = 0;
  while (offset < bytes.length) {
    const read = fs.readSync(fd, bytes, offset, bytes.length - offset, offset);
    if (!read) fail('target-changed', target);
    offset += read;
  }
  if (stamp(fs.fstatSync(fd, { bigint: true })) !== stamp(before)) fail('target-changed', target);
  return { bytes, info: before };
}

function snapshot(target) {
  return stage('target-read-failed', target.path, () => {
    requireParent(target);
    const before = lstat(target.pathOnDisk);
    if (!before) return { bytes: Buffer.alloc(0), fingerprint: `${target.parentId}:absent` };
    safeFile(before, target.path);
    const fd = fs.openSync(target.pathOnDisk, fs.constants.O_RDONLY | noFollow | nonBlocking);
    try {
      const { bytes, info } = readFd(fd, target.path);
      requireParent(target);
      const after = lstat(target.pathOnDisk);
      if (!after || stamp(before) !== stamp(info) || stamp(after) !== stamp(info))
        fail('target-changed', target.path);
      return { bytes, info, fingerprint: `${target.parentId}:${stamp(info)}:${hash(bytes)}` };
    } finally {
      fs.closeSync(fd);
    }
  });
}

function scan(target, bytes) {
  const text = stage('unsupported-env-syntax', target.path, () =>
    new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes),
  );
  if (/[\0\u2028\u2029]/.test(text)) fail('unsupported-env-syntax', target.path);
  const values = new Map();
  const line = /[^\r\n]*/y;
  const eol = /\r\n|\r|\n/y;
  const assignment =
    /^[^\S\r\n]*(?:export[^\S\r\n]+)?([\w.-]+)(?:[^\S\r\n]*=[^\S\r\n]*|:[^\S\r\n]+)/;
  const tail = /^[^\S\r\n]*(?:#.*)?$/;
  function restOfLine(at) {
    line.lastIndex = at;
    return line.exec(text)[0];
  }
  let offset = text.startsWith('\uFEFF') ? 1 : 0;
  const newline = text.match(/\r\n|\r|\n/)?.[0] ?? '\n';
  while (offset < text.length) {
    const raw = restOfLine(offset);
    let endOfLine = offset + raw.length;
    if (!tail.test(raw)) {
      const prefix = assignment.exec(raw);
      if (!prefix) fail('unsupported-env-syntax', target.path);
      const key = target.keys.includes(prefix[1]) ? prefix[1] : undefined;
      let start = offset + prefix[0].length;
      let end;
      const quote = text[start];
      if (quote === '"' || quote === "'" || quote === '`') {
        start++;
        end = start;
        // A managed-looking line inside an unrelated quoted value is not an assignment.
        while (end < text.length && text[end] !== quote) {
          if (text[end] === '\\' && text[end + 1] === quote) {
            // dotenv may backtrack and treat this escape as the closing delimiter.
            if (tail.test(restOfLine(end + 2))) fail('unsupported-env-syntax', target.path, key);
            end++;
          }
          end++;
        }
        const trailing = restOfLine(Math.min(end + 1, text.length));
        if (end === text.length || !tail.test(trailing))
          fail('unsupported-env-syntax', target.path, key);
        endOfLine = end + 1 + trailing.length;
      } else {
        const value = restOfLine(start).split('#', 1)[0].trimEnd();
        end = start + value.length;
      }
      if (key) {
        if (values.has(key)) fail('duplicate-managed-key', target.path, key);
        const value = text.slice(start, end);
        if (key === 'API_BASE_URL') {
          const port = /^http:\/\/localhost:(\d+)$/.exec(value)?.[1];
          if (!validPort(port)) fail('nonstandard-local-api-url', target.path, key);
        } else if (!validPort(value)) {
          fail('invalid-literal-port', target.path, key);
        }
        values.set(key, { start, end, value });
      }
    }
    eol.lastIndex = endOfLine;
    offset = eol.test(text) ? eol.lastIndex : text.length;
  }
  return { text, values, newline };
}

function validPort(value) {
  return (
    typeof value === 'string' && /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 65535
  );
}

function validTuple(ports) {
  return (
    ports.every(port => Number.isInteger(port) && port >= 1 && port <= 65535) &&
    new Set(ports).size === 3
  );
}

function portsFromArgs(args) {
  if (args.length !== 3 || !args.every(validPort) || !validTuple(args.map(Number)))
    fail('invalid-port-tuple');
  return args.map(Number);
}

function startingPorts(files, supplied) {
  const values = new Map([...files[0].values, ...files[1].values]);
  const sources = portKeys.map(key =>
    values.has(key) ? 'local-literal' : supplied ? 'user-supplied' : 'default',
  );
  const ports = portKeys.map((key, index) =>
    values.has(key) ? Number(values.get(key).value) : (supplied ?? defaults)[index],
  );
  if (!validTuple(ports)) fail('invalid-starting-port-tuple');
  return { ports, sources };
}

function assignments(ports) {
  return {
    SERVER_LISTEN_PORT: `${ports[0]}`,
    API_BASE_URL: `http://localhost:${ports[0]}`,
    DEV_SERVER_PORT: `${ports[1]}`,
    DEV_SERVER_HMR_PORT: `${ports[2]}`,
  };
}

function replacement(target, file, values) {
  const spans = [];
  const append = [];
  for (const key of target.keys) {
    const span = file.values.get(key);
    if (span) spans.push({ ...span, newValue: values[key] });
    else append.push(`${key} = ${values[key]}${file.newline}`);
  }
  let text = file.text;
  for (const { start, end, newValue } of spans.sort((a, b) => b.start - a.start)) {
    text = text.slice(0, start) + newValue + text.slice(end);
  }
  if (append.length) {
    if (text !== '' && text !== '\uFEFF' && !/[\r\n]$/.test(text)) text += file.newline;
    text += append.join('');
  }
  const bytes = Buffer.from(text);
  if (bytes.length > maxBytes) fail('target-too-large', target.path);
  return bytes;
}

function proposalPath(root) {
  const dir = join(fs.realpathSync(tmpdir()), `cabloy-local-ports-${hash(root)}`);
  try {
    fs.mkdirSync(dir, { mode: 0o700 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  const info = lstat(dir);
  if (
    !info?.isDirectory() ||
    info.mode & 0o077n ||
    (process.getuid && info.uid !== BigInt(process.getuid()))
  ) {
    fail('unsafe-proposal-storage');
  }
  return join(dir, 'proposal.json');
}

function saveProposal(path, record) {
  const temp = join(dirname(path), record.token);
  fs.writeFileSync(temp, JSON.stringify(record), { mode: 0o600, flag: 'wx' });
  try {
    fs.renameSync(temp, path);
  } catch (error) {
    fs.unlinkSync(temp);
    throw error;
  }
}

function loadProposal(path, token) {
  const info = lstat(path);
  if (!info?.isFile() || info.nlink !== 1n || info.mode & 0o077n) fail('proposal-unavailable');
  const record = JSON.parse(
    fs.readFileSync(path, { encoding: 'utf8', flag: fs.constants.O_RDONLY | noFollow }),
  );
  if (record.token !== token || !(Date.now() < record.expires)) fail('proposal-unavailable');
  return record;
}

function assertSnapshot(target, expected) {
  const current = snapshot(target);
  if (current.fingerprint !== expected.fingerprint) fail('target-changed', target.path);
}

function writeBytes(fd, bytes, progress) {
  let offset = 0;
  while (offset < bytes.length) {
    const wrote = fs.writeSync(fd, bytes, offset, bytes.length - offset, offset);
    if (!wrote) throw new Error('short write');
    offset += wrote;
    if (progress) progress.prefix = offset;
  }
  fs.ftruncateSync(fd, bytes.length);
  if (progress) progress.truncated = true;
}

function partialWrite(before, output, { prefix, truncated }) {
  if (truncated) return output;
  const bytes = Buffer.alloc(Math.max(before.length, prefix));
  before.copy(bytes);
  output.copy(bytes, 0, 0, prefix);
  return bytes;
}

function requireSameFile(entry) {
  requireParent(entry.target);
  const info = lstat(entry.target.pathOnDisk);
  safeFile(info, entry.target.path);
  if (identity(info) !== entry.id) fail('target-changed', entry.target.path);
}

function verifyWrite(entry, expected) {
  requireSameFile(entry);
  if (!readFd(entry.fd, entry.target.path).bytes.equals(expected))
    fail('verify-failed', entry.target.path);
}

function writePair(paths, snapshots, outputs) {
  const opened = [];
  try {
    for (const [i, target] of paths.entries()) {
      stage('write-failed', target.path, () => {
        const before = snapshots[i];
        assertSnapshot(target, before);
        const flags = before.info ? 0 : fs.constants.O_CREAT | fs.constants.O_EXCL;
        const fd = fs.openSync(
          target.pathOnDisk,
          fs.constants.O_RDWR | flags | noFollow | nonBlocking,
          0o600,
        );
        const entry = { fd, target, before, output: outputs[i], touched: !before.info, prefix: 0 };
        opened.push(entry);
        const info = fs.fstatSync(fd, { bigint: true });
        safeFile(info, target.path);
        entry.id = identity(info);
        requireSameFile(entry);
        if (before.info && stamp(info) !== stamp(before.info)) fail('target-changed', target.path);
        entry.touched = true;
        writeBytes(fd, outputs[i], entry);
        verifyWrite(entry, outputs[i]);
      });
    }
    for (const [i, entry] of opened.entries()) {
      stage('verify-failed', entry.target.path, () => verifyWrite(entry, outputs[i]));
    }
  } catch (error) {
    let incomplete;
    for (const entry of opened.toReversed()) {
      if (!entry.touched) continue;
      try {
        // Do not roll back over a concurrent edit to the same inode.
        verifyWrite(entry, partialWrite(entry.before.bytes, entry.output, entry));
        if (entry.before.info) {
          writeBytes(entry.fd, entry.before.bytes);
          verifyWrite(entry, entry.before.bytes);
        } else {
          fs.unlinkSync(entry.target.pathOnDisk);
        }
      } catch {
        incomplete = entry.target.path;
      }
    }
    if (incomplete) fail('rollback-incomplete', incomplete);
    throw error;
  } finally {
    for (const { fd } of opened) fs.closeSync(fd);
  }
}

export function runLocalPorts(args, cwd = process.cwd()) {
  const [command, ...rest] = args;
  const preview = command === 'preview';
  let supplied;
  if (preview) {
    if (rest.length) {
      if (rest[0] !== '--current') fail('invalid-arguments');
      supplied = portsFromArgs(rest.slice(1));
    }
  } else if (
    !tokenPattern.test(rest[0] ?? '') ||
    !((command === 'next' && rest.length === 1) || (command === 'apply' && rest.length === 4))
  ) {
    fail('invalid-arguments');
  }
  const apply = command === 'apply';
  const confirmed = apply ? portsFromArgs(rest.slice(1)) : undefined;
  const context = checkout(cwd);
  const path = stage('proposal-storage-failed', undefined, () => proposalPath(context.root));
  const old = preview
    ? undefined
    : stage('proposal-storage-failed', undefined, () => loadProposal(path, rest[0]));
  if (old && old.membership !== context.membership) fail('checkout-changed');
  const paths = checkedPaths(context.root);
  const snapshots = paths.map(snapshot);
  for (const [i, file] of snapshots.entries()) {
    if (old && file.fingerprint !== old.fingerprints[i]) fail('target-changed', paths[i].path);
  }
  const files = snapshots.map(({ bytes }, i) => scan(paths[i], bytes));
  const starting = startingPorts(files, old?.supplied ?? supplied);
  const batch = preview ? 0 : old.batch + (apply ? 0 : 1);
  const ports = starting.ports.map(port => port + 1 + batch);
  if (!validTuple(ports)) fail('proposed-port-out-of-range');
  const overlap = [];
  for (let ordinal = 1; ordinal <= context.linkedCount; ordinal++) {
    const shared = defaults.map(port => port + ordinal).filter(port => ports.includes(port));
    if (shared.length) overlap.push({ ordinal, ports: shared });
  }
  const values = assignments(ports);
  const output = paths.map((target, i) => replacement(target, files[i], values));
  const result = {
    edition: context.edition,
    ordinal: 0,
    batch,
    ports,
    apiBaseUrl: values.API_BASE_URL,
  };
  if (apply) {
    if (overlap.length) fail('linked-default-candidate-overlap');
    if (ports.some((port, i) => port !== confirmed[i])) fail('confirmation-mismatch');
    stage('proposal-storage-failed', undefined, () => {
      loadProposal(path, rest[0]);
      fs.unlinkSync(path);
    });
    writePair(paths, snapshots, output);
    return { ...result, updated: paths.map(target => target.path) };
  }
  const token = randomBytes(32).toString('hex');
  stage('proposal-storage-failed', undefined, () =>
    saveProposal(path, {
      token,
      batch,
      supplied: old?.supplied ?? supplied,
      expires: Date.now() + proposalTtl,
      membership: context.membership,
      fingerprints: snapshots.map(file => file.fingerprint),
    }),
  );
  return { ...result, startingPorts: starting.ports, sources: starting.sources, overlap, token };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.stdout.write(`${JSON.stringify(runLocalPorts(process.argv.slice(2)))}\n`);
  } catch (error) {
    const safe = error instanceof SetupError ? error.details : { code: 'local-port-setup-failed' };
    process.stderr.write(`${JSON.stringify(safe)}\n`);
    process.exitCode = 1;
  }
}
