import { execSync } from 'node:child_process';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import {
  copyFileSync,
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { updateBaseAppName } from './initAppName.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');
const VONA_DIR = resolve(ROOT_DIR, 'vona');
const ZOVA_DIR = resolve(ROOT_DIR, 'zova');
const REPO_DOCS_DIR = resolve(ROOT_DIR, 'repo-docs');
const NODE_VERSION = '24.11.0';
const PNPM_VERSION = '12.14.0';
const VERSION_MARKER_FILE = '.cabloy-version';

// --- Helpers ---

function generatePassword(length: number, exclude: string): string {
  const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const digits = '0123456789';
  const symbols = '!@#%^&*()_+-=[]{}|;:,.<>?/~`';
  const pool = (upper + lower + digits + symbols).split('').filter(c => !exclude.includes(c));
  const bytes = randomBytes(length);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += pool[bytes[i] % pool.length];
  }
  return result;
}

function exec(cmd: string, cwd = ROOT_DIR): void {
  execSync(cmd, { stdio: 'inherit', cwd });
}

function execQuiet(cmd: string, cwd = ROOT_DIR): string {
  return execSync(cmd, { stdio: 'pipe', cwd }).toString();
}

function pnpmInstall(cwd = ROOT_DIR, options: { frozenLockfile?: boolean } = {}): void {
  const frozenFlag =
    options.frozenLockfile === false ? '--no-frozen-lockfile' : '--frozen-lockfile';
  exec(`pnpm install --config.confirmModulesPurge=false ${frozenFlag}`, cwd);
}

function checkNode(): void {
  const version = process.versions.node;
  const current = version.split('.').map(Number);
  const minimum = NODE_VERSION.split('.').map(Number);
  for (let i = 0; i < minimum.length; i++) {
    if (current[i] > minimum[i]) return;
    if (current[i] < minimum[i]) {
      throw new Error(`Node.js should >= ${NODE_VERSION}, current: ${version}`);
    }
  }
}

function checkPnpm(): void {
  const version = execQuiet('pnpm --version').trimEnd();
  const [major, minor] = version.split('.').map(item => Number.parseInt(item, 10) || 0);
  const lowerMajor = major < 12;
  const lowerMinor = major === 12 && minor < 14;
  if (lowerMajor || lowerMinor) {
    throw new Error(`pnpm should >= ${PNPM_VERSION}, current: ${version}`);
  }
}

function deleteGitkeepFiles(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      deleteGitkeepFiles(fullPath);
    } else if (entry.name === '.gitkeep') {
      rmSync(fullPath);
    }
  }
}

function isValidVersion(version: string): boolean {
  return /^\d+\.\d+\.\d+$/.test(version);
}

function readPackageVersion(): string {
  const filePath = resolve(ROOT_DIR, 'package.json');
  const packageContent = JSON.parse(readFileSync(filePath, 'utf-8')) as { version?: string };
  const version = packageContent.version?.trim();
  if (!version || !isValidVersion(version)) {
    throw new Error(`Invalid Cabloy version in package.json: ${version ?? '<missing>'}`);
  }
  return version;
}

function readVersionMarker(): string | undefined {
  const filePath = resolve(ROOT_DIR, VERSION_MARKER_FILE);
  if (!existsSync(filePath)) return undefined;
  const version = readFileSync(filePath, 'utf-8').trim();
  if (!version) return undefined;
  if (!isValidVersion(version)) {
    throw new Error(`Invalid Cabloy version marker: ${version}`);
  }
  return version;
}

function resolveVersionMarker(): string {
  const versionFromEnv = process.env.CABLOY_VERSION?.trim();
  if (versionFromEnv) {
    if (!isValidVersion(versionFromEnv)) {
      throw new Error(`Invalid CABLOY_VERSION: ${versionFromEnv}`);
    }
    return versionFromEnv;
  }
  return readVersionMarker() ?? readPackageVersion();
}

function writeVersionMarker(): void {
  const version = resolveVersionMarker();
  const filePath = resolve(ROOT_DIR, VERSION_MARKER_FILE);
  writeFileSync(filePath, `${version}\n`);
  // eslint-disable-next-line
  console.log(`[init] Marked Cabloy version: ${version}`);
}

function seedVonaZovaRestWorkspaceDependencies(pkgPath: string): void {
  // `package.original.json` intentionally keeps Vona close to a minimal bootstrap state.
  // During `npm run init`, seed the generated `.zova-rest/*` workspace dependencies back into
  // `vona/package.json` before the first install so pnpm sees the `zova -> zova-core`
  // dependency chain and applies the workspace patch instead of reporting it as unused.
  const zovaRestWorkspaceDir = resolve(VONA_DIR, '.zova-rest');
  if (!existsSync(zovaRestWorkspaceDir)) return;
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8')) as {
    dependencies?: Record<string, string>;
  };
  pkg.dependencies ??= {};
  let changed = false;
  for (const entry of readdirSync(zovaRestWorkspaceDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const depName = `zova-rest-${entry.name}`;
    const depValue = 'workspace:^';
    if (pkg.dependencies[depName] === depValue) continue;
    pkg.dependencies[depName] = depValue;
    changed = true;
  }
  if (!changed) return;
  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
  // eslint-disable-next-line
  console.log('[init] Seeded Vona .zova-rest dependencies');
}

// --- Step 0: Set APP_NAME in base .env files ---

function setAppName(): void {
  updateBaseAppName(ROOT_DIR);
  // if (updateBaseAppName(ROOT_DIR)) return;
  // eslint-disable-next-line
  // console.log('[init] Linked Git worktree detected; preserving base APP_NAME defaults');
}

// --- Step A: Generate vona/env/.env.prod.local ---

function generateEnvProdLocal(): void {
  const filePath = resolve(ROOT_DIR, 'vona/env/.env.prod.local');
  if (existsSync(filePath)) {
    // eslint-disable-next-line
    console.log('[init] vona/env/.env.prod.local already exists, skipping');
    return;
  }
  const serverKeys = `vona_${randomUUID()}_${Date.now()}_${randomInt(100, 10000)}`;
  const content = `SERVER_KEYS = ${serverKeys}\n`;
  writeFileSync(filePath, content);
  // eslint-disable-next-line
  console.log('[init] Generated vona/env/.env.prod.local');
}

// --- Step B: Generate vona/env/.env.prod.docker.local + docker-compose.yml ---

function generateEnvProdDockerLocal(): void {
  const envFilePath = resolve(ROOT_DIR, 'vona/env/.env.prod.docker.local');
  if (existsSync(envFilePath)) {
    // eslint-disable-next-line
    console.log('[init] vona/env/.env.prod.docker.local already exists, skipping');
    return;
  }

  const exclude = '\\\'"$';
  const pgPassword = generatePassword(16, exclude);
  const mysqlPassword = generatePassword(16, exclude);
  const mysqlRootPassword = generatePassword(16, exclude);

  // Write .env.prod.docker.local
  const envContent = `DATABASE_CLIENT_PG_PASSWORD = ${pgPassword}\nDATABASE_CLIENT_MYSQL_PASSWORD = ${mysqlPassword}\n`;
  writeFileSync(envFilePath, envContent);
  // eslint-disable-next-line
  console.log('[init] Generated vona/env/.env.prod.docker.local');

  // Copy docker-compose-original directory to docker-compose
  const composeDirOriginal = resolve(ROOT_DIR, 'vona/docker-compose-original');
  const composeDirTarget = resolve(ROOT_DIR, 'vona/docker-compose');
  if (!existsSync(composeDirTarget)) {
    cpSync(composeDirOriginal, composeDirTarget, {
      recursive: true,
      filter: src => !src.includes('.DS_Store') && !src.endsWith('docker-compose.original.yml'),
    });
    deleteGitkeepFiles(composeDirTarget);
    // eslint-disable-next-line
    console.log('[init] Generated vona/docker-compose directory');
  } else {
    // eslint-disable-next-line
    console.log('[init] vona/docker-compose directory already exists, skipping');
  }

  // Generate docker-compose.yml from template
  const composeOriginalPath = resolve(
    ROOT_DIR,
    'vona/docker-compose-original/docker-compose.original.yml',
  );
  const composeFilePath = resolve(ROOT_DIR, 'vona/docker-compose/docker-compose.yml');
  let composeContent = readFileSync(composeOriginalPath, 'utf-8');
  composeContent = composeContent.replace(
    /POSTGRES_PASSWORD:\s*'<placeholder>'/,
    `POSTGRES_PASSWORD: '${pgPassword}'`,
  );
  composeContent = composeContent.replace(
    /MYSQL_ROOT_PASSWORD:\s*'<placeholder>'/,
    `MYSQL_ROOT_PASSWORD: '${mysqlRootPassword}'`,
  );
  composeContent = composeContent.replace(
    /MYSQL_PASSWORD:\s*'<placeholder>'/,
    `MYSQL_PASSWORD: '${mysqlPassword}'`,
  );
  writeFileSync(composeFilePath, composeContent);
  // eslint-disable-next-line
  console.log('[init] Generated vona/docker-compose/docker-compose.yml');
}

// --- Step C: init:vona ---

function initVona(): void {
  // eslint-disable-next-line
  console.log('[init] Initializing vona...');
  const pkgPath = resolve(VONA_DIR, 'package.json');
  // if (!existsSync(pkgPath)) {
  copyFileSync(resolve(VONA_DIR, 'package.original.json'), pkgPath);
  seedVonaZovaRestWorkspaceDependencies(pkgPath);
  pnpmInstall(VONA_DIR, { frozenLockfile: false });
  // }
  exec('npm run vona :tools:deps');
}

// --- Step D: init:zova ---

function initZova(): void {
  // eslint-disable-next-line
  console.log('[init] Initializing zova...');
  const pkgPath = resolve(ZOVA_DIR, 'package.json');
  // if (!existsSync(pkgPath)) {
  copyFileSync(resolve(ZOVA_DIR, 'package.original.json'), pkgPath);
  pnpmInstall(ZOVA_DIR, { frozenLockfile: false });
  // }
  exec('npm run zova :tools:deps');
}

// --- Step E: buildSsrZovaAll ---

function buildSsrZovaAll(): void {
  // eslint-disable-next-line
  console.log('[init] Building all zova SSR flavors...');
  exec('npm run build:zova:all');
}

// --- Step F: cleanupWorkspaceYaml ---

function cleanupWorkspaceYaml(): void {
  const subProjects = ['vona', 'zova'];
  for (const sub of subProjects) {
    const yamlPath = resolve(ROOT_DIR, sub, 'pnpm-workspace.yaml');
    if (!existsSync(yamlPath)) continue;
    let content = readFileSync(yamlPath, 'utf-8');
    const lines = content.split('\n');
    const filtered = lines.filter(line => {
      const trimmed = line.trim();
      if (trimmed === "'packages-docs'" || trimmed === 'packages-docs') return false;
      return true;
    });
    content = filtered.join('\n');
    writeFileSync(yamlPath, content);
    // eslint-disable-next-line
    console.log(`[init] Cleaned up ${sub}/pnpm-workspace.yaml`);
  }
}

// --- Step G: init:repo-docs ---

function initRepoDocs(): void {
  const pkgPath = resolve(REPO_DOCS_DIR, 'package.json');
  if (!existsSync(pkgPath)) return;
  // eslint-disable-next-line
  console.log('[init] Initializing repo-docs...');
  pnpmInstall(REPO_DOCS_DIR);
}

// --- Main ---

checkNode();
// npm omits the root lockfile from published packages. Check before `pnpm --version`
// can create a lockfile that only records pnpm itself, not the project dependencies.
const hasRootLockfile = existsSync(resolve(ROOT_DIR, 'pnpm-lock.yaml'));
checkPnpm();
exec('node scripts/bootstrapAgentGovernance.mjs');
pnpmInstall(ROOT_DIR, { frozenLockfile: hasRootLockfile });
setAppName();
generateEnvProdLocal();
generateEnvProdDockerLocal();
cleanupWorkspaceYaml();
initZova();
buildSsrZovaAll();
initVona();
initRepoDocs();
writeVersionMarker();
// eslint-disable-next-line
console.log('[init] Done!');
// eslint-disable-next-line
console.log(
  [
    '',
    '=== Before your first development startup ===',
    'Prepare the development database before running npm run dev:',
    '',
    '  npm run db:reset',
    '',
    'Warning: db:reset deletes managed development data and application-owned Redis state.',
    'Stop processes using the same database and Redis namespace before running it.',
    'If your development database is already prepared, skip reset to keep existing data.',
    '',
  ].join('\n'),
);
