import { transformSync } from '@babel/core';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import beanUse from '../src/index.ts';

function transform(options: string) {
  const result = transformSync(
    `
      import { RenderLocale } from 'zova-module-home-layoutweb';

      class RenderLayout {
        @Use(${options})
        locale: RenderLocale;
      }
    `,
    {
      babelrc: false,
      configFile: false,
      parserOpts: { plugins: ['typescript', 'decorators-legacy'] },
      plugins: [beanUse],
    },
  );
  assert.ok(result?.code);
  assert.match(result.code, /import \{ type RenderLocale \}/);
  return result.code;
}

test('Use preserves explicit cross-module injection targets', () => {
  for (const key of ['beanFullName', '"beanFullName"', '["beanFullName"]']) {
    const code = transform(`{ ${key}: "another-module.render.locale" }`);
    assert.match(code, /"another-module\.render\.locale"/);
    assert.doesNotMatch(code, /"home-layoutweb\.render\.locale"/);
  }
  const code = transform('{ name: "locale" }');
  assert.match(code, /name: "locale"/);
  assert.doesNotMatch(code, /beanFullName/);
});

test('Use infers the cross-module bean name when options omit the target', () => {
  const code = transform('{ injectionScope: "host" }');
  assert.match(code, /injectionScope: "host"/);
  assert.match(code, /beanFullName: "home-layoutweb\.render\.locale"/);
});
