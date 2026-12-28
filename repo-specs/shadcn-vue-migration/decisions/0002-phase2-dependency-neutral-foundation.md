# ADR 0002: Keep the Phase 2 Foundation Dependency-Neutral

## Status

Accepted

## Context

Phase 1 demonstrated that Cabloy Basic can host locally authored shadcn-style primitives, but it did not validate a specific `reka-ui` release, shadcn CLI output, or an external primitive's SSR and accessibility semantics. The first follow-up increment needs to improve the low-risk Card/Badge/Button foundation and theme contract without adding an unverified dependency or a second behavior owner.

## Decision

Phase 2 will not add `reka-ui`, a shadcn CLI, or another external UI primitive dependency. The approved foundation remains authored in the existing `a-demo/demo-basic` owning module and uses the existing Cabloy/Zova boundaries. Card and Badge remain stateless visual adapters. Button must delegate normal action behavior to `ZButton`; it must not expose a presentational escape hatch that bypasses `ZButton` behavior ownership.

The Phase 2 slice covers Card, Badge, Button, semantic token usage, and an Admin/Web theme matrix on the existing demo component page. It does not create a public shared UI module, migrate Commerce, replace AppModal/routed dialogs, or remove DaisyUI.

## Rationale

This keeps the increment reversible and gives the repository a concrete existing consumer (`demo-basic`) while the actual external primitive version, license, SSR, focus, and dependency-boundary questions remain unverified. A dependency decision can be revisited only after a bounded compatibility review produces material value beyond the authored adapters.

## Consequences

- No lockfile or generated dependency closure change is required for Phase 2.
- The current POC adapters remain local and should not be advertised as a global UI contract.
- The Dialog/Popover review findings must be closed before claiming the POC interaction layer is accessibility-ready, but they are not expanded into the Phase 2 low-risk component set.
- A future `reka-ui` or shadcn CLI addition requires a superseding ADR covering version, license, SSR/hydration, focus semantics, generation ownership, and affected flavors.

## Related Records

- [ADR 0001](./0001-poc-boundary.md)
- [PRD](../prd.md)
- [SRS](../srs.md)
- [PDP/WBS](../pdp-wbs.md)
- [Test Plan](../test-plan.md)
- [Progress](../progress.md)
