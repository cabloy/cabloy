---
name: cabloy-contract-loop
description: Use when API/OpenAPI/SDK regeneration, stale generated consumers, reverse metadata handoff, or an independent deployable SSR Site/flavor and its application build scripts are the main request. Ordinary backend/frontend source scaffolding remains with its specialist; invoke this skill for connected synchronization only.
---

# Cabloy Contract Loop

Apply [edition detection](../cabloy-workflow/references/shared-boundaries.md#edition-detection) and inspect the owning manifests and actual consumer. Basic and Start share the contract model; resolve version-specific commands, flavors, site identities and paths from source.

## Select the branch

| Mode                           | When                                                                                                              | Procedure                                                                                          |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| A: forward                     | Backend controller, DTO, entity, validation or OpenAPI changes affect generated frontend consumers                | [Forward generation](references/forward-generation.md)                                             |
| B: reverse                     | Frontend routes, components, icons, renderers or metadata feed Vona                                               | [Reverse handoff](references/reverse-handoff.md)                                                   |
| C: consumer drift              | SDK, schema or handwritten consumer appears stale                                                                 | [Drift diagnosis](references/contract-loop-map.md#drift-diagnosis-matrix)                          |
| D: local dependency drift      | Correct generated output still appears stale in installed consumers after normal sync                             | [Recovery rule](references/verification-checklist.md#recovery-rule-for-stale-local-file-consumers) |
| E: independent SSR site/flavor | A separately dispatched deployable SSR site or new application build scripts, not a route within an existing site | [Site orchestration](references/site-orchestration.md)                                             |

A–D are the four shared contract-loop branches. E is separate orchestration, not ordinary reverse-chain drift. Read only the selected procedure and relevant proof section; use the [Contract Loop Playbook](../../../repo-docs/fullstack/contract-loop-playbook.md) for background.

## Execute at the actual handoff

- Inspect the changes and their consumers. Sync when downstream implementation needs fresh artifacts or during final verification; reuse verified outputs while inputs remain unchanged. UI-only changes skip contract synchronization. For ambiguous boundaries, `npm run contract:gate -- --file <source-path> --format json` is advisory, not a substitute for tracing consumers.
- A: establish backend contract truth and verify emitted OpenAPI before regenerating with `npm run contract:generate:isolated -- <module-name>` for each affected consumer. Use managed isolation by default, even if dev Swagger is reachable.
- B/E: refresh metadata as needed, complete every affected SSR/REST pair with the source-confirmed wrapper or `npm run build:zova:isolated -- <affected-flavor> [<affected-flavor> ...]`, then run `npm run deps:vona`. REST-only output is not a complete handoff. Keep shared build inputs stable; use one application-build invocation per checkout.
- C: trace the stale artifact to its producer; distinguish source, generation, consumer alignment and install drift before editing.
- D: normal sync is usually sufficient. Restart an affected Vona/TypeScript process if present and confirm generated output only if not already known correct. Wrong output returns to the build chain. Reinstall only after normal sync and correct output are proven and staleness persists.
- Never hand-edit generated SDKs, manifests, lockfiles, dependency links, `.zova-rest` or copied build artifacts. Order bidirectional handoffs by real dependencies.

## Align consumers only when needed

If regeneration changes schema-driven forms or model state, use [Consumer alignment](references/consumer-alignment.md) for schema ownership, locale reactivity, custom renderers and Admin Resource versus Web self-service. Keep downstream facades thin; do not create parallel state owners.

## Verify and stop

Use the applicable sections of the [verification checklist](references/verification-checklist.md) and the [Skill Verification Contract](../../../repo-docs/ai/skill-verification-contract.md). Prove both producer and consumer at the affected boundary, not just compilation or generation. Report the branch, exact commands, verified handoff and any missing evidence. Stop when the affected contract is aligned; do not repeat unchanged generation or unrelated flavor builds.
