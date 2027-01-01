---
name: cabloy-spec-generation
description: Use this skill to create or maintain Cabloy suite specifications under repo-specs, including PRD, SRS, PDP/WBS, acceptance planning, progress, and suite ADRs. It supports a complete new baseline, incremental maintenance, and explicitly lightweight planning. Route unresolved naming through cabloy-domain-planning and return here; hand approved bounded implementation to cabloy-spec-execution-task, not directly to broad scaffolding.
---

# Cabloy Repository Specs

Create or maintain repository-native planning authority. Planning is not source implementation, acceptance evidence, ADR acceptance, or execution authorization.

Read before substantial generation or revision:

- `references/repo-aware-discovery.md`: edition, source discovery, and observed versus new target semantics;
- `references/git-workflow.md`: shared Git discovery, baseline and scoped local commit procedure;
- `references/repo-specs-document-set.md`: authority and proportionate document architecture;
- `references/canonical-spec-input.md`: canonical declarations, parser compatibility, and the three quality gates;
- `references/traceability-and-status-rules.md`: stable IDs, evidence, and authority-first updates.
- `references/ssr-menu-contract.md`: navigation classification and the SRS/WBS/ATP Navigation Contract for SSR menu changes.
- `references/spec-language-contract.md`: suite language authority, prompt selection, localized human text, and canonical machine fields.

## 1. Discover the active repository

Inspect the root, working tree, edition markers, root `package.json`, existing `repo-specs/` indexes, relevant suite/module topology, and authored governance. Discover `npm run vona` / `npm run zova` command families when planning cites implementation commands.

- Exactly `__CABLOY_BASIC__`: use observed Basic scripts, UI, sites, flavors, and output paths.
- Exactly `__CABLOY_START__`: resolve those details from the active Start source; do not copy Basic examples.
- Both markers: stop; the checkout is invalid or ambiguous.
- Neither: inspect the owning package and nearby structure, then ask before edition-sensitive planning.

Cite inspected paths. Keep repository facts separate from user inputs, target design, and evidence. Inspect Git read-only using the shared procedure and classify its state. **No repository or unborn branch with eligible existing content is an explicit Git setup decision**, not just a discovery note: resolve it at the generation confirmation gate (section 6). Preview and discussion requests stay read-only. Never read or expose `.env*` contents to recommend worktree identity or ports.

Before generating or maintaining a suite, resolve its specification language through [the language contract](references/spec-language-contract.md), as a fail-closed pre-write gate. New suites require a `zh` or `en` choice from the explicit user prompt, user selection, or safe detection of the user's substantive natural-language request; ambiguous or conflicting language requires clarification. Existing suites inherit a valid README declaration unless the user explicitly requests a language migration; missing, duplicate, or unsupported declarations stop ordinary maintenance. Never let chart tooling, source excerpts, technical identifiers, or an English wrapper prompt silently choose the language for a new specification.

At the generation confirmation gate, report both the resolved language and its source (`explicit-prompt`, `user-choice`, `detected`, or `existing-readme`). The current skill defines this decision protocol; it does not claim a repository runtime prompt parser exists. If the language is unresolved, do not create a suite directory, placeholder README, temporary draft, patch, chart, or any suite record. Before the first write, re-check that the selected template and every affected record will use that language from its first persisted version. Do not write an English or bilingual skeleton and translate only headings later. For an explicit migration, bound the change to the README declaration, affected human-readable records, derived charts, and the applicable audit/freshness checks; preserve canonical machine fields and stable identifiers.

When writing a new document set, use the language-aware heading catalog in `references/repo-specs-document-set.md` for all core records. Lock the language-specific template before the first file write. Localize human-readable headings, links, prose, table labels, phase/task titles, ATP procedures, ADR explanations, and chart copy together from the first write; keep parser anchors and canonical machine fields in English so structural audits and chart parsing remain deterministic.

## 2. Choose one planning mode

| Mode                    | Scope and protection                                                                                                                                                      | Quality branch                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Complete new baseline   | New long-lived suite: six core Markdown records plus initial ADR; both charts after complete chart inputs exist.                                                          | Full `spec:check`, then chart generation/freshness, then human decision/status review.                                                                    |
| Incremental maintenance | Read the existing README/authority map; update affected upstream authority and downstream links only. Preserve IDs, accepted decisions, evidence, and unrelated statuses. | Full audit when the authority set is complete; report legacy gaps separately. Charts only with complete supported inputs.                                 |
| Lightweight planning    | Explicitly approved small demo, utility, or limited planning scope. Agree on selected records, omitted owners, limits, and no implied full-suite closure.                 | `spec:check --lightweight` for available owners/references/links; manually review the limited chain. No forced full set or charts with incomplete inputs. |

An existing directory is the normal incremental destination, not an automatic conflict. Ask about a conflict only for a genuine identity collision, parallel authority, or requested destructive replacement. Do not reset the directory or regenerate the whole baseline by default.

A growing business domain defaults to the complete baseline. Ask before choosing lightweight scope. Do not invent requirements to fill omitted documents.

## 3. Resolve identity without changing the workflow

For a new suite, resolve and confirm the formal provider, suite and initial module identities **before choosing the specification directory or writing the baseline**. A business label such as `library`, `book` or `loan` is not a CLI-ready identifier. Route unresolved names to `cabloy-domain-planning` with a **naming-only return to generation**; validate its returned mapping, including package names, source roots and specification path. Do not defer missing naming decisions to an implementation WBS or write a provisional suite directory. Naming confirmation does not authorize specification generation, ADR acceptance or source scaffolding.

Use the confirmed canonical suite short name as the directory: `repo-specs/<suite-short-name>/` (for example, `repo-specs/a-library/` with modules `library-book` and `library-loan`). See [the naming and identity contract](references/repo-specs-document-set.md#naming-and-identity-contract). For incremental maintenance only, reuse the established, attributable planning directory even if its legacy slug differs from the canonical identity; report the mismatch (the suite packer requires a matching specification root) and seek separate approval for any rename. Do not create a competing hierarchy. If adding a module to an existing suite, resolve only its new naming mapping before writing module-specific plans; do not reopen confirmed identities.

## 4. Resolve only missing site strategy

First inspect active shared-site composition owners, extension points, independent-site conventions, and framework constraints. A capability module or an Admin audience alone does not require an independent site.

For signed-in self-service journeys on an SSR site, check whether they belong in a personal center and, if so, whether to reuse the existing `mine` layout or propose a site-specific one. Keep this separate from the shared/independent site decision; see [personal-center discovery](references/repo-aware-discovery.md#personal-center-discovery).

- If both Web and Admin strategies are unresolved, evaluate them separately, recommend contextually, and present one single-select decision: shared/shared, independent/shared, shared/independent, independent/independent. Keep Other for custom/no-site/deferred choices.
- If only one audience is in scope or unresolved, ask only about that audience.
- If an established strategy already governs the requested change, preserve it; do not repeat the four-way question absent a material change.

Choosing strategy confirms only that input. It does not accept an ADR or approve implementation.

Classify every target as **observed existing**, **proposed new**, or **explicitly approved new** under the discovery reference. Shared integration requires an observed owner. A proposed independent tuple may be designed before its source exists: validate framework constraints and collisions, obtain explicit design approval, and retain its governing ADR as `Proposed` until separately accepted. An explicitly approved new tuple with an `Accepted` ADR can be created by a bounded execution task; source pre-existence is not a prerequisite.

Unknown or unchecked values stay `TODO(confirm)` with the exact missing design/source/conflict check. Block only dependent site/frontend implementation; keep backend, unrelated audiences, and runnable discovery tasks actionable.

## 5. Collect the remaining inputs

Ask only for missing inputs in a compact clarification pass:

- confirmed identity/output path from section 3, outcomes, personas, journeys, scope, exclusions, and acceptance;
- for Web business pages intended for anonymous visitors, record route-locale URL behavior by default. Use the [declaration-local locale policy fields](references/canonical-spec-input.md#anonymous-web-locale-url-policy): `Locale URL policy: locale-aware` with supported URL forms, default-locale URL handling and URL-to-language mapping, or `Locale URL policy: locale-neutral` with a substantive locale-neutral reason. Do not make CDN/cache enablement or cache-hit behavior a business acceptance criterion. A conditional phrase such as “if locale-aware URLs are retained”, an empty field, or a placeholder is not a resolved decision; keep the affected branch `TODO(confirm)` until its owner closes it;
- modules and reused persistence/identity owners; audience strategy and target classification;
- for each persisted business object, classify the surface (`standalone-resource`, `readonly-resource`, `aggregate-owned-detail`, `command-only`, or `internal-record`) and apply the MVP Resource defaults: retain `create`/`select`/`view`/`update`/`delete`; retain `group`/`aggregate` with `select`; retain `deleteBulk` with `delete`; retain generated `@Mcp.tool()` metadata unless explicitly disabled. Do not ask the user to confirm these defaults. Record only deviations that change the approved business scope, and propagate those explicit exceptions to SRS, WBS, and ATP;
- decompose Resource delivery into an explicit lifecycle chain: CLI `resource-crud` baseline first (including the generated generic Admin `presetResource` menu/page), then `resource-field` backend/schema extensions, then `contract-sync`/generated-consumer handoff, then only any custom `resource-consumer` frontend follow-up, and finally integration/verification. Any persisted field, relation, Resource renderer, or Resource-owned metadata change uses `Task kind: resource-field`, names `Resource owner: <WBS-ID>`, and depends on that owner. A fixture/seed task uses `Task kind: fixture-seed`, names the Resource owner, and depends on the completed Resource baseline; fixture setup must not silently become the initial Resource scaffold. If schema-first work is intentional, create a separate `schema-foundation` task and record why it precedes CRUD; never encode it as an unowned field task;
- record the authorization and MCP policy for each retained/custom Action: Basic and Start application RBAC policies allow `systemAdmin` by default, so ordinary business Resource/Admin/review Actions use `@Passport.rbac()`, fixed system-level operations may use `@Passport.systemAdmin()`, public projections use `@Passport.public()` only when approved, and owner projections use `selectMine`/`viewMine` with explicit server-side owner scope;
- for Admin-visible persisted business objects, record which conventional Resource actions are required and who owns them. Cross-user or lifecycle-history list/view requirements default to Resource coverage, including read-only records. For record-specific approval/rejection decisions, default to a Resource row action with a form/dialog and a dedicated authorized business Action using the same Resource owner. A separate review page/workbench is in scope only when the user or approved product requirement explicitly names it. When named, record its distinct scope and acceptance alongside the Resource in the SRS, WBS, and ATP. Approval/rejection requirements alone do not imply a workbench;
- tenant, server-authoritative identity/authorization, privacy, lifecycle, transactions, concurrency, idempotency, audit, integrations, and migration/version decisions where material;
- dependencies, release constraints, contract-loop checkpoints, test levels, fixture cleanup, proof/redaction, and optional records;
- durable decisions, ADR candidates, and unresolved gates.

Label recommendations as proposals. A request for comprehensiveness is not permission to invent security or business decisions.

Plan ordinary acceptance against the database selected by the project's applicable configuration. Define the required business outcome in plain language, such as preventing two people from borrowing the same copy at once. Leave the choice of transaction or concurrency mechanism to implementation when it can meet the approved outcome on the required database targets. Name a database-specific acceptance target only when an explicit user or project requirement or a verified compatibility difference makes it material. Ask for a decision only when an unresolved choice changes the business outcome or required coverage, and explain that impact in plain language.

### Planning convergence

For the next bounded increment, keep a finite blocker/exit checklist in the existing owning records, not a new planning hierarchy. Name each material unresolved decision, why it blocks this increment, its decision owner and closure condition; separate deferrable details and future increments. Batch related decisions into a compact review rather than mechanically splitting preparation, review and reconfirmation into separate rounds.

Before proposing more planning, identify the blocker or material uncertainty it addresses, the new fact or decision value expected, and the exit condition or resulting implementation handoff. If another pass merely restates accepted direction or leaves the same blockers without a justified new approach, report the stalled convergence and recommend a concrete decision, bounded feasibility check or scope disposition instead of another micro-plan. Do not impose a fixed round limit or weaken security requirements to force code.

Apply blockers only along actual dependencies, not to the whole suite by default. Surface one meaningful, independently verifiable implementation candidate on an unaffected branch when available; do not invent one or use empty scaffolding/document counts as progress. Prefer a thin connected slice of the approved business, framework, or tooling outcome over horizontal infrastructure milestones. A foundation-only increment must name an existing or approved-scope consumer and integration path, or a concrete invariant, defect, or material risk it addresses, with checks demonstrating that value; hypothetical reuse and isolated passing helper tests are insufficient justification. A planned consumer need not already exist in source. Such work must not be reported as completion of its parent feature. If none is ready, state the exact reason.

Stop refining when the selected increment's material contracts, dependencies, scope, safety constraints and verification plan are sufficient. Request only missing execution approval, or hand off within existing explicit approval whose scope and conditions remain valid. Reopen settled decisions only for a material change or newly observed risk. Generation/design approval alone still does not authorize implementation; runtime ATP proof and release approval remain later gates, not proof that must already exist for the new implementation to start.

## 6. Confirm generation scope

Before writing, present the edition/root, mode, identity/path, intended ownership, outcomes/scope, site strategy/target tuple classification, affected records, justified omissions/extensions, unresolved gates, initial status/evidence policy, and the resolved specification language plus its source. Include planned chart eligibility and README language. The same confirmation must contain separate approval fields: `Generation approval`, `ADR/design approval`, and `Execution approval`. For `ADR/design approval`, list each durable decision (identity, role/authority, persistence model, site tuple, locale policy, migration/version, security, or integration boundary) as `Accepted`, `Proposed`, or `TODO(confirm)` with the exact approving input.

Compare the proposed scope with the user's stated requirements: preserve each material role, operation, channel, and target environment in the PRD and carry it through the SRS, WBS, and ATP. An exact-ID audit cannot detect a requirement omitted at intake. Surface any proposed narrowing or deferral in the existing scope confirmation; do not assume it is approved.

Include the Git state and planned scoped specification commit in the same confirmation. If discovery confirms no Git repository (or an unborn branch with eligible existing content) and setup has not been decided, **ask explicitly before writing**: initialize Git if absent, commit a reviewed project baseline, then commit the checked specs (recommended); or generate specs without Git setup/commits. A generic approval to generate specs is not a Git decision. Batch this choice with the other generation inputs; do not defer it to the first WBS. If the user already approved or declined applicable Git operations, honor that decision without asking again. See [Git state and decision](references/git-workflow.md#resolve-the-generation-git-decision). If only edits are authorized after this decision, leave them on disk and report the Git operations separately.

Keep three approvals separate:

1. **Generation approval** authorizes the named planning edits and any local Git operations included in the approved scope.
2. **Design/ADR approval** explicitly approves a durable decision; record `Accepted` only for the decision actually accepted. A tuple design approval is not source-existence proof.
3. **Execution approval** belongs to a bounded WBS dossier in `cabloy-spec-execution-task`.

Do not treat silence, strategy selection, naming confirmation, or generation approval as another approval. Any durable decision without explicit approval remains `Proposed` in the ADR and must not be summarized as `Accepted` in README or progress. Drafts retain `Proposed` ADRs and controlling `TODO(confirm)` gates.

## 7. Write authority first

Before writing approved records, carry out the resolved Git decision: execute approved initialization/baseline preparation first and record the revision, or proceed without Git operations if declined. In an existing repository, reconcile the target paths with the working-tree snapshot. Resolve overlapping edits before writing affected files. Reconfirm the resolved `specLanguage`, its source, the selected language-aware template, and generation approval immediately before the first write. If any of these is unresolved, stop with zero specification writes. The first persisted version of every affected record must already use the selected language for human-readable content; do not create an English/default/bilingual skeleton, temporary draft, patch, chart, or delegated preliminary output for later translation. If a concrete Git setup failure only prevents initialization or a commit, finish the approved edits whose attribution is clear and report the specific failure and pending operation; this exception does not bypass an unanswered Git setup decision.

For an absent Git repository or an unborn branch, use the read-only `git:baseline:preflight` described in [Prepare an approved baseline](references/git-workflow.md#prepare-an-approved-baseline) to inventory candidates; it does not authorize staging. For a confirmed no-Git checkout, do not run the tracking-enforcing `npm run env:check` before an index exists. Use `node repo-agent-governance/tools/environment/check.mjs --allow-untracked` to check edition markers, environment roots, baseline-file presence, and provisional local ignore rules without reading environment contents. Review literal paths and ignore rules in Git before staging, then run the normal `npm run env:check` before the approved baseline commit. Never use `git add -A` with exclusion pathspecs as the baseline manifest.

For a complete new baseline, create:

```text
repo-specs/<suite-short-name>/
├── README.md
├── prd.md
├── srs.md
├── pdp-wbs.md
├── test-plan.md
├── progress.md
└── decisions/0001-<boundary>.md
```

The suite README begins with `specLanguage: zh` or `specLanguage: en`. Localize human-readable titles, headings, prose, table labels, and derived chart copy to that language. Keep canonical parser fields, stable IDs, commands, paths, package names, and code identifiers in English. Do not translate machine fields merely to make prose uniform or perform global token replacement over Markdown; use heading/prose-scoped edits or templates, then run `spec:check`, which reports translated canonical-anchor aliases such as `状态:` or `追踪:`.

With complete supported chart inputs, generate `implementation-gantt.svg` and `implementation-burndown.svg` as derived views. Use canonical declarations in `references/canonical-spec-input.md` for new records. Each exact PRD/SRS/WBS/ATP ID has one definition in its owner, not merely a matrix, range, or evidence mention.

For updates, change PRD/SRS/ADR first, then mappings, WBS, ATP, evidence assumptions, and progress. Preserve stable IDs and history. Legacy catalogue tables remain compatible; missing formal definitions are a reported legacy gap, not permission to invent business meaning or rewrite legacy business records to satisfy a tool.

Add presentation contracts, rollout records, runbooks, extra ADRs, or evidence only when confirmed scope justifies them. Never create empty evidence or fabricate an `EVD-*` record.

Before defining ATPs, separate applicable, already-verified system capabilities from new or changed business outcomes and integration. Do not copy unchanged generic login/site-admission matrices into recurring business gates. Preserve business authorization, ownership, isolation, and affected integration checks; shared implementation/policy/configuration changes, a new site/admission boundary, or an actual regression require focused checks at the owning layer. Use the existing test-plan scope and ownership sections, not a new assurance register or approval layer. See [Verification responsibility](../../../repo-docs/ai/verification.md#reuse-system-assurance-at-the-owning-layer) and the test-plan template contract in `references/repo-specs-document-set.md`.

## 8. Preserve Cabloy boundaries

Design development, integration and release ATPs to accept traceable local evidence by default, including in repositories without remotes. Specify the required outcomes, commands, environment coverage and retained proof. Make CI mandatory only for an explicit user or project requirement and cite its source and scope. Historical jobs, workflow files and configured remotes imply no such requirement. Revise an existing mandatory gate only through approved planning maintenance, preserving prior evidence and status.

Keep development and automated acceptance, Dev manual verification, and Prod release distinct. Assign each required check to the task or stage that owns it. Do not make later-stage model credentials, real-data approvals, or manual checks implicit prerequisites of a development WBS. Preserve required source controls and test them with safe fixtures. See [Verification](../../../repo-docs/ai/verification.md#separate-development-acceptance-from-deployment).

- Follow the repository documentation boundary. Keep suite business planning and acceptance records in `repo-specs/`; link to canonical suite usage/configuration guides rather than duplicating them in specs/runbooks.
- Reuse persistence and identity ownership. An independent site does not create a separate tenant, identity, authorization, persistence, or domain-rule authority.
- Treat the active Vona instance as tenant by default. Authorization and scope are server-authoritative, not menus or browser filters.
- Separate genuinely different Admin/Web API/DTO, server-scope, frontend state, and page contracts while retaining one domain/persistence boundary.
- Plan forward and reverse contract-loop checkpoints; actual regeneration belongs to the specialist invoked by execution. Never hand-edit generated consumers. The backend producer and frontend consumer must be separate WBS tasks when both are in scope: a frontend task may not begin from a guessed API or an unobserved generated consumer.
- Ask before choosing the persisted-field `vonaModule.fileVersion` strategy.
- A new wrapper is a **planned addition**, not a currently runnable command. Validate its durable manifest destination and paired SSR/REST design; execution must create and observe it before running it.

## 9. Apply independent quality gates

Use the active root scripts, verified from `package.json`:

```bash
npm run spec:check -- <suite>
# Explicit lightweight branch:
npm run spec:check -- <suite> --lightweight
```

Read [Specification Quality Gates](references/quality-gates.md) for the canonical gate matrix and [Specification Drift and Repair](references/spec-repair.md) for repair routing.

1. **Structural authority audit**: `spec:check` validates definition roles, exact references, PRD -> SRS -> WBS -> ATP associations, progress rows, and local links. A pass means the authority records are parseable and connected; it does not prove semantic sufficiency.
2. **Semantic/lifecycle readiness**: the shared WBS parser and selector must reject unsafe Resource ownership, mixed producer/consumer scope, missing contract predecessors, duplicate declared capabilities, and dependency inconsistencies. A plan with structural success but semantic diagnostics is not execution-ready.
3. **Generation dry-run and edition-aware command/source preflight**: before writing a new or relocated baseline, run `npm --silent run spec:generate:check -- <suite-or-directory> --format json`. This read-only check combines the structural/semantic/progress/link audit, WBS dispatch readiness, and command/source classification; it must emit pure JSON, fail closed on blocking diagnostics, and leave the target bytes unchanged. A planned command or proposed source path remains planned until it is observed; neither dry-run nor preflight proves implementation or approval. Use `npm --silent run spec:preflight -- <suite> --format json` separately when only command/source details are needed.
4. **Chart model/freshness**: only with complete supported README/WBS/ATP/progress inputs, run `npm run spec:charts -- <suite>` then `npm run spec:charts:check -- <suite>`. This proves supported model consistency and SVG freshness only.
5. **Language consistency**: run `npm run spec:check -- <suite> --strict-language` for a new suite or an approved language migration after candidate records exist. This blocks only high-confidence residual natural-language prose in the wrong language; it excludes canonical fields, IDs, commands, paths, package names and short mixed-language lines. It cannot prove the first-write sequence or translation quality, so the pre-write language gate remains mandatory.
6. **Locale policy and human approval/evidence**: detected anonymous Web SRS definitions receive a `locale-policy` warning for missing, duplicate, invalid or unresolved applicable [locale policy fields](references/canonical-spec-input.md#anonymous-web-locale-url-policy). Run `npm run spec:check -- <suite> --strict-locale` for a new or migrated suite when this policy must block closure. The field-value check cannot determine semantic sufficiency or approval. Then reconcile identity, scope, ADR status, controlling TODOs, generation/design approval, and evidence-backed status. Only retained applicable ATP proof can justify `verified`; neither audit nor charts can approve a design or implementation.

For incremental legacy gaps, report the missing definition/owner/link and affected chain without silently changing business meaning. If correction needs a new decision, request it and report the update as incomplete at that gate. Lightweight results must state skipped owners/chain coverage; never advertise a full-suite or execution-ready pass.

Planning creation alone initializes delivery as `not-started`, `deferred`, or specifically `blocked`. `planning-complete` is only available to a formally opted-in documentary/design task after its own checks receive revision-scoped proof and a named-reviewer closure disposition; it is not ATP verification or permission to execute a successor. Preserve carried-forward observed evidence with its revision/authority limits. Do not run `npm run init`, database reset, scaffolding, deployment/provider operations, or acceptance tests as an automatic consequence of planning.

## 10. Finish with a bounded execution handoff

After the applicable checks pass, make the approved local specification commit using the shared Git procedure. Include only reviewed changes to the approved planning records and applicable derived charts. Keep Conventional Commit `type` and stable scope/IDs in English, but localize the human-readable summary using the resolved suite `specLanguage`, such as `docs(a-library): 更新图书管理规格基线` for `zh` or `docs(a-library): update the library specification baseline` for `en`. The repository baseline initialization message remains the fixed English `chore(repo): initialize repository baseline`. Commit-message localization does not grant Git or commit approval. Keep Git local and report the initial baseline SHA (if created) and specification commit SHA, or the declined/failed/unapproved commit disposition. Do not describe files outside a Git repository as committed. ADR acceptance, WBS execution approval and ATP proof retain their own requirements.

Check that each predecessor can close with evidence available at its own stage. Before final generation closure, run the semantic/lifecycle readiness and command/source preflight gates, not only the structural audit. If a planning inconsistency is discovered later, follow [Specification Drift and Repair](references/spec-repair.md): authority-changing repairs return to generation and require a new bounded specification revision. Assign genuinely cross-task acceptance to an integration WBS with explicit dependencies. A required predecessor ATP that needs its successor creates a delivery deadlock even if the WBS graph is acyclic. Surface the conflict and resolve it through the owning planning records before dispatch. Preserve mandatory security, CI, integration and release gates. Include all required edges in task-level Dependencies when overriding phase defaults. For Resource work, run the semantic WBS checks: `resource-field` must depend on its `resource-crud` owner, contract-sync/consumer work must depend on its backend contract predecessor, and a Resource task must not mix backend producer and frontend consumer layers. If the task graph violates these rules, repair the WBS rather than relying on document order or worker judgment.

Report edition/mode/path, files changed, omissions, unresolved decisions, approval domains, actual audit results, chart eligibility/freshness/language, and evidence limitations.

Include a separate **Development Progress Tracking** section in the user-facing delivery report, localized to the user's language rather than buried in the file list. Provide individually labeled, clickable repository-relative links to the suite's `implementation-gantt.svg` (phases, task order, dependencies and status), `implementation-burndown.svg` (remaining WBS scope), and `progress.md` (task status, blockers and evidence pointers). Explain that users can open these files at any time, including via the suite README, to see the latest recorded development progress. Task execution refreshes progress and eligible charts after evidence updates; batch execution does so at each reconciled task. These are snapshots, not live activity monitoring, and without authoritative schedule/dates or dated history the charts do not promise delivery dates or historical trends. Link only existing files, label stale or unchecked charts accurately, and report any omitted chart and its input gap instead of presenting it as current.

Identify one candidate WBS increment or finite phase and its dependencies, acceptance proof, and controlling gates.

Use `cabloy-spec-execution-task` for an individual increment. For requested continuous delivery, hand the suite or range to `cabloy-spec-execution-batch` to enumerate the finite batch and obtain any missing execution approval. Neither handoff authorizes adjacent work or release closure.
