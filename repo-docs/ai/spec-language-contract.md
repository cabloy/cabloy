# Specification Language Contract

Cabloy suite specifications support two document languages: Chinese (`zh`) and English (`en`). The language is a planning-governance choice, not a Web route locale or a runtime user preference.

## Declare the language in the suite README

New suite specifications put one declaration in the front matter of `repo-specs/<suite>/README.md`:

```markdown
---
specLanguage: zh
---
```

Use `specLanguage: en` for English. Do not add conflicting declarations or rely on the number of Chinese characters in a document: package names, commands, paths, IDs, and technical terms can make a Chinese specification look English to a heuristic.

## How AI selects the language

For a new suite, an explicit prompt such as “请用中文生成规格” or “generate the specification in English” takes priority. An explicit user choice is next, followed by safe prompt-language detection. If the prompt is ambiguous, the AI should ask rather than silently choose.

For an existing suite, the AI inherits the current README declaration. Changing an established suite's language is an explicit specification-maintenance change; it updates the README and requires regenerated charts and the normal planning checks.

## What is localized

Titles, section headings, product and technical prose, table labels, and derived chart copy use the declared language. Gantt and burndown SVG titles, descriptions, status labels, accessible labels, and metadata follow the same value.

Canonical machine content remains English so that parsers and traceability stay stable:

- `Task kind`, `Traceability`, `Dependencies`, `Status`, `Setup`, `Procedure`, and similar fields;
- `PRD-*`, `SRS-*`, `WBS-*`, and `ATP-*` identifiers;
- commands, paths, package names, API paths, Resource identifiers, and code names.

New document sets should use a consistent localized heading set for README, PRD, SRS, PDP/WBS, test-plan, progress, and ADR records. The detailed English/Chinese heading catalog is maintained in the specification document-set reference. Parser anchors such as `Phase`, `WBS ID`, `Status`, `Traceability`, `Dependencies`, `Setup`, `Procedure`, `Expected result`, and `Minimum proof` remain canonical English; phase and task titles around those anchors follow the selected language.

## Legacy specifications

During migration, chart tooling may use a legacy character-count fallback for a README without `specLanguage`, but it emits a warning. The fallback is not a language authority and does not write a declaration automatically. New specifications should declare the language before generation; existing suites can be migrated in a separate scoped change.

## Checks

```bash
npm run spec:charts -- <suite>
npm run spec:charts:check -- <suite>
npm run spec:check -- <suite>
# After a suite has been migrated:
npm run spec:check -- <suite> --strict-language
```

The chart generator records the resolved language in the SVG root as `xml:lang` and `data-spec-language`, making language drift diagnosable without inspecting every visible label. During migration, `spec:check` warns about legacy missing declarations and chart metadata; explicit invalid declarations and conflicts fail the audit.
