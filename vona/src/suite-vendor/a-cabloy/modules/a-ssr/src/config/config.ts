import type { VonaApplication } from 'vona';

import type { IDecoratorSsrSiteOptions } from '../types/ssrSite.ts';

export function config(app: VonaApplication) {
  const environment = app.meta.isTest
    ? 'test'
    : app.meta.isDev
      ? 'dev'
      : app.meta.isProd
        ? 'prod'
        : 'prod';
  const apiType = environment === 'dev' ? 'dev' : 'performAction';
  const devMode = environment === 'dev' ? 'embedded' : 'proxy';
  return {
    site: {
      default: {
        apiType,
        dev: {
          mode: devMode,
          host: 'http://localhost:9000',
          runtimeModule: '../zova/src-ssr/embedded-dev-runtime.ts',
        },
      } as IDecoratorSsrSiteOptions,
    },
    menuItemLinkPreset: {
      presetLogin: '/login',
      presetErrorExpired: '/home/base/errorExpired',
      presetResource: '/rest/resource/:resource',
    },
  };
}
