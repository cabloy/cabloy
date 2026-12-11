# Page Meta Guide

This guide explains how page metadata works in Zova within the Cabloy monorepo.

Use this page after [Router View Hosts Guide](/frontend/router-view-hosts-guide) and [Router Tabs Mechanism](/frontend/router-tabs-mechanism) when your next question is no longer “which routed host owns this page?” but “how should the page author update task-level title, dirty state, or form scene in the routed shell?”.

In the current public Cabloy Basic source, Page Meta is mainly a `routerViewTabs` concern rather than a universal routed-host feature.

Read this together with:

- [Page Route Guide](/frontend/page-route-guide)
- [A-Router Guide](/frontend/a-router-guide)
- [Router View Hosts Guide](/frontend/router-view-hosts-guide)
- [Router Tabs Mechanism](/frontend/router-tabs-mechanism)
- [Router Tabs Layout Integration](/frontend/router-tabs-layout-integration)
- [Router Tabs Route Meta Cookbook](/frontend/router-tabs-route-meta-cookbook)
- [Form Guide](/frontend/form-guide)
- [Permission, formScene, and Action Visibility Guide](/frontend/permission-formscene-action-visibility-guide)
- [SSR SEO Meta](/frontend/ssr-seo-meta)

## Why this guide exists

After contributors understand route meta, router-view hosts, and the router-tabs model, the next practical question is often about task-level page presentation:

- when should a page update its visible task title?
- how should a page mark itself dirty?
- how can create/edit form state affect the routed shell?
- what is the difference between `route.meta` and `pageMeta`?
- why does `$router.setPageMeta(...)` matter in `routerViewTabs` but not in every host?

This guide is the authoring-focused answer to those questions.

## The shortest accurate mental model

The shortest accurate model is:

1. route meta such as `tabKey`, `componentKey`, and `keepAlive` defines routed-host identity and workbench behavior
2. page code calls `$router.setPageMeta(this.$pageRoute, pageMeta)` when task-level presentation should change
3. the shared router bean forwards that update to registered router-view hosts
4. `routerViewTabs` delegates the update to `ModelTabs`
5. `ModelTabs` stores the metadata on the level-2 work item matched by the route's `fullPath`
6. the relevant layout reads that metadata to render task-level title and icon state

That is why page metadata is not the same thing as route metadata.

- **route meta** shapes routed identity and host behavior before or during route processing
- **page meta** updates task-level presentation after the page instance is already participating in the routed host

## Source-confirmed runtime path

The highest-value current Basic source path is:

1. `zova/src/suite-vendor/a-zova/modules/a-router/src/types/pageMeta.ts` defines `IPageMeta`
2. `zova/src/suite-vendor/a-zova/modules/a-router/src/types/routerView.ts` allows routed work items to carry `pageMeta`
3. `zova/src/suite-vendor/a-zova/modules/a-router/src/bean/bean.router.ts` forwards `$router.setPageMeta(...)` updates to registered router-view hosts
4. `zova/src/suite-vendor/a-zova/modules/a-router/src/lib/routerViewBase.tsx` provides the default no-op host behavior
5. `zova/src/suite-vendor/a-zova/modules/a-routertabs/src/component/routerViewTabs/controller.tsx` overrides `setPageMeta(...)` and delegates to `ModelTabs`
6. `zova/src/suite-vendor/a-zova/modules/a-routertabs/src/model/tabs.ts` stores and merges `pageMeta` on the routed work item
7. `src/component/blockPageEntry/controller.tsx` in the [Resource page-entry module for your edition](#resource-page-entry-by-edition) shows how the form controller writes page meta
8. `zova/src/suite/a-home/modules/home-indexadmin/src/page/dashboard/controller.tsx` shows a current custom-render page-meta call site
9. `zova/src/suite/a-home/modules/home-layoutadmin/src/component/layoutAdmin/render.tabs.tsx` shows the clearest current visible shell consumer

A compact interpretation is:

- page code emits page meta through `$router.setPageMeta(...)`
- the router forwards it to all registered routed hosts
- each host may handle the update or ignore it; the tabs host stores it on the work item matched by the route
- the shell renders title, dirty, and form-scene signals from that stored metadata

## The public page-meta surface

The public page-meta type is `IPageMeta`.

Representative source:

- `zova/src/suite-vendor/a-zova/modules/a-router/src/types/pageMeta.ts`

Representative shape:

```typescript
export interface IPageMeta {
  pageTitle?: string;
  pageDirty?: boolean;
  formMeta?: IFormMeta;
  onCustomRender?: (tabItem: IRouteViewRouteItem) => VNodeChild;
  onCustomRenderIsolate?: (tabCurrent: IRouteViewTabCurrent) => VNodeChild;
}
```

The two render callbacks are optional shell-rendering hooks. They are useful when a page needs to replace the usual text-only task label with a small reactive presentation, such as a status badge or clock. They are not a replacement for the page's main `render()` output.

### `onCustomRender`

`onCustomRender` customizes the content of a non-anchor level-2 tab item. The callback receives the corresponding `IRouteViewRouteItem` and returns a Vue `VNodeChild`:

```typescript
this.$router.setPageMeta(this.$pageRoute, {
  onCustomRender: tabItem => <span>{tabItem.pageMeta?.pageTitle || 'Working'}</span>,
});
```

In the current Admin tabs renderer, this callback takes precedence over `pageTitle` for that tab item. The returned content is rendered inside the level-2 tab label. Use the callback argument for stable tab-item metadata; use the page/controller's reactive state when the label itself needs to update.

### `onCustomRenderIsolate`

`onCustomRenderIsolate` customizes the active anchor item's isolated level-2 presentation. The callback receives the current `IRouteViewTabCurrent` and returns a Vue `VNodeChild`:

```typescript
this.$router.setPageMeta(this.$pageRoute, {
  onCustomRenderIsolate: () => <span class="badge">Online</span>,
});
```

In the current Admin tabs renderer, this callback has precedence over the anchor's `pageTitle` and the ordinary level-2 tab list. It is therefore appropriate for a page-specific shell area that should be shown in place of the default current-item title. The current Basic dashboard uses this hook for its live time badge.

These callbacks are currently consumed by the Admin layout's tabs renderer. Do not assume that every routed host or every edition renders them; verify the concrete host and layout before relying on custom shell output.

### `pageTitle`

`pageTitle` is the task-level title for the current routed work item.

In the Admin tabs layout, this is the level-2 work item label, distinct from the broader menu-backed workspace title.

### Resource page entry by edition

| Edition      | Page-entry block key             | Page-entry module directory                            |
| ------------ | -------------------------------- | ------------------------------------------------------ |
| Cabloy Basic | `basic-pageentry:blockPageEntry` | `zova/src/suite/cabloy-basic/modules/basic-pageentry/` |
| Cabloy Start | `start-pageentry:blockPageEntry` | `zova/src/suite/cabloy-start/modules/start-pageentry/` |

### Resource entry `pageTitleKey`

In both editions, the Resource page-entry block derives `pageTitle` from the current form data. By default, it tries `name`, `title`, and `code` in that order, using the first non-blank string. A resource with only `code` needs no extra configuration, and a populated `title` still takes precedence over `code`.

Set `pageTitleKey` on the page-entry block in the DTO to override the default. A string tries just that field (for example, `pageTitleKey: 'orderNo'`). An array tries the listed fields in order and does not append the defaults. The following example uses the Basic block key; in Start, use `start-pageentry:blockPageEntry` instead:

```typescript
@Dto({
  blocks: [
    ZovaRender.block('basic-pageentry:blockPageEntry', {
      pageTitleKey: ['code', 'title'],
      blocks: [
        // form and toolbar blocks
      ],
    }),
  ],
})
```

Use the same configuration in the create, update, and view DTOs when those scenes should show a consistent task title. Do not add a synthetic `name` field just for the tab label.

Keep these boundaries in mind:

- `pageTitleKey` controls the routed-shell level-2 task title, not the OpenAPI schema title or the browser document title.
- Each candidate is an exact top-level form-data key, not a dotted path or a formatter. Missing values, non-string values, and empty or whitespace-only strings are skipped.
- If no candidate matches, the runtime falls back to the resolved form DTO schema's OpenAPI `title`. Pass `[]` to use that fallback directly. A create DTO can set an operation-specific title such as `openapi: { title: $locale('CreateProduct') }` for its initial task label.

### `pageDirty`

`pageDirty` tells the routed shell whether the current work item should appear dirty.

Typical visible effect:

- an asterisk or similar dirty indicator in the task-level UI

### `formMeta`

`formMeta` lets the routed shell reflect form-scene context such as `create` or `edit`.

In the current Basic source, this can affect task-level icon treatment.

A practical way to read it is:

- page/form code derives `formMeta`
- the routed shell consumes `formMeta`
- `formScene` is therefore not only a form concern; it also becomes task-level visual state in the current tabs-based shell

If you want the full cross-layer runtime path from `formScene` to `formMeta`, then to `pageMeta`, and finally to visible shell/tab state, continue with [Form Scene to Page Meta Guide](/frontend/form-scene-to-page-meta-guide).

## What page meta is not

Keep these boundaries clear.

### It is not route meta

Do not treat `pageMeta` as a late mutation form of `route.meta`.

- `route.meta` belongs to route declaration and routed-host behavior
- `pageMeta` belongs to the active page instance and its task-level presentation

If your question is “which workspace should this route belong to?” or “should this route reuse one page instance?”, that is a route-meta question, not a page-meta question.

### It is not business state ownership

Do not use `pageMeta` as the primary storage place for business data.

Business state still belongs in page/controller/model/service code.

`pageMeta` should stay small and presentation-oriented.

### It is not guaranteed to be the browser document title

`pageTitle` is a task-level routed-shell title surface.

It may align with visible shell labels, but contributors should not assume it is automatically identical to browser-level document-title handling unless they verify the current consumer path.

A practical rule is:

- use **page meta** for task-level shell presentation
- use **SSR/browser metadata** for document title and SEO-oriented head output

For the SSR/browser metadata path, see [SSR SEO Meta](/frontend/ssr-seo-meta).

### It is not a universal routed-host contract

`pageMeta` is most meaningful in hosts that actually model task-level routed items.

In the current source:

- `routerViewTabs` supports host-level page-meta updates
- `routerViewEmpty` does not add a richer host-level page-meta model
- `routerViewStack` does not override `setPageMeta(...)`

That means page-meta authoring is mainly a `routerViewTabs` concern.

## The runtime path

### 1. Page code calls `$router.setPageMeta(...)`

In the [page-entry module for your edition](#resource-page-entry-by-edition), see:

- `src/component/blockPageEntry/controller.tsx`
- `src/component/blockForm/controller.tsx`

After resolving the [Resource entry title](#resource-entry-pagetitlekey), the page-entry controller forwards it with the current dirty state and form scene:

```typescript
this.$router.setPageMeta(this.$pageRoute, { pageTitle, pageDirty, formMeta: this.formMeta });
```

### 2. `BeanRouter` forwards the update to registered hosts

Representative source:

- `zova/src/suite-vendor/a-zova/modules/a-router/src/bean/bean.router.ts`

Representative pattern:

```typescript
setPageMeta(route, pageMeta) {
  for (const routerView of this._routerViews) {
    routerView.setPageMeta(route, pageMeta);
  }
}
```

This means the router bean is not itself the state owner.

It is the forwarding boundary between page code and routed hosts. The base router-view host provides a no-op `setPageMeta(...)`, so a host that does not override it can ignore the update without changing the page or route record.

### 3. `routerViewTabs` delegates to `ModelTabs`

Representative source:

- `zova/src/suite-vendor/a-zova/modules/a-routertabs/src/component/routerViewTabs/controller.tsx`
- `zova/src/suite-vendor/a-zova/modules/a-routertabs/src/model/tabs.ts`

Representative pattern:

```typescript
public setPageMeta(route, pageMeta) {
  this.$$modelTabs.setPageMeta(route, pageMeta);
}
```

Inside `ModelTabs`, the update is resolved by searching the tab items for the matching `route.fullPath`, then applied to that routed work item. The incoming object is shallow-merged with the existing `pageMeta`, so a later call can update one field without clearing the other fields already stored on that work item.

This is the crucial source-level fact:

- **page metadata is stored on the routed work item, not on the route record itself**

### 4. The active layout consumes the stored page meta

The clearest Basic page-meta consumer is the Admin layout:

- `zova/src/suite/a-home/modules/home-layoutadmin/src/component/layoutAdmin/render.tabs.tsx`

The Web layout has a related tabs presentation, but its current renderer does not read `pageMeta`:

- `zova/src/suite/a-home/modules/home-layoutweb/src/component/layoutWeb/render.tabs.tsx`

In the current Admin layout, the renderer can use page meta for:

- task-level title rendering
- dirty indicators
- create/edit icon signals derived from `formMeta.formScene`
- custom content for level-2 tab items through `onCustomRender`
- isolated content for the active anchor item through `onCustomRenderIsolate`

The current Admin tabs renderer applies custom content in this order:

1. if the active anchor item has `onCustomRenderIsolate`, render that isolated result
2. otherwise, if the anchor item has `pageTitle`, render that title
3. otherwise, render the other level-2 items; each item uses `onCustomRender(tabItem)` when present, otherwise its `pageTitle`

When tabs caching is enabled, this renderer wraps the custom shell output in `ClientOnly`. The current Web layout's tabs renderer does not read these page-meta callbacks, so do not assume that the same custom output appears in every layout or routed host.

## The most important authoring pattern

The Resource page-entry controller follows this pattern in both editions.

### Initialize task presentation from loaded data

When page data becomes ready, set the initial title and non-dirty state.

Representative pattern:

```typescript
this.setPageMeta(this.formData, false);
```

### Mark the task dirty on form changes

Representative pattern:

```typescript
onChanged={data => {
  $$pageEntry.setPageMeta(data, true);
}}
```

### Clear dirty state after successful submit

Representative pattern:

```typescript
async submitData(data) {
  await mutationSubmit?.mutateAsync(data.value as any);
  this.setPageMeta(data.value, false);
}
```

This sequence gives the routed shell a stable task title, a live dirty signal, and scene-aware icon context without moving that concern into menu state or route meta.

## FAQ-style scenarios

### Scenario 1: the route is correct, but the task title is too generic

Typical situation:

- the workspace grouping is already correct through `tabKey`
- the page instance identity is already correct through `componentKey` or default behavior
- but the visible level-2 task label should show the loaded record name instead of a generic page label

Use page meta here, not route meta.

Representative pattern:

```typescript
const pageTitle = data?.name;
this.$router.setPageMeta(this.$pageRoute, { pageTitle });
```

This changes task-level presentation without changing workspace grouping or page-instance identity.

### Scenario 2: a form starts clean, becomes dirty while editing, then returns clean after submit

This is the most common page-meta lifecycle.

Representative pattern:

```typescript
this.setPageMeta(this.formData, false);

onChanged={data => {
  this.setPageMeta(data, true);
}}

async submitData(data) {
  await mutationSubmit?.mutateAsync(data.value as any);
  this.setPageMeta(data.value, false);
}
```

Use this when the shell should reflect unsaved work without moving dirty tracking into menu state or route declaration.

### Scenario 3: create and edit pages should look different in the shell

If the shell should distinguish create work from edit work, include `formMeta` in page meta updates.

Representative pattern:

```typescript
this.$router.setPageMeta(this.$pageRoute, {
  pageTitle,
  pageDirty,
  formMeta: this.formMeta,
});
```

In the current Basic source, this lets the layout derive task-level icon treatment from `formMeta.formScene`.

### Scenario 4: I need a custom task-level shell presentation

Use one of the custom render hooks when the normal title text is not enough:

```typescript
this.$router.setPageMeta(this.$pageRoute, {
  onCustomRenderIsolate: () => (
    <span class="badge badge-primary">{this.statusText}</span>
  ),
});
```

Use `onCustomRender` for a non-anchor level-2 item and `onCustomRenderIsolate` when the active anchor item's presentation should replace the ordinary level-2 item row. The callback may close over reactive controller state, as in the current dashboard clock example:

- `zova/src/suite/a-home/modules/home-indexadmin/src/page/dashboard/controller.tsx`

These are routed-shell presentation hooks, not browser document-title or SEO metadata APIs.

### Scenario 5: I only want to change browser document title

Use [`$useMeta(...)` in the SSR SEO Meta guide](/frontend/ssr-seo-meta#usemeta), not `$router.setPageMeta(...)`.

`pageTitle` is a routed-shell task-title surface first. `$useMeta(...)` owns SSR-aware document-head metadata, including the browser title:

```typescript
this.$useMeta({
  title: 'Product catalogue',
});
```

When the title depends on reactive page state, pass a function so the client metadata surface updates with that state:

```typescript
this.$useMeta(() => ({
  title: this.product?.name ?? 'Product',
}));
```

Use page meta as well only when the routed shell needs its task label to change independently. For example, a record editor may set `pageTitle` for its Admin tab and `$useMeta(...)` for the browser title; neither API automatically updates the other.

For title templates, descriptions, other head tags, and the static-versus-reactive behavior of `$useMeta(...)`, continue with [SSR SEO Meta](/frontend/ssr-seo-meta).

## A compact helper pattern

When a page repeatedly updates title, dirty state, and form scene together, keep the write path centralized.

Representative pattern:

```typescript
setPageMeta(pageTitle: string | undefined, pageDirty?: boolean) {
  if (!this.$pageRoute) return;
  this.$router.setPageMeta(this.$pageRoute, { pageTitle, pageDirty, formMeta: this.formMeta });
}
```

This is usually better than scattering several independent `$router.setPageMeta(...)` calls across unrelated handlers.

## When you should update page meta

Update page meta when the routed task presentation changes.

Typical cases:

- the loaded record changes the task title
- the form becomes dirty or returns to a clean state
- the form scene should visibly distinguish create vs edit work
- the current work item needs a more specific task label than the workspace title
- the page needs one small shell-facing metadata update without changing route identity or layout-owned menu info

Avoid updating page meta for concerns that are really:

- workspace grouping questions
- page-instance reuse questions
- broad business state storage
- low-level transient values that the shell does not need to present

## `pageMeta` vs router-tabs route meta

Use this split:

- use route meta such as `tabKey`, `componentKey`, `componentKeyMode`, and `keepAlive` to decide **how the route participates in the workbench**
- use page meta to decide **how the current work item should be presented after it is already open**

A compact rule:

- **route meta answers identity**
- **page meta answers presentation**

## Cache and dirty-state safety

The current router-tabs model resets restored `pageDirty` state when cached tabs are loaded.

This is intentional.

A restored work item should not automatically claim unsaved work unless the application can truly re-establish that state.

That means contributors should treat `pageDirty` as a live task-state presentation signal, not as a durable business-truth record.

## Edition note

This guide describes the shared routed-host contract. Use the [page-entry module for your edition](#resource-page-entry-by-edition) when following the Resource examples. Visible shell presentation can still differ by edition, layout, or UI layer; Basic-specific examples are labeled as such.

## Suggested reading order when debugging page-meta behavior

If the task is specifically about page metadata, read these in order:

1. this page
2. the concrete page controller that calls `$router.setPageMeta(...)`
3. [Router View Hosts Guide](/frontend/router-view-hosts-guide)
4. [Router Tabs Mechanism](/frontend/router-tabs-mechanism)
5. [Router Tabs Layout Integration](/frontend/router-tabs-layout-integration)

This keeps the authoring entrypoint in view before you descend into host and layout internals.

## A compact authoring checklist

Before adding or changing page-meta logic, ask:

1. is this really a task-presentation change rather than a route-identity change?
2. does the shell need this information, or is it only business state?
3. should the title come from loaded data, form state, or some other stable task label?
4. should dirty state reset after successful submit?
5. is the current routed host actually a page-meta consumer?

If those answers are clear, the page-meta update path is usually clear too.

## Common mistakes to avoid

### Mistake 1: using route meta when the real problem is task presentation

If the route is already in the right workspace and page instance, do not reach for `tabKey` or `componentKey` just to change the visible task label.

Use page meta instead.

### Mistake 2: storing business payloads in page meta

Keep `pageMeta` small and shell-facing.

If the data matters to business logic, it probably belongs elsewhere.

### Mistake 3: assuming every routed host consumes page meta

Do not overgeneralize `routerViewTabs` behavior to `routerViewEmpty` or `routerViewStack` without verification.

### Mistake 4: assuming `pageDirty` is durable across cache restore

The current model intentionally clears restored dirty signals.

## Summary

Page metadata is the routed-shell presentation layer for an already-open page task.

Use `$router.setPageMeta(this.$pageRoute, ...)` when the current work item should update its title, dirty state, or form-scene-driven visual context.

Keep the architectural split clear:

- route meta controls routed identity and host behavior
- page meta controls task-level presentation after the page is already open

## See also

- [Router View Hosts Guide](/frontend/router-view-hosts-guide)
- [Router Tabs Introduction](/frontend/router-tabs-introduction)
- [Router Tabs Mechanism](/frontend/router-tabs-mechanism)
- [Router Tabs Layout Integration](/frontend/router-tabs-layout-integration)
- [Router Tabs Route Meta Cookbook](/frontend/router-tabs-route-meta-cookbook)
- [Form Guide](/frontend/form-guide)
