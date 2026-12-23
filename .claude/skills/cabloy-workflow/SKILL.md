---
name: cabloy-workflow
description: Use to classify an ambiguous Cabloy task, choose its primary workflow, resolve edition-specific guidance, or decide where docs, rules, commands, or skills belong. Do not use as a mandatory preflight when a specialist already matches the request.
---

# Cabloy Workflow

Choose the primary workflow and hand off; do not implement the specialist's procedure here.

1. Apply [shared edition detection](references/shared-boundaries.md#edition-detection) before edition-sensitive recommendations. Inspect the owning `package.json` and relevant CLI (`npm run vona` or `npm run zova`) only as needed for the decision.
2. Use the [routing matrix](references/skill-routing.md) when multiple skills could apply. Choose the first applicable specialist based on the user's intent, not individual technology words. For source scaffolding with downstream generated consumers, the scaffold skill is primary and contract synchronization is a connected follow-up; for regeneration or stale consumers, the contract skill is primary.
3. Load the selected specialist. Use [CLI strategy](references/cli-strategy.md) only when still deciding which command family fits. For edition-specific examples, use [edition detection](references/edition-detection.md) and active source.
4. If the request is about the location of guidance, apply the repository policy's documentation boundary: public framework knowledge in `repo-docs/`, maintainer rationale in `repo-docs-internal/`, approved product/acceptance specifications in `repo-specs/`, durable global rules in `repo-agent-governance/policies/`, and branching workflows in `repo-agent-governance/skills/`. Internal records are optional supporting material, not shared workflow prerequisites. For activation, risk, scope, review or handoff changes, read [skill metadata](references/skill-metadata.md) and regenerate adapters.

## Routing exceptions

- Tests alone do not require worktree setup or stopping ordinary development processes. Use the [managed test isolation rules](../../../repo-docs/reference/repo-scripts.md#test-isolation-and-development-data) and check actual shared-resource overlap. For integrated SSR test origins, use [runtime API origins](../../../repo-docs/fullstack/ssr-entry-modes.md#runtime-api-origins-in-vona-integrated-ssr), not environment edits or a rebuild solely for the test port.
- Clear primary-checkout local dev-port changes go to `cabloy-worktree-environment`; ambiguous port requests need runtime clarification. Linked-worktree setup requires an explicit request. Leave preview, identity, confirmation, and permitted writes to that specialist.
- For independent deployable SSR site/flavor setup or new application build scripts, use `cabloy-contract-loop` Mode E and [SSR site/flavor setup](../../../repo-docs/fullstack/ssr-site-and-flavor-setup.md). Ordinary routes within a site remain frontend work.
- For class placement or global Bean lookup questions, use the repository policy and [Class Placement Rule](../../../repo-docs/ai/class-placement-rule.md) or [Global Bean Lookup](../../../repo-docs/ai/global-bean-lookup.md), not a new scaffolding workflow.

## Finish

Report edition (when relevant), selected primary workflow, any connected handoff, and the next action. For routing/guidance changes, verify route contracts, generated adapters, command references, and links under the [Skill Verification Contract](../../../repo-docs/ai/skill-verification-contract.md). Stop routing once the specialist is clear.
