# Embedded Vite Middleware in Vona

This note records the development architecture in which Vona owns the browser-facing HTTP server and embeds Vite middleware for Vona-served SSR Sites. It complements [SSR Vona/Zova Boundary and Call Chain](ssr-vona-zova-boundary-and-call-chain.md), which describes the generated-bundle and SSR-rendering boundary after Site dispatch.

## Scope and decision

In the single-worker development workflow, Vona is the only HTTP listener for Embedded SSR Sites. Each enabled Site creates an isolated Vite/Quasar development runtime in middleware mode and attaches it to the Vona server. The browser therefore exercises the integrated Vona path while still receiving Vite development assets, lazy bundles and HMR.

```text
Browser request
  -> Vona a-static:resolvePath
  -> matching SSR Site by publicPath
  -> Embedded Vite middleware for dev-owned resources
  -> Zova SSR runtime for HTML fallback
  -> Vona-owned HTTP response
```

This is intentionally different from Zova standalone SSR. Standalone SSR gives the browser a Zova development-server boundary; Embedded SSR gives the browser a Vona boundary with Vite embedded inside it.

## Primary implementation boundaries

The first source files to inspect are:

- `vona/src/suite-vendor/a-cabloy/modules/a-ssr/src/bean/eventListener.resolvePath.ts`
- `vona/src/suite-vendor/a-cabloy/modules/a-ssr/src/lib/beanSsrSiteBase.ts`
- `vona/src/suite-vendor/a-cabloy/modules/a-ssr/src/service/embeddedDevRuntime.ts`
- `zova/packages-utils/zova-vite/src/embeddedSsrDevRuntime.ts`
- `vona/src/suite-vendor/a-cabloy/modules/a-ssr/src/bean/startup.embeddedDevRuntime.ts`

`EventListenerResolvePath` selects a Site by `publicPath`. `BeanSsrSiteBase.resolvePath` warms and delegates to the Embedded runtime before attempting HTML rendering. The Zova runtime owns Vite middleware, client/server bundle preparation, SSR runtime initialization, HMR wiring and Vite-resource response handling. Vona remains the outer request dispatcher and must be the only layer that performs the final SSR HTML response for a request that reached the renderer.

## Request ownership invariants

Vite-owned development paths must not fall through to the SSR HTML renderer:

```text
/@vite/lazy
/@vite/lazy_*
/@vite/client
/bundledDevClient.mjs
/@rolldown/*
/assets/*
```

The broad ownership set is deliberate. Vite 8's lazy-bundling middleware specifically matches `/@vite/lazy?`, but the surrounding full-bundle development runtime also owns the client facade, Rolldown runtime and generated asset paths. An unmatched Vite-owned request may be completed as an asset error; it must never be rendered as an HTML page.

The routing order is therefore:

1. reject API and Socket paths from SSR handling;
2. normalize the Site public path and classify Vite-owned resources;
3. let Vite handle its resource request;
4. return ownership without invoking SSR for a Vite-owned path;
5. only use the SSR renderer for a request that is not owned by Vite.

`/ws` and the configured SSR HMR path are transport routes, not page routes. They must not produce `[embedded-ssr] rendered` entries.

## Response lifecycle invariant

Connect-style middleware does not await an async middleware function. Vite's lazy middleware awaits module compilation internally, while the outer request pipeline observes its callback and response events. A browser refresh or cancellation can therefore expose a response that is already ended or destroyed while an asynchronous Vite continuation is still unwinding.

The following rules preserve response ownership:

- never return `undefined` for a Vite-owned request and allow Vona to render HTML;
- do not call `setHeader`, `writeHead`, `write` or `end` after the response is already sent, ended or destroyed;
- keep fallback/error completion for an unmatched Vite-owned request inside the Embedded runtime;
- make late writes harmless at the response boundary so browser cancellation cannot produce `ERR_HTTP_HEADERS_SENT`.

This is a response-lifecycle guard, not a replacement for correct route ownership. If a new Vite resource is added, classify it before the SSR fallback and add a focused request test or manual reproduction.

## Warmup and Site isolation

Each Site warms both sides of the full-bundle development runtime:

- client bundle readiness;
- server entry import;
- `renderApp.initialize(...)` for the SSR runtime.

`BeanSsrSiteBase` keeps a Site-level warmup Promise so background warmup and the first page request do not initialize the same runtime concurrently. HMR invalidation clears the relevant server-entry/runtime cache before a new request rebuilds it.

Web and Admin use distinct flavor/site slugs for generated state. Their Quasar root, Quasar cache, temporary config directory, runtime build directory and HMR path must remain separate. The shared `node_modules` directory is dependency storage; it is not a substitute for Site-specific generated roots.

The runtime owns the generated directories for its exact flavor/site slug, even when they already exist at startup. After closing Vite and its watchers on normal shutdown, it removes that Site's `.quasar-embedded-<slug>` and `.zova-build-embedded-<slug>` roots and the legacy `.zova-embedded-<slug>` directory. An interrupted run can leave these directories behind; the next run of the same Site cleans them up when it shuts down normally. Cleanup does not scan for other Sites' directories. Do not run multiple dev instances against the same generated roots.

## Failure diagnosis

| Symptom | First checks |
| --- | --- |
| `ERR_HTTP_HEADERS_SENT` from `viteTriggerLazyBundlingMiddleware` | Confirm the request is Vite-owned, cannot fall through to SSR, and is protected against late writes. |
| `[embedded-ssr] rendered ... path=/@vite/lazy` | Ownership classification or path normalization is wrong; Vite resources are entering the HTML renderer. |
| Admin/Web first page is slow | Check the Site warmup start/completed logs and whether `renderApp.initialize` is part of warmup. |
| `/ws` or HMR path appears in SSR render logs | Socket/HMR route exclusion is missing or the public path was stripped incorrectly. |
| Web and Admin affect each other's generated output | Verify flavor/site-specific Quasar roots, caches, config directories, runtime directories and HMR paths. |
| HTML returns but Chrome appears to load forever | Inspect browser Network/Console for a pending or failed client resource; do not assume the SSR HTML response is still pending. |

## Change checklist

When changing Embedded SSR or Vite integration:

1. preserve API, Socket, HMR, Vite-resource and SSR-page ownership boundaries;
2. verify both Web and Admin Site isolation;
3. test valid and unmatched `/@vite/lazy` requests, including concurrent requests;
4. exercise a real `npm run dev` browser path and inspect the Vona logs;
5. check for new `ERR_HTTP_HEADERS_SENT`, `Cannot set headers`, or Vite-owned SSR render logs;
6. run the affected Zova and Vona type/format checks.
