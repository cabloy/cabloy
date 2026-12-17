# Batch protocol

## Selection and approval

Read the same authority set and task-local gates as `cabloy-spec-execution-task`. Inspect both the phase and the individual WBS body. A task's dependency field replaces the phase default in the graph. Check applicable prose requirements separately. Distinguish an explicit CI mandate from a historical job, available workflow or remote.

On resume, reassess any wait for CI against current authority and scoped local evidence. When local proof suffices, close the task through normal evidence review and recompute dependencies. Never promote status from a policy change alone. If mandatory CI is unavailable, hold only the affected work and continue independent candidates. Route changes to an explicit requirement through approved specification maintenance.

```bash
npm run --silent spec:next -- demo --json
npm run --silent spec:next -- demo --phase 20 --phase 30 --json
npm run --silent spec:next -- demo --task WBS-20-01 --task WBS-20-02 --skip WBS-20-01 --json
```

Use one selector family. Expand ranges inclusively in document order, confirming ambiguous endpoints. Freeze the exact selected IDs for approval and use repeated `--task` thereafter. Keep out-of-scope dependencies visible. Never add new IDs on resume. Read results only on success. Missing or inconsistent scheduler inputs require authority repair before automatic selection. A missing derived chart alone does not prevent a valid limited workflow.

Present one compact dossier covering edition, suite, revision and worktree, IDs, dependencies, ownership and source areas, linked PRD/SRS/ADR/ATP and expected proof per task, unresolved decisions, exclusions and closure boundary. For Admin-visible persisted records, include conventional Resource coverage and any review workbench explicitly named in approved product requirements. Record-specific review defaults to Resource row actions with dedicated authorized business Actions. Include serial delegation, scoped edits, verification commands, evidence, progress, charts, Git setup if needed, automatic local commits and safe checkpoints. Batch foreseeable decisions together. Approval authorizes each listed task conditionally upon readiness. Refresh only materially changed parts. Do not reserve tasks by marking them started.

## Dispatch and reconcile

- Check predecessor evidence against current source and authority, including applicable formal planning-only disposition with named reviewer and revision. A stale verified row requires reconciliation before dependent work. Check unresolved decisions, unsafe operations and actual worktree ownership. Blocked rows need observed resolution and an authorized status correction before selection. Respect waived and deferred scope.
- Use the host's subagent API with fresh context, one ID and the same checkout. Pass approved scope and operations, relevant authority paths, dependency proof, task-specific acceptance and exclusions, current revision and protected edits. Require the worker to read `cabloy-spec-execution-task` and its references. It owns implementation, scoped repairs/tests and task evidence only. No delegation, Git writes, adjacent tasks or shared register/chart changes. Require files, exact procedures and outcomes, proof locations, proposed status with reason, outstanding decisions and next proof. For implementation-complete, start from the missing proof. Resume existing in-progress work from actual changes.
- Check attribution and proof before recording the result. Confirm Admin Resource/workflow coverage against the approved authority, including conventional list/view resource evidence when required. Follow `cabloy-spec-execution-task/references/status-and-evidence.md` for supersession and redaction. Update evidence first, then only the affected progress fields and recovery note. With supported inputs run `npm run spec:charts -- <suite>` and `npm run spec:charts:check -- <suite>`. Report missing inputs explicitly. Run `npm run spec:check -- <suite>` for the applicable authority scope, with lightweight only when agreed. Resolve new inconsistencies before dispatch. Use [the commit protocol](recovery-and-git.md).
- Retry only with a new diagnosis or concrete repair. Hold an unchanged failure, pending decision or unavailable ATP via repeatable `--skip`. Keep the reason and precise release condition in the handoff. Do the same for candidates whose proof relies on invalid evidence. Skipping never satisfies a dependency or edits status. Release holds only on changed facts. Prevent unresolved partial work from contaminating independent verification. Stop if attribution or the shared baseline is unsafe.
- Exhaustion with unfinished work is a pause. Report holds, unmet predecessors and the next decision together. Recheck evidence and integration gates even when recorded scope is finished. Never infer runtime verification from documentary closure.
