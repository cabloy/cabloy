# A Library Product Requirements

See the [suite README](./README.md) for the authority map and baseline identity.

## Purpose

Provide a practical library-management experience in which administrators maintain a catalog and review borrowing workflows, while regular users discover individual books, request borrowing or return, and track their own loans.

## Product Goals

- Make every catalog item understandable and visibly available or unavailable.
- Preserve an auditable borrowing and return history.
- Keep approval authority with existing `systemAdmin` users.
- Make the same approved business operations available through the Web experience, MCP, and AI Chat without weakening server-side authorization.

## Personas

- **Regular user:** an authenticated account holder who browses the public catalog, requests to borrow or return a book, and reviews only their own loan history.
- **Administrator:** an existing `systemAdmin` who manages books, sees all borrowing records in the active tenant, and approves or rejects borrow and return requests.
- **Anonymous visitor:** a visitor who can browse the catalog and view book details, but cannot submit borrowing or return requests.
- **AI/MCP client:** an assistant acting through the authenticated user's approved MCP/AI Chat access and the same server-side permissions as the human actor.

## Scope

### In Scope

- **Books:** Admin view, add, edit, and delete operations for books representing individual physical copies; public catalog and detail browsing; title, author, publication year, cover image, and Markdown description; image upload/preview; five seeded books.
- **Borrowing:** user borrow and return requests; Admin review and approval/rejection; borrowing and return timestamps; reviewer identity and review timestamps; availability display; owner-scoped My Loans; Admin all-user history.
- **Web:** public catalog/detail pages and authenticated My Loans in the existing Web/personal-center surfaces; My Loans entry in the account sidebar and Web navigation.
- **MCP and AI Chat:** regular-user catalog/detail/own-loan/request capabilities and `systemAdmin` book CRUD/all-loan/review capabilities.
- **Quality:** authorization, ownership, active-tenant scope, lifecycle, concurrent approval/availability, SSR/hydration, browser navigation, contract synchronization, seed, migration, and MCP role-boundary verification.

### Deferred

- Multiple physical copies represented by one title with a separate copy table.
- Reservation or queue semantics before an administrator approves a borrow request.
- A separate Admin review workbench; review is a Resource row action/form unless a later requirement explicitly adds a workbench.
- Fines, due dates, renewals, notifications, barcode scanning, supplier integrations, search relevance tuning, and external library-system synchronization.

### Out of Scope

- Replacing the repository's identity, tenant, authentication, MCP authorization, or SSR site foundations.
- Anonymous borrow/return commands.
- Client-controlled user identity, tenant identity, availability, approval status, or reviewer identity.

## Primary User Journeys

1. **Browse:** an anonymous or regular user opens the Web catalog, sees seeded and administered books with availability, and opens a detail page with cover, metadata, and rendered Markdown description.
2. **Borrow:** an authenticated regular user requests an available book; the record is pending until `systemAdmin` approval; the user sees the request in My Loans and receives the server-authoritative result.
3. **Review borrow:** a `systemAdmin` opens borrowing records in Admin, reviews a pending request, and approves or rejects it. Approval makes the single book unavailable to other users; rejection leaves it available.
4. **Return:** a user with an active loan requests return; a `systemAdmin` approves or rejects it; approval marks the physical book available and records return details.
5. **Manage catalog:** a `systemAdmin` creates or edits a book with cover upload/preview and Markdown description, or deletes only a book with no borrowing history.
6. **My Loans:** a regular user enters My Loans from the account sidebar or Web navigation and sees only their own records and their allowed request actions.
7. **Assistant:** a regular user or `systemAdmin` asks AI Chat/MCP to perform only the operations allowed by the same server-side policy as the corresponding human role.

## Product Requirements

- **PRD-LIB-BOOK-01**: An existing `systemAdmin` can view, add, edit, and delete individual physical-copy Book records in the active tenant, while deletion is rejected when the book has borrowing history. Traceability: `SRS-LIB-BOOK-01`, `SRS-LIB-BOOK-02`.
- **PRD-LIB-BOOK-02**: A visitor can browse the book catalog and open a book detail view showing title, author, publication year, cover image when present, rendered Markdown description, and whether that physical copy is available to borrow. Traceability: `SRS-LIB-BOOK-03`, `SRS-LIB-WEB-01`.
- **PRD-LIB-BOOK-03**: The catalog contains five usable seeded Book records after the approved initialization path completes. Traceability: `SRS-LIB-BOOK-04`.
- **PRD-LIB-LOAN-01**: An authenticated regular user can request to borrow an available book, and the request remains pending until an existing `systemAdmin` reviews it. Traceability: `SRS-LIB-LOAN-01`, `SRS-LIB-LOAN-02`.
- **PRD-LIB-LOAN-02**: An authenticated regular user with an active loan can request to return the book, and the request remains pending until an existing `systemAdmin` reviews it. Traceability: `SRS-LIB-LOAN-03`, `SRS-LIB-LOAN-04`.
- **PRD-LIB-LOAN-03**: An existing `systemAdmin` can view borrowing records for all users in the active tenant and approve or reject pending borrow and return requests. Traceability: `SRS-LIB-LOAN-05`, `SRS-LIB-LOAN-06`.
- **PRD-LIB-LOAN-04**: The product records borrowing and return details together with the requester, reviewer, review time, and lifecycle outcome, and prevents two approved active loans for the same physical Book. Traceability: `SRS-LIB-LOAN-07`, `SRS-LIB-LOAN-08`.
- **PRD-LIB-WEB-01**: Regular users can access My Loans from the account sidebar and the Web navigation and see only their own borrowing records. Traceability: `SRS-LIB-WEB-02`, `SRS-LIB-WEB-03`.
- **PRD-LIB-MCP-01**: A regular user using MCP or AI Chat can browse books, view details, inspect their own borrowing records, and request borrow or return, but cannot use Admin-only operations or inspect another user's records. Traceability: `SRS-LIB-MCP-01`, `SRS-LIB-MCP-02`.
- **PRD-LIB-MCP-02**: An existing `systemAdmin` using MCP or AI Chat can manage Books, view all borrowing records in the active tenant, and review borrow or return requests, subject to normal authorization and AI mutation confirmation. Traceability: `SRS-LIB-MCP-03`, `SRS-LIB-MCP-04`.

## Business Rules

- Each Book row represents exactly one borrowable physical copy. A title with three physical copies is represented by three Book rows in this baseline.
- Availability is server-authoritative and is not changed by a pending request. It changes only when a borrow request is approved or a return request is approved.
- A Book with any borrowing history cannot be deleted. A Book with no history may be deleted by `systemAdmin`.
- A user may not create a second conflicting borrow/return request for the same Book while one is pending, and may not borrow a Book they already actively hold.
- Review decisions are made by existing `systemAdmin` users; ordinary application operations do not require a new role.
- All records are scoped to the active Vona instance. User identity, tenant scope, availability, transitions, and reviewers are server-authoritative.

## Launch Criteria

- The approved Web, Admin, MCP, and AI Chat journeys are implemented and covered by the applicable ATP scenarios.
- Book and Loan contracts are synchronized to generated consumers; no generated consumer is hand-edited.
- Five seed books are available in a fresh managed test initialization and test-owned data is cleaned up.
- The single-copy invariant, owner privacy, Admin authorization, state transitions, deletion rule, and navigation/SSR behavior have retained evidence.
- A release owner reviews unresolved blockers, migration readiness, and evidence redaction before release approval.

## Requirement Traceability

| Product area              | PRD                                                     | SRS                                 | WBS                                                                                                                  | ATP                                 | Evidence/status |
| ------------------------- | ------------------------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | --------------- |
| Book Resource and catalog | `PRD-LIB-BOOK-01`, `PRD-LIB-BOOK-02`, `PRD-LIB-BOOK-03` | `SRS-LIB-BOOK-01`–`SRS-LIB-BOOK-04` | `WBS-LIB-20-01`–`WBS-LIB-20-03`, `WBS-LIB-40-02`, `WBS-LIB-60-01`, `WBS-LIB-60-02`                                   | `ATP-LIB-BOOK-01`–`ATP-LIB-BOOK-04` | `progress.md`   |
| Loan lifecycle and review | `PRD-LIB-LOAN-01`–`PRD-LIB-LOAN-04`                     | `SRS-LIB-LOAN-01`–`SRS-LIB-LOAN-08` | `WBS-LIB-30-01`–`WBS-LIB-30-03`, `WBS-LIB-60-01`, `WBS-LIB-60-03`, `WBS-LIB-70-01`, `WBS-LIB-70-02`, `WBS-LIB-80-01` | `ATP-LIB-LOAN-01`–`ATP-LIB-LOAN-06` | `progress.md`   |
| Web and My Loans          | `PRD-LIB-WEB-01`                                        | `SRS-LIB-WEB-01`–`SRS-LIB-WEB-03`   | `WBS-LIB-60-02`, `WBS-LIB-60-03`                                                                                     | `ATP-LIB-WEB-01`, `ATP-LIB-WEB-02`  | `progress.md`   |
| MCP and AI Chat           | `PRD-LIB-MCP-01`, `PRD-LIB-MCP-02`                      | `SRS-LIB-MCP-01`–`SRS-LIB-MCP-04`   | `WBS-LIB-70-01`, `WBS-LIB-70-02`, `WBS-LIB-80-01`                                                                    | `ATP-LIB-MCP-01`, `ATP-LIB-MCP-02`  | `progress.md`   |

## Related Records

- [SRS](./srs.md)
- [WBS](./pdp-wbs.md)
- [Test plan](./test-plan.md)
- [Boundary ADR](./decisions/0001-library-boundaries.md)
