# A Library Delivery Plan and WBS

See the [suite README](./README.md) for the approved baseline and status rules.

## Delivery Objective

Deliver the approved library-management slice across the existing Basic Web and Admin sites, with server-authoritative Book and BorrowingRecord contracts, generated consumers, seed data, MCP/AI Chat coverage, and retained business acceptance evidence.

## Delivery Principles

- Backend contract truth precedes generated frontend consumers.
- Use CLI CRUD baselines for both standalone Resources before field or consumer extensions.
- Keep `resource-field`, `fixture-seed`, `contract-sync`, and `resource-consumer` work machine-checkable and ordered.
- Reuse the observed Basic sites and personal-center layout; do not create a new site for a page-level requirement.
- Keep implementation-complete distinct from verified, and keep development, manual, and release gates separate.

## Work Breakdown Structure

### Phase 10: Review and freeze the approved planning baseline

Dependencies: none.

#### WBS-LIB-10-01: Review and freeze the library planning baseline

Traceability mode: planning-baseline-review
Review authority: [ADR 0001](./decisions/0001-library-boundaries.md)

Tasks:

- Review the approved identity, existing `systemAdmin` authority, one-row-per-physical-copy model, approval-only availability, deletion guard, initial fileVersion strategy, shared Basic sites, and MCP/AI Chat scope.
- Confirm that the PRD, SRS, WBS, ATP catalogue, and progress register are internally consistent before implementation dossiers are opened.

Acceptance checks:

- A named reviewer records the baseline review disposition against the accepted ADR and the current specification revision.
- No unresolved generation gate remains for the approved baseline; implementation-specific discoveries remain execution gates.

Completion mode: planning-only.

Status: planning-complete.

### Phase 20: Establish the Book Resource

Dependencies: WBS-LIB-10-01.

#### WBS-LIB-20-01: Generate the Book Resource CRUD baseline

Task kind: resource-crud
Implementation layers: backend

Traceability: `PRD-LIB-BOOK-01`, `SRS-LIB-BOOK-01`, `SRS-LIB-AUTH-02`, `SRS-LIB-RULE-02`, `ATP-LIB-BOOK-01`.

Dependencies: WBS-LIB-10-01.

Source areas: proposed `vona/src/suite/a-library/modules/library-book/`; CLI-generated package and Resource owner.

Tasks:

- Create the approved backend/ frontend suite and `library-book` module through the Vona/Zova CLI-first workflow.
- Run the edition-aware CRUD generator for the Book Resource and inspect the generated Entity, Model, DTO/OpenAPI, Resource controller, retained Actions, and generic Admin `presetResource` baseline.
- Apply `systemAdmin` RBAC policy to Admin CRUD and implement the no-history deletion guard without replacing the generated Resource owner.

Acceptance checks:

- The generated Book Resource baseline and generic Admin surface are observed at the approved paths.
- Admin CRUD and deletion policy have focused unit/service checks; a Book with history cannot be deleted.
- Retained MCP metadata is reviewed for sensitivity and actual Action behavior.

#### WBS-LIB-20-02: Add Book fields and backend contract metadata

Task kind: resource-field
Resource owner: WBS-LIB-20-01
Implementation layers: backend

Traceability: `PRD-LIB-BOOK-01`, `PRD-LIB-BOOK-02`, `SRS-LIB-BOOK-02`, `ATP-LIB-BOOK-03`.

Dependencies: WBS-LIB-20-01.

Source areas: Book Entity/Model/DTO/schema and Resource metadata; existing Basic image and Markdown module contracts are inspected as backend integration dependencies.

Tasks:

- Add title, author, publicationYear, coverImageId, and descriptionMarkdown to the Book Entity/DTO/schema.
- Persist only the approved image identity and define the server-derived availability projection without duplicating domain metadata in a frontend consumer.
- Emit the Resource field metadata and OpenAPI shape needed by the later generated-consumer handoff.
- Leave image/Markdown form, readonly, list-thumbnail, and rendered-consumer work to WBS-LIB-50-01 after contract synchronization.

Acceptance checks:

- The backend contract and generated Resource metadata describe all approved fields and availability projection.
- Persistence stores image identity rather than base64, data URL, or delivery URL.
- No frontend consumer or generated contract file is hand-edited in this backend task.

#### WBS-LIB-20-03: Implement public Book projections

Task kind: resource-field
Resource owner: WBS-LIB-20-01
Implementation layers: backend

Traceability: `PRD-LIB-BOOK-02`, `SRS-LIB-BOOK-03`, `ATP-LIB-BOOK-02`.

Dependencies: WBS-LIB-20-01, WBS-LIB-20-02.

Source areas: Book public service/controller and DTO/OpenAPI metadata.

Tasks:

- Implement public catalog/detail projections containing only approved safe fields and availability.
- Apply public authorization only to the projections; keep Admin mutations protected.

Acceptance checks:

- Anonymous catalog/detail requests return approved Book data and no internal review/tenant fields.
- Unavailable physical copies are visibly distinguishable from available copies.

### Phase 30: Establish BorrowingRecord and lifecycle

Dependencies: WBS-LIB-20-01.

#### WBS-LIB-30-01: Generate the BorrowingRecord Resource CRUD baseline

Task kind: resource-crud
Implementation layers: backend

Traceability: `PRD-LIB-LOAN-03`, `SRS-LIB-LOAN-01`, `SRS-LIB-LOAN-06`, `ATP-LIB-LOAN-03`.

Dependencies: WBS-LIB-20-01.

Source areas: proposed `vona/src/suite/a-library/modules/library-loan/`; CLI-generated Resource owner.

Tasks:

- Create the approved `library-loan` module and generate the BorrowingRecord Resource baseline.
- Inspect the generic Admin `presetResource` surface and retain only lifecycle-appropriate generated Actions.
- Establish Admin all-record and owner-specific projection boundaries.

Acceptance checks:

- BorrowingRecord Resource and generic Admin baseline exist at approved target paths.
- The contract can represent all required borrow/return/review facts and distinguishes Admin versus owner projections.

#### WBS-LIB-30-02: Implement user request Actions

Task kind: resource-field
Resource owner: WBS-LIB-30-01
Implementation layers: backend

Traceability: `PRD-LIB-LOAN-01`, `PRD-LIB-LOAN-02`, `SRS-LIB-LOAN-02`, `SRS-LIB-LOAN-03`, `SRS-LIB-LOAN-06`, `SRS-LIB-AUTH-03`, `ATP-LIB-LOAN-01`, `ATP-LIB-LOAN-02`.

Dependencies: WBS-LIB-30-01, WBS-LIB-20-01.

Source areas: Loan service/controller, Passport user context, Book public/resource owner.

Tasks:

- Implement borrow-request and return-request Actions with server-derived identity and owner scope.
- Reject unavailable/conflicting borrow requests and return requests without an active owned loan.
- Keep availability unchanged until review approval.

Acceptance checks:

- A regular user can submit valid borrow/return requests and cannot supply another user's identity.
- A pending request does not reserve the Book; conflicting pending commands are rejected or idempotently handled.

#### WBS-LIB-30-03: Implement review lifecycle Actions

Task kind: resource-field
Resource owner: WBS-LIB-30-01
Implementation layers: backend

Traceability: `PRD-LIB-LOAN-03`, `PRD-LIB-LOAN-04`, `SRS-LIB-LOAN-04`, `SRS-LIB-LOAN-05`, `SRS-LIB-LOAN-07`, `SRS-LIB-RULE-01`, `SRS-LIB-RULE-03`, `ATP-LIB-LOAN-03`, `ATP-LIB-LOAN-04`, `ATP-LIB-LOAN-05`.

Dependencies: WBS-LIB-30-01, WBS-LIB-30-02.

Source areas: Loan lifecycle service, dedicated review Actions, Resource row action/form contract.

Tasks:

- Implement approve/reject borrow and approve/reject return Actions with state validation.
- Record reviewer identity, review timestamps, borrowing/return timestamps, and final outcome.
- Make approval update availability and preserve active/returned history.
- Add meaningful stable debug events at request/review boundaries.

Acceptance checks:

- Only existing `systemAdmin` can review; regular users and anonymous callers are denied.
- Legal transitions succeed, illegal/repeated transitions fail without corrupting history.
- Resource row action forms invoke dedicated Actions rather than client-side state changes.

### Phase 40: Seed and verify backend contracts

Dependencies: WBS-LIB-20-03, WBS-LIB-30-03.

#### WBS-LIB-40-01: Synchronize backend contracts and generated consumers

Task kind: contract-sync
Contract predecessor: WBS-LIB-30-03
Implementation layers: backend, generated-consumer handoff

Traceability: `SRS-LIB-CONTRACT-01`, `ATP-LIB-CONTRACT-01`.

Dependencies: WBS-LIB-20-03, WBS-LIB-30-03.

Source areas: Vona OpenAPI output and affected Zova module generated API/schema files.

Tasks:

- Inspect emitted OpenAPI for Book and Loan contracts.
- Run isolated contract generation for each affected consumer module.
- Confirm generated consumers match the backend contract and do not contain hand edits.

Acceptance checks:

- OpenAPI contains all approved fields, projections, Actions, and authorization-relevant schemas.
- Generated Zova consumers are refreshed through the supported command and compile at their normal entry points.

#### WBS-LIB-40-02: Seed five Books and initialize schema

Task kind: fixture-seed
Resource owner: WBS-LIB-20-01
Implementation layers: backend

Traceability: `PRD-LIB-BOOK-03`, `SRS-LIB-BOOK-04`, `SRS-LIB-NFR-02`, `ATP-LIB-BOOK-04`.

Dependencies: WBS-LIB-20-01, WBS-LIB-20-02.

Source areas: Book `meta.version.ts` initial version and seed hook.

Tasks:

- Add five stable Book fixtures with title, author, publication year, description, and approved cover-image treatment.
- Keep new Book and Loan fields in the initial module fileVersion.
- Verify seed behavior through managed isolated initialization, not repeated test setup.

Acceptance checks:

- A fresh managed test initialization contains five Books.
- Seed fixtures are read-only to tests and do not duplicate on repeated supported initialization.

### Phase 50: Complete generated frontend handoff

Dependencies: WBS-LIB-40-01.

#### WBS-LIB-50-01: Align generated frontend models and Resource consumers

Task kind: resource-consumer
Contract predecessor: WBS-LIB-40-01
Implementation layers: frontend

Traceability: `PRD-LIB-BOOK-01`, `SRS-LIB-BOOK-02`, `SRS-LIB-CONTRACT-02`, `ATP-LIB-BOOK-03`, `ATP-LIB-CONTRACT-01`.

Dependencies: WBS-LIB-40-01.

Source areas: generated Zova consumers in the new Book/Loan modules and existing Basic Resource owner.

Tasks:

- Use generated API/schema output through model/resource facades; never hand-edit generated contract consumers.
- Wire the registered Basic image form, upload/preview, readonly, and list-thumbnail behavior for the persisted Book image identity.
- Wire Markdown editing and safe rendered description behavior, plus the server-derived availability presentation, through the generated Resource consumer.
- Keep custom frontend follow-up limited to these Resource field renderers and lifecycle/resource facades; audience pages remain in Phase 60.

Acceptance checks:

- Zova typecheck sees the regenerated contracts and Resource consumers render the approved Book fields.
- Admin field behavior covers image preview and Markdown presentation while persistence remains image-identity-only.
- No generated API/schema source is manually patched to compensate for a backend mismatch.

### Phase 60: Integrate Web and Admin journeys

Dependencies: WBS-LIB-50-01, WBS-LIB-40-02.

#### WBS-LIB-60-01: Integrate Admin Book and Loan Resource surfaces

Task kind: resource-consumer
Contract predecessor: WBS-LIB-40-01
Implementation layers: frontend

Traceability: `PRD-LIB-BOOK-01`, `PRD-LIB-LOAN-03`, `SRS-LIB-BOOK-01`, `SRS-LIB-LOAN-01`, `SRS-LIB-LOAN-05`, `ATP-LIB-BOOK-01`, `ATP-LIB-LOAN-03`.

Dependencies: WBS-LIB-40-01, WBS-LIB-50-01, WBS-LIB-40-02.

Source areas: observed `basic-siteadmin:admin`, generated generic `presetResource` pages, Admin menu owner.

Tasks:

- Add Book and BorrowingRecord Resource menu entries through the generic `presetResource` contract.
- Add review row actions/forms and Book image/Markdown renderers without duplicating the generic Resource page.

Acceptance checks:

- Existing `systemAdmin` can reach and operate Book and Loan Resource surfaces in Admin.
- Regular users do not receive Admin disclosure or server capability.

#### WBS-LIB-60-02: Build Web catalog and detail pages

Task kind: resource-consumer
Contract predecessor: WBS-LIB-40-01
Implementation layers: frontend

Traceability: `PRD-LIB-BOOK-02`, `SRS-LIB-BOOK-03`, `SRS-LIB-WEB-01`, `ATP-LIB-BOOK-02`, `ATP-LIB-WEB-01`.

Dependencies: WBS-LIB-40-01, WBS-LIB-50-01, WBS-LIB-40-02.

Source areas: observed `basic-siteweb:web`, `cabloyBasicWeb` flavor, generated Book API consumer.

Tasks:

- Add public catalog and detail routes with title/author/year/cover/Markdown/availability presentation.
- Apply the approved public route-locale and SSR/hydration contract.

Acceptance checks:

- Anonymous Web browsing works through same-Site internal routes.
- Server HTML and hydration-time initial render agree for public catalog/detail content.

#### WBS-LIB-60-03: Build My Loans and navigation

Task kind: resource-consumer
Contract predecessor: WBS-LIB-40-01
Implementation layers: frontend

Traceability: `PRD-LIB-LOAN-01`, `PRD-LIB-LOAN-02`, `PRD-LIB-WEB-01`, `SRS-LIB-LOAN-06`, `SRS-LIB-WEB-02`, `SRS-LIB-WEB-03`, `ATP-LIB-WEB-02`.

Dependencies: WBS-LIB-40-01, WBS-LIB-50-01, WBS-LIB-30-03.

Source areas: `home-layoutmine` navigation owner, observed `basic-siteweb:web`, generated Loan consumer.

Tasks:

- Add authenticated My Loans page using the existing `mine` layout and model-owned query/resource state.
- Add the entry to the account sidebar and Web navigation with explicit site, route, admission, SSR, and locale metadata.
- Add borrow/return request affordances that invoke complete async Actions through the existing button/form lifecycle.

Acceptance checks:

- My Loans is reachable from both required entry points and direct route.
- Anonymous navigation reaches the approved login/admission behavior; authenticated users see only their own records.

### Phase 70: Integrate MCP and AI Chat

Dependencies: WBS-LIB-30-03, WBS-LIB-40-01.

#### WBS-LIB-70-01: Publish regular-user MCP and AI Chat capabilities

Task kind: integration
Implementation layers: backend

Traceability: `PRD-LIB-MCP-01`, `SRS-LIB-MCP-01`, `SRS-LIB-MCP-02`, `SRS-LIB-MCP-04`, `ATP-LIB-MCP-01`.

Dependencies: WBS-LIB-30-03, WBS-LIB-40-01.

Source areas: actual Book/Loan controller Actions and existing Cabloy MCP/AI Chat catalog.

Tasks:

- Expose approved catalog/detail, owner-loan, borrow-request, and return-request tools on actual Actions.
- Review readOnly, mutation, confirmation, site, and locale descriptions against DTO/Service behavior.

Acceptance checks:

- Regular-user MCP/AI Chat can perform only the approved user capabilities.
- Cross-user inspection, Admin CRUD, and review tools are unavailable or denied.

#### WBS-LIB-70-02: Publish systemAdmin MCP and AI Chat capabilities

Task kind: integration
Implementation layers: backend

Traceability: `PRD-LIB-MCP-02`, `SRS-LIB-MCP-03`, `SRS-LIB-MCP-04`, `ATP-LIB-MCP-02`.

Dependencies: WBS-LIB-60-01, WBS-LIB-70-01.

Source areas: Admin Resource Actions, review Actions, existing MCP/AI Chat policy and role admission.

Tasks:

- Expose approved Book CRUD, all-loan inspection, and review tools to existing `systemAdmin`.
- Remove or refine generated metadata when an Action is sensitive, internal, irreversible, or unnecessary.

Acceptance checks:

- `systemAdmin` can use the approved tools and mutation confirmation is retained.
- Tool metadata does not bypass RBAC, tenant scope, ownership, or lifecycle checks.

### Phase 80: Integrated verification and release hardening

Dependencies: WBS-LIB-60-01, WBS-LIB-60-02, WBS-LIB-60-03, WBS-LIB-70-01, WBS-LIB-70-02.

#### WBS-LIB-80-01: Run business integration verification

Task kind: verification
Implementation layers: backend, frontend, MCP, browser

Traceability: `PRD-LIB-BOOK-01`, `PRD-LIB-BOOK-02`, `PRD-LIB-LOAN-01`, `PRD-LIB-LOAN-02`, `PRD-LIB-LOAN-03`, `PRD-LIB-LOAN-04`, `PRD-LIB-WEB-01`, `PRD-LIB-MCP-01`, `PRD-LIB-MCP-02`, `SRS-LIB-BOOK-01`, `SRS-LIB-BOOK-02`, `SRS-LIB-BOOK-03`, `SRS-LIB-LOAN-02`, `SRS-LIB-LOAN-03`, `SRS-LIB-LOAN-04`, `SRS-LIB-LOAN-05`, `SRS-LIB-LOAN-06`, `SRS-LIB-LOAN-08`, `SRS-LIB-AUTH-01`, `SRS-LIB-AUTH-02`, `SRS-LIB-AUTH-03`, `SRS-LIB-RULE-01`, `SRS-LIB-RULE-02`, `SRS-LIB-WEB-01`, `SRS-LIB-WEB-02`, `SRS-LIB-WEB-03`, `SRS-LIB-MCP-01`, `SRS-LIB-MCP-02`, `SRS-LIB-MCP-03`, `ATP-LIB-BOOK-01`, `ATP-LIB-BOOK-02`, `ATP-LIB-BOOK-03`, `ATP-LIB-LOAN-01`, `ATP-LIB-LOAN-02`, `ATP-LIB-LOAN-03`, `ATP-LIB-LOAN-04`, `ATP-LIB-LOAN-06`, `ATP-LIB-WEB-01`, `ATP-LIB-WEB-02`, `ATP-LIB-MCP-01`, `ATP-LIB-MCP-02`.

Dependencies: WBS-LIB-60-01, WBS-LIB-60-02, WBS-LIB-60-03, WBS-LIB-70-01, WBS-LIB-70-02.

Source areas: managed isolated tests, focused backend tests, existing Basic Web/Admin flavors, Vona-integrated SSR, browser, and MCP test entry points.

Tasks:

- Execute the applicable ATP scenarios with isolated fixtures and retain revision-scoped redacted proof.
- Exercise owner/privacy denial, Admin role boundaries, lifecycle/duplicate transitions, deletion history guard, SSR/hydration, navigation, and MCP/AI role separation.

Acceptance checks:

- All applicable business ATPs pass or have an explicit approved waiver with owner, reason, and expiry.
- Competing approval proof demonstrates at most one active loan for a Book.

#### WBS-LIB-80-02: Complete migration, dependency, and release readiness

Task kind: verification
Implementation layers: backend, frontend, release

Traceability: `SRS-LIB-CONTRACT-02`, `SRS-LIB-NFR-02`, `SRS-LIB-NFR-03`, `ATP-LIB-CONTRACT-01`.

Dependencies: WBS-LIB-80-01.

Source areas: module fileVersion/seed, paired Basic flavor build outputs, `npm run deps:vona`, typecheck, documentation and evidence review.

Tasks:

- Confirm initial fileVersion and seed behavior through managed isolated startup.
- Build affected Basic Web and Admin SSR/REST pairs using the observed paired wrappers or universal isolated command, then run `npm run deps:vona`.
- Run narrow typecheck/build/contract checks and review evidence redaction and release prerequisites.

Acceptance checks:

- The affected SSR and REST artifacts are paired and synchronized before Vona-integrated verification.
- Release readiness records implementation completion separately from ATP verification and production approval.

## Dependency and Contract-Loop Rules

Backend producer work precedes contract synchronization; generated consumers precede custom consumer pages. `resource-field` tasks identify and depend on their `resource-crud` owner. `fixture-seed` identifies and depends on its Resource owner. `contract-sync` and `resource-consumer` tasks identify and depend on their contract predecessor. No task hand-edits generated consumers or generated manifests. Existing Web/Admin flavor builds are paired; REST-only output is insufficient for Vona-integrated SSR.

## Traceability Matrix

| Capability       | PRD                                 | SRS                                                                              | WBS                                                               | ATP                                                   |
| ---------------- | ----------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------- |
| Book Resource    | `PRD-LIB-BOOK-01`–`PRD-LIB-BOOK-03` | `SRS-LIB-BOOK-01`–`SRS-LIB-BOOK-04`                                              | `WBS-LIB-20-01`–`WBS-LIB-20-03`, `WBS-LIB-40-02`, `WBS-LIB-60-01` | `ATP-LIB-BOOK-01`–`ATP-LIB-BOOK-04`                   |
| Loan lifecycle   | `PRD-LIB-LOAN-01`–`PRD-LIB-LOAN-04` | `SRS-LIB-LOAN-01`–`SRS-LIB-LOAN-08`                                              | `WBS-LIB-30-01`–`WBS-LIB-30-03`, `WBS-LIB-80-01`                  | `ATP-LIB-LOAN-01`–`ATP-LIB-LOAN-06`                   |
| Web journeys     | `PRD-LIB-BOOK-02`, `PRD-LIB-WEB-01` | `SRS-LIB-WEB-01`–`SRS-LIB-WEB-03`                                                | `WBS-LIB-60-02`, `WBS-LIB-60-03`                                  | `ATP-LIB-BOOK-02`, `ATP-LIB-WEB-01`, `ATP-LIB-WEB-02` |
| MCP/AI Chat      | `PRD-LIB-MCP-01`, `PRD-LIB-MCP-02`  | `SRS-LIB-MCP-01`–`SRS-LIB-MCP-04`                                                | `WBS-LIB-70-01`, `WBS-LIB-70-02`, `WBS-LIB-80-01`                 | `ATP-LIB-MCP-01`, `ATP-LIB-MCP-02`                    |
| Contract/release | none (technical-only)               | `SRS-LIB-CONTRACT-01`, `SRS-LIB-CONTRACT-02`, `SRS-LIB-NFR-02`, `SRS-LIB-NFR-03` | `WBS-LIB-40-01`, `WBS-LIB-50-01`, `WBS-LIB-80-02`                 | `ATP-LIB-CONTRACT-01`                                 |

## Completion and Evidence Rules

A task is not `verified` from source inspection, a listed command, or a chart. Retained proof must identify the revision, environment/database/flavor, exact command or procedure, fixture/interleaving details where relevant, pass/fail result, and redacted artifact location. Business ATP proof belongs to the integration owner when it crosses backend/frontend/MCP boundaries. Manual Web/Admin checks and production release prerequisites remain separate from development ATPs.

## Related Records

- [PRD](./prd.md)
- [SRS](./srs.md)
- [Test plan](./test-plan.md)
- [Progress](./progress.md)
- [Boundary ADR](./decisions/0001-library-boundaries.md)
