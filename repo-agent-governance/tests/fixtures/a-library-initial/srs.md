# A Library System Requirements

See the [suite README](./README.md) for identity and authority.

## Purpose and Authority

This SRS converts the approved product requirements into implementable Cabloy Basic contracts. Current-source facts are cited separately from proposed targets. The target suite and modules are explicitly approved new; they are not yet observed source.

## Current-Source Facts and Target Contracts

- **Observed existing:** Cabloy Basic is active; root scripts expose `npm run vona`, `npm run zova`, `npm run contract:generate:isolated`, `npm run deps:vona`, `npm run build:zova:admin`, `npm run build:zova:web`, `npm run test`, and `npm run test:e2e` in [`package.json`](../../../../package.json).
- **Observed existing:** `basic-siteweb:web` and `basic-siteadmin:admin` are registered by the Basic site modules under `vona/src/suite/cabloy-basic/modules/`; their current build commands are the existing `build:zova:web` and `build:zova:admin` wrappers.
- **Observed existing:** `home-layoutmine` renders the authenticated personal-center shell and its controller states that business menu groups are added directly in that controller.
- **Observed existing:** Basic image and Markdown modules provide the image upload/preview and Markdown input/rendering capabilities required by this plan.
- **Explicitly approved new:** `a-library`, `library-book`, and `library-loan` are approved identities and target source paths recorded in the accepted boundary ADR. CLI creation and source existence remain execution work.
- **Proposed target:** no new SSR site/flavor is required. Web and Admin integrate into the observed Basic sites; the exact generated route names, Resource onion names, and menu bean identities are produced and verified during execution.

## System Context

The suite is a fullstack addition to the existing Vona/Zova application. Vona owns persistence, authorization, lifecycle services, Actions, DTO/OpenAPI metadata, seed, and MCP metadata. Zova consumes generated contracts and owns audience-specific models, pages, renderers, routes, and navigation integration. The active Vona instance remains the tenant boundary. The shared Basic Web and Admin sites remain deployment boundaries.

## Capability and Persistence Ownership

- **SRS-LIB-BOOK-01**: The `library-book` module owns the Book Entity/Model, schema, Resource controller, DTO/OpenAPI metadata, Admin CRUD Actions, public catalog/detail projections, delete-history guard, availability projection, and five-book seed. The Book surface is a `standalone-resource`; its CLI CRUD baseline includes the generic Admin `presetResource` menu/page. Traceability: `PRD-LIB-BOOK-01`, `PRD-LIB-BOOK-02`, `WBS-LIB-20-01`, `WBS-LIB-20-02`, `ATP-LIB-BOOK-01`, `ATP-LIB-BOOK-02`.
- **SRS-LIB-BOOK-02**: Book fields are `title`, `author`, `publicationYear`, `coverImageId` persisted as `TableIdentity` or nullable equivalent, and `descriptionMarkdown`; no base64, data URL, or delivery URL is persisted. The Resource field extension owns image form/preview/list rendering and Markdown form/readonly rendering after the CRUD baseline. Traceability: `PRD-LIB-BOOK-01`, `WBS-LIB-20-02`, `ATP-LIB-BOOK-03`.
- **SRS-LIB-BOOK-03**: Public Book `selectPublic`/`viewPublic` projections expose catalog-safe fields and server-derived availability without exposing internal review or tenant details. Anonymous access is permitted only for these projections. Traceability: `PRD-LIB-BOOK-02`, `WBS-LIB-70-01`, `ATP-LIB-BOOK-02`.
- **SRS-LIB-BOOK-04**: The five Book fixtures are inserted by the owning module's initial `meta.version.ts` `seed()` hook, are treated as shared read-only fixtures, and are not recreated by individual tests. The approved new fields are included in the initial `fileVersion`; no extra migration version is required for this initial baseline. Traceability: `PRD-LIB-BOOK-03`, `WBS-LIB-60-01`, `ATP-LIB-BOOK-04`.
- **SRS-LIB-LOAN-01**: The `library-loan` module owns the BorrowingRecord Entity/Model, lifecycle state, request/review Actions, owner projections, Admin Resource, and availability policy. BorrowingRecord is a `standalone-resource` because Admin needs cross-user history and lifecycle-state inspection. Its CLI CRUD baseline includes the generic Admin `presetResource` menu/page. Traceability: `PRD-LIB-LOAN-03`, `WBS-LIB-30-01`, `WBS-LIB-30-02`, `ATP-LIB-LOAN-03`.
- **SRS-LIB-LOAN-02**: A borrow request Action derives the authenticated user from `@Arg.user()`/Passport context, accepts only the Book identity and request data permitted by the contract, checks server-side availability and conflicting pending/active records, and creates a pending borrow record. Traceability: `PRD-LIB-LOAN-01`, `WBS-LIB-30-02`, `ATP-LIB-LOAN-01`.
- **SRS-LIB-LOAN-03**: A return request Action derives the authenticated user, requires an active loan owned by that user, and creates a pending return state on the same borrowing record or the approved equivalent lifecycle representation; it does not mark the Book available before approval. Traceability: `PRD-LIB-LOAN-02`, `WBS-LIB-30-02`, `ATP-LIB-LOAN-02`.
- **SRS-LIB-LOAN-04**: Borrowing state transitions are `borrow-requested → borrow-approved/borrow-rejected`; `borrow-approved → active`; `active → return-requested`; `return-requested → return-approved/return-rejected`; `return-approved → returned`; `return-rejected → active`. Final rejected or returned states cannot be reviewed again. Traceability: `PRD-LIB-LOAN-01`, `PRD-LIB-LOAN-02`, `WBS-LIB-30-03`, `ATP-LIB-LOAN-04`.
- **SRS-LIB-LOAN-05**: Review Actions are dedicated authorized business Actions invoked by Resource row forms/dialogs. They derive the reviewer from the authenticated existing `systemAdmin`, validate the current state, record decision, reviewer, review time, and lifecycle timestamps, and return a current contract projection. Ordinary business authorization uses `@Passport.rbac()`; no new `libraryAdmin` role is introduced. Traceability: `PRD-LIB-LOAN-03`, `WBS-LIB-30-03`, `ATP-LIB-LOAN-03`, `ATP-LIB-LOAN-04`.
- **SRS-LIB-LOAN-06**: Admin `select`/`view` projections expose all active-tenant BorrowingRecords to existing `systemAdmin`; `selectMine`/`viewMine` expose only records whose server-derived borrower is the current user. Client filters never substitute for server scope. Traceability: `PRD-LIB-LOAN-03`, `PRD-LIB-WEB-01`, `WBS-LIB-30-01`, `WBS-LIB-70-02`, `ATP-LIB-LOAN-03`, `ATP-LIB-WEB-02`.
- **SRS-LIB-LOAN-07**: A BorrowingRecord retains Book identity, borrower identity, request type/status, borrow request and approval/rejection details, active/borrowed timestamp, return request and approval/rejection details, returned timestamp, reviewer identities, and review timestamps required to explain the history. Exact field names are implementation-owned but the contract must preserve these facts. Traceability: `PRD-LIB-LOAN-04`, `WBS-LIB-30-02`, `ATP-LIB-LOAN-05`.
- **SRS-LIB-LOAN-08**: Approval of a borrow request and the corresponding availability decision meet the business outcome that two users cannot both obtain the same Book as an active loan. Implementation may choose the transaction/concurrency mechanism supported by the configured database, but acceptance must exercise competing approvals and assert one durable active loan. Traceability: `PRD-LIB-LOAN-04`, `WBS-LIB-80-02`, `ATP-LIB-LOAN-06`.

## Tenant, Identity, Privacy, and Authorization Contracts

- **SRS-LIB-AUTH-01**: All Book and BorrowingRecord persistence and Resource operations are automatically scoped to the active Vona instance; no raw cross-instance probe is used to distinguish not-found from forbidden. Traceability: `WBS-LIB-30-02`, `WBS-LIB-80-02`, `ATP-LIB-LOAN-03`.
- **SRS-LIB-AUTH-02**: Existing `systemAdmin` is the only approved administrator authority for Admin Book CRUD, all-user loan inspection, and review Actions. Use `@Passport.rbac()` for ordinary business operations; do not use `@Passport.systemAdmin()` merely because the product calls the actor an administrator. The existing role's application policy remains the authority. Traceability: `PRD-LIB-BOOK-01`, `PRD-LIB-LOAN-03`, `PRD-LIB-MCP-02`, `WBS-LIB-20-01`, `WBS-LIB-30-03`, `WBS-LIB-80-01`, `ATP-LIB-BOOK-01`, `ATP-LIB-LOAN-03`, `ATP-LIB-MCP-02`.
- **SRS-LIB-AUTH-03**: Regular-user request Actions require authenticated access and server-derived identity. Public catalog projections use `@Passport.public()` only for the approved safe fields. Owner projections enforce the current user's identity in the service/model boundary. Traceability: `PRD-LIB-LOAN-01`, `PRD-LIB-LOAN-02`, `PRD-LIB-WEB-01`, `WBS-LIB-30-02`, `WBS-LIB-70-02`, `ATP-LIB-LOAN-01`, `ATP-LIB-LOAN-02`, `ATP-LIB-WEB-02`.

## Transactional, Concurrency, Idempotency, Audit, and Recovery Requirements

- **SRS-LIB-RULE-01**: Availability is unchanged by pending requests and changes only after approved borrow/return transitions. Duplicate conflicting commands are rejected or safely idempotent according to the final Action contract; tests must cover repeated submission. Traceability: `PRD-LIB-LOAN-01`, `PRD-LIB-LOAN-02`, `WBS-LIB-30-03`, `WBS-LIB-80-02`, `ATP-LIB-LOAN-04`, `ATP-LIB-LOAN-06`.
- **SRS-LIB-RULE-02**: Book deletion is rejected when any BorrowingRecord history exists, preserving auditability. The delete Action must report a stable business error and must not remove related history. Traceability: `PRD-LIB-BOOK-01`, `WBS-LIB-20-01`, `WBS-LIB-80-02`, `ATP-LIB-BOOK-01`.
- **SRS-LIB-RULE-03**: Mutating operations emit stable debug events at meaningful request/review boundaries without logging secrets or sensitive record payloads; assertions, not logs alone, prove outcomes. Traceability: `WBS-LIB-30-03`, `WBS-LIB-80-02`, `ATP-LIB-LOAN-04`.

## API, DTO, OpenAPI, and Contract-Loop Contracts

- **SRS-LIB-CONTRACT-01**: Backend contract truth is emitted from Vona Entity/DTO/OpenAPI metadata. After backend changes, inspect the emitted OpenAPI and run `npm run contract:generate:isolated -- library-book` and/or `library-loan` for affected Zova consumers; generated consumers are never hand-edited. Traceability exception: technical-only — contract production and generated-consumer synchronization are cross-cutting engineering controls without a separate product requirement. Traceability: `WBS-LIB-40-01`, `WBS-LIB-50-01`, `ATP-LIB-CONTRACT-01`.
- **SRS-LIB-CONTRACT-02**: Forward synchronization covers public Book catalog/detail, Admin Book Resource, BorrowingRecord Admin Resource, owner My Loans, request Actions, and review Actions. Reverse verification rebuilds every affected existing Basic Web/Admin flavor pair using the observed wrappers or universal isolated command, then runs `npm run deps:vona` before Vona-integrated verification. Traceability exception: technical-only — paired reverse synchronization is a cross-cutting consumer-delivery control rather than a standalone product outcome. Traceability: `WBS-LIB-50-01`, `WBS-LIB-80-02`, `ATP-LIB-CONTRACT-01`.

## Frontend State, Route, Site, and SSR Contracts

- **SRS-LIB-WEB-01**: Public catalog/detail pages belong to observed `basic-siteweb:web` and its `cabloyBasicWeb` flavor. They use internal same-Site routes, not external links. Anonymous rendering is public; if locale-aware public URLs are retained, the route contract must explicitly define supported locale forms, default-locale URL behavior, URL-to-language mapping, and hydration-equivalent first paint. Traceability: `PRD-LIB-BOOK-02`, `WBS-LIB-70-01`, `ATP-LIB-BOOK-02`, `ATP-LIB-WEB-01`.
- **SRS-LIB-WEB-02**: My Loans belongs to the existing `mine` layout on `basic-siteweb:web`, uses an authenticated route with `requiresAuth: true` and `ssrProfile: session`, and reads render-driving loan state from a model-owned query/resource surface. It is not a new SSR site or identity boundary. Traceability: `PRD-LIB-WEB-01`, `WBS-LIB-70-02`, `ATP-LIB-WEB-02`.
- **SRS-LIB-WEB-03**: My Loans is exposed through both the account sidebar/personal-center navigation and the Web navigation. Each changed entry records its site, flavor, owner, internal route/link mode, route admission, SSR profile, locale policy, title key, and anonymous behavior. Menu visibility never grants authorization. Traceability: `PRD-LIB-WEB-01`, `WBS-LIB-60-03`, `ATP-LIB-WEB-02`.

## MCP and AI Chat Contracts

- **SRS-LIB-MCP-01**: MCP tools for public Book browse/detail and authenticated regular-user owner/read/request operations are declared on the actual server Actions with descriptions matching their DTO/service behavior. Tool visibility is constrained by site/usage and the same Passport/resource/owner policy as HTTP. Traceability: `PRD-LIB-MCP-01`, `WBS-LIB-80-01`, `ATP-LIB-MCP-01`.
- **SRS-LIB-MCP-02**: A regular user's MCP/AI Chat surface cannot call Admin Book mutations, cross-user BorrowingRecord projections, or review Actions; a request is still subject to authentication, owner scope, active instance, lifecycle, and mutation confirmation. Traceability: `PRD-LIB-MCP-01`, `WBS-LIB-80-01`, `ATP-LIB-MCP-01`.
- **SRS-LIB-MCP-03**: Existing `systemAdmin` can use MCP/AI Chat tools for Book CRUD, all-user BorrowingRecord inspection, and review Actions; MCP metadata does not grant permission or bypass RBAC, instance scope, lifecycle validation, or confirmation. Sensitive or unnecessary generated Actions may have metadata removed after final review. Traceability: `PRD-LIB-MCP-02`, `WBS-LIB-80-01`, `ATP-LIB-MCP-02`.
- **SRS-LIB-MCP-04**: MCP tool descriptions and mutation classifications are reviewed against actual Action, DTO, Service, `readOnly`, and `resourceMutationOperation` behavior in every supported locale before completion. Traceability: `PRD-LIB-MCP-02`, `WBS-LIB-80-01`, `ATP-LIB-MCP-02`.

## Non-Functional and Migration Requirements

- **SRS-LIB-NFR-01**: The implementation reuses Basic image, Markdown, Resource, personal-center, MCP, and AI Chat capabilities; new abstractions are justified only by named Book/Loan consumers. Traceability exception: technical-only — reuse and foundation-minimization is a cross-cutting implementation constraint without a separate product requirement. Traceability: `WBS-LIB-20-02`, `WBS-LIB-60-03`, `ATP-LIB-CONTRACT-01`.
- **SRS-LIB-NFR-02**: The initial Book and BorrowingRecord schema is part of each new module's initial `fileVersion`; no existing persisted module version is changed because these are new modules. Seed/migration behavior is checked through the managed isolated test entrypoint.
- **SRS-LIB-NFR-03**: Evidence is revision-scoped, environment-aware, redacted, and retained only after actual execution. Development acceptance, manual verification, and production release approval remain separate. Traceability exception: technical-only — evidence and stage separation are cross-cutting verification controls without a separate product requirement. Traceability: `WBS-LIB-80-02`, `ATP-LIB-CONTRACT-01`.

## Acceptance Mapping

| Contract area                  | SRS                                          | WBS                                                                                 | ATP                                                                                        |
| ------------------------------ | -------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Book Resource/data/public view | `SRS-LIB-BOOK-01`–`SRS-LIB-BOOK-04`          | `WBS-LIB-20-01`–`WBS-LIB-20-03`, `WBS-LIB-60-01`, `WBS-LIB-70-01`                   | `ATP-LIB-BOOK-01`–`ATP-LIB-BOOK-04`                                                        |
| Loan model/lifecycle/review    | `SRS-LIB-LOAN-01`–`SRS-LIB-LOAN-08`          | `WBS-LIB-30-01`–`WBS-LIB-30-03`, `WBS-LIB-60-02`, `WBS-LIB-80-02`                   | `ATP-LIB-LOAN-01`–`ATP-LIB-LOAN-06`                                                        |
| Authorization and scope        | `SRS-LIB-AUTH-01`–`SRS-LIB-AUTH-03`          | `WBS-LIB-20-01`, `WBS-LIB-30-02`, `WBS-LIB-30-03`, `WBS-LIB-70-02`, `WBS-LIB-80-01` | `ATP-LIB-BOOK-01`, `ATP-LIB-LOAN-01`–`ATP-LIB-LOAN-03`, `ATP-LIB-MCP-01`, `ATP-LIB-MCP-02` |
| Rules/concurrency              | `SRS-LIB-RULE-01`–`SRS-LIB-RULE-03`          | `WBS-LIB-30-03`, `WBS-LIB-80-02`                                                    | `ATP-LIB-LOAN-04`, `ATP-LIB-LOAN-06`                                                       |
| Contract loop                  | `SRS-LIB-CONTRACT-01`, `SRS-LIB-CONTRACT-02` | `WBS-LIB-40-01`, `WBS-LIB-50-01`, `WBS-LIB-80-02`                                   | `ATP-LIB-CONTRACT-01`                                                                      |
| Web/SSR/navigation             | `SRS-LIB-WEB-01`–`SRS-LIB-WEB-03`            | `WBS-LIB-60-03`, `WBS-LIB-70-01`, `WBS-LIB-70-02`                                   | `ATP-LIB-BOOK-02`, `ATP-LIB-WEB-01`, `ATP-LIB-WEB-02`                                      |
| MCP/AI Chat                    | `SRS-LIB-MCP-01`–`SRS-LIB-MCP-04`            | `WBS-LIB-80-01`                                                                     | `ATP-LIB-MCP-01`, `ATP-LIB-MCP-02`                                                         |

## Related Records

- [PRD](./prd.md)
- [WBS](./pdp-wbs.md)
- [Test plan](./test-plan.md)
- [Boundary ADR](./decisions/0001-library-boundaries.md)
