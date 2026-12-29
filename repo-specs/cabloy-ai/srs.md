# Cabloy AI Software Requirements Specification

## Purpose and Authority

This SRS translates the bounded Cabloy AI MVP in [prd.md](./prd.md) into technical contracts. Backend source truth is the Vona `cabloy-ai` module; frontend page/query/stream state is owned by the Zova `cabloy-ai` module. The current source also contains agent, proposal, image, and administrative configuration surfaces; those are observed implementation facts outside this MVP baseline and require separate scope reconciliation before they can be treated as product requirements.

## System Context and Ownership

The observed backend module is `vona/src/suite-vendor/cabloy-ai/modules/cabloy-ai/` (`vona-module-cabloy-ai`); the observed frontend module is `zova/src/suite/cabloy-ai/modules/cabloy-ai/` (`zova-module-cabloy-ai`). The connected composition is present in the four recorded flavors `cabloyBasicWeb`, `cabloyBasicAdmin`, `cabloyCommerce`, and `cabloyCommerceAdmin`. No new tenant, identity, or SSR site authority is introduced by this MVP.

## Configuration and Invocation Contracts

- **SRS-AI-CONFIG-01**: Vona owns provider factory registration, code defaults, named `aiProviders`/`aiModels`, code-owned `AiScene` identities, and instance-local sparse override/reset resolution. Configuration reads must not materialize code defaults into tables; trusted configuration may carry the exact persisted `options.apiKey` path, while untrusted responses and execution records exclude secrets. Traceability: `PRD-AI-CONFIG-01`, `PRD-AI-ISOLATION-01`, `WBS-AI-10-01`, `ATP-AI-CONFIG-01`.
- **SRS-AI-AUTH-01**: The server derives active instance and authenticated user from Cabloy context and Passport. Requests cannot choose owner, tenant, arbitrary model, or trusted SDK options; conversation, message, run, and usage access is owner- and instance-scoped, and secret-bearing configuration is redacted at chat, SSR, logging, and durable-execution boundaries. Traceability: `PRD-AI-ISOLATION-01`, `WBS-AI-10-01`, `WBS-AI-20-01`, `ATP-AI-AUTH-01`.
- **SRS-AI-INVOKE-01**: `AiScene` is code-owned and only registered scenes may execute. Asynchronous facade creation returns a bound invocation exposing SDK-compatible `generateText` and `streamText` semantics with safe provider/model identity and provider-factory validation. Traceability: `PRD-AI-INVOKE-01`, `WBS-AI-10-01`, `ATP-AI-INVOKE-01`.

## Durable Turn and Streaming Contracts

- **SRS-AI-TURN-01**: Vona owns conversation, message, run, and usage persistence. A conversation admits one active turn; request-key plus input fingerprint provides idempotent replay or explicit conflict; provider I/O remains outside short prepare/finalize boundaries; terminal finalization is fenced so late results cannot overwrite a newer run, and usage is persisted only when available. Traceability: `PRD-AI-TURN-01`, `PRD-AI-ISOLATION-01`, `WBS-AI-20-01`, `ATP-AI-TURN-01`, `ATP-AI-AUTH-01`.
- **SRS-AI-STREAM-01**: The authenticated chat endpoint emits native `text/event-stream` UI-message chunks without a JSON envelope. Error, disconnect, deadline, and cancellation paths join the request's native lifetime and finalize the durable run before disposal; incomplete turns remain non-completed history. Traceability: `PRD-AI-STREAM-01`, `PRD-AI-TURN-01`, `WBS-AI-20-01`, `WBS-AI-30-01`, `ATP-AI-STREAM-01`.

## Frontend and SSR Contracts

- **SRS-AI-FE-01**: Zova `ModelChat` owns history queries, transient stream state, reconciliation, and conversation selection; generated API consumers remain contract-derived. The `chat` route requires authentication and uses session SSR. Send, incremental rendering, Stop/retry, history reload, conversation switching, and disposal must preserve hydration equivalence and prevent stale text from an older stream. Traceability: `PRD-AI-CHAT-01`, `PRD-AI-STREAM-01`, `WBS-AI-30-01`, `ATP-AI-BROWSER-01`.

## Observed Boundary Outside This MVP

The current source contains agent/tool, proposal/image, and administrative configuration code paths and related tests. These observations do not add PRD requirements, WBS scope, or ATP closure to this record. A future maintenance decision must reconcile whether those capabilities are part of a separate suite increment, retained compatibility surface, or deferred scope.

## Related Records

- [Cabloy AI PRD](./prd.md)
- [Cabloy AI delivery plan](./pdp-wbs.md)
- [Cabloy AI acceptance plan](./test-plan.md)
- [ADR 0001: Cabloy AI boundaries](./decisions/0001-cabloy-ai-boundary.md)
