# Cabloy AI Responses Tool Continuation Investigation

**Scope:** Cabloy Basic, Admin Chat on Zova standalone SSR, 2026-11-26. The tested connection used the built-in `openai` factory and OpenAI Responses (`POST /responses`), not the `openaiCompatible` Chat Completions adapter. The installed versions were AI SDK `7.0.173` and `@ai-sdk/openai` `4.0.118`.

**Decision:** Keep `store: false` for OpenAI Responses Chat turns with an available Controller tool catalog, and keep the continuation streaming. The first change addresses a demonstrated request-compatibility failure. The timing evidence does not justify a switch to non-streaming, a retry, or a larger turn deadline.

## Incident and compatibility fix

In `/admin/cabloy/ai/chat`, the prompt `当前有多少学生` showed `training-student_student_aggregate` as completed, then displayed a request failure without an assistant answer. The read-only Student aggregate ran in process under the active instance and inherited Student `select` authorization; it was not a remote MCP call. The badge proved that the Controller Action finished, not that the model or Chat turn finished. The browser's Chat SSE connection opened with HTTP 200, but the upstream model continuation returned HTTP 502 and the durable run settled as `failed/chat_failed`.

With default Responses storage behavior, the SDK can serialize earlier assistant output as `item_reference`. The fix sends self-contained continuation context with `providerOptions.openai.store: false`, preserving the matching `function_call` and `function_call_output`. It is scoped to the built-in `openai` factory in tool-enabled Chat; it does not change the generic invocation default or rerun the tool. The focused regression uses a fixture gateway that rejects `item_reference` and verifies two model requests, the inline context and matching call/result, one completed tool action, and a persisted final answer. The fixture demonstrates the compatibility mechanism; the real gateway's internal reason for the original 502 was not independently established.

A real Chrome run on the fixed source returned the independently verified count, ended in durable `completed` without a warning, and still showed the answer after reload. Other live runs on the same source remained slow or timed out. Do not treat the successful run as proof of reliable latency.

## Real Chrome: where the turn waited

Three sequential sends used the original prompt and fresh conversations. Model header timings start when the corresponding request body was sent; the browser timings start at Chat send.

| Turn | First model → headers | Student Action | Continuation → headers | After continuation headers                                                           | Browser outcome                           |
| ---- | --------------------: | -------------: | ---------------------: | ------------------------------------------------------------------------------------ | ----------------------------------------- |
| 1    |              37.586 s |          15 ms |               10.864 s | Stream ended 2.911 s later                                                           | Answer at 54.584 s; completed at 59.597 s |
| 2    |              10.544 s |          11 ms |               11.383 s | One SSE body chunk, then 34.991 s with no further bytes before abort; no answer text | `interrupted/chat_timeout` at 60.056 s    |
| 3    |              12.833 s |           9 ms |               27.929 s | Stream ended 2.672 s later                                                           | Answer at 46.400 s; completed at 51.405 s |

The browser SSE opened in 134–210 ms, the continuation was dispatched 5–10 ms after tool completion, and durable settlement took 38–50 ms. Those application stages were not the dominant delay in these samples. Model/gateway waits occurred both before headers and, in the timed-out run, after headers and initial data. The evidence does not identify whether the latter was model generation, gateway/proxy forwarding or buffering, or a connection issue. Title generation added about five seconds **after** the durable answer had been emitted in the successful turns; it delayed the terminal event but did not cause the missing answer.

## Black-box comparison without gateway logs

From the Vona host, resolve `cabloy-ai:default` in the same Admin Chat instance through the normal configuration service. This preserves the effective gateway, model, credential, and transport headers without assuming that the provider alias names the factory. The local preflight verified one synthetic read-only function call and its matching output, no stored references, and `store: false`. No real Chat history or Student data was sent, and no Controller Action was invoked. The requests used identical headers and bodies apart from `stream`. Three pairs ran sequentially in stream-first, JSON-first, stream-first order, with an equal 60-second standalone limit and no retries.

| Pair | Streaming: request sent → headers | Streaming: first answer / end | Non-streaming: request sent → headers | Non-streaming: complete JSON |
| ---- | --------------------------------: | ----------------------------: | ------------------------------------: | ---------------------------: |
| 1    |                          27.653 s |           28.341 s / 28.479 s |                               9.743 s |                     12.757 s |
| 2    |                          11.024 s |           12.613 s / 13.203 s |                              52.980 s |                     53.553 s |
| 3    |                          10.580 s |           11.895 s / 11.896 s |                              43.057 s |                     43.749 s |

The first-answer, end, and complete-JSON columns are measured from probe start, not from body sent. All six returned HTTP 200, produced the expected answer, and completed within the standalone limit. Every stream began with `response.created`; answer text followed within about 1.02 s of headers. The original SSE stall did not recur. Non-streaming was faster in one pair and slower in two; its two longest waits occurred before response headers. Three pairs are not enough to estimate failure rates or rule out an intermittent SSE-specific problem. Moreover, the live Chat deadline is **60 seconds for the whole turn**: a standalone continuation can complete under 60 seconds and still exceed what remains after the first model step.

## How to investigate a recurrence

1. Correlate browser send, tool progress, and durable Chat status with **upstream** request-body-sent, response headers, first transport body data, first parsed SSE event, first answer text, and terminal event. Do not count a heartbeat, HTTP 200, or `response.created` as an answer. Keep title generation separate when reading terminal timing.
2. If logs are available, correlate a slow request across the gateway's upstream and downstream boundaries. If they are unavailable, use a small, sequential, matched comparison with synthetic tool context and the active configuration. Keep options and budgets equal; distinguish HTTP/provider errors, incomplete responses, and timeouts rather than collapsing them into one failure counter. Retain only timing, protocol, and outcome summaries, not credentials, headers, raw payloads, model output, or machine-local paths.
3. Reconsider a non-streaming final-answer step only if a follow-up comparison repeatedly shows streaming-only failures under a realistic remaining turn budget. Preserve Controller tool execution, explicit confirmation for writes, visibility/disclosure checks, and durable settlement before final answer emission. Do not retry the whole turn: an already completed action must not run again as a side effect of diagnosing a provider failure.

## Source references

- [Chat execution and durable outcome handling](../../vona/src/suite-vendor/cabloy-ai/modules/cabloy-ai/src/service/run.ts)
- [Instance-scoped scene, model, and provider resolution](../../vona/src/suite-vendor/cabloy-ai/modules/cabloy-ai/src/service/configuration.ts)
- [Conversation title generation](../../vona/src/suite-vendor/cabloy-ai/modules/cabloy-ai/src/service/conversation.ts)
- [Authorized Controller tool and Responses continuation regression](../../vona/src/suite-vendor/a-test/modules/test-ai/test/agent.test.ts)
- [Configure Providers & Models](../../repo-docs/ai/ai-providers-and-models.md) and [Chat streaming diagnostics](../../repo-docs/ai/ai-private-chat.md#diagnosing-text-that-appears-only-at-completion)
