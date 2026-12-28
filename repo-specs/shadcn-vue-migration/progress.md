# shadcn-vue Migration POC Progress

## Purpose and Authority

This is the derived execution register for the formal Phase 1 POC. The [PRD](./prd.md), [SRS](./srs.md), [PDP/WBS](./pdp-wbs.md), and [test plan](./test-plan.md) remain authoritative. This file records status, evidence pointers, blockers, and next proof only.

Last reviewed: 2026-12-28.

## Status Definitions

- `not-started`: defined, but implementation or acceptance evidence has not started.
- `in-progress`: work started, but closure checks remain.
- `implementation-complete`: source work is complete, but ATP evidence is incomplete.
- `verified`: applicable ATP passed with durable revision, environment, procedure, result, and redacted evidence.
- `blocked`: a dependency, decision, or failed gate prevents closure.
- `waived`: temporary approved exception with owner, reason, and expiry.
- `deferred`: explicitly postponed scope.

## Current Delivery Overview

| Phase                                     | Status        | Completion basis                                                                                | Current evidence / blocker                                                                                                                           | Next action                                                                            |
| ----------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 20 — Low-risk foundation and theme matrix | `not-started` | `WBS-SHADCN-20-01` is defined with `ATP-SHADCN-P2-01`; execution evidence is not yet available. | Dependency `WBS-SHADCN-10-01` is verified. Phase 2 is approved as a bounded dependency-neutral increment; no external primitive dependency is added. | Execute the approved WBS dossier, then record ATP evidence before changing status.     |
| 10 — Phase 1 coexistence POC              | `verified`    | `WBS-SHADCN-10-01` and `ATP-SHADCN-POC-01` passed for the approved demo-basic Admin/Web slice.  | [ATP-SHADCN-POC-01 evidence](./evidence/phase-10/ATP-SHADCN-POC-01.md); paired Basic build and 2 focused E2E tests passed.                           | Preserve the verified boundary and keep later interaction/accessibility work separate. |

## WBS Execution Register

| WBS ID             | Status        | Evidence                                                                                                                                                                          | Next action                                                                                                    |
| ------------------ | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `WBS-SHADCN-20-01` | `not-started` | No execution evidence; approved Phase 2 dossier is bounded by ADR 0002 and `ATP-SHADCN-P2-01`.                                                                                    | Implement Card/Badge/Button foundation and theme matrix; retain Dialog/Popover findings as separate follow-up. |
| `WBS-SHADCN-10-01` | `verified`    | [ATP-SHADCN-POC-01](./evidence/phase-10/ATP-SHADCN-POC-01.md); `npm run deps:zova`, `npm run tsc:zova`, paired Basic build, focused Admin/Web E2E, format and diff checks passed. | Preserve the POC boundary; do not infer later interaction or DaisyUI-removal readiness.                        |

## Open Decision Register

| Decision                                            | Affected scope              | Status                       | Closure condition                                                                                                             |
| --------------------------------------------------- | --------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Shared UI adapter module                            | Future Phase 2+             | Deferred                     | Create a separate approved WBS/ADR if a named cross-module consumer requires extraction.                                      |
| `reka-ui` / shadcn CLI version and license strategy | Future Phase 2+             | Deferred                     | ADR 0002 keeps Phase 2 dependency-neutral; record a superseding concrete version/license decision before adding a dependency. |
| Dialog/Popover accessibility closure                | Follow-up after Phase 2     | Blocked from readiness claim | Resolve focus trap/restore, accessible naming, popup lifecycle, and keyboard acceptance in a separate WBS/ATP.                |
| Button `asChild` behavior boundary                  | Phase 2 foundation          | To resolve in implementation | Remove the bypassing API or constrain it before `WBS-SHADCN-20-01` can be verified.                                           |
| DaisyUI removal target and release/rollback         | Future Phase 5              | Deferred                     | Require all direct consumers, affected flavors, SSR/hydration, and rollback acceptance before proposing removal.              |
| Formal full-suite migration baseline                | Future planning maintenance | Deferred                     | Expand this lightweight POC authority set only when the next bounded increment is approved.                                   |

## Current Evidence Index

- Phase 2 evidence: not yet available; `ATP-SHADCN-P2-01` remains unexecuted.
- [ATP-SHADCN-POC-01](./evidence/phase-10/ATP-SHADCN-POC-01.md): Admin/Web SSR, hydration, theme, form, Select, Dialog, Popover, paired build, and focused E2E evidence.
- [Phase 1 POC implementation record](./phase-1-poc.md): implementation scope and limitations.
- [Baseline inventory](./baseline-inventory.md): edition, flavor, build, theme, and DaisyUI baseline.

## Update Rules and Next Steps

Update evidence first, then this register, then the derived charts. Do not add requirements, contracts, dependencies, or acceptance scenarios here. A later source or authority change must supersede affected evidence before status is retained. The next single action is to execute the approved bounded `WBS-SHADCN-20-01` dossier. Its completion will not authorize external dependency adoption, shared adapter extraction, Commerce migration, or DaisyUI removal.

## Related Records

- [README](./README.md)
- [PRD](./prd.md)
- [SRS](./srs.md)
- [PDP/WBS](./pdp-wbs.md)
- [Test Plan](./test-plan.md)
- [Phase 1 POC](./phase-1-poc.md)
