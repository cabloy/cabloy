#!/usr/bin/env node
import { access, readFile } from 'node:fs/promises';
import { basename, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createNextWbsReport } from '../spec-execution/next-wbs.mjs';
import { auditPlanning } from './audit.mjs';
import { createSpecPreflight } from './preflight.mjs';

async function resolveSuite(root, target) {
  const direct = resolve(root, target);
  try {
    await access(direct);
    return direct;
  } catch {
    return resolve(root, 'repo-specs', target);
  }
}

function diagnostic(code, message, file = 'pdp-wbs.md', line = 1) {
  return { code, file, line, message };
}

export async function createSpecGenerationCheck({
  root = process.cwd(),
  target,
  lightweight = false,
  strictLanguage = false,
  strictLocale = false,
}) {
  const directory = await resolveSuite(root, target);
  const suite = basename(directory);
  const audit = await auditPlanning(directory, { root, lightweight, strictLanguage, strictLocale });
  const preflight = await createSpecPreflight({ root, target: directory });
  const blocking = audit.diagnostics.map(item => ({ ...item, gate: 'audit' }));
  let dispatch;
  try {
    const [wbs, progress] = await Promise.all([
      readFile(resolve(directory, 'pdp-wbs.md'), 'utf8'),
      readFile(resolve(directory, 'progress.md'), 'utf8'),
    ]);
    dispatch = createNextWbsReport({ suite, wbs, progress });
  } catch (error) {
    const item = diagnostic('dispatch-readiness', error.message);
    blocking.push({ ...item, gate: 'dispatch' });
    dispatch = { ok: false, error: error.message };
  }

  const warnings = [
    ...audit.warnings,
    ...(preflight.commands?.diagnostics ?? [])
      .filter(item => item.code === 'planned-or-unchecked-command')
      .map(item => ({ code: item.code, message: item.message })),
    ...(preflight.sources ?? [])
      .filter(item => item.state === 'proposed-or-unchecked')
      .map(item => ({ code: 'proposed-or-unchecked-source', message: item.path })),
  ];
  return {
    schemaVersion: 1,
    suite,
    directory: relative(root, directory) || '.',
    ok: blocking.length === 0 && preflight.ok,
    blocking,
    warnings,
    checks: {
      audit,
      preflight,
      dispatch,
    },
    limitations:
      'Read-only generation precheck; it validates planning structure, lifecycle/progress readiness, local links, command/source classification, and dispatch shape. It does not write records, execute commands, approve design, or prove implementation/evidence.',
  };
}

async function main(args) {
  let target;
  let format = 'text';
  let lightweight = false;
  let strictLanguage = false;
  let strictLocale = false;
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (value === '--format' && ['text', 'json'].includes(args[index + 1])) {
      format = args[++index];
    } else if (value === '--lightweight') {
      lightweight = true;
    } else if (value === '--strict-language') {
      strictLanguage = true;
    } else if (value === '--strict-locale') {
      strictLocale = true;
    } else if (!value.startsWith('-') && !target) {
      target = value;
    } else {
      throw new Error(
        'Usage: spec:generate:check <suite-or-directory> [--lightweight] [--strict-language] [--strict-locale] [--format text|json]',
      );
    }
  }
  if (!target) {
    throw new Error(
      'Usage: spec:generate:check <suite-or-directory> [--lightweight] [--strict-language] [--strict-locale] [--format text|json]',
    );
  }
  const result = await createSpecGenerationCheck({
    target,
    lightweight,
    strictLanguage,
    strictLocale,
  });
  if (format === 'json') {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    process.stdout.write(`Suite: ${result.suite}\n`);
    process.stdout.write(`Generation precheck: ${result.ok ? 'passed' : 'blocked'}\n`);
    for (const item of result.blocking)
      process.stdout.write(`${item.file}:${item.line} [${item.code}] ${item.message}\n`);
    for (const item of result.warnings)
      process.stdout.write(`[warning:${item.code}] ${item.message}\n`);
    process.stdout.write(`${result.limitations}\n`);
  }
  if (!result.ok) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => {
    process.stderr.write(`spec:generate:check failed: ${error.message}\n`);
    process.exitCode = 1;
  });
}
