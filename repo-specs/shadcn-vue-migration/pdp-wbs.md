# shadcn-vue Migration POC Product Delivery Plan and WBS

## Delivery Objective

Deliver and retain a bounded, reversible shadcn-vue coexistence POC in the existing Cabloy Basic Zova application. The POC proves the approved Admin/Web vertical slice without expanding to DaisyUI removal, a new UI module, or cross-suite migration.

## Delivery Principles

- Keep `demo-basic` as the owning module for this POC.
- Preserve Zova Controller/Bean/IoC and Cabloy UI behavior ownership.
- Keep DaisyUI installed and active for unchanged consumers.
- Treat Admin and Web SSR/REST outputs as paired affected flavor artifacts.
- Do not hand-edit generated consumers, lockfiles, or `.zova-rest` artifacts.

## Work Breakdown Structure

### Phase 10: Phase 1 coexistence POC

Dependencies: none.

#### WBS-SHADCN-10-01: Implement and verify the demo-basic coexistence POC

Traceability: `PRD-SHADCN-POC-01`, `PRD-SHADCN-POC-02`, `PRD-SHADCN-POC-03`, `PRD-SHADCN-POC-04`, `SRS-SHADCN-POC-01`, `SRS-SHADCN-POC-02`, `SRS-SHADCN-POC-03`, `SRS-SHADCN-POC-04`, `SRS-SHADCN-POC-05`, `SRS-SHADCN-POC-06`, `ATP-SHADCN-POC-01`.

Dependencies: none.

Source areas:

- `zova/src/suite/a-demo/modules/demo-basic/`
- `zova/src/css/tailwind.css`
- `repo-e2e/specs/shadcn-vue-poc.spec.ts`

Tasks:

- Add the owning-module Card, Badge, Button, Input, Select, Dialog, and Popover POC primitives.
- Integrate the primitives into the existing component page without introducing a second state owner.
- Add the scoped semantic token bridge while retaining DaisyUI.
- Declare module-boundary dependencies and synchronize the Zova closure.
- Add focused Admin/Web SSR browser acceptance coverage.

Acceptance checks:

- `npm run deps:zova` completes without hand-editing generated manifests or lockfiles.
- `npm run tsc:zova` passes.
- `npm run build:zova` completes paired SSR and REST builds for `cabloyBasicAdmin` and `cabloyBasicWeb`.
- `npm run test:e2e -- shadcn-vue-poc` passes the Admin and Web SSR/hydration scenarios.
- `pnpm exec oxfmt --check ...` and `git diff --check` pass for the changed source and test files.
- Retained evidence identifies the dirty-worktree revision, scoped patch digest, commands, results, and redacted artifact location.

#### WBS-SHADCN-10-02: Close focused Dialog/Popover accessibility and Select semantics review

Traceability: `SRS-SHADCN-POC-07`, `ATP-SHADCN-POC-02`.

Dependencies: `WBS-SHADCN-10-01`.

Source areas:

- `zova/src/suite/a-demo/modules/demo-basic/src/component/shadcn/Dialog.vue`
- `zova/src/suite/a-demo/modules/demo-basic/src/component/shadcn/Popover.vue`
- `zova/src/suite/a-demo/modules/demo-basic/src/component/shadcn/Select.vue`
- `repo-e2e/specs/shadcn-vue-poc.spec.ts`

Tasks:

- Add modal focus containment, accessible naming, and focus restoration without replacing Cabloy AppModal or routed dialog ownership.
- Associate Popover trigger/content, support Escape close and focus restoration, and preserve the caller-owned open state.
- Encode Select option identity without string/number collisions.

Acceptance checks:

- Focused Admin/Web E2E proves Dialog Tab cycling, Escape close, trigger focus restoration, Popover keyboard lifecycle, and stable ARIA relationships.
- Focused E2E and type/build checks pass without changing backend contracts or adding external UI dependencies.
- The evidence record retains the review findings, exact commands, affected flavors, and observed results.

### Phase 30: Reka UI and shadcn-vue CLI compatibility evaluation

Dependencies: `WBS-SHADCN-20-01`.

#### WBS-SHADCN-30-01: Evaluate exact Reka UI and shadcn-vue CLI adoption candidates

Traceability: `PRD-SHADCN-P3-01`, `PRD-SHADCN-P3-02`, `SRS-SHADCN-P3-01`, `SRS-SHADCN-P3-02`.

Dependencies: `WBS-SHADCN-20-01`.

Completion mode: planning-only.

Source areas:

- `repo-specs/shadcn-vue-migration/decisions/0003-reka-ui-shadcn-cli-evaluation.md`
- `repo-specs/shadcn-vue-migration/evidence/phase-30/ATP-SHADCN-P3-01.md`
- isolated scratch/dry-run area outside the application dependency closure (proposed)
- `zova/src/suite/a-demo/modules/demo-basic/` as the compatibility consumer, unchanged unless a separately approved implementation task follows

Tasks:

- Record exact registry candidates, package metadata, peer/dependency closure, MIT license evidence, and a transitive license/supply-chain review disposition.
- Evaluate `reka-ui@2.13.1` as the runtime primitive candidate and `shadcn-vue@2.9.0` as an exact-version ephemeral generator candidate; do not evaluate alpha `reka-ui` 3.x or the separate `radix` dist-tag in this task.
- Run a bounded CLI dry-run or isolated generated-source inspection without `npm run init`, a new application, global alias changes, lockfile changes, generated manifest changes, or `.zova-rest` changes in the current repository.
- Assess generated source and primitive behavior against Zova source-suffix rules, `ZButton`, `ZForm`/`ZFormField`, Theme Bean, AppModal/routed dialog, SSR/hydration, Teleport, focus, and keyboard ownership.
- Produce an explicit recommendation in ADR 0003 with exact follow-up gates; ADR 0003 is now historical and superseded by ADR 0004, which accepts only the manual integration design, not implementation or release acceptance.

Acceptance checks:

- `ATP-SHADCN-P3-01` retains exact commands, candidate versions, registry metadata date, license/supply-chain disposition, scratch boundary, observed results, and a redacted artifact path.
- The current application dependency manifests, lockfiles, generated consumers, `.zova-rest`, and source runtime remain unchanged by the evaluation.
- The evaluation distinguishes CLI generation success from Cabloy runtime compatibility and does not claim implementation or release acceptance.
- ADR 0003 records the CLI-specific evaluation and is superseded by ADR 0004. ADR 0004 is `Accepted` for the manual integration design; dependency installation, source implementation, and runtime acceptance still require a successor WBS/ATP.

### Phase 40: Manual Reka UI adapter increment

Dependencies: `WBS-SHADCN-30-01` and accepted [ADR 0004](./decisions/0004-manual-reka-ui-shadcn-integration.md).

#### WBS-SHADCN-40-01: Integrate one manual Reka UI Dialog adapter in demo-basic

Traceability: `PRD-SHADCN-P4-01`, `PRD-SHADCN-P4-02`, `SRS-SHADCN-P4-01`, `SRS-SHADCN-P4-02`, `ATP-SHADCN-P4-01`.

Dependencies: `WBS-SHADCN-30-01`.

Execution boundary:

- Owning module: `zova/src/suite/a-demo/modules/demo-basic/`.
- Runtime candidate: exact `reka-ui@2.13.1`.
- Use the existing `demo-basic` Dialog consumer as the only named consumer.
- Do not run `shadcn-vue init`, `npm run init`, or create a repository-level `components.json`.
- Do not add a second Tailwind entry point, theme provider, global alias, public shared UI module, Commerce consumer, or DaisyUI replacement.

Tasks:

- Declare `reka-ui@2.13.1` at the owning authored dependency boundary and run `npm run deps:zova`; do not hand-edit generated manifests or lockfiles.
- Implement a local Reka-backed Dialog adapter that preserves caller-owned `open` state, `ZButton` action ownership, Cabloy Theme Bean tokens, and the existing AppModal/routed-dialog boundary.
- Keep manual shadcn-vue source conventions limited to the owning module; normalize any copied source to the repository's actual `.ts`/`.tsx` relative-import suffix rules.
- Add focused SSR/browser assertions for Admin and Web, including portal/Teleport output, hydration equivalence, dialog naming, Escape, Tab focus containment, focus restoration, and clean diagnostics.
- Retain the dependency-neutral Phase 2 components and document rollback by removing only the Reka dependency and adapter slice.

Acceptance checks:

- `npm run deps:zova` completes through the repository workflow.
- `npm run tsc:zova` passes.
- `npm run build:zova` completes paired SSR and REST outputs for `cabloyBasicAdmin` and `cabloyBasicWeb`.
- `npm run test:e2e -- shadcn-vue-poc` passes the focused Admin/Web scenarios with no page or console errors.
- SSR output and hydration preserve the initial dialog contract; keyboard and focus behavior remain caller-owned and accessible.
- The resolved runtime license/supply-chain review is retained, no `components.json` or global alias is added, DaisyUI remains active, and backend/generated contract surfaces remain unchanged.
- A rollback check removes the module-owned dependency and adapter source without affecting the Phase 2 authored adapters.

### Phase 20: Low-risk foundation and theme matrix

Dependencies: `WBS-SHADCN-10-02`.

#### WBS-SHADCN-20-01: Implement and verify the Card/Badge/Button foundation

Traceability: `PRD-SHADCN-P2-01`, `PRD-SHADCN-P2-02`, `SRS-SHADCN-P2-01`, `SRS-SHADCN-P2-02`, `ATP-SHADCN-P2-01`.

Dependencies: `WBS-SHADCN-10-02`.

Source areas:

- `zova/src/suite/a-demo/modules/demo-basic/src/component/shadcn/`
- `zova/src/suite/a-demo/modules/demo-basic/src/page/component/controller.tsx`
- `zova/src/css/tailwind.css`
- `repo-e2e/specs/shadcn-vue-poc.spec.ts`

Tasks:

- Resolve the reviewed Button API boundary so no presentational path bypasses `ZButton` behavior ownership.
- Keep Card and Badge stateless and verify default, secondary, outline, and destructive Button variants through the existing `demo-basic` consumer.
- Add an explicit Admin/Web light, dark, and existing `home-theme:orange` theme matrix using the Cabloy Theme Bean.
- Keep the implementation dependency-neutral: do not add `reka-ui`, shadcn CLI, a public shared UI module, or generated dependency artifacts.
- Retain the Dialog/Popover accessibility findings as a separate follow-up boundary; do not claim them closed through this low-risk task.

Acceptance checks:

- `npm run tsc:zova` passes.
- `npm run build:zova` completes paired SSR and REST builds for `cabloyBasicAdmin` and `cabloyBasicWeb`.
- Focused Admin/Web E2E covers the foundation variants and light/dark/orange theme matrix through the existing Theme Bean path.
- No new external UI dependency, lockfile, generated manifest, `.zova-rest`, backend contract, or public shared adapter is introduced.
- The linked ATP evidence records revision, dirty-worktree attribution, exact commands, affected flavors, observed results, and a redacted artifact path.

### Phase 50: Application-owned shadcn-vue components

Dependencies: `WBS-SHADCN-40-01`.

#### WBS-SHADCN-50-01: Centralize the shared source, dependency and Dialog consumer

Traceability: `PRD-SHADCN-P5-01`, `SRS-SHADCN-P5-01`, `ATP-SHADCN-P5-01`.

Dependencies: `WBS-SHADCN-40-01`.

- Apply [ADR 0005](./decisions/0005-root-owned-shadcn-components.md) in the existing application only. Author `zova/components.json`; move the exact Reka UI dependency to `zova/package.original.json` and synchronize with `npm run deps:zova` rather than editing generated files.
- Move only Dialog to `zova/src/components/ui/` and use the reviewed source from the approved Dialog `add`; do not run CLI initialization. Exercise two independent controlled Dialog instances on the existing demo page with Reka's client-only portal. No other component migration, independently published UI package, or backend contract change.
- Pass `ATP-SHADCN-P5-01` on affected paired artifacts, Vona integrated SSR Basic Admin/Web, and standalone Web SSR. Record the observed scope, results, and rollback boundary in `evidence/phase-50/ATP-SHADCN-P5-01.md`.

## Dependency and Contract-Loop Rules

This is a UI-only increment. It does not require OpenAPI regeneration. The affected reverse build still completes both SSR and REST outputs for Basic Admin and Basic Web. If later work changes backend contracts or generated consumers, route it through the contract-loop workflow rather than extending this WBS item.

## Traceability Matrix

| Product area                                 | PRD                                                                                | SRS                                                                                                                          | WBS                | ATP                 | Evidence/status                                                          |
| -------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------- | ------------------------------------------------------------------------ |
| Phase 1 coexistence POC                      | `PRD-SHADCN-POC-01`, `PRD-SHADCN-POC-02`, `PRD-SHADCN-POC-03`, `PRD-SHADCN-POC-04` | `SRS-SHADCN-POC-01`, `SRS-SHADCN-POC-02`, `SRS-SHADCN-POC-03`, `SRS-SHADCN-POC-04`, `SRS-SHADCN-POC-05`, `SRS-SHADCN-POC-06` | `WBS-SHADCN-10-01` | `ATP-SHADCN-POC-01` | `progress.md`, `evidence/phase-10/ATP-SHADCN-POC-01.md`                  |
| Phase 1 focused accessibility/value review   | —                                                                                  | `SRS-SHADCN-POC-07`                                                                                                          | `WBS-SHADCN-10-02` | `ATP-SHADCN-POC-02` | `progress.md`, `evidence/phase-10/ATP-SHADCN-POC-02.md`                  |
| Phase 2 low-risk foundation and theme matrix | `PRD-SHADCN-P2-01`, `PRD-SHADCN-P2-02`                                             | `SRS-SHADCN-P2-01`, `SRS-SHADCN-P2-02`                                                                                       | `WBS-SHADCN-20-01` | `ATP-SHADCN-P2-01`  | `progress.md`, `evidence/phase-20/ATP-SHADCN-P2-01.md`                   |
| Phase 3 dependency compatibility evaluation  | `PRD-SHADCN-P3-01`, `PRD-SHADCN-P3-02`                                             | `SRS-SHADCN-P3-01`, `SRS-SHADCN-P3-02`                                                                                       | `WBS-SHADCN-30-01` | `ATP-SHADCN-P3-01`  | `progress.md`, `evidence/phase-30/ATP-SHADCN-P3-01.md`                   |
| Phase 5 Zova-root shared Dialog increment    | `PRD-SHADCN-P5-01`                                                                 | `SRS-SHADCN-P5-01`                                                                                                           | `WBS-SHADCN-50-01` | `ATP-SHADCN-P5-01`  | `progress.md`, `evidence/phase-50/ATP-SHADCN-P5-01.md`                   |
| Phase 4 manual Reka UI adapter increment     | `PRD-SHADCN-P4-01`, `PRD-SHADCN-P4-02`                                             | `SRS-SHADCN-P4-01`, `SRS-SHADCN-P4-02`                                                                                       | `WBS-SHADCN-40-01` | `ATP-SHADCN-P4-01`  | `progress.md`, `evidence/phase-40/ATP-SHADCN-P4-01.md` (after execution) |

## Completion and Evidence Rules

A task is `verified` only when its focused ATP passes and the evidence record retains revision, dirty-worktree attribution, exact commands, environment/flavor scope, observed results, and a redacted artifact path. Phase 1 verification does not authorize external dependency adoption, shared adapter extraction, Commerce migration, or DaisyUI removal. Phase 2 verification likewise does not close the separately scoped Dialog/Popover accessibility follow-up unless its authority and ATP are explicitly expanded.

## Related Records

- [README](./README.md)
- [PRD](./prd.md)
- [SRS](./srs.md)
- [Test Plan](./test-plan.md)
- [Progress](./progress.md)
- [Phase 1 POC](./phase-1-poc.md)
