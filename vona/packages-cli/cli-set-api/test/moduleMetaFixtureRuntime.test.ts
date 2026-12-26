import type { VonaApplication } from 'vona';

import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { applyTestAgentFixtureConfig } from '../../../src/suite-vendor/cabloy-ai/modules/cabloy-ai/src/config/config.test.ts';
import { generateEntryFiles } from '../src/lib/bean/toolsBin/generateEntryFiles.ts';

const fixture = {
  key: 'synthetic-fixture:chat',
  scenarios: [
    {
      key: 'synthetic-fixture:chat',
      steps: [{ kind: 'prompt', text: '[synthetic-fixture-chat]' }],
    },
  ],
  supports: (app: VonaApplication, context: { selectedKey?: string }) =>
    context.selectedKey === 'synthetic-fixture:chat' && !!app.meta.modules?.['synthetic-fixture'],
  fixture: {
    instanceName: '',
    siteId: 'synthetic-site',
    toolPolicy: () => ({ readOnly: true }),
  },
};

async function makeProject() {
  const project = await mkdtemp(join(tmpdir(), 'cabloy-module-meta-runtime-'));
  await mkdir(join(project, 'src/backend/config/config'), { recursive: true });
  await mkdir(join(project, 'node_modules/vona-module-synthetic-fixture'), { recursive: true });
  await writeFile(join(project, 'src/backend/config/config/config.ts'), 'export default {}\n');
  await writeFile(
    join(project, 'node_modules/vona-module-synthetic-fixture/package.json'),
    JSON.stringify({
      name: 'vona-module-synthetic-fixture',
      version: '1.0.0',
      type: 'module',
      exports: {
        '.': './index.mjs',
        './testing': './testing.mjs',
      },
    }),
  );
  await writeFile(
    join(project, 'node_modules/vona-module-synthetic-fixture/index.mjs'),
    'export const productionResource = true;\n',
  );
  await writeFile(
    join(project, 'node_modules/vona-module-synthetic-fixture/testing.mjs'),
    `export const testFixtures = [{
      key: ${JSON.stringify(fixture.key)},
      scenarios: ${JSON.stringify(fixture.scenarios)},
      supports: (app, context) => context.selectedKey === ${JSON.stringify(fixture.key)} && !!app.meta.modules?.['synthetic-fixture'],
      fixture: {
        instanceName: '',
        siteId: 'synthetic-site',
        toolPolicy: () => ({ readOnly: true }),
      },
    }];\n`,
  );
  return project;
}

async function generate(project: string, mode: 'prod' | 'test') {
  const runtimeDir = `.vona-${mode}`;
  const previousMode = process.env.META_MODE;
  process.env.META_MODE = mode;
  try {
    await generateEntryFiles(
      { flavor: 'normal', mode },
      { appDir: project, runtimeDir },
      {
        modules: {
          'synthetic-fixture': {
            root: project,
            info: {
              relativeName: 'synthetic-fixture',
              fullName: 'vona-module-synthetic-fixture',
            },
            package: {
              name: 'vona-module-synthetic-fixture',
              version: '1.0.0',
              title: 'synthetic-fixture',
              exports: { './testing': './testing.mjs' },
            },
          },
        },
        modulesArray: [
          {
            info: { relativeName: 'synthetic-fixture', fullName: 'vona-module-synthetic-fixture' },
          },
        ],
      } as never,
      { META_MODE: mode },
    );
  } finally {
    if (previousMode === undefined) delete process.env.META_MODE;
    else process.env.META_MODE = previousMode;
  }
  const moduleMetaPath = join(project, runtimeDir, 'modules-meta.ts');
  const generatedSource = await readFile(moduleMetaPath, 'utf8');
  const moduleMetaUrl = `${pathToFileURL(moduleMetaPath).href}?${mode}`;
  return {
    generatedSource,
    moduleMetaPath,
    source: await import(moduleMetaUrl),
    runtimeDir: join(project, runtimeDir),
  };
}

test('loads generated test modules-meta with synthetic fixtures and keeps prod clean', async () => {
  const project = await makeProject();
  try {
    const testMeta = await generate(project, 'test');
    const testModule = testMeta.source.modulesMeta.modules['synthetic-fixture'];
    assert.ok(testModule.resource.testFixtures);
    assert.equal(testModule.resource.testFixtures[0].key, fixture.key);

    const app = {
      name: 'synthetic-test-app',
      meta: {
        isTest: true,
        env: { META_MODE: 'test' },
        modules: testMeta.source.modulesMeta.modules,
      },
    } as unknown as VonaApplication;
    const config = {
      providerFactories: {},
      aiProviders: {},
      aiModels: {},
      agentFixtureKey: fixture.key,
    };
    applyTestAgentFixtureConfig(app, config as never);
    assert.ok(config.agentFixture);
    assert.equal(config.agentScenario?.key, fixture.key);

    const productionMeta = await generate(project, 'prod');
    const productionModule = productionMeta.source.modulesMeta.modules['synthetic-fixture'];
    assert.equal(productionModule.resource.testFixtures, undefined);
  } finally {
    await rm(project, { recursive: true, force: true });
  }
});
