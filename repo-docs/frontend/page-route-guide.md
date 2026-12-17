# Page Route Guide

This guide explains how page route records work in Zova within the Cabloy monorepo.

## Why route records matter

When a page is created, Zova automatically creates a route record.

That route record is the framework-level description of how the page is reached, loaded, authenticated, and rendered within the broader application model and app shell.

## Representative route record

```typescript
import { ZPageCounter } from './.metadata/page/counter.ts';

export const routes: IModuleRoute[] = [
  {
    name: 'counter',
    path: 'counter/:id?',
    component: ZPageCounter,
  },
];
```

## Core route fields

These route fields are the most important:

- `path`
- `name`
- `component`
- `alias`
- `meta`

These are the main surface area for page routing behavior.

## `path`

`path` defines the route path relative to the module. The framework then combines it with the module prefix to form the absolute route path.

This matters because path generation is modular by default.

### Links to page routes

For links to pages in the current Zova router, use `RouterLink` and pass the router-local path to `to`; do not hand-build or prepend `APP_PUBLIC_PATH`:

```tsx
<RouterLink to={this.$router.getPagePath('/home/user/account')}>
  {this.scope.locale['Account Settings']()}
</RouterLink>
```

A UI component that exposes a router-aware `to` prop is equivalent, for example:

```tsx
<VListItem
  title={this.scope.locale['Account Settings']()}
  to={this.$router.getPagePath('/home/user/account')}
  activeClass="text-primary"
/>
```

The router-aware link resolves the configured site history, so its rendered `href` includes the active site public path and its route state can expose active-link semantics such as an active class and `aria-current="page"`. Active route state and visual highlighting are separate concerns: the router determines whether the link is active, while the UI component and theme determine how that state looks. When a component's default active appearance is not sufficiently visible, configure the component's supported active-class or active-color option rather than rebuilding route matching in the page.

Keep native `<a>` for external URLs, downloads, links to another SSR Site, user-authored document links, and other full-document navigation cases. Do not use a native anchor merely because the destination was produced by `$router.getPagePath()` or another page-path helper; those helpers return router-local paths unless an absolute URL was explicitly requested.

## `name`

A route with dynamic params must define `name`. Typed param-aware routing uses the named route identity to generate and resolve the page's runtime params schema; an unnamed parameterized route does not provide the required `$params` contract.

A static route should normally omit `name`. Do not add a name merely for typing, canonical URL generation, or alias convenience: use the path-keyed `$router.getPagePath(...)` helper for a known static path. Keep a static name only when a documented named-route or public-URL contract genuinely requires it.

For ordinary business routes without a `locale` path parameter, omit app-config aliases by default. A system entry, compatibility URL, or explicitly designed user-facing URL may still opt into an alias; record that exception in the route design rather than treating aliases as routine.

## `component`

`component` points to the generated page wrapper such as `ZPageCounter`.

## `alias`

Aliases are supported, but alias handling belongs in the broader routing configuration rather than being treated as an isolated route-local trick.

## `meta`

The route meta surface includes important behavior such as:

- absolute-path behavior
- layout choice
- authentication requirement
- URL-locale handling through `meta.locale`
- component key behavior
- keepAlive behavior
- SSR profile and nested `meta.ssrProfileOptions.responseCache` behavior

Choose `meta.ssrProfile` from the page's rendering contract. Use `session` when the server needs cookie-backed state, protected admission, personalized first paint, or private SSR data; use `public` for an explicit URL-locale or deliberately locale-neutral, cache-safe, hydration-equivalent public contract. A missing `locale` parameter alone does not determine the profile. This is separate from route admission: use `requiresAuth: false` for an anonymous route, and do not treat either profile as an authentication decision.

This is one reason route records matter so much: they are not just URL declarations. They are an application-behavior surface.

### Runtime locale and route locale

Cabloy has two related but different locale mechanisms:

| Concept            | Meaning                                                                                                                                                                                                                                                                                          | Does it change the URL?                                                                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Runtime locale** | The active application language in `app.meta.locale.current`. Its policy comes from frontend `config.locale.default`, `config.locale.items`, and `config.locale.storeKey`; the configured store key can persist a preference in a locale cookie when the effective runtime allows cookie access. | Not necessarily. Switching the runtime locale changes translations and other locale-dependent application state while the current URL can remain unchanged. |
| **Route locale**   | An explicit `:locale` URL parameter on a route that opts into URL-locale handling with `meta.locale: true`. A public alias commonly gives that parameter a shape such as `/:locale(${LocalePattern})?`.                                                                                          | Yes. The locale becomes part of the public route when it is present. The configured default is commonly omitted from an optional locale segment.            |

A route-locale navigation synchronizes the resolved URL locale into `app.meta.locale.current` during SSR and navigation, and the router can canonicalize the default-locale URL. This synchronization is conditional on `meta.locale: true`: a locale-looking path segment on an unrelated route does not by itself enable route-locale behavior. Conversely, a route without a locale parameter can still use a non-default runtime locale selected from configuration or a saved preference.

For Web pages that present business content to anonymous visitors, use route locale by default. This makes the language part of the public URL and lets each locale resolve as its own route variant. The route owner sets `meta.locale: true`, and the Web flavor exposes the intended URL shape through a locale-aware alias. Specify any locale-neutral exception in the product contract. `requiresAuth` and `ssrProfile` remain independent route decisions.

Route locale defines URL and language behavior. CDN/cache enablement belongs to environment and deployment configuration. Do not make CDN availability, cache hits, or cache headers acceptance requirements for a business page. Verify that locale URLs select the intended language and that SSR and hydration render consistently.

Do not treat `config.locale.default`, `APP_LOCALE_DEFAULT`, or a locale cookie as a declaration of a `:locale` route parameter. For URL shape and alias generation, see the [Route Alias Guide](/frontend/route-alias-guide); for enabled languages and runtime-locale policy, see the [Environment and Config Guide](/frontend/environment-config-guide). `meta.ssrProfile` remains a separate rendering and cookie-capability decision, and `requiresAuth` remains a separate route-admission decision. When a public route exposes locale in its URL, its SSR canonicalization and response-cache policy must treat the locale-specific URLs as distinct public variants.

## Route records inside routed dialogs

An ordinary page route can also be the target of a [Routed Dialog](/frontend/routed-dialog-guide). The route still follows the rules on this page: dynamic params require `name`, static routes normally remain unnamed, and generated `$params` / `$query` schemas continue to apply.

The difference is hosting rather than route declaration. A routed dialog runs the target through its own local memory-history router, so navigation inside the dialog does not change the main browser URL or route. Do not infer that every routed-dialog target is a suitable direct browser entry: a feature-specific target may require a page-host contract supplied only by its routed-dialog workflow.

## Route -> shell -> routed page

A useful frontend mental model is:

1. the route record identifies the page
2. route metadata chooses the logical shell/layout
3. the resolved shell hosts the routed page
4. guards and aliases can still affect how the page is reached

That is why routing in Zova is not only about URLs. It is also about how the app shell and navigation policy shape the visible screen.

### Layout selection

If a page route does not specify a layout, Zova uses the default layout.

Representative route shape:

```typescript
export const routes: IModuleRoute[] = [
  {
    path: 'counter',
    component: ZPageCounter,
    meta: {
      layout: 'default',
    },
  },
];
```

The system also distinguishes common built-in layout placeholders such as:

- `empty`
- `default`

These names act as logical layout choices rather than hard-coded component filenames.

A representative env mapping looks like this:

```txt
env/.env
LAYOUT_COMPONENT_EMPTY = home-layout:layoutEmpty
LAYOUT_COMPONENT_DEFAULT = home-layout:layoutTabs
```

That means route metadata chooses the logical layout, while env/config decides which actual layout component should back that choice for the active runtime variant.

This is the practical app-shell boundary in Zova: routed pages do not appear alone. They appear inside the resolved layout shell for the current runtime variant.

For the thin root app host that renders the routed tree before layout-specific behavior continues, see [Zova App Guide](/frontend/zova-app-guide).

In the current Basic source, that shell is represented concretely by admin-style, web-style, and empty/minimal layout implementations.

For the broader runtime-selection model behind env and flavor-aware configuration, see [Environment and Config Guide](/frontend/environment-config-guide).
For the onboarding path that leads into shell selection, also see [Frontend Quickstart](/frontend/quickstart).

## Relationship to guards and aliases

Layout selection, navigation guards, and aliases are closely related but they solve different problems:

- route metadata chooses the logical shell and route behavior
- guards decide whether navigation should continue, redirect, or enrich route state
- aliases provide alternate entry paths without changing the main route identity model

Read together with:

- [A-Router Guide](/frontend/a-router-guide)
- [Zova Router Under the Hood](/frontend/zova-router-under-the-hood)
- [Navigation Guards Guide](/frontend/navigation-guards-guide)
- [Route Alias Guide](/frontend/route-alias-guide)
- [Frontend Quickstart](/frontend/quickstart)

If your next question is no longer about the public route record itself but about the `a-router` package that makes routes operational, continue with [A-Router Guide](/frontend/a-router-guide).

## Implementation checks for page-routing changes

When editing page routing, do not only change the URL string.

It should also check whether the route change affects:

- params typing and the required `route.name` for dynamic params, plus static-route name omission
- auth behavior, including whether anonymous admission explicitly requires `requiresAuth: false`
- layout behavior
- whether `meta.locale` should participate in URL-locale behavior
- whether an alias is an explicit system, compatibility, or user-facing URL exception rather than an ordinary business-route default
- SSR profile and nested `meta.ssrProfileOptions.responseCache` behavior, selected from the page's rendering and cache contract
- metadata regeneration
