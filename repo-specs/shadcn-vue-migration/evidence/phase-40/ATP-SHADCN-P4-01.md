# ATP-SHADCN-P4-01 Evidence: Manual Reka UI Dialog adapter

## Traceability

- PRD: `PRD-SHADCN-P4-01`, `PRD-SHADCN-P4-02`
- SRS: `SRS-SHADCN-P4-01`, `SRS-SHADCN-P4-02`
- WBS: `WBS-SHADCN-40-01`
- ATP: `ATP-SHADCN-P4-01`
- ADR: [ADR 0004](../../decisions/0004-manual-reka-ui-shadcn-integration.md)

## Execution boundary

- Edition: Cabloy Basic
- Consumer: `zova/src/suite/a-demo/modules/demo-basic/`
- Runtime dependency: exact `reka-ui@2.13.1`
- CLI dependency: none; `shadcn-vue` was not installed into the application.
- Source revision before this execution: `290f2f541d`
- Worktree classification: clean before implementation; dirty only from the scoped Phase 4 implementation and dependency synchronization afterward.
- The implementation did not run `shadcn-vue init`, `npm run init`, or create a `components.json` file.

## Implementation changes

- Added `reka-ui@2.13.1` to the authored `demo-basic` module dependency boundary.
- Updated `zova/pnpm-lock.yaml` through `pnpm --dir zova add reka-ui@2.13.1 --filter zova-module-demo-basic` and the repository `npm run deps:zova` synchronization command.
- Replaced the local Dialog implementation with a Reka-backed adapter using `DialogRoot`, `DialogOverlay`, `DialogContent`, `DialogTitle`, `DialogDescription`, and `DialogClose`.
- Preserved caller-owned `open` / `update:open`, `restoreFocusId`, Zova Controller ownership, and existing `ZButton` caller path.
- Retained namespaced Cabloy styles and DaisyUI. Added only a visually hidden description style for the Reka accessibility contract.
- No backend, OpenAPI, generated REST consumer, `.zova-rest`, global alias, or repository-level `components.json` change was introduced.

## Commands and results

| Command | Result |
| --- | --- |
| `pnpm --dir zova add reka-ui@2.13.1 --filter zova-module-demo-basic` | Passed; added exact dependency and lockfile resolution. pnpm reported existing deprecated subdependency and peer warnings; no blocking error. |
| `npm run deps:zova` | Passed; dependency closure synchronized through the repository workflow. |
| `npm run tsc:zova` | Passed. |
| `npm run build:zova` | Passed; paired SSR and REST outputs completed for `cabloyBasicAdmin` and `cabloyBasicWeb`. DaisyUI remained active in both client builds. |
| `npm run test:e2e -- shadcn-vue-poc` — first run | Failed as an expected implementation-debug checkpoint: Reka's controlled root did not close from the initial Escape event wiring; both Admin and Web dialog close assertions failed. Browser diagnostics recorded one console error per scenario. |
| Dialog event correction | Added an adapter-level Escape close path and corrected the close-button event path while keeping Reka focus trapping and dismissal behavior. |
| `npm run build:zova` after correction | Passed; paired SSR and REST outputs completed for Basic Admin/Web. |
| `npm run test:e2e -- shadcn-vue-poc` after correction | Passed: `2 passed` (Admin and Web). No browser diagnostic failure was reported. |
| `npm run test:e2e -- shadcn-vue-poc` after adding explicit close-button scenario | Passed: `3 passed` (Admin, Web, and Reka close-button scenario). |
| `pnpm exec oxfmt --check ...` | Passed for the changed CSS, module manifest, Dialog adapter, and focused E2E file. |
| `git diff --check` | Passed. |
| Isolated `license-checker --production --json` runtime closure | Passed: 42 packages, 0 unknown licenses; `reka-ui@2.13.1`, Vue, and Vue server renderer reported MIT. |
| `npm run spec:check -- shadcn-vue-migration` | Passed: complete planning structure, 33 definitions. |
| `npm run spec:charts -- shadcn-vue-migration` and `spec:charts:check` | Passed; charts refreshed and reported `4/5 verified` because this implementation WBS remains open pending durable task closure. |
| `npm run env:check` | Passed before the implementation commit preparation. |

## Runtime observations

- Reka Dialog SSR renders inline `DialogContent`/`DialogOverlay` structure with `role="dialog"`, title/description IDs, and open state. Reka `DialogPortal` by itself emits a server placeholder; the adapter keeps the application-owned `Teleport to="body"` boundary and the focused E2E proves the hydrated browser behavior. Portal first-paint equivalence remains a follow-up risk for any broader portal-heavy component adoption.
- Admin and Web focused E2E passed the existing form, theme matrix, Dialog keyboard, focus, and Popover interactions. The Dialog adapter did not replace AppModal/routed dialog ownership.
- The application has no repository-level `components.json` (`components_json_count=0`) and no global alias diff (`global_alias_diff=0`).
- The scoped worktree status showed no Vona, OpenAPI, generated consumer, or `.zova-rest` changes (`contract_changes=0`).

## Status disposition

The implementation source, focused runtime checks, and rollback inspection are complete. `WBS-SHADCN-40-01` is verified by this ATP. The successful browser/build/type/license results do not authorize shared UI extraction, Commerce migration, or DaisyUI removal.

## Rollback evidence

- Created a disposable detached worktree from `290f2f541d`, applied the scoped implementation patch, validated `git apply --reverse --check`, and applied the reverse patch.
- The rollback worktree ended clean and matched the original `290f2f541d` tree (`rollback_status=clean`, `rollback_matches_head=yes`).
- The current implementation worktree was not reset or discarded; no unrelated user work was touched.

## Redaction

Only repository-relative paths, commands, counts, and outcomes are retained. Disposable scratch paths, raw logs, secrets, credentials, tokens, customer data, and machine-local environment values are not retained.
