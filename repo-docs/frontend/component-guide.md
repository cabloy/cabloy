# Component Guide

This guide explains how components work in Zova within the Cabloy monorepo.

## What a component means in Zova

A Zova component is not only a reusable render unit. It is also part of the controller-oriented architecture that gives Zova its specific coding style.

That means component design is closely tied to:

- controller-based logic organization
- TSX rendering
- IOC-friendly instance access
- async-friendly module loading
- CSS-in-JS styling through the same controller-oriented architecture

For the practical styling decision map around local `$style`, dedicated style beans, shared/global styles, and token/theme surfaces, also see [CSS-in-JS Guide](/frontend/css-in-js-guide).

## Create a component

Example: create a component named `card` in module `training-student`.

```bash
npm run zova :create:component card -- --module=training-student
```

The component generator also supports named boilerplate variants through `--boilerplate=...`.

A practical current example is a detail-page bulk action controller scaffold:

```bash
npm run zova :create:component actionCreate -- --module=training-student --boilerplate=detailsActionBulk
```

That variant generates a controller registered in `IResourceDetailsActionBulkRecord` and injects `IJsxRenderContextDetails` from the host details runtime.

## Controller definition

Representative component controller shape:

```typescript
@Controller()
class ControllerCard extends BeanControllerBase {
  protected render() {
    return null;
  }
}
```

## Component wrapper

Zova automatically creates a wrapper component for each component.

Representative example:

- component: `card`
- wrapper: `ZCard`

The `Z` prefix is useful because it makes framework components easy to identify quickly inside TSX.

## Use a component

Representative usage pattern:

```typescript
import { ZCard } from 'zova-module-training-student';

class RenderPageCounter {
  render() {
    return <ZCard />;
  }
}
```

## Async loading behavior

Component wrappers can also participate in asynchronous loading behavior automatically.

This matters because the wrapper is not just a naming convenience. It is part of how Zova turns modular code into practical runtime behavior.

## Controller load boundaries

A component or page Controller, optional Style bean, and optional Render bean load in that order. While that initialization chain is pending, Zova can render a loading fallback; an unhandled initialization failure can render an error fallback.

This is a Controller-load boundary, not a generic render, event-handler, or post-initialization async-error boundary. For options, renderer precedence, retry safety, SSR hydration, and the Cabloy Basic / Cabloy Start presentation split, see [Controller Load Boundary Guide](/frontend/controller-boundary-guide).

## Reference the component instance

Instead of relying on template refs in the usual Vue style, Zova prefers direct access to the component controller instance.

Representative pattern:

```typescript
import type { ControllerCard } from 'zova-module-training-student';
import { ZCard } from 'zova-module-training-student';

class RenderPageCounter {
  cardRef: ControllerCard;

  render() {
    return (
      <ZCard
        controllerRef={ref => {
          this.cardRef = ref;
        }}
      />
    );
  }
}
```

## `controllerRef` and internal companion access

`controllerRef` is a consumer-side mechanism: it exposes this component's Controller instance to the component's caller. It is distinct from the internal companion-member access used by a split Controller, Render, and Style implementation.

Inside one component, use direct `this.member` access for ordinary companion state, actions, and generated style classes. For the lookup order, shadowing rule, and cases that require explicit identity or interop access instead, see [Page Guide: Companion-member access](/frontend/page-guide#companion-member-access-in-a-split-page).

## Practical implications for component implementation

Use the Zova component generator for application components. Author the component as an `@Controller()` class extending `BeanControllerBase`, and use the generated `Z*` wrapper at call sites. The wrapper connects the component to Zova's props, controller lifecycle, and loading behavior. Use `controllerRef` when a caller needs access to the controller instance.

Do not hand-write a Vue `defineComponent()` wrapper as a substitute for a Zova application component. Zova's generated wrappers may use `defineComponent()` internally; leave those wrappers to the generator. A hand-written Vue component is appropriate at an interop boundary where a third-party API explicitly expects one.
