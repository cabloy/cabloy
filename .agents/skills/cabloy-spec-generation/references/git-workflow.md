# Git workflow for specifications and WBS execution

## Inspect the worktree

From the Cabloy project root, run `git rev-parse --is-inside-work-tree`, `git rev-parse --show-toplevel`, `git status --porcelain=v1 --untracked-files=all` and `git rev-parse --verify HEAD` as applicable. Record the revision or unborn branch and distinguish staged, unstaged and untracked paths. Capture the relevant diff or file digests before changing the approved paths. Preserve unrelated edits and index entries. Never clean, stash, reset, switch branches or discard changes.

Reuse an enclosing Git repository or linked checkout. Resolve paths from the active Cabloy root. Initialize Git only when its absence is confirmed, including a check for enclosing Git metadata and Git environment overrides. Treat missing Git, permission errors, broken metadata, bare repositories and unexpected discovery failures as Git setup issues. Check for active Git operations and unmerged paths before staging.

## Resolve the generation Git decision

For specification generation, use this decision at the pre-write confirmation gate. Discovery and preview never mutate Git. The shared baseline and scoped commit procedures below also serve bounded WBS execution; its own approval and Git prerequisites still apply.

| Observed state                                                                                                                              | Required action                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Existing worktree with HEAD, including an enclosing repository or linked checkout                                                           | Reuse it; include the scoped specification commit in generation approval. Never initialize a nested repository.                                                                                                                                    |
| Existing unborn branch                                                                                                                      | Do not run `git init` again. If eligible pre-existing content exists, recommend a reviewed initial baseline and explicitly confirm it together with the later spec commit. If none exists, the first approved scoped commit may establish history. |
| Confirmed absence of a repository                                                                                                           | Recommend local initialization at the Cabloy root, a reviewed baseline if eligible content exists, and a separate checked-spec commit. Ask explicitly whether to approve this plan or generate specs without Git setup/commits.                    |
| Missing Git executable, permission failure, broken metadata, bare repository, unresolved Git override or other unexpected discovery failure | Report the specific setup issue; do not classify this as confirmed absence or attempt initialization to fix it. Resolve it or agree to proceed with attributable document edits only.                                                              |

Use an existing explicit decision for the same scope; do not ask again if the user has approved or declined the operations. Distinguish approval to initialize from approval to commit pre-existing files or specs. Ask for any missing Git decision in the same generation confirmation, not a separate planning WBS. Silence or a generic spec-writing approval does not decide Git setup. Do not start generating while that decision is outstanding. An explicit decline permits approved spec generation and applicable planning checks without Git operations; report that no revision/commit was created (or that the unborn branch remains unborn). Do not treat that decision as a blanket waiver of later WBS prerequisites.

The recommended choice with eligible existing files produces two local commits: a reviewed pre-specification baseline and, after the approved records and applicable checks, a scoped specification commit. It has no remote, push, branch-switching, or package/database initialization requirement. If initialization or commit fails after approval, preserve completed work and report the exact failure; do not silently skip the approved operation or claim a baseline exists.

## Prepare an approved baseline

When the caller's approval includes Git setup, use `git init` at the Cabloy root only for a project outside any Git repository. An existing unborn branch needs only the baseline commit. Review ignore rules and inventory nonignored paths by name before staging. The project environment convention is that `vona/env/` and `zova/env/` non-local `.env*` files are versioned public baselines, while every `.env*.local` file contains local overrides or sensitive values and must remain ignored and untracked. Run `npm run env:check` before staging and stop on any missing baseline, tracked local file, or local file that is not ignored. Exclude credentials outside the approved environment convention, secrets, dependency trees, build outputs, runtime data, caches and local settings even if unignored. Never read environment file contents. Stage explicit reviewed files. Resolve unknown paths, preexisting staged work on an unborn branch and missing author identity before committing. Leave Git identity configuration to the user.

Use the English message `chore(repo): initialize repository baseline` for the reviewed pre-existing project files. Record its SHA before edits. If there is no eligible existing content, skip the empty baseline and let the first approved scoped commit establish history. No Git remote is required. The baseline review must preserve the versioned environment files; they are part of the reproducible project baseline, not disposable local state.

## Commit the reviewed change

Review the full delta against the initial worktree snapshot, including new files and both sides of renames. Pause the affected write or commit on overlapping edits, unexplained changes or unexpected HEAD movement until attribution is clear. Resolve unsafe hooks before committing. Exclude unrelated staged and unstaged changes. Use an explicit list of literal file paths for Git operations and an English commit message. The following example uses two reviewed paths.

```bash
git --literal-pathspecs diff --check -- "$first_file" "$second_file"
git --literal-pathspecs add -- "$first_file" "$second_file"
git --literal-pathspecs diff --cached --check -- "$first_file" "$second_file"
git --literal-pathspecs diff --cached -- "$first_file" "$second_file"
git --literal-pathspecs commit --only -m "$english_message" -- "$first_file" "$second_file"
git show --format=fuller --stat HEAD
git status --porcelain=v1 --untracked-files=all
```

`--only` commits the working copies at the named paths. Confirm that they match the reviewed index before committing. Verify the resulting SHA, parent, changed paths and contents. Check that unrelated staged changes remain and that any hook changes preserve the verification result. If a commit fails, inspect HEAD, the index and the worktree before retrying. Keep the edits and report the specific Git issue if it remains unresolved. Preserve configured hooks and successful commits. Skip empty commits. Never push from this workflow.
