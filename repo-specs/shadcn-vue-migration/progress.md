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

| Phase                                     | Status        | Completion basis                                                                                                                            | Current evidence / blocker                                                                                                                                                      | Next action                                                                                                           |
| ----------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 30 — Dependency compatibility evaluation  | `not-started` | `WBS-SHADCN-30-01` is defined as a planning-only evaluation with proposed ADR 0003 and `ATP-SHADCN-P3-01`; no runtime adoption is approved. | Predecessor `WBS-SHADCN-20-01` is verified. Record registry, license, SSR, generation, and rollback evidence before changing the ADR status.                                    | Execute the approved planning-only evaluation without mutating the application dependency closure.                    |
| 20 — Low-risk foundation and theme matrix | `verified`    | `WBS-SHADCN-20-01` and `ATP-SHADCN-P2-01` passed for the dependency-neutral demo-basic Admin/Web foundation slice.                          | [ATP-SHADCN-P2-01 evidence](./evidence/phase-20/ATP-SHADCN-P2-01.md); paired Basic build, 2 focused E2E tests, theme matrix, type, format, spec audit, and chart checks passed. | Preserve the foundation boundary; obtain a new approved WBS before external dependency adoption or shared extraction. |
| 10 — Phase 1 coexistence POC              | `verified`    | `WBS-SHADCN-10-01` and `ATP-SHADCN-POC-01` passed for the approved demo-basic Admin/Web slice.                                              | [ATP-SHADCN-POC-01 evidence](./evidence/phase-10/ATP-SHADCN-POC-01.md); paired Basic build and 2 focused E2E tests passed.                                                      | Preserve the verified boundary and keep later interaction/accessibility work separate.                                |

## WBS Execution Register

| WBS ID             | Status        | Evidence                                                                                                                                                                          | Next action                                                                                   |
| ------------------ | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `WBS-SHADCN-30-01` | `not-started` | No evaluation evidence; ADR 0003 is `Proposed` and `ATP-SHADCN-P3-01` is unexecuted.                                                                                              | Execute the isolated planning-only evaluation; do not install or adopt dependencies.          |
| `WBS-SHADCN-10-02` | `verified`    | [ATP-SHADCN-POC-02](./evidence/phase-10/ATP-SHADCN-POC-02.md); focused Admin/Web E2E, paired build, type, format, diff, spec audit, and chart checks passed.                      | Preserve the focused overlay boundary; do not infer full accessibility certification.         |
| `WBS-SHADCN-20-01` | `verified`    | [ATP-SHADCN-P2-01](./evidence/phase-20/ATP-SHADCN-P2-01.md); paired Basic build, focused E2E, theme matrix, type, format, diff, spec audit, and chart checks passed.              | Preserve the dependency-neutral boundary; do not infer Commerce or DaisyUI-removal readiness. |
| `WBS-SHADCN-10-01` | `verified`    | [ATP-SHADCN-POC-01](./evidence/phase-10/ATP-SHADCN-POC-01.md); `npm run deps:zova`, `npm run tsc:zova`, paired Basic build, focused Admin/Web E2E, format and diff checks passed. | Preserve the POC boundary; do not infer later interaction or DaisyUI-removal readiness.       |

## Open Decision Register

| Decision                                            | Affected scope              | Status   | Closure condition                                                                                                                                                  |
| --------------------------------------------------- | --------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Shared UI adapter module                            | Future Phase 3+             | Deferred | Create a separate approved WBS/ADR if a named cross-module consumer requires extraction.                                                                           |
| `reka-ui` / shadcn CLI version and license strategy | WBS-SHADCN-30-01            | Proposed | ADR 0003 records observed `reka-ui@2.13.1` and `shadcn-vue@2.9.0` candidates; complete ATP evaluation before choosing Accepted, Rejected, or Deferred.             |
| Dialog/Popover accessibility closure                | WBS-SHADCN-10-02            | Resolved | Focus trap/restore, accessible naming, popup lifecycle, and keyboard acceptance passed `ATP-SHADCN-POC-02`; full accessibility certification remains out of scope. |
| Button `asChild` behavior boundary                  | Phase 2 foundation          | Resolved | The bypassing `asChild` API was removed; normal Button rendering remains delegated to `ZButton`.                                                                   |
| DaisyUI removal target and release/rollback         | Future Phase 5              | Deferred | Require all direct consumers, affected flavors, SSR/hydration, and rollback acceptance before proposing removal.                                                   |
| Formal full-suite migration baseline                | Future planning maintenance | Deferred | Expand this lightweight POC authority set only when the next bounded increment is approved.                                                                        |

## Current Evidence Index

- Phase 3 evidence: not yet available; `ATP-SHADCN-P3-01` remains unexecuted.
- [ATP-SHADCN-POC-02](./evidence/phase-10/ATP-SHADCN-POC-02.md): focused overlay accessibility and Select value-semantics evidence; 2 Admin/Web tests passed.
- [ATP-SHADCN-P2-01](./evidence/phase-20/ATP-SHADCN-P2-01.md): Card/Badge/Button foundation and Admin/Web light/dark/orange theme matrix; 2 focused tests passed.
- [ATP-SHADCN-POC-01](./evidence/phase-10/ATP-SHADCN-POC-01.md): Admin/Web SSR, hydration, theme, form, Select, Dialog, Popover, paired build, and focused E2E evidence.
- [Phase 1 POC implementation record](./phase-1-poc.md): implementation scope and limitations.
- [Baseline inventory](./baseline-inventory.md): edition, flavor, build, theme, and DaisyUI baseline.

## Update Rules and Next Steps

Update evidence first, then this register, then the derived charts. Do not add requirements, contracts, dependencies, or acceptance scenarios here. A later source or authority change must supersede affected evidence before status is retained. The next single action is to execute the approved planning-only `WBS-SHADCN-30-01` evaluation. It does not authorize package installation, external dependency adoption, shared adapter extraction, Commerce migration, or DaisyUI removal.

## Related Records

- [README](./README.md)
- [PRD](./prd.md)
- [SRS](./srs.md)
- [PDP/WBS](./pdp-wbs.md)
- [Test Plan](./test-plan.md)
- [Phase 1 POC](./phase-1-poc.md)
