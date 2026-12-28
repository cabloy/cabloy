# ADR 0001: Establish the Phase 1 shadcn-vue POC Boundary

## Status

Accepted

## Background

The migration plan is exploratory and the existing Zova application has a cross-suite DaisyUI impact surface. A bounded coexistence slice is needed before any shared component extraction or DaisyUI removal decision.

## Problem

A broad replacement could create a second form, button, theme, dialog, or application state owner and could make SSR/hydration regressions difficult to attribute. The first implementation therefore needs a concrete owner, affected flavors, and reversible boundaries.

## Decision

For Phase 1, the shadcn-vue coexistence POC is owned by the existing `a-demo/demo-basic` Zova module and its existing component page. It covers the observed `cabloyBasicAdmin` and `cabloyBasicWeb` flavors through paired SSR/REST builds. POC primitives may provide visual and local interaction behavior, but `ZButton`, `ZForm`, `ZFormField`, Cabloy Theme Bean, and existing Zova Controller/Bean/IoC remain the behavior and state owners. DaisyUI remains installed and active. No new application, public shared UI module, OpenAPI change, generated consumer edit, or DaisyUI-removal approval is included.

## Alternatives Deferred

- Extracting a shared UI adapter module is deferred until a named cross-module consumer justifies it.
- Introducing `reka-ui` or shadcn CLI is deferred until its version, license, SSR, and dependency-boundary decision is recorded.
- Cross-suite migration and DaisyUI removal require a superseding approved plan and their own WBS/ATP proof.

## Consequences

The POC is small and reversible, and it directly exercises real Zova TSX, `.vue` interoperation, Admin/Web SSR, hydration, forms, buttons, theme tokens, and overlays. It does not establish that all shadcn-vue primitives or all suites are compatible, and its passing evidence cannot be reused as DaisyUI-removal proof without affected-scope analysis.

## Implementation Decision Gates

- A new shared UI module requires a separate bounded WBS and a named existing consumer.
- A new external primitive dependency requires explicit version/license/SSR review before installation.
- DaisyUI removal remains gated on direct-consumer cleanup, affected flavor pairs, SSR/hydration and interaction acceptance, and an approved release/rollback decision.

## Related Records

- [README](../README.md)
- [PRD](../prd.md)
- [SRS](../srs.md)
- [PDP/WBS](../pdp-wbs.md)
- [Test Plan](../test-plan.md)
- [Progress](../progress.md)
