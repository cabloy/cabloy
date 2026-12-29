# ADR 0001: Establish Cabloy AI MVP Boundaries

## Status

Proposed.

## Context

The Cabloy Basic repository contains a backend and frontend `cabloy-ai` suite with provider configuration, AI SDK invocation, durable private chat, and a session-SSR chat page. The existing README approves a bounded connected MVP and explicitly excludes management pages, tool execution, external MCP, workflow engines, background/resumable execution, and extra client/configuration caches.

The current source also contains agent, proposal, image, and administrative configuration surfaces. Their presence is an observed implementation fact, not approval to expand this product baseline. A separate scope decision is required before those surfaces can be mapped to product requirements or acceptance scenarios.

## Decision

Keep one provider-neutral `cabloy-ai` suite boundary with one Vona backend module and one Zova frontend module. Vona remains authoritative for provider/model/scene configuration, execution, durable conversation state, turn admission, and terminal finalization. Zova owns the authenticated session-SSR page, generated API consumers, history/query state, transient stream state, and lifecycle reconciliation.

Reuse Cabloy's existing instance and Passport user boundaries. Do not create a new tenant, identity, or SSR Site authority. Keep the `chat` route authenticated with session SSR and preserve the existing four-flavor composition. The MVP product authority is limited to the six requirements in [prd.md](../prd.md); observed agent/proposal/image/admin code remains outside this baseline until separately reconciled.

## Consequences

- Configuration, invocation, durable turn, native stream, and browser lifecycle contracts must remain traceable through PRD, SRS, WBS, and ATP.
- Deterministic managed mocks can establish the connected slice but do not establish live-provider billing or production credential readiness.
- Existing source surfaces outside the baseline must not be silently advertised as accepted MVP behavior.
- Any future expansion requires a new bounded planning change and corresponding requirements, contracts, delivery tasks, and acceptance scenarios.

## Open Gates

- Explicit design disposition for agent/proposal/image/admin surfaces outside this MVP.
- Revision-scoped evidence locations for any future execution or release claim.
- Separate live-provider and deployment approval where applicable.

## Related Records

- [Cabloy AI README](../README.md)
- [Cabloy AI PRD](../prd.md)
- [Cabloy AI SRS](../srs.md)
- [Cabloy AI delivery plan](../pdp-wbs.md)
- [Cabloy AI acceptance plan](../test-plan.md)
