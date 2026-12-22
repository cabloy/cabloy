import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

test('command report resolves current references and has no unresolved missing commands', async () => {
  const module = await import('../tools/skill-audit/command-report.mjs');
  const report = module.createCommandReport();
  assert.equal(report.schemaVersion, 1);
  assert.ok(report.summary.total > 0);
  assert.equal(report.summary.missing, 0);
  assert.ok(report.summary.editionSpecific >= 0);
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
