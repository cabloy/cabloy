# App Modal Guide

Cabloy provides `$appModal` as the app-level service for short-lived messages, decisions, input prompts, caller-owned dialog content, and page workflows hosted inside a dialog.

Both **Cabloy Basic** and **Cabloy Start** provide `$appModal` through their edition-local app modules. The public service shape and interaction roles are shared, while the implementation module, UI component library, presentation defaults, and styling remain edition-specific. Use the active edition's source and generated types when you need presentation details.

`$appModal` is injected onto Zova Beans. In a controller or another Bean, call it as `this.$appModal`; it is not a Vue composable that must be imported and called from setup code.

## Choose by interaction shape

Choose the smallest primitive that owns the interaction you need:

| API              | Use it when                                                                                            | Return value                   |
| ---------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------ |
| `alert()`        | You need to show a message and let the user dismiss it.                                                | `AppModalItem`                 |
| `confirm()`      | You need a Yes/No decision before continuing an action.                                                | `Promise<boolean>`             |
| `prompt()`       | You need one simple string value, not a structured form.                                               | `Promise<string \| undefined>` |
| `dialog()`       | The caller owns custom VNodes, slots, a `ZForm`, or a focused piece of content.                        | `AppModalItem`                 |
| `routedDialog()` | The content is an ordinary page workflow that needs routes, multiple steps, or a dialog-local history. | `IRoutedDialogHandle<TResult>` |

This distinction is important for confirmation flows:

- Use a schema-driven form or `dialog()` to collect structured business input.
- Use `confirm()` only for the subsequent Yes/No decision.
- Do not turn `confirm()` into a second form or use a confirmation checkbox when a direct decision is sufficient.

Use a normal application route instead of a routed dialog when the flow needs a shareable, reloadable, or directly accessible browser URL. For the routed-dialog decision and its isolated router contract, see [Routed Dialog Guide](/frontend/routed-dialog-guide).

## Messages, decisions, and simple input

### Show a message with `alert()`

`alert()` creates a one-way message modal and immediately returns an `AppModalItem`. It does not provide a promise for a business result.

```typescript
this.$appModal.alert({
  type: 'success',
  title: this.scope.locale.Saved(),
  text: this.scope.locale.ChangesSaved(),
});
```

If the caller needs to close the alert imperatively, retain the returned handle and call `close()`:

```typescript
const message = this.$appModal.alert({
  type: 'warning',
  text: this.scope.locale.ConnectionIsOffline(),
});

// Close it from a later lifecycle or action when appropriate.
message.close();
```

Use an alert for information or an outcome, not for a decision that the caller must await.

### Await a decision with `confirm()`

`confirm()` resolves to `true` for Yes and `false` for No. A normal close, Escape, or an enabled backdrop dismissal also resolves to `false`.

```typescript
const confirmed = await this.$appModal.confirm({
  title: this.scope.locale.DeleteItem(),
  text: this.scope.locale.DeleteItemConfirm(),
});
if (!confirmed) return;

await this.deleteItem();
```

Treat `false` as the non-committing path. Do not call the mutation, close a separate editing dialog, or discard a draft merely because the confirmation was dismissed unless the business workflow explicitly requires that behavior.

### Collect one simple string with `prompt()`

`prompt()` is intended for a single short string. It resolves to the submitted string, or `undefined` when the user cancels or dismisses it.

```typescript
const label = await this.$appModal.prompt({
  title: this.scope.locale.RenameItem(),
  text: this.scope.locale.NewName(),
  defaultValue: this.itemName,
});
if (label === undefined) return;

await this.renameItem(label);
```

An empty string is a submitted value and is distinct from `undefined`. Apply operation-specific trimming and validation before calling a mutation. For multiple fields, structured validation, localized schema metadata, or custom controls, use `dialog()` with `ZForm` instead.

## Render caller-owned content with `dialog()`

Use `dialog()` when the caller owns the content. The first argument supplies the header and render callbacks; `slotDefault` and `slotActions` receive a small render context with an imperative `close()` function.

```tsx
const dialog = this.$appModal.dialog(
  {
    title: this.scope.locale.EditItem(),
    slotDefault: ({ close }) => (
      <div class="space-y-4">
        <p>{this.scope.locale.EditItemHelp()}</p>
        <button type="button" class="btn btn-primary" onClick={close}>
          {this.scope.locale.Done()}
        </button>
      </div>
    ),
  },
  {
    closeOnBackdrop: false,
    closeOnEscape: false,
    showCloseButton: true,
  },
);

// The returned AppModalItem is also an imperative close handle.
void dialog;
```

`dialog()` does not have a result promise. Use the returned `AppModalItem.close()` or the render context's `close()` to close it. `onClose` is a lifecycle notification for cleanup; it does not receive a close reason or carry a business result.

Put presentation and dismissal settings in the second argument. The exact available presentation options and visual defaults are edition-specific; do not assume that Basic's Tailwind/DaisyUI presentation is the Start presentation.

### Schema form followed by confirmation

A common business flow is a structured form followed by a simple confirmation. Keep the two responsibilities separate and keep the entire submit operation in the form's submit lifecycle:

```tsx
const draft = { reason: '' };
const dialog = this.$appModal.dialog(
  {
    title: this.scope.locale.SubmitRequest(),
    slotDefault: () => (
      <ZForm<{ reason: string }>
        data={draft}
        schema={this.requestSchema}
        formTag="div"
        onSubmitData={async ({ value }) => {
          const confirmed = await this.$appModal.confirm({
            title: this.scope.locale.ConfirmSubmission(),
            text: this.scope.locale.ConfirmSubmissionText(),
          });
          if (!confirmed) return;

          await this.requestMutation.mutateAsync(value);
          dialog.close();
        }}
        slotFooter={form => (
          <ZButton
            onPerform={async () => {
              await form.submit();
            }}
          >
            {this.scope.locale.Submit()}
          </ZButton>
        )}
      />
    ),
  },
  { closeOnBackdrop: false },
);
```

The example illustrates the ownership boundaries, not a universal dialog width, draft policy, or error policy:

1. The backend contract or `$apiSchema` supplies the form schema.
2. `ZForm` validates the structured input.
3. `this.$appModal.confirm()` asks only for the Yes/No decision.
4. The mutation runs only after `true`.
5. A declined confirmation leaves the form and its draft available unless the operation defines another policy.
6. The dialog closes only after the mutation succeeds.

For schema-driven forms, see [API Schema Guide](/frontend/api-schema-guide) and [Form Guide](/frontend/form-guide). For standalone asynchronous button behavior, see [Behavior Guide](/frontend/behavior-guide#perform-a-standalone-asynchronous-button-action).

## Use `routedDialog()` for page workflows

Use `routedDialog()` when the dialog content should be an ordinary Zova page with its existing controller, typed params and query, guards, and page-level navigation. It creates a dialog-local router and memory history without changing the main browser URL.

```typescript
const handle = this.$appModal.routedDialog<Selection>({
  route: this.$router.getPagePath('/catalog/picker'),
  title: this.scope.locale.SelectItem(),
});

await handle.ready;
const selection = await handle.result;
if (selection === undefined) return;

this.applySelection(selection);
```

The handle also exposes `push(to)`, `replace(to)`, and `close()`. A hosted page can resolve a typed result through its routed-dialog context, or cancel without a result. Ordinary close and cancellation resolve an unfinished `result` as `undefined`; initialization failures reject the lifecycle promises.

`routedDialog()` is a client-side interaction. Do not call it from server execution or an SSR initialization branch. Defer lifecycle-driven opening to an explicit client boundary. Read [Routed Dialog Guide](/frontend/routed-dialog-guide) for route declarations, page-host adapters, local history, typed props/session state, result handling, presentation settings, and SSR boundaries.

## Commands and reusable actions

A page or component with local interaction ownership can call `this.$appModal` directly. When the action is a stable, reusable, scene-aware command, the command layer can own the call instead.

Each edition provides the same modal command roles through its own command module and prefix:

- Cabloy Basic: `basic-commands:alert`, `basic-commands:confirm`, and `basic-commands:prompt`;
- Cabloy Start: `start-commands:alert`, `start-commands:confirm`, and `start-commands:prompt`.

For example, the Basic command form is:

```typescript
const confirmed = await this.$performCommand('basic-commands:confirm', {
  text: this.scope.locale.DeleteItemConfirm(),
});
if (!confirmed) return;
```

The corresponding Start code uses `start-commands:confirm`. The command names are edition-specific even though the modal roles are parallel. The shared cross-edition service contract is `$appModal`; when writing edition-portable guidance or code, resolve the active edition's command metadata and use its command prefix rather than assuming that one edition's name works in the other.

Use [Command Scene Authoring](/frontend/command-scene-authoring) to decide when a command bean is the right owner. Use [TableCell Authoring Cookbook](/frontend/table-cell-cookbook) for row-action examples that combine commands, dialogs, forms, and mutations.

## Close, dismissal, and ownership

The modal stack applies dismissal according to the presentation options and the active edition's renderer. For the shared business semantics:

- `alert()` returns an `AppModalItem`; it has no result promise.
- `confirm()` returns `false` for No and normal dismissal.
- `prompt()` returns `undefined` for Cancel and normal dismissal.
- `dialog()` returns an `AppModalItem`; its `onClose` callback is notification/cleanup, not a result channel.
- `routedDialog()` returns a handle whose `result` is the business-result channel and whose `close()` is an ordinary close path.

Do not depend on a close-reason argument in `onClose`. If a workflow must distinguish approval, cancellation, and dismissal, represent that distinction in the typed result or feature-specific state. Keep pending mutations and draft ownership in the controller, model, or form that owns the operation; closing a modal is not automatically cancellation of an already-started request.

## Source reading and verification

For the shared service surface, start with these source files in the active edition:

- `zova/src/suite/<edition>/modules/<edition-app>/src/service/appModal.ts` — service methods and promise/handle creation;
- `zova/src/suite/<edition>/modules/<edition-app>/src/types/appModal.ts` — public option, context, and handle types;
- `zova/src/suite/<edition>/modules/<edition-app>/src/lib/appModalItem.ts` — imperative `close()` handle;
- `zova/src/suite/<edition>/modules/<edition-app>/src/bean/behavior.appModal.tsx` — rendering and dismissal behavior;
- the edition's app-module registration — Bean injection and behavior wiring.

For a focused change, verify the interaction shape rather than only the presence of a modal:

1. `alert()` displays the intended message and can be dismissed.
2. `confirm()` gates the mutation and treats No/close as `false`.
3. `prompt()` distinguishes submitted text from `undefined` cancellation.
4. A caller-owned `dialog()` preserves its draft on a declined confirmation and closes only after successful work.
5. A routed dialog keeps navigation local, returns the expected typed result, and is opened only on the client.
6. The affected docs build and internal links resolve with `npm run docs:build`.

## Read together with

- [Frontend Introduction](/frontend/introduction)
- [Behavior Guide](/frontend/behavior-guide)
- [Form Guide](/frontend/form-guide)
- [API Schema Guide](/frontend/api-schema-guide)
- [Command Scene Authoring](/frontend/command-scene-authoring)
- [TableCell Authoring Cookbook](/frontend/table-cell-cookbook)
- [Routed Dialog Guide](/frontend/routed-dialog-guide)
- [SSR ClientOnly](/frontend/ssr-client-only)
