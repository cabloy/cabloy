#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const ENV_ROOTS = ['vona/env', 'zova/env'];
const LOCAL_ENV_PATTERN = /^\.env.*\.local$/;

function git(root, args) {
  return execFileSync('git', ['--literal-pathspecs', ...args], {
    cwd: root,
    encoding: 'utf8',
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
    git(root, ['ls-files', '--', ...ENV_ROOTS])
      .split('\n')
      .filter(Boolean),
  );
}

function checkIgnore(root, path) {
  try {
    execFileSync('git', ['check-ignore', '-q', '--no-index', '--', path], {
      cwd: root,
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

export function inspectEnvironmentBaselines(root = process.cwd()) {
  const resolvedRoot = resolve(root);
  const failures = [];
  const baselineFiles = [];
  const localFiles = [];

  let markerCount = 0;
  for (const marker of ['__CABLOY_BASIC__', '__CABLOY_START__']) {
    if (existsSync(join(resolvedRoot, marker))) markerCount += 1;
  }
  if (markerCount !== 1) failures.push('exactly one Cabloy edition marker is required');

  let tracked;
  try {
    tracked = trackedFiles(resolvedRoot);
  } catch (error) {
    failures.push(`unable to inspect Git tracking state: ${error.message}`);
    tracked = new Set();
  }

  for (const relativeRoot of ENV_ROOTS) {
    const directory = join(resolvedRoot, relativeRoot);
    if (!existsSync(directory) || !lstatSync(directory).isDirectory()) {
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
        if (!checkIgnore(resolvedRoot, path)) failures.push(`${path} must be ignored`);
      } else {
        baselineFiles.push(path);
        if (!tracked.has(path)) failures.push(`${path} must be tracked`);
      }
    }
  }

  return {
    root: resolvedRoot,
    baselineFiles,
    localFiles,
    failures,
    ok: failures.length === 0,
  };
}

function main() {
  const root = process.argv[2] ? resolve(process.argv[2]) : DEFAULT_ROOT;
  const report = inspectEnvironmentBaselines(root);
  if (report.ok) {
    process.stdout.write(
      `Environment baselines OK: ${report.baselineFiles.length} tracked non-local files; ${report.localFiles.length} ignored local files.\n`,
    );
    return;
  }
  process.stderr.write(
    `Environment baseline check failed:\n${report.failures.map(item => `- ${item}`).join('\n')}\n`,
  );
  process.exitCode = 1;
}

if (import.meta.main) main();
