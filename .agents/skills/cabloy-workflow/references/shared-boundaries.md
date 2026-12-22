# Shared Skill Boundaries

## Edition detection

Check the repository root for the edition marker files:

- only `__CABLOY_BASIC__` present → this is Cabloy Basic
- only `__CABLOY_START__` present → this is Cabloy Start
- both markers present → treat the repository as ambiguous or invalid and stop before making edition-specific assumptions
- neither marker present → inspect the owning package scripts and nearby repository structure, then ask before making an edition-specific assumption

## Planning and routing handoff

If the user is still deciding a new business-domain boundary or suite/module naming, use the root `cabloy-domain-planning` skill before scaffolding.

If the task is really a broad cross-stack workflow, consider whether the root `cabloy-workflow` skill is the better primary router.

## Generated structure

Do not throw away the generated structure and rewrite it from scratch unless the generator clearly does not match the task.

## Tenant boundary reference

For tenancy and instance-boundary explanations, use the canonical [Multi-Instance and Instance Resolution](../../../../repo-docs/backend/multi-instance-and-instance-resolution.md) and [Model Guide](../../../../repo-docs/backend/model-guide.md). Keep the explanation scoped to the current skill's resource or aggregate behavior.
