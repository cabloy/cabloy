# Follow-up Checklist

After generating or extending a backend thread, check which follow-up layers apply.

## Resource action policy follow-up

Before closing a persisted business data increment, read [Resource action policy](resource-action-policy.md) and verify:

- the SRS/WBS classifies the data surface as `standalone-resource`, `readonly-resource`, `aggregate-owned-detail`, `command-only`, or `internal-record`;
- standalone/read-only Resources use `npm run vona :tools:crud ...` when a connected CRUD baseline fits, and the retained/removed/custom Action matrix is explicit;
- retained Admin `select`/`view` remain under `@Resource()` for cross-user or lifecycle-history browsing, including read-only records;
- public collection/detail reads use `selectPublic`/`viewPublic`, owner collection/detail reads use `selectMine`/`viewMine`, and state transitions use dedicated business Action names;
- ordinary business Resource/Admin/review Actions use `@Passport.rbac()` in both Basic and Start, relying on the application RBAC default that permits `systemAdmin`; `@Passport.systemAdmin()` is limited to fixed system-level operations;
- every retained or custom Action has an intentional MCP decision, and generated metadata is removed from excluded/high-risk Actions without leaving dangling locale or frontend references;
- removed generated Actions have no route, DTO/service, locale, MCP, or consumer residue.

## Structural follow-up

- controller path and action shape
- service ownership of business logic
- explicit user identity for reusable business services: self-service controllers pass `user.id` from `@Arg.user()`, not query/body identity; retain guard-based HTTP authentication and service-owned business authorization/user filtering within the active instance. See [Pass user identity explicitly](../../../../repo-docs/backend/service-guide.md#pass-user-identity-explicitly).
- model/entity pairing
- DTO design

## Contract follow-up

- validation rules
- OpenAPI metadata
- inferred DTO opportunities
- treat `$Dto.get(...)` as the complete model-aware read shape by default; use `columns` or `dtoClass` only for a genuine business/query/response projection, not solely to remove `iid` or `deleted`
- treat the top-level `$Dto.create(...)` / `$Dto.update(...)` default omissions as a write-input authorization boundary, not as a reason to mechanically narrow ordinary `$Dto.get(...)` contracts
- when a narrowed DTO or OpenAPI schema is expected to remove physical response fields, separately shape and verify the action response; declaration narrowing alone does not guarantee runtime field stripping
- when stable Entity, Model, relation, or query truth exists, define the DTO projection first with `$Dto.*` and, where needed, `columns`, `include`, or `dtoClass`
- for an inferred/projected field, use `$makeMetadata(...)` for metadata-only refinement and `$makeSchema(...)` for schema or validation refinement; use a class-body `@Api.field(...)` member only for a genuinely new declared field
- before using `$makeMetadata(...)`, confirm the `fields` key already has an inferred/projected schema; a true virtual key added only through `@Dto({ fields })` must use `$makeSchema(...)` with a final concrete `z.<type>()` schema, because `fieldSource(...)` maps a source path but supplies no missing type; see [Virtual fields in the DTO fields map](../../../../repo-docs/backend/dto-infer-generation.md#virtual-fields-in-the-dto-fields-map)
- when inference cannot express the contract clearly, choose an explicit DTO deliberately; see [Default-first three-layer DTO authoring](../../../../repo-docs/backend/dto-infer-generation.md#default-first-three-layer-dto-authoring)
- frontend contract impact
- `@Api.field(...)` / `$makeSchema(...)` ordering: framework guards now preserve previously attached OpenAPI metadata across schema rebuilds, but structure-shaping schemaLike is still order-sensitive
- when an explicit zod/custom schema or other structure-defining schemaLike is present, put that structure-defining schemaLike last because `makeSchemaLikes(...)` applies arguments right-to-left and later structure changes can otherwise alter or replace the intended schema
- treat `v.object(...)`, `v.array(...)`, `v.optional()`, `v.nullable()`, `v.default(...)`, and preprocess/transform wrappers as structure-shaping rather than metadata-only
- after touching structure-shaping schemaLike, verify the emitted schema/OpenAPI result explicitly

### Conditional RBAC metadata follow-up

When the active edition and installed modules provide `@Passport.rbac(...)` and a task adds or changes a decorated action:

- verify the decorator, RBAC catalog, and any policy-catalog/editor consumer in the active source before making availability claims
- provide locale-aware `summary` metadata at both the controller and action levels; these scopes are independent and must be authored explicitly
- add locale-aware `description` metadata only when the business or administrative experience needs explanatory text
- keep action keys, controller bean names, action names, routes, and other authorization/integration identifiers stable and nonlocalized
- treat summary/description as presentation metadata, not authorization identity or enforcement
- verify the explicit server-side catalog/editor projection; do not assume OpenAPI metadata is automatically displayed by a policy editor

### Conditional generated MCP description completion

When generation adds locale-backed `@Mcp.tool()` descriptions or `TODO(mcp-description)` comments, this follow-up is mandatory **after business implementation and before completion**:

- refine `$locale('<Resource><Action>Description')` values from the actual Action, DTO, and Service, not just the resource/action name; describe implemented inputs, result, scope, and material effects, including bulk selection scope and destructive or related-record effects when material
- update every generated locale consistently; remove resolved `TODO(mcp-description)` comments only after refinement, retaining unresolved TODOs and explicitly reporting incomplete semantics
- verify `readOnly` against actual behavior rather than assuming generated classification remains accurate after business changes; the CLI's AI/manual reminder and minimal generated locale text are not evidence of completed follow-up
- do not invent atomicity, idempotency, rollback, recoverability, or authorization guarantees; MCP opt-in does not activate an endpoint or grant authority, and bulk operations must preserve existing guards and instance/data scope

## Persistence follow-up

- migration/version changes
- `meta.version`
- field indexes: declare ordinary lookup/query-performance indexes in `src/bean/meta.index.ts`, not as `table.index(...)` in `meta.version.ts`; explicitly plan and verify changes to existing physical indexes rather than assuming metadata edits replace them. In shared-database multitenancy, enforce business uniqueness in tenant-aware business logic rather than with `table.unique(...)`.
- when editing or generating `meta.index`, consolidate each table's specifications into one declaration instead of adding another same-table `$tableColumns` spread; check for leading-column name collisions, effective metadata, and physical index definitions using the [Field Indexes guide](../../../../repo-docs/backend/field-indexes.md)
- relations: define stable, reusable business relationships on the Model (`hasOne`, `belongsTo`, `hasMany`, `belongsToMany`); for CRUD reads, load only the relations the endpoint needs via `include`, and align the `$Dto.*` relation projection with the ORM query. Use dynamic `with` for situational relations; when related rows determine which parents appear, filter the parent query rather than relying on `include`. See [Relations Guide](../../../../repo-docs/backend/relations-guide.md) and [ORM Select Guide](../../../../repo-docs/backend/orm-select-guide.md).
- datasource choice
- cache behavior
- cross-Model query-cache dependencies: whenever adding or changing relation predicates (`exists` / `notExists`, including child conditions), related-field query `bindings`, joins, sorting, or aggregation, identify the query-cache owner and each related source whose mutations can change cached members, order, totals, computed results, projections, includes, or visibility; declare each required source-to-query-owner edge once through `modelsClear` or `modelsClearedBy` in the owning modules
- do not assume Model relations or query policies register cache dependencies automatically; entity-cache refresh does not repair cached membership, ordering, totals, or aggregates. Do not add edges solely for a relation declaration or for queries that explicitly bypass caching; check other cached consumers before omitting an edge
- avoid duplicate declarations of the same directed edge; add reverse edges only for real reverse query dependencies. Default propagation supports cycles and clears each effective cache target once per wave; independent invalidations, commit-time re-clears, and delayed double-deletes each start fresh waves
- when `modelsClearedByFn` is required, preserve its per-edge replacement behavior and explicitly own the target clear and downstream propagation; default traversal deduplication does not protect arbitrary callback-driven recursion
- prefer normal Model/service mutation paths so source invalidation, commit-time re-clear, and configured double-delete remain active
- add a warm-query → mutate-source → repeat-query regression test for each new dependency path; follow [Cross-model query-cache dependencies](../../../../repo-docs/backend/cache-guide.md#cross-model-query-cache-dependencies) for the portable decision rules
- transaction and concurrency requirements: leave independent CRUD writes without an explicit transaction or pessimistic lock by default; identify any multi-write atomicity or contention-sensitive invariant before choosing a transaction and the minimum necessary concurrency control. See [Transaction Guide](../../../../repo-docs/backend/transaction-guide.md).

## Test resource lifecycle follow-up

- classify persisted test data as either an owning-module durable seed or a test-local fixture
- create durable test or local-development baseline data in the owning module's `meta.version.ts` `seed()` hook; this managed path starts from a newly recreated database
- treat durable seed data as read-only in tests; create an independent fixture when a scenario needs mutation
- retain exact IDs or entities for every test-local persisted resource and delete them from `finally`
- delete joins, children, derived records, and other dependents before their owners, in the same active tenant/instance scope
- do not use unscoped, timestamp-, prefix-, or broad business-condition deletion when an exact test-owned identity is available
- treat the application lifecycle as runner-owned; do not create or close the shared `app` in an individual test
- give each scoped test or operation its own `app.bean.executor.mockCtx(...)` boundary
- for a business race, give every contender a separate `mockCtx(...)`, launch the competing operations explicitly, wait for all branches to settle, and assert the combined durable state
- gate lock- or isolation-sensitive contention tests on supporting database capabilities; runner scheduling is never race-condition evidence

## Module composition and dependency intent

- confirm package, suite, or application composition already supplies a target before using cross-module lookup; lookup cannot compose an absent module
- choose the narrowest lookup form first: `this.scope` for local resources, `this.$scope.<module>` for a fixed cross-module target, and `app.scope(...)` when an application reference or genuinely dynamic target is required
- cross-module scope lookup, a named ORM relation, or `$Dto.get(..., { include })` alone does not require `vonaModule.dependencies`
- add `vonaModule.dependencies` only for a genuine target-module availability, dependency-first ordering, or minimum-version requirement
- startup, lifecycle, or `monkey.ts` integration can require dependency-first ordering, but are not the only valid dependency case
- when adding an edge, verify package/suite composition, the target relative module name, the minimum compatible version, and that the graph remains acyclic
- do not create speculative dependency edges or circular declarations merely to document a lookup; read [Vona Module Dependencies](../../../../repo-docs/backend/module-dependencies.md) for the canonical decision guide

## Test-double selection

Before adding test-only middleware or a registration bridge, inspect normal configuration, resolution and lifecycle; prefer an existing supported replacement interface. Keep implementation selection in reproducible checked-in test setup, not private local config, and scenario state/cleanup in test-owned fixtures without concurrent app-global config mutation. Preserve authentication, instance/resource scope and lifecycle checks; network-free tests must fail rather than fall back to external I/O. Request-scoped replacement needs a concrete requirement ordinary configuration cannot express, not merely an HTTP boundary. Prefer configuration for static candidate composition or implementation selection before adding or retaining availability callbacks; reserve dynamic decisions for genuine user/resource/request conditions. Verify override/array semantics and configuration authority without replacing implementation validation or fixture safety checks. See [existing extension points](../../../../repo-docs/backend/unit-testing.md#choose-a-test-double-through-existing-extension-points).

## Verification follow-up

- focused critical-business-path tests using existing Vona service/model, controller/API, or integration infrastructure; browser E2E is not the default backend layer
- focused regressions for actual defects; avoid exhaustive upfront mock/fake matrices and bespoke harnesses
- applicable authentication/authorization, tenant-isolation, transaction, concurrency, idempotency, migration, and acceptance checks
- relevant format, lint, and type checks using the smallest supported scope
- managed isolated tests for affected migration, initialization, and seed behavior, preferably focused; expand to the full suite for actual impact, not merely a `meta.version.ts` edit
- a separate development-database decision: normal startup applies pending migrations, while replaying an already-applied positive-numbered branch on disposable dev data requires an explicitly approved `db:reset`; preserve existing data with a new migration
- `npm run build` only when the affected artifact or acceptance boundary requires it

## Escalation rule

If the request clearly affects frontend SDK, schema, or page logic too, hand off mentally to a fullstack workflow instead of pretending it is backend-only.
