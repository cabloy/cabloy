# ATP-SHADCN-P5-01 Evidence: Zova-root shared Dialog

## Traceability

- PRD: `PRD-SHADCN-P5-01`
- SRS: `SRS-SHADCN-P5-01`
- WBS: `WBS-SHADCN-50-01`
- ATP: `ATP-SHADCN-P5-01`
- ADR: [ADR 0005](../../decisions/0005-root-owned-shadcn-components.md)

## Execution boundary

- Edition: Cabloy Basic
- Consumer: `zova/src/suite/a-demo/modules/demo-basic/`
- Shared source: `zova/src/components/ui/dialog/Dialog.vue`
- Runtime dependency: exact `reka-ui@2.13.1`, authored at `zova/package.original.json`
- CLI dependency: none; `shadcn-vue` was not installed or executed.
- Source revision before this execution: `49c44982df`
- Worktree classification: dirty only from the scoped Phase 5 implementation and synchronization.

## Implementation changes

- Added manually maintained `zova/components.json` with the shared source, Tailwind CSS and alias contract; no CLI initialization was run.
- Moved the verified Dialog adapter from `demo-basic` into the Zova-root shared UI directory and switched the module consumer to the existing `components/*` application alias.
- Moved `reka-ui@2.13.1` to the authored Zova root dependency boundary, removed the module duplicate, and synchronized `zova/pnpm-lock.yaml` through `npm run deps:zova`.
- Added a second existing-page Dialog consumer and per-instance portal hosts. The initial SSR/hydration hosts are empty; interaction mounts Teleport content into the owning host only after hydration. The adapter does not target `body` and does not replace AppModal/routed dialogs.
- Kept Cabloy Theme Bean, caller-owned state, ZButton, DaisyUI, backend contracts, generated consumers, and `.zova-rest` outside the change.

## Commands and results

| Command | Result |
| --- | --- |
| `npm run env:check` | Passed before implementation. |
| `npm run spec:check -- shadcn-vue-migration` | Passed: complete planning structure, 37 definitions. |
| `npm run deps:zova` | Passed; root dependency closure synchronized. |
| `npm run tsc:zova` | Passed after shared source, alias, and Dialog changes. |
| `npm run build:zova` | Passed; paired SSR and REST artifacts published for `cabloyBasicAdmin` and `cabloyBasicWeb`; DaisyUI remained active. |
| `npm run test:e2e -- shadcn-vue-poc` | Passed: 3 tests, including Admin, Web, and two-instance Dialog scenarios. |
| Standalone SSR HTTP/Chromium smoke at `http://localhost:9000/demo/basic/component` | Passed: HTTP 200, two server empty hosts, distinct client host IDs, isolated mount/dismiss and focus restoration, no page errors or hydration/Teleport warnings. |
| `npm run spec:charts -- shadcn-vue-migration` and `npm run spec:charts:check -- shadcn-vue-migration` | Passed; derived charts report 6/6 verified. |
| `git diff --check` | Passed. |
| `oxfmt --check` on the scoped source/spec files | Passed after formatting the changed Zova source, focused E2E and Phase 5 records. |
| Isolated `license-checker --production --json` runtime closure | Passed in the inherited Phase 4 closure: 42 packages, 0 unknown licenses; `reka-ui@2.13.1`, Vue and Vue server renderer MIT. Root ownership changes no runtime package version. |
| Rollback inspection | Passed by scope review: the reverse boundary is removal of `zova/src/components/ui/dialog/`, root `reka-ui`/components config and second consumer, followed by normal `npm run deps:zova`; no backend or DaisyUI rollback is required. |

## Runtime observations

- Both Vona integrated SSR and standalone Web SSR expose two empty portal hosts before interaction. Each mounted Dialog is isolated from the other host; close-button, Escape, backdrop and trigger-focus checks pass in the integrated focused suite, and the standalone smoke exercises close/Escape and focus restoration.
- The root dependency is the only authored `reka-ui` declaration in `zova`; the module package no longer declares it.
- No OpenAPI, REST consumer, backend, `.zova-rest`, or unrelated application alias change was made.

## Status disposition

`verified`: the Phase 5 ATP passed for root source/dependency ownership, paired builds, integrated Admin/Web SSR, standalone SSR, scoped two-instance behavior, formatting, spec/chart and rollback checks.

## Official Dialog follow-up (2026-12-28)

This section supersedes the manual-host runtime contract above; the original acceptance is retained as historical evidence. Source baseline: `28591e1da1` (official `add dialog` source already present). Worktree started with the scoped consumer change and the SSR `body` serialization experiment. Final scoped code/test/dependency diff SHA-256: `e4e6eeb6c818e8837d075a21bce9415dfa00d02bc975906a310ff098b0f4d5b8`.

- The two `demo-basic` callers now use official controlled composition. No closed overlay is rendered in SSR or initial hydration; the default portal mounts only after hydration. The two triggers are native Reka controls; application actions still use `ZButton`. No AppModal, DaisyUI, Theme Bean, form, OpenAPI, or generated consumer source changes.
- The server `body` experiment is **rejected**: in Chromium, with `vue/server-renderer` and the actual Cabloy Vue client runtime, markup inserted after `#q-app` produced two copies of the portaled element and a hydration mismatch. A dedicated `#id` target produced one copy and no mismatch. The experiment was reverted; `node --test zova/packages-utils/zova-vite/test/teleports.test.ts` passed 6/6 with `body` rejected by the serializer. Client-only `body` portals do not depend on that serializer.
- Cabloy Vue skips callback refs on Reka's `inheritAttrs: false` `Primitive`. The generated `zova/patches/reka-ui@2.13.1.patch` switches the `DismissableLayer` internal ref to an object ref, which restores native Reka Escape and backdrop handling. It covers both package entry formats; `pnpm patch-commit` synchronized the lockfile. No replacement handlers in the Dialog components.
- `npm run tsc:zova` and `npm run build:zova` passed. Admin and Web SSR/REST pairs were published, with DaisyUI active.
- `npm run test:e2e -- shadcn-vue-poc` passed 3/3 on Vona integrated SSR. The focused spec covers accessible naming and description, Tab loop, Escape, close button, backdrop, trigger focus, independent instances, and hydration diagnostics alongside existing form/theme scenarios.
- Standalone Web SSR Chromium smoke on `/demo/basic/component`: HTTP 200, hydrated with no initial overlay; client `body` portal, Escape, Close, backdrop and correct trigger focus passed with no page, console, hydration or Teleport errors.
- `pnpm exec license-checker --version` could not run because this workspace does not contain the CLI. The historical Phase 4 license scan is not a fresh scan of the current dependency closure.

Rollback: revert the official source/consumer/test boundary together if returning to the manual adapter; remove the version-specific Reka patch through the package manager if no consumer needs it. No backend or theme rollback is required.

## Official demo adapter replacement

- Ran `pnpm dlx shadcn-vue@latest add badge button card input popover select --yes` in `zova/`: 29 new registry files, two existing Button files skipped, no initialization or new dependency version. Removed the six hand-written demo adapters after switching their consumer to the shared components.
- Replaced the earlier `DismissableLayer` ref patch with the `Primitive`/`PopperContent` callback-ref compatibility patch. Cabloy Theme Bean and DaisyUI continue to supply the colors, and `ZForm`/`ZFormField` still own the numeric Select field and validation. `ZButton` continues to own form submission and reset.
- `npm run tsc:zova`, Admin/Web paired `npm run build:zova`, and `npm run test:e2e -- shadcn-vue-poc` passed. The 3 E2E scenarios verify Input validation, real Select option selection and numeric submission, official Button theme color, Popover positioning/ARIA/Escape/focus restoration, and the existing two-Dialog flow.
- Standalone SSR retest requires restarting the running Zova dev process: its served client bundle was confirmed to contain the previous Reka patch, not the newly installed one. No process or environment settings were changed for that check.

## Redaction

Only repository-relative paths, commands, counts, and outcomes are retained. Machine-local paths, secrets, credentials, raw logs, and customer data are not retained.
