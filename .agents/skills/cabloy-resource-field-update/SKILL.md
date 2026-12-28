---
name: cabloy-resource-field-update
description: 'Use this skill whenever the user wants to update a field on an existing Cabloy backend resource: add a new persisted field, refine validation, add enum-like constraints, attach or change ZovaRender.field / ZovaRender.cell metadata, decide whether vonaModule.fileVersion should change, or demonstrate a custom frontend renderer for a backend field. Trigger when the request is specifically about modifying an existing resource field thread rather than creating a new CRUD/resource thread. Prefer it for backend-first field-update work that may branch into renderer-aware frontend follow-up. Do not use it for initial backend scaffolding, generic frontend scaffolding, or stale generated contract diagnosis.'
---

# Cabloy Resource Field Update

Use this skill when the user wants to change a field on an existing Vona backend resource. In a spec-driven batch, the owning `resource-crud` WBS task must already be verified (or satisfy the narrowly permitted documentary predecessor rule) before this skill is dispatched. If the Resource does not yet exist, route back to `cabloy-backend-scaffold` and `npm run vona :tools:crud ...`; do not reinterpret initial Resource creation as a field update.

## Important recovery note for stale generated consumers

When the generated `.zova-rest` artifacts already contain the expected new keys or types but Vona still sees stale consumer types, treat that first as a local dependency drift problem rather than a source-editing problem.

In that situation:

1. resolve every affected Zova flavor/site from the active edition/version manifests, build each with its source-confirmed paired SSR/REST output, then run `npm run deps:vona` as the default synchronization step
2. use the affected ordinary `build:zova*` wrapper when convenient or the universal paired command `npm run build:zova:isolated -- <affected-flavor> [<affected-flavor> ...]`; resolve flavor/site identity and output paths from the active manifests. With healthy local dependency state, `deps:vona` is normally sufficient and deleting `vona/node_modules` is not a routine prerequisite
3. if Vona still looks stale, restart an affected running TypeScript/Vona process if one is present; if the relevant generated output is not already known to be correct, make a quick confirmation rather than repeating existing checks
4. if generated output is wrong, return to the build chain; only if the output is known correct, synchronization completed, and stale behavior remains after any needed restart, recover with `cd vona && rm -rf node_modules && pnpm install`

Keep this recovery rule visible during renderer-aware or contract-loop follow-up work. Do not hand-edit generated manifests, links, lockfiles, or `.zova-rest` packages, and do not keep debugging source-level renderer registrations until the local file-package installation state is known to be healthy.

## Goals

1. detect whether the active repository is Cabloy Basic or Cabloy Start
2. classify the task as a new persisted field or a metadata-only field refinement
3. force the correct `fileVersion` decision before persistence edits
4. keep the workflow entity-first and inferred-DTO-first
5. prefer shared renderer reuse unless the task explicitly asks for a custom renderer demo
6. finish with verification guidance that matches backend and renderer follow-up scope

## Step 1: Detect repo and confirm existing-resource scope

A field-update task is not a substitute for initial Resource scaffolding. Confirm the concrete Resource owner exists in source and in the approved WBS chain before reading the field details. The safe default development order is: CLI CRUD Resource baseline (including its generated generic Admin `presetResource` menu/page) → field/entity/metadata extension → backend contract/OpenAPI and generated-consumer synchronization when affected → frontend field/renderer follow-up and verification. A schema-first exception must be represented by an explicit `schema-foundation` WBS task, not by an unowned `resource-field` row.

Check the repository root for these marker files:

- `__CABLOY_BASIC__`
- `__CABLOY_START__`

Interpretation:

[Shared edition detection](../cabloy-workflow/references/shared-boundaries.md#edition-detection) applies before making edition-specific assumptions.

Then confirm the request is about an **existing** resource field.

Use this skill for requests such as:

- add a field to an existing resource
- tighten validation for an existing field
- add enum-like constraints to an existing field
- add or change `ZovaRender.field(...)` / `ZovaRender.cell(...)`
- decide whether a persisted field change needs a new `fileVersion`
- demonstrate a custom renderer workflow for a backend field

Do **not** use this skill when the user is really asking to create a new module, bean, CRUD thread, page thread, or stale consumer diagnosis flow.

If the request is really about initial backend thread creation, prefer `cabloy-backend-scaffold`.
If the request is really about stale generated frontend/backend consumers, prefer `cabloy-contract-loop`.
If the request is mainly about choosing a workflow, prefer `cabloy-workflow`.

## Step 2: Classify the field change before editing

Branch the request into one of two cases.

### Case A: new persisted field

Examples:

- add `level: number`
- add `status: string`
- add a new stored relation key

This case affects persistence and versioning.

### Case B: metadata-only or validation/render-only refinement

Examples:

- add enum validation to an existing field
- add or change `ZovaRender.field(...)`
- add or change `ZovaRender.cell(...)`
- refine locale labels
- tighten validation without changing storage shape

This case usually does **not** require a `fileVersion` bump, because the persisted field already exists.

## Step 3: Force the `fileVersion` decision for new persisted fields

If the task is a new persisted field on an existing resource, ask whether `vonaModule.fileVersion` should be incremented **before** changing:

- `meta.version.ts`
- the module schema version path
- the module `package.json` `fileVersion`

### If the user says yes

Then:

1. bump `vonaModule.fileVersion`
2. add a new migration branch in `meta.version.ts`
3. preserve older version branches as historical snapshots
4. introduce the new persisted field in the new version branch

Important warning:

- do not add the same new column to an older create path and again to a new migration branch
- fresh install may run version branches sequentially
- that pattern can produce duplicate-column failures

### If the user says no

Then:

1. keep the current `fileVersion`
2. fold the schema change into the current version path
3. do not create a new migration branch

An already-applied positive-numbered migration branch does not replay during normal startup. Managed focused tests exercise the edited branch on a fresh isolated test database, not the development database. Recreating disposable dev data requires separate explicit reset approval; a no-bump decision does not grant it. If existing data must be preserved, resolve a new incremental migration strategy instead. See [Migration and Changes](../../../repo-docs/backend/migration-and-changes.md#local-development-workflow).

## Step 4: Inspect the current backend thread first

Before proposing or making edits, inspect the existing thread:

- entity
- model
- DTOs
- controller
- service
- `meta.version.ts`
- module `package.json`
- locale files
- tests

Also inspect the shared entrypoints first:

- root `package.json`
- `npm run vona`
- `npm run zova`

Use these references for compact support material:

- `references/field-update-decision-tree.md`
- `references/follow-up-checklist.md`
- `references/verification-checklist.md`

## Step 5: Update the entity first and reuse inferred DTO flow

Treat the entity as the primary field-definition surface.

Typical field-update changes belong here first:

- `@Api.field(...)`
- `v.required()` / `v.optional()`
- `v.title($locale(...))`
- `ZovaRender.order(...)`
- explicit zod schema for constrained values

For enum-like numeric or string values, prefer an explicit constrained schema such as:

- `z.union([z.literal(1), z.literal(2), z.literal(3)])`

Ordering rule:

- framework-level guarding now preserves previously attached OpenAPI metadata across schema rebuilds, so metadata-only helpers are less order-sensitive than before
- this only removes **metadata-loss order pitfalls**; it does **not** make all `schemaLike` arguments fully order-independent
- when an explicit zod/custom schema or other structure-shaping schemaLike is passed into `@Api.field(...)`, keep that structure-defining schemaLike as the **last argument** unless a local pattern clearly requires otherwise
- treat helpers such as `v.object(...)`, `v.array(...)`, `v.optional()`, `v.nullable()`, `v.default(...)`, and preprocess/transform wrappers as structure-shaping, not metadata-only
- keep helper metadata such as `v.xxx(...)` and `ZovaRender.xxx(...)` before the final structure-defining schemaLike
- after edits involving structure-shaping schemaLike, verify the emitted schema/OpenAPI result instead of assuming reorder is safe

Then check whether DTOs are already inferred through patterns such as:

- `$Dto.create(...)`
- `$Dto.update(...)`
- `$Dto.get(...)`

If the DTOs are inferred from the entity/model chain, let the entity change propagate. Do not hand-edit DTO field lists unless the source clearly requires it.

Important serialization reminder:

- if the returned field behavior depends on `v.serializerTransform(...)`, `v.serializerExclude()`, `v.serializerReplace(...)`, `v.serializerGetter(...)`, or `v.serializerCustom(...)`, do not assume those transforms run by default
- for performance reasons, Vona response serialization is opt-in per API action
- verify that the target controller action explicitly uses `@Core.serializer()` before concluding that serializer metadata is broken

### Join-backed foreign-key filtering and sorting

Use this metadata/query-contract branch when a persisted relation field remains an identity, but a resource list must filter or order it by a human-readable column on the related table. This is a metadata-only refinement when the foreign-key column already exists; do not increment `fileVersion` solely for this behavior.

Keep the entity field name and identity schema unchanged. Put the relation mapping on the entity field so inferred projections retain it:

- `v.filter({ table, joinType, joinOn, originalName, op })` maps the public relation field to the related display column;
- `ZovaRender.column({ enableSorting: true })` exposes the table sort control when the list should support ordering;
- preserve existing relation picker/cell metadata and `v.tableIdentity()` (or the applicable identity schema).

For a required relation, `innerJoin` is usually appropriate. When the relation is optional or unmatched base rows must remain visible, choose the join semantics explicitly instead of copying an inner-join example.

Keep the public query and order key equal to the foreign-key field name. In the select request DTO, retain that inferred field and use `$makeSchema(...)` only to change its query-input schema and renderer, usually to `v.optional()`, `z.string()`, and Cabloy Basic's `basic-input:formFieldInput`. Do not replace the entity storage schema with a string or add a parallel display-name parameter unless the API intentionally exposes separate ID and display-name filters.

Verify direct DTO metadata, the emitted optional text query parameter, absence of an unintended alternate parameter, visible sortable-column metadata, and endpoint filtering plus ascending/descending ordering. Confirm that filtering and ordering resolve to the intended related display column and inject the expected join.

See [Existing Resource Field Update](../../../repo-docs/backend/resource-field-update.md#filter-and-sort-a-relation-by-its-display-field) for the public pattern and links to the ORM and frontend query-flow guides.

## Step 6: Apply the renderer branch deliberately

### Default rule: prefer shared renderer reuse

If the field needs form or table rendering metadata, inspect shared renderers first.

Default preference order:

1. reuse an existing shared renderer
2. configure it with field-level options
3. only create a new custom renderer if the shared surface cannot express the needed behavior

For enum-like values, apply an edition-aware default.

In Cabloy Basic, the usual default is:

- `ZovaRender.field('basic-select:formFieldSelect', { items, placeholder })`
- `ZovaRender.cell('basic-select:select', { items })`

In Cabloy Start:

- do not assume the same renderer keys or placeholder behavior from Basic
- inspect the `start-select` wrapper and its underlying component semantics before choosing renderer keys or copying Basic-specific select logic

When using a field-rendering select component, default to providing a user-visible `placeholder` unless the UX clearly requires an always-preselected value.

In Cabloy Basic, prefer `placeholder` over artificial empty-item injection when the goal is to keep the select initially unchosen.

### Cabloy-managed business images

Use the completed upload's Cabloy ID as the persisted value and expose the matching read-side image relation. Select the image form-field key for edit and readonly view and the image cell key for lists. Use the edition detected in Step 1 and confirm both keys in the active checkout. See [Fullstack Image Workflow](../../../repo-docs/fullstack/image-workflow.md#add-a-business-image-field).

For a newly persisted image field on an existing resource, apply the `fileVersion` decision in Step 3 before migration edits.

### Custom renderer demo rule

If the user explicitly wants to **demonstrate** the custom renderer workflow, branch into a frontend follow-up path.

Use these portable references:

- `references/custom-renderer-demo-checklist.md`
- [Existing Resource Field Update](../../../repo-docs/backend/resource-field-update.md)

When relevant and available in the active edition, `repo-docs-internal/architecture/backend-resource-field-workflow.md` may be consulted as optional maintainer rationale. Its absence must not block or alter this shared workflow.

Recommended shape:

- module-local FormField component for backend field rendering
- module-local `@TableCell(...)` bean for backend table-cell rendering
- metadata regeneration
- frontend build
- `deps:vona`
- Vona-side typecheck and targeted backend test

Important warning:

- a plain frontend component alone is not enough for backend `ZovaRender.cell(...)`
- the backend table-cell render key should be backed by a registered `@TableCell(...)` bean

## Step 7: Always close the remaining layers

### Locale

If titles, enum labels, or helper text are user-visible, update locale files in the same task.

Typical additions:

- field title like `Level`
- enum labels like `LevelBeginner`, `LevelIntermediate`, `LevelAdvanced`
- custom renderer helper text when applicable

### Tests

Minimum expected backend coverage usually includes:

- create with the field
- select/list still works
- update persists the field
- get-by-id/view returns the field
- delete flow still works if relevant

For constrained enum-like fields, add a negative test such as:

- invalid value is rejected

### Verification

Always end with a verification path matched to the scope.

Typical checks include:

- `npm run test`
- `npm run tsc`
- `npm run build`
- narrow resource test runs
- when returned-field masking or exclusion uses `v.serializer*`, verify the action-level `@Core.serializer()` path with an API test, not only static field metadata inspection
- renderer/build/deps synchronization when custom frontend renderers are involved

## Response pattern

When helpful, structure the response around these points:

1. detected edition
2. persisted-field vs metadata-only classification
3. `fileVersion` decision if needed
4. backend thread surfaces to inspect or modify
5. shared-renderer reuse vs custom-renderer branch
6. verification steps

Keep the response practical. The value of this skill is turning existing-resource field updates into the correct Cabloy decision tree with the right backend and renderer follow-up, not writing a broad architecture essay.
