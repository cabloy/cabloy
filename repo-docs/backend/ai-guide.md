# Cabloy AI SDK, Agents, and Chat Guide

This guide covers Cabloy's AI SDK integration, bounded Agent execution, and authenticated private Chat. It explains provider and model configuration, business Scenes, tool-enabled Agent runs, Chat history and streaming, confirmed Controller Tool actions, and their verification boundaries.

Cabloy AI integrates AI SDK v7 with Vona's module configuration, bean scenes and instance-scoped persistence. Its first delivery provides reusable text generation, bounded tool loops and a private Zova Chat page, without requiring a provider administration page.

The backend and frontend each have one `cabloy-ai` module inside the `cabloy-ai` suite. The backend owns credentials, effective model configuration and execution records. The browser consumes generated JSON APIs and the SDK UI Message Stream protocol; it never receives provider credentials.

Agent execution is bounded by the configured Scene limits, current user authorization, available Controller Tools, and explicit confirmation rules. Cabloy AI is not a general-purpose workflow engine or arbitrary MCP runtime. To connect an external agent client instead, see the [MCP Integration Guide](/mcp/mcp-guide).

Jump to [provider and model configuration](#ai-sdk-configuration-ownership), [Scene calls and Agent execution](#ai-sdk-and-scene-calls), or [private Chat](#private-chat).

## AI SDK configuration ownership

```text
providerFactories (code)
  → aiProviders (configuration + instance DB overrides)
  → aiModels (configuration + instance DB overrides)
  → AiScene (code registration + instance configuration/DB overrides)
  → this.bean.ai.create(...)
```

| Layer               | Meaning                                               | Database behavior                                                               |
| ------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------- |
| `providerFactories` | Trusted SDK provider creation functions               | Cannot be registered or replaced by database rows                               |
| `aiProviders`       | Named provider connections and connection options     | Override a configured connection or add a connection using a registered factory |
| `aiModels`          | Named language models and generation defaults         | Override a configured model or add a model referencing an effective provider    |
| `AiScene`           | Code-owned business scene and default model selection | Override a registered scene; cannot create a new scene                          |

A deployment can run entirely from code configuration. Reading configuration does not create corresponding database rows. Ordinary persisted conversation/run records are separate from configuration records.

### Configure a deployment

The module registers `openai`, `anthropic` and `openaiCompatible` factories but intentionally ships no production model ID or credential. For a single default connection, supply these backend environment variables through your deployment configuration:

| Variable                      | Module configuration target           | Default when unset or empty                                                                                |
| ----------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `AI_PROVIDER_DEFAULT_FACTORY` | `aiProviders.default.factory`         | Unset; choose `openai`, `anthropic` or `openaiCompatible`, or another registered factory                   |
| `AI_PROVIDER_DEFAULT_BASEURL` | `aiProviders.default.options.baseURL` | Unset; SDK default for `openai`/`anthropic`; required for `openaiCompatible`                               |
| `AI_PROVIDER_DEFAULT_APIKEY`  | `aiProviders.default.options.apiKey`  | Unset; `openai` and `anthropic` require an effective configured key; compatible endpoints may allow no key |
| `AI_MODEL_DEFAULT_PROVIDER`   | `aiModels.default.provider`           | `default`                                                                                                  |
| `AI_MODEL_DEFAULT_MODELID`    | `aiModels.default.modelId`            | Unset; choose a model supported by the selected provider                                                   |

The factory name selects an entry in `providerFactories`; the model's provider name references a connection in `aiProviders`. They are different identities. For example, set `AI_PROVIDER_DEFAULT_FACTORY` to `anthropic` and `AI_MODEL_DEFAULT_MODELID` to `claude-opus-5`, and supply the key through `AI_PROVIDER_DEFAULT_APIKEY`. Leave `AI_MODEL_DEFAULT_PROVIDER` unset to use the `default` connection. Changing it does not create a connection: the referenced connection must already be defined in application/instance configuration or the instance's provider table.

Environment values become module defaults during startup configuration assembly. Application module configuration, instance configuration and then AI-specific database overrides take precedence. Changing the deployment environment requires restarting the affected backend process; a new scene invocation alone does not reload environment configuration. Database changes, in contrast, are resolved by a newly created invocation. In managed test mode, the module substitutes its mock factory, test key and test model before later application/instance overrides.

Installing the suite without a configured model is allowed. An attempted invocation rejects incomplete model/provider configuration or a missing required credential rather than silently choosing a production provider or its API-key environment fallback. The `openaiCompatible` factory permits an omitted key for endpoints that intentionally require no authentication.

For multiple connections or additional generation settings, supply `aiModels.default` and its provider in the application's `cabloy-ai` module configuration. For example, this configuration fragment obtains the key from deployment-owned code:

```ts
config.modules = {
  'cabloy-ai': {
    aiProviders: {
      primary: {
        factory: 'anthropic',
        options: { apiKey: deploymentCredentials.aiApiKey },
      },
    },
    aiModels: {
      default: {
        provider: 'primary',
        modelId: 'claude-opus-5',
        generation: { temperature: 0.2 },
        request: { maxRetries: 0 },
      },
    },
  },
};
```

`deploymentCredentials` represents your existing server-side deployment configuration, not a Cabloy AI service to install. Do not commit real keys to source control. Choose a model ID supported by your account and installed provider. Configuration alone enables scene calls; no administration page or configuration-row bootstrap is needed. No provider request occurs merely by registering configuration.

For another provider, import its SDK factory in trusted backend code, declare its package dependency in the owning module, and add it to `providerFactories`. The factory receives connection options and returns a provider with `languageModel(modelId)`. Custom server-side `fetch` and provider-specific connection options belong here, never in a database document.

### Shared base configuration

`base.aiProviders` supplies common provider defaults and `base.aiModels` supplies common model defaults. The module ships this base:

```ts
base: {
  aiProviders: {
    enabled: true,
    options: { headers: { 'accept-encoding': 'identity' } },
  },
  aiModels: {
    enabled: true,
    request: { maxRetries: 0 },
  },
},
```

Both use the same definition types as their named entries. They may contain factory/provider/model selectors and trusted connection options, but the shipped base contains no key, URL or model ID. Deliberately putting an API key or endpoint in the base shares it with every inheriting connection, potentially across different factories; prefer named entries when connections have different credentials or endpoints.

For each provider/model, effective resolution merges **base → named configuration → stored override** into a fresh object. Named configuration is already assembled from module, application and instance layers. This applies to configured entries and database-only entries; saving persists only the supplied override document, not inherited defaults or credentials. Base does not register resources: a name must exist in configuration or the active instance's table. An explicitly declared `{}` entry can inherit a complete base, but an unknown name still fails.

Set common policy or override a specific connection in application module configuration, for example:

```ts
config.modules['cabloy-ai'] = {
  base: {
    aiModels: { generation: { temperature: 0.2 } },
  },
  aiProviders: {
    compressed: {
      factory: 'openai',
      options: {
        apiKey: deploymentCredentials.aiApiKey,
        headers: { 'accept-encoding': 'gzip' },
      },
    },
  },
};
```

Here other connections inherit identity, while `compressed` requests gzip. Use the same lowercase header spelling when overriding it. The reference application has no additional default-connection encoding override. Registered factories called directly receive only supplied options; base is applied by Cabloy configuration resolution, not global Fetch or factory decoration.

The identity default requests uncompressed delivery, which may increase bandwidth. It was selected after a real-path comparison, but is not proof of a particular compression defect or a guarantee that every upstream complies or flushes immediately. Reassess policy for each endpoint; see [streaming diagnostics](#diagnosing-text-that-appears-only-at-completion) for the evidence boundaries. Trusted per-call request headers take precedence for the installed OpenAI SDK. The database header allowlist is unchanged: configure this encoding policy in backend code, not through `saveProvider`.

Apply code configuration through normal backend reload/restart; no frontend rebuild or database reset is needed. Unset/empty environment defaults omit optional factory, URL, key and model-ID fields so they do not erase base inheritance. An explicitly configured `undefined` still follows the normal merge semantics; it is not automatically skipped.

### OpenAI endpoint compatibility

Choose the factory explicitly; changing `AI_PROVIDER_DEFAULT_BASEURL` or `options.baseURL` changes the endpoint location, not the protocol:

| Factory            | Protocol                                                                   | Connection requirements                                                              |
| ------------------ | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `openai`           | Responses API (`/responses`) with the installed `@ai-sdk/openai` version   | Effective `apiKey`; optional `baseURL`                                               |
| `openaiCompatible` | Chat Completions (`/chat/completions`) through `@ai-sdk/openai-compatible` | Explicit `baseURL`; `apiKey` optional if the endpoint permits unauthenticated access |

For a third-party compatible service, configure the default connection with `AI_PROVIDER_DEFAULT_FACTORY=openaiCompatible`, its API prefix through `AI_PROVIDER_DEFAULT_BASEURL`, and its model ID through `AI_MODEL_DEFAULT_MODELID`. Supply `AI_PROVIDER_DEFAULT_APIKEY` when that service requires authentication. Leave `AI_MODEL_DEFAULT_PROVIDER` unset to use the default connection.

The same connection can be configured under any alias, for example in application module configuration:

```ts
aiProviders: {
  local: {
    factory: 'openaiCompatible',
    options: { baseURL: 'http://127.0.0.1:8000/v1' },
  },
},
aiModels: {
  default: { provider: 'local', modelId: 'your-model-id' },
},
```

Use the API prefix, such as `https://provider.example/v1`, not the full `/chat/completions` URL. The compatible factory requires an explicit URL and does not fall back to `OPENAI_BASE_URL` or `OPENAI_API_KEY`. A missing URL fails during invocation creation through the safe factory-error boundary. Never omit a required key for a remote authenticated service.

The compatible adapter fixes the SDK provider name to `openaiCompatible`, independent of the application's connection alias. Use `providerOptions.openaiCompatible` for its provider-specific generation options. It forwards provider connection options to the SDK; enable options such as `includeUsage: true` only when the endpoint supports them. Streaming usage is not requested by default, so token usage can remain unknown. Tools, reasoning and structured outputs depend on the endpoint/model; this factory does not provide Responses-only features or expand the text-chat MVP.

For the `openai` factory, when `options.baseURL` is unset, the OpenAI SDK may also use its standard `OPENAI_BASE_URL` environment variable. Set an explicit effective `baseURL` when endpoint selection must not depend on that fallback. This is separate from API-key resolution: `openai` and `anthropic` require a configured key.

### Sparse overrides

Effective provider/model entries merge the assembled `base.aiProviders` / `base.aiModels`, their named module/application/active-instance configuration and the instance's stored override document, in that order. Scene resolution applies decorator/application onion configuration, active-instance onion configuration, the stored scene override and trusted caller overrides, in that order. Base model settings enter through the selected model, not a second scene-level merge.

- Plain objects merge recursively into fresh objects.
- Arrays replace the previous array.
- Missing properties inherit; `false` and `0` are explicit values.
- Only nullable fields accept `null`. It is not a generic delete operator.
- To restore inheritance, remove the property from the stored override document.
- Saving an override replaces that override document; it is not an implicit JSON Patch.
- Deleting an override for a configured entry reveals the configured entry again. Disable the effective entry explicitly to stop its use.

Changing a scene's selected model first selects that model's defaults. Defaults from the previously selected model do not leak into the new selection. Creating another bound invocation resolves the latest effective configuration; an already-created invocation retains its snapshot.

Database values are data only: no factory functions, executable imports, custom `fetch`, tools, lifecycle callbacks, bean classes or executor options.

Trusted backend code can save overrides through the owning scope service:

```ts
const configuration = this.$scope.cabloyAi.service.configuration;

// Store a direct key override for the configured provider.
await configuration.saveProvider('primary', {
  options: { apiKey: newApiKey },
});
await configuration.saveModel('default', {
  generation: { temperature: 0 },
});
await configuration.saveScene('cabloy-ai:default', {
  generation: { temperature: 0.2 },
  limits: { maxOutputTokens: 512 },
});

// Replace the stored model override with an empty document to inherit code defaults.
await configuration.saveModel('default', {});
```

These calls operate inside the current instance and validate the effective references. Database-only provider/model additions must supply a complete effective definition. They are not browser management APIs. Run backend orchestration inside an established Vona request/executor context; do not select instance or owner authority from posted data.

### Keep SDK option layers separate

Connection/factory settings such as `apiKey`, `baseURL` and shared headers belong to the provider. Model and Scene `generation` settings supply defaults such as temperature. Configure the single-step output budget and timeout on the Scene under `limits`; use `request` for retry and header defaults. Provider-specific generation settings use the SDK's `providerOptions` namespaces, not the application's provider alias.

For example, an application alias named `primary` does not change the SDK namespace used by that provider. Do not assume every provider accepts a second options argument when selecting a model; use the installed provider's actual API.

### Credentials

Set `options.apiKey` in backend deployment configuration, or save it directly in the provider's `overrides` JSON through `saveProvider`. A database-only provider must resolve to a registered `factory` and valid connection options, inherited from base or supplied in its document. No separate credential column or resolver is required.

**Database keys are stored in plaintext, without encryption.** Anyone with access to the provider records, database exports or backups can read them. Restrict that access and protect backups accordingly. Instance scoping controls ordinary application access; it does not encrypt data at rest.

Provider saves replace the entire stored override document. To rotate a key, save the replacement key together with any other database overrides you want to retain. To restore the deployment key, remove `options.apiKey` from the replacement document; saving `{}` removes all stored provider overrides and inherits the configured provider. It does not disable that provider. A future management form must preserve an unchanged stored key on the server, not submit a display mask as a new key. This MVP does not implement that form or its endpoints.

Only the exact provider-document path `options.apiKey` is permitted for persisted API keys. Secret-like fields elsewhere, credential-bearing URLs and non-allowlisted headers remain rejected. Executable connection options such as custom `fetch` remain code-only.

Configuration services are trusted backend operations: their mutation results, provider-model reads and `resolveProvider()` results may contain the actual key. Never return these objects directly from a controller or transfer them to a browser. There are no public provider/model/scene management endpoints in this MVP.

Do not include keys in run snapshots, errors, diagnostics, chat API responses, frontend state or SSR transfer. The invocation exposes only safe identity/limit data; its model and options remain private. This delivery does not introduce a secret vault, encryption-key lifecycle or secret-management UI.

## AI SDK and Scene calls

Register a business scene in its owning backend module, then regenerate that module's metadata through the Vona CLI:

```ts
import { BeanBase } from 'vona';
import { AiScene } from 'vona-module-cabloy-ai';

@AiScene({
  aiModel: 'default',
  instructions: 'Summarize the supplied text without inventing facts.',
  limits: { maxOutputTokens: 1024 },
})
export class AiSceneSummary extends BeanBase {}
```

Declare the owning module's dependency on `cabloy-ai`. Scene identity is the full registered onion name; a database row cannot register this class on its behalf. `cabloy-ai:default` is provided for the built-in chat.

The business call sequence is:

```ts
const scene = await this.bean.ai.create('cabloy-ai:default');
const result = await scene.generateText({
  prompt: 'Summarize the supplied public information.',
});
```

For a stream:

```ts
const scene = await this.bean.ai.create('cabloy-ai:default');
const result = scene.streamText({ messages, abortSignal });
```

Async creation performs configuration/model resolution. After creation, `generateText` returns the SDK promise and `streamText` returns the SDK streaming result synchronously. The default scene is a real registered bean, not a fallback that turns arbitrary names into scenes. Business modules may register their own `AiScene` beans and select named models.

Use `streamAgent` when the backend needs to run a bounded tool loop and await its result rather than consume SDK events itself:

```ts
const result = await scene.streamAgent({ messages, tools, maxSteps: 4, abortSignal });
```

Supply the tools the caller is allowed to use. `maxSteps` caps the number of model steps, and an optional `stopWhen` can end the loop sooner. For text without tools, pass `maxSteps: 1`. The result distinguishes `finished`, `aborted`, and `failed`; a finished result includes the model's finish reason, final-step text, tool call counts, and aggregate usage. `finished` describes the stream, not whether the application should accept or publish its result. An optional `onText` receives provisional text events, including text from intermediate steps. Omit it if the application must review the result before showing text to a user.

When using the SDK directly, prefer v7's canonical `instructions`, `onEnd`, `onAbort`, `stream` and aggregate `usage` interfaces. Older examples may use deprecated names. SDK provider packages have independent versions; their major version need not equal the `ai` package's major.

The input, output, and timeout limits apply to each model step. Without Scene-specific overrides, the invocation defaults to `maxInputCharacters: 32_000`, `maxOutputTokens: 4096`, and `stepTimeoutMs: 60_000`. Before each provider request, it checks the serialized effective messages and instructions and rejects an oversized input. `limits.maxOutputTokens` is the Scene's only output-budget setting. Trusted calls to a bound invocation can request fewer tokens with the SDK's `maxOutputTokens`, including through `prepareStep`, but cannot exceed the Scene budget. Unused tokens do not carry over to another step.

Use `limits.stepTimeoutMs` to configure how long a model step may run. Each new step gets the full time allowance. Remove `request.timeout` from backend model and Scene configuration and from stored overrides; it is no longer accepted. If an override still uses `limits.timeoutMs`, replace it with `limits.stepTimeoutMs` and choose the value for one step rather than the entire run.

Trusted backend calls to an already bound invocation can still pass native SDK timeout options. Those options are not Scene configuration and cannot extend the Scene's step limit.

Generation defaults are overridable only inside the trusted backend boundary. Disabled entries, ownership, admission and hard execution limits are not ordinary browser-overridable generation options. Do not pass posted SDK option objects directly into the facade.

## Private Chat

The authenticated page is `/cabloy/ai/chat`. It uses session SSR for saved private history and starts generation only from a browser action. Conversation/history queries belong to the Zova model; the current stream is transient state, not a second durable history owner.

The API derives the user from Passport and operates inside the active instance. The browser sends a conversation identity, request key and new user text. The server loads owned history and chooses the scene/model; client-supplied system/assistant history and owner/tenant/model authority are not accepted.

### Run behavior

1. A short atomic preparation admits one active turn and persists its user message and run.
2. The provider executes outside the transaction.
3. A short fenced finalization persists the terminal outcome, assistant result and observed usage.

Repeating the same request key with the same input references the existing run without another provider call. Reusing it with different input conflicts. This establishes local admission/persistence behavior, not exactly-once remote billing.

If an ordinary send fails or is interrupted after the server accepts the message, the saved transcript keeps the user's prompt but not the incomplete reply. A new message such as “Please continue” can use those unanswered prompts along with earlier completed dialogue, subject to the conversation's access and input limits. This is a fresh request, not a replay, stream resume, or approval of a tool action.

Stop aborts the browser transport and propagates cancellation. Server status and history remain authoritative after a cancellation or connection failure. Aborted turns are not shown in the saved transcript or reused as model context. Unknown usage remains unknown rather than a fabricated zero.

If a model step times out, Chat interrupts the run as `chat_timeout` and does not save a partial reply. A browser disconnect is a separate cancellation.

Chat also records a deadline automatically so a failed server process cannot leave a conversation stuck in the running state. It derives this deadline from `maxSteps * stepTimeoutMs` plus 10 seconds for preparation and settlement, using four steps if the Scene does not specify `maxSteps`. No separate timeout setting is required. A later status lookup or admission can release an expired run's claim; it never resumes that execution or accepts a late result.

### Streaming integration

The guarded Vona action validates authorization and input before taking ownership of the native response. It sets the response status and disables ordinary response handling, then awaits the SDK's native Node response pump and application finalization inside the live request scope. A lazy Koa body alone does not establish that lifetime.

Chat saves the answer before sending its terminal stream event. Best-effort naming runs after the native response ends, so a generated title can appear in the sidebar and conversation heading after Chat returns to Ready. An unavailable title does not change the saved answer or prevent the next send.

The built-in `cabloy-ai:generateTitle` AI Scene supplies naming options separately from reply generation. It uses the exact model and provider already bound for that reply. To tune naming, add an entry in backend `config.onions.aiScene` or save an instance-scoped override with `configuration.saveScene()`. The built-in defaults are:

```ts
{
  'cabloy-ai:generateTitle': {
    request: { maxRetries: 0 },
    limits: { maxOutputTokens: 256, stepTimeoutMs: 20_000 },
  },
}
```

This Scene accepts `generation`, `request`, `limits.maxOutputTokens`, `limits.stepTimeoutMs`, and `enabled` (`false` disables automatic naming). It does not select a model or create a standalone invocation. The title call runs one model step. For both output tokens and timeout, it uses the smaller of the title Scene's limit and the bound Chat invocation's limit. The model timeout does not cover saving the title. The browser's last automatic title check is about 12 seconds after reply reconciliation; a title saved after that can appear on a later refresh.

The Zova transport uses the current API origin, locale/timezone and Passport bearer-token refresh path. Cookie credentials alone are not a replacement for that API authentication contract. The browser uses SDK transport/reader primitives, not a React-specific chat hook. Backend AI invocations use strict provider-wire validation rather than HTTP query coercion; the chat service retains that strict scope through stream consumption and finalization. This preserves valid empty-string provider events without changing the application's ordinary query parsing.

### Local Controller tools in Chat {#local-controller-tools-in-cabloy-basic-admin-chat}

Chat uses the same conversation and composer for direct replies, follow-ups, fresh business reads, and proposed changes. `AI_CHAT_BOT_ENABLE` controls the frontend navigation entry; Passport and `role.aiChatAccess` authorize the backend Chat API. There is no separate Agent mode, flag, or role.

On each turn, Chat gives the configured model compact declarations for the [registered Controller Tools](../mcp/mcp-controller-tools.md) visible to the signed-in user in the current SSR Site and active instance. Ordinary `@Mcp.tool()` Actions and those marked `usage: 'agentFunction'` are eligible; `usage: 'mcp'` is external-only. Site admission and the Action's native authorization still apply. Chat discovers and calls Actions in-process: no MCP connection, token or scopes are used. The model can request the exact input, output, or query contract with `cabloy_tool_contract`; contract visibility does not necessarily make a tool callable. For example, the [image upload Action](#upload-an-image-in-chat) is contract-only in Chat. The server still validates the full contract before execution.

The model can receive current tool declarations, contracts and authorized projected read results. Select Actions and `output.pick` projections with the configured provider's data boundary in mind. Chat rechecks visibility before passing current tool results into a later model step.

For a user with current Chat access and SSR Site admission who owns the conversation in the active instance, Chat sends saved dialogue to the configured provider as plain user and assistant messages. This includes tool-assisted replies and saved Action receipts, not raw historical tool calls, results, or transient progress. Changes to resource permissions do not retroactively remove saved dialogue from this context. Fresh reads and writes must pass the current tool and native Action checks; an old request or confirmation never authorizes a new write. If current Site admission is lost, Chat sends neither tools nor saved conversation context for that Site.

Chat starts history selection with the full per-step input limit, subtracting the serialized current payload and the actual first-step instructions (Scene instructions and any host instructions). When more tool steps are possible, it also reserves the lesser of 32,000 characters and one quarter of the input limit for later context. This reserve limits only the history selected, not the current input. Chat takes the newest whole saved runs that fit and prepends them in chronological order. The selected history stays fixed across model steps; each later request must still fit the per-step limit, including any new tool results and effective instructions.

Keeping history in order can preserve a request prefix across turns, but provider cache hits depend on the actual request and deployment. History trimming or changes to tool visibility can change that prefix.

The page shows tool names and projected progress, not raw tool events or provider payloads. Chat streams eligible first-step prose immediately, even when visible tools are available. If that step enters tool execution, the transient prose is reset before the first progress item; only the accepted answer is published after the existing disclosure and settlement checks. A direct first-step answer that passes those checks is not replayed as a second full delta. Tool-derived history and confirmed-write continuations remain review-gated and do not expose provisional prose. Reload restores saved messages and pending review, not transient progress. Same-key replay never calls the model or the tools again.

On a tool-enabled turn, the first model request lists the selected Chat Skills by name and description. The model can call `cabloy_load_skill` with an exact listed name to read its guidance on demand, even when all available Actions are read-only. A Skill does not make a tool visible or authorize a call. The bundled Skills cover queries, write proposals, [image uploads](#upload-an-image-in-chat), and Resource page handoffs.

For a mutating Controller Tool, the model must obtain the tool's exact input and output contracts in an earlier step. Loading the mutation Skill is guidance, not a prerequisite. The write call creates a pending proposal without executing the Action. The user reviews the exact submitted values and confirms or rejects. Confirmation rechecks the current user, Site admission, exact Action binding, arguments and native authorization. Only the request that commits the claim may call the Action. Rejection and expiry do not execute the Action, and an unknown outcome is never automatically retried.

The Chat Scene (`cabloy-ai:default`) sets the review window with `limits.confirmationWindowMs`, which defaults to `20 * 60_000` (20 minutes). The window starts when Chat stages the proposal, using the Scene settings bound at the start of that send. A config change applies to new sends; pending cards keep their recorded expiry. This window is separate from the confirmed Action's 60-second dispatch deadline, the model step timeout, and the continuation deadline.

After a successful confirmation, Chat saves the Action receipt and starts one fresh Agent in the same conversation. The Agent receives eligible conversation history, followed by the original request and the confirmed Action call and result. Only that confirmation is sent as a structured call and result; its parent run is not duplicated in the prepended history. The continuation has its own durable deadline and step count, using the effective Chat Scene limits at confirmation. Ordinary write continuations can use authorized read tools and Skills, but cannot repeat the write or propose a new one. The only exception is an acknowledged image upload whose review pinned a separate create or image replacement, described below. A repeated decision returns the saved run state without dispatching again. If the follow-up fails or expires, the Action receipt remains saved; do not repeat the Action to recover a missing reply.

Chat guides the model to include a clickable detail link by default when a successful read resolves a specific record the user wants to inspect or follow up on, or a small set of explicitly selected records. A confirmed creation with a returned record ID gets the same handoff. The user need not ask for a link. Broad lists (even a page with one row), field-only answers, reports, aggregates, internal reads, and ambiguous results do not trigger this default. An explicit no-link request takes precedence. Opening a list, blank form, or edit page requires explicit browser intent. Ordinary updates do not get a default link.

The model can request a `view` link from `cabloy_resource_page_links` using the exact Action that produced the record and its returned stable ID. This guidance is part of the helper's description when available; it does not force a tool call or require loading a separate navigation Skill. The helper accepts at most eight page requests and checks permission for each target page independently of the source Action. If a link is unavailable, the model should keep the successful business result without inventing a URL or repeating the Action. In AI Chat, each returned `pagePath` is a router-local `/rest/resource/...` path for the current Zova Chat Site; Chat navigation applies the active Site history base. MCP and other external clients continue to receive the absolute `resource_link.uri`, which includes the current SSR Site path and server-configured origin (`SERVER_SERVE_PROTOCOL` and `SERVER_SERVE_HOST` in production). Neither representation accepts an origin supplied by the model or request headers. Returned links are navigation only: they do not prove browser access, record existence, or write success.

#### Upload an image in Chat {#upload-an-image-in-chat}

Attach one local image in the composer and ask Chat to upload it, use it for one new business record, or replace the image on one existing record. For a replacement, identify the record and intended image field. This is a host-managed upload, not an image input to the model. Chat does not analyze the image or ingest an image URL. If the attachment or a required authorized capability is unavailable, Chat stops rather than substituting another tool or asking for Base64.

1. **Resolve the target and policy.** Chat loads the bundled `cabloy-mcp-image` Skill and looks up the exact input and output contracts for `a-image_image_getUploadPolicy` and `a-image_image_uploadBase64` with `cabloy_tool_contract`. The upload Action is **visible for contract lookup only**; the model cannot call it. For a create, Chat also loads the exact create contracts. For a replacement, it loads the exact authorized detail view and full update contracts for the same Resource. For either record write, the writable top-level image identity field's effective `rest.form.options.imageScene` selects the scene, not the field name or preview relation. For upload-only, the scene must also be unambiguous. Chat reads the scene policy after contract lookup. Before preparing a replacement, Chat also calls the exact detail view after loading the input and output of both the view and update. The target and its complete editable values must support a full update; a list or summary is not sufficient.
2. **Review and confirm the upload.** In a later step, Chat calls the Chat-only `cabloy_prepare_image` with `{ imageScene }`, `{ imageScene, create: { tool, field, args } }`, or `{ imageScene, replace: { tool, view, field, id } }`. Create `args` omit the stored image field. For replacement, `tool` and `view` are the exact update and view tool names, `field` is the stored image field, and `id` is the exact string or number record identity. The host preflights the replacement through the native view. The upload card shows the replacement target and field, and the browser offers crop/preview under the current scene policy. Confirming this card uploads only the reviewed bytes; it does not create a record or change its image. Bytes go from the browser to the host, not to the model, and only `a-image` stores the final image.
3. **Review and confirm the record write separately.** The upload continuation receives only the safe upload result `{ result: { id } }`. An upload-only continuation stays read-only. For create, it may stage only the pinned create with the acknowledged image ID inserted. For replacement, it loads both pinned view and update contracts again, calls the exact view for that record in a later model step, and only then proposes the exact update. It projects the complete detail onto the writable input, preserving unrelated values and nested identities, excluding readonly and undeclared data, and changing only the pinned image field. This is a full update, not an image-only patch. Chat compares the proposed update against the projection and shows the target and proposed values in the ordinary confirmation card. On confirmation, it rechecks current authority and the reviewed values; it does not silently submit a different body if they changed. Rechecking is not a lock or a version precondition.
4. **Distinguish acknowledgment from verification.** After a replacement update is acknowledged, the host reads the same record through the pinned view and compares its identity and stored image field. The Chat receipt adds `imageReplacement: { verified: boolean }` to the native result. For example, Student's `{ result: null }` acknowledges completion but proves no linkage on its own. If the read-back is unavailable or disagrees, Chat reports the acknowledged update without claiming that the image link was verified. The completed update's continuation remains read-only.

Upload and the record write are separate. Rejecting or failing the second review does not undo the upload. Chat keeps the acknowledged upload receipt and does not automatically replay, re-upload, compensate, or delete the old image. External MCP clients use the [JSON image upload](../mcp/mcp-controller-tools.md#json-image-upload) workflow, not the Chat preparation helper.

#### Tune the Chat budgets

The built-in Chat Scene (`cabloy-ai:default`) defaults to `maxInputCharacters: 256_000`, `maxOutputTokens: 2048`, and `stepTimeoutMs: 120_000` per step, with up to `maxSteps: 10` per run. To tune these budgets or the proposal review window, add an entry like this to backend `config.onions.aiScene`, or set the same `limits` fields in an instance's stored Scene override:

```ts
{
  'cabloy-ai:default': {
    limits: {
      maxOutputTokens: 3072,
      maxSteps: 6,
      stepTimeoutMs: 90_000,
      confirmationWindowMs: 10 * 60_000,
    },
  },
}
```

A step is one model invocation, including the initial request and any final answer, not one tool call. `maxSteps` must be a positive safe integer. `maxSteps: 1` does not disable tools: the model can call a tool on that step but cannot make a follow-up request to turn its result into an answer. Without visible tools, Chat already uses one step. Direct callers of `streamAgent()` still supply their own explicit `maxSteps`.

Input and output allowances are not divided among steps or debited across the run. Reported usage remains aggregate when available; the per-step allowances are neither a total usage cap nor a billing promise. A serialized character count is not a context-window or wire-size guarantee: model tokenization, provider formatting, and body-size or timeout limits at proxies and gateways depend on the deployment.

Do not override the output cap with raw provider-specific generation options. If the provider ends an otherwise clean Agent reply at the length limit, Chat marks the reply interrupted and suggests asking for a shorter answer. The partial reply is not published or added to conversation history.

#### Select local tools in backend code

Trusted backend callers can pass `toolNames` to `this.$scope.cabloyAi.service.agent.prepareTools({ siteId, userId, limits, deadlineAt, signal, toolNames })` inside the active request. This opens the local Catalog and returns a request-local callback. Call it with the run's progress emitter to resolve current visibility and create the tool runtime; pass the runtime's `options` to `streamAgent()`. The callback can return `undefined` if no tools are visible. Keep the application responsible for handling progress, rechecking disclosures before publishing results, and persisting any proposal for user confirmation.

Omit `toolNames` for the default behavior (all currently visible tools); `[]` skips tool preparation. Use exact, case-sensitive published Controller tool names. Repeated names are deduplicated. If any requested name is unknown or inaccessible, preparation fails without identifying the name or falling back to other tools. The selection narrows declarations, calls, and contract lookups; it does not grant access. Chat's HTTP API does not accept this option, and it does not select tools from a remote MCP server.

Use `skillPaths` on the same backend call to select the Skill files independently of `toolNames`. For bundled files, resolve each path with `this.app.util.getAssetPathPhysical('cabloy-ai', 'skills', '<name>/SKILL.md')`. A nonempty list replaces defaults; omitting `skillPaths` or passing `[]` discovers all bundled `*/SKILL.md` files. Each file declares a unique lowercase `name` (letters, digits, and hyphens) and a nonempty `description` in YAML frontmatter. Invalid metadata or duplicate names fail activation, not fall back to another Skill. Only trusted backend code supplies paths; the model and Chat HTTP API cannot supply paths or read other files through the loader. `toolNames: []` still skips the entire tool runtime.

### Diagnosing text that appears only at completion

The following timing checks apply to ordinary first-step text, including turns with a visible tool catalog. Provisional prose is intentionally reset when a turn enters tool execution; tool-derived final text remains settlement-gated.

A successful SSE response or a short answer such as `OK` does not prove progressive rendering: a provider may emit the complete answer in one text delta. To observe progress manually, use one public, longer prompt (for example, a roughly 400-character explanation in numbered paragraphs) within the configured output/deadline limits. This makes a real provider request and may incur charges; do not repeatedly resend an uncertain request.

In browser Network tools, inspect `POST /api/cabloy/ai/chat/send` while it is still open. Where the browser exposes live SSE events, compare the arrival of `text-delta` events with growth of `Assistant · live response`, before the final `finish` event and `Ready` state. A completed Response tab, total request duration, or `response.clone().text()` read at EOF does not establish incremental arrival.

- Spaced text events but no visible growth point to the browser parser/state/render boundary.
- Text events arriving only in a final burst require upstream timing evidence to distinguish provider batching from HTTP/intermediary buffering. Multiple events in a completed response alone cannot make that distinction.
- An `ai.chat.stream.failed` event followed by saved text appearing can indicate stream failure followed by authoritative history reconciliation, not successful incremental delivery.

For a same-request comparison, the backend `ai.chat.stream.timing` debug summary reports first/last nonempty text times, total execution duration and 250 ms windows of delta counts and character lengths. Its clock starts inside chat execution, whereas a browser observer commonly starts at fetch; compare cadence and counts rather than equating their time origins. This measures SDK text-stream consumption immediately before SSE enqueue, not raw provider-network arrival or browser painting. Bursty backend consumption places the delay at or before that boundary; it does not by itself prove the provider service is buffering. Debug events require the existing logger filters to admit them; do not bypass protected-request diagnostic suppression.

If further authorized diagnosis is needed, compare provider-local Fetch response-body reads before SSE parsing with SDK text timing in the same execution clock. Observe the body the SDK consumes without independently draining or retaining it, and remove temporary instrumentation after collection. Batches already present in those reads place the pattern before SDK text normalization; they still include Fetch/runtime buffering and decompression, not just the remote provider. Roughly regular byte-sized batches are a reason to inspect gateway/proxy/compression buffering, not proof of one specific cause. Requesting a longer public answer can make repeated batches observable, but does not guarantee output length or justify increasing deployment limits or automatic retries.

A separately authorized request-level `Accept-Encoding: identity` comparison can help investigate compression-dependent delivery. Keep it local to the selected invocation and record only allowlisted encoding classifications and numeric timing/count summaries; check the response's actual `Content-Encoding`, since requesting identity does not guarantee upstream compliance. Preserve an explicit caller/provider compression policy rather than silently changing global Fetch behavior. If delivery improves, treat it as evidence for the negotiated path, not proof of a specific gzip/proxy defect—especially when the baseline response encoding was not recorded. Prefer provider-specific configuration or correcting upstream flush/compression behavior over an unverified framework-wide default.

The managed mock regression checks multiple growing partial texts before completion and verifies the reset-to-progress handoff when a tool is selected. It does not qualify a real provider or deployment path. Retain only safe event types, counts and relative timing when investigating; do not share credentials, cookies, raw provider errors or unreviewed HAR files. Do not add artificial typewriter delays to disguise a buffering problem.

## Verification and limitations

Managed regressions use the AI SDK mock for scripted tool and browser flows. An ordinary Chat regression uses the OpenAI-compatible adapter with a test-only Fetch transport, without contacting a provider. Both use synthetic data and isolated test resources, not a development database reset. See [Repository Scripts](../reference/repo-scripts.md) for isolated tests and paired frontend builds.

### Explicit live-provider chat qualification

Real requests require separate authorization and may incur provider charges. After preparing the affected SSR/REST artifacts and configuring the server's five `AI_*` defaults, run only the opted-in qualification file:

```sh
CABLOY_AI_LIVE_VERIFY=1 npm run test -- -- --ci src/suite-vendor/a-test/modules/test-ai/test/live.test.ts
```

This managed backend test starts its own isolated Vona application and HTTP listener, temporarily saves the environment-selected real provider/model and default-scene override in that run's database, then asynchronously runs the existing browser runner against Vona integrated SSR. It sends one public short prompt with no tools, fixture history, or separate title request, a 64-token output cap, a 30-second provider timeout and zero SDK/browser retries. It checks native SSE, completed history, private SSR reload/hydration and same-key replay, then removes the owned account, conversations and temporary configuration. No Zova development server, development database reset, environment edit or executable HTTP setup endpoint is required.

The test reads already-loaded test-runtime `AI_*` defaults; it does not import dev-only environment layers or qualify an existing deployment's instance overrides. It accepts the built-in `openai`, `anthropic` and `openaiCompatible` factory names, with the environment model's provider alias unset or `default`. Normal test configuration still uses the mock, and both live files skip without the opt-in. Select only this backend file when opting in because it temporarily owns the isolated instance's default scene; do not run the live browser spec independently or combine it with mock chat scenarios.

The real API key is temporarily persisted as plaintext in the isolated provider override, consistent with the credential contract above. Browser traces, videos and screenshots are disabled. Cleanup is attempted in `finally`; a failed managed run can retain its owned resources for inspection, so inspect and resolve any cleanup failure rather than assuming credentials or fixtures were removed. Short replies may contain only one text delta; that establishes stream interoperability, not multi-chunk long-response performance or billing correctness.

Cabloy AI does not provide arbitrary MCP connections, writes outside registered Controller Actions, a workflow engine, provider management pages, general-purpose attachments, retrieval, stream reconnection or background continuation. Real-provider interoperability and deployment credential provisioning require separate authorized verification. Stable non-sensitive debug events assist diagnostics; `ai.chat.run.failure` records only a fixed execution phase, SDK error family and validated HTTP status (or `unknown`), never the raw error or provider response. A schema-validation failure does not by itself establish an HTTP rejection or identify the failing response field. Logs are not a substitute for assertions or a billing ledger.
