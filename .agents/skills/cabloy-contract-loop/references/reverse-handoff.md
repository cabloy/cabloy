# Reverse handoff (Mode B)

Start from the frontend-owned source (routes, components, icons, custom form fields or table cells, generated metadata). Refresh metadata when needed. Resolve every affected flavor/site, site identity and output path from the active manifests: independent sites must use their own paired wrapper, not inferred Admin/Web names.

1. Use the matching ordinary `build:zova*` wrapper or `npm run build:zova:isolated -- <affected-flavor> [<affected-flavor> ...]`. Keep each SSR/REST pair or batch in one coordinator invocation. REST-only `build:rest:*` is insufficient for Vona handoff.
2. The coordinator consumes live prepared source/dependencies with private generated roots, not a source snapshot. It does not run `prerun`, installation or shared metadata generation. Run `npm run deps:zova` explicitly when needed, then keep source, dependencies and metadata stable. Coordinate shared preparation/publication and allow only one application-build invocation per checkout. Isolation is neither an arbitrary-hook sandbox nor live integrated SSR hot deployment.
3. Keep SSR-only, REST-only and SPA scripts within their boundaries; dev/typecheck preparation and module/library builds are unchanged. See [Frontend build isolation](../../../../repo-docs/reference/repo-scripts.md#frontend-build-isolation) for owned roots, process ownership and Windows requirements.
4. After every required pair completes, run `npm run deps:vona`. Verify actual handoff in generated metadata or `.zova-rest` and the consuming Vona surface.
5. If Vona remains stale, use [conditional recovery](verification-checklist.md#recovery-rule-for-stale-local-file-consumers). Do not reinstall routinely or edit generated artifacts.

For new independent sites, use [site orchestration](site-orchestration.md). For isolated integrated SSR E2E, test-port changes alone do not require environment edits or rebuilding: check explicit site/module API URL overrides first, per [runtime API origins](../../../../repo-docs/fullstack/ssr-entry-modes.md#runtime-api-origins-in-vona-integrated-ssr).
