# Git workflow for specifications and WBS execution

## Inspect the worktree

From the Cabloy project root, run `git rev-parse --is-inside-work-tree`, `git rev-parse --show-toplevel`, `git status --porcelain=v1 --untracked-files=all` and `git rev-parse --verify HEAD` as applicable. Record the revision or unborn branch and distinguish staged, unstaged and untracked paths. Capture the relevant diff or file digests before changing the approved paths. Preserve unrelated edits and index entries. Never clean, stash, reset, switch branches or discard changes.

Reuse an enclosing Git repository or linked checkout. Resolve paths from the active Cabloy root. Initialize Git only when its absence is confirmed, including a check for enclosing Git metadata and Git environment overrides. Treat missing Git, permission errors, broken metadata, bare repositories and unexpected discovery failures as Git setup issues. Check for active Git operations and unmerged paths before staging.

## Prepare an approved baseline

When the caller's approval includes Git setup, use `git init` at the Cabloy root only for a project outside any Git repository. An existing unborn branch needs only the baseline commit. Review ignore rules and inventory nonignored paths by name before staging. Exclude all `.env*`, credentials, secrets, dependency trees, build outputs, runtime data, caches and local settings even if unignored. Never read environment file contents. Stage explicit reviewed files. Resolve unknown paths, preexisting staged work on an unborn branch and missing author identity before committing. Leave Git identity configuration to the user.

Use the English message `chore(repo): initialize repository baseline` for the reviewed pre-existing project files. Record its SHA before edits. If there is no eligible existing content, skip the empty baseline and let the first approved scoped commit establish history. No Git remote is required.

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
