# Execute an Approved Cabloy Specification Increment

Use this playbook to deliver one approved Cabloy specification increment from a bounded WBS item through implementation, scoped verification, retained evidence, and an accurate progress handoff.

Use `cabloy-spec-execution-task` to execute one approved WBS ID. Use `cabloy-spec-execution-batch` to run or resume a selected task set, a phase, a phase range, or all remaining suite tasks.

This playbook is the execution half of [AI Spec-Driven Development](/ai/ai-spec-driven-development). It operationalizes Traceable Spec Delivery for one bounded increment; it does not redefine upstream authority or make Contract Loop synchronization sufficient evidence of verification.

## Run a batch

Use `cabloy-spec-execution-batch` with an agent that supports fresh subagents sharing one checkout. In Codex, replace `demo` with the suite directory name. Choose one request.

```text
/cabloy-spec-execution-batch demo
/cabloy-spec-execution-batch demo Phase 20
/cabloy-spec-execution-batch demo Phase 20 through Phase 50
/cabloy-spec-execution-batch demo resume
```

Preview the recorded order without starting agents or changing files.

```bash
npm run spec:next -- demo
npm run --silent spec:next -- demo --phase 20 --phase 30 --json
npm run --silent spec:next -- demo --task WBS-20-01 --task WBS-20-02 --skip WBS-20-01 --json
```

Repeat either `--phase` or `--task` to select an exact set. The agent expands ranges in document order before approval. Dependencies outside the selection still count. `--skip` temporarily holds a selected item and leaves its status and dependents unchanged. JSON includes the ordered candidates, the first candidate in `next`, waiting reasons, excluded deferred IDs and active counts. A null `next` with `finished: false` means unfinished work remains. Inspect actual predecessor evidence, phase conditions, decisions and authority even when all recorded statuses indicate completion.

Review the proposed IDs, scope, exclusions, checks and Git operations once. Under that approval the coordinator initializes Git and commits a reviewed project baseline if needed. It runs one independent subagent per WBS in sequence. After checking the worker's changes and evidence, the coordinator updates progress and charts, makes a local English commit with the WBS ID and selects again. It never pushes. A parent Git repository is reused. Unrelated edits stay separate and conflicting edits pause affected work.

The coordinator accepts [local evidence](/ai/verification#keep-evidence-sufficient-not-elaborate) through integration and release, even without a remote. It waits for CI only where explicitly required. If proof is missing, it can commit the implementation at `implementation-complete` and continue independent tasks. Dependents wait for qualifying proof. A later verification commit records acceptance.

A checkpoint preserves partial work without advancing its status. Resume reconciles approved scope, progress, evidence, Git history and pending edits. Changed requirements, missing approvals and unsafe operations still need separate decisions. A session must be running for agents to continue.

## Start a bounded execution increment

In Claude Code, use either of these entry points:

```text
/cabloy-spec-execution-task <WBS-ID>
/cabloy-spec-execution-task Execute the next task for <Suite Name>
```

An explicit `WBS-ID` is the most direct and precise request: it identifies the bounded increment that you want to execute.

If you do not know the next `WBS-ID`, ask for the next task by suite name. AI reads the suite's WBS, dependencies, current progress, blockers, and acceptance requirements, then proposes the next ready task or candidates for your selection. Approve one WBS ID and its execution dossier before implementation begins.

Use `cabloy-spec-execution-task` when you need to:

- implement one named `WBS-*` item
- explore an existing suite and recommend its next ready WBS task
- verify or close a WBS task for a named ATP or release gate
- turn one existing suite-plan increment into implementation and observed proof

For requests such as “implement the suite,” “finish all specs,” or “do the next phase,” [run a batch](#run-a-batch) and review the selected IDs and closure conditions before approving execution.

Use [Generate a Cabloy Suite Specification](/ai/playbook-spec-generation) instead when the task changes a requirement, contract, dependency, scope boundary, or durable decision.

## Establish the execution boundary first

Inspect the active root, current revision, working tree, and edition markers. Exactly one marker selects Basic or Start; both mean stop as invalid/ambiguous. If neither marker is present, inspect the owning package/structure and ask before edition-sensitive execution. Then build the selected increment's dossier.

The dossier identifies:

- suite, edition, target WBS ID, and closure boundary
- Admin-visible persisted objects and their Resource/row-action design, including read-only Resource coverage and any explicitly requested review workbench
- linked PRD, SRS, ADR, ATP, progress, and evidence records
- predecessor tasks and their required proof
- source ownership, affected areas, and explicit exclusions
- for Resource/contract work, the formal WBS `Task kind`, `Resource owner` or `Contract predecessor`, `Implementation layers`, and the satisfied semantic predecessor chain; backend producer and frontend consumer work must be separate tasks
- applicable tenant, authorization, privacy, lifecycle, transaction, concurrency, idempotency, audit, migration, SSR, and contract-loop constraints
- the specialist workflow that owns implementation
- approved verification procedures, expected redacted evidence, and allowed record updates
- blockers, unresolved `TODO(confirm)` items, excluded unsafe operations, and one next action

Require explicit dossier approval before source changes, meaningful verification, evidence/status updates, or specialist execution. Generation approval, concrete design/ADR acceptance, and execution approval are separate. Do not reserve a task by marking it `in-progress` before approved work starts.

Classify targets as **observed existing**, **proposed new**, or **explicitly approved new**, as in [spec generation](/ai/playbook-spec-generation#existing-facts-and-new-designs). An approved new site/flavor tuple may be created before its future source exists if framework constraints and collisions were checked, you explicitly approved the concrete design, and its governing ADR is `Accepted`. Cite accepted design authority and planned paths/manifests in the dossier. Shared integration still requires an observed owner. Controlling TODOs, unaccepted ADRs, and blocked gates remain blockers; absence of future source alone is not one.

A new wrapper is a planned addition: create it within approved scope, inspect its durable manifest and paired SSR/REST outputs, then run it. Do not treat the proposed command as already runnable.

## Read authority before implementation

Read the suite records in this order:

1. `README.md` for identity, topology, reading order, and authority map
2. `prd.md`, `srs.md`, and applicable ADRs for product and technical authority
3. the complete WBS task and its dependencies in `pdp-wbs.md`
4. linked ATP procedures and release gates in `test-plan.md`
5. `progress.md` for derived status, blockers, waivers, evidence pointers, and next proof
6. linked evidence, runbooks, presentation records, or rollout records when they apply
7. applicable implementation charts, checking freshness only with complete supported inputs; report incomplete lightweight/legacy inputs rather than forcing new business declarations

Keep planning authority audit (`npm run spec:check -- <suite>`, with `--lightweight` only for agreed limited scope), chart model/freshness, and human approval/evidence as three separate gates. Compatible catalogue tables can define legacy ATPs in their owning role; matrices and evidence cannot. A static pass does not clear a controlling TODO, accept an ADR, or prove ATP execution.

When records conflict, return to [Generate a Cabloy Suite Specification](/ai/playbook-spec-generation) before implementation. Do not resolve an authority contradiction through an execution note, a chart edit, or a source workaround.

## Stop at readiness gates

Do not begin the increment when any of these conditions applies:

- the WBS target, suite identity, ownership boundary, or required source fact is unresolved
- PRD, SRS, ADR, WBS, or ATP records conflict
- a controlling `TODO(confirm)` or unaccepted ADR remains
- a predecessor lacks its required completion state or evidence
- the selected task is already `verified`, `blocked`, or `deferred`
- overlapping working-tree changes cannot be classified for attribution
- material tenant, authorization, privacy, lifecycle, transaction, concurrency, idempotency, audit, migration, SSR, or ownership behavior is unspecified
- the proposed work expands scope or introduces a competing persistence, identity, or API authority
- a Resource/contract task has a missing or unsatisfied semantic predecessor: `resource-field` requires its `resource-crud` owner, and `resource-consumer`/`contract-sync` requires backend contract truth; do not let `Dependencies: none` or document order bypass this gate

When adding a persisted field to an existing backend resource, stop and ask the user whether `vonaModule.fileVersion` should increment before changing `meta.version.ts` or the module schema path. A specification can provide context, but it does not replace this direct confirmation. Do not invent a migration strategy during execution.

## Route the smallest approved increment

After approval, hand the smallest coherent unit to the specialist that owns its implementation.

| Work shape                                                           | Route                                                |
| -------------------------------------------------------------------- | ---------------------------------------------------- |
| Vona module, entity, DTO, service, migration, or backend test        | `cabloy-backend-scaffold`                            |
| Zova page, route, component, model, metadata, SSR, or frontend test  | `cabloy-frontend-scaffold`                           |
| OpenAPI, generated consumers, reverse metadata, or consumer drift    | `cabloy-contract-loop`                               |
| Master-detail, resource-field update, or module removal              | The corresponding specialist skill                   |
| Requirement, scope, contract, dependency, or durable-decision change | `cabloy-spec-generation` or `cabloy-domain-planning` |

The execution workflow supplies the approved dossier and preserves the boundary; it does not replace a specialist's CLI-first procedure. Never hand-edit generated consumers, infer an unconfirmed site or flavor, or expand automatically into an adjacent WBS item.

## Verify narrowly and retain evidence

Use the narrowest approved check first, then follow the linked ATP procedures and applicable release gates.

Reuse applicable, already-verified system assurance for unchanged capabilities; verify the business's own authority, outcomes, and affected integration instead of repeating generic system qualification. Check for material implementation, policy/configuration, contract, or integration changes and actual regressions before reusing that assurance. New site/admission boundaries still require qualification. If an authoritative ATP unnecessarily duplicates system checks, route its scope correction to planning rather than silently skipping it or reporting an unexecuted test as passed. See [Reuse system assurance at the owning layer](/ai/verification#reuse-system-assurance-at-the-owning-layer).

1. run the scoped verification specified by the increment
2. sanitize machine-local paths and review secrets, credentials, raw tokens, customer data, and provider identifiers **before** durable retention or sharing
3. retain only reviewed, redacted observed evidence using the suite's existing convention
4. record failures, waivers, invalidation, and supersession rather than erasing history
5. update evidence before updating derived progress

For path-bearing output, combine producer stdout/stderr before sanitizing; do not save a raw intermediate log or use `tee` ahead of the sanitizer. For example, in Bash, using a new output filename (do not enable `set -e` before capturing a known failing verification result):

```bash
set -o pipefail
set -o noclobber
npm run --silent test:agent-governance 2>&1 | npm run --silent evidence:sanitize > evidence.pending.txt
stage_status=( "${PIPESTATUS[@]}" )
printf 'producer_exit=%s sanitizer_exit=%s\n' "${stage_status[0]}" "${stage_status[1]}"
# Only check/retain the artifact if sanitizer_exit is 0; preserve producer failure.
if [ "${stage_status[1]}" -eq 0 ]; then
  npm run --silent evidence:check -- -- evidence.pending.txt
fi
```

Choose the producer from the approved verification scope; this example does not authorize unrelated tests. Evaluate both producer and sanitizer statuses before accepting the artifact. `pipefail` catches upstream failure, but exact per-stage exit codes require immediately capturing Bash `PIPESTATUS` or Zsh `pipestatus` before another command. A failed sanitizer may leave partial sanitized output; do not accept it as evidence. A clean path check cannot turn a failed test into a pass. This pipeline is Bash-specific; Windows/PowerShell requires deliberate UTF-8 handling and separate native process statuses. See [Windows and PowerShell](/reference/repo-scripts#windows-and-powershell) rather than reusing Bash/Zsh syntax.

The sanitizer preserves checkout-relative locations and uses aliases for external roots. It does not automatically intercept terminal/tool output, recognize every absolute path, remove secrets, or certify safe publication. Review remaining sensitive data separately. Preserve original failures, diagnostic meaning and source hashes; label sanitized historical diffs as path-redacted, not byte-exact/apply-ready. See [Evidence path sanitization](/reference/repo-scripts#evidence-path-sanitization) for mappings, supported coverage and incomplete-scan behavior.

Use status precisely:

- `in-progress` — approved work or verification has actually begun
- `planning-complete` — only an opted-in documentary/design WBS task with a named-reviewer, revision-scoped closure disposition and linked planning proof; no source or ATP closure
- `implementation-complete` — source work is complete, but required ATP or release proof remains
- `verified` — all applicable WBS checks and ATPs have durable, linked, redacted observed evidence

`planning-complete` satisfies a predecessor dependency edge but does not unblock a task still recorded `blocked` or grant an execution dossier. Charts count only `verified` toward verified totals and show eligible `planning-complete` closure separately. The burndown calculates remaining = active scope − verified − eligible planning-complete; deferred scope is separate, and all other active statuses remain unfinished. Documentary closure is not runtime ATP verification. A successful build, generation command, hook, manual walkthrough, screenshot, or unrelated test run is not by itself `verified` unless the authoritative test plan defines it as sufficient retained proof. Evidence is revision- and authority-scoped; mark old proof superseded or requiring rerun when relevant source or authority changes.

## Refresh derived charts last

After evidence and progress are accurate, refresh both derived views only when complete supported README/WBS/ATP/progress inputs follow the [chart input contract](/reference/repo-scripts#chart-input-contract). Refresh again when README title/language changes. If legacy/lightweight inputs are incomplete, report the precise omission and route necessary authority repair through planning; never invent business definitions to force chart generation. Find progress rows by `WBS ID` and `Status` headers, not fixed column positions.

```bash
npm run spec:charts -- <suite>
# Use this non-mutating check when verifying an existing chart state:
npm run spec:charts:check -- <suite>
```

The correct update order is:

```text
evidence → progress → derived charts
```

Use the check as a separate non-mutating freshness verification, such as CI or a review of an existing chart state. A passing chart check confirms only the supported chart input contract and generated-view freshness. It is not ATP proof, implementation proof, release approval, or a replacement for reviewing traceability and status semantics. Do not hand-edit an SVG to mask an authority conflict; correct the authoritative Markdown records and regenerate instead. Chart language follows the suite README.

Confirm the available root scripts and their input expectations in the active repository, especially when the work concerns a Cabloy Start checkout or a legacy suite.

For standalone task execution, AI includes a separate **Development Progress Tracking** section in its completion or pause report. During a batch, the coordinator refreshes the eligible charts after reconciling each task's evidence and progress and gives the same tracking links at batch completion or pause, without repeating the full report for every task. Reopen `implementation-gantt.svg`, `implementation-burndown.svg`, or `progress.md` at any time to see the latest recorded snapshot, including between batch tasks. See [Track development progress](/ai/playbook-spec-generation#track-development-progress) for the role of each file. Missing inputs, stale charts, and unchecked freshness are reported explicitly; chart links do not imply live activity monitoring or acceptance proof.

## Keep unsafe operations outside the increment

Without a separate explicit workflow and approval, do not:

- infer Cabloy Start runtime facts from Cabloy Basic
- run `npm run init`, reset or recreate a database, or reinstall dependencies as a first response to drift
- clean, reset, stash, check out, or discard the working tree
- deploy, publish, cut over, operate a provider or webhook, change credentials, or retain secrets
- commit or push
- fabricate evidence or promote status based only on planning artifacts, hooks, builds, or generated outputs
- continue to adjacent WBS work automatically

## Leave a resumable handoff

Finish the increment with a concise record of:

1. target WBS/phase, edition, revision, and working-tree classification
2. implemented scope and explicit exclusions
3. commands and procedures actually run
4. observed evidence and its redacted location
5. resulting status and its precise reason
6. remaining blocker or evidence gap
7. exactly one next action

A next action is a handoff, not authorization to execute another task. If it requires an authority change, return to [Generate a Cabloy Suite Specification](/ai/playbook-spec-generation).

For the public boundaries between docs, skills, suite authority, and CLI workflows, read [Docs, Skills, Rules, and CLI Mapping](/ai/docs-skills-rules-mapping) and [CLI to Skill Map](/ai/cli-to-skill-map).
