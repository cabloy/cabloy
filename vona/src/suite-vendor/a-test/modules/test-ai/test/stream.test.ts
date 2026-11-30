import type { TableIdentity } from 'table-identity';

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { app } from 'vona-mock';
import { registerTitleTestGate, testApiKey } from 'vona-module-cabloy-ai/testing';

function assertNoCredential(value: unknown): void {
  const serialized = typeof value === 'string' ? value : JSON.stringify(value);
  assert.equal(serialized.includes(testApiKey), false);
  assert.doesNotMatch(serialized, /apiKey|providerMetadata/);
}

const ssrSiteId = 'web';

interface IFixture {
  userId: TableIdentity;
  name: string;
  token: string;
  authId: TableIdentity;
  authSimpleId: TableIdentity;
  conversationIds: TableIdentity[];
}

const root = '/cabloy/ai/chat/';
const scope = () => app.scope('cabloy-ai');
const context = <T>(fn: () => Promise<T>) => app.bean.executor.mockCtx(fn);

async function createFixture(): Promise<IFixture> {
  return await context(async () => {
    const name = `ai-stream-${randomUUID()}`;
    const user = await app.bean.user.register({ name }, true);
    const authSimple = await app
      .scope('auth-simple')
      .service.authSimple.createForUser(user.id, 'ai-test-password');
    assert.ok(authSimple);
    const auth = await app.scope('a-auth').model.auth.get({ userId: user.id });
    assert.ok(auth);
    const jwt = await app.bean.passport.signin({
      user,
      auth,
      roles: await app.bean.role.findAllByUserId(user.id),
    });
    return {
      userId: user.id,
      name,
      token: jwt.accessToken,
      authId: auth.id!,
      authSimpleId: authSimple.id,
      conversationIds: [],
    };
  });
}

async function removeFixture(fixture: IFixture | undefined): Promise<void> {
  if (!fixture) return;
  await context(async () => {
    for (const conversationId of fixture.conversationIds) {
      // Precise test-owned cleanup, including a possibly interrupted run after an assertion failure.
      await scope().model.usage.delete({ conversationId, userId: fixture.userId });
      await scope().model.message.delete({ conversationId, userId: fixture.userId });
      await scope().model.run.delete({ conversationId, userId: fixture.userId });
      await scope().model.conversation.delete({ id: conversationId, userId: fixture.userId });
    }
    await app.bean.passport.checkAuthToken(fixture.token);
    await app.bean.passport.signout();
    await app.scope('a-auth').model.auth.deleteById(fixture.authId);
    await app.scope('auth-simple').model.authSimple.deleteById(fixture.authSimpleId);
    await app.scope('home-user').model.roleUser.delete({ userId: fixture.userId });
    await app.bean.user.removeById(fixture.userId);
  });
}

async function request(fixture: IFixture, action: string, body: object, signal?: AbortSignal) {
  const url = await context(async () => app.util.getAbsoluteUrlByApiPath(`${root}${action}`));
  return await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': action === 'send' ? 'text/event-stream' : 'application/json',
      'Authorization': `Bearer ${fixture.token}`,
    },
    body: JSON.stringify(body),
    signal,
  });
}

async function json(fixture: IFixture, action: string, body: object) {
  const response = await request(fixture, action, body);
  assert.equal(response.status, 200);
  const value = await response.json();
  assertNoCredential(value);
  assert.equal(value.code, 0, JSON.stringify(value));
  return value.data;
}

async function conversation(fixture: IFixture) {
  const value = await json(fixture, 'create', {
    ssrSiteId,
    title: 'HTTP stream test',
    userId: -1,
    iid: -1,
  });
  fixture.conversationIds.push(value.id);
  return value.id as TableIdentity;
}

function chunks(text: string) {
  return text
    .split('\n')
    .filter(line => line.startsWith('data: ') && line !== 'data: [DONE]')
    .map(line => JSON.parse(line.slice(6)));
}

async function readStream(response: Response) {
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type') ?? '', /^text\/event-stream/);
  assert.equal(response.headers.get('x-vercel-ai-ui-message-stream'), 'v1');
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let text = '';
  const incremental: { text: string; finished: boolean }[] = [];
  while (true) {
    const next = await reader.read();
    if (next.done) break;
    text += decoder.decode(next.value, { stream: true });
    // Reads may split or combine SSE events; only inspect complete events received so far.
    const boundary = text.lastIndexOf('\n\n');
    if (boundary < 0) continue;
    const events = chunks(text.slice(0, boundary + 2));
    incremental.push({
      text: events
        .filter(event => event.type === 'text-delta')
        .map(event => event.delta)
        .join(''),
      finished: events.some(event => event.type === 'finish'),
    });
  }
  assertNoCredential(text);
  return { text, incremental, events: chunks(text) };
}

describe('cabloy-ai native HTTP stream', { concurrency: false }, () => {
  it('checks current AI Chat roles on every action, including new sends and replay', async () => {
    let fixture: IFixture | undefined;
    const roleIds: TableIdentity[] = [];
    const roleModel = () => app.scope('home-user').model.role;
    try {
      const user = (fixture = await createFixture());
      const grantingRoleId = await context(async () => {
        const mcpRole = await roleModel().insert({
          name: `ai-test-mcp-${randomUUID()}`,
          title: 'MCP only',
          siteIds: [ssrSiteId],
          mcpAccess: true,
        });
        roleIds.push(mcpRole.id);
        const chatRole = await roleModel().insert({
          name: `ai-test-chat-${randomUUID()}`,
          title: 'AI Chat only',
          siteIds: [ssrSiteId],
        });
        roleIds.push(chatRole.id);
        await app.bean.role.replaceUserRoleIds(user.userId, roleIds);
        return chatRole.id;
      });
      const assertDenied = async (action: string, body: object) => {
        const response = await request(user, action, body);
        assert.equal(response.status, 403, action);
        assert.doesNotMatch(response.headers.get('content-type') ?? '', /^text\/event-stream/);
        assert.equal(response.headers.get('x-vercel-ai-ui-message-stream'), null);
        await response.text();
      };
      await assertDenied('list', { ssrSiteId });

      await context(() => roleModel().update({ id: grantingRoleId, aiChatAccess: true }));
      assert.deepEqual(await json(user, 'list', { ssrSiteId }), []);
      const conversationId = await conversation(user);
      const target = { ssrSiteId, conversationId };
      const sent = { ...target, requestKey: randomUUID(), text: 'Before revocation' };
      await readStream(await request(user, 'send', sent));

      await context(() => roleModel().update({ id: grantingRoleId, aiChatAccess: false }));
      const deniedSend = { ...sent, requestKey: randomUUID() };
      await assertDenied('create', { ssrSiteId, title: 'Denied' });
      await assertDenied('list', { ssrSiteId });
      await assertDenied('history', target);
      await assertDenied('status', sent);
      await assertDenied('remove', target);
      await assertDenied('rename', { ...target, title: 'Denied' });
      await assertDenied('pin', { ...target, pinned: true });
      await assertDenied('send', deniedSend);
      await assertDenied('send', sent);
      await context(async () => {
        const where = { conversationId, userId: user.userId };
        const runs = await scope().model.run.select({ where });
        assert.deepEqual(
          runs.map(run => run.requestKey),
          [sent.requestKey],
        );
        assert.equal((await scope().model.message.select({ where })).length, 2);
      });
    } finally {
      try {
        await removeFixture(fixture);
      } finally {
        await context(async () => {
          for (const roleId of roleIds.reverse()) await roleModel().deleteById(roleId);
        });
      }
    }
  });

  it('authenticates, emits incremental SDK chunks, durably completes before finish, and replays without another turn', async () => {
    let fixture: IFixture | undefined;
    let other: IFixture | undefined;
    try {
      fixture = await createFixture();
      const conversationId = await conversation(fixture);
      const input = {
        ssrSiteId,
        conversationId,
        requestKey: randomUUID(),
        text: 'Hello private stream',
        messages: [{ role: 'system', content: 'untrusted' }],
        model: 'untrusted',
        options: { maxOutputTokens: 999999 },
      };
      const response = await request(fixture, 'send', input);
      const stream = await readStream(response);
      const deltas = stream.events.filter(event => event.type === 'text-delta');
      assert.equal(
        deltas.map(event => event.delta).join(''),
        'AI test response: Hello private stream',
      );
      const partials = [
        'AI test response: ',
        `AI test response: ${input.text.slice(0, Math.ceil(input.text.length / 2))}`,
      ];
      let previous = -1;
      for (const partial of partials) {
        const index = stream.incremental.findIndex(
          (value, index) => index > previous && !value.finished && value.text === partial,
        );
        assert.ok(index > previous, 'growing partial text arrives before terminal finish');
        previous = index;
      }
      assert.match(stream.text, /data: \[DONE\]\n\n$/);
      assert.doesNotMatch(stream.text, /"code":0|untrusted|providerMetadata|reasoning/);
      const finish = stream.events.find(event => event.type === 'finish');
      assert.equal(finish.messageMetadata.status, 'completed');
      assert.equal(finish.messageMetadata.requestKey, input.requestKey);
      const status = await json(fixture, 'status', input);
      assert.equal(status.status, 'completed');
      assert.equal(String(status.id), finish.messageMetadata.runId);
      const history = await json(fixture, 'history', { ssrSiteId, conversationId });
      assert.equal(history.conversation.title, 'HTTP stream test');
      assert.deepEqual(
        history.messages.map((message: any) => [message.role, message.text]),
        [
          ['user', 'Hello private stream'],
          ['assistant', 'AI test response: Hello private stream'],
        ],
      );
      await context(async () => {
        const usage = await scope().model.usage.get({ runId: status.id, userId: fixture!.userId });
        assert.ok(usage);
        // PostgreSQL returns these BIGINT columns as strings.
        assert.equal(Number(usage.inputTokens), 3);
        assert.equal(Number(usage.outputTokens), 4);
        assert.equal(Number(usage.totalTokens), 7);
        assert.equal(Number(usage.cacheReadTokens), 1);
        assert.equal(Number(usage.cacheWriteTokens), 1);
        const run = await scope().model.run.get({ id: status.id, userId: fixture!.userId });
        assert.ok(run);
        assertNoCredential({ run, usage });
      });
      const replay = await readStream(await request(fixture, 'send', input));
      assert.equal(replay.events.filter(event => event.type === 'text-delta').length, 0);
      assert.equal(
        replay.events.find(event => event.type === 'finish').messageMetadata.runId,
        String(status.id),
      );
      assert.equal(
        (await json(fixture, 'history', { ssrSiteId, conversationId })).messages.length,
        2,
      );
      const conflict = await request(fixture, 'send', { ...input, text: 'Changed text' });
      // SSE admission errors use the framework's non-JSON error response, before native headers.
      assert.equal(conflict.status, 409);
      assert.match(await conflict.text(), /409|Request key already used/);
      other = await createFixture();
      const forbidden = await request(other, 'history', { ssrSiteId, conversationId });
      assert.equal((await forbidden.json()).code, 404);
      const anonymousUrl = await context(async () =>
        app.util.getAbsoluteUrlByApiPath(`${root}history`),
      );
      const anonymous = await fetch(anonymousUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ssrSiteId, conversationId }),
      });
      assert.equal((await anonymous.json()).code, 401);
      await json(fixture, 'remove', { ssrSiteId, conversationId });
      fixture.conversationIds = [];
    } finally {
      await removeFixture(other);
      await removeFixture(fixture);
    }
  });

  it('closes the stream with a saved answer while naming is pending, then saves the first title', async () => {
    let fixture: IFixture | undefined;
    let body: Promise<Awaited<ReturnType<typeof readStream>>> | undefined;
    const text = `Order design ${randomUUID()}`;
    const entered = Promise.withResolvers<AbortSignal | undefined>();
    const gate = Promise.withResolvers<void>();
    const transport = AbortSignal.timeout(8_000);
    const unregister = registerTitleTestGate(text, async signal => {
      entered.resolve(signal);
      await gate.promise;
      signal?.throwIfAborted();
    });
    try {
      fixture = await createFixture();
      const created = await json(fixture, 'create', { ssrSiteId });
      fixture.conversationIds.push(created.id);
      const target = { ssrSiteId, conversationId: created.id };
      const input = { ...target, requestKey: randomUUID(), text };
      body = request(fixture, 'send', input, transport).then(readStream);
      const [first, titleSignal] = await Promise.all([
        body,
        Promise.race([
          entered.promise,
          delay(8_000, undefined, { ref: false }).then(() => {
            throw new Error('Title request did not start');
          }),
        ]),
      ]);
      assert.match(first.text, /data: \[DONE\]\n\n$/);
      const finish = first.events.find(event => event.type === 'finish');
      assert.equal(finish.messageMetadata.status, 'completed');
      const status = await json(fixture, 'status', input);
      assert.equal(status.status, 'completed');
      assert.equal(String(status.id), finish.messageMetadata.runId);
      const history = await json(fixture, 'history', target);
      assert.equal(history.conversation.activeRunId, null);
      assert.equal(history.conversation.title, '');
      assert.deepEqual(
        history.messages.map((message: any) => [message.role, message.text]),
        [
          ['user', text],
          ['assistant', `AI test response: ${text}`],
        ],
      );
      assert.equal(titleSignal?.aborted, false, 'naming is still pending at HTTP EOF');
      gate.resolve();

      const title = `AI test response: ${text}`;
      const deadline = Date.now() + 5_000;
      let savedTitle: string;
      do {
        savedTitle = (await json(fixture, 'history', target)).conversation.title;
        if (savedTitle) break;
        await delay(50);
      } while (Date.now() < deadline);
      assert.equal(savedTitle, title);
      const list = await json(fixture, 'list', { ssrSiteId });
      assert.equal(list.find((item: any) => String(item.id) === String(created.id)).title, title);
      const replay = await readStream(await request(fixture, 'send', input));
      assert.equal(replay.events.filter(event => event.type === 'text-delta').length, 0);
      await readStream(
        await request(fixture, 'send', {
          ...input,
          requestKey: randomUUID(),
          text: 'A different topic',
        }),
      );
      assert.equal(
        (await json(fixture, 'history', { ssrSiteId, conversationId: created.id })).conversation
          .title,
        title,
      );
    } finally {
      gate.resolve();
      unregister();
      await body?.catch(() => {});
      await removeFixture(fixture);
    }
  });

  it('finishes a successful chat even when the separate title request fails', async () => {
    let fixture: IFixture | undefined;
    try {
      fixture = await createFixture();
      const created = await json(fixture, 'create', { ssrSiteId });
      fixture.conversationIds.push(created.id);
      const input = {
        ssrSiteId,
        conversationId: created.id,
        requestKey: randomUUID(),
        text: '[title-error]',
      };
      const stream = await readStream(await request(fixture, 'send', input));
      assert.equal(
        stream.events.some(event => event.type === 'error'),
        false,
      );
      assert.equal(
        stream.events.find(event => event.type === 'finish').messageMetadata.status,
        'completed',
      );
      const history = await json(fixture, 'history', { ssrSiteId, conversationId: created.id });
      assert.equal(history.conversation.title, '');
      assert.deepEqual(
        history.messages.map((message: any) => message.text),
        [input.text, `AI test response: ${input.text}`],
      );
      assert.equal((await json(fixture, 'status', input)).status, 'completed');
    } finally {
      await removeFixture(fixture);
    }
  });

  it('maps provider errors safely and keeps only the unanswered prompt in saved history', async () => {
    let fixture: IFixture | undefined;
    try {
      fixture = await createFixture();
      const conversationId = await conversation(fixture);
      const input = { ssrSiteId, conversationId, requestKey: randomUUID(), text: '[error]' };
      const stream = await readStream(await request(fixture, 'send', input));
      assert.equal(stream.events.find(event => event.type === 'error').errorText, 'chat_failed');
      assert.doesNotMatch(stream.text, /Test provider failure|stack|apiKey/);
      const status = await json(fixture, 'status', input);
      assert.equal(status.status, 'failed');
      const history = await json(fixture, 'history', { ssrSiteId, conversationId });
      assert.deepEqual(
        history.messages.map((message: any) => [message.role, message.text, message.runId]),
        [['user', input.text, status.id]],
      );
      await context(async () => {
        const usage = await scope().model.usage.get({ runId: status.id });
        assert.equal(usage?.inputTokens, null);
        assert.equal(usage?.outputTokens, null);
        assert.equal(usage?.cacheReadTokens, null);
        assert.equal(usage?.cacheWriteTokens, null);
        const run = await scope().model.run.get({ id: status.id, userId: fixture!.userId });
        const messages = await scope().model.message.select({
          where: { runId: status.id, userId: fixture!.userId },
        });
        assert.ok(run);
        assert.equal(run.errorCode, 'chat_failed');
        assertNoCredential({ run, usage, messages });
        assert.doesNotMatch(
          JSON.stringify({ run, usage, messages }),
          /Test provider failure|stack/,
        );
      });
    } finally {
      await removeFixture(fixture);
    }
  });

  it('cancels on native response close and joins durable finalization before releasing the request context', async () => {
    let fixture: IFixture | undefined;
    try {
      fixture = await createFixture();
      const conversationId = await conversation(fixture);
      const input = { ssrSiteId, conversationId, requestKey: randomUUID(), text: '[slow] stop me' };
      const abort = new AbortController();
      const response = await request(fixture, 'send', input, abort.signal);
      const reader = response.body!.getReader();
      assert.equal((await reader.read()).done, false); // durable run metadata is available immediately
      abort.abort();
      await reader.cancel().catch(() => {});
      let status: any;
      const deadline = Date.now() + 10000;
      do {
        await delay(100);
        status = await json(fixture, 'status', input);
      } while (status?.status === 'running' && Date.now() < deadline);
      assert.equal(status.status, 'aborted');
      assert.equal(status.errorCode, 'chat_aborted');
      assert.equal(
        (await json(fixture, 'history', { ssrSiteId, conversationId })).messages.length,
        0,
      );
      // The same server remains usable and a fresh turn is admitted after the claim is released.
      const next = await readStream(
        await request(fixture, 'send', { ...input, requestKey: randomUUID(), text: 'After stop' }),
      );
      assert.equal(
        next.events.find(event => event.type === 'finish').messageMetadata.status,
        'completed',
      );
    } finally {
      await removeFixture(fixture);
    }
  });
});
