import type { TestContext } from 'node:test';
import type { TableIdentity } from 'table-identity';

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { acquireTestLock, app } from 'vona-mock';
import { responsesTestFetch, testApiKey } from 'vona-module-cabloy-ai/testing';

const provider = 'admin-routing-test';
const inherited = 'https://admin-routing.invalid/v1';
const alternate = 'https://alternate-provider.invalid/v2';

async function inspectPeer() {
  return await app.bean.executor.mockCtx(
    async () => {
      const { service, model } = app.scope('cabloy-ai');
      return {
        row: await model.aiProvider.get({ name: provider }),
        view: await service.configuration.viewProviderForAdmin(provider),
      };
    },
    { instanceName: 'shareTest' as never },
  );
}

describe('Admin Provider and Model routing', { concurrency: false }, () => {
  let releaseConfiguration: (() => void) | undefined;

  // Provider deletion scans Model overrides; unrelated fixture writes can conflict even at different names.
  before(async () => {
    releaseConfiguration = await acquireTestLock('cabloy-ai:shareTest:configuration');
  });

  after(() => {
    releaseConfiguration?.();
  });

  describe('Admin Provider creation', () => {
    it('rejects malformed input and unknown factories without writing, and reserves configured names', async () => {
      const name = `admin-create-validation-${crypto.randomUUID()}`;
      await app.bean.executor.mockCtx(
        async () => {
          const { service, model } = app.scope('cabloy-ai');
          const { configuration } = service;
          const { aiProvider } = model;
          for (const candidate of [name, provider]) {
            assert.equal((await aiProvider.get({ name: candidate })) === undefined, true);
          }
          try {
            const input = { name, factory: 'test' };
            const unsafe = { ...input, options: { headers: { accept: 'fixture' } } };
            await assert.rejects(() => configuration.createProviderForAdmin(unsafe));
            await assert.rejects(() =>
              configuration.createProviderForAdmin({
                ...input,
                baseURL: 'https://fixture.invalid/?query=1',
              }),
            );
            assert.equal(
              await configuration.createProviderForAdmin({ name, factory: 'not-a-factory' }),
              'invalidFactory',
            );
            assert.equal(await configuration.viewProviderForAdmin(name), undefined);
            assert.equal(
              await configuration.createProviderForAdmin({ name: provider, factory: 'test' }),
              'conflict',
            );
            assert.equal(await aiProvider.get({ name: provider }), undefined);
          } finally {
            // Neither name had a row on entry. Clean up even if a rejected write regresses.
            for (const candidate of [name, provider]) {
              const rows = await aiProvider.select({ where: { name: candidate } });
              for (const row of rows) {
                if (row.name === candidate) await aiProvider.delete({ id: row.id });
              }
            }
          }
        },
        { instanceName: '' },
      );
    });

    it('creates exactly one instance-local Provider when two callers claim the same name', async () => {
      const name = `admin-create-contention-${crypto.randomUUID()}`;
      const variant = name.toUpperCase();
      const apiKey = `synthetic-admin-create-${crypto.randomUUID()}`;
      const input = { name, factory: 'test', baseURL: alternate, apiKey };
      const inOwner = <T>(fn: () => Promise<T>) =>
        app.bean.executor.mockCtx(fn, { instanceName: '' });
      const inPeer = <T>(fn: () => Promise<T>) =>
        app.bean.executor.mockCtx(fn, { instanceName: 'shareTest' as never });
      const removeCreated = async (names: string[]) => {
        const { aiProvider } = app.scope('cabloy-ai').model;
        for (const candidate of names) {
          const rows = await aiProvider.select({ where: { name: candidate } });
          for (const row of rows) {
            if (row.name === candidate) await aiProvider.delete({ id: row.id });
          }
        }
      };
      const create = (baseURL: string) =>
        inOwner(() =>
          app
            .scope('cabloy-ai')
            .service.configuration.createProviderForAdmin({ ...input, baseURL }),
        );
      const urls = [alternate, inherited];
      try {
        const results = await Promise.allSettled(urls.map(create));
        const outcomes = results.map(result =>
          result.status === 'fulfilled' ? result.value : 'rejected',
        );
        assert.deepEqual(outcomes.toSorted(), ['conflict', 'created']);
        const winningURL = urls[outcomes.indexOf('created')];
        await inOwner(async () => {
          const { service, model } = app.scope('cabloy-ai');
          const rows = await model.aiProvider.select({ where: { name } });
          assert.equal(rows.length, 1);
          const stored = rows[0]?.overrides;
          assert.deepEqual(Object.keys(stored ?? {}).toSorted(), ['factory', 'options']);
          assert.equal(stored?.factory, 'test');
          assert.equal(stored?.options?.baseURL, winningURL);
          assert.equal(stored?.options?.apiKey === apiKey, true);
          const view = await service.configuration.viewProviderForAdmin(name);
          assert.equal(view?.id, name);
          assert.equal(view.canReset, false);
          assert.equal(view.apiKeyMasked === `${apiKey.slice(0, 6)}...${apiKey.slice(-4)}`, true);
          assert.equal(JSON.stringify(view).includes(apiKey), false);
        });
        await inPeer(async () => {
          const {
            config,
            model,
            service: { configuration },
          } = app.scope('cabloy-ai');
          assert.equal(await configuration.viewProviderForAdmin(name), undefined);
          assert.equal(
            await configuration.createProviderForAdmin({ name, factory: 'test' }),
            'created',
          );
          const peerRow = await model.aiProvider.get({ name });
          assert.equal(JSON.stringify(peerRow?.overrides) === '{"factory":"test"}', true);
          const peerView = await configuration.viewProviderForAdmin(name);
          assert.equal(peerView?.id, name);
          assert.equal(peerView.enabled, config.base?.aiProviders?.enabled);
          assert.equal(peerView.baseURL, config.base?.aiProviders?.options?.baseURL);
          assert.equal(peerView.apiKeyMasked === undefined, true);
        });
        await inOwner(async () => {
          const { configuration } = app.scope('cabloy-ai').service;
          assert.equal(
            await configuration.createProviderForAdmin({ name: variant, factory: 'test' }),
            'created',
          );
          assert.equal((await configuration.viewProviderForAdmin(variant))?.id, variant);
          assert.equal((await configuration.viewProviderForAdmin(name))?.baseURL, winningURL);
        });
      } finally {
        try {
          await inOwner(() => removeCreated([variant, name]));
        } finally {
          await inPeer(() => removeCreated([name]));
        }
      }
    });
  });

  function inInstance<T>(instanceName: '' | 'shareTest' | 'isolateTest', fn: () => Promise<T>) {
    return app.bean.executor.mockCtx(fn, { instanceName: instanceName as never });
  }

  const fresh = { disableCacheEntity: true, disableCacheQuery: true };
  const physical = { ...fresh, disableDeleted: true };

  async function removeProviderFixtures(name: string, modelNames: string[] = []) {
    const { aiModel, aiProvider } = app.scope('cabloy-ai').model;
    for (const modelName of modelNames) {
      const rows = await aiModel.select(
        { where: { name: modelName }, columns: ['id', 'name'] },
        physical,
      );
      for (const row of rows) {
        if (row.name === modelName) await aiModel.delete({ id: row.id }, { disableDeleted: true });
      }
    }
    const rows = await aiProvider.select({ where: { name }, columns: ['id', 'name'] }, physical);
    for (const row of rows) {
      if (row.name === name) await aiProvider.delete({ id: row.id }, { disableDeleted: true });
    }
  }

  function localConfiguration(t: TestContext) {
    const { bean } = app.ctx;
    const configuration = bean._newBean('cabloy-ai.service.configuration');
    const scope = bean.scope('cabloy-ai');
    const aiProvider = bean._newBean('cabloy-ai.model.aiProvider');
    const aiModel = bean._newBean('cabloy-ai.model.aiModel');
    Object.defineProperties(scope.model, {
      aiProvider: { value: aiProvider },
      aiModel: { value: aiModel },
    });
    t.mock.getter(configuration, 'scope', () => scope);
    return { configuration, scope, aiProvider, aiModel };
  }

  type LocalConfiguration = ReturnType<typeof localConfiguration>;

  async function overlapProviderWrites<A, B>(
    t: TestContext,
    instance: '' | 'isolateTest',
    first: (local: LocalConfiguration, pause: () => Promise<void>) => Promise<A>,
    second: (
      local: LocalConfiguration,
      pauseAfterRead: boolean,
      pause: () => Promise<void>,
    ) => Promise<B>,
  ) {
    const firstReady = Promise.withResolvers<void>();
    const secondReady = Promise.withResolvers<void>();
    const finishFirst = Promise.withResolvers<void>();
    const finishSecond = Promise.withResolvers<void>();
    const timeout = new AbortController();
    const watch = (ready: Promise<void>, operation: Promise<unknown>) =>
      Promise.race([
        ready,
        operation.then(() => {
          throw new Error('Writer ended before reaching its test barrier');
        }),
        delay(12_000, undefined, { signal: timeout.signal }).then(() => {
          throw new Error('Writer did not reach its test barrier');
        }),
      ]);
    const run = <T>(operation: (local: LocalConfiguration) => Promise<T>) =>
      inInstance(instance, async () => {
        const local = localConfiguration(t);
        // Bypass only this operation's advisory lock; the real datasource must enforce the invariant.
        Object.defineProperty(local.configuration, '$scope', {
          value: {
            redlock: {
              service: { redlock: { lock: (_key: string, write: () => Promise<T>) => write() } },
            },
          },
        });
        return await operation(local);
      });
    const owner = run(local =>
      first(local, async () => {
        assert.ok(local.aiProvider.db.inTransaction);
        firstReady.resolve();
        await finishFirst.promise;
      }),
    );
    owner.catch(() => {});
    let contender: Promise<B> | undefined;
    try {
      await watch(firstReady.promise, owner);
      contender = run(async local => {
        const pg = local.aiProvider.db.dialectName === 'pg';
        if (!pg) secondReady.resolve();
        return await second(local, pg, async () => {
          assert.ok(local.aiProvider.db.inTransaction);
          secondReady.resolve();
          await finishSecond.promise;
        });
      });
      contender.catch(() => {});
      await watch(secondReady.promise, contender);
      finishFirst.resolve();
      const winner = await owner;
      finishSecond.resolve();
      const [outcome] = await Promise.allSettled([contender]);
      return { winner, outcome: outcome! };
    } finally {
      finishFirst.resolve();
      finishSecond.resolve();
      timeout.abort();
      await Promise.allSettled(contender ? [owner, contender] : [owner]);
    }
  }

  describe('Admin Model Provider selection', () => {
    it('rejects foreign, wrong-case and ambiguous Provider names without changing the Model', async () => {
      const name = `Binding-target-${crypto.randomUUID()}`;
      const original = { provider, modelId: 'fixture', generation: { temperature: 0 } };
      const patch = { provider: name, modelId: 'Vendor/Replacement' };
      try {
        await inInstance('shareTest', async () => {
          const { configuration } = app.scope('cabloy-ai').service;
          await configuration.saveProvider(name, { factory: 'test' });
        });
        await inInstance('', async () => {
          const {
            model: { aiModel, aiProvider },
            service: { configuration },
          } = app.scope('cabloy-ai');
          const options = () => configuration.listModelProviderOptionsForAdmin(name);
          const { id } = await configuration.saveModel(name, original);
          const assertUnchanged = async () => {
            assert.deepEqual((await aiModel.get({ id }, fresh))?.overrides, original);
          };

          assert.ok(!(await options())?.includes(name));
          assert.equal(await configuration.updateModelForAdmin(name, patch), 'invalidProvider');
          await assertUnchanged();

          await configuration.saveProvider(name, { factory: 'test' });
          assert.ok((await options())?.includes(name));
          assert.equal(
            await configuration.updateModelForAdmin(name, {
              ...patch,
              provider: name.toLowerCase(),
            }),
            'invalidProvider',
          );
          await assertUnchanged();

          // A second exact row simulates a legacy/out-of-band duplicate, not a case variant.
          await aiProvider.insert({ name, overrides: { factory: 'test' } });
          assert.equal(await configuration.updateModelForAdmin(name, patch), 'invalidProvider');
          await assertUnchanged();
          assert.ok(!(await options())?.includes(name));
        });
      } finally {
        try {
          await inInstance('', () => removeProviderFixtures(name, [name]));
        } finally {
          await inInstance('shareTest', () => removeProviderFixtures(name));
        }
      }
    });
  });

  describe('Admin Model creation', () => {
    it('stores only supplied fields, validates Providers, and reserves only exact local or system names', async () => {
      const name = `admin-model-create:${crypto.randomUUID()}`;
      const variant = name.toUpperCase();
      const ambiguousModel = `${name}:duplicate`;
      const providerName = `${name}:provider`;
      const system = 'e2e-fixture:admin-model';
      const input = { name, provider: providerName, modelId: 'Vendor/MixedCase' };
      try {
        await inInstance('shareTest', async () => {
          const { configuration } = app.scope('cabloy-ai').service;
          await configuration.saveProvider(providerName, { factory: 'test' });
          assert.equal(await configuration.createModelForAdmin(input), 'created');
        });
        await inInstance('', async () => {
          const {
            config,
            model,
            service: { configuration },
          } = app.scope('cabloy-ai');
          const { aiProvider, aiModel } = model;
          const options = () => configuration.listModelCreateProviderOptionsForAdmin();
          assert.ok(!(await options()).includes(providerName));
          assert.equal(await configuration.createModelForAdmin(input), 'invalidProvider');
          assert.equal(await aiModel.get({ name }, fresh), undefined);
          assert.equal(
            await configuration.createModelForAdmin({ ...input, name: system }),
            'conflict',
          );
          assert.equal(await aiModel.get({ name: system }, fresh), undefined);

          // A uniquely named paused, incomplete Provider can be selected without probing it.
          const providerRow = { name: providerName, overrides: { enabled: false } };
          await aiProvider.insert(providerRow);
          assert.ok((await options()).includes(providerName));
          assert.equal(
            await configuration.createModelForAdmin({
              ...input,
              provider: providerName.toUpperCase(),
            }),
            'invalidProvider',
          );
          for (const invalid of [
            { ...input, name: 'create' },
            { ...input, modelId: ' ' },
            { ...input, modelId: 'a'.repeat(201) },
            { ...input, provider: null },
            { ...input, temperature: null },
            { ...input, temperature: -0.1 },
            { ...input, maxRetries: 1.5 },
          ]) {
            await assert.rejects(configuration.createModelForAdmin(invalid as typeof input));
          }
          assert.equal(await aiModel.get({ name }, fresh), undefined);

          assert.equal(await configuration.createModelForAdmin(input), 'created');
          const stored = { provider: providerName, modelId: input.modelId };
          assert.deepEqual((await aiModel.get({ name }, fresh))?.overrides, stored);
          const view = await configuration.viewModelForAdmin(name);
          assert.equal(view?.modelId, input.modelId);
          assert.equal(view.effectiveTemperature, config.base?.aiModels?.generation?.temperature);
          assert.equal(view.effectiveMaxRetries, config.base?.aiModels?.request?.maxRetries);
          assert.equal(
            await configuration.createModelForAdmin({ ...input, modelId: 'Overwrite' }),
            'conflict',
          );
          assert.deepEqual((await aiModel.get({ name }, fresh))?.overrides, stored);
          assert.equal(
            await configuration.createModelForAdmin({ ...input, name: variant, temperature: 0 }),
            'created',
          );
          // SQL equality may match both spellings, so assert on the exact stored identity.
          const variants = await aiModel.select({ where: { name: variant } }, fresh);
          assert.deepEqual(
            variants.filter(row => row.name === variant).map(row => row.overrides),
            [{ ...stored, generation: { temperature: 0 } }],
          );
          const tuned = await configuration.viewModelForAdmin(variant);
          assert.equal(tuned?.effectiveTemperature, 0);
          assert.equal(tuned.effectiveMaxRetries, config.base?.aiModels?.request?.maxRetries);

          const retryName = `${name}:retry`;
          assert.equal(
            await configuration.createModelForAdmin({ ...input, name: retryName, maxRetries: 0 }),
            'created',
          );
          assert.deepEqual((await aiModel.get({ name: retryName }, fresh))?.overrides, {
            ...stored,
            request: { maxRetries: 0 },
          });
          assert.equal((await configuration.viewModelForAdmin(retryName))?.effectiveMaxRetries, 0);

          await aiModel.insert({ name: ambiguousModel, overrides: stored });
          await aiModel.insert({ name: ambiguousModel, overrides: stored });
          assert.equal(
            await configuration.createModelForAdmin({ ...input, name: ambiguousModel }),
            'conflict',
          );
          assert.equal(
            (await aiModel.select({ where: { name: ambiguousModel } }, fresh)).length,
            2,
          );
          await aiProvider.insert(providerRow);
          assert.ok(!(await options()).includes(providerName));
          const rejected = `${name}:rejected`;
          assert.equal(
            await configuration.createModelForAdmin({ ...input, name: rejected }),
            'invalidProvider',
          );
          assert.equal(await aiModel.get({ name: rejected }, fresh), undefined);
        });
        await inInstance('shareTest', async () => {
          const { aiModel } = app.scope('cabloy-ai').model;
          assert.deepEqual((await aiModel.get({ name }, fresh))?.overrides, {
            provider: providerName,
            modelId: input.modelId,
          });
        });
      } finally {
        try {
          await inInstance('', () =>
            removeProviderFixtures(providerName, [
              variant,
              name,
              ambiguousModel,
              `${name}:retry`,
              `${name}:rejected`,
            ]),
          );
        } finally {
          await inInstance('shareTest', () => removeProviderFixtures(providerName, [name]));
        }
      }
    });

    it('commits one durable Model when two contexts compete for the same name', async () => {
      const name = `model-create-contention-${crypto.randomUUID()}`;
      try {
        const ids = ['Vendor/First', 'Vendor/Second'];
        const ready = Promise.withResolvers<void>();
        let arrived = 0;
        const outcomes = await Promise.all(
          ids.map(modelId =>
            inInstance('', async () => {
              if (++arrived === ids.length) ready.resolve();
              await ready.promise;
              return await app
                .scope('cabloy-ai')
                .service.configuration.createModelForAdmin({ name, provider, modelId });
            }),
          ),
        );
        assert.deepEqual(outcomes.toSorted(), ['conflict', 'created']);
        await inInstance('', async () => {
          const rows = await app
            .scope('cabloy-ai')
            .model.aiModel.select({ where: { name } }, fresh);
          assert.deepEqual(
            rows.map(row => row.overrides),
            [{ provider, modelId: ids[outcomes.indexOf('created')] }],
          );
        });
      } finally {
        await inInstance('', async () => {
          await app.scope('cabloy-ai').model.aiModel.delete({ name }, { disableDeleted: true });
        });
      }
    });

    for (const [instance, createFirst] of [
      ['', true],
      ['isolateTest', false],
    ] as const) {
      it(`keeps references valid when ${createFirst ? 'Model Create' : 'Provider Delete'} commits first`, async t => {
        const target = `model-create-race-${crypto.randomUUID()}`;
        const name = `${target}:model`;
        const bindings = { provider: target, modelId: 'Vendor/Created' };
        const create = ({ configuration }: LocalConfiguration) =>
          configuration.createModelForAdmin({ name, ...bindings });
        const remove = ({ configuration }: LocalConfiguration) =>
          configuration.deleteProviderForAdmin(target);
        try {
          await inInstance(instance, async () => {
            await app
              .scope('cabloy-ai')
              .service.configuration.saveProvider(target, { factory: 'test' });
          });
          const { winner, outcome } = await overlapProviderWrites(
            t,
            instance,
            async (local, pause) => {
              if (createFirst) {
                const insert = local.aiModel.insert.bind(local.aiModel);
                t.mock.method(
                  local.aiModel,
                  'insert',
                  async (...args: Parameters<typeof insert>) => {
                    const result = await insert(...args);
                    await pause();
                    return result;
                  },
                );
                return await create(local);
              }
              const del = local.aiProvider.delete.bind(local.aiProvider);
              t.mock.method(local.aiProvider, 'delete', async (...args: Parameters<typeof del>) => {
                await del(...args);
                await pause();
              });
              return await remove(local);
            },
            async (local, pauseAfterRead, pause) => {
              if (pauseAfterRead && createFirst) {
                const select = local.aiModel.select.bind(local.aiModel);
                t.mock.method(
                  local.aiModel,
                  'select',
                  async (...args: Parameters<typeof select>) => {
                    const rows = await select(...args);
                    await pause();
                    return rows;
                  },
                );
              } else if (pauseAfterRead) {
                const select = local.aiProvider.select.bind(local.aiProvider);
                t.mock.method(
                  local.aiProvider,
                  'select',
                  async (...args: Parameters<typeof select>) => {
                    const rows = await select(...args);
                    await pause();
                    return rows;
                  },
                );
              }
              return await (createFirst ? remove(local) : create(local));
            },
          );
          assert.equal(winner, createFirst ? 'created' : 'deleted');
          if (outcome.status === 'fulfilled') {
            assert.equal(outcome.value, createFirst ? 'conflict' : 'invalidProvider');
          } else if (createFirst) {
            assert.match((outcome.reason as Error).message, /^AI_CONFIGURATION_DELETE_FAILED$/);
          } else {
            const error = outcome.reason;
            assert.match(
              String(error?.cause?.code ?? error?.code),
              /^(40001|40P01|ER_LOCK_DEADLOCK|SQLITE_BUSY)$/,
            );
          }
          await inInstance(instance, async () => {
            const { aiModel, aiProvider } = app.scope('cabloy-ai').model;
            assert.equal(
              (await aiProvider.get({ name: target }, physical))?.name,
              createFirst ? target : undefined,
            );
            assert.deepEqual(
              (await aiModel.get({ name }, fresh))?.overrides,
              createFirst ? bindings : undefined,
            );
          });
        } finally {
          await inInstance(instance, () => removeProviderFixtures(target, [name]));
        }
      });
    }
  });

  describe('Admin Model Reset and Provider Delete', () => {
    for (const [instance, resetFirst] of [
      ['', true],
      ['isolateTest', false],
    ] as const) {
      it(`keeps Model Reset references valid when ${resetFirst ? 'Model Reset' : 'Provider Delete'} commits first`, async t => {
        const target = `model-reset-race-${crypto.randomUUID()}`;
        const name = `${target}:model`;
        const inherited = { provider: target, modelId: 'Vendor/Inherited' };
        const override = { provider: 'default', modelId: 'Vendor/Override' };
        const addSystemModel = () => {
          const config = app.ctx.config;
          const ai = config.modules['cabloy-ai'];
          Object.defineProperty(app.ctx, 'config', {
            configurable: true,
            value: {
              ...config,
              modules: {
                ...config.modules,
                'cabloy-ai': { ...ai, aiModels: { ...ai.aiModels, [name]: inherited } },
              },
            },
          });
        };
        try {
          const id = await inInstance(instance, async () => {
            addSystemModel();
            const { configuration } = app.scope('cabloy-ai').service;
            await configuration.saveProvider(target, { factory: 'test' });
            const { id } = await configuration.saveModel(name, override);
            assert.equal((await configuration.viewModelForAdmin(name))?.canReset, true);
            return id;
          });
          const { winner, outcome } = await overlapProviderWrites(
            t,
            instance,
            async ({ configuration, aiModel, aiProvider }, pause) => {
              addSystemModel();
              if (resetFirst) {
                const remove = aiModel.delete.bind(aiModel);
                t.mock.method(aiModel, 'delete', async (...args: Parameters<typeof remove>) => {
                  await remove(...args);
                  await pause();
                });
                return await configuration.resetModelForAdmin(name);
              }
              const remove = aiProvider.delete.bind(aiProvider);
              t.mock.method(aiProvider, 'delete', async (...args: Parameters<typeof remove>) => {
                await remove(...args);
                await pause();
              });
              return await configuration.deleteProviderForAdmin(target);
            },
            async ({ configuration, aiModel, aiProvider }, pauseAfterRead, pause) => {
              addSystemModel();
              // PostgreSQL can read the pre-commit binding or Provider in its serializable snapshot.
              if (pauseAfterRead && resetFirst) {
                const select = aiModel.select.bind(aiModel);
                t.mock.method(aiModel, 'select', async (...args: Parameters<typeof select>) => {
                  const rows = await select(...args);
                  await pause();
                  return rows;
                });
              } else if (pauseAfterRead) {
                const select = aiProvider.select.bind(aiProvider);
                t.mock.method(aiProvider, 'select', async (...args: Parameters<typeof select>) => {
                  const rows = await select(...args);
                  await pause();
                  return rows;
                });
              }
              return await (resetFirst
                ? configuration.deleteProviderForAdmin(target)
                : configuration.resetModelForAdmin(name));
            },
          );
          assert.equal(winner, resetFirst ? 'reset' : 'deleted');
          if (outcome.status === 'fulfilled') {
            assert.equal(outcome.value, resetFirst ? 'conflict' : 'unavailable');
          } else {
            assert.equal(
              (outcome.reason as Error).message,
              resetFirst ? 'AI_CONFIGURATION_DELETE_FAILED' : 'AI_CONFIGURATION_RESET_FAILED',
            );
          }
          await inInstance(instance, async () => {
            addSystemModel();
            const {
              model: { aiModel, aiProvider },
              service: { configuration },
            } = app.scope('cabloy-ai');
            const binding = await configuration.resolveModel(name);
            const expected = resetFirst ? inherited : override;
            assert.equal(binding.provider, expected.provider);
            assert.equal(binding.modelId, expected.modelId);
            assert.equal((await configuration.resolveProvider(expected.provider)).factory, 'test');
            const stored = await aiModel.get({ id }, physical);
            assert.ok(stored);
            assert.equal(Boolean(stored.deleted), resetFirst);
            assert.deepEqual(stored.overrides, override);
            assert.equal(
              (await aiProvider.get({ name: target }, physical))?.name,
              resetFirst ? target : undefined,
            );
            assert.equal((await configuration.viewModelForAdmin(name))?.canReset, false);
            if (resetFirst) {
              assert.equal(await configuration.deleteProviderForAdmin(target), 'conflict');
            } else {
              assert.equal(await configuration.resetModelForAdmin(name), 'unavailable');
            }
          });
        } finally {
          await inInstance(instance, () => removeProviderFixtures(target, [name]));
        }
      });
    }
  });

  describe('Admin Provider deletion', () => {
    it('hard-deletes the exact active row and invalidates warmed reads without affecting other instances', async () => {
      const name = `delete:provider-${crypto.randomUUID()}`;
      const variant = name.toUpperCase();
      let id: TableIdentity | undefined;
      try {
        for (const instance of ['', 'shareTest', 'isolateTest'] as const) {
          await inInstance(instance, async () => {
            const {
              service: { configuration },
            } = app.scope('cabloy-ai');
            assert.equal(
              await configuration.createProviderForAdmin({ name, factory: 'test' }),
              'created',
            );
            if (instance)
              await configuration.saveModel(name, { provider: name, modelId: 'fixture' });
          });
        }
        await inInstance('', async () => {
          const {
            model: { aiProvider },
            service: { configuration },
          } = app.scope('cabloy-ai');
          assert.equal(await configuration.deleteProviderForAdmin(variant), 'notFound');
          assert.equal(
            await configuration.createProviderForAdmin({ name: variant, factory: 'test' }),
            'created',
          );
          id = (await aiProvider.select({ where: { name } })).find(row => row.name === name)?.id;
          assert.ok(id);
          assert.equal((await aiProvider.get({ id }))?.name, name);
          assert.equal((await configuration.resolveProvider(name)).factory, 'test');
          assert.ok((await configuration.listProvidersForAdmin()).some(row => row.id === name));
          assert.equal(await configuration.deleteProviderForAdmin(name), 'deleted');
        });
        await inInstance('', async () => {
          const {
            model: { aiProvider },
            service: { configuration },
          } = app.scope('cabloy-ai');
          assert.equal(await aiProvider.get({ id }), undefined);
          assert.equal(await aiProvider.get({ id }, physical), undefined);
          assert.equal(await configuration.viewProviderForAdmin(name), undefined);
          assert.equal(
            (await configuration.listProvidersForAdmin()).some(row => row.id === name),
            false,
          );
          await assert.rejects(
            () => configuration.resolveProvider(name),
            /AI_PROVIDER_FACTORY_NOT_REGISTERED/,
          );
          assert.equal(await configuration.deleteProviderForAdmin(name), 'notFound');
          assert.equal((await configuration.viewProviderForAdmin(variant))?.id, variant);
        });
        for (const instance of ['shareTest', 'isolateTest'] as const) {
          await inInstance(instance, async () => {
            const { configuration } = app.scope('cabloy-ai').service;
            assert.equal((await configuration.resolveModel(name)).provider, name);
            assert.equal(await configuration.deleteProviderForAdmin(name), 'conflict');
          });
        }
      } finally {
        await inInstance('', () => removeProviderFixtures(variant));
        for (const instance of ['', 'shareTest', 'isolateTest'] as const) {
          await inInstance(instance, () => removeProviderFixtures(name, [name]));
        }
      }
    });

    it('protects system identities and all effective bindings while allowing an unused override target to be deleted', async t => {
      const name = `delete-provider-${crypto.randomUUID()}`;
      const modelName = `delete-model-${crypto.randomUUID()}`;
      await inInstance('', async () => {
        const { configuration, scope, aiModel } = localConfiguration(t);
        const config = scope.config;
        Object.defineProperty(scope, 'config', {
          value: {
            ...config,
            base: { ...config.base, aiModels: { ...config.base?.aiModels, provider: name } },
            aiModels: { ...config.aiModels, [modelName]: { enabled: false } },
          },
        });
        assert.equal(await configuration.deleteProviderForAdmin(provider), 'conflict');
        try {
          assert.equal(
            await configuration.updateProviderForAdmin(provider, { baseURL: alternate }),
            true,
          );
          assert.equal(await configuration.deleteProviderForAdmin(provider), 'conflict');
          assert.equal(await configuration.resetProviderForAdmin(provider), 'reset');
          assert.equal((await configuration.viewProviderForAdmin(provider))?.baseURL, inherited);

          await configuration.saveProvider(name, { factory: 'test' });
          // A disabled, incomplete Model inheriting the Provider still prevents deletion.
          assert.equal(await configuration.deleteProviderForAdmin(name), 'conflict');
          await configuration.saveModel(modelName, { provider, modelId: 'fixture' });
          const persisted = await aiModel.get({ name: modelName }, fresh);
          assert.equal(persisted?.overrides?.provider, provider);
          await configuration.saveModel(modelName, { modelId: 'fixture' });
          assert.equal(await configuration.deleteProviderForAdmin(name), 'conflict');
          await configuration.saveModel(modelName, { provider, modelId: 'fixture' });
          assert.equal(await configuration.deleteProviderForAdmin(name), 'deleted');
        } finally {
          await removeProviderFixtures(name, [modelName]);
          await configuration.resetProviderForAdmin(provider);
        }
      });
    });

    for (const [instance, bindingFirst] of [
      ['', true],
      ['isolateTest', false],
    ] as const) {
      it(`does not leave a dangling binding when ${bindingFirst ? 'Admin Model rebinding' : 'Provider deletion'} commits first`, async t => {
        const name = `delete-race-${crypto.randomUUID()}`;
        const original = { provider, modelId: 'fixture' };
        const rebind = { provider: name, modelId: 'Vendor/Rebound' };
        try {
          await inInstance(instance, async () => {
            const { configuration } = app.scope('cabloy-ai').service;
            await configuration.saveProvider(name, { factory: 'test' });
            await configuration.saveModel(name, original);
            assert.ok((await configuration.listModelProviderOptionsForAdmin(name))?.includes(name));
          });
          if (bindingFirst) {
            const { winner, outcome } = await overlapProviderWrites(
              t,
              instance,
              async ({ configuration, aiModel }, pause) => {
                const update = aiModel.update.bind(aiModel);
                t.mock.method(aiModel, 'update', async (...args: Parameters<typeof update>) => {
                  const row = await update(...args);
                  await pause();
                  return row;
                });
                return await configuration.updateModelForAdmin(name, rebind);
              },
              async ({ configuration, aiModel }, pauseAfterRead, pause) => {
                if (pauseAfterRead) {
                  const select = aiModel.select.bind(aiModel);
                  t.mock.method(aiModel, 'select', async (...args: Parameters<typeof select>) => {
                    const rows = await select(...args);
                    await pause();
                    return rows;
                  });
                }
                return await configuration.deleteProviderForAdmin(name);
              },
            );
            assert.equal(winner, true);
            if (outcome.status === 'fulfilled') assert.equal(outcome.value, 'conflict');
            else
              assert.match((outcome.reason as Error).message, /^AI_CONFIGURATION_DELETE_FAILED$/);
            await inInstance(instance, async () => {
              const {
                model: { aiProvider, aiModel },
                service: { configuration },
              } = app.scope('cabloy-ai');
              assert.equal((await aiProvider.get({ name }, fresh))?.name, name);
              assert.deepEqual((await aiModel.get({ name }, fresh))?.overrides, rebind);
              assert.equal(await configuration.deleteProviderForAdmin(name), 'conflict');
            });
          } else {
            const { winner, outcome } = await overlapProviderWrites(
              t,
              instance,
              async ({ configuration, aiProvider }, pause) => {
                const remove = aiProvider.delete.bind(aiProvider);
                t.mock.method(aiProvider, 'delete', async (...args: Parameters<typeof remove>) => {
                  await remove(...args);
                  await pause();
                });
                return await configuration.deleteProviderForAdmin(name);
              },
              async ({ configuration, aiProvider }, pauseAfterRead, pause) => {
                if (pauseAfterRead) {
                  const select = aiProvider.select.bind(aiProvider);
                  t.mock.method(
                    aiProvider,
                    'select',
                    async (...args: Parameters<typeof select>) => {
                      const rows = await select(...args);
                      await pause();
                      return rows;
                    },
                  );
                }
                return await configuration.updateModelForAdmin(name, rebind);
              },
            );
            assert.equal(winner, 'deleted');
            if (outcome.status === 'fulfilled') assert.equal(outcome.value, 'invalidProvider');
            else
              assert.match((outcome.reason as Error).message, /^AI_CONFIGURATION_UPDATE_FAILED$/);
            await inInstance(instance, async () => {
              const {
                model: { aiProvider, aiModel },
                service: { configuration },
              } = app.scope('cabloy-ai');
              assert.equal(await aiProvider.get({ name }, physical), undefined);
              assert.deepEqual((await aiModel.get({ name }, fresh))?.overrides, original);
              assert.equal(
                await configuration.updateModelForAdmin(name, rebind),
                'invalidProvider',
              );
            });
          }
        } finally {
          await inInstance(instance, () => removeProviderFixtures(name, [name]));
        }
      });
    }

    it('cannot restore an old Provider reference by tuning a Model concurrently with rebinding', async t => {
      const name = `delete-tuning-${crypto.randomUUID()}`;
      const tuning = { temperature: 0.3 };
      try {
        await inInstance('', async () => {
          const { configuration } = app.scope('cabloy-ai').service;
          await configuration.saveProvider(name, { factory: 'test' });
          await configuration.saveModel(name, { provider: name, modelId: 'fixture' });
        });
        const { outcome } = await overlapProviderWrites(
          t,
          '',
          async ({ configuration, aiModel }, pause) => {
            const update = aiModel.update.bind(aiModel);
            t.mock.method(aiModel, 'update', async (...args: Parameters<typeof update>) => {
              const row = await update(...args);
              await pause();
              return row;
            });
            return await configuration.updateModelForAdmin(name, { provider, maxRetries: 0 });
          },
          async ({ configuration, aiModel }, pauseAfterRead, pause) => {
            if (pauseAfterRead) {
              const select = aiModel.select.bind(aiModel);
              t.mock.method(aiModel, 'select', async (...args: Parameters<typeof select>) => {
                const rows = await select(...args);
                await pause();
                return rows;
              });
            }
            return await configuration.updateModelForAdmin(name, tuning);
          },
        );
        await inInstance('', async () => {
          const {
            model: { aiModel },
            service: { configuration },
          } = app.scope('cabloy-ai');
          assert.equal((await aiModel.get({ name }, fresh))?.overrides?.provider, provider);
          assert.equal(await configuration.deleteProviderForAdmin(name), 'deleted');
          if (outcome.status === 'rejected') {
            assert.match((outcome.reason as Error).message, /^AI_CONFIGURATION_UPDATE_FAILED$/);
            assert.equal(await configuration.updateModelForAdmin(name, tuning), true);
          } else {
            assert.equal(outcome.value, true);
          }
          const row = await aiModel.get({ name }, fresh);
          assert.equal(row?.overrides?.provider, provider);
          assert.equal(row?.overrides?.generation?.temperature, tuning.temperature);
          assert.equal(row?.overrides?.request?.maxRetries, 0);
        });
      } finally {
        await inInstance('', () => removeProviderFixtures(name, [name]));
      }
    });

    it('rejects a caller-owned transaction without changing either resource', async () => {
      const name = `delete-ambient-${crypto.randomUUID()}`;
      await inInstance('isolateTest', async () => {
        const {
          model: { aiProvider, aiModel },
          service: { configuration },
        } = app.scope('cabloy-ai');
        try {
          await configuration.saveProvider(name, { factory: 'test' });
          await aiProvider.db.transaction.begin(async () => {
            await assert.rejects(
              () => configuration.deleteProviderForAdmin(name),
              /AI_CONFIGURATION_DELETE_FAILED/,
            );
            await assert.rejects(
              () => configuration.saveModel(name, { provider: name, modelId: 'fixture' }),
              /AI_CONFIGURATION_REQUIRES_OWN_TRANSACTION/,
            );
          });
          assert.equal((await aiProvider.get({ name }, fresh))?.name, name);
          assert.equal(await aiModel.get({ name }, fresh), undefined);
        } finally {
          await removeProviderFixtures(name, [name]);
        }
      });
    });
  });

  describe('Admin Provider editing', () => {
    it('updates sparse fields without route grants and tolerates legacy markers', async () => {
      const peerBefore = await inspectPeer();
      await app.bean.executor.mockCtx(
        async () => {
          const { service, model } = app.scope('cabloy-ai');
          const config = service.configuration;
          const row = () => model.aiProvider.get({ name: provider });
          const oldDocument = {
            adminRoute: true,
            options: { headers: { accept: 'fixture' } },
          } as const;
          const { id: ownedId } = await model.aiProvider.insert({
            name: provider,
            overrides: oldDocument,
          });
          try {
            const before = await config.resolveProvider(provider);
            assert.equal(Object.hasOwn(before, 'adminRoute'), false);
            assert.equal(before.options?.apiKey === testApiKey, true);
            assert.equal(await config.updateProviderForAdmin(provider, {}), true);
            assert.deepEqual((await row())?.overrides, oldDocument);
            assert.equal(
              await config.updateProviderForAdmin(provider, {
                factory: 'not-a-factory',
                baseURL: alternate,
              }),
              'invalidFactory',
            );
            assert.deepEqual((await row())?.overrides, oldDocument);

            assert.equal(
              await config.updateProviderForAdmin(provider, { baseURL: alternate }),
              true,
            );
            assert.deepEqual((await row())?.overrides, {
              options: { headers: { accept: 'fixture' }, baseURL: alternate },
            });
            assert.equal(
              (await config.resolveProvider(provider)).options?.apiKey === testApiKey,
              true,
            );
            assert.equal((await config.viewProviderForAdmin(provider))?.baseURL, alternate);

            const newKey = 'synthetic-admin-provider-edit-key';
            assert.equal(
              await config.updateProviderForAdmin(provider, { keyIntent: 'set', apiKey: newKey }),
              true,
            );
            assert.equal(await config.updateProviderForAdmin(provider, { factory: 'test' }), true);
            const resolved = await config.resolveProvider(provider);
            assert.equal(resolved.factory, 'test');
            assert.equal(resolved.options?.baseURL, alternate);
            assert.equal(resolved.options?.apiKey === newKey, true);
            assert.equal(resolved.options?.headers?.accept, 'fixture');
            assert.deepEqual(resolved.options?.headers, before.options?.headers);
            assert.equal(resolved.options?.fetch, responsesTestFetch);
            assert.ok(
              (await config.viewProviderForAdmin(provider))?.providerFactories?.includes('test'),
            );
            for (const baseURL of [
              `${alternate}/${newKey}`,
              `${alternate}/%73${newKey.slice(1)}`,
            ]) {
              // Even a valid stored URL must stay hidden if its path exposes the effective key.
              await config.saveProvider(provider, {
                factory: 'test',
                options: { baseURL, apiKey: newKey },
              });
              assert.equal(
                (await config.viewProviderForAdmin(provider))?.baseURL === undefined,
                true,
              );
            }
            await config.saveProvider(provider, {
              factory: 'test',
              options: { baseURL: alternate, apiKey: newKey, headers: { accept: 'fixture' } },
            });
            assert.equal(await config.updateProviderForAdmin(provider, { baseURL: '' }), true);
            const cleared = await row();
            assert.equal(cleared?.id, ownedId);
            assert.equal(cleared?.overrides?.factory, 'test');
            assert.deepEqual(cleared?.overrides?.options?.headers, { accept: 'fixture' });
            assert.equal(cleared?.overrides?.options?.apiKey === newKey, true);
            assert.equal(Object.hasOwn(cleared!.overrides!.options!, 'baseURL'), false);
            assert.equal((await config.viewProviderForAdmin(provider))?.baseURL, inherited);
            assert.equal((await config.resolveProvider(provider)).options?.baseURL, inherited);
            assert.deepEqual(await inspectPeer(), peerBefore);
          } finally {
            await model.aiProvider.delete({ id: ownedId });
          }
          assert.equal(await row(), undefined);
          try {
            assert.equal(await config.updateProviderForAdmin(provider, { baseURL: '' }), true);
            assert.equal(await row(), undefined);
          } finally {
            const unexpected = await row();
            if (unexpected) await model.aiProvider.delete({ id: unexpected.id });
          }
        },
        { instanceName: '' },
      );
    });

    it('pauses and resumes dependent Model resolution without changing its reference', async () => {
      const peerBefore = await inspectPeer();
      await app.bean.executor.mockCtx(
        async () => {
          const { service, model } = app.scope('cabloy-ai');
          const config = service.configuration;
          const modelName = 'admin-provider-availability-test';
          const row = () => model.aiProvider.get({ name: provider });
          assert.equal(await row(), undefined);
          let modelId: TableIdentity | undefined;
          try {
            assert.equal(
              await config.updateProviderForAdmin(provider, { keyIntent: 'keep' }),
              true,
            );
            assert.equal(await row(), undefined);
            modelId = (await config.saveModel(modelName, { provider, modelId: 'fixture' })).id;
            const bind = () => app.bean.ai.create('cabloy-ai:default', { aiModel: modelName });
            const bound = await bind();
            const identity = { ...bound.identity };
            assert.equal(identity.aiProvider, provider);

            assert.equal(
              await config.updateProviderForAdmin(provider, { factory: 'test', enabled: false }),
              true,
            );
            assert.deepEqual((await row())?.overrides, { factory: 'test', enabled: false });
            assert.equal((await config.viewProviderForAdmin(provider))?.enabled, false);
            await assert.rejects(bind, /AI_PROVIDER_DISABLED/);
            assert.deepEqual(bound.identity, identity);
            assert.equal((await model.aiModel.get({ id: modelId }))?.overrides?.provider, provider);
            assert.deepEqual(await inspectPeer(), peerBefore);

            assert.equal(
              await config.updateProviderForAdmin(provider, { enabled: true, baseURL: '' }),
              true,
            );
            assert.deepEqual((await row())?.overrides, { factory: 'test', enabled: true });
            assert.deepEqual((await bind()).identity, identity);
            assert.equal(
              (await config.resolveProvider(provider)).options?.apiKey === testApiKey,
              true,
            );

            assert.equal(await config.updateProviderForAdmin(provider, { enabled: false }), true);
            assert.equal(await config.resetProviderForAdmin(provider), 'reset');
            assert.equal(await row(), undefined);
            assert.equal((await config.viewProviderForAdmin(provider))?.enabled, true);
            assert.equal((await config.resolveModel(modelName)).provider, provider);
          } finally {
            if (modelId !== undefined) await model.aiModel.delete({ id: modelId });
            const owned = await row();
            if (owned) await model.aiProvider.delete({ id: owned.id });
          }
        },
        { instanceName: '' },
      );
    });
  });
});
