import { join, resolve } from 'node:path';
import {
  assertTestRunOwner,
  createTestClaimFile,
  readTestClaimFile,
  replaceTestClaimFile,
} from 'vona-core';

import type { IAiAgentScenario } from './agentScenario.ts';

export interface IAiAgentScenarioManifest {
  readonly schemaVersion: 1;
  readonly fixtureKey: string;
  readonly scenario: IAiAgentScenario;
  readonly testRunId: string;
}

const namespacedKey = /^[a-z0-9]+(?:[-_][a-z0-9]+)*:[a-z0-9]+(?:[-_][a-z0-9]+)*$/;
const runIdPattern = /^\d{14}-[a-f0-9]{8}$/;

export function assertAiAgentScenarioManifest(
  manifest: IAiAgentScenarioManifest,
  assertScenario: (scenario: IAiAgentScenario) => void,
): void {
  if (!manifest || typeof manifest !== 'object')
    throw new TypeError('AI agent scenario manifest must be an object');
  if (manifest.schemaVersion !== 1)
    throw new Error(`Unsupported AI agent scenario manifest version: ${manifest.schemaVersion}`);
  if (typeof manifest.fixtureKey !== 'string' || !namespacedKey.test(manifest.fixtureKey)) {
    throw new Error(`AI agent scenario manifest fixture key is invalid: ${manifest.fixtureKey}`);
  }
  if (typeof manifest.testRunId !== 'string' || !runIdPattern.test(manifest.testRunId)) {
    throw new Error('AI agent scenario manifest test run ID is invalid');
  }
  assertScenario(manifest.scenario);
  if (manifest.scenario.key !== manifest.fixtureKey) {
    throw new Error('AI agent scenario manifest fixture key does not match scenario key');
  }
}

export function serializeAiAgentScenarioManifest(
  manifest: IAiAgentScenarioManifest,
  assertScenario: (scenario: IAiAgentScenario) => void,
): string {
  assertAiAgentScenarioManifest(manifest, assertScenario);
  return JSON.stringify(manifest);
}

async function assertRunOwnedRoot(root: string, runId: string): Promise<string> {
  const targetRoot = resolve(root);
  try {
    assertTestRunOwner(targetRoot, runId);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw error;
    throw new Error('AI agent scenario manifest root is not owned by the current run', {
      cause: error,
    });
  }
  return targetRoot;
}

export async function writeAiAgentScenarioManifest(
  root: string,
  manifest: IAiAgentScenarioManifest,
  assertScenario: (scenario: IAiAgentScenario) => void,
): Promise<string> {
  const targetRoot = await assertRunOwnedRoot(root, manifest.testRunId);
  const target = join(targetRoot, 'ai-agent-scenario.json');
  const content = serializeAiAgentScenarioManifest(manifest, assertScenario);
  const serialized = `${content}\n`;
  try {
    await createTestClaimFile(target, serialized);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    await replaceTestClaimFile(target, serialized);
  }
  return target;
}

export async function readAiAgentScenarioManifest(
  root: string,
  expectedRunId: string,
  assertScenario: (scenario: IAiAgentScenario) => void,
): Promise<IAiAgentScenarioManifest> {
  const targetRoot = await assertRunOwnedRoot(root, expectedRunId);
  const target = join(targetRoot, 'ai-agent-scenario.json');
  const manifest = parseAiAgentScenarioManifest(await readTestClaimFile(target), assertScenario);
  if (manifest.testRunId !== expectedRunId) {
    throw new Error('AI agent scenario manifest run ID does not match the current run');
  }
  return manifest;
}

export function parseAiAgentScenarioManifest(
  value: string | unknown,
  assertScenario: (scenario: IAiAgentScenario) => void,
): IAiAgentScenarioManifest {
  let parsed: unknown;
  try {
    parsed = typeof value === 'string' ? JSON.parse(value) : value;
  } catch {
    throw new Error('AI agent scenario manifest JSON is invalid');
  }
  assertAiAgentScenarioManifest(parsed as IAiAgentScenarioManifest, assertScenario);
  return parsed as IAiAgentScenarioManifest;
}
