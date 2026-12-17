# Traceability and Status Rules

These rules protect the distinction between planning authority, delivery sequencing, executable proof, and derived status.

## Identifier conventions

Choose one concise domain prefix and use it consistently:

```text
PRD-<DOMAIN>-<CAPABILITY>-01
SRS-<DOMAIN>-<CAPABILITY>-01
WBS-<DOMAIN>-<PHASE>-01
ATP-<DOMAIN>-<CAPABILITY>-01
EVD-<DOMAIN>-<CAPABILITY>-01   # only after evidence is observed
```

A shorter `PRD-<DOMAIN>-01` / `SRS-<DOMAIN>-01` form is acceptable for a small capability. IDs must be stable: do not renumber existing records merely to make a table look tidy. If an existing suite already has a convention, preserve it.

## Identifier registry and reference validation

Before reporting a generated baseline or an authority update complete, build a temporary registry. Collect formal definitions from their owning documents (`prd.md`, `srs.md`, `pdp-wbs.md`, and `test-plan.md`) and scan every generated non-evidence Markdown record for references, including core records, `decisions/*.md`, presentation/rollout records, phase indexes, and `runbooks/*.md`.

- A **formal definition** is one atomic requirement, contract, WBS task, or ATP scenario declaration in its owning document. A prose mention, matrix cell, evidence-record format example, range, wildcard, template placeholder such as `<DOMAIN>`, or generic ellipsis is not a definition.
- A **concrete reference** names one complete instantiated ID, such as `SRS-<DOMAIN>-CAT-01` or `ATP-<DOMAIN>-CON-01`. It must resolve to exactly one formal definition in its owning document. Do not create duplicate definitions or dangling concrete references.
- A wildcard or range, such as `SRS-<DOMAIN>-CAT-*` or `ATP-<DOMAIN>-01`–`03`, is aggregation notation only. It may summarize already-defined records, but cannot define them or satisfy an exact reference/traceability requirement.
- Preserve an existing suite's ID convention when extending it. For a new baseline, use the chosen convention consistently across definitions and references.
- Report missing owners, duplicate definitions, and orphaned material definitions separately; correct the authoritative records before completion.
- Validate the canonical PRD -> SRS -> WBS -> ATP chain by exact defined IDs, while allowing a many-to-many relationship where the matrices make it explicit.
- This static audit covers generated planning records only. Exclude `evidence/`: evidence is created after observed execution and cannot establish or repair planning authority.
- Run `npm run spec:check -- <suite>` for the planning authority audit; add `--lightweight` only for explicitly agreed limited scope. Derive chain associations from explicit declaration-body Traceability, not matrix co-occurrence.
- `canonical-spec-input.md` specifies new declarations and compatible legacy catalogue roles. Matrix/evidence mentions cannot establish definitions.
- With complete supported chart inputs, run `npm run spec:charts:check -- <suite>` after generation to verify model consistency and freshness. This is a separate gate, not the PRD/SRS audit or evidence review.

## Canonical chain

Maintain this chain across the core records:

```text
PRD requirement -> SRS contract -> PDP/WBS task -> ATP scenario -> observed evidence
```

Minimum cardinality for a material in-scope requirement:

- one PRD requirement;
- at least one SRS contract;
- at least one WBS task;
- at least one ATP scenario;
- zero evidence records before execution, and at least one retained evidence record before `verified`.

A single ATP may prove several related requirements, but the matrices must make the relationship explicit. A WBS item may cover several contracts, but it still needs bounded completion checks. The full-chain minimum applies to material in-scope product requirements; a separately sourced engineering obligation or a documentary coordination gate need not invent a product parent or an executable ATP. Use the narrowly scoped declaration-local `Traceability exception` classifications in `canonical-spec-input.md` only for those genuine cases. The unaffected direction still needs an exact-ID link, and review/closure still needs applicable retained proof. An exception is not a deferred status, evidence waiver, acceptance result, or release approval.

### Planning-baseline review gate

A WBS task that solely reviews and approves the whole PRD/SRS/WBS/ATP baseline before feature work may declare `Traceability mode: planning-baseline-review` in its own Phase 10 task body. It must name a local accepted boundary ADR under `decisions/` as `Review authority: [ADR](./decisions/<file>.md)`, and retain substantive Tasks and Acceptance checks for the baseline review. It must not claim to implement a specific SRS contract or execute a formal ATP, including in its title, Tasks, or Acceptance checks. The ADR may use the existing `## Status` followed by `Accepted` or `Accepted.` convention; the auditor does not require new owner or acceptance fields in the ADR, and acceptance of the ADR alone does not prove the review occurred. This explicit process gate alone is exempt from the WBS-specific SRS incoming and ATP outgoing exact-ID checks in the complete audit; all product-chain definitions, ordinary WBS tasks, references, dependencies, and progress remain checked. It cannot classify implementation, migration, contract-loop, release, or mixed-scope work. Do not infer this type from a title, task number, review status, or a summary table, and do not combine it with `Traceability exception: authority-only`.

This differs from `authority-only`, which still requires an exact SRS incoming link and exempts only the ATP outgoing link. Both traceability classifications are independent of `Completion mode: planning-only.`; neither makes a task eligible for `planning-complete`. An audit exception is not approval or proof: the ADR decision owner must separately accept the baseline, and the progress record must retain that review's attributable approval before `verified` is appropriate. It does not create an ATP execution record, change any business traceability, or relax the evidence rule for other WBS work.

## Authority-first updates

When a requirement or durable boundary changes:

1. update the authoritative PRD, SRS, or ADR first;
2. update traceability matrices;
3. update WBS dependencies and completion checks;
4. update ATP procedures and expected proof;
5. update progress and evidence pointers;
6. reassess prior evidence and statuses whose assumptions changed;
7. run the applicable full/lightweight planning audit and review legacy gaps without inventing business definitions;
8. with complete supported chart inputs, regenerate both charts and run `npm run spec:charts:check -- <suite>`; otherwise report the precise chart-input gap;
9. review human approval, controlling TODOs, and retained proof separately.

Downstream records do not silently override authority. Charts cannot authorize scope, dependencies, dates, evidence, or status. Their language follows `README.md`; title/language edits also require regeneration when chart inputs are complete.

## Status semantics

| Status                    | Meaning                                                                                                                                                             |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `not-started`             | Defined, but implementation or acceptance evidence has not started.                                                                                                 |
| `in-progress`             | Work or verification has started, but closure checks are incomplete.                                                                                                |
| `planning-complete`       | Opted-in documentary/design-only WBS checks have a named-reviewer, revision-scoped closure disposition and retained planning proof; source and ATP remain unproven. |
| `implementation-complete` | Source work is reported complete, but evidence required to close that WBS item is incomplete.                                                                       |
| `verified`                | The WBS item's own applicable checks and ATPs passed, with durable evidence of revision, environment, procedure, result, and redacted artifact location.            |
| `blocked`                 | A failed gate, dependency, or unresolved decision prevents closure.                                                                                                 |
| `waived`                  | A temporary exception explicitly approved with owner, reason, and expiry.                                                                                           |
| `deferred`                | Explicitly postponed scope; it is not complete or verified.                                                                                                         |

For a newly created plan, initialize delivery rows as `not-started`, `deferred`, or `blocked` as appropriate. Creating Markdown files never makes a task `planning-complete`, implementation `implementation-complete`, or ATP `verified`. Only a formally declared `Completion mode: planning-only.` task with documentary acceptance checks, revision-scoped evidence and an explicit named-reviewer closure disposition may reach `planning-complete`; `authority-only` traceability does not establish this eligibility. A planning-complete predecessor satisfies its WBS dependency edge, but blocked/deferred/waived successors stay gated and require their own decisions and approvals. `implementation-complete`, `waived` and `deferred` do not satisfy predecessor completion. Only `verified` contributes to verified totals. The burndown separately reports eligible `planning-complete` closure and subtracts both from active scope to calculate unfinished work; deferred scope is excluded, and all other active statuses remain unfinished.

### README and ADR decision-status consistency

Keep the status domain explicit:

- **Observed existing** targets are inspected and cited repository facts.
- **Confirmed inputs** are explicitly supplied/confirmed values; they are not automatically accepted durable designs.
- **Proposed new** targets remain proposals while design checks, explicit approval, or ADR acceptance are missing.
- **Explicitly approved new** targets require framework/collision validation, explicit concrete design approval, and an `Accepted` governing ADR. Their source may be created later under a separately approved bounded execution dossier; absence of that future source is not a design blocker.
- Generation approval, ADR acceptance, and execution approval are separate domains. Keep any partially approved target state and controlling TODOs explicit.

A README may summarize observed facts and confirmed inputs, but it must not label a proposed target baseline, topology, scope boundary, or durable decision as `Confirmed` or `Accepted` while its governing ADR remains `Proposed`. Use neutral wording such as “Product and Technical Baseline,” and label individual entries by their actual state. The ADR remains authoritative; a README summary never upgrades its status.

## Evidence requirements

A retained evidence entry should include:

- linked PRD, SRS, WBS, and ATP IDs;
- source revision or commit;
- database, environment, and flavor/site when relevant;
- exact command, API procedure, or browser procedure;
- fixture and explicit concurrency interleaving when relevant;
- observed pass/fail result;
- durable log, response, screenshot, CI job, or artifact path;
- redaction statement and any waiver metadata.

Evidence must be synthetic or redacted. Never retain credentials, raw tokens, signed callback state, secrets, live provider identifiers, or real customer/payment data merely to prove a scenario.

Plan machine-local path sanitization before durable retention, including compiler stderr and exception stacks. Preserve useful repository-relative locations, failures, exit codes, and original source hashes; use stable aliases for external roots. Follow `cabloy-spec-execution-task`'s `references/status-and-evidence.md` retention/check procedure and the public command reference at `repo-docs/reference/repo-scripts.md#evidence-path-sanitization`. Path checking covers declared patterns only; it is not secret scanning, producer success, or ATP proof.

A planned command is not a result. A code reading, design review, manual walkthrough, or single screenshot is not by itself sufficient for `verified` unless the applicable test plan explicitly defines it as adequate proof and the result is retained.

## Waivers

Every temporary waiver names:

- owner;
- reason;
- affected requirement/ATP/WBS;
- expiry date or time;
- compensating control, when relevant.

An expired waiver automatically becomes a release blocker. Do not hide an unresolved waiver in prose.

## Initial-plan safeguards

Do not:

- write `passed`, `verified`, `implemented`, or a fabricated evidence ID without an observed result;
- copy example-suite module names, API paths, test counts, CI links, or state assertions into a new domain;
- claim that a source path, API, flavor, generator, migration, test, build, or browser flow exists when it was not inspected;
- create empty evidence records just to make the traceability chain appear complete;
- mark progress `implementation-complete` because the planning set was generated;
- place a new requirement only in `progress.md`;
- reference an exact SRS or ATP ID that has no formal definition in `srs.md` or `test-plan.md`;
- use a wildcard, range, prose mention, or evidence-format example as if it defined an atomic PRD, SRS, WBS, or ATP record;
- describe a proposed target or durable boundary as confirmed/accepted in README while its governing ADR remains `Proposed`;
- let an optional presentation matrix, runbook, or rollout record redefine PRD/SRS authority;
- introduce OpenSpec or another parallel authority by duplicating these records without a repository-level decision defining ownership, migration, history, traceability, and duplicate-prevention rules.

If a fact is unknown, write `TODO(confirm)` or a neutral placeholder and put the decision gate in the ADR, SRS, WBS, or progress register according to its authority.
