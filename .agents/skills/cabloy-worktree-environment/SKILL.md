---
name: cabloy-worktree-environment
description: Use only when the user explicitly invokes /cabloy-worktree-environment or explicitly asks to perform the named Cabloy worktree-environment setup. It previews and, after confirmation, writes Vona and Zova local overrides for either a planned development port change in the primary checkout or standard environment isolation in a linked Cabloy Basic or Cabloy Start worktree. Do not invoke it for generic worktree, port, development, test, or E2E requests; use cabloy-workflow for read-only guidance instead.
---

# Cabloy Worktree Environment

Use the primary branch of this workflow to move the existing development runtime to a new port tuple without changing its identity. Use the linked branch to configure an already-created linked worktree for parallel development. Do not use either branch to bypass a busy shared resource, start a second runtime in the same checkout, or configure isolated `npm run test` or `npm run test:e2e` runs.

## Step 1: Validate the current checkout and edition

Before proposing values or writing files:

1. Resolve the current absolute Git top-level directory.
2. Run `git worktree list --porcelain -z` and parse its NUL-delimited records without shell word splitting. Require the current root to be registered.
3. Compare absolute `git-dir` and `git-common-dir`. Equal paths identify the primary checkout (ordinal `0`), regardless of branch name. Otherwise, assign ordinals to linked worktrees in list order starting at `1`.
4. Detect exactly one edition marker at the resolved root: `__CABLOY_BASIC__` for Cabloy Basic or `__CABLOY_START__` for Cabloy Start.
5. Verify that `vona/env/`, `zova/env/`, and the required root scripts exist. Both editions use `npm run dev`, `npm run dev:zova:admin` or `npm run dev:zova:web`, and `npm run test:e2e` when separately needed. Only the linked branch offers `npm run init`; verify that script there.

Stop without edits if the root is unregistered, the edition is missing or ambiguous, or the required directories or scripts are unavailable. Work only in the validated checkout. Read [Parallel Worktree Environment](../../../repo-docs/fullstack/parallel-worktree-environment.md) as the canonical shared recipe.

## Step 2: Propose a port batch without reading environment content

Use only Git worktree metadata, the fixed baselines below, and (in the primary checkout only) an optional complete set of three current port numbers explicitly supplied by the user. Never read, parse, source, expand, print, log, or expose `.env*` contents. Do not inspect sibling configuration, the process environment, listener tables, process command lines, or external services. The proposal is not a port check or reservation; the actual application bind remains authoritative.

| Setting               | Fixed baseline |
| --------------------- | -------------: |
| `SERVER_LISTEN_PORT`  |           7102 |
| `DEV_SERVER_PORT`     |           9000 |
| `DEV_SERVER_HMR_PORT` |          24679 |

Check both permitted targets as described in Step 3; proceed only if both are absent or empty. Then propose the complete tuple without asking the user to select processes or the Admin/Web flavor. Set `batch = 0` for the first proposal.

### Primary checkout: change local development ports only

Use the three user-supplied current listener ports if provided; otherwise use the fixed baselines and label them as defaults, not as detected effective ports. If the user says the current ports differ from the defaults but has not supplied them, ask only for the three port numbers by setting name, never for any file content. Validate that the supplied values are three distinct integers in `1` through `65535`. Each proposed port is its starting value `+ 1 + batch`.

Leave `APP_NAME` unchanged in both applications. Do not read it, derive it from the directory name, or include it in the previewed assignments. Port changes do not isolate development data or Redis namespaces.

Compare the proposed listener ports against the default candidate listener ports of all registered linked worktrees (`fixed baseline + linked ordinal`, batch `0`). If any port overlaps, identify the overlap as a default-candidate overlap, not a detected runtime collision. Ask the user to try another batch; do not solicit or accept write confirmation for the overlapping batch. Do not inspect what those worktrees actually use, or automatically skip batches.

### Linked worktree: configure isolated local development

Each proposed port is its fixed baseline `+ linked ordinal + batch`. Do not accept user-substituted baselines. Set `APP_NAME` in both files to the basename of the validated worktree root. If it cannot be used unchanged as an application name, stop and ask the user to rename or recreate the linked worktree.

A unique `APP_NAME` separates ordinary framework-managed development database names and Redis key prefixes. It does not isolate explicitly named databases, unprefixed Redis keys, mail, payment, webhooks, object storage, or other external services. These require separate design.

### Shared batch and file rules

All proposed listener ports must be distinct integers from `1` through `65535`. If advancing would take any port out of range, stop rather than wrap or silently substitute another number.

When the user asks to **try another batch**, advance `batch` by one from the last proposal, adding exactly `+1` to each proposed listener port. Keep the starting tuple and checkout branch unchanged and regenerate `API_BASE_URL` as `http://localhost:<proposed SERVER_LISTEN_PORT>`. Show the updated tuple; do not write. An earlier confirmation does not apply to a different tuple.

Preview both files, containing only the assignments below. Omit both `APP_NAME` lines in the primary checkout.

```dotenv
# vona/env/.env.local
APP_NAME = <linked-worktree-basename>
SERVER_LISTEN_PORT = <proposed Vona port>
```

```dotenv
# zova/env/.env.local
APP_NAME = <linked-worktree-basename>
API_BASE_URL = http://localhost:<proposed Vona port>
DEV_SERVER_PORT = <proposed Zova development port>
DEV_SERVER_HMR_PORT = <proposed Zova HMR port>
```

Admin and Web share this Zova configuration. Do not run both frontend development commands concurrently in one checkout; use another linked worktree for concurrent development of the other flavor.

## Step 3: Preview and confirm the write

The only permitted targets are `vona/env/.env.local` and `zova/env/.env.local` at the validated root. Never change committed `.env` defaults or inspect, create, or change any flavor-, mode-, app-mode-, or runtime-specific `.env.*.local` file.

For each target run an independent `git check-ignore -v -- "$target"` from the validated root. Require success with a matching ignore rule that ignores the target, not a negation. Use filesystem metadata only: require each target to be absent or an empty regular file, not a symlink, and require the parent directory to resolve to its expected path under the current root. If either target is non-empty, stop without reading or changing either file. Explain that an existing local file may contain secrets and the user must manage it outside this workflow. This also applies to non-empty files previously generated by the skill.

Before requesting confirmation:

1. Recheck the root, checkout type, edition, relevant worktree ordinals, listener range and uniqueness, and both permitted targets. For the primary checkout, recheck default-candidate overlap.
2. Report the validated root, edition, ordinal, batch, and exact port tuple and API URL. Use `Development port change: Vona development + Zova development` for the primary checkout and say that `APP_NAME` will not change. Use `Environment isolation: Vona development + Zova development` for a linked worktree and show its generated `APP_NAME`.
3. Preview only the assignments to be written, separately for each target. Ask for an explicit affirmative confirmation of that exact proposal. Do not treat silence, skill invocation, or a request for another batch as confirmation.

## Step 4: Apply only the confirmed proposal

Immediately before writing, repeat the checks in Step 3, including independent ignore checks and metadata-only checks of both target states. If any prerequisite fails or the proposal no longer matches, stop without editing. Snapshot only each target's existence and empty-file state.

Write the exact previewed Vona assignments, then the exact previewed Zova assignments. If either write fails, restore each changed target to its prior state: remove a target created by this write or restore an originally empty target to empty. Report the path and operation stage, not environment-file contents.

## Step 5: Verify and report

Verify only assignments generated by this invocation, without reading any pre-existing environment content. Confirm that `API_BASE_URL` uses the generated Vona port, all three listener ports are valid and distinct, and both paths and edition commands remain valid. In the primary checkout, verify that neither file was given an `APP_NAME` assignment; in a linked worktree, verify that the generated `APP_NAME` matches in both files. End with `git status --short`, not `git diff`.

Report the files changed, the generated non-secret tuple, and what remains shared. If higher-priority configuration overrides the local tuple, the actual runtime may use different values; do not inspect those layers or claim successful port binding. Do not start or stop services or run tests as an automatic follow-up.

For the primary checkout, stop here; do not offer or run initialization. Only after successful linked-worktree setup, ask exactly:

> The local environment overrides are configured. Do you want to run `npm run init` now?

Do not run it without a separate affirmative answer. Explain that it installs dependencies and runs generation/build-related work; it does not allocate an environment. In a linked worktree it preserves the tracked base `APP_NAME` defaults; the generated broad overrides supply the worktree identity.
