import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { test } from 'node:test';

import { createSpecDiagnosis } from '../tools/spec-audit/diagnose.mjs';

const records = {
  'README.md': '# Synthetic\n',
  'prd.md': '- **PRD-DEMO-01**: Outcome. Traceability: `SRS-DEMO-01`.\n',
  'srs.md': '- **SRS-DEMO-01**: Contract. Traceability: `PRD-DEMO-01`, `WBS-DEMO-20-01`.\n',
  'pdp-wbs.md': [
    '# Delivery',
    '',
    '### Phase 20: Resource',
    '',
    'Dependencies: none.',
    '',
    '#### WBS-DEMO-20-01: Create Resource',
    '',
    'Task kind: resource-crud',
    'Implementation layers: backend',
    'Traceability: `SRS-DEMO-01`, `ATP-DEMO-01`',
    'Dependencies: none',
    '',
    '#### WBS-DEMO-20-02: Add field',
    '',
    'Task kind: resource-field',
    'Resource owner: WBS-DEMO-20-01',
    'Implementation layers: backend, frontend',
    'Traceability: `SRS-DEMO-01`, `ATP-DEMO-01`',
    'Dependencies: WBS-DEMO-20-01',
    '',
    'Tasks:',
    '',
    '- Add backend fields and frontend renderer.',
    '',
  ].join('\n'),
  'test-plan.md':
    '### ATP-DEMO-01: Verify\n\nSetup: state.\n\nProcedure: inspect.\n\nExpected result: pass.\n\nMinimum proof: redacted.\n\nTraceability: `WBS-DEMO-20-01`.\n',
  'progress.md':
    '| WBS ID | Status |\n| --- | --- |\n| WBS-DEMO-20-01 | not-started |\n| WBS-DEMO-20-02 | not-started |\n',
  'decisions/0001-boundary.md': '# Boundary\n\n## Status\n\nProposed\n',
};

async function fixture(t) {
  const directory = await mkdtemp(resolve(tmpdir(), 'cabloy-spec-diagnose-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  for (const [file, content] of Object.entries(records)) {
    const path = resolve(directory, file);
    await mkdir(resolve(path, '..'), { recursive: true });
    await writeFile(path, content);
  }
  return directory;
}

test('spec diagnosis is read-only and classifies lifecycle drift as authority-changing', async t => {
  const directory = await fixture(t);
  const before = Object.fromEntries(
    await Promise.all(
      Object.keys(records).map(async file => [
        file,
        await readFile(resolve(directory, file), 'utf8'),
      ]),
    ),
  );
  const result = await createSpecDiagnosis({ root: directory, target: '.' });
  assert.equal(result.ok, false);
  assert.equal(result.repairClass, 'authority-changing');
  assert.ok(result.diagnostics.some(item => item.code === 'semantic-scope'));
  assert.deepEqual(
    Object.fromEntries(
      await Promise.all(
        Object.keys(records).map(async file => [
          file,
          await readFile(resolve(directory, file), 'utf8'),
        ]),
      ),
    ),
    before,
  );
});

test('spec diagnosis CLI emits JSON and exits nonzero for blocked readiness', async t => {
  const directory = await fixture(t);
  const script = resolve('repo-agent-governance/tools/spec-audit/diagnose.mjs');
  assert.throws(
    () =>
      execFileSync(process.execPath, [script, directory, '--format', 'json'], { encoding: 'utf8' }),
    error => error.status === 1 && JSON.parse(error.stdout).repairClass === 'authority-changing',
  );
});

test('spec diagnosis has no worker-side syntax repair mode', async t => {
  const directory = await fixture(t);
  const script = resolve('repo-agent-governance/tools/spec-audit/diagnose.mjs');
  assert.throws(
    () =>
      execFileSync(process.execPath, [script, directory, '--apply-syntax-only'], {
        encoding: 'utf8',
      }),
    error => error.status === 1 && /Usage: spec:diagnose/.test(error.stderr),
  );
});
