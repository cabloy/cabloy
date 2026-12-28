import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createSpecDriftCheckpoint } from './spec-drift.mjs';

test('clean checkpoint keeps the approved batch selectable', () => {
  const result = createSpecDriftCheckpoint({
    approvedRevision: 'rev-1',
    currentRevision: 'rev-1',
    approvedTaskIds: ['WBS-20-01', 'WBS-30-01'],
    currentTaskIds: ['WBS-20-01', 'WBS-30-01'],
    diagnosis: { ok: true, diagnostics: [], repairClass: 'none' },
  });
  assert.equal(result.ok, true);
  assert.equal(result.scope, 'none');
  assert.deepEqual(result.independentTaskIds, ['WBS-20-01', 'WBS-30-01']);
});

test('local drift quarantines affected branches and preserves independent work', () => {
  const result = createSpecDriftCheckpoint({
    approvedRevision: 'rev-1',
    currentRevision: 'rev-2',
    approvedTaskIds: ['WBS-20-02', 'WBS-70-01'],
    currentTaskIds: ['WBS-20-02', 'WBS-70-01'],
    diagnosis: {
      ok: false,
      repairClass: 'authority-changing',
      diagnostics: [{ code: 'semantic-scope', affectedTasks: ['WBS-20-02'] }],
    },
  });
  assert.equal(result.ok, false);
  assert.equal(result.scope, 'local');
  assert.deepEqual(result.quarantineTasks, ['WBS-20-02']);
  assert.deepEqual(result.independentTaskIds, ['WBS-70-01']);
  assert.match(result.reason, /quarantines affected branches/);
});

test('global authority drift freezes the suite', () => {
  const result = createSpecDriftCheckpoint({
    approvedRevision: 'rev-1',
    currentRevision: 'rev-2',
    approvedTaskIds: ['WBS-20-02', 'WBS-70-01'],
    currentTaskIds: ['WBS-20-02', 'WBS-70-01'],
    diagnosis: {
      ok: false,
      repairClass: 'authority-changing',
      diagnostics: [{ code: 'authorization', affectedTasks: ['WBS-20-02'] }],
    },
  });
  assert.equal(result.freezeSuite, true);
  assert.deepEqual(result.quarantineTasks, []);
  assert.deepEqual(result.independentTaskIds, []);
  assert.match(result.resumeCommand, /spec:diagnose/);
});

test('changed selected boundary blocks dispatch even with a clean diagnosis', () => {
  const result = createSpecDriftCheckpoint({
    approvedRevision: 'rev-1',
    currentRevision: 'rev-1',
    approvedTaskIds: ['WBS-20-01'],
    currentTaskIds: ['WBS-20-01', 'WBS-20-02'],
    diagnosis: { ok: true, diagnostics: [] },
  });
  assert.equal(result.ok, false);
  assert.equal(result.boundaryChanged, true);
  assert.deepEqual(result.quarantineTasks, ['WBS-20-01']);
});
