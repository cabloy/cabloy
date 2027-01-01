# Vona Integrated SSR and Zova Standalone SSR

Cabloy has two ways to enter the same frontend SSR application during development. The difference is **which server receives the browser request and owns the response**, not whether the page uses SSR. Choose an entry based on the boundary you need to develop or verify.

## The two entry modes

**Vona integrated SSR** starts at the Vona server. Vona handles the incoming HTTP request, matches an SSR site, and uses the built frontend assets and Zova SSR runtime to render the response. The browser enters through Vona, so this is the path to check site dispatch and the fullstack HTTP boundary.

**Zova standalone SSR** starts at the Zova development server. It renders the selected frontend flavor directly for fast page, route, and hydration iteration with hot reload. Backend APIs still belong to Vona; opening the Zova server directly does not exercise Vona's SSR site dispatch or built-artifact handoff.

```text
Vona integrated SSR:    browser → Vona → SSR site → built Zova SSR output → browser
Zova standalone SSR:    browser → Zova development server → frontend SSR → browser
```

In the Cabloy Basic default environment, `SERVER_LISTEN_PORT=7102` is the Vona entry and `DEV_SERVER_PORT=9000` is the Zova development entry. These are separate listeners, not two ports for the same server. Zova's `API_BASE_URL` points to Vona, not to its own development port. Local environment overrides can change the ports; use the effective values in your checkout.

## Runtime API origins in Vona integrated SSR

Vona integrated SSR supplies API origins at runtime; this mechanism is not specific to an edition or frontend flavor. By default, Vona derives the origin from its effective protocol and host and passes:

- `envServer.SSR_API_BASE_URL` to the built Zova server bundle during initialization.
- `envClient.API_BASE_URL` through the SSR state to the browser during client initialization.

These runtime values override Zova's build-time environment defaults used by the normal API client. They do not rewrite hard-coded URLs or arbitrary build-time substitutions in application code.

For an isolated `npm run test:e2e` that enters through Vona integrated SSR, the runner's dynamic Vona origin is therefore sufficient: **do not edit Zova `.env` files or rebuild the flavor solely to match the test port**. A new listener address alone does not make the bundle stale.

Artifact preparation is a separate concern. When frontend code, routes, metadata, or other build inputs change, refresh the required SSR/REST artifacts and synchronize Vona dependencies as required. Resolve commands and flavors from the active repository's scripts; do not assume every edition's E2E command builds the frontend automatically. See [SSR Build and Deploy Guide](/frontend/ssr-build-deploy-guide) and [Repo Scripts](/reference/repo-scripts).

The injected origins are defaults, with these boundaries:

- Vona merges the default origins first, then the `a-ssr` module's `site.default` configuration, then the individual SSR Site options. An explicit `envServer.SSR_API_BASE_URL` or `envClient.API_BASE_URL` in those site settings overrides the corresponding default; a value only in Zova's build-time `.env` does not count as a site override.
- Generated OpenAPI clients prefer their module-specific `OPENAPI_BASE_URL_*`, then `OPENAPI_BASE_URL_DEFAULT`, before the server or browser API-origin fallback. Custom API configuration and hard-coded URLs also require separate inspection when requests reach the wrong origin.
- Zova standalone SSR and SPA do not automatically receive this Vona integrated SSR handoff. Keep their environment setup separate from this rule, including deliberate [parallel worktree development configuration](/fullstack/parallel-worktree-environment).

## Embedded Vite middleware in Vona development

When `npm run dev` serves Embedded SSR Sites, Vona remains the only HTTP server. It embeds the selected Zova flavor's Vite development middleware inside the Vona request pipeline instead of starting a separate browser-facing Vite listener for that Site:

```text
browser → Vona HTTP server → SSR Site → embedded Vite middleware or SSR renderer
```

This mode is the normal Cabloy Basic single-worker development path. It lets the Vona-served Web and Admin Sites use Vite assets, lazy bundling and HMR while preserving Vona-owned API, Socket and SSR routing. Do not combine Embedded SSR Sites with `npm run dev:multi`; use the explicit multi-worker workflow only when the checkout is not using Embedded SSR.

The request owner is determined by the Site `publicPath`. Vite-owned development resources must stay in the Vite branch and must not fall through to SSR HTML rendering, including:

```text
/@vite/lazy
/@vite/client
/@rolldown/*
/bundledDevClient.mjs
/assets/*
```

`/@vite/lazy` is an asynchronous development request. A valid request is handled by Vite and returns JavaScript; an unmatched request may return an asset error, but it must never be rendered as an SSR page. The same ownership rule applies when the browser cancels or repeats a request during refresh or HMR activity.

Each Embedded Site owns independent generated roots and runtime/cache directories. Web and Admin therefore do not share their Embedded Quasar cache or generated runtime state. The development process also warms the client bundle and SSR runtime before normal page rendering; the first request can still be slower while warmup is in progress, but later renders should reuse the warmed Site runtime.

### Embedded SSR checks

Use the following signals when diagnosing a Vona-served Site:

- `ssr.embedded.fullBundleDev.warmup.completed site=<siteId>` confirms that the Site warmup finished.
- `[embedded-ssr] rendered site=<siteId> path=<path>` confirms that an HTML SSR request reached the renderer.
- `[ssr hmr] ready` confirms that the SSR HMR channel is ready.
- In the browser Network panel, `@vite/lazy`, Vite client and asset requests should be completed requests, not SSR HTML responses.

For a blank or apparently loading page, first distinguish the layers: measure the HTML request, inspect pending browser resources, and check the Console/Network panel. If the HTML request completed and the page rendered, a failed image/API origin or a pending browser resource is a client-side problem rather than a Vona SSR response that is still being generated. If `ERR_HTTP_HEADERS_SENT` appears, inspect whether a Vite-owned path was allowed to fall through to SSR or whether a response was written after Vite had already ended it.

## Start and use them in Cabloy Basic

Start the Vona server from the repository root and visit a Vona-served site:

```bash
npm run dev
# Web:   http://localhost:7102/
# Admin: http://localhost:7102/admin/
```

For frontend iteration, start **one** Zova flavor in another terminal and open its development entry directly:

```bash
npm run dev:zova:web    # http://localhost:9000/
# or
npm run dev:zova:admin  # http://localhost:9000/admin/
```

For the other Cabloy Basic site URLs and the quick command comparison, see [Fullstack Quickstart](/fullstack/quickstart#_3-start-vona-integrated-ssr). For Cabloy Start, keep the same entry-mode distinction but use the scripts, flavors, sites, and effective ports in the active Start checkout; do not copy Basic-specific flavor names or site paths blindly.

## Which entry should you use?

| Task                                                                  | Use                                                                           | What the result tells you                                                                     |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Iterate on a page, route, SSR render, or hydration                    | Zova standalone SSR (`9000` by default)                                       | The selected frontend flavor works through the Zova development entry.                        |
| Check Vona site matching, backend-owned routing, or the HTTP response | Vona integrated SSR (`7102` by default)                                       | The request enters through Vona and exercises the integrated HTTP response path.              |
| Verify release output or integrated browser acceptance                | Built SSR/REST artifacts, synchronized Vona dependencies, then the Vona entry | The intended built fullstack path is exercised, rather than just the Zova development server. |

Direct access to `9000` cannot replace validation at `7102`. Before acceptance or deployment checks, build the required SSR/REST artifacts and synchronize them with Vona. For build and deployment steps, follow [SSR Build and Deploy Guide](/frontend/ssr-build-deploy-guide); for the Basic browser acceptance workflow, see [Frontend Scripts](/frontend/scripts#vona-integrated-ssr-browser-acceptance).

## Build while using the development entry

In both Cabloy Basic and Cabloy Start, all ordinary root and workspace application-build entries use the shared isolated coordinator. Use the affected ordinary wrapper, such as `npm run build:zova:web`, or the compatibility entry `npm run build:zova:isolated -- <affected-flavor>` for explicit flavor selection (`cabloyBasicWeb` in Basic or `cabloyStartWeb` in Start). Both entry forms use the same mechanism while one Zova standalone SSR dev server remains running; isolation is not AI-only or opt-in. No caller detection, port or environment-identity change is required. Resolve concrete wrappers, flavor names, default aggregate membership and output paths from the active edition's manifest.

Isolated builds consume live prepared `zova/` source/dependencies with owned sibling `.quasar-build-<id>`, `.zova-build-<id>` and `.zova-rest-build-<id>` generated directories and a `run/zova-build-<id>` control root, rather than a workspace snapshot. Ordinary nonzero compilation failures retain bounded logs in `.zova-build-diagnostics/<id>/` and clean those generated directories; signal, interruption, timeout, or cleanup uncertainty retains the full owned roots. One isolated build can coexist with one Zova standalone SSR dev server without compilation reusing or deleting its standard runtime and hot-reload directories.

Source, dependencies and generated metadata remain shared: run `npm run deps:zova` explicitly when preparation is needed, then keep these inputs stable throughout the build. Application builds do not run `prerun`, install dependencies or regenerate shared metadata; dev/typecheck preparation and module/library publication are unchanged. Only one application-build invocation is supported per checkout; coordinate shared preparation/publication. Paired builds publish neither artifact until both compile; explicitly selected single-artifact operations publish only their output. This shared handoff is not hot deployment of a live Vona integrated SSR consumer, nor a sandbox for arbitrary hooks. Run `npm run deps:vona` separately when needed, then verify the Vona entry. See [Frontend build isolation](/reference/repo-scripts#frontend-build-isolation) for preparation, disk cost, process ownership, failure handling and scope.

### Reload a rebuilt site in Vona dev

When a build publishes an SSR bundle into a Vona module's `assets/site/` directory, Vona dev detects the changed `quasar.manifest.json` and restarts its runtime child. The build stages complete directories and replaces Vona site targets after the other targets for that flavor. Vona dev checks the final manifest paths every 500 ms and debounces SSR-triggered restarts by 500 ms. Publication staging directories are ignored, and the ordinary source watcher is unchanged.

This is a process restart, not HMR or a zero-downtime handoff. A multi-flavor build can restart Vona more than once because flavors publish separately. Runtime restarts do not rerun `deps:vona`; run it separately when the Vona dependency closure needs updating, such as when introducing a new REST workspace package.

## Do not confuse an entry mode with an SSR site

“Standalone” here describes **direct access to the Zova development server**. It does not mean an independently deployable SSR application. An **SSR Site/flavor** identifies an application surface that Vona can mount and serve, such as Web or Admin. Adding a new deployable site requires its own aligned flavor, SSR/REST output, and Vona registration; it is not accomplished by starting another standalone development listener. See [Independent SSR Site and Flavor Setup](/fullstack/ssr-site-and-flavor-setup).

For the cross-layer request flow, read [SSR Architecture Overview](/frontend/ssr-architecture-overview). For concise definitions, see the [Glossary](/reference/glossary#vona-integrated-ssr).
