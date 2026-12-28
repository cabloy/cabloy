const GLOBAL_AUTHORITY_CODES = new Set([
  'identity',
  'adr-boundary',
  'persistence',
  'tenant',
  'authorization',
  'shared-contract',
  'traceability-mode',
]);

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function diagnosticIsGlobal(diagnostic) {
  if (GLOBAL_AUTHORITY_CODES.has(diagnostic.code)) return true;
  return /identity|ADR|persistence|tenant|authorization|shared contract|global contract/i.test(
    `${diagnostic.code ?? ''} ${diagnostic.message ?? ''}`,
  );
}

/**
 * Compare a frozen dispatch dossier with a fresh specification diagnosis.
 * This is deliberately a pure decision function: it never changes authority,
 * progress, evidence, or worker state.
 */
export function createSpecDriftCheckpoint({
  approvedRevision,
  currentRevision,
  approvedTaskIds = [],
  currentTaskIds,
  diagnosis = {},
} = {}) {
  const diagnostics = diagnosis.diagnostics ?? [];
  const affectedTasks = unique([
    ...(diagnosis.affectedTasks ?? []),
    ...diagnostics.flatMap(item => item.affectedTasks ?? item.affectedIds ?? []),
  ]);
  const revisionChanged =
    approvedRevision !== undefined &&
    currentRevision !== undefined &&
    approvedRevision !== currentRevision;
  const boundaryChanged =
    currentTaskIds !== undefined &&
    JSON.stringify(unique(approvedTaskIds)) !== JSON.stringify(unique(currentTaskIds));
  const global = diagnostics.some(diagnosticIsGlobal) || diagnosis.scope === 'global';
  const drift =
    revisionChanged || boundaryChanged || diagnostics.length > 0 || diagnosis.ok === false;
  const freezeSuite = drift && global;
  const quarantineTasks =
    !drift || freezeSuite ? [] : unique(affectedTasks.length ? affectedTasks : approvedTaskIds);

  return {
    ok: !drift,
    drift,
    revisionChanged,
    boundaryChanged,
    scope: freezeSuite ? 'global' : drift ? 'local' : 'none',
    freezeSuite,
    quarantineTasks,
    independentTaskIds: freezeSuite
      ? []
      : unique(approvedTaskIds).filter(taskId => !quarantineTasks.includes(taskId)),
    repairClass: diagnosis.repairClass ?? (drift ? 'review-required' : 'none'),
    reason: !drift
      ? 'Approved specification revision and selected task boundary remain unchanged and readiness diagnostics are clear.'
      : freezeSuite
        ? 'Global authority drift freezes the suite until specification generation and approval produce a new dossier.'
        : 'Local specification drift quarantines affected branches until the authority is reconciled and the dossier is refreshed.',
    resumeCommand: freezeSuite
      ? 'npm run spec:diagnose -- <suite> --format json'
      : 'npm run spec:diagnose -- <suite> --format json && npm run spec:next -- <suite> --json',
  };
}
