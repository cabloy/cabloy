import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test } from 'node:test';

import { auditPlanning } from '../tools/spec-audit/audit.mjs';
import { createSpecDiagnosis } from '../tools/spec-audit/diagnose.mjs';
import { createNextWbsReport } from '../tools/spec-execution/next-wbs.mjs';

const ROOT = resolve('repo-agent-governance/tests/fixtures');

async function replay(name) {
  const directory = resolve(ROOT, name);
  const [wbs, progress] = await Promise.all([
    readFile(resolve(directory, 'pdp-wbs.md'), 'utf8'),
    readFile(resolve(directory, 'progress.md'), 'utf8'),
  ]);
  return {
    audit: await auditPlanning(directory, { root: resolve('.') }),
    diagnosis: await createSpecDiagnosis({ root: resolve('.'), target: directory }),
    next: () => createNextWbsReport({ suite: 'a-library', wbs, progress }),
  };
}

test('initial a-library replay blocks audit, diagnosis, and dispatch', async () => {
  const result = await replay('a-library-initial');
  assert.equal(result.audit.ok, false);
  assert.ok(result.audit.diagnostics.some(item => item.code === 'semantic-scope'));
  assert.equal(result.diagnosis.ok, false);
  assert.equal(result.diagnosis.repairClass, 'authority-changing');
  assert.throws(
    result.next,
    /resource-field must be backend-only|frontend, renderer, or consumer work/,
  );
});

test('4620791 a-library replay passes audit, diagnosis, and dispatch readiness', async () => {
  const result = await replay('a-library-repaired');
  assert.equal(result.audit.ok, true, JSON.stringify(result.audit.diagnostics));
  assert.ok(!result.audit.diagnostics.some(item => item.code === 'link-target'));
  assert.ok(!result.audit.diagnostics.some(item => item.code === 'canonical-anchor'));
  assert.equal(result.diagnosis.ok, true, JSON.stringify(result.diagnosis.diagnostics));
  const report = result.next();
  assert.equal(report.next.id, 'WBS-LIB-20-01');
  assert.equal(report.finished, false);
});
