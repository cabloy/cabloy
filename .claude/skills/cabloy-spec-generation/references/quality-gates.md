# Specification Quality Gates

A passing structural audit is not an execution-ready plan. Keep these gates separate and report each result independently:

| Gate                         | Owner                                          | Command/input                                                                                     | Proves                                                                                                                | Does not prove                                                            |
| ---------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Structural authority         | `cabloy-spec-generation`                       | `npm run spec:check -- <suite>`                                                                   | Required owners, unique definitions, exact references, PRD → SRS → WBS → ATP links, progress rows, local links        | Business completeness, ADR acceptance, source existence, runtime behavior |
| Semantic/lifecycle readiness | `cabloy-spec-generation` and shared WBS parser | `spec:check` semantic diagnostics and `spec:next` fail-closed selection                           | Resource ownership, contract predecessor ordering, task-layer boundaries, dependency safety, supported task semantics | Product approval or implementation proof                                  |
| Command/source preflight     | planning owner                                 | Edition-aware CLI/script and source-topology inspection; use a read-only preflight when available | Referenced command families, sites/flavors, target owners, and generator shape are real or explicitly planned         | Business design approval, generated implementation completion             |
| Chart model/freshness        | planning coordinator                           | `npm run spec:charts -- <suite>` and `npm run spec:charts:check -- <suite>`                       | Supported WBS/dependency/status model and deterministic derived views                                                 | Semantic sufficiency, dates, evidence, approval                           |
| Human approval and evidence  | named decision/acceptance owner                | ADR, generation/execution dossier, retained evidence review                                       | Scope/design decisions and observed outcomes at their own stage                                                       | A static pass or chart freshness by itself                                |

Generation may report a specification as **structurally valid** while keeping it **not execution-ready** when semantic or preflight gates are unresolved. Do not mark implementation or ATP status from any planning gate.

## Resource lifecycle contract

Keep these boundaries explicit in WBS declarations:

- `resource-crud`: edition-aware CLI CRUD baseline, generated Entity/Model/DTO/Resource controller, retained/removed generated Actions, and generic Admin `presetResource` surface. It is the backend producer baseline, not custom frontend work.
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
