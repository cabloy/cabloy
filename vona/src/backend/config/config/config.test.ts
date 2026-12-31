import type { VonaApplication, VonaConfigOptional } from 'vona';

import path from 'node:path';

export default async function (_app: VonaApplication) {
  const config: VonaConfigOptional = {};

  // proxy
  config.proxy = {
    enable: false,
  };

  // instance
  config.instance = {
    instances: {
      '': { password: '', title: '', config: {} },
      'shareTest': { password: '', title: '' },
      'isolateTest': {
        password: '',
        title: '',
        id: 1000,
        isolate: true,
        isolateClient: 'isolateTest',
      },
    },
  };

  // redis
  config.redis = {
    clients: {},
  };

  // database
  config.database = {
    testDatabase: true,
    base: {
      pool: { min: 0, max: 3 },
    },
    clients: {},
  };

  // modules
  config.modules = {};

  // onions
  config.onions = {};
  if (process.env.CABLOY_EMBEDDED_SSR_SMOKE === 'true') {
    const projectPath = path.resolve(_app.projectPath, '..', 'zova');
    config.onions.ssrSite = {
      'basic-siteweb:web': {
        apiType: 'dev',
        dev: {
          mode: 'embedded',
          flavor: 'cabloyBasicWeb',
          projectPath,
          hmrPath: '/__zova_hmr/web',
        },
      },
      'basic-siteadmin:admin': {
        apiType: 'dev',
        dev: {
          mode: 'embedded',
          flavor: 'cabloyBasicAdmin',
          projectPath,
          hmrPath: '/__zova_hmr/admin',
        },
      },
    } as any;
  }

  return config;
}
