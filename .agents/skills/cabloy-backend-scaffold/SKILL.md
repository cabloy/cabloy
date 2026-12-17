---
name: cabloy-backend-scaffold
description: This skill should be used when the user needs the Vona backend scaffold/extend path in this Cabloy repo, especially to choose the right `npm run vona` generator or CRUD command and the required backend follow-up after generation. Trigger most strongly on backend requests involving modules, beans, controllers, services, models, entities, DTOs, CRUD, meta.version, field indexes, validation, or backend tests. Do not use it for frontend-first Zova work, stale generated consumer diagnosis, workflow-routing questions, or master-detail / nested-detail aggregation workflows that belong in `cabloy-master-detail`.
---

# Cabloy Backend Scaffold

Use this skill when the user wants to add or extend a Vona backend feature thread.

## Goals

1. detect whether the active repository is Cabloy Basic or Cabloy Start
2. stay backend-first unless the request clearly becomes a larger fullstack workflow
3. prefer Vona CLI generation and CRUD tools over manual scaffolding
4. always perform a backend follow-up review so migration, field indexes, DTO/OpenAPI contracts, and tests are not forgotten
5. add a frontend-contract reminder only when the backend change likely affects OpenAPI consumers or generated SDK flows
6. finish with verification guidance that matches the scope of the change

## Step 1: Detect repo and task scope

Check the repository root for these marker files:

- `__CABLOY_BASIC__`
- `__CABLOY_START__`

Interpretation:

- only `__CABLOY_BASIC__` present → this is Cabloy Basic
- only `__CABLOY_START__` present → this is Cabloy Start
- both markers present → treat the repository as ambiguous or invalid and stop before making edition-specific assumptions
- neither marker present → inspect the owning package scripts and nearby repository structure, then ask before making an edition-specific assumption

Then classify the request:

- **backend-only** if the task is about Vona modules, beans, models, entities, DTOs, CRUD, migration, tests, or backend contracts
- **fullstack** only if the task clearly requires frontend SDK regeneration, frontend page/component work, or a broader cross-stack contract loop

Default to backend-first. Only escalate mentally to a broader fullstack workflow when the backend change obviously crosses the contract boundary.

If the user is still deciding a new business-domain boundary or suite/module naming, use the root `cabloy-domain-planning` skill before scaffolding.

If the task is really a broad cross-stack workflow, consider whether the root `cabloy-workflow` skill is the better primary router.

If the request is not ordinary standalone backend scaffolding but a parent-owned detail aggregation workflow, such as master-detail, nested-detail, aggregate-only detail, standalone-capable detail, or `:tools:masterDetail`, prefer the dedicated `cabloy-master-detail` skill first.

## Step 2: Start from Vona CLI and repo entrypoints

Inspect these surfaces before proposing implementation:

- the repository or workspace `package.json` that owns the scripts
- `npm run vona`
- Vona command families such as `create:*`, `init:*`, `tools:*`, and `bin:*`
- `repo-docs/backend/` for the relevant backend thread

For deeper reference material, read:

- `references/backend-thread-map.md`
- `references/follow-up-checklist.md`

## Step 3: Choose the correct scaffolding path

### Path A: create one backend bean or module piece

Use `create:*` when the user needs one structural piece such as:

- module
- bean
- controller
- service
- model
- entity
- dto
- test

Typical examples:

- `npm run vona :create:module ...`
- `npm run vona :create:bean controller ...`
- `npm run vona :create:bean dto ...`
- `npm run vona :create:test ...`

### Path B: create a full CRUD thread

Use `tools:*` when the user needs a whole backend thread rather than one isolated file.

Typical example:

- `npm run vona :tools:crud ...`

Choose this path when the user asks for a CRUD feature, an admin-style backend resource thread, or a connected set of controller/service/model/entity/dto/test files.

When Admin must list or view persisted business history across users or lifecycle states, use a Resource by default (`@Resource()` with authorized `select`/`view`), including for read-only records. For record-specific approval/rejection, default to a Resource row action and a dedicated authorized business Action. A separate review page/workbench is in scope only when the user or approved product requirement explicitly names it. If requested, add it alongside the Resource rather than replacing conventional record browsing.

### Path C: initialize supporting module resources

Use `init:*` when the task is really about module support files rather than business logic itself.

Typical areas include:

- config
- locale
- constant
- asset
- types

## Step 4: Inspect the generated backend thread

After generation, inspect what the CLI created and keep it as the baseline.

Typical backend thread pieces include:

- controller
- service
- model
- entity
- dto
- migration/meta files
- locale files
- tests

Do not throw away the generated structure and rewrite it from scratch unless the generator clearly does not match the task.

### Generated renderer decision

When refining generated entity fields, choose form and table controls from business semantics, not only from the primitive TypeScript type:

- keep ordinary Cabloy Basic text fields, such as generated `name` and `description`, on the implicit default `Input` renderer; do not mechanically add `basic-input:formFieldInput`
- add explicit `ZovaRender.field(...)` when semantics require a specialized control, such as an enum/select, resource relation, date/time, boolean choice, money, image, or file
- add `ZovaRender.cell(...)` when that field also needs specialized table presentation
- reuse a shared renderer first, configure it with field-level options next, and create a custom renderer only when the shared surface cannot express the required behavior; follow `cabloy-resource-field-update` for the edition-aware renderer branch

For a Cabloy-managed image field, persist the completed upload's image ID (`TableIdentity` or `TableIdentity[]`). Select the form and table-cell keys for the edition detected in Step 1 and confirm their registrations in the active checkout before authoring `ZovaRender.field(...)` and `ZovaRender.cell(...)`. Expose the matching `DtoImageView` relation in serializer-enabled view and list responses. See [Fullstack Image Workflow](../../../repo-docs/fullstack/image-workflow.md#add-a-business-image-field).

## Step 5: Apply backend follow-up logic deliberately

Backend scaffolding is rarely complete after file generation alone. Treat this follow-up review as mandatory.

Check which of these concerns apply:

### Contract and validation

Check whether the feature needs:

- request validation
- DTO design
- OpenAPI metadata
- inferred DTO generation

### Conditional RBAC metadata

When the active edition and installed modules provide `@Passport.rbac(...)` and the task adds or changes a decorated action:

- verify the decorator, RBAC catalog, and any policy-catalog/editor consumer in the active source before making availability claims
- provide locale-aware `summary` metadata at both the controller and action levels; these scopes are independent and must be authored explicitly
- add locale-aware `description` metadata only when the business or administrative experience needs explanatory text
- keep action keys, controller bean names, action names, routes, and other authorization/integration identifiers stable and nonlocalized
- treat summary/description as presentation metadata, not authorization identity or enforcement
- verify the explicit server-side catalog/editor projection; do not assume OpenAPI metadata is automatically displayed by a policy editor

For the authoring example and metadata boundary, read [Controller Guide](../../../repo-docs/backend/controller-guide.md#rbac-presentation-metadata) and [Controller AOP Guide](../../../repo-docs/backend/controller-aop-guide.md#rbac-presentation-metadata).

### Generated CRUD menu and MCP site adaptation

CRUD generation provides an ordinary Admin baseline: generated MCP Actions use `ssrSites: ['basic-siteadmin:admin']` in Basic or `ssrSites: ['start-siteadmin:admin']` in Start, and the full CRUD command generates an ordinary Admin menu. Keep this a generation-time default: omitted runtime `ssrSites` admits every Site, while `[]` is invalid.

After generation and before declaring the backend thread complete:

- Resolve the intended audience and target SSR Site from the business requirements. If the target is unclear, ask rather than infer it from the module, suite, frontend flavor, or URL.
- Read the target SSR Site definition and its menu groups. For a non-default Site, adapt the generated menu's public package import, Site options type, `site` selector, and `group`, together with every relevant MCP Action's `ssrSites`.
- Menu `site` selectors are unchanged; both menu `site` and MCP `ssrSites` use SSR Site bean onion names. Keep these selectors distinct from external simple Site IDs: `/mcp/:ssrSiteId`, OAuth resource bindings, and frontend `SITE_ID` still use actual `siteId` values. Do not put those IDs in `ssrSites` or derive them from a selector suffix, public path, or flavor name; there is no dual-format compatibility.
- Check menu and MCP exposure together against the business requirements; use different or multiple MCP Sites only when explicitly required. Site membership does not replace RBAC, active-instance scope, or business authorization.
- Verify the resulting menu placement and MCP Site membership through the narrowest applicable existing checks. Treat CLI output as a baseline, not evidence that business-specific site adaptation is complete.

### Conditional generated MCP description completion

When generation adds locale-backed `@Mcp.tool()` descriptions or `TODO(mcp-description)` comments, complete this step **after implementing the business behavior and before declaring the backend thread complete**. The CLI reminder calls for AI or manual follow-up; it does not complete the descriptions for you.

- Inspect the actual Action, DTO, and Service, then refine each `$locale('<Resource><Action>Description')` value to describe the implemented inputs, result, scope, and material effects. For bulk operations, make the selection scope and destructive or related-record effects clear when material.
- Update every generated locale consistently and remove only resolved `TODO(mcp-description)` comments. Minimal generated action text is a starting point, not completed business documentation. If semantics remain unresolved, retain the corresponding TODO and explicitly report that follow-up as incomplete.
- Verify `readOnly` against actual behavior. In this Basic checkout, `:tools:crud`, `:tools:crudBasic`, and `:tools:crudStart` generate Action-level MCP opt-in by default for `create`, `select`, `group`, `aggregate`, `view`, `update`, `delete`, and `deleteBulk`, without an `--mcp` flag: the four reads are `true`, the four mutations are `false`. Verify the active source before assuming the same generator output in another edition.
- Do not invent atomicity, idempotency, rollback, recoverability, or authorization guarantees. Generated MCP opt-in neither activates an MCP endpoint nor grants authority; preserve existing guards, instance/data scope, and bulk-operation scoping.

### Persistence and schema lifecycle

Check whether the feature needs:

- migration/version updates
- `meta.version`
- field indexes
- relation definitions
- datasource or cache considerations, including cross-Model query-cache dependencies

For normal resource persistence, preserve Vona's default active-instance scope:

- in the current tenancy model, a tenant corresponds to an instance and ordinary model CRUD handles the current `iid`
- do not expose caller-controlled `iid` or tenant selection in ordinary resource DTOs or controller logic
- treat a record absent from an ordinary scoped model lookup as absent; do not use raw cross-instance probes merely to choose between `403` and not-found behavior
- use `disableInstance`, plain builders, or raw SQL only for an explicit global/system or otherwise authorized contract
- model a future multi-merchant requirement as a separate boundary within an instance, with its own ownership and authorization rules

For the canonical explanation, read [Multi-Instance and Instance Resolution](../../../repo-docs/backend/multi-instance-and-instance-resolution.md) and [Model Guide](../../../repo-docs/backend/model-guide.md).

### Cross-module resource lookup

Choose the narrowest lookup form before evaluating module dependency intent:

- use `this.scope` for resources owned by the current `BeanBase` module
- use `this.$scope.<fixedModule>` when the target module is statically known and the typed shorthand is available
- use `app.scope('<module-name>')` in tests or standalone code with an application reference instead of BeanBase shorthands
- use `this.app.scope(moduleName)` or `app.scope(moduleName)` when the module name is genuinely selected at runtime; do not replace a fixed module target with a dynamic string lookup merely for style

Then distinguish runtime lookup from a true module dependency:

- lookup resolves a resource from a module already composed into the application; it does not by itself require a `vonaModule.dependencies` entry or create a circular dependency edge
- add `vonaModule.dependencies` only when the feature genuinely requires the target module's availability, dependency-first ordering, or minimum compatible version
- do not add a dependency declaration merely because code looks up another module's service, model, config, locale, or other resource
- scope lookup cannot make an absent module available; validate application/suite composition separately when the target must exist

When a DTO superclass, decorator, or top-level policy needs another module's resource, use its public package exports, not cross-module filesystem paths. Check when the consumer resolves the resource: neither a string identifier nor a class callback guarantees deferred initialization. After changing such references, verify actual application startup and the affected DTO/query behavior through existing managed tests, not typechecking alone. See [Cross-module imports and initialization](../../../repo-docs/backend/module-dependencies.md#cross-module-imports-and-initialization).

For the canonical decision guide, read [Vona Module Dependencies](../../../repo-docs/backend/module-dependencies.md), with [Backend Foundation](../../../repo-docs/backend/foundation.md#scope-lookup-vs-module-dependencies) and [Package Map](../../../repo-docs/reference/package-map.md) as companions.

### Verification

For persisted test data, classify each record as a durable module seed or a test-local fixture. Durable seed data belongs in the owning module's `meta.version.ts` `seed()` hook, runs from a newly recreated managed database, and is read-only to tests; test-local resources must be tracked and deleted in `finally` in reverse dependency order.

Before adding test-only middleware or a registration bridge, inspect the dependency's normal configuration, resolution, and lifecycle; prefer an existing supported replacement interface. Keep implementation selection in reproducible checked-in test setup, not private local config, and scenario state/cleanup in test-owned fixtures without concurrent app-global config mutation. Preserve authentication, instance/resource scope, and lifecycle checks; network-free tests must fail rather than fall back to external I/O. Request-scoped replacement needs a concrete requirement that ordinary configuration cannot express, not merely an HTTP boundary. Before adding or retaining an availability callback, prefer existing configuration for static candidate composition or implementation selection; reserve dynamic decisions for genuine user/resource/request conditions. Verify override/array semantics and any change in configuration authority without replacing implementation validation or fixture safety checks. Read [Choose a test double through existing extension points](../../../repo-docs/backend/unit-testing.md#choose-a-test-double-through-existing-extension-points).

Check whether the feature needs:

- unit tests
- managed isolated migration verification and a separate development-database update decision
- controller action testing
- broader `test` / `tsc` / `build` checks

### Optional frontend-contract reminder

Stay backend-first, but if the backend change likely affects frontend contract consumers, add a reminder such as:

- OpenAPI output may have changed
- frontend SDK or schema-driven layers may need regeneration
- the active edition and frontend flavor may matter for the regeneration path

Do not turn the skill into a full frontend workflow. Only surface the reminder when the contract boundary is clearly involved.

## Step 6: Use docs to avoid missing layers

Use the docs to decide what the generated backend thread still needs.

Especially relevant pages include:

- `repo-docs/backend/controller-guide.md`
- `repo-docs/backend/service-guide.md`
- `repo-docs/backend/model-guide.md`
- `repo-docs/backend/entity-guide.md`
- `repo-docs/backend/dto-guide.md`
- `repo-docs/backend/crud-workflow.md`
- `repo-docs/backend/migration-and-changes.md`
- `repo-docs/backend/field-indexes.md`
- `repo-docs/backend/unit-testing.md`
- `repo-docs/backend/validation-guide.md`
- `repo-docs/backend/openapi-guide.md`
- `repo-docs/backend/dto-infer-generation.md`
- `repo-docs/fullstack/admin-resource-and-web-self-service.md` for Admin Resource versus self-service contracts
- `repo-docs/fullstack/backend-metadata-to-frontend-table-actions.md` for Resource row-action metadata and frontend action handoff

## Step 7: Verification guidance

Always end with a verification path that matches the scope of the backend change.

Prefer focused tests of critical business behavior using the existing Vona testing infrastructure. Choose the smallest meaningful service/model, controller/API, or integration boundary for the changed contract; browser E2E is not the default backend test layer. Avoid exhaustive upfront mock/fake matrices and bespoke harnesses. Add focused regression coverage when actual defects are fixed; targeted unit and framework tests remain useful when they directly prove new or changed behavior.

Keep relevant static checks scope-dependent and preserve applicable authentication/authorization, tenant-isolation, transaction, concurrency, idempotency, migration, and acceptance requirements. These are selected by the affected behavior, not a mandatory matrix for every change. Retain `mockCtx(...)` ownership, test-resource isolation, and precise fixture cleanup. Verify migration, initialization, or seed changes through managed isolated tests covering the affected behavior; focused tests still prepare the test database, so a `meta.version.ts` edit alone does not require the full suite. Tests do not update development databases; decide the development migration/reset path separately using [Migration and Changes](../../../repo-docs/backend/migration-and-changes.md#local-development-workflow). Missing runtime access is a reported gap, not permission to reset resources or invent substitute test machinery. See [Unit Testing](../../../repo-docs/backend/unit-testing.md).

Shared checks, when applicable, include:

- `npm run test`
- `npm run tsc`
- `npm run build`

Narrower checks may include:

- module test updates
- route/controller action verification
- focused managed migration tests; development reset only with separate explicit approval
- CRUD workflow test coverage

## Response pattern

When helpful, structure the response around these points:

1. detected edition
2. backend-first or clearly fullstack-sensitive classification
3. recommended Vona CLI path
4. required backend follow-up layers to check
5. optional frontend-contract reminder if applicable
6. verification steps

Keep the response practical. The value of this skill is turning Cabloy backend requests into the right generation + refinement + verification workflow, not writing more prose than necessary.
