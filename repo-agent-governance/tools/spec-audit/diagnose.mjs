#!/usr/bin/env node
import { access, readFile } from 'node:fs/promises';
import { basename, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseWbs } from '../spec-charts/spec-parser.mjs';
import { createNextWbsReport } from '../spec-execution/next-wbs.mjs';
import { auditPlanning } from './audit.mjs';
import { createSpecPreflight } from './preflight.mjs';

const AUTHORITY_CODES = new Set([
  'duplicate-ownership',
  'semantic-scope',
  'semantic-dependency',
  'semantic-metadata',
  'traceability-incoming',
  'traceability-outgoing',
  'undefined-reference',
  'missing-definition',
  'missing-progress',
  'unknown-progress',
  'status-conflict',
  'dependency-state',
  'traceability-mode',
  'completion-mode',
]);

const SYNTAX_CODES = new Set(['link-format', 'link-target', 'link-fragment', 'link-reference']);

function repairClass(code) {
  if (SYNTAX_CODES.has(code)) return 'syntax-only';
  if (AUTHORITY_CODES.has(code)) return 'authority-changing';
  return 'review-required';
}

async function resolveSuite(root, target) {
  const direct = resolve(root, target);
  try {
    await access(direct);
    return direct;
  } catch {
    return resolve(root, 'repo-specs', target);
  }
}

function impactedTasks(tasks, ids) {
  const impacted = new Set(ids.filter(id => tasks.some(task => task.id === id)));
  let changed = true;
  while (changed) {
    changed = false;
    for (const task of tasks) {
      if (task.dependencyIds.some(id => impacted.has(id)) && !impacted.has(task.id)) {
        impacted.add(task.id);
        changed = true;
      }
    }
  }
  return [...impacted];
}

export async function createSpecDiagnosis({ root = process.cwd(), target }) {
  const directory = await resolveSuite(root, target);
  const suite = basename(directory);
  const records = {
    wbs: await readFile(resolve(directory, 'pdp-wbs.md'), 'utf8'),
    progress: await readFile(resolve(directory, 'progress.md'), 'utf8'),
  };
  const audit = await auditPlanning(directory, { root });
  const preflight = await createSpecPreflight({ root, target: directory });
  let parsed = { tasks: [] };
  const diagnostics = audit.diagnostics.map(item => ({
    ...item,
    repairClass: repairClass(item.code),
    affectedIds: item.id?.startsWith('WBS-') ? [item.id] : [],
  }));
  try {
    parsed = parseWbs(records.wbs, { file: 'pdp-wbs.md' });
  } catch (error) {
    diagnostics.push({
      code: 'wbs-parse',
      file: 'pdp-wbs.md',
      line: 1,
      message: error.message,
      repairClass: 'authority-changing',
      affectedIds: [],
    });
  }

  let selector;
  try {
    selector = createNextWbsReport({ suite, wbs: records.wbs, progress: records.progress });
  } catch (error) {
    selector = { ok: false, error: error.message };
    diagnostics.push({
      code: 'selector-disagreement',
      file: 'pdp-wbs.md',
      line: 1,
      message: error.message,
      repairClass: 'authority-changing',
      affectedIds: [],
    });
  }

  const ids = diagnostics.flatMap(item => item.affectedIds ?? []);
  const affectedTasks = impactedTasks(parsed.tasks, ids);
  for (const diagnostic of diagnostics) {
    diagnostic.affectedTasks = [...new Set([...(diagnostic.affectedIds ?? []), ...affectedTasks])];
  }

  const classes = new Set(diagnostics.map(item => item.repairClass));
  return {
    suite,
    directory: relative(root, directory) || '.',
    revision: process.env.GIT_COMMIT ?? 'not recorded',
    ok: audit.ok && selector.ok !== false && preflight.ok,
    repairClass: classes.has('authority-changing')
      ? 'authority-changing'
      : classes.has('syntax-only')
        ? 'syntax-only'
        : 'none',
    diagnostics,
    affectedTasks,
    selector,
    preflight,
    approvalDomain: classes.has('authority-changing')
      ? 'cabloy-spec-generation (generation/design approval as applicable)'
      : diagnostics.length
        ? 'coordinator review'
        : 'none',
    rerun: [
      `npm run spec:check -- ${target} --format json`,
      `npm run spec:charts -- ${target}`,
      `npm run spec:charts:check -- ${target}`,
      `npm run spec:next -- ${target} --json`,
    ],
    limitations: audit.limitations,
  };
}

async function main(args) {
  const formatIndex = args.indexOf('--format');
  const format = formatIndex === -1 ? 'text' : args[formatIndex + 1];
  const unsupported = args.filter(
    (arg, index) => arg.startsWith('-') && arg !== '--format' && index !== formatIndex + 1,
  );
  const target = args.find((arg, index) => !arg.startsWith('-') && index !== formatIndex + 1);
  if (unsupported.length || !target || !['text', 'json'].includes(format)) {
    throw new Error('Usage: spec:diagnose <suite-or-directory> [--format text|json]');
  }
  const result = await createSpecDiagnosis({ target });
  if (format === 'json') {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    if (!result.ok) process.exitCode = 1;
    return;
  }
  process.stdout.write(`Suite: ${result.suite}\n`);
  process.stdout.write(`Readiness: ${result.ok ? 'passed' : 'blocked'}\n`);
  process.stdout.write(`Repair class: ${result.repairClass}\n`);
  process.stdout.write(`Affected tasks: ${result.affectedTasks.join(', ') || 'none'}\n`);
  for (const item of result.diagnostics) {
    process.stdout.write(
      `${item.file}:${item.line} [${item.code}] ${item.repairClass} ${item.message}\n`,
    );
  }
  process.stdout.write(`Approval domain: ${result.approvalDomain}\n`);
  process.stdout.write(`Rerun: ${result.rerun.join(' ; ')}\n`);
  if (!result.ok) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => {
    process.stderr.write(`spec:diagnose failed: ${error.message}\n`);
    process.exitCode = 1;
  });
}
