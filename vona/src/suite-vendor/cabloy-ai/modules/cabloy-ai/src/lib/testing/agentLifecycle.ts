import type { VonaApplication } from 'vona';

import { join } from 'node:path';
import { assertTestAppIdentity } from 'vona';
import { deleteTestClaimFile, getTestClaimPaths } from 'vona-core';

import type { IAiConfig } from '../../types/config.ts';
import type { IAiAgentFixtureContribution } from './agentFixtureRegistry.ts';

import { createAiAgentFixtureRegistry } from './agentFixtureRegistry.ts';
import { assertAiAgentScenario } from './agentScenario.ts';
import {
  AI_AGENT_SCENARIO_MANIFEST_FILE,
  writeAiAgentScenarioManifest,
} from './agentScenarioManifest.ts';

export const aiAgentFixtureRegistry = createAiAgentFixtureRegistry([]);

export function selectTestAgentFixture(
  app: VonaApplication,
  contributions: readonly IAiAgentFixtureContribution[] = [],
  selectedKey?: string,
) {
  const { env } = app.meta;
  const registry = contributions.length
    ? createAiAgentFixtureRegistry(contributions)
    : aiAgentFixtureRegistry;
  return registry.compose(app, {
    selectedKey: selectedKey || process.env.CABLOY_AI_AGENT_FIXTURE,
    isManagedTestApp: () => !!assertTestAppIdentity(env.META_MODE, env.VONA_TEST_RUN_ID, app.name),
  });
}

export async function publishSelectedTestAgentScenarioManifest(
  app: VonaApplication,
  target?: IAiConfig,
): Promise<string | undefined> {
  if (!app.meta.isTest) return undefined;
  const configured = target ?? (app.config?.modules?.['cabloy-ai'] as IAiConfig | undefined);
  const scenario = configured?.agentScenario;
  if (!scenario) {
    await clearSelectedTestAgentScenarioManifest(app);
    return undefined;
  }
  const runId = assertTestAppIdentity(
    app.meta.env.META_MODE,
    app.meta.env.VONA_TEST_RUN_ID,
    app.name,
  );
  if (!runId) return undefined;
  const paths = getTestClaimPaths(app.projectPath, runId);
  return await writeAiAgentScenarioManifest(
    paths.generatedRoot,
    {
      schemaVersion: 1,
      fixtureKey: scenario.key,
      scenario,
      testRunId: runId,
    },
    assertAiAgentScenario,
  );
}

export async function clearSelectedTestAgentScenarioManifest(app: VonaApplication): Promise<void> {
  if (!app.meta.isTest) return;
  const runId = assertTestAppIdentity(
    app.meta.env.META_MODE,
    app.meta.env.VONA_TEST_RUN_ID,
    app.name,
  );
  if (!runId) return;
  const target = join(
    getTestClaimPaths(app.projectPath, runId).generatedRoot,
    AI_AGENT_SCENARIO_MANIFEST_FILE,
  );
  try {
    await deleteTestClaimFile(target);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

export function applyTestAgentFixtureConfig(app: VonaApplication, target?: IAiConfig): void {
  if (!app.meta.isTest) return;
  const configured = target ?? (app.config?.modules?.['cabloy-ai'] as IAiConfig | undefined);
  if (!configured) return;
  const moduleContributions = Object.values(app.meta.modules ?? {}).flatMap(module => {
    return (module.resource.testFixtures ?? []) as IAiAgentFixtureContribution[];
  });
  const selectedFixture = selectTestAgentFixture(
    app,
    [...moduleContributions, ...(configured.agentFixtureContributions ?? [])],
    configured.agentFixtureKey,
  );
  configured.agentFixture = selectedFixture?.fixture;
  configured.agentScenario = selectedFixture?.scenario;
}
