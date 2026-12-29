import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseSpecLanguage } from './language.mjs';

test('reads explicit zh and en declarations', () => {
  assert.equal(parseSpecLanguage('---\nspecLanguage: zh\n---\n# 规划').language, 'zh');
  assert.equal(parseSpecLanguage('---\nspecLanguage: en\n---\n# Planning').language, 'en');
});

test('rejects missing or invalid explicit declarations in strict mode', () => {
  assert.throws(() => parseSpecLanguage('# Planning', { allowLegacy: false }), /Missing required/);
  assert.throws(
    () => parseSpecLanguage('---\nspecLanguage: fr\n---\n# Planning'),
    /Unsupported specLanguage/,
  );
  assert.throws(
    () => parseSpecLanguage('---\nspecLanguage: zh\nspecLanguage: en\n---\n# Planning'),
    /multiple specLanguage/,
  );
});

test('uses legacy fallback only when the declaration is absent', () => {
  const result = parseSpecLanguage('# 规划\n\n这是中文内容。');
  assert.equal(result.language, 'zh');
  assert.equal(result.source, 'legacy-heuristic');
  assert.match(result.warning, /missing specLanguage/);
});
