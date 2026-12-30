import assert from 'node:assert/strict';
import test from 'node:test';

import type { IDecoratorSsrSiteOptions } from '../src/types/ssrSite.ts';

import { config } from '../src/config/config.ts';

test('SSR dev defaults remain the external proxy mode', () => {
  const result = config({} as any) as { site: { default: IDecoratorSsrSiteOptions } };
  assert.equal(result.site.default.apiType, 'performAction');
  assert.equal(result.site.default.dev.mode, 'proxy');
  assert.equal(result.site.default.dev.host, 'http://localhost:9000');
  assert.equal(result.site.default.dev.runtimeModule, '../zova/src-ssr/embedded-dev-runtime.ts');
});

test('embedded SSR dev options are explicit and site-scoped', () => {
  const options: IDecoratorSsrSiteOptions = {
    apiType: 'dev',
    dev: {
      mode: 'embedded',
      flavor: 'cabloyBasicWeb',
      projectPath: '/tmp/zova',
      runtimeModule: './src-ssr/embedded-dev-runtime.ts',
      hmrPath: '/__vite_hmr/web',
    },
  } as IDecoratorSsrSiteOptions;
  assert.equal(options.dev.mode, 'embedded');
  assert.equal(options.dev.flavor, 'cabloyBasicWeb');
  assert.equal(options.dev.runtimeModule, './src-ssr/embedded-dev-runtime.ts');
});
