# ADR 0001: Establish A Library Boundaries

## Status

Accepted

## Background

The approved library-management product needs a durable fullstack boundary for physical-copy catalog records, borrowing workflows, Web self-service, Admin management, and MCP/AI Chat access. Cabloy Basic already provides Web, Admin, personal-center, Resource, image, Markdown, MCP, and AI Chat foundations.

## Problem

Without a suite boundary, Book and Loan persistence, generated contracts, audience-specific consumers, and lifecycle policy could be scattered or duplicated. A separate site or role could also accidentally create a second identity, tenant, or authorization authority.

## Decision

- Establish the suite identity `a-library` with `providerId=a` and `suiteName=library`.
- Establish the initial capability modules `library-book` and `library-loan` under the suite on both Vona and Zova. These are explicitly approved new targets, not claims that source already exists.
- Let `library-book` own the standalone Book Resource. Each Book row represents one borrowable physical copy and owns title, author, publication year, cover image identity, Markdown description, public projections, availability projection, Admin CRUD, and five-book seed.
- Let `library-loan` own the standalone BorrowingRecord Resource, owner projections, request/review Actions, lifecycle, history, and availability policy.
- Reuse the observed `basic-siteweb:web` and `basic-siteadmin:admin` SSR sites and their current flavors. Do not create an independent Web or Admin site for this scope. Put authenticated My Loans in the observed `mine` layout and its existing navigation owner.
- Use existing `systemAdmin` as the only approved administrator authority. Ordinary business operations use application RBAC; this product does not introduce a `libraryAdmin` role and does not use fixed system-admin decoration merely because the persona is called administrator.
- Pending borrow requests do not reserve availability. Availability changes only after approved borrow or return transitions.
- Reject deletion of a Book once any borrowing history exists, preserving the audit trail.
- Include the new persisted fields in the initial module `fileVersion`; no additional migration version is required for these new modules in this baseline.
- Expose MCP/AI Chat capabilities from the actual authorized Actions. Tool metadata never grants permission or bypasses instance, owner, lifecycle, or confirmation policy.

## Alternatives Deferred

- A branded/custom provider namespace was not selected; it can be introduced only through a separately reviewed identity change.
- A title-plus-copy aggregate model is deferred; it may supersede the one-row-per-copy model only through a new ADR and migration plan.
- A dedicated library Admin role is deferred; introducing it would require an explicit RBAC design and policy review.
- An independent library Web/Admin site is deferred; a new deployable mount, admission contract, or frontend composition boundary would require a superseding ADR.
- A separate review workbench, reservations/queues, fines, due dates, renewals, notifications, and external integrations are deferred.

## Consequences

The suite has one persistence and tenant boundary while exposing distinct Admin and Web contracts where authority and experience differ. The one-row-per-copy model makes availability straightforward for the initial product but does not provide title-level aggregation. Approval-only availability avoids implicit reservation semantics but allows multiple pending requests for one Book; the implementation must reject conflicting duplicates and the concurrent approval ATP must prove at most one active loan. Reusing shared sites reduces deployment work but requires explicit navigation and SSR contracts. Existing `systemAdmin` simplifies role provisioning but keeps all Admin authority tied to that existing application role.

## Implementation Decision Gates

- `TODO(confirm)` is cleared for generation inputs: identity, role, copy model, deletion rule, availability rule, migration strategy, and site strategy were explicitly confirmed.
- Execution must still verify exact generated Resource onion names, route names, menu declarations, emitted OpenAPI, image form/table-cell registrations, and database-supported concurrency behavior before claiming implementation or verification.
- A later site, role, data-model, or persistence-boundary change requires a superseding ADR rather than silent reinterpretation.

## Related Records

- [README](../README.md)
- [PRD](../prd.md)
- [SRS](../srs.md)
- [WBS](../pdp-wbs.md)
- [Test plan](../test-plan.md)
- Existing Basic Web owner: `vona/src/suite/cabloy-basic/modules/basic-siteweb/`
- Existing Basic Admin owner: `vona/src/suite/cabloy-basic/modules/basic-siteadmin/`
- Existing personal-center navigation owner: `zova/src/suite/a-home/modules/home-layoutmine/src/component/layoutMine/controller.tsx`
