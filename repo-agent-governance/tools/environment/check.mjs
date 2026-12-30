#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const ENV_ROOTS = ['vona/env', 'zova/env'];
const LOCAL_ENV_PATTERN = /^\.env.*\.local$/;

function git(root, args) {
  return execFileSync('git', ['-c', 'core.fsmonitor=false', '--literal-pathspecs', ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function listFiles(directory, relativeDirectory) {
  const entries = readdirSync(directory, { withFileTypes: true }).sort((left, right) =>
    left.name.localeCompare(right.name),
  );
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    const relativePath = `${relativeDirectory}/${entry.name}`;
    if (entry.isDirectory()) {
      files.push(...listFiles(path, relativePath));
    } else if (entry.isFile()) {
      files.push(relativePath);
    } else {
      throw new Error(`unsupported filesystem entry: ${relativePath}`);
    }
  }
  return files;
}

function trackedFiles(root) {
  return new Set(
    git(root, ['ls-files', '-z', '--', ...ENV_ROOTS])
      .split('\0')
      .filter(Boolean),
  );
}

function checkIgnore(root, path) {
  try {
    execFileSync(
      'git',
      ['-c', 'core.fsmonitor=false', 'check-ignore', '-q', '--no-index', '--', path],
      {
        cwd: root,
        env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
        stdio: 'ignore',
      },
    );
    return true;
  } catch {
    return false;
  }
}

function fallbackIgnore(root, path) {
  try {
    const ignore = join(root, '.gitignore');
    if (!lstatSync(ignore).isFile()) return false;
    const lines = readFileSync(ignore, 'utf8').split(/\r?\n/);
    return lines.some(
      line => line.trim() === '**/env/.env*.local' && /(?:^|\/)env\/\.env[^/]*\.local$/.test(path),
    );
  } catch {
    return false;
  }
}

export function inspectEnvironmentBaselines(
  root = process.cwd(),
  { allowUntracked = false, useGit } = {},
) {
  const resolvedRoot = resolve(root);
  const failures = [];
  const baselineFiles = [];
  const localFiles = [];
  const warnings = [];

  let markerCount = 0;
  for (const marker of ['__CABLOY_BASIC__', '__CABLOY_START__']) {
    if (existsSync(join(resolvedRoot, marker))) markerCount += 1;
  }
  if (markerCount !== 1) failures.push('exactly one Cabloy edition marker is required');

  let tracked = new Set();
  if (useGit !== false) {
    try {
      tracked = trackedFiles(resolvedRoot);
      useGit = true;
    } catch {
      if (allowUntracked && useGit === undefined) {
        warnings.push('Git tracking state unavailable; local ignore checks are provisional.');
        useGit = false;
      } else {
        failures.push('unable to inspect Git tracking state');
      }
    }
  }

  for (const relativeRoot of ENV_ROOTS) {
    const directory = join(resolvedRoot, relativeRoot);
    const parent = join(resolvedRoot, relativeRoot.split('/')[0]);
    if (
      !existsSync(parent) ||
      !lstatSync(parent).isDirectory() ||
      !existsSync(directory) ||
      !lstatSync(directory).isDirectory()
    ) {
      failures.push(`${relativeRoot} is missing`);
      continue;
    }
    let files;
    try {
      files = listFiles(directory, relativeRoot);
    } catch (error) {
      failures.push(error.message);
      continue;
    }
    if (!files.length) failures.push(`${relativeRoot} has no files`);
    const hasBaseline = files.some(
      path => basename(path).startsWith('.env') && !LOCAL_ENV_PATTERN.test(basename(path)),
    );
    if (!hasBaseline) failures.push(`${relativeRoot} has no non-local .env baseline files`);
    for (const path of files) {
      if (!basename(path).startsWith('.env')) continue;
      if (LOCAL_ENV_PATTERN.test(basename(path))) {
        localFiles.push(path);
        if (tracked.has(path)) failures.push(`${path} must not be tracked`);
        if (
          !(useGit === false
            ? allowUntracked && fallbackIgnore(resolvedRoot, path)
            : checkIgnore(resolvedRoot, path))
        ) {
          failures.push(`${path} must be ignored`);
        }
      } else {
        baselineFiles.push(path);
        if (!tracked.has(path)) {
          if (allowUntracked) {
            warnings.push(
              `${path} is present but not yet tracked; stage it before the baseline commit.`,
            );
          } else {
            failures.push(`${path} must be tracked`);
          }
        }
      }
    }
  }

  return {
    root: resolvedRoot,
    baselineFiles,
    localFiles,
    warnings,
    failures,
    ok: failures.length === 0,
  };
}

function main() {
  const args = process.argv.slice(2);
  const allowUntracked = args.includes('--allow-untracked');
  const rootArg = args.find(arg => !arg.startsWith('-'));
  const root = rootArg ? resolve(rootArg) : DEFAULT_ROOT;
  const report = inspectEnvironmentBaselines(root, { allowUntracked });
  if (report.ok) {
    process.stdout.write(
      `Environment baselines OK: ${report.baselineFiles.length} tracked non-local files; ${report.localFiles.length} ignored local files.\n`,
    );
    for (const warning of report.warnings) process.stdout.write(`Warning: ${warning}\n`);
    return;
  }
  process.stderr.write(
    `Environment baseline check failed:\n${report.failures.map(item => `- ${item}`).join('\n')}\n`,
  );
  process.exitCode = 1;
}

if (import.meta.main) main();
