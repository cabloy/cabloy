# Cabloy AI Product Requirements Document

## Purpose and Authority

This PRD records the approved bounded Cabloy Basic AI MVP. It preserves the existing scope and acceptance in [README.md](./README.md); technical contracts belong to [srs.md](./srs.md), delivery sequencing belongs to [pdp-wbs.md](./pdp-wbs.md), and executable proof belongs to [test-plan.md](./test-plan.md).

## Product Goals and Boundaries

The MVP provides provider-neutral AI SDK v7 scene calls and authenticated private text chat. It reuses Cabloy instance and identity boundaries, supports deterministic local verification, and does not become an administration, tools, MCP, workflow, background-job, or resumable-stream product.

## Product Requirements

- **PRD-AI-CONFIG-01**: Authorized deployment/code configuration and instance-local sparse overrides can resolve named providers, models, and code-owned scenes; overrides can be reset without materializing code defaults into configuration tables. Traceability: `SRS-AI-CONFIG-01`.
- **PRD-AI-ISOLATION-01**: AI configuration and private conversation resources remain isolated by active Cabloy instance and explicit authenticated user ownership; clients cannot choose the owner, tenant, arbitrary model, or trusted SDK options, and provider secrets never appear in chat responses, SSR transfer, logs, or execution records. Traceability: `SRS-AI-AUTH-01`.
- **PRD-AI-INVOKE-01**: A registered code-owned scene can create a bound asynchronous invocation with SDK-compatible `generateText` and `streamText` behavior, using safe model identity and redacted provider configuration. Traceability: `SRS-AI-INVOKE-01`.
- **PRD-AI-TURN-01**: Each conversation admits at most one active turn; duplicate request keys replay the existing result, conflicting fingerprints are rejected, provider work is fenced, and terminal result and usage state are persisted without late-result overwrite. Traceability: `SRS-AI-TURN-01`.
- **PRD-AI-STREAM-01**: Authenticated chat sends deliver incremental UI-message stream data over the native HTTP transport and reconcile errors, disconnects, deadlines, cancellation, and final durable state before request disposal. Traceability: `SRS-AI-STREAM-01`.
- **PRD-AI-CHAT-01**: An authenticated session-SSR chat page supports send, incremental output, history reload, Stop/reconciliation, retry, conversation switching, and disposal without stale stream text or hydration leakage. Traceability: `SRS-AI-FE-01`.

## Scope and Exclusions

In scope are the existing backend `cabloy-ai` module, frontend `cabloy-ai` module, provider/configuration facade, durable private chat records, generated API consumers, and one session-SSR chat page. Excluded are management pages, tool execution, external MCP, workflow engines, background or resumable execution, extra client/configuration caches, and new site or tenant authorities.

## Related Records

- [Cabloy AI MVP README](./README.md)
- [Cabloy AI Software Requirements Specification](./srs.md)
- [Cabloy AI Delivery Plan](./pdp-wbs.md)
- [Cabloy AI Test Strategy and Acceptance Plan](./test-plan.md)
- [ADR 0001: Cabloy AI boundaries](./decisions/0001-cabloy-ai-boundary.md)
