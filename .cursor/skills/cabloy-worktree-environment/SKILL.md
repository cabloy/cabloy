---
name: cabloy-worktree-environment
description: Use for /cabloy-worktree-environment, explicit requests for the named worktree-environment setup, or clear requests to preview or change the current Cabloy Basic or Cabloy Start primary checkout's local Vona/Zova development ports, even without naming the skill. For a generic request to change a service port, invoke only if prior context establishes that local development scope; otherwise ask which runtime the user means. Do not use it for production, containers, tests, E2E, or to bypass a busy shared resource. Linked-worktree isolation still requires explicit invocation or a request for the named setup. Preview first; write only after confirmation of the exact proposal.
---

# Cabloy Worktree Environment

Use the primary branch to move the existing local development runtime to a new port tuple without changing its identity. A clear request to change the current project's local development ports can start a preview without a slash command. For a generic request to change a service port, proceed only if prior context already identifies the current checkout's local development runtime; otherwise ask which runtime the user means before previewing. Do not infer local development solely because the request was made in this repository.

Use the linked branch only after explicit invocation or a request for the named setup. If checkout validation finds a linked worktree after a natural-language port request, do not turn it into linked setup or propose a new `APP_NAME`; explain the scope and stop. Neither branch is for production, container ports, bypassing a busy shared resource, starting a second runtime in the same checkout, or configuring isolated `npm run test` or `npm run test:e2e` runs.

## Step 1: Validate the current checkout and edition

Before proposing values or writing files:

1. Resolve the current absolute Git top-level directory.
2. Run `git worktree list --porcelain -z` and parse its NUL-delimited records without shell word splitting. Require the current root to be registered.
3. Compare absolute `git-dir` and `git-common-dir`. Equal paths identify the primary checkout (ordinal `0`), regardless of branch name. Otherwise, assign ordinals to linked worktrees in list order starting at `1`.
4. Detect exactly one edition marker at the resolved root: `__CABLOY_BASIC__` for Cabloy Basic or `__CABLOY_START__` for Cabloy Start.
5. Verify that `vona/env/`, `zova/env/`, and the required root scripts exist. Both editions use `npm run dev`, `npm run dev:zova:admin` or `npm run dev:zova:web`, and `npm run test:e2e` when separately needed. Verify whether the root `npm run init` script exists in either checkout; command availability is separate from whether this skill offers initialization as a follow-up. Only successful linked-worktree setup asks whether to run it, while primary-checkout setup stops without offering or running initialization.

Stop without edits if the root is unregistered, the edition is missing or ambiguous, or the required directories or scripts are unavailable. Work only in the validated checkout. Read [Parallel Worktree Environment](../../../repo-docs/fullstack/parallel-worktree-environment.md) as the canonical shared recipe.

## Step 2: Propose a port batch

The only permitted targets are `vona/env/.env.local` and `zova/env/.env.local` at the validated root. Do not ask for, read into model context, print, log, source, or expand any `.env*` contents. Only the primary-checkout helper below may read the two targets privately. Never change committed `.env` defaults or inspect, create, or change any flavor-, mode-, app-mode-, or runtime-specific `.env.*.local` file. Do not inspect sibling configuration, process environment, listener tables, process command lines, or external services.

Propose the complete tuple without asking the user to select processes or the Admin/Web flavor. Use batch `0` for the first proposal. The fixed baselines in Vona, Zova dev, and Zova HMR order are `7102`, `9000`, and `24679`.

### Primary checkout: change local development ports only

From the validated root, run the canonical helper using the repository's Node version. Existing non-empty targets are allowed; do not inspect their contents or substitute shell parsing or direct edits for the helper. If the helper is missing, stop without editing.

```bash
node repo-agent-governance/tools/worktree-environment/local-ports.mjs preview
```

If the user explicitly supplied all three current numbers, pass them in Vona, Zova dev, and Zova HMR order as `preview --current <vona> <zova-dev> <zova-hmr>`. Each starting port comes from the existing local literal if present, then from the supplied number or fixed default for that missing key. Show the starting values with the helper's source labels (`local-literal`, `user-supplied`, or `default`), not as detected effective runtime ports. The first proposal adds `1` to each starting value. If the user says a fallback is wrong, request only the three numbers, never file content, and generate a fresh preview.

When the user asks to **try another batch**, run `node repo-agent-governance/tools/worktree-environment/local-ports.mjs next <token>` using the latest helper token. This adds exactly `+1` to all three proposed ports. Keep the new token for the confirmation step; do not display it or ask the user to copy it. `preview` and `next` do not write the targets.

If the helper returns a non-empty `overlap`, explain which ports match a registered linked worktree's default candidate tuple. Offer the next batch, without asking for confirmation of the overlapping one or automatically skipping batches. This is not a live collision check or reservation.

Leave `APP_NAME` unchanged in both applications. Do not infer it from the directory or include it in the preview. Port changes do not isolate development data or Redis namespaces.

### Linked worktree: configure isolated local development

Check both targets before proposing: run an independent `git check-ignore -v -- "$target"` for each from the validated root. Require success with a matching ignore rule, not a negation. Use only filesystem metadata: require each target to be absent or an empty regular file, not a symlink, with its parent resolving to the expected path. If either target is non-empty, stop without reading or changing either file. This also applies to non-empty files previously generated by the skill.

Each proposed port is its fixed baseline `+ linked ordinal + batch`. Do not accept user-substituted baselines. When the user asks to **try another batch**, increment the batch by one without writing. Set `APP_NAME` in both files to the basename of the validated worktree root. If it cannot be used unchanged as an application name, stop and ask the user to rename or recreate the linked worktree.

A unique `APP_NAME` separates ordinary framework-managed development database names and Redis key prefixes. It does not isolate explicitly named databases, unprefixed Redis keys, mail, payment, webhooks, object storage, or other external services. These require separate design.

### Shared batch and file rules

All listener ports must be distinct integers from `1` through `65535`. Stop if a batch is out of range rather than wrap or silently substitute another number. For each batch, derive `API_BASE_URL` as `http://localhost:<proposed SERVER_LISTEN_PORT>`. An earlier confirmation does not apply to a different tuple.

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

1. Use a successful, non-overlapping helper proposal in the primary checkout. In a linked worktree, verify the root, edition, ordinal, port tuple, and both targets as in Steps 1–2.
2. Report the validated root, edition, ordinal, batch, and exact port tuple and API URL. Use `Development port change: Vona development + Zova development` for the primary checkout and say that `APP_NAME` will not change. Use `Environment isolation: Vona development + Zova development` for a linked worktree and show its generated `APP_NAME`.
3. Preview only the assignments to be written, separately for each target. In a primary checkout these are a patch preview, not a replacement of the files. Ask for explicit affirmative confirmation of that exact proposal. Do not treat silence, skill invocation, or a request for another batch as confirmation.

## Step 4: Apply only the confirmed proposal

### Primary checkout

After confirmation, apply the exact displayed ports with the latest token from that proposal:

```bash
node repo-agent-governance/tools/worktree-environment/local-ports.mjs apply <token> <confirmed-vona> <confirmed-zova-dev> <confirmed-zova-hmr>
```

The helper rechecks checkout and worktree membership, both ignore rules and target snapshots, the exact tuple, and overlap. It updates only the four previewed values (appending missing assignments), preserves unrelated content and `APP_NAME`, and verifies the writes privately. Do not read the files to verify independently.

For `proposal-unavailable`, `checkout-changed`, or `target-changed` during `next` or `apply`, discard the old proposal. Revalidate and generate a fresh preview if safe, then obtain fresh confirmation before any write. Never carry the old confirmation forward. For other failures, stop and explain the diagnostic code and, when provided, the fixed target and managed key. Do not ask for secret-bearing context or fall back to direct edits. Ambiguous syntax, duplicate or nonliteral ports, and an existing API URL other than literal `http://localhost:<port>` require separate handling. If the helper reports `rollback-incomplete` or an unspecified failure during apply, do not claim that neither file changed.

### Linked worktree

Immediately before writing, repeat the checks in Steps 1–3, including independent ignore checks and metadata-only checks of both target states. If any prerequisite fails or the proposal no longer matches, stop without editing. Snapshot only each target's existence and empty-file state.

Write the exact previewed Vona assignments, then the exact previewed Zova assignments. If either write fails, restore each changed target to its prior state: remove a target created by this write or restore an originally empty target to empty. Report the path and operation stage, not environment-file contents.

## Step 5: Verify and report

In the primary checkout, use the helper's success result. In a linked worktree, verify only newly written assignments: the generated `APP_NAME` matches in both files, the API URL uses the generated Vona port, and the listener ports are distinct. Check that the target paths and edition commands remain valid. End with `git status --short`, not `git diff`.

Report the files changed, the generated non-secret tuple, and what remains shared. If higher-priority configuration overrides the local tuple, the actual runtime may use different values; do not inspect those layers or claim successful port binding. Do not start or stop services or run tests as an automatic follow-up.

For the primary checkout, stop here; do not offer or run initialization. Only after successful linked-worktree setup, ask exactly:

> The local environment overrides are configured. Do you want to run `npm run init` now?

Do not run it without a separate affirmative answer. Explain that it installs dependencies and runs generation/build-related work; it does not allocate an environment. In a linked worktree it preserves the tracked base `APP_NAME` defaults; the generated broad overrides supply the worktree identity.
