---
name: cabloy-spec-execution-all
description: Plan, run or resume continuous delivery of all remaining Cabloy WBS tasks, a phase, or a finite range in an existing suite. Delegate one task at a time to fresh subagents and create local Git commits under one approved batch. Use cabloy-spec-execution for a single increment.
---

# Continuous WBS delivery

Act as the coordinator in the active checkout. Use [the batch protocol](references/continuous-execution.md) and [Git and recovery](references/recovery-and-git.md) before the first write. This workflow requires a host that can launch fresh subagents in the same checkout. If unavailable, provide the read-only plan and report the missing capability. Never simulate delegation.

## Establish scope once

For development, integration and release, plan to verify locally. Identify any explicit user or project CI mandates and the specific tasks they govern in the dossier. Otherwise pass local acceptance to each worker, proceed without a Git remote and never wait for a CI run or job URL. Preserve required coverage and proof. Never push or trigger a remote workflow to obtain evidence.

Apply the database guidance in `cabloy-spec-execution` when preparing the batch dossier, dispatching tasks, and reporting blockers. Use the configured test environment for ordinary acceptance. Ask about an unresolved business rule in plain language. Include a database-specific question only when a documented requirement or verified compatibility difference calls for a material decision.

1. Resolve the Cabloy project root, root scripts, exactly one Basic or Start marker and requested suite. Resolve edition ambiguity before continuing. Inspect Git read-only. Follow `cabloy-spec-execution` discovery and read the suite authority, source, progress and retained evidence.
2. Run `npm run --silent spec:next -- <suite> --json` with the requested filters. Expand "all" to the current finite ID list, including waiting tasks. Present the batch dossier and obtain explicit approval once before Git setup, implementation, meaningful verification or record changes. Reuse an existing valid approval on resume. Stop here for preview requests.
3. With approval, prepare the Git baseline and run the applicable authority audit and chart check. Preserve separate evidence review. Never infer ADR acceptance, fileVersion decisions, permission to change requirements, run npm init scripts, reset databases, operate providers, deploy or push.

## Run until completion or exhaustion

1. Reconcile the approved IDs with fresh progress, evidence and Git state. Run the selector again restricted to that list. Pick the first candidate whose actual gates pass. Hold local blockers and keep looking across independent approved branches. Never expand scope to satisfy a missing predecessor.
2. Launch **one fresh subagent for one WBS**, using the task handoff in the batch protocol. Wait for it to finish before any other task or shared write. Keep the same worker for bounded repairs to that task only.
3. Check the actual diff, verification and redacted evidence. The coordinator alone updates shared evidence indexes, progress and applicable charts, then automatically makes the scoped local commit. Reconcile Git before looping. A commit or a scheduler result alone proves no ATP.
4. Stop on global failure, or when no safe candidate remains. Report per-ID status, commit SHA, evidence, failed or pending checks, exclusions, remaining decisions and resume action. Separate authority audit, chart freshness, acceptance and release. Claim completion only for the approved active set with current proof. Report deferred work separately and require actual release checks for release closure.
