import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CliCreateBean } from '../src/lib/bean/cli.create.bean.ts';
import { CliCreateTest } from '../src/lib/bean/cli.create.test.ts';
import { CliInitAsset } from '../src/lib/bean/cli.init.asset.ts';
import {
  assertCanonicalIdentifier,
  assertSafePathSegment,
  assertSafeTestName,
} from '../src/lib/resourceName.ts';

test('CLI source identifiers use canonical camelCase', () => {
  for (const value of ['book', 'orderItem', 'imageProvider']) {
    assert.doesNotThrow(() => assertCanonicalIdentifier(value));
  }
  for (const value of ['Book', 'order-item', 'order_item', '1book', 'order item']) {
    assert.throws(() => assertCanonicalIdentifier(value), /Invalid identifier/);
  }
});

test('CLI asset scenes are one safe path segment', () => {
  assert.doesNotThrow(() => assertSafePathSegment('fonts', 'asset scene'));
  for (const value of ['', '.', '..', '../fonts', 'fonts/icons', '/tmp/fonts', 'fonts\\icons']) {
    assert.throws(() => assertSafePathSegment(value, 'asset scene'), /Invalid asset scene/);
  }
});

test('CLI test names preserve safe relative directories and dotted names', () => {
  for (const value of ['student', 'admin/book', 'analysis.types']) {
    assert.doesNotThrow(() => assertSafeTestName(value));
  }
  for (const value of ['', '/tmp/test', '../test', 'admin/../test', 'admin/test-name']) {
    assert.throws(() => assertSafeTestName(value), /Invalid test name/);
  }
});

test('CLI generators reject invalid inputs before loading or writing project files', async () => {
  const cases = [
    [CliCreateBean, { beanName: 'BadName' }, /Invalid bean name/],
    [CliCreateTest, { name: 'admin/test-name' }, /Invalid test name/],
    [CliInitAsset, { scene: '../fonts' }, /Invalid asset scene/],
  ] as const;
  for (const [Class, values, error] of cases) {
    const cli = new Class({
      context: { argv: { _: [], projectPath: process.cwd(), ...values } },
    } as never);
    await assert.rejects(() => cli.execute(), error);
  }
});
