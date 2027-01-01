---
name: cabloy-backend-scaffold
description: Use for Vona backend source scaffolding or extension when contract synchronization is not the main request. Choose the right `npm run vona` generator or CRUD command and complete backend follow-up. For changing an existing resource field, parent-owned detail aggregation, module removal, or stale generated consumers, use the corresponding specialist instead.
---

# Cabloy Backend Scaffold

Apply [edition detection](../cabloy-workflow/references/shared-boundaries.md#edition-detection). If business-domain names or structure are undecided, hand off to domain planning. For an ambiguous cross-stack request, use the routing matrix; master-detail and existing resource-field updates have dedicated skills.

## Choose CLI path

Inspect the owning manifest and `npm run vona`. Select the existing generator rather than scaffolding manually; use the [backend thread map](references/backend-thread-map.md) for detailed command families.

- One module, bean, controller, service, model, entity, DTO or test: `create:*` (e.g. `npm run vona :create:bean controller ...`). For `:create:bean`, pass a canonical camelCase `beanName`; the CLI validates the bean name, scene name, and any selected boilerplate before rendering. For `:create:test`, preserve the supported relative directory prefix but use safe camelCase path segments.
- Connected CRUD resource: `npm run vona :tools:crud <resource> -- --module=<module>`. Use the MVP defaults from [Resource action policy](references/resource-action-policy.md): retain `create/select/view/update/delete`; retain `group/aggregate` with `select`; retain `deleteBulk` with `delete`; retain generated `@Mcp.tool()` metadata unless explicitly disabled. Do not ask the user to confirm these defaults. For a new standalone or read-only Resource, this edition-aware CLI command is mandatory before authored Resource code. Pass the canonical camelCase Resource identifier (such as `book` or `orderItem`) rather than its PascalCase display/type name (`Book` or `OrderItem`): the generator preserves the supplied identifier in filenames and Resource/menu identifiers and derives PascalCase symbols such as `ControllerBook`, `EntityBook`, `ControllerOrderItem`, and `EntityOrderItem` separately. The CRUD generator also creates the generic Admin `presetResource` menu/page baseline; inspect and retain that generated menu binding rather than planning a second Admin menu scaffold. For Admin record browsing, keep authorized `@Resource()` select/view even for read-only history; a per-record decision defaults to a dedicated business Action and Resource row action. Add a separate workbench only if explicitly required, alongside the Resource. In spec execution, this CLI CRUD baseline is the `resource-crud` predecessor: do not implement a persisted Resource field or custom frontend field consumer in the same unsplit task. Complete the Resource baseline first, then extend fields and use the contract-loop handoff when backend contract changes require it.
- Module support files (config, locale, constant, assets, types): `init:*`.

Inspect the generated controller, service, model/entity, DTO, migration, locale and tests; keep the generated structure unless it does not match the task. Pay particular attention to the distinction between identifier casing in paths/resource names and PascalCase in generated TypeScript symbols. For master-detail scaffolding, use camelCase relation and foreign-key names; for asset initialization, pass one safe asset-scene path segment.

## Mandatory affected-layer follow-up

Use the relevant sections of [follow-up checklist](references/follow-up-checklist.md) for structural ownership, DTO/validation, persistence/indexes/relations/cache, module composition and tests. Apply the repository policy's active-instance, authorization, transaction, migration and test-resource rules. Do not assume the generated CRUD baseline is the finished business contract.

- If a new field needs a renderer, select by business semantics, not just primitive type. Ordinary Basic text uses implicit Input; prefer shared specialized renderers/options before custom resources. For managed images, use the [image workflow](../../../repo-docs/fullstack/image-workflow.md#add-a-business-image-field) and registered edition-specific keys with image-ID persistence and the matching view relation.
- If generation adds menu/MCP metadata, or the changed action has RBAC metadata, read [generated action follow-up](references/generated-actions.md) for Site adaptation and authorization presentation. Apply [Resource action policy](references/resource-action-policy.md) for the MVP defaults; do not add a high-risk MCP exposure review unless the user explicitly asks for it.
- For cross-module lookup, use the checklist and [Module Dependencies](../../../repo-docs/backend/module-dependencies.md#cross-module-imports-and-initialization). Public imports and actual startup verification are required when changing initialization references; strings/callbacks alone do not prove deferred resolution.
- For test doubles or new test registration, read [existing extension points](../../../repo-docs/backend/unit-testing.md#choose-a-test-double-through-existing-extension-points); preserve normal availability, authorization, scoped fixture ownership and fail-closed network-free behavior.
- If actual frontend consumers need fresh generated contracts, invoke `cabloy-contract-loop` at the handoff rather than duplicating generation procedures. Otherwise stay backend-only.

## Verify and stop

Use the [Skill Verification Contract](../../../repo-docs/ai/skill-verification-contract.md) and checklist's affected checks. Verify the smallest service/model/controller integration that proves the changed behavior, including managed isolated migration/seed verification if affected. Broaden `npm run test`, `npm run tsc` or `npm run build` only as required. Development database reset remains separately approved.

Report generated versus authored changes, affected follow-up, contract handoff if needed, verification results and missing evidence. Stop once the approved backend outcome and required checks are satisfied.
