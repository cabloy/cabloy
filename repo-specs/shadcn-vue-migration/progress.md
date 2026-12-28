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

| Phase                                     | Status     | Completion basis                                                                                                                                                                                         | Current evidence / blocker                                                                                                                                                                                                        | Next action                                                                                                           |
| ----------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 50 — Zova-root shared shadcn source       | `verified` | `WBS-SHADCN-50-01` and `ATP-SHADCN-P5-01` passed for root `components.json`, root `reka-ui@2.13.1`, official Dialog composition, two independent client portals, paired builds and both SSR entry modes. | [ATP-SHADCN-P5-01 evidence](./evidence/phase-50/ATP-SHADCN-P5-01.md); Commerce, other components and DaisyUI removal remain deferred.                                                                                             | Preserve the root boundary; require a new bounded decision before further component extraction or migration.          |
| 40 — Manual Reka UI adapter increment     | `verified` | `WBS-SHADCN-40-01` and `ATP-SHADCN-P4-01` passed for one manual `reka-ui@2.13.1` Dialog adapter in `demo-basic`.                                                                                         | [ATP-SHADCN-P4-01 evidence](./evidence/phase-40/ATP-SHADCN-P4-01.md); dependency sync, typecheck, paired build, 3 focused E2E tests, license closure, no-contract-change, and rollback checks passed.                             | Preserve the bounded adapter; do not infer shared extraction, Commerce migration, or DaisyUI-removal readiness.       |
| 30 — Dependency compatibility evaluation  | `verified` | `WBS-SHADCN-30-01` and `ATP-SHADCN-P3-01` completed the bounded CLI compatibility evaluation.                                                                                                            | [ATP-SHADCN-P3-01 evidence](./evidence/phase-30/ATP-SHADCN-P3-01.md); registry, license, CLI, SSR, generation-boundary, and no-mutation checks passed; ADR 0004 accepts manual integration design, not implementation completion. | Create and approve the bounded implementation WBS before changing application dependencies.                           |
| 20 — Low-risk foundation and theme matrix | `verified` | `WBS-SHADCN-20-01` and `ATP-SHADCN-P2-01` passed for the dependency-neutral demo-basic Admin/Web foundation slice.                                                                                       | [ATP-SHADCN-P2-01 evidence](./evidence/phase-20/ATP-SHADCN-P2-01.md); paired Basic build, 2 focused E2E tests, theme matrix, type, format, spec audit, and chart checks passed.                                                   | Preserve the foundation boundary; obtain a new approved WBS before external dependency adoption or shared extraction. |
| 10 — Phase 1 coexistence POC              | `verified` | `WBS-SHADCN-10-01` and `ATP-SHADCN-POC-01` passed for the approved demo-basic Admin/Web slice.                                                                                                           | [ATP-SHADCN-POC-01 evidence](./evidence/phase-10/ATP-SHADCN-POC-01.md); paired Basic build and 2 focused E2E tests passed.                                                                                                        | Preserve the verified boundary and keep later interaction/accessibility work separate.                                |

## WBS Execution Register

| WBS ID             | Status     | Evidence                                                                                                                                                                                                                                           | Next action                                                                                                                                        |
| ------------------ | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WBS-SHADCN-50-01` | `verified` | [ATP-SHADCN-P5-01](./evidence/phase-50/ATP-SHADCN-P5-01.md); official Dialog composition and Reka ref compatibility patch verified with paired builds, integrated/standalone SSR and two-instance E2E. Server `body` Teleport remains unsupported. | Preserve the root boundary; do not infer broader migration readiness.                                                                              |
| `WBS-SHADCN-40-01` | `verified` | [ATP-SHADCN-P4-01](./evidence/phase-40/ATP-SHADCN-P4-01.md); dependency sync, typecheck, paired build, 3 focused E2E tests, license closure, no-contract-change, and rollback checks passed.                                                       | Preserve the bounded adapter; do not infer shared extraction, Commerce migration, or DaisyUI-removal readiness.                                    |
| `WBS-SHADCN-30-01` | `verified` | [ATP-SHADCN-P3-01](./evidence/phase-30/ATP-SHADCN-P3-01.md); exact registry, license, CLI, SSR, generation-boundary, and no-mutation checks passed.                                                                                                | Compatibility evaluation is closed; ADR 0004 accepts the manual design posture. Do not execute until a bounded implementation WBS/ATP is approved. |
| `WBS-SHADCN-10-02` | `verified` | [ATP-SHADCN-POC-02](./evidence/phase-10/ATP-SHADCN-POC-02.md); focused Admin/Web E2E, paired build, type, format, diff, spec audit, and chart checks passed.                                                                                       | Preserve the focused overlay boundary; do not infer full accessibility certification.                                                              |
| `WBS-SHADCN-20-01` | `verified` | [ATP-SHADCN-P2-01](./evidence/phase-20/ATP-SHADCN-P2-01.md); paired Basic build, focused E2E, theme matrix, type, format, diff, spec audit, and chart checks passed.                                                                               | Preserve the dependency-neutral boundary; do not infer Commerce or DaisyUI-removal readiness.                                                      |
| `WBS-SHADCN-10-01` | `verified` | [ATP-SHADCN-POC-01](./evidence/phase-10/ATP-SHADCN-POC-01.md); `npm run deps:zova`, `npm run tsc:zova`, paired Basic build, focused Admin/Web E2E, format and diff checks passed.                                                                  | Preserve the POC boundary; do not infer later interaction or DaisyUI-removal readiness.                                                            |

## Open Decision Register

| Decision                                            | Affected scope              | Status          | Closure condition                                                                                                                                                                                         |
| --------------------------------------------------- | --------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared UI adapter module                            | Future Phase 3+             | Deferred        | Create a separate approved WBS/ADR if a named cross-module consumer requires extraction.                                                                                                                  |
| `reka-ui` / shadcn CLI version and license strategy | WBS-SHADCN-30-01            | Accepted design | ADR 0004 accepts manual `reka-ui@2.13.1` integration and ephemeral `shadcn-vue@2.9.0` source generation/reference; CLI limitations, portal SSR proof, and implementation evidence remain successor gates. |
| Dialog/Popover accessibility closure                | WBS-SHADCN-10-02            | Resolved        | Focus trap/restore, accessible naming, popup lifecycle, and keyboard acceptance passed `ATP-SHADCN-POC-02`; full accessibility certification remains out of scope.                                        |
| Button `asChild` behavior boundary                  | Phase 2 foundation          | Resolved        | The bypassing `asChild` API was removed; normal Button rendering remains delegated to `ZButton`.                                                                                                          |
| DaisyUI removal target and release/rollback         | Future Phase 5              | Deferred        | Require all direct consumers, affected flavors, SSR/hydration, and rollback acceptance before proposing removal.                                                                                          |
| Formal full-suite migration baseline                | Future planning maintenance | Deferred        | Expand this lightweight POC authority set only when the next bounded increment is approved.                                                                                                               |

## Current Evidence Index

- [ATP-SHADCN-P5-01](./evidence/phase-50/ATP-SHADCN-P5-01.md): root shared source/configuration, dependency migration, paired build, two-instance integrated SSR and standalone SSR evidence.
- [ATP-SHADCN-P3-01](./evidence/phase-30/ATP-SHADCN-P3-01.md): exact candidate, license, CLI, SSR, generation-boundary, and no-mutation evaluation; planning-only task verified.
- [ADR 0004](./decisions/0004-manual-reka-ui-shadcn-integration.md): accepted manual integration design; the bounded Dialog adapter is now verified by `ATP-SHADCN-P4-01`.
- [ATP-SHADCN-P4-01](./evidence/phase-40/ATP-SHADCN-P4-01.md): manual Reka Dialog dependency, SSR/build, focused Admin/Web E2E, license, no-contract-change, and rollback evidence.
- [ATP-SHADCN-POC-02](./evidence/phase-10/ATP-SHADCN-POC-02.md): focused overlay accessibility and Select value-semantics evidence; 2 Admin/Web tests passed.
- [ATP-SHADCN-P2-01](./evidence/phase-20/ATP-SHADCN-P2-01.md): Card/Badge/Button foundation and Admin/Web light/dark/orange theme matrix; 2 focused tests passed.
- [ATP-SHADCN-POC-01](./evidence/phase-10/ATP-SHADCN-POC-01.md): Admin/Web SSR, hydration, theme, form, Select, Dialog, Popover, paired build, and focused E2E evidence.
- [Phase 1 POC implementation record](./phase-1-poc.md): implementation scope and limitations.
- [Baseline inventory](./baseline-inventory.md): edition, flavor, build, theme, and DaisyUI baseline.

## Update Rules and Next Steps

Update evidence first, then this register, then the derived charts. Do not add requirements, contracts, dependencies, or acceptance scenarios here. A later source or authority change must supersede affected evidence before status is retained. The next single action is to define a separately approved bounded increment if a named consumer needs another Reka primitive. `WBS-SHADCN-50-01` is verified only for the root Dialog source/dependency boundary and does not authorize Commerce migration, broad shared extraction, or DaisyUI removal.

## Related Records

- [README](./README.md)
- [PRD](./prd.md)
- [SRS](./srs.md)
- [PDP/WBS](./pdp-wbs.md)
- [Test Plan](./test-plan.md)
- [Phase 1 POC](./phase-1-poc.md)
