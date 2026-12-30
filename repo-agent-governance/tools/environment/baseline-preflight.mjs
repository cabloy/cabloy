#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readSync,
  readdirSync,
  realpathSync,
} from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { inspectEnvironmentBaselines } from './check.mjs';

const DEFAULT_ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const GIT_OVERRIDES = [
  'GIT_DIR',
  'GIT_COMMON_DIR',
  'GIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_NAMESPACE',
  'GIT_CEILING_DIRECTORIES',
  'GIT_DISCOVERY_ACROSS_FILESYSTEM',
  'GIT_CONFIG',
  'GIT_CONFIG_COUNT',
  'GIT_CONFIG_PARAMETERS',
];
const TEXT_EXTENSIONS = new Set(
  '.css .html .js .json .md .mjs .sh .sql .ts .tsx .txt .vue .xml .yaml .yml'.split(' '),
);
const MAX_TEXT_BYTES = 1024 * 1024;
const DIRECTORIES = new Map([
  ['dependencies', new Set(['node_modules', 'vendor', '.pnpm-store', 'miniprogram_npm'])],
  [
    'build-output',
    new Set([
      'build',
      'coverage',
      'dist',
      'out',
      '.next',
      '.quasar',
      '.zova-rest',
      'test-results',
      'playwright-report',
      'blob-report',
    ]),
  ],
  ['runtime-data', new Set(['run', 'runtime', 'logs', '.app', '.vona', '.zova', 'docker-compose'])],
  ['caches', new Set(['.cache', 'cache', '.tmp', 'tmp', '.nx', '.rollup.cache'])],
  ['local-settings', new Set(['.idea', '.vscode', 'worktrees'])],
  ['potential-secrets', new Set(['secrets', 'credentials', '.ssh', '.aws', '.gnupg'])],
]);
const OPERATION_MARKERS = [
  'MERGE_HEAD',
  'CHERRY_PICK_HEAD',
  'REVERT_HEAD',
  'BISECT_LOG',
  'rebase-merge',
  'rebase-apply',
  'sequencer',
];

function git(root, args) {
  return spawnSync('git', ['-c', 'core.fsmonitor=false', '--literal-pathspecs', ...args], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    env: {
      ...process.env,
      LC_ALL: 'C',
      GIT_OPTIONAL_LOCKS: '0',
      GIT_TERMINAL_PROMPT: '0',
      GIT_NO_LAZY_FETCH: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function metadata(path) {
  try {
    return lstatSync(path);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return null;
  }
}

function hasGitMetadata(root) {
  for (let dir = root; ; dir = dirname(dir)) {
    if (metadata(join(dir, '.git'))) return true;
    if (dirname(dir) === dir) return false;
  }
}

function discoverGit(root) {
  const overrides = GIT_OVERRIDES.filter(name => Object.hasOwn(process.env, name));
  if (overrides.length) {
    return {
      state: 'setup-issue',
      revision: null,
      error: `Unsupported Git environment overrides: ${overrides.join(', ')}.`,
    };
  }
  const inside = git(root, ['rev-parse', '--is-inside-work-tree']);
  if (inside.status !== 0) {
    if (
      !inside.error &&
      /^fatal: not a git repository\b/.test(inside.stderr ?? '') &&
      !hasGitMetadata(root)
    ) {
      return { state: 'absent', revision: null };
    }
    return {
      state: 'setup-issue',
      revision: null,
      error:
        inside.error?.code === 'ENOENT'
          ? 'Git executable is unavailable.'
          : 'Git discovery failed; do not initialize this checkout.',
    };
  }
  if (inside.stdout.trim() !== 'true')
    return { state: 'setup-issue', revision: null, error: 'Not a Git worktree.' };
  const head = git(root, ['rev-parse', '--verify', '--quiet', 'HEAD^{commit}']);
  if (head.status === 0) return { state: 'existing', revision: head.stdout.trim() };
  const symbolic = git(root, ['symbolic-ref', '--quiet', 'HEAD']);
  if (symbolic.status === 0 && symbolic.stdout.trim().startsWith('refs/heads/')) {
    const ref = git(root, ['show-ref', '--exists', symbolic.stdout.trim()]);
    if (ref.status === 2) return { state: 'unborn', revision: null };
  }
  return {
    state: 'setup-issue',
    revision: null,
    error: 'Could not verify HEAD or confirm an unborn branch.',
  };
}

function classify(path) {
  const parts = path.toLowerCase().split('/');
  const name = parts.at(-1);
  if (parts.includes('.git')) return 'git-metadata';
  if (
    /^\.env.*\.local$/.test(name) ||
    /^(?:\.ds_store|settings\.local\.json|claude\.local\.md|\.cabloy-agent-governance-state\.json)$/.test(
      name,
    ) ||
    /^config.*\.local\.tsx?$/.test(name)
  ) {
    return 'local-settings';
  }
  if (
    (name.startsWith('.env') && !/^(?:vona|zova)\/env\//.test(path)) ||
    /^(?:\.npmrc|\.netrc|\.pypirc|\.git-credentials|credentials(?:\.|$)|secrets?(?:\.|$)|id_(?:rsa|ed25519))/.test(
      name,
    ) ||
    /\.(?:pem|key|p12|pfx|kdbx)$/.test(name)
  ) {
    return 'potential-secrets';
  }
  for (const [category, names] of DIRECTORIES) {
    if (parts.some(part => names.has(part))) return category;
  }
  if (parts.some(part => /^dist-|^\.zova-(?:rest-)?build-|^\.quasar-build-/.test(part)))
    return 'build-output';
  if (/\.(?:log|logs|rdb|sqlite3?|db)$/.test(name)) return 'runtime-data';
  return null;
}

function inventoryNoGit(root, prefix = '') {
  const entries = [];
  for (const entry of readdirSync(join(root, prefix), { withFileTypes: true })) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    const category = classify(path);
    if (category) {
      entries.push({ path, category });
    } else if (entry.isDirectory()) {
      if (metadata(join(root, path, '.git'))) entries.push({ path, category: 'nested-repository' });
      else entries.push(...inventoryNoGit(root, path));
    } else {
      entries.push({ path, category: entry.isFile() ? null : 'unsupported-entry' });
    }
  }
  return entries;
}

function gitPaths(root, args) {
  const result = git(root, args);
  if (result.status !== 0 || result.stdout.includes('\uFFFD'))
    throw new Error('Git path inventory could not be read safely.');
  return result.stdout.split('\0').filter(Boolean);
}

function classifyGitPath(root, path) {
  const category = classify(path);
  if (category) return category;
  const parts = path.split('/');
  if (parts.some(part => !part || part === '..' || part === '.')) return 'unsupported-entry';
  let current = root;
  for (const [index, part] of parts.entries()) {
    current = join(current, part);
    const stat = metadata(current);
    if (!stat || !(index === parts.length - 1 ? stat.isFile() : stat.isDirectory()))
      return 'unsupported-entry';
  }
  return null;
}

function operationMarkers(root) {
  return OPERATION_MARKERS.filter(marker => {
    const result = git(root, ['rev-parse', '--git-path', marker]);
    if (result.status !== 0) throw new Error('Unable to inspect active Git operations.');
    return metadata(resolve(root, result.stdout.trimEnd())) !== null;
  });
}

function canCheckWhitespace(path) {
  return (
    TEXT_EXTENSIONS.has(extname(path).toLowerCase()) &&
    !path.split('/').some(part => /^\.env/i.test(part) || part.toLowerCase() === 'env')
  );
}

function inspectText(root, path) {
  // Check only ordinary files; never follow a final symlink or open shared hardlinks.
  const target = join(root, path);
  const before = metadata(target);
  if (!before?.isFile() || before.nlink !== 1 || before.size > MAX_TEXT_BYTES) return null;
  const fd = openSync(target, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(fd);
    if (
      !stat.isFile() ||
      stat.dev !== before.dev ||
      stat.ino !== before.ino ||
      stat.nlink !== 1 ||
      stat.size > MAX_TEXT_BYTES
    ) {
      return null;
    }
    const bytes = Buffer.alloc(stat.size + 1);
    const size = readSync(fd, bytes, 0, bytes.length, 0);
    if (size !== stat.size || bytes.subarray(0, size).includes(0)) return null;
    const text = new TextDecoder('utf-8', { fatal: true });
    let content;
    try {
      content = text.decode(bytes.subarray(0, size));
    } catch {
      return null;
    }
    const lines = content.replace(/\r\n/g, '\n').split('\n');
    if (!lines.at(-1)) lines.pop();
    return lines.filter(line => /[ \t]+$/.test(line)).length + Number(lines.at(-1) === '');
  } finally {
    closeSync(fd);
  }
}

function whitespaceSummary(root, state, candidates, staged) {
  if (state === 'existing') {
    // Inspect only additions and modifications to eligible staged paths, never
    // the worktree or historical descendants deleted in a directory-to-file swap.
    const eligible = new Set(candidates);
    const paths = staged.filter(path => eligible.has(path) && canCheckWhitespace(path));
    let newlyIntroduced = 0;
    for (let i = 0; i < paths.length; i += 64) {
      const result = git(root, [
        'diff',
        '--cached',
        '--check',
        '--diff-filter=AM',
        '--no-ext-diff',
        '--no-textconv',
        '--no-renames',
        'HEAD',
        '--',
        ...paths.slice(i, i + 64),
      ]);
      if (![0, 2].includes(result.status) || result.error || result.stderr)
        throw new Error('Unable to summarize staged whitespace safely.');
      // Git may print the offending line. Retain diagnostic counts only.
      const count = result.stdout
        .split('\n')
        .filter(line =>
          /:\d+: (?:trailing whitespace|new blank line at EOF|space before tab in indent|indent with spaces|tab in indent|CR at EOL)\.?$/.test(
            line,
          ),
        ).length;
      if (result.status !== 0 && !count) {
        throw new Error(
          'Staged diff check reported a non-whitespace problem; review it separately.',
        );
      }
      newlyIntroduced += count;
    }
    return {
      comparison: 'staged-delta-against-head',
      inherited: null,
      newlyIntroduced,
      checkedPaths: paths.length,
    };
  }
  let inherited = 0;
  let checkedPaths = 0;
  let skippedTextPaths = 0;
  for (const path of candidates.filter(canCheckWhitespace)) {
    const count = inspectText(root, path);
    if (count === null) {
      skippedTextPaths++;
    } else {
      inherited += count;
      checkedPaths++;
    }
  }
  return {
    comparison: 'initial-worktree-snapshot',
    inherited,
    newlyIntroduced: null,
    checkedPaths,
    skippedTextPaths,
  };
}

export function createGitBaselinePreflight(root = process.cwd()) {
  const blocking = [];
  const warnings = [];
  const inventory = { candidates: [], excluded: [] };
  const environment = {
    baselineFiles: [],
    localFiles: [],
    warnings: [],
    failures: [],
    ok: false,
    provisional: false,
  };
  let gitState = { state: 'setup-issue', revision: null };
  let whitespace = {
    comparison: 'not-checked',
    inherited: null,
    newlyIntroduced: null,
    checkedPaths: 0,
  };
  const gitInfo = { activeOperations: [], staged: [], untracked: [], unmerged: [] };
  try {
    const directory = realpathSync(resolve(root));
    gitState = discoverGit(directory);
    if (gitState.state === 'setup-issue') {
      blocking.push(gitState.error);
    } else {
      let entries;
      const initial = gitState.state !== 'existing';
      if (gitState.state === 'absent') {
        entries = inventoryNoGit(directory);
        warnings.push(
          'Git is absent; ignore rules and candidate eligibility are provisional. Check them again in the approved worktree before staging.',
        );
      } else {
        const tracked = gitPaths(directory, ['ls-files', '-z', '--cached', '--', '.']);
        gitInfo.untracked = gitPaths(directory, [
          'ls-files',
          '-z',
          '--others',
          '--exclude-standard',
          '--',
          '.',
        ]).sort();
        gitInfo.staged = [
          ...new Set(
            initial
              ? tracked
              : gitPaths(directory, [
                  'diff',
                  '--cached',
                  '--name-only',
                  '--no-ext-diff',
                  '--no-textconv',
                  '--no-renames',
                  '--relative',
                  '-z',
                  'HEAD',
                  '--',
                  '.',
                ]),
          ),
        ];
        gitInfo.staged.sort();
        gitInfo.unmerged = [
          ...new Set(
            gitPaths(directory, ['ls-files', '-z', '--unmerged', '--', '.']).map(record =>
              record.slice(record.indexOf('\t') + 1),
            ),
          ),
        ];
        gitInfo.unmerged.sort();
        gitInfo.activeOperations = operationMarkers(directory);
        if (gitInfo.activeOperations.length)
          blocking.push(`Active Git operation: ${gitInfo.activeOperations.join(', ')}.`);
        if (gitInfo.unmerged.length)
          blocking.push('Unmerged paths require resolution before baseline review.');
        if (initial && gitInfo.staged.length) {
          blocking.push(
            'The unborn branch already has index entries; review their ownership before preparing a baseline.',
          );
        }
        entries = Array.from(new Set([...tracked, ...gitInfo.untracked]), path => ({
          path,
          category: classifyGitPath(directory, path),
        }));
      }
      for (const { path, category } of entries) {
        if (category) inventory.excluded.push({ path, category });
        else inventory.candidates.push(path);
      }
      inventory.candidates.sort();
      inventory.excluded.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
      const {
        baselineFiles,
        localFiles,
        failures,
        warnings: envWarnings,
        ok,
      } = inspectEnvironmentBaselines(directory, {
        allowUntracked: initial,
        useGit: gitState.state !== 'absent',
      });
      Object.assign(environment, {
        baselineFiles,
        localFiles,
        failures,
        warnings: envWarnings,
        ok,
        provisional: initial,
      });
      blocking.push(...failures);
      warnings.push(...envWarnings);
      if (initial && gitState.state === 'unborn') {
        for (const path of baselineFiles) {
          if (!inventory.candidates.includes(path))
            blocking.push(`${path} must be eligible for the explicit baseline manifest.`);
        }
      }
      if (!gitInfo.unmerged.length) {
        whitespace = whitespaceSummary(
          directory,
          gitState.state,
          inventory.candidates,
          gitInfo.staged,
        );
      }
      if (whitespace.inherited || whitespace.newlyIntroduced) {
        warnings.push(
          'Whitespace findings are an advisory summary, not proof of a reviewed baseline.',
        );
      }
    }
  } catch (error) {
    blocking.push(error.code ? `Unable to inspect baseline input (${error.code}).` : error.message);
  }
  return {
    schemaVersion: 1,
    ok: blocking.length === 0,
    git: { ...gitState, ...gitInfo },
    decisionRequired:
      gitState.state === 'absent' ||
      (gitState.state === 'unborn' && inventory.candidates.length > 0),
    inventory,
    manifestHash: createHash('sha256').update(JSON.stringify(inventory.candidates)).digest('hex'),
    environment,
    whitespace,
    blocking,
    warnings,
    limitations:
      'Candidate names only; not a reviewed manifest, content digest, secret scan, or authorization. Environment files are checked by name only. Existing HEAD whitespace covers staged changes only, not unstaged or untracked changes; without HEAD there is no new-change comparison.',
  };
}

function main() {
  const { values, positionals } = parseArgs({
    options: { format: { type: 'string' } },
    allowPositionals: true,
  });
  const format = values.format ?? 'text';
  if (positionals.length > 1 || !['text', 'json'].includes(format))
    throw new Error('Usage: git:baseline:preflight [root] [--format text|json]');
  const report = createGitBaselinePreflight(positionals[0] ?? DEFAULT_ROOT);
  if (format === 'json') {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    const {
      git: { state },
      inventory: { candidates, excluded },
      whitespace,
      blocking,
      warnings,
    } = report;
    process.stdout.write(
      `Git state: ${state}\nBaseline preflight: ${report.ok ? 'passed' : 'blocked'}\nCandidates: ${candidates.length}; exclusions: ${excluded.length}\n`,
    );
    process.stdout.write(
      `Whitespace (${whitespace.comparison}): inherited=${whitespace.inherited ?? 'not compared'}, new=${whitespace.newlyIntroduced ?? 'not compared'}\n`,
    );
    for (const item of blocking) process.stdout.write(`Blocking: ${JSON.stringify(item)}\n`);
    for (const item of warnings) process.stdout.write(`Warning: ${JSON.stringify(item)}\n`);
    process.stdout.write(`${report.limitations}\n`);
  }
  if (!report.ok) process.exitCode = 1;
}

if (import.meta.main) {
  try {
    main();
  } catch {
    process.stderr.write('Usage: git:baseline:preflight [root] [--format text|json]\n');
    process.exitCode = 1;
  }
}
