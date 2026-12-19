---
name: release
description: Run the cabloy release workflow. Use when the user asks to "release", "publish", "deploy", "bump version", "create release", "release patch", "release minor", or "release major". Handles version bump, Git-based changelog generation, npm publish, and GitHub release creation.
version: 1.0.0
---

# Cabloy Release

This command applies only when the active checkout is unambiguously Cabloy Basic and its root `package.json` exposes the public `cabloy` release scripts. First inspect the repository-root edition markers and the active root script surface:

- only `__CABLOY_BASIC__` present and the required `release*` scripts available → continue with this workflow;
- only `__CABLOY_START__` present → stop: do not use this public release workflow or `scripts/release.ts`; use an explicitly configured Cabloy Start release workflow instead;
- both markers or neither marker present → stop before choosing an edition-specific release path;
- required Basic release scripts absent → stop and ask for the active release workflow rather than inferring one.

The release script at `scripts/release.ts` performs 4 steps for the public `cabloy` package:

1. **Version bump** — Publishes changed subprojects, synchronizes the Vona lockfile, and bumps and tags the root version
2. **Changelog** — Writes commit subjects between the Cabloy release tags to `CHANGELOG.md` and preserves an existing entry for that version
3. **npm publish** — Publishes the package to npm registry
4. **GitHub release** — Creates a GitHub release with changelog notes

## Commands

Only after the Basic preflight above succeeds, use the matching script that exists in the active root `package.json`:

| Command                  | Description                                 |
| ------------------------ | ------------------------------------------- |
| `pnpm release-patch`     | Full release with patch version bump        |
| `pnpm release-minor`     | Full release with minor version bump        |
| `pnpm release-major`     | Full release with major version bump        |
| `pnpm release`           | Full release with default patch bump        |
| `pnpm release:dry-run`   | Preview what would happen without executing |
| `pnpm release:changelog` | Only generate changelog (no version bump)   |
| `pnpm release:publish`   | Only publish to npm                         |
| `pnpm release:github`    | Only create GitHub release                  |

Do not infer equivalent commands in Cabloy Start when this table is absent from its package scripts.

## CLI Options

| Option             | Description                               |
| ------------------ | ----------------------------------------- |
| `--dry-run`        | Show what would happen without executing  |
| `--changelog-only` | Only generate changelog (no version bump) |
| `--publish-only`   | Only publish to npm                       |
| `--release-only`   | Only create GitHub release                |
| `--skip-changelog` | Skip changelog generation                 |
| `--skip-publish`   | Skip npm publish                          |
| `--skip-release`   | Skip GitHub release                       |

## Execution

Run the appropriate command based on the user's request. Default to `pnpm release-patch` if no specific bump type is mentioned.

Before running, check if the working tree is clean (the script will also check). If there are uncommitted changes, ask the user to commit or stash first.

If a step fails partway through, the remaining steps can be run individually using the `--changelog-only`, `--publish-only`, or `--release-only` flags.

### Publication Completion

- Treat a successful `npm publish` exit as publication acceptance, then finish the remaining requested release steps.
- npm registry metadata, tarballs, and dist-tags may take several minutes to become visible. Do not add post-publication polling, `npm view` checks, tarball availability checks, or waits for `latest` to advance.
- Do not mark the release incomplete or keep a verification task open solely because registry visibility is delayed. Do not republish because an immediate registry query returns `404` or an older dist-tag.
- Investigate publication errors when the publish command fails. Verify installation availability separately only when the user explicitly requests it.
- Report successful publication without claiming separately verified installation availability; mention propagation delay briefly only when relevant.

### Environment Requirements

- npm registry authentication with permission to publish the packages
- `gh` CLI — Required for GitHub release, must be authenticated
