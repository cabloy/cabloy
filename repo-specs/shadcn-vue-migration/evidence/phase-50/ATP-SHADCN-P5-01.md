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

## Redaction

Only repository-relative paths, commands, counts, and outcomes are retained. Machine-local paths, secrets, credentials, raw logs, and customer data are not retained.
