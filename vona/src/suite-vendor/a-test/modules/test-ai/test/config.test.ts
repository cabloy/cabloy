import type { TestContext } from 'node:test';
import type { TableIdentity } from 'table-identity';
import type { VonaApplication } from 'vona';
import type { IAiModelDefinition, IAiSceneRecord } from 'vona-module-cabloy-ai';

import { createOpenAI } from '@ai-sdk/openai';
import { generateText, isStepCount, simulateReadableStream, streamText, tool } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { deepExtend, runWithZodQueryCoercion } from 'vona';
import { acquireTestLock, app } from 'vona-mock';
import { aiAdminDisplayBaseURL, AiInvocation, config as createConfig } from 'vona-module-cabloy-ai';
import {
  assertAiDatabaseDocument,
  registerResponsesTestFetch,
  responsesBaseURL,
  responsesTestFetch,
  testApiKey,
} from 'vona-module-cabloy-ai/testing';
import { z } from 'zod';

// Coordinate shared override fixtures with the Admin routing and HTTP agent tests.
async function lockSharedConfiguration(t: TestContext) {
  t.after(await acquireTestLock('cabloy-ai:shareTest:configuration'));
}

function modelResetContext(
  aiModels: Record<string, IAiModelDefinition>,
  baseModel: IAiModelDefinition = { enabled: true, request: { maxRetries: 0 } },
) {
  return <T>(run: () => Promise<T>, instanceName: '' | 'shareTest' = 'shareTest') =>
    app.bean.executor.mockCtx(
      async () => {
        const config = app.ctx.config;
        const ai = config.modules['cabloy-ai'];
        Object.defineProperty(app.ctx, 'config', {
          configurable: true,
          value: {
            ...config,
            modules: {
              ...config.modules,
              'cabloy-ai': {
                ...ai,
                base: { ...ai.base, aiModels: baseModel },
                aiModels: { ...ai.aiModels, ...aiModels },
              },
            },
          },
        });
        return await run();
      },
      { instanceName: instanceName as never },
    );
}

const freshResetRead = { disableCacheEntity: true, disableCacheQuery: true };
const physicalResetRead = { ...freshResetRead, disableDeleted: true };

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
      const assertNoOverrides = async () => {
        assert.deepEqual(
          await Promise.all([
            scope.model.aiProvider.get({ name: 'default' }, physicalResetRead),
            scope.model.aiModel.get({ name: 'default' }, physicalResetRead),
            scope.model.aiScene.get({ name: 'cabloy-ai:default' }, physicalResetRead),
          ]),
          [undefined, undefined, undefined],
        );
      };
      await assertNoOverrides();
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
      await assertNoOverrides();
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

  it('manages sparse scoped configuration by its exact name without returning credentials', async t => {
    await lockSharedConfiguration(t);
    const name = `Admin-${randomUUID()}`;
    const disabledProvider = `${name}-disabled`;
    const overrideKey = randomUUID();
    const replacementKey = randomUUID();
    const inheritedKey = randomUUID();
    const instance = { instanceName: 'shareTest' as never };
    const defineConfig = () => {
      Object.defineProperty(app.ctx, 'config', {
        configurable: true,
        value: deepExtend({}, app.ctx.config, {
          modules: {
            'cabloy-ai': {
              aiProviders: {
                [name]: { factory: 'test', options: { apiKey: inheritedKey } },
                [disabledProvider]: { enabled: false },
              },
              aiModels: {
                [name]: { provider: name, modelId: 'fixture', generation: { temperature: 0.75 } },
              },
            },
          },
        }),
      });
    };
    try {
      await app.bean.executor.mockCtx(async () => {
        defineConfig();
        const scope = app.scope('cabloy-ai');
        const config = scope.service.configuration;
        const provider = {
          id: name,
          factory: 'test',
          apiKeyMasked: `${inheritedKey.slice(0, 6)}...${inheritedKey.slice(-4)}`,
          enabled: true,
          status: 'configured',
          canReset: false,
        };
        const providerFactories = [
          'alibaba',
          'anthropic',
          'deepseek',
          'google',
          'openai',
          'openaiCompatible',
          'test',
          'xai',
        ];
        assert.deepEqual(await config.viewProviderForAdmin(name), {
          ...provider,
          providerFactories,
        });
        assert.ok((await config.listProvidersForAdmin()).some(row => row.id === name));
        assert.ok(!(await config.listProvidersForAdmin()).some(row => row.id === 'base'));
        assert.equal(await scope.model.aiProvider.count({ where: { name } }), '0');
        assert.equal(await config.updateProviderForAdmin(name, {}), true);
        assert.equal(await scope.model.aiProvider.count({ where: { name } }), '0');
        assert.equal(
          await config.updateProviderForAdmin(name, { keyIntent: 'set', apiKey: overrideKey }),
          true,
        );
        assert.equal(await config.viewProviderForAdmin(name.toLowerCase()), undefined);
        assert.equal(
          await config.updateProviderForAdmin(name.toLowerCase(), { keyIntent: 'clear' }),
          false,
        );
        const updated = {
          ...provider,
          apiKeyMasked: `${overrideKey.slice(0, 6)}...${overrideKey.slice(-4)}`,
          canReset: true,
        };
        const listed = (await config.listProvidersForAdmin()).find(row => row.id === name);
        const viewed = await config.viewProviderForAdmin(name);
        assert.deepEqual(listed, { ...updated, databaseOnly: false });
        assert.deepEqual(viewed, { ...updated, providerFactories });
        const projected = JSON.stringify({ listed, viewed });
        assert.ok(!projected.includes(overrideKey) && !projected.includes(inheritedKey));
        const unsafe = {
          keyIntent: 'set' as const,
          apiKey: overrideKey,
          options: { baseURL: 'https://fixture.invalid' },
        };
        await assert.rejects(() => config.updateProviderForAdmin(name, unsafe), {
          message: 'AI_CONFIGURATION_UPDATE_FAILED',
        });
        assert.equal((await config.resolveProvider(name)).options?.apiKey === overrideKey, true);
        const options = await config.listModelProviderOptionsForAdmin(name);
        assert.ok(options);
        assert.ok(options.includes(name));
        assert.ok(options.includes(disabledProvider));
        assert.ok(options.every(option => typeof option === 'string'));

        assert.equal(await config.updateModelForAdmin(name, {}), true);
        assert.equal(await config.updateModelForAdmin(name, { temperature: null }), true);
        assert.equal(await scope.model.aiModel.get({ name }), undefined);
        assert.equal(await config.updateModelForAdmin(name.toLowerCase(), {}), false);
        assert.equal(
          await config.updateModelForAdmin(name, { temperature: 0, maxRetries: 0 }),
          true,
        );
        const readStored = async () => (await scope.model.aiModel.get({ name }))?.overrides;
        let model = await config.viewModelForAdmin(name);
        assert.equal(model?.id, name);
        assert.equal(model?.provider, name);
        assert.equal(model?.modelId, 'fixture');
        assert.equal(model?.temperature, 0);
        assert.equal(model?.effectiveTemperature, 0);
        assert.equal(model?.maxRetries, 0);
        assert.deepEqual(await readStored(), {
          generation: { temperature: 0 },
          request: { maxRetries: 0 },
        });
        const trusted = { enabled: false, generation: { stopSequences: ['trusted'] } };
        await config.saveModel(name, trusted);

        const modelId = 'Vendor/Model-v2';
        assert.equal(await config.updateModelForAdmin(name, { modelId, maxRetries: 0 }), true);
        assert.deepEqual(await readStored(), { ...trusted, modelId, request: { maxRetries: 0 } });
        assert.equal(await config.updateModelForAdmin(name, { provider: disabledProvider }), true);
        const updatedModel = { ...trusted, provider: disabledProvider, modelId };
        const withRetries = { ...updatedModel, request: { maxRetries: 0 } };
        assert.deepEqual(await readStored(), withRetries);
        assert.equal(await config.updateModelForAdmin(name, {}), true);
        assert.deepEqual(await readStored(), withRetries);
        assert.equal(await config.updateModelForAdmin(name, { temperature: 0 }), true);
        assert.deepEqual(await readStored(), {
          ...withRetries,
          generation: { ...trusted.generation, temperature: 0 },
        });
        assert.equal(await config.updateModelForAdmin(name, { temperature: null }), true);
        assert.deepEqual(await readStored(), withRetries);
        assert.equal(await config.updateModelForAdmin(name, { maxRetries: null }), true);
        assert.deepEqual(await readStored(), updatedModel);

        model = await config.viewModelForAdmin(name);
        assert.equal(model?.id, name);
        assert.equal(model?.provider, disabledProvider);
        assert.equal(model?.modelId, modelId);
        assert.equal(model?.status, 'disabled');
        assert.equal(model?.temperature, undefined);
        assert.equal(model?.maxRetries, undefined);
        assert.equal(model?.effectiveTemperature, 0.75);
        await assert.rejects(
          () => config.updateModelForAdmin(name, { provider: name, modelId: '  ' }),
          { message: 'AI_CONFIGURATION_UPDATE_FAILED' },
        );
        assert.deepEqual(await readStored(), updatedModel);
      }, instance);
      await Promise.all([
        app.bean.executor.mockCtx(async () => {
          defineConfig();
          await app.scope('cabloy-ai').service.configuration.saveProvider(name, {
            options: { apiKey: replacementKey, headers: { accept: 'fixture' } },
          });
        }, instance),
        app.bean.executor.mockCtx(async () => {
          defineConfig();
          await app
            .scope('cabloy-ai')
            .service.configuration.updateProviderForAdmin(name, { keyIntent: 'keep' });
        }, instance),
      ]);
      await app.bean.executor.mockCtx(async () => {
        defineConfig();
        const config = app.scope('cabloy-ai').service.configuration;
        assert.equal((await config.resolveProvider(name)).options?.apiKey === replacementKey, true);
        assert.equal(await config.updateProviderForAdmin(name, { keyIntent: 'clear' }), true);
        const cleared = await config.viewProviderForAdmin(name);
        assert.equal(
          cleared?.apiKeyMasked,
          `${inheritedKey.slice(0, 6)}...${inheritedKey.slice(-4)}`,
        );
        assert.equal(cleared?.canReset, true);
        const effective = await config.resolveProvider(name);
        assert.equal(effective.options?.apiKey === inheritedKey, true);
        assert.equal(effective.options?.headers?.accept, 'fixture');
        await config.updateProviderForAdmin(name, { keyIntent: 'set', apiKey: '1234567890' });
        assert.equal((await config.viewProviderForAdmin(name))?.apiKeyMasked, '••••••••');
        assert.ok((await config.listScenesForAdmin()).some(row => row.id === 'cabloy-ai:default'));
        assert.equal(
          await config.updateSceneForAdmin(`unregistered:${name}`, { maxRetries: 0 }),
          false,
        );
        for (const reservedName of ['.', '..', 'create', 'PICKER', 'constructor', '__proto__']) {
          await assert.rejects(() => config.viewSceneForAdmin(reservedName));
        }
      }, instance);
      await app.bean.executor.mockCtx(
        async () => {
          const config = app.scope('cabloy-ai').service.configuration;
          assert.equal(await config.viewProviderForAdmin(name), undefined);
          assert.equal(await config.viewModelForAdmin(name), undefined);
          assert.equal(await config.updateProviderForAdmin(name, { keyIntent: 'clear' }), false);
        },
        { instanceName: '' },
      );
    } finally {
      await app.bean.executor.mockCtx(async () => {
        const { aiModel, aiProvider } = app.scope('cabloy-ai').model;
        const model = await aiModel.get({ name });
        if (model?.name === name) await aiModel.delete({ id: model.id });
        const provider = await aiProvider.get({ name });
        if (provider?.name === name) await aiProvider.delete({ id: provider.id });
      }, instance);
    }
  });

  it('discloses valid Provider URLs without credential-bearing components', () => {
    const baseURL = 'https://fixture.invalid/v1';
    assert.equal(aiAdminDisplayBaseURL(baseURL), baseURL);
    for (const url of [
      'mailto:fixture@example.invalid',
      'https://user:fixture@example.invalid/v1',
      'https://fixture.invalid/v1?token=fixture',
      'https://fixture.invalid/v1#fixture',
      'https://fixture.invalid/v1\t',
    ]) {
      assert.equal(aiAdminDisplayBaseURL(url), undefined);
    }
  });

  it('restores a configured Provider under the shared write lock without removing its identity', async t => {
    await lockSharedConfiguration(t);
    const name = `Reset-${randomUUID()}`;
    const databaseOnly = `${name}-db`;
    const incomplete = `${name}-incomplete`;
    const baseURL = 'https://inherited.invalid/v1';
    const overrideURL = 'https://override.invalid/v1';
    const instance = { instanceName: 'shareTest' as never };
    const peer = { instanceName: '' as const };
    const defineConfig = () => {
      Object.defineProperty(app.ctx, 'config', {
        configurable: true,
        value: deepExtend({}, app.ctx.config, {
          modules: {
            'cabloy-ai': {
              aiProviders: {
                [name]: { factory: 'openaiCompatible', options: { baseURL } },
                [incomplete]: {},
              },
            },
          },
        }),
      });
    };
    const inContext = <T>(
      run: () => Promise<T>,
      options: typeof instance | typeof peer = instance,
    ) =>
      app.bean.executor.mockCtx(async () => {
        defineConfig();
        return await run();
      }, options);
    const inherited = {
      id: name,
      factory: 'openaiCompatible',
      baseURL,
      enabled: true,
      status: 'configured',
      canReset: false,
    };
    const peerOverride = { enabled: false, options: { baseURL: overrideURL } };
    try {
      await inContext(async () => {
        await app.scope('cabloy-ai').service.configuration.saveProvider(name, peerOverride);
      }, peer);
      await inContext(async () => {
        const scope = app.scope('cabloy-ai');
        const config = scope.service.configuration;
        const view = async () => {
          const { providerFactories: _providerFactories, ...item } =
            (await config.viewProviderForAdmin(name))!;
          return item;
        };
        assert.deepEqual(await view(), inherited);
        await config.saveModel(name, { provider: name, modelId: 'fixture' });
        await config.saveProvider(name, { enabled: false, options: { baseURL: overrideURL } });
        const disabled = await view();
        assert.deepEqual(disabled, {
          ...inherited,
          baseURL: overrideURL,
          enabled: false,
          status: 'disabled',
          canReset: true,
        });
        assert.deepEqual(
          (await config.listProvidersForAdmin()).find(item => item.id === name),
          { ...disabled, databaseOnly: false },
        );
        assert.equal(await config.resetProviderForAdmin(name), 'reset');
        assert.equal(await scope.model.aiProvider.count({ where: { name } }), '0');
        assert.deepEqual(await view(), inherited);
        assert.equal((await config.resolveModel(name)).provider, name);

        for (const id of [databaseOnly, incomplete]) {
          await config.saveProvider(id, { factory: 'test' });
          assert.equal((await config.viewProviderForAdmin(id))?.canReset, false);
          assert.equal(await config.resetProviderForAdmin(id), 'unavailable');
          assert.equal((await config.viewProviderForAdmin(id))?.factory, 'test');
        }
        assert.equal(await config.resetProviderForAdmin(`${name}-missing`), 'notFound');
        await config.saveProvider(name, { options: { baseURL: overrideURL } });
      });
      const replacement = { enabled: true, options: { headers: { accept: 'fixture' } } };
      const [resetResult] = await Promise.all([
        inContext(() => app.scope('cabloy-ai').service.configuration.resetProviderForAdmin(name)),
        inContext(() =>
          app.scope('cabloy-ai').service.configuration.saveProvider(name, replacement),
        ),
      ]);
      assert.equal(resetResult, 'reset');
      await inContext(async () => {
        const scope = app.scope('cabloy-ai');
        const row = await scope.model.aiProvider.get({ name });
        if (row) assert.deepEqual(row.overrides, replacement);
        assert.equal(await scope.model.aiProvider.count({ where: { name } }), row ? '1' : '0');
        assert.equal((await scope.service.configuration.resolveModel(name)).provider, name);
        assert.equal(
          (await scope.service.configuration.resolveProvider(name)).options?.baseURL,
          baseURL,
        );
      });
      await inContext(async () => {
        const row = await app.scope('cabloy-ai').model.aiProvider.get({ name });
        assert.deepEqual(row?.overrides, peerOverride);
      }, peer);
    } finally {
      const cleanup = async (ids: string[], includeModel: boolean) => {
        const { aiModel, aiProvider } = app.scope('cabloy-ai').model;
        if (includeModel) {
          const model = await aiModel.get({ name });
          if (model?.name === name) await aiModel.delete({ id: model.id });
        }
        for (const id of ids) {
          const provider = await aiProvider.get({ name: id });
          if (provider?.name === id) await aiProvider.delete({ id: provider.id });
        }
      };
      try {
        await inContext(() => cleanup([name, incomplete, databaseOnly], true));
      } finally {
        await inContext(() => cleanup([name], false), peer);
      }
    }
  });

  it('resets the entire active Model override, refreshes warmed reads, and preserves Scene and invocation bindings', async t => {
    await lockSharedConfiguration(t);
    const name = `Reset-Model:${randomUUID()}`;
    const provider = `${name}:provider`;
    const scene = 'cabloy-ai:default';
    const inherited = { provider, modelId: 'Vendor/Inherited' };
    const base = { enabled: true, provider, request: { maxRetries: 0 } };
    const inContext = modelResetContext({ [name]: { modelId: inherited.modelId } }, base);
    const override = {
      provider: 'default',
      modelId: 'Vendor/Override',
      generation: { temperature: 1, stopSequences: ['override-only'] },
      request: { maxRetries: 2 },
    };
    const peerOverride = { provider: 'default', modelId: 'Vendor/Peer' };
    let sceneId: TableIdentity | undefined;
    try {
      const peerBefore = await inContext(async () => {
        const {
          model,
          service: { configuration },
        } = app.scope('cabloy-ai');
        const { id } = await configuration.saveModel(name, peerOverride);
        return await model.aiModel.get({ id }, freshResetRead);
      }, '');
      const removedId = await inContext(async () => {
        const {
          model,
          service: { configuration },
        } = app.scope('cabloy-ai');
        const { aiModel, aiProvider, aiScene } = model;
        const { id: providerId } = await configuration.saveProvider(provider, { factory: 'test' });
        const providerBefore = await aiProvider.get({ id: providerId }, freshResetRead);
        assert.equal((await configuration.viewModelForAdmin(name))?.canReset, false);
        assert.equal(await configuration.resetModelForAdmin(name), 'reset');
        assert.deepEqual(await aiModel.select({ where: { name } }, physicalResetRead), []);

        const { id } = await configuration.saveModel(name, override);
        assert.equal(await aiScene.get({ name: scene }, freshResetRead), undefined);
        sceneId = (await configuration.saveScene(scene, { aiModel: name })).id;
        const sceneBefore = await aiScene.get({ id: sceneId }, freshResetRead);
        const bind = () => app.bean.ai.create(scene);
        const bound = await bind();
        const oldIdentity = {
          aiScene: scene,
          aiModel: name,
          aiProvider: 'default',
          modelId: override.modelId,
        };
        assert.deepEqual(bound.identity, oldIdentity);

        // Warm the ordinary entity, exact Model, list and Scene resolution paths before Reset.
        assert.deepEqual((await aiModel.get({ id }))?.overrides, override);
        const view = await configuration.viewModelForAdmin(name);
        assert.equal(view?.canReset, true);
        assert.equal(view.effectiveTemperature, 1);
        const listed = async () =>
          (await configuration.listModelsForAdmin()).find(row => row.id === name);
        assert.equal((await listed())?.effectiveMaxRetries, 2);
        assert.equal((await configuration.viewSceneForAdmin(scene))?.effectiveMaxRetries, 2);

        assert.equal(await configuration.resetModelForAdmin(name), 'reset');
        assert.equal(await aiModel.get({ id }), undefined);
        const restored = await configuration.viewModelForAdmin(name);
        assert.equal(restored?.canReset, false);
        assert.equal(restored.hasOverride, false);
        assert.equal(restored.status, 'configured');
        assert.equal(restored.provider, provider);
        assert.equal(restored.modelId, inherited.modelId);
        assert.equal(restored.effectiveTemperature, undefined);
        assert.equal(restored.effectiveMaxRetries, 0);
        assert.equal((await listed())?.effectiveMaxRetries, 0);
        assert.deepEqual(await configuration.resolveModel(name), { ...base, ...inherited });
        assert.deepEqual(await aiProvider.get({ id: providerId }, freshResetRead), providerBefore);
        assert.deepEqual(await aiScene.get({ id: sceneId }, freshResetRead), sceneBefore);
        const restoredScene = await configuration.viewSceneForAdmin(scene);
        assert.equal(restoredScene?.aiModel, name);
        assert.equal(restoredScene.effectiveMaxRetries, 0);
        assert.deepEqual((await bind()).identity, {
          ...oldIdentity,
          aiProvider: provider,
          modelId: inherited.modelId,
        });
        assert.deepEqual(bound.identity, oldIdentity);
        // The pre-Reset invocation still runs with its original options using the synthetic factory.
        const seen: unknown[] = [];
        const result = await bound.generateText({
          prompt: 'old Model snapshot',
          onLanguageModelCallStart: ({ temperature, stopSequences }) => {
            seen.push({ temperature, stopSequences });
          },
        });
        assert.equal(result.text, 'AI test response: old Model snapshot');
        assert.deepEqual(seen, [override.generation]);
        return id;
      });
      await inContext(async () => {
        const {
          model: { aiModel },
          service: { configuration },
        } = app.scope('cabloy-ai');
        assert.deepEqual(await aiModel.select({ where: { name } }, freshResetRead), []);
        const tombstone = await aiModel.get({ id: removedId }, physicalResetRead);
        assert.ok(tombstone?.deleted);
        assert.deepEqual(tombstone.overrides, override);
        assert.equal(await configuration.resetModelForAdmin(name), 'reset');
        assert.deepEqual(await aiModel.select({ where: { name } }, physicalResetRead), [tombstone]);
      });
      await inContext(async () => {
        const {
          model: { aiModel },
          service: { configuration },
        } = app.scope('cabloy-ai');
        assert.ok(peerBefore);
        assert.deepEqual(await aiModel.get({ id: peerBefore.id }, freshResetRead), peerBefore);
        assert.equal((await configuration.resolveModel(name)).modelId, peerOverride.modelId);
      }, '');
    } finally {
      try {
        await inContext(async () => {
          const { aiScene, aiModel, aiProvider } = app.scope('cabloy-ai').model;
          if (sceneId !== undefined)
            await aiScene.delete({ id: sceneId }, { disableDeleted: true });
          await aiModel.delete({ name }, { disableDeleted: true });
          await aiProvider.delete({ name: provider }, { disableDeleted: true });
        });
      } finally {
        await inContext(async () => {
          await app.scope('cabloy-ai').model.aiModel.delete({ name }, { disableDeleted: true });
        }, '');
      }
    }
  });

  it('rejects absent or nonrestorable Models without writing and removes a sole malformed override', async t => {
    await lockSharedConfiguration(t);
    const prefix = `Reset-Eligibility:${randomUUID()}`;
    const repairable = `${prefix}:repairable`;
    const blocked = `${prefix}:blocked`;
    const databaseOnly = `${prefix}:db`;
    const peerOnly = `${prefix}:peer`;
    const wrongCase = repairable.toLowerCase();
    const fallback = `${prefix}:Provider`;
    const localVariant = fallback.toLowerCase();
    const stored = { provider: 'default', modelId: 'Vendor/Override' };
    const malformed = { generation: { temperature: -1 } };
    const inContext = modelResetContext({
      [repairable]: { provider: 'default', modelId: 'Vendor/Inherited' },
      [blocked]: { provider: fallback, modelId: 'Vendor/Inherited' },
    });
    try {
      await inContext(async () => {
        const { configuration } = app.scope('cabloy-ai').service;
        await configuration.saveModel(peerOnly, stored);
        await configuration.saveProvider(fallback, { factory: 'test' });
      }, '');
      await inContext(async () => {
        const {
          model: { aiModel },
          service: { configuration },
        } = app.scope('cabloy-ai');
        await configuration.saveProvider(localVariant, { factory: 'test' });
        await configuration.saveModel(blocked, stored);
        await configuration.saveModel(databaseOnly, stored);
        await aiModel.insert({ name: repairable, overrides: malformed });
        const { id: duplicate } = await aiModel.insert({ name: repairable, overrides: stored });
        for (const name of [blocked, databaseOnly, repairable]) {
          const rows = () =>
            aiModel.select({ where: { name }, orders: [['id', 'asc']] }, physicalResetRead);
          const before = await rows();
          assert.equal((await configuration.viewModelForAdmin(name))?.canReset, false);
          assert.equal(await configuration.resetModelForAdmin(name), 'unavailable');
          assert.deepEqual(await rows(), before);
        }
        for (const name of [peerOnly, wrongCase]) {
          assert.equal(await configuration.viewModelForAdmin(name), undefined);
          assert.equal(await configuration.resetModelForAdmin(name), 'notFound');
        }
        await aiModel.delete({ id: duplicate }, { disableDeleted: true });
        const damaged = await configuration.viewModelForAdmin(repairable);
        assert.equal(damaged?.status, 'invalid');
        assert.equal(damaged.canReset, true);
        await aiModel.db.transaction.begin(async () => {
          await assert.rejects(() => configuration.resetModelForAdmin(repairable), {
            message: 'AI_CONFIGURATION_RESET_FAILED',
          });
        });
        assert.equal(await configuration.resetModelForAdmin(repairable), 'reset');
      });
      await inContext(async () => {
        const {
          model: { aiModel },
          service: { configuration },
        } = app.scope('cabloy-ai');
        assert.equal(await aiModel.get({ name: repairable }, freshResetRead), undefined);
        assert.equal(
          (await configuration.viewModelForAdmin(repairable))?.modelId,
          'Vendor/Inherited',
        );
      });
    } finally {
      try {
        await inContext(async () => {
          const { aiModel, aiProvider } = app.scope('cabloy-ai').model;
          for (const name of [repairable, blocked, databaseOnly, peerOnly]) {
            await aiModel.delete({ name }, { disableDeleted: true });
          }
          await aiProvider.delete({ name: localVariant }, { disableDeleted: true });
        });
      } finally {
        await inContext(async () => {
          const { aiModel, aiProvider } = app.scope('cabloy-ai').model;
          await aiModel.delete({ name: peerOnly }, { disableDeleted: true });
          await aiProvider.delete({ name: fallback }, { disableDeleted: true });
        }, '');
      }
    }
  });

  it('resets a whole Scene override, refreshes warmed reads, and leaves the peer untouched', async t => {
    await lockSharedConfiguration(t);
    const scene = 'cabloy-ai:default';
    const alias = `reset-scene-${randomUUID()}`;
    const override = {
      aiModel: alias,
      generation: { temperature: 1, stopSequences: ['scene-only'] },
      request: { maxRetries: 2 },
      instructions: 'Stored Scene instructions',
      limits: { maxSteps: 3 },
    };
    const peerOverride = { request: { maxRetries: 0 } };
    const inContext = <T>(run: () => Promise<T>, instanceName = 'shareTest') =>
      app.bean.executor.mockCtx(run, { instanceName: instanceName as never });
    let sceneId: TableIdentity | undefined;
    let modelId: TableIdentity | undefined;
    let peerId: TableIdentity | undefined;
    try {
      const peerBefore = await inContext(async () => {
        const scope = app.scope('cabloy-ai');
        assert.equal(await scope.model.aiScene.get({ name: scene }, freshResetRead), undefined);
        peerId = (await scope.service.configuration.saveScene(scene, peerOverride)).id;
        return await scope.model.aiScene.get({ id: peerId }, freshResetRead);
      }, 'isolateTest');
      await inContext(async () => {
        const {
          model: { aiScene, aiModel },
          service: { configuration },
        } = app.scope('cabloy-ai');
        assert.equal(await aiScene.get({ name: scene }, freshResetRead), undefined);
        const view = () => configuration.viewSceneForAdmin(scene);
        const listed = async () =>
          (await configuration.listScenesForAdmin()).find(row => row.id === scene);
        const inherited = await configuration.resolveScene(scene);
        const inheritedView = await view();
        const inheritedList = await listed();
        assert.equal(inheritedView?.canReset, false);
        assert.equal(inheritedView.effectiveMaxRetries, 0);

        modelId = (await configuration.saveModel(alias, { provider: 'default', modelId: alias }))
          .id;
        const modelBefore = await aiModel.get({ id: modelId }, freshResetRead);
        sceneId = (await configuration.saveScene(scene, override)).id;
        assert.deepEqual((await aiScene.get({ id: sceneId }))?.overrides, override);
        assert.equal((await view())?.canReset, true);
        const storedList = await listed();
        assert.ok(storedList);
        assert.equal(storedList.effectiveMaxRetries, 2);
        assert.equal('canReset' in storedList, false);
        assert.equal((await configuration.resolveScene(scene)).aiModel, alias);

        assert.equal(await configuration.resetSceneForAdmin(scene), 'reset');
        assert.equal(await aiScene.get({ id: sceneId }), undefined);
        assert.deepEqual(await view(), inheritedView);
        assert.deepEqual(await listed(), inheritedList);
        assert.deepEqual(await configuration.resolveScene(scene), inherited);
        assert.deepEqual(await aiModel.get({ id: modelId }, freshResetRead), modelBefore);
      });
      await inContext(async () => {
        const {
          model: { aiScene },
          service: { configuration },
        } = app.scope('cabloy-ai');
        assert.ok(sceneId !== undefined);
        assert.deepEqual(await aiScene.select({ where: { name: scene } }, freshResetRead), []);
        const tombstone = await aiScene.get({ id: sceneId }, physicalResetRead);
        assert.ok(tombstone?.deleted);
        assert.deepEqual(tombstone.overrides, override);
        const rows = () =>
          aiScene.select({ where: { name: scene }, orders: [['id', 'asc']] }, physicalResetRead);
        const before = await rows();
        assert.equal(await configuration.resetSceneForAdmin(scene), 'reset');
        assert.deepEqual(await rows(), before);
      });
      await inContext(async () => {
        assert.ok(peerBefore);
        const scope = app.scope('cabloy-ai');
        assert.deepEqual(
          await scope.model.aiScene.get({ id: peerBefore.id }, freshResetRead),
          peerBefore,
        );
        assert.equal(
          (await scope.service.configuration.viewSceneForAdmin(scene))?.hasOverride,
          true,
        );
      }, 'isolateTest');
    } finally {
      try {
        await inContext(async () => {
          const { aiModel, aiScene } = app.scope('cabloy-ai').model;
          if (sceneId !== undefined)
            await aiScene.delete({ id: sceneId }, { disableDeleted: true });
          if (modelId !== undefined)
            await aiModel.delete({ id: modelId }, { disableDeleted: true });
        });
      } finally {
        if (peerId !== undefined) {
          await inContext(async () => {
            await app
              .scope('cabloy-ai')
              .model.aiScene.delete({ id: peerId }, { disableDeleted: true });
          }, 'isolateTest');
        }
      }
    }
  });

  it('rejects a Scene reset without an exact unambiguous fallback Model identity', async t => {
    await lockSharedConfiguration(t);
    const scene = 'cabloy-ai:default';
    const fallback = `Reset-Scene:${randomUUID()}`;
    await app.bean.executor.mockCtx(
      async () => {
        const config = deepExtend({}, app.ctx.config);
        const inherited = { aiModel: fallback, enabled: true, generation: { temperature: 0 } };
        config.onions.aiScene = { ...config.onions.aiScene, [scene]: inherited };
        Object.defineProperty(app.ctx, 'config', { configurable: true, value: config });
        const {
          model: { aiModel, aiScene },
          service: { configuration },
        } = app.scope('cabloy-ai');
        const modelIds: TableIdentity[] = [];
        const sceneIds: TableIdentity[] = [];
        const rows = () =>
          aiScene.select({ where: { name: scene }, orders: [['id', 'asc']] }, physicalResetRead);
        const assertUnchanged = async () => {
          const before = await rows();
          assert.equal((await configuration.viewSceneForAdmin(scene))?.canReset, false);
          assert.equal(await configuration.resetSceneForAdmin(scene), 'unavailable');
          assert.deepEqual(await rows(), before);
        };
        try {
          assert.equal(await aiScene.get({ name: scene }, freshResetRead), undefined);
          const { id } = await configuration.saveScene(scene, { aiModel: 'default' });
          assert.ok(id !== undefined);
          sceneIds.push(id);
          const before = await rows();
          assert.equal(await configuration.resetSceneForAdmin('cabloy-ai:Default'), 'notFound');
          assert.deepEqual(await rows(), before);

          // A spelling variant is not the inherited identity, even on case-insensitive SQL.
          const absentModel = { enabled: false };
          modelIds.push(
            (await aiModel.insert({ name: fallback.toLowerCase(), overrides: absentModel })).id,
          );
          await assertUnchanged();
          modelIds.push((await aiModel.insert({ name: fallback, overrides: absentModel })).id);
          const ambiguous = (await aiModel.insert({ name: fallback, overrides: absentModel })).id;
          modelIds.push(ambiguous);
          await assertUnchanged();
          await aiModel.delete({ id: ambiguous }, { disableDeleted: true });

          const duplicateScene = (await aiScene.insert({ name: scene, overrides: {} })).id;
          sceneIds.push(duplicateScene);
          await assertUnchanged();
          await aiScene.delete({ id: duplicateScene }, { disableDeleted: true });

          inherited.generation.temperature = -1;
          await assertUnchanged();
          inherited.generation.temperature = 0;
          inherited.enabled = false;

          // A sole malformed override can be removed. The inherited Model is an identity, not a readiness check.
          await aiScene.update({ id, overrides: { generation: { temperature: -1 } } });
          await assert.rejects(() => configuration.resolveModel(fallback), /AI_MODEL_INCOMPLETE/);
          assert.equal((await configuration.viewSceneForAdmin(scene))?.canReset, true);
          assert.equal(await configuration.resetSceneForAdmin(scene), 'reset');
          assert.equal(await aiScene.get({ id }, freshResetRead), undefined);
          assert.deepEqual(await configuration.viewSceneForAdmin(scene), {
            id: scene,
            aiModel: fallback,
            hasOverride: false,
            status: 'disabled',
            supportsModelOverride: true,
            canReset: false,
            effectiveTemperature: 0,
            effectiveMaxRetries: 0,
            temperature: undefined,
            maxRetries: undefined,
          });
          await assert.rejects(() => configuration.resolveScene(scene), /AI_SCENE_DISABLED/);
        } finally {
          for (const id of sceneIds.toReversed())
            await aiScene.delete({ id }, { disableDeleted: true });
          for (const id of modelIds.toReversed())
            await aiModel.delete({ id }, { disableDeleted: true });
        }
      },
      { instanceName: 'shareTest' as never },
    );
  });

  it('resets the title Scene to its native settings without requiring a Model', async t => {
    await lockSharedConfiguration(t);
    await app.bean.executor.mockCtx(
      async () => {
        const scene = 'cabloy-ai:generateTitle';
        const scope = app.scope('cabloy-ai');
        const { configuration } = scope.service;
        let id: TableIdentity | undefined;
        try {
          assert.equal(await scope.model.aiScene.get({ name: scene }, freshResetRead), undefined);
          const inherited = await configuration.resolveScene(scene);
          assert.equal(inherited.aiModel, undefined);
          assert.equal(inherited.request?.maxRetries, 0);
          assert.deepEqual(inherited.limits, { maxOutputTokens: 256, stepTimeoutMs: 20_000 });
          const inheritedView = await configuration.viewSceneForAdmin(scene);
          assert.equal(inheritedView?.canReset, false);
          assert.equal(inheritedView.supportsModelOverride, false);

          id = (
            await configuration.saveScene(scene, {
              generation: { temperature: 1 },
              request: { maxRetries: 3 },
              limits: { maxOutputTokens: 100 },
            })
          ).id;
          const stored = await configuration.viewSceneForAdmin(scene);
          assert.equal(stored?.canReset, true);
          assert.equal(stored.aiModel, undefined);
          assert.equal(stored.effectiveMaxRetries, 3);
          assert.equal(await configuration.resetSceneForAdmin(scene), 'reset');
          assert.equal(await scope.model.aiScene.get({ id }, freshResetRead), undefined);
          assert.deepEqual(await configuration.resolveScene(scene), inherited);
          assert.deepEqual(await configuration.viewSceneForAdmin(scene), inheritedView);
        } finally {
          if (id !== undefined) await scope.model.aiScene.delete({ id }, { disableDeleted: true });
        }
      },
      { instanceName: 'shareTest' as never },
    );
  });

  it('derives model binding rules from a non-title Scene declaration', async () => {
    await app.bean.executor.mockCtx(async () => {
      const name = 'test-ai:invocationFixture';
      const {
        model,
        service: { configuration },
      } = app.scope('cabloy-ai');
      assert.deepEqual(await configuration.resolveScene(name), { request: { maxRetries: 0 } });
      assert.equal((await configuration.viewSceneForAdmin(name))?.supportsModelOverride, false);
      assert.equal(
        (await configuration.listScenesForAdmin()).find(row => row.id === name)?.status,
        'configured',
      );
      assert.deepEqual(await configuration.listSceneModelOptionsForAdmin(name), []);
      assert.equal(
        await configuration.updateSceneForAdmin(name, { aiModel: 'default' }),
        'invalidModel',
      );
      await assert.rejects(() => configuration.saveScene(name, { aiModel: 'default' }));
      await assert.rejects(() => configuration.resolveScene(name, { aiModel: 'default' }));
      await assert.rejects(() => app.bean.ai.create(name), /AI_SCENE_MODEL_REQUIRED/);

      const { id } = await configuration.saveScene(name, { request: { maxRetries: 2 } });
      try {
        assert.equal(await configuration.updateSceneForAdmin(name, { temperature: 0 }), true);
        const view = await configuration.viewSceneForAdmin(name);
        assert.equal(view?.effectiveTemperature, 0);
        assert.equal(view?.effectiveMaxRetries, 2);
        assert.equal(view?.canReset, true);
        // A persisted modelSource cannot turn the Scene into a standalone binding.
        await model.aiScene.update({ id, overrides: { modelSource: 'scene' } as never });
        const invalid = await configuration.viewSceneForAdmin(name);
        assert.equal(invalid?.supportsModelOverride, false);
        assert.equal(invalid?.status, 'invalid');
        await assert.rejects(() => configuration.resolveScene(name));
        assert.equal(await configuration.resetSceneForAdmin(name), 'reset');
        assert.deepEqual(await configuration.resolveScene(name), { request: { maxRetries: 0 } });
      } finally {
        await model.aiScene.delete({ id }, { disableDeleted: true });
      }
    });
  });

  it('serializes Scene reset with same-name trusted save and Admin PATCH', async t => {
    await lockSharedConfiguration(t);
    const scene = 'cabloy-ai:default';
    const overrides = { generation: { stopSequences: ['old'] }, limits: { maxSteps: 3 } };
    const replacement = { request: { maxRetries: 2 } };
    const inContext = <T>(run: () => Promise<T>) =>
      app.bean.executor.mockCtx(run, { instanceName: 'shareTest' as never });
    const scope = () => app.scope('cabloy-ai');
    const physicalRows = async () =>
      await scope().model.aiScene.select({ where: { name: scene } }, physicalResetRead);
    for (const writer of ['save', 'patch'] as const) {
      const existing = await inContext(async () => {
        const rows = await physicalRows();
        assert.ok(rows.every(row => row.deleted));
        return new Set(rows.map(row => row.id));
      });
      try {
        const initialId = await inContext(
          async () => (await scope().service.configuration.saveScene(scene, overrides)).id,
        );
        const [reset, write] = await Promise.allSettled([
          inContext(() => scope().service.configuration.resetSceneForAdmin(scene)),
          inContext(async () => {
            const { configuration } = scope().service;
            if (writer === 'save') return (await configuration.saveScene(scene, replacement)).id;
            return await configuration.updateSceneForAdmin(scene, { maxRetries: 2 });
          }),
        ]);
        assert.deepEqual(reset, { status: 'fulfilled', value: 'reset' });
        assert.equal(write.status, 'fulfilled');
        if (writer === 'patch') assert.equal(write.value, true);
        await inContext(async () => {
          const rows = (await physicalRows()).filter(row => !existing.has(row.id));
          const tombstone = rows.find(row => row.id === initialId);
          assert.ok(tombstone?.deleted);
          const active = rows.filter(row => !row.deleted);
          if (active.length) {
            // Reset won first: the writer creates one fresh document and cannot revive old fields.
            assert.equal(rows.length, 2);
            assert.deepEqual(tombstone.overrides, overrides);
            assert.deepEqual(
              active.map(row => row.overrides),
              [replacement],
            );
            if (writer === 'save') assert.equal(write.value, active[0].id);
          } else {
            // The writer won first: reset removes the entire document it left on the original row.
            assert.equal(rows.length, 1);
            assert.deepEqual(
              tombstone.overrides,
              writer === 'save' ? replacement : { ...overrides, ...replacement },
            );
            if (writer === 'save') assert.equal(write.value, initialId);
          }
        });
      } finally {
        await inContext(async () => {
          for (const { id } of (await physicalRows()).filter(row => !existing.has(row.id))) {
            await scope().model.aiScene.delete({ id }, { disableDeleted: true });
          }
        });
      }
    }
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
    const stepTimeoutMs = 4000;
    const model = new MockLanguageModelV4({
      doStream: async ({ abortSignal }) => {
        // The first two steps together exceed one deadline, with headroom for concurrent CI work.
        if (model.doStreamCalls.length <= 2) {
          await delay(2400, undefined, { signal: abortSignal });
        }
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
    const result = await bound.streamAgent({
      prompt,
      tools,
      maxSteps: 2,
      stopWhen: () => false,
    });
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

  it('requires a configured API key for each new built-in provider', async () => {
    for (const factory of ['alibaba', 'deepseek', 'google', 'xai']) {
      const name = `provider-${factory}-${randomUUID()}`;
      const modelId = 'fixture-model';
      for (const apiKey of [undefined, '   ', testApiKey]) {
        await app.bean.executor.mockCtx(async () => {
          Object.defineProperty(app.ctx, 'config', {
            configurable: true,
            value: deepExtend({}, app.ctx.config, {
              modules: {
                'cabloy-ai': {
                  aiProviders: { [name]: { factory, options: { apiKey } } },
                  aiModels: { [name]: { provider: name, modelId } },
                },
              },
            }),
          });
          const config = app.scope('cabloy-ai').service.configuration;
          const view = await config.viewProviderForAdmin(name);
          const create = () => app.bean.ai.create('cabloy-ai:default', { aiModel: name });
          if (apiKey === testApiKey) {
            assert.equal(view?.status, 'configured', factory);
            const invocation = await create();
            assert.equal(invocation.identity.aiProvider, name);
            assert.equal(invocation.identity.modelId, modelId);
          } else {
            assert.equal(view?.status, 'incomplete', factory);
            await assert.rejects(create, { message: 'AI_CREDENTIAL_REQUIRED' }, factory);
          }
        });
      }
    }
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
        const scene = 'cabloy-ai:default';
        const ambiguousModel = `${name}:ambiguous`;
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
            await configuration.saveScene(scene, {
              generation: { stopSequences: ['replacement'] },
              request: { maxRetries: 3 },
              limits: { maxOutputTokens: 100, maxSteps: 6, confirmationWindowMs: 60_000 },
            })
          ).id;
          for (let i = 0; i < 2; i++) {
            await scope.model.aiModel.insert({ name: ambiguousModel, overrides: {} });
          }
          const options = await configuration.listSceneModelOptionsForAdmin(scene);
          assert.ok(options);
          assert.ok(options.includes(name));
          assert.ok(options.includes('default'));
          assert.ok(!options.includes(ambiguousModel));
          const before = await configuration.viewSceneForAdmin(scene);
          assert.equal(before?.aiModel, 'default');
          assert.equal(
            await configuration.updateSceneForAdmin(scene, { aiModel: ambiguousModel }),
            'invalidModel',
          );
          assert.deepEqual(await configuration.viewSceneForAdmin(scene), before);
          assert.equal(await configuration.updateSceneForAdmin(scene, { aiModel: name }), true);
          const rebound = await configuration.viewSceneForAdmin(scene);
          assert.equal(rebound?.aiModel, name);
          assert.equal(rebound.effectiveTemperature, 0);
          assert.equal(rebound.effectiveMaxRetries, 3);
          assert.equal(await configuration.updateSceneForAdmin(scene, { maxRetries: null }), true);
          assert.equal((await configuration.viewSceneForAdmin(scene))?.effectiveMaxRetries, 0);
          assert.equal(await configuration.updateSceneForAdmin(scene, { temperature: 1 }), true);
          assert.equal(
            (await configuration.resolveScene('cabloy-ai:default')).generation?.temperature,
            1,
          );
          assert.equal(
            await configuration.updateSceneForAdmin('cabloy-ai:default', { temperature: null }),
            true,
          );
          assert.deepEqual((await scope.model.aiScene.get({ id: sceneId }))?.overrides, {
            aiModel: name,
            generation: { stopSequences: ['replacement'] },
            limits: { maxOutputTokens: 100, maxSteps: 6, confirmationWindowMs: 60_000 },
          });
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
          for (const row of await scope.model.aiModel.select(
            { where: { name: ambiguousModel } },
            { disableCacheEntity: true, disableCacheQuery: true },
          )) {
            await scope.model.aiModel.delete({ id: row.id });
          }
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
