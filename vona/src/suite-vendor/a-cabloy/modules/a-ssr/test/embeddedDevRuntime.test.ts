import assert from 'node:assert/strict';
import test from 'node:test';

import type { IDecoratorSsrSiteOptions } from '../src/types/ssrSite.ts';

import { config } from '../src/config/config.ts';

const makeConfig = (meta: Record<string, boolean>) =>
  config({ meta } as any) as { site: { default: IDecoratorSsrSiteOptions } };

test('SSR defaults select the environment-specific transport and mode', () => {
  const testConfig = makeConfig({ isTest: true, isDev: false, isProd: false });
  assert.equal(testConfig.site.default.apiType, 'performAction');
  assert.equal(testConfig.site.default.dev.mode, 'proxy');

  const dev = makeConfig({ isTest: false, isDev: true, isProd: false });
  assert.equal(dev.site.default.apiType, 'dev');
  assert.equal(dev.site.default.dev.mode, 'embedded');
  assert.equal(dev.site.default.dev.host, 'http://localhost:9000');

  const prod = makeConfig({ isTest: false, isDev: false, isProd: true });
  assert.equal(prod.site.default.apiType, 'performAction');
  assert.equal(prod.site.default.dev.mode, 'proxy');
  assert.equal(prod.site.default.dev.host, 'http://localhost:9000');
  assert.equal(prod.site.default.dev.runtimeModule, '../zova/src-ssr/embedded-dev-runtime.ts');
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
