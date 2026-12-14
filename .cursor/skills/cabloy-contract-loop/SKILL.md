---
name: cabloy-contract-loop
description: Use this skill whenever a Cabloy task crosses the Vona-to-Zova contract boundary: backend DTO, controller, validation, entity, inferred DTO, or OpenAPI changes that should drive SDK, schema, api, model, or rest-output regeneration, or stale generated frontend consumers that may be out of sync with backend truth. Trigger for requests about stale home-api output, OpenAPI regeneration, whether to regenerate instead of hand-patching types, or how to verify the Cabloy Basic or Cabloy Start contract loop end to end. Prefer it when the main problem is backend/frontend sync or diagnosis, not initial backend scaffolding or frontend page/component scaffolding.
---

# Cabloy Contract Loop

Use this skill when a backend contract change needs to be reflected in frontend consumers, when frontend-owned metadata or resources need to be reflected back into backend consumers, or when either side appears stale and you need to diagnose where drift actually lives.

Read the public [Contract Loop Playbook](../../../repo-docs/fullstack/contract-loop-playbook.md) for the canonical bidirectional model. This skill is the branching orchestration guide.

## Important recovery note for stale local file consumers

`npm run deps:vona` is the default Vona synchronization step after the affected Zova SSR/REST pairs have been built. It consumes the existing `.zova-rest` output; it does not build or regenerate that output. With healthy local dependency state, this normal flow is usually sufficient, so deleting `vona/node_modules` is not a routine prerequisite.

This includes the reverse fullstack direction where newly added frontend resources such as custom renderers are later consumed by backend metadata.

In that situation:

1. identify every affected flavor/site from the active repository’s manifests and lower-level Zova scripts, then run each matching paired SSR/REST build before synchronization
   - use the affected ordinary `build:zova*` wrapper when convenient, or the universal paired command `npm run build:zova:isolated -- <affected-flavor> [<affected-flavor> ...]`; resolve flavor selection, site identity, and output paths from the active manifests rather than inferring Admin/Web values
   - an independently named site must use its own source-confirmed flavor and paired build; do not relabel or assume a default Admin/Web build refreshed it
2. do not treat `build:rest:*` alone as sufficient, because the SSR bundle and REST output must move together
3. run `npm run deps:vona` after all required flavor builds
4. if Vona still looks stale, restart an affected running Vona/TypeScript process if one is present; if the relevant generated `.zova-rest` output is not already known to be correct, make a quick confirmation and do not repeat existing evidence
5. if generated output is wrong, return to the build chain rather than reinstalling; only when the paired-build plus `npm run deps:vona` flow completed, the output is known correct, and stale behavior remains after any needed restart, treat the issue as local dependency drift and recover with `cd vona && rm -rf node_modules && pnpm install`

`deps:vona` is not an absolute guarantee for an unhealthy local installation or an already-running consumer. Do not hand-edit generated workspace manifests, lockfiles, dependency links, `.zova-rest` packages, or copied build artifacts. Do not keep debugging source-level contract or renderer changes until the local file-package installation state is known to be healthy.

## Current safeguard behavior in this repo

- there is no contract-loop pre-commit gate in the current repo workflow
- the active safeguards are platform-specific adapters over the same portable classifier and reverse auto-sync runtime in `repo-agent-governance/tools/contract-loop/`
- Claude Code uses the `PostToolUse` hook in `.claude/settings.json`
- Codex uses the `PostToolUse` hook in `.codex/hooks.json`; it matches `apply_patch` / `Edit` / `Write`, resolves the project-local bridge without requiring Git, preserves Add/Update/Delete patch operations, and returns model-visible context through the Codex hook contract
- Codex project-hook discovery and trust remain client-local. In a non-Git project opened from a nested directory, configure the local Codex `project_root_markers` to include `__CABLOY_BASIC__` and `__CABLOY_START__` alongside `.git`; the repository must not write that user setting
- Cursor uses native `postToolUse` for Agent `Write` context plus `afterTabFileEdit` for Tab `TabWrite` side effects in `.cursor/hooks.json`; the native `afterFileEdit` route is intentionally absent so one Agent write does not run the gate twice
- Cursor payloads are not Claude hook payloads. When Cursor imports `.claude/settings.json`, the Claude bridge recognizes Cursor and returns without work, leaving the native Cursor adapter as the single Agent gate
- `postToolUse` injects `additional_context` into the agent turn; `afterTabFileEdit` is side-effect only and still runs the shared reverse auto-sync when the edited file matches
- Codex handles every matching entry in one `apply_patch` call and runs at most one high-confidence reverse auto-sync for that patch. Explicit Delete entries use path-only evidence; an unreadable Add or Update target is reported as an inspection failure, never reinterpreted as a delete
- for high-confidence reverse-chain source edits on the Zova side, the current edition-specific hook adapter may auto-run its source-confirmed Admin paired build and then `npm run deps:vona`; affected Web or independent-site flavors still require deliberate builds. Treat this as convenience behavior, not as a portable command or proof that every affected flavor was built
- in WorkBuddy, no Cabloy contract-loop hook is installed. Run `npm run contract:gate -- --file <source-path> --format json` for advisory classification and perform the applicable regeneration or sync explicitly
- forward-chain detections remain reminder-only, so backend contract changes still require deliberate regeneration and verification
- consumer-side reverse signals remain reminder-only, so do not assume every reverse-chain case auto-syncs itself

## Goals

1. detect whether the active repository is Cabloy Basic or Cabloy Start
2. classify whether the task truly crosses the backend/frontend contract boundary
3. route the task into one of four modes: forward chain, reverse chain, consumer drift diagnosis, or local dependency drift recovery
4. keep the workflow contract-first instead of hand-patching generated frontend types or services
5. prefer CLI-first regeneration paths on both Vona and Zova sides
6. finish with end-to-end verification guidance that checks both contract production and consumption

## Step 1: Detect repo, edition, and branch

Check the repository root for these marker files:

- `__CABLOY_BASIC__`
- `__CABLOY_START__`

Interpretation:

- only `__CABLOY_BASIC__` present → this is Cabloy Basic
- only `__CABLOY_START__` present → this is Cabloy Start
- both markers present → treat the repository as ambiguous or invalid and stop before making edition-specific assumptions
- neither marker present → inspect the owning package scripts and nearby repository structure, then ask before making an edition-specific assumption

Then classify whether the task is really a contract-loop task.

These five modes are shared across Cabloy Basic and Cabloy Start. Edition detection chooses the operational branch, but does not change the core contract-loop model.

Use this skill in five common entry modes.

### Mode A: forward chain

The user already changed or plans to change backend contract surfaces such as:

- controller request or response shape
- DTO shape
- entity field shape that feeds API-facing contracts
- validation rules
- OpenAPI metadata
- inferred DTO or ORM DTO output that affects API consumers

### Mode B: reverse chain

The user changed or plans to change frontend-owned resources or metadata that backend-side tooling or metadata will later consume, such as:

- routes
- components
- icons
- custom form-field resources
- custom table-cell resources
- generated frontend metadata that backend `ZovaRender.*(...)` references depend on

### Mode C: consumer drift diagnosis

The user reports symptoms on the frontend side such as:

- stale SDK types
- stale schema-driven UI behavior
- API/model consumers no longer matching backend reality
- hand-patched frontend types that seem to drift from backend truth

In this mode, first diagnose whether the visible stale behavior comes from skipped regeneration, a wrong source-of-truth edit, or a stale generated consumer.

### Mode D: local dependency drift recovery

Use this mode when generated artifacts already contain the expected keys, types, or resources, but installed local file dependencies still behave stale after the normal sync flow.

### Mode E: independent SSR flavor and site

Use this mode when the request adds a deployable Zova SSR surface that Vona must dispatch separately. This is more than a page or route inside an existing site.

Before proposing implementation, inspect the active repository rather than inferring names from Admin or Web:

1. edition marker and root `package.json` wrappers;
2. `zova/package.json` or its durable source for matching `dev:ssr:*`, `build:ssr:*`, and `build:rest:*` scripts;
3. flavor env/config and its `SITE_ID`, mount path, SSR profile, and artifact-copy targets;
4. a Vona `@SsrSite(...)` baseline and the owning site-module asset path;
5. the expected SSR release directory and flavor-specific `zova-rest-*` package.

The independent identity tuple—flavor, site ID, public path, bundle path, REST package, Vona site module, and root paired-build wrapper—must be selected together. The root wrapper must build both SSR and REST output before `npm run deps:vona`; `build:rest:*` alone is not enough. Default Basic or Start Admin/Web wrappers are validated specimens, not a command template for a differently named site.

In both Cabloy Basic and Cabloy Start, author nested scripts in `zova/package.original.json` and synchronize the working manifest's scripts without replacing its generated dependencies. Route all ordinary application-build entries through the shared isolated coordinator and retain `npm run build:zova:isolated -- <site-flavor>` for compatibility and explicit flavor selection. Keep each SSR/REST pair or batch in one runner invocation, because separate invocations publish separately; do not add build-time `prerun`, installation or shared metadata generation. A business suite does not itself require a new flavor, and a new flavor does not automatically belong in `build:zova:all`. Resolve the active repository's concrete script mappings, flavor names, default aggregate membership and output paths rather than copying another edition's values.

Read [Independent SSR Site and Flavor Setup](../../../repo-docs/fullstack/ssr-site-and-flavor-setup.md) for the canonical setup and evidence procedure.

If the task is only backend scaffolding or only frontend scaffolding, the more specialized scaffold skills may be the better primary choice.

## Step 2: Start from the contract source of truth

Inspect these surfaces before proposing workflow:

- the repository or workspace `package.json` that owns the scripts
- backend contract-defining code in Vona
- `npm run zova`
- frontend generation or consumption path in Zova
- relevant docs in `repo-docs/fullstack/`, `repo-docs/backend/`, and `repo-docs/frontend/`

For deeper reference material, read:

- `references/contract-loop-map.md`
- `references/verification-checklist.md`
- `references/resource-custom-state-pattern.md`
- `../../../repo-docs/fullstack/admin-resource-and-web-self-service.md`

## Step 3: Identify the contract source of truth deliberately

In Cabloy, the backend is often the source of truth for the contract. Treat that as the default unless the codebase clearly shows a frontend-owned artifact that the reverse chain should hand back into backend consumers.

### If this is the forward chain

Start with the backend side and update the contract deliberately.

Typical backend layers to inspect or change include:

- controller action signatures and annotations
- DTO classes
- entity field metadata
- validation rules and `v` helpers
- inferred DTO generation paths
- OpenAPI configuration or metadata annotations

The key rule is:

- do **not** patch frontend consumers first if the backend contract is the real source of truth

### If this is the reverse chain

Start with the frontend-owned resource or metadata that backend consumers later depend on.

Typical frontend layers to inspect or change include:

- routes
- components
- icons
- custom form-field resources
- custom table-cell resources
- generated metadata that backend `ZovaRender.*(...)` references depend on

The key rule is:

- do **not** treat this as frontend-only cleanup if backend consumers depend on the generated handoff

### If this is consumer drift diagnosis

Do not assume the visible stale behavior identifies the wrong layer automatically.

Instead:

1. inspect what artifact looks stale
2. identify whether that artifact is generated, schema-driven, or hand-authored
3. inspect the source layer that should feed it
4. only then decide whether the fix is regeneration, source correction, consumer alignment, or a genuine bug

### If this is local dependency drift recovery

Only enter this branch after the source layer and generated handoff are already known to be correct.

## Step 4: Verify backend contract output before touching frontend consumers

Before regenerating frontend artifacts, confirm the backend-side contract is actually correct.

That may include:

- reviewing controller return contracts
- confirming DTO and validation alignment
- checking Swagger/OpenAPI output
- confirming that the changed endpoint or schema now reflects the intended contract
- for AI-driven local OpenAPI generation, using the managed isolated service by default as described in Path A below; do not make a separately running development service a prerequisite

If the backend contract output is wrong, frontend regeneration will only spread the mistake.

## Step 5: Choose the right frontend regeneration path

Once the backend contract is correct, decide how the frontend should consume it.

### Path A: OpenAPI / SDK regeneration

Use this when the frontend consumes generated API contracts.

For AI development, **default to managed isolated generation**, even when a development Swagger service is currently reachable. An independently managed development service may stop at any time; owning the service lifecycle keeps the generation task continuous and its contract source consistent.

1. Both Cabloy Basic and Cabloy Start support managed isolated generation through the same root command:

   ```bash
   npm run contract:generate:isolated -- <module-name>
   ```

   Detect the active edition and version for edition-specific paths and follow-up builds, not to choose a different SDK generation default. If the active repository lacks the documented entrypoint, inspect its manifest and source resolver and use only a source-confirmed alternative.

2. Initialize module configuration with `npm run zova :openapi:config <module-name>` when needed. Keep module ownership constrained with `operations.match` unless the module intentionally owns a broad API surface; the isolated command reuses the existing generator and ownership checks.
3. Confirm the effective source uses the isolated service. The command supplies a child-scoped `OPENAPI_SOURCE_URL` to the project default source resolver; explicit module sources or project `modules` overrides retain their precedence. Inspect the project resolver and align conflicting sources deliberately before claiming isolated generation. Do not edit `.env` files or SDK runtime API targets to inject the temporary port.
4. Coordinate shared output writes. The service and claim-backed test resources are isolated, but generated SDK/schema/metadata files remain shared workspace output: serialize generation and do not assume automatic rollback. Successful runs clean their owned resources after shutdown; failures retain evidence and must remain visible, not trigger a silent fallback to development Swagger.

Use `npm run zova :openapi:generate <module-name>` only as a deliberate exception, such as an explicit user request or a contract source that must come from a specific external or development environment. Record the reason and verify the configured source and its availability; current reachability alone is not a reason to override the AI default. If isolated support is absent, report that limitation and establish an explicit alternative rather than silently relying on a development service.

See [OpenAPI SDK Guide](../../../repo-docs/frontend/openapi-sdk-guide.md) for source precedence and configuration compatibility, and [Contract Loop Playbook](../../../repo-docs/fullstack/contract-loop-playbook.md#forward-chain-playbook) for the full forward-chain workflow.

### Path B: REST/type generation by flavor

Use the edition-specific Zova REST/type build path when the workflow depends on the built flavor outputs.

Typical examples in Cabloy Basic include:

- `cd zova && npm run build:rest:cabloyBasicAdmin`
- `cd zova && npm run build:rest:cabloyBasicWeb`

Source-confirmed reverse-sync rule:

- if Vona consumes newly added or changed Zova render/action/metadata, do **not** stop at a REST-only `build:rest:*` command
- use the affected ordinary `build:zova*` wrapper when convenient or the universal paired command `npm run build:zova:isolated -- <affected-flavor> [<affected-flavor> ...]`, then run `npm run deps:vona`. Include every affected flavor and resolve site identity and output paths from the active manifests; do not infer default Admin/Web names for an independent site
- when the active repository uses the shared isolated coordinator, it consumes live prepared `zova/` source/dependencies with private generated roots, not a source/dependency snapshot. Application builds do not run `prerun`, install dependencies, or generate shared metadata: run `npm run deps:zova` explicitly when needed, then keep source, dependencies, and metadata stable throughout compilation
- support only one application-build invocation per checkout and coordinate shared preparation/publication. Isolation is neither an arbitrary-hook sandbox nor live Vona integrated SSR hot deployment; see [Frontend build isolation](../../../repo-docs/reference/repo-scripts.md#frontend-build-isolation) for owned roots, process ownership, and Windows requirements
- keep individual nested SSR-only and REST-only scripts within those boundaries, SPA scripts SPA-only, and paired batches paired in one coordinator invocation when that coordinator exists. Resolve CLI/coordinator mappings from the active manifest. Dev/typecheck preparation and module/library builds are unchanged
- treat this as a JS-bundle-plus-rest-output handoff, not a rest-types-only refresh
- the current repo safeguard may auto-run those two commands for high-confidence Zova reverse-source edits, but only as a convenience layer on top of the contract-loop model
- if the change was consumer-side, low-confidence, cross-edition, happened outside a supported platform hook path, or used an untrusted/discovery-disabled hook, run the reverse sync flow deliberately yourself
- prefer visible proof under `zova/src/**/.metadata/**` when it is available; if the effective handoff only appears in `.zova-rest`, treat the safeguard as conservative reminder/auto-sync assistance rather than strict proof

For Cabloy Start, verify the exact Start-specific flavor names, paths, SSR site baselines, project assets, and source-confirmed root wrappers in the active Start repository. If the work affects an independent SSR site, follow Mode E: build that site’s paired wrapper rather than assuming an Admin/Web command covers it.

### Schema-driven UI decision branch

When the regenerated contract feeds a form or another metadata-driven UI, decide the ownership path before adding frontend field definitions:

1. Put reusable field meaning, validation, titles, ordering, and renderer metadata on the backend entity or inferred contract when those semantics are shared; put operation-specific projection or composition in the DTO.
2. Identify the frontend consumer surface:
   - generated `$api` for executing an operation;
   - generated `$apiSchema` for a named schema facade;
   - `$sdk` or `ModelResource` for dynamic schema/resource access;
   - a direct page form for a local, non-resource workflow.
3. Prefer automatic `ZForm` rendering when the resolved schema already carries the field metadata. A `ZForm` with `schema` and no default body slot iterates schema properties automatically; use `slotFooter` or other structural slots for page-specific actions without replacing the automatic body. A default body slot is an intentional manual/mixed-composition boundary and must render the required fields deliberately.
4. Treat localized schemas as locale-scoped runtime state. Do not retain a `createApiSchemas(...)` facade, its `requestBody`, or an `omit`/`pick`/other transformed snapshot across a locale change. Reacquire the current schema through a getter, `$computed`, or the owning `ModelResource`; perform page-specific schema transformations inside that reactive derivation and ensure the current facade's SDK query is ready. `staleTime: Infinity` is cache behavior within a selected runtime, not cross-locale schema validity.
5. Keep reusable query, cache, mutation, invalidation, and resource state in `ModelResource` or a model. A page-specific action may call generated `$api` directly when it has no shared state or cache ownership; do not add an infrequently used operation to a shared model only for API indirection.
6. If the page needs a custom renderer, layout, or behavior, determine whether that resource is frontend-owned and referenced by backend metadata. If so, follow the reverse-chain flavor build and `deps:vona` handoff rather than treating the change as frontend-only.

Read the [API Schema Guide](../../../repo-docs/frontend/api-schema-guide.md), [Form Guide](../../../repo-docs/frontend/form-guide.md), [A-OpenAPI Under the Hood](../../../repo-docs/frontend/a-openapi-under-the-hood.md), and [Model Resource Owner Pattern](../../../repo-docs/frontend/model-resource-owner-pattern.md) for the ownership and runtime details. Use `references/contract-loop-map.md` and `references/verification-checklist.md` for the contract-loop proof steps.

### Path C: Downstream frontend alignment

After generation, inspect whether the frontend still needs follow-up in:

- API services
- model-managed remote state
- schema-driven UI
- page or component assumptions

Keep frontend follow-up thin:

- use thin semantic model facades over generated consumers instead of re-declaring the contract
- if a custom endpoint still belongs to an existing Admin Resource state boundary, prefer one resource-state owner instead of letting a module-local model create a second cache tree

For one persisted domain with both Admin Resource and Web self-service consumers, choose the state boundary deliberately after backend contract truth and regeneration are established:

- **Admin/custom-resource branch:** the endpoint remains part of the Admin Resource authority, projection, and generic page state, so reuse `rest-resource.model.resource` through a thin semantic facade.
- **Separate Web self-service branch:** the consumer has different authority, server-derived owner scope, DTO projection, operation names, UX, or SSR behavior, so expose explicit self-service operations and use a dedicated Web model and purpose-built pages.

Share domain persistence and lifecycle logic, not necessarily HTTP projections or frontend state ownership. Read `../../../repo-docs/fullstack/admin-resource-and-web-self-service.md` for the complete architecture. Reuse the resource-owned custom state pattern in `references/resource-custom-state-pattern.md` for the Admin/custom-resource branch.

## Step 6: Keep edition-aware differences explicit

The collaboration model is shared across Basic and Start, but the operational details may differ.

Especially verify:

- active repo marker
- affected frontend flavor
- whether the change affects a default Admin/Web site, an independent site, or more than one site
- source-confirmed root wrapper for every affected flavor
- whether the generated output path is edition-specific

Do not silently reuse Basic-specific examples in Start workflows or treat default Admin/Web commands as an independent-site template.

## Step 7: End-to-end verification

A fullstack contract loop is not done until both sides are checked.

### Backend-side verification

Typical checks may include:

- controller-level tests
- OpenAPI inspection
- `npm run test`
- `npm run tsc`
- `npm run build:vona` when backend build verification is needed, after any required frontend build and dependency synchronization

### Frontend-side verification

Typical checks may include:

- SDK or metadata regeneration success
- `npm run tsc:zova`
- in Basic AI workflows, `npm run build:zova:isolated -- <affected-flavor> [<affected-flavor> ...]`; in Start, the source-confirmed build commands from the active repository
- flavor-specific or route-specific checks
- schema-driven consumer alignment

## Step 8: Response pattern

When helpful, structure the response around these points:

1. detected edition
2. why this is a contract-loop task
3. backend source-of-truth layer to change first
4. frontend regeneration path to run second
5. edition-specific operational notes
6. end-to-end verification steps

Keep the response practical. The value of this skill is to prevent contract drift between Vona and Zova by guiding the user through the right backend-first, regeneration-second, verification-third workflow.
