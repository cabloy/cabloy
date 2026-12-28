# ADR 0003: Evaluate Reka UI and shadcn-vue CLI Before Adoption

## Status

Deferred

## Context

The Phase 1 and Phase 2 increments proved a dependency-neutral, locally authored foundation in the existing Cabloy Basic Zova application. They did not prove that `reka-ui` primitives or shadcn-vue CLI-generated components preserve Cabloy behavior ownership, SSR/hydration equivalence, focus semantics, import-suffix rules, or dependency boundaries.

A registry snapshot observed on 2026-12-28 reports:

| Package      | Observed candidate  | License | Relevant metadata                                                                                                                                              |
| ------------ | ------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reka-ui`    | `2.13.1` (`latest`) | MIT     | Peer `vue >= 3.5.22`; package repository `unovue/reka-ui`; `3.0.0-alpha.2` is an alpha dist-tag and is not an adoption candidate.                              |
| `shadcn-vue` | `2.9.0` (`latest`)  | MIT     | Provides the `shadcn-vue` CLI binary; repository `unovue/shadcn-vue`; package dependencies include `reka-ui ^2.10.5`; `radix` is a separate `0.11.4` dist-tag. |

These registry facts are discovery inputs, not an accepted version, license clearance, or runtime compatibility result. The current repository does not declare either package and no package installation is authorized by this ADR.

## Problem

Adopting the packages directly could introduce a runtime dependency, generated source, transitive license obligations, global alias/configuration changes, or overlay/SSR behavior that conflicts with Cabloy's `ZButton`, `ZForm`, `ZFormField`, Theme Bean, AppModal, routed dialog, and Zova Controller/Bean/IoC ownership.

## Proposed Evaluation Posture

Subject to the bounded WBS and ATP below, the preferred candidate posture is:

- evaluate `reka-ui@2.13.1` as the runtime primitive candidate;
- evaluate `shadcn-vue@2.9.0` as an ephemeral, exact-version generator candidate rather than a runtime application dependency;
- do not evaluate alpha `reka-ui` 3.x or the separate `radix` dist-tag in this increment;
- if generated components are accepted, commit the reviewed component source into the owning Zova module and normalize imports/configuration to Cabloy source rules;
- never let generated code become a second behavior/state owner, and never rely on the CLI's standalone-app initialization for this repository.

This is a proposal for evaluation, not an adoption decision.

## Evaluation Questions

1. **Version compatibility:** Does the exact candidate pair compile with the repository's Vue, Quasar/Vite, Tailwind CSS, and Zova SSR toolchain without unapproved peer or transitive conflicts?
2. **License and supply chain:** Are both MIT licenses and the complete resolved transitive dependency/license inventory acceptable, with generated-source attribution and notices retained where required?
3. **SSR and hydration:** Do generated or primitive-backed components produce equivalent Admin/Web SSR and hydration-time structure, including `useId`, Teleport, focus, keyboard, and overlay behavior?
4. **Generation boundary:** Can the CLI be run at an exact version in an isolated scratch/dry-run context without creating a new application, modifying global aliases, hand-editing generated manifests, or committing generator metadata that Cabloy does not own?
5. **Adapter boundary:** Can generated source be adapted to `ZButton`, `ZForm`/`ZFormField`, Cabloy Theme Bean, and AppModal/routed dialog ownership without duplicating state or silently changing public component contracts?
6. **Rollback:** Can the candidate be removed cleanly if any check fails, leaving the dependency-neutral Phase 2 foundation and DaisyUI coexistence intact?

## Non-Goals and Safety Gates

- This ADR does not add `reka-ui`, `shadcn-vue`, a lockfile entry, a generated consumer, or a shared UI module.
- It does not authorize `npm run init`, a new Vue/Vite application, DaisyUI removal, Commerce migration, or a global alias/configuration change.
- It does not accept a version or license decision. Any adoption requires a superseding `Accepted` ADR with exact versions, license disposition, dependency owner, generation procedure, SSR evidence, and rollback conditions.
- A successful CLI dry run is not source or runtime acceptance; a successful runtime sandbox is not permission to migrate existing consumers.

## Decision Gate

`WBS-SHADCN-30-01` and `ATP-SHADCN-P3-01` are complete for the bounded evaluation. The decision is **Deferred**: retain the dependency-neutral authored adapters and do not install either package in the application. Reopen only through a superseding `Accepted` ADR that names the dependency owner, exact versions, isolated generation procedure, portal/overlay SSR evidence, license/supply-chain disposition, and rollback proof. The current CLI dry-run limitation and unsupported framework detection must be resolved or explicitly accepted before that gate.

## Related Records

- [ADR 0002](./0002-phase2-dependency-neutral-foundation.md)
- [PRD](../prd.md)
- [SRS](../srs.md)
- [PDP/WBS](../pdp-wbs.md)
- [Test Plan](../test-plan.md)
- [Progress](../progress.md)
- [Evaluation evidence](../evidence/phase-30/ATP-SHADCN-P3-01.md)
