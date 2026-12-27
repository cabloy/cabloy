# SSR Menu Verification for Batch Execution

Use this reference when a WBS task changes an SSR menu, menu group, Site composition, route, personal-center entry, Resource navigation, or Web locale navigation. It supplements the batch protocol; it does not authorize adjacent work or replace the task's approved SRS/ATP.

## Scope boundary

Verify the affected navigation contract and integration only. Do not modify or repair `/Users/zhennann/Documents/temp4/my-book-app-pi2`; that project is an external background observation, not the target checkout. Use the active Cabloy edition's current source and approved WBS paths.

Do not infer `external` from module ownership. First classify the destination:

1. current SSR Site internal Router route;
2. Admin `presetResource` Resource;
3. public Web route with locale URL;
4. authenticated personal/account journey;
5. another SSR Site or true external URL;
6. group, multiple items, or explicit shared-Site declaration.

## Worker preflight

Before writing a menu declaration, the worker must record or confirm:

- exact SSR Site onion name and active flavor/site composition;
- navigation owner (SSR menu, personal-center layout, or another approved owner);
- route owner and canonical path/name;
- whether the route contains dynamic `params`;
- whether the route has the required `name` for dynamic params, or correctly omits it when static;
- whether a documented locale-aware alias exists or is required;
- link mode: internal Router, `presetResource`, or external anchor;
- anonymous visibility and route admission;
- SSR profile and first-paint/hydration contract for private data;
- title locale key and group/resource identity where applicable;
- secondary navigation entries, such as the Web menu and existing `mine` sidebar;
- exact acceptance procedure and redacted proof location.

If these facts are not in the approved contract, stop only the affected branch and return the missing decision to the coordinator. Do not discover a route by adding `external: true` as a workaround.

## Configuration checks by category

### Same-Site internal route

Confirm:

- the route belongs to the active Site/flavor;
- `external` and `target` are omitted unless a documented exception exists;
- the menu is resolved by the internal Router path/name handling;
- a static route does not acquire `name` merely for menu or alias convenience;
- a dynamic-params route has `name` and generated page metadata;
- the final path is valid in the active flavor and active public path.

A page supplied by another module is still internal when it belongs to the current SSR Site.

### Admin `presetResource`

Confirm:

- `link: 'presetResource'` is used;
- `meta.params.resource` is the exact Resource onion;
- the entry is bound to the intended Admin Site;
- any group is independently declared and site-bound;
- menu `roles` are disclosure policy only;
- Resource list/view and Action authorization remain server-side;
- no hand-written `/rest/resource/...` URL or `external: true` workaround was introduced.

For persisted business records, reconcile the approved Resource surface and retained/removed/custom Action matrix before accepting the worker result.

### Public Web route locale

Confirm the approved route-locale contract, including:

- route parameter and route `name` when dynamic;
- locale-aware flavor alias where the public URL requires it;
- default-locale omission or inclusion;
- supported locale forms and URL-to-language mapping;
- `meta.params.locale` behavior in the menu;
- distinction from `SsrMenu.locale` filtering;
- anonymous admission and public projection;
- SSR HTML and hydration-time initial render equivalence.

Do not require CDN/cache enablement or cache-hit evidence unless an explicit requirement says so.

### Personal/account entry

The default expected policy is anonymous visibility plus protected admission:

- no `roles` field unless the approved product contract intentionally hides the entry;
- the route uses `requiresAuth: true` when the destination is private;
- `layout: 'mine'` and `ssrProfile: 'session'` are used when the approved first-paint contract requires the personal center/session SSR;
- anonymous click reaches login and preserves the requested destination according to the existing passport flow;
- login continuation reaches the target page;
- owner scope is enforced by the server and the client cannot choose another user's identity;
- Web navigation and `mine` sidebar navigation are checked separately when both are in scope.

Menu visibility is not route admission, and route admission is not owner authorization.

### Cross-Site or true external link

Confirm:

- the destination is another SSR Site or a true non-Router URL;
- `external: true` is deliberate and documented;
- `target` has an intentional value, if present;
- the ordinary anchor behavior is the expected result;
- no internal route could satisfy the contract without the external flag.

## Coordinator diff review

Before recording a worker result, inspect the actual diff and check:

- the declaration's `site` is explicit and intended;
- the menu/group source is in the owning module's authored source;
- `item` versus `items` matches the number of leaves;
- title localization follows the owning module's locale convention;
- group names and Resource identities match metadata/source;
- `external` is absent for internal routes and present only for cross-Site/true external links;
- route `name` follows the static/dynamic rule;
- locale handling is not conflated with `SsrMenu.locale`;
- personal entries preserve anonymous visibility by default and use route auth for protection;
- no menu-only role is being treated as backend authorization;
- generated consumers or metadata were not hand-edited when a contract change requires regeneration.

For an Admin persisted record, confirm conventional Resource list/view coverage before accepting a custom review surface. A separate workbench requires explicit approved product scope; a row-level review action alone does not imply one.

## Narrow evidence procedures

Use the smallest procedures defined by the approved ATP. Depending on the category, retain:

- source revision and exact declaration path;
- prepared menu response or focused backend assertion showing Site partition, title, link, group, and relevant visibility outcome;
- route metadata/source assertion for static/dynamic name, auth, layout, and SSR profile;
- browser result for the affected click path, including final URL;
- locale URL and rendered-language assertions plus SSR/hydration result for public locale work;
- anonymous personal-entry result (visible -> login) and authenticated continuation result when in scope;
- Resource preset path/resource identity and Admin authorization result when in scope;
- redacted artifact location and exact command/procedure.

Do not claim verification from source reading, a generated artifact, a successful build, or a scheduler result alone. Do not repeat unchanged generic login/site-admission ATPs unless the changed menu, route, policy, Site boundary, or integration assumption makes focused proof applicable.

## Failure handling

- If an internal route uses `external: true`, return a concrete diagnosis and repair within the same approved task; do not accept the browser result as architectural correctness.
- If a personal entry was hidden with `roles` without an approved product decision, return it for scope/contract correction rather than silently choosing a different UX.
- If a route's locale, alias, or name contract is missing, block only the affected route/navigation branch and preserve independent approved work.
- If the worker changed generated consumers by hand, return to the contract-loop workflow.
- If evidence is incomplete, keep the task `implementation-complete` or `in-progress` as appropriate; do not promote it to `verified`.
