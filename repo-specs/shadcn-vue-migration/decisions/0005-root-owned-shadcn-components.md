# ADR 0005: Own shared shadcn-vue source in the Zova application

## Status

Accepted

## Decision

For consumers inside the Cabloy Basic Zova application, maintain reviewed shadcn-vue component source in `zova/src/components/ui/`. The Zova application owns the exact runtime dependency `reka-ui@2.13.1` in `zova/package.original.json`. Business modules import shared components via the existing Quasar `components/` alias and do not declare Reka UI again for that use. This is an application-internal source contract, not an independently published UI package or a portability promise for standalone module distribution.

Maintain `zova/components.json` as the application-level source placement and Tailwind configuration. Author it manually; do not install or run the shadcn-vue CLI in this increment. The config describes the intended placement for future component intake, not validation of CLI `add`, safe generator writes, or imports in standalone module bundles. Reuse Quasar's `src/` and `components/` aliases and align TypeScript with them. Reserved helper and composable locations are not created until a real component needs them.

The first consumer is the existing `demo-basic` Dialog. Move its previously verified adapter, remove the duplicate module dependency, and keep open state in the caller. Each Dialog owns a distinct empty host in SSR and hydration and mounts its Teleport into that host after an interaction. `body` is not a Teleport target. This does not change application-level AppModal or routed dialogs or support an initially open SSR overlay. Preserve Cabloy Theme Bean, Tailwind CSS 4 and DaisyUI; do not import a second global theme or stylesheet pipeline. Only the Dialog is moved; Commerce and other component migrations remain outside this increment.

## Scope and evidence

This supersedes [ADR 0004](./0004-manual-reka-ui-shadcn-integration.md) only for shared source placement, dependency ownership, and root `components.json` in this increment. The manual intake, behavior-owner boundaries, no-CLI-init rule, and local Phase 4 evidence remain in effect. `WBS-SHADCN-50-01` / `ATP-SHADCN-P5-01` govern implementation and proof: application import on Basic Admin/Web, scoped multi-instance regression, and Zova standalone as well as Vona integrated SSR. Roll back by returning Dialog source and the dependency declaration to `demo-basic`, then regenerating the normal closure; no DaisyUI or backend rollback is required.

## Follow-up: official Dialog composition

The reviewed output of `pnpm dlx shadcn-vue@latest add dialog` now replaces the manual Dialog source. This supersedes the original no-`add` and per-instance-host decisions for Dialog only; `shadcn-vue init` remains out of scope. Both callers keep their own open state. SSR and initial hydration render closed triggers without overlay markup. Reka's default portal mounts into `body` **on the client**; Zova's SSR serializer still accepts only dedicated simple `#id` targets. In a Chromium probe with the actual Cabloy Vue runtime, appending SSR Teleport markup to `body` duplicated the portaled element and produced a hydration mismatch. The same probe with a dedicated `#id` produced one element and no mismatch.

Keep the generated Dialog components unchanged. The workspace's version-pinned `reka-ui@2.13.1` patch uses an object ref in `DismissableLayer` because Cabloy's Vue skips callback refs on components with `inheritAttrs: false`. This restores Reka's own dismissal and pointer handling without duplicate listeners. The demo uses the primitive's native trigger for synchronous focus capture; `ZButton` still owns application actions. Reassess the patch when upgrading Reka UI or Cabloy's Vue runtime. Roll back this follow-up with its matching consumer, generated Dialog source and test contract; remove the dependency patch through pnpm if no remaining consumer needs it.

## Follow-up: replace the remaining demo adapters

The approved `pnpm dlx shadcn-vue@latest add badge button card input popover select --yes` runs at the Zova root. It replaces the remaining `demo-basic/src/component/shadcn/` adapters with application-owned official components. Existing generated Button and Dialog source is retained. This does not authorize `init`, Commerce migration, or DaisyUI removal. The shared CSS maps the official components’ semantic utilities to the existing Theme Bean/DaisyUI colors; the demo keeps `ZButton`, `ZForm` and `ZFormField` ownership and uses official Select and Popover composition.

The version-pinned Reka patch now uses Cabloy Vue’s empty attribute allowlist on `Primitive` and `PopperContent`. It preserves their manual attribute forwarding while allowing callback refs, replacing the earlier `DismissableLayer`-only workaround. This restores the positioning refs needed by Select and Popover as well as Dialog dismissal. The demo Popover focuses its actual dialog panel instead of the floating wrapper. No SSR Teleport policy change.

## References

- [Manual installation](https://shadcn-vue.com/docs/installation/manual)
- [components.json](https://shadcn-vue.com/docs/components-json)
- [Theming](https://shadcn-vue.com/docs/theming)
- [Delivery plan](../pdp-wbs.md)
