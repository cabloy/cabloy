import assert from 'node:assert/strict';
import { test } from 'node:test';

import { resolveFileSelectionRules, validateFileSelection } from '../../src/lib/fileSelection.ts';

const pdf = { name: 'record.PDF', type: 'application/pdf', size: 5 };
const policy = { mimeTypes: ['application/pdf'], extensions: ['.pdf'], maxSize: 10 };

test('checks each configured scene constraint after the browser picker', () => {
  const rules = resolveFileSelectionRules({}, policy);
  assert.equal(rules.accept, 'application/pdf,.pdf');
  assert.equal(validateFileSelection(pdf, rules), undefined);
  assert.equal(validateFileSelection({ ...pdf, name: 'record.txt' }, rules), 'type');
  assert.equal(validateFileSelection({ ...pdf, type: 'text/plain' }, rules), 'type');
  assert.equal(validateFileSelection({ ...pdf, size: 11 }, rules), 'maxSize');
});

test('uses explicit picker hints and applies local restrictions alongside scene policy', () => {
  const rules = resolveFileSelectionRules(
    { accept: ' .PDF, .pdf ', mimeTypes: ['application/*'], minSize: 3, maxSize: 20 },
    policy,
  );
  assert.equal(rules.accept, '.pdf');
  assert.equal(validateFileSelection(pdf, rules), undefined);
  assert.equal(validateFileSelection({ ...pdf, type: 'application/zip' }, rules), 'type');
  assert.equal(validateFileSelection({ ...pdf, size: 2 }, rules), 'minSize');
  assert.equal(validateFileSelection({ ...pdf, size: 11 }, rules), 'maxSize');
});
