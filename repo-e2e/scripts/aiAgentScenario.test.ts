import assert from 'node:assert/strict';
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';

import { getTestClaimPaths } from '../../vona/packages-vona/vona-core/src/lib/core/testClaim.ts';
import {
  assertManagedAiAgentScenarioBinding,
  loadManagedAiAgentScenarioManifest,
  runAiAgentScenario,
  runAiAgentScenarioManifest,
  runManagedAiAgentScenario,
} from './aiAgentScenario.ts';

test('runs serializable AI scenario steps through caller-owned adapters', async () => {
  const events: string[] = [];
  const request = {
    fetch: async (url: string, options: { method: string }) => {
      events.push(`api:${options.method}:${url}`);
      return { status: () => 200 };
    },
  };
  await runAiAgentScenario({
    request: request as never,
    scenario: {
      key: 'library-loan:chat-read',
      steps: [
        {
          kind: 'prompt',
          text: '[library-loan-list]',
          expectReply: { includes: ['Current library loans'] },
        },
        { kind: 'proposal', action: 'expect', toolName: 'library-loan_loan_review' },
        { kind: 'reload' },
        { kind: 'api', method: 'GET', path: '/api/library/loan', expectStatus: 200 },
      ],
    },
    apiOrigin: 'http://127.0.0.1:7102',
    sendPrompt: async text => {
      events.push(`prompt:${text}`);
      return 'Current library loans: 1.';
    },
    expectProposal: async toolName => events.push(`expect:${toolName}`),
    reload: async () => events.push('reload'),
  });
  assert.deepEqual(events, [
    'prompt:[library-loan-list]',
    'expect:library-loan_loan_review',
    'reload',
    'api:GET:http://127.0.0.1:7102/api/library/loan',
  ]);
});

test('runs a selected synthetic scenario from a validated manifest', async () => {
  const events: string[] = [];
  await runAiAgentScenarioManifest({
    request: { fetch: async () => ({ status: () => 200 }) } as never,
    manifest: {
      schemaVersion: 1,
      fixtureKey: 'synthetic-fixture:chat',
      testRunId: '20261226040000-a1b2c3d4',
      scenario: {
        key: 'synthetic-fixture:chat',
        steps: [{ kind: 'prompt', text: '[synthetic-fixture-chat]' }],
      },
    },
    expectedRunId: '20261226040000-a1b2c3d4',
    sendPrompt: async text => {
      events.push(text);
      return 'ok';
    },
  });
  assert.deepEqual(events, ['[synthetic-fixture-chat]']);
});

test('loads and runs the selected synthetic scenario from the isolated run area', async () => {
  const projectPath = await mkdtemp(join(process.cwd(), '.tmp-repo-e2e-ai-manifest-'));
  const runId = '20261226060000-a1b2c3d4';
  try {
    const paths = getTestClaimPaths(projectPath, runId);
    await mkdir(paths.generatedRoot, { recursive: true });
    await writeFile(join(paths.generatedRoot, '.vona-test-owner'), `${runId}\n`);
    await writeFile(
      join(paths.generatedRoot, 'ai-agent-scenario.json'),
      `${JSON.stringify({
        schemaVersion: 1,
        fixtureKey: 'synthetic-fixture:chat',
        testRunId: runId,
        scenario: {
          key: 'synthetic-fixture:chat',
          steps: [{ kind: 'prompt', text: '[synthetic-fixture-chat]' }],
        },
      })}\n`,
    );
    await chmod(join(paths.generatedRoot, 'ai-agent-scenario.json'), 0o600);
    const loaded = await loadManagedAiAgentScenarioManifest({ projectPath, runId });
    assert.equal(loaded.scenario.key, 'synthetic-fixture:chat');
    assert.equal(
      assertManagedAiAgentScenarioBinding(loaded, 'synthetic-fixture:chat').fixtureKey,
      'synthetic-fixture:chat',
    );
    const events: string[] = [];
    await runManagedAiAgentScenario({
      projectPath,
      runId,
      request: { fetch: async () => ({ status: () => 200 }) } as never,
      sendPrompt: async text => {
        events.push(text);
        return 'ok';
      },
    });
    assert.deepEqual(events, ['[synthetic-fixture-chat]']);
  } finally {
    await rm(projectPath, { recursive: true, force: true });
  }
});

test('rejects missing, stale, corrupt, and foreign managed manifests', async () => {
  const projectPath = await mkdtemp(join(process.cwd(), '.tmp-repo-e2e-ai-manifest-'));
  const runId = '20261226060001-a1b2c3d4';
  try {
    const paths = getTestClaimPaths(projectPath, runId);
    await mkdir(paths.generatedRoot, { recursive: true });
    await writeFile(join(paths.generatedRoot, '.vona-test-owner'), `${runId}\n`);
    await assert.rejects(loadManagedAiAgentScenarioManifest({ projectPath, runId }), /ENOENT/);
    await writeFile(join(paths.generatedRoot, 'ai-agent-scenario.json'), '{broken');
    await chmod(join(paths.generatedRoot, 'ai-agent-scenario.json'), 0o600);
    await assert.rejects(
      loadManagedAiAgentScenarioManifest({ projectPath, runId }),
      /JSON is invalid/,
    );
    await writeFile(
      join(paths.generatedRoot, 'ai-agent-scenario.json'),
      JSON.stringify({
        schemaVersion: 1,
        fixtureKey: 'synthetic-fixture:chat',
        testRunId: '20261226060002-a1b2c3d4',
        scenario: {
          key: 'synthetic-fixture:chat',
          steps: [{ kind: 'prompt', text: '[synthetic-fixture-chat]' }],
        },
      }),
    );
    await chmod(join(paths.generatedRoot, 'ai-agent-scenario.json'), 0o600);
    await assert.rejects(
      loadManagedAiAgentScenarioManifest({ projectPath, runId }),
      /run ID does not match/,
    );
    await writeFile(join(paths.generatedRoot, '.vona-test-owner'), 'another-run\n');
    await assert.rejects(
      loadManagedAiAgentScenarioManifest({ projectPath, runId }),
      /not owned by the current run/,
    );
  } finally {
    await rm(projectPath, { recursive: true, force: true });
  }
});

test('rejects a managed Scenario binding that disagrees with the selected fixture', () => {
  assert.throws(
    () =>
      assertManagedAiAgentScenarioBinding(
        {
          schemaVersion: 1,
          fixtureKey: 'synthetic-fixture:chat',
          testRunId: '20261226060003-a1b2c3d4',
          scenario: {
            key: 'synthetic-fixture:chat',
            steps: [{ kind: 'prompt', text: '[synthetic-fixture-chat]' }],
          },
        },
        'training-student:chat',
      ),
    /does not match the selected manifest/,
  );
});

test('fails when a scenario requires an adapter that was not supplied', async () => {
  await assert.rejects(
    runAiAgentScenario({
      request: { fetch: async () => ({ status: () => 200 }) } as never,
      scenario: {
        key: 'library-loan:chat-read',
        steps: [{ kind: 'reload' }],
      },
      sendPrompt: async () => '',
    }),
    /reload adapter is unavailable/,
  );
});
