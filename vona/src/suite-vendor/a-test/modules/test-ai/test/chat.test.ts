import type { TableIdentity } from 'table-identity';

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { deepExtend } from 'vona';
import { app } from 'vona-mock';
import { ControllerChat } from 'vona-module-cabloy-ai';

const identity = {
  aiScene: 'cabloy-ai:default',
  aiProvider: 'test',
  aiModel: 'default',
  modelId: 'mock',
};
const limits = { stepTimeoutMs: 60000, maxInputCharacters: 32000, maxOutputTokens: 4096 };
const userId = -818101;
const ssrSiteId = 'web';

// Every contender owns its own scoped state, including its datasource transaction.
const context = <T>(fn: () => Promise<T>) => app.bean.executor.mockCtx(fn);
const scope = () => app.scope('cabloy-ai');

async function cleanup(conversationId: TableIdentity | undefined, inContext = context) {
  if (conversationId == null) return;
  await inContext(async () => {
    await scope().model.usage.delete({ conversationId, userId });
    await scope().model.message.delete({ conversationId, userId });
    await scope().model.run.delete({ conversationId, userId });
    await scope().model.conversation.delete({ id: conversationId, userId });
  });
}

function command(conversationId: TableIdentity, requestKey = randomUUID(), text = 'Hello') {
  return { ssrSiteId, conversationId, requestKey, text };
}

function isCode(code: number) {
  return (error: { code?: number }) => error.code === code;
}

describe('cabloy-ai private chat domain', { concurrency: false }, () => {
  it('rejects missing Chat configuration as safe JSON before creating a run or saving the prompt', async () => {
    let conversationId: TableIdentity | undefined;
    try {
      await context(async () => {
        const model = `incomplete-chat-${randomUUID()}`;
        const config = deepExtend({}, app.ctx.config, {
          modules: { 'cabloy-ai': { aiModels: { [model]: { provider: 'default' } } } },
          onions: { aiScene: { 'cabloy-ai:default': { aiModel: model } } },
        });
        Object.defineProperty(app.ctx, 'config', { configurable: true, value: config });
        const conversation = await scope().service.conversation.create(userId, { ssrSiteId });
        conversationId = conversation.id;
        const input = command(conversation.id);
        const controller = app.bean._getBean(ControllerChat);
        await assert.rejects(
          () => controller.send({ id: userId - 1 } as Parameters<ControllerChat['send']>[0], input),
          isCode(404),
        );
        await controller.send({ id: userId } as Parameters<ControllerChat['send']>[0], input);
        assert.equal(app.ctx.response.status, 503);
        assert.equal(app.ctx.response.type, 'application/json');
        assert.deepEqual(app.ctx.response.body, {
          code: 'cabloy-ai:1002',
          message: 'The Chat model is missing a Model ID.',
        });
        assert.equal(await scope().service.run.status(userId, input), null);
        const saved = await scope().service.conversation.history(
          userId,
          ssrSiteId,
          conversation.id,
        );
        assert.deepEqual(saved.messages, []);
        assert.equal(saved.conversation.activeRunId, null);
      });
    } finally {
      await cleanup(conversationId);
    }
  });

  it('serializes duplicate keys before active admission and rejects changed payloads and other keys', async () => {
    let conversationId: TableIdentity | undefined;
    try {
      conversationId = await context(
        async () =>
          (
            await scope().service.conversation.create(userId, {
              ssrSiteId,
              title: 'Owned duplicate test',
            })
          ).id,
      );
      const input = command(conversationId);
      const results = await Promise.all(
        [0, 1].map(() =>
          context(async () => scope().service.run.prepare(userId, input, identity, limits)),
        ),
      );
      assert.equal(String(results[0]!.run.id), String(results[1]!.run.id));
      assert.deepEqual(results.map(result => result.replay).sort(), [false, true]);
      await context(async () => {
        assert.equal(
          Number(await scope().model.run.count({ where: { conversationId, userId } })),
          1,
        );
        assert.equal(
          Number(await scope().model.message.count({ where: { conversationId, userId } })),
          1,
        );
        await assert.rejects(
          () =>
            scope().service.run.prepare(userId, { ...input, text: 'Changed' }, identity, limits),
          isCode(409),
        );
        await assert.rejects(
          () => scope().service.run.prepare(userId, command(conversationId!), identity, limits),
          isCode(409),
        );
        await assert.rejects(
          () => scope().service.conversation.remove(userId, ssrSiteId, conversationId!),
          isCode(409),
        );
        const run = results[0]!.run;
        await scope().service.run.finalize(userId, ssrSiteId, run.id, conversationId!, {
          status: 'completed',
          text: 'Reply',
        });
        const replay = await scope().service.run.prepare(userId, input, identity, limits);
        assert.equal(replay.replay, true);
        assert.equal(replay.run.status, 'completed');
        const history = await scope().service.conversation.history(
          userId,
          ssrSiteId,
          conversationId!,
        );
        assert.deepEqual(
          history.messages.map(message => [message.role, message.text]),
          [
            ['user', 'Hello'],
            ['assistant', 'Reply'],
          ],
        );
        const usage = await scope().model.usage.get({ runId: run.id });
        assert.ok(usage);
        assert.equal(usage.inputTokens, null);
        assert.equal(usage.totalTokens, null);
        assert.equal(usage.cacheReadTokens, null);
        assert.equal(usage.cacheWriteTokens, null);
      });
    } finally {
      await cleanup(conversationId);
    }
  });

  it('admits only one competing distinct key, with no orphan user turn', async () => {
    let conversationId: TableIdentity | undefined;
    try {
      conversationId = await context(
        async () => (await scope().service.conversation.create(userId, { ssrSiteId })).id,
      );
      const outcomes = await Promise.allSettled(
        [0, 1].map(() =>
          context(async () =>
            scope().service.run.prepare(userId, command(conversationId!), identity, limits),
          ),
        ),
      );
      assert.equal(outcomes.filter(outcome => outcome.status === 'fulfilled').length, 1);
      const rejected = outcomes.find(outcome => outcome.status === 'rejected');
      assert.ok(rejected?.status === 'rejected');
      assert.equal(rejected.reason.code, 409);
      await context(async () => {
        assert.equal(
          Number(await scope().model.run.count({ where: { conversationId, userId } })),
          1,
        );
        assert.equal(
          Number(await scope().model.message.count({ where: { conversationId, userId } })),
          1,
        );
      });
    } finally {
      await cleanup(conversationId);
    }
  });

  it('preserves unanswered prompts in order while fencing late completion after expiry', async () => {
    let conversationId: TableIdentity | undefined;
    try {
      conversationId = await context(
        async () => (await scope().service.conversation.create(userId, { ssrSiteId })).id,
      );
      const firstInput = command(conversationId, randomUUID(), 'Original question');
      const first = await context(async () =>
        scope().service.run.prepare(userId, firstInput, identity, limits),
      );
      await context(async () => {
        await scope().model.run.update({ id: first.run.id, deadlineAt: Date.now() - 1 });
      });
      const secondInput = command(conversationId, randomUUID(), 'Please retry');
      const second = await context(async () =>
        scope().service.run.prepare(userId, secondInput, identity, limits),
      );
      await context(async () => {
        const late = await scope().service.run.finalize(
          userId,
          ssrSiteId,
          first.run.id,
          conversationId!,
          {
            status: 'completed',
            text: 'Must not persist',
          },
        );
        assert.equal(late.status, 'interrupted');
        const conversation = await scope().service.conversation.requireOwned(
          userId,
          ssrSiteId,
          conversationId!,
        );
        assert.equal(String(conversation.activeRunId), String(second.run.id));
        await scope().service.run.finalize(userId, ssrSiteId, second.run.id, conversationId!, {
          status: 'failed',
          errorCode: 'chat_failed',
        });
        const history = await scope().service.conversation.history(
          userId,
          ssrSiteId,
          conversationId!,
        );
        assert.deepEqual(
          history.messages.map(message => [message.role, message.text, String(message.runId)]),
          [
            ['user', firstInput.text, String(first.run.id)],
            ['user', secondInput.text, String(second.run.id)],
          ],
        );
        const status = await scope().service.run.status(userId, firstInput);
        assert.equal(status?.errorCode, 'chat_timeout');
        assert.equal(
          Number(await scope().model.usage.count({ where: { conversationId, userId } })),
          2,
        );
        await scope().service.conversation.remove(userId, ssrSiteId, conversationId!);
        assert.equal(await scope().model.conversation.getById(conversationId!), undefined);
      });
    } finally {
      await cleanup(conversationId);
    }
  });

  it('keeps ownership and instance scope on every read/admission/delete path', async () => {
    let conversationId: TableIdentity | undefined;
    try {
      conversationId = await context(
        async () => (await scope().service.conversation.create(userId, { ssrSiteId })).id,
      );
      await context(async () => {
        const otherUser = userId - 1;
        assert.deepEqual(await scope().service.conversation.list(otherUser, ssrSiteId), []);
        await assert.rejects(
          () => scope().service.conversation.history(otherUser, ssrSiteId, conversationId!),
          isCode(404),
        );
        await assert.rejects(
          () => scope().service.run.status(otherUser, command(conversationId!)),
          isCode(404),
        );
        await assert.rejects(
          () => scope().service.run.prepare(otherUser, command(conversationId!), identity, limits),
          isCode(404),
        );
        await assert.rejects(
          () => scope().service.conversation.remove(otherUser, ssrSiteId, conversationId!),
          isCode(404),
        );
      });
      await app.bean.executor.mockCtx(
        async () => {
          await assert.rejects(
            () => scope().service.conversation.history(userId, ssrSiteId, conversationId!),
            isCode(404),
          );
          await assert.rejects(
            () => scope().service.run.prepare(userId, command(conversationId!), identity, limits),
            isCode(404),
          );
          await assert.rejects(
            () => scope().service.conversation.remove(userId, ssrSiteId, conversationId!),
            isCode(404),
          );
        },
        { instanceName: 'shareTest' as any },
      );
    } finally {
      await cleanup(conversationId);
    }
  });

  it('replays the durable run before resolving unavailable deployment configuration', async t => {
    let conversationId: TableIdentity | undefined;
    try {
      conversationId = await context(
        async () => (await scope().service.conversation.create(userId, { ssrSiteId })).id,
      );
      const input = command(conversationId);
      await context(async () => {
        const bean = app.ctx.bean;
        const service = bean._newBean('cabloy-ai.service.run');
        const admitted = await service.prepare(userId, input, identity, limits);
        await service.finalize(userId, ssrSiteId, admitted.run.id, conversationId!, {
          status: 'completed',
          text: 'Reply',
        });
        // Route this service's bean lookups through the request container, not the app singletons.
        const localBean = t.mock.getter(service as any, 'bean', () => bean);
        const create = t.mock.method(bean.ai, 'create', async () => {
          throw new Error('deployment unavailable');
        });
        const replay = t.mock.method(
          service as any,
          'replay',
          async (run: { id: TableIdentity; status: string }) => {
            assert.equal(String(run.id), String(admitted.run.id));
            assert.equal(run.status, 'completed');
          },
        );
        try {
          await service.send(userId, input);
          assert.equal(replay.mock.callCount(), 1);
          assert.equal(create.mock.callCount(), 0);
          await assert.rejects(
            () => service.send(userId, { ...input, text: 'Changed' }),
            isCode(409),
          );
          await assert.rejects(
            () => service.send(userId, command(conversationId!)),
            /deployment unavailable/,
          );
          assert.equal(
            Number(await scope().model.run.count({ where: { conversationId, userId } })),
            1,
          );
        } finally {
          replay.mock.restore();
          create.mock.restore();
          localBean.mock.restore();
        }
      });
    } finally {
      await cleanup(conversationId);
    }
  });

  it('localizes chat errors while preserving their status codes', async () => {
    let conversationId: TableIdentity | undefined;
    try {
      conversationId = await context(
        async () => (await scope().service.conversation.create(userId, { ssrSiteId })).id,
      );
      const input = command(conversationId);
      await context(async () => scope().service.run.prepare(userId, input, identity, limits));
      for (const locale of ['en-us', 'zh-cn'] as const) {
        await app.bean.executor.mockCtx(
          async () => {
            const conversation = scope().service.conversation;
            const run = scope().service.run;
            const chinese = locale === 'zh-cn';
            await assert.rejects(
              () => conversation.create(userId, { ssrSiteId, title: 'x'.repeat(121) }),
              {
                code: 422,
                message: chinese ? '对话标题无效' : 'Invalid conversation title',
              },
            );
            await assert.rejects(
              () => conversation.requireOwned(userId - 1, ssrSiteId, conversationId!),
              {
                code: 404,
                message: chinese ? '对话不存在' : 'Conversation not found',
              },
            );
            await assert.rejects(() => conversation.remove(userId, ssrSiteId, conversationId!), {
              code: 409,
              message: chinese ? '对话中有正在进行的请求' : 'Conversation has an active run',
            });
            await assert.rejects(
              () => run.prepare(userId, { ...input, text: 'Changed' }, identity, limits),
              {
                code: 409,
                message: chinese
                  ? '请求标识已用于其他消息内容'
                  : 'Request key already used with different text',
              },
            );
            await assert.rejects(
              () => run.prepare(userId, { ...input, text: '' }, identity, limits),
              { code: 422, message: chinese ? '消息内容无效' : 'Invalid chat text' },
            );
            await assert.rejects(
              () => run.prepare(userId, { ...input, requestKey: '' }, identity, limits),
              { code: 422, message: chinese ? '请求标识无效' : 'Invalid request key' },
            );
          },
          { locale },
        );
      }
    } finally {
      await cleanup(conversationId);
    }
  });

  it('returns raw unnamed and generated titles independently of the request locale', async () => {
    let conversationId: TableIdentity | undefined;
    try {
      await app.bean.executor.mockCtx(
        async () => {
          const conversation = scope().service.conversation;
          const created = await conversation.create(userId, { ssrSiteId });
          conversationId = created.id;
          assert.equal(created.title, '');
          assert.equal((await conversation.requireOwned(userId, ssrSiteId, created.id)).title, '');
        },
        { locale: 'zh-cn' },
      );
      for (const locale of ['en-us', 'zh-cn'] as const) {
        await app.bean.executor.mockCtx(
          async () => {
            const conversation = scope().service.conversation;
            assert.equal(
              (await conversation.history(userId, ssrSiteId, conversationId!)).conversation.title,
              '',
            );
            assert.equal((await conversation.list(userId, ssrSiteId))[0]?.title, '');
          },
          { locale },
        );
      }
      await app.bean.executor.mockCtx(
        async () => {
          const conversation = scope().service.conversation;
          const input = command(conversationId!, randomUUID(), '订单系统设计');
          const { run } = await scope().service.run.prepare(userId, input, identity, limits);
          await scope().service.run.finalize(userId, ssrSiteId, run.id, conversationId!, {
            status: 'completed',
            text: 'Reply',
          });
          const bound = await app.bean.ai.create();
          await conversation.generateTitle(
            userId,
            ssrSiteId,
            conversationId!,
            run.id,
            input.text,
            bound,
          );
        },
        { locale: 'zh-cn' },
      );
      for (const locale of ['en-us', 'zh-cn'] as const) {
        await app.bean.executor.mockCtx(
          async () => {
            const conversation = scope().service.conversation;
            assert.equal(
              (await conversation.history(userId, ssrSiteId, conversationId!)).conversation.title,
              'AI test response: 订单系统设计',
            );
            await scope().model.conversation.update({ id: conversationId, title: '我的标题' });
            assert.equal((await conversation.list(userId, ssrSiteId))[0]?.title, '我的标题');
            await scope().model.conversation.update({
              id: conversationId,
              title: 'AI test response: 订单系统设计',
            });
          },
          { locale },
        );
      }
    } finally {
      await cleanup(conversationId);
    }
  });

  it('names only the first successful turn and does not regenerate on replay or later turns', async t => {
    let conversationId: TableIdentity | undefined;
    try {
      await context(async () => {
        const conversation = scope().service.conversation;
        const service = scope().service.run;
        conversationId = (await conversation.create(userId, { ssrSiteId })).id;
        const bound = await app.bean.ai.create();
        const generate = t.mock.method(bound, 'generateText');
        try {
          const failed = await service.prepare(userId, command(conversationId), identity, limits);
          await service.finalize(userId, ssrSiteId, failed.run.id, conversationId, {
            status: 'failed',
          });
          const input = command(conversationId, randomUUID(), 'Design an order system');
          const first = await service.prepare(userId, input, identity, limits);
          await service.finalize(userId, ssrSiteId, first.run.id, conversationId, {
            status: 'completed',
            text: 'Saved answer',
          });
          await conversation.generateTitle(
            userId,
            ssrSiteId,
            conversationId,
            first.run.id,
            input.text,
            bound,
          );
          assert.equal(generate.mock.callCount(), 1);
          const options = generate.mock.calls[0]!.arguments[0];
          assert.equal(options.prompt, input.text);
          assert.match(String(options.instructions), /Do not answer/);
          assert.equal(options.maxRetries, 0);
          assert.deepEqual(options.timeout, { stepMs: 20_000 });
          assert.equal(options.maxOutputTokens, 256);
          const title = 'AI test response: Design an order system';
          assert.equal(
            (await conversation.history(userId, ssrSiteId, conversationId)).conversation.title,
            title,
          );
          assert.equal((await conversation.list(userId, ssrSiteId))[0]?.title, title);
          assert.equal((await service.prepare(userId, input, identity, limits)).replay, true);
          await conversation.generateTitle(
            userId,
            ssrSiteId,
            conversationId,
            first.run.id,
            input.text,
            bound,
          );
          const nextInput = command(conversationId, randomUUID(), 'A different topic');
          const next = await service.prepare(userId, nextInput, identity, limits);
          await service.finalize(userId, ssrSiteId, next.run.id, conversationId, {
            status: 'completed',
            text: 'Another answer',
          });
          await conversation.generateTitle(
            userId,
            ssrSiteId,
            conversationId,
            next.run.id,
            nextInput.text,
            bound,
          );
          assert.equal(generate.mock.callCount(), 1);
          assert.equal(
            (await conversation.requireOwned(userId, ssrSiteId, conversationId)).title,
            title,
          );
        } finally {
          generate.mock.restore();
        }
      });
    } finally {
      await cleanup(conversationId);
    }
  });

  it('applies saved title settings to the bound Chat invocation without relaxing its limits', async t => {
    const inContext = <T>(fn: () => Promise<T>) =>
      app.bean.executor.mockCtx(fn, { instanceName: 'isolateTest' as never });
    const sceneName = 'cabloy-ai:generateTitle';
    const conversationIds: TableIdentity[] = [];
    let sceneId: TableIdentity | undefined;
    try {
      await inContext(async () => {
        const { conversation, configuration, run: service } = scope().service;
        const bound = await app.bean.ai.create();
        assert.equal(await scope().model.aiScene.get({ name: sceneName }), undefined);
        await assert.rejects(() => configuration.saveScene(sceneName, { aiModel: 'default' }));
        await assert.rejects(() => configuration.saveScene(sceneName, { limits: { maxSteps: 1 } }));
        await assert.rejects(() => app.bean.ai.create(sceneName), /AI_SCENE_MODEL_REQUIRED/);

        const generateText = bound.generateText.bind(bound);
        const calls: unknown[] = [];
        const generate = t.mock.method(bound, 'generateText', options =>
          generateText({
            ...options,
            onStart: ({ modelId, maxOutputTokens, temperature, maxRetries, timeout }) => {
              calls.push({ modelId, maxOutputTokens, temperature, maxRetries, timeout });
            },
          }),
        );
        try {
          const titleLimits = [
            { maxOutputTokens: 128, stepTimeoutMs: 30_000 },
            {
              maxOutputTokens: bound.limits.maxOutputTokens + 1,
              stepTimeoutMs: bound.limits.stepTimeoutMs + 1,
            },
          ];
          for (const titleLimit of titleLimits) {
            sceneId = (
              await configuration.saveScene(sceneName, {
                generation: { temperature: 0 },
                limits: titleLimit,
              })
            ).id;
            const conversationId = (await conversation.create(userId, { ssrSiteId })).id;
            conversationIds.push(conversationId);
            const input = command(conversationId, randomUUID(), 'Configure naming');
            const { run } = await service.prepare(userId, input, identity, limits);
            await service.finalize(userId, ssrSiteId, run.id, conversationId, {
              status: 'completed',
              text: 'Saved answer',
            });
            await conversation.generateTitle(
              userId,
              ssrSiteId,
              conversationId,
              run.id,
              input.text,
              bound,
            );
            assert.equal(
              (await conversation.requireOwned(userId, ssrSiteId, conversationId)).title,
              `AI test response: ${input.text}`,
            );
          }
          assert.equal(generate.mock.callCount(), 2);
          assert.deepEqual(
            calls,
            [
              { maxOutputTokens: 128, stepMs: 30_000 },
              { maxOutputTokens: bound.limits.maxOutputTokens, stepMs: bound.limits.stepTimeoutMs },
            ].map(({ maxOutputTokens, stepMs }) => ({
              modelId: bound.identity.modelId,
              maxOutputTokens,
              temperature: 0,
              maxRetries: 0,
              timeout: { stepMs },
            })),
          );
        } finally {
          generate.mock.restore();
        }
      });
    } finally {
      try {
        for (const conversationId of conversationIds.toReversed()) {
          await cleanup(conversationId, inContext);
        }
      } finally {
        if (sceneId != null) await inContext(() => scope().model.aiScene.delete({ id: sceneId }));
      }
    }
  });

  it('preserves custom titles, including a title changed while generation is in flight', async t => {
    let conversationId: TableIdentity | undefined;
    try {
      await context(async () => {
        const conversation = scope().service.conversation;
        const service = scope().service.run;
        conversationId = (await conversation.create(userId, { ssrSiteId, title: 'My title' })).id;
        const input = command(conversationId);
        const { run } = await service.prepare(userId, input, identity, limits);
        await service.finalize(userId, ssrSiteId, run.id, conversationId, {
          status: 'completed',
          text: 'Reply',
        });
        const bound = await app.bean.ai.create();
        const generate = t.mock.method(bound, 'generateText', async () => {
          await scope().model.conversation.update({ id: conversationId, title: 'Edited title' });
          return { text: 'Generated title' } as any;
        });
        try {
          await conversation.generateTitle(
            userId,
            ssrSiteId,
            conversationId,
            run.id,
            input.text,
            bound,
          );
          assert.equal(generate.mock.callCount(), 0);
          assert.equal(
            (await conversation.requireOwned(userId, ssrSiteId, conversationId)).title,
            'My title',
          );
          await scope().model.conversation.update({
            id: conversationId,
            title: '',
          });
          await conversation.generateTitle(
            userId,
            ssrSiteId,
            conversationId,
            run.id,
            input.text,
            bound,
          );
          assert.equal(generate.mock.callCount(), 1);
          assert.equal(
            (await conversation.requireOwned(userId, ssrSiteId, conversationId)).title,
            'Edited title',
          );
        } finally {
          generate.mock.restore();
        }
      });
    } finally {
      await cleanup(conversationId);
    }
  });

  it('keeps completed answers when title generation fails or is empty and skips later turns', async t => {
    let conversationId: TableIdentity | undefined;
    try {
      await context(async () => {
        const conversation = scope().service.conversation;
        const service = scope().service.run;
        conversationId = (await conversation.create(userId, { ssrSiteId })).id;
        const input = command(conversationId);
        const { run } = await service.prepare(userId, input, identity, limits);
        await service.finalize(userId, ssrSiteId, run.id, conversationId, {
          status: 'completed',
          text: 'Reply',
        });
        const bound = await app.bean.ai.create();
        const generate = t.mock.method(bound, 'generateText', async () => {
          throw new Error('Title provider failed');
        });
        try {
          await conversation.generateTitle(
            userId,
            ssrSiteId,
            conversationId,
            run.id,
            input.text,
            bound,
          );
          generate.mock.mockImplementation(async () => ({ text: ' \n ' }) as any);
          await conversation.generateTitle(
            userId,
            ssrSiteId,
            conversationId,
            run.id,
            input.text,
            bound,
          );
          const history = await conversation.history(userId, ssrSiteId, conversationId);
          assert.equal(history.conversation.title, '');
          assert.equal(
            (await conversation.requireOwned(userId, ssrSiteId, conversationId)).title,
            '',
          );
          assert.deepEqual(
            history.messages.map(message => message.text),
            ['Hello', 'Reply'],
          );
          assert.equal((await service.status(userId, input))?.status, 'completed');
          const next = await service.prepare(userId, command(conversationId), identity, limits);
          await service.finalize(userId, ssrSiteId, next.run.id, conversationId, {
            status: 'completed',
            text: 'Next reply',
          });
          await conversation.generateTitle(
            userId,
            ssrSiteId,
            conversationId,
            next.run.id,
            'Hello',
            bound,
          );
          assert.equal(generate.mock.callCount(), 2);
          generate.mock.mockImplementation(
            async () => ({ text: `“  Order\n${'design '.repeat(30)} ”` }) as any,
          );
          await conversation.generateTitle(
            userId,
            ssrSiteId,
            conversationId,
            run.id,
            input.text,
            bound,
          );
          const title = (await conversation.requireOwned(userId, ssrSiteId, conversationId)).title;
          assert.equal(title.length, 120);
          assert.match(title, /^Order design/);
          assert.doesNotMatch(title, /[\n“”]/);
        } finally {
          generate.mock.restore();
        }
      });
    } finally {
      await cleanup(conversationId);
    }
  });

  it('rolls back admission if its user message cannot persist', async t => {
    let conversationId: TableIdentity | undefined;
    try {
      conversationId = await context(
        async () => (await scope().service.conversation.create(userId, { ssrSiteId })).id,
      );
      await context(async () => {
        const bean = app.ctx.bean;
        const service = bean._newBean('cabloy-ai.service.run');
        const localScope = bean.scope('cabloy-ai');
        const message = bean._newBean('cabloy-ai.model.message');
        // Fault only the model used by this admission, never concurrent stream finalization.
        Object.defineProperty(localScope.model, 'message', { value: message });
        const serviceScope = t.mock.getter(service, 'scope', () => localScope);
        const insert = t.mock.method(message, 'insert', async () => {
          throw new Error('owned persistence fault');
        });
        try {
          await assert.rejects(
            () => service.prepare(userId, command(conversationId!), identity, limits),
            /owned persistence fault/,
          );
        } finally {
          insert.mock.restore();
          serviceScope.mock.restore();
        }
        assert.equal(
          Number(await scope().model.run.count({ where: { conversationId, userId } })),
          0,
        );
        assert.equal(
          (await scope().service.conversation.requireOwned(userId, ssrSiteId, conversationId!))
            .activeRunId,
          null,
        );
      });
    } finally {
      await cleanup(conversationId);
    }
  });
});
