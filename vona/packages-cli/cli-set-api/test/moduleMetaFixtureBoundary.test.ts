import compileTemplate from 'lodash/template.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const template = compileTemplate(
  readFileSync(new URL('../templates/app/vona-modules-meta.ejs', import.meta.url), 'utf8'),
);

const modules = {
  'fixture-alpha': {
    root: '/project/fixture-alpha',
    info: { relativeName: 'fixture-alpha', fullName: 'vona-module-fixture-alpha' },
    package: { version: '5.0.0', title: 'fixture-alpha', exports: { './testing': {} } },
  },
  'fixture-beta': {
    root: '/project/fixture-beta',
    info: { relativeName: 'fixture-beta', fullName: 'vona-module-fixture-beta' },
    package: { version: '5.0.0', title: 'fixture-beta' },
  },
};

function render(mode: 'prod' | 'test') {
  const previous = process.env.META_MODE;
  process.env.META_MODE = mode;
  try {
    return template({ modules, moduleNames: Object.keys(modules) });
  } finally {
    if (previous === undefined) delete process.env.META_MODE;
    else process.env.META_MODE = previous;
  }
}

test('generates test-only fixture resources without leaking testing imports to production', () => {
  const testOutput = render('test');
  assert.match(
    testOutput,
    /import \* as fixtureAlphaTesting from 'vona-module-fixture-alpha\/testing';/,
  );
  assert.match(testOutput, /testFixtures: fixtureAlphaTesting\.testFixtures/);
  assert.doesNotMatch(testOutput, /fixtureBetaTesting/);

  const productionOutput = render('prod');
  assert.doesNotMatch(productionOutput, /\/testing/);
  assert.doesNotMatch(productionOutput, /testFixtures/);
});
