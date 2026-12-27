import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import {
  AI_AGENT_SCENARIO_MANIFEST_DIRECTORY,
  AI_AGENT_SCENARIO_MANIFEST_FILE,
  assertAiAgentScenario,
  parseAiAgentScenarioManifest,
  readAiAgentScenarioManifest,
  serializeAiAgentScenarioManifest,
  writeAiAgentScenarioManifest,
} from '../src/lib/testing.ts';

const runId = '20261226040000-a1b2c3d4';
const scenario = {
  key: 'synthetic-fixture:chat',
  steps: [{ kind: 'prompt' as const, text: '[synthetic-fixture-chat]' }],
};
const manifest = {
  schemaVersion: 1 as const,
  scenario,
  testRunId: runId,
};

describe('cabloy-ai scenario manifest handoff', () => {
  it('writes and reads a run-owned synthetic scenario manifest', async () => {
    const root = await mkdtemp(join(process.cwd(), '.tmp-cabloy-ai-agent-manifest-'));
    try {
      await writeFile(join(root, '.vona-test-owner'), `${runId}\n`);
      const path = await writeAiAgentScenarioManifest(root, manifest, assertAiAgentScenario);
      assert.equal(
        path,
        join(root, AI_AGENT_SCENARIO_MANIFEST_DIRECTORY, AI_AGENT_SCENARIO_MANIFEST_FILE),
      );
      const loaded = await readAiAgentScenarioManifest(root, runId, assertAiAgentScenario);
      assert.deepEqual(loaded, manifest);
      assert.deepEqual(
        parseAiAgentScenarioManifest(
          serializeAiAgentScenarioManifest(manifest, assertAiAgentScenario),
          assertAiAgentScenario,
        ),
        manifest,
      );
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it('rejects a symlink manifest instead of following it', async () => {
    const root = await mkdtemp(join(process.cwd(), '.tmp-cabloy-ai-agent-manifest-'));
    const outside = join(root, 'outside');
    const manifestDirectory = join(root, AI_AGENT_SCENARIO_MANIFEST_DIRECTORY);
    try {
      await writeFile(join(root, '.vona-test-owner'), `${runId}\n`);
      await mkdir(outside);
      await writeFile(join(outside, AI_AGENT_SCENARIO_MANIFEST_FILE), JSON.stringify(manifest));
      await symlink(outside, manifestDirectory, process.platform === 'win32' ? 'junction' : 'dir');
      await assert.rejects(
        readAiAgentScenarioManifest(root, runId, assertAiAgentScenario),
        /Unsafe|not owned by the current run/,
      );
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it('rejects malformed, mismatched, and unsupported manifests', async () => {
    assert.throws(
      () =>
        parseAiAgentScenarioManifest(
          JSON.stringify({
            ...manifest,
            scenario: { ...manifest.scenario, key: 'Other Scenario' },
          }),
          assertAiAgentScenario,
        ),
      /scenario key must be namespaced/,
    );
    assert.throws(
      () =>
        parseAiAgentScenarioManifest(
          JSON.stringify({ ...manifest, schemaVersion: 2 }),
          assertAiAgentScenario,
        ),
      /Unsupported.*version/,
    );
    const root = await mkdtemp(join(process.cwd(), '.tmp-cabloy-ai-agent-manifest-'));
    try {
      await writeFile(join(root, '.vona-test-owner'), `${runId}\n`);
      await writeAiAgentScenarioManifest(root, manifest, assertAiAgentScenario);
      await assert.rejects(
        readAiAgentScenarioManifest(root, '20261226040001-a1b2c3d4', assertAiAgentScenario),
        /root is not owned/,
      );
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
