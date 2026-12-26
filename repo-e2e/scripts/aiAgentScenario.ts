import type { APIRequestContext } from '@playwright/test';

import type { IAiAgentScenario } from '../../vona/src/suite-vendor/cabloy-ai/modules/cabloy-ai/src/lib/testing/agentScenario.ts';

import { getTestClaimPaths } from '../../vona/packages-vona/vona-core/src/lib/core/testClaim.ts';
import { assertAiAgentScenario } from '../../vona/src/suite-vendor/cabloy-ai/modules/cabloy-ai/src/lib/testing/agentScenario.ts';
import {
  parseAiAgentScenarioManifest,
  readAiAgentScenarioManifest,
} from '../../vona/src/suite-vendor/cabloy-ai/modules/cabloy-ai/src/lib/testing/agentScenarioManifest.ts';

export interface IAiAgentScenarioRunnerOptions {
  readonly request: APIRequestContext;
  readonly scenario: unknown;
  readonly apiOrigin?: string;
  readonly sendPrompt: (text: string) => Promise<string>;
  readonly expectProposal?: (toolName?: string) => Promise<void>;
  readonly confirmProposal?: (toolName?: string) => Promise<void>;
  readonly rejectProposal?: (toolName?: string) => Promise<void>;
  readonly reload?: () => Promise<void>;
}

/**
 * Executes the serializable AI scenario steps with the existing managed Chat
 * adapter supplied by the caller. It owns no login, browser, or preparation
 * policy; those remain in the managed E2E harness.
 */
export async function runAiAgentScenario(options: IAiAgentScenarioRunnerOptions): Promise<void> {
  const scenario = (
    typeof options.scenario === 'string' ? JSON.parse(options.scenario) : options.scenario
  ) as IAiAgentScenario;
  assertAiAgentScenario(scenario);
  for (const step of scenario.steps) {
    if (step.kind === 'prompt') {
      const reply = await options.sendPrompt(step.text);
      if (step.expectReply?.equals !== undefined) {
        if (reply !== step.expectReply.equals)
          throw new Error(`AI scenario reply mismatch: ${scenario.key}`);
      }
      for (const expected of step.expectReply?.includes ?? []) {
        if (!reply.includes(expected))
          throw new Error(`AI scenario reply missing expected text: ${expected}`);
      }
    } else if (step.kind === 'proposal') {
      const handler =
        step.action === 'expect'
          ? options.expectProposal
          : step.action === 'confirm'
            ? options.confirmProposal
            : options.rejectProposal;
      if (!handler) throw new Error(`AI scenario proposal adapter is unavailable: ${scenario.key}`);
      await handler(step.toolName);
    } else if (step.kind === 'reload') {
      if (!options.reload)
        throw new Error(`AI scenario reload adapter is unavailable: ${scenario.key}`);
      await options.reload();
    } else if (step.kind === 'api') {
      const response = await options.request.fetch(`${options.apiOrigin ?? ''}${step.path}`, {
        method: step.method,
      });
      if (response.status() !== step.expectStatus) {
        throw new Error(
          `AI scenario API status mismatch: ${step.method} ${step.path} expected ${step.expectStatus}, got ${response.status()}`,
        );
      }
    }
  }
}

export interface IManagedAiAgentScenarioManifestOptions {
  readonly projectPath: string;
  readonly runId: string;
}

export function assertManagedAiAgentScenarioBinding(
  manifest: unknown,
  expectedScenarioKey: string,
) {
  const parsed = parseAiAgentScenarioManifest(manifest, assertAiAgentScenario);
  if (parsed.scenario.key !== expectedScenarioKey) {
    throw new Error(
      `Managed AI browser Scenario does not match the selected manifest: expected ${expectedScenarioKey}, got ${parsed.scenario.key}`,
    );
  }
  return parsed;
}

export async function loadManagedAiAgentScenarioManifest(
  options: IManagedAiAgentScenarioManifestOptions,
) {
  const paths = getTestClaimPaths(options.projectPath, options.runId);
  return await readAiAgentScenarioManifest(
    paths.generatedRoot,
    options.runId,
    assertAiAgentScenario,
  );
}

export async function runAiAgentScenarioManifest(
  options: Omit<IAiAgentScenarioRunnerOptions, 'scenario'> & {
    readonly manifest: unknown;
    readonly expectedRunId: string;
  },
): Promise<void> {
  const manifest = parseAiAgentScenarioManifest(options.manifest, assertAiAgentScenario);
  if (manifest.testRunId !== options.expectedRunId) {
    throw new Error('AI agent scenario manifest run ID does not match the current run');
  }
  await runAiAgentScenario({ ...options, scenario: manifest.scenario });
}

export async function runManagedAiAgentScenario(
  options: Omit<IAiAgentScenarioRunnerOptions, 'scenario'> & IManagedAiAgentScenarioManifestOptions,
): Promise<void> {
  const manifest = await loadManagedAiAgentScenarioManifest(options);
  await runAiAgentScenarioManifest({
    ...options,
    manifest,
    expectedRunId: options.runId,
  });
}
