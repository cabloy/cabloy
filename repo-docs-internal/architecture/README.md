# Architecture Notes

This directory is for long-lived internal technical explanations.

Use it when future contributors need to understand how a subsystem works, what invariants it depends on, and what design boundaries should be preserved during new feature work or refactors.

## Good candidates for this directory

- subsystem architecture overviews
- cross-package execution flow notes
- internal framework patterns
- state, caching, or lifecycle invariants
- technical constraints that should remain stable over time

Representative examples:

- `a-status-module-architecture.md` records the Vona-side `a-status` module boundary, shared-table storage model, module-scoped ownership invariant, `get` / `set` call path, Redlock-protected first-write flow, cache-fresh recheck rule, and refactor safety rules
- `backend-resource-field-workflow.md` records the preferred AI-assisted workflow for adding or refining fields on existing Vona backend resources, including fileVersion decisions, migration safety, shared renderer reuse, locale updates, and verification
- `package-publish-manifest-cleanup-evaluation.md` records why pnpm `publishConfig.exports` cannot directly replace `clean-package` under the current Lerna publishing path and defines the artifact tests and release gates for a possible migration
- `dto-render-field-name-typing.md` records why DTO-local field-name identity helpers are avoided and the framework-level typing boundary required for complete render-layout constraints
- `dto-model-contract-projection-evolution.md` records why stable narrowed model-derived DTO contracts use positive `columns` projection, when bare `$Dto.get(...)` or `$Class.omit(...)` remains appropriate, and why runtime response construction still needs independent verification
- `vona-dto-get-relation-resolution.md` records the eager top-level Model / lazy named relation-target boundary in `$Dto.get(...)`, the autoload-cache preservation rule, and the regression that prevents module registration order from leaking into DTO construction
- `a-image-cloudflare-signed-delivery-architecture.md` records the shared `a-image` signed-delivery model, `image-native` vs `image-cloudflare` boundaries, upload-policy invariants, and contract-loop verification expectations for image provider work
- `a-image-refactor-checklist.md` records the recommended execution order for the next `a-image` cleanup pass, including delivery semantic separation, direct-upload lifecycle completion, provider typing cleanup, and the locked decision that `image-native` stays lazy-only
- `a-image-public-contract-followup-checklist.md` records the still-open follow-up items after the `a-image` public-contract shrink pass, including intentionally deferred areas, second-round contraction candidates, `a-file` alignment questions, and the missing frontend Cloudflare direct-upload completion path
- `resource-public-contract-exposure.md` records the shared rule for deciding which backend resource fields belong in public DTO / View / OpenAPI contracts, including runtime allowlisting and the separation from persistence/versioning work
- `resource-custom-api-state-ownership.md` records the preferred Zova state-ownership pattern for resource-bound custom APIs, including `ModelResource` as the single owner, row-grouped cache keys, thin semantic facade models, and invalidation rules
- `zova-upload-policy-query-cache-investigation.md` records the source-backed conclusions about upload-policy query ownership, `disableSuspenseOnInit: true` vs `staleTime: Infinity`, persisted-state restore behavior, and the contrast with page-entry item-state loading
- `class-placement-a-b1-b2.md` records the durable rule for placing backend base classes in `src/lib`, `src/service`, or the global bean shorthand surface
- `router-tabs-design-boundaries.md` records the design intent, workspace-vs-instance identity split, anchor-item role, layout boundary, cache boundary, and refactor safety rules for the router-tabs workbench mechanism
- `zova-goto-navigation-control-flow-semantics.md` records why Zova `$goto...()` helpers preserve synchronous SSR redirect throws, asynchronous Client router promises, browser/no-op `void` outcomes, and the guard-safe `$getPagePath...()` boundary
- `zova-ssr-payment-return-passport-recovery.md` records the external-provider return continuation, neutral SSR and hydration shell, browser Passport recovery, protected-route admission, and payment-settlement authority boundary
- `a-ssr-module-architecture.md` records the Vona-side `a-ssr` module boundaries, request-resolution flow, handler-loading bridge, render/redirect integration, cache/HMR rules, and diagnostics surface
- `ssr-retrieve-menus-role-aware-cache-evaluation.md` records the SSR structural menu-cache identity, request-local Passport projection, navigation-disclosure boundary, freshness ownership, current test limitations, and gates for any future caller-specific menu cache
- `ssr-vona-zova-boundary-and-call-chain.md` records the fullstack SSR call chain from Vona request resolution into the generated Zova bundle, clarifies the Vona/Zova ownership split, and preserves the hydration handoff boundary
- `embedded-vite-middleware-in-vona.md` records the Vona-owned Embedded SSR development path, Vite resource ownership, response lifecycle guards, warmup coordination and Web/Admin isolation invariants
- `ssr-request-local-profiles.md` records the approved `public` / `session` SSR profile model, request-local state handoff, consumer migration matrix, cache invariant, and staged refactor plan
- `ssr-memory-leak-investigation-guide.md` records the confirmed SSR leak root cause, the formal runtime-core fix, the SSR `ssrRender -> instance.render` fallback bridge used by Zova, and the residual-runtime findings that future memory investigations should reuse
- `ssr-leak-experiment-flags-inventory.md` records the historical `SSR_LEAK_EXPERIMENT_*` surface and confirms that those investigation flags were ultimately removed from active source
- `ssr-leak-experiment-cleanup-checklist.md` records the execution order and verification path used to fully remove the old SSR leak investigation flags from source
- `ssr-route-typing-zova-rest-declaration-visibility.md` records why backend SSR route keys could collapse to `never`, how the generated `zova-rest-*` declaration fix preserves module augmentation visibility, and how the backend consumer path was validated
- `anonymous-token-route-pattern.md` records the invariants for temporary-token anonymous HTTP routes, including the need for `@Passport.public()`, exact sign/verify path matching, and HTTP-level verification of signed URLs
- `vona-cross-model-query-cache-dependencies.md` records Vona source-to-target query-cache dependency direction, transitive propagation, target callback replacement semantics, and the no-duplicate/no-cycle graph safety rules
- `vona-telemetry.md` records the `a-telemetry` module boundary, Vona and OpenTelemetry context ownership, trusted ingress and propagation rules, bounded OTLP export, privacy constraints, and rollout and incident safeguards
- `vona-error-status-evolution.md` records the compatibility path from scalar module errors to explicit `{ code, status }` descriptors, the separation of namespaced business identity from HTTP transport status, final-filter ownership, and the Basic → Start upgrade → Start migration sequence
- `vona-validation-error-message-normalization.md` records the validation failure path from Zod issues or `exceptionFactory(...)` output through object-valued `Error.message`, log-phase JSON normalization, and final error-presentation ordering
- `backend-test-resource-lifecycle.md` records ownership, cleanup order, tenant scope, and durable-seed boundaries for persisted backend test data
- `node-test-isolation-lifecycle.md` records why `node:test` summary reporting and Vona host-application shutdown must remain separate lifecycle boundaries in isolated CLI test runs
- [Cabloy AI Live-Provider Chat Qualification](./cabloy-ai-live-provider-chat-qualification.md) records the opt-in short-request check and the limits of its evidence.
- [Cabloy AI Responses Tool Continuation Investigation](./cabloy-ai-responses-tool-continuation-investigation.md) records the stateless continuation fix, real Chrome and gateway timing evidence, and when to reconsider streaming.

## What should go elsewhere

- major design or refactor decisions with explicit rationale should go in `../decisions/`
- end-user documentation should not go under `repo-docs-internal/`
- temporary implementation scratch notes should not be committed here

## Writing guidance

Prefer documents that answer questions such as:

- how does this subsystem fit into the rest of the monorepo?
- what assumptions does it rely on?
- what would future contributors be likely to break by accident?
- what code paths should be traced first when changing this area?
