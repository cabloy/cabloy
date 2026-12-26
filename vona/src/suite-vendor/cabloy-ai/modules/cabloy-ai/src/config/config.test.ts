import type { VonaApplication } from 'vona';

import { simulateReadableStream } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { assertTestAppIdentity } from 'vona';
import { getTestClaimPaths } from 'vona-core';

import type { IAiAgentFixtureContribution } from '../lib/testing/agentFixtureRegistry.ts';
import type { IAiConfig } from '../types/config.ts';

import { createAiAgentFixtureRegistry } from '../lib/testing/agentFixtureRegistry.ts';
import { assertAiAgentScenario } from '../lib/testing/agentScenario.ts';
import { writeAiAgentScenarioManifest } from '../lib/testing/agentScenarioManifest.ts';

const scriptedModels = new WeakSet<object>();
export function isScriptedTestModel(model: object): boolean {
  return scriptedModels.has(model);
}
export const testApiKey = 'cabloy-ai-test-only-config-key-74a9';

const titleGates = new Map<string, (signal?: AbortSignal) => Promise<void>>();
export function registerTitleTestGate(text: string, wait: (signal?: AbortSignal) => Promise<void>) {
  if (titleGates.has(text)) throw new Error('Duplicate Chat title test gate');
  titleGates.set(text, wait);
  return () => titleGates.delete(text);
}

// An ordinary SDK model using the real compatible factory and an owned, test-only transport.
export const compatibleTestProvider = 'ordinary-chat-test';
const compatibleBaseURL = 'https://ordinary-chat.invalid/v1';
const compatibleFetches = new Map<string, typeof globalThis.fetch>();
export function registerCompatibleTestFetch(modelId: string, fetch: typeof globalThis.fetch) {
  if (compatibleFetches.has(modelId)) throw new Error('Duplicate Chat test transport');
  compatibleFetches.set(modelId, fetch);
  return () => compatibleFetches.delete(modelId);
}
const compatibleFetch: typeof globalThis.fetch = async (input, init) => {
  const { model } = JSON.parse(String(init?.body));
  const fetch = compatibleFetches.get(model);
  if (String(input) !== `${compatibleBaseURL}/chat/completions` || !fetch)
    throw new Error('Unregistered Chat test request');
  return await fetch(input, init);
};

export const responsesTestProvider = 'responses-chat-test';
export const responsesBaseURL = 'https://responses-chat.invalid/v1';
const responsesFetches = new Map<string, typeof globalThis.fetch>();
export function registerResponsesTestFetch(modelId: string, fetch: typeof globalThis.fetch) {
  if (responsesFetches.has(modelId)) throw new Error('Duplicate Responses test transport');
  responsesFetches.set(modelId, fetch);
  return () => responsesFetches.delete(modelId);
}
export const responsesTestFetch: typeof globalThis.fetch = async (input, init) => {
  const { model } = JSON.parse(String(init?.body));
  const fetch = responsesFetches.get(model);
  if (String(input) !== `${responsesBaseURL}/responses` || !fetch)
    throw new Error('Unregistered Responses test request');
  return await fetch(input, init);
};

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
  if (!scenario) return undefined;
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
      fixtureKey: configured?.agentFixtureKey ?? scenario.key,
      scenario,
      testRunId: runId,
    },
    assertAiAgentScenario,
  );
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
    [...moduleContributions, ...(configured?.agentFixtureContributions ?? [])],
    configured?.agentFixtureKey,
  );
  if (selectedFixture) {
    configured.agentFixture = selectedFixture.fixture;
    if (selectedFixture.scenario) configured.agentScenario = selectedFixture.scenario;
  }
}

// Called only by config.ts in managed test mode. Never a fallback for deployment configuration.
export function testConfig(app: VonaApplication): Partial<IAiConfig> {
  const configured = app.config?.modules?.['cabloy-ai'] as
    | {
        agentFixtureContributions?: readonly IAiAgentFixtureContribution[];
        agentFixtureKey?: string;
      }
    | undefined;
  const selectedFixture = selectTestAgentFixture(
    app,
    configured?.agentFixtureContributions ?? [],
    configured?.agentFixtureKey,
  );
  return {
    ...(selectedFixture && {
      agentFixture: selectedFixture.fixture,
      ...(selectedFixture.scenario && { agentScenario: selectedFixture.scenario }),
    }),
    providerFactories: {
      test: options => ({
        languageModel: modelId => {
          // Per-model capture for internal SDK assertions, never response text or raw errors.
          const providerMetadata = { test: { apiKey: options.apiKey ?? null } };
          const usage = {
            inputTokens: { total: 3, noCache: 1, cacheRead: 1, cacheWrite: 1 },
            outputTokens: { total: 4, text: 4, reasoning: 0 },
          };
          const finishReason = { unified: 'stop' as const, raw: 'stop' };
          const model = new MockLanguageModelV4({
            provider: 'cabloy-ai-test',
            modelId,
            doGenerate: async ({ prompt, abortSignal }) => {
              const message = prompt.filter(item => item.role === 'user').at(-1);
              const text =
                message?.content
                  .filter(item => item.type === 'text')
                  .map(item => item.text)
                  .join('') ?? '';
              if (text.includes('[error]') || text.includes('[title-error]'))
                throw new Error('Test provider failure');
              await titleGates.get(text)?.(abortSignal);
              return {
                content: [{ type: 'text', text: `AI test response: ${text}` }],
                usage,
                finishReason,
                warnings: [],
                providerMetadata,
              };
            },
            doStream: async ({ prompt, tools }) => {
              const message = prompt.filter(item => item.role === 'user').at(-1);
              const content =
                message?.content
                  .filter(item => item.type === 'text')
                  .map(item => item.text)
                  .join('') ?? '';
              const isContinuation = prompt.some(
                item =>
                  item.role === 'system' && item.content.includes('the confirmedAction receipt'),
              );
              const continuation = isContinuation
                ? (JSON.parse(content) as {
                    request: string;
                    confirmedAction: { toolName: string; result: unknown };
                  })
                : undefined;
              const text = continuation?.request ?? content;
              app.config.modules['cabloy-ai']?.agentFixture?.assertPrompt?.(text, prompt);
              if (text.includes('[error]')) throw new Error('Test provider failure');
              const previous = prompt
                .filter(message => message.role === 'assistant')
                .flatMap(message => message.content)
                .filter(item => item.type === 'text')
                .map(item => item.text);
              if (
                text.includes('[chat-revoked-context]') &&
                (previous.length || prompt.filter(item => item.role === 'user').length !== 1)
              ) {
                throw new Error('Revoked model history must be omitted');
              }
              const resultFor = (id: string) => {
                for (const item of prompt) {
                  if (item.role !== 'tool') continue;
                  for (const result of item.content) {
                    if (
                      result.type === 'tool-result' &&
                      result.toolCallId === id &&
                      result.output.type === 'json'
                    ) {
                      return result.output.value;
                    }
                  }
                }
              };
              const requested = (toolName: string, input: object, toolCallId: string) => ({
                type: 'tool-call' as const,
                toolCallId,
                toolName,
                input: JSON.stringify(input),
              });
              const call = (...calls: ReturnType<typeof requested>[]) => ({
                stream: simulateReadableStream({
                  chunks: [
                    { type: 'stream-start' as const, warnings: [] },
                    { type: 'text-start' as const, id: 'test-intermediate' },
                    {
                      type: 'text-delta' as const,
                      id: 'test-intermediate',
                      delta: 'Checking local tools…',
                    },
                    { type: 'text-end' as const, id: 'test-intermediate' },
                    ...calls,
                    {
                      type: 'finish' as const,
                      usage,
                      finishReason: { unified: 'tool-calls' as const, raw: 'tool-calls' },
                    },
                  ],
                }),
              });
              const step = app.config.modules['cabloy-ai']?.agentFixture?.script?.({
                text,
                previous,
                previousPrompts: prompt
                  .filter(item => item.role === 'user')
                  .slice(0, -1)
                  .flatMap(item =>
                    item.content.map(part => (part.type === 'text' ? part.text : '')),
                  ),
                hasTool: name => tools?.some(item => item.name === name) ?? false,
                resultFor,
                confirmed: continuation?.confirmedAction,
              });
              if (step && 'calls' in step) {
                return call(...step.calls.map(({ name, args, id }) => requested(name, args, id)));
              }
              const answer = step?.answer;
              const reply = answer ?? `AI test response: ${text}`;
              const output = answer === undefined ? text : reply;
              return {
                stream: simulateReadableStream({
                  initialDelayInMs: 0,
                  chunkDelayInMs: text.includes('[slow]')
                    ? 1500
                    : text.includes('[chat-direct]')
                      ? 500
                      : 40,
                  chunks: [
                    { type: 'stream-start' as const, warnings: [] },
                    { type: 'text-start' as const, id: 'text-1' },
                    ...(answer === undefined
                      ? [{ type: 'text-delta' as const, id: 'text-1', delta: 'AI test response: ' }]
                      : []),
                    ...[
                      output.slice(0, Math.ceil(output.length / 2)),
                      output.slice(Math.ceil(output.length / 2)),
                    ]
                      .filter(Boolean)
                      .map(delta => ({ type: 'text-delta' as const, id: 'text-1', delta })),
                    { type: 'text-end' as const, id: 'text-1' },
                    { type: 'finish' as const, usage, finishReason, providerMetadata },
                  ],
                }),
              };
            },
          });
          scriptedModels.add(model);
          return model;
        },
      }),
    },
    aiProviders: {
      'admin-routing-test': {
        factory: 'openai',
        options: {
          baseURL: 'https://admin-routing.invalid/v1',
          apiKey: testApiKey,
          fetch: responsesTestFetch,
        },
      },
      'default': { factory: 'test', options: { apiKey: testApiKey } },
      [compatibleTestProvider]: {
        factory: 'openaiCompatible',
        options: { baseURL: compatibleBaseURL, fetch: compatibleFetch, includeUsage: true },
      },
      [responsesTestProvider]: {
        factory: 'openai',
        options: { baseURL: responsesBaseURL, apiKey: testApiKey, fetch: responsesTestFetch },
      },
    },
    aiModels: {
      'default': {
        provider: 'default',
        modelId: 'test-model',
      },
      // This unused mock Model owns the managed Admin tuning acceptance writes.
      'e2e-fixture:admin-model': {
        provider: 'default',
        modelId: 'test-admin-model',
      },
    },
  };
}
