# ATP-SHADCN-POC-02 Evidence: Focused overlay accessibility and Select value semantics

## Traceability

- SRS: `SRS-SHADCN-POC-07`
- WBS: `WBS-SHADCN-10-02`
- ATP: `ATP-SHADCN-POC-02`

## Revision and worktree

- Edition: Cabloy Basic
- Source revision before this evidence update: `b48eb85c7915e9c56c2bf91af48b00f962637a2e`
- Worktree: dirty; the focused review fixes, Phase 2 planning records, and evidence are uncommitted local changes.
- Scoped source/planning file manifest SHA-256: `e5da4cbdf6b4e539b058617b5f484aad8c40055250b28122c1f58e8a817ce492`
- Digest scope: the reviewed POC source, focused E2E, migration records, and source inputs for the affected increment before adding this evidence record; it is an attribution digest, not a patch verifier.

## Environment and flavor

- Existing Zova application; no new application, dependency, API, or external provider.
- Affected flavors: `cabloyBasicAdmin`, `cabloyBasicWeb`.
- Browser runner: repository-managed isolated E2E.
- Fixtures: synthetic local UI state and the existing numeric quantity option `2`; no credentials, tokens, signed callback state, provider identifiers, or customer data.

## Review findings addressed

- Dialog now has stable SSR-compatible title IDs through Vue `useId`, an accessible fallback name, `aria-labelledby`, modal Tab containment, Escape handling, and caller trigger focus restoration.
- Popover now links trigger and content through `aria-controls`, `aria-labelledby`, and `aria-haspopup`, gives content an accessible name, focuses content on open, closes with Escape, and restores trigger focus.
- Select maps native option identity to array indexes and uses `Object.is` for the selected caller value, avoiding stringification collisions between distinct string/number values.
- The reviewed Button `asChild` bypass was removed; normal Button rendering remains delegated to `ZButton`.

## Exact procedures and results

| Procedure | Result |
| --- | --- |
| `npm run tsc:zova` | Passed with exit code `0`. |
| `npm run build:zova` | Passed. Completed paired SSR and REST artifacts for `cabloyBasicAdmin` and `cabloyBasicWeb`. |
| `npm run test:e2e -- shadcn-vue-poc` | Passed: 2 tests. Admin and Web SSR HTML, hydration, Card/Badge/Button foundation, theme controls, Dialog ARIA/focus trap/Escape/restore, Popover ARIA/focus/Escape/restore, form validation, and numeric Select flow passed. Browser diagnostics reported no console/page errors. |
| `pnpm exec oxfmt --check ...` | Passed after formatting the changed source, test, and specification records. |
| `git diff --check` | Passed. |
| `npm run spec:check -- shadcn-vue-migration` | Passed: complete planning structure and exact-ID chain. |
| `npm run spec:charts -- shadcn-vue-migration` and `npm run spec:charts:check -- shadcn-vue-migration` | Passed; charts regenerated after the WBS/progress updates. |

## Observed result

The focused accessibility/value-semantics review passes in both affected Basic flavors. Dialog and Popover now expose the tested keyboard and focus lifecycle without replacing Cabloy AppModal/routed dialog ownership. The Select adapter preserves numeric form submission and no second UI dependency or state owner was introduced. This evidence closes `WBS-SHADCN-10-02`; it does not execute or verify the dependent Phase 2 foundation task.

## Scope and limitations

- This is focused development acceptance, not full accessibility certification.
- No Commerce consumer, shared public UI module, `reka-ui`, shadcn CLI, or DaisyUI removal was tested or authorized.
- The initial failed focus-restoration assertion was retained in the execution history; the final rerun passed 2/2 tests after the implementation was rebuilt.

## Redaction and artifact location

The retained evidence is this repository-relative record. Raw isolated runner logs were not copied into the specification directory because they contain machine-local paths and are not required for the concise result. No secrets or real customer/payment data were retained.
