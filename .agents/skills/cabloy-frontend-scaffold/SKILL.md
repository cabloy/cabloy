---
name: cabloy-frontend-scaffold
description: Use to create or extend Zova application pages, components, model/API beans, routes, SSR behavior or frontend metadata. For source tracing without implementation use cabloy-zova-source-reading; for contract regeneration, stale consumers or independent deployable SSR Site/flavor setup use cabloy-contract-loop. Not for backend aggregation or module removal.
---

# Cabloy Frontend Scaffold

Apply [edition detection](../cabloy-workflow/references/shared-boundaries.md#edition-detection) and verify the active UI adapter, flavor and site. Stay frontend-first unless actual consumers require contract synchronization. Hand off unresolved business-domain naming to domain planning.

## Choose the CLI path

Inspect the owning manifest and `npm run zova`. Use the [frontend thread map](references/frontend-thread-map.md) for relevant commands and docs.

- Create a page, component, API/model bean, module or mock with `create:*`. For a Zova application component or migrating a Vue component, use `:create:component`, `:refactor:componentProps` when needed, and the generated `Z*` wrapper; do not replace with a hand-written `defineComponent()` wrapper.
- Extend an existing page/component using `refactor:*`, e.g. `:refactor:pageQuery`, `:refactor:pageParams`, `:refactor:componentModel`, `:refactor:componentGeneric`.
- Refresh local metadata using `tools:*`, e.g. `npm run zova :tools:metadata ...`. For OpenAPI generation or reverse metadata handoff, use `cabloy-contract-loop`. A new suite does not itself require an independent flavor; use that skill's Mode E for a distinct deployment boundary.

Inspect generated controllers, wrappers, route records, params/query, API/model and metadata before editing; keep the generated structure. For relative TypeScript imports/exports, apply the repository policy's actual `.ts`/`.tsx` source-suffix rule across affected authored and generated files, including tests/config/metadata. Fix generators rather than patching outputs; do not normalize unrelated packages or build artifacts.

## Mandatory affected-layer follow-up

Use the applicable [follow-up checklist](references/follow-up-checklist.md) sections before completion. Apply the repository policy for route naming, locale, auth/SSR profiles, model/query ownership and hydration. Read these additional decision procedures only if relevant:

- Routes or render-driving async state/SSR: [route and state decisions](references/route-and-state.md). Resolve effective layout, auth and profile; verify metadata and hydration. Private data alone does not force client-only loading.
- Forms, components, buttons, table row actions or theme: [UI decisions](references/ui-decisions.md). Use the smallest meaningful layout, automatic schema rendering and existing async behavior. Ask only if business semantics or authority are unresolved, not for ordinary visual choices.
- Admin record browsing and decisions: keep `presetResource` and `ModelResource`; use a Resource row action calling a dedicated authorized Action by default. Only add a separate workbench if explicitly requested, alongside the Resource.
- Backend-dependent DTO/SDK changes or frontend-owned render resources consumed by Vona: invoke `cabloy-contract-loop` when downstream artifacts are needed. Complete affected paired SSR/REST builds before `npm run deps:vona` for reverse work; UI-only changes skip contract sync.

## Verify and stop

Use [Skill Verification Contract](../../../repo-docs/ai/skill-verification-contract.md) and the affected checklist sections. Prefer focused critical user flows and visible outcomes; choose the affected flavor from the active manifest. Verify applicable route, authentication, hydration, metadata and interaction failure paths; do not create substitute harnesses if runtime proof is unavailable.

Report edition, CLI path, consequential form/business decisions, affected follow-up and actual verification gaps. Stop when the approved feature and required checks are satisfied.
