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
- Planning-complete tasks: 0
- Active remaining tasks: 17
- Open execution gate: prepare a bounded WBS dossier and obtain execution approval; generation approval does not authorize implementation.
- Initial baseline revision: recorded in the delivery report; no ATP evidence exists.

## WBS Execution Register

| WBS ID          | Status        | Evidence                                                      | Next action                                                       |
| --------------- | ------------- | ------------------------------------------------------------- | ----------------------------------------------------------------- |
| `WBS-LIB-10-01` | `not-started` | None; planning baseline review has not been executed.         | Assign a named reviewer and record the planning-only disposition. |
| `WBS-LIB-20-01` | `not-started` | None; Book Resource has not been scaffolded.                  | Open a bounded backend CRUD dossier after the planning gate.      |
| `WBS-LIB-20-02` | `not-started` | None; Book fields/renderers have not been implemented.        | Execute after the Book CRUD owner.                                |
| `WBS-LIB-20-03` | `not-started` | None; public projections have not been implemented.           | Execute after Book contract fields.                               |
| `WBS-LIB-30-01` | `not-started` | None; BorrowingRecord Resource has not been scaffolded.       | Execute after Book Resource baseline.                             |
| `WBS-LIB-30-02` | `not-started` | None; request Actions have not been implemented.              | Execute after Loan Resource baseline.                             |
| `WBS-LIB-30-03` | `not-started` | None; review lifecycle has not been implemented.              | Execute after user request Actions.                               |
| `WBS-LIB-40-01` | `not-started` | None; OpenAPI/consumer synchronization has not run.           | Execute after Book/Loan backend contracts.                        |
| `WBS-LIB-40-02` | `not-started` | None; five-book seed has not been added.                      | Execute after Book Resource and fields.                           |
| `WBS-LIB-50-01` | `not-started` | None; generated consumer handoff has not been completed.      | Execute after contract synchronization.                           |
| `WBS-LIB-60-01` | `not-started` | None; Admin Resource integration has not been completed.      | Execute after generated consumers.                                |
| `WBS-LIB-60-02` | `not-started` | None; Web catalog/detail pages have not been completed.       | Execute after generated consumers and seed.                       |
| `WBS-LIB-60-03` | `not-started` | None; My Loans/navigation has not been completed.             | Execute after Loan lifecycle and generated consumers.             |
| `WBS-LIB-70-01` | `not-started` | None; regular-user MCP/AI Chat tools have not been completed. | Execute after request Actions and contract sync.                  |
| `WBS-LIB-70-02` | `not-started` | None; systemAdmin MCP/AI Chat tools have not been completed.  | Execute after Admin Resource and regular-user tool policy.        |
| `WBS-LIB-80-01` | `not-started` | None; integration ATPs have not run.                          | Execute after all affected consumers and tools.                   |
| `WBS-LIB-80-02` | `not-started` | None; migration/build/release readiness has not been checked. | Execute after integration verification.                           |

## Open Decision Register

| Decision                         | Status               | Owner/closure                                                                  |
| -------------------------------- | -------------------- | ------------------------------------------------------------------------------ |
| Suite/module identity            | Accepted in ADR 0001 | User-confirmed; no further generation blocker.                                 |
| Existing `systemAdmin` authority | Accepted in ADR 0001 | User-confirmed; implementation must use ordinary RBAC policy.                  |
| One Book row per physical copy   | Accepted in ADR 0001 | User-confirmed; title-level copy aggregation deferred.                         |
| Approval-only availability       | Accepted in ADR 0001 | User-confirmed; pending requests do not reserve.                               |
| Delete Book with history         | Accepted in ADR 0001 | User-confirmed; implementation guard and ATP required.                         |
| Initial fileVersion              | Accepted in ADR 0001 | User-confirmed; new fields belong to initial module version.                   |
| Web/Admin site strategy          | Accepted in ADR 0001 | Reuse observed Basic sites; no new tuple.                                      |
| Execution approval               | Open                 | Must be granted for a bounded WBS dossier separately from generation approval. |

## Current Evidence Index

No evidence records exist. No task is implementation-complete or verified.

## Update Rules and Next Steps

Update this register only after an owned WBS task changes status and retains its own proof. Refresh eligible charts after progress/WBS/test-plan/README changes. The first candidate increment is `WBS-LIB-10-01`, followed by the Book `resource-crud` task `WBS-LIB-20-01`; both require their own execution dossier/approval and the latter depends on the planning-only review closure.

## Related Records

- [README](./README.md)
- [PRD](./prd.md)
- [SRS](./srs.md)
- [WBS](./pdp-wbs.md)
- [Test plan](./test-plan.md)
- [Boundary ADR](./decisions/0001-library-boundaries.md)
