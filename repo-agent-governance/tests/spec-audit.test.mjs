import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { auditPlanning } from '../tools/spec-audit/audit.mjs';
import { createNextWbsReport } from '../tools/spec-execution/next-wbs.mjs';

const CLI = fileURLToPath(new URL('../tools/spec-audit/audit.mjs', import.meta.url));
const NEXT_CLI = fileURLToPath(new URL('../tools/spec-execution/next-wbs.mjs', import.meta.url));
const BASELINE = {
  'README.md': '# Synthetic Planning\n\n[Product](./prd.md#requirements)\n',
  'prd.md':
    '# Product\n\n## Requirements\n\n### PRD-DEMO-01: Product outcome\n\nTraceability: `SRS-DEMO-01`\n',
  'srs.md':
    '# Technical Contracts\n\n### SRS-DEMO-01: Contract\n\nTraceability: `PRD-DEMO-01`, `WBS-DEMO-10-01`\n',
  'pdp-wbs.md':
    '# Delivery\n\n### Phase 10: Baseline\n\nDependencies: none.\n\n#### WBS-DEMO-10-01: Implement contract\n\nTraceability: `SRS-DEMO-01`, `ATP-DEMO-01`\n\nCompletion checks: inspect synthetic output.\n',
  'test-plan.md':
    '# Acceptance\n\n## Acceptance Scenarios\n\n### ATP-DEMO-01: Verify contract\n\nSetup: synthetic state.\n\nProcedure: inspect output.\n\nExpected result: contract holds.\n\nMinimum proof: redacted observation.\n\nTraceability: `WBS-DEMO-10-01`\n',
  'progress.md':
    '# Progress\n\n| WBS ID | Work item | Status |\n| --- | --- | --- |\n| WBS-DEMO-10-01 | Implement contract | not-started |\n',
  'decisions/0001-boundary.md': '# Boundary\n\nStatus: Proposed\n',
};

async function fixture(t, records = BASELINE) {
  const directory = await mkdtemp(resolve(tmpdir(), 'cabloy-spec-audit-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  for (const [file, markdown] of Object.entries(records)) {
    await mkdir(dirname(resolve(directory, file)), { recursive: true });
    await writeFile(resolve(directory, file), markdown);
  }
  return directory;
}

async function snapshot(directory, prefix = '') {
  const result = {};
  for (const entry of await readdir(resolve(directory, prefix), { withFileTypes: true })) {
    const file = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) Object.assign(result, await snapshot(directory, file));
    else result[file] = await readFile(resolve(directory, file), 'utf8');
  }
  return result;
}

function codes(result) {
  return result.diagnostics.map(diagnostic => diagnostic.code);
}

test('complete baseline checks exact traceability without treating a Proposed ADR as accepted', async t => {
  const directory = await fixture(t);
  const result = await auditPlanning(directory);
  assert.deepEqual(result.diagnostics, []);
  assert.equal(result.definitions, 4);
  assert.equal(result.ok, true);
  assert.match(result.limitations, /approval.*evidence authenticity/);
  assert.equal(result.gateSummary.structural.ok, true);
  assert.equal(result.gateSummary.semantic.ok, true);
  assert.equal(result.gateSummary.progress.ok, true);
  assert.equal(result.gateSummary.links.ok, true);
  assert.equal(result.warnings.length, 1);
  assert.equal(result.warnings[0].code, 'language-legacy');
});

test('explicit spec language passes and chart metadata must match it', async t => {
  const records = {
    ...BASELINE,
    'README.md': '---\nspecLanguage: en\n---\n# Planning\n',
    'implementation-gantt.svg': '<svg xml:lang="en" data-spec-language="en"></svg>',
    'implementation-burndown.svg': '<svg xml:lang="en" data-spec-language="en"></svg>',
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.deepEqual(result.warnings, []);
});

test('explicit Chinese language accepts localized prose with technical English identifiers', async t => {
  const records = {
    ...BASELINE,
    'README.md': '---\nspecLanguage: zh\n---\n# 规划\n',
    'prd.md':
      '# 产品需求\n\n## 产品目标\n\n### PRD-DEMO-01: 产品结果\n\n管理员可以查看当前租户中的图书。\n\nTraceability: `SRS-DEMO-01`\n',
    'srs.md':
      '# 系统契约\n\n### SRS-DEMO-01: 图书契约\n\n系统根据当前租户和用户权限返回图书。\n\nTraceability: `PRD-DEMO-01`, `WBS-DEMO-10-01`\n',
    'pdp-wbs.md':
      '# 交付计划\n\n### Phase 10: 建立基线\n\nDependencies: none.\n\n#### WBS-DEMO-10-01: 实现图书契约\n\nTasks:\n\n- 实现当前租户的图书读取。\n\nAcceptance checks:\n\n- 返回结果符合授权边界。\n\nTraceability: `SRS-DEMO-01`, `ATP-DEMO-01`.\n',
    'test-plan.md':
      '# 验收计划\n\n## Acceptance Scenarios\n\n### ATP-DEMO-01: 验证图书契约\n\nSetup: 使用合成图书。\n\nProcedure:\n\n- 请求当前租户中的图书。\n\nExpected result:\n\n- 只返回授权范围内的图书。\n\nMinimum proof: 保留脱敏结果。\n\nTraceability: `WBS-DEMO-10-01`.\n',
    'progress.md':
      '# 进度\n\n| WBS ID | 工作项 | Status |\n| --- | --- | --- |\n| WBS-DEMO-10-01 | 图书契约 | not-started |\n',
    'decisions/0001-boundary.md':
      '# 边界\n\n- **Status:** Proposed\n\n## 背景\n\n这是一个图书边界决策。\n',
  };
  const result = await auditPlanning(await fixture(t, records), { strictLanguage: true });
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.equal(result.warnings.filter(item => item.code === 'language-content').length, 0);
});

test('language-content warns by default and blocks strict mode for residual English prose in a Chinese suite', async t => {
  const records = {
    ...BASELINE,
    'README.md': '---\nspecLanguage: zh\n---\n# 规划\n',
    'srs.md':
      '# 系统契约\n\n### SRS-DEMO-01: Contract\n\nThe system returns the book for the active tenant and preserves server authoritative authorization boundaries. Traceability: `PRD-DEMO-01`, `WBS-DEMO-10-01`.\n',
  };
  const directory = await fixture(t, records);
  const legacy = await auditPlanning(directory);
  assert.equal(legacy.ok, true, JSON.stringify(legacy.diagnostics));
  assert.ok(
    legacy.warnings.some(item => item.code === 'language-content' && item.file === 'srs.md'),
  );
  const strict = await auditPlanning(directory, { strictLanguage: true });
  assert.equal(strict.ok, false);
  assert.ok(
    strict.diagnostics.some(item => item.code === 'language-content' && item.file === 'srs.md'),
  );
  assert.ok(
    strict.gateSummary.structural.diagnostics.some(item => item.code === 'language-content'),
  );
});

test('language-content keeps default audit compatible while strict JSON exposes a structural gate', async t => {
  const records = {
    ...BASELINE,
    'README.md': '---\nspecLanguage: zh\n---\n# 规划\n',
    'srs.md':
      '# 系统契约\n\n### SRS-DEMO-WEB-01: Public page\n\nThe public page returns the catalog for anonymous visitors and preserves authorization boundaries.\n',
  };
  const directory = await fixture(t, records);
  const result = await auditPlanning(directory, { lightweight: true, strictLanguage: true });
  assert.equal(result.ok, false);
  assert.equal(result.strictLanguage, true);
  assert.equal(result.gateSummary.structural.ok, false);
  assert.ok(
    result.gateSummary.structural.diagnostics.some(
      item => item.code === 'language-content' && item.file === 'srs.md',
    ),
  );
  assert.match(JSON.stringify(result), /language-content/);
});

test('language-content does not flag comments, fenced examples, or technical-only lines', async t => {
  const records = {
    ...BASELINE,
    'README.md': '---\nspecLanguage: zh\n---\n# 规划\n',
    'srs.md': [
      '# 系统契约',
      '',
      '### SRS-DEMO-01: 技术契约',
      '',
      'Traceability: `PRD-DEMO-01`, `WBS-DEMO-10-01`',
      '',
      '```text',
      'The system returns the book for the active tenant and preserves authorization boundaries.',
      '```',
      '',
      '<!-- The system returns the book for the active tenant and preserves authorization boundaries. -->',
      '',
      'npm run contract:generate:isolated -- library-book',
      '运行 npm run contract:generate:isolated -- library-book before final verification。',
      '',
      '系统根据当前租户返回图书。',
    ].join('\n'),
    'progress.md':
      '# 进度\n\n| WBS ID | 工作项 | Status |\n| --- | --- | --- |\n| WBS-DEMO-10-01 | 图书契约 | not-started |\n',
  };
  const result = await auditPlanning(await fixture(t, records), { strictLanguage: true });
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.equal(result.diagnostics.filter(item => item.code === 'language-content').length, 0);
});

test('anonymous Web locale URL policy is a warning by default and a strict diagnostic on request', async t => {
  const records = {
    ...BASELINE,
    'srs.md': `${BASELINE['srs.md']}\n### SRS-DEMO-WEB-01: Public catalog\n\nAnonymous rendering is public; if locale-aware public URLs are retained, decide later.\n`,
  };
  const directory = await fixture(t, records);
  const legacy = await auditPlanning(directory, { lightweight: true });
  assert.equal(legacy.ok, true, JSON.stringify(legacy.diagnostics));
  assert.ok(
    legacy.warnings.some(item => item.code === 'locale-policy' && item.id === 'SRS-DEMO-WEB-01'),
  );

  const strict = await auditPlanning(directory, { lightweight: true, strictLocale: true });
  assert.equal(strict.ok, false);
  assert.ok(
    strict.diagnostics.some(item => item.code === 'locale-policy' && item.id === 'SRS-DEMO-WEB-01'),
  );
});

const AWARE_POLICY = [
  'Locale URL policy: locale-aware',
  'Supported locale forms: `/:locale/catalog`, `/catalog`',
  'Default-locale URL: omitted',
  'URL-to-language mapping: URL locale selects the rendered language; an omitted locale selects en.',
].join('\n');
const NEUTRAL_POLICY = [
  'Locale URL policy: locale-neutral',
  'Locale-neutral reason: The product requires one canonical URL for a single-language catalogue.',
].join('\n');

test('anonymous Web locale gate rejects unresolved, empty and label-only declarations', async t => {
  const cases = [
    [
      'unresolved strategy',
      AWARE_POLICY.replace('locale-aware', 'TODO(confirm)'),
      'Locale URL policy',
    ],
    [
      'conditional strategy',
      AWARE_POLICY.replace('locale-aware', 'if locale-aware URLs are retained'),
      'Locale URL policy',
    ],
    [
      'empty forms',
      AWARE_POLICY.replace('`/:locale/catalog`, `/catalog`', ''),
      'Supported locale forms',
    ],
    [
      'placeholder forms',
      AWARE_POLICY.replace('`/:locale/catalog`, `/catalog`', 'TODO(confirm)'),
      'Supported locale forms',
    ],
    [
      'forms without URLs',
      AWARE_POLICY.replace('`/:locale/catalog`, `/catalog`', 'supported locale forms'),
      'Supported locale forms',
    ],
    ['empty default', AWARE_POLICY.replace('omitted', ''), 'Default-locale URL'],
    [
      'default label as value',
      AWARE_POLICY.replace('omitted', 'default-locale URL behavior'),
      'Default-locale URL',
    ],
    [
      'partially unresolved default',
      AWARE_POLICY.replace('omitted', 'omitted or TODO(confirm)'),
      'Default-locale URL',
    ],
    [
      'empty mapping',
      AWARE_POLICY.replace(
        'URL locale selects the rendered language; an omitted locale selects en.',
        '',
      ),
      'URL-to-language mapping',
    ],
    [
      'unresolved mapping',
      AWARE_POLICY.replace('an omitted locale selects en.', 'TODO(confirm)'),
      'URL-to-language mapping',
    ],
    [
      'neutral exception label',
      'Locale URL policy: locale-neutral URL exception',
      'Locale URL policy',
    ],
    ['neutral missing reason', 'Locale URL policy: locale-neutral', 'Locale-neutral reason'],
    [
      'neutral empty reason',
      'Locale URL policy: locale-neutral\nLocale-neutral reason:',
      'Locale-neutral reason',
    ],
    [
      'neutral label as reason',
      'Locale URL policy: locale-neutral\nLocale-neutral reason: exception',
      'Locale-neutral reason',
    ],
    [
      'neutral labels as reason',
      'Locale URL policy: locale-neutral\nLocale-neutral reason: reason: locale-neutral exception',
      'Locale-neutral reason',
    ],
    [
      'neutral URL exception as reason',
      'Locale URL policy: locale-neutral\nLocale-neutral reason: locale-neutral URL exception',
      'Locale-neutral reason',
    ],
    [
      'neutral Chinese placeholder',
      'Locale URL policy: locale-neutral\nLocale-neutral reason: 待确认',
      'Locale-neutral reason',
    ],
    [
      'neutral unresolved reason',
      NEUTRAL_POLICY.replace(/The product.*$/, 'TODO(confirm)'),
      'Locale-neutral reason',
    ],
    [
      'neutral placeholder within reason',
      `${NEUTRAL_POLICY} TODO(confirm)`,
      'Locale-neutral reason',
    ],
    ['duplicate policy', `${AWARE_POLICY}\nLocale URL policy: locale-neutral`, 'Locale URL policy'],
    [
      'duplicate required field',
      `${AWARE_POLICY}\nDefault-locale URL: TODO(confirm)`,
      'Default-locale URL',
    ],
    [
      'keyword-only prose',
      'Locale URL policy must cover supported locale forms, default-locale URL, and URL-to-language mapping.',
      'Locale URL policy',
    ],
    ['commented policy', `<!--\n${AWARE_POLICY}\n-->`, 'Locale URL policy'],
    ['example policy', `\`\`\`markdown\n${AWARE_POLICY}\n\`\`\``, 'Locale URL policy'],
  ];
  for (const [name, policy, field] of cases) {
    await t.test(name, async t => {
      const srs = `${BASELINE['srs.md']}\n### SRS-DEMO-WEB-01: Public catalog\n\nAnonymous rendering is public.\n${policy}\n`;
      const directory = await fixture(t, { ...BASELINE, 'srs.md': srs });
      const legacy = await auditPlanning(directory, { lightweight: true });
      const strict = await auditPlanning(directory, { lightweight: true, strictLocale: true });
      assert.equal(legacy.ok, true, JSON.stringify(legacy.diagnostics));
      assert.equal(strict.ok, false);
      const findings = strict.diagnostics.filter(item => item.code === 'locale-policy');
      assert.equal(findings.length, 1);
      assert.deepEqual(
        legacy.warnings.filter(item => item.code === 'locale-policy'),
        findings,
      );
      assert.deepEqual(strict.gateSummary.structural.diagnostics, findings);
      assert.equal(strict.warnings.filter(item => item.code === 'locale-policy').length, 0);
      assert.equal(findings[0].id, 'SRS-DEMO-WEB-01');
      assert.equal(findings[0].file, 'srs.md');
      assert.equal(
        findings[0].line,
        srs.split('\n').findIndex(line => line.startsWith('### SRS-DEMO-WEB-01')) + 1,
      );
      assert.ok(findings[0].message.includes(field), findings[0].message);
    });
  }
});

test('anonymous Web locale gate accepts explicit aware and reasoned neutral policies', async t => {
  const variants = [
    `### SRS-DEMO-WEB-01: Public catalog\n\n${AWARE_POLICY}`,
    `### SRS-DEMO-WEB-01: Public catalog\n\n${AWARE_POLICY}\nA locale-neutral exception was rejected.\nAnalytics: TODO(confirm)`,
    `- **SRS-DEMO-WEB-01**: A public page.\n${AWARE_POLICY.split('\n')
      .map(line => `  - **${line.replace(': ', ':** ')}`)
      .join('\n')}`,
    `### SRS-DEMO-WEB-01: Catalogue\n\nAudience: anonymous-web\n${NEUTRAL_POLICY}`,
    '- **SRS-DEMO-WEB-01**: 匿名页面。\n  Locale URL policy: `locale-neutral`\n  Locale-neutral reason: 产品仅提供中文页面，使用唯一公开地址。',
  ];
  for (const declaration of variants) {
    const directory = await fixture(t, {
      ...BASELINE,
      'srs.md': `${BASELINE['srs.md']}\n${declaration}\n`,
    });
    const result = await auditPlanning(directory, { lightweight: true, strictLocale: true });
    assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
    assert.equal(result.warnings.filter(item => item.code === 'locale-policy').length, 0);
  }
});

test('locale fields are declaration-local and do not impose a policy on private or Admin contracts', async t => {
  const srs = [
    BASELINE['srs.md'],
    '- **SRS-DEMO-WEB-01**: Public catalog.',
    '  Locale URL policy: locale-aware',
    '- **SRS-DEMO-WEB-02**: Public detail.',
    ...AWARE_POLICY.split('\n').map(line => `  ${line}`),
    '- **SRS-DEMO-WEB-03**: Authenticated My Loans; `requiresAuth: true`, `ssrProfile: session`.',
    '- **SRS-DEMO-WEB-04**: Navigation records anonymous behavior on login redirect.',
    '- **SRS-DEMO-ADMIN-01**: Admin cannot use anonymous access.',
    '- **SRS-DEMO-API-01**: Backend public projection.',
    '- **SRS-DEMO-WEB-05**: Catalogue.',
    '  Audience: anonymous-web',
    '',
  ].join('\n');
  const directory = await fixture(t, { ...BASELINE, 'srs.md': srs });
  const result = await auditPlanning(directory, { lightweight: true, strictLocale: true });
  assert.deepEqual(
    result.diagnostics.map(({ code, id }) => ({ code, id })),
    [
      { code: 'locale-policy', id: 'SRS-DEMO-WEB-01' },
      { code: 'locale-policy', id: 'SRS-DEMO-WEB-05' },
    ],
  );
});

test('language audit reports invalid declarations and chart conflicts', async t => {
  const records = {
    ...BASELINE,
    'README.md': '---\nspecLanguage: en\n---\n# Planning\n',
    'implementation-gantt.svg': '<svg xml:lang="zh" data-spec-language="zh"></svg>',
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.ok(codes(result).includes('language-chart'), JSON.stringify(result.diagnostics));
  assert.equal(result.ok, false);
  const invalid = await auditPlanning(
    await fixture(t, { ...BASELINE, 'README.md': '---\nspecLanguage: fr\n---\n# Planning\n' }),
  );
  assert.ok(codes(invalid).includes('language-declaration'), JSON.stringify(invalid.diagnostics));
});

test('canonical parser anchors reject translated field labels without requiring optional fields', async t => {
  const records = {
    ...BASELINE,
    'pdp-wbs.md': BASELINE['pdp-wbs.md'].replace('Traceability:', '追踪:'),
    'test-plan.md': BASELINE['test-plan.md'].replace('Setup:', '设置:'),
  };
  const result = await auditPlanning(await fixture(t, records));
  const diagnostics = result.diagnostics.filter(item => item.code === 'canonical-anchor');
  assert.equal(diagnostics.length, 2, JSON.stringify(result.diagnostics));
  assert.ok(
    diagnostics.some(item => item.file === 'pdp-wbs.md' && /Traceability/.test(item.message)),
  );
  assert.ok(diagnostics.some(item => item.file === 'test-plan.md' && /Setup/.test(item.message)));
});

test('strict language mode rejects legacy README declarations', async t => {
  const result = await auditPlanning(await fixture(t), { strictLanguage: true });
  assert.ok(codes(result).includes('language-declaration'), JSON.stringify(result.diagnostics));
  assert.equal(result.strictLanguage, true);
});

test('legacy chart language gaps remain warnings during migration', async t => {
  const result = await auditPlanning(
    await fixture(t, {
      ...BASELINE,
      'implementation-gantt.svg': '<svg></svg>',
    }),
  );
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.ok(result.warnings.some(item => item.code === 'language-chart-legacy'));
});

test('Resource field WBS tasks require a CRUD owner edge', async t => {
  const records = {
    ...BASELINE,
    'pdp-wbs.md': `${BASELINE['pdp-wbs.md'].replace(
      '#### WBS-DEMO-10-01: Implement contract',
      '#### WBS-DEMO-10-01: Add Resource field\n\nTask kind: resource-field\nResource owner: WBS-DEMO-10-02\nDependencies: none',
    )}\n#### WBS-DEMO-10-02: Create Resource\n\nTask kind: resource-crud\nDependencies: none\n`,
    'progress.md': `${BASELINE['progress.md']}| WBS-DEMO-10-02 | Create Resource | not-started |\n`,
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.ok(codes(result).includes('semantic-dependency'), JSON.stringify(result.diagnostics));
  assert.ok(!result.ok);
});

test('Resource lifecycle rejects mixed field consumers and duplicate declared capability ownership', async t => {
  const records = {
    ...BASELINE,
    'pdp-wbs.md': [
      '# Delivery',
      '',
      '### Phase 20: Resource',
      '',
      'Dependencies: none.',
      '',
      '#### WBS-DEMO-20-01: Create Resource',
      '',
      'Task kind: resource-crud',
      'Implementation layers: backend',
      'Capabilities owned: Book.resource',
      '',
      'Traceability: `SRS-DEMO-01`, `ATP-DEMO-01`',
      '',
      'Dependencies: none.',
      '',
      '#### WBS-DEMO-20-02: Add Resource fields',
      '',
      'Task kind: resource-field',
      'Resource owner: WBS-DEMO-20-01',
      'Implementation layers: backend, frontend',
      'Capabilities owned: Book.resource',
      '',
      'Traceability: `SRS-DEMO-01`, `ATP-DEMO-01`',
      '',
      'Dependencies: WBS-DEMO-20-01.',
      '',
      'Tasks:',
      '',
      '- Add backend fields and wire the frontend renderer.',
      '',
      'Acceptance checks:',
      '',
      '- The generated consumer renders the field.',
      '',
    ].join('\n'),
    'srs.md':
      '# Contracts\n\n- **SRS-DEMO-01**: Contract. Traceability: `PRD-DEMO-01`, `WBS-DEMO-20-01`, `WBS-DEMO-20-02`.\n',
    'prd.md': '# Product\n\n- **PRD-DEMO-01**: Outcome. Traceability: `SRS-DEMO-01`.\n',
    'test-plan.md':
      '# Acceptance\n\n## Acceptance Scenarios\n\n### ATP-DEMO-01: Verify\n\nSetup: synthetic state.\n\nProcedure: inspect output.\n\nExpected result: contract holds.\n\nMinimum proof: redacted observation.\n\nTraceability: `WBS-DEMO-20-02`.\n',
    'progress.md':
      '# Progress\n\n| WBS ID | Status |\n| --- | --- |\n| WBS-DEMO-20-01 | not-started |\n| WBS-DEMO-20-02 | not-started |\n',
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.ok(codes(result).includes('semantic-scope'), JSON.stringify(result.diagnostics));
  assert.ok(codes(result).includes('duplicate-ownership'), JSON.stringify(result.diagnostics));
  assert.ok(result.diagnostics.some(item => /resource-consumer task/.test(item.message)));
});

const PLANNING_GATE = {
  ...BASELINE,
  'srs.md': BASELINE['srs.md'].replace(', `WBS-DEMO-10-01`', ''),
  'test-plan.md': BASELINE['test-plan.md'].replace('Traceability: `WBS-DEMO-10-01`', ''),
  'pdp-wbs.md':
    '# Delivery\n\n### Phase 10: Baseline\n\nDependencies: none.\n\n#### WBS-DEMO-10-01: Review planning baseline\n\nTraceability mode: planning-baseline-review\n\nReview authority: [ADR](./decisions/0001-boundary.md).\n\nTasks:\n\n- Reconcile the whole requirements, contracts, work and acceptance catalogue.\n\nAcceptance checks:\n\n- Confirm the boundary ADR was accepted by its decision owner.\n',
  'decisions/0001-boundary.md':
    '# Boundary\n\n## Status\n\nAccepted.\n\n## Decision\n\nAccept the planning boundary.\n',
};

test('spec:check and spec:next reject the same initial a-library lifecycle defect', async t => {
  const records = {
    ...BASELINE,
    'pdp-wbs.md': [
      '# A Library Delivery Plan',
      '',
      '### Phase 20: Establish the Book Resource',
      '',
      'Dependencies: none.',
      '',
      '#### WBS-LIB-20-01: Generate the Book Resource CRUD baseline',
      '',
      'Task kind: resource-crud',
      'Implementation layers: backend',
      'Traceability: `SRS-DEMO-01`, `ATP-DEMO-01`',
      'Dependencies: none.',
      '',
      '#### WBS-LIB-20-02: Add Book fields and renderers',
      '',
      'Task kind: resource-field',
      'Resource owner: WBS-LIB-20-01',
      'Implementation layers: backend, frontend',
      'Traceability: `SRS-DEMO-01`, `ATP-DEMO-01`',
      'Dependencies: WBS-LIB-20-01.',
      '',
      'Tasks:',
      '',
      '- Add the backend contract and wire the frontend renderer.',
      '',
    ].join('\n'),
    'progress.md':
      '# Progress\n\n| WBS ID | Status |\n| --- | --- |\n| WBS-LIB-20-01 | not-started |\n| WBS-LIB-20-02 | not-started |\n',
  };
  const directory = await fixture(t, records);
  const audit = await auditPlanning(directory);
  const semanticMessages = audit.diagnostics
    .filter(item => item.code === 'semantic-scope')
    .map(item => item.message);
  assert.ok(semanticMessages.length);
  assert.throws(
    () =>
      createNextWbsReport({
        suite: 'a-library',
        wbs: records['pdp-wbs.md'],
        progress: records['progress.md'],
      }),
    error => semanticMessages.every(message => error.message.includes(message)),
  );
  const auditCli = spawnSync(process.execPath, [CLI, directory, '--format', 'json'], {
    encoding: 'utf8',
  });
  const nextCli = spawnSync(process.execPath, [NEXT_CLI, directory, '--json'], {
    encoding: 'utf8',
  });
  assert.equal(auditCli.status, 1);
  assert.equal(nextCli.status, 1);
  assert.deepEqual(
    JSON.parse(auditCli.stdout)
      .diagnostics.filter(item => item.code === 'semantic-scope')
      .map(item => item.message),
    semanticMessages,
  );
  assert.ok(semanticMessages.every(message => nextCli.stderr.includes(message)));
});

test('explicit planning-baseline gate omits only its WBS adjacency checks', async t => {
  const result = await auditPlanning(await fixture(t, PLANNING_GATE));
  assert.deepEqual(
    result.diagnostics.map(diagnostic => [diagnostic.id, diagnostic.code]),
    [
      ['SRS-DEMO-01', 'traceability-outgoing'],
      ['ATP-DEMO-01', 'traceability-incoming'],
    ],
  );
  assert.equal(result.ok, false);
});

test('a planning gate coexists with a fully connected product chain', async t => {
  const records = {
    ...BASELINE,
    'pdp-wbs.md': `${PLANNING_GATE['pdp-wbs.md']}\n#### WBS-DEMO-10-02: Implement contract\n\nTraceability: \`SRS-DEMO-01\`, \`ATP-DEMO-01\`.\n`,
    'srs.md': BASELINE['srs.md'].replace('WBS-DEMO-10-01', 'WBS-DEMO-10-02'),
    'test-plan.md': BASELINE['test-plan.md'].replace('WBS-DEMO-10-01', 'WBS-DEMO-10-02'),
    'progress.md': `${BASELINE['progress.md']}| WBS-DEMO-10-02 | Implement contract | not-started |\n`,
    'decisions/0001-boundary.md': PLANNING_GATE['decisions/0001-boundary.md'],
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.deepEqual(result.diagnostics, []);
  assert.equal(result.ok, true);
});

test('planning closure and baseline traceability classification remain independent', async t => {
  const records = {
    ...BASELINE,
    'pdp-wbs.md': `${PLANNING_GATE['pdp-wbs.md']}\n#### WBS-DEMO-10-02: Implement contract\n\nTraceability: \`SRS-DEMO-01\`, \`ATP-DEMO-01\`.\n`,
    'srs.md': BASELINE['srs.md'].replace('WBS-DEMO-10-01', 'WBS-DEMO-10-02'),
    'test-plan.md': BASELINE['test-plan.md'].replace('WBS-DEMO-10-01', 'WBS-DEMO-10-02'),
    'progress.md': `${BASELINE['progress.md'].replace('not-started |', 'planning-complete |')}| WBS-DEMO-10-02 | Implement contract | not-started |\n`,
    'decisions/0001-boundary.md': PLANNING_GATE['decisions/0001-boundary.md'],
  };
  const missingMode = await auditPlanning(await fixture(t, records));
  assert.deepEqual(codes(missingMode), ['completion-mode']);
  const withMode = {
    ...records,
    'pdp-wbs.md': records['pdp-wbs.md'].replace(
      'Traceability mode: planning-baseline-review',
      'Traceability mode: planning-baseline-review\n\nCompletion mode: planning-only.',
    ),
  };
  const eligible = await auditPlanning(await fixture(t, withMode));
  assert.equal(eligible.ok, true, JSON.stringify(eligible.diagnostics));
  const invalidGate = await auditPlanning(
    await fixture(t, {
      ...withMode,
      'pdp-wbs.md': withMode['pdp-wbs.md'].replace(
        'Traceability mode: planning-baseline-review',
        'Traceability mode: unknown',
      ),
    }),
  );
  assert.ok(codes(invalidGate).includes('traceability-mode'));
  assert.ok(!codes(invalidGate).includes('completion-mode'));
});

test('planning review accepts existing and legacy accepted ADR status formats', async t => {
  for (const status of [
    '## Status\n\nAccepted.\n',
    '## Status\n\nAccepted\n',
    '- **Status:** Accepted\n',
  ]) {
    await t.test(status.trim().replace(/\n/g, ' '), async subtest => {
      const records = {
        ...PLANNING_GATE,
        'decisions/0001-boundary.md': `# Boundary\n\n${status}`,
      };
      const result = await auditPlanning(await fixture(subtest, records));
      assert.ok(!codes(result).includes('traceability-mode'), JSON.stringify(result.diagnostics));
    });
  }
});

test('baseline review prose may refer to the work catalogue without doing delivery work', async t => {
  const records = {
    ...PLANNING_GATE,
    'pdp-wbs.md': PLANNING_GATE['pdp-wbs.md'].replace(
      '- Reconcile the whole requirements, contracts, work and acceptance catalogue.',
      '- Review the implementation plan, build risks and migration strategy as planning inputs.',
    ),
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.ok(!codes(result).includes('traceability-mode'), JSON.stringify(result.diagnostics));
});

test('baseline classification must be declared inside a bounded Phase 10 WBS task', async t => {
  const cases = [
    [
      'unknown',
      { 'pdp-wbs.md': PLANNING_GATE['pdp-wbs.md'].replace('planning-baseline-review', 'skip') },
    ],
    [
      'duplicate',
      {
        'pdp-wbs.md': PLANNING_GATE['pdp-wbs.md'].replace(
          'Tasks:',
          'Traceability mode: planning-baseline-review\n\nTasks:',
        ),
      },
    ],
    ['wrong phase', { 'pdp-wbs.md': PLANNING_GATE['pdp-wbs.md'].replace('Phase 10', 'Phase 20') }],
    ['no tasks', { 'pdp-wbs.md': PLANNING_GATE['pdp-wbs.md'].replace('Tasks:', 'Work:') }],
    [
      'no checks',
      { 'pdp-wbs.md': PLANNING_GATE['pdp-wbs.md'].replace('Acceptance checks:', 'Proof:') },
    ],
    [
      'mixed scope',
      {
        'pdp-wbs.md': `${PLANNING_GATE['pdp-wbs.md']}\n- Implement SRS-DEMO-01 through ATP-DEMO-01.\n`,
      },
    ],
    [
      'no authority',
      { 'pdp-wbs.md': PLANNING_GATE['pdp-wbs.md'].replace('Review authority:', 'Reviewer:') },
    ],
    [
      'unaccepted authority',
      {
        'decisions/0001-boundary.md': PLANNING_GATE['decisions/0001-boundary.md'].replace(
          'Accepted.',
          'Proposed.',
        ),
      },
    ],
    [
      'implementation in title',
      {
        'pdp-wbs.md': PLANNING_GATE['pdp-wbs.md'].replace(
          'Review planning baseline',
          'Review baseline and implement SRS-DEMO-01',
        ),
      },
    ],
    [
      'release task',
      {
        'pdp-wbs.md': PLANNING_GATE['pdp-wbs.md'].replace(
          '- Reconcile the whole requirements, contracts, work and acceptance catalogue.',
          '- Review the baseline and release the feature.',
        ),
      },
    ],
    [
      'implementation task',
      {
        'pdp-wbs.md': PLANNING_GATE['pdp-wbs.md'].replace(
          '- Reconcile the whole requirements, contracts, work and acceptance catalogue.',
          '- Review the baseline and implement the feature.',
        ),
      },
    ],
    [
      'implementation acceptance check',
      {
        'pdp-wbs.md': PLANNING_GATE['pdp-wbs.md'].replace(
          '- Confirm the boundary ADR was accepted by its decision owner.',
          '- Confirm the boundary ADR was accepted and deploy the feature.',
        ),
      },
    ],
    ...['Build the checkout backend.', 'Create a service.', 'Run a migration.'].map(instruction => [
      instruction,
      {
        'pdp-wbs.md': PLANNING_GATE['pdp-wbs.md'].replace(
          '- Reconcile the whole requirements, contracts, work and acceptance catalogue.',
          `- ${instruction}`,
        ),
      },
    ]),
    [
      'unmapped contract in title',
      {
        'pdp-wbs.md': PLANNING_GATE['pdp-wbs.md'].replace(
          'Review planning baseline',
          'Review planning baseline for SRS-DEMO-01',
        ),
      },
    ],
    [
      'contradictory ADR statuses',
      {
        'decisions/0001-boundary.md': '## Status\n\nAccepted.\n\n- **Status:** Proposed\n',
      },
    ],
    [
      'ADR status inside unrelated section',
      {
        'decisions/0001-boundary.md': '# Boundary\n\n## Background\n\n- **Status:** Accepted\n',
      },
    ],
    ['mapped from SRS', { 'srs.md': BASELINE['srs.md'] }],
    ['mapped to ATP', { 'test-plan.md': BASELINE['test-plan.md'] }],
    [
      'misplaced',
      {
        'README.md': `${PLANNING_GATE['README.md']}\nTraceability mode: planning-baseline-review\n`,
      },
    ],
    [
      'competing exception',
      {
        'pdp-wbs.md': PLANNING_GATE['pdp-wbs.md'].replace(
          'Tasks:',
          'Traceability exception: authority-only — Review the whole baseline.\n\nTasks:',
        ),
      },
    ],
  ];
  for (const [name, changed] of cases) {
    await t.test(name, async subtest => {
      const result = await auditPlanning(await fixture(subtest, { ...PLANNING_GATE, ...changed }));
      assert.ok(codes(result).includes('traceability-mode'), JSON.stringify(result.diagnostics));
      if (name !== 'misplaced' && name !== 'mapped from SRS') {
        assert.ok(
          result.diagnostics.some(
            diagnostic =>
              diagnostic.id === 'WBS-DEMO-10-01' && diagnostic.code === 'traceability-incoming',
          ),
        );
      }
      if (name !== 'misplaced' && name !== 'mapped to ATP' && name !== 'competing exception') {
        assert.ok(
          result.diagnostics.some(
            diagnostic =>
              diagnostic.id === 'WBS-DEMO-10-01' && diagnostic.code === 'traceability-outgoing',
          ),
        );
      }
    });
  }
});

test('ordinary unmapped WBS retains its adjacency diagnostics beside a planning gate', async t => {
  const records = {
    ...PLANNING_GATE,
    'pdp-wbs.md': `${PLANNING_GATE['pdp-wbs.md']}\n#### WBS-DEMO-10-02: Implement item\n\nTasks:\n\n- Implement the item.\n`,
    'progress.md': `${PLANNING_GATE['progress.md']}| WBS-DEMO-10-02 | Implement item | not-started |\n`,
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.deepEqual(
    result.diagnostics
      .filter(diagnostic => diagnostic.id === 'WBS-DEMO-10-02')
      .map(diagnostic => diagnostic.code),
    ['traceability-incoming', 'traceability-outgoing'],
  );
});

test('canonical atomic bullets carry their own inline traceability', async t => {
  const records = {
    ...BASELINE,
    'prd.md':
      '# Product\n\n## Requirements\n\n- **PRD-DEMO-01**: Product outcome. Traceability: `SRS-DEMO-01`.\n',
    'srs.md':
      '# Technical Contracts\n\n- **SRS-DEMO-01**: Contract. Traceability: `PRD-DEMO-01`, `WBS-DEMO-10-01`.\n',
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
});

test('explicit four-column matrix supplies exact adjacent traceability', async t => {
  const records = Object.fromEntries(
    Object.entries(BASELINE).map(([file, value]) => [
      file,
      value.replace(/^Traceability:.*\n/gm, ''),
    ]),
  );
  records['README.md'] +=
    '\n| PRD | SRS | WBS | ATP |\n| --- | --- | --- | --- |\n| PRD-DEMO-01 | SRS-DEMO-01 | WBS-DEMO-10-01 | ATP-DEMO-01 |\n';
  const result = await auditPlanning(await fixture(t, records));
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
});

test('ordinary co-occurrence and wildcard matrices cannot manufacture traceability', async t => {
  const records = Object.fromEntries(
    Object.entries(BASELINE).map(([file, value]) => [
      file,
      value.replace(/^Traceability:.*\n/gm, ''),
    ]),
  );
  records['README.md'] +=
    '\nPRD-DEMO-01 SRS-DEMO-01 WBS-DEMO-10-01 ATP-DEMO-01\n\n| PRD | SRS | WBS | ATP |\n| --- | --- | --- | --- |\n| PRD-DEMO-* | SRS-DEMO-* | WBS-DEMO-* | ATP-DEMO-* |\n';
  const result = await auditPlanning(await fixture(t, records));
  assert.equal(result.ok, false);
  assert.equal(
    result.diagnostics.filter(diagnostic => diagnostic.code.startsWith('traceability-')).length,
    6,
  );
});

test('technical-only SRS exempts its PRD parent, not its WBS successor', async t => {
  const records = {
    ...BASELINE,
    'srs.md':
      '# Contracts\n\n- **SRS-DEMO-01**: Test hygiene. Traceability exception: technical-only — Repository fixture policy owns cleanup.\n\nTraceability: `WBS-DEMO-10-01`\n\n- **SRS-DEMO-02**: Product contract. Traceability: `PRD-DEMO-01`, `WBS-DEMO-10-01`.\n',
    'prd.md': BASELINE['prd.md'].replace('`SRS-DEMO-01`', '`SRS-DEMO-02`'),
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.deepEqual(result.diagnostics, []);
  const withoutException = {
    ...records,
    'srs.md': records['srs.md'].replace(
      ' Traceability exception: technical-only — Repository fixture policy owns cleanup.',
      '',
    ),
  };
  const missingParent = await auditPlanning(await fixture(t, withoutException));
  assert.ok(
    missingParent.diagnostics.some(
      diagnostic => diagnostic.id === 'SRS-DEMO-01' && diagnostic.code === 'traceability-incoming',
    ),
  );
  const missingSuccessor = await auditPlanning(
    await fixture(t, {
      ...records,
      'srs.md': records['srs.md'].replace('Traceability: `WBS-DEMO-10-01`\n', ''),
      'pdp-wbs.md': records['pdp-wbs.md'].replace('`SRS-DEMO-01`, ', ''),
    }),
  );
  assert.ok(
    missingSuccessor.diagnostics.some(
      diagnostic => diagnostic.id === 'SRS-DEMO-01' && diagnostic.code === 'traceability-outgoing',
    ),
  );
});

test('authority-only WBS exempts its ATP successor, not its SRS parent', async t => {
  const records = {
    ...BASELINE,
    'pdp-wbs.md': `${BASELINE['pdp-wbs.md']}\n#### WBS-DEMO-10-02: Review baseline\n\nTraceability exception: authority-only — Retain the baseline review disposition.\n\nTraceability: \`SRS-DEMO-01\`.\n`,
    'progress.md': `${BASELINE['progress.md']}| WBS-DEMO-10-02 | Review | not-started |\n`,
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.deepEqual(result.diagnostics, []);
  const withoutException = {
    ...records,
    'pdp-wbs.md': records['pdp-wbs.md'].replace(
      'Traceability exception: authority-only — Retain the baseline review disposition.\n\n',
      '',
    ),
  };
  const missingSuccessor = await auditPlanning(await fixture(t, withoutException));
  assert.ok(
    missingSuccessor.diagnostics.some(
      diagnostic =>
        diagnostic.id === 'WBS-DEMO-10-02' && diagnostic.code === 'traceability-outgoing',
    ),
  );
  const missingParent = await auditPlanning(
    await fixture(t, {
      ...records,
      'pdp-wbs.md': records['pdp-wbs.md'].replace('Traceability: `SRS-DEMO-01`.\n', ''),
    }),
  );
  assert.ok(
    missingParent.diagnostics.some(
      diagnostic =>
        diagnostic.id === 'WBS-DEMO-10-02' && diagnostic.code === 'traceability-incoming',
    ),
  );
});

test('malformed, repeated and wrong-kind exceptions fail closed', async t => {
  const invalid = [
    'Traceability exception: technical-only —',
    'Traceability exception: technical-only — !',
    'Traceability exception: unknown — Rationale.',
    'Traceability exception: authority-only — Rationale.',
    'Traceability exception: technical-only — Rationale. Traceability exception: technical-only — Again.',
  ];
  for (const field of invalid) {
    const records = {
      ...BASELINE,
      'srs.md': BASELINE['srs.md'].replace(
        '### SRS-DEMO-01: Contract\n',
        `- **SRS-DEMO-01**: Contract. ${field}\n`,
      ),
    };
    const result = await auditPlanning(await fixture(t, records));
    assert.ok(
      result.diagnostics.some(diagnostic => diagnostic.code === 'traceability-exception'),
      field,
    );
  }
  const wrongWbs = {
    ...BASELINE,
    'pdp-wbs.md': BASELINE['pdp-wbs.md'].replace(
      'Completion checks:',
      'Traceability exception: technical-only — Not an SRS.\n\nCompletion checks:',
    ),
  };
  assert.ok(
    codes(await auditPlanning(await fixture(t, wrongWbs))).includes('traceability-exception'),
  );
});

test('an exception outside its own declaration cannot exempt a missing link', async t => {
  const records = {
    ...BASELINE,
    'srs.md':
      '# Contracts\n\nTraceability exception: technical-only — Preamble.\n\n- **SRS-DEMO-02**: Unmapped contract.\n- **SRS-DEMO-01**: Contract. Traceability exception: technical-only — Different record.\n\nTraceability: `PRD-DEMO-01`, `WBS-DEMO-10-01`\n',
    'pdp-wbs.md': `${BASELINE['pdp-wbs.md'].replace(
      'Dependencies: none.',
      'Dependencies: none.\n\nTraceability exception: authority-only — Phase preamble.',
    )}\n#### WBS-DEMO-10-02: Unmapped task\n`,
    'progress.md': `${BASELINE['progress.md']}| WBS-DEMO-10-02 | Unmapped | not-started |\n`,
  };
  const result = await auditPlanning(await fixture(t, records));
  for (const [id, code] of [
    ['SRS-DEMO-02', 'traceability-incoming'],
    ['WBS-DEMO-10-02', 'traceability-outgoing'],
  ]) {
    assert.ok(
      result.diagnostics.some(diagnostic => diagnostic.id === id && diagnostic.code === code),
    );
  }
  assert.ok(result.diagnostics.some(diagnostic => diagnostic.code === 'traceability-exception'));
});

test('classified gates retain reference and completed-prerequisite checks', async t => {
  const records = {
    ...BASELINE,
    'pdp-wbs.md': `${BASELINE['pdp-wbs.md']}\n#### WBS-DEMO-10-02: Review gate\n\nDependencies: WBS-DEMO-10-01.\n\nTraceability exception: authority-only — Retain the review disposition.\n\nTraceability: \`SRS-DEMO-01\`.\n\nReview \`SRS-MISSING-01\`.\n`,
    'progress.md': `${BASELINE['progress.md']}| WBS-DEMO-10-02 | Review | verified |\n`,
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.ok(
    result.diagnostics.some(
      diagnostic => diagnostic.code === 'undefined-reference' && diagnostic.id === 'SRS-MISSING-01',
    ),
  );
  assert.ok(
    result.diagnostics.some(
      diagnostic => diagnostic.code === 'dependency-state' && diagnostic.id === 'WBS-DEMO-10-02',
    ),
  );
  assert.ok(
    !result.diagnostics.some(
      diagnostic =>
        diagnostic.code === 'traceability-outgoing' && diagnostic.id === 'WBS-DEMO-10-02',
    ),
  );
});

test('fences and comments cannot annotate a definition', async t => {
  const records = {
    ...BASELINE,
    'pdp-wbs.md': `${BASELINE['pdp-wbs.md']}\n#### WBS-DEMO-10-02: Review gate\n\nTraceability: \`SRS-DEMO-01\`.\n\n\`\`\`md\nTraceability exception: authority-only — Example only.\n\`\`\`\n\n<!-- Traceability exception: authority-only — Not authority. -->\n`,
    'progress.md': `${BASELINE['progress.md']}| WBS-DEMO-10-02 | Review | not-started |\n`,
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.ok(
    result.diagnostics.some(
      diagnostic =>
        diagnostic.code === 'traceability-outgoing' && diagnostic.id === 'WBS-DEMO-10-02',
    ),
  );
  assert.ok(!codes(result).includes('traceability-exception'));
});

test('lightweight records do not require absent baseline files or charts', async t => {
  const directory = await fixture(t, {
    'README.md': '# Lightweight\n',
    'prd.md': '### PRD-DEMO-01: Bounded outcome\n',
  });
  const before = await snapshot(directory);
  const result = await auditPlanning(directory, { lightweight: true });
  assert.equal(result.ok, true);
  assert.equal(result.mode, 'lightweight');
  assert.match(result.coverage, /full-chain coverage not checked/);
  assert.deepEqual(result.omittedRecords, ['srs.md', 'pdp-wbs.md', 'test-plan.md', 'progress.md']);
  assert.deepEqual(await snapshot(directory), before);
  const complete = await auditPlanning(directory);
  assert.ok(codes(complete).includes('missing-record'));
  assert.ok(codes(complete).includes('missing-adr'));
});

test('optional records are audited; fences, comments and evidence files are not authority', async t => {
  const records = {
    ...BASELINE,
    'rollout.md':
      '# Rollout\n\nUse `ATP-MISSING-01`.\n\n```md\n### ATP-EXAMPLE-01: Example\n```\n<!-- PRD-COMMENT-01 -->\n',
    'evidence/run.md': 'PRD-EVIDENCE-01\n',
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.deepEqual(
    result.diagnostics
      .filter(diagnostic => diagnostic.code === 'undefined-reference')
      .map(diagnostic => [diagnostic.file, diagnostic.line, diagnostic.id]),
    [['rollout.md', 3, 'ATP-MISSING-01']],
  );
});

test('a mention or evidence table is not a formal ATP declaration', async t => {
  const records = {
    ...BASELINE,
    'test-plan.md':
      '# Proof\n\n| ATP ID | Evidence | Status |\n| --- | --- | --- |\n| ATP-DEMO-01 | synthetic | verified |\n',
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.ok(codes(result).includes('missing-definition'));
  assert.ok(
    result.diagnostics.some(
      diagnostic => diagnostic.id === 'ATP-DEMO-01' && diagnostic.code === 'undefined-reference',
    ),
  );
});

test('duplicate formal definitions and duplicate progress rows retain diagnostic provenance', async t => {
  const records = {
    ...BASELINE,
    'prd.md': `${BASELINE['prd.md']}\n### PRD-DEMO-01: Duplicate\n`,
    'progress.md': `${BASELINE['progress.md']}| WBS-DEMO-10-01 | Duplicate | verified |\n`,
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.ok(
    result.diagnostics.some(
      diagnostic => diagnostic.file === 'prd.md' && /Duplicate.*line/.test(diagnostic.message),
    ),
  );
  assert.ok(
    result.diagnostics.some(
      diagnostic => diagnostic.file === 'progress.md' && /Duplicate.*line/.test(diagnostic.message),
    ),
  );
});

test('progress omissions, extras and explicit WBS status conflicts are structural failures', async t => {
  const records = {
    ...BASELINE,
    'pdp-wbs.md': `${BASELINE['pdp-wbs.md']}\nStatus: in-progress\n\n#### WBS-DEMO-10-02: Additional task\n\nDependencies: none.\n`,
    'progress.md': `${BASELINE['progress.md']}| WBS-DEMO-99-01 | Unknown | not-started |\n`,
  };
  const result = await auditPlanning(await fixture(t, records));
  for (const code of ['missing-progress', 'unknown-progress', 'status-conflict'])
    assert.ok(codes(result).includes(code), code);
});

test('completed tasks cannot hide unfinished recorded prerequisites', async t => {
  const records = {
    ...BASELINE,
    'pdp-wbs.md': `${BASELINE['pdp-wbs.md']}\n#### WBS-DEMO-10-02: Dependent task\n\nDependencies: WBS-DEMO-10-01.\n`,
    'progress.md': `${BASELINE['progress.md']}| WBS-DEMO-10-02 | Dependent | verified |\n`,
  };
  const result = await auditPlanning(await fixture(t, records), { lightweight: true });
  assert.ok(
    result.diagnostics.some(
      diagnostic => diagnostic.id === 'WBS-DEMO-10-02' && diagnostic.code === 'dependency-state',
    ),
  );
});

test('planning-complete requires a task-local mode in full and lightweight audits', async t => {
  const progress = BASELINE['progress.md'].replace('not-started |', 'planning-complete |');
  for (const lightweight of [false, true]) {
    const rejected = await auditPlanning(
      await fixture(t, { ...BASELINE, 'progress.md': progress }),
      { lightweight },
    );
    assert.ok(codes(rejected).includes('completion-mode'));
    const approved = await auditPlanning(
      await fixture(t, {
        ...BASELINE,
        'pdp-wbs.md': BASELINE['pdp-wbs.md'].replace(
          'Completion checks:',
          'Completion mode: planning-only.\n\nCompletion checks:',
        ),
        'progress.md': progress,
      }),
      { lightweight },
    );
    assert.equal(approved.ok, true, JSON.stringify(approved.diagnostics));
  }
});

test('planning-complete prerequisites allow recorded closure but never unblock successors', async t => {
  const wbs = `${BASELINE['pdp-wbs.md'].replace('Completion checks:', 'Completion mode: planning-only.\n\nCompletion checks:')}\n#### WBS-DEMO-10-02: Dependent review\n\nDependencies: WBS-DEMO-10-01.\n\nTraceability exception: authority-only — Retain the review decision.\n\nTraceability: \`SRS-DEMO-01\`.\n`;
  const progress = `${BASELINE['progress.md'].replace('not-started |', 'planning-complete |')}| WBS-DEMO-10-02 | Dependent | planning-complete |\n`;
  const records = { ...BASELINE, 'pdp-wbs.md': wbs, 'progress.md': progress };
  const completed = await auditPlanning(await fixture(t, records));
  assert.ok(codes(completed).includes('completion-mode'));
  assert.ok(!codes(completed).includes('dependency-state'));
  const blocked = await auditPlanning(
    await fixture(t, {
      ...records,
      'progress.md': progress.replace('Dependent | planning-complete', 'Dependent | blocked'),
    }),
  );
  assert.ok(!codes(blocked).includes('dependency-state'));
  assert.ok(!codes(blocked).includes('completion-mode'));
  const unfinished = await auditPlanning(
    await fixture(t, {
      ...records,
      'progress.md': progress.replace('planning-complete |', 'implementation-complete |'),
    }),
  );
  assert.ok(codes(unfinished).includes('dependency-state'));
  const waived = await auditPlanning(
    await fixture(t, {
      ...records,
      'progress.md': progress.replace('planning-complete |', 'waived |'),
    }),
  );
  assert.ok(codes(waived).includes('dependency-state'));
  const noMode = await auditPlanning(
    await fixture(t, {
      ...records,
      'pdp-wbs.md': wbs.replace('Completion mode: planning-only.\n\n', ''),
    }),
  );
  assert.ok(codes(noMode).includes('completion-mode'));
  assert.ok(codes(noMode).includes('dependency-state'));
});

test('local Markdown destinations, fragments and reference links are checked', async t => {
  const records = {
    ...BASELINE,
    'rollout.md':
      '# Rollout\n\n[Missing](./absent.md)\n[Bad fragment](./prd.md#absent)\n[Good][product]\n[Unknown][missing]\n\n[product]: ./prd.md#requirements\n\nPlanned source: `zova/src/target/new.ts`.\n',
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.deepEqual(
    result.diagnostics.map(diagnostic => [diagnostic.code, diagnostic.line]),
    [
      ['link-target', 3],
      ['link-fragment', 4],
      ['link-reference', 6],
    ],
  );
});

test('link destinations are not authority references but labels and prose remain audited', async t => {
  const records = {
    ...BASELINE,
    'rollout.md':
      '# Rollout\n\n[WBS-MISSING-01](./evidence/WBS-DEMO-10-01-current-source.md) and `ATP-MISSING-01`.\n\n![SRS-MISSING-01](<./evidence/WBS-DEMO-10-01-image.md>)\n\n[WBS-DEMO-10-01][proof]\n\n[proof]: ./evidence/WBS-DEMO-10-01-referenced.md\n',
    'evidence/WBS-DEMO-10-01-current-source.md': '# Current source\n',
    'evidence/WBS-DEMO-10-01-image.md': '# Image\n',
    'evidence/WBS-DEMO-10-01-referenced.md': '# Referenced\n',
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.deepEqual(
    result.diagnostics.map(diagnostic => [
      diagnostic.code,
      diagnostic.file,
      diagnostic.line,
      diagnostic.id,
    ]),
    [
      ['undefined-reference', 'rollout.md', 3, 'ATP-MISSING-01'],
      ['undefined-reference', 'rollout.md', 3, 'WBS-MISSING-01'],
      ['undefined-reference', 'rollout.md', 5, 'SRS-MISSING-01'],
    ],
  );
});

test('destination masking preserves local link and reference diagnostics', async t => {
  const records = {
    ...BASELINE,
    'rollout.md':
      '# Rollout\n\n[Missing](./evidence/WBS-DEMO-10-01-missing.md)\n[Bad fragment](./evidence/WBS-DEMO-10-01-existing.md#absent)\n[Good fragment](./evidence/WBS-DEMO-10-01-existing.md#present)\n[Bad encoding](./evidence/WBS-DEMO-10-01-%ZZ.md)\n[Undefined][missing]\n\n[unused]: <./evidence/WBS-DEMO-10-01-unused.md>\n',
    'evidence/WBS-DEMO-10-01-existing.md': '# Present\n',
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.deepEqual(
    result.diagnostics.map(diagnostic => [diagnostic.code, diagnostic.line]),
    [
      ['link-target', 3],
      ['link-fragment', 4],
      ['link-format', 6],
      ['link-reference', 7],
    ],
  );
});

test('exact range endpoints do not masquerade as exact traceability', async t => {
  const records = {
    ...BASELINE,
    'prd.md': BASELINE['prd.md'].replace('`SRS-DEMO-01`', '`SRS-DEMO-01` through `SRS-DEMO-01`'),
  };
  // Remove the reverse PRD mapping so the ambiguous range is the sole proposed edge.
  records['srs.md'] = records['srs.md'].replace('`PRD-DEMO-01`, ', '');
  const result = await auditPlanning(await fixture(t, records));
  assert.ok(
    result.diagnostics.some(
      diagnostic => diagnostic.code === 'traceability-outgoing' && diagnostic.id === 'PRD-DEMO-01',
    ),
  );
});

test('definition body boundaries prevent another requirement from supplying an earlier mapping', async t => {
  const records = {
    ...BASELINE,
    'prd.md':
      '# Product\n\n## Requirements\n\n### PRD-DEMO-02: Unmapped\n\n### PRD-DEMO-01: Mapped\n\nTraceability: `SRS-DEMO-01`\n',
  };
  const result = await auditPlanning(await fixture(t, records));
  assert.ok(
    result.diagnostics.some(
      diagnostic => diagnostic.id === 'PRD-DEMO-02' && diagnostic.code === 'traceability-outgoing',
    ),
  );
  assert.ok(!result.diagnostics.some(diagnostic => diagnostic.id === 'PRD-DEMO-01'));
});

test('CLI emits deterministic JSON, exits nonzero on gaps and never writes planning files', async t => {
  const directory = await fixture(t, { 'README.md': '# Bounded\n\nATP-MISSING-01\n' });
  const before = await snapshot(directory);
  const args = [CLI, directory, '--lightweight', '--format', 'json'];
  const first = spawnSync(process.execPath, args, { encoding: 'utf8' });
  const second = spawnSync(process.execPath, args, { encoding: 'utf8' });
  assert.equal(first.status, 1);
  assert.equal(first.stdout, second.stdout);
  const result = JSON.parse(first.stdout);
  assert.equal(result.diagnostics[0].id, 'ATP-MISSING-01');
  assert.deepEqual(await snapshot(directory), before);
  const invalid = spawnSync(process.execPath, [CLI, '--fix'], { encoding: 'utf8' });
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /Unknown argument/);
});
