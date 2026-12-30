# SSR Menu Navigation Contract

Use this reference when a product or system specification adds, changes, or verifies an SSR navigation entry. The current Cabloy Basic source is the specimen authority for configuration shape; the SRS remains the authority for the approved audience, access, URL, and navigation outcome.

## Why create a navigation contract

An SSR menu declaration crosses backend composition, frontend routing, SSR Site/flavor selection, localization, authentication admission, and sometimes Resource ownership. Record the navigation contract before implementation so an executor does not infer `external`, route names, locale behavior, or anonymous visibility from a failing browser test.

Do not use `/Users/zhennann/Documents/temp4/my-book-app-pi2` as a source or implementation target. It is only an external observation that motivated this guidance. Inspect the active Cabloy edition's source and cite the relevant current specimen instead.

## Classification decision tree

Classify the target before selecting a template:

```text
Where does the link go?
├─ A page managed by the current SSR Site's Zova Router
│  └─ same-Site internal route: do not set external
├─ the generic Admin Resource surface
│  └─ presetResource + meta.params.resource
├─ anonymous Web business content with language in the public URL
│  └─ public route-locale menu; record URL/language/hydration behavior
├─ a signed-in personal or account journey
│  └─ personal entry; default menu visibility is anonymous, route admission is protected
├─ another SSR Site or a true external URL
│  └─ external: true; choose target deliberately
└─ a hierarchy or several entries
   └─ add SsrMenuGroup and/or items, with explicit site binding on each declaration
```

"Another module" is not an `external` category. If the page is part of the current Site's route table, use the internal route template.

## Required contract fields

For each changed entry, record these fields in the SRS or the affected technical contract section. Use `TODO(confirm)` for a material unresolved product decision rather than inventing a value.

| Field                | Required meaning                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Navigation ID        | Stable identifier for the entry or navigation change                                                              |
| Audience             | Anonymous Web, authenticated personal, Admin, or other approved audience                                          |
| SSR Site             | Exact observed Site onion name, such as `basic-siteweb:web`                                                       |
| Frontend flavor      | The active flavor that owns the Site output                                                                       |
| Navigation owner     | SSR menu, personal-center layout, or another explicit owner                                                       |
| Menu type            | Internal route, presetResource, public route-locale, personal, external, group/multi-item                         |
| Target route/path    | Canonical route path or named route, not a guessed URL                                                            |
| Link mode            | Internal Router, preset preset, or external anchor                                                                |
| External flag        | Explicit `false`/omitted for internal routes, `true` only for cross-Site/true external links                      |
| Resource             | Required for `presetResource`: exact Resource onion                                                               |
| Group                | Exact group onion when grouped                                                                                    |
| Anonymous visibility | `visible` by default for personal entries; otherwise the approved policy                                          |
| Route admission      | `requiresAuth`, explicit anonymous admission, or other route guard contract                                       |
| SSR profile          | `public`, `session`, or another approved profile based on first-paint/privacy contract                            |
| Locale URL policy    | For anonymous Web business pages, explicit locale-aware fields or a reasoned locale-neutral exception (see below) |
| Menu title key       | `$locale(...)` key and owning locale resource                                                                     |
| Secondary navigation | Account sidebar or other additional entry point, if applicable                                                    |
| Anonymous behavior   | Expected result, such as redirect to login and return to the destination                                          |

The contract does not grant authorization. Server-side route, Passport, Resource, owner-scope, and instance authorization remain separate contracts.

For an anonymous Web business page, use the [canonical locale policy fields](canonical-spec-input.md#anonymous-web-locale-url-policy) in the page's own SRS declaration. Menu visibility or anonymous login-redirect behavior alone does not turn an authenticated destination into a public page.

## Canonical patterns

### Same-Site internal route

```ts
@SsrMenu({
  item: {
    title: $locale('SomePage'),
    order: $order(3),
    link: '/some/page',
  },
  site: ['basic-siteweb:web'],
})
```

Do not set `external` or `target` for a page in the current Site's Router. A page supplied by another business module still uses this pattern when it belongs to the current Site.

### Admin `presetResource`

```ts
@SsrMenu({
  items: {
    loan: {
      title: $locale('Loan'),
      order: $order(4),
      link: 'presetResource',
      meta: {
        params: {
          resource: 'library-loan:loan',
        },
      },
      group: 'basic-siteadmin:management',
      roles: ['systemAdmin'],
    },
  },
  site: ['basic-siteadmin:admin'],
})
```

Use the preset and Resource identity; do not hand-write `/rest/resource/...` and do not mark the Resource entry external. The menu role only controls disclosure. The Resource and its Actions retain independent server authorization.

### Public Web route locale

```ts
@SsrMenu({
  item: {
    title: $locale('Home'),
    link: '/home/indexweb/home/:locale?',
    meta: {
      params: { locale: true },
    },
  },
  site: ['basic-siteweb:web'],
})
```

Record the route's locale-aware alias, supported locale forms, default-locale URL behavior, URL-to-language mapping, and SSR/hydration equivalence. `meta.params.locale` is route parameter generation. It is not `SsrMenu.locale`, which filters a declaration by the current rendering locale.

### Personal/account entry

```ts
@SsrMenu({
  item: {
    title: $locale('MyOrders'),
    order: $order(2),
    link: '/commerce/trade/orders',
  },
  site: ['commerce-siteweb:commerce'],
})
```

Personal entries are visible to anonymous users by default. The page route owns admission:

```ts
{
  path: 'orders',
  component: ZPageOrders,
  meta: { layout: 'mine', requiresAuth: true, ssrProfile: 'session' },
}
```

The expected anonymous journey is: see the entry, click it, reach login, authenticate, and continue to the requested page. Add `roles: ['registeredUser']` only when the approved product contract deliberately hides the entry from anonymous users. In either case, enforce owner scope on the server and do not treat menu visibility as authorization.

### Cross-Site or true external link

```ts
@SsrMenu({
  item: {
    title: $locale('Admin'),
    link: '/admin',
    external: true,
    target: '_self',
  },
  site: ['basic-siteweb:web'],
})
```

Use this only when the destination is another SSR Site or a true external/non-Router URL. `target: '_self'` is a browsing decision, not a fix for an internal route.

## Route name and alias rules

Follow the canonical frontend route guides rather than duplicating their authority:

- a route with dynamic `params` must define `route.name` so generated typed `$params` can resolve;
- a static route should normally omit `route.name`;
- do not add a static name merely for typing, canonical URL generation, or alias convenience;
- use `$router.getPagePath(...)` for a known canonical static path;
- use a named route only when the documented route contract actually contains dynamic params or requires a named identity;
- ordinary business routes without a locale parameter normally omit app-config aliases;
- a locale-aware public URL is an explicit exception and must record its URL contract.

A menu link must match the route contract that actually exists in the active flavor. Do not add a route name to solve a menu problem without checking whether the route has dynamic params.

## Groups, items, and shared Sites

- Use `item` for one menu leaf and `items` for multiple leaves from one declaration.
- Define `SsrMenuGroup` separately for a hierarchy; menus reference the exact group onion.
- A menu does not inherit its group's `site`; both declarations bind their intended Sites explicitly.
- A shared declaration lists every compatible Site explicitly; there is no implicit all-Sites wildcard.
- A group with no visible leaves is not useful as a navigation entry and is filtered from the prepared presentation.

## Planning and acceptance

SRS owns the audience, Site/flavor, route, admission, privacy, SSR profile, locale, and owner/navigation contracts. WBS owns the bounded implementation order and dependencies. ATP owns observable navigation outcomes. For a menu change, acceptance should cover only affected behavior, for example:

- the expected Site receives the menu and an unintended Site does not;
- an internal entry resolves through the Router and is not projected as external;
- a Resource entry resolves the declared Resource through `presetResource`;
- a public locale route maps URL locale to rendered language with equivalent SSR/hydration first paint;
- an anonymous personal entry is visible, reaches login, and continues to its protected destination;
- an authenticated user sees only owner-scoped personal data;
- a cross-Site link uses ordinary anchor navigation by deliberate design.

Do not repeat unchanged generic login/site-admission assurance as a new business blocker. Reuse existing system assurance and add focused checks for changed navigation, route, policy, or integration behavior.

## Anti-patterns

```ts
// Wrong: a current-Site internal route is not external merely because another module owns it.
{ link: '/library/loan/mine', external: true, target: '_self' }
```

```ts
// Wrong: do not hand-write the resolved Resource preset path.
{
  link: '/rest/resource/library-loan:loan';
}
```

```ts
// Wrong: roles do not authorize the route or backend data.
{
  roles: ['systemAdmin'];
}
```

```ts
// Wrong by default: do not add locale to a personal route only because the page is on Web.
{
  link: '/:locale/commerce/trade/orders';
}
```

The last case is valid only when the approved URL contract explicitly requires a locale segment.

## Current Basic specimens

Use these observed sources for examples and review, adapting identifiers to the active edition and suite:

- `vona/src/suite/cabloy-basic/modules/basic-siteweb/src/bean/ssrMenu.home.ts`
- `vona/src/suite/cabloy-basic/modules/basic-siteadmin/src/bean/ssrMenu.home.ts`
- `vona/src/suite/cabloy-basic/modules/basic-siteadmin/src/bean/ssrMenuGroup.management.ts`
- `vona/src/suite/a-commerce/modules/commerce-siteweb/src/bean/ssrMenu.home.ts`
- `vona/src/suite/a-commerce/modules/commerce-siteweb/src/bean/ssrMenu.myOrders.ts`
- `vona/src/suite/a-commerce/modules/commerce-siteweb/src/bean/ssrMenu.cart.ts`
- `vona/src/suite/a-commerce/modules/commerce-siteadmin/src/bean/ssrMenuGroup.catalog.ts`
- `vona/src/suite/a-commerce/modules/commerce-catalog/src/bean/ssrMenu.product.ts`
- `vona/src/suite/a-commerce/modules/commerce-trade/src/bean/ssrMenu.order.ts`
- `vona/src/suite/a-demo/modules/demo-basic/src/bean/ssrMenu.admin.ts`
- `vona/packages-cli/cli-set-api/cli/templates/tools/crud/boilerplate/src/bean/ssrMenu.{{resourceName}}.ts_`

Related route authority:

- `repo-docs/frontend/page-route-guide.md`
- `repo-docs/frontend/route-alias-guide.md`
- `repo-docs/frontend/zova-router-under-the-hood.md`
