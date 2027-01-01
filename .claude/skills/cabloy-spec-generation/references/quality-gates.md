# Specification Quality Gates

A passing structural audit is not an execution-ready plan. Keep these gates separate and report each result independently:

| Gate                         | Owner                                          | Command/input                                                                                      | Proves                                                                                                                                              | Does not prove                                                            |
| ---------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Structural authority         | `cabloy-spec-generation`                       | `npm run spec:check -- <suite>`                                                                    | Required owners, unique definitions, exact references, PRD → SRS → WBS → ATP links, progress rows, local links, and canonical parser-anchor safety  | Business completeness, ADR acceptance, source existence, runtime behavior |
| Semantic/lifecycle readiness | `cabloy-spec-generation` and shared WBS parser | `spec:check` semantic diagnostics and `spec:next` fail-closed selection                            | Resource ownership, contract predecessor ordering, task-layer boundaries, dependency safety, supported task semantics                               | Product approval or implementation proof                                  |
| Generation dry-run           | `cabloy-spec-generation`                       | `npm --silent run spec:generate:check -- <suite-or-directory> --format json`                       | Read-only combined audit, canonical/link safety, WBS lifecycle/progress readiness, dispatch shape, and command/source classification before writing | File generation, ADR/design approval, implementation or evidence proof    |
| Command/source preflight     | planning owner                                 | `npm --silent run spec:preflight -- <suite> --format json`                                         | Referenced command families, sites/flavors, target owners, and generator shape are real or explicitly planned                                       | Business design approval, generated implementation completion             |
| Chart model/freshness        | planning coordinator                           | `npm run spec:charts -- <suite>` and `npm run spec:charts:check -- <suite>`                        | Supported WBS/dependency/status model and deterministic derived views                                                                               | Semantic sufficiency, dates, evidence, approval                           |
| Language consistency         | `cabloy-spec-generation`                       | Default `spec:check` warning; `npm run spec:check -- <suite> --strict-language` for strict closure | README language declaration and high-confidence human-readable prose agree, excluding canonical machine content                                     | First-write sequence, translation quality, semantic completeness          |
| Locale URL policy            | `cabloy-spec-generation`                       | Default `spec:check` warning; `npm run spec:check -- <suite> --strict-locale` for strict closure   | Detected anonymous Web definitions have an explicit policy and non-placeholder applicable field values                                              | Route semantics, design approval, implementation or evidence proof        |
| Human approval and evidence  | named decision/acceptance owner                | ADR, generation/execution dossier, retained evidence review                                        | Scope/design decisions and observed outcomes at their own stage                                                                                     | A static pass or chart freshness by itself                                |

Generation may report a specification as **structurally valid** while keeping it **not execution-ready** when semantic or preflight gates are unresolved. Do not mark implementation or ATP status from any planning gate.

Canonical parser anchors remain machine fields even when `specLanguage: zh`: `Status`, `Task kind`, `Implementation layers`, `Traceability`, `Dependencies`, `Setup`, `Procedure`, `Expected result`, and `Minimum proof`. `spec:check` reports common translated labels as `canonical-anchor`; this is a safety diagnostic, not a new requirement that every optional field be present.

Governance fixtures are regression inputs only. A negative fixture is expected to fail its named gate; a repaired fixture must pass its current audit and chart/parser checks. Fixture-relative links are not automatically valid after relocation into `repo-specs/<suite>` and must be recalculated before generation.

`spec:generate:check` is strictly read-only. Its JSON stdout is machine-consumable and deterministic; diagnostics and dispatch failures make the result non-zero. It does not create directories, rewrite links, initialize Git, execute commands, accept ADRs, or fabricate evidence.

When an approved specification commit is created, its message follows the resolved suite language: keep the English Conventional Commit `type` and stable scope/IDs, localize only the human-readable summary. A repository baseline initialization remains `chore(repo): initialize repository baseline`. This is a message-format rule, not Git-operation approval.

Language selection is a pre-write generation gate, not something `spec:generate:check` can retroactively prove. Before the first write, generation must have a resolved `specLanguage: zh|en`, a recorded source (`explicit-prompt`, `user-choice`, `detected`, or `existing-readme`), a selected language-aware template, and generation approval. An unresolved or invalid language means zero suite-record writes. The first persisted version of each affected record must already use the selected language for human-readable content; do not create an English or bilingual skeleton and translate headings later. `--strict-language` is a post-write consistency check for existing candidate records and cannot prove write order or intermediate drafts.

Locale policy migration is warning-first: legacy suites remain structurally compatible by default. `--strict-locale` promotes detected anonymous Web policy gaps to structural diagnostics, including absent, duplicate, empty, label-only or unresolved applicable fields. Use the [canonical locale policy fields](canonical-spec-input.md#anonymous-web-locale-url-policy) in the owning SRS definition, not merely a prose mention of a policy. The same opt-in flag is available on `spec:generate:check`. Audience detection retains legacy anonymous/public-page heuristics; review applicability and meaning independently. The check does not infer a locale decision, prove approval or impose a locale policy on Admin or authenticated-only pages.

## Resource lifecycle contract

Keep these boundaries explicit in WBS declarations:

- `resource-crud`: edition-aware CLI CRUD baseline, generated Entity/Model/DTO/Resource controller, retained/removed generated Actions, and generic Admin `presetResource` surface. It is the backend producer baseline, not custom frontend work.
- Resource Action defaults: every `resource-crud` declaration applies the MVP defaults from the backend policy without adding a user questionnaire: retain `create`/`select`/`view`/`update`/`delete`, retain `group`/`aggregate` with `select`, retain `deleteBulk` with `delete`, and retain generated `@Mcp.tool()` metadata unless explicitly disabled. Only explicit deviations are planning decisions and need authority/evidence; detailed high-risk MCP exposure review may be deferred beyond the MVP.
- `resource-field`: persisted fields, relations, validation, backend projections, Resource metadata, DTO/OpenAPI shape, and other backend contract truth after the CRUD owner. It must not own generated Zova consumers, image/Markdown renderers, Web pages, or custom Admin UI.
- `contract-sync`: emitted OpenAPI inspection and supported generated-consumer refresh for every affected consumer. It must name and depend on the backend contract predecessor.
- `resource-consumer`: generated-consumer/model-resource facades, schema-driven Resource renderers, custom Admin row actions/forms, and other thin frontend follow-up after contract synchronization. It must not hand-edit generated contract sources.
- `integration`/`verification`: cross-layer journeys, SSR/browser/MCP integration, and ATP evidence. Do not move cross-layer proof into a producer task merely to make an upstream task appear complete.

If a task crosses these boundaries, fail the semantic gate or route it to planning repair; do not rely on document order or worker judgment.

## Readiness language

Use precise reporting:

- **structural audit passed**: the authority documents are parseable and linked;
- **semantic readiness passed**: task ownership and lifecycle constraints are safe for selection;
- **preflight passed**: referenced edition-specific commands and topology were observed;
- **execution-ready**: all applicable planning gates and human generation/design approvals for the bounded increment are satisfied;
- **verified**: only after the task's retained ATP/evidence requirements pass.
