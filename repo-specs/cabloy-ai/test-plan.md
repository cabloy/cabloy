# Cabloy AI Test Strategy and Acceptance Plan

## Purpose and Authority

This plan defines executable proof for the bounded Cabloy AI MVP. The [PRD](./prd.md) owns product outcomes, the [SRS](./srs.md) owns technical contracts, and [pdp-wbs.md](./pdp-wbs.md) owns sequencing. Existing progress entries are historical evidence observations; this document does not upgrade them or create new evidence IDs.

## Scope, Quality Priorities, and Risk

Verification covers configuration resolution, instance/user isolation, registered-scene invocation, durable turn admission/finalization, native streaming and cancellation, generated contracts, and the authenticated session-SSR chat page. It does not qualify live-provider billing, external MCP/tools, agent/proposal/image scope, production credential provisioning, or a new management UI.

## Verification Model

- **Narrow:** managed backend configuration/domain/native HTTP tests for the changed owner and invariant.
- **Contract:** affected OpenAPI generation, all four recorded paired SSR/REST builds, Vona dependency synchronization, and shared typechecking when contracts or frontend metadata change.
- **Full connected slice:** managed browser scenarios, documentation build, focused formatting/whitespace checks, and lightweight/full specification audit as applicable.

All tests use synthetic or managed fixtures. No paid provider request is required for deterministic acceptance. Live-provider observations in `progress.md` remain separately authorized historical records and do not replace these scenarios.

## Test Levels and Ownership Locations

| Level                      | Ownership                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------- |
| Configuration/facade       | Vona `cabloy-ai` module managed tests                                                          |
| Durable domain/native HTTP | Vona `cabloy-ai` module managed tests and native stream tests                                  |
| Contract/build             | Zova module OpenAPI configuration, four affected SSR/REST pairs, `deps:vona`, shared typecheck |
| Browser/SSR                | `repo-e2e/specs/cabloy-ai.spec.ts` and the managed server/browser harness                      |

## Fixtures, Cleanup, Privacy, and Data Minimization

Use separate synthetic instances/users, managed provider/model/scene fixtures, request keys, conversations, and bounded streams. Tests must remove owned configuration and chat rows in `finally` boundaries and must not retain credentials, raw provider responses, tokens, private prompts, or customer data. Retained output is redacted and revision-scoped.

## Evidence Record

Each accepted scenario records source revision, environment/database/flavors, exact command or browser procedure, observed result, and a redacted artifact location. Existing progress rows may be cited as historical evidence; no placeholder evidence file is created by this plan.

## Acceptance Scenario Catalogue

### ATP-AI-CONFIG-01: Resolve code and sparse configuration safely

Setup:

- Prepare code-owned provider/model/scene definitions and instance-local sparse override/reset fixtures using managed Vona contexts.

Procedure:

- Exercise code-only resolution, sparse override/reset, database-only provider/model, invalid/disabled references, registered-scene enforcement, secret-path validation, and a fresh read after writes.

Expected result:

- Effective configuration is correct per instance; defaults are not materialized; invalid references fail; only the approved API-key path may persist a credential; no secret appears in serialized invocation/chat output.

Minimum proof:

- Retain focused managed test result, source revision, instance fixture identities in redacted form, and assertion output showing merge/reset and no-default-write behavior.

Traceability: `PRD-AI-CONFIG-01`, `SRS-AI-CONFIG-01`, `SRS-AI-INVOKE-01`, `WBS-AI-10-01`.

### ATP-AI-AUTH-01: Enforce instance and user isolation

Setup:

- Prepare separate active instances and authenticated users with private conversations and configuration rows.

Procedure:

- Attempt owned, cross-user, cross-instance, forged-owner, arbitrary-model, and trusted-option requests through the managed action/API boundary.

Expected result:

- Only the server-derived active instance and Passport user authorize access; foreign resources and client-selected authority are denied or absent; secret-bearing configuration remains redacted.

Minimum proof:

- Retain focused authorization test results, redacted request classifications, source revision, and cleanup confirmation.

Traceability: `PRD-AI-ISOLATION-01`, `SRS-AI-AUTH-01`, `WBS-AI-10-01`, `WBS-AI-20-01`.

### ATP-AI-INVOKE-01: Invoke a registered scene with SDK-compatible semantics

Setup:

- Register the deterministic official SDK mock and one code-owned scene with safe model identity.

Procedure:

- Create the asynchronous facade binding, call `generateText`, and consume `streamText` through the managed invocation path.

Expected result:

- Only the registered scene executes; generation and streaming follow the SDK v7 contract; provider/model identity is safe and credentials/provider metadata do not leak.

Minimum proof:

- Retain focused invocation test output, mock/provider classification, source revision, and redacted assertions for generation and stream completion.

Traceability: `PRD-AI-INVOKE-01`, `SRS-AI-INVOKE-01`, `WBS-AI-10-01`.

### ATP-AI-TURN-01: Admit and finalize one durable turn

Setup:

- Prepare one conversation, competing request contexts, duplicate request keys, changed-payload fingerprints, and a deterministic provider mock.

Procedure:

- Submit duplicate same-key requests, a changed-payload conflict, competing turns, a normal completion, and a late result after terminal fencing.

Expected result:

- The same key replays without a second provider call; changed payload is rejected; at most one competing turn is admitted; terminal result and usage are persisted once; late results cannot overwrite a newer run and unavailable usage remains unknown.

Minimum proof:

- Retain managed domain/native test output, provider-call count assertions, final status/history projection, source revision, and cleanup confirmation.

Traceability: `PRD-AI-TURN-01`, `SRS-AI-TURN-01`, `WBS-AI-20-01`.

### ATP-AI-STREAM-01: Reconcile native streaming, failure, and cancellation

Setup:

- Start a managed authenticated HTTP chat request with a deterministic incremental stream and controlled cancellation, disconnect, deadline, and error paths.

Procedure:

- Parse native `text/event-stream` `data:` chunks, observe incremental prefixes before finish, then exercise cancellation/failure paths and inspect durable finalization.

Expected result:

- The wire uses the expected UI-message stream protocol without a JSON envelope for normal streaming; incremental chunks arrive before terminal finish; errors, disconnects, deadlines, and Stop reconcile to terminal durable state before disposal; incomplete turns are not recorded as completed history.

Minimum proof:

- Retain native HTTP test result, protocol/header classification, terminal status and history assertions, source revision, and redacted artifact location.

Traceability: `PRD-AI-STREAM-01`, `PRD-AI-TURN-01`, `SRS-AI-STREAM-01`, `SRS-AI-TURN-01`, `WBS-AI-20-01`, `WBS-AI-30-01`.

### ATP-AI-BROWSER-01: Verify the connected session-SSR chat slice

Setup:

- Start the managed Vona integrated SSR server with existing managed fixtures and an authenticated browser session.

Procedure:

- Send a chat, observe multiple incremental texts, reload saved history, use Stop/reconciliation and a later successful turn, switch conversations, dispose the page, and inspect session-SSR hydration/page errors.

Expected result:

- The page renders private session data safely, preserves hydration equivalence, shows incremental output, reconciles Stop, reloads history, and prevents stale text from a previous stream after switching or disposal.

Minimum proof:

- Retain the managed browser result, browser scenario names/count, affected paired build and dependency-sync outputs, shared typecheck/docs-build results, source revision, and redacted artifact location.

Traceability: `PRD-AI-CHAT-01`, `PRD-AI-STREAM-01`, `SRS-AI-FE-01`, `SRS-AI-STREAM-01`, `WBS-AI-30-01`.

## Contract, SSR, Browser, and Integration Procedures

When backend contracts or frontend metadata change, regenerate generated consumers from OpenAPI truth, build each affected SSR/REST pair, run `npm run deps:vona`, then run the managed browser scenarios. A REST-only build is insufficient. The `chat` route remains `requiresAuth: true` with `ssrProfile: 'session'` and no new site/locale route authority.

## Commands

Use the repository's observed managed commands, including focused module tests, `npm run tsc:vona`, affected paired Zova build wrappers, `npm run deps:vona`, `npm run test:e2e cabloy-ai`, `npm run docs:build`, and `npm run spec:check -- cabloy-ai`. Exact command evidence is recorded by execution, not invented here.

## Release Closure Gate

Do not claim release closure from a structural audit, chart, mock provider, or source observation alone. Live-provider compatibility, production credentials, billing, tools/MCP, agent/proposal/image scope, and deployment approval remain separate gates.

## Related Records

- [Cabloy AI PRD](./prd.md)
- [Cabloy AI SRS](./srs.md)
- [Cabloy AI delivery plan](./pdp-wbs.md)
- [ADR 0001](./decisions/0001-cabloy-ai-boundary.md)
