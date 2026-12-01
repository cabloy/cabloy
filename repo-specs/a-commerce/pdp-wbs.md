# A-Commerce Product Delivery Plan and Work Breakdown Structure

## Delivery Objective

Deliver a tenant-isolated, single-merchant, physical-goods commerce MVP as a sequence of verified vertical increments. The delivery order protects the high-risk contracts first: independent SSR applications, tenant boundaries, stock reservation, immutable commercial snapshots, idempotent mock payment/refund events, and shipment/refund exclusion.

This document owns delivery sequencing and completion checks. The [PRD](./prd.md) owns desired outcomes, and the [SRS](./srs.md) owns implementation contracts.

## Delivery Principles

- Keep `a-commerce` suite-first and keep capability modules physically under the suite.
- Create backend contract truth first; regenerate frontend consumers rather than hand-patching generated output.
- Build each Commerce flavor's SSR bundle and REST output together. For reverse-chain changes, build the affected flavor before `npm run deps:vona`.
- Prefer a thin semantic Zova Model facade over a second cache owner when custom APIs still belong to an existing resource.
- Keep all business uniqueness tenant-aware in the service layer; do not use `table.unique(...)` for tenant-scoped business rules.
- Do not pull real providers, marketplace support, multi-warehouse inventory, partial refunds, or post-shipment returns into an MVP phase.

## Work Breakdown Structure

### Phase 10: Documentation baseline and implementation gate

Dependencies: none.

#### WBS-10-01: Freeze the product and technical baseline

Traceability mode: planning-baseline-review

Review authority: [ADR 0001](./decisions/0001-mvp-boundaries.md).

Primary documents:

- `repo-specs/a-commerce/prd.md`
- `repo-specs/a-commerce/srs.md`
- `repo-specs/a-commerce/test-plan.md`
- `repo-specs/a-commerce/decisions/0001-mvp-boundaries.md`

Tasks:

- confirm the scope, terminology, state names, USD-cent policy, 30-minute expiry, and deferred work;
- keep PRD, SRS, test-plan, ADR, and WBS traceability identifiers aligned;
- record any later scope change in the authoritative document before code changes begin.

Acceptance checks:

- no open policy question affects storage, authorization, stock, coupon, payment, shipment, or refund behavior;
- every PRD requirement maps to an SRS contract, a future WBS task, and one or more `ATP-*` scenarios.

### Phase 20: Suite, site, flavor, and contract plumbing

Dependencies: `WBS-10-01`.

Status: `verified`; the [test plan](./test-plan.md) retains `ATP-SSR-01`, `ATP-SSR-02`, and `ATP-CTR-01` observed CI evidence, including a successful independent Commerce browser baseline.

#### WBS-20-01: Create the A-Commerce suite and first capability modules

Traceability: `SRS-TOP-01`, `ATP-SCAFFOLD-01`.

Primary areas:

- `vona/src/suite/a-commerce/`
- `zova/src/suite/a-commerce/`

Tasks:

- use the Vona and Zova suite generators to create `a-commerce`;
- generate the confirmed capability modules under that suite, beginning with `commerce-catalog`, `commerce-trade`, `commerce-promotion`, `commerce-payment`, `commerce-member`, `commerce-siteweb`, and `commerce-siteadmin`;
- use generators rather than manual package/directory scaffolding.

Acceptance checks:

- Vona and Zova packages use the documented suite-contained layout;
- suite and module metadata/dependencies refresh successfully;
- no Commerce module is left as a loose standalone package outside `a-commerce`.

#### WBS-20-02: Add two independent Commerce SSR sites and flavors

Traceability: `SRS-AUT-04`, `SRS-UI-03`, `SRS-API-02`, `ATP-SSR-01`, `ATP-SSR-02`.

Primary areas:

- Commerce site-owner modules under `vona/src/suite/a-commerce/modules/`
- Commerce flavor environments/configuration under `zova/`
- root `package.json` and `zova/package.json` build/dev wrappers

Tasks:

- declare unique Vona site IDs `commerce` and `commerceAdmin` with public paths `commerce` and `commerce-admin`;
- add `cabloyCommerce` and `cabloyCommerceAdmin` Zova flavors with site IDs, bases, layouts, and asset-copy targets that belong to their matching site-owner module;
- add root dev/build wrappers, including one wrapper per flavor that pairs SSR and REST output;
- bind Commerce menus and route admission to the matching site without treating route admission as API authorization.

Acceptance checks:

- `/commerce` and `/commerce-admin` resolve as distinct SSR sites without collision with existing `web` or `admin`;
- each flavor creates a separate SSR bundle and `.zova-rest` contract artifact;
- customer flavor does not expose private data in an anonymous SSR response;
- operator site access, routes, menus, and APIs reject users without required tenant roles.

#### WBS-20-03: Establish Commerce contract-loop checks

Traceability: `SRS-API-01`, `SRS-API-02`, `ATP-CTR-01`.

Primary files/areas:

- root build scripts
- generated REST consumer packages under `vona/.zova-rest/`
- Commerce API and frontend route/metadata paths

Tasks:

- document and automate the forward chain for Commerce backend DTO/controller changes;
- document and automate the reverse chain for Commerce Zova metadata/route changes;
- confirm artifact names, copy paths, and Vona workspace dependency discovery for both flavors.

Acceptance checks:

- a changed Commerce backend contract reaches generated Zova consumers through the normal contract loop;
- a changed Commerce frontend contract builds its matching SSR and REST artifacts before `npm run deps:vona`;
- no manually edited generated REST artifact is required.

The [SRS](./srs.md) owns the Commerce contract constraints and workflow guards. The [test plan](./test-plan.md) owns executable build, browser, and retained-evidence procedures.

### Phase 30: Tenant-scoped catalogue and stock foundation

Dependencies: `WBS-20-*`.

#### WBS-30-01: Implement catalogue and SKU lifecycle

Traceability: `SRS-TEN-02`, `SRS-AUT-03`, `SRS-MNY-01`, `ATP-TEN-01`, `ATP-SNAP-01`.

Primary areas:

- `commerce-catalog` entities, DTOs, services, controllers, and Zova Models/pages

Tasks:

- implement categories, products, SKUs, pricing in USD cents, publication states, and customer/operator read surfaces;
- add tenant-scoped operator mutations and customer catalogue queries;
- ensure catalogue changes do not rewrite later order snapshots.

Acceptance checks:

- only active, tenant-owned SKUs appear in customer catalogue reads;
- a tenant operator cannot manage another tenant's catalogue;
- publication changes affect new sales only and never rewrite historical orders.

#### WBS-30-02: Implement one-warehouse stock and audit foundation

Traceability: `SRS-INV-01`, `SRS-INV-02`, `SRS-DAT-02`, `ATP-INV-01`, `ATP-TXN-01` (stock primitive and rollback branches only).

Primary areas:

- `commerce-trade` stock/reservation persistence and services
- catalogue/operator stock views

Tasks:

- define on-hand, reserved, and available stock semantics;
- implement tenant-scoped stock adjustments and auditable reasons;
- provide a concurrency-safe stock mutation primitive usable by checkout, expiry, and refund.

Acceptance checks:

- available stock cannot become negative;
- every stock-changing path writes a traceable audit record;
- transaction tests cover competing updates and rollback.

### Phase 40: Checkout, coupon, order, and reservation lifecycle

Dependencies: `WBS-30-*`.

#### WBS-40-01: Implement authenticated customer cart and address management

Traceability: `SRS-AUT-01`, `SRS-AUT-02`, `SRS-UI-01`, `ATP-TEN-01`, `ATP-AUT-01`.

These are customer cart/Address branches only; the later Address contract split belongs to `WBS-40-04`.

Primary areas:

- `commerce-member`
- `commerce-trade`
- customer Web pages and Models

Tasks:

- provide customer-owned address management and cart operations;
- use model-owned query state for shared cart/address/order surfaces;
- enforce tenant and customer ownership for every resource action.

Acceptance checks:

- an authenticated customer cannot access another customer's cart or address;
- no customer-facing API accepts a browser-supplied tenant/customer as authority;
- shared query invalidation stays under a single resource/model owner.

This verified historical item covers the customer contract that existed when it was delivered. The separate Admin and Web Address contract/state split is owned by `WBS-40-04` and must not be inferred from this item's evidence.

#### WBS-40-02: Implement fixed-amount coupon lifecycle

Traceability: `SRS-CPN-01`, `SRS-CPN-02`, `SRS-CPN-03`, `ATP-CPN-01`, `ATP-SNAP-01` (coupon snapshot only).

Primary areas:

- `commerce-promotion` entities, service, API, operator pages, and customer selection surface

Tasks:

- implement coupon templates/grants, validity, minimum spend, issuance/usage limits, and per-customer limits;
- implement one-coupon reservation at order creation and release on unpaid-order expiry;
- snapshot coupon identity and discount on the order;
- leave payment-event cancellation/failure release and payment-success redemption to Phase 50.

Acceptance checks:

- one order cannot reserve multiple coupons;
- invalid, exhausted, expired, cross-tenant, or ineligible coupon issuance/reservation fails without partial writes;
- unpaid-order expiry releases a reserved coupon exactly once while preserving the immutable order discount snapshot.

#### WBS-40-03: Implement atomic order creation and 30-minute reservation expiry

Traceability: `SRS-TXN-01`, `SRS-TXN-02`, `SRS-TXN-03`, `SRS-TXN-05`, `ATP-INV-01`, `ATP-TXN-01`, `ATP-CPN-01`, `ATP-EXP-01`, `ATP-SNAP-01`.

Primary areas:

- `commerce-trade` order, order-line, reservation, and scheduled-expiry paths
- payment-attempt creation contract

Tasks:

- implement `@Core.transaction()` checkout flow with authoritative SKU, amount, coupon, tenant, and address validation;
- create immutable commercial snapshots, stock reservations, coupon reservations, payment attempt, and audit records atomically;
- implement unpaid-order expiry processing that rechecks `awaiting_payment` state before releasing reservations and cancelling its initial payment-attempt record;
- leave payment-event outcomes, reservation consumption/redemption, and payment-success-versus-expiry contention to Phase 50.

Acceptance checks:

- concurrent checkout cannot oversell;
- an error leaves no partial order, stock reservation, coupon reservation, payment attempt, or cached mutation;
- every still-unpaid order expires at or after 30 minutes and releases stock/coupon once without crossing tenant scope.

#### WBS-40-04: Split Address into read-only Admin Resource and Web self-service contracts

Traceability: `SRS-ADR-01`, `SRS-ADR-02`, `SRS-ADR-03`, `SRS-ADR-04`, `SRS-ADR-05`, `SRS-ADR-06`, `SRS-ADR-07`, `ATP-ADDR-01`, `ATP-TEN-01`, `ATP-AUT-01`, `ATP-SSR-01`, `ATP-SSR-02`, `ATP-CTR-01`.

Dependencies: `WBS-20-03`, `WBS-40-01`.

Primary areas:

- `commerce-member` controller, service, DTOs, and ownership tests
- Commerce Admin menu and selector-scoped generic Resource integration
- customer Address model, page, route admission, and browser coverage
- generated Commerce contract consumers and flavor artifacts

Tasks:

- preserve one live Address persistence/lifecycle domain while separating Admin Resource and Web self-service operations and DTO projections;
- expose only Admin `select` and `view`, independently guarded by `@Passport.systemAdmin()`, and add the approved read-only `presetResource` Admin entry without enabling mutation actions;
- replace the current generic Resource-shaped customer contract with explicit owner-derived Web operations and move customer query/mutation state to a dedicated Web model;
- preserve active-instance isolation, owner-scoped Web absence semantics, anonymous SSR privacy and protected-route admission, and hydration-safe customer query ownership (including authorized session SSR where supported);
- change Vona contract truth first, regenerate both audience contract consumers, then build the Web and Admin Commerce flavor pairs before `npm run deps:vona`.

Acceptance checks:

- Admin `select` and `view` require `systemAdmin`, return only active-instance rows, and never silently inherit customer-owner scope;
- Admin `create`, `update`, and `delete` actions, metadata, and UI controls are absent;
- Web create/list/view/update/delete derive customer ownership only on the server and treat foreign or cross-instance rows as absent;
- Admin `ModelResource` and dedicated Web Address state retain separate cache ownership, DTO projections, and page architecture;
- focused API, generated-contract, SSR, and browser evidence satisfies `ATP-ADDR-01` and its linked shared scenarios.

### Phase 50: Mock payment and customer order experience

Dependencies: `WBS-40-*`.

#### WBS-50-01: Implement Commerce-owned mock payment attempts

Traceability: `SRS-PAY-01`, `SRS-PAY-02`, `SRS-PAY-03`, `SRS-TXN-04`, `ATP-PAY-01`, `ATP-EXP-01`, `ATP-CPN-01` (payment-outcome branches only).

Primary areas:

- `commerce-payment`
- `commerce-trade` payment transition integration

Tasks:

- implement payment attempt creation and mock success, failure, and cancellation outcomes;
- persist an idempotency key and transition/audit correlation for every event;
- consume stock/coupon reservations only when mock payment success is accepted by the server.

Acceptance checks:

- duplicate mock success does not change the order, stock, coupon, or audit records twice;
- failed/cancelled payment releases pending reservations exactly once;
- the mock adapter is behind a Commerce-owned interface that can later support real providers without rewriting order ownership.

Current A-Pay integration follow-up (not part of the original mock-MVP acceptance):

Traceability: `SRS-PAY-04`, `SRS-PAY-05`, `ATP-PROV-01`.

- Keep checkout and fulfillment independent of browser-reported outcomes. Only verified server facts from A-Pay may settle Commerce; duplicate delivery must not repeat Commerce effects.
- Keep provider dispatch and verification with A-Pay and outside retryable Commerce transactions. Require revision-scoped proof for this integration rather than inheriting the mock-MVP result.

#### WBS-50-02: Deliver customer checkout and personal-centre order surfaces

Traceability: `SRS-AUT-01`, `SRS-AUT-02`, `SRS-UI-01`, `SRS-UI-03`, `ATP-SSR-01`, `ATP-SNAP-01` (customer read and snapshot branches only).

Primary areas:

- `commerce-siteweb`
- `commerce-member`
- customer pages, models, and route guards

Tasks:

- deliver checkout confirmation, mock payment result, order history, order detail, coupon selection, and address selection;
- expose customer-visible order status and shipment information without exposing other customers' data;
- keep personalized screens hydration-tolerant on the customer SSR site, including authenticated owner-scoped session SSR and anonymous protected-document redirects where the route contract selects them.

Acceptance checks:

- a customer can complete the paid-order flow and see the resulting order;
- unauthorized or cross-customer order access is rejected server-side;
- direct browser verification confirms SSR then hydration for public and authenticated Commerce paths.

### Phase 60: Operator shipment and whole-order refunds

Dependencies: `WBS-50-*`.

#### WBS-60-01: Deliver operator order workbench and manual shipment

Traceability: `SRS-ORD-01`, `SRS-SHP-01`, `SRS-SHP-02`, `SRS-SHP-03`, `ATP-SHP-01`, `ATP-RACE-01` (shipment-side prerequisite only), `ATP-SSR-02` (operator access branch).

Primary areas:

- `commerce-siteadmin`
- `commerce-trade`
- operator pages and Models

Tasks:

- implement tenant-scoped order list/detail and operational filtering;
- permit carrier/tracking entry only for current `paid` orders;
- atomically create the whole-order shipment and move the order to `shipped`.

Acceptance checks:

- shipment cannot be created for unpaid, cancelled, expired, refunded, `refund_requested`, or `refund_approved` orders; identical shipment data replays the existing record even after refund transitions, while conflicting data is rejected;
- customer order detail exposes shipment data only to its owner, including during and after a refund;
- no split-shipment UI or API path exists.

#### WBS-60-02: Deliver request, approval, and mock execution of refunds

Traceability: `SRS-RFD-01`, `SRS-RFD-02`, `SRS-RFD-03`, `SRS-ORD-03`, `ATP-RFD-01`, `ATP-RACE-01`, `ATP-CPN-01` (refund/redemption branch), `ATP-SNAP-01` (refund-view branch).

Primary areas:

- `commerce-payment`
- `commerce-trade`
- customer and operator refund surfaces

Tasks:

- implement customer request, operator approval/rejection, mock refund execution, and audit reason capture;
- recheck eligible refund state at approval and execution under the order lock;
- restore sold stock exactly once on a successful unshipped refund, leave shipped stock consumed, and retain coupon redemption.

Acceptance checks:

- customers can request a whole-order refund from `paid` or `shipped`, and can reapply after rejection or confirmed failure returns the order to its previous fulfilment state;
- when the refund request wins the order lock it blocks new shipment creation; when shipment wins, the waiting request can succeed without changing the shipment;
- repeated refund success does not duplicate stock restoration or transition history;
- refund does not restore a redeemed coupon.

Current A-Pay refund integration follow-up (not part of the original mock-MVP acceptance):

Traceability: `SRS-PAY-04`, `SRS-PAY-05`, `ATP-PROV-01`.

- Commit the refund linkage, provider submission state, and any authorized recovery audit before external I/O. Keep dispatch, provider queries, and explicit retries outside retryable Commerce transactions.
- Apply only verified outcomes, through the durable outbox. Require revision-scoped proof that a settlement rollback or replay cannot repeat the external refund or the Commerce effects.

### Phase 70: Migrations, integration hardening, and release acceptance

Dependencies: `WBS-20-*` through `WBS-60-*`.

#### WBS-70-01: Complete migrations and contract synchronization

Traceability: `SRS-API-01`, `SRS-API-02`, `ATP-CTR-01`.

Traceability: `SRS-DAT-03`, `SRS-DAT-04`, `SRS-NFR-04`, `ATP-SCHEMA-01`.

Tasks:

- apply the repository's file-version decision rule before each persisted-field change;
- create appropriate migration versions and schema paths;
- regenerate frontend contracts after backend changes and refresh Vona dependencies after reverse-chain changes.

Acceptance checks:

- every `meta.version.ts` change is followed by `npm run test`;
- tenant-scoped business keys are enforced by services rather than shared-database uniqueness constraints, and the initialized database has the expected ordinary lookup indexes;
- generated consumers match the current backend contract;
- no stale `.zova-rest` package masks a contract mismatch.

#### WBS-70-02: Run focused and end-to-end verification

Traceability: `SRS-NFR-03`, `ATP-TEN-01`, `ATP-AUT-01`, `ATP-ADDR-01`, `ATP-INV-01`, `ATP-TXN-01`, `ATP-CPN-01`, `ATP-FIA-01`, `ATP-SPC-01`, `ATP-SPC-02`, `ATP-SPC-03`, `ATP-SPC-04`, `ATP-SPC-05`, `ATP-PAY-01`, `ATP-EXP-01`, `ATP-SHP-01`, `ATP-RFD-01`, `ATP-RACE-01`, `ATP-SNAP-01`, `ATP-SSR-01`, `ATP-SSR-02`, `ATP-CTR-01` (release verification; implementation ownership remains with the preceding tasks).

Tasks:

- execute the focused, transaction, API, SSR, browser, and release evidence defined in `test-plan.md`;
- exercise concurrent checkout, duplicate payment/refund, unpaid expiry, coupon recovery, shipment/refund conflict, and snapshot stability;
- build both Commerce SSR/REST flavor pairs and inspect their generated site artifacts;
- run the sole managed local test-mode command, `npm run test:e2e a-commerce`, after the relevant Commerce artifacts and Vona dependencies are current; confirm exclusive ownership of the effective test database, Redis namespace, public/runtime paths, application identity, API origin, and listener before startup. Externally managed `E2E_BASE_URL` targets are unsupported.

Acceptance checks:

- every PRD and SRS traceability entry has observed evidence;
- affected flavor builds, contract synchronization, type checks, linting, formatting, and test suite checks pass;
- the complete customer and operator flow passes through the repository-managed Commerce SSR sites (`/commerce` and `/commerce-admin`) using the single local test-mode `npm run test:e2e a-commerce` command after current artifact preparation; external-target E2E is not supported or a WBS-70-02 prerequisite.

#### WBS-70-03: Establish the Coupon Template semantic form-layout reference

Traceability: `SRS-UI-04`, `ATP-FIA-01`.

Dependencies: `WBS-40-02`, `WBS-70-01`.

Primary areas:

- A-Commerce PRD/SRS semantic information-architecture requirements
- `commerce-promotion` Coupon Template Admin DTO render metadata and locales
- Coupon Template emitted-metadata contract test and Commerce Admin consumer regeneration

Tasks:

- align the Coupon Template operator scenes with `PRD-CPN-04` and `SRS-UI-04`;
- express the approved Create, Update, View, and compact list/filter information areas in Vona DTO render metadata;
- preserve the existing API, persistence, validation, authorization, and customer coupon-selection boundaries;
- add focused emitted-metadata coverage and regenerate the affected Commerce Admin contract consumer through the normal forward chain.

Acceptance checks:

- Create, Update, View, and list/filter metadata preserve their approved scene-specific information areas and field placement;
- the list filter retains one embedded filter-actions block;
- no DTO layout change alters Coupon Template API fields, persistence, authorization, or customer-page ownership;
- `ATP-FIA-01` records focused test and Commerce Admin contract-loop evidence.

#### WBS-70-04: Codify the reusable semantic-presentation contract

Traceability: `SRS-UI-05`, `ATP-SPC-01` (`ATP-FIA-01` remains the separately owned Coupon Template layout reference).

Dependencies: `WBS-10-01`, `WBS-70-03`.

Primary areas:

- A-Commerce semantic-presentation authority and traceability contracts;
- resource/scene presentation matrix and Coupon Template renderer conformance reference;
- emitted-metadata and Commerce Admin browser proof.

Tasks:

- record ADR 0003 and establish `PRD-UI-01` / `SRS-UI-05` without changing the completed Coupon Template requirement chain;
- maintain a resource/scene matrix that separates business information areas, operation DTO boundaries, render metadata, and renderer behavior;
- add semantic render metadata to the Coupon Template reference using existing shared resources where they preserve the documented meaning;
- add focused metadata and browser evidence that shared select, cents, and date controls render in the documented scenes and that presentation changes preserve API, validation, authorization, persistence, state-owner, page-owner, customer-flow, and SSR boundaries;
- regenerate paired Commerce artifacts and generated dependencies through the normal contract loop without hand-editing generated output.

Acceptance checks:

- each presentation decision names its audience, task, scene, and authoritative information area before renderer selection;
- scene-specific field differences originate in operation DTO contracts rather than visual hiding;
- Coupon Template metadata emits the approved select, cents, and date renderer semantics while retaining its existing Create, Update, View, and list/filter boundaries;
- focused emitted-schema and browser evidence pass, with `ATP-FIA-01` retained as the Coupon Template layout reference and `ATP-SPC-01` proving the reusable boundary;
- no presentation-only change alters API authority, persistence, validation, authorization, Model ownership, page ownership, customer flow, or SSR privacy.

### Phase 80: Staged semantic-presentation rollout

Dependencies: verified retained CI evidence for `WBS-70-03` and `WBS-70-04`. Each Phase-80 source slice additionally depends on retained CI evidence that verifies its predecessor; documentation-only scene-authority preparation may continue while a predecessor's CI evidence is pending.

This phase applies the reusable contract from ADR 0003 serially. It does not reopen Coupon Template scope or authorize presentation metadata to change API membership, persistence, validation, authorization, Model/page ownership, customer flow, or SSR privacy. The [semantic-presentation rollout runbook](./semantic-presentation-rollout.md) owns session handoff detail only; this WBS remains the delivery authority.

#### WBS-80-00: Establish resumable rollout controls

Traceability: `SRS-UI-05`.

Traceability exception: authority-only — The [rollout runbook](./semantic-presentation-rollout.md) retains the documentary handoff, serial review gates, and local-versus-CI closure rules; the individual rollout tasks own their runtime acceptance scenarios.

Dependencies: `WBS-70-04`.

Primary areas:

- A-Commerce planning index, WBS, test plan, progress index, and presentation-contract matrix;
- semantic-presentation rollout runbook.

Tasks:

- establish the serial Admin-first delivery sequence: Catalogue, Order, Stock, then Address;
- require a documented scene-authority and renderer-decision gate before each resource source change;
- record exact WBS status, working-tree classification, source revision, completed evidence, blocker, and one next action after every session;
- preserve baseline working-tree changes and generated-artifact ownership without cleanup, reset, stash, or hand edits.

Acceptance checks:

- every Phase-80 batch has stable WBS and ATP identifiers, explicit exclusions, local-versus-CI closure rules, and a resumable handoff record;
- the matrix, WBS, test plan, progress index, and runbook agree without creating a parallel requirements authority;
- `WBS-70-03` and `WBS-70-04` retain their verified CI closure; future presentation work must meet the same retained-evidence standard before dependent source work begins.

#### WBS-80-01: Deliver the Catalogue Admin semantic-presentation wave

Traceability: `SRS-UI-05`, `SRS-CAT-02`, `SRS-MNY-01`, `ATP-SPC-02`.

Dependencies: `WBS-80-00` and retained CI evidence for `WBS-70-03` / `WBS-70-04`.

Primary areas:

- `commerce-catalog` Category, Product, and SKU Admin entities and operation DTOs;
- generic Admin Resource generated contract consumers;
- Catalogue metadata and Commerce Admin browser evidence.

Tasks:

- execute Category, then Product, then SKU as serial sub-slices; retain CI evidence for each resource before starting the next resource's source work; `WBS-80-01` remains `in-progress` until all three resources and the batch-closing regression have retained evidence;
- document each Create, Update, View, and List/filter scene before renderer selection, including information areas, operation DTO membership, relation identity meaning, editable/readonly/derived/hidden boundaries, and customer-surface non-regression;
- use shared Basic renderers where they preserve relation, publication/lifecycle, USD-cent, date, or structured-detail semantics; follow the reverse contract loop before naming a new Commerce renderer in Vona;
- retain separate public Product DTO/API/model/page ownership and server-authoritative catalogue sellability;
- add emitted-metadata and tagged Admin-browser proof through the normal Vona-first contract loop.

Acceptance checks:

- Category, Product, and SKU Admin scenes show only the approved DTO fields in documented semantic information areas;
- SKU lifecycle and USD-cent semantics use approved localized/shared renderers without changing the lifecycle state machine or money persistence;
- relations and SKU attributes do not silently broaden DTO/API contracts; absent labels or summaries become separate contract decisions;
- focused metadata/lifecycle tests, paired Commerce Admin artifacts, dependency synchronization, typecheck, tagged browser evidence, and batch-closing clean Commerce browser evidence are recorded under `ATP-SPC-02`;
- no customer catalogue DTO, state/page owner, sellability, stock, persistence, validation, or authorization boundary changes without its own authoritative approval.

#### WBS-80-02: Deliver the Order Admin semantic workbench

Traceability: `SRS-UI-05`, `SRS-MNY-02`, `SRS-MNY-04`, `ATP-SPC-03`.

Dependencies: `WBS-80-01`.

Primary areas:

- `commerce-trade` Order Admin list/filter/View DTOs and their immutable snapshot projections;
- existing shipment/refund action renderers and Admin generic Resource consumer.

Tasks:

- establish approved Admin information areas for identity/lifecycle, money, reservation deadline, immutable address/coupon/line snapshots, shipment, and refund state;
- decide and record whether Admin View already contains the approved complete line projection before any layout work; treat a new relation/DTO field as an API-contract decision;
- preserve existing action renderers and independent server-side authorization; keep customer order state/pages and SSR-private-query behavior out of scope;
- add focused metadata/browser proof while retaining order, snapshot, shipment, refund, and race invariants.

Acceptance checks:

- presentation preserves immutable snapshots rather than substituting current related data;
- action visibility is not authorization, and no list/view change broadens an action API;
- `ATP-SPC-03` records emitted-contract, Admin runtime, and relevant lifecycle/snapshot evidence.

#### WBS-80-03: Deliver Stock Balance and Stock Audit Admin presentation

Traceability: `SRS-UI-05`, `SRS-INV-01`, `SRS-DAT-02`, `ATP-SPC-04`.

Dependencies: `WBS-80-02`.

Primary areas:

- `commerce-trade` Stock Balance and Stock Audit Admin list/filter/View DTOs;
- existing authorized stock-adjustment command and stock invariant tests.

Tasks:

- document and render SKU identity, on-hand/reserved/derived available quantities, audit operation/delta/before/after values, actor, reason, correlation, and time;
- keep Stock Audit readonly and keep Stock Balance mutation confined to the existing adjustment command;
- do not expose generated Create/Update DTOs as actions merely because they exist;
- retain focused metadata/browser proof and stock invariant coverage, including PostgreSQL contention proof whenever touched paths reach reservation/mutation behavior.

Acceptance checks:

- derived availability and immutable audit semantics remain explicit and cannot become browser authority;
- `ATP-SPC-04` records Admin contract/runtime and applicable stock regression evidence.

#### WBS-80-04: Deliver read-only Address Admin presentation

Traceability: `SRS-UI-05`, `SRS-ADR-02`, `SRS-ADR-05`, `ATP-SPC-05`, `ATP-ADDR-01` (ownership regression).

Dependencies: `WBS-80-03`.

Primary areas:

- `commerce-member` Admin Address select/view DTOs and generic Resource consumer;
- existing separate Web Address DTO/model/page contract and ownership evidence.

Tasks:

- document Admin list/filter/View information areas for recipient/contact/address summary, complete readonly detail, and dates;
- improve only the approved read-only Admin projection;
- retain the separate Web `AddressMine` DTO, model, page, route-admission, and SSR/hydration ownership unchanged;
- add emitted-metadata and browser negative proof that Admin creates no mutation controls or requests.

Acceptance checks:

- the Admin Resource remains `select`/`view` only and never merges into the Web contract;
- `ATP-SPC-05` records metadata, browser, and Address-ownership regression evidence.

#### WBS-80-07: Deliver the Product SKU matrix

Traceability: `SRS-CAT-03`, `SRS-CAT-04`, `SRS-DAT-03`, `ATP-MATRIX-01`.

Dependencies: `WBS-80-01`, `WBS-80-03`.

Implement the matrix in the Catalog Product Resource with the existing Trade adjustment service. Keep the Catalog schema at v1 and validate fresh initialization. Retain SKU lookups and the authorized separate adjustment command; remove the SKU menu. Complete the forward and reverse contract loops and retain `ATP-MATRIX-01` evidence independently of the earlier presentation baseline.

## Deferred Work Guardrail

The following are intentionally excluded from the original MVP delivery: marketplace/multi-merchant behavior, multiple warehouses, live payment provider rollout, external sales channels, percentage or stacked promotions, partial shipment, partial refund, post-shipment returns/RMA, tax and shipping-rate engines, and multi-currency selling. The A-Pay follow-up checks cover Commerce's integration with verified outcomes, not live-provider rollout or acceptance of a production payment environment. A later plan must introduce deferred capabilities as explicit domain contracts rather than silently extending an MVP workflow.

## Verification Commands for Future Implementation

Run the narrowest relevant verification first, then broaden it:

```bash
# discover/confirm command families
npm run vona :
npm run zova :

# refresh both Commerce SSR and REST artifact pairs
npm run build:zova:commerce
npm run deps:vona
npm run deps:zova

# shared checks
npm run tsc
npm run lint
npm run format
npm run test
```

A future task that changes `meta.version.ts` must run `npm run test`, because it reinitializes the test database and surfaces schema/data consistency problems.

## Traceability Matrix

| WBS task group | PRD requirements                                   | SRS contracts                                                                | Completion evidence                                                                                                                                                                   |
| -------------- | -------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WBS-20-*`     | Site isolation launch criterion                    | `SRS-API-*`, `SRS-UI-03`                                                     | `ATP-SSR-01`, `ATP-SSR-02`, `ATP-CTR-01`                                                                                                                                              |
| `WBS-30-*`     | `PRD-CAT-*`, `PRD-INV-*`                           | `SRS-CAT-*`, `SRS-INV-*`, `SRS-TEN-*`                                        | `ATP-TEN-01`, `ATP-INV-01`, `ATP-SNAP-01`                                                                                                                                             |
| `WBS-40-*`     | `PRD-ADR-*`, `PRD-ORD-*`, `PRD-CPN-*`, `PRD-INV-*` | `SRS-ADR-*`, `SRS-ORD-*`, `SRS-CPN-*`, `SRS-TEN-*`, `SRS-TXN-*`, `SRS-MNY-*` | Phase-40-owned branches of `ATP-ADDR-01`, `ATP-TEN-01`, `ATP-AUT-01`, `ATP-INV-01`, `ATP-TXN-01`, `ATP-CPN-01`, `ATP-EXP-01`, `ATP-SNAP-01`, `ATP-SSR-01`, `ATP-SSR-02`, `ATP-CTR-01` |
| `WBS-50-*`     | `PRD-PAY-*`, `PRD-ORD-*`                           | `SRS-PAY-*`, `SRS-AUT-*`                                                     | `ATP-PAY-01`, `ATP-EXP-01`                                                                                                                                                            |
| `WBS-60-*`     | `PRD-SHP-*`, `PRD-RFD-*`                           | `SRS-SHP-*`, `SRS-RFD-*`, `SRS-PAY-*`                                        | `ATP-SHP-01`, `ATP-RFD-01`, `ATP-RACE-01`                                                                                                                                             |
| `WBS-70-03`    | `PRD-CPN-04`                                       | `SRS-UI-04`                                                                  | `ATP-FIA-01`                                                                                                                                                                          |
| `WBS-70-04`    | `PRD-UI-01`                                        | `SRS-UI-05`                                                                  | `ATP-SPC-01`, with `ATP-FIA-01` as the Coupon Template reference                                                                                                                      |
| `WBS-80-00`    | `PRD-UI-01`                                        | `SRS-UI-05`                                                                  | Runbook, aligned WBS/matrix/test/progress controls, and retained CI closure state for the Coupon Template reference                                                                   |
| `WBS-80-01`    | `PRD-CAT-*`, `PRD-UI-01`                           | `SRS-CAT-*`, `SRS-MNY-01`, `SRS-UI-05`                                       | `ATP-SPC-02`, plus preserved catalogue/tenant/lifecycle evidence                                                                                                                      |
| `WBS-80-02`    | `PRD-ORD-*`, `PRD-UI-01`                           | `SRS-ORD-*`, `SRS-MNY-02`–`SRS-MNY-04`, `SRS-UI-05`                          | `ATP-SPC-03`, plus preserved order/snapshot/shipment/refund evidence                                                                                                                  |
| `WBS-80-03`    | `PRD-INV-*`, `PRD-UI-01`                           | `SRS-INV-*`, `SRS-DAT-02`, `SRS-UI-05`                                       | `ATP-SPC-04`, plus preserved stock balance/audit/reservation evidence                                                                                                                 |
| `WBS-80-04`    | `PRD-ADR-*`, `PRD-UI-01`                           | `SRS-ADR-01`–`SRS-ADR-07`, `SRS-UI-05`                                       | `ATP-SPC-05`, plus `ATP-ADDR-01`                                                                                                                                                      |
| `WBS-70-*`     | All PRD requirements                               | All applicable SRS contracts                                                 | All applicable `ATP-*` evidence and release gates                                                                                                                                     |

## Related Records

- [A-Commerce internal planning index](./README.md)
- [Product Requirements Document](./prd.md)
- [Software Requirements Specification](./srs.md)
- [Test Strategy and Acceptance Plan](./test-plan.md)
- [ADR 0001: Establish A-Commerce MVP Boundaries](./decisions/0001-mvp-boundaries.md)
- [ADR 0003: Establish Semantic Presentation Contracts](./decisions/0003-semantic-presentation-contracts.md)
- [Presentation contracts](./presentation-contracts.md)
- [Semantic-presentation rollout](./semantic-presentation-rollout.md)
- [Form Layout Guide](../../repo-docs/frontend/form-layout-guide.md)
- [Suite and module guidance](../../repo-docs/fullstack/suites-and-modules.md)
- [Contract-loop playbook](../../repo-docs/fullstack/contract-loop-playbook.md)
