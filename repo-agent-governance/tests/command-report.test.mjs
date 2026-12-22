import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('command report resolves current references and has no unresolved missing commands', async () => {
  const module = await import('../tools/skill-audit/command-report.mjs');
  const report = module.createCommandReport();
  assert.equal(report.schemaVersion, 1);
  assert.ok(report.summary.total > 0);
  assert.equal(report.summary.missing, 0);
  assert.equal(report.summary.wrapperIssues, 0);
  assert.equal(report.summary.semanticIssues, 0);
  assert.equal(report.summary.allowlistIssues, 0);
  assert.equal(report.baseline.newReferences, 0);
  assert.ok(report.summary.editionSpecific >= 0);
});

test('semantic checks detect a broken coordinator and tsc order', async () => {
  const { semanticChecks } = await import('../tools/skill-audit/command-report.mjs');
  const issues = semanticChecks(
    {
      'deps:vona': 'pnpm --dir vona run vona :tools:deps',
      'deps:zova': 'pnpm --dir zova run zova :tools:deps',
      'tsc': 'npm run tsc:vona && npm run tsc:zova',
      'build:zova:web': 'npm run build:ssr:cabloyBasicWeb',
    },
    {},
    {
      'build:ssr:demo': 'npm run build:isolated -- --operation ssr demo',
      'build:rest:demo': 'npm run build:rest:demo',
    },
  );
  assert.ok(issues.some(issue => issue.type === 'build-coordinator'));
  assert.ok(issues.some(issue => issue.type === 'root-wrapper' && issue.command === 'tsc'));
  assert.ok(issues.some(issue => issue.type === 'paired-build'));
});

test('command context fixtures match manifest semantics', async () => {
  const report = (await import('../tools/skill-audit/command-report.mjs')).createCommandReport();
  const fixture = JSON.parse(
    readFileSync('repo-agent-governance/evals/commands/command-context.json', 'utf8'),
  );
  for (const item of fixture.cases) {
    const found = report.references.find(
      reference => reference.context === item.context && reference.command === item.command,
    );
    if (item.expectedStatus === 'edition-specific') assert.ok(found?.editionSpecific);
    else assert.equal(found?.status, item.expectedStatus, item.id);
  }
});

test('command report supports JSON and text output', () => {
  const json = execFileSync(
    process.execPath,
    ['repo-agent-governance/tools/skill-audit/command-report.mjs', '--json'],
    { encoding: 'utf8' },
  );
  assert.equal(JSON.parse(json).schemaVersion, 1);
  const text = execFileSync(
    process.execPath,
    ['repo-agent-governance/tools/skill-audit/command-report.mjs'],
    { encoding: 'utf8' },
  );
  assert.match(text, /Command reference report/);
  assert.match(text, /Missing: 0/);
});
