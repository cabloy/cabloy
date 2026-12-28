import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { createNextWbsReport } from './next-wbs.mjs';

const wbs = `### Phase 10: Baseline
#### WBS-10-01: Plan
Completion mode: planning-only.

### Phase 80: Implementation
Dependencies: WBS-10-*.
#### WBS-80-01: First implementation
#### WBS-80-02: Independent work

### Phase 70: Acceptance
Dependencies: retained CI evidence for WBS-80-*.
#### WBS-70-01: Close
`;

const progress = `| Status | WBS ID |
| --- | --- |
| planning-complete | WBS-10-01 |
| implementation-complete | WBS-80-01 |
| in-progress | WBS-80-02 |
| not-started | WBS-70-01 |
`;

function plan(overrides = {}) {
  return createNextWbsReport({ suite: 'demo', wbs, progress, ...overrides });
}

test('selects in document order and requires both wildcard predecessors, including outside scope', () => {
  const report = plan();
  assert.equal(report.next.id, 'WBS-80-01');
  assert.deepEqual(
    report.candidates.map(item => item.id),
    ['WBS-80-01', 'WBS-80-02'],
  );
  const restricted = plan({ options: { task: ['WBS-70-01'] } });
  assert.equal(restricted.next, null);
  assert.equal(restricted.finished, false);
  assert.deepEqual(restricted.blocked[0].unmetDependencies, [
    { id: 'WBS-80-01', status: 'implementation-complete' },
    { id: 'WBS-80-02', status: 'in-progress' },
  ]);
  const updated = progress
    .replace('implementation-complete', 'verified')
    .replace('in-progress', 'verified');
  const resumed = plan({ progress: updated });
  assert.equal(resumed.next.id, 'WBS-70-01');
  assert.match(resumed.next.dependencyGate, /retained CI evidence/);
  assert.equal(plan({ progress: updated.replace('not-started', 'verified') }).finished, true);
});

test('semantic Resource ordering rejects an unowned field and selects CRUD before its field task', () => {
  const invalidWbs = `### Phase 10: Resource
Dependencies: none.\n\n#### WBS-10-01: Add Book field\nTask kind: resource-field\nResource owner: WBS-10-02\nDependencies: none\n\n#### WBS-10-02: Create Book Resource\nTask kind: resource-crud\nImplementation layers: backend\n`;
  const invalidProgress =
    '| WBS ID | Status |\n| --- | --- |\n| WBS-10-01 | not-started |\n| WBS-10-02 | not-started |\n';
  assert.throws(
    () => createNextWbsReport({ suite: 'demo', wbs: invalidWbs, progress: invalidProgress }),
    /resource-field must depend on its Resource owner/,
  );

  const validWbs =
    '### Phase 10: Resource\nDependencies: none.\n\n#### WBS-10-01: Create Book Resource\nTask kind: resource-crud\nImplementation layers: backend\nDependencies: none\n\n#### WBS-10-02: Add Book field\nTask kind: resource-field\nResource owner: WBS-10-01\nDependencies: WBS-10-01\n';
  const validProgress =
    '| WBS ID | Status |\n| --- | --- |\n| WBS-10-01 | not-started |\n| WBS-10-02 | not-started |\n';
  const report = createNextWbsReport({
    suite: 'demo',
    wbs: validWbs,
    progress: validProgress,
  });
  assert.equal(report.next.id, 'WBS-10-01');
  assert.equal(report.next.taskKind, 'resource-crud');
  assert.equal(report.tasks[1].resourceOwner, 'WBS-10-01');
});

test('blocked, waived and deferred tasks stay unavailable and never unlock successors', () => {
  const report = plan({
    progress: progress
      .replace('implementation-complete', 'blocked')
      .replace('in-progress', 'waived')
      .replace('not-started', 'deferred'),
  });
  assert.equal(report.next, null);
  assert.equal(report.total, 3);
  assert.equal(report.remaining, 2);
  assert.deepEqual(report.deferred, ['WBS-70-01']);
  assert.deepEqual(
    report.blocked.map(item => item.status),
    ['blocked', 'waived'],
  );
  const deferred = plan({
    progress: progress
      .replace('implementation-complete', 'deferred')
      .replace('in-progress', 'verified'),
  });
  assert.equal(deferred.next, null);
  assert.equal(deferred.blocked[0].unmetDependencies[0].status, 'deferred');
});

test('invalid scopes and contradictory records fail before selection', () => {
  for (const options of [
    { phase: ['99'] },
    { task: ['WBS-99-01'] },
    { phase: ['80'], task: ['WBS-80-01'] },
    { phase: ['80'], skip: ['WBS-70-01'] },
  ]) {
    assert.throws(() => plan({ options }), /Unknown|either|outside/);
  }
  assert.throws(
    () => plan({ wbs: wbs.replace('Completion mode: planning-only.', '') }),
    /planning-only/,
  );
  assert.throws(() => plan({ wbs: `${wbs}Status: verified.` }), /conflicts/);
  assert.throws(
    () => plan({ progress: progress.replace('not-started', 'verified') }),
    /WBS-70-01 has an unfinished prerequisite: WBS-80-01/,
  );
  assert.throws(() => plan({ progress: `${progress}| verified | WBS-99-01 |` }), /Unknown/);
  assert.throws(
    () => plan({ progress: progress.replace('| not-started | WBS-70-01 |', '') }),
    /no progress/,
  );
});

test('repeatable phase, task and skip flags limit one CLI invocation only', async t => {
  const directory = await mkdtemp(resolve(tmpdir(), 'spec-next-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await writeFile(resolve(directory, 'pdp-wbs.md'), wbs);
  await writeFile(resolve(directory, 'progress.md'), progress);
  const script = fileURLToPath(new URL('./next-wbs.mjs', import.meta.url));
  const run = (...args) =>
    JSON.parse(
      execFileSync(process.execPath, [script, directory, '--json', ...args], { encoding: 'utf8' }),
    );
  const phases = run('--phase', '80', '--phase', '70', '--skip', 'WBS-80-01');
  assert.equal(phases.total, 3);
  assert.equal(phases.next.id, 'WBS-80-02');
  assert.equal(phases.blocked[0].reason, 'skip');
  const held = run(
    '--task',
    'WBS-80-01',
    '--task',
    'WBS-80-02',
    '--skip',
    'WBS-80-01',
    '--skip',
    'WBS-80-02',
  );
  assert.equal(held.next, null);
  assert.equal(held.remaining, 2);
  assert.equal(run().next.id, 'WBS-80-01');
});
