import assert from 'node:assert/strict';
import { it } from 'node:test';

import { CliCreateBean } from '../src/lib/bean/cli.create.bean.ts';
import { CliCreateMock } from '../src/lib/bean/cli.create.mock.ts';
import { CliCreateModule } from '../src/lib/bean/cli.create.module.ts';
import { CliCreateSuite } from '../src/lib/bean/cli.create.suite.ts';
import { CliInitAsset } from '../src/lib/bean/cli.init.asset.ts';
import { CliCreateComponentBase } from '../src/lib/common/cliCreateComponent.ts';
import { CliCreatePageBase } from '../src/lib/common/cliCreatePage.ts';
import {
  assertCanonicalIdentifier,
  assertSafeBeanName,
  assertSafeComponentOrPageName,
  assertSafePathSegment,
  assertSafeRelativePath,
  assertSafeVariant,
} from '../src/lib/common/inputValidation.ts';

function assertInvalid(fn: () => void, pattern: RegExp) {
  assert.throws(fn, pattern);
}

it('accepts Zova identifiers and rejects display names or separators', () => {
  assert.doesNotThrow(() => assertCanonicalIdentifier('actionCreate'));
  assertInvalid(() => assertCanonicalIdentifier('ActionCreate'), /Invalid identifier/);
  assertInvalid(() => assertCanonicalIdentifier('action-create'), /Invalid identifier/);
  assertInvalid(() => assertCanonicalIdentifier('action_create'), /Invalid identifier/);
});

it('accepts safe nested page/component names but rejects traversal', () => {
  assert.doesNotThrow(() => assertSafeComponentOrPageName('page/counter', 'page name'));
  assert.doesNotThrow(() => assertSafeComponentOrPageName('actionCreate', 'component name'));
  for (const value of [
    '../counter',
    '/tmp/counter',
    'page/../counter',
    'page//counter',
    'page\\counter',
  ]) {
    assertInvalid(() => assertSafeComponentOrPageName(value, 'page name'), /Invalid page name/);
  }
});

it('allows nested bean locations but rejects unsafe or non-identifier leaves', () => {
  assert.doesNotThrow(() => assertSafeBeanName('page/counter/counter'));
  assertInvalid(() => assertSafeBeanName('../counter'), /Invalid bean name/);
  assertInvalid(() => assertSafeBeanName('page/../counter'), /Invalid bean name/);
  assertInvalid(() => assertSafeBeanName('page/counter-item'), /Invalid bean name segment/);
});

it('keeps module and suite paths safe without imposing resource camelCase rules', () => {
  assert.doesNotThrow(() => assertSafeRelativePath('suite/library-book', 'suite name'));
  assert.doesNotThrow(() => assertSafeRelativePath('module/training-student', 'module name'));
  assertInvalid(
    () => assertSafeRelativePath('../library-book', 'suite name'),
    /Invalid suite name/,
  );
  assertInvalid(
    () => assertSafeRelativePath('/tmp/library-book', 'suite name'),
    /Invalid suite name/,
  );
  assertInvalid(
    () => assertSafeRelativePath('suite/../library-book', 'suite name'),
    /Invalid suite name/,
  );
});

it('accepts safe asset, render, and style names only', () => {
  assert.doesNotThrow(() => assertSafePathSegment('images', 'asset scene'));
  assert.doesNotThrow(() => assertSafeVariant('detailsActionBulk', 'boilerplate'));
  assertInvalid(() => assertSafePathSegment('../images', 'asset scene'), /Invalid asset scene/);
  assertInvalid(() => assertSafePathSegment('images/icons', 'asset scene'), /Invalid asset scene/);
  assertInvalid(() => assertSafeVariant('render-name', 'render name'), /Invalid render name/);
});

it('rejects invalid Zova generator inputs before project scanning or writes', async () => {
  const base = { context: { argv: { _: [], projectPath: process.cwd() } } } as never;
  const cases = [
    [CliCreateBean, { sceneName: 'command', beanName: '../test' }, /Invalid bean name/],
    [CliCreateMock, { mockName: '../fixture' }, /Invalid mock name/],
    [CliCreateModule, { name: '../training-student' }, /Invalid module name/],
    [CliCreateSuite, { name: '/a-training' }, /Invalid suite name/],
    [CliInitAsset, { scene: '../images' }, /Invalid asset scene/],
  ] as const;
  for (const [Class, values, error] of cases) {
    const cli = new Class({ context: { argv: { ...base.context.argv, ...values } } } as never);
    await assert.rejects(() => cli.execute(), error);
  }
  const page = new CliCreatePageBase(
    { context: { argv: { ...base.context.argv, pageName: '../counter' } } } as never,
    'page',
  );
  await assert.rejects(() => page.execute(), /Invalid page name/);
  const component = new CliCreateComponentBase(
    { context: { argv: { ...base.context.argv, componentName: 'Card' } } } as never,
    'component',
  );
  await assert.rejects(() => component.execute(), /Invalid component name/);
});
