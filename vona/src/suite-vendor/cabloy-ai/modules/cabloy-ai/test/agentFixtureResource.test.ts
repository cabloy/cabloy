import type { VonaApplication } from 'vona';

import assert from 'node:assert/strict';
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { getTestClaimPaths } from 'vona-core';

import type { IAiConfig } from '../src/types/config.ts';

import { applyTestAgentFixtureConfig } from '../src/config/config.test.ts';
import {
  AI_AGENT_SCENARIO_MANIFEST_DIRECTORY,
  AI_AGENT_SCENARIO_MANIFEST_FILE,
  assertAiAgentScenario,
  parseAiAgentScenarioManifest,
} from '../src/lib/testing.ts';
import { Main } from '../src/main.ts';

const syntheticFixture = {
  key: 'synthetic-fixture:chat',
  scenarios: [
    {
      key: 'synthetic-fixture:chat',
      steps: [{ kind: 'prompt' as const, text: '[synthetic-fixture-chat]' }],
    },
  ],
  supports: (app: VonaApplication, context: { selectedKey?: string }) =>
    context.selectedKey === 'synthetic-fixture:chat' && !!app.meta.modules?.['synthetic-fixture'],
  fixture: {
    instanceName: '',
    siteId: 'synthetic-site',
    toolPolicy: () => ({ readOnly: true }) as const,
  },
};

const managedRunId = '20261226050000-a1b2c3d4';

function testApp(
  withSyntheticModule: boolean,
  projectPath = '/synthetic-project',
  managed = false,
): VonaApplication {
  return {
    name: managed ? `cabtest${managedRunId}` : 'synthetic-test-app',
    projectPath,
    meta: {
      isTest: true,
      env: {
        META_MODE: 'test',
        VONA_TEST_RUN_ID: managed ? managedRunId : undefined,
      },
      modules: withSyntheticModule
        ? { 'synthetic-fixture': { resource: { testFixtures: [syntheticFixture] } } }
        : {},
    },
  } as unknown as VonaApplication;
}

function target(): IAiConfig {
  return {
    providerFactories: {},
    aiProviders: {},
    aiModels: {},
    agentFixtureKey: 'synthetic-fixture:chat',
  };
}

describe('cabloy-ai test fixture resource integration', () => {
  it('consumes a synthetic module resource fixture and selects its scenario', () => {
    const config = target();
    applyTestAgentFixtureConfig(testApp(true), config);
    assert.ok(config.agentFixture);
    assert.deepEqual(
      config.agentFixture.toolPolicy({ controller: 'synthetic.controller', action: 'read' }),
      { readOnly: true },
    );
    assert.equal(config.agentScenario?.key, 'synthetic-fixture:chat');
  });

  it('does not fall back when the selected synthetic module is absent', () => {
    const config = target();
    applyTestAgentFixtureConfig(testApp(false), config);
    assert.equal(config.agentFixture, undefined);
    assert.equal(config.agentScenario, undefined);
  });

  it('publishes the selected synthetic scenario from the managed app lifecycle', async () => {
    const projectPath = await mkdtemp(join(tmpdir(), 'cabloy-ai-managed-app-'));
    try {
      const paths = getTestClaimPaths(projectPath, managedRunId);
      await mkdir(paths.generatedRoot, { recursive: true });
      await writeFile(join(paths.generatedRoot, '.vona-test-owner'), `${managedRunId}\n`);
      const app = testApp(true, projectPath, true);
      const config = target();
      await Main.prototype.configLoaded.call({ app }, config);
      const manifestPath = join(
        paths.generatedRoot,
        AI_AGENT_SCENARIO_MANIFEST_DIRECTORY,
        AI_AGENT_SCENARIO_MANIFEST_FILE,
      );
      assert.equal(
        manifestPath,
        join(
          paths.generatedRoot,
          AI_AGENT_SCENARIO_MANIFEST_DIRECTORY,
          AI_AGENT_SCENARIO_MANIFEST_FILE,
        ),
      );
      const manifest = parseAiAgentScenarioManifest(
        await readFile(manifestPath!, 'utf8'),
        assertAiAgentScenario,
      );
      assert.equal(manifest.scenario.key, 'synthetic-fixture:chat');
      assert.equal(manifest.testRunId, managedRunId);

      const staleConfig = target();
      staleConfig.agentFixtureKey = undefined;
      await Main.prototype.configLoaded.call({ app }, staleConfig);
      await assert.rejects(access(manifestPath), { code: 'ENOENT' });

      const emptyProjectPath = await mkdtemp(join(tmpdir(), 'cabloy-ai-empty-app-'));
      try {
        const emptyPaths = getTestClaimPaths(emptyProjectPath, managedRunId);
        await mkdir(emptyPaths.generatedRoot, { recursive: true });
        await writeFile(join(emptyPaths.generatedRoot, '.vona-test-owner'), `${managedRunId}\n`);
        const emptyApp = testApp(true, emptyProjectPath, true);
        const emptyConfig = target();
        emptyConfig.agentFixtureKey = undefined;
        await Main.prototype.configLoaded.call({ app: emptyApp }, emptyConfig);
        await assert.rejects(
          access(
            join(
              emptyPaths.generatedRoot,
              AI_AGENT_SCENARIO_MANIFEST_DIRECTORY,
              AI_AGENT_SCENARIO_MANIFEST_FILE,
            ),
          ),
          {
            code: 'ENOENT',
          },
        );
      } finally {
        await rm(emptyProjectPath, { recursive: true, force: true });
      }

      const prodProjectPath = await mkdtemp(join(tmpdir(), 'cabloy-ai-prod-app-'));
      try {
        const prodApp = testApp(true, prodProjectPath, true);
        prodApp.meta.isTest = false;
        const prodConfig = target();
        await Main.prototype.configLoaded.call({ app: prodApp }, prodConfig);
        const prodPaths = getTestClaimPaths(prodProjectPath, managedRunId);
        await assert.rejects(
          access(
            join(
              prodPaths.generatedRoot,
              AI_AGENT_SCENARIO_MANIFEST_DIRECTORY,
              AI_AGENT_SCENARIO_MANIFEST_FILE,
            ),
          ),
          {
            code: 'ENOENT',
          },
        );
      } finally {
        await rm(prodProjectPath, { recursive: true, force: true });
      }
    } finally {
      await rm(projectPath, { recursive: true, force: true });
    }
  });

  it('clears stale fixture and scenario state when the selected contribution is unavailable', () => {
    const config = target();
    config.agentFixture = syntheticFixture.fixture;
    config.agentScenario = syntheticFixture.scenarios[0];
    config.agentFixtureKey = 'synthetic-fixture:missing';
    applyTestAgentFixtureConfig(testApp(true), config);
    assert.equal(config.agentFixture, undefined);
    assert.equal(config.agentScenario, undefined);
  });

  it('writes the Scenario key when selecting a contribution with a different key', async () => {
    const projectPath = await mkdtemp(join(tmpdir(), 'cabloy-ai-contribution-key-'));
    try {
      const paths = getTestClaimPaths(projectPath, managedRunId);
      await mkdir(paths.generatedRoot, { recursive: true });
      await writeFile(join(paths.generatedRoot, '.vona-test-owner'), `${managedRunId}\n`);
      const contribution = {
        ...syntheticFixture,
        key: 'synthetic-fixture:root',
        supports: (_app: VonaApplication, context: { selectedKey?: string }) =>
          context.selectedKey === 'synthetic-fixture:root',
        scenarios: [
          {
            key: 'synthetic-fixture:scenario',
            steps: [{ kind: 'prompt' as const, text: '[synthetic-fixture-scenario]' }],
          },
        ],
      };
      const app = testApp(true, projectPath, true);
      app.meta.modules!['synthetic-fixture']!.resource.testFixtures = [contribution];
      const config = { ...target(), agentFixtureKey: contribution.key };
      await Main.prototype.configLoaded.call({ app }, config);
      const manifest = parseAiAgentScenarioManifest(
        await readFile(
          join(
            paths.generatedRoot,
            AI_AGENT_SCENARIO_MANIFEST_DIRECTORY,
            AI_AGENT_SCENARIO_MANIFEST_FILE,
          ),
          'utf8',
        ),
        assertAiAgentScenario,
      );
      assert.equal(manifest.scenario.key, 'synthetic-fixture:scenario');
    } finally {
      await rm(projectPath, { recursive: true, force: true });
    }
  });

  it('does not consume test fixtures outside test mode', () => {
    const config = target();
    const app = testApp(true);
    app.meta.isTest = false;
    applyTestAgentFixtureConfig(app, config);
    assert.equal(config.agentFixture, undefined);
    assert.equal(config.agentScenario, undefined);
  });
});
