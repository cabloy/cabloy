#!/usr/bin/env node
import { access, readFile } from 'node:fs/promises';
import { basename, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch {
    return null;
  }
}

async function resolveSuite(root, target) {
  const direct = resolve(root, target);
  return (await exists(direct)) ? direct : resolve(root, 'repo-specs', target);
}

function commandReferences(markdown) {
  const references = [];
  for (const match of markdown.matchAll(
    /\b(?:npm\s+run(?:\s+--silent)?|pnpm\s+--dir\s+([^\s`]+)\s+run)\s+([^\s`]+)/g,
  )) {
    references.push({ directory: match[1] ?? '.', script: match[2] });
  }
  return references;
}

function sourceReferences(markdown) {
  return [
    ...new Set(Array.from(markdown.matchAll(/`((?:vona|zova)\/[^`\s]+)`/g), match => match[1])),
  ];
}

export async function createSpecPreflight({ root = process.cwd(), target }) {
  const directory = await resolveSuite(root, target);
  const files = ['README.md', 'prd.md', 'srs.md', 'pdp-wbs.md', 'test-plan.md', 'progress.md'];
  const markdown = (
    await Promise.all(
      files.map(async file => {
        try {
          return await readFile(resolve(directory, file), 'utf8');
        } catch {
          return '';
        }
      }),
    )
  ).join('\n');
  const commandDiagnostics = [];
  for (const reference of commandReferences(markdown)) {
    const packagePath = resolve(root, reference.directory, 'package.json');
    const pkg = await readJson(packagePath);
    commandDiagnostics.push({
      code: pkg?.scripts?.[reference.script] ? 'observed-command' : 'planned-or-unchecked-command',
      command: `npm run ${reference.script}`,
      state: pkg?.scripts?.[reference.script] ? 'observed-existing' : 'planned-or-unchecked',
      message: pkg?.scripts?.[reference.script]
        ? `Referenced command script exists in ${relative(root, packagePath)}.`
        : `Referenced command script was not observed in ${relative(root, packagePath)}; treat it as planned until created and observed.`,
    });
  }
  const sources = [];
  for (const path of sourceReferences(markdown)) {
    sources.push({
      path,
      state: (await exists(resolve(root, path))) ? 'observed-existing' : 'proposed-or-unchecked',
    });
  }
  return {
    suite: basename(directory),
    directory: relative(root, directory) || '.',
    ok: true,
    commands: { ok: true, diagnostics: commandDiagnostics },
    sources,
    limitations:
      'Preflight checks referenced local command families and classifies source paths; it does not execute commands or approve design.',
  };
}

async function main(args) {
  const formatIndex = args.indexOf('--format');
  const format = formatIndex === -1 ? 'text' : args[formatIndex + 1];
  const target = args.find(arg => !arg.startsWith('-') && arg !== format);
  if (!target || !['text', 'json'].includes(format))
    throw new Error('Usage: spec:preflight <suite-or-directory> [--format text|json]');
  const result = await createSpecPreflight({ target });
  if (format === 'json') {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    process.stdout.write(`Suite: ${result.suite}\n`);
    process.stdout.write(`Preflight: ${result.ok ? 'passed' : 'blocked'}\n`);
    for (const item of result.commands.diagnostics)
      process.stdout.write(`[${item.code}] ${item.command}: ${item.message}\n`);
    for (const item of result.sources)
      process.stdout.write(`[source] ${item.state}: ${item.path}\n`);
  }
  if (!result.ok) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => {
    process.stderr.write(`spec:preflight failed: ${error.message}\n`);
    process.exitCode = 1;
  });
}
