# ATP-SHADCN-P2-01 Evidence: Card/Badge/Button foundation and Admin/Web theme matrix

## Traceability

- PRD: `PRD-SHADCN-P2-01`, `PRD-SHADCN-P2-02`
- SRS: `SRS-SHADCN-P2-01`, `SRS-SHADCN-P2-02`
- WBS: `WBS-SHADCN-20-01`
- ATP: `ATP-SHADCN-P2-01`
- Predecessors: `WBS-SHADCN-10-01`, `WBS-SHADCN-10-02`

## Revision and worktree

- Edition: Cabloy Basic
- Source revision before this evidence update: `b48eb85c7915e9c56c2bf91af48b00f962637a2e`
- Worktree: dirty; the Phase 2 foundation source, focused E2E extension, planning records, and evidence are uncommitted local changes.
- Scoped source/planning file manifest SHA-256: `e5da4cbdf6b4e539b058617b5f484aad8c40055250b28122c1f58e8a817ce492`
- Digest scope: the approved foundation source, focused E2E, migration records, and affected source inputs before adding this evidence record; it is an attribution digest, not a patch verifier.

## Environment and flavor

- Existing Zova application; no new application, external UI dependency, public shared adapter, API, or backend contract.
- Affected flavors: `cabloyBasicAdmin`, `cabloyBasicWeb`.
- Browser runner: repository-managed isolated E2E.
- Theme matrix: existing Cabloy Theme Bean controls for light, dark, and `home-theme:orange`; no second theme state owner.
- Fixtures: synthetic local UI state and numeric quantity `2`; no credentials, tokens, signed callback state, provider identifiers, or customer data.

## Exact procedures and results

| Procedure | Result |
| --- | --- |
| `npm run tsc:zova` | Passed with exit code `0`. |
| `npm run build:zova` | Passed. Completed paired SSR and REST artifacts for `cabloyBasicAdmin` and `cabloyBasicWeb`; DaisyUI remained present for coexistence. |
| `npm run test:e2e -- shadcn-vue-poc` | Passed: 2 tests. Admin and Web SSR HTML, hydration, Card/Badge/Button variants, light/dark/orange theme path, form behavior, Dialog, Popover, and browser diagnostics passed. Console/page errors: 0. |
| `pnpm exec oxfmt --check ...` | Passed for changed source, focused E2E, and specification records after formatting. |
| `git diff --check` | Passed. |
| `npm run spec:check -- shadcn-vue-migration` | Passed: complete planning structure and exact-ID chain. |
| `npm run spec:charts -- shadcn-vue-migration` and `npm run spec:charts:check -- shadcn-vue-migration` | Passed; charts regenerated and checked after the Phase 2 WBS/progress updates. |

## Observed result

The dependency-neutral Card/Badge/Button foundation renders on both Basic Admin and Basic Web. The default, secondary, outline, and destructive variants are exercised through the existing `demo-basic` consumer, while normal Button behavior remains delegated to `ZButton`. Light, dark, and `home-theme:orange` use the existing Cabloy Theme Bean and `body[data-theme]` path. No `reka-ui`, shadcn CLI, shared UI module, lockfile, generated manifest, `.zova-rest`, OpenAPI, or backend source was added or changed.

`WBS-SHADCN-20-01` is verified by this focused ATP. This does not authorize external dependency adoption, shared adapter extraction, Commerce migration, or DaisyUI removal.

## Failure and repair history

The first rerun after adding the orange-theme assertion expected a browser-normalized RGB value while the runtime exposed the authored hex value. The assertion was corrected to the observed `#f28238` CSS value and the focused E2E was rerun successfully with 2 passing tests. The earlier failed assertion remains part of execution history and is not represented as a pass.

## Redaction and artifact location

The retained evidence is this repository-relative record. Raw isolated runner logs were not copied into the specification directory because they contain machine-local paths and are not required for the concise result. No secrets or real customer/payment data were retained.
