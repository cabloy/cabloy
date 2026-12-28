# shadcn-vue Migration POC Test Plan

## Purpose and Authority

This document defines the executable acceptance scenarios for the bounded Phase 1 coexistence POC, the approved Phase 2 foundation, and the bounded Phase 4 manual Reka UI adapter increment. The [PRD](./prd.md) owns outcomes, the [SRS](./srs.md) owns technical contracts, and the [PDP/WBS](./pdp-wbs.md) owns delivery sequencing. This record defines proof and must not authorize later migration phases.

## Scope, Quality Priorities, and Risk

The focused risk is that locally added shadcn-style Vue primitives could bypass Zova behavior ownership or produce SSR/hydration/theme drift. The scenario covers Basic Admin and Basic Web only. It does not requalify unchanged generic login/site admission, backend APIs, Commerce pages, or DaisyUI removal.

## Verification Model

### Narrow level

Run formatting, `npm run tsc:zova`, and the focused browser scenario after the owning-module change.

### Contract level

Run the affected paired Basic Admin/Web SSR and REST build and inspect generated-file boundaries. UI-only source skips OpenAPI regeneration.

### Full closure level

Not in scope for this bounded POC. Cross-suite migration, Commerce, and DaisyUI removal require separate WBS/ATP records.

## Test Levels and Ownership Locations

| Level        | Owner                                   | Procedure                                                    |
| ------------ | --------------------------------------- | ------------------------------------------------------------ |
| Type/format  | root and Zova frontend                  | `npm run tsc:zova`, `oxfmt`, `git diff --check`              |
| Paired build | root isolated Zova build                | `npm run build:zova`                                         |
| SSR/browser  | `repo-e2e/specs/shadcn-vue-poc.spec.ts` | managed isolated E2E for Admin and Web                       |
| Contract     | not applicable to this UI-only change   | no OpenAPI regeneration; inspect no generated consumer edits |

## Fixtures, Cleanup, Privacy, and Data Minimization

The browser scenario uses synthetic form values only: `shadcn`, numeric quantity `2`, and local UI state. It uses the repository-managed isolated E2E run and creates no business fixture that needs durable cleanup. No credentials, tokens, signed callback state, provider identifiers, or customer data are retained.

## Evidence Record

Retained evidence must include:

- exact `PRD-*`, `SRS-*`, `WBS-*`, and `ATP-*` links for the executed increment;
- source revision and dirty-worktree classification;
- the scoped patch/diff digest;
- exact commands and affected flavors;
- observed pass/fail results;
- a repository-relative redacted artifact path.

## Acceptance Scenario Catalogue

### ATP-SHADCN-P5-01: Root-owned Dialog with independent instances

- Inspect the authored and synchronized dependency declarations: `reka-ui@2.13.1` is an application dependency, not a `demo-basic` dependency. Validate root `components.json` source and Tailwind mappings and review the official Dialog `add` output; CLI initialization remains out of scope.
- Run `npm run tsc:zova`, paired SSR/REST builds for the affected flavors, and `npm run test:e2e -- shadcn-vue-poc` against Vona integrated SSR. Preserve the existing form, theme and overlay scenarios.
- On the existing Web demo route, check both triggers and no Dialog overlay in server HTML. Verify that each instance opens independently, portals to `body` after hydration, closes with the accessible `Close` button, Escape or backdrop interaction, and returns focus to the correct trigger. Keep the other instance closed. This does not exercise or accept SSR-rendered Teleports into `body`.
- Smoke-test `npm run dev:zova:web` at `/demo/basic/component` via the standalone entry: HTTP 200, hydration, both triggers, client portal mount/dismissal and focus restoration, and no hydration/Teleport warnings or page errors.
- Check the diff for preserved Theme Bean, DaisyUI, Zova caller ownership and no hand-edited generated contract artifacts. Retain revision-scoped outputs and rollback boundary in the Phase 50 evidence.

Traceability: `PRD-SHADCN-P5-01`, `SRS-SHADCN-P5-01`, `WBS-SHADCN-50-01`.

### ATP-SHADCN-P3-01: Reka UI and shadcn-vue CLI compatibility evaluation

Setup:

- Use the existing Cabloy Basic repository only for read-only inspection and isolated scratch/dry-run outputs.
- Evaluate exact candidates `reka-ui@2.13.1` and `shadcn-vue@2.9.0` as observed on 2026-12-28; do not install them into the application dependency closure.
- Use the existing `demo-basic` foundation as the named compatibility consumer, but do not modify its source or runtime during this planning-only task.

Procedure:

- Capture package registry metadata, peer/dependency closure, repository/license declarations, CLI binary and generator behavior at exact versions.
- Run an isolated CLI dry-run or generated-source inspection that cannot write the current application manifests, lockfiles, `.zova-rest`, generated consumers, global aliases, or runtime source; if the CLI requires a project initialization, record that as a bounded incompatibility rather than running `npm run init`.
- Inspect or compile the isolated candidate source against Vue/Quasar/Vite/Zova SSR assumptions, including source-suffix imports, `useId`, Teleport, focus, keyboard, and overlay behavior where the candidate exposes those primitives.
- Compare generated/primitive behavior with `ZButton`, `ZForm`/`ZFormField`, Cabloy Theme Bean, AppModal/routed dialog, and existing semantic token ownership.
- Produce the CLI evaluation recommendation in ADR 0003; the resulting manual integration design is recorded as `Accepted` in ADR 0004 with exact version, dependency owner, generation procedure, runtime gates, and rollback conditions.

Expected result:

- The evaluation identifies whether the exact candidate pair is technically and operationally compatible without changing the current application.
- Registry metadata, MIT license claims, transitive license/supply-chain findings, CLI generation behavior, SSR/hydration observations, and Cabloy ownership findings are distinguishable evidence categories.
- A passing dry-run does not become runtime acceptance. ADR 0003 remains the historical CLI evaluation, while ADR 0004 accepts only the manual integration design; implementation and release acceptance remain separate gates.

Minimum proof:

- Retain the exact commands, candidate versions, registry metadata date, scratch boundary, observed output or failure, license/supply-chain review disposition, rollback assessment, and repository-relative redacted artifacts.

Traceability: `PRD-SHADCN-P3-01`, `PRD-SHADCN-P3-02`, `SRS-SHADCN-P3-01`, `SRS-SHADCN-P3-02`, `WBS-SHADCN-30-01`.

### ATP-SHADCN-P4-01: Manual Reka UI Dialog adapter and Admin/Web runtime proof

Setup:

- Use the existing `demo-basic` component page on `cabloyBasicAdmin` and `cabloyBasicWeb`.
- Install only the exact `reka-ui@2.13.1` dependency through the owning authored boundary; do not install `shadcn-vue` into the application runtime.
- Keep DaisyUI, the existing semantic token bridge, Theme Bean, Zova Controller/Bean/IoC, and AppModal/routed dialog ownership unchanged.
- Use synthetic local UI state only; no persisted fixture or credential is required.

Procedure:

- Run `npm run deps:zova` and inspect that no hand-edited generated manifest, `.zova-rest` package, or backend contract is changed.
- Request both Admin and Web routes directly and assert the initial server HTML contains the POC marker and the manual Reka Dialog contract without an unexpected hydration-only structure.
- Load each route in the managed browser and assert the hydrated flavor marker, one Cabloy `body[data-theme]`, and no page or console errors.
- Open the Reka-backed Dialog through the existing `ZButton`-owned caller path; assert accessible naming, `aria-modal`, and caller-owned open state.
- Exercise Tab containment in both directions, Escape close, close-button close, and focus restoration to the caller trigger on both flavors.
- Confirm the existing ZForm/ZFormField and Theme Bean controls remain functional and that DaisyUI remains available for the unchanged foundation components.
- Run the rollback check by removing only the Reka adapter/dependency changes in an isolated patch review; do not remove DaisyUI or Phase 2 source.

Expected result:

- `reka-ui@2.13.1` is used as a runtime primitive behind a local Cabloy adapter, not as a second state or behavior owner.
- Basic Admin and Basic Web SSR/hydration, Teleport/portal, keyboard, focus, ARIA, form, and theme behavior remain compatible.
- The CLI is not initialized, no repository-level `components.json` or global alias is added, and no backend/generated contract surface changes.
- The rollback leaves the dependency-neutral Phase 2 foundation and DaisyUI coexistence intact.

Minimum proof:

- Retain the source revision, dirty-worktree classification, exact dependency synchronization/build/E2E commands, affected flavors, license/supply-chain result, SSR/browser observations, rollback result, and a repository-relative redacted artifact path.

Traceability: `PRD-SHADCN-P4-01`, `PRD-SHADCN-P4-02`, `SRS-SHADCN-P4-01`, `SRS-SHADCN-P4-02`, `WBS-SHADCN-40-01`.

### ATP-SHADCN-P2-01: Card/Badge/Button foundation and Admin/Web theme matrix

Setup:

- Use the existing `demo-basic` component page on `cabloyBasicAdmin` and `cabloyBasicWeb`.
- Use the existing Cabloy Theme Bean controls to select light, dark, and `home-theme:orange`; do not set a second theme state.
- Use synthetic local UI data only.

Procedure:

- Request both Admin and Web routes directly and assert successful server HTML contains the foundation marker and the expected initial POC structure.
- Load each route in the managed browser and assert the corresponding hydrated flavor marker and one `body[data-theme]` attribute.
- Exercise Card and Badge rendering plus Button default, secondary, outline, and destructive variants; assert the normal Button path remains a `ZButton`-owned action.
- For each of light, dark, and `home-theme:orange`, change the existing Theme Bean control, assert the body theme attribute and foundation visibility, then reload the route and assert SSR/hydration remains equivalent.
- Collect browser diagnostics and require no page errors or console errors.

Expected result:

- The low-risk foundation renders on both Admin and Web without an external primitive dependency or a second behavior/theme state owner.
- All three theme selections preserve the semantic token bridge and the existing Cabloy theme path through SSR and hydration.
- The task does not claim Dialog/Popover accessibility closure, Commerce migration, shared adapter extraction, or DaisyUI removal.

Minimum proof:

- Retain revision, dirty-worktree attribution, exact commands, affected flavors, theme matrix results, assertions, and a repository-relative redacted artifact location.

Traceability: `PRD-SHADCN-P2-01`, `PRD-SHADCN-P2-02`, `SRS-SHADCN-P2-01`, `SRS-SHADCN-P2-02`, `WBS-SHADCN-20-01`.

### ATP-SHADCN-POC-02: Focused overlay accessibility and Select value semantics

Setup:

- Use the existing `demo-basic` component page on `cabloyBasicAdmin` and `cabloyBasicWeb`.
- Use synthetic local UI state only; no persisted fixture or credential is required.

Procedure:

- Open Dialog by keyboard-capable button interaction, assert its accessible name and `aria-labelledby`, tab through its focusable descendants in both directions, press Escape, and assert focus returns to the trigger.
- Open Popover, assert `aria-controls` links the trigger to its content, assert content receives focus, press Escape, and assert focus returns to the trigger.
- Select the existing numeric quantity option and assert the form submission remains valid; review the option encoding to ensure distinct string and number values cannot collide.
- Collect browser diagnostics and require no page errors or console errors on both Admin and Web.

Expected result:

- Modal focus remains contained while open and restores to the caller-owned trigger after close.
- Dialog and Popover names/relationships are exposed through stable SSR/hydration-compatible attributes.
- Select option identity preserves the caller's value type without stringification collisions.

Minimum proof:

- Retain revision, affected flavors, exact commands, assertions, observed result, and a repository-relative redacted artifact location.

Traceability: `SRS-SHADCN-POC-07`, `WBS-SHADCN-10-02`.

### ATP-SHADCN-POC-01: Admin/Web SSR and Zova behavior-preserving coexistence

Setup:

- Use the existing `demo-basic` component route on `cabloyBasicAdmin` and `cabloyBasicWeb`.
- Prepare the affected paired SSR/REST artifacts through the root isolated build.
- Use synthetic input `shadcn` and numeric Select value `2`.

Procedure:

- Request `/admin/demo/basic/component` and `/demo/basic/component` directly and assert successful server HTML contains the POC marker.
- Load each route in the managed browser and assert the expected `data-zova-hydrated` flavor marker and one `body[data-theme]` attribute.
- Assert Card/Badge and POC Button render.
- Submit an invalid short name and assert no success status; submit `shadcn` with Select value `2` and assert the success status.
- Open Dialog, assert it is visible, press Escape, and assert it closes; open and close Popover; on Web close Dialog through its close button.
- Collect browser diagnostics and require no page errors or console errors.

Expected result:

- Both SSR documents contain the POC structure and hydrate without theme or component-structure mismatch.
- Zova-owned form validation and numeric value semantics remain intact.
- Dialog/Popover keyboard, close, Teleport, and focus interactions work in the focused flow.
- No backend contract or generated consumer is changed.

Minimum proof:

- Retain the successful `npm run deps:zova`, `npm run tsc:zova`, `npm run build:zova`, focused E2E result, format/diff checks, source revision, dirty-worktree patch digest, and repository-relative redacted diagnostic/artifact location.

Traceability: `PRD-SHADCN-POC-01`, `PRD-SHADCN-POC-02`, `PRD-SHADCN-POC-03`, `PRD-SHADCN-POC-04`, `SRS-SHADCN-POC-01`, `SRS-SHADCN-POC-02`, `SRS-SHADCN-POC-03`, `SRS-SHADCN-POC-04`, `SRS-SHADCN-POC-05`, `SRS-SHADCN-POC-06`, `WBS-SHADCN-10-01`.

## Contract, SSR, Browser, and Integration Procedures

- SSR document assertions are part of `ATP-SHADCN-POC-01`; no separate public-cache or authenticated-session contract is introduced.
- Hydration is asserted through the existing Zova hydrated markers and focused browser interaction.
- The build procedure must complete SSR and REST output for both affected Basic flavors; REST-only output is insufficient.

## Commands

```text
npm run deps:zova
npm run tsc:zova
npm run build:zova
npm run test:e2e -- shadcn-vue-poc
pnpm exec oxfmt --check zova/src/css/tailwind.css zova/src/suite/a-demo/modules/demo-basic/package.json zova/src/suite/a-demo/modules/demo-basic/src/page/component/controller.tsx zova/src/suite/a-demo/modules/demo-basic/src/component/shadcn/*.vue repo-e2e/specs/shadcn-vue-poc.spec.ts
git diff --check
```

## Release Closure Gate

Neither increment has a release or DaisyUI-removal gate. A later phase must define its own WBS and ATP records before claiming cross-suite migration or removal readiness.

## Related Records

- [README](./README.md)
- [PRD](./prd.md)
- [SRS](./srs.md)
- [PDP/WBS](./pdp-wbs.md)
- [Progress](./progress.md)
- [Phase 1 POC](./phase-1-poc.md)
