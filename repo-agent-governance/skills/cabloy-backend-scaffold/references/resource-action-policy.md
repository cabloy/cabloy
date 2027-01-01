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

## 2. Preserve the generator baseline for the MVP

The CRUD generator is the fast MVP baseline. Do not infer a minimal surface
from whatever the user happened to mention, and do not turn this policy into a
questionnaire. Apply these defaults without asking:

1. Keep `create`, `select`, `view`, `update`, and `delete` unless the user or
   approved authority explicitly disables one for lifecycle or security reasons.
2. When `select` is kept, keep `group` and `aggregate` unless explicitly
   disabled. This is an implementation default, not a claim that every product
   needs analysis semantics.
3. When `delete` is kept, keep `deleteBulk` unless explicitly disabled. This is
   an implementation default, not a claim that single deletion logically
   requires bulk deletion.
4. Keep generated `@Mcp.tool()` metadata unless the user or approved authority
   explicitly disables MCP. Do not add a high-risk exposure review to the MVP
   decision path; defer that hardening review until after the MVP unless the
   user explicitly asks for it now.

Only deviations from these defaults need to be recorded in SRS/WBS. If an
Action is explicitly disabled, remove its route, DTO/service surface, locale,
metadata, and affected frontend references together. Record custom Actions
separately:

| Surface           | Canonical names                                                                 | Default decision                                                                                       |
| ----------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Admin Resource    | `create`, `select`, `view`, `update`, `delete`, `deleteBulk`                    | Retain by default; remove only when explicitly disabled                                               |
| Analysis          | `group`, `aggregate`                                                            | Retain when `select` is retained; remove only when explicitly disabled                                |
| Public projection | `selectPublic`, `viewPublic`                                                    | Use separate public DTOs and `@Passport.public()` when anonymous access is intended                    |
| Owner projection  | `selectMine`, `viewMine`                                                        | Use authenticated user identity plus server-side owner scope; do not inherit Admin policy mechanically |
| Business command  | business names such as `borrow`, `requestReturn`, `review`, `approve`, `reject` | Use a dedicated Action; do not model a state transition as generic `update`                            |

For a read-only history Resource, retain authorized `select`/`view` even when create/update/delete are explicitly removed.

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

## 4. MCP defaults for the MVP

CLI CRUD generates Action-level `@Mcp.tool()` metadata for its standard Actions in both editions. Keep it for the MVP unless explicitly disabled. The normal generated `readOnly`, `resourceMutationOperation`, description and Site values are implementation details to preserve from the generator; do not ask the user to confirm them. MCP metadata does not grant permission or bypass RBAC, instance scope, owner scope, or AI Chat confirmation.

Custom Actions are not MCP tools by default. Add custom MCP metadata only when
the user explicitly asks for that capability. A post-MVP hardening pass may
review high-risk exposure, descriptions and Site admission in more depth.

## 5. Completion checks

Before closing the backend increment, verify:

1. the Resource classification is recorded in the governing SRS/WBS and any deviation from the MVP defaults has an explicit reason;
2. CLI CRUD was used when the classification called for a standard Resource baseline;
3. removed generated Actions have no dangling routes, DTOs, locales, MCP metadata, or frontend references;
4. every retained/custom Action has an intentional Passport policy and server-side scope/ownership behavior;
5. `systemAdmin` access is obtained through the Basic/Start application RBAC policy unless the operation is explicitly system-level;
6. `selectPublic`/`viewPublic` and `selectMine`/`viewMine` follow their projection and naming contracts;
7. generated MCP metadata remains present unless explicitly disabled; detailed high-risk exposure review may be deferred beyond the MVP;
8. emitted OpenAPI and affected generated consumers are regenerated when the contract changed.
