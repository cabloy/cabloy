import type { TestContext } from 'node:test';
import type { TableIdentity } from 'table-identity';
import type { VonaApplication } from 'vona';
import type { IAiSceneRecord } from 'vona-module-cabloy-ai';

import { createOpenAI } from '@ai-sdk/openai';
import { generateText, isStepCount, simulateReadableStream, streamText, tool } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { deepExtend, runWithZodQueryCoercion } from 'vona';
import { acquireTestLock, app } from 'vona-mock';
import { AiInvocation, config as createConfig } from 'vona-module-cabloy-ai';
import {
  assertAiDatabaseDocument,
  registerResponsesTestFetch,
  responsesBaseURL,
  responsesTestFetch,
  testApiKey,
} from 'vona-module-cabloy-ai/testing';
import { z } from 'zod';

// The HTTP agent test also overrides the default scene in shareTest.
async function lockSharedConfiguration(t: TestContext) {
  t.after(await acquireTestLock('cabloy-ai:shareTest:configuration'));
}

describe('cabloy-ai configuration and facade', { concurrency: false }, () => {
  it('keeps unset environment fields sparse so base connection and model values can inherit', () => {
    const makeConfig = (env: Record<string, string | undefined>, isTest = false) =>
      createConfig({ meta: { env, isTest } } as unknown as VonaApplication);
    for (const empty of [undefined, '']) {
      const config = makeConfig({
        AI_PROVIDER_DEFAULT_FACTORY: empty,
        AI_PROVIDER_DEFAULT_BASEURL: empty,
        AI_PROVIDER_DEFAULT_APIKEY: empty,
        AI_MODEL_DEFAULT_MODELID: empty,
      });
      const providerBase = {
        factory: 'openai',
        options: { baseURL: 'https://fixture.invalid/v1', apiKey: 'base-fixture-only-key' },
      };
      assert.deepEqual(deepExtend({}, providerBase, config.aiProviders.default), providerBase);
      assert.deepEqual(deepExtend({}, { modelId: 'base-model' }, config.aiModels.default), {
        provider: 'default',
        modelId: 'base-model',
      });
      assert.equal(config.base?.aiProviders?.options?.headers?.['accept-encoding'], 'identity');
      assert.equal(config.base?.aiModels?.request?.maxRetries, 0);
    }
    const env = {
      AI_PROVIDER_DEFAULT_FACTORY: 'openaiCompatible',
      AI_PROVIDER_DEFAULT_BASEURL: 'https://named.invalid/v1',
      AI_PROVIDER_DEFAULT_APIKEY: 'named-fixture-only-key',
      AI_MODEL_DEFAULT_PROVIDER: 'alternate',
      AI_MODEL_DEFAULT_MODELID: 'named-model',
    };
    const configured = makeConfig(env);
    assert.deepEqual(configured.aiProviders.default, {
      factory: 'openaiCompatible',
      options: { baseURL: env.AI_PROVIDER_DEFAULT_BASEURL, apiKey: env.AI_PROVIDER_DEFAULT_APIKEY },
    });
    assert.deepEqual(configured.aiModels.default, {
      provider: 'alternate',
      modelId: 'named-model',
    });
    const mocked = makeConfig(env, true);
    assert.equal(mocked.aiProviders.default.factory, 'test');
    assert.equal(mocked.aiProviders.default.options?.apiKey, testApiKey);
    assert.equal(mocked.aiModels.default.modelId, 'test-model');
    assert.equal(mocked.agentFixture, undefined);
  });

  it('resolves config only without materializing rows, preserving SDK result shapes', async () => {
    await app.bean.executor.mockCtx(async () => {
      const scope = app.scope('cabloy-ai');
      const before = await Promise.all([
        scope.model.aiProvider.count(),
        scope.model.aiModel.count(),
        scope.model.aiScene.count(),
      ]);
      const provider = await scope.service.configuration.resolveProvider('default');
      const model = await scope.service.configuration.resolveModel('default');
      assert.equal(provider.options?.headers?.['accept-encoding'], 'identity');
      assert.equal(provider.enabled, true);
      assert.equal(model.request?.maxRetries, 0);
      assert.equal(model.enabled, true);
      const bound = await app.bean.ai.create();
      assert.deepEqual(bound.identity, {
        aiScene: 'cabloy-ai:default',
        aiProvider: 'default',
        aiModel: 'default',
        modelId: 'test-model',
      });
      const result = await bound.generateText({ prompt: 'config only' });
      assert.equal(result.text, 'AI test response: config only');
      assert.equal(result.providerMetadata?.test?.apiKey, testApiKey);
      assert.equal(result.usage.inputTokens, 3);
      const stream = bound.streamText({ prompt: 'stream sync' });
      assert.equal('then' in stream, false);
      assert.ok(stream.stream);
      assert.equal(await stream.text, 'AI test response: stream sync');
      assert.equal((await stream.providerMetadata)?.test?.apiKey, testApiKey);
      assert.deepEqual(
        await Promise.all([
          scope.model.aiProvider.count(),
          scope.model.aiModel.count(),
          scope.model.aiScene.count(),
        ]),
        before,
      );
      assert.equal(JSON.stringify(bound).includes('apiKey'), false);
      assert.equal(JSON.stringify(bound).includes(testApiKey), false);
    });
  });

  it('merges base, named and stored definitions without registering unknown aliases or mutating defaults', async t => {
    await lockSharedConfiguration(t);
    await app.bean.executor.mockCtx(
      async () => {
        const name = `base-${randomUUID()}`;
        const storedName = `stored-${randomUUID()}`;
        Object.defineProperty(app.ctx, 'config', {
          configurable: true,
          value: deepExtend({}, app.ctx.config, {
            modules: {
              'cabloy-ai': {
                base: {
                  aiProviders: {
                    factory: 'test',
                    options: { apiKey: 'base-fixture-key', headers: { accept: 'base' } },
                  },
                  aiModels: {
                    provider: name,
                    modelId: 'base-model',
                    generation: { temperature: 0.5, stopSequences: ['base'] },
                    request: { maxRetries: 2 },
                  },
                },
                aiProviders: {
                  [name]: { options: { headers: { accept: 'named' } } },
                },
                aiModels: {
                  [name]: { generation: { temperature: 0, stopSequences: ['named'] } },
                },
              },
            },
          }),
        });
        const scope = app.scope('cabloy-ai');
        const configuration = scope.service.configuration;
        const before = deepExtend({}, scope.config);
        let providerId: TableIdentity | undefined;
        let modelId: TableIdentity | undefined;
        let storedProviderId: TableIdentity | undefined;
        let storedModelId: TableIdentity | undefined;
        try {
          const provider = await configuration.resolveProvider(name);
          assert.equal(provider.factory, 'test');
          assert.deepEqual(provider.options?.headers, {
            'accept-encoding': 'identity',
            'accept': 'named',
          });
          const namedModel = await configuration.resolveModel(name);
          assert.equal(namedModel.modelId, 'base-model');
          assert.equal(namedModel.generation?.temperature, 0);
          assert.deepEqual(namedModel.generation?.stopSequences, ['named']);
          assert.equal(namedModel.request?.maxRetries, 2);
          const original = await app.bean.ai.create('cabloy-ai:default', { aiModel: name });
          providerId = (
            await configuration.saveProvider(name, {
              options: { apiKey: 'stored-fixture-key', headers: { accept: 'stored' } },
            })
          ).id;
          modelId = (
            await configuration.saveModel(name, {
              generation: { stopSequences: ['stored'] },
              request: { maxRetries: 0 },
            })
          ).id;
          const stored = await configuration.resolveProvider(name);
          assert.deepEqual(stored.options?.headers, {
            'accept-encoding': 'identity',
            'accept': 'stored',
          });
          assert.equal((await configuration.resolveModel(name)).request?.maxRetries, 0);
          assert.deepEqual((await configuration.resolveModel(name)).generation?.stopSequences, [
            'stored',
          ]);
          const updated = await app.bean.ai.create('cabloy-ai:default', { aiModel: name });
          assert.equal(
            (await original.generateText({ prompt: 'snapshot' })).providerMetadata?.test?.apiKey,
            'base-fixture-key',
          );
          assert.equal(
            (await updated.generateText({ prompt: 'snapshot' })).providerMetadata?.test?.apiKey,
            'stored-fixture-key',
          );
          await configuration.saveProvider(name, {});
          await configuration.saveModel(name, {});
          assert.deepEqual((await scope.model.aiProvider.get({ name }))?.overrides, {});
          assert.deepEqual((await scope.model.aiModel.get({ name }))?.overrides, {});
          assert.equal(
            (await configuration.resolveProvider(name)).options?.apiKey,
            'base-fixture-key',
          );
          assert.equal((await configuration.resolveModel(name)).request?.maxRetries, 2);
          storedProviderId = (await configuration.saveProvider(storedName, {})).id;
          storedModelId = (await configuration.saveModel(storedName, { provider: storedName })).id;
          assert.equal(
            (await configuration.resolveProvider(storedName)).options?.headers?.['accept-encoding'],
            'identity',
          );
          assert.equal((await configuration.resolveModel(storedName)).modelId, 'base-model');
          assert.equal((await configuration.resolveModel(storedName)).request?.maxRetries, 2);
          await assert.rejects(
            () => configuration.resolveProvider(`unknown-${name}`),
            /AI_PROVIDER_FACTORY_NOT_REGISTERED/,
          );
          await assert.rejects(
            () => configuration.resolveModel(`unknown-${name}`),
            /AI_MODEL_INCOMPLETE/,
          );
          await configuration.saveProvider(storedName, { enabled: false });
          await assert.rejects(
            () => configuration.resolveProvider(storedName),
            /AI_PROVIDER_DISABLED/,
          );
          await app.bean.executor.mockCtx(
            async () => {
              await assert.rejects(
                () => app.scope('cabloy-ai').service.configuration.resolveProvider(storedName),
                /AI_PROVIDER_FACTORY_NOT_REGISTERED/,
              );
            },
            { instanceName: '' },
          );
          assert.deepEqual(scope.config, before);
        } finally {
          if (storedModelId) await scope.model.aiModel.delete({ id: storedModelId });
          if (modelId) await scope.model.aiModel.delete({ id: modelId });
          if (storedProviderId) await scope.model.aiProvider.delete({ id: storedProviderId });
          if (providerId) await scope.model.aiProvider.delete({ id: providerId });
        }
      },
      { instanceName: 'shareTest' as never },
    );
  });

  it('uses registered openaiCompatible chat generation and streaming with optional credentials', async () => {
    await app.bean.executor.mockCtx(async () => {
      const factory = app.scope('cabloy-ai').config.providerFactories.openaiCompatible;
      const calls: { url: string; headers: Headers; body: Record<string, unknown> }[] = [];
      const fetch: typeof globalThis.fetch = async (url, init) => {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        calls.push({ url: String(url), headers: new Headers(init?.headers), body });
        const usage = { prompt_tokens: 3, completion_tokens: 4, total_tokens: 7 };
        if (body.stream) {
          const chunks = [
            {
              choices: [{ index: 0, delta: { role: 'assistant', content: 'Compatible response' } }],
            },
            { choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], usage },
          ];
          return new Response(
            `${chunks.map(chunk => `data: ${JSON.stringify(chunk)}\n\n`).join('')}data: [DONE]\n\n`,
            { headers: { 'content-type': 'text/event-stream' } },
          );
        }
        return Response.json({
          choices: [
            {
              message: { role: 'assistant', content: 'Compatible response' },
              finish_reason: 'stop',
            },
          ],
          usage,
        });
      };
      for (const apiKey of ['cabloy-ai-test-only-compatible-key', undefined]) {
        const model = factory({
          baseURL: 'https://compatible.invalid/v1/',
          apiKey,
          name: 'must-not-change-the-namespace',
          includeUsage: true,
          fetch,
        }).languageModel('compatible-model');
        const options = {
          model,
          prompt: 'compatible request',
          maxRetries: 0,
          providerOptions: { openaiCompatible: { fixture_option: 'forwarded' } },
        };
        const result = await generateText(options);
        assert.equal(result.text, 'Compatible response');
        assert.equal(result.usage.inputTokens, 3);
        const stream = streamText(options);
        assert.equal(await stream.text, 'Compatible response');
        assert.equal((await stream.usage).outputTokens, 4);
        const pair = calls.splice(0);
        assert.equal(pair.length, 2);
        for (const call of pair) {
          assert.equal(call.url, 'https://compatible.invalid/v1/chat/completions');
          assert.equal(call.headers.get('authorization'), apiKey ? `Bearer ${apiKey}` : null);
          assert.equal(call.body.model, 'compatible-model');
          assert.equal(call.body.fixture_option, 'forwarded');
          assert.deepEqual(call.body.messages, [{ role: 'user', content: 'compatible request' }]);
        }
        assert.equal(pair[0].body.stream, undefined);
        assert.equal(pair[1].body.stream, true);
        assert.deepEqual(pair[1].body.stream_options, { include_usage: true });
      }
    });
  });

  it('forwards resolved base encoding headers and preserves strict Responses streaming validation', async () => {
    await app.bean.executor.mockCtx(async () => {
      const scope = app.scope('cabloy-ai');
      const factory = scope.config.providerFactories.openai;
      const provider = await scope.service.configuration.resolveProvider('default');
      const configuredHeaders = provider.options?.headers;
      assert.ok(configuredHeaders);
      assert.equal(configuredHeaders['accept-encoding'], 'identity');
      const headers = { 'accept-encoding': configuredHeaders['accept-encoding'] };
      const requestHeaders: Headers[] = [];
      const events = [
        {
          type: 'response.created',
          response: { id: 'resp_fixture', created_at: 1, model: 'fixture-model' },
        },
        {
          type: 'response.output_item.added',
          output_index: 0,
          item: { type: 'message', id: 'msg_fixture' },
        },
        { type: 'response.output_text.delta', item_id: 'msg_fixture', delta: '' },
        { type: 'response.output_text.delta', item_id: 'msg_fixture', delta: 'OK' },
        {
          type: 'response.output_item.done',
          output_index: 0,
          item: { type: 'message', id: 'msg_fixture' },
        },
        {
          type: 'response.completed',
          response: { incomplete_details: null, usage: { input_tokens: 1, output_tokens: 1 } },
        },
      ];
      const fetch: typeof globalThis.fetch = async (_input, init) => {
        requestHeaders.push(new Headers(init?.headers));
        return new Response(events.map(event => `data: ${JSON.stringify(event)}\n\n`).join(''), {
          headers: { 'content-type': 'text/event-stream' },
        });
      };
      for (const coercion of [true, false]) {
        await runWithZodQueryCoercion(coercion, async () => {
          const result = streamText({
            model: factory({ apiKey: 'fixture-only-key', headers, fetch }).languageModel(
              'fixture-model',
            ),
            prompt: 'fixture',
            maxRetries: 0,
            onError: () => {},
          });
          let failed = false;
          for await (const part of result.stream) {
            if (part.type === 'error') failed = true;
          }
          assert.equal(failed, coercion);
          if (!coercion) {
            assert.equal(await result.text, 'OK');
            assert.equal(await result.finishReason, 'stop');
          }
        });
      }
      // The facade must retain its synchronous SDK result while provider work stays strict.
      await runWithZodQueryCoercion(true, async () => {
        const bound = new AiInvocation(
          factory({ apiKey: 'fixture-only-key', headers, fetch }).languageModel('fixture-model'),
          {
            aiScene: 'cabloy-ai:default',
            aiProvider: 'fixture',
            aiModel: 'fixture',
            modelId: 'fixture-model',
          },
          { maxRetries: 0 },
          { maxInputCharacters: 1024, maxOutputTokens: 64, stepTimeoutMs: 1000 },
        );
        const result = bound.streamText({ prompt: 'fixture' });
        assert.equal('then' in result, false);
        for await (const part of result.stream) assert.notEqual(part.type, 'error');
        assert.equal(await result.text, 'OK');
        assert.equal(await result.finishReason, 'stop');
        // A trusted per-call policy overrides the provider's shared header.
        const overridden = bound.streamText({
          prompt: 'fixture',
          headers: { 'accept-encoding': 'gzip' },
        });
        assert.equal(await overridden.text, 'OK');
        const agent = await bound.streamAgent({ prompt: 'fixture', maxSteps: 1 });
        assert.equal(agent.status, 'finished');
        assert.equal(agent.summary.text, 'OK');
      });
      // Direct SDK factories bypass Cabloy configuration resolution, including base.
      await runWithZodQueryCoercion(false, async () => {
        const independent = streamText({
          model: factory({ apiKey: 'fixture-only-key', fetch }).languageModel('fixture-model'),
          prompt: 'fixture',
          maxRetries: 0,
        });
        assert.equal(await independent.text, 'OK');
      });
      assert.deepEqual(
        requestHeaders.map(item => item.get('accept-encoding')),
        ['identity', 'identity', 'identity', 'gzip', 'identity', null],
      );
    });
  });

  it('continues a Responses function call with a matching function_call_output', async () => {
    await app.bean.executor.mockCtx(async () => {
      const modelId = 'gpt-4o-mini';
      const requests: Record<string, unknown>[] = [];
      const functionCallAdded = {
        type: 'function_call',
        id: 'fc_item_1',
        call_id: 'call_1',
        name: 'lookup_student',
        arguments: JSON.stringify({ id: 1 }),
      };
      const functionCallDone = { ...functionCallAdded, status: 'completed' };
      const stream = (events: object[]) =>
        new Response(events.map(event => `data: ${JSON.stringify(event)}\n\n`).join(''), {
          headers: { 'content-type': 'text/event-stream' },
        });
      const respond: typeof fetch = async (_input, init) => {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        requests.push(body);
        const input = body.input as unknown[];
        if (requests.length === 1) {
          assert.ok(
            (body.tools as unknown[]).some(
              item => (item as { name: string }).name === 'lookup_student',
            ),
          );
          return stream([
            { type: 'response.created', response: { id: 'resp_1', created_at: 1, model: modelId } },
            { type: 'response.output_item.added', output_index: 0, item: functionCallAdded },
            { type: 'response.output_item.done', output_index: 0, item: functionCallDone },
            { type: 'response.completed', response: {} },
          ]);
        }
        assert.deepEqual(input.at(-1), {
          type: 'function_call_output',
          call_id: 'call_1',
          output: JSON.stringify({ count: 1 }),
        });
        return stream([
          { type: 'response.created', response: { id: 'resp_2', created_at: 1, model: modelId } },
          {
            type: 'response.output_item.added',
            output_index: 0,
            item: { type: 'message', id: 'msg_2', phase: 'final_answer' },
          },
          {
            type: 'response.output_text.delta',
            item_id: 'msg_2',
            output_index: 0,
            delta: 'There is 1 student.',
          },
          {
            type: 'response.output_item.done',
            output_index: 0,
            item: { type: 'message', id: 'msg_2', phase: 'final_answer' },
          },
          { type: 'response.completed', response: {} },
        ]);
      };
      const unregister = registerResponsesTestFetch(modelId, respond);
      try {
        await runWithZodQueryCoercion(false, async () => {
          const model = createOpenAI({
            baseURL: responsesBaseURL,
            apiKey: testApiKey,
            fetch: responsesTestFetch,
          }).languageModel(modelId);
          const result = streamText({
            model,
            messages: [{ role: 'user', content: 'How many students?' }],
            tools: {
              lookup_student: tool({
                description: 'Look up the student count.',
                inputSchema: z.object({ id: z.number() }),
                execute: async () => ({ count: 1 }),
              }),
            },
            toolChoice: 'auto',
            stopWhen: isStepCount(4),
            maxRetries: 0,
          });
          assert.equal(await result.text, 'There is 1 student.');
          assert.equal(await result.finishReason, 'stop');
          assert.equal(requests.length, 2);
        });
      } finally {
        unregister();
      }
    });
  });

  it('resets step limits across a bounded agent loop and reports aggregate usage', async () => {
    const usage = {
      inputTokens: { total: 3, noCache: 3, cacheRead: 0, cacheWrite: 0 },
      outputTokens: { total: 40, text: 40, reasoning: 0 },
    };
    const stepTimeoutMs = 550;
    const model = new MockLanguageModelV4({
      doStream: async ({ abortSignal }) => {
        await delay(310, undefined, { signal: abortSignal });
        return {
          stream: simulateReadableStream({
            chunks: [
              { type: 'stream-start' as const, warnings: [] },
              {
                type: 'tool-call' as const,
                toolCallId: `lookup-${model.doStreamCalls.length}`,
                toolName: 'lookup',
                input: '{}',
              },
              {
                type: 'finish' as const,
                finishReason: { unified: 'tool-calls' as const, raw: 'tool-calls' },
                usage,
              },
            ],
          }),
        };
      },
    });
    const bound = new AiInvocation(
      model,
      {
        aiScene: 'cabloy-ai:default',
        aiProvider: 'fixture',
        aiModel: 'fixture',
        modelId: 'fixture',
      },
      { maxRetries: 0 },
      { maxInputCharacters: 1024, maxOutputTokens: 64, stepTimeoutMs },
    );
    const tools = {
      lookup: tool({
        inputSchema: z.object({}),
        execute: async () => ({ privateValue: 'fixture' }),
      }),
    };
    const prompt = 'lookup'.padEnd(560, 'x');
    const started = performance.now();
    const result = await bound.streamAgent({
      prompt,
      tools,
      maxSteps: 2,
      stopWhen: () => false,
    });
    assert.ok(performance.now() - started > stepTimeoutMs);
    assert.deepEqual(
      model.doStreamCalls.map(call => call.maxOutputTokens),
      [64, 64],
    );
    assert.equal(result.status, 'finished');
    assert.equal(result.usage.inputTokens, 6);
    assert.equal(result.usage.outputTokens, 80);
    assert.deepEqual(result.summary, {
      finishReason: 'tool-calls',
      text: '',
      steps: 2,
      toolCalls: 2,
      invalidToolCalls: 0,
      providerExecutedToolCalls: 0,
      finalStepToolCalls: 1,
    });
    assert.doesNotMatch(JSON.stringify(result), /privateValue|lookup-1/);

    const stopped = await bound.streamAgent({
      prompt: 'lookup',
      tools,
      maxSteps: 2,
      stopWhen: () => true,
    });
    assert.equal(model.doStreamCalls.length, 3);
    assert.equal(stopped.status, 'finished');
    assert.equal(stopped.summary.steps, 1);
  });

  it('checks effective messages and instructions and clamps caller step settings', async () => {
    const usage = {
      inputTokens: { total: 3, noCache: 3, cacheRead: 0, cacheWrite: 0 },
      outputTokens: { total: 4, text: 4, reasoning: 0 },
    };
    const model = new MockLanguageModelV4({
      doGenerate: {
        content: [{ type: 'text', text: 'OK' }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage,
        warnings: [],
      },
    });
    const bound = new AiInvocation(
      model,
      {
        aiScene: 'cabloy-ai:default',
        aiProvider: 'fixture',
        aiModel: 'fixture',
        modelId: 'fixture',
      },
      { instructions: 'Scene instructions' },
      { maxInputCharacters: 128, maxOutputTokens: 64, stepTimeoutMs: 1000 },
    );
    const prompt = 'x'.repeat(120);
    await assert.rejects(() => bound.generateText({ prompt }), /AI_INPUT_LIMIT_EXCEEDED/);
    const rejected = await bound.streamAgent({
      prompt: 'short',
      maxSteps: 1,
      prepareStep: () => ({ instructions: prompt }),
    });
    assert.equal(rejected.status, 'failed');
    assert.equal(rejected.failure.family, 'input_limit');
    assert.equal(model.doGenerateCalls.length + model.doStreamCalls.length, 0);

    const timeouts: unknown[] = [];
    const messages = [{ role: 'user' as const, content: 'replacement' }];
    await bound.generateText({
      prompt,
      timeout: 2000,
      maxOutputTokens: 32,
      prepareStep: () => ({ messages, maxOutputTokens: 128 }),
      onStart: ({ timeout }) => {
        timeouts.push(timeout);
      },
    });
    await bound.generateText({
      messages,
      timeout: { totalMs: 2500, stepMs: 750, chunkMs: 600, tools: { lookupMs: 500 } },
      prepareStep: () => ({ maxOutputTokens: 16 }),
      onStart: ({ timeout }) => {
        timeouts.push(timeout);
      },
    });
    assert.deepEqual(
      model.doGenerateCalls.map(call => call.maxOutputTokens),
      [32, 16],
    );
    assert.deepEqual(timeouts, [
      { totalMs: 2000, stepMs: 1000 },
      { totalMs: 2500, stepMs: 750, chunkMs: 600, tools: { lookupMs: 500 } },
    ]);
  });

  it('emits agent text events and distinguishes cancellation from a provider failure', async () => {
    await app.bean.executor.mockCtx(async () => {
      const bound = await app.bean.ai.create();
      const tags: string[] = [];
      const text = await bound.streamAgent({
        prompt: 'agent direct',
        maxSteps: 1,
        onText: part => tags.push(part.type),
      });
      assert.equal(text.status, 'finished');
      assert.equal(text.summary.text, 'AI test response: agent direct');
      assert.equal(tags[0], 'text-start');
      assert.ok(tags.includes('text-delta'));
      assert.equal(tags.at(-1), 'text-end');

      const abort = new AbortController();
      const cancelled = await bound.streamAgent({
        prompt: 'agent cancel',
        maxSteps: 1,
        abortSignal: abort.signal,
        onText: part => {
          if (part.type === 'text-delta') abort.abort(new Error('test cancellation reason'));
        },
      });
      assert.equal(cancelled.status, 'aborted');
      assert.doesNotMatch(JSON.stringify(cancelled), /test cancellation reason/);

      const failed = await bound.streamAgent({ prompt: '[error]', maxSteps: 1 });
      assert.equal(failed.status, 'failed');
      assert.doesNotMatch(JSON.stringify(failed), /Test provider failure/);
    });
  });

  it('requires an explicit compatible baseURL and keeps facade factory errors safe', async t => {
    await lockSharedConfiguration(t);
    await app.bean.executor.mockCtx(
      async () => {
        const scope = app.scope('cabloy-ai');
        const name = `compatible-${randomUUID()}`;
        let providerId: TableIdentity | undefined;
        let modelId: TableIdentity | undefined;
        try {
          for (const baseURL of [undefined, '', '   ']) {
            assert.throws(() => scope.config.providerFactories.openaiCompatible({ baseURL }), {
              message: 'AI_OPENAI_COMPATIBLE_BASE_URL_REQUIRED',
            });
          }
          providerId = (
            await scope.service.configuration.saveProvider(name, {
              factory: 'openaiCompatible',
              options: { apiKey: 'cabloy-ai-test-only-compatible-key' },
            })
          ).id;
          modelId = (
            await scope.service.configuration.saveModel(name, {
              provider: name,
              modelId: 'compatible-model',
            })
          ).id;
          await assert.rejects(() => app.bean.ai.create('cabloy-ai:default', { aiModel: name }), {
            message: 'AI_FACTORY_FAILED',
          });
        } finally {
          if (modelId) await scope.model.aiModel.delete({ id: modelId });
          if (providerId) await scope.model.aiProvider.delete({ id: providerId });
        }
      },
      { instanceName: 'shareTest' as never },
    );
  });

  it('replaces sparse overrides, refreshes snapshots, uses selected model defaults, and isolates instances', async t => {
    await lockSharedConfiguration(t);
    const name = `test-${randomUUID()}`;
    let modelId: TableIdentity | undefined;
    let providerId: TableIdentity | undefined;
    let sceneId: TableIdentity | undefined;
    await app.bean.executor.mockCtx(
      async () => {
        const scope = app.scope('cabloy-ai');
        const configuration = scope.service.configuration;
        try {
          providerId = (
            await configuration.saveProvider(name, {
              factory: 'test',
              enabled: true,
              options: {
                apiKey: 'cabloy-ai-test-only-database-key-92bf',
                headers: { accept: 'application/json' },
              },
            })
          ).id;
          assert.equal(
            (await scope.model.aiProvider.get({ name }))?.overrides?.options?.apiKey,
            'cabloy-ai-test-only-database-key-92bf',
          );
          assert.equal(
            (await configuration.resolveProvider(name)).options?.apiKey,
            'cabloy-ai-test-only-database-key-92bf',
          );
          modelId = (
            await configuration.saveModel(name, {
              provider: name,
              modelId: 'alternate-test-model',
              generation: { temperature: 0, stopSequences: ['first', 'second'] },
              request: { maxRetries: 0 },
            })
          ).id;
          const original = await app.bean.ai.create();
          sceneId = (
            await configuration.saveScene('cabloy-ai:default', {
              aiModel: name,
              generation: { stopSequences: ['replacement'] },
              limits: { maxOutputTokens: 100, maxSteps: 6, confirmationWindowMs: 60_000 },
            })
          ).id;
          const bound = await app.bean.ai.create();
          const calls: {
            temperature?: number;
            maxOutputTokens?: number;
            stopSequences?: string[];
          }[] = [];
          const result = await bound.generateText({
            prompt: 'defaults',
            onLanguageModelCallStart: event => {
              calls.push(event);
            },
          });
          assert.equal(
            result.providerMetadata?.test?.apiKey,
            'cabloy-ai-test-only-database-key-92bf',
          );
          assert.equal(calls[0].temperature, 0);
          assert.equal(calls[0].maxOutputTokens, 100);
          assert.deepEqual(calls[0].stopSequences, ['replacement']);
          assert.equal(original.identity.aiModel, 'default');
          assert.deepEqual(original.limits, {
            maxInputCharacters: 256_000,
            maxOutputTokens: 2048,
            maxSteps: 10,
            stepTimeoutMs: 120_000,
            confirmationWindowMs: 20 * 60_000,
          });
          await assert.rejects(
            () =>
              configuration.saveScene('cabloy-ai:default', { limits: { confirmationWindowMs: 0 } }),
            z.ZodError,
          );
          await assert.rejects(
            () =>
              configuration.saveScene('cabloy-ai:default', {
                limits: { timeoutMs: 1000 },
              } as never),
            z.ZodError,
          );
          const legacyRequest = { request: { timeout: 1000 } } as never;
          await assert.rejects(() => configuration.saveModel(name, legacyRequest), z.ZodError);
          await assert.rejects(
            () => configuration.saveScene('cabloy-ai:default', legacyRequest),
            z.ZodError,
          );
          await assert.rejects(
            () => app.bean.ai.create('cabloy-ai:default', legacyRequest),
            z.ZodError,
          );
          assert.equal(bound.limits.maxInputCharacters, original.limits.maxInputCharacters);
          assert.equal(bound.identity.aiModel, name);
          assert.equal(
            JSON.stringify(bound).includes('cabloy-ai-test-only-database-key-92bf'),
            false,
          );
          assert.equal(bound.identity.modelId, 'alternate-test-model');
          assert.equal(bound.limits.maxOutputTokens, 100);
          assert.equal(bound.limits.maxSteps, 6);
          await assert.rejects(
            () =>
              app.bean.ai.create('cabloy-ai:default', {
                limits: { maxSteps: 2, confirmationWindowMs: 120_000 },
              } as never),
            z.ZodError,
          );
          assert.deepEqual(
            (await configuration.resolveScene('cabloy-ai:default')).generation?.stopSequences,
            ['replacement'],
          );
          assert.equal((await configuration.resolveModel(name)).generation?.temperature, 0);
          assert.equal((await configuration.resolveModel(name)).request?.maxRetries, 0);
          const overridden = await app.bean.ai.create('cabloy-ai:default', { aiModel: 'default' });
          assert.equal(overridden.identity.modelId, 'test-model');
          assert.equal(
            (await bound.generateText({ prompt: 'still works' })).text,
            'AI test response: still works',
          );
          await configuration.saveScene('cabloy-ai:default', {});
          const restored = await app.bean.ai.create();
          assert.equal(restored.identity.aiModel, 'default');
          assert.equal(restored.limits.maxSteps, original.limits.maxSteps);
          assert.equal(restored.limits.confirmationWindowMs, original.limits.confirmationWindowMs);
          assert.equal(bound.identity.aiModel, name);
          assert.equal(bound.limits.maxSteps, 6);
          assert.equal(bound.limits.confirmationWindowMs, 60_000);
          await configuration.saveModel(name, {
            provider: name,
            modelId: 'new-model-id',
            enabled: false,
          });
          assert.equal((await scope.model.aiModel.get({ name }))?.overrides?.generation, undefined);
          await assert.rejects(() => configuration.resolveModel(name), /AI_MODEL_DISABLED/);
          // A different active instance cannot observe these provider/model additions.
          await app.bean.executor.mockCtx(
            async () => {
              assert.equal(await app.scope('cabloy-ai').model.aiProvider.get({ name }), undefined);
              await assert.rejects(
                () => app.scope('cabloy-ai').service.configuration.resolveModel(name),
                /AI_MODEL_INCOMPLETE/,
              );
            },
            { instanceName: '' },
          );
        } finally {
          if (sceneId) await scope.model.aiScene.delete({ id: sceneId });
          if (modelId) await scope.model.aiModel.delete({ id: modelId });
          if (providerId) await scope.model.aiProvider.delete({ id: providerId });
        }
      },
      { instanceName: 'shareTest' as never },
    );
  });

  it('inherits config credentials, rotates and resets sparse provider overrides without changing bound snapshots', async t => {
    await lockSharedConfiguration(t);
    await app.bean.executor.mockCtx(
      async () => {
        const scope = app.scope('cabloy-ai');
        const configuration = scope.service.configuration;
        let providerId: TableIdentity | undefined;
        try {
          const original = await app.bean.ai.create();
          providerId = (
            await configuration.saveProvider('default', {
              options: { apiKey: 'cabloy-ai-test-only-rotated-key-0e61' },
            })
          ).id;
          assert.equal((await configuration.resolveProvider('default')).factory, 'test');
          const rotated = await app.bean.ai.create();
          assert.equal(
            (await rotated.generateText({ prompt: 'rotated' })).providerMetadata?.test?.apiKey,
            'cabloy-ai-test-only-rotated-key-0e61',
          );
          await configuration.saveProvider('default', {});
          assert.deepEqual((await scope.model.aiProvider.get({ name: 'default' }))?.overrides, {});
          assert.equal(
            (await configuration.resolveProvider('default')).options?.apiKey,
            testApiKey,
          );
          assert.equal(scope.config.aiProviders.default.options?.apiKey, testApiKey);
          assert.equal(
            (await (await app.bean.ai.create()).generateText({ prompt: 'reset' })).providerMetadata
              ?.test?.apiKey,
            testApiKey,
          );
          assert.equal(
            (await original.generateText({ prompt: 'original snapshot' })).providerMetadata?.test
              ?.apiKey,
            testApiKey,
          );
          assert.equal(
            (await rotated.generateText({ prompt: 'rotated snapshot' })).providerMetadata?.test
              ?.apiKey,
            'cabloy-ai-test-only-rotated-key-0e61',
          );
          assert.equal(
            JSON.stringify(rotated).includes('cabloy-ai-test-only-rotated-key-0e61'),
            false,
          );
          await app.bean.executor.mockCtx(
            async () => {
              const other = app.scope('cabloy-ai');
              assert.equal(await other.model.aiProvider.get({ name: 'default' }), undefined);
              assert.equal(
                (await other.service.configuration.resolveProvider('default')).options?.apiKey,
                testApiKey,
              );
            },
            { instanceName: '' },
          );
        } finally {
          if (providerId) await scope.model.aiProvider.delete({ id: providerId });
        }
      },
      { instanceName: 'shareTest' as never },
    );
  });

  it('permits only exact provider options.apiKey while retaining JSON, header and URL guards', () => {
    assert.doesNotThrow(() =>
      assertAiDatabaseDocument({ options: { apiKey: 'dummy' } }, 'provider'),
    );
    assert.throws(
      () => assertAiDatabaseDocument({ options: { apiKey: 'dummy' } }),
      /AI_DATABASE_SECRET_FORBIDDEN/,
    );
    for (const document of [
      { apiKey: 'dummy' },
      { options: { api_key: 'dummy' } },
      { options: { APIKey: 'dummy' } },
      { Options: { apiKey: 'dummy' } },
      { options: { nested: { apiKey: 'dummy' } } },
      { nested: { options: { apiKey: 'dummy' } } },
      { options: { headers: { apiKey: 'dummy' } } },
      { options: { password: 'dummy' } },
    ]) {
      assert.throws(
        () => assertAiDatabaseDocument(document, 'provider'),
        /AI_DATABASE_SECRET_FORBIDDEN/,
      );
    }
    assert.throws(() => assertAiDatabaseDocument({ options: { fetch: () => {} } }, 'provider'));
    assert.throws(
      () => assertAiDatabaseDocument({ options: { headers: { 'x-custom': 'dummy' } } }, 'provider'),
      /AI_DATABASE_SECRET_HEADER_FORBIDDEN/,
    );
    for (const baseURL of [
      'https://user:dummy@example.com',
      'https://example.com?key=dummy',
      'https://example.com#dummy',
    ]) {
      assert.throws(
        () => assertAiDatabaseDocument({ options: { baseURL } }, 'provider'),
        /AI_DATABASE_SECRET_URL_FORBIDDEN/,
      );
    }
  });

  it('rejects unregistered executable configuration, misplaced credentials and disabled admission', async t => {
    await lockSharedConfiguration(t);
    await app.bean.executor.mockCtx(
      async () => {
        const scope = app.scope('cabloy-ai');
        const configuration = scope.service.configuration;
        const name = `invalid-${randomUUID()}`;
        let providerId: TableIdentity | undefined;
        let sceneId: TableIdentity | undefined;
        try {
          await assert.rejects(
            () => configuration.saveProvider(name, { factory: 'unknown' }),
            /AI_PROVIDER_FACTORY_NOT_REGISTERED/,
          );
          await assert.rejects(
            () =>
              configuration.saveProvider(name, {
                factory: 'test',
                options: { nested: { apiKey: 'plaintext' } },
              }),
            /AI_DATABASE_SECRET_FORBIDDEN/,
          );
          await assert.rejects(
            () =>
              configuration.saveProvider(name, {
                factory: 'test',
                options: { headers: { authorization: 'Bearer plaintext' } },
              }),
            /AI_DATABASE_SECRET_FORBIDDEN/,
          );
          await assert.rejects(
            () =>
              configuration.saveProvider(name, {
                factory: 'test',
                options: { headers: { 'x-custom': 'plaintext' } },
              }),
            /AI_DATABASE_SECRET_HEADER_FORBIDDEN/,
          );
          await assert.rejects(
            () =>
              configuration.saveModel(name, {
                provider: 'default',
                modelId: 'test',
                providerOptions: { nested: { client: { apiKey: 'plaintext' } } },
              }),
            /AI_DATABASE_SECRET_FORBIDDEN/,
          );
          await assert.rejects(
            () =>
              configuration.saveScene('cabloy-ai:default', {
                providerOptions: { test: { options: { apiKey: 'plaintext' } } },
              }),
            /AI_DATABASE_SECRET_FORBIDDEN/,
          );
          for (const apiKey of ['', null, 1]) {
            await assert.rejects(() =>
              configuration.saveProvider(name, {
                factory: 'test',
                options: { apiKey: apiKey as never },
              }),
            );
          }
          assert.equal(await scope.model.aiProvider.get({ name }), undefined);
          await assert.rejects(
            () =>
              configuration.saveScene('cabloy-ai:not-registered' as keyof IAiSceneRecord, {
                aiModel: 'default',
              }),
            /AI_SCENE_NOT_REGISTERED/,
          );
          await assert.rejects(
            () => app.bean.ai.create('cabloy-ai:not-registered' as keyof IAiSceneRecord),
            /AI_SCENE_NOT_REGISTERED/,
          );
          await assert.rejects(
            () => configuration.saveModel(name, { provider: 'missing', modelId: 'test' }),
            /AI_PROVIDER_FACTORY_NOT_REGISTERED/,
          );
          await assert.rejects(() =>
            configuration.saveModel(name, {
              provider: 'default',
              modelId: 'test',
              generation: { temperature: null as never },
            }),
          );
          await assert.rejects(() =>
            configuration.saveModel(name, {
              provider: 'default',
              modelId: 'test',
              generation: { temperature: '0' as never },
            }),
          );
          assert.equal(await scope.model.aiModel.get({ name }), undefined);
          for (const maxSteps of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, '2', null]) {
            await assert.rejects(
              () =>
                configuration.saveScene('cabloy-ai:default', {
                  limits: { maxSteps: maxSteps as never },
                }),
              z.ZodError,
            );
          }
          providerId = (
            await configuration.saveProvider(name, {
              factory: 'test',
              enabled: false,
              options: { apiKey: 'cabloy-ai-test-only-disabled-key-2c43' },
            })
          ).id;
          await assert.rejects(() => configuration.resolveProvider(name), /AI_PROVIDER_DISABLED/);
          // Read-side validation also rejects malformed/out-of-band persisted documents.
          await scope.model.aiProvider.update({
            id: providerId,
            overrides: {
              factory: 'test',
              options: { nested: { apiKey: 'plaintext' } },
            },
          });
          await assert.rejects(
            () => configuration.resolveProvider(name),
            /AI_DATABASE_SECRET_FORBIDDEN/,
          );
          await scope.model.aiProvider.update({
            id: providerId,
            overrides: {
              factory: 'test',
              options: { apiKey: '' },
            },
          });
          await assert.rejects(() => configuration.resolveProvider(name));
          sceneId = (await configuration.saveScene('cabloy-ai:default', { enabled: false })).id;
          await assert.rejects(
            () => app.bean.ai.create('cabloy-ai:default', { enabled: true } as never),
            /AI_SCENE_DISABLED/,
          );
        } finally {
          if (sceneId) await scope.model.aiScene.delete({ id: sceneId });
          if (providerId) await scope.model.aiProvider.delete({ id: providerId });
        }
      },
      { instanceName: 'shareTest' as never },
    );
  });
});
