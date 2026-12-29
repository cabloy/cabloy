# Generate a Cabloy Suite Specification

In Claude Code, describe the business capability you want to plan:

```text
/cabloy-spec-generation <business description>
```

For example:

```text
/cabloy-spec-generation Plan a multi-tenant equipment-maintenance suite for technicians and operations managers, with work orders, asset history, role-based access, and an Admin dashboard.
```

You do not need to provide every product or technical decision in the first prompt. Cabloy AI inspects the active repository, asks focused questions, recommends boundaries where needed, and shows a confirmation summary. It generates or updates the suite specification set only after you explicitly approve that summary.

A specification set establishes product intent, technical contracts, delivery structure, acceptance procedures, and decision history. It does **not** prove that application code, generated artifacts, tests, or acceptance evidence already exist.

This guide is the planning half of [AI Spec-Driven Development](/ai/ai-spec-driven-development). It explains the visible workflow; the `cabloy-spec-generation` Skill retains the detailed procedural checks that operate it. See the [Specification Language Contract](/ai/spec-language-contract) for the `specLanguage: zh|en` declaration and language inheritance rules.

## When to use it

Run `/cabloy-spec-generation <business description>` when you want to:

- establish a new long-lived business suite and its PRD, SRS, WBS, test plan, progress register, and initial ADR
- update an existing suite's requirements, contracts, scope, delivery plan, or acceptance planning
- turn confirmed product intent into traceable delivery and acceptance records before implementation

Use a different path when the task is already an approved bounded WBS increment, direct backend or frontend implementation, or Vona/Zova contract synchronization. If the provider, suite, or capability identity is still unresolved, AI guides that decision before it creates a competing suite hierarchy.

## What happens after you invoke it

1. **AI checks the current repository.** It detects the active Cabloy edition, reads the relevant repository guidance and existing suite records, and distinguishes observed source facts from your confirmed decisions, proposals, and unresolved items.
2. **AI identifies the planning scope.** It chooses a complete new baseline, incremental maintenance of an existing set, or explicitly approved lightweight planning. An existing directory is normally the update destination, not a conflict or reset request. Basic and Start share the model, but runtime details come from the active edition. Both edition markers mean stop; if neither marker is present, inspect the owning package/structure and ask before edition-sensitive planning.
3. **AI asks focused questions.** You provide only the decisions that are needed to make the plan coherent. AI can recommend a boundary, but it identifies a recommendation as a proposal rather than treating it as confirmed input.
4. **AI presents a confirmation summary.** The summary covers the planning files, unresolved decisions, gated WBS branches and any proposed local Git setup or commit.
5. **You approve or revise the summary.** No specification file is generated, replaced, or treated as approved merely because a question was asked or left unanswered. A confirmation to generate records also does not accept a durable ADR; a decision remains proposed until it is explicitly accepted.
6. **AI generates or updates the set.** It links the planning records, preserves traceability and stable identifiers, refreshes applicable derived planning views, and reports the resulting files, unresolved decisions, and next workflow.

## Save the specification in Git

Before edits, AI checks the Git root, current revision and pending changes. It uses an existing repository, including an enclosing repository or linked checkout, and preserves your unrelated staged and unstaged changes. If your edits overlap the planning files, AI resolves attribution before writing those files.

If AI confirms that the project has no Git repository, it must explicitly ask you to choose before generating the specification, unless you have already decided:

1. **Recommended:** initialize a local Git repository and commit the reviewed existing project as a baseline before writing the specification. After the applicable checks pass, create a separate English-language commit for the approved planning records and regenerated charts.
2. **Without Git:** generate the specification and run its applicable planning checks without initializing Git or creating commits.

The choice is part of the normal generation confirmation, not a separate implementation task. A generic approval to generate specs does not decide Git setup. An existing repository without an initial commit needs only a reviewed baseline if it has eligible existing content, not another initialization. AI respects existing approval or refusal and does not ask again. An unexpected Git discovery/setup failure is reported separately, not treated as permission to initialize a new repository. Git operations are local, require no remote, and never push. AI reports the baseline and specification commit SHAs when created, or explains why the documents remain without commits. If a Git operation fails, AI preserves the approved edits whose attribution is clear and reports the failure.

The specification commit identifies the reviewed version. ADR acceptance, WBS execution approval and ATP verification each still require their own evidence or approval.

## What you may be asked to confirm

The initial business description can be short. During the conversation, AI may ask you to confirm:

- the business outcome, audiences, in-scope capabilities, exclusions, and deferred scope
- suite identity, capability-to-module naming and ownership, and the target specification directory
- the Web, Admin, or other site strategy that current source and confirmed requirements support
- persistence, ownership, tenant, authorization, privacy, lifecycle, migration, and integration constraints
- delivery, release, and verification expectations
- unresolved durable decisions, the WBS branches they block, justified optional records, and the initial delivery status

AI asks only for missing decisions. If the existing strategy still governs, it does not repeat a Web/Admin four-way choice; a single unresolved audience gets a focused question. For a new suite, unresolved naming takes a naming-only detour through `cabloy-domain-planning` **before any specification files are created**. Confirm the provider, suite short name, initial module short names, applicable package/source paths and `repo-specs/<suite-short-name>/` together, then return here without scaffolding. Business labels such as Library, Book and Loan do not establish these identifiers. For example, if you confirm `a-library` with `library-book` and `library-loan`, the planning directory is `repo-specs/a-library/`. See [Naming](/fullstack/suites-and-modules#naming) and [Module naming convention](/frontend/modules-and-suites#module-naming-convention). Naming confirmation is separate from approving the specification, ADR or implementation.

For Admin-facing persisted records, planning records distinguish conventional Resource list/detail needs from record-specific row actions. Cross-user or lifecycle-history browsing defaults to a Resource, including read-only history. Record-specific approval/rejection defaults to a Resource row action with a form/dialog and a dedicated authorized business Action. A separate review page/workbench is planned only when the user or approved product requirement explicitly names it. The SRS records those choices, while WBS and ATP verify each required surface.

## Existing facts and new designs

Targets have three distinct states:

- **Observed existing**: source/configuration was inspected and cited. Shared-site integration requires an observed owner.
- **Proposed new**: a deliberately new design, not a claim that source already exists.
- **Explicitly approved new**: the concrete tuple passed framework-constraint and collision checks, you explicitly approved the design, and its governing ADR is `Accepted`.

For a new independent SSR site, validate site ID, public path, flavor, configuration ownership, site module/registration, copied bundle, generated REST package, and paired SSR/REST commands together. The target need not exist before approval: a bounded execution task may create an explicitly approved new tuple after its own dossier approval. Unknown or unchecked values remain `TODO(confirm)`; they block only dependent work. A new wrapper is a **planned addition**, not a current command to run. See [Independent SSR Site and Flavor Setup](/fullstack/ssr-site-and-flavor-setup).

Keep approval domains separate: approval to generate records does not accept a durable ADR or authorize source execution. Site-strategy selection approves only that input; design/ADR acceptance and bounded execution approval remain explicit.

## What gets generated or updated

For a new long-lived suite, the normal core set is:

```text
repo-specs/<suite-short-name>/
├── README.md
├── prd.md
├── srs.md
├── pdp-wbs.md
├── test-plan.md
├── progress.md
├── implementation-gantt.svg
├── implementation-burndown.svg
└── decisions/
    └── 0001-*.md
```

| Record                     | What it provides                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------ |
| `README.md`                | Index, reading order, topology summary, and authority map                                        |
| `prd.md`                   | Product outcomes, audiences, scope, journeys, and business rules                                 |
| `srs.md` and accepted ADRs | Technical contracts and durable decisions                                                        |
| `pdp-wbs.md`               | Bounded delivery work, dependencies, completion checks, and applicable Contract Loop checkpoints |
| `test-plan.md`             | Acceptance procedures, expected proof, and release gates                                         |
| `progress.md` and charts   | Derived delivery status and planning views, not upstream authority                               |

Charts are generated only after complete supported README/WBS/ATP/progress inputs exist. A deliberately lightweight set agrees on selected records and omissions instead of forcing a complete baseline or charts. AI adds presentation contracts, rollout records, runbooks, extra ADRs, or evidence only when justified; it never creates empty evidence to imply execution.

For an existing suite, the workflow updates the owning upstream authority before dependent records. It preserves existing identifiers, accepted decisions, history, and evidence conventions rather than silently overwriting them or creating a parallel planning set. If an established planning directory uses a legacy name that differs from the suite's short name, keep that path for incremental maintenance, report the mismatch, and obtain separate approval for any migration. The structural `spec:check` does not establish semantic naming consistency.

## Track development progress

After generation, AI provides a separate **Development Progress Tracking** section in its delivery report, with direct links to the available records under `repo-specs/<suite>/`. The suite README also provides a dedicated tracking entry point, so you can return to these files even after the AI session ends.

| Record                        | What you can track                                                                                                                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `implementation-gantt.svg`    | Development phases, task order, dependencies, and recorded task status. Without authoritative schedule data, the Gantt shows relative order, not promised dates.                       |
| `implementation-burndown.svg` | Active and remaining WBS scope, distinguishing verified work from eligible planning-only closure. Without dated history, it is a scope-count reference, not a time-series or forecast. |
| `progress.md`                 | Detailed task status, blockers, and acceptance evidence pointers.                                                                                                                      |

Open the files in your editor or browser at any time to see the latest recorded development progress. The initial charts describe the planning baseline; subsequent single-task and batch execution refresh eligible charts after recording evidence and progress, as described in [Refresh derived charts last](/ai/playbook-spec-execution#refresh-derived-charts-last). They are updated snapshots, not a live view of an agent's activity.

If a legacy or lightweight specification lacks supported chart inputs, AI reports the gap and links only available records. A stale or unchecked chart must be identified as such, not presented as current.

## Change or add requirements

Use the same Skill whenever an existing suite needs a changed requirement or a new capability. Describe the requested change in Claude Code:

```text
/cabloy-spec-generation <changed or new business requirement>
```

AI reads the existing specification set, identifies the product, contract, decision, WBS, acceptance, and progress records affected by the change, then asks you to confirm the revised scope and any new boundaries. It updates the upstream PRD, SRS, or proposed/accepted ADR before it updates dependent WBS, ATP, progress, and derived-chart records.

If the change affects an approved or in-progress increment, return to planning first. Confirm the revised authority and delivery boundary before resuming execution; do not use an execution handoff or source workaround to redefine the requirement or contract.

## How traceability and evidence work

Define the behavior and environments each scenario must prove. Follow the [local evidence policy](/ai/verification#keep-evidence-sufficient-not-elaborate) through integration and release. Cite the source and scope of any explicit CI requirement. Keep historical job links when updating an approved plan.

Cabloy connects the specification set through **Traceable Spec Delivery**:

```text
PRD → SRS → WBS → ATP → Evidence
```

A product or technical change belongs in its PRD, SRS, or accepted ADR before its WBS, acceptance, progress, evidence, and chart implications are updated. A progress entry or chart cannot introduce a requirement, resolve a contract conflict, or accept an ADR.

Before defining ATPs, separate applicable, already-verified system capabilities from new or changed business behavior and affected integration. Do not turn unchanged generic login/site-admission matrices into recurring business blockers. Preserve business authorization, ownership, isolation, and outcomes; qualify new site/admission boundaries and verify materially affected shared behavior. Use existing scope/test-ownership records rather than a new assurance register. See [Reuse system assurance at the owning layer](/ai/verification#reuse-system-assurance-at-the-owning-layer).

For Resource delivery, make implementation order explicit rather than relying on WBS document order. Use `Task kind: resource-crud` for the CLI-generated backend Resource baseline; this baseline also includes the generated generic Admin `presetResource` menu/page. Then use backend-only `resource-field` for persisted fields, relations, validation, projections, Resource metadata, and DTO/OpenAPI truth; it must not own generated consumers or frontend renderers. Run `contract-sync` when backend contract output changes, then use frontend-only `resource-consumer` for generated-consumer/resource UI follow-up. A `resource-field` task uses `Resource owner: <WBS-ID>` and must depend on the owning CRUD task. Do not plan a second Admin `presetResource` scaffold for what the CRUD generator already creates. If schema-first work is intentional, model a separate `schema-foundation` task and document why it precedes CRUD. The structural audit and `spec:next` selector reject known lifecycle violations and missing semantic predecessors, so a phase dependency or `Dependencies: none` cannot bypass them. Use `npm run spec:diagnose -- <suite> --format json` for a read-only repair dossier when a plan or batch is blocked; authority-changing repairs return to specification generation.

A WBS task may declare `Completion mode: planning-only.` only for documentary/design-only checks. It can reach `planning-complete` after an explicit named-reviewer, revision-scoped closure disposition and linked planning proof; this satisfies its dependency edge without executing source, passing future ATPs, unblocking a recorded `blocked` successor, or counting as `verified` in charts. Planning records and derived charts do not establish `implementation-complete` or `verified`. `verified` requires the applicable acceptance procedure and retained, redacted observed evidence. A generated plan, planned command, scaffold, screenshot, or unrelated check is not automatically sufficient proof.

## Check planning without claiming implementation

Use five independent gates: structural authority, semantic/lifecycle readiness, edition-aware command/source preflight, chart model/freshness, and human approval/evidence. `spec:check` and `spec:next` provide the available structural and semantic checks; preflight remains edition-aware planning review. A passing static gate never approves design or implementation.

Use these independent gates:

1. **Planning authority audit** checks formal definitions, exact references, declared PRD → SRS → WBS → ATP associations, and local links:

   ```bash
   npm run spec:check -- <suite>
   # Only for explicitly limited planning scope:
   npm run spec:check -- <suite> --lightweight
   ```

   Lightweight mode reports omitted owners/chain coverage; it does not permit dangling references. If progress is present, its WBS owner is still needed.

2. **Chart model/freshness** checks supported WBS/dependency/ATP/progress consistency and generated-view freshness, only with complete supported inputs:

   ```bash
   npm run spec:charts -- <suite>
   npm run spec:charts:check -- <suite>
   ```

   Regenerate after WBS, test-plan, progress, or README title/language changes. With incomplete lightweight/legacy inputs, report the precise chart gap; do not invent business definitions or status to make a generator pass.

3. **Human approval/evidence review** retains ADR acceptance, controlling TODOs, bounded execution approval, and observed ATP proof as separate requirements. Neither static check approves a design or establishes `verified`.

When a plan or batch is blocked by a planning inconsistency, run `npm run spec:diagnose -- <suite> --format json`. This is a read-only repair dossier; authority-changing repairs return to specification generation and must not be applied by an execution worker.

New specs use atomic `- **PRD-...**: <body>` / `- **SRS-...**: <body>` declarations, phase/task WBS headings with explicit Dependencies, Traceability, Tasks, and Acceptance checks, and `### ATP-...: <title>` scenarios under `## Acceptance Scenario Catalogue` with Setup, Procedure, Expected result, Minimum proof, and Traceability. Resolve progress columns by `WBS ID` and `Status` headers rather than fixed positions. Compatible legacy catalogue tables remain supported; matrices and evidence are not definitions. Report legacy gaps without silently rewriting business meaning. See [Repo Scripts](/reference/repo-scripts) for the active deterministic command contracts.

## What happens next

After the specification set is coherent and one bounded WBS increment is approved, execute that increment in Claude Code:

```text
/cabloy-spec-execution-task <WBS-ID>
```

Choose one named WBS item for task execution. To run or resume a phase, range, or suite remainder, [run a batch](/ai/playbook-spec-execution#run-a-batch) and approve the selected WBS IDs and applicable closure conditions. Return to planning for changes to upstream product, contract, dependency, scope, or durable decisions.

## Further reading

- [AI Spec-Driven Development](/ai/ai-spec-driven-development) for the authority and evidence model
- [Execute an Approved Cabloy Specification Increment](/ai/playbook-spec-execution) for bounded implementation, verification, evidence, and progress handoff
- [Docs, Skills, Rules, and CLI Mapping](/ai/docs-skills-rules-mapping) for the boundary between public guidance, skills, suite records, and internal rationale
- [Repo Scripts](/reference/repo-scripts#chart-input-contract) for the derived-chart input contract and manual chart commands
