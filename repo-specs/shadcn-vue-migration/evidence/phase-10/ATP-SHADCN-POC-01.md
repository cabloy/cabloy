# ATP-SHADCN-POC-01 Evidence: Admin/Web SSR and Zova behavior-preserving coexistence

## Traceability

- PRD: `PRD-SHADCN-POC-01`, `PRD-SHADCN-POC-02`, `PRD-SHADCN-POC-03`, `PRD-SHADCN-POC-04`
- SRS: `SRS-SHADCN-POC-01`, `SRS-SHADCN-POC-02`, `SRS-SHADCN-POC-03`, `SRS-SHADCN-POC-04`, `SRS-SHADCN-POC-05`, `SRS-SHADCN-POC-06`
- WBS: `WBS-SHADCN-10-01`
- ATP: `ATP-SHADCN-POC-01`

## Revision and worktree

- Edition: Cabloy Basic
- Source revision before this planning-record update: `828362558e2042c8288f0aa7d2843412c82add49`
- Worktree: dirty; the POC and planning records are uncommitted local changes.
- Scoped source/planning file manifest SHA-256: `4dcd05cd385bead0ebc35d5b74a1fadc5b033efc35298d217a7b4ad37107e0e6`
- Digest scope: the approved POC source, focused E2E, migration records, and this phase's source inputs before adding this evidence record; it is an attribution digest, not a patch verifier.

## Environment and flavor

- Existing Zova application; no new application or external provider.
- Affected flavors: `cabloyBasicAdmin`, `cabloyBasicWeb`.
- Browser runner: repository-managed isolated E2E.
- Fixtures: synthetic `shadcn` name and numeric Select value `2`; no retained credentials, tokens, signed callback state, provider identifiers, or customer data.

## Exact procedures and results

| Procedure | Result |
| --- | --- |
| `npm run deps:zova` | Passed. |
| `npm run tsc:zova` | Passed with exit code `0`. |
| `npm run build:zova` | Passed. Completed paired SSR and REST artifacts for `cabloyBasicAdmin` and `cabloyBasicWeb`. |
| `npm run test:e2e -- shadcn-vue-poc` | Passed: 2 tests. Admin and Web SSR HTML markers, hydration, theme attribute, form validation, numeric Select, Dialog, Popover, Teleport, and close interactions passed. Browser diagnostics reported no console/page errors. |
| `pnpm exec oxfmt --check ...` | Passed for the changed POC source, manifest, CSS, and focused E2E files. |
| `git diff --check` | Passed. |

## Observed result

The approved demo-basic POC compiles and runs in both affected Basic flavors. Zova Controller/Bean/IoC, `ZButton`, `ZForm`, `ZFormField`, and the Cabloy Theme Bean remain the behavior/state owners. The SSR documents contain the POC marker and the browser hydration/interaction checks pass. DaisyUI remains installed and active; no OpenAPI or generated consumer synchronization was required.

## Failure and repair history

The first focused E2E attempt failed on the Dialog Escape close assertion. The Dialog keyboard listener/focus handling was repaired within the approved POC scope, the affected paired build was rerun, and the focused E2E was rerun successfully with 2 passing tests. The historical failure is retained in the task handoff and was not represented as a pass.

## Redaction and artifact location

The retained evidence is this repository-relative record. Raw isolated runner logs were not copied into the specification directory because they contain machine-local paths and are not required to reproduce the concise result. No secrets or real customer/payment data were retained.
