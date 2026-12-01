# Cabloy AI SDK, Agents, and Chat Guide

<a id="cabloy-ai-guide"></a>

Cabloy AI integrates AI SDK v7 with Vona. Business modules can generate text or run a bounded Agent through an AI Scene; the built-in private Chat adds saved conversations and user review of proposed writes. The backend owns model configuration, credentials, and instance-scoped execution records. The browser uses generated JSON APIs and the SDK UI Message Stream protocol; it never receives provider credentials.

## Choose a guide

- [**Configure Providers & Models**](/ai/ai-providers-and-models): Connect a provider, choose a model, and manage server-side configuration.
  - <a id="ai-sdk-configuration-ownership"></a><a id="configuration-ownership"></a>[AI SDK configuration ownership](/ai/ai-providers-and-models#ai-sdk-configuration-ownership)
  - <a id="configure-a-deployment"></a>[Configure a deployment](/ai/ai-providers-and-models#configure-a-deployment)
  - <a id="shared-base-configuration"></a>[Shared base configuration](/ai/ai-providers-and-models#shared-base-configuration)
  - <a id="openai-endpoint-compatibility"></a>[OpenAI endpoint compatibility](/ai/ai-providers-and-models#openai-endpoint-compatibility)
  - <a id="sparse-overrides"></a>[Sparse overrides](/ai/ai-providers-and-models#sparse-overrides)
  - <a id="keep-sdk-option-layers-separate"></a>[Keep SDK option layers separate](/ai/ai-providers-and-models#keep-sdk-option-layers-separate)
  - <a id="credentials"></a>[Credentials](/ai/ai-providers-and-models#credentials)
- <a id="ai-sdk-and-scene-calls"></a><a id="scene-calls"></a>[**Generate Text with AI Scenes**](/ai/ai-scenes): Register a business Scene, then generate or stream text with per-step limits.
- [**Run a Tool-Enabled Agent**](/ai/ai-agents): Run a bounded tool loop in backend code. The caller is responsible for authorization, disclosure, and any required user review.
  - <a id="select-local-tools-in-backend-code"></a>[Select local tools in backend code](/ai/ai-agents#select-local-tools-in-backend-code)
- <a id="private-chat"></a>[**Use Private Chat**](/ai/ai-private-chat): Open a private conversation and understand how Chat streams and saves replies.
  - <a id="run-behavior"></a>[Run behavior](/ai/ai-private-chat#run-behavior)
  - <a id="streaming-integration"></a>[Streaming integration](/ai/ai-private-chat#streaming-integration)
  - <a id="tune-the-chat-budgets"></a><a id="tune-the-chat-step-and-output-budgets"></a>[Tune the Chat budgets](/ai/ai-private-chat#tune-the-chat-budgets)
  - <a id="diagnosing-text-that-appears-only-at-completion"></a>[Diagnosing text that appears only at completion](/ai/ai-private-chat#diagnosing-text-that-appears-only-at-completion)
- <a id="local-controller-tools-in-cabloy-basic-admin-chat"></a>[**Use Controller Tools in Chat**](/ai/ai-chat-controller-tools#local-controller-tools-in-chat): Read business records, review proposed writes, and see which Actions were executed.
  - <a id="upload-an-image-in-chat"></a>[Upload an image in Chat](/ai/ai-chat-controller-tools#upload-an-image-in-chat)

Chat calls eligible Controller Actions in-process. It does not require an MCP connection or token. For external clients, see the [MCP Integration Guide](/mcp/mcp-guide).

## Verification and limitations

Managed regressions use the AI SDK mock for scripted tool and browser flows. An ordinary Chat regression uses the OpenAI-compatible adapter with a test-only Fetch transport. Both use synthetic data and isolated test resources and do not contact a provider. See [Repository Scripts](/reference/repo-scripts) for isolated tests and paired frontend builds.

<a id="explicit-live-provider-chat-qualification"></a>

Real-provider interoperability and credential provisioning require separate authorized verification and may incur charges. The opt-in [live-provider Chat qualification procedure](https://github.com/cabloy/cabloy/blob/main/repo-docs-internal/architecture/cabloy-ai-live-provider-chat-qualification.md) is maintained in the Cabloy Basic repository.

Cabloy AI does not provide arbitrary MCP connections, writes outside registered Controller Actions, a workflow engine, provider management pages, general-purpose attachments, retrieval, stream reconnection, or background continuation.
