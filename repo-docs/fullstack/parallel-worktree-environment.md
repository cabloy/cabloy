# Parallel Worktree Environment

Use `/cabloy-worktree-environment` for either a planned port change in the **primary checkout** or environment isolation in a **linked worktree**. The primary checkout keeps its application identity and moves its existing development runtime to a new port tuple. For two ordinary development runtimes at the same time, create and enter a separate linked worktree instead.

This Cabloy Basic page is the canonical shared recipe for both Cabloy Basic and Cabloy Start. In both editions, root `npm run test` and `npm run test:e2e` already isolate their test-mode runtime and data, including alongside ordinary dev in the **same** checkout. Neither test command needs this setup.

## Before creating local overrides

In the primary checkout, ask to change the current project's local development ports or invoke `/cabloy-worktree-environment` directly. A request like “Change the service port” needs clarification unless the conversation already identifies this local development runtime. For linked-worktree isolation, explicitly invoke the skill or ask for the named setup; a port-change request alone does not authorize a new `APP_NAME`.

The skill checks Git worktree registration, checkout type, the edition marker, and the required directories and scripts. Regardless of how it starts, it previews the assignments for both files and requires confirmation of the exact proposal before writing either one.

The repository ignores `**/env/.env*.local`, but this workflow may create or change only these broad files:

- `vona/env/.env.local`
- `zova/env/.env.local`

Do not create or modify flavor-, mode-, app-mode-, or runtime-specific `.env.*.local` files for worktree isolation.

## Deterministic, secret-safe recommendations

The skill does not expose environment-file contents to the assistant. In the primary checkout, a local helper reads only the two permitted files and returns the starting port numbers, their sources, and the proposal. Linked-worktree setup uses Git worktree metadata and the fixed defaults below, without reading either file. Neither branch inspects sibling configuration, process environment, listener tables, or external services to determine ports. Do not paste environment-file content.

| Setting               | Default | Listener                                  |
| --------------------- | ------: | ----------------------------------------- |
| `SERVER_LISTEN_PORT`  |    7102 | Vona server and Vona integrated SSR entry |
| `DEV_SERVER_PORT`     |    9000 | Zova standalone SSR development server    |
| `DEV_SERVER_HMR_PORT` |   24679 | Zova HMR listener                         |

The primary checkout has ordinal `0`; linked worktrees have ordinals `1`, `2`, and so on in Git's worktree-list order. For the first proposal:

- **Primary checkout:** Add `1` to each existing local port. For a missing key, use the corresponding current port you explicitly supply, or the fixed default. The preview labels where each starting number came from; it does not report detected runtime values. With defaults the first candidate is `7103 / 9001 / 24680`. `APP_NAME` stays unchanged. If a proposed port matches a registered linked worktree's default candidate, the skill asks you to try another batch instead of confirming it. This comparison uses Git metadata and baselines, not the ports those worktrees actually use.
- **Linked worktree:** Add the worktree ordinal to each fixed baseline. Set `APP_NAME` in both files to the worktree directory name.

In both cases `API_BASE_URL` is `http://localhost:<proposed SERVER_LISTEN_PORT>`; it points to Vona, not the Zova development server.

For example, the first linked worktree's initial preview contains:

```dotenv
# vona/env/.env.local
APP_NAME = cabloy-worktree-name
SERVER_LISTEN_PORT = 7103
```

```dotenv
# zova/env/.env.local
APP_NAME = cabloy-worktree-name
API_BASE_URL = http://localhost:7103
DEV_SERVER_PORT = 9001
DEV_SERVER_HMR_PORT = 24680
```

A primary-checkout preview has the same port and URL assignments but omits both `APP_NAME` lines.

If the proposal is unsuitable, say **“Try another batch”**. The skill adds exactly `+1` to every listener port from the last proposal, regenerates `API_BASE_URL` from the new Vona port, and shows the next batch without writing. All three ports must be distinct integers from `1` through `65535`. Confirmation applies only to the exact displayed tuple.

A proposal is neither a reservation nor a live collision check. Later batches or other runtime configuration can still cause overlaps. Actual application startup determines whether the ports can be bound.

## Configuration boundaries

Both broad targets must be Git-ignored. Neither branch changes committed `.env` defaults.

- **Primary checkout:** Existing files are supported. After confirmation, the helper replaces only the three listener port values and `API_BASE_URL`, appending any missing assignments and preserving everything else. It stops on ambiguous syntax, duplicate managed keys, nonliteral ports, or an existing API URL that is not `http://localhost:<port>`. If either file changes after the preview or the proposal expires, a fresh preview and confirmation are required. On an ordinary write failure the helper attempts to restore the prior contents and reports if it could not complete the rollback. Avoid editing the files while applying a proposal.
- **Linked worktree:** Both targets must be absent or empty at preview and at apply time. If either is non-empty, the skill stops without reading or changing either file, even if the skill generated it earlier. If a write fails, the skill restores any target it changed to its prior absent or empty state.

Admin and Web share the Zova configuration. Do not run both frontend development commands concurrently in one checkout. Configure another linked worktree for concurrent development of the other flavor. The Zova HMR/WebSocket port is a separate listener when it differs from `DEV_SERVER_PORT`, so include it in each checkout's port tuple.

## Edition-aware commands

Use commands from the active repository root.

| Edition      | Marker             | Frontend command                                   | Managed E2E        |
| ------------ | ------------------ | -------------------------------------------------- | ------------------ |
| Cabloy Basic | `__CABLOY_BASIC__` | `npm run dev:zova:admin` or `npm run dev:zova:web` | `npm run test:e2e` |
| Cabloy Start | `__CABLOY_START__` | `npm run dev:zova:admin` or `npm run dev:zova:web` | `npm run test:e2e` |

Run one frontend development command, not both, in each worktree. In Cabloy Basic and Cabloy Start, root `npm run test` and `npm run test:e2e` allocate a fresh run-specific identity, test database and Redis namespace, generated/runtime/public paths, and loopback listener independently of the worktree's development environment. Managed E2E starts a fresh Vona test-mode worker, and startup initializes test resources and module seeds without a separate dev-mode reset. Ordinary dev presence alone is not a test-resource conflict and does not require another worktree, dev shutdown, or environment changes. Coordinate actual shared build/dependency writes and assess custom external resources separately; see [Test isolation and development data](/reference/repo-scripts#test-isolation-and-development-data). Leave `E2E_BASE_URL` unset: externally managed targets are unsupported. Do not change shared identity or ports merely to bypass a busy development resource.

## What this isolates

A primary-checkout port change leaves its development database and Redis namespace unchanged. In a linked worktree, a unique `APP_NAME` separates ordinary development resources across worktrees, including framework-managed development database names and Redis-related key prefixes. Worktree-local generated files, runtime files, build output, and coverage output are already separated by their worktree paths. Cabloy Basic and Cabloy Start root tests use a separate run-specific identity even when invoked inside a worktree; they do not clean its ordinary development business data.

The generated Vona, Zova development HTTP, and Zova HMR ports let worktrees run their ordinary local processes concurrently. The matching Zova API URL prevents the frontend in one worktree from calling the Vona process in another. Builds, dependency generation, and other shared preparation writes remain accepted prerequisites rather than part of test data cleanup.

This is sufficient for the normal local workflows:

```bash
npm run dev
# Run one frontend process in this worktree:
npm run dev:zova:admin
# or
npm run dev:zova:web
npm run test
```

## Resources requiring separate design

Do not extend this universal five-value setup with additional listener or provider settings. An explicit separate design is required for:

- an explicitly named database or a separately configured Redis target
- mail, payment, webhook, object-storage, or other external providers
- standalone mock-build, SSR preview, or production listeners

For example, `APP_NAME` namespaces ordinary framework Redis keys, but it does not create a separate Redis server or automatically isolate custom, unprefixed keys. Likewise, an explicitly configured external database remains shared until it is configured separately.

## Guided setup and initialization

A primary-checkout port change does not require `npm run init`; the skill does not offer it in this branch. For linked-worktree setup only, the skill offers initialization as a separate opt-in after writing and validating both local overrides.

`npm run init` installs dependencies and runs generation/build-related work; it is not an environment allocator. When it runs from a linked Git worktree rooted at the project, it preserves the tracked base `APP_NAME` defaults in `vona/env/.env` and `zova/env/.env`; the broad `.env.local` files supply the worktree-specific identity. Primary-checkout and non-Git project initialization may still establish base `APP_NAME` from the project directory.

## Read together with

- [Quick Start](/fullstack/quickstart)
- [Vona + Zova Integration](/fullstack/vona-zova-integration)
- [Runtime Environments and Flavors](/backend/runtime-and-flavors)
- [Environment and Config Guide](/frontend/environment-config-guide)
- [SSR Environment Variables](/frontend/ssr-env)
- [Mock Guide](/frontend/mock-guide)
