# Spec Planning Readiness Governance

## Objective

Prevent the failure observed in `my-book-app-pi4` where commit `4620791bb8bcaa14546fba0ed060a3a9bfcd108c` had to repair planning traceability and WBS boundaries during batch execution. The target is not to change the experiment project; it is to make Cabloy Basic detect the same class of defect during specification generation and to make execution stop safely on later spec drift.

## Evidence baseline

- Experiment repository: `/Users/zhennann/Documents/temp4/my-book-app-pi4`.
- Initial spec: `8e52c2a83d08c9fff6bfe08a1c2a48a62bba2e01`.
- Repair: `4620791bb8bcaa14546fba0ed060a3a9bfcd108c`.
- Closure record: `b973e9b417413a61443bcc4161e91793096f42da`.
- Defect class: `WBS-LIB-20-02` mixed backend contract truth with frontend image/Markdown Resource consumers, while `WBS-LIB-50-01` also owned downstream consumer work; PRD/SRS/WBS mappings were shifted across phases.
- Current audit result on the initial spec: structural audit and chart freshness pass, proving that current gates do not cover execution readiness.

## Non-goals and safety boundaries

- Do not modify `my-book-app-pi4` specifications or generated source.
- Do not let a worker autonomously modify PRD/SRS/ADR/WBS/ATP authority during implementation.
- Do not turn static checks into design approval, ADR acceptance, implementation proof, or ATP evidence.
- Do not auto-apply repairs that change requirements, contracts, scope, dependencies, traceability, acceptance procedures, or durable decisions.
- Preserve legacy spec compatibility through an explicit compatibility mode rather than silently invalidating existing suites.

## Phased delivery

### Phase 1 — Regression fixture and shared semantic diagnostics

1. Add a synthetic fixture based on the initial `a-library` planning shape that contains:
   - a `resource-field` task mixing backend and frontend layers;
   - frontend renderer/consumer work in that task;
   - a later `resource-consumer` task owning the same downstream handoff;
   - a traceability mapping that points a capability to an unrelated WBS task.
2. Extend `validateTaskSemantics` in `repo-agent-governance/tools/spec-charts/spec-parser.mjs` with fail-closed checks for:
   - required implementation layers on Resource lifecycle task kinds;
   - backend/frontend mixed Resource field scope;
   - contract predecessor ordering;
   - duplicate/overlapping Resource lifecycle ownership where it can be determined from task metadata.
3. Keep `spec:check` and `spec:next` on the same parser result and add tests proving they report the same semantic failure.
4. Add a structured audit format (`--format json`) if not already present in the active branch and retain the existing human-readable output.

Exit criteria:

- The initial experiment-shaped defect fails before dispatch with task IDs and a semantic diagnostic.
- Existing valid complete and lightweight fixtures remain green.
- No source, generated consumer, or suite business spec is modified.

### Phase 2 — WBS lifecycle contract and planning-readiness gate

1. Add canonical guidance in `skills/cabloy-spec-generation/references/quality-gates.md` and `references/spec-repair.md`.
2. Define the lifecycle contract:
   - `resource-crud`: CLI CRUD baseline and generic Admin Resource only;
   - `resource-field`: backend persisted/schema/DTO/OpenAPI extensions only;
   - `contract-sync`: OpenAPI inspection and generated consumer refresh;
   - `resource-consumer`: generated-consumer/resource renderer and custom Admin follow-up;
   - `integration`/`verification`: cross-layer behavior and ATP proof.
3. Add a canonical WBS field such as `Scope boundary` or `Capabilities owned` only if it can be parsed without breaking legacy records. Prefer a compatibility-aware optional declaration first; make it required for new complete baselines after the migration point.
4. Add machine-readable diagnostics for missing completion checks, missing implementation layers on implementation tasks, mixed-layer Resource work, duplicate capability ownership, and a consumer without an appropriate contract predecessor.
5. Update `cabloy-spec-generation/SKILL.md` so generation reports separate results for:
   - structural authority audit;
   - WBS semantic/lifecycle audit;
   - command/source preflight;
   - chart freshness;
   - human approval and evidence limitations.
6. Update the policy and canonical input references without duplicating long framework knowledge.

Exit criteria:

- A structurally valid but semantically unsafe plan is reported as `not execution-ready`.
- A valid plan can still be generated without claiming implementation or acceptance.
- The plan explicitly distinguishes `spec:check passed` from `execution-ready`.

### Phase 3 — Read-only diagnosis and controlled repair routing

1. Add `spec:diagnose` as a read-only command consuming audit and selector diagnostics.
2. Emit a repair dossier containing:
   - suite and revision;
   - diagnostic code, file, line, and affected WBS IDs;
   - repair class (`syntax-only` or `authority-changing`);
   - impacted downstream branches;
   - required approval domain;
   - exact rerun commands.
3. Keep syntax-only repair coordinator/manual in this delivery. Do not add `--apply-syntax-only`; `spec:diagnose` must remain read-only. A future repair runner would require an explicit allowlist, diff, authority-change rejection, and audit/selector/chart rerun.
4. Record repair metadata in progress/evidence only through the coordinator and only after approval.

Exit criteria:

- Diagnosis is read-only by default and has a test proving no files change.
- Authority-changing repairs route back to `cabloy-spec-generation` and cannot be applied by execution workers.
- Syntax-only repair is explicitly read-only/manual in this delivery; no worker-side auto-apply path exists and it cannot change business meaning.

### Phase 4 — Batch spec-drift checkpoints and quarantine

1. Update `cabloy-spec-execution-batch` and `references/continuous-execution.md` with checkpoints before dispatch and after worker reconciliation.
2. On drift, quarantine only affected WBS branches when the diagnostic scope is local; freeze the suite when ADR, identity, persistence, authorization, or global contract authority is affected.
3. Require a refreshed batch dossier when the approved authority revision, selected task boundary, predecessor, or safety conditions change.
4. Keep independent approved branches selectable when their authority and dependencies remain valid.
5. Update `cabloy-spec-execution-task` to distinguish implementation-local clarification from authority-changing repair.

Exit criteria:

- A worker cannot silently repair authority or continue against a changed task boundary.
- Batch reports the exact blocker, affected branch, approval domain, and resume command.
- Unaffected branches are not unnecessarily blocked.

## Planned files

- `.assets/plans/spec-planning-readiness-governance.md`
- `repo-agent-governance/tools/spec-charts/spec-parser.mjs`
- `repo-agent-governance/tools/spec-audit/audit.mjs`
- `repo-agent-governance/tools/spec-execution/next-wbs.mjs`
- `repo-agent-governance/tools/spec-audit/diagnose.mjs` (new)
- `repo-agent-governance/tools/spec-execution/spec-drift.mjs` (new pure checkpoint decision helper)
- `repo-agent-governance/tests/spec-audit.test.mjs`
- `repo-agent-governance/tools/spec-execution/next-wbs.test.mjs`
- `repo-agent-governance/tests/spec-diagnose.test.mjs` (new)
- `repo-agent-governance/tests/spec-replay.test.mjs` (new initial/repaired a-library replay)
- `repo-agent-governance/tools/spec-execution/spec-drift.test.mjs` (new checkpoint/quarantine tests)
- `repo-agent-governance/tests/fixtures/a-library-initial/` (new replay fixture)
- `repo-agent-governance/tests/fixtures/a-library-repaired/` (new replay fixture)
- `repo-agent-governance/skills/cabloy-spec-generation/SKILL.md`
- `repo-agent-governance/skills/cabloy-spec-generation/references/canonical-spec-input.md`
- `repo-agent-governance/skills/cabloy-spec-generation/references/quality-gates.md` (new)
- `repo-agent-governance/skills/cabloy-spec-generation/references/spec-repair.md` (new)
- `repo-agent-governance/skills/cabloy-spec-execution-batch/SKILL.md`
- `repo-agent-governance/skills/cabloy-spec-execution-batch/references/continuous-execution.md`
- `repo-agent-governance/skills/cabloy-spec-execution-task/SKILL.md`
- `repo-agent-governance/policies/repository.md`
- `package.json`
- generated adapters via `npm run agent:governance:render`

## Verification

Narrow checks:

```bash
node --test repo-agent-governance/tests/spec-audit.test.mjs
node --test repo-agent-governance/tools/spec-execution/next-wbs.test.mjs
node --test repo-agent-governance/tests/spec-diagnose.test.mjs
```

Governance checks:

```bash
npm run test:spec-charts
npm run test:spec-execution
npm run test:agent-governance
npm run test:skills
npm run agent:governance:check
npm run agent:governance:pack-check
```

Replay checks:

- Run the new initial-`a-library` fixture through `spec:check`, `spec:next`, and `spec:diagnose`; it must fail readiness before dispatch.
- Run a corrected post-`4620791` fixture; structural and semantic checks must pass, while human approval/evidence remain separate.
- Run diagnosis against a clean valid fixture and prove it is read-only.
- Run pure pre-dispatch/post-reconcile checkpoint tests: clean state remains selectable, local drift quarantines affected branches, and global authority drift freezes the suite.

## Delivery order and commits

1. Write this plan and inspect the current governance baseline.
2. Implement parser/audit/selector semantic checks and regression fixtures.
3. Add canonical quality-gate and spec-repair references; update skills/rules.
4. Add read-only diagnosis and tests.
5. Add batch drift checkpoint guidance and generated adapter synchronization.
6. Run focused and governance checks; inspect the final diff.
7. Record the bounded closure: syntax-only auto-apply is intentionally out of scope; read-only diagnosis, replay protection, and pure drift checkpoint/quarantine decisions are delivered.

Use scoped local commits only after each bounded phase passes. Never commit generated adapters independently from their canonical governance source.

## Closure status

- Phase 1: complete. Shared parser diagnostics, `spec:check`/`spec:next` semantic-equivalence regression, and initial/repaired `a-library` replay fixtures are in place.
- Phase 2: complete. Lifecycle contract, readiness gates, legacy-compatible parsing, and canonical governance guidance are in place.
- Phase 3: complete as intentionally bounded. Read-only `spec:diagnose`, structured repair routing, and no-worker-auto-apply behavior are tested; `--apply-syntax-only` is explicitly out of scope.
- Phase 4: complete as intentionally bounded. Batch/task checkpoint guidance and the pure `createSpecDriftCheckpoint` decision helper cover clean continuation, local quarantine, and global suite freeze with focused tests. No persistent quarantine state machine is introduced.

## Risks and mitigations

- **False positives on legacy suites:** keep optional fields compatible and introduce a migration/version gate.
- **Over-automation of product decisions:** classify authority-changing repairs and fail closed.
- **Tool/prose drift:** make audit, selector, and diagnosis share one parser/readiness result and add equivalence tests.
- **Over-blocking batches:** quarantine affected branches instead of globally stopping when scope is local.
- **Fixture overfitting:** use both the experiment-shaped regression and neutral synthetic fixtures.
