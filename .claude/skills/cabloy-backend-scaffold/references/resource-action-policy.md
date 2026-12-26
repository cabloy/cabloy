# Resource action policy

Use this reference for every persisted business object that may be exposed through an Admin Resource, Web self-service flow, MCP, or AI Chat.

## 1. Classify the persistence surface first

Record one classification in the SRS/WBS before scaffolding:

- `standalone-resource`: an independently addressable business record with a Resource boundary;
- `readonly-resource`: an independently browsable record whose lifecycle is owned by business Actions rather than generic CRUD;
- `aggregate-owned-detail`: a nested record owned by a parent aggregate; use `cabloy-master-detail` when applicable;
- `command-only`: a request/command or state transition with no independent CRUD surface;
- `internal-record`: an implementation, security, token, audit, or operational record not intended for ordinary business CRUD.

Use `npm run vona :tools:crud <resource> -- --module=<module>` for `standalone-resource` and `readonly-resource` when a connected CRUD baseline fits. Do not hand-rebuild the generated controller, DTO, model, service, metadata, locale, and test thread. A generator baseline is a starting point, not permission to expose every operation.

## 2. Define the action matrix

For each Resource, record retained, removed, and custom Actions before implementation:

| Surface           | Canonical names                                                                 | Default decision                                                                                       |
| ----------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Admin Resource    | `create`, `select`, `view`, `update`, `delete`, `deleteBulk`                    | Keep only operations the business lifecycle permits                                                    |
| Analysis          | `group`, `aggregate`                                                            | Keep only when the product needs the capability                                                        |
| Public projection | `selectPublic`, `viewPublic`                                                    | Use separate public DTOs and `@Passport.public()` when anonymous access is intended                    |
| Owner projection  | `selectMine`, `viewMine`                                                        | Use authenticated user identity plus server-side owner scope; do not inherit Admin policy mechanically |
| Business command  | business names such as `borrow`, `requestReturn`, `review`, `approve`, `reject` | Use a dedicated Action; do not model a state transition as generic `update`                            |

If a generated Action is not part of the approved matrix, remove its route, DTO/service surface, MCP metadata, locale entries, and affected frontend references together. For a read-only history Resource, retain authorized `select`/`view` even when create/update/delete are removed.

Use `selectMine` rather than an unqualified `mine` for collection reads. URL segments may remain `/mine` when that is the established user-facing route. Keep `viewMine` for an owner-scoped detail read.

## 3. Authorization defaults

Cabloy Basic and Cabloy Start application RBAC policy both allow the `systemAdmin` role by default. Therefore:

- ordinary business Resource Actions use `@Passport.rbac()`;
- Admin CRUD, cross-user reads, and business review Actions do not use `@Passport.systemAdmin()` merely because the requirement says “administrator”;
- use `@Passport.systemAdmin()` only for a genuinely fixed system-level operation that must never be delegated through application RBAC;
- `selectMine`/`viewMine` use the authenticated baseline and explicit server-derived `userId` ownership checks; do not mechanically inherit an Admin `select`/`view` policy;
- `selectPublic`/`viewPublic` use `@Passport.public()` only when the approved contract permits anonymous access;
- RBAC admission never replaces instance scope, owner checks, data-scope predicates, or business authorization in the Service.

For Basic and Start, preserve the edition-specific generated data-scope shape. If an Action uses RBAC data scope, compile caller predicates with the trusted current scope and check target entries before mutations; never treat a passing guard or a menu role as complete row authorization.

## 4. MCP defaults and exceptions

CLI CRUD generates Action-level `@Mcp.tool()` metadata for its standard Actions in both editions. Keep the generated metadata by default for retained Actions, then review each retained and custom Action before completion:

- set accurate `readOnly` and `resourceMutationOperation` values;
- refine every locale-backed description from the actual DTO, result, scope, and material effects;
- remove MCP metadata from sensitive, internal, high-risk, irreversible, or unnecessary Actions when the approved action matrix excludes them;
- custom Actions are not MCP tools by default; add `@Mcp.tool()` when the approved audience, contract, authorization, and confirmation behavior support it;
- MCP metadata does not grant permission, bypass RBAC, bypass instance/owner scope, or replace AI Chat confirmation.

Bulk deletion, credentials/tokens, financial or external side effects, and operations with uncertain write outcomes require an explicit MCP exposure decision. Do not infer safety from HTTP method, tool name, menu visibility, or `readOnly` alone.

## 5. Completion checks

Before closing the backend increment, verify:

1. the Resource classification and action matrix are recorded in the governing SRS/WBS;
2. CLI CRUD was used when the classification called for a standard Resource baseline;
3. removed generated Actions have no dangling routes, DTOs, locales, MCP metadata, or frontend references;
4. every retained/custom Action has an intentional Passport policy and server-side scope/ownership behavior;
5. `systemAdmin` access is obtained through the Basic/Start application RBAC policy unless the operation is explicitly system-level;
6. `selectPublic`/`viewPublic` and `selectMine`/`viewMine` follow their projection and naming contracts;
7. MCP metadata, descriptions, read classification, site membership, and mutation confirmation are reviewed;
8. emitted OpenAPI and affected generated consumers are regenerated when the contract changed.
