# Route Alias Guide

This guide explains how route aliases work in Zova within the Cabloy monorepo.

## Why route aliases exist

In a modular routing system, the real page path and the user-facing path are not always the same.

A home-page example shows this clearly:

- a module may provide a real internal page path
- users may still expect a simpler public-facing path such as `/`

Route aliases bridge that gap.

Aliases are an explicit public-URL contract, not a default convenience layer. Ordinary business routes without `locale` params should keep their canonical module path and omit an app-config alias. Use an alias when the route is a documented system entry, compatibility path, or intentionally designed user-facing URL; locale-aware public routes are another common exception.

## Basic routing flow

The navigation flow can be described in terms of:

1. navigate to a path
2. resolve the owning module
3. load the module
4. inject the module routes into the route table
5. find the matching route and render the component

This is important because route aliasing is part of module-aware navigation, not an isolated string rewrite.

## Global config for aliases

Aliases belong in global config.

Representative pattern:

```typescript
config.routes = {
  path: {
    '/home/index': { alias: '/' },
    '/home/login': { alias: '/login' },
  },
  name: {
    'demo-todo:item': { alias: '/todo/:id' },
  },
};
```

## `path` vs `name`

The distinction matters after an alias has a documented reason:

- use `routes.path` for an approved static path-based alias;
- use `routes.name` when the approved alias depends on params-aware naming.

Do not introduce a static route name solely to use `routes.name`: a static exception can use `routes.path` instead.

## Locale-aware aliases

For a public route whose URL includes an optional locale segment, use the shared `LocalePattern` exported by Zova instead of hard-coding one language or copying a regular expression:

```typescript
import { LocalePattern } from 'zova';

config.routes = {
  name: {
    'commerce-catalog:product': {
      alias: `/:locale(${LocalePattern})?/product/:id`,
    },
  },
};
```

The current pattern accepts the common `xx` and `xx-yy` forms, such as `en-us`, `zh-cn`, and `fr-fr`. It defines the URL shape; it is not a whitelist of installed languages. The languages that the application actually offers still come from `config.locale.items` and the corresponding locale resources. When adding a language, update those locale registrations and resources, but do not duplicate the language in each route alias.

When the route declares `meta.locale: true`, `$router.getAliasPath(..., { params: { locale: true } })` uses the current locale and omits the configured default locale from an optional locale segment. Thus, with `en-us` as the default, the same alias can produce `/product/42` for `en-us` and `/zh-cn/product/42` for `zh-cn`.

This URL-oriented behavior is distinct from changing the active application language without changing the URL. See [Runtime locale and route locale](/frontend/page-route-guide#runtime-locale-and-route-locale) for the complete distinction and its SSR implications.

## Web site route configuration

A Web flavor's route configuration is the public URL layer for the pages contributed by its modules. Keep the module's `routes.ts` as the source of page identity, parameters, and route metadata; use the flavor config to expose an intentionally designed Web URL. For example, a catalog module can keep its named `catalogue` and `product` routes while a Web flavor maps them to the site root and a short product URL:

```typescript
const localePrefix = `/:locale(${LocalePattern})?`;

config.routes = {
  path: {
    '/home/indexadmin/dashboard': undefined,
  },
  name: {
    'commerce-catalog:catalogue': { alias: localePrefix },
    'commerce-catalog:product': { alias: `${localePrefix}/product/:id` },
  },
};
```

A locale-aware specification catalog follows the same rule: its list route can use `localePrefix` as the public site entry, while its detail route adds a resource segment such as `${localePrefix}/spec/:code`. The module route remains the owner of the page's `locale`, `code`, authentication, and SSR metadata; the alias only changes the public entry path.

For a Web site flavor, apply these rules:

- Give the public site root to one intentional Web entry page. Do not assign the same root alias to both a generic home page and a catalog entry.
- Do not include the SSR site's mount prefix in the flavor alias. If the site is served under `/spec`, an alias of `/:locale?` is exposed as `/spec/` or `/spec/zh-cn`; the mount prefix is supplied by the site runtime.
- Use `routes.name` for parameterized or locale-aware pages and generate links with `$router.getAliasPath(...)`. Do not hand-build `/zh-cn/...` strings in page controllers.
- Keep the default locale implicit when the locale segment is optional. With `locale: true`, the generated path uses `/product/42` for the default locale and `/zh-cn/product/42` for a non-default locale.
- For Web business pages intended for anonymous visitors, make a locale-aware URL the default public route design. The route's `meta.locale: true` enables URL-locale synchronization, while the flavor alias defines the public path. Record a locale-neutral exception in the product contract.
- Configure only the aliases that the current flavor owns. A flavor does not inherit another flavor's config file. An `undefined` entry is useful only when the loaded shared or flavor configuration really contains an alias that this flavor must clear; it is not needed to disable a route from another flavor.
- Treat an alias as the canonical public URL when that is the product decision. Do not retain legacy aliases or add redirects unless compatibility is an explicit requirement.

The public URL, access policy, and SSR behavior are separate concerns. A public catalog route may use `requiresAuth: false` and `ssrProfile: 'public'`, while a checkout or order route can keep its named module path and use `requiresAuth: true` with `ssrProfile: 'session'`. Changing an alias must not silently change those route metadata decisions.

Locale-aware URLs define language-specific public paths. CDN/cache enablement and response caching remain environment/deployment configuration and are not business-page acceptance criteria.

The Web flavor's `ROUTER_PAGE_HOME` is related but separate: it tells framework-level home navigation which router-local path to use as the fallback home path. It does not create an alias or replace `$router.getAliasPath(...)`. Keep it consistent with the public alias of the selected Web entry page, and leave out the SSR Site's `APP_PUBLIC_PATH`; the site runtime adds that mount prefix. See [Environment and Config Guide](/frontend/environment-config-guide#router-settings) for the complete relationship.

## Generate a configured alias path

When application code needs a user-facing URL for a named route, use the canonical route name with `$router.getAliasPath(...)`:

```ts
const path = this.$router.getAliasPath('demo-todo:item', {
  params: {
    id: '42',
    locale: true,
  },
});
const absoluteUrl = this.$router.getAliasPath(
  'demo-todo:item',
  { params: { id: '42', locale: true } },
  true,
);
```

The helper returns the configured alias path, such as `/zh-cn/todo/42`, or `undefined` when that route name has no configured alias. Pass `true` as the third argument when an absolute URL is required; it uses the same host and public-path conversion as `$router.getPagePath(..., true)`. `locale: true` uses the active locale and omits the configured default locale from an optional locale segment.

Use the canonical generated route name. Do not construct `$alias:<name>` or strip `/__alias__` in application code: those are private router implementation details.

Use `$router.getPagePath(...)` for a known canonical path template, `$router.getAliasPath(...)` for a configured public alias by canonical route name, and `$router.resolveName(...)` for canonical named-route resolution. Do not add alias behavior to `getPagePath(...)`, because aliases are configured against route names rather than page-path templates.

## Implementation checks for route-alias changes

When changing user-facing routes, ask:

1. is this a real route change or just an alias change?
2. does the alias have an explicit system, compatibility, locale-aware, or user-facing URL reason?
3. does the alias belong in global config?
4. is the page params-aware, meaning the name-based alias path is the correct layer?
5. if the route is static, can `getPagePath(...)` and a path-keyed alias preserve the canonical route without adding a name?

That helps avoid breaking modular routing semantics and keeps ordinary business routes on their canonical paths.

## Where to read next

- If you want the broader public routing surface first, continue with [Page Route Guide](/frontend/page-route-guide).
- If the alias decision depends on route metadata or shell behavior, continue with [Page Meta Guide](/frontend/page-meta-guide).
- If you want the deeper routing runtime after the public surface is clear, descend into [Zova Router Under the Hood](/frontend/zova-router-under-the-hood).
