# Contract Loop Map

Use this reference when a task crosses the backend/frontend contract boundary.

This map is symmetric across Cabloy Basic and Cabloy Start. Detect the active edition to choose commands and output paths. Use the four-way drift-diagnosis model for contract synchronization:

- forward chain
- reverse chain
- consumer drift
- local dependency drift

Independent SSR flavor/site work is a separate orchestration mode, not an ordinary reverse-chain page change. Use it when adding a deployable Zova SSR surface that Vona must dispatch separately; discover the complete flavor/site identity tuple before choosing scripts or builds.

## Typical triggers

### Forward chain

Common examples:

- DTO shape changed
- controller request/response changed
- validation changed
- `@Api.field` or OpenAPI metadata changed
- inferred DTO output changed

Likely next step:

- verify backend OpenAPI output
- regenerate the frontend consumer path

### Reverse chain

Common examples:

- backend metadata now references a new frontend table cell or form field
- routes, components, or icons changed and backend-side tooling depends on them
- frontend-generated metadata needs to be consumed back into Vona

Likely next step:

- regenerate frontend metadata or build output
- run the correct flavor build for the active edition
- run `deps:vona`

### Consumer drift

Common examples:

- generated SDK no longer matches visible frontend behavior
- schema-driven UI expects old shape
- model or API service types are stale

Likely next step:

- confirm whether source truth or generated output really changed
- regenerate instead of hand-patching when the generated layer is the stale one

### Local dependency drift

Common examples:

- generated artifacts already contain the expected change
- normal sync already ran
- installed local file consumers still behave stale

Likely next step:

- stop editing source files
- repair install state only after proving the earlier stages are healthy

## Module-local OpenAPI generation boundary

When generating a module-local OpenAPI SDK, do not leave the module config effectively unconstrained if the module should only own a narrow resource surface.

Preferred rule:

- set `operations.match` in `openapi.config.ts` so the module generates only the intended API operations

Reason:

- an unconstrained or overly broad generation pass can pull unrelated APIs into the module
- that expands generated SDK files, metadata exports, and downstream type surfaces far beyond the module’s real ownership boundary
- the result may still compile, but it weakens module boundaries and makes maintenance harder

Representative example:

- a module-level OpenAPI config such as `zova/src/module/demo-student/cli/openapi.config.ts`
- narrow the generated surface with a module-specific matcher such as `operations.match: [/^DemoStudent_*/]`

Treat that module path as an example, not as a durable dependency of the rule. The durable rule is to align `operations.match` with the module’s true API ownership boundary.

Practical check after generation:

- confirm the generated API files only contain the intended resource operations
- confirm the module metadata and exports were not polluted by unrelated APIs

### Dual-audience resource ownership

One persisted domain may deliberately own both conventional Admin Resource operations and explicit Web self-service operations. Include every intended operation in the constrained `operations.match` slice; this remains one forward-chain contract, not competing generated contracts or consumer drift.

After generation, choose the consumer shape by boundary:

| Consumer                                                                                                               | Generated-contract follow-up                                                    |
| ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Admin custom operation with the same authority, projection, and Resource page semantics                                | thin module facade → `rest-resource.model.resource` → schema-driven Resource UI |
| Web self-service operation with different authority, server-derived owner scope, DTO projection, or page/SSR semantics | dedicated Web model → purpose-built self-service pages                          |

The Web model is valid only for the separate self-service state domain. It must not become a parallel owner for Admin `select`/`view`, schemas, permissions, or generic Resource page state. See `../../../../repo-docs/fullstack/admin-resource-and-web-self-service.md` for the complete architecture.

## Forward chain artifact map

1. backend contract source
   - controllers
   - DTOs
   - entities
   - validation rules
   - OpenAPI metadata
2. emitted proof surface
   - Swagger/OpenAPI output
3. generated handoff
   - generated SDK
   - schema-aware helpers
   - flavor-built REST output when needed
4. consumer layers
   - frontend API files
   - thin model facades
   - schema-driven UI
   - row and page actions

## Reverse chain artifact map

1. frontend contract source
   - routes
   - components
   - icons
   - custom table cells
   - custom form-field resources
   - module metadata
2. generated handoff
   - metadata output
   - every affected flavor’s source-confirmed paired SSR/REST build output
3. sync surface
   - complete every affected paired Zova build first
   - run `npm run deps:vona` as the default synchronization step
   - with healthy local dependency state, this is normally sufficient; do not delete `vona/node_modules` routinely
4. consumer layers
   - backend `ZovaRender.*(...)` references
   - backend tooling and type hints
   - SSR or integration paths that depend on refreshed frontend output

## Independent SSR site/flavor handoff map

Use this map when Vona must serve a newly independent Zova SSR site, rather than when a route is added to an existing site.

1. authored site boundary
   - flavor env and optional flavor config
   - site-specific route, layout, admission, locale, and asset choices
   - exact site ID and mounted public path
2. paired frontend artifacts
   - SSR bundle and client assets copied to the owning Vona site module
   - flavor-specific generated REST/type package copied to Vona’s local workspace
   - one source-confirmed root wrapper that produces both outputs
3. Vona consumer registration
   - independently packaged site module
   - `@SsrSite(...)` identity, public path, bundle path, localized title, and diagnostics command
   - typed site/public-path augmentation plus generated page/icon imports from the matching REST package
4. dependency handoff
   - run the selected site wrapper first
   - run `npm run deps:vona` only after both artifacts exist
   - do not treat `build:rest:*` alone as a Vona SSR handoff
5. consumer proof
   - Vona dispatch reaches the intended public path
   - raw HTML is server-rendered and assets resolve
   - browser hydration and route aliases preserve the mounted boundary
   - admission, redirect, and cache behavior match the site contract

Default Admin/Web wrappers are specimens only. Discover the independently named site’s own scripts and generated paths from the active edition before recommending commands.

## Drift diagnosis matrix

### Source wrong

- wrong layer was edited
- emitted or generated output is therefore wrong
- fix the contract source first

### Generated output wrong

- source is correct, but generation did not run or ran on the wrong boundary
- regenerate rather than hand-patch consumers

### Consumer stale

- generated output is correct, but the next consumer layer is still reading old expectations
- inspect the consumer path before changing source again

### Install stale

- generated output is correct
- every affected paired SSR/REST build completed
- normal `npm run deps:vona` synchronization already ran
- an affected running process or type cache has been checked/restarted when needed
- local file dependencies still behave stale
- repair install state only after proving the earlier stages are healthy; use `cd vona && rm -rf node_modules && pnpm install` only as exceptional recovery

## Anti-pattern

Do not patch frontend generated artifacts first when the backend contract is the real source of truth.
