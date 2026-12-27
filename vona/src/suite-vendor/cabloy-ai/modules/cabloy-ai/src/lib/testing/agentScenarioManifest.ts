import { join, resolve } from 'node:path';
import {
  assertTestClaimPrivateDirectory,
  assertTestRunOwner,
  createTestClaimFile,
  deleteTestClaimFile,
  ensureTestClaimPrivateDirectory,
  readTestClaimFile,
  replaceTestClaimFile,
} from 'vona-core';

import type { IAiAgentScenario } from './agentScenario.ts';

export interface IAiAgentScenarioManifest {
  readonly schemaVersion: 1;
  readonly scenario: IAiAgentScenario;
  readonly testRunId: string;
}

export const AI_AGENT_SCENARIO_MANIFEST_FILE = 'ai-agent-scenario.json';
export const AI_AGENT_SCENARIO_MANIFEST_DIRECTORY = '.ai-agent-scenario';
const runIdPattern = /^\d{14}-[a-f0-9]{8}$/;

export function assertAiAgentScenarioManifest(
  manifest: IAiAgentScenarioManifest,
  assertScenario: (scenario: IAiAgentScenario) => void,
): void {
  if (!manifest || typeof manifest !== 'object')
    throw new TypeError('AI agent scenario manifest must be an object');
  if (manifest.schemaVersion !== 1)
    throw new Error(`Unsupported AI agent scenario manifest version: ${manifest.schemaVersion}`);
  if (typeof manifest.testRunId !== 'string' || !runIdPattern.test(manifest.testRunId)) {
    throw new Error('AI agent scenario manifest test run ID is invalid');
  }
  assertScenario(manifest.scenario);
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

async function getManifestTarget(
  root: string,
  runId: string,
  createDirectory: boolean,
): Promise<string> {
  const targetRoot = await assertRunOwnedRoot(root, runId);
  const directory = join(targetRoot, AI_AGENT_SCENARIO_MANIFEST_DIRECTORY);
  if (createDirectory) await ensureTestClaimPrivateDirectory(directory);
  else await assertTestClaimPrivateDirectory(directory, false);
  return join(directory, AI_AGENT_SCENARIO_MANIFEST_FILE);
}

export async function writeAiAgentScenarioManifest(
  root: string,
  manifest: IAiAgentScenarioManifest,
  assertScenario: (scenario: IAiAgentScenario) => void,
): Promise<string> {
  const target = await getManifestTarget(root, manifest.testRunId, true);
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
  const target = await getManifestTarget(root, expectedRunId, false);
  const manifest = parseAiAgentScenarioManifest(await readTestClaimFile(target), assertScenario);
  if (manifest.testRunId !== expectedRunId) {
    throw new Error('AI agent scenario manifest run ID does not match the current run');
  }
  return manifest;
}

export async function clearAiAgentScenarioManifest(
  root: string,
  expectedRunId: string,
): Promise<void> {
  const target = await getManifestTarget(root, expectedRunId, false);
  await deleteTestClaimFile(target);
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
