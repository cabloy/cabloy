---
name: cabloy-frontend-scaffold
description: Use this skill whenever the user wants the Zova frontend path in this Cabloy repo: create or extend pages, components, api or model beans, route/query/params work, metadata refresh, SSR-sensitive frontend work, or component props, v-model, and generic refactors. Trigger for questions about which npm run zova create or refactor command to use and what frontend follow-up is required after generation, especially when the user wants the Zova way instead of generic Vue advice. Prefer it for frontend-first requests, even if backend context exists in the story. Do not use it for pure Vona scaffolding or backend/frontend contract-sync diagnosis.
---

# Cabloy Frontend Scaffold

Use this skill when the user wants to add or extend a Zova frontend feature thread.

## Goals

1. detect whether the active repository is Cabloy Basic or Cabloy Start
2. stay frontend-first unless the request clearly becomes a broader fullstack contract or backend workflow
3. prefer Zova CLI generation and refactor tools over manual scaffolding
4. always perform a frontend follow-up review so route metadata, API/model integration, SSR behavior, style/theme/icon implications, and metadata regeneration are not forgotten
5. add a backend-contract reminder only when the frontend change clearly depends on backend OpenAPI or DTO contract changes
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

- **frontend-only** if the task is about Zova pages, components, API services, models, routing, params/query, metadata, icons, styles, or SSR behavior
- **fullstack** only if the task clearly requires backend contract changes, SDK regeneration, or broader cross-stack contract work

Default to frontend-first. Only escalate mentally to a broader fullstack workflow when the frontend task obviously crosses the contract boundary.

### Decide a form layout or ask

When the task changes a schema-driven form, inspect the generated baseline, operation-specific DTO/schema, nearby Cabloy forms, the active edition and UI adapter, field relationships, and the user's stated workflow before choosing a layout.

Proceed autonomously when that evidence establishes the form purpose and field relationships. Choose the smallest fitting structure: no explicit layout for a short conventional form, flow for compact filters, Grid for responsive related fields, a group for one meaningful business boundary, or tabs for genuinely independent domains or workflows. State the consequential business assumptions with the implementation.

Ask one focused business question only when the layout would encode an unresolved semantic or authority decision: whether areas are independent or one workflow, which audience or task has priority, whether a form is a compact filter or a full entry workflow, or whether staged responsibilities are intended. Do not ask merely because several visual arrangements are technically valid.

If the user is still deciding a new business-domain boundary or suite/module naming, use the root `cabloy-domain-planning` skill before scaffolding.

If the task is really a broad cross-stack workflow, consider whether the root `cabloy-workflow` skill is the better primary router.

## Step 2: Start from Zova CLI and repo entrypoints

Inspect these surfaces before proposing implementation:

- the repository or workspace `package.json` that owns the scripts
- `npm run zova`
- Zova command families such as `create:*`, `init:*`, `refactor:*`, `tools:*`, `openapi:*`, and `bin:*`
- `repo-docs/frontend/` for the relevant frontend thread

For deeper reference material, read:

- `references/frontend-thread-map.md`
- `references/follow-up-checklist.md`

## Step 3: Choose the correct frontend scaffolding path

### Path A: create a new frontend structural piece

Use `create:*` when the user needs a new structural piece such as:

- page
- component
- api
- model
- module
- mock
- bean

Typical examples:

- `npm run zova :create:page ...`
- `npm run zova :create:component ...`
- `npm run zova :create:bean api ...`
- `npm run zova :create:bean model ...`

When adding a Zova application component or migrating a hand-written Vue component to Zova, start with `:create:component`, use `:refactor:componentProps` if it takes props, and use the generated `Z*` wrapper at call sites. Do not substitute a hand-written `defineComponent()` wrapper. See the [Component Guide](../../../repo-docs/frontend/component-guide.md#practical-implications-for-component-implementation) for the Vue interop boundary.

### Path B: add framework capabilities to an existing page or component

Use `refactor:*` when the user is extending an existing Zova structure rather than creating a new one.

Typical examples:

- `npm run zova :refactor:pageQuery ...`
- `npm run zova :refactor:pageParams ...`
- `npm run zova :refactor:componentProps ...`
- `npm run zova :refactor:componentModel ...`
- `npm run zova :refactor:componentGeneric ...`

Choose this path when the user already has a page or component and wants to add framework-native structure to it.

### Path C: refresh metadata or generated contract output

Use `tools:*` or `openapi:*` when the task is about generation rather than hand-authored frontend code.

Typical examples:

- `npm run zova :tools:metadata ...`
- `npm run zova :openapi:config ...`
- `npm run zova :openapi:generate ...`

### Independent flavor or SSR Site

Do not create a new flavor merely because a new business suite is being scaffolded. When a distinct deployment or configuration boundary actually requires an independent SSR Site/flavor, use `cabloy-contract-loop` Mode E and [Independent SSR Site and Flavor Setup](../../../repo-docs/fullstack/ssr-site-and-flavor-setup.md). In both Basic and Start, new application build scripts must reuse the active repository's isolation coordinator, not direct Quasar builds; keep ordinary page/module scaffolding on the paths above.

## Step 4: Inspect the generated or transformed frontend thread

After generation or refactor, inspect what the CLI created and keep it as the baseline.

Typical frontend thread pieces may include:

- page or component controller
- wrapper component
- route record implications
- API service or model bean
- query/params schema additions
- generated metadata-dependent artifacts

Do not throw away the generated structure and rewrite it from scratch unless the generator clearly does not match the task.

### Relative import suffix follow-up

In Zova application TypeScript/TSX source, authored or generated, relative imports
and exports name the actual source file:

- a `.ts` target uses `.ts`
- a `.tsx` target uses `.tsx`

Apply this to ordinary and type-only imports, relative re-exports, module tests,
frontend entry/config source, and generated application metadata. Application
modules include `zova/src/module/**`, `zova/src/module-vendor/**`,
`zova/src/suite/**/modules/**`, and `zova/src/suite-vendor/**/modules/**`.
Keep generated `.ts`/`.tsx` specifiers as the baseline after CLI generation or
metadata refresh; manual follow-up imports must use the same source suffix.
If generation produces an emitted suffix for a TypeScript target, correct the
owning template or generator and regenerate, rather than hand-patching its output.

Preserve the existing `.ts`/`.tsx` imports in `zova/packages-utils/**` and
`zova/packages-zova/**`. Leave bare package names, asset imports, real JavaScript
targets, compiled runtime loaders, and package exports unchanged. Do not normalize
Vona, dependencies, or build artifacts. Never use a repository-wide suffix
replacement: inspect only the affected application source and its generation path.

## Step 5: Apply frontend follow-up logic deliberately

Frontend scaffolding is rarely complete after generation alone. Treat this follow-up review as mandatory.

### Route and metadata follow-up

Before finalizing every new or changed route, resolve the effective route defaults rather than relying on an unexamined omission:

- **layout** — omitted `meta.layout` inherits the logical default layout;
- **authentication** — omitted `requiresAuth` remains protected by the current guard, and only `requiresAuth: false` opts out;
- **SSR profile** — omitted `meta.ssrProfile` inherits the active flavor's `SSR_PROFILE`, while route metadata overrides it.

For Zova page routes, also apply these authoring defaults:

- routes with dynamic params require `route.name`; static routes should omit `route.name` unless a documented named-route requirement exists;
- ordinary business routes without `locale` params should omit app-config aliases unless a documented system, compatibility, or user-facing URL exception requires one;
- choose `ssrProfile` from the route's rendering contract: Web remains `public` by default, while `session` is explicit for cookie-backed state, protected admission, personalized first paint, or private SSR data; a missing `locale` parameter alone does not determine the profile; anonymous admission remains an explicit `requiresAuth: false` decision.
- for Web pages presenting business content to anonymous visitors, default to route locale. Set `meta.locale: true` on the owning route and configure the Web flavor's locale-aware alias for the intended public URL; record a product-contract reason for a locale-neutral exception. Verify URL-to-language behavior and SSR/hydration consistency, without requiring CDN enablement or cache-hit evidence.

Verify the active edition and flavor before applying concrete SSR defaults, and do not add all three fields redundantly when intentional inheritance is the desired behavior.

Check whether the feature needs:

- page route review
- when building Admin pages over persisted records, check the approved Resource/action design first. Use generic `presetResource` pages and the `ModelResource` owner for conventional list/view needs. For record-specific approval/rejection, default to a Resource row action that opens a form/dialog and invokes a dedicated authorized Action through that same owner. Add a separate review page/workbench only when the user or approved product requirement explicitly names it, and keep the Resource surface.
- params/query schema alignment
- for numeric Zova page params and query fields, use `z.number()` and rely on the Cabloy/Zova route/query parse adapter; do not generalize this behavior to standalone Zod parsing or add manual coercion without a separate input-boundary requirement
- effective layout, authentication, and SSR-profile default resolution
- static-name and ordinary-alias exception review
- route-locale and locale-aware Web alias review for anonymous business pages
- alias or guard review
- metadata regeneration

### Data and contract follow-up

Check whether the feature needs:

- API service updates
- model-managed remote state
- SSR init-data updates
- OpenAPI SDK regeneration
- schema-driven UI or `$apiSchema` review
- SSR rendering-contract review: resolve the effective profile and server-side Passport/admission first; private data alone does not require client-only loading. For authorized `session` SSR, prepare intended first-paint data through the model-owned query and server-capable readiness path, with safe query-state transfer and equivalent hydration. Only state intentionally omitted from SSR needs a neutral shell and an explicit post-hydration, admission, mounted, or interaction boundary; read [SSR Init Data](../../../repo-docs/frontend/ssr-init-data.md#hydration-equivalent-initial-render)
- distinguish `$useStateData(...)` query ownership from readiness waits: `disableSuspenseOnInit` only skips its init-time suspense kick and does not prevent query creation or fetches; await readiness at the boundary that needs it, including server-capable initialization for SSR-required data, and choose `$QueryEnsureLoaded(...)` or freshness helpers according to that boundary's requirement
- verify that render-driving UI reads model/query-owned reactive state (`query.data` or a model-derived surface); keep awaited `refetch()` results local to one-shot interaction/orchestration and never as a parallel ongoing controller/render state copy
- refetch error-boundary ownership: when an interaction boundary such as `ZButton onPerform` should own generic query-refetch failure, return or await `query.refetch({ throwOnError: true })`; when local/domain-specific UI owns recovery, retain `result.error`, `query.error`, or a local catch instead; `bypassPersister` controls per-fetch persistence only and can be combined with either deliberate error route
- reverse fullstack handoff when newly added frontend resources will later be consumed by backend metadata or backend tooling

If the frontend change introduces resources such as a custom form-field renderer, table-cell renderer, or other generated metadata that backend `ZovaRender.field(...)` / `ZovaRender.cell(...)` will consume, do not treat the task as frontend-only cleanup.

In that case, surface this operational sequence:

1. refresh metadata when needed
2. build the affected flavor output
3. run `deps:vona`
4. if backend-side shared types still look stale, escalate to the contract-loop recovery path instead of continuing source-level debugging

### Component and interaction follow-up

For a Cabloy-managed business image, match the generated field metadata to the active edition's registered image form-field and table-cell keys. Use the resolved image relation for the editable preview, readonly view, and list thumbnail. See [Fullstack Image Workflow](../../../repo-docs/fullstack/image-workflow.md#add-a-business-image-field).

For both Cabloy Basic and Cabloy Start, prefer `ZButton` for button actions when creating or modifying an interaction, including existing menu actions. Do not reconstruct its action lifecycle with native elements by default. Keep navigation as links; use native buttons or lower-level behaviors only for a defined interaction need, and preserve form-wide or shared lifecycle ownership. Resolve the component import and styling from the active edition.

Check whether the feature needs:

- props contract review
- `v-model` review
- generic component conversion
- style/theme/icon updates
- wrapper usage review
- async interaction ownership: for a button-only action, return or await the complete action through `ZButton onPerform`; when the button owns mutation-error feedback, use `mutateAsync()` rather than `mutate()`, which consumes the rejection; choose one error presentation owner rather than combining its generic alert with local query/error UI, and do not mirror the same lifecycle with button-local `loading` / `disabled` state; retain explicit state only for independently initiated or broader shared work
- business row actions that require additional input: prefer a compact trigger and a focused dialog unless deliberate inline editing is intended; follow the [TableCell dialog pattern](../../../repo-docs/frontend/table-cell-cookbook.md#collect-input-for-a-business-row-action-in-a-dialog) for schema-backed forms where suitable, existing mutation ownership, success-only closure, failure input retention, and dialog-scoped E2E verification
- async-loading or controllerRef implications

### Verification

Check whether the feature needs:

- typecheck
- build
- metadata regeneration verification
- scoped relative-import verification: check that affected authored and regenerated application source uses the actual `.ts`/`.tsx` target suffix, not stale `.js`/`.jsx` or extensionless TypeScript paths; preserve bare packages, assets, real JavaScript targets, compiled runtime loaders, and package exports
- SSR or route-path verification
- hydration-time initial-render equivalence when SSR, private state, browser-only state, or async model state changes
- edition-specific flavor, SSR site baseline, and project-asset verification
- interaction failure-path verification when `ZButton onPerform` owns a query or mutation action: a failed refetch or mutation reaches exactly the intended `onError`, generic alert, or local error UI, and button loading resets

### SSR theme review reminder

If the frontend change is SSR theme-sensitive, apply this short review before finishing:

- detect the active edition marker and UI library before assuming SSR theme behavior
- do not assume Cabloy Basic and Cabloy Start use the same adapter-level SSR theme handoff
- in Web SSR without cookie-backed theme resolution, do not treat server reads of `$theme.dark`, `$theme.darkMode`, or `$token` as final browser truth
- keep theme-finalization logic inside the active theme handler or client boot path instead of duplicating it in page or component code
- verify both server handoff and client hydration behavior for the active adapter

### Optional backend-contract reminder

Stay frontend-first, but if the frontend task clearly depends on backend contract output, add a reminder such as:

- backend OpenAPI output may need refresh or inspection
- backend DTO/controller response shape may be the real source of truth
- frontend SDK or schema-driven layers should be regenerated from contract output rather than hand-patched
- newly added frontend resources that backend metadata will consume may require a reverse handoff through the relevant Zova build first and then `npm run deps:vona`

Do not turn the skill into a backend workflow. Only surface the reminder when the contract boundary is clearly involved.

## Step 6: Use docs to avoid missing layers

Use the docs to decide what the generated frontend thread still needs.

Especially relevant pages include:

- `repo-docs/frontend/page-guide.md`
- `repo-docs/frontend/page-query-guide.md`
- `repo-docs/frontend/page-params-guide.md`
- `repo-docs/frontend/page-route-guide.md`
- `repo-docs/frontend/route-alias-guide.md`
- `repo-docs/frontend/navigation-guards-guide.md`
- `repo-docs/frontend/component-guide.md`
- `repo-docs/frontend/behavior-guide.md` for `ZButton` / Behavior action loading and error-boundary ownership
- `repo-docs/frontend/form-layout-guide.md` for schema-driven field placement, Grid/flow selection, groups, tabs, or embedded filter actions
- `repo-docs/frontend/component-props-guide.md`
- `repo-docs/frontend/component-v-model-guide.md`
- `repo-docs/frontend/generic-component-guide.md`
- `repo-docs/frontend/api-guide.md`
- `repo-docs/frontend/model-architecture.md`
- `repo-docs/frontend/model-state-guide.md`
- `repo-docs/fullstack/admin-resource-and-web-self-service.md` for Resource row actions versus separate Admin workbenches
- `repo-docs/fullstack/backend-metadata-to-frontend-table-actions.md` for backend row metadata and frontend table-cell actions
- `repo-docs/frontend/openapi-sdk-guide.md`
- `repo-docs/frontend/api-schema-guide.md`
- `repo-docs/frontend/sdk-guide.md`
- `repo-docs/frontend/ssr-overview.md`
- `repo-docs/frontend/ssr-init-data.md`
- `repo-docs/frontend/ssr-client-only.md`
- `repo-docs/frontend/ssr-seo-meta.md`
- `repo-docs/frontend/ssr-env.md`
- `repo-docs/frontend/css-in-js-guide.md`
- `repo-docs/frontend/theme-guide.md`
- `repo-docs/frontend/icon-engine-guide.md`

## Step 7: Verification guidance

Always end with a verification path that matches the scope of the frontend change.

For ordinary frontend changes, prefer a few critical user flows through the existing E2E infrastructure, selected by affected behavior with spec names, tags, or `--grep`. Reuse existing scenarios or extend them narrowly; do not require exhaustive isolated-test matrices, extensive fake dependencies, or custom source-evaluation loaders before delivery. When an actual problem is fixed, add focused regression coverage. Targeted unit or framework tests remain useful when they efficiently prove the behavior being changed; this is not a ban on existing tests or managed test-resource isolation.

Business E2E should primarily assert user actions, visible business outcomes, and persistence after save/reload. Do not turn architecture guidance into default browser assertions about Controller/IoC object identity, model instances, or Query/cache internals. Assert those internals only for an explicit architecture/framework acceptance contract or a focused regression, preferably at the smallest suitable unit, framework, or integration layer. This does not remove architecture requirements or server-side safety checks.

When verification fails, distinguish test preparation/observation failures from target business failures before assigning cause. Any added diagnostic or repeated attempt should name a concrete hypothesis, the smallest distinguishing check, and expected new information; do not keep repairing an internal probe without a business-contract basis. Keep conclusions within observed evidence and preserve business/safety assertions and operation approvals. See [Attribute failures and keep diagnostics focused](../../../repo-docs/frontend/scripts.md#attribute-failures-and-keep-diagnostics-focused).

Keep relevant format, lint, and type checks lightweight and scope-dependent. Prepare only the affected flavor's required artifacts for runtime verification. Preserve applicable route, SSR/hydration, authentication, authorization, contract, and acceptance checks; frontend E2E does not replace server-side enforcement. If runtime verification is unavailable or not authorized, report the gap rather than building a substitute harness. See [Frontend Scripts](../../../repo-docs/frontend/scripts.md) for edition-aware preparation and filtered E2E commands.

Shared checks, when applicable, include:

- `npm run tsc`
- `npm run build:zova`

If the task is inside `zova/` rather than the monorepo root wrapper path, use the smallest correct `zova/` script surface for the affected flavor or generation path.

Narrower checks may include:

- metadata refresh verification
- page route verification
- component wrapper or `v-model` behavior verification
- SSR or flavor-specific build verification
- edition-specific frontend script verification

## Response pattern

When helpful, structure the response around these points:

1. detected edition
2. frontend-first or clearly fullstack-sensitive classification
3. recommended Zova CLI path
4. form-layout decision, consequential business assumptions, and any user-confirmed boundary when the task is layout-sensitive
5. required frontend follow-up layers to check
6. optional backend-contract reminder if applicable
7. verification steps

Keep the response practical. The value of this skill is turning Cabloy frontend requests into the right generation + refactor + verification workflow, not writing more prose than necessary.
