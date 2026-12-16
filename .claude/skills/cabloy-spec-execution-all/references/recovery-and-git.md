# Git and recovery

Use the [shared Git workflow](../../cabloy-spec-generation/references/git-workflow.md) for discovery, approved baseline preparation and scoped commits. Prepare the baseline before WBS edits and refresh the worktree snapshot before each worker. Resolve any Git issue that prevents a reliable baseline or attribution before dispatching affected work.

## Automatic local commits

Only the coordinator commits. Include the WBS implementation, tests, retained proof, progress and regenerated charts in one commit when acceptance is immediate. If required proof arrives later, commit the accepted implementation as `feat(demo): implement WBS-DEMO-20-01` at `implementation-complete` and later commit verified evidence as `test(demo): verify WBS-DEMO-20-01`. Use `docs` for planning closure. Keep messages in English with the real suite and ID. For interrupted work, checkpoint only attributable, safe partial changes as `chore(demo): checkpoint WBS-DEMO-20-01` under the approved checkpoint policy. Preserve the current status when checkpointing.

If a commit fails, pause dispatch and follow the shared recovery procedure. Never push.

## Resume

Persist the approved ID list, operation limits, approval reference, original base, current task, outstanding proof, holds and restart action in a compact batch note in `progress.md` alongside normal task updates. Keep the WBS register authoritative for status. Identify proof by pre-commit revision and scoped change digest including new source. Report the resulting SHA in the handoff and recover it from Git history by ID and contents. Avoid self-referential commit hashes.

On resume reconcile real user authorization with the note, current authority, Git history, index, working changes and evidence. A note cannot grant permission. Ask only for missing authorization or materially changed scope. Reconcile interrupted writes or missing commits before dispatch, including a changed progress row with no matching commit. Resume from the first unproven operation without blindly repeating migrations or external effects. If approval cannot be established, present the recovered scope for confirmation.
