import type { VonaApplication } from 'vona';

import type { IDecoratorSsrSiteOptions } from '../types/ssrSite.ts';

export function config(_app: VonaApplication) {
  return {
    site: {
      default: {
        apiType: 'performAction',
        dev: {
          mode: 'proxy',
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
