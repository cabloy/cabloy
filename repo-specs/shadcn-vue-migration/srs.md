# shadcn-vue Migration POC System Requirements

## Purpose and Authority

This lightweight SRS defines the technical contracts for the bounded Phase 1 coexistence POC. It does not redefine Zova architecture or authorize a global component migration.

## Current-Source Facts and Target Contracts

- Current source facts are recorded in [baseline-inventory](./baseline-inventory.md).
- The POC target is observed existing `a-demo/demo-basic`, with `.vue` primitives authored under its `src/component/shadcn/` path.
- DaisyUI remains an existing shared CSS dependency during this increment.

## System Context

The POC runs in the existing Vue 3 + Quasar/Vite + Tailwind CSS 4 + Zova SSR application. It must compile through the existing root Zova commands and must not create a second application runtime.

## Capability and Persistence Ownership

- **SRS-SHADCN-POC-01**: POC visual primitives are owned by `a-demo/demo-basic`; Zova Controller/Bean/IoC remains the component lifecycle and state integration owner. No persistence, Resource, Model, or API ownership is introduced. Traceability: `PRD-SHADCN-POC-01`, `WBS-SHADCN-10-01`.
- **SRS-SHADCN-P2-01**: Phase 2 Card, Badge, and Button adapters remain owned by `a-demo/demo-basic`; normal Button actions delegate to `ZButton`, and no `asChild`-style path may bypass Cabloy button behavior ownership. Traceability: `PRD-SHADCN-P2-01`, `WBS-SHADCN-20-01`.
- **SRS-SHADCN-P3-01**: The dependency evaluation records exact candidate versions, peer/dependency metadata, MIT license and transitive supply-chain findings, dependency owner, and an explicit adoption/rejection/defer gate; evaluation does not mutate the application dependency closure. Traceability: `PRD-SHADCN-P3-01`, `WBS-SHADCN-30-01`.
- **SRS-SHADCN-P4-01**: The first manual runtime increment owns `reka-ui@2.13.1` at the approved `demo-basic` module/application dependency boundary, uses no shadcn CLI initialization, and does not create a repository-level `components.json` or global alias. Traceability: `PRD-SHADCN-P4-01`, `WBS-SHADCN-40-01`.

## Tenant, Identity, Privacy, and Authorization Contracts

The POC introduces no persisted resource, identity, authorization, tenant, or API boundary. Existing route admission and application behavior remain unchanged.

## API, DTO, OpenAPI, and Contract-Loop Contracts

- **SRS-SHADCN-POC-02**: The POC is UI-only; it must not alter Vona DTOs, OpenAPI schemas, generated REST consumers, or `.zova-rest` ownership. Traceability: `PRD-SHADCN-POC-02`, `WBS-SHADCN-10-01`.

## Frontend State, Route, Site, and SSR Contracts

- **SRS-SHADCN-P2-02**: Phase 2 theme checks use the existing Cabloy Theme Bean and `body[data-theme]`; they cover light, dark, and the existing named `home-theme:orange` theme on Basic Admin and Basic Web without creating a second theme state owner. Traceability: `PRD-SHADCN-P2-02`, `WBS-SHADCN-20-01`.
- **SRS-SHADCN-P3-02**: A candidate primitive or generated component must be evaluated for Vue/Quasar/Vite/Zova SSR and hydration, Teleport/focus/keyboard behavior, relative source-suffix imports, module-boundary ownership, and compatibility with `ZButton`, `ZForm`/`ZFormField`, Theme Bean, and AppModal/routed dialog; no generated source is accepted merely because the CLI completes. Traceability: `PRD-SHADCN-P3-02`, `WBS-SHADCN-30-01`.
- **SRS-SHADCN-P4-02**: The manual Reka Dialog adapter must keep caller-owned open state, preserve accessible naming and focus/keyboard behavior, and prove SSR/hydration equivalence on Basic Admin and Basic Web without replacing AppModal/routed dialogs or the existing Theme Bean. Traceability: `PRD-SHADCN-P4-02`, `WBS-SHADCN-40-01`.
- **SRS-SHADCN-POC-03**: `ZButton` continues to own async action behavior; `ZForm`/`ZFormField` continue to own values, blur, validation, readonly semantics, and schema state; Cabloy Theme Bean and `body[data-theme]` continue to own theme state. Traceability: `PRD-SHADCN-POC-03`, `WBS-SHADCN-10-01`.
- **SRS-SHADCN-POC-04**: The existing `/admin/demo/basic/component` and `/demo/basic/component` routes retain their current SSR admission/profile and must render an SSR/hydration-equivalent initial POC structure on `cabloyBasicAdmin` and `cabloyBasicWeb`. Traceability: `PRD-SHADCN-POC-02`, `WBS-SHADCN-10-01`.

## Non-Functional and Migration Requirements

- **SRS-SHADCN-POC-05**: POC styling uses a scoped semantic token bridge and namespaced classes; DaisyUI remains available for unchanged consumers and the POC remains reversible. Traceability exception: technical-only — the migration safety contract has no independent product requirement; `WBS-SHADCN-10-01`.
- **SRS-SHADCN-POC-06**: The owning module declares its ordinary lifecycle dependencies through its module boundary, and dependency synchronization uses `npm run deps:zova`; generated manifests and lockfiles are not hand-edited. Traceability exception: technical-only — dependency closure is an implementation safety contract; `WBS-SHADCN-10-01`.
- **SRS-SHADCN-POC-07**: The local Dialog and Popover adapters must expose an honest keyboard/accessibility contract: modal focus is trapped and restored, dialog naming is stable, popup trigger/content are associated, Escape closes and restores focus, and Select option identity preserves distinct string/number values. Traceability exception: technical-only — this is a focused accessibility and value-semantics engineering contract discovered during POC review; `WBS-SHADCN-10-02`.

- **SRS-SHADCN-P5-01**: The application owns `zova/src/components/ui/`, the manually authored `zova/components.json`, and the exact `reka-ui@2.13.1` dependency in `zova/package.original.json`. The existing Quasar alias and the TypeScript mapping resolve the shared Dialog from an application module with no duplicate dependency. The reviewed official Dialog composition renders closed triggers without overlays in SSR and initial hydration. On interaction, Reka's client portal mounts into `body`; both instances preserve independent state, dismissal and trigger focus on both SSR entry modes. SSR-rendered Teleport content still requires dedicated simple `#id` targets. Cabloy Theme Bean, caller state and AppModal remain unchanged. Traceability: `PRD-SHADCN-P5-01`, `WBS-SHADCN-50-01`.

## Acceptance Mapping

- `SRS-SHADCN-P5-01` -> `PRD-SHADCN-P5-01`, `WBS-SHADCN-50-01`, `ATP-SHADCN-P5-01`
- `SRS-SHADCN-P2-01` -> `PRD-SHADCN-P2-01`, `WBS-SHADCN-20-01`, `ATP-SHADCN-P2-01`
- `SRS-SHADCN-P3-01` -> `PRD-SHADCN-P3-01`, `WBS-SHADCN-30-01`, `ATP-SHADCN-P3-01`
- `SRS-SHADCN-P3-02` -> `PRD-SHADCN-P3-02`, `WBS-SHADCN-30-01`, `ATP-SHADCN-P3-01`
- `SRS-SHADCN-P4-01` -> `PRD-SHADCN-P4-01`, `WBS-SHADCN-40-01`, `ATP-SHADCN-P4-01`
- `SRS-SHADCN-P4-02` -> `PRD-SHADCN-P4-02`, `WBS-SHADCN-40-01`, `ATP-SHADCN-P4-01`
- `SRS-SHADCN-P2-02` -> `PRD-SHADCN-P2-02`, `WBS-SHADCN-20-01`, `ATP-SHADCN-P2-01`
- `SRS-SHADCN-POC-01` -> `PRD-SHADCN-POC-01`, `WBS-SHADCN-10-01`, `ATP-SHADCN-POC-01`
- `SRS-SHADCN-POC-02` -> `PRD-SHADCN-POC-02`, `WBS-SHADCN-10-01`, `ATP-SHADCN-POC-01`
- `SRS-SHADCN-POC-03` -> `PRD-SHADCN-POC-03`, `WBS-SHADCN-10-01`, `ATP-SHADCN-POC-01`
- `SRS-SHADCN-POC-04` -> `PRD-SHADCN-POC-02`, `WBS-SHADCN-10-01`, `ATP-SHADCN-POC-01`
- `SRS-SHADCN-POC-05` -> `PRD-SHADCN-POC-04`, `WBS-SHADCN-10-01`, `ATP-SHADCN-POC-01`
- `SRS-SHADCN-POC-06` -> `PRD-SHADCN-POC-01`, `WBS-SHADCN-10-01`, `ATP-SHADCN-POC-01`
- `SRS-SHADCN-POC-07` -> `WBS-SHADCN-10-02`, `ATP-SHADCN-POC-02`

## Related Records

- [README](./README.md)
- [PRD](./prd.md)
- [PDP/WBS](./pdp-wbs.md)
- [Test Plan](./test-plan.md)
- [Progress](./progress.md)
