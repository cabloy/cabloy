# ADR 0005: Own shared shadcn-vue source in the Zova application

## Status

Accepted

## Decision

For consumers inside the Cabloy Basic Zova application, maintain reviewed shadcn-vue component source in `zova/src/components/ui/`. The Zova application owns the exact runtime dependency `reka-ui@2.13.1` in `zova/package.original.json`. Business modules import shared components via the existing Quasar `components/` alias and do not declare Reka UI again for that use. This is an application-internal source contract, not an independently published UI package or a portability promise for standalone module distribution.

Maintain `zova/components.json` as the application-level source placement and Tailwind configuration. Author it manually; do not install or run the shadcn-vue CLI in this increment. The config describes the intended placement for future component intake, not validation of CLI `add`, safe generator writes, or imports in standalone module bundles. Reuse Quasar's `src/` and `components/` aliases and align TypeScript with them. Reserved helper and composable locations are not created until a real component needs them.

The first consumer is the existing `demo-basic` Dialog. Move its previously verified adapter, remove the duplicate module dependency, and keep open state in the caller. Each Dialog owns a distinct empty host in SSR and hydration and mounts its Teleport into that host after an interaction. `body` is not a Teleport target. This does not change application-level AppModal or routed dialogs or support an initially open SSR overlay. Preserve Cabloy Theme Bean, Tailwind CSS 4 and DaisyUI; do not import a second global theme or stylesheet pipeline. Only the Dialog is moved; Commerce and other component migrations remain outside this increment.

## Scope and evidence

This supersedes [ADR 0004](./0004-manual-reka-ui-shadcn-integration.md) only for shared source placement, dependency ownership, and root `components.json` in this increment. The manual intake, behavior-owner boundaries, no-CLI-init rule, and local Phase 4 evidence remain in effect. `WBS-SHADCN-50-01` / `ATP-SHADCN-P5-01` govern implementation and proof: application import on Basic Admin/Web, scoped multi-instance regression, and Zova standalone as well as Vona integrated SSR. Roll back by returning Dialog source and the dependency declaration to `demo-basic`, then regenerating the normal closure; no DaisyUI or backend rollback is required.

## References

- [Manual installation](https://shadcn-vue.com/docs/installation/manual)
- [components.json](https://shadcn-vue.com/docs/components-json)
- [Theming](https://shadcn-vue.com/docs/theming)
- [Delivery plan](../pdp-wbs.md)
