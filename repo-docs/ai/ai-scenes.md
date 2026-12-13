# Generate Text with AI Scenes

Use an AI Scene to bind model selection, instructions, and execution limits to a business task. [Configure a provider and model](/ai/ai-providers-and-models) before invoking the Scene.

## Register a Scene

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

`@AiScene` defaults to `modelSource: 'scene'`, which uses the Scene's own `aiModel` binding. Declare `modelSource: 'invocation'` for a Scene whose caller already has a bound `AiInvocation`, such as the built-in title Scene. This Scene cannot set `aiModel` or be opened with `ai.create()`; the caller resolves the Scene's settings and applies them to its existing invocation. Invocation-backed Scenes support `enabled`, generation and request settings, and the `maxOutputTokens` and `stepTimeoutMs` limits. `modelSource` is declared on the decorator only, not in runtime configuration or overrides.

## Choose a Model and tune a Scene in Admin

In Cabloy Basic Admin, open **AI Management → AI Scenes**. For a Scene with its own binding, the list and detail show the effective **AI Model** by its configuration name, not by the Provider's **Model ID**. Invocation-backed Scenes have no Model field in detail and no Model selector on edit. For example, `cabloy-ai:generateTitle` reuses the Model from the Chat reply. The **Configuration** JSON on detail and edit shows the saved effective `aiModel`, `generation.temperature`, and `request.maxRetries` when present. It preserves `0`, omits missing values, and does not reflect unsaved edits. Scene status remains in the read API but is not shown in Admin.

With the Scene update permission, use **Edit** and choose an existing Model for a Scene with its own binding. The dropdown starts with the saved effective Model and offers unambiguous names available in the active instance. An unavailable current binding is shown without automatically replacing it. A disabled or incomplete Model can still be selected; saving does not check connectivity or guarantee the Scene can run.

**Temperature** and **Maximum retries** start with their saved effective values. Clear either numeric field to restore inheritance for that field. **Save** submits only changes, stays on the page, and refreshes the saved values. Changing the Model can change inherited tuning without storing new tuning overrides. Unchanged Save sends no request. Opening the edit URL without update permission shows **You do not have permission to update.** Use the detail page to inspect a Scene if you have view permission. Admin lists only registered Scenes and does not offer Create or Delete.

**Reset to system configuration** appears beside **Save**, not on the list or detail page. It requires edit access, the separate Scene Reset permission, and a stored override that can be removed safely. Confirming removes the entire override in the active instance, including settings not shown in the editor. The form and saved Configuration refresh in place, and the old draft is cleared. Canceling leaves the form and draft intact.

For a Scene with its own binding, Reset restores the system's Model binding and tuning. The inherited Model must exist under its exact name, but need not be enabled or ready to run. A system-disabled Scene remains disabled. For an invocation-backed Scene, Reset restores system settings without adding a Model binding. Neither action contacts a Provider or changes an invocation that has already been bound.

### Update existing Scene PATCH callers

The Admin Scene PATCH body accepts `aiModel`, `temperature`, and `maxRetries`. Omission preserves the stored override, and `{}` does nothing. `aiModel` accepts an exact logical configuration name, not `null`; there is no clear-to-inherit command for the Model binding. For numeric tuning, `null` clears only that field's override, and a valid number (including `0`) sets it. To clear both tuning overrides, send `{ "temperature": null, "maxRetries": null }`. Deploy the updated Admin frontend and API together.

This change does not affect trusted backend `configuration.saveScene()`, which still replaces the entire stored override document.

## Generate and stream text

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

When using the SDK directly, prefer v7's canonical `instructions`, `onEnd`, `onAbort`, `stream` and aggregate `usage` interfaces. Older examples may use deprecated names. SDK provider packages have independent versions; their major version need not equal the `ai` package's major.

## Set per-step limits

The input, output, and timeout limits apply to each model step. Without Scene-specific overrides, the invocation defaults to `maxInputCharacters: 32_000`, `maxOutputTokens: 4096`, and `stepTimeoutMs: 60_000`. Before each provider request, it checks the serialized effective messages and instructions and rejects an oversized input. `limits.maxOutputTokens` is the Scene's only output-budget setting. Trusted calls to a bound invocation can request fewer tokens with the SDK's `maxOutputTokens`, including through `prepareStep`, but cannot exceed the Scene budget. Unused tokens do not carry over to another step.

Use `limits.stepTimeoutMs` to configure how long a model step may run. Each new step gets the full time allowance. Remove `request.timeout` from backend model and Scene configuration and from stored overrides; it is no longer accepted. If an override still uses `limits.timeoutMs`, replace it with `limits.stepTimeoutMs` and choose the value for one step rather than the entire run.

Trusted backend calls to an already bound invocation can still pass native SDK timeout options. Those options are not Scene configuration and cannot extend the Scene's step limit.

Generation defaults are overridable only inside the trusted backend boundary. Disabled entries, ownership, admission and hard execution limits are not ordinary browser-overridable generation options. Do not pass posted SDK option objects directly into the facade.

For a model call that can use tools and continue across multiple steps, see [Run a Tool-Enabled Agent](/ai/ai-agents).
