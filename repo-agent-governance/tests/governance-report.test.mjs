import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

test('governance report includes routing, fixtures, reviews, and adapters', async () => {
  const module = await import('../tools/skill-audit/governance-report.mjs');
  const report = module.createGovernanceReport();
  assert.equal(report.schemaVersion, 1);
  assert.equal(report.skills.total, 15);
  assert.equal(report.routing.probes, 18);
  assert.equal(report.fixtures.passed, report.fixtures.total);
  assert.equal(report.review.overdue, 0);
  assert.ok(report.adapters.every(adapter => adapter.status === 'current'));
  assert.equal(report.commands.summary.missing, 0);
  assert.equal(report.commands.summary.wrapperIssues, 0);
  assert.equal(report.commands.summary.semanticIssues, 0);
  assert.equal(report.commands.summary.allowlistIssues, 0);
  assert.equal(report.commands.baseline.newReferences, 0);
});

test('governance report CLI supports JSON and text output', () => {
  const json = execFileSync(
    process.execPath,
    ['repo-agent-governance/tools/skill-audit/governance-report.mjs', '--json'],
    { encoding: 'utf8' },
  );
  assert.equal(JSON.parse(json).schemaVersion, 1);
  const text = execFileSync(
    process.execPath,
    ['repo-agent-governance/tools/skill-audit/governance-report.mjs'],
    { encoding: 'utf8' },
  );
  assert.match(text, /Governance report/);
  assert.match(text, /Behavior eval cases:/);
});

test('context report returns deterministic duplicate and similarity sections', async () => {
  const module = await import('../tools/skill-audit/context-report.mjs');
  const report = module.createContextReport();
  assert.equal(report.schemaVersion, 1);
  assert.equal(report.summary.skills, 15);
  assert.ok(Array.isArray(report.exactDuplicates));
  assert.ok(Array.isArray(report.similarPairs));
  assert.ok(report.summary.paragraphs > 0);
  assert.equal(report.summary.unallowlistedExactDuplicates, 0);
  assert.equal(
    report.summary.acceptedSimilarPairs,
    report.similarPairs.filter(pair => pair.allowlisted).length,
  );
  assert.equal(report.baseline.removedSimilarPairs, 0);
  assert.equal(report.summary.unresolvedSimilarPairs, 0);
  assert.equal(report.baseline.newSimilarPairs, 0);
});
