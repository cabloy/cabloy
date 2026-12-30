# Form Guide

This guide explains how to build forms in Zova with a practical, tutorial-style path.

Zova Form is not only a thin Vue wrapper around a form library. It is a Zova-native form layer built around:

- controller-oriented frontend architecture
- schema-driven field rendering
- Zod-friendly validation
- behavior-based field layout and customization
- provider-based render selection

Use this page together with:

- [Component Guide](/frontend/component-guide)
- [Behavior Guide](/frontend/behavior-guide)
- [API Schema Guide](/frontend/api-schema-guide)
- [Zod Guide](/frontend/zod-guide)
- [Model Resource Owner Pattern](/frontend/model-resource-owner-pattern)
- [Zova Form Under the Hood](/frontend/zova-form-under-the-hood)
- [Zova Form Source Reading Map](/frontend/zova-form-source-reading-map)

> [!TIP]
> **Zova Form docs path**
>
> 1. **[Form Guide](/frontend/form-guide)** — learn the public authoring surface
> 2. **[Zova Form Under the Hood](/frontend/zova-form-under-the-hood)** — learn how the runtime pieces cooperate
> 3. **[Zova Form Source Reading Map](/frontend/zova-form-source-reading-map)** — learn which files to read next
>
> **You are here:** step 1.
> **Next recommended page:** [Zova Form Under the Hood](/frontend/zova-form-under-the-hood).

If your next question is how these public APIs cooperate internally at runtime, continue with [Zova Form Under the Hood](/frontend/zova-form-under-the-hood).

If your next question is how `formScene` becomes `formMeta`, then `pageMeta`, and finally visible shell/tab state, continue with [Form Scene to Page Meta Guide](/frontend/form-scene-to-page-meta-guide).

If your next question is how backend/entity schema metadata drives field-level reactive form behavior such as normalization, derived values, and field-to-field updates, continue with [Schema-Driven Field Effects Guide](/frontend/schema-driven-field-effects-guide).

## What you should learn first

If you only remember one idea, remember this one:

> In Zova, a form is centered on a form controller and field controllers, while schema, provider config, and behaviors decide how much of the UI should be automatic and how much should be customized.

That leads to four common authoring surfaces:

- `ZForm` — the root form component
- `ZFormFieldPreset` — the quickest way to render a standard field
- `ZFormField` — the low-level custom field entry
- `ZFormFieldBlank` — a free layout row for buttons and other non-field content

## One running example through this guide: Student

To keep the guide concrete, the examples below all use the same teaching resource:

- resource: `training-student:student`
- representative fields: `name`, `level`, and `mobile`
- common scenes: Student create, Student edit, and Student view

That Student thread is a good specimen because it grows through the same path most real business forms follow:

1. generated CRUD structure
2. schema-driven form rendering
3. metadata-driven field rendering
4. custom field rendering only where the business UI needs it

So as you read the code samples below, treat them as different stages of the same Student form rather than unrelated fragments.

If your next question is not only how a schema-driven form renders, but how backend/entity field metadata can attach live field-to-field behavior such as normalization and derived-value updates, continue with [Schema-Driven Field Effects Guide](/frontend/schema-driven-field-effects-guide).

## Step 1: Choose the right form style

Before writing code, choose which of these three styles matches your Student page.

### Style A: schema-driven form

Use this when:

- the backend Student contract already describes the form well
- you want labels, defaults, readonly behavior, and render metadata to come from schema-driven truth
- you want the shortest path to a working Student create/edit/view page

### Style B: manual form

Use this when:

- one Student field needs very custom UI behavior
- the page has unusual interaction or layout rules
- you want to wire one field directly through a field slot

### Style C: mixed form

Use this when:

- most Student fields can use preset or schema-driven rendering
- one or two Student fields need a custom renderer
- you need action rows, helper rows, or page-specific layout blocks

A practical rule is:

- start with **schema-driven** if the Student contract is already strong
- use **mixed** for most business forms
- drop to **manual** only where the UI really needs it

## Step 2: Start with the smallest useful Student form

The smallest useful Zova form is usually a mixed Student form with `ZForm`, a couple of fields, and one submit row.

```tsx
<ZForm data={this.studentFormData} onSubmitData={data => this.submitStudent(data)}>
  <ZFormFieldPreset name="name" layout={{ label: 'Student Name:' }}></ZFormFieldPreset>

  <ZFormFieldPreset
    name="level"
    render="basic-select:formFieldSelect"
    options={{ items: this.levelItems }}
    layout={{ label: 'Level:' }}
  ></ZFormFieldPreset>

  <ZFormFieldBlank
    slotDefault={$$form => {
      return (
        <button disabled={$$form.formState.isSubmitting} type="submit" class="btn btn-primary">
          Save Student
        </button>
      );
    }}
  ></ZFormFieldBlank>
</ZForm>
```

What this gives you immediately:

- form state ownership through `ZForm`
- standard Student fields through `ZFormFieldPreset`
- submit state through `$$form.formState.isSubmitting`
- a Zova-native Student form flow without hand-building local state wiring

## Step 3: Understand the field components

The three field entries are intentionally different.

### `ZFormFieldPreset`

Use `ZFormFieldPreset` when you want the standard form pipeline with a reusable preset renderer.

Typical Student cases:

- `name` as a standard input
- `level` as a select field
- `mobile` as a standard input or masked input
- any provider-defined standard Student field component

Representative Student field:

```tsx
<ZFormFieldPreset
  name="level"
  render="basic-select:formFieldSelect"
  options={{
    items: this.levelItems,
    placeholder: 'Choose a level',
  }}
  layout={{ label: 'Level:' }}
></ZFormFieldPreset>
```

### `ZFormField`

Use `ZFormField` when you want direct render control.

Representative Student field:

```tsx
<ZFormField
  name="mobile"
  slotDefault={({ propsBucket, props }, $$formField) => {
    return (
      <input
        {...props}
        class="input"
        value={propsBucket.value}
        placeholder="Student mobile"
        onInput={(e: Event) => {
          $$formField.setValue((e.target as HTMLInputElement).value);
        }}
        onBlur={() => {
          $$formField.handleBlur();
        }}
      ></input>
    );
  }}
></ZFormField>
```

Use this when you need to:

- render one Student field manually
- integrate a custom Student UI component
- intercept input and blur behavior yourself
- mix Zova form state with a custom render contract

## DTO-driven renderer options are typed configuration, not generic attrs

A schema-driven renderer may expose an `options` object for backend DTO configuration. Treat that object as the renderer's typed configuration contract, not as an arbitrary Vue `$attrs` bag or a general-purpose DOM sanitizer.

For example, `basic-input:formFieldInput` accepts `IResourceFormFieldInputOptions`. The renderer owns one explicit assembly point for the native input props:

```tsx
const propsNew = {
  // Renderer defaults and FormField behavior.
  type: 'text',
  placeholder: undefined,
  onInput: formFieldInputHandler,
  onBlur: formFieldBlurHandler,
  value: propsBucket.value,

  // DTO/preset configuration is intentionally applied afterwards.
  ...propsBucket.options,

  // FormField render-context props are applied after renderer options.
  ...props,

  // Layout and validation styling remains renderer-owned.
  class: className,
};
```

This spread order is part of the renderer contract:

- renderer defaults provide the baseline behavior;
- `propsBucket.options` is the externally authored, interface-checked configuration and may override the baseline, including `type`, `value`, `onInput`, or `onBlur` when the interface exposes those properties;
- `props` supplies the FormField render context, such as the field `name`, readonly state, and class;
- the final `class` is assembled by the renderer so field layout and validation styling are preserved.

An option callback replaces the renderer callback; callbacks are not merged implicitly. In particular, configuring `onInput` or `onBlur` means that the caller has explicitly taken over that part of the field behavior and is responsible for calling `formField.setValue(...)` or `formField.handleBlur()` when that is required by the renderer's contract. Likewise, configuring `value` explicitly takes ownership of the value supplied to the native control.

The interface is the boundary for normal authoring:

1. define the supported renderer options in `IResourceFormFieldXXXOptions`;
2. expose those options through the DTO or preset type contract;
3. assemble the target component props in one renderer-owned `propsNew` object;
4. preserve the documented spread order and override semantics.

Do not add a separate `pickXXXAttrs`, controller-key allowlist, or `mergeXXXListeners` implementation to every FormField renderer merely to turn this typed configuration object into a generic attrs router. Values such as an undeclared object or function passed through an unchecked cast are outside the supported DTO contract; their behavior is not a FormField renderer guarantee. If DTO data is untrusted, validate or sanitize it once at the DTO/schema boundary rather than duplicating defensive filtering in every renderer.

This contract is specific to DTO/preset renderer options. `FormFieldInput` assembles its input props explicitly; the wrapper's automatic fallthrough filter does not govern that spread. For ordinary Zova components, see [Choose automatic or explicit attribute forwarding](/frontend/component-props-guide#choose-automatic-or-explicit-attribute-forwarding).

### Initialize external state with `onFieldStateReady`

A custom field sometimes has two state surfaces:

- the `ControllerFormField` state owned by `ZForm`
- state owned by the custom renderer or an external resource, such as a widget value or a challenge response

Use `onFieldStateReady` when the custom field needs to synchronize those surfaces after Zova has prepared or reset the field:

```tsx
<ZFormField
  name="externalValue"
  onFieldStateReady={formField => {
    if (this.externalValue !== undefined) {
      formField.setValue(this.externalValue);
    }
  }}
  slotDefault={({ props }, formField) => {
    return (
      <input
        {...props}
        value={formField.field.state.value ?? ''}
        onInput={e => {
          const value = (e.target as HTMLInputElement).value;
          this.externalValue = value;
          formField.setValue(value);
        }}
        onBlur={() => formField.handleBlur()}
      ></input>
    );
  }}
></ZFormField>
```

The callback receives the current `ControllerFormField` instance. It is a field-state lifecycle notification, not a DOM or VNode mounted hook, an asynchronous API-completion callback, or a general replacement for `nextTick`.

Zova invokes it in two important situations:

1. after the field controller has created its field binding and finished its initialization;
2. after a material schema or field-configuration change updates the field options and calls `resetField(this.name)`. Parent validation changes, such as `required[]`, count even when the field property itself is unchanged.

Field refresh always resets field state; there is no blanket reset-suppression option. A form can opt into `localePresentationRefresh` with a stable owner identity when supported schema annotations are display-only for that form. Generic Basic resource entry forms provide their resource/record/scene identity automatically. On a compatible locale transition, the field installs current validators, resets, silently restores its current raw live value, refreshes applicable local validation, and only then invokes `onFieldStateReady`.

Compatibility is conservative: resolved value/validation truth, defaults, references, canonical bindings, and the field's own renderer/options/readonly metadata must remain unchanged. Only recognized schema titles/descriptions, validation-message strings, and titles in the known Basic Form Layout tab/group grammar can differ. Unknown metadata, explicit effects or opaque validation do not authorize restoration. Unrelated static sibling renderer labels do not invalidate an independent field; a field whose own renderer options change still follows normal reset semantics. The known Basic Details renderer owns a nested form, including its exact hidden `_name` auxiliary row schema; descendant behavior stays within that boundary. Arbitrary hidden fields and direct cross-field effects do not receive this exception. This policy assumes permitted annotations are presentation-only, not that arbitrary custom renderers or CEL programs have been proven equivalent.

Replacing an inline `slotDefault` or `onFieldStateReady` closure during ordinary rendering is not itself a material schema change. The latest readiness callback is used when a real refresh occurs. Custom slots remain opaque for automatic value replay; the canonical Basic Input renderer's internal binding slot is a narrowly supported exception, not permission for arbitrary custom slots.

Cold schema loading does not consume the previous comparison facts; a remounted field finalizes after its binding is mounted and behavior initialization is complete. Explicit `reset(...)`, incoming-data replacement, or owner/scene changes invalidate preservation. No stored draft is read or replayed during a locale refresh, and standalone forms retain ordinary reset behavior unless they opt in. TanStack's ordinary reset may retain a value when neither the field nor form has a defined default; ineligibility means no extra value replay, not guaranteed erasure.

The second timing is important: write the external value in the callback **after** the reset, because a write made before `resetField(...)` can be overwritten. If an external API later creates or refreshes the value, synchronize that API result explicitly as well; `onFieldStateReady` does not fetch, retry, or observe external resources for you.

Use input handlers or `formField.setValue(...)` for ordinary value changes, `formField.handleBlur()` for blur state, and `onEffect` when the field needs a value-change effect. `onFieldStateReady` is a replay point for external state after field initialization or reset, not a per-value-change listener.

For the source-level ordering and the relationship between field readiness and rendering, see [Zova Form Under the Hood](/frontend/zova-form-under-the-hood).

### `ZFormFieldBlank`

Use `ZFormFieldBlank` when the row is **not** a real data field.

Typical Student cases:

- save/cancel buttons
- helper text under the Student fields
- page-specific action rows
- custom layout blocks between field groups

Representative shape:

```tsx
<ZFormFieldBlank
  slotDefault={$$form => {
    return (
      <div class="flex gap-2">
        <button disabled={$$form.formState.isSubmitting} type="submit" class="btn btn-primary">
          Save Student
        </button>
        <button type="button" class="btn btn-default" onClick={() => this.cancelEdit()}>
          Cancel
        </button>
      </div>
    );
  }}
></ZFormFieldBlank>
```

A simple memory aid is:

- `ZFormFieldPreset` = convention-first Student field
- `ZFormField` = custom Student field render
- `ZFormFieldBlank` = free row inside the Student form

## Step 4: Add submit behavior

The most common submit hook is `onSubmitData`.

```tsx
<ZForm
  data={this.studentFormData}
  onSubmitData={data => {
    return this.submitStudent(data);
  }}
></ZForm>
```

`onSubmitData` receives submission data plus form API context.

In practice, that means you can:

- read `data.value` as the submitted Student form data
- use `data.formApi` when you need lower-level form access
- pass typed submit metadata if your workflow uses it

### Show loading state

A common pattern is to read loading state from `formState`.

```tsx
slotFooter={$$form => {
  return (
    <div>
      {$$form.formState.isSubmitting && (
        <span class="loading loading-spinner text-primary"></span>
      )}
      <button class="btn btn-primary">Save Student</button>
    </div>
  );
}}
```

### Show errors

Use `onShowError` when you want a centralized user-facing error handler.

```tsx
<ZForm
  onShowError={async ({ error }) => {
    await this.$performCommand('basic-commands:alert', {
      type: 'error',
      text: error.message,
    });
  }}
></ZForm>
```

That is useful when the default Student field-level error state is not enough and the page also wants a broader error message.

## Step 5: Move to schema-driven Student rendering when possible

When `ZForm` receives a `schema` and you do **not** provide a default body slot for the form, Zova can render fields automatically from the schema properties.

```tsx
<ZForm
  data={this.studentFormData}
  schema={this.studentFormSchema}
  formMeta={this.studentFormMeta}
  onSubmitData={data => this.submitStudent(data)}
></ZForm>
```

This is usually the best next step after a manual Student prototype because it lets the backend Student contract drive more of the UI.

Schema-driven rendering is a strong fit when:

- the Student schema already carries field metadata
- frontend and backend should stay close to the same Student contract truth
- you want to reduce duplicated Student field configuration

### Keep an OpenAPI schema current across locale changes

When the form schema comes from `$apiSchema`, titles, descriptions, validation messages, and renderer metadata can change with the active locale. Derive the schema from a live getter inside `$computed`; do not retain an `apiSchemas` facade created before the locale changes:

```ts
get apiSchemasStudentCreate() {
  return this.$apiSchema.trainingStudent.create();
}

protected async __init__() {
  await $QueryEnsureLoaded(() => this.apiSchemasStudentCreate.sdk);
  this.studentFormSchema = this.$computed(() => {
    return this.apiSchemasStudentCreate.requestBody;
  });
}
```

If the page removes or rearranges contract fields, perform that work inside the same computed callback so the derived schema changes with the source schema:

```ts
this.studentFormSchema = this.$computed(() => {
  return omitSchemaProperty(this.apiSchemasStudentCreate.requestBody, 'internalField');
});
```

### Preserve the automatic/custom rendering boundary

| Need                                                                     | Recommended approach                                                                                   |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| The contract already defines the fields and render metadata              | Pass the current schema to `ZForm` and leave the default body slot empty for automatic rendering.      |
| Only page actions are custom                                             | Use `slotHeader`, `slotFooter`, or another structural slot without replacing the automatic field body. |
| One field needs custom UI                                                | Use `ZFormFieldPreset`, `ZFormField`, or a registered renderer while keeping the rest schema-driven.   |
| A reusable renderer is frontend-owned but referenced by backend metadata | Treat it as reverse-chain work: build the relevant Zova flavor and run `npm run deps:vona`.            |
| The page needs unusual local composition                                 | Use manual or mixed form composition deliberately, and render every required field explicitly.         |

A nonempty default body slot is an intentional boundary: it replaces automatic schema-property iteration. Custom field composition still consumes the schema that the form owner provides, so it must use the current locale's schema as well. Read [API Schema Guide](/frontend/api-schema-guide) for the schema ownership and locale-lifetime pattern, and [Tutorial 4: Custom Form/Table Renderers for Level](/fullstack/tutorial-4-custom-level-renderers) when the contract needs a reusable custom renderer.

A practical expression example is a schema-driven field display that formats a numeric value through CEL:

```text
toFixed(getValue('price'), 2)
```

In the shared form CEL scope, `getValue(name)` reads the current field value and `toFixed(...)` returns a string with fixed decimal precision.

Read together with [API Schema Guide](/frontend/api-schema-guide).

## Step 6: Add validation

Zova Form is built on top of TanStack Form and integrates naturally with Zod.

### Use schema-driven validation as the default

When the Student form has a Zod schema, field validation can often be derived from the field schema directly.

That is the best default when:

- the backend Student contract already defines the validation truth
- the frontend should stay close to the same validation semantics

### Add field-level validation when needed

You can also provide validators directly on a field.

```tsx
<ZFormFieldPreset name="name" validators={{ onDynamic: z.string().min(3) }}></ZFormFieldPreset>
```

Or, for a custom Student field:

```tsx
<ZFormField name="mobile" validators={{ onBlur: z.string().min(6) }}></ZFormField>
```

The common validator hooks are:

- `onDynamic`
- `onBlur`
- `onChange`

A practical rule is:

- use schema-derived validation for the default Student contract-driven case
- add field-level validators when one Student field needs an explicit frontend rule

### Handle invalid submit

Useful form-level hooks include:

- `onSubmitInvalid`
- `onShowError`

Zova Form also normalizes server validation failures back into the form pipeline. In practice, backend validation responses such as Student field-oriented 422 errors can flow back into form and field error state instead of being treated as unrelated generic exceptions.

## Step 7: Choose the form scene with `formMeta`

`formMeta` is the main scene-level mode input for the form.

```tsx
this.studentFormMeta = {
  formMode: 'edit',
  editMode: 'update',
};
```

A practical way to read it is:

- `formMode: 'view'` -> Student view form
- `formMode: 'edit'` + `editMode: 'create'` -> Student create form
- `formMode: 'edit'` + `editMode: 'update'` -> Student edit form

This matters because the form pipeline can derive behavior such as readonly field state from the form scene.

If the Student form is in view mode, field rendering can become readonly automatically without every field re-implementing that rule manually.

## Step 8: Customize layout with `layout`, `options`, and `formProvider`

A Zova form is not driven by one source only.

In practice, Student field rendering can be influenced by:

- schema metadata
- field props
- form-level layout defaults
- provider defaults
- field-specific options

### Use `layout` for label and wrapper concerns

```tsx
<ZFormFieldPreset name="level" layout={{ label: 'Student Level:' }}></ZFormFieldPreset>
```

Use `layout` for concerns such as:

- label text
- icon prefix/suffix
- field wrapper presentation
- one field's row-level presentation intent

`layout` is a field-level surface. When the requirement is to arrange multiple schema fields into responsive sections, groups, or tabs, use DTO-driven `formLayout` with `basic-form:blockFormLayout`; see [Form Layout Guide](/frontend/form-layout-guide).

### Use `options` for renderer-specific input props

```tsx
<ZFormFieldPreset
  name="level"
  render="basic-select:formFieldSelect"
  options={{
    items: this.levelItems,
    placeholder: 'Choose a level',
  }}
></ZFormFieldPreset>
```

Use `options` when the concrete Student field renderer needs its own input options.

### Use `formProvider` for page-level behavior and render decisions

`formProvider` is the main provider-level customization surface.

```tsx
<ZForm
  formProvider={{ behaviors: { FormFieldLayout: 'training-student:formFieldLayoutStudent' } }}
>
```

This is useful for:

- provider-defined Student field components
- provider-defined layout behavior
- page-level Student form customization without rewriting every field

Read together with [Behavior Guide](/frontend/behavior-guide).

## Step 9: Decide whether the root should be a real `<form>`

By default, `ZForm` uses `formTag="form"`.

That means:

- the root element is a native `<form>`
- normal submit behavior is available
- Zova wires the submit event into the form controller

If you need the Student form pipeline but do **not** want a native `<form>` root, switch the wrapper tag.

```tsx
<ZForm
  formTag="div"
  data={this.studentFormData}
  schema={this.studentFormSchema}
  onSubmitData={data => this.submitStudent(data)}
></ZForm>
```

Use this when the Student form is embedded inside a larger block system or another page-level orchestration layer.

## Step 10: Use `controllerRef` when the page needs the form instance

Like other Zova components, the preferred instance reference is the **controller instance**, not a generic DOM ref.

```tsx
<ZForm
  controllerRef={ref => {
    this.studentFormRef = ref;
  }}
></ZForm>
```

This is useful when you need to:

- submit the Student form programmatically
- inspect `formState`
- integrate the Student form into a larger page-entry or action system

Example:

```tsx
<button
  onClick={async () => {
    await this.studentFormRef.submit();
  }}
>
  Save Student
</button>
```

## Step 11: Know when to use the advanced base classes

The module also exposes controller base classes for cases where the controller itself should participate more directly in form ownership.

The main exported bases are:

- `BeanControllerFormBase`
- `BeanControllerPageFormBase`

Use these when:

- a reusable Student-related component controller wants typed form access
- a Student page controller wants form-specific helpers while staying in the normal Zova page-controller model
- you want to keep Student page logic and form lifecycle close together

This is an advanced surface. For most page and component authoring, start with `ZForm` and the field components first.

## Step 12: Study one complete CRUD form pattern with the Student resource

When you move from a demo form to a real business page, the best source specimen in this repository is the **Student** teaching thread used across the fullstack tutorials.

That Student thread is useful because it grows from:

- generated CRUD structure
- schema-driven create/edit/view forms
- metadata-driven field rendering
- custom field rendering when the business UI needs it

Use the Student resource when you want a concrete mental model for how `ZForm` fits into Cabloy’s larger contract loop.

### The practical Student CRUD story

A standard Student entry form usually follows this business path:

1. the backend Student resource defines the contract truth
2. the frontend resource model loads schema and provider metadata for Student
3. the page decides whether the Student form is `create`, `edit`, or `view`
4. `ZForm` renders from Student form schema and Student form data
5. submit delegates back to the Student mutation owned by the model

So the page is **not** the place that should invent schema lookup rules or mutation policy.

### Controller-side shape for a Student entry page

A representative Student-oriented controller shape looks like this:

```ts
protected async __init__() {
  this.$$modelResource = await this.bean._getBeanSelector(
    'rest-resource.model.resource',
    true,
    'training-student:student',
  );

  this.studentFormMeta = this.$computed(() => {
    const formScene = this.entryId ? 'edit' : 'create';
    return { ...formMetaFromFormScene(formScene), formScene };
  });

  this.studentFormProvider = this.$computed(() => {
    return this.$$modelResource.formProvider;
  });

  this.studentFormSchema = this.$computed(() => {
    return this.$$modelResource.getFormSchema(this.studentFormMeta);
  });

  this.studentFormData = this.$computed(() => {
    return this.$$modelResource.getFormData(this.studentFormMeta, this.entryId);
  });
}

async submitStudent(data: TypeFormOnSubmitData<StudentFormData>) {
  const mutationSubmit = this.$$modelResource.getFormMutationSubmit(this.studentFormMeta, this.entryId);
  await mutationSubmit?.mutateAsync(data.value);
}
```

Read that example as four ownership boundaries:

- `training-student:student` identifies the business resource
- `ModelResource` owns resource-level Student form schema/data/provider lookup
- `studentFormMeta` decides whether the Student page is create/edit/view
- `submitStudent` delegates to the Student mutation policy instead of inventing a page-local submit rule

### Render-side shape for a Student entry page

Once the Student model side is prepared, the render side can stay thin:

```tsx
<ZForm
  formTag="div"
  data={this.studentFormData}
  schema={this.studentFormSchema}
  formMeta={this.studentFormMeta}
  formProvider={this.studentFormProvider}
  onSubmitData={data => this.submitStudent(data)}
  onShowError={async ({ error }) => {
    await this.$performCommand('basic-commands:alert', {
      type: 'error',
      text: error.message,
    });
  }}
></ZForm>
```

This is the important design lesson:

- the Student page renders the form
- the Student model owns form resource semantics
- the backend Student contract still remains the source of truth for schema-driven behavior

### How the Student example evolves over time

The Student tutorials show a useful growth path:

1. start with generated CRUD
2. let schema drive the Student create/edit/view surfaces
3. reuse built-in field renderers for fields like `level`
4. only add custom Student field renderers when the business UI really needs them

That is the same growth strategy you should usually follow in your own modules.

### Why this is the recommended CRUD architecture

This Student pattern is recommended because:

- the page does **not** own schema lookup rules
- the page does **not** invent its own submit mutation policy
- `ModelResource` owns resource-level form metadata and mutation selection
- `ZForm` stays focused on rendering, validation, and submission flow
- Student-specific UI can deepen later without breaking the contract-first structure

This is also why Cabloy can provide complete CRUD-style form pages with a strong schema-driven surface instead of requiring every page to hand-build form wiring from scratch.

### Unsaved resource drafts

In Cabloy Basic's generic resource entry pages, create and edit forms enable IndexedDB draft recovery by default. After a full browser reload, Recover applies eligible unsaved input to the form without submitting or writing a business record. Successful submission, explicit discard, ordinary Back and task/workspace close delete the corresponding draft; switching between still-open tasks retains it. Standalone `ZForm` forms are not automatically opted into this resource capability.

Draft policy comes from the current schema: normal declared editable fields are included, while readonly, sensitive, file/upload and unsupported values are excluded. Use `@Api.field(ZovaRender.draft(false))` for additional sensitive fields or subtrees, or a scene-specific exclusion such as `ZovaRender.draft(false, 'form-create')`. Resource/global opt-outs and a configurable 24-hour default retention are available.

See [Resource Entry Page Deep Dive: Recovering unsaved create/edit drafts](/frontend/resource-entry-page-deep-dive#recovering-unsaved-create-edit-drafts) for the configuration examples, lifecycle, nested-detail behavior and browser-storage boundaries. Draft storage is not encryption, and two browser tabs with the same resource/task identity share a draft key rather than receiving independent draft sessions.

Read together with:

- [Tutorial 2: Create Your First CRUD](/fullstack/tutorial-2-first-crud)
- [Tutorial 3: Frontend Metadata Sharing](/fullstack/tutorial-3-frontend-metadata-sharing)
- [Tutorial 4: Custom Form/Table Renderers for Level](/fullstack/tutorial-4-custom-level-renderers)
- [Model Resource Owner Pattern](/frontend/model-resource-owner-pattern)

## Quick comparison: schema-driven vs manual vs mixed

Use this table when you are unsure which style to choose.

| Style         | Best fit                                                       | Strengths                                                                                      | Trade-offs                                                               |
| ------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Schema-driven | resource CRUD pages, contract-first forms, metadata-rich pages | least duplication, easiest to keep aligned with backend truth, fastest way to scale many forms | less suitable when one page has unusual UI structure                     |
| Manual        | highly custom UI, one-off interaction-heavy forms              | maximum render control                                                                         | easiest way to drift away from contract truth and duplicate field wiring |
| Mixed         | most business pages                                            | keeps standard fields cheap while leaving room for custom rows or custom renderers             | requires discipline about which layer should own each customization      |

A practical recommendation is:

- use **schema-driven** for standard Student-style resource create/edit/view pages
- use **mixed** for most real business forms
- use **manual** only when the page truly needs renderer-level control

## Relationship map 1: business ownership from resource to form

Use this diagram when the question is:

- who owns the business scene?
- where do schema and data come from?
- how does a resource page reach `ZForm`?

```text
Backend resource contract (example: Student)
  ├─ field definitions
  ├─ validation truth
  └─ frontend render metadata
             │
             ▼
ModelResource / page controller
  ├─ provides formMeta
  ├─ provides formSchema
  ├─ provides formData
  └─ provides formProvider
             │
             ▼
           ZForm
  ├─ owns form controller
  ├─ owns form state / submit / reset
  ├─ resolves schema properties
  └─ creates field render context
```

Read this top-down:

- the **backend resource** still defines the business contract
- the **resource model/page** translates that contract into page-ready form inputs
- `ZForm` owns the frontend form runtime

This is the diagram to use when you are debugging a CRUD form page at the business or architecture level.

## Relationship map 2: field rendering pipeline inside `ZForm`

Use this diagram when the question is:

- why did this field render that way?
- where did the final component choice come from?
- should I change schema metadata, field props, provider config, or behaviors?

```text
ZForm
  └─ field render context
        │
        ├───────────────┬───────────────────┐
        ▼               ▼                   ▼
 ZFormFieldPreset   ZFormField         ZFormFieldBlank
        │               │                   │
        │               │                   └─ free row for buttons / helper content
        │               │
        │               └─ manual slot render
        │                  + setValue / handleBlur
        │
        └─ preset-driven standard field

Field rendering pipeline
  schema/rest + field props + layout + provider config
                        │
                        ▼
                 formProvider.components
                        │
                        ▼
                    behaviors
                        │
                        ▼
                  final rendered field
```

Read this top-down too:

- field components choose how much rendering is automatic vs custom
- schema metadata and field props shape the initial field contract
- `formProvider.components` decides the concrete renderer surface
- behaviors wrap or refine the final UI without changing the higher-level form contract

This is the diagram to use when you are debugging one field instead of the whole resource page.

## Recommended learning path

If you are new to Zova Form, use this order:

1. build one small mixed Student form with `ZForm`, `ZFormFieldPreset`, and `ZFormFieldBlank`
2. add `onSubmitData` and loading/error handling
3. move one Student page to schema-driven rendering
4. add field-level or schema-level validation
5. introduce `formMeta` for Student `view`, `create`, and `edit`
6. introduce `formProvider` only when page-level layout or render behavior needs customization
7. study one Student resource CRUD form and trace how `ModelResource` feeds `ZForm`
8. continue with [Zova Form Under the Hood](/frontend/zova-form-under-the-hood) when you want the runtime explanation behind the public authoring surface
9. continue with [Zova Form Source Reading Map](/frontend/zova-form-source-reading-map) when you need framework-level source details and targeted file-order guidance

That path usually gives the fastest route from first usage to a maintainable business form.

## Common mistakes to avoid

### Mistake 1: starting with manual fields for everything

If the backend Student schema already carries the form truth, start schema-driven or mixed instead of manually wiring every field.

### Mistake 2: treating `ZFormFieldBlank` like a normal field

Use it for action rows and free layout content, not for real data ownership.

### Mistake 3: putting layout policy into every field manually

If the concern is page-wide or provider-wide, prefer `formProvider` and behavior-based customization.

### Mistake 4: forgetting `formMeta`

If the Student page has clear `view`, `create`, or `edit` semantics, encode that through `formMeta` so readonly and edit behavior stay consistent.

### Mistake 5: reaching for advanced base classes too early

Most Student form pages should start with `ZForm` and field components. Use `BeanControllerFormBase` or `BeanControllerPageFormBase` only when the controller-level ownership is genuinely the clearer architecture.

## Edition note

This guide describes the shared Zova Form architecture.

That architecture applies across Cabloy Basic and Cabloy Start. However, visual styling, preset field components, and provider-level UI details can still differ once the task becomes UI-library-specific.

For Cabloy Basic, public examples in this repository currently align with DaisyUI + Tailwind CSS.

## Verification checklist

When documenting or changing Zova Form usage, verify in this order:

1. confirm whether the form should be schema-driven, manual, or mixed
2. confirm whether `formMeta` should be `view`, `create`, or `edit`
3. confirm whether validation truth should come from schema, field-level validators, or both
4. confirm whether layout customization belongs in field props or provider behaviors
5. build the docs site:

   ```bash
   npm run docs:build
   ```

6. verify the page is reachable from the frontend sidebar and the frontend introduction page
