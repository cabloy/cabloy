# Route and state decisions

For route changes resolve the effective defaults: omitted `meta.layout` inherits the logical default, omitted `requiresAuth` remains protected, omitted `meta.ssrProfile` inherits the flavor's `SSR_PROFILE`. Do not author redundant fields where inheritance is deliberate.

Apply the repository policy and [route checklist](follow-up-checklist.md#structural-follow-up) for dynamic route names, static-name exceptions, ordinary aliases, route locale and independent authentication/SSR-profile choices. Dynamic numeric params/query fields use `z.number()` with the Cabloy/Zova parse adapter; do not generalize it to standalone Zod or add manual coercion without a separate input-boundary requirement. Regenerate metadata and verify URL-to-language behavior plus hydration where affected. See [Page Route Guide](../../../../repo-docs/frontend/page-route-guide.md).

For data/SSR changes use the [data checklist](follow-up-checklist.md#data-and-contract-follow-up) and [SSR Init Data](../../../../repo-docs/frontend/ssr-init-data.md#hydration-equivalent-initial-render): distinguish authorized session SSR first-paint data from intentionally deferred state; keep equivalent hydration and model/query ownership. `disableSuspenseOnInit` skips only the initial suspense kick; readiness belongs to the actual interaction or server-capable init boundary. Render from `query.data` or model projections, not an awaited `refetch()` copy.

For refetch error ownership, return or await `query.refetch({ throwOnError: true })` if `ZButton onPerform` owns feedback; for local/domain-specific recovery use `result.error`, `query.error` or local catch instead. `bypassPersister` controls only per-fetch persistence and can be combined with either route. Verify exactly the intended error owner responds and loading resets.

When generated contracts drive forms or data, use the contract-loop consumer alignment branch rather than copying schema metadata. For frontend-owned render resources consumed by Vona use its reverse handoff.
