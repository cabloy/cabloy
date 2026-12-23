import type { BigIntStats } from 'node:fs';

import { randomBytes, randomUUID } from 'node:crypto';
import { constants, closeSync, openSync, writeFileSync, writeSync } from 'node:fs';
import {
  lstat,
  mkdir,
  open,
  readdir,
  readFile,
  realpath,
  rename,
  rm,
  unlink,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CLAIM_STORE = '.zova-build-claim';
export const BUILD_DIAGNOSTICS_DIRECTORY = '.zova-build-diagnostics';
const OWNER = 'owner.json';
const DIAGNOSTIC_OWNER = '.zova-build-diagnostic-owner';
const DIAGNOSTIC_ID = /^\d{14}-[a-f0-9]{8}$/;
const DIAGNOSTIC_FILES = /^(?:build\.log|build-result\.json|output-plan-[\w-]+\.json)$/;
const CLAIM_FILE = /^(\d{14}-[a-f0-9]{8})\.json$/;
const TOKEN = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const RECORD_LIMIT = 4096;
const ROOTS = ['rest', 'runtime', 'quasar', 'runDir'] as const;
type Inventory = Record<(typeof ROOTS)[number] | 'tsconfig', string>;

export interface BuildGeneratedRoots {
  quasar: string;
  runtime: string;
  rest: string;
}

export interface BuildDiagnostics {
  readonly logPath: string;
  append(source: 'stdout' | 'stderr', chunk: string | Uint8Array): void;
  writeResult(result: object): void;
  close(): void;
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
}

function buildPaths(root: string): BuildPaths {
  const base = path.join(root, 'run');
  const zova = path.join(root, 'zova');
  return { base, zova, store: path.join(zova, CLAIM_STORE) };
}

class OwnedBuildDiagnostics implements BuildDiagnostics {
  readonly logPath: string;
  private readonly fd: number;
  private bytes = 0;
  private closed = false;
  private failure: unknown;
  private truncated = false;

  constructor(runDir: string) {
    this.logPath = path.join(runDir, 'build.log');
    this.fd = openSync(
      this.logPath,
      constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL,
      0o600,
    );
  }

  append(source: 'stdout' | 'stderr', chunk: string | Uint8Array) {
    if (this.closed || this.failure || this.truncated) return;
    try {
      const value = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      const prefix = Buffer.from(`[${source}] `);
      const remaining = 10 * 1024 * 1024 - this.bytes;
      if (remaining <= prefix.length) {
        this.truncated = true;
        return;
      }
      const output = Buffer.concat([prefix, value]).subarray(0, remaining);
      writeSync(this.fd, output);
      this.bytes += output.length;
      if (output.length < prefix.length + value.length) this.truncated = true;
    } catch (error) {
      this.failure = error;
    }
  }

  writeResult(result: object) {
    if (this.failure) throw this.failure;
    writeFileSync(this.resultPath(), `${JSON.stringify(result)}\n`, { flag: 'wx', mode: 0o600 });
  }

  close() {
    if (this.closed) {
      if (this.failure) throw this.failure;
      return;
    }
    this.closed = true;
    try {
      if (this.truncated)
        writeSync(this.fd, Buffer.from('\n[runner] build log truncated at 10 MiB\n'));
      closeSync(this.fd);
    } catch (error) {
      this.failure ??= error;
    }
    if (this.failure) throw this.failure;
  }

  private resultPath() {
    return path.join(path.dirname(this.logPath), 'build-result.json');
  }
}

function createDiagnostics(runDir: string): BuildDiagnostics {
  return new OwnedBuildDiagnostics(runDir);
}

async function archiveDiagnostics(paths: BuildPaths, id: string, runDir: string) {
  const diagnosticsRoot = path.join(paths.zova, BUILD_DIAGNOSTICS_DIRECTORY);
  await ensureDirectory(diagnosticsRoot);
  const archive = path.join(diagnosticsRoot, id);
  await ensureDirectory(archive);
  await writeFile(path.join(archive, DIAGNOSTIC_OWNER), `${id}\n`, { flag: 'wx', mode: 0o600 });
  let moved = false;
  for (const entry of await readdir(runDir, { withFileTypes: true })) {
    if (!entry.isFile() || !DIAGNOSTIC_FILES.test(entry.name)) continue;
    await rename(path.join(runDir, entry.name), path.join(archive, entry.name));
    moved = true;
  }
  if (!moved) {
    await rm(archive, { recursive: true, force: true });
    return undefined;
  }
  return archive;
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
    !TOKEN.test(claim.token) ||
    typeof claim.createdAt !== 'string' ||
    !id.startsWith(`${timestamp(parseTimestamp(claim.createdAt))}-`)
  ) {
    throw new Error('Invalid Zova build claim');
  }
  return { claim, stat: record.stat };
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

export interface BuildRunOptions {
  keepResources?: boolean;
  result?: object;
}

export async function withBuildRun(
  rootDir: string,
  operation: (
    runDir: string,
    roots: BuildGeneratedRoots,
    diagnostics: BuildDiagnostics,
  ) => Promise<void>,
  options: BuildRunOptions = {},
): Promise<void> {
  const paths = buildPaths(await realpath(rootDir));
  await ensureDirectory(paths.base);
  await ensureDirectory(paths.zova);
  await ensureDirectory(paths.store);
  const { claim, file } = await createClaim(paths);
  const { runDir, tsconfig, ...roots } = scratchPaths(paths, claim.id);
  const allocated: Partial<Inventory> = {};
  const errors: unknown[] = [];
  let retain = false;
  let diagnostics: BuildDiagnostics | undefined;
  try {
    allocated.runDir = await createOwnedDirectory(runDir, claim);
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
    diagnostics = createDiagnostics(runDir);
    await operation(runDir, roots, diagnostics);
  } catch (error) {
    retain = options.keepResources === true || !!(error as { retainRun?: boolean })?.retainRun;
    errors.push(error);
  }
  if (diagnostics) {
    try {
      diagnostics.writeResult({
        version: 1,
        status: errors.length ? 'failed' : 'passed',
        runId: claim.id,
        retained: retain,
        ...options.result,
      });
    } catch (error) {
      retain = true;
      errors.push(error);
    }
    try {
      diagnostics.close();
    } catch (error) {
      retain = true;
      errors.push(error);
    }
  }
  if (!retain && errors.length) {
    try {
      await archiveDiagnostics(paths, claim.id, runDir);
    } catch (error) {
      retain = true;
      errors.push(error);
    }
  }
  if (!retain) {
    try {
      if (!(await claimStore(paths))) throw new Error('Zova build claim store changed');
      const record = await readClaim(file);
      if (!record || !owns(record.claim, claim))
        throw new Error('Zova build claim ownership changed');
      await cleanClaim(paths, file, record, allocated);
    } catch (error) {
      retain = true;
      errors.push(error);
    }
  }
  if (retain) {
    console.error(`[zova-build] Retained claim ${claim.id} for inspection or npm run clear:zova`);
  } else if (errors.length && diagnostics) {
    console.error(
      `[zova-build] Retained diagnostics ${path.join(paths.zova, BUILD_DIAGNOSTICS_DIRECTORY, claim.id)}`,
    );
  }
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

export async function clearZovaBuildDiagnostics(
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
  const paths = buildPaths(await realpath(rootDir));
  const root = path.join(paths.zova, BUILD_DIAGNOSTICS_DIRECTORY);
  const info = options.info ?? ((message: string) => process.stdout.write(`${message}\n`));
  const warn = options.warn ?? console.error;
  const found = await directory(root);
  if (!found) return true;
  let ok = true;
  for (const name of await readdir(root)) {
    if (!DIAGNOSTIC_ID.test(name)) continue;
    const archive = path.join(root, name);
    try {
      const archiveStat = await directory(archive);
      if (!archiveStat) continue;
      const marker = path.join(archive, DIAGNOSTIC_OWNER);
      const markerStat = await stat(marker);
      if (
        !markerStat ||
        !markerStat.isFile() ||
        markerStat.isSymbolicLink() ||
        markerStat.nlink !== 1n
      ) {
        throw new Error('Invalid Zova diagnostic owner marker');
      }
      if ((await readFile(marker, 'utf8')) !== `${name}\n`) {
        throw new Error('Zova diagnostic owner marker mismatch');
      }
      if ((now - +parseTimestamp(getBuildClaimCreatedAt(name))) / 1000 <= ttl) continue;
      await rm(archive, { recursive: true, force: false });
      info(`[zova-clear] Removed diagnostics ${name}`);
    } catch (error) {
      ok = false;
      warn(
        `[zova-clear] Retained diagnostics ${name}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  return ok;
}

function getBuildClaimCreatedAt(id: string) {
  if (!DIAGNOSTIC_ID.test(id)) throw new Error('Invalid Zova diagnostic ID');
  const value = `${id.slice(0, 4)}-${id.slice(4, 6)}-${id.slice(6, 8)}T${id.slice(8, 10)}:${id.slice(10, 12)}:${id.slice(12, 14)}.000Z`;
  return value;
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
  let failed = !(await clearZovaBuildDiagnostics(rootDir, options));
  const diagnosticsOk = !failed;
  const report = (name: string, error: unknown) => {
    failed = true;
    warn(
      `[zova-clear] Retained ${name}: ${error instanceof Error ? error.message : String(error)}`,
    );
  };
  if (!(await claimStore(paths))) return diagnosticsOk;
  for (const name of (await readdir(paths.store)).sort()) {
    if (!CLAIM_FILE.test(name)) continue;
    const file = path.join(paths.store, name);
    try {
      if (!(await claimStore(paths))) throw new Error('Zova build claim store changed');
      const record = await readClaim(file);
      if (!record || !expired(+parseTimestamp(record.claim.createdAt))) continue;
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
