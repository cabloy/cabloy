# Configure Providers & Models

Configure a server-side model connection once, then use it from [AI Scenes](/ai/ai-scenes) or [private Chat](/ai/ai-private-chat). Provider credentials stay on the backend.

## Configure a deployment

The module registers `alibaba`, `anthropic`, `deepseek`, `google`, `openai`, `openaiCompatible`, and `xai` factories but ships no production model ID or credential. For a single default connection, supply these backend environment variables through your deployment configuration:

| Variable                      | Module configuration target           | Default when unset or empty                                                      |
| ----------------------------- | ------------------------------------- | -------------------------------------------------------------------------------- |
| `AI_PROVIDER_DEFAULT_FACTORY` | `aiProviders.default.factory`         | Unset; choose a built-in or another registered factory                           |
| `AI_PROVIDER_DEFAULT_BASEURL` | `aiProviders.default.options.baseURL` | Unset; use the provider SDK's default URL, except for `openaiCompatible`         |
| `AI_PROVIDER_DEFAULT_APIKEY`  | `aiProviders.default.options.apiKey`  | Unset; all built-in factories except `openaiCompatible` require a configured key |
| `AI_MODEL_DEFAULT_PROVIDER`   | `aiModels.default.provider`           | `default`                                                                        |
| `AI_MODEL_DEFAULT_MODELID`    | `aiModels.default.modelId`            | Unset; choose a model supported by the selected provider                         |

The factory name selects an entry in `providerFactories`; the model's provider name references a connection in `aiProviders`. They are different identities. For example, set `AI_PROVIDER_DEFAULT_FACTORY` to `anthropic` and `AI_MODEL_DEFAULT_MODELID` to `claude-opus-5`, and supply the key through `AI_PROVIDER_DEFAULT_APIKEY`. Leave `AI_MODEL_DEFAULT_PROVIDER` unset to use the `default` connection. Changing it does not create a connection: the referenced connection must already be defined in application/instance configuration or the instance's provider table.

Environment values become module defaults during startup configuration assembly. Application module configuration, instance configuration and then AI-specific database overrides take precedence. Changing the deployment environment requires restarting the affected backend process; a new scene invocation alone does not reload environment configuration. Database changes, in contrast, are resolved by a newly created invocation. In managed test mode, the module substitutes its mock factory, test key and test model before later application/instance overrides.

Installing the suite without a configured model is allowed. The built-in `alibaba`, `anthropic`, `deepseek`, `google`, `openai`, and `xai` factories require a nonblank `apiKey` in the effective connection options. Supply it through `AI_PROVIDER_DEFAULT_APIKEY` for the default connection, backend configuration, or a stored provider override. A required key that is missing from the effective connection leaves it incomplete in Admin and prevents invocation; Cabloy does not fall back to the SDK's provider-specific API-key environment variable. The `openaiCompatible` factory requires `baseURL` but permits an omitted key for endpoints that intentionally require no authentication.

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

## Shared base configuration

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

The identity default requests uncompressed delivery, which may increase bandwidth. It was selected after a real-path comparison, but is not proof of a particular compression defect or a guarantee that every upstream complies or flushes immediately. Reassess policy for each endpoint; see [streaming diagnostics](/ai/ai-private-chat#diagnosing-text-that-appears-only-at-completion) for the evidence boundaries. Trusted per-call request headers take precedence for the installed OpenAI SDK. The database header allowlist is unchanged: configure this encoding policy in backend code, not through `saveProvider`.

Apply code configuration through normal backend reload/restart; no frontend rebuild or database reset is needed. Unset/empty environment defaults omit optional factory, URL, key and model-ID fields so they do not erase base inheritance. An explicitly configured `undefined` still follows the normal merge semantics; it is not automatically skipped.

## OpenAI endpoint compatibility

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

## Sparse overrides

Effective provider/model entries merge the assembled `base.aiProviders` / `base.aiModels`, their named module/application/active-instance configuration and the instance's stored override document, in that order. Scene resolution applies decorator/application onion configuration, active-instance onion configuration, the stored scene override and trusted caller overrides, in that order. Base model settings enter through the selected model, not a second scene-level merge.

- Plain objects merge recursively into fresh objects.
- Arrays replace the previous array.
- Missing properties inherit; `false` and `0` are explicit values.
- In stored documents, only nullable fields accept `null`. It is not a generic delete operator.
- To restore inheritance, remove the property from the stored override document.
- Trusted backend saves replace the override document. Admin editing follows the resource-specific rules below.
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

These calls operate inside the current instance and validate the effective references. These trusted calls require a complete effective definition when adding a database-only provider or model. They are not browser management APIs. Run backend orchestration inside an established Vona request/executor context; do not select instance or owner authority from posted data.

## Keep SDK option layers separate

Connection/factory settings such as `apiKey`, `baseURL` and shared headers belong to the provider. Model and Scene `generation` settings supply defaults such as temperature. Configure the single-step output budget and timeout on the Scene under `limits`; use `request` for retry and header defaults. Provider-specific generation settings use the SDK's `providerOptions` namespaces, not the application's provider alias.

For example, an application alias named `primary` does not change the SDK namespace used by that provider. Do not assume every provider accepts a second options argument when selecting a model; use the installed provider's actual API.

## Credentials

Set `options.apiKey` in backend deployment configuration, or save it directly in the provider's `overrides` JSON through `saveProvider`. To use a database-only provider in an invocation, it must resolve to a registered `factory` and valid connection options, inherited from base or supplied in its document. No separate credential column or resolver is required.

**Database keys are stored in plaintext, without encryption.** Anyone with access to the provider records, database exports or backups can read them. Restrict that access and protect backups accordingly. Instance scoping controls ordinary application access; it does not encrypt data at rest.

Trusted `saveProvider` calls replace the entire stored override document. To rotate a key, save the replacement key together with any other database overrides you want to retain. To restore the deployment key, remove `options.apiKey` from the replacement document. Saving `{}` leaves the provider inheriting the configured values; it does not disable the provider.

Only the exact provider-document path `options.apiKey` is permitted for persisted API keys. Secret-like fields elsewhere, credential-bearing URLs and non-allowlisted headers remain rejected. Executable connection options such as custom `fetch` remain code-only.

Configuration services are trusted backend operations: their mutation results, provider-model reads and `resolveProvider()` results may contain the actual key. Never return these objects directly from a controller or transfer them to a browser.

Do not include keys in run snapshots, errors, diagnostics, chat API responses, frontend state or SSR transfer. The invocation exposes only safe identity/limit data; its model and options remain private. This delivery does not introduce a secret vault or an encryption-key lifecycle.

## Create a provider in Admin

Where the Admin AI Providers resource is installed, go to **AI Management → AI Providers** and select **Create** to open the standard Resource create form. This action requires the separate Provider Create permission; Provider read, update, and reset permissions do not grant it.

Enter a **Provider name** and choose a registered **Provider type**. **Base URL** and **New API key** are optional. If you enter a URL, use HTTP(S) without user information, a query, or a fragment. The initial key is entered in a password field; Admin never returns the full key or saves it in a draft. Leave either optional field blank to inherit a value from [`base.aiProviders`](#shared-base-configuration) if configured. Availability also follows the base configuration at creation.

Create adds a Provider only to the current instance. An exact name match with an existing Provider in that instance or a system Provider is rejected without overwriting it. Use the existing entry's edit action to change its settings. Creating a Provider does not test the connection or create a Model or Scene. Required connection settings are checked when a new invocation needs the Provider, so a successful Save does not mean the connection is ready to use.

**Grant Provider Create permission only to operators trusted to choose where new connections send requests and credentials, including inherited credentials.**

## Inspect and update a provider in Admin

Where the Admin AI Providers resource is installed, the list and detail pages show the merged configuration for the current instance. Operators with the corresponding Provider read permission can see the provider name, registered factory, availability, and effective **Base URL** when available for display. The list shows **Base URL** as text, or `—` when it is unavailable. The detail page shows **Provider type** and **Base URL** in read-only inputs. On the edit page, the URL is prefilled in the editable input. Admin omits URLs that are not HTTP(S), contain user information, a query, or a fragment, or would reveal the Provider's effective key. The host and path are otherwise visible to Provider readers, so do not embed other secrets in URL paths.

Admin shows only a read-only preview of the effective API key: the first six characters, `...`, and the last four, or `••••••••` for keys of ten characters or fewer. If no key is available for display, there is no preview. Admin never returns the full key or offers a key-copy action. On the edit page, the existing Provider update permission covers **Availability**, **Provider type**, **Base URL**, and **New API key**. The key field starts empty and uses the effective mask as its placeholder. Leave it blank to keep the current key; there is no clear-key control.

One **Save** submits only changed fields. Enter an HTTP(S) URL without user information, a query, or a fragment to set an override. Leave the URL unchanged to keep the stored value, or clear the field and save to remove only the database URL override. The form then shows the inherited URL if one is available. Clearing does not remove the Provider row, key, type, or other settings and does not require Reset permission. Save does not contact the Provider, verify the key, check compatibility, or ask for confirmation. Other SDK options remain read-only.

Turn **Availability** off and select **Save** to pause this Provider in the current instance, even if Models or Scenes still use it. New AI invocations that need this Provider fail rather than switch to another Provider. Changing Availability alone does not change credentials or references, and it does not cancel invocations already bound to the Provider. Turn it back on and save to lift the pause; this does not check the connection or confirm that requests will succeed. Availability is read-only in list and detail, and Admin shows an em dash (`—`) wherever the effective Availability value is missing.

On the detail and edit pages, **Configuration** shows saved effective values in read-only JSON: the factory, availability, and optionally `options.baseURL` and `options.apiKeyMasked`. It does not reflect unsaved edits or become part of the Save payload.

**Grant Provider update permission only to operators trusted to pause the Provider and to choose where it sends requests and credentials, including inherited credentials.** Subsequent invocations use the saved configuration; the deployment remains responsible for DNS, proxies, and network egress.

**Reset to system configuration** removes all overrides for that provider in the current instance. It requires its own permission and is offered only when the provider has an instance override and a named system definition that passes the configuration checks on its own. It keeps the provider name and model references and does not make a connection test.

## Delete a database-only provider in Admin

In **AI Management → AI Providers**, select **Delete** on the row and confirm. Delete requires its own Provider permission. It is available for Providers stored only in the current instance's database, whether added through Admin or through trusted backend code. A system-defined Provider is never deletable, even if it has an override; use **Reset to system configuration** if that action is offered.

If any Model in the current instance still resolves its Provider reference to that name, Delete is rejected. This includes inherited references and Models that are disabled or unused. Move supported references to another Provider from [the Model edit page](#inspect-and-tune-a-model-in-admin), or use trusted backend configuration for references you cannot move there. Delete does not cascade or reassign a Model. Successful deletion removes the active Provider row and its stored overrides, including any stored key. It does not remove backups, contact the Provider, or cancel invocations already bound to it.

For backend integrations, Provider and Model configuration writes use a transaction owned by the configuration service on their shared SQLite, PostgreSQL, or MySQL datasource. Call trusted `saveProvider` and `saveModel` outside a transaction on that datasource. Upgrade all cooperating writers before enabling Delete. Direct database writes and live configuration changes that bypass the service are not covered; coordinate those changes separately from Delete.

## Create a model in Admin

In **AI Management → AI Models**, select **Create** and fill in **Configuration name**, **Provider**, and **Model ID**. The configuration name is the immutable logical name used to reference the Model; it is distinct from the Provider's Model ID. An exact name already used in the current instance or defined by the system cannot be reused. Choose a Provider by its exact connection name. The form lists names only, and Save does not contact the Provider.

Optionally set **Temperature** (0–2) or **Maximum retries** (a whole number from 0–10). Leave a field blank to inherit its default. Enter `0` to save an explicit zero. **Configuration** shows a read-only JSON preview as you fill out the form. The preview shows only the settings you enter, not inherited defaults; detail and Edit show the saved effective configuration.

Select **Save** to create the Model. If you opened the form from the list, you return to that list and can see the new entry. If you opened the form directly, it confirms creation without requiring permission to read or edit the Model. Create is a separate permission and does not grant access to Provider details. Opening the Create URL without that permission shows **You do not have permission to create.** instead of the form.

## Inspect and edit a model in Admin {#inspect-and-tune-a-model-in-admin}

Where the Admin AI Models resource is installed, go to **AI Management → AI Models**. The list shows **Configuration name**, **Provider**, **Model ID**, **Temperature**, and **Maximum retries**, in that order. It shows saved effective values for the current instance, after inheritance and stored overrides are applied, rather than raw overrides or configuration status. Select the configuration name to open detail. Detail and edit show the same fields in the same order, with **Configuration name** read-only on both pages. On detail, the other fields are read-only and match **Configuration**, with missing tuning values left blank. Operators with the existing Model update permission can select **Edit** from the row or the detail page. Opening the edit URL without that permission shows **You do not have permission to update.**; it does not open the detail page.

- **Provider** selects a configured connection by its exact name in the current instance, not by SDK factory type. The choices show names only and do not require or grant access to the Provider list or details. You can select a paused or incomplete connection if its name identifies it unambiguously. The usual runtime checks still apply when you use the Model.
- **Model ID** is the identifier used by the Provider, not the immutable Model configuration name shown in the page address. Enter a nonblank value of at most 200 characters. Case is preserved, and identifiers can contain characters such as `/`.
- **Temperature** (0–2) and **Maximum retries** (a whole number from 0–10) are optional on edit. Clear a populated field and save to remove just that field's stored override. The form then shows the inherited value if one exists. Entering `0` as a change sets an explicit zero.

Like the Provider editor, the Model editor prefills all four fields with their saved effective values. **Save** submits only changed fields and sends no request if nothing changed. Unchanged fields keep their stored settings; neither binding can be cleared. When a change is saved, the form stays on the edit page and refreshes from the saved effective values without contacting a Provider. Use **Back** separately to return. On detail and edit, **Configuration** displays the saved effective `provider`, `modelId`, `generation.temperature`, and `request.maxRetries` values in read-only JSON. It includes zero, omits unavailable values, and updates after a successful Save or Reset, not as you edit the form. Availability and credentials are not editable here, and Admin does not offer Model Delete.

To remove the entire current-instance override for a system-defined Model, select **Reset to system configuration** beside **Save** and confirm. The button appears only on Edit, requires the separate Model Reset permission, and is offered only when an override exists and the inherited Model would be enabled and complete with a configured Provider in this instance. It does not test connectivity. Reset discards unsaved edits and the draft, restores the inherited settings in the form and Configuration preview without leaving the page, and leaves the Model name and Scene references unchanged. To clear just one tuning override, clear that field and use **Save** instead.
