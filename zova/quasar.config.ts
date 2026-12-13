/* eslint-env node */

// Configuration for your app
// https://v2.quasar.dev/quasar-cli-vite/quasar-config-file

import { defineConfig } from '@quasar/app-vite/wrappers';
import { codeInspectorPlugin } from 'code-inspector-plugin';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

export default defineConfig(ctx => {
  return {
    build: {
      async afterBuild({ quasarConf }) {
        if (ctx.modeName !== 'ssr') return;
        const distDir = quasarConf.build?.distDir;
        if (!distDir) throw new Error('Missing Quasar SSR build output directory');
        // Vona can resolve built client files without starting the SSR handler.
        await writeFile(path.join(distDir, '.zova-static-client-v1'), 'client\n');
      },
      extendViteConf(viteConf, { isClient }) {
        if (!ctx.dev) return;
        if (ctx.modeName === 'ssr' && isClient) {
          viteConf.experimental = { ...viteConf.experimental, bundledDev: true };
        }
        // Quasar provides this resolver at runtime but omits it from IResolve.
        const resolveEntry = (
          ctx.appPaths.resolve as typeof ctx.appPaths.resolve & { entry: (file: string) => string }
        ).entry;
        viteConf.plugins ??= [];
        viteConf.plugins.unshift(
          codeInspectorPlugin({
            bundler: 'vite',
            dev: ctx.dev,
            enforcePre: true,
            injectTo: resolveEntry('client-entry.js'),
            match: /\.tsx$/,
            exclude: /\/\.metadata\//,
            // Component roots may be fragments or teleports; locate their native TSX instead.
            escapeTags: [/^[A-Z]/, /\./],
            pathType: 'absolute',
            server: 'close',
            skipSnippets: ['console'],
            behavior: {
              locate: false,
              target: 'vscode://file/{file}:{line}:{column}',
            },
          }),
        );
      },
    },

    devServer: {
      open: false, // opens browser window automatically
    },
  };
});
