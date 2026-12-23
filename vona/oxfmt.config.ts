import { oxcFormatConfig } from '@cabloy/lint';
import { defineConfig } from 'oxfmt';

export default defineConfig(
  oxcFormatConfig({
    ignorePatterns: [
      '*.min.js',
      '*.code-snippets',
      '**/dist/**',
      '**/static/**',
      '**/.rollup.cache/**',
      '**/.metadata/index.ts',
      '.vona',
      '.vona-test-*',
      '.app-test-*',
      '.vona-test-diagnostics/**',
      '.zova-build-diagnostics/**',
      '.assets',
      'coverage',
      'docker-compose',
      'assets',
      '.app',
      '.claude',
      '.zova-rest',
      'dist-releases',
      'packages-cli/cli-set-api/cli/templates',
      '**/.vitepress/cache',
    ],
  }),
);
