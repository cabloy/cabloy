---
name: cabloy-spec-execution-task
description: Implement, verify, or close one WBS task from an existing Cabloy suite specification, or identify the next ready task for approval. Execute one confirmed WBS ID through the relevant specialist skills and record evidence-backed progress. Use cabloy-spec-execution-batch to run or resume a phase, a range, or a suite's remaining tasks.
---

# Cabloy Spec Task Execution

Route requests to run or resume a phase, a range, or a suite's remaining tasks to `cabloy-spec-execution-batch`. If delegated by that coordinator, apply this workflow to the assigned WBS ID and return the proposed progress row, evidence and blocker details. The batch coordinator owns shared progress, chart and Git writes.

Use this skill as the control plane for delivering an already-approved suite specification. It turns one bounded WBS item into an implementation, verification, evidence, and progress handoff without becoming a second product authority.

## Goals

1. detect the active Cabloy edition and repository state before making implementation or command assumptions;
2. select only an explicit, bounded, dependency-ready WBS increment;
3. preserve PRD, SRS, ADR, WBS, and test-plan authority while routing technical work to the existing specialist skills;
4. require scoped verification and durable redacted evidence before claiming `verified`;
5. leave a resumable status and next-proof handoff without silently advancing neighboring work.

Read these references before executing or substantially updating an increment:

- `references/execution-protocol.md` for discovery, dossier, gates, routing, and safe-operation boundaries;
- `references/status-and-evidence.md` for evidence retention, status transitions, supersession, and progress updates.

For Admin Resource and per-record row-action decisions, use [Admin Resource and Web Self-Service](../../../repo-docs/fullstack/admin-resource-and-web-self-service.md) and [Backend Metadata to Frontend Table Actions](../../../repo-docs/fullstack/backend-metadata-to-frontend-table-actions.md).

For every persisted business object, use [Resource action policy](../cabloy-backend-scaffold/references/resource-action-policy.md) and apply its MVP defaults without asking the user: retain `create`/`select`/`view`/`update`/`delete`, retain `group`/`aggregate` with `select`, retain `deleteBulk` with `delete`, and retain generated MCP metadata unless explicitly disabled. For planning quality gates and drift routing, use [Specification Quality Gates](../cabloy-spec-generation/references/quality-gates.md) and [Specification Drift and Repair](../cabloy-spec-generation/references/spec-repair.md).

## Step 1: Detect repository and edition

From the active repository root, inspect:

1. `git rev-parse --show-toplevel`, `git status --short`, current `HEAD`, and the working-tree classification;
2. `__CABLOY_BASIC__` or `__CABLOY_START__`;
3. root `package.json` and `repo-agent-governance/` (or the active generated adapter);
4. the target `repo-specs/<suite>/` directory and relevant source/module topology.

Interpret the markers as follows:

- exactly `__CABLOY_BASIC__`: use observed Basic source, scripts, flavors, UI, and SSR facts;
- exactly `__CABLOY_START__`: resolve those facts from the active Start repository;
- both markers: stop; the checkout is invalid or ambiguous;
- neither: inspect the owning package/structure and ask before edition-specific execution.

A PostToolUse hook or an automatic build is convenience assistance, not evidence that the task is synchronized or verified. The deterministic chart commands are `npm run spec:charts -- <suite>` and `npm run spec:charts:check -- <suite>`; they validate derived-view freshness, not implementation or ATP completion. Structural audit, semantic/lifecycle readiness, edition-aware preflight, chart freshness, and human approval/evidence remain independent gates.

## Step 2: Require and classify the execution target

Require one WBS task identifier such as `WBS-ABC-20-01` before execution. When asked for the next task in a suite, inspect dependencies and progress, propose the next ready WBS ID or candidate IDs if selection requires a decision, and obtain approval for one task before implementation.

Classify the target:

- **backend increment**: Vona module, bean, service, model, entity, DTO, validation, migration, or backend test;
- **frontend increment**: Zova page, component, route, model, metadata, SSR, or frontend test;
- **contract increment**: OpenAPI, DTO consumer, generated SDK/schema, reverse metadata handoff, or consumer-drift diagnosis;
- **verification/closure increment**: an ATP, evidence, phase closure, or release gate explicitly defined by the test plan;
- **authority change**: a requirement, contract, dependency, scope, or durable decision change. Stop and route this to `cabloy-spec-generation` or `cabloy-domain-planning` before execution.

If a task maps to a more specialized Cabloy skill such as `cabloy-master-detail`, `cabloy-resource-field-update`, or `cabloy-module-removal`, use that specialist rather than flattening its procedure into this skill.

## Step 3: Read the spec authority set

Read the suite records in this order:

1. `README.md` for identity, reading order, topology, and authority map;
2. `prd.md`, `srs.md`, and applicable accepted/proposed ADRs for product and technical authority;
3. `pdp-wbs.md` for the complete selected task, dependencies, source areas, exclusions, completion checks, and linked IDs;
4. `test-plan.md` for linked `ATP-*` procedures, fixture/cleanup rules, evidence requirements, and release gates;
5. `progress.md` for current derived state, blockers, waivers, prior evidence, superseded proof, and next action;
6. linked evidence, phase indexes, presentation contracts, rollout records, or provider runbooks when referenced;
7. applicable implementation charts as derived views: check freshness only with complete supported README/WBS/ATP/progress inputs; otherwise report the legacy/lightweight input gap without inventing business definitions.

Keep planning authority audit (`npm run spec:check -- <suite>`, with `--lightweight` only for agreed limited scope), chart model/freshness, and human approval/evidence as three independent gates. Static passes do not clear controlling TODOs, accept ADRs, or prove ATP execution.

Do not trust the first status statement found in a historical record. Reconcile revision, chronology, supersession, and the authoritative current progress row before deciding readiness.

## Step 4: Build and confirm an execution dossier

Before implementation, present a concise dossier containing:

- detected edition, repository root, suite, target WBS ID, current revision, and clean/dirty working-tree classification;
- linked `PRD-*`, `SRS-*`, `ATP-*`, ADR, and evidence records;
- dependencies and their actual status/proof;
- source-of-truth paths, proposed paths, ownership boundaries, and specialist skill route;
  - For Resource/contract work, include the formal WBS `Task kind`, `Resource owner` or `Contract predecessor`, `Implementation layers`, and the satisfied semantic predecessor chain. A `resource-field` task cannot start before its owning `resource-crud` task; a frontend/resource-consumer task cannot start before backend contract truth and the required generated-consumer handoff. Backend producer and frontend consumer work must not be hidden in one Resource task.
  - For every persisted business object, apply the approved MVP Action defaults before splitting Vona and Zova work. Do not ask the user to confirm the defaults; only explicit deviations need a reason and authority. In both Basic and Start, ordinary Resource/Admin/review Actions use `@Passport.rbac()` because the application RBAC policy allows `systemAdmin` by default; reserve `@Passport.systemAdmin()` for fixed system-level operations. Cross-user or lifecycle-history list/view requirements, including read-only records, default to Vona `@Resource()` `select`/`view` and generic Zova Admin `presetResource`/`ModelResource`. Record-specific review defaults to a Resource row action that opens a form/dialog and invokes a dedicated authorized business Action through the same Resource owner. A separate review page/workbench is in scope only when the user or approved product requirement explicitly names it. If requested, implement it alongside the Resource and verify its distinct acceptance criteria.
- applicable tenant, identity, authorization, ownership, lifecycle, transaction, concurrency, idempotency, audit, privacy, SSR, migration, and contract-loop constraints;
- for Web anonymous business pages, compare the implementation with the approved route-locale contract: route `meta.locale`, locale-aware flavor alias, dynamic route naming, generated page metadata, URL-to-language behavior, and hydration consistency. Do not require CDN cache enablement or cache-hit evidence;
- exact scoped verification procedures and expected evidence;
- records permitted to change (`progress.md`, evidence/phase index, derived implementation charts, and only other records whose established convention requires it);
- remaining blockers, `TODO(confirm)` decisions, unsafe actions intentionally excluded, and one next action.

Use the project's effective datasource for implementation and its configured test environment for ordinary acceptance. Resolve the transaction or concurrency mechanism from the active source and configuration within the approved business contract. Ask product owners only about unresolved business outcomes or required coverage, in plain language. Cite the explicit project requirement or verified compatibility difference before presenting a database-specific decision, and explain its concrete impact. Record the database actually tested in the evidence when it affects coverage. If an existing controlling spec entry names a database without a grounded requirement, route that entry to the planning owner for correction before proceeding with the affected task.

Classify targets as observed existing, proposed new, or explicitly approved new. An explicitly approved new site/flavor tuple may be created before target source exists when framework constraints and collisions were checked, the concrete design was explicitly approved, and its governing ADR is `Accepted`. Cite the design, planned paths/manifests, and creation prerequisites. A new wrapper remains a planned addition until created and observed; do not run it prematurely. Shared integration still needs an observed owner. Proposed/unchecked values and controlling TODOs remain gated.

Require explicit dossier approval before source changes, meaningful verification, or evidence/status updates. Generation approval, design/ADR acceptance, and this execution approval are separate; silence is not approval. When this skill is invoked by `cabloy-spec-execution-batch`, an approved batch dossier may supply the execution approval for the named WBS while the task-local readiness gates and scope boundary remain mandatory. The delegated task still returns to the orchestrator for diff review and commit attribution.

Reuse an already explicitly approved dossier when the target, scope, authority, dependencies, safety conditions and permitted operations remain valid. Check current revision/worktree attribution and evidence applicability; a revision change alone calls for an impact check, not automatic reapproval. Do not request the same approval again merely because a skill handoff, session continuation or implementation substep occurred. Refresh affected parts and seek renewed approval only when a material change, newly observed risk or the approval's own conditions require it. Existing approval never expands to another task or an unapproved external/destructive operation.

## Step 5: Apply readiness gates

Apply these gates to the selected increment and its actual dependencies, not every unresolved detail in the suite. Separate start-readiness from the runtime evidence this increment will produce and from later release gates; predecessor proof remains mandatory. If blocked, name the exact condition, affected branch and closure criterion in the existing records. Recommend a meaningful dependency-ready alternative for approval when one exists, without silently changing the target or its status. A smaller subincrement of a blocked WBS requires a justified independent boundary and explicit approval; it cannot bypass a controlling safety gate or claim parent completion.

Stop and route only the affected authority questions back to planning if any of the following applies:

- the suite identity, ownership, or target boundary is unresolved;
- PRD/SRS/ADR/WBS/test-plan records contradict one another;
- a controlling `TODO(confirm)` or unaccepted ADR remains;
- a predecessor is neither `verified` nor formally opted-in `planning-complete` with a named-reviewer, revision-scoped documentary closure disposition, or its required evidence is absent; a planning-complete edge does not authorize execution;
- a semantic Resource/contract predecessor is absent, unsatisfied, or inconsistent with the task's declared kind/owner, even when textual WBS dependencies appear ready;
- the selected task is already `verified` or `planning-complete`, explicitly `deferred`, or currently `blocked`;
- a persisted field/schema change lacks an explicit decision about incrementing `vonaModule.fileVersion`;
- the working tree contains overlapping unclassified changes that make attribution or rollback unclear;
- the approved specification revision, task boundary, predecessor, or safety conditions changed after dossier approval;
- a spec-drift diagnosis identifies an authority-changing repair; stop and return it to `cabloy-spec-generation` rather than editing authority in the task;
- authorization, tenant isolation, privacy, lifecycle, transaction, concurrency, idempotency, or ownership behavior is unspecified for a material risk;
- the requested work would expand scope or silently create a competing persistence, identity, or API authority.

A task may be marked `in-progress` only when approved execution actually starts. Do not edit progress merely to reserve a task.

Once the selected increment is ready and explicitly approved, execute its coherent implementation and verification steps without adding another preparation/review cycle by default. Any proposed planning return must identify the new fact, material authority question or concrete blocker it resolves and a finite exit condition; restating accepted direction is not sufficient. Batch related unresolved decisions rather than serializing each into another micro-plan. Preserve all mandatory reviews and safety/authorization gates; no round quota forces implementation.

## Step 6: Route the approved increment

After confirmation, route the smallest coherent implementation unit:

- Vona implementation -> `cabloy-backend-scaffold`;
- Zova implementation -> `cabloy-frontend-scaffold`;
- Vona/Zova contract synchronization, generated consumers, reverse metadata handoff, or stale consumer diagnosis -> `cabloy-contract-loop`;
- master-detail, resource-field, or module-removal shape -> the corresponding specialized skill;
- test-only/closure work -> follow the selected ATP and repository test ownership, without inventing a new test authority.

Keep the specialist’s CLI-first and follow-up rules. Never hand-edit generated consumers. Do not automatically implement adjacent WBS items, choose unconfirmed routes/flavors, change requirements, commit/push, or invoke the next phase.

## Step 7: Verify narrowly, then expand as required

Local evidence can independently establish `verified` for development, integration and release acceptance when it covers all required checks, environments and proof. Require CI only where the user or governing project records explicitly mandate it. Cite that requirement when blocked. A remote, a workflow file or past CI evidence alone cannot impose it. Report missing coverage precisely and reconcile known failures. Acceptance never authorizes a push, publication or deployment.

Start with the narrowest meaningful check, then follow linked ATP/release gates. Run only commands observed in the active repository and approved by the dossier. An approved task may first add a planned wrapper to its durable manifest; inspect the resulting command and paired outputs before running it. Do not substitute an existing Basic wrapper for a new/Start tuple.

Reuse applicable, already-verified system assurance rather than requalifying unchanged generic login/site admission for every business increment. Check the actual change for effects on the shared implementation, policy/configuration, contracts, or integration assumptions; a new site/admission boundary or actual regression requires focused affected checks. System assurance does not prove business authorization/ownership, isolation, outcomes, or new integration. If an authoritative ATP unnecessarily duplicates system qualification, route its scope correction to the planning owner; do not silently skip it, mark an unexecuted test passed, or expand runtime scope. Keep this applicability note in existing records, without a new register or approval layer. See [Verification responsibility](../../../repo-docs/ai/verification.md#reuse-system-assurance-at-the-owning-layer).

For contract-sensitive work:

- forward chain: establish backend contract truth, inspect OpenAPI, regenerate Zova consumers, then perform thin frontend follow-up;
- reverse chain: resolve every affected Zova flavor/site, identity, and output path from the active edition/version manifests; use the affected ordinary `build:zova*` wrapper when convenient or the universal paired command `npm run build:zova:isolated -- <affected-flavor> [<affected-flavor> ...]`, complete every paired SSR and REST output, then run `npm run deps:vona`; do not infer Admin/Web values for an independent site;
- if generated artifacts are correct but installed Vona consumers remain stale, diagnose local dependency drift through `cabloy-contract-loop` rather than hand-patching generated files or reinstalling automatically; `deps:vona` is the normal synchronization step and reinstall is only conditional recovery.

For SSR-sensitive work, verify server output and hydration-time initial render equivalence, privacy/admission behavior, and the exact active flavor/site contract. For backend tests, preserve separate `mockCtx(...)` boundaries for competing operations, explicit contention assertions, precise `finally` cleanup, and read-only managed seed behavior.

A planned command, successful generation, code reading, manual walkthrough, screenshot, or unrelated broad test pass is not sufficient for `verified` unless the test plan explicitly defines it as adequate retained proof.

## Step 8: Record evidence and derived status

Record proof under `references/status-and-evidence.md`, preserving the established evidence convention. Update evidence, then progress, then applicable charts. With complete supported inputs, run `npm run spec:charts -- <suite>` and `npm run spec:charts:check -- <suite>`; README title/language changes also require regeneration. Otherwise report chart-input omissions and route needed authority repair to generation; do not invent definitions or force a full baseline. Charts cannot repair an authority conflict.

Set status accurately:

- `in-progress` while work or verification remains open;
- `planning-complete` only for an opted-in documentary/design task after explicit named-reviewer, revision-scoped planning-closure disposition and linked planning evidence; never infer source/ATP closure or next-task approval;
- `implementation-complete` when source work is complete but ATP/release proof remains;
- `verified` only after all applicable WBS checks and ATPs have durable linked redacted evidence;
- `blocked`, `waived`, or `deferred` only with the required details.

Do not create empty evidence records, fabricate `EVD-*` IDs, erase historical failures, or claim that a hook/build means verification passed. If changed source or authority invalidates old proof, mark it superseded or requiring rerun.

## Step 9: Finish with a resumable handoff

Report:

1. target WBS ID and detected edition;
2. implementation files and commands actually changed/run;
3. observed result and evidence locations, with secrets and sensitive data redacted;
4. resulting status and the precise reason for it;
5. blockers, decisions, or evidence still outstanding;
6. one next proof/action only;
7. separate authority-audit, chart-model/freshness, and human approval/evidence results; applicable refreshed charts and README language, or the precise incomplete-input omission.

For a standalone task's user-facing completion or pause report, include a distinct **Development Progress Tracking** section in the user's language. Link individually to the suite's `implementation-gantt.svg`, `implementation-burndown.svg`, and `progress.md` when they exist, using clickable repository-relative paths. Explain that users can revisit them to see the latest recorded progress, not live activity. Label any stale or unchecked chart and report missing chart inputs instead of claiming freshness or linking nonexistent files. Keep chart results separate from acceptance proof. For delegated execution, return the underlying evidence/status handoff to the coordinator rather than duplicating its user-facing chart report.

Do not automatically modify the next WBS item or claim release closure from feature-level verification. In delegated continuous execution, return the handoff to the orchestrator. The orchestrator may select the next approved dependency-ready WBS only after re-reading progress, the worktree, and the post-reconcile spec-drift checkpoint. Implementation-local clarification that does not change authority may be recorded in the task handoff; any changed requirement, contract, dependency, task boundary, traceability, or acceptance procedure is an authority-changing repair and must return to generation.

## Prohibited autonomous operations

Unless a separate explicit workflow and confirmation authorizes them, do not:

- run `npm run init`;
- reset or recreate a database;
- deploy, publish, cut over, or perform production/provider/webhook operations;
- change credentials or retain secrets/raw tokens/signed callback state/live provider identifiers;
- clean, reset, stash, checkout, or discard the working tree;
- reinstall dependencies as a first response to drift;
- scaffold broad source outside the approved WBS boundary;
- commit or push in standalone mode. A delegated continuous-execution dossier may authorize the main Agent to create a local English commit after it reviews the Subagent diff and evidence. The Subagent itself never commits or pushes;
- mark implementation or verification complete without observed, traceable proof.
