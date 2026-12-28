# A Library Progress Register

See the [suite README](./README.md) for the authority map. This file is derived execution status, not a second requirements or contract document.

## Purpose and Authority

The register starts the approved suite at `not-started`. It records status, blockers, next proof, and evidence pointers after bounded execution. No implementation or ATP evidence exists at generation time.

## Status Definitions

- `not-started`: defined, but implementation or acceptance evidence has not started.
- `in-progress`: work started, but closure checks are incomplete.
- `planning-complete`: an opted-in planning task has named-reviewer, revision-scoped documentary closure; it is not runtime verification.
- `implementation-complete`: source work is reported complete, but ATP evidence or release gates remain.
- `verified`: required ATP evidence is retained with revision, environment, procedure, result, and redacted artifact.
- `blocked`: a dependency, decision, or failed gate prevents closure.
- `waived`: temporary exception with owner, reason, and expiry.
- `deferred`: explicitly postponed scope.

## Current Delivery Overview

- Suite: `a-library`
- Current status: `not-started`
- Verified tasks: 0
- Planning-complete tasks: 1
- Active remaining tasks: 16
- Open execution gate: the planning baseline is frozen by the named reviewer; implementation tasks still require their dependency-ready execution gates and retained ATP evidence.
- Planning review disposition: `planning-complete` for `WBS-LIB-10-01`, reviewed by `zhennann` against the planning-repair worktree based on `8e52c2a83d08c9fff6bfe08a1c2a48a62bba2e01`; the accepted ADR boundary is confirmed, PRD/SRS traceability mappings are reconciled, and `WBS-LIB-20-02` now contains backend contract work only while frontend Resource field follow-up belongs to `WBS-LIB-50-01`.
- Initial baseline revision: `8e52c2a83d08c9fff6bfe08a1c2a48a62bba2e01`; no ATP evidence exists.

## WBS Execution Register

| WBS ID          | Status              | Evidence                                                                                                                                                                                                                   | Next action                                                                               |
| --------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `WBS-LIB-10-01` | `planning-complete` | Planning-only review by `zhennann`; accepted ADR 0001 confirmed, PRD/SRS traceability repaired, and WBS-LIB-20-02 backend/frontend boundary clarified in the current planning-repair worktree. No runtime or ATP evidence. | Reconcile the current worktree/commit revision, then open the Book Resource CRUD dossier. |
| `WBS-LIB-20-01` | `not-started`       | None; Book Resource has not been scaffolded.                                                                                                                                                                               | Open a bounded backend CRUD dossier after the planning gate.                              |
| `WBS-LIB-20-02` | `not-started`       | None; backend Book fields and contract metadata have not been implemented. Frontend image/Markdown renderers are explicitly assigned to WBS-LIB-50-01 after contract synchronization.                                      | Execute after the Book CRUD owner.                                                        |
| `WBS-LIB-20-03` | `not-started`       | None; public projections have not been implemented.                                                                                                                                                                        | Execute after Book contract fields.                                                       |
| `WBS-LIB-30-01` | `not-started`       | None; BorrowingRecord Resource has not been scaffolded.                                                                                                                                                                    | Execute after Book Resource baseline.                                                     |
| `WBS-LIB-30-02` | `not-started`       | None; request Actions have not been implemented.                                                                                                                                                                           | Execute after Loan Resource baseline.                                                     |
| `WBS-LIB-30-03` | `not-started`       | None; review lifecycle has not been implemented.                                                                                                                                                                           | Execute after user request Actions.                                                       |
| `WBS-LIB-40-01` | `not-started`       | None; OpenAPI/consumer synchronization has not run.                                                                                                                                                                        | Execute after Book/Loan backend contracts.                                                |
| `WBS-LIB-40-02` | `not-started`       | None; five-book seed has not been added.                                                                                                                                                                                   | Execute after Book Resource and fields.                                                   |
| `WBS-LIB-50-01` | `not-started`       | None; generated consumer handoff has not been completed.                                                                                                                                                                   | Execute after contract synchronization.                                                   |
| `WBS-LIB-60-01` | `not-started`       | None; Admin Resource integration has not been completed.                                                                                                                                                                   | Execute after generated consumers.                                                        |
| `WBS-LIB-60-02` | `not-started`       | None; Web catalog/detail pages have not been completed.                                                                                                                                                                    | Execute after generated consumers and seed.                                               |
| `WBS-LIB-60-03` | `not-started`       | None; My Loans/navigation has not been completed.                                                                                                                                                                          | Execute after Loan lifecycle and generated consumers.                                     |
| `WBS-LIB-70-01` | `not-started`       | None; regular-user MCP/AI Chat tools have not been completed.                                                                                                                                                              | Execute after request Actions and contract sync.                                          |
| `WBS-LIB-70-02` | `not-started`       | None; systemAdmin MCP/AI Chat tools have not been completed.                                                                                                                                                               | Execute after Admin Resource and regular-user tool policy.                                |
| `WBS-LIB-80-01` | `not-started`       | None; integration ATPs have not run.                                                                                                                                                                                       | Execute after all affected consumers and tools.                                           |
| `WBS-LIB-80-02` | `not-started`       | None; migration/build/release readiness has not been checked.                                                                                                                                                              | Execute after integration verification.                                                   |

## Open Decision Register

| Decision                         | Status                              | Owner/closure                                                                                                                                   |
| -------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Suite/module identity            | Accepted in ADR 0001                | User-confirmed; no further generation blocker.                                                                                                  |
| Existing `systemAdmin` authority | Accepted in ADR 0001                | User-confirmed; implementation must use ordinary RBAC policy.                                                                                   |
| One Book row per physical copy   | Accepted in ADR 0001                | User-confirmed; title-level copy aggregation deferred.                                                                                          |
| Approval-only availability       | Accepted in ADR 0001                | User-confirmed; pending requests do not reserve.                                                                                                |
| Delete Book with history         | Accepted in ADR 0001                | User-confirmed; implementation guard and ATP required.                                                                                          |
| Initial fileVersion              | Accepted in ADR 0001                | User-confirmed; new fields belong to initial module version.                                                                                    |
| Web/Admin site strategy          | Accepted in ADR 0001                | Reuse observed Basic sites; no new tuple.                                                                                                       |
| Execution approval               | Granted for the approved full batch | The coordinator may dispatch each listed task when its dependency and semantic gates pass; no task may expand beyond the approved WBS boundary. |

## Current Evidence Index

No evidence records exist. No task is implementation-complete or verified.

## Update Rules and Next Steps

Update this register only after an owned WBS task changes status and retains its own proof. Refresh eligible charts after progress/WBS/test-plan/README changes. The planning-only review is complete for `WBS-LIB-10-01`; the next candidate is the Book `resource-crud` task `WBS-LIB-20-01`, which now has its planning predecessor satisfied and remains subject to its own task-local readiness, implementation, and ATP evidence gates.

## Related Records

- [README](./README.md)
- [PRD](./prd.md)
- [SRS](./srs.md)
- [WBS](./pdp-wbs.md)
- [Test plan](./test-plan.md)
- [Boundary ADR](./decisions/0001-library-boundaries.md)
