import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ChatSendCommand, ChatStreamMessage } from '../src/lib/aiStreamAdapter.ts';

import { createAiStreamAdapter } from '../src/lib/aiStreamAdapter.ts';

describe('AI stream request credentials', { concurrency: false }, () => {
  for (const withCredentials of [undefined, false, true]) {
    it(`uses prepared withCredentials=${withCredentials} without losing Bearer authentication`, async t => {
      const command = {
        ssrSiteId: 'web',
        conversationId: 1,
        requestKey: 'request-1',
        text: 'Hello',
      };
      const fetch = t.mock.method(globalThis, 'fetch', async (_input, init) => {
        assert.equal(String(_input), 'https://api.example.test/api/cabloy/ai/chat/send');
        assert.equal(init?.credentials, withCredentials ? 'include' : 'same-origin');
        const headers = new Headers(init?.headers);
        assert.equal(headers.get('authorization'), 'Bearer fixture-token');
        assert.equal(headers.get('content-type'), 'application/json');
        assert.deepEqual(JSON.parse(String(init?.body)), command);
        assert.ok(init?.signal);
        const events = [
          { type: 'start', messageId: 'message-1' },
          { type: 'text-start', id: 'text-1' },
          { type: 'text-delta', id: 'text-1', delta: 'Reply' },
          { type: 'text-end', id: 'text-1' },
          { type: 'finish', finishReason: 'stop' },
        ];
        return new Response(
          `${events.map(event => `data: ${JSON.stringify(event)}\n\n`).join('')}data: [DONE]\n\n`,
          {
            headers: { 'content-type': 'text/event-stream', 'x-vercel-ai-ui-message-stream': 'v1' },
          },
        );
      });
      try {
        const adapter = createAiStreamAdapter(async () => ({
          baseURL: 'https://api.example.test/',
          url: '/api/cabloy/ai/chat/send',
          headers: { Authorization: 'Bearer fixture-token' },
          withCredentials,
        }));
        let text = '';
        for await (const message of adapter.send(command, new AbortController().signal)) {
          text = message.parts
            .filter(part => part.type === 'text')
            .map(part => part.text)
            .join('');
        }
        assert.equal(text, 'Reply');
        assert.equal(fetch.mock.callCount(), 1);
      } finally {
        fetch.mock.restore();
      }
    });
  }

  it('sends only the opaque draft ID, never attachment metadata or file bytes', async t => {
    const command: ChatSendCommand = {
      ssrSiteId: 'web',
      conversationId: 1,
      requestKey: 'request-with-image',
      text: 'Upload the attached image',
      imageDraftId: '3a44dc90-c405-4f88-8423-a17d98aac10e',
    };
    const attachment = new File(['not sent'], 'private.png', { type: 'image/png' });
    const fetch = t.mock.method(globalThis, 'fetch', async (_input, init) => {
      assert.deepEqual(JSON.parse(String(init?.body)), command);
      return new Response('data: {"type":"finish"}\n\ndata: [DONE]\n\n', {
        headers: { 'content-type': 'text/event-stream' },
      });
    });
    try {
      const withLocalFields = {
        ...command,
        attachment,
        filename: attachment.name,
        digest: 'not sent',
        imageScene: 'not selected by the browser',
      };
      const adapter = createAiStreamAdapter(async () => ({ url: 'https://api.example.test/send' }));
      for await (const _message of adapter.send(withLocalFields, new AbortController().signal)) {
        // Drain the stream to check the normal request path.
      }
      assert.equal(fetch.mock.callCount(), 1);
    } finally {
      fetch.mock.restore();
    }
  });

  it('merges safe per-call progress without native tool events, reasoning or replay carryover', async t => {
    const command: ChatSendCommand = {
      ssrSiteId: 'admin',
      conversationId: 1,
      requestKey: 'tool-test',
      text: 'Prepare an update',
    };
    const progress = (id: string, data: object) => ({ type: 'data-agent-progress', id, data });
    const contract = 'cabloy_tool_contract';
    const create = 'fixture_record_update';
    const lookupRunning = progress('tool-1', { tool: contract, status: 'running' });
    const lookupDone = progress('tool-1', { tool: contract, status: 'completed' });
    const secondLookup = progress('tool-2', { tool: contract, status: 'failed' });
    const label = '更新记录';
    const proposalRunning = progress('tool-3', { tool: create, status: 'running', label });
    const proposalWaiting = progress('tool-3', { tool: create, status: 'waiting', label });
    const legacyDone = progress('tool-6', { tool: create, status: 'completed' });
    const metadata = {
      runId: 'run-1',
      conversationId: String(command.conversationId),
      requestKey: command.requestKey,
      status: 'awaiting_confirmation',
      errorCode: null,
    };
    const start = { type: 'start', messageId: metadata.runId, messageMetadata: metadata };
    const finish = {
      type: 'finish',
      messageMetadata: { ...metadata, raw: 'not an allowed metadata field' },
    };
    let requests = 0;
    const fetch = t.mock.method(globalThis, 'fetch', async (_input, init) => {
      assert.deepEqual(JSON.parse(String(init?.body)), command);
      const events =
        ++requests === 1
          ? [
              start,
              lookupRunning,
              progress('tool-1', { tool: create, status: 'failed' }),
              progress('tool-1', { tool: contract, status: 'failed', args: 'not projected' }),
              { ...progress('tool-1', { tool: contract, status: 'failed' }), transient: true },
              lookupDone,
              progress('tool-1', { tool: contract, status: 'waiting' }),
              secondLookup,
              proposalRunning,
              progress('tool-3', { tool: create, status: 'waiting', label: 'Other label' }),
              progress('tool-3', { tool: create, status: 'running' }),
              progress('provider-id', { tool: create, status: 'running' }),
              progress('tool-4', { tool: '<unsafe>', status: 'running' }),
              progress('tool-5', { tool: create, status: 'anything' }),
              progress('tool-6', { tool: create, status: 'running', label: 'a\nb' }),
              progress('tool-6', { tool: create, status: 'completed', label: 'a'.repeat(257) }),
              { type: 'data-tool-output', id: 'other', data: { tool: 'unknown' } },
              {
                type: 'tool-input-available',
                toolCallId: 'raw',
                toolName: create,
                input: { secret: true },
              },
              { type: 'tool-output-available', toolCallId: 'raw', output: { secret: true } },
              { type: 'reasoning-start', id: 'raw' },
              { type: 'reasoning-delta', id: 'raw', delta: 'not a reply' },
              { type: 'reasoning-end', id: 'raw' },
              finish,
            ]
          : [start, finish];
      return new Response(
        `${events.map(event => `data: ${JSON.stringify(event)}\n\n`).join('')}data: [DONE]\n\n`,
        { headers: { 'content-type': 'text/event-stream' } },
      );
    });
    try {
      const adapter = createAiStreamAdapter(async () => ({ url: 'https://api.example.test/send' }));
      const read = async (body: ChatSendCommand) => {
        const snapshots: ChatStreamMessage[] = [];
        for await (const message of adapter.send(body, new AbortController().signal)) {
          snapshots.push(message);
        }
        const final = snapshots.at(-1);
        assert.ok(final);
        assert.deepEqual(final.metadata, metadata);
        return { final: final.parts, snapshots };
      };
      const live = await read(command);
      assert.ok(
        live.snapshots.some(message =>
          message.parts.some(
            part =>
              part.type === 'data-agent-progress' &&
              part.id === 'tool-1' &&
              part.data.status === 'running',
          ),
        ),
      );
      assert.ok(
        live.snapshots.some(message =>
          message.parts.some(
            part =>
              part.type === 'data-agent-progress' &&
              part.id === 'tool-3' &&
              part.data.status === 'running' &&
              part.data.label === label,
          ),
        ),
      );
      assert.deepEqual(live.final, [lookupDone, secondLookup, proposalWaiting, legacyDone]);
      // Replay has no progress, even if a stale caller still passes the removed mode.
      const staleCommand = { ...command, mode: 'agent' };
      assert.deepEqual((await read(staleCommand)).final, []);
      assert.equal(requests, 2);
    } finally {
      fetch.mock.restore();
    }
  });

  it('resets provisional text before admitting projected tool progress', async t => {
    const command: ChatSendCommand = {
      ssrSiteId: 'admin',
      conversationId: 1,
      requestKey: 'reset-test',
      text: 'Use a tool',
    };
    const fetch = t.mock.method(globalThis, 'fetch', async () => {
      const events = [
        {
          type: 'start',
          messageId: 'message-1',
          messageMetadata: {
            runId: 'run-1',
            conversationId: '1',
            requestKey: command.requestKey,
            status: 'completed',
            errorCode: null,
          },
        },
        { type: 'text-start', id: 'draft-1' },
        { type: 'text-delta', id: 'draft-1', delta: 'Checking local tools…' },
        { type: 'text-end', id: 'draft-1' },
        { type: 'reset-step' },
        {
          type: 'data-agent-progress',
          id: 'tool-1',
          data: { tool: 'fixture_record_lookup', status: 'running' },
        },
        { type: 'text-start', id: 'answer-1' },
        { type: 'text-delta', id: 'answer-1', delta: 'The answer.' },
        { type: 'text-end', id: 'answer-1' },
        { type: 'finish', finishReason: 'stop' },
      ];
      return new Response(
        `${events.map(event => `data: ${JSON.stringify(event)}\n\n`).join('')}data: [DONE]\n\n`,
        { headers: { 'content-type': 'text/event-stream' } },
      );
    });
    try {
      const adapter = createAiStreamAdapter(async () => ({ url: 'https://api.example.test/send' }));
      const snapshots: ChatStreamMessage[] = [];
      for await (const message of adapter.send(command, new AbortController().signal)) {
        snapshots.push(message);
      }
      const final = snapshots.at(-1);
      assert.ok(final);
      assert.deepEqual(
        final.parts.filter(part => part.type === 'text').map(part => part.text),
        ['The answer.'],
      );
      assert.deepEqual(
        final.parts
          .filter(part => part.type === 'data-agent-progress')
          .map(part => ({ id: part.id, ...part.data })),
        [{ id: 'tool-1', tool: 'fixture_record_lookup', status: 'running' }],
      );
      assert.equal(fetch.mock.callCount(), 1);
    } finally {
      fetch.mock.restore();
    }
  });
});
