import type { BigIntStats } from 'node:fs';

import { randomBytes, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import {
  lstat,
  mkdir,
  open,
  readdir,
  realpath,
  rename,
  rm,
  rmdir,
  unlink,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CLAIM_STORE = '.zova-build-claim';
const OWNER = 'owner.json';
const CLAIM_FILE = /^(\d{14}-[a-f0-9]{8})\.json$/;
const TOKEN = '[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}';
const LOCK_MARKER = new RegExp(`^owner-(${TOKEN})\\.json$`);
const RECORD_LIMIT = 4096;
const ROOTS = ['rest', 'runtime', 'quasar', 'runDir'] as const;
type Inventory = Record<(typeof ROOTS)[number] | 'tsconfig', string>;

export interface BuildGeneratedRoots {
  quasar: string;
  runtime: string;
  rest: string;
}

interface Owner {
  id: string;
  token: string;
}
interface Claim extends Owner {
  version: 1;
  createdAt: string;
}
interface BuildPaths {
  base: string;
  zova: string;
  store: string;
  lock: string;
}
interface ObservedLock {
  lock: string;
  found: BigIntStats;
  acquiredAt: number;
  owner?: Owner;
  marker?: { file: string; stat: BigIntStats };
}

function buildPaths(root: string): BuildPaths {
  const base = path.join(root, 'run');
  const zova = path.join(root, 'zova');
  return {
    base,
    zova,
    store: path.join(zova, CLAIM_STORE),
    lock: path.join(base, 'zova-build.lock'),
  };
}

function timestamp(date: Date) {
  return date.toISOString().slice(0, 19).replace(/\D/g, '');
}

function parseTimestamp(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== value)
    throw new Error('Invalid UTC build timestamp');
  return date;
}

export function buildGeneratedRoots(zovaDir: string, runDir: string): BuildGeneratedRoots {
  const name = path.basename(runDir);
  const id = name.slice('zova-build-'.length);
  if (!/^zova-build-\d{14}-[a-f0-9]{8}$/.test(name))
    throw new Error('Invalid private build run name');
  return {
    quasar: path.join(zovaDir, `.quasar-build-${id}`),
    runtime: path.join(zovaDir, `.zova-build-${id}`),
    rest: path.join(zovaDir, `.zova-rest-build-${id}`),
  };
}

export function buildRestTsconfigName(roots: BuildGeneratedRoots) {
  return `.tsconfig.rest-build-${path.basename(roots.rest).slice('.zova-rest-build-'.length)}.json`;
}

function scratchPaths(paths: BuildPaths, id: string) {
  const runDir = path.join(paths.base, `zova-build-${id}`);
  const roots = buildGeneratedRoots(paths.zova, runDir);
  return { runDir, ...roots, tsconfig: path.join(paths.zova, buildRestTsconfigName(roots)) };
}

function hasCode(error: unknown, ...codes: string[]) {
  return codes.includes((error as NodeJS.ErrnoException).code ?? '');
}

async function stat(file: string) {
  try {
    return await lstat(file, { bigint: true });
  } catch (error) {
    if (!hasCode(error, 'ENOENT')) throw error;
  }
}

function identity(stat: BigIntStats) {
  return `${stat.dev}:${stat.ino}:${stat.birthtimeNs}`;
}

function changed(current: BigIntStats | undefined, original: BigIntStats) {
  return !current || identity(current) !== identity(original);
}

async function directory(dir: string) {
  const found = await stat(dir);
  if (!found) return;
  if (!found.isDirectory() || found.isSymbolicLink())
    throw new Error(`Unsafe Zova build directory: ${path.basename(dir)}`);
  try {
    if (path.relative(dir, await realpath(dir)))
      throw new Error(`Unsafe Zova build directory: ${path.basename(dir)}`);
  } catch (error) {
    if (hasCode(error, 'ENOENT')) return;
    throw error;
  }
  return found;
}

async function claimStore(paths: BuildPaths) {
  return (await directory(paths.zova)) && directory(paths.store);
}

async function ensureDirectory(dir: string) {
  try {
    await mkdir(dir, { mode: 0o700 });
  } catch (error) {
    if (!hasCode(error, 'EEXIST')) throw error;
  }
  if (!(await directory(dir)))
    throw new Error(`Missing Zova build directory: ${path.basename(dir)}`);
}

async function readRecord(file: string) {
  const before = await stat(file);
  if (!before) return;
  const unsafe = (value: BigIntStats) =>
    !value.isFile() || value.isSymbolicLink() || value.nlink !== 1n || value.size > RECORD_LIMIT;
  if (unsafe(before)) throw new Error(`Unsafe Zova build record: ${path.basename(file)}`);
  const handle = await open(
    file,
    constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0),
  ).catch(error => {
    if (!hasCode(error, 'ENOENT')) throw error;
  });
  if (!handle) return;
  try {
    const opened = await handle.stat({ bigint: true });
    if (unsafe(opened) || changed(opened, before))
      throw new Error(`Zova build record ownership changed: ${path.basename(file)}`);
    const buffer = Buffer.alloc(RECORD_LIMIT + 1);
    let length = 0;
    while (length < buffer.length) {
      const { bytesRead } = await handle.read(buffer, length, buffer.length - length, null);
      if (!bytesRead) break;
      length += bytesRead;
    }
    if (length > RECORD_LIMIT) throw new Error('Oversized Zova build record');
    return { value: JSON.parse(buffer.toString('utf8', 0, length)), stat: opened };
  } finally {
    await handle.close();
  }
}

async function writeRecord(file: string, value: object) {
  await writeFile(file, `${JSON.stringify(value)}\n`, { flag: 'wx', mode: 0o600 });
}

async function unlinkOwned(file: string, original: BigIntStats) {
  const current = await stat(file);
  if (!current) return false;
  if (!current.isFile() || current.nlink !== 1n || changed(current, original))
    throw new Error(`Zova build file ownership changed: ${path.basename(file)}`);
  try {
    await unlink(file);
    return true;
  } catch (error) {
    if (!hasCode(error, 'ENOENT')) throw error;
    return false;
  }
}

function owns(value: Owner | undefined, owner: Owner) {
  return value?.id === owner.id && value.token === owner.token;
}

async function createOwnedDirectory(dir: string, owner: Owner) {
  await mkdir(dir, { mode: 0o700 });
  const id = identity((await directory(dir))!);
  await writeRecord(path.join(dir, OWNER), { id: owner.id, token: owner.token, identity: id });
  return id;
}

async function readOwnedDirectory(dir: string, owner?: Owner) {
  const found = await directory(dir);
  if (!found) return;
  const marker = await readRecord(path.join(dir, OWNER));
  if (!marker && !(await stat(dir))) return;
  const value = marker?.value;
  if (
    !marker ||
    typeof value?.id !== 'string' ||
    typeof value.token !== 'string' ||
    value.identity !== identity(found) ||
    (owner && !owns(value, owner))
  ) {
    throw new Error(`Zova build directory ownership changed: ${path.basename(dir)}`);
  }
  return { found, marker, owner: value as Owner };
}

export async function assertBuildArtifactOwnership(runDir: string, artifactRoot: string) {
  const run = await readOwnedDirectory(runDir);
  if (!run || !(await readOwnedDirectory(artifactRoot, run.owner)))
    throw new Error('Build artifact root ownership changed');
}

async function createClaim(paths: BuildPaths) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const now = new Date();
    const id = `${timestamp(now)}-${randomBytes(4).toString('hex')}`;
    const claim: Claim = { version: 1, id, createdAt: now.toISOString(), token: randomUUID() };
    const file = path.join(paths.store, `${id}.json`);
    try {
      await writeRecord(file, claim);
      return { claim, file };
    } catch (error) {
      if (!hasCode(error, 'EEXIST')) throw error;
    }
  }
  throw new Error('Could not allocate a unique Zova build claim');
}

async function readClaim(file: string) {
  const record = await readRecord(file);
  if (!record) return;
  const claim = record.value as Claim;
  const id = CLAIM_FILE.exec(path.basename(file))?.[1];
  if (
    !id ||
    claim?.version !== 1 ||
    claim.id !== id ||
    typeof claim.token !== 'string' ||
    !LOCK_MARKER.test(`owner-${claim.token}.json`) ||
    typeof claim.createdAt !== 'string' ||
    !id.startsWith(`${timestamp(parseTimestamp(claim.createdAt))}-`)
  ) {
    throw new Error('Invalid Zova build claim');
  }
  return { claim, stat: record.stat };
}

// Only the token-specific file is unlinked. A replacement lock is installed
// nonempty, so even a concurrent install cannot be removed by the final rmdir.
export async function readBuildLock(lock: string): Promise<ObservedLock | undefined> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const found = await directory(lock);
    if (!found) return;
    let entries: string[];
    try {
      entries = await readdir(lock);
    } catch (error) {
      if (hasCode(error, 'ENOENT')) continue;
      throw error;
    }
    if (changed(await stat(lock), found)) continue;
    // An interrupted unlink/rmdir can leave an ownerless directory. No new
    // owner is ever installed into this directory in place.
    if (!entries.length) return { lock, found, acquiredAt: Number(found.mtimeMs) };
    const token = entries.length === 1 ? LOCK_MARKER.exec(entries[0]!)?.[1] : undefined;
    if (!token) {
      if (entries.length !== 1 || entries[0] !== OWNER)
        throw new Error('Unrecognized Zova build lock; inspect it manually');
      const file = path.join(lock, OWNER);
      const marker = await readRecord(file);
      if (!marker || changed(await stat(lock), found)) continue;
      if (
        typeof marker.value?.token !== 'string' ||
        !LOCK_MARKER.test(`owner-${marker.value.token}.json`)
      ) {
        throw new Error('Invalid legacy Zova build lock record');
      }
      // Pre-claim locks had no timestamp. Use their directory mtime and
      // unlink only the observed marker; new builds never create owner.json here.
      return {
        lock,
        found,
        marker: { file, stat: marker.stat },
        acquiredAt: Number(found.mtimeMs),
      };
    }
    const file = path.join(lock, entries[0]!);
    const marker = await readRecord(file);
    if (!marker || changed(await stat(lock), found)) continue;
    const { id, acquiredAt } = marker.value ?? {};
    if (
      typeof id !== 'string' ||
      !CLAIM_FILE.test(`${id}.json`) ||
      typeof acquiredAt !== 'string' ||
      marker.value.identity !== identity(found)
    ) {
      throw new Error('Invalid Zova build lock record');
    }
    return {
      lock,
      found,
      marker: { file, stat: marker.stat },
      owner: { id, token },
      acquiredAt: +parseTimestamp(acquiredAt),
    };
  }
  throw new Error('Zova build lock changed during inspection');
}

export async function removeObservedBuildLock({ lock, found, marker }: ObservedLock) {
  if (!(await directory(path.dirname(lock))) || changed(await directory(lock), found)) return false;
  if (marker && !(await unlinkOwned(marker.file, marker.stat))) return false;
  try {
    await rmdir(lock);
    return true;
  } catch (error) {
    if (hasCode(error, 'ENOENT', 'ENOTEMPTY', 'EEXIST')) {
      if (changed(await stat(lock), found)) return !!marker;
    }
    throw error;
  }
}

async function installBuildLock(lock: string, runDir: string, owner: Owner) {
  const stage = path.join(runDir, 'lock');
  await mkdir(stage, { mode: 0o700 });
  const file = `owner-${owner.token}.json`;
  const found = (await directory(stage))!;
  const now = new Date();
  await writeRecord(path.join(stage, file), {
    id: owner.id,
    acquiredAt: now.toISOString(),
    identity: identity(found),
  });
  const marker = { file: path.join(lock, file), stat: (await stat(path.join(stage, file)))! };
  try {
    if (await stat(lock)) throw new Error('Lock already exists');
    await rename(stage, lock);
  } catch (cause) {
    throw new Error(
      'Another isolated Zova build owns run/zova-build.lock; use npm run clear:zova to reclaim an expired lock',
      { cause },
    );
  }
  return { lock, found, marker, owner, acquiredAt: +now };
}

async function checkBuildLock(held: Awaited<ReturnType<typeof installBuildLock>>) {
  if (
    !(await directory(path.dirname(held.lock))) ||
    changed(await directory(held.lock), held.found) ||
    changed(await stat(held.marker.file), held.marker.stat)
  ) {
    throw new Error('Zova build lock ownership changed; stopping this build');
  }
}

function inventoryPath(file: string) {
  return `${file.slice(0, -'.json'.length)}.resources.json`;
}

async function readInventory(file: string, claim: Claim) {
  const record = await readRecord(inventoryPath(file));
  if (!record) return;
  const { owner, inventory } = (record.value ?? {}) as { owner?: Owner; inventory?: Inventory };
  if (
    !owns(owner, claim) ||
    !inventory ||
    Object.keys(inventory).length !== ROOTS.length + 1 ||
    [...ROOTS, 'tsconfig' as const].some(key => !/^-?\d+:\d+:-?\d+$/.test(inventory[key]))
  ) {
    throw new Error('Invalid Zova build resource identities');
  }
  return { inventory, stat: record.stat };
}

async function verifyScratchDirectory(dir: string, claim: Claim, allocated?: string) {
  const found = await directory(dir);
  if (!found) return;
  // A recursive removal can fail after removing owner.json. An unchanged,
  // registered identity will still let the next cleanup finish the removal.
  if (allocated && identity(found) !== allocated)
    throw new Error(`Zova build directory ownership changed: ${path.basename(dir)}`);
  if (allocated && !(await stat(path.join(dir, OWNER)))) {
    const current = await directory(dir);
    if (current && changed(current, found))
      throw new Error(`Zova build directory ownership changed: ${path.basename(dir)}`);
    return current;
  }
  const owned = await readOwnedDirectory(dir, claim);
  if (owned && changed(owned.found, found))
    throw new Error(`Zova build directory ownership changed: ${path.basename(dir)}`);
  return owned?.found;
}

async function cleanScratch(paths: BuildPaths, claim: Claim, inventory?: Partial<Inventory>) {
  const scratch = scratchPaths(paths, claim.id);
  await directory(paths.base);
  const owned = await Promise.all(
    ROOTS.map(key => verifyScratchDirectory(scratch[key], claim, inventory?.[key])),
  );
  const config = await stat(scratch.tsconfig);
  if (config) {
    if (!config.isFile() || config.nlink !== 1n || inventory?.tsconfig !== identity(config))
      throw new Error('Zova build REST tsconfig ownership changed');
    await unlinkOwned(scratch.tsconfig, config);
  }
  for (const [index, key] of ROOTS.entries()) {
    if (!owned[index]) continue;
    const dir = scratch[key];
    const current = await verifyScratchDirectory(dir, claim, inventory?.[key]);
    if (!current) continue;
    if (changed(current, owned[index]!))
      throw new Error(`Zova build directory ownership changed: ${path.basename(dir)}`);
    await rm(dir, { recursive: true, force: true });
  }
}

async function cleanClaim(
  paths: BuildPaths,
  file: string,
  record: NonNullable<Awaited<ReturnType<typeof readClaim>>>,
  allocated?: Partial<Inventory>,
) {
  if (!(await claimStore(paths))) throw new Error('Zova build claim store changed');
  const current = await stat(file);
  if (!current) return false;
  if (changed(current, record.stat)) throw new Error('Zova build claim ownership changed');
  const receipt = await readInventory(file, record.claim);
  // Ordinary completion must still use the identities captured at allocation.
  await cleanScratch(paths, record.claim, allocated ?? receipt?.inventory);
  if (!(await claimStore(paths))) throw new Error('Zova build claim store changed');
  if (receipt) await unlinkOwned(inventoryPath(file), receipt.stat);
  return unlinkOwned(file, record.stat);
}

export async function withBuildLock(
  rootDir: string,
  operation: (
    runDir: string,
    roots: BuildGeneratedRoots,
    checkLock: () => Promise<void>,
  ) => Promise<void>,
): Promise<void> {
  const paths = buildPaths(await realpath(rootDir));
  await ensureDirectory(paths.base);
  await ensureDirectory(paths.zova);
  await ensureDirectory(paths.store);
  const { claim, file } = await createClaim(paths);
  const { runDir, tsconfig, ...roots } = scratchPaths(paths, claim.id);
  let held: Awaited<ReturnType<typeof installBuildLock>> | undefined;
  const allocated: Partial<Inventory> = {};
  const errors: unknown[] = [];
  let retain = false;
  try {
    allocated.runDir = await createOwnedDirectory(runDir, claim);
    held = await installBuildLock(paths.lock, runDir, claim);
    const lock = held;
    for (const key of ['quasar', 'runtime', 'rest'] as const)
      allocated[key] = await createOwnedDirectory(roots[key], claim);
    for (const entry of ['cache', 'config', 'output']) await mkdir(path.join(roots.quasar, entry));
    // rolldown-plugin-dts uses the config's directory as rootDir. REST updates it in place.
    const config = await open(tsconfig, 'wx', 0o600);
    try {
      allocated.tsconfig = identity(await config.stat({ bigint: true }));
      await writeRecord(inventoryPath(file), {
        owner: { id: claim.id, token: claim.token },
        inventory: allocated,
      });
      await config.writeFile('{}\n');
    } finally {
      await config.close();
    }
    await checkBuildLock(lock);
    await operation(runDir, roots, () => checkBuildLock(lock));
  } catch (error) {
    retain = !!(error as { retainRun?: boolean })?.retainRun;
    errors.push(error);
  }
  try {
    if (held) await checkBuildLock(held);
    if (!retain) {
      if (!(await claimStore(paths))) throw new Error('Zova build claim store changed');
      const record = await readClaim(file);
      if (!record || !owns(record.claim, claim))
        throw new Error('Zova build claim ownership changed');
      await cleanClaim(paths, file, record, allocated);
    }
  } catch (error) {
    retain = true;
    errors.push(error);
  }
  if (held) {
    try {
      if (!(await removeObservedBuildLock(held)) && !retain)
        throw new Error('Zova build lock ownership changed; stopping this build');
    } catch (error) {
      errors.push(error);
    }
  }
  if (retain)
    console.error(`[zova-build] Retained claim ${claim.id} for inspection or npm run clear:zova`);
  if (errors.length > 1) throw new AggregateError(errors, 'Build and cleanup both failed');
  if (errors.length) throw errors[0];
}

function parseTtl(value: string | undefined) {
  if (value === undefined) return 86400;
  const seconds = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(seconds) || seconds <= 0)
    throw new Error('ZOVA_BUILD_CLAIM_TTL_SECONDS must be a positive safe integer');
  return seconds;
}

export async function clearZovaBuildClaims(
  rootDir: string,
  options: {
    now?: number;
    ttl?: string;
    info?: (message: string) => void;
    warn?: (message: string) => void;
  } = {},
) {
  const ttl = parseTtl(options.ttl ?? process.env.ZOVA_BUILD_CLAIM_TTL_SECONDS);
  const now = options.now ?? Date.now();
  if (!Number.isFinite(now)) throw new TypeError('Invalid Zova build cleanup clock');
  const expired = (createdAt: number) => (now - createdAt) / 1000 > ttl;
  const paths = buildPaths(await realpath(rootDir));
  const info = options.info ?? ((message: string) => process.stdout.write(`${message}\n`));
  const warn = options.warn ?? console.error;
  let failed = false;
  const report = (name: string, error: unknown) => {
    failed = true;
    warn(
      `[zova-clear] Retained ${name}: ${error instanceof Error ? error.message : String(error)}`,
    );
  };
  let lock: ObservedLock | undefined;
  try {
    if (await directory(paths.base)) lock = await readBuildLock(paths.lock);
  } catch (error) {
    report('run/zova-build.lock', error);
    return false;
  }
  if (lock && expired(lock.acquiredAt)) {
    try {
      if (await removeObservedBuildLock(lock)) {
        info('[zova-clear] Removed expired run/zova-build.lock');
        lock = undefined;
      }
    } catch (error) {
      report('run/zova-build.lock', error);
    }
  }
  if (!(await claimStore(paths))) return !failed;
  for (const name of (await readdir(paths.store)).sort()) {
    if (!CLAIM_FILE.test(name)) continue;
    const file = path.join(paths.store, name);
    try {
      if (!(await claimStore(paths))) throw new Error('Zova build claim store changed');
      const record = await readClaim(file);
      if (!record || !expired(+parseTimestamp(record.claim.createdAt))) continue;
      if (owns(lock?.owner, record.claim)) continue;
      if (await cleanClaim(paths, file, record))
        info(`[zova-clear] Removed claim ${record.claim.id}`);
    } catch (error) {
      report(name, error);
    }
  }
  return !failed;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  try {
    if (process.argv.length > 2) throw new Error('clear:zova does not accept arguments');
    if (!(await clearZovaBuildClaims(fileURLToPath(new URL('../', import.meta.url)))))
      process.exitCode = 1;
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
