import assert from 'node:assert/strict';
import { access, chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';

import type { VonaApplication } from '../../vona/packages-vona/vona-core/src/types/interface/application.ts';

import { getTestClaimPaths } from '../../vona/packages-vona/vona-core/src/lib/core/testClaim.ts';
import { assertAiAgentScenario } from '../../vona/src/suite-vendor/cabloy-ai/modules/cabloy-ai/src/lib/testing/agentScenario.ts';
import { parseAiAgentScenarioManifest } from '../../vona/src/suite-vendor/cabloy-ai/modules/cabloy-ai/src/lib/testing/agentScenarioManifest.ts';
import { Main } from '../../vona/src/suite-vendor/cabloy-ai/modules/cabloy-ai/src/main.ts';
import {
  loadManagedAiAgentScenarioManifest,
  runManagedAiAgentScenario,
} from './aiAgentScenario.ts';

const runId = '20261226070000-a1b2c3d4';
const scenario = {
  key: 'synthetic-fixture:chat',
  steps: [{ kind: 'prompt' as const, text: '[synthetic-fixture-chat]' }],
};
const fixture = {
  key: scenario.key,
  scenarios: [scenario],
  supports: (app: VonaApplication, context: { selectedKey?: string }) =>
    context.selectedKey === scenario.key && !!app.meta.modules?.['synthetic-fixture'],
  fixture: {
    instanceName: '',
    siteId: 'synthetic-site',
    toolPolicy: () => ({ readOnly: true }) as const,
  },
};

function app(projectPath: string, isTest = true): VonaApplication {
  return {
    name: isTest ? `cabtest${runId}` : 'synthetic-production-app',
    projectPath,
    meta: {
      isTest,
      env: {
        META_MODE: isTest ? 'test' : 'production',
        VONA_TEST_RUN_ID: isTest ? runId : undefined,
      },
      modules: { 'synthetic-fixture': { resource: { testFixtures: [fixture] } } },
    },
  } as unknown as VonaApplication;
}

function config() {
  return { agentFixtureKey: scenario.key, providerFactories: {}, aiProviders: {}, aiModels: {} };
}

async function invokeConfigLoaded(current: VonaApplication) {
  const target = config();
  await Main.prototype.configLoaded.call({ app: current }, target);
  return target;
}

test('executes one synthetic Scenario across Vona lifecycle and managed repo-e2e', async () => {
  const projectPath = await mkdtemp(join(process.cwd(), '.tmp-cabloy-ai-cross-stack-'));
  try {
    const paths = getTestClaimPaths(projectPath, runId);
    await mkdir(paths.generatedRoot, { recursive: true });
    await writeFile(join(paths.generatedRoot, '.vona-test-owner'), `${runId}\n`);

    const selected = await invokeConfigLoaded(app(projectPath));
    assert.equal(selected.agentFixture?.siteId, 'synthetic-site');
    assert.deepEqual(selected.agentScenario, scenario);

    const published = parseAiAgentScenarioManifest(
      await readFile(join(paths.generatedRoot, 'ai-agent-scenario.json'), 'utf8'),
      assertAiAgentScenario,
    );
    const loaded = await loadManagedAiAgentScenarioManifest({ projectPath, runId });
    assert.equal(published.fixtureKey, scenario.key);
    assert.equal(loaded.fixtureKey, scenario.key);
    assert.deepEqual(loaded.scenario, selected.agentScenario);
    assert.equal(loaded.testRunId, runId);

    const prompts: string[] = [];
    await runManagedAiAgentScenario({
      projectPath,
      runId,
      request: { fetch: async () => ({ status: () => 200 }) } as never,
      sendPrompt: async text => {
        prompts.push(text);
        return 'synthetic response';
      },
    });
    assert.deepEqual(prompts, ['[synthetic-fixture-chat]']);
  } finally {
    await rm(projectPath, { recursive: true, force: true });
  }
});

test('keeps cross-stack publication isolated and rejects invalid handoff state', async () => {
  const projectPath = await mkdtemp(join(process.cwd(), '.tmp-cabloy-ai-cross-stack-'));
  try {
    const paths = getTestClaimPaths(projectPath, runId);
    await mkdir(paths.generatedRoot, { recursive: true });
    const production = await invokeConfigLoaded(app(projectPath, false));
    assert.equal(production.agentScenario, undefined);
    await assert.rejects(access(join(paths.generatedRoot, 'ai-agent-scenario.json')), {
      code: 'ENOENT',
    });

    await assert.rejects(loadManagedAiAgentScenarioManifest({ projectPath, runId }), /ENOENT/);
    await writeFile(join(paths.generatedRoot, '.vona-test-owner'), 'another-run\n');
    await assert.rejects(invokeConfigLoaded(app(projectPath)), /not owned by the current run/);

    await writeFile(join(paths.generatedRoot, '.vona-test-owner'), `${runId}\n`);
    await writeFile(
      join(paths.generatedRoot, 'ai-agent-scenario.json'),
      JSON.stringify({
        schemaVersion: 1,
        fixtureKey: scenario.key,
        testRunId: '20261226070001-a1b2c3d4',
        scenario,
      }),
    );
    await chmod(join(paths.generatedRoot, 'ai-agent-scenario.json'), 0o600);
    await assert.rejects(
      loadManagedAiAgentScenarioManifest({ projectPath, runId }),
      /run ID does not match/,
    );
  } finally {
    await rm(projectPath, { recursive: true, force: true });
  }
});
