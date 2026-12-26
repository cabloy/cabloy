import compileTemplate from 'lodash/template.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const template = compileTemplate(
  readFileSync(new URL('../templates/app/vona-modules-meta.ejs', import.meta.url), 'utf8'),
);

const modules = {
  'library-loan': {
    root: '/project/library-loan',
    info: { relativeName: 'library-loan', fullName: 'vona-module-library-loan' },
    package: { version: '5.0.0', title: 'library-loan', exports: { './testing': {} } },
  },
  'library-book': {
    root: '/project/library-book',
    info: { relativeName: 'library-book', fullName: 'vona-module-library-book' },
    package: { version: '5.0.0', title: 'library-book' },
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
    /import \* as libraryLoanTesting from 'vona-module-library-loan\/testing';/,
  );
  assert.match(testOutput, /testFixtures: libraryLoanTesting\.testFixtures/);
  assert.doesNotMatch(testOutput, /libraryBookTesting/);

  const productionOutput = render('prod');
  assert.doesNotMatch(productionOutput, /\/testing/);
  assert.doesNotMatch(productionOutput, /testFixtures/);
});
