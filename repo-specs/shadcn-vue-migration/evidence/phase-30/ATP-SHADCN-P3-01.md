# ATP-SHADCN-P3-01 Evidence: Reka UI and shadcn-vue CLI compatibility evaluation

## Traceability

- PRD: `PRD-SHADCN-P3-01`, `PRD-SHADCN-P3-02`
- SRS: `SRS-SHADCN-P3-01`, `SRS-SHADCN-P3-02`
- WBS: `WBS-SHADCN-30-01`
- ATP: `ATP-SHADCN-P3-01`
- ADR: [ADR 0003](../../decisions/0003-reka-ui-shadcn-cli-evaluation.md)

## Evaluation boundary

- Edition: Cabloy Basic
- Source revision before this evaluation record: `b48eb85c7915e9c56c2bf91af48b00f962637a2e`
- Worktree: dirty from the pre-existing migration planning/source work; the evaluation did not modify the current application dependency closure.
- Candidates evaluated: `reka-ui@2.13.1`, `shadcn-vue@2.9.0`.
- Candidate facts observed on: `2026-12-28`.
- Scratch boundary: all package installs and runtime probes ran in disposable operating-system temporary directories; no scratch files were retained in the repository.
- Current application mutation check: application manifest diff lines `0`; generated-path changes `0`; no `reka-ui`, `shadcn-vue`, lockfile, generated consumer, or `.zova-rest` change was introduced by the evaluation.

## Registry and license findings

- `reka-ui@2.13.1`: registry license `MIT`; repository `unovue/reka-ui`; peer `vue >= 3.5.22`; package metadata includes VueUse, Floating UI, internationalized date/number, virtual list, and accessibility-related dependencies.
- `shadcn-vue@2.9.0`: registry license `MIT`; repository `unovue/shadcn-vue`; exposes the `shadcn-vue` binary; package dependencies include `reka-ui ^2.10.5` and a substantial CLI/tooling closure.
- The isolated runtime closure installed `reka-ui@2.13.1`, `vue@3.5.38`, and `@vue/server-renderer@3.5.38`. `license-checker --production --json` completed with 42 packages and 0 unknown license entries in that runtime closure. This is a package-level development review, not legal approval of every future CLI/tooling transitive closure.
- The CLI invocation emitted transient dependency engine/deprecation warnings while running under the repository's Node `24.11.0`; this is an operational compatibility signal, not an adoption blocker by itself.

## Exact procedures and observed results

| Procedure | Result |
| --- | --- |
| `npm view reka-ui@2.13.1 version license repository.url peerDependencies dependencies dist.unpackedSize --json` | Passed. Confirmed `2.13.1`, MIT, Vue peer `>= 3.5.22`, and registry dependency metadata. |
| `npm view shadcn-vue@2.9.0 version license repository.url dependencies bin dist.unpackedSize --json` | Passed. Confirmed `2.9.0`, MIT, CLI binary, and `reka-ui ^2.10.5` dependency metadata. |
| `npm exec --yes --package=shadcn-vue@2.9.0 -- shadcn-vue --version` | Passed: `2.9.0`. |
| `shadcn-vue add button --dry-run --yes` in empty scratch | Exited non-zero with an explicit message that `--dry-run`, `--diff`, and `--view` are not yet supported. The CLI did not modify the repository. |
| `shadcn-vue init --defaults --yes` in an empty scratch | Exited non-zero after framework detection: no supported framework was detected. The CLI did not create an application or modify the repository. |
| Isolated `reka-ui` import/export probe | Passed. Expected Dialog and Popover root/portal/content exports were available. |
| Direct Reka Dialog SSR probe with `DialogContent forceMount` | Rendered `role="dialog"` and content in the SSR string (`length=284`). |
| Reka Dialog SSR probe through `DialogPortal` | Rendered only the portal placeholder (`length=27`; no dialog role/content). This requires explicit SSR/hydration adapter investigation before adoption; it is not being treated as an automatic defect in Reka UI. |
| Reka Popover SSR probe with `forceMount` | Rendered content and dialog role in the SSR string (`length=846`). |
| `license-checker --production --json` on isolated runtime closure | Passed with 42 packages and 0 unknown license entries. |
| Current application mutation check | Passed: no application manifest, lockfile, generated consumer, or `.zova-rest` change from the evaluation. |

## Compatibility assessment

### Version

`reka-ui@2.13.1` is a plausible Vue peer match for the repository's Vue `^3.5.38`, but the candidate was not installed into the application and no Cabloy build integration was attempted. `shadcn-vue@2.9.0` is an application-scaffolding/component generator package with a broad tooling closure, not a runtime dependency recommendation.

### License and supply chain

Both direct candidates declare MIT. The isolated runtime closure produced a complete license-checker report with no unknown entries. The CLI's larger tooling closure was not installed into the application and needs a separate notice/supply-chain review if adoption is proposed.

### SSR and hydration

Direct Reka Dialog and Popover primitives can render SSR content in selected configurations. The `DialogPortal` probe emitted a server placeholder rather than dialog content, so a Cabloy adapter must explicitly validate portal SSR/hydration equivalence, first paint, focus, and Teleport behavior before any runtime adoption. No current application route or generated consumer was changed.

### Generation boundary

The CLI exposes `init`, `add`, and component-generation commands, but exact `2.9.0` does not support the advertised `--dry-run`, `--diff`, or `--view` safety options. In an empty scratch directory, `init` stops at framework detection rather than silently scaffolding. This repository's Quasar/Zova `configFile: false` and Controller/Bean/IoC architecture are not an observed supported CLI framework target, so direct CLI generation into the application is not approved.

## Decision recommendation

**Deferred — do not adopt either package in the current increment.**

The evaluation is complete for the bounded planning task, but adoption is deferred because:

1. the CLI lacks a supported dry-run/diff path at the exact candidate version;
2. the CLI's framework detection does not establish support for this Quasar/Zova application;
3. Reka portal SSR behavior requires a Cabloy-specific SSR/hydration adapter proof;
4. the CLI tooling closure needs a separate supply-chain/notice review if it becomes part of the development workflow;
5. no dependency owner, generated-source ownership, or rollback implementation dossier has yet been accepted.

The dependency-neutral authored adapters remain the approved runtime path. A future adoption proposal must use a superseding `Accepted` ADR with exact versions, dependency owner, isolated generation procedure, portal/overlay SSR evidence, license/supply-chain disposition, and rollback proof.

## Redaction and artifact location

This repository-relative evidence record retains concise outputs only. Disposable scratch paths, raw npm logs, and machine-local paths were not retained. No secrets, credentials, tokens, signed callback state, provider identifiers, or customer data were used.
