# Agent Governance

Cabloy keeps shared AI-development guidance in one authored repository surface while providing adapters for the coding agents used in this repository.

## Canonical source and generated adapters

`repo-agent-governance/` is the canonical source for portable repository rules, root workflow skill bundles, bundled references, deterministic tools, and adapter metadata.

Do not hand-edit generated adapter output. Regenerate it instead:

```bash
npm run agent:governance:render
npm run agent:governance:check
```

The committed repository adapter outputs are:

| Agent surface | Generated repository assets                              |
| ------------- | -------------------------------------------------------- |
| Claude Code   | `CLAUDE.md`, `.claude/skills/`, `.claude/commands/`      |
| Codex         | `AGENTS.md`, `.agents/skills/`                           |
| Cursor        | `.cursor/rules/cabloy-governance.mdc`, `.cursor/skills/` |
| WorkBuddy     | Shared `AGENTS.md`, `.workbuddy/skills/`                 |

All adapters use the canonical rule and skill sources. The WorkBuddy adapter shares the root `AGENTS.md` instead of generating a separate rules file. For automatic skill discovery in WorkBuddy desktop, open the repository root as the working directory for a new task. Cabloy generates the project skills under `.workbuddy/skills/`; the rest of `.workbuddy/`, including local memory, is outside governance ownership.

Repository checks verify the generated files, not client behavior. Confirm rule loading, skill invocation, and relative reference loading in the active client version before relying on them.

### Package migration bridge

The transition package deliberately excludes generated root adapters because the immediately preceding upgrader overwrites those paths before it starts the incoming initializer. This prevents that legacy path from silently replacing customized adapters. The package still includes canonical governance and `scripts/init.ts`; `npm run init` performs ownership-aware adoption for both a staged upgrade and a fresh project. A source checkout retains its committed generated adapters. This bridge is package-transition behavior, not a claim that agents generate instructions at startup.

## Capability boundary

Rules, procedural skills, references, eval fixtures, contract-loop analysis, and ordinary deterministic repository tools are portable.

Hooks, tool permissions, local settings, credentials, MCP registration, slash-command discovery, confirmation UI, and automatic command execution are not portable contracts.

WorkBuddy receives only the shared rules and skills. Cabloy does not generate WorkBuddy hooks, commands, or settings; use the [manual contract-loop checker](#contract-loop-tooling) when needed.

No adapter output owns `settings.local.json`, `CLAUDE.local.md`, worktree state, scheduled-task state, credentials, or arbitrary user-owned agent files.

## Maintain and verify governance assets

Use these commands during repository maintenance:

```bash
npm run agent:governance:render
npm run agent:governance:check
npm run test:agent-governance
npm run agent:governance:pack-check
```

`agent:governance:check` is read-only and fails when a committed adapter output or `managed-assets.json` is stale. `agent:governance:pack-check` verifies that the transition npm package includes canonical governance sources but excludes generated root adapters and local state.

For an existing project whose adapter files predate governance ownership, inspect adoption first:

```bash
npm run agent:governance:adopt
npm run agent:governance:adopt -- --apply
```

Adoption creates missing assets and records byte-identical assets. It preserves differing legacy or locally changed managed files as conflicts. Only an explicit path-specific `--force <target>` can replace a conflict.

## Contract-loop tooling

Synchronize the affected contract when downstream implementation needs fresh artifacts or during final verification. The repository rules and `cabloy-contract-loop` skill select the existing generation, build, and dependency sync commands from the task changes and their consumers.

The portable advisory checker accepts a reviewed source path:

```bash
npm run contract:gate -- --file zova/src/suite/<suite>/modules/<module>/src/.metadata/index.ts --format json
```

Follow [Contract Loop Playbook](/fullstack/contract-loop-playbook) for the full forward, reverse, consumer-drift, and local-dependency-drift workflow. The checker provides a signal and command guidance; it is not proof that generation, build, or dependency refresh has completed.

## Placement rules

Keep the existing Cabloy knowledge boundary:

- `repo-docs/` explains durable workflows for people and agents.
- `repo-docs-internal/` records supporting maintainer rationale and ADRs.
- `repo-specs/<suite>/` remains authority for suite product, delivery, acceptance, and evidence records.
- `repo-agent-governance/` owns portable agent rules, root skill workflows, adapters, and deterministic governance tooling.
- platform directories are generated runtime/discovery adapters, not a second authored source.

For a broader placement decision, see [Docs, Skills, Rules, and CLI Mapping](/ai/docs-skills-rules-mapping).
