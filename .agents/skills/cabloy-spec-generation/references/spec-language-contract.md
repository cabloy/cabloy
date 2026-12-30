# Specification Language Contract

## Authority

Each suite's `repo-specs/<suite>/README.md` is the single language authority for that specification set. New complete specifications must begin with YAML front matter containing exactly one supported declaration:

```markdown
---
specLanguage: zh
---
```

or:

```markdown
---
specLanguage: en
---
```

Only `zh` and `en` are supported. The chart generator and future specification tools must read this declaration rather than infer language from the ratio of Chinese and English characters.

## Prompt and maintenance selection

For a new suite, resolve language in this order:

1. explicit user wording such as “用中文生成规格” or “generate the specification in English”;
2. an explicit user choice between Chinese and English;
3. safe detection of the prompt's dominant language;
4. a clarification question when the result is ambiguous.

Language resolution is a **pre-write gate**, not a post-generation translation step. For a new suite, resolve `zh` or `en` before creating the suite directory, README, placeholder, temporary draft, patch, chart, or any other generated record. If the prompt contains conflicting or insufficient natural-language evidence, ask the user to choose `zh` or `en` and make no specification writes while the choice is pending. Do not count commands, paths, package names, API names, stable IDs, quoted source material, tool output, or the assistant's own wrapper text as evidence of the user's desired document language. Generation approval does not resolve an ambiguous language choice.

For an existing suite, inherit the current README declaration. A later prompt does not silently switch an established suite. A language switch is an explicit specification-maintenance change that must update the README, regenerate complete derived charts, and run the applicable audit.

An existing suite with a missing, duplicated, or unsupported `specLanguage` declaration is not eligible for ordinary maintenance generation. Stop before writing and request a bounded language-repair or migration decision; do not use a legacy character-count fallback, English maintenance wording, chart metadata, or technical identifier counts to select a replacement language.

## What follows the language

Localize human-readable content:

- document titles and section headings;
- product, system, delivery, and acceptance prose;
- table labels and explanatory notes;
- chart titles, labels, statuses, SVG `title`/`desc`/`aria-label`, and metadata descriptions.

Keep canonical English machine content stable:

- fields such as `Task kind`, `Implementation layers`, `Traceability`, `Dependencies`, `Status`, `Setup`, `Procedure`, and `Minimum proof`;
- `PRD-*`, `SRS-*`, `WBS-*`, and `ATP-*` identifiers;
- CLI commands, file paths, package/module names, API paths, Resource identifiers, TypeScript names, and stable technical terms.
- Conventional Commit `type` values (`docs`, `feat`, `fix`, `test`, `chore`) and stable commit scopes such as the suite short name or WBS ID.

This separation keeps parsers and traceability deterministic while making the planning material readable in the selected language.

When a Git commit is part of the approved generation scope, localize its human-readable summary using the resolved suite language. Keep the Conventional Commit type and stable scope/IDs in English, for example `docs(a-library): 更新图书管理规格基线` for `specLanguage: zh` and `docs(a-library): update the library specification baseline` for `specLanguage: en`. A current chat language does not override an existing suite's README declaration. The repository baseline initialization message remains the fixed English `chore(repo): initialize repository baseline`, because it is a repository setup record rather than a suite-language record. Commit-language selection does not grant Git, generation, design, execution, staging, or release approval.

Never apply a global string replacement to localize a Markdown record. Use the heading catalog or a template and keep parser anchors unchanged. `spec:check` reports common translated aliases such as `状态:`, `任务类型:`, `实现层:`, `追踪:`, `依赖:`, `设置:`, `步骤:`, `预期结果:`, and `最小证据:` as `canonical-anchor` diagnostics; it does not make optional fields mandatory.

The first write of every affected record must already use the resolved language for all new or rewritten human-readable content. Do not write an English or bilingual skeleton and then translate only headings, and do not delegate a preliminary write to a generator or worker before language resolution. Technical identifiers and canonical fields remain English in that first write. An explicit language migration is a separate bounded maintenance change; it may read existing records in the old language, but it must not be confused with a new suite's generation sequence.

## Template generation

Use the language-aware heading catalog in `repo-specs-document-set.md` when creating README, PRD, SRS, PDP/WBS, test-plan, progress, and ADR records. Lock the selected template language before the first record is written. Localize section headings, links, table labels, phase/task titles, and surrounding prose as a set; do not mix English and Chinese headings merely because the prompt contains technical English. Keep parser anchors such as `Phase`, `WBS ID`, `Status`, `Traceability`, `Dependencies`, `Setup`, `Procedure`, `Expected result`, and `Minimum proof` in canonical English unless a parser alias is explicitly implemented and covered by tests. Phase and task titles remain human-readable and follow `specLanguage`.

## Legacy transition

During migration, a README without `specLanguage` may be read by a diagnostic legacy heuristic and must produce a warning. The fallback does not write a declaration back or authorize a new specification. New generation should stop and request a language choice when the declaration is absent. Existing formal suites should be migrated in a separate scoped change before strict mode is enabled.

## Verification

- `npm run spec:charts -- <suite>` reads the README declaration and writes the resolved language to SVG `xml:lang`, `data-spec-language`, and metadata.
- `npm run spec:charts:check -- <suite>` verifies deterministic output after language-affecting README changes.
- `npm run spec:check -- <suite>` reports explicit declaration, chart-language conflicts, and high-confidence residual natural-language prose in the wrong language. During migration, legacy missing declarations and legacy chart metadata gaps are warnings; use `--strict-language` when a suite is ready to require the declaration and block detected content mismatches. This check deliberately abstains from short mixed-language lines and cannot prove write order, translation quality, or complete semantic localization.
