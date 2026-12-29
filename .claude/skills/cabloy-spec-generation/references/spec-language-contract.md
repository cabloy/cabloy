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

For an existing suite, inherit the current README declaration. A later prompt does not silently switch an established suite. A language switch is an explicit specification-maintenance change that must update the README, regenerate complete derived charts, and run the applicable audit.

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

This separation keeps parsers and traceability deterministic while making the planning material readable in the selected language.

## Template generation

Use the language-aware heading catalog in `repo-specs-document-set.md` when creating README, PRD, SRS, PDP/WBS, test-plan, progress, and ADR records. Localize section headings and surrounding prose as a set; do not mix English and Chinese headings merely because the prompt contains technical English. Keep parser anchors such as `Phase`, `WBS ID`, `Status`, `Traceability`, `Dependencies`, `Setup`, `Procedure`, `Expected result`, and `Minimum proof` in canonical English unless a parser alias is explicitly implemented and covered by tests. Phase and task titles remain human-readable and follow `specLanguage`.

## Legacy transition

During migration, a README without `specLanguage` may be read by a diagnostic legacy heuristic and must produce a warning. The fallback does not write a declaration back or authorize a new specification. New generation should stop and request a language choice when the declaration is absent. Existing formal suites should be migrated in a separate scoped change before strict mode is enabled.

## Verification

- `npm run spec:charts -- <suite>` reads the README declaration and writes the resolved language to SVG `xml:lang`, `data-spec-language`, and metadata.
- `npm run spec:charts:check -- <suite>` verifies deterministic output after language-affecting README changes.
- `npm run spec:check -- <suite>` reports explicit declaration and chart-language conflicts. During migration, legacy missing declarations and legacy chart metadata gaps are warnings; use `--strict-language` when a suite is ready to require the declaration.
