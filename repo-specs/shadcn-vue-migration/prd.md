# shadcn-vue Migration POC Product Requirements

## Purpose

This lightweight planning record defines the bounded outcome for the Cabloy Basic shadcn-vue coexistence POC. It does not authorize removal of DaisyUI or a full-suite migration.

## Product Goals

- Establish a repeatable, reversible UI coexistence slice inside the existing Zova application.
- Preserve Cabloy interaction, form, theme, SSR, and hydration behavior while introducing shadcn-style visual primitives.
- Validate a low-risk Phase 2 Card/Badge/Button foundation and a bounded manual Reka UI runtime adapter while preserving reversible DaisyUI coexistence.

## Personas

- **PRD-SHADCN-POC-01**: A Cabloy frontend maintainer can inspect and regress the POC on both Basic Admin and Basic Web.

## Scope

### In Scope

- `demo-basic` component page as the owning-module POC consumer.
- Card, Badge, Button, Input, Select, Dialog, and Popover visual primitives.
- One bounded manual Reka UI Dialog adapter, verified locally in `demo-basic` in Phase 4 and selected as the first application-owned component in Phase 5 under ADR 0005.
- Zova Controller/Bean/IoC, `ZButton`, `ZForm`, `ZFormField`, and Cabloy Theme Bean remain behavior owners.
- Admin/Web SSR, hydration, theme attribute, form validation, Select numeric values, keyboard Escape, focus, and Teleport checks.

### Deferred

- A separately published UI adapter module.
- shadcn-vue CLI initialization or generation beyond the explicitly approved Dialog, Badge, Button, Card, Input, Popover, and Select `add` under the Zova root.
- Cross-suite migration, Commerce coverage, and DaisyUI removal.

### Out of Scope

- Backend, OpenAPI, Resource/Model ownership, and generated REST consumer changes.
- A new Vue/Vite application.

## Primary User Journeys

- **PRD-SHADCN-POC-02**: A maintainer opens the Admin and Web POC route, sees server-rendered Card/Badge primitives, hydrates without structural/theme mismatch, submits a valid Zova form, and exercises Dialog/Popover interactions.

## Product Requirements

- **PRD-SHADCN-POC-03**: An existing Cabloy page can use the POC primitives without losing Zova-owned button loading/error behavior, form value/blur/validation behavior, or theme state.
- **PRD-SHADCN-P2-01**: A bounded Phase 2 foundation can render Card, Badge, and Button variants on the existing demo-basic consumer while preserving the existing Cabloy behavior owners and reversible DaisyUI coexistence.
- **PRD-SHADCN-P2-02**: Maintainers can exercise the Phase 2 foundation on Basic Admin and Basic Web in light, dark, and an existing named Cabloy theme without adding a second theme state owner.
- **PRD-SHADCN-P3-01**: Maintainers can make an evidence-backed decision about adopting `reka-ui` and shadcn-vue CLI, including exact versions, MIT license/supply-chain disposition, SSR/hydration compatibility, generation boundaries, and rollback conditions, without changing the current application during evaluation.
- **PRD-SHADCN-P3-02**: Any generated component candidate can be assessed against Cabloy behavior ownership and source conventions before a runtime dependency or generated source is accepted.
- **PRD-SHADCN-P4-01**: Maintainers can manually integrate one exact `reka-ui@2.13.1` Dialog primitive into the existing `demo-basic` consumer without using CLI initialization or changing global project configuration.
- **PRD-SHADCN-P4-02**: The manual Reka Dialog adapter preserves Cabloy behavior ownership and passes focused Basic Admin/Web SSR, hydration, focus, keyboard, and rollback checks while DaisyUI remains active.

- **PRD-SHADCN-P5-01**: Business modules inside the Zova application can import shared shadcn-vue component source without duplicating component files or declaring another Reka UI dependency. The application owns the source, root `components.json` and one exact runtime dependency, starting with the existing `demo-basic` Dialog consumer.

## Business Rules

- **PRD-SHADCN-POC-04**: DaisyUI remains installed and active during the POC; no POC result may be represented as approval for global removal.

## Launch Criteria

- The scoped Admin/Web SSR and browser acceptance scenarios pass on the affected paired build.
- The POC remains isolated to the approved owning module and does not change backend contracts or generated consumers.

## Requirement Traceability

- `PRD-SHADCN-P5-01` -> `SRS-SHADCN-P5-01`, `WBS-SHADCN-50-01`, `ATP-SHADCN-P5-01`
- `PRD-SHADCN-P2-01` -> `SRS-SHADCN-P2-01`, `WBS-SHADCN-20-01`, `ATP-SHADCN-P2-01`
- `PRD-SHADCN-P2-02` -> `SRS-SHADCN-P2-02`, `WBS-SHADCN-20-01`, `ATP-SHADCN-P2-01`
- `PRD-SHADCN-P3-01` -> `SRS-SHADCN-P3-01`, `WBS-SHADCN-30-01`, `ATP-SHADCN-P3-01`
- `PRD-SHADCN-P3-02` -> `SRS-SHADCN-P3-02`, `WBS-SHADCN-30-01`, `ATP-SHADCN-P3-01`
- `PRD-SHADCN-P4-01` -> `SRS-SHADCN-P4-01`, `WBS-SHADCN-40-01`, `ATP-SHADCN-P4-01`
- `PRD-SHADCN-P4-02` -> `SRS-SHADCN-P4-02`, `WBS-SHADCN-40-01`, `ATP-SHADCN-P4-01`
- `PRD-SHADCN-POC-01` -> `SRS-SHADCN-POC-01`, `WBS-SHADCN-10-01`, `ATP-SHADCN-POC-01`
- `PRD-SHADCN-POC-02` -> `SRS-SHADCN-POC-02`, `WBS-SHADCN-10-01`, `ATP-SHADCN-POC-01`
- `PRD-SHADCN-POC-03` -> `SRS-SHADCN-POC-03`, `WBS-SHADCN-10-01`, `ATP-SHADCN-POC-01`
- `PRD-SHADCN-POC-04` -> `SRS-SHADCN-POC-04`, `WBS-SHADCN-10-01`, `ATP-SHADCN-POC-01`

## Related Records

- [README](./README.md)
- [SRS](./srs.md)
- [PDP/WBS](./pdp-wbs.md)
- [Test Plan](./test-plan.md)
- [Progress](./progress.md)
- [Phase 1 POC](./phase-1-poc.md)
