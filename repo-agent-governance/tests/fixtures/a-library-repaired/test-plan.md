# A Library Acceptance Test Plan

See the [suite README](./README.md) for authority and progress links.

## Purpose and Authority

This plan defines executable acceptance scenarios for the approved library baseline. A command or procedure listed here is prospective until execution retains revision-scoped evidence. Unchanged generic login/site-admission assurance is reused from existing framework coverage; this plan focuses on changed business behavior, authorization, ownership, integration, and affected SSR/navigation/MCP behavior.

## Scope, Quality Priorities, and Risk

Priority risks are incorrect single-copy availability, unauthorized cross-user access, invalid lifecycle transitions, deletion of auditable history, stale generated contracts, unsafe image persistence, incomplete SSR/navigation behavior, and MCP/AI Chat privilege expansion. Tests use the configured isolated test entrypoint and synthetic identities/fixtures. The five seeded Books are shared read-only fixtures; test-created records are owned and deleted in `finally` in reverse dependency order.

## Verification Model

- **Narrow:** focused service/model tests for state transitions, deletion guard, owner scope, and concurrency outcome.
- **Contract:** emitted OpenAPI inspection, generated consumer refresh, typecheck, and paired Web/Admin build/dependency handoff.
- **Full closure:** integrated Vona/SSR/browser/MCP scenarios with redacted evidence and separate manual/release review.

## Test Levels and Ownership Locations

- Backend module tests own Book/Loan invariants, Passport identity derivation, review transitions, deletion guard, seed behavior, and contention outcome.
- Contract-loop checks own OpenAPI and generated Zova consumer alignment.
- Zova consumer and browser checks own Web catalog/detail, Admin Resource interaction, My Loans, navigation, SSR first paint, and hydration.
- MCP/AI Chat checks own tool visibility, metadata semantics, mutation confirmation, and role boundaries.
- Release review owns evidence redaction, migration readiness, and production prerequisites; it does not replace development ATPs.

## Fixtures, Cleanup, Privacy, and Data Minimization

Use the managed isolated test entrypoint rather than resetting development databases. Seeded Books are read-only shared fixtures. Tests create uniquely identified Books/Loans only where the scenario needs mutations and delete every owned record in `finally`, in reverse relation order. Retain only synthetic identities, record IDs necessary to correlate assertions, redacted response/log/screenshot artifacts, and the source revision. Do not retain credentials, tokens, local paths, private user data, or raw image payloads.

## Evidence Record

Each executed scenario must retain: exact requirement/contract/task links; source revision; database/environment/flavor; exact command or browser/MCP procedure; fixture identities and competing-operation interleaving where relevant; pass/fail result; and a repository-relative redacted artifact location. A waiver requires owner, reason, and expiry.

## Acceptance Scenario Catalogue

### ATP-LIB-BOOK-01: Admin Book CRUD and history deletion guard

Setup:

- Use an existing `systemAdmin`, a regular user, one seeded or synthetic physical-copy Book, and a BorrowingRecord history fixture.

Procedure:

- As `systemAdmin`, create, view, edit, and delete a Book with no borrowing history.
- Attempt to delete a Book with borrowing history.
- Repeat the Admin CRUD calls as a regular user and anonymous caller.

Expected result:

- `systemAdmin` CRUD succeeds for the no-history Book; deletion with history is rejected with a stable business error and the history remains. Non-admin callers cannot use Admin mutations.

Minimum proof:

- Retain revision, isolated environment, exact backend/browser procedure, assertions for CRUD and denial, and redacted responses/logs.

Traceability: `PRD-LIB-BOOK-01`, `SRS-LIB-BOOK-01`, `SRS-LIB-AUTH-02`, `SRS-LIB-RULE-02`, `WBS-LIB-20-01`.

### ATP-LIB-BOOK-02: Public catalog, detail, and availability

Setup:

- Use the five seeded Books and at least one Book made unavailable by an approved active loan.

Procedure:

- Request the public catalog anonymously and open a public detail page for available and unavailable Books.
- Inspect title, author, publication year, cover when present, rendered Markdown, and availability.
- Attempt to inspect internal review or tenant fields through the public projection.

Expected result:

- Public catalog/detail requests succeed without login, show correct availability, render approved content, and omit internal fields.

Minimum proof:

- Retain revision, Web flavor/site, exact URL/API/browser procedure, SSR HTML and hydration result where applicable, assertions, and redacted screenshots/responses.

Traceability: `PRD-LIB-BOOK-02`, `SRS-LIB-BOOK-03`, `SRS-LIB-WEB-01`, `WBS-LIB-20-03`, `WBS-LIB-60-02`.

### ATP-LIB-BOOK-03: Image identity and Markdown field behavior

Setup:

- Use an existing `systemAdmin`, an approved synthetic cover image, and a Book draft.

Procedure:

- Upload/select a cover through the registered Basic image form, preview it, save the Book, reopen it in edit/readonly/list contexts, and enter Markdown description content.

Expected result:

- The cover previews and renders in each approved context; persistence contains only the image identity; Markdown input and safe rendered output round-trip without duplicating schema metadata.

Minimum proof:

- Retain revision, Admin flavor, exact browser procedure, persisted field assertion excluding base64/data URLs/delivery URLs, and redacted screenshot/database assertion.

Traceability: `PRD-LIB-BOOK-01`, `SRS-LIB-BOOK-02`, `WBS-LIB-20-02`.

### ATP-LIB-BOOK-04: Five-book seed

Setup:

- Start a fresh managed isolated test initialization with the approved module initial fileVersion.

Procedure:

- Query the Book Resource/catalog after initialization and repeat the supported non-destructive startup path as applicable.

Expected result:

- Exactly five seed Book records are available for the baseline, and repeated supported initialization does not duplicate them.

Minimum proof:

- Retain revision, database/environment, exact managed initialization command, count assertion, and redacted output/artifact location.

Traceability: `PRD-LIB-BOOK-03`, `SRS-LIB-BOOK-04`, `SRS-LIB-NFR-02`, `WBS-LIB-40-02`.

### ATP-LIB-LOAN-01: Regular-user borrow request and owner scope

Setup:

- Use two regular users, an available Book, and the managed isolated test context.

Procedure:

- User A requests to borrow the available Book without supplying a user identity.
- Query User A's My Loans and attempt to query it as User B.
- Attempt the borrow request anonymously and with a forged user identity.

Expected result:

- A pending record is created for User A, availability remains unchanged, User A can see it, User B cannot, and anonymous/forged identity requests are denied.

Minimum proof:

- Retain revision, separate request contexts, exact API/browser procedure, owner-scope assertions, and redacted responses/logs.

Traceability: `PRD-LIB-LOAN-01`, `SRS-LIB-LOAN-02`, `SRS-LIB-AUTH-03`, `SRS-LIB-RULE-01`, `WBS-LIB-30-02`.

### ATP-LIB-LOAN-02: Regular-user return request

Setup:

- Use an active loan owned by User A and a different regular User B.

Procedure:

- User A requests return; inspect the record and Book availability before review.
- Attempt return as User B, for a non-owned loan, and for a non-active loan.

Expected result:

- User A's record becomes return-requested without becoming available; all unauthorized or invalid requests fail without changing ownership or history.

Minimum proof:

- Retain revision, isolated contexts, exact procedure, state/availability assertions, and redacted responses.

Traceability: `PRD-LIB-LOAN-02`, `SRS-LIB-LOAN-03`, `SRS-LIB-AUTH-03`, `SRS-LIB-RULE-01`, `WBS-LIB-30-02`.

### ATP-LIB-LOAN-03: Admin all-record view and review authorization

Setup:

- Use records owned by two regular users, an existing `systemAdmin`, a regular user, and an anonymous caller.

Procedure:

- Query Admin BorrowingRecords as `systemAdmin`; query the same surface as regular and anonymous callers.
- As `systemAdmin`, approve/reject pending borrow and return requests through the Resource row action/form.

Expected result:

- `systemAdmin` sees all active-tenant records and can review pending requests; regular/anonymous callers cannot see cross-user records or invoke review Actions.

Minimum proof:

- Retain revision, role/context setup, exact API/browser procedure, state assertions, and redacted responses/screenshots.

Traceability: `PRD-LIB-LOAN-03`, `SRS-LIB-LOAN-01`, `SRS-LIB-LOAN-05`, `SRS-LIB-LOAN-06`, `SRS-LIB-AUTH-02`, `WBS-LIB-30-01`, `WBS-LIB-30-03`, `WBS-LIB-60-01`.

### ATP-LIB-LOAN-04: Legal lifecycle and duplicate transition handling

Setup:

- Use a pending borrow, active loan, pending return, rejected request, and returned record as applicable.

Procedure:

- Exercise approve/reject borrow, approve/reject return, then retry already-decided or illegal transitions.
- Submit repeated conflicting user requests while one request is pending.

Expected result:

- Only legal transitions succeed; final states cannot be reviewed again; duplicate/conflicting operations fail or are safely idempotent; timestamps/reviewers remain consistent.

Minimum proof:

- Retain revision, exact interleaving/procedure, state-machine assertions, and redacted service responses/logs.

Traceability: `PRD-LIB-LOAN-01`, `PRD-LIB-LOAN-02`, `SRS-LIB-LOAN-04`, `SRS-LIB-RULE-01`, `WBS-LIB-30-03`, `WBS-LIB-80-01`.

### ATP-LIB-LOAN-05: Borrowing and return audit details

Setup:

- Complete an approved borrow and approved return for one Book, with a named existing `systemAdmin` reviewer.

Procedure:

- Inspect the BorrowingRecord in Admin and My Loans after each lifecycle step.

Expected result:

- The record explains Book, borrower, request type/status, borrow and return timestamps, reviewer identities, review timestamps, and final outcome without exposing another user's data to the owner.

Minimum proof:

- Retain revision, exact procedure, field assertions, and redacted record response/screenshot.

Traceability: `PRD-LIB-LOAN-04`, `SRS-LIB-LOAN-07`, `WBS-LIB-30-03`.

### ATP-LIB-LOAN-06: Competing borrow approvals preserve single-copy availability

Setup:

- Use one available Book, two pending borrow requests from distinct users, and two separate `mockCtx()` operation contexts.

Procedure:

- Launch the two review approvals as an intentional competing operation, then inspect the durable Book and both BorrowingRecords.

Expected result:

- At most one approval becomes active for the Book; the other operation fails or is rejected according to the contract; the durable outcome never contains two active loans and availability reflects the winner.

Minimum proof:

- Retain revision, database, exact competing interleaving and separate contexts, pass/fail assertions, and redacted logs/responses.

Traceability: `PRD-LIB-LOAN-04`, `SRS-LIB-LOAN-08`, `SRS-LIB-RULE-01`, `WBS-LIB-80-01`.

### ATP-LIB-WEB-01: Catalog/detail SSR and hydration behavior

Setup:

- Use the observed `basic-siteweb:web` and `cabloyBasicWeb` flavor with five seeded Books.

Procedure:

- Open the public catalog and detail URLs through the Vona-integrated SSR boundary and through the normal browser flow; inspect raw HTML, client hydration, locale URL behavior, and internal link mode.

Expected result:

- The intended Web site serves server-rendered catalog/detail content, the client hydrates without mismatch, locale URLs map to the rendered language according to the recorded contract, and links remain same-Site internal routes.

Minimum proof:

- Retain revision, flavor/site, exact URLs/procedure, raw HTML/browser result, console-error result, and redacted screenshots/logs.

Traceability: `PRD-LIB-BOOK-02`, `SRS-LIB-WEB-01`, `WBS-LIB-60-02`.

### ATP-LIB-WEB-02: My Loans navigation and authenticated owner experience

Setup:

- Use the observed Web site, a regular user with one loan, another regular user, and an anonymous browser session.

Procedure:

- Open My Loans from the account sidebar and Web navigation; open its direct route anonymously and authenticated as each user; exercise request actions.

Expected result:

- Both entries resolve to the intended internal page; anonymous admission follows the approved login/return behavior; each authenticated user sees only their own records; request actions complete through the page lifecycle.

Minimum proof:

- Retain revision, flavor/site, exact navigation/direct-route procedure, SSR/admission result, owner-scope assertions, and redacted screenshots/responses.

Traceability: `PRD-LIB-WEB-01`, `SRS-LIB-LOAN-06`, `SRS-LIB-WEB-02`, `SRS-LIB-WEB-03`, `WBS-LIB-60-03`.

### ATP-LIB-MCP-01: Regular-user MCP and AI Chat boundaries

Setup:

- Use a regular user's approved MCP/AI Chat session, a public catalog, that user's loan, another user's loan, and an Admin-only Book mutation/review tool.

Procedure:

- Ask the assistant to browse/detail Books, inspect own loans, request borrow/return, inspect another user's loan, add/edit/delete a Book, and approve a request.

Expected result:

- Approved read/request operations work within authentication/owner scope and mutation confirmation; cross-user and Admin-only operations are denied or unavailable.

Minimum proof:

- Retain revision, MCP/AI session/site, exact prompts/tool calls, tool catalog/authorization result, assertions, and redacted transcript/artifacts.

Traceability: `PRD-LIB-MCP-01`, `SRS-LIB-MCP-01`, `SRS-LIB-MCP-02`, `WBS-LIB-70-01`.

### ATP-LIB-MCP-02: systemAdmin MCP and AI Chat capabilities

Setup:

- Use an existing `systemAdmin` approved MCP/AI Chat session with Books and pending borrow/return requests.

Procedure:

- Ask the assistant to view/add/edit/delete eligible Books, inspect all BorrowingRecords, and review borrow/return requests; inspect tool descriptions and mutation confirmation.

Expected result:

- Approved systemAdmin capabilities work, deletion history guard and lifecycle checks still apply, mutation confirmation is retained, and descriptions/classifications match actual Action/DTO/Service behavior.

Minimum proof:

- Retain revision, MCP/AI session/site, exact prompts/tool calls, tool metadata review, assertions, and redacted transcript/artifacts.

Traceability: `PRD-LIB-MCP-02`, `SRS-LIB-MCP-03`, `SRS-LIB-MCP-04`, `WBS-LIB-70-02`.

### ATP-LIB-CONTRACT-01: OpenAPI, generated consumers, and paired site handoff

Setup:

- Use the implementation revision after Book/Loan backend contract changes and the observed Basic Web/Admin flavor configuration.

Procedure:

- Inspect emitted OpenAPI; run isolated generation for affected modules; typecheck generated consumers; build affected SSR/REST pairs using the approved wrapper; run `npm run deps:vona`; verify Vona-integrated site imports and routes.

Expected result:

- OpenAPI and generated consumers agree, no generated file is hand-edited, both SSR and REST artifacts are produced for each affected flavor, dependency synchronization completes, and Vona consumes the intended paired outputs.

Minimum proof:

- Retain revision, exact commands, flavor/output paths, exit codes, generated package/artifact checks, and redacted logs.

Traceability: `SRS-LIB-CONTRACT-01`, `SRS-LIB-CONTRACT-02`, `SRS-LIB-NFR-02`, `SRS-LIB-NFR-03`, `WBS-LIB-40-01`, `WBS-LIB-50-01`, `WBS-LIB-80-02`.

## Contract, SSR, Browser, and Integration Procedures

Use forward contract flow: backend contract truth → emitted OpenAPI inspection → `npm run contract:generate:isolated -- <module>` for each affected consumer → normal consumer entry points. For Vona-integrated SSR, rebuild affected `cabloyBasicWeb` and `cabloyBasicAdmin` SSR/REST pairs through the ordinary wrappers or `npm run build:zova:isolated -- cabloyBasicWeb cabloyBasicAdmin`, then run `npm run deps:vona`. Do not change API environment values solely to match an isolated test port, and do not treat REST-only output as sufficient.

## Commands

These are prospective procedures, not results:

- `npm run spec:check -- a-library`
- `npm run spec:charts -- a-library`
- `npm run spec:charts:check -- a-library`
- `npm run contract:generate:isolated -- library-book`
- `npm run contract:generate:isolated -- library-loan`
- `npm run tsc`
- `npm run test`
- `npm run test:e2e`
- `npm run build:zova:isolated -- cabloyBasicWeb cabloyBasicAdmin`
- `npm run deps:vona`

## Release Closure Gate

Development closure requires applicable ATP evidence and clean contract/build handoff. Dev manual verification remains separately recorded for Admin/Web navigation and visual image/Markdown behavior. Production release requires explicit release-owner approval, migration/seed readiness, redacted evidence review, and environment-specific prerequisites; none is implied by this planning baseline.

## Related Records

- [PRD](./prd.md)
- [SRS](./srs.md)
- [WBS](./pdp-wbs.md)
- [Progress](./progress.md)
- [Boundary ADR](./decisions/0001-library-boundaries.md)
