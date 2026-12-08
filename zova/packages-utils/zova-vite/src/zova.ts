import type { ZovaConfigMeta } from '@cabloy/module-info';
import type { BuildEnvironmentOptions, CommonServerOptions, Plugin } from 'vite';

import { createRequire } from 'node:module';
import path from 'node:path';

import type { ZovaViteConfigOptions, ZovaViteConfigResult, ZovaVitePlugin } from './types.ts';

import { createConfigUtils } from './configUtils.ts';
import { generateEntryFiles } from './generateEntryFiles.ts';
import { getOutDir } from './utils.ts';
import { generateVitePlugins } from './vitePlugins.ts';

const __SvgIconPattern = /\.metadata\/icons\/groups\/.*?\.svg/;
const __DevOptimizeDepsInclude = [
  '@tanstack/query-persist-client-core',
  '@tanstack/vue-table',
  '@tanstack/vue-form',
  '@tanstack/vue-store',
  'localforage',
  'vue-advanced-cropper',
  'table-identity',
  'luxon',
];

export async function generateZovaViteMeta(
  configMeta: ZovaConfigMeta,
  configOptions: ZovaViteConfigOptions,
): Promise<ZovaViteConfigResult> {
  // config utils
  const configUtils = createConfigUtils(configMeta, configOptions);
  // env
  const env = configUtils.loadEnvs();
  // modulesMeta
  const modulesMeta = await configUtils.loadModulesMeta();
  // server
  const server = __getConfigServer();
  // build
  const build = __getConfigBuild();
  // alias
  const alias = Object.assign(
    {},
    // {
    //   '@': path.join(configOptions.appDir, 'src/legacy'),
    // },
  );
  // vitePlugins
  const vitePlugins = generateVitePlugins(configOptions, modulesMeta);
  // Quasar forwards plugins but does not merge the top-level optimizeDeps configuration.
  vitePlugins.push(__getDevOptimizeDepsPlugin(configOptions.appDir));
  // viteConfig
  const viteConfig = {
    root: configOptions.appDir,
    base: env.APP_PUBLIC_PATH,
    mode: configMeta.mode,
    server,
    build,
    resolve: {
      alias,
      extensions: ['.js', '.json', '.jsx', '.mjs', '.ts', '.tsx', '.vue'],
    },
  };
  // generateEntryFiles
  await generateEntryFiles(configMeta, configOptions, modulesMeta, env);
  // ok
  return {
    env,
    vitePlugins,
    viteConfig,
  };

  //////////////////////////////

  function __getConfigServer() {
    // proxy
    const proxy = {};
    if (process.env.PROXY_API_ENABLED === 'true') {
      proxy[process.env.PROXY_API_PREFIX!] = {
        target: process.env.PROXY_API_BASE_URL,
        changeOrigin: true,
      };
    }
    // server
    const server: CommonServerOptions = {
      proxy,
    };
    // devServerHost
    if (process.env.DEV_SERVER_HOSTNAME) {
      if (process.env.DEV_SERVER_HOSTNAME === 'true') {
        server.host = true;
      } else {
        server.host = process.env.DEV_SERVER_HOSTNAME;
      }
    }
    if (process.env.DEV_SERVER_PORT) {
      server.port = Number(process.env.DEV_SERVER_PORT);
    }
    return server;
  }

  function __getConfigBuild() {
    const outDir = getOutDir();
    const groups = configUtils.codeSplittingGroups();
    const build: BuildEnvironmentOptions = {
      outDir,
      rolldownOptions: {
        preserveEntrySignatures: 'allow-extension',
        output: {
          strictExecutionOrder: true,
          codeSplitting: {
            groups,
            includeDependenciesRecursively: false,
          },
        },
      },
      assetsInlineLimit: (filePath: string) => {
        if (__SvgIconPattern.test(filePath)) {
          return false;
        }
      },
      // keep_classnames not take effect for 'oxc'
      minify: process.env.BUILD_MINIFY === 'false' ? false : 'terser',
      terserOptions: {
        keep_classnames: true,
      },
    };
    return build;
  }
}

function __getDevOptimizeDepsPlugin(appDir: string): ZovaVitePlugin {
  return ['vite-plugin-zova-optimize-deps', plugin, {}, { client: true, server: false }];

  function plugin(): Plugin {
    return {
      name: 'zova:optimize-deps',
      apply: 'serve',
      configEnvironment(name, { optimizeDeps }) {
        if (name !== 'client' || optimizeDeps?.noDiscovery) return;
        const require = createRequire(path.join(appDir, 'package.json'));
        const include = __DevOptimizeDepsInclude.filter(dep => {
          if (optimizeDeps?.include?.includes(dep) || optimizeDeps?.exclude?.includes(dep))
            return false;
          try {
            require.resolve(dep);
            return true;
          } catch {
            return false;
          }
        });
        if (include.length > 0) return { optimizeDeps: { include } };
      },
    };
  }
}
