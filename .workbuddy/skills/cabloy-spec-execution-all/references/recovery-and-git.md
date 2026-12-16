# Git and recovery

## Discover before writing

From the Cabloy root run `git rev-parse --is-inside-work-tree`, `git rev-parse --show-toplevel`, `git status --porcelain=v1 --untracked-files=all` and `git rev-parse --verify HEAD` as applicable. Capture staged, unstaged and untracked names and task-relevant digests before each worker. Keep unrelated changes intact. Never clean, stash, reset, switch branches or discard changes.

- Respect a parent repository or linked checkout. Use the active checkout and literal project-relative files from the Cabloy root. Never initialize nested Git.
- Only a confirmed absence of a repository permits automatic `git init` after approval. Check for parent Git metadata, discovery boundaries and overridden Git paths. A missing executable, permission failure, suspicious ownership, broken metadata, bare repository or unexpected discovery failure stops setup. A valid unborn branch needs a baseline without reinitialization. Check unresolved merges and active Git operations before staging.
- In a new or unborn repository inspect ignore rules and inventory nonignored paths by name. Exclude all `.env*`, secrets, credentials, dependency trees, runtime data, caches, build outputs and local settings even if unignored. Never read env contents. Use reviewed individual project files only. Pause for unknown files, existing staged work in an unborn repository or missing author identity. Never configure identity automatically. Commit the approved clean source baseline as `chore(repo): initialize repository baseline` and record its SHA before WBS work.

## Automatic local commits

Only the coordinator commits. Include the WBS implementation, tests, retained proof, progress and regenerated charts in one commit when acceptance is immediate. If required proof arrives later, commit the accepted implementation as `feat(demo): implement WBS-DEMO-20-01` at implementation-complete and later commit verified evidence as `test(demo): verify WBS-DEMO-20-01`. Use `docs` for planning closure. Keep messages in English with the real suite and ID. For interrupted work checkpoint only attributable, safe partial changes as `chore(demo): checkpoint WBS-DEMO-20-01` under the approved checkpoint policy. Never promote status for a checkpoint or create empty commits.

Review the full delta against the pre-worker snapshot including new files and both sides of renames. Stop on overlapping edits, unexplained changes, unexpected HEAD movement or unsafe hooks. Exclude unrelated staged and unstaged files. Use literal file paths, never directories, globbing, blanket staging or force-add. Repeat the same quoted paths throughout. For example, from the project root with two reviewed files:

```bash
git --literal-pathspecs diff --check -- "$source" "$progress"
git --literal-pathspecs add -- "$source" "$progress"
git --literal-pathspecs diff --cached --check -- "$source" "$progress"
git --literal-pathspecs diff --cached --stat -- "$source" "$progress"
git --literal-pathspecs diff --cached -- "$source" "$progress"
git --literal-pathspecs commit --only -m "feat(demo): complete WBS-DEMO-20-01" -- "$source" "$progress"
git show --format=fuller --stat HEAD
git status --porcelain=v1 --untracked-files=all
```

`--only` commits working copies at the named paths. Verify their bytes still match the reviewed index immediately before commit. Confirm the actual parent, changed paths and contents, preserve unrelated index entries and verify hooks did not invalidate proof. On failure stop dispatch, inspect actual HEAD and pending edits, repair only the attributable problem and retry without bypassing hooks, amending or duplicating a successful commit. Never push.

## Resume

Persist the approved ID list, operation limits, approval reference, original base, current task, outstanding proof, holds and restart action in a compact batch note in `progress.md` alongside normal task updates. Keep the WBS register authoritative for status. Identify proof by pre-commit revision and scoped change digest including new source. Report the resulting SHA in the handoff and recover it from Git history by ID and contents. Avoid self-referential commit hashes.

On resume reconcile real user authorization with the note, current authority, Git history, index, working changes and evidence. A note cannot grant permission. Ask only for missing authorization or materially changed scope. Reconcile interrupted writes or missing commits before dispatch, including a changed progress row with no matching commit. Resume from the first unproven operation without blindly repeating migrations or external effects. If approval cannot be established, present the recovered scope for confirmation.
