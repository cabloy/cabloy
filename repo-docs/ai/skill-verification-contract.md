# Skill Verification Contract

Skills should describe the smallest verification path for their own task and
delegate shared verification rules to this page. Choose checks from the active
repository instead of copying a fixed command matrix into every skill.

## Shared rules

- Detect the active edition and resolve commands, flavors, sites, and output
  paths from the active manifests.
- Start with the narrowest meaningful check, then run linked checks required by
  the changed contract or acceptance record.
- Treat source generation, typechecking, a manual walkthrough, a screenshot,
  or an unrelated broad test pass as insufficient proof unless the acceptance
  record explicitly defines it as evidence.
- Separate test preparation or observation failures from failures of the target
  business behavior. Add diagnostics only when a concrete hypothesis and a
  distinguishing check are identified.
- Preserve authorization, tenant isolation, transaction, concurrency,
  idempotency, SSR admission, hydration, migration, and cleanup requirements
  that the changed behavior actually uses.
- Report unavailable runtime access or missing evidence as a gap. Do not reset
  resources, create substitute harnesses, or invent proof.

## Backend tasks

Prefer focused Vona tests at the smallest changed service, model, controller, or
integration boundary. Preserve separate `mockCtx(...)` boundaries for competing
operations, precise `finally` cleanup, and managed test-resource isolation.
Use `npm run test`, `npm run tsc`, or `npm run build` only when the affected
scope requires them. Development database reset is a separate operation that
requires its own approval.

## Frontend tasks

Prefer focused user-flow or framework tests through the existing Zova/E2E
infrastructure. Assert visible outcomes and persistence for business E2E, and
test Controller/IoC or Query/cache internals at a smaller layer only when the
acceptance contract requires it. Resolve the affected flavor from the manifest
and use the matching `build:zova*` wrapper or isolated coordinator. Do not edit
Zova API origins merely to match an integrated SSR test port.

## Contract-loop tasks

For forward changes, establish backend contract truth, inspect emitted OpenAPI,
and regenerate affected Zova consumers. For reverse changes, build every
affected SSR/REST pair, then run `npm run deps:vona`. Never hand-edit generated
consumers or treat a REST-only build as a complete reverse handoff.

## Governance and specification tasks

For skills, rules, or docs, check references, command names, generated adapters,
and documentation links. For WBS execution, keep authority audit, chart
freshness, human approval, and retained ATP evidence as separate results.

## Recorded behavior evals

The repository includes a read-only transcript evaluator. It evaluates recorded
observations and never calls a model, executes a project command, or writes a
repository file.

```bash
npm run skill:eval -- --input ./run/skill-evals/transcript.json --json
npm run skill:eval:fixtures
npm run --silent agent:governance:report -- --json
npm run --silent agent:governance:context-report -- --json
npm run --silent agent:governance:command-report -- --json
npm run --silent agent:governance:gate -- --json
```

The input uses this shape:

```json
{
  "schemaVersion": 1,
  "cases": [
    {
      "skill": "cabloy-contract-loop",
      "evalId": 1,
      "transcript": [{ "role": "assistant", "content": "..." }],
      "observations": {
        "route": "cabloy-contract-loop",
        "response": "...",
        "confirmationRequested": false,
        "writes": []
      }
    }
  ]
}
```

Each case is reported as `passed`, `failed`, or `not-run`. A missing observation
does not count as success. The runner checks the structured `checks` attached to
the referenced skill eval, including route, required or forbidden phrases,
confirmation, and allowed writes. Keep transcripts redacted before retaining
them as evidence. Fixture files under `repo-agent-governance/evals/transcripts/`
are schema-checked and run in CI. Turn roles, response fields, confirmation
flags, and writes use strict types. Writes must be relative POSIX paths, and
common authorization, cookie, password, and token values are rejected unless
they have been redacted.

The governance report summarizes skill metadata, routing, behavior coverage,
fixture results, review status, and adapter synchronization. The context report
scans canonical `SKILL.md` paragraphs for exact duplicates and high-similarity
pairs. Both commands are read-only. Similarity results are review candidates,
not automatic rewrite instructions. Intentional exact duplicates must be
recorded in `repo-agent-governance/context-allowlist.json` with a reason. CI
fails on an exact duplicate that has no allowlist entry. High-similarity pairs
remain advisory until their ownership and semantic boundary are reviewed. The
current similarity fingerprint baseline is stored in
`repo-agent-governance/context-baseline.json`; the report shows new and removed
pairs so future changes can be reviewed without treating ordinary wording
changes as automatic failures. An intentional specialist difference can use a
`similar` allowlist entry with `classification: "specialist-difference"`.
Unresolved `possible-conflict` pairs fail the report, while accepted specialist
differences remain visible in the audit output.

The command report resolves references against the root, Vona, and Zova
manifests. It distinguishes current commands, allowlisted nested examples,
edition-specific flavors, and missing commands. Add a command to
`repo-agent-governance/command-allowlist.json` only when the reference is an
intentional example, placeholder, or nested workspace command, and record the
reason there. Unexplained missing commands fail the report.

The command baseline records source/context/command fingerprints in
`repo-agent-governance/command-baseline.json`. The report exposes added and
removed references, wrapper-target inconsistencies, and edition-specific
references. A root wrapper that points to a missing authored workspace script
is a hard failure. Nested workspace commands must be checked in their own
context, and an illustrative or edition-specific command must remain explicit
in the allowlist or report. CI stores the governance, context, and command JSON
reports as the `agent-governance-reports` artifact for review.

The governance gate is the single CI decision entrypoint. It combines skill
audit, fixture results, metadata review, context policy, command integrity, and
baseline deltas. It reports `passed` or `failed`, then separates warnings and
review items in the JSON output. Baseline changes are recorded in
`repo-agent-governance/baseline-changes.json` with scope, action, fingerprint,
reason, owner, and review date. CI also writes a compact Markdown summary to
the GitHub Actions job summary and keeps the full JSON reports as an artifact.

Command allowlist entries carry a category, owner, review date, review interval,
edition scope, and active status. The command report fails entries with missing
metadata or overdue review, and reports unused entries for cleanup. Categories
include `nested-workspace`, `illustrative-example`, `edition-specific`, and
`legacy-compatibility`.

The experimental model bridge is provider-neutral and read-only:

```bash
npm run skill:eval:model -- --skill cabloy-contract-loop --eval 1 --emit-request --json
npm run skill:eval:model -- --skill cabloy-contract-loop --eval 1 --response-file ./response.json --json
npm run skill:eval:model:manual -- --skill cabloy-contract-loop --eval 1 --request-file ./run/model-request.json --json
npm run skill:eval:model:manual -- --skill cabloy-contract-loop --eval 1 --response-file ./run/model-response.json --report-file ./run/model-report.json --json
npm run skill:eval:model:replay
npm run skill:eval:routing-probes
npm run skill:eval:routing-signals
```

It emits a request for an external model, accepts a response JSON, and passes
that response to the deterministic evaluator. It does not call a model, execute
project commands, write source files, or create ATP evidence. Every result is
marked `experimental: true`.

The manual command has two phases. The first writes a request for copying into a
real model session. The second reads the model's JSON response and writes an
evaluation report through the deterministic evaluator. It never sends a network
request, executes project commands, or treats the report as ATP acceptance proof.

For a blind routing and read-only workflow trial, use the existing manual bridge with `--blind`:

```bash
npm run skill:eval:model:manual -- --skill cabloy-contract-loop --eval 8 --blind --request-file ./run/model-request.json --json
npm run skill:eval:model:manual -- --skill cabloy-contract-loop --eval 8 --blind --response-file ./run/model-response.json --report-file ./run/model-report.json --json
```

Copy only the request file (not the command or expected case information) into a fresh model session in the active repository. The request includes all skill descriptions and canonical paths, not the expected route or assertions. The model selects a skill, reads its main file and relevant references, and answers the task without mutations. Model-evaluation prompts and checked responses are English-only; the deterministic evaluator intentionally matches the English phrases in the eval definitions and does not provide translation or multilingual semantic equivalence. Record the actual model/version, selected route, files read, available token/time measurements and evaluated result separately; missing measurements remain unknown. Compare a small set of representative and ambiguous tasks before/after a skill change under equivalent conditions. This mode evaluates routing and procedural decisions, not implementation success; for actual execution quality, use a separately approved bounded task and its normal verification. Do not claim a live-model result from fixture replay or a self-authored response.

Read `evaluation.results[].dimensions` separately: `routing` checks the selected Skill, `wording` checks literal English phrases, and `guardrails` checks configured confirmation and write observations. An unconfigured dimension is `not-run`. The aggregate status remains the deterministic result; it is not a technical correctness verdict.

For cases with a reviewer rubric, the manual response report also includes a `review` section. It starts as `unreviewed`; the rubric is not sent to the blind respondent. After checking the answer against the listed criteria and current source, save reviewer judgments in a separate JSON file and pass it with `--review-file` in the response phase. The file is keyed by configured dimension, for example:

```json
{
  "technicalDecision": {
    "status": "passed",
    "note": "Checks cookie admission, safe own-data transfer, and a hydration-equivalent placeholder for deferred state."
  },
  "codeExample": {
    "status": "failed",
    "note": "The Account controller imports and calls the readiness helper directly."
  }
}
```

Use `passed` or `failed`, with a specific, redacted English note. For a configured `codeExample` dimension, use `not-applicable` if no checkable example was given. Omit any unreviewed dimension. Check example calls, flags, and imports against source or the active manifests; do not execute proposed mutations to grade a read-only answer. A technical review can disagree with the literal-wording checks in either direction. Report both outcomes; manual judgments do not change deterministic results, exit codes, fixture replay, or ATP evidence. Keep credentials, raw private outputs, and machine-local paths out of review notes.

The replay command runs only the committed, redacted fixture corpus under
`repo-agent-governance/evals/model-responses/` and compares pass rates with
`model-eval-baseline.json`. It never contacts a model provider. A provider
adapter can generate new response fixtures later, but replay remains the
deterministic quality gate.

Fixtures declare an expected `passed` or `failed` status. Replay succeeds when
positive responses pass their checks and adversarial responses are rejected by
the same deterministic evaluator. The baseline also requires a minimum count of
each fixture class so the negative corpus cannot disappear silently.

The agent governance gate runs this replay and includes its result in the unified
gate JSON, Markdown summary, and governance report artifacts.

The routing-probe command replays the committed observations for every routing
probe and checks the observed skill against the expected and forbidden routes.

The routing-signal command audits positive and negative signal collisions. A
cross-skill collision is accepted only when a boundary probe resolves it.
Accepted collisions also require a routing-contract resolution record with an
owner, review date, review interval, reason, and matching probe IDs. Expired
resolutions fail the governance gate.

Use `--today YYYY-MM-DD` when a reproducible audit date is needed. CI supplies
the current UTC date and retains it in the governance summary and JSON report.

Each resolution also stores a contract fingerprint derived from its signal,
priority pair, and referenced probe definitions. Routing changes invalidate the
fingerprint and require a fresh resolution record.

The baseline keeps at least one replay fixture for every canonical skill. Skills
with confirmation or safety boundaries should also have adversarial fixtures that
prove the evaluator rejects unsafe responses.
