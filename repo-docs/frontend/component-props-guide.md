# Component Props Guide

This guide explains how component props work in Zova within the Cabloy monorepo.

## Why Zova props feel different

In Zova, component design does not force a hard separation between `Props`, `Emits`, and `Slots` in the same way many Vue codebases do.

Zova uses a more unified approach centered on component props, which makes the programming model more concise and TypeScript-friendly.

## Add props support

Example: add props support to component `card`.

```bash
npm run zova :refactor:componentProps card -- --module=training-student
```

## Define props

Representative pattern:

```typescript
import { ISlot } from 'zova';

export interface ControllerCardProps {
  content?: string;
  onReset?: () => void;
  slotHeader?: ISlot;
  slotDefault?: (name: string) => VNode;
}
```

This is important because the props contract can describe ordinary values, callbacks, and slot-like behavior in one consistent shape.

## Default values

Representative pattern:

```typescript
class ControllerCard {
  static $propsDefault = {
    content: 'no content',
  };
}
```

## Use props in the controller

Zova injects `$props` into the controller base class.

Representative pattern:

```typescript
class ControllerCard {
  render() {
    return (
      <div>
        <div>{this.$props.slotHeader?.()}</div>
        <div>{this.$slotDefault?.('tom')}</div>
        <div>{this.$props.content}</div>
        <button onClick={() => this.$props.onReset?.()}>Reset</button>
      </div>
    );
  }
}
```

## Pass props to child components

Representative pattern:

```typescript
<ZCard
  content="custom content"
  onReset={() => {
    console.log('onReset is invoked');
  }}
  slotHeader={() => {
    return <div>custom header</div>;
  }}
  slotDefault={name => {
    return <div>{name}</div>;
  }}
/>
```

## Choose automatic or explicit attribute forwarding

In Cabloy Basic, generated Zova wrappers use `inheritAttrs: 'auto'` by default through `prepareComponentOptions()`. Keep that default for components with a clear render root that should receive ordinary caller attributes. Use `inheritAttrs: false` when the Controller or Render needs to choose which element receives an attribute, or when it must control which source wins during prop assembly.

| Mode                   | What happens                                                                                                                                                                                                                                                                                         |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `inheritAttrs: 'auto'` | The Cabloy Vue fork runs `filterZovaAttrs()` before automatically forwarding undeclared attrs to the render root. It preserves `class`, `style`, event listeners, and ordinary scalar attributes such as `id`, `aria-*`, and `data-*`. It skips object and function values under ordinary attr keys. |
| `inheritAttrs: false`  | Automatic forwarding is disabled, so that filter does not run for the wrapper. The Controller or Render explicitly binds the intended props and attrs to the intended target.                                                                                                                        |

The filter applies to **automatic forwarding**, not to declared runtime props or the Controller's `$attrs` view. For example, `ZCard` consumes its declared `onReset` prop in the Controller, while a caller's `id` falls through to the root `<div>`. `ZButton` likewise keeps `onPerform` as a Controller prop while allowing a native `onClick` on the root `<button>`.

`'auto'` is a Cabloy Vue extension, not a DOM attribute allowlist or a sanitizer. An undeclared scalar can still fall through. If a target intentionally accepts an object-valued DOM or custom-element property, bind it explicitly rather than relying on fallthrough. Also, `false` does not filter an explicit spread: forward only the attributes the target is meant to receive, rather than spreading the entire Controller `$props` into a DOM element.

`FormFieldInput` is an example of explicit assembly: it uses `false` and builds the native input props from typed renderer options and the FormField render context. See [DTO-driven renderer options](/frontend/form-guide#dto-driven-renderer-options-are-typed-configuration-not-generic-attrs) for its override rules.

## Practical implications for component API design

When creating or refactoring Zova components, do not automatically impose a generic Vue component API style.

A better default is:

1. use the Zova refactor command to add the props skeleton
2. keep the props contract explicit and typed
3. treat props as the main contract surface for values, callbacks, and slot-like behavior
4. preserve the controller-oriented way of consuming props inside the component
