# A-Commerce Internal Planning

This directory records the agreed product, system, and delivery baseline for the `a-commerce` business suite. It is maintainer-facing planning material, not end-user product documentation.

## Reading Order

1. [Product Requirements Document](./prd.md) defines the MVP outcomes, users, scope, and acceptance expectations.
2. [Software Requirements Specification](./srs.md) defines the implementation contracts, ownership boundaries, state machines, invariants, and Commerce contract-loop requirements.
3. [Product Delivery Plan and Work Breakdown Structure](./pdp-wbs.md) sequences the work and defines completion checks.
4. [Test Strategy and Acceptance Plan](./test-plan.md) defines executable acceptance scenarios, Phase 20 build/browser procedure, evidence, and release proof.
5. [Delivery Progress](./progress.md) is the derived execution-status index for WBS state, evidence pointers, blockers, and next proof; it does not redefine authoritative requirements or acceptance.
6. [Implementation roadmap](./implementation-gantt.svg) is a generated, non-authoritative WBS/dependency/status view.
7. [Implementation scope-count burndown](./implementation-burndown.svg) is a generated scope-count reference; without dated history it is not a calendar trend or forecast.
8. [ADR 0001](./decisions/0001-mvp-boundaries.md) records the accepted MVP architecture and scope decisions behind this plan.
9. [ADR 0002](./decisions/0002-multi-merchant-within-one-vona-instance.md) records proposed guardrails for a future multi-merchant boundary within one Vona instance.
10. [ADR 0003](./decisions/0003-semantic-presentation-contracts.md) records the semantic-presentation authority and boundary convention.
11. [Presentation contracts](./presentation-contracts.md) is the living resource/scene matrix that applies the PRD and SRS to renderer selection.
12. [Semantic-presentation rollout](./semantic-presentation-rollout.md) is the resumable execution runbook for the staged follow-on work; it does not replace the authoritative WBS, test plan, or matrix.
13. [PayPal Commerce runbook](./runbooks/paypal-commerce-runbook.md) is the internal Sandbox/Live, webhook, tunnel, and reconciliation reference for the `pay-paypal` Commerce path.
14. [PayPal Sandbox runbook](./runbooks/paypal-sandbox-runbook.md) records the separate Sandbox operational procedure.
15. [Stripe Sandbox Commerce runbook](./runbooks/stripe-sandbox-runbook.md) is the internal Hosted Checkout, webhook, tunnel/domain, and reconciliation reference for the `pay-stripe` Sandbox path.

## Confirmed MVP Baseline

| Concern          | Decision                                                                                                                                           |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Suite            | `a-commerce` (`providerId = a`, `suiteName = commerce`)                                                                                            |
| Commercial model | One merchant, physical goods, one warehouse per existing Cabloy tenant                                                                             |
| Tenant model     | Reuse Cabloy tenant isolation; do not introduce a store or merchant business entity                                                                |
| Customer site    | `commerce` site ID, `/commerce` public path, `cabloyCommerce` Zova flavor                                                                          |
| Operator site    | `commerceAdmin` site ID, `/commerce-admin` public path, `cabloyCommerceAdmin` Zova flavor                                                          |
| Checkout         | Authenticated users only; all USD amounts are integer cents                                                                                        |
| Inventory        | Reserve stock atomically when an order is created; release it on cancellation, failed payment, or 30 minutes unpaid                                |
| Payment          | Mock payment in the MVP; real providers and multi-channel design are deferred                                                                      |
| Coupon           | At most one fixed-amount coupon per order, subject to minimum spend, limits, and validity                                                          |
| Shipment         | One whole-order shipment entered manually with carrier and tracking number                                                                         |
| Refund           | Customer-requested, operator-approved, whole-order only, before or after shipment; successful refund restores only unshipped stock, not the coupon |

## Semantic Information Architecture Baseline

A-Commerce is also a reference for semantic information architecture. [PRD-UI-01](./prd.md) and [SRS-UI-05](./srs.md) define the audience, task, scene, and business information areas that must remain distinct; [ADR 0003](./decisions/0003-semantic-presentation-contracts.md) defines the authority boundary; and the [presentation contracts](./presentation-contracts.md) matrix records resource/scene application. Vona DTO render metadata translates that intent into field placement, groups, sections, tabs, or renderer identities. `formLayout` syntax is implementation metadata, not product authority. A separate audience, API contract, state owner, or page boundary must not be reduced to a visual grouping decision.

## Current Topology

`a-commerce` is a suite-first domain. Its Vona and Zova modules belong beneath the suite rather than being loose standalone packages:

```text
vona/src/suite/a-commerce/modules/
zova/src/suite/a-commerce/modules/
```

The independently registered `commerce` Web and `commerceAdmin` Admin SSR sites and their paired `npm run build:zova:commerce:web` / `npm run build:zova:commerce:admin` wrappers are present in this Basic checkout. These are separate application compositions, not separate tenant or domain authorities.

The capability boundaries are:

- `commerce-catalog`: categories, products, SKU publication, and catalogue read models;
- `commerce-trade`: carts, checkout, order snapshots, inventory reservation, and order lifecycle;
- `commerce-promotion`: coupon definitions, eligibility, reservation, and redemption;
- `commerce-payment`: payment attempts, mock payment events, and mock refunds;
- `commerce-member`: addresses, member extensions, and personal-centre aggregation;
- `commerce-siteweb`: the customer-facing SSR site and Web composition;
- `commerce-siteadmin`: the operator SSR site and Admin composition.

The Vona-only `commerce-seed` module provides managed sample catalogue and inventory fixtures through its seed hook; it has no matching Zova module and does not own Commerce business APIs or customer state.

The reusable `a-home` modules `home-indexweb` and `home-indexadmin` provide general Web and Admin landing or entry pages. They remain distinct from the Commerce-owned `commerce-siteweb` and `commerce-siteadmin` modules, which own Commerce application/site composition.

Inventory reservation starts as a `commerce-trade` aggregate behavior. The SRS keeps inventory ownership explicit so that a later inventory module can be extracted without changing the business contract.

## Document Authority

- The PRD owns customer and operator outcomes, scope, and business acceptance.
- The SRS owns system contracts, state transitions, data ownership, security, technical acceptance, and Commerce contract-loop requirements.
- The PDP/WBS owns delivery order, dependencies, and completion checks.
- The test plan owns acceptance strategy, executable build/browser procedures, traceability evidence, and release proof.
- ADR 0001 owns the accepted MVP scope and architecture choices.
- ADR 0002 owns proposed guardrails for any future multi-merchant boundary inside one Vona instance.
- ADR 0003 owns the durable semantic-presentation translation and boundary convention.
- [ADR 0010](../../repo-docs-internal/decisions/0010-repository-native-planning-documents.md) owns the repository-wide decision to retain internal planning documents and not adopt OpenSpec as a parallel planning authority.
- [ADR 0009](../../repo-docs-internal/decisions/0009-homepage-module-naming-boundary.md) owns the cross-suite naming and ownership boundary between reusable A-Home entry modules and Commerce site modules.

If the documents disagree, update the authoritative document first and then update every downstream reference.

## Traceability Chain and Status Rules

Formal, stable definitions live in `prd.md`, `srs.md`, `pdp-wbs.md`, and the existing acceptance-scenario catalogue in `test-plan.md`. Exact declaration-level links follow PRD → SRS → WBS → ATP; wildcard and range matrices are summaries, not proof of an individual link. `progress.md` and the generated charts derive status from the delivery records and cannot change a requirement or verify implementation. A historical `verified` entry applies to its recorded revision and evidence, not automatically to a later source change. The [progress index](./progress.md#later-source-and-evidence-boundary) and [acceptance plan](./test-plan.md#later-source-follow-ups-current-shape-versus-retained-acceptance) separate later source-observed presentation/SSR behavior from its earlier CI baseline. The complete `spec:check` audit, chart-model freshness check, and review of actual acceptance evidence are independent gates; none accepts an ADR or proves the others.

The remaining full-audit gaps are not covered by a guessed link or an invented acceptance scenario:

- `SRS-DAT-03`/`SRS-DAT-04` (tenant-aware business uniqueness and lookup indexes) have no exact product-source/implementation-task/acceptance chain. `SRS-PAY-04`/`SRS-PAY-05` (verified real-Provider outcomes and durable external operations) have no exact MVP WBS/ATP owner; this maintenance does not expand the mock-payment baseline to manufacture one.
- `SRS-API-01`/`SRS-API-02`, `SRS-UI-01`, and `SRS-NFR-03`/`SRS-NFR-04` have delivery-task links but no sufficiently specific atomic PRD source for their engineering and verification policies.
- `WBS-10-01` and `WBS-20-01` are baseline and scaffolding controls without an exact upstream SRS and downstream formal ATP; `WBS-80-00` has an upstream semantic contract but no independently defined control/handoff ATP. Their historical completion and evidence are not equivalent to a new formal scenario.

Some linked business paths also have narrower coverage than their product wording: customer catalogue browsing, operator catalogue maintenance, coupon total issuance limits, customer shipment reading, failed-refund recovery, and migration/index checks need a separate semantic review if their coverage must be asserted as complete. These are explicit planning/evidence gaps, not approvals to alter the product, payment, or historical acceptance decisions.

## Related Framework Records

- [Suite and module guidance](../../repo-docs/fullstack/suites-and-modules.md)
- [Fullstack SSR and bidirectional type-flow ADR](../../repo-docs-internal/decisions/0004-fullstack-ssr-and-bidirectional-type-flow.md)
- [SSR site access and role model ADR](../../repo-docs-internal/decisions/0006-ssr-site-access-and-role-model.md) — proposed guidance
- [SSR Vona/Zova boundary and call chain](../../repo-docs-internal/architecture/ssr-vona-zova-boundary-and-call-chain.md)
- [User workspace SSR strategy](../../repo-docs-internal/architecture/user-workspace-ssr-strategy.md)
- [Zova SSR payment return and Passport recovery](../../repo-docs-internal/architecture/zova-ssr-payment-return-passport-recovery.md)
- [Resource custom-API state ownership](../../repo-docs-internal/architecture/resource-custom-api-state-ownership.md)
