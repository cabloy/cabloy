# Specification Drift and Repair

## Classify the problem

When execution reveals a planning inconsistency, distinguish:

- **Syntax-only**: formatting, canonical labels, stale derived views, or other mechanical repairs that cannot change requirements, contracts, scope, dependencies, traceability, acceptance procedures, or decisions.
- **Authority-changing**: any change to PRD/SRS/ADR/WBS/ATP meaning, task ownership, lifecycle stage, dependency, contract predecessor, site/role/persistence boundary, or proof obligation. The `4620791` repair class is authority-changing.

## Required workflow

1. Stop the affected dispatch; do not let a worker silently rewrite authority.
2. Produce a read-only diagnosis containing suite/revision, diagnostic code, file/line, affected IDs, repair class, impacted downstream branches, approval domain, and rerun commands. Use `spec:diagnose` when available; otherwise record the same fields in the handoff.
3. For authority-changing drift, return to `cabloy-spec-generation`, update authority first, obtain the applicable generation/design approval, and create a new scoped specification revision. Do not apply it from `cabloy-spec-execution-task` or a worker.
4. Re-run structural audit, semantic readiness, chart checks when inputs are complete, and human review before rebuilding the affected execution dossier.
5. Syntax-only repairs remain coordinator/manual work in this delivery. Use only an explicitly approved allowlist, show the diff, and automatically re-run all applicable checks if a future repair runner is introduced; never infer that syntax repair approves a design. `spec:diagnose` intentionally has no `--apply-syntax-only` mode.
6. Record repair ID, source revision, diagnostics resolved, approver, rerun results, and remaining limitations through the coordinator. Do not create implementation evidence for a planning repair.

## Branch quarantine

Quarantine only tasks whose authority, dependency, contract, or evidence assumptions are affected. Keep independent approved branches selectable after a fresh readiness check. Freeze the suite when the drift changes identity, ADR boundary, persistence/tenant/authorization authority, or a shared contract that all branches consume.

A repair is not execution approval, ATP evidence, implementation completion, or release approval.
