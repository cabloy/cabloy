# ADR 0004: Accept Manual Reka UI and shadcn-vue Integration

## Status

Accepted for the Phase 4 local adapter. [ADR 0005](./0005-root-owned-shadcn-components.md) supersedes its source placement, dependency ownership, and root configuration decision for the shared application increment.

## Supersedes

- [ADR 0003](./0003-reka-ui-shadcn-cli-evaluation.md) for the adoption posture only. ADR 0003 remains the historical compatibility-evaluation record and evidence source.

## Context

The Phase 3 evaluation established that the exact `shadcn-vue@2.9.0` CLI does not detect the existing Zova/Quasar application as a supported framework and does not provide `--dry-run`, `--diff`, or `--view` safety options. That result blocks direct CLI initialization, but it does not block the manual installation path documented by shadcn-vue.

The current Cabloy Basic application already has Tailwind CSS 4, a retained DaisyUI plugin, an existing semantic token bridge, and a bounded `demo-basic` consumer. The shadcn-vue manual installation, `components.json`, and theming documentation describe the relevant source/dependency conventions without requiring a standalone application or CLI initialization.

The accepted design must preserve the existing Cabloy ownership boundaries:

- Zova Controller/Bean/IoC remains the lifecycle and state architecture.
- `ZButton` remains the async action behavior owner.
- `ZForm` and `ZFormField` remain form value, validation, blur, and schema owners.
- The Cabloy Theme Bean and `body[data-theme]` remain theme state owners.
- AppModal and routed dialogs remain the application modal/navigation owners.
- DaisyUI remains installed and available for unchanged consumers.

## Decision

Accept a bounded, manual integration path for the existing Zova application.

### Runtime primitive

- Add `reka-ui@2.13.1` only through the owning application/module dependency boundary required by the approved implementation WBS. The initial consumer remains `zova/src/suite/a-demo/modules/demo-basic/`.
- Treat `reka-ui` as a runtime primitive library, not as a replacement for Zova or Cabloy behavior/state owners.
- Use only the exact accepted version in the first implementation increment. Any version change requires a new decision or an explicit ADR amendment with renewed compatibility evidence.
- Declare the dependency in the owning authored package manifest and run the repository dependency synchronization command. Do not hand-edit generated workspace manifests, lockfiles, `.zova-rest` packages, or copied build artifacts.

### shadcn-vue source and generator

- Use the shadcn-vue manual installation, component, and theming documentation as the source-generation/reference boundary.
- Treat `shadcn-vue@2.9.0` as an ephemeral development generator only when a future approved task needs a specific component source. It is not an application runtime dependency and must not be added to the application dependency closure solely for this ADR.
- Prefer reviewed copy-and-paste/manual source placement into the owning Zova module. Generated or copied source must be normalized to the repository's actual `.ts`/`.tsx` relative-import suffix rules and must be reviewed before use.
- Do not run `shadcn-vue init`, `npm run init`, create a standalone Vue/Vite application, or allow the CLI to rewrite the Zova project configuration.
- The CLI's `components.json` is optional for manual copy-and-paste. Do not add a repository-level `components.json` merely to make the CLI's framework detection pass. If a later bounded generator task needs configuration, it must use a module-owned, explicitly reviewed configuration and must not change global aliases or Zova-owned build metadata.

### Styling and theming

- Continue using the existing `zova/src/css/tailwind.css` entry point and the existing DaisyUI plugin.
- Preserve the current Cabloy semantic token bridge. New shadcn-style tokens may be added only as namespaced or deliberately mapped tokens that do not redefine the Theme Bean or DaisyUI theme contract.
- Do not import a second global `globals.css`, install a second Tailwind pipeline, or introduce a second dark-mode/theme provider.
- Do not add `tw-animate-css`, `class-variance-authority`, `cn`, or `@lucide/vue` automatically. Add an individual dependency only when a reviewed component actually requires it, and record its owner and license/supply-chain disposition in the implementation evidence.

### Adapter and ownership boundary

- Reka primitives may be wrapped by local Cabloy-owned adapters under the approved owning module.
- Adapters must preserve caller-owned state and delegate behavior to the existing Cabloy owners. They must not silently replace `ZButton`, `ZForm`/`ZFormField`, Theme Bean, AppModal, or routed dialog behavior.
- Dialog, Popover, Select, and other Teleport/focus-sensitive primitives require explicit Admin/Web SSR, hydration, keyboard, focus, and portal evidence. The Phase 3 observation that `DialogPortal` emitted a server placeholder is a required implementation check, not an accepted waiver.
- No public shared UI module, Commerce migration, global DaisyUI replacement, or DaisyUI removal is accepted by this ADR.

## Accepted scope

This ADR accepts the design and dependency posture for a future bounded implementation increment:

1. manually introduce the exact `reka-ui@2.13.1` runtime dependency at the owning boundary;
2. implement one focused adapter or component slice in `demo-basic`;
3. preserve DaisyUI and current Cabloy theme/behavior ownership;
4. verify Basic Admin and Basic Web paired SSR/REST builds, focused browser behavior, SSR/hydration, and rollback;
5. keep shadcn-vue CLI use ephemeral and optional, with no CLI-owned project initialization.

This ADR does **not** by itself claim that the dependency has been installed, that an adapter is implemented, or that any component is release-ready. Execution requires a separate WBS/ATP with explicit implementation approval.

## Required implementation gates

A successor implementation WBS must include:

- exact dependency declaration and `npm run deps:zova` synchronization;
- a package-level license/supply-chain review for the resolved runtime closure;
- source review for every manually copied/generated component and all import suffixes;
- Admin/Web SSR and hydration equivalence, including Teleport/portal behavior where applicable;
- keyboard, focus containment/restoration, ARIA, and caller-owned open-state checks;
- proof that `ZButton`, `ZForm`/`ZFormField`, Theme Bean, AppModal, and routed dialog ownership remains intact;
- paired Basic SSR and REST build verification;
- focused Admin/Web browser acceptance and clean browser diagnostics;
- a rollback check that removes the dependency and adapter source without changing DaisyUI or unrelated consumers.

## Rollback

Rollback is to remove the module-owned `reka-ui` dependency and the manually authored adapter/source slice, regenerate the normal dependency closure through the repository command, and retain the Phase 2 dependency-neutral components. No rollback may require removing DaisyUI, changing backend contracts, or restoring hand-edited generated files.

## References

- [shadcn-vue Manual Installation](https://shadcn-vue.com/docs/installation/manual)
- [shadcn-vue components.json](https://shadcn-vue.com/docs/components-json)
- [shadcn-vue Theming](https://shadcn-vue.com/docs/theming)
- [ADR 0003: Reka UI and shadcn-vue CLI evaluation](./0003-reka-ui-shadcn-cli-evaluation.md)
- [ADR 0002: Phase 2 dependency-neutral foundation](./0002-phase2-dependency-neutral-foundation.md)
- [Phase 3 evaluation evidence](../evidence/phase-30/ATP-SHADCN-P3-01.md)
- [Progress](../progress.md)
