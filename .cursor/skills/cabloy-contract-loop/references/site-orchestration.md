# Independent SSR site and flavor (Mode E)

Use only for a distinct deployment/configuration boundary, not merely a new suite or route.

Before proposing implementation inspect:

1. edition marker and root `package.json` wrappers;
2. `zova/package.json` or its durable source for matching `dev:ssr:*`, `build:ssr:*`, and `build:rest:*` scripts;
3. flavor config, `SITE_ID`, mount path, SSR profile and artifact-copy targets (do not expose private environment-file contents);
4. Vona `@SsrSite(...)` baseline and owning site-module asset path;
5. expected SSR release directory and flavor-specific `zova-rest-*` package.

Select the identity tuple together: flavor, site ID, public path, bundle path, REST package, Vona site module and root paired-build wrapper. Default Basic or Start Admin/Web wrappers are validated specimens, not templates for independently named sites.

In both editions, author nested scripts in `zova/package.original.json` and synchronize only scripts into the working manifest, preserving generated dependencies. All ordinary application-build entries reuse the shared isolated coordinator; retain `npm run build:zova:isolated -- <site-flavor>` for compatibility and explicit flavor selection. Keep each SSR/REST pair or batch in one runner invocation; separate invocations publish separately. Do not add build-time `prerun`, installation or shared metadata generation. A new flavor does not automatically belong in `build:zova:all`; resolve the approved delivery set from the active manifest.

Follow [Independent SSR Site and Flavor Setup](../../../../repo-docs/fullstack/ssr-site-and-flavor-setup.md) for canonical implementation and [reverse handoff](reverse-handoff.md) for paired build and Vona sync. Verify the independent tuple and Vona-served SSR/hydration using the [site verification checklist](verification-checklist.md#independent-ssr-siteflavor-verification).
