# Consumer alignment

After regeneration, inspect only affected API services, model-managed state, schema-driven forms and page/component assumptions.

## Schema-driven UI

1. Shared field meaning, validation, titles, ordering and renderer metadata belong to the backend entity or inferred contract; operation-specific projection/composition belongs to the DTO.
2. Choose generated `$api` for operation execution, `$apiSchema` for named schema access, `$sdk` or `ModelResource` for dynamic schema/resource access, or a direct page form for a local non-resource workflow.
3. Prefer automatic `ZForm` rendering when the resolved schema carries the metadata. With `schema` and no default body slot, it iterates properties automatically. Use `slotFooter` or other structural slots for actions; a default body slot deliberately replaces automatic rendering and must render required fields.
4. Localized schemas are locale-scoped runtime state. Do not retain `createApiSchemas(...)`, its `requestBody` or an `omit`/`pick` snapshot across locale changes. Reacquire through a getter, `$computed` or the owning `ModelResource`, transform inside the reactive derivation, and ensure the current SDK query is ready. `staleTime: Infinity` is not cross-locale validity.
5. Keep reusable query, mutation, invalidation and resource state in a model or `ModelResource`. A page-specific action can call generated `$api` directly when it has no shared state/cache ownership. Do not add model indirection solely for an infrequently used operation.
6. For frontend-owned custom renderers referenced by backend metadata, follow [reverse handoff](reverse-handoff.md).

See [API Schema Guide](../../../../repo-docs/frontend/api-schema-guide.md), [Form Guide](../../../../repo-docs/frontend/form-guide.md), [A-OpenAPI Under the Hood](../../../../repo-docs/frontend/a-openapi-under-the-hood.md) and [Model Resource Owner Pattern](../../../../repo-docs/frontend/model-resource-owner-pattern.md).

## Resource ownership

Use thin semantic facades, not duplicate contracts or cache trees. When one persisted domain serves Admin and Web, share persistence/lifecycle logic but split HTTP projections and frontend ownership if authority or experience differs:

- Admin/custom-resource: reuse `rest-resource.model.resource` through a thin facade for operations within the same authority, projection and generic page state. See [custom resource state](resource-custom-state-pattern.md).
- Distinct Web self-service: dedicated operations, server-derived owner scope, deliberate DTO projection, model and purpose-built pages for genuinely distinct authority/UX/SSR. Do not create a second Admin cache owner.

Read [Admin Resource and Web Self-Service](../../../../repo-docs/fullstack/admin-resource-and-web-self-service.md) and verify both affected consumers using the applicable checklist section.
