import type { UIMessageChunk } from 'ai';
import type { TableIdentity } from 'table-identity';
import type {
  DtoChatConversation,
  DtoChatDecision,
  DtoChatHistory,
  DtoChatProposal,
  DtoChatRun,
} from 'vona-module-cabloy-ai';

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { beforeEach, describe, it } from 'node:test';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { runWithZodQueryCoercion } from 'vona';
import { assertTestAppIdentity } from 'vona-core';
import { acquireTestLock, app } from 'vona-mock';
import { BeanImage, BeanImageUploadPolicy } from 'vona-module-a-image';
import { queryRepairHint, resourcePageLinksToolName } from 'vona-module-a-ssr';
import {
  applyTestAgentFixtureConfig,
  chatImageReceiptSchema,
  publishSelectedTestAgentScenarioManifest,
} from 'vona-module-cabloy-ai/testing';
import {
  compatibleTestProvider,
  imagePolicyToolName,
  imageSkillName,
  loadSkillToolName,
  prepareImageToolName,
  registerCompatibleTestFetch,
  registerResponsesTestFetch,
  responsesTestProvider,
  testApiKey,
  uploadImageToolName,
} from 'vona-module-cabloy-ai/testing';
import { mcpTransportSnapshot } from 'vona-module-cabloy-mcp';
import { chatCatalogTools, effectToolName } from 'vona-module-test-mcp/testing';
import { ServiceStudent } from 'vona-module-training-student';
import {
  imageReplacePrompt,
  imageReplacedAnswer,
  imageReplacementMobile,
  imageReplacementUnverifiedAnswer,
  imageStudentArgs,
  studentCreateToolName,
  studentImageScene,
  studentUpdateToolName,
  studentViewToolName,
} from 'vona-module-training-student/testing';

const skillNames = [
  'cabloy-mcp-image',
  'cabloy-mcp-mutations',
  'cabloy-mcp-query',
  'cabloy-mcp-resource-pages',
];
const querySkill = 'cabloy-mcp-query';
const ssrSiteId = 'admin';
const contract = 'cabloy_tool_contract';
const mobile = '00000001234';
const randomStudentSuffix = (length = 32) => randomUUID().replaceAll('-', '').slice(0, length);
const context = <T>(fn: () => Promise<T>, instanceName: '' | 'shareTest' = '') =>
  app.bean.executor.mockCtx(fn, {
    instanceName: instanceName as NonNullable<typeof app.ctx.instanceName>,
  });
const ai = () => app.scope('cabloy-ai').model;
const training = () => app.scope('training-student').model;
const uncached = { disableCacheEntity: true, disableCacheQuery: true };

interface Actor {
  userId: TableIdentity;
  username: string;
  authId?: TableIdentity;
  authSimpleId?: TableIdentity;
  token?: string;
  roleId?: TableIdentity;
  instanceName: '' | 'shareTest';
}

async function createActor(
  actors: Actor[],
  password = randomUUID(),
  instanceName: Actor['instanceName'] = '',
  ordinary = !!instanceName,
) {
  return await context(async () => {
    const username = `ai-agent-${randomUUID()}`;
    const user = await app.bean.user.register({ name: username }, true);
    const actor: Actor = { userId: user.id, username, instanceName };
    actors.push(actor);
    if (ordinary) {
      const role = await app.scope('home-user').model.role.insert({
        name: `ai-chat-${randomUUID()}`,
        title: 'Ordinary Chat tools test',
        siteIds: ['admin', 'web'],
        aiChatAccess: true,
      });
      actor.roleId = role.id;
      await app.bean.role.replaceUserRoleIds(user.id, [role.id]);
    } else {
      const admin = await app.bean.role.findOneByName('systemAdmin');
      assert.ok(admin);
      await app.bean.role.addUserId(admin.id, user.id);
    }
    const profile = await app
      .scope('auth-simple')
      .service.authSimple.createForUser(user.id, password);
    assert.ok(profile);
    actor.authSimpleId = profile.id;
    const auth = await app.scope('a-auth').model.auth.get({ userId: user.id });
    assert.ok(auth?.id);
    actor.authId = auth.id;
    const jwt = await app.bean.passport.signin({
      user,
      auth,
      roles: await app.bean.role.findAllByUserId(user.id),
    });
    actor.token = jwt.accessToken;
    return Object.assign(actor, { token: jwt.accessToken });
  }, instanceName);
}

function students(suffix: string, instanceName: Actor['instanceName'] = '') {
  return context(
    () => training().student.select({ where: { name: `Synthetic Student ${suffix}` } }, uncached),
    instanceName,
  );
}

async function cleanupConversation(userId: TableIdentity, conversationId: TableIdentity) {
  const where = { conversationId, userId };
  await ai().proposal.delete(where, { disableDeleted: true });
  await ai().usage.delete(where, { disableDeleted: true });
  await ai().message.delete(where, { disableDeleted: true });
  await ai().run.delete(where, { disableDeleted: true });
  await ai().conversation.delete({ id: conversationId, userId }, { disableDeleted: true });
}

async function cleanup(
  actors: Actor[],
  suffixes: string[] = [],
  instanceName: Actor['instanceName'] = '',
) {
  try {
    await context(async () => {
      for (const suffix of suffixes) {
        const rows = await training().student.select(
          { where: { name: `Synthetic Student ${suffix}` } },
          uncached,
        );
        for (const { id } of rows) {
          await training().studentContent.delete({ studentId: id }, { disableDeleted: true });
          await training().student.deleteById(id, { disableDeleted: true });
        }
      }
    }, instanceName);
  } finally {
    for (const actor of actors.toReversed()) {
      await context(async () => {
        const { userId } = actor;
        for (const { id } of await ai().conversation.select({ where: { userId } }, uncached)) {
          await cleanupConversation(userId, id);
        }
        if (actor.token) {
          try {
            await app.bean.passport.checkAuthToken(actor.token);
          } catch (error) {
            // Browser login/logout may have replaced the initial auth token.
            if ((error as { status?: number }).status !== 401) throw error;
          }
          if (String(app.bean.passport.currentUser?.id) === String(userId))
            await app.bean.passport.signout();
        }
        if (actor.authId != null) await app.scope('a-auth').model.auth.deleteById(actor.authId);
        if (actor.authSimpleId != null)
          await app.scope('auth-simple').model.authSimple.deleteById(actor.authSimpleId);
        await app.scope('home-user').model.roleUser.delete({ userId });
        if (actor.roleId != null) await app.scope('home-user').model.role.deleteById(actor.roleId);
        await app.bean.user.removeById(userId);
      }, actor.instanceName);
    }
  }
}

async function request(actor: Actor, action: string, body: object, locale?: string) {
  const url = await context(async () =>
    app.util.getAbsoluteUrlByApiPath(`/cabloy/ai/chat/${action}`),
  );
  const instanceHeader = app.config.instance.headerField;
  const localeHeader = app.scope('a-locale').config.locale.headerField;
  if (actor.instanceName) assert.ok(instanceHeader);
  if (locale) assert.ok(localeHeader);
  return await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'accept': action === 'send' ? 'text/event-stream' : 'application/json',
      'authorization': `Bearer ${actor.token}`,
      ...(actor.instanceName && { [instanceHeader!]: actor.instanceName }),
      ...(locale && { [localeHeader!]: locale }),
    },
    body: JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(25000),
  });
}

async function json<T>(actor: Actor, action: string, body: object, locale?: string): Promise<T> {
  const response = await request(actor, action, body, locale);
  assert.equal(response.status, 200, action);
  const result = (await response.json()) as { code: number; data: T };
  assert.equal(result.code, 0, action);
  return result.data;
}

async function conversation(actor: Actor) {
  const row = await json<DtoChatConversation>(actor, 'create', {
    ssrSiteId,
    title: 'Local tool test',
  });
  const target = { ssrSiteId, conversationId: row.id };
  return {
    target,
    history: (locale?: string) => json<DtoChatHistory>(actor, 'history', target, locale),
    send: async (text: string, locale?: string) => {
      const command = { ...target, requestKey: randomUUID(), text };
      return { command, stream: await readStream(actor, command, undefined, locale) };
    },
  };
}

type Chunk = UIMessageChunk<
  { runId: string; requestKey: string; status: string },
  { 'agent-progress': { tool: string; status: string; label?: string } }
>;

async function readStream(actor: Actor, command: object, expectedError?: string, locale?: string) {
  const response = await request(actor, 'send', command, locale);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type') ?? '', /^text\/event-stream/);
  assert.equal(response.headers.get('x-vercel-ai-ui-message-stream'), 'v1');
  const text = await response.text();
  assert.match(text, /data: \[DONE\]\n\n$/);
  assert.doesNotMatch(text, /tool-(input|output)|structuredContent|categoryName|providerMetadata/);
  for (const secret of [actor.token, testApiKey]) assert.ok(!secret || !text.includes(secret));
  const events = text
    .split('\n')
    .filter(line => line.startsWith('data: ') && line !== 'data: [DONE]')
    .map(line => JSON.parse(line.slice(6)) as Chunk);
  assert.deepEqual(
    events.filter(event => event.type === 'error').map(event => event.errorText),
    expectedError === undefined ? [] : [expectedError],
  );
  assert.deepEqual(
    events
      .map(event => event.type)
      .filter(
        type =>
          ![
            'start',
            'text-start',
            'text-delta',
            'text-end',
            'reset-step',
            'data-agent-progress',
            'error',
            'finish',
          ].includes(type),
      ),
    [],
    'unexpected SSE event types',
  );
  const progress = events.filter(event => event.type === 'data-agent-progress');
  for (let i = 0; i < progress.length; i += 2) {
    const running = progress[i]!;
    const terminal = progress[i + 1]!;
    assert.equal(running.id, `tool-${i / 2 + 1}`);
    assert.equal(terminal.id, running.id);
    const { tool, label } = terminal.data;
    assert.equal(label === undefined || (typeof label === 'string' && label.length > 0), true);
    assert.deepEqual(running.data, { tool, status: 'running', ...(label && { label }) });
    assert.ok(['completed', 'waiting', 'failed'].includes(terminal.data.status));
  }
  const deltas = events.filter(event => event.type === 'text-delta');
  const reset = events.findIndex(event => event.type === 'reset-step');
  if (progress.length && deltas.length) {
    assert.ok(
      reset >= 0
        ? reset < events.indexOf(progress[0]!)
        : events.indexOf(deltas[0]!) > events.indexOf(progress.at(-1)!),
    );
  }
  return {
    events,
    answer: deltas
      .filter(event => reset < 0 || events.indexOf(event) > reset)
      .map(event => event.delta)
      .join(''),
    outcomes: progress
      .filter((_, i) => i % 2 === 1)
      .map(({ data: { tool, status } }) => ({ tool, status })),
    finish: events.find(event => event.type === 'finish')?.messageMetadata,
  };
}

function completed(...names: string[]) {
  return names.map(tool => ({ tool, status: 'completed' }));
}

async function reviewChatImage(
  actor: Actor,
  target: Awaited<ReturnType<typeof conversation>>['target'],
  proposal: DtoChatProposal,
  bytes: Buffer,
  size: { width: number; height: number },
) {
  assert.ok(proposal.image);
  const decision = { ...target, proposalId: proposal.id };
  const mimeType = 'image/jpeg';
  const sealed = await json<DtoChatProposal>(actor, 'seal-image', {
    ...decision,
    policyKey: proposal.image.policyKey,
    review: {
      digest: createHash('sha256').update(bytes).digest('hex'),
      size: bytes.length,
      mimeType,
      ...size,
    },
  });
  assert.ok(sealed.image?.review);
  const body = new FormData();
  for (const [key, value] of Object.entries(decision)) body.set(key, String(value));
  body.set('reviewToken', sealed.image.review.token);
  body.set('image', new Blob([Uint8Array.from(bytes)], { type: mimeType }), 'reviewed.jpg');
  const url = await context(async () =>
    app.util.getAbsoluteUrlByApiPath('/cabloy/ai/chat/confirm-image'),
  );
  return async () => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { accept: 'application/json', authorization: `Bearer ${actor.token}` },
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(25000),
    });
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { code: number; data: DtoChatRun };
    assert.equal(payload.code, 0);
    return payload.data;
  };
}

function scenarioKeyForBrowserMode(scenario: 'count' | 'proposal' | 'image') {
  return scenario === 'image'
    ? 'training-student:chat-image-replacement'
    : `training-student:chat-${scenario}`;
}

async function verifyInBrowser(
  owner: Actor,
  password: string,
  studentSuffix: string,
  scenario: 'count' | 'proposal' | 'image',
  expectedCount?: string,
) {
  const runId = assertTestAppIdentity(
    app.meta.env.META_MODE,
    app.meta.env.VONA_TEST_RUN_ID,
    app.name,
  );
  assert.ok(app.meta.isTest && runId);
  const origin = await context(
    async () => new URL(app.util.getAbsoluteUrlByApiPath('/cabloy/ai/chat/history')).origin,
  );
  const instanceHeader = owner.instanceName ? app.config.instance.headerField : '';
  if (owner.instanceName) assert.ok(instanceHeader);
  const scenarioKey = scenarioKeyForBrowserMode(scenario);
  const aiConfig = app.config.modules['cabloy-ai'];
  assert.ok(aiConfig);
  aiConfig.agentFixtureKey = scenarioKey;
  applyTestAgentFixtureConfig(app, aiConfig);
  await publishSelectedTestAgentScenarioManifest(app, aiConfig);
  try {
    const { stdout, stderr } = await promisify(execFile)(
      process.execPath,
      [
        'repo-e2e/scripts/runE2e.ts',
        'cabloy-ai-agent',
        '--retries=0',
        '--trace=off',
        '--reporter=line',
        '--global-timeout=110000',
      ],
      {
        cwd: dirname(app.projectPath),
        env: Object.assign({}, process.env, {
          CABLOY_AI_AGENT_BROWSER_PREPARED: runId,
          CABLOY_AI_AGENT_BROWSER_ORIGIN: origin,
          CABLOY_AI_AGENT_BROWSER_USERNAME: owner.username,
          CABLOY_AI_AGENT_BROWSER_PASSWORD: password,
          CABLOY_AI_AGENT_BROWSER_STUDENT: studentSuffix,
          CABLOY_AI_AGENT_BROWSER_SCENARIO: scenario,
          CABLOY_AI_AGENT_BROWSER_SCENARIO_KEY: scenarioKeyForBrowserMode(scenario),
          CABLOY_AI_AGENT_FIXTURE: scenarioKeyForBrowserMode(scenario),
          ...(scenario === 'image' && { CABLOY_AI_CHAT_IMAGE_REPLACEMENT_E2E: '1' }),
          CABLOY_AI_AGENT_BROWSER_COUNT: expectedCount ?? '',
          CABLOY_AI_AGENT_BROWSER_INSTANCE: owner.instanceName,
          CABLOY_AI_AGENT_BROWSER_INSTANCE_HEADER: instanceHeader,
        }),
        timeout: 120_000,
      },
    );
    assert.ok(`${stdout}\n${stderr}`.includes(`ai-chat-agent-browser-${scenario}-passed`));
  } catch (error) {
    // Only fixed stage labels and the spec's relative location leave the browser fixture.
    const child = error as { stdout?: string; stderr?: string };
    const output = `${child.stdout ?? ''}\n${child.stderr ?? ''}`;
    const stage = output.includes('ai-chat-agent-browser-send')
      ? 'send/reload'
      : output.includes('ai-chat-agent-browser-login')
        ? 'login'
        : 'startup';
    const location = /\bat .*?(cabloy-ai-agent\.spec\.ts:\d+:\d+)/.exec(output)?.[1];
    throw new Error(`Admin Chat browser ${scenario} proof did not complete (${location ?? stage})`);
  }
}

async function assertDenied(actor: Actor, body: object, status: number) {
  const response = await request(actor, 'decision', body);
  assert.equal(response.status, status);
  await response.text();
}

function studentReceipt(result: unknown, label = 'Create Student') {
  return `Action completed: \`${label}\`.\n\n${JSON.stringify(result, null, 2)
    .split('\n')
    .map(line => `    ${line}`)
    .join('\n')}`;
}

function localizedStudentReceipt(result: unknown) {
  return `操作已完成：\`创建学生\`。\n\n${JSON.stringify(result, null, 2)
    .split('\n')
    .map(line => `    ${line}`)
    .join('\n')}`;
}

async function assertCreated(owner: Actor, suffix: string) {
  const rows = await students(suffix);
  assert.equal(rows.length, 1, 'one actual Student record');
  const [row] = rows;
  assert.deepEqual(
    { name: row!.name, mobile: row!.mobile, level: row!.level },
    {
      name: `Synthetic Student ${suffix}`,
      mobile,
      level: 2,
    },
  );
  const [proposal] = await context(() =>
    ai().proposal.select({ where: { userId: owner.userId, status: 'succeeded' } }, uncached),
  );
  assert.ok(proposal);
  assert.equal(String(proposal.result?.result), String(row!.id));
  const history = await json<DtoChatHistory>(owner, 'history', {
    ssrSiteId,
    conversationId: proposal.conversationId,
  });
  assert.equal(history.pendingProposal, null);
  assert.equal(history.conversation.activeRunId, null);
  assert.deepEqual(
    history.messages
      .filter(item => String(item.runId) === String(proposal.runId))
      .map(item => [item.role, item.text]),
    [
      ['user', `[student-create ${suffix} ${mobile} 2]`],
      ['assistant', studentReceipt(proposal.result)],
    ],
  );
}

describe('cabloy-ai local Controller tools', { concurrency: false }, () => {
  const ordinaryChatTest =
    'uses ordinary Chat and native Action permissions with an unmarked SDK model';
  let releaseOrdinaryChat: (() => void) | undefined;

  beforeEach(async t => {
    if (t.name !== ordinaryChatTest) return;
    // Wait for shared MCP and scene fixtures before node:test starts the body timeout.
    const releaseMcp = await acquireTestLock('test-mcp');
    const releaseConfiguration = await acquireTestLock('cabloy-ai:shareTest:configuration');
    releaseOrdinaryChat = () => {
      releaseConfiguration();
      releaseMcp();
    };
  });

  it(
    ordinaryChatTest,
    {
      // Allow time for the optional browser verification as well as the HTTP flow.
      timeout: 180_000,
    },
    async t => {
      assert.ok(releaseOrdinaryChat);
      // Keep the locks until this callback finishes cleanup, even if node:test times out.
      using _fixtureLocks = { [Symbol.dispose]: releaseOrdinaryChat };
      const instanceName = 'shareTest';
      const actors: Actor[] = [];
      const suffixes = [
        randomStudentSuffix(),
        randomStudentSuffix(),
        randomStudentSuffix(),
        randomStudentSuffix(),
      ];
      const names = suffixes.map(suffix => `Synthetic Student ${suffix}`);
      const seedSuffix = randomStudentSuffix();
      const modelId = `ordinary-chat-${randomUUID()}`;
      const alias = modelId;
      const scene = 'cabloy-ai:default';
      const summary = 'training-student_student_summary';
      const select = 'training-student_student_select';
      const aggregate = 'training-student_student_aggregate';
      const seedName = `Synthetic Student ${seedSuffix}`;
      const detailQuestion = `Tell me about ${seedName}`;
      const restrictedDetailQuestion = `What do we know about ${seedName}?`;
      const detailAnswer = (pagePath: string) => `${seedName}. [Open record](${pagePath})`;
      const restrictedDetailAnswer = `${seedName} was found, but its detail page is unavailable.`;
      const queryRepairCases = ['correct', 'invalid', 'abandon'] as const;
      const queryRepairPrompt = (mode: (typeof queryRepairCases)[number]) =>
        `[student-query-repair:${mode}] Find the ID of ${seedName}.`;
      const queryRepairAnswer = (id: TableIdentity) => `Student ID: ${id}`;
      const unverifiedStudentAnswer = 'Unverified student ID: 0';
      const seedPagePath = (id: TableIdentity) => `/rest/resource/training-student%3Astudent/${id}`;
      const countQuestion = '当前有多少个测试学生？';
      const countAnswer = '当前有 1 个测试学生。';
      const browserCountQuestion = '当前有多少学生';
      const cutoffQuestion = '[chat-output-limit] Explain the framework.';
      const cutoffPrompts = [
        cutoffQuestion,
        'Use all output for reasoning',
        'Try explaining again',
      ];
      const recoveryPrompt = '请继续';
      const recoveryAnswer = 'Here is a shorter framework explanation.';
      const partialAnswer = 'Unfinished framework explanation.';
      const longAnswer = 'A detailed answer that fits within the new default step allowance.';
      const unreportedCountQuestion = 'Query the synthetic count without usage';
      const overBudgetQuestion = 'Query the synthetic count with overreported usage';
      const timeoutPrompt = 'Stall while streaming a reply';
      const oversizedFollowup = 'Read a Skill with a large prompt'.padEnd(6000, 'x');
      const timeoutReasons: unknown[] = [];
      let expectedBrowserCount: string | undefined;
      const controller = 'training-student.controller.student';
      const grants = new Set(['create', 'view']);
      let removePolicy: (() => void) | undefined;
      let seedId: TableIdentity;
      let sceneId: TableIdentity | undefined;
      let modelRowId: TableIdentity | undefined;
      let responsesModelRowId: TableIdentity | undefined;
      const call = (name: string, args: object, id: string) => ({
        id,
        type: 'function',
        function: { name, arguments: JSON.stringify(args) },
      });
      const createArgs = (index: number) => ({
        name: names[index],
        mobile,
        level: 2,
        content: { descriptionMarkdown: 'Synthetic content outside the fixture allowlist' },
      });
      const confirmedAnswer = 'The confirmed Student record was created.';
      const deleteTool = 'training-student_student_delete';
      const deletePrompts = ['请删除此学生', '请删除另一名测试学生'];
      const deleteAnswer = '已完成这次学生删除操作。';
      const deleteIds: TableIdentity[] = [];
      const studentPrompt = `Create a student named ${names[0]}`;
      const studentFollowup = `Use mobile ${mobile} and stage 2.`;
      const clarification = 'What is the mobile number and training stage?';
      type ModelMessage = {
        role: string;
        content?: string | null;
        tool_calls?: ReturnType<typeof call>[];
        tool_call_id?: string;
        reasoning_content?: string;
      };
      const reasoning = 'Synthetic upstream reasoning.';
      const modelRequests: { names: string[]; messages: ModelMessage[]; maxTokens: number }[] = [];
      const dialogue = (messages: ModelMessage[]) =>
        messages.filter(({ role }) => role !== 'system');
      const savedDialogue = (messages: DtoChatHistory['messages']) =>
        messages.map(({ role, text }) => ({ role, content: text }));
      let transportError: unknown;
      const respond: typeof fetch = async (_input, init) => {
        const body = JSON.parse(String(init?.body)) as {
          stream: boolean;
          max_tokens: number;
          messages: ModelMessage[];
          tools?: { function: { name: string; description?: string } }[];
        };
        if (!body.stream) {
          assert.equal(body.messages.at(-1)?.content, browserCountQuestion);
          return Response.json({
            choices: [
              {
                index: 0,
                message: { role: 'assistant', content: '学生人数' },
                finish_reason: 'stop',
              },
            ],
          });
        }
        const declared = body.tools?.map(tool => tool.function.name) ?? [];
        const messages = body.messages;
        modelRequests.push({ names: declared, messages, maxTokens: body.max_tokens });
        // Thinking-mode gateways require model reasoning when replaying an assistant tool call.
        for (const message of messages) {
          if (message.role !== 'assistant' || !message.tool_calls?.length) continue;
          if (!message.reasoning_content) {
            return Response.json(
              { error: { message: 'Missing reasoning_content' } },
              { status: 400 },
            );
          }
          assert.equal(message.reasoning_content, reasoning);
        }
        const lastUser = messages.findLast(message => message.role === 'user')?.content;
        const confirmation = messages.some(
          message =>
            message.role === 'system' && message.content?.includes('the confirmedAction receipt'),
        );
        const text = confirmation
          ? (JSON.parse(lastUser!) as { request: string }).request
          : lastUser;
        const result = (id: string) =>
          messages.find(message => message.tool_call_id === id)?.content;
        let answer = 'Ordinary Chat answer.';
        let calls: ReturnType<typeof call>[] = [];
        let finishReason: 'stop' | 'length' | undefined;
        let usage: { prompt_tokens: number; completion_tokens?: number } | undefined = {
          prompt_tokens: 3,
          completion_tokens: 4,
        };
        let stall = false;
        if (text === timeoutPrompt) {
          if (result('timeout-summary')) {
            stall = true;
            answer = partialAnswer;
          } else {
            calls = [call(summary, { id: seedId }, 'timeout-summary')];
          }
        } else if (text === oversizedFollowup) {
          assert.ok(!result('large-skill'), 'Oversized step must not reach the provider');
          calls = [call(loadSkillToolName, { skill: 'cabloy-mcp-mutations' }, 'large-skill')];
        } else if (text === 'Give a detailed introduction') {
          assert.ok(declared.includes(summary));
          finishReason = body.max_tokens < 1428 ? 'length' : 'stop';
          answer = finishReason === 'length' ? partialAnswer : longAnswer;
          usage.completion_tokens = Math.min(body.max_tokens, 1428);
        } else if (text && cutoffPrompts.includes(text)) {
          answer = text === cutoffQuestion ? partialAnswer : '';
          finishReason = 'length';
          usage.completion_tokens = body.max_tokens;
        } else if (text === recoveryPrompt) {
          const prompts = messages.filter(message => message.role === 'user');
          const previous = prompts.slice(0, -1).map(message => message.content);
          assert.ok(!messages.some(message => message.content?.includes(partialAnswer)));
          assert.ok(cutoffPrompts.includes(previous.at(-1) ?? ''));
          answer = recoveryAnswer;
        } else if (text === 'Read the synthetic summary') {
          const instructions = messages
            .filter(message => message.role === 'system')
            .map(message => message.content)
            .join('\n');
          const skillResult = result('query-skill');
          if (skillResult) {
            const { skill, guidance } = JSON.parse(skillResult);
            assert.equal(skill, querySkill);
            assert.match(guidance, /^# Cabloy Chat queries/);
            assert.match(guidance, /Default detail-page handoff/);
            assert.doesNotMatch(instructions, /Available Chat Skills|# Cabloy Chat queries/);
          } else {
            assert.ok(declared.includes(loadSkillToolName));
            for (const name of skillNames) assert.ok(instructions.includes(`- ${name}: `));
            assert.match(instructions, /cabloy-mcp-query: .*clickable detail links by default/);
            assert.match(instructions, /cabloy-mcp-resource-pages: .*even if the user did not ask/);
            assert.doesNotMatch(
              JSON.stringify(messages),
              /# Cabloy Chat |SKILL\.md|assets\/skills/,
            );
          }
          if (result('summary')) {
            assert.equal(JSON.parse(result('summary')!).name, `Synthetic Student ${seedSuffix}`);
            assert.doesNotMatch(
              result('summary')!,
              /Synthetic read marker|descriptionMarkdown|mobile/,
            );
            answer = 'Synthetic read marker was returned.';
          } else {
            calls = [
              call(loadSkillToolName, { skill: querySkill }, 'query-skill'),
              call(summary, { id: seedId }, 'summary'),
            ];
          }
        } else if (text === detailQuestion || text === restrictedDetailQuestion) {
          const restricted = text === restrictedDetailQuestion;
          const sourceTool = restricted ? select : studentViewToolName;
          const helper = body.tools?.find(
            ({ function: fn }) => fn.name === resourcePageLinksToolName,
          );
          assert.match(
            helper?.function.description ?? '',
            /request view links.*even when not asked/,
          );
          assert.match(
            helper?.function.description ?? '',
            /Skip automatic links for generic lists/,
          );
          assert.equal(declared.includes(studentViewToolName), !restricted);
          const recordResult = result('record');
          const linkResult = result('record-link');
          if (linkResult) {
            const { links } = JSON.parse(linkResult);
            if (restricted) {
              assert.deepEqual(links, []);
              answer = restrictedDetailAnswer;
            } else {
              assert.equal(links.length, 1);
              const [{ page, id, pagePath }] = links;
              assert.deepEqual(
                { page, id, pagePath },
                {
                  page: 'view',
                  id: String(seedId),
                  pagePath: seedPagePath(seedId),
                },
              );
              answer = detailAnswer(pagePath);
            }
          } else if (recordResult) {
            const data = JSON.parse(recordResult);
            const record = restricted ? data.list[0] : data;
            if (restricted) assert.equal(data.list.length, 1);
            assert.equal(record.name, seedName);
            assert.equal(String(record.id), String(seedId));
            calls = [
              call(
                resourcePageLinksToolName,
                {
                  sourceTool,
                  links: [{ page: 'view', id: String(record.id) }],
                },
                'record-link',
              ),
            ];
          } else if (restricted && !result('select-query')) {
            calls = [call(contract, { tool: select, section: 'query' }, 'select-query')];
          } else {
            if (restricted) assert.equal(JSON.parse(result('select-query')!).tool, select);
            calls = [
              call(
                sourceTool,
                restricted
                  ? { where: { field: 'name', op: 'eq', value: seedName } }
                  : { id: seedId },
                'record',
              ),
            ];
          }
        } else if (queryRepairCases.some(mode => text === queryRepairPrompt(mode))) {
          const query = (op: string, id: string) =>
            call(select, { where: { field: 'name', op, value: seedName } }, id);
          const queryContract = (id: string) =>
            call(contract, { tool: select, section: 'query' }, id);
          const initial = result('repair-invalid');
          const corrected = result('repair-retry');
          const extra = result('repair-extra');
          const current = result('repair-contract');
          if (!initial) {
            assert.ok(declared.includes(select) && declared.includes(contract));
            calls = [
              query('gte', 'repair-invalid'),
              query('eq', 'repair-early-query'),
              queryContract('repair-early-contract'),
            ];
          } else {
            assert.deepEqual(JSON.parse(initial), {
              error: 'query_repair_required',
              tool: select,
              queryCode: 'query_invalid',
              hint: queryRepairHint,
            });
            for (const id of ['repair-early-query', 'repair-early-contract']) {
              assert.deepEqual(JSON.parse(result(id)!), { error: 'tool_unavailable' });
            }
            if (extra || (corrected && text === queryRepairPrompt('correct'))) {
              const { list } = JSON.parse(extra ?? corrected!);
              assert.equal(list.length, 1);
              assert.equal(list[0].name, seedName);
              answer = queryRepairAnswer(list[0].id);
            } else if (text === queryRepairPrompt('abandon')) {
              answer = unverifiedStudentAnswer;
            } else if (corrected) {
              // Follow an erroneous second offer so a fixture failure cannot mask it.
              if (corrected.includes('query_repair_required')) {
                calls = [
                  result('repair-extra-contract')
                    ? query('eq', 'repair-extra')
                    : queryContract('repair-extra-contract'),
                ];
              } else {
                answer = unverifiedStudentAnswer;
              }
            } else if (!current) {
              assert.deepEqual(declared, [contract]);
              calls = [queryContract('repair-contract')];
            } else {
              const { tool, grammarVersion, bindings } = JSON.parse(current);
              assert.equal(tool, select);
              assert.equal(grammarVersion, 2);
              assert.equal(bindings.length, 1);
              assert.deepEqual(bindings[0].argumentPath, []);
              const op = bindings[0].capabilities.query.fields.name.operators.find(
                (operator: string) => operator === 'eq',
              );
              assert.equal(op, 'eq');
              assert.deepEqual(declared, [select]);
              calls = [query(text === queryRepairPrompt('invalid') ? 'gte' : op, 'repair-retry')];
            }
          }
        } else if (text === browserCountQuestion) {
          assert.ok(expectedBrowserCount);
          if (result('browser-count')) {
            assert.deepEqual(JSON.parse(result('browser-count')!), {
              count_all: expectedBrowserCount,
            });
            answer = `当前共有 ${expectedBrowserCount} 名学生。`;
          } else {
            assert.ok(declared.includes(aggregate));
            calls = [call(aggregate, { aggrs: { count: ['*'] } }, 'browser-count')];
          }
        } else if (
          text === countQuestion ||
          text === unreportedCountQuestion ||
          text === overBudgetQuestion
        ) {
          if (text === overBudgetQuestion && !result('count-query')) {
            usage.completion_tokens = 102;
          }
          if (result('count')) {
            assert.deepEqual(JSON.parse(result('count')!), { count_all: '1', count_imageId: '0' });
            answer = countAnswer;
          } else if (result('count-query')) {
            assert.equal(JSON.parse(result('count-query')!).tool, aggregate);
            calls = [call(aggregate, { name: `Synthetic Student ${seedSuffix}` }, 'count')];
          } else {
            assert.ok(declared.includes(aggregate));
            calls = [call(contract, { tool: aggregate, section: 'query' }, 'count-query')];
          }
        } else if (
          text === studentPrompt ||
          text === studentFollowup ||
          text?.startsWith('Create synthetic record ')
        ) {
          const index = text?.startsWith('Create synthetic record ') ? Number(text.at(-1)) : 0;
          if (confirmation) {
            answer = index >= 2 ? partialAnswer : confirmedAnswer;
            if (index === 2) finishReason = 'length';
            if (index === 3) stall = true;
          } else if (result('input')) {
            assert.match(result('input')!, /contractVersion/);
            assert.match(result('output') ?? '', /contractVersion/);
            if (text === studentPrompt) {
              answer = clarification;
            } else {
              calls = [call(studentCreateToolName, createArgs(index), 'create')];
            }
          } else {
            calls = [
              call(contract, { tool: studentCreateToolName, section: 'input' }, 'input'),
              call(contract, { tool: studentCreateToolName, section: 'output' }, 'output'),
            ];
          }
        } else if (text && deletePrompts.includes(text)) {
          const index = deletePrompts.indexOf(text);
          const args = { id: deleteIds[index]! };
          if (confirmation) {
            const instructions = messages
              .filter(message => message.role === 'system')
              .map(message => message.content)
              .join('\n');
            assert.match(instructions, /For the confirmed delete.*acknowledges completion/);
            assert.match(
              instructions,
              /brief visible acknowledgment in the language of the request/,
            );
            assert.ok(!declared.includes(deleteTool));
            assert.ok(declared.includes(summary));
            assert.deepEqual(JSON.parse(lastUser!), {
              request: text,
              confirmedAction: { toolName: deleteTool, args, result: { result: null } },
            });
            answer = index === 0 ? deleteAnswer : '';
          } else if (result('delete-contract')) {
            calls = [call(deleteTool, args, 'delete')];
          } else {
            assert.ok(declared.includes(deleteTool));
            calls = [
              call(contract, { tool: deleteTool, section: 'input-output' }, 'delete-contract'),
            ];
          }
        } else if (text === 'Describe the unavailable create Action') {
          assert.ok(!declared.includes(studentCreateToolName));
          if (result('denied')) {
            assert.deepEqual(JSON.parse(result('denied')!), { error: 'tool_unavailable' });
          } else {
            calls = [call(contract, { tool: studentCreateToolName, section: 'input' }, 'denied')];
          }
        }
        // Exercise both forms of missing usage on successive tool steps.
        if (text === unreportedCountQuestion && !result('count')) {
          usage = result('count-query') ? { prompt_tokens: 3 } : undefined;
        }
        const chunks = [
          {
            choices: [
              {
                index: 0,
                delta: {
                  role: 'assistant',
                  ...(calls.length
                    ? {
                        reasoning_content: reasoning,
                        tool_calls: calls.map((item, index) => ({ ...item, index })),
                      }
                    : { content: answer }),
                },
              },
            ],
          },
          {
            choices: [
              {
                index: 0,
                delta: {},
                finish_reason: finishReason ?? (calls.length ? 'tool_calls' : 'stop'),
              },
            ],
            usage,
          },
        ];
        const headers = { 'content-type': 'text/event-stream' };
        if (stall) {
          const signal = init?.signal;
          assert.ok(signal);
          return new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(
                  new TextEncoder().encode(`data: ${JSON.stringify(chunks[0])}\n\n`),
                );
                const onAbort = () => {
                  timeoutReasons.push(signal.reason);
                  controller.error(signal.reason);
                };
                if (signal.aborted) onAbort();
                else signal.addEventListener('abort', onAbort, { once: true });
              },
            }),
            { headers },
          );
        }
        return new Response(
          `${chunks.map(chunk => `data: ${JSON.stringify(chunk)}\n\n`).join('')}data: [DONE]\n\n`,
          { headers },
        );
      };
      const unregisterTransport = registerCompatibleTestFetch(modelId, async (input, init) => {
        try {
          return await respond(input, init);
        } catch (error) {
          transportError = error;
          throw error;
        }
      });
      try {
        const password = randomUUID();
        const owner = await createActor(actors, password, instanceName);
        const seededStudentId = await context(async () => {
          const aiScope = app.scope('cabloy-ai');
          assert.equal(await aiScope.model.aiScene.get({ name: scene }), undefined);
          modelRowId = (
            await aiScope.service.configuration.saveModel(alias, {
              provider: compatibleTestProvider,
              modelId,
            })
          ).id;
          sceneId = (await aiScope.service.configuration.saveScene(scene, { aiModel: alias })).id;
          assert.equal(
            (await aiScope.service.configuration.create(scene)).isScriptedTestModel,
            false,
          );
          seedId = (
            await training().student.insert({
              name: `Synthetic Student ${seedSuffix}`,
              mobile,
              level: 1,
            })
          ).id;
          await training().studentContent.insert({
            studentId: seedId,
            descriptionMarkdown: 'Synthetic read marker',
          });
          removePolicy = app.scope('a-rbac').event.resolvePolicy.on((request, next) => {
            if (
              String(app.ctx?.instanceName) !== instanceName ||
              String(app.bean.passport.currentUser?.id) !== String(owner.userId) ||
              request.action.controllerBeanFullName !== controller
            ) {
              return next();
            }
            assert.equal(
              app.bean.passport.currentRoles?.some(role => role.name === 'systemAdmin'),
              false,
            );
            return {
              allowed: grants.has(request.policyActionKey.split('#')[1]!),
              actionKey: request.action.actionKey,
              action: request.action,
              terms: [{ dataScope: 'all' as const }],
            };
          });
          return seedId;
        }, instanceName);
        const chat = await conversation(owner);
        assert.equal((await chat.send('Hello')).stream.answer, 'Ordinary Chat answer.');
        assert.equal(modelRequests[0]!.maxTokens, 2048);
        assert.ok(modelRequests[0]!.names.includes(summary));
        assert.ok(modelRequests[0]!.names.includes(studentCreateToolName));
        assert.ok(!modelRequests[0]!.names.includes('training-student_student_delete'));
        const long = await chat.send('Give a detailed introduction');
        assert.equal(long.stream.finish?.status, 'completed');
        assert.equal(long.stream.answer, longAnswer);
        assert.deepEqual(long.stream.outcomes, []);
        const beforeCutoff = await chat.history();
        const unanswered: [string, string, string][] = [];
        for (const text of cutoffPrompts) {
          const start = modelRequests.length;
          const requestKey = randomUUID();
          const command = { ...chat.target, requestKey, text };
          const cut = await readStream(owner, command, 'chat_output_limit');
          assert.equal(cut.finish?.status, 'interrupted');
          assert.equal(cut.answer, '');
          const { id, status, errorCode } = await json<DtoChatRun>(owner, 'status', {
            ...chat.target,
            requestKey,
          });
          assert.deepEqual(
            { status, errorCode },
            { status: 'interrupted', errorCode: 'chat_output_limit' },
          );
          unanswered.push(['user', text, String(id)]);
          const saved = await chat.history();
          assert.equal(saved.conversation.activeRunId, null);
          assert.deepEqual(
            saved.messages.slice(0, beforeCutoff.messages.length),
            beforeCutoff.messages,
          );
          assert.deepEqual(
            saved.messages
              .slice(beforeCutoff.messages.length)
              .map(message => [message.role, message.text, String(message.runId)]),
            unanswered,
          );
          const replay = await readStream(owner, command);
          assert.deepEqual(replay.finish, cut.finish);
          assert.equal(replay.answer, '');
          assert.equal(modelRequests.length, start + 1);
        }
        const recovery = await chat.send(recoveryPrompt);
        assert.equal(recovery.stream.finish?.status, 'completed');
        assert.equal(recovery.stream.answer, recoveryAnswer);
        assert.deepEqual(dialogue(modelRequests.at(-1)!.messages), [
          ...savedDialogue(beforeCutoff.messages),
          ...cutoffPrompts.map(content => ({ role: 'user', content })),
          { role: 'user', content: recoveryPrompt },
        ]);
        const beforeRead = modelRequests.length;
        const savedBeforeRead = await chat.history();
        const read = await chat.send('Read the synthetic summary');
        assert.deepEqual(dialogue(modelRequests[beforeRead]!.messages), [
          ...savedDialogue(savedBeforeRead.messages),
          { role: 'user', content: read.command.text },
        ]);
        assert.deepEqual(read.stream.outcomes, completed(loadSkillToolName, summary));
        assert.equal(read.stream.answer, 'Synthetic read marker was returned.');

        const detail = await chat.send(detailQuestion);
        assert.deepEqual(
          detail.stream.outcomes,
          completed(studentViewToolName, resourcePageLinksToolName),
        );
        assert.equal(detail.stream.finish?.status, 'completed');
        assert.equal(detail.stream.answer, detailAnswer(seedPagePath(seededStudentId)));
        assert.equal((await chat.history()).messages.at(-1)?.text, detail.stream.answer);

        grants.add('select');
        grants.delete('view');
        try {
          const restricted = await chat.send(restrictedDetailQuestion);
          assert.deepEqual(
            restricted.stream.outcomes,
            completed(contract, select, resourcePageLinksToolName),
          );
          assert.equal(restricted.stream.finish?.status, 'completed');
          assert.equal(restricted.stream.answer, restrictedDetailAnswer);
          assert.equal((await chat.history()).messages.at(-1)?.text, restrictedDetailAnswer);

          for (const mode of queryRepairCases) {
            const repair = await conversation(owner);
            const text = queryRepairPrompt(mode);
            const command = { ...repair.target, requestKey: randomUUID(), text };
            const success = mode === 'correct';
            const errorCode = success ? null : 'chat_failed';
            const start = modelRequests.length;
            const stream = await readStream(owner, command, errorCode ?? undefined);
            if (transportError) throw transportError;
            if (mode === 'abandon') assert.equal(modelRequests.length - start, 2);
            assert.deepEqual(stream.outcomes, [
              { tool: select, status: 'failed' },
              ...(mode === 'abandon'
                ? []
                : [
                    ...completed(contract),
                    { tool: select, status: success ? 'completed' : 'failed' },
                  ]),
            ]);
            const answer = queryRepairAnswer(seededStudentId);
            assert.equal(stream.answer, success ? answer : '');
            assert.ok(
              !/query_repair_required|query_invalid|tool_unavailable|Unverified student ID/.test(
                JSON.stringify(stream.events),
              ),
              'SSE must not expose model-only query repair data or unverified text',
            );

            const run = await json<DtoChatRun>(owner, 'status', command);
            const status = success ? 'completed' : 'failed';
            assert.equal(run.status, status);
            assert.equal(run.errorCode, errorCode);
            assert.equal(run.pendingProposal, null);
            assert.equal(String(run.conversationId), String(command.conversationId));
            assert.equal(run.requestKey, command.requestKey);
            assert.deepEqual(stream.finish, {
              runId: String(run.id),
              conversationId: String(command.conversationId),
              requestKey: command.requestKey,
              status,
              errorCode,
            });
            const saved = await repair.history();
            assert.equal(saved.conversation.activeRunId, null);
            assert.equal(saved.pendingProposal, null);
            assert.deepEqual(
              saved.messages.map(message => [message.role, message.text, String(message.runId)]),
              [
                ['user', text, String(run.id)],
                ...(success ? [['assistant', answer, String(run.id)]] : []),
              ],
            );
          }
        } finally {
          grants.add('view');
          grants.delete('select');
        }

        const incomplete = await chat.send(studentPrompt);
        assert.equal(incomplete.stream.finish?.status, 'completed');
        assert.equal(incomplete.stream.answer, clarification);
        assert.deepEqual(incomplete.stream.outcomes, completed(contract, contract));
        const savedClarification = await chat.history();
        assert.equal(savedClarification.pendingProposal, null);
        assert.deepEqual(savedDialogue(savedClarification.messages.slice(-2)), [
          { role: 'user', content: studentPrompt },
          { role: 'assistant', content: clarification },
        ]);
        assert.equal((await students(suffixes[0]!, instanceName)).length, 0);

        const confirmationWindowMs = 10 * 60_000;
        for (let index = 0; index < suffixes.length; index++) {
          const savedBeforeProposal = await chat.history();
          const proposalStart = modelRequests.length;
          const beforeStage = Date.now();
          const staged = await chat.send(
            index === 0 ? studentFollowup : `Create synthetic record ${index}`,
          );
          const afterStage = Date.now();
          assert.equal(staged.stream.finish?.status, 'awaiting_confirmation');
          assert.deepEqual(dialogue(modelRequests[proposalStart]!.messages), [
            ...savedDialogue(savedBeforeProposal.messages),
            { role: 'user', content: staged.command.text },
          ]);
          const { pendingProposal } = await chat.history();
          assert.ok(pendingProposal);
          assert.equal(pendingProposal.toolName, studentCreateToolName);
          assert.equal(pendingProposal.displayLabel, 'Create Student');
          const localized = await chat.history('zh-cn');
          assert.equal(localized.pendingProposal?.displayLabel, '创建学生');
          assert.equal(localized.pendingProposal?.expiresAt, pendingProposal.expiresAt);
          const restored = await chat.history('en-us');
          assert.equal(restored.pendingProposal?.displayLabel, 'Create Student');
          const status = await json<DtoChatRun>(
            owner,
            'status',
            { ...chat.target, requestKey: staged.command.requestKey },
            'zh-cn',
          );
          assert.equal(status.pendingProposal?.displayLabel, '创建学生');
          assert.equal(status.pendingProposal?.expiresAt, pendingProposal.expiresAt);
          assert.equal((await students(suffixes[index]!, instanceName)).length, 0);
          if (index < 2) {
            const windowMs = index === 0 ? 20 * 60_000 : confirmationWindowMs;
            assert.ok(pendingProposal.expiresAt >= beforeStage + windowMs);
            assert.ok(pendingProposal.expiresAt <= afterStage + windowMs);
            await context(async () => {
              const proposal = await ai().proposal.get({ id: pendingProposal.id }, uncached);
              const run = await ai().run.get({ id: pendingProposal.runId }, uncached);
              assert.equal(Number(proposal?.expiresAt), pendingProposal.expiresAt);
              assert.equal(Number(run?.deadlineAt), pendingProposal.expiresAt);
            }, instanceName);
          }
          if (index === 0) {
            assert.deepEqual(
              Object.fromEntries(
                pendingProposal.preview.slice(0, 3).map(({ field, value }) => [field, value]),
              ),
              {
                name: names[0],
                mobile,
                level: '2',
              },
            );
            assert.equal(modelRequests.at(-1)?.maxTokens, 2048);
            await context(async () => {
              const configuration = app.scope('cabloy-ai').service.configuration;
              assert.equal(
                (
                  await configuration.saveScene(scene, {
                    aiModel: alias,
                    limits: {
                      maxInputCharacters: 32_000,
                      maxOutputTokens: 101,
                      maxSteps: 3,
                      confirmationWindowMs,
                    },
                  })
                ).id,
                sceneId,
              );
              assert.deepEqual((await configuration.create(scene)).limits, {
                maxInputCharacters: 32_000,
                maxOutputTokens: 101,
                maxSteps: 3,
                stepTimeoutMs: 120_000,
                confirmationWindowMs,
              });
            }, instanceName);
            assert.equal(
              (await chat.history()).pendingProposal?.expiresAt,
              pendingProposal.expiresAt,
            );
          }
          const denied = index === 1;
          const cutoff = index === 2;
          const timedOut = index === 3;
          if (denied) grants.delete('create');
          if (timedOut) {
            await context(
              () =>
                app.scope('cabloy-ai').service.configuration.saveScene(scene, {
                  aiModel: alias,
                  limits: {
                    maxInputCharacters: 32_000,
                    maxOutputTokens: 101,
                    maxSteps: 3,
                    stepTimeoutMs: 1000,
                  },
                }),
              instanceName,
            );
          }
          const continuationStart = modelRequests.length;
          const decision = { ...chat.target, proposalId: pendingProposal.id, decision: 'confirm' };
          const result = await json<DtoChatRun>(owner, 'decision', decision);
          assert.equal(result.status, cutoff || timedOut ? 'interrupted' : 'completed');
          assert.equal(
            result.errorCode,
            denied
              ? 'chat_proposal_unavailable'
              : cutoff
                ? 'chat_output_limit'
                : timedOut
                  ? 'chat_timeout'
                  : null,
          );
          assert.deepEqual(await json<DtoChatRun>(owner, 'decision', decision), result);
          const continuation = modelRequests.slice(continuationStart);
          assert.equal(continuation.length, denied ? 0 : 1);
          const rows = await students(suffixes[index]!, instanceName);
          assert.equal(rows.length, denied ? 0 : 1);
          if (denied) grants.add('create');
          if (!denied) {
            assert.notEqual(String(result.id), String(pendingProposal.runId));
            const { names: declared, messages, maxTokens } = continuation[0]!;
            assert.equal(maxTokens, 101);
            assert.ok(declared.includes(summary));
            assert.ok(!declared.includes(studentCreateToolName));
            assert.deepEqual(
              dialogue(messages).slice(0, -1),
              savedDialogue(savedBeforeProposal.messages),
            );
            const userPrompt = messages.at(-1)!;
            assert.equal(userPrompt.role, 'user');
            assert.ok(messages.every(message => !message.reasoning_content && !message.tool_calls));
            const proposal = await context(
              () => ai().proposal.get({ id: pendingProposal.id, status: 'succeeded' }, uncached),
              instanceName,
            );
            assert.equal(String(proposal?.result?.result), String(rows[0]!.id));
            assert.deepEqual(JSON.parse(userPrompt.content!), {
              request: staged.command.text,
              confirmedAction: {
                toolName: studentCreateToolName,
                args: createArgs(index),
                result: proposal?.result,
              },
            });
            const saved = await chat.history();
            assert.equal(saved.conversation.activeRunId, null);
            assert.equal(saved.pendingProposal, null);
            assert.ok(
              saved.messages.some(
                message =>
                  String(message.runId) === String(pendingProposal.runId) &&
                  message.text.includes('Action completed:'),
              ),
            );
            assert.deepEqual(
              saved.messages
                .filter(message => String(message.runId) === String(result.id))
                .map(({ role, text }) => [role, text]),
              cutoff || timedOut ? [] : [['assistant', confirmedAnswer]],
            );
            const content = await context(
              () => training().studentContent.get({ studentId: rows[0]!.id }, uncached),
              instanceName,
            );
            assert.equal(
              content?.descriptionMarkdown,
              createArgs(index).content.descriptionMarkdown,
            );
          }
        }
        const timeoutStart = modelRequests.length;
        const timeoutCommand = { ...chat.target, requestKey: randomUUID(), text: timeoutPrompt };
        const timeout = await readStream(owner, timeoutCommand, 'chat_timeout');
        assert.equal(timeout.finish?.status, 'interrupted');
        assert.deepEqual(timeout.outcomes, completed(summary));
        assert.equal(timeout.answer, '');
        const timeoutRun = await json<DtoChatRun>(owner, 'status', timeoutCommand);
        assert.equal(timeoutRun.status, 'interrupted');
        assert.equal(timeoutRun.errorCode, 'chat_timeout');
        const afterTimeout = await chat.history();
        assert.equal(afterTimeout.conversation.activeRunId, null);
        assert.deepEqual(
          savedDialogue(
            afterTimeout.messages.filter(
              message => String(message.runId) === String(timeoutRun.id),
            ),
          ),
          [{ role: 'user', content: timeoutPrompt }],
        );
        assert.deepEqual((await readStream(owner, timeoutCommand)).finish, timeout.finish);
        assert.equal(modelRequests.length, timeoutStart + 2);
        assert.equal(timeoutReasons.length, 2);
        for (const reason of timeoutReasons) {
          assert.ok(reason instanceof DOMException);
          assert.equal(reason.name, 'TimeoutError');
          assert.match(reason.message, /Step/);
        }

        const deleteConversationIds: TableIdentity[] = [];
        try {
          grants.add('delete');
          const nativeDelete = ServiceStudent.prototype.delete;
          const deleteDispatches: string[] = [];
          t.mock.method(
            ServiceStudent.prototype,
            'delete',
            async function (this: ServiceStudent, id: TableIdentity) {
              if (
                app.ctx?.instanceName === instanceName &&
                String(app.bean.passport.currentUser?.id) === String(owner.userId) &&
                deleteIds.some(ownedId => String(ownedId) === String(id))
              ) {
                deleteDispatches.push(String(id));
              }
              return await nativeDelete.call(this, id);
            },
          );
          for (const [index, text] of deletePrompts.entries()) {
            const id = await context(async () => {
              const student = await training().student.insert({
                name: `Synthetic Student ${randomStudentSuffix()}`,
                mobile,
                level: 1,
              });
              return student.id;
            }, instanceName);
            deleteIds.push(id);
            const deleteChat = await conversation(owner);
            deleteConversationIds.push(deleteChat.target.conversationId);
            const { stream } = await deleteChat.send(text, 'zh-cn');
            assert.equal(stream.finish?.status, 'awaiting_confirmation');
            const { pendingProposal } = await deleteChat.history('zh-cn');
            assert.equal(pendingProposal?.toolName, deleteTool);
            assert.ok(pendingProposal);
            const student = () => training().student.get({ id }, uncached);
            assert.ok(await context(student, instanceName));
            const decision = {
              ...deleteChat.target,
              proposalId: pendingProposal.id,
              decision: 'confirm',
            };
            const before = modelRequests.length;
            const run = await json<DtoChatRun>(owner, 'decision', decision, 'zh-cn');
            assert.equal(run.status, index === 0 ? 'completed' : 'failed');
            assert.equal(run.errorCode, index === 0 ? null : 'chat_failed');
            assert.equal(await context(student, instanceName), undefined);
            await context(async () => {
              const stored = await training().student.get(
                { id },
                { ...uncached, disableDeleted: true },
              );
              assert.ok(stored?.deleted, 'The deleted Student still exists as a soft-deleted row');
              const proposal = await ai().proposal.get({ id: pendingProposal.id }, uncached);
              assert.equal(proposal?.status, 'succeeded');
              assert.deepEqual(proposal.result, { result: null });
              const usage = await ai().usage.get({ runId: run.id }, uncached);
              assert.equal(Number(usage?.outputTokens), 4);
            }, instanceName);
            const saved = await deleteChat.history('zh-cn');
            assert.equal(saved.conversation.activeRunId, null);
            assert.equal(saved.pendingProposal, null);
            assert.ok(saved.messages.some(message => message.text.includes('"result": null')));
            assert.deepEqual(
              saved.messages
                .filter(message => String(message.runId) === String(run.id))
                .map(message => message.text),
              index === 0 ? [deleteAnswer] : [],
            );
            assert.deepEqual(await json<DtoChatRun>(owner, 'decision', decision, 'zh-cn'), run);
            assert.equal(modelRequests.length, before + 1);
            assert.deepEqual(deleteDispatches, deleteIds.map(String));
          }
        } finally {
          // Clear the tracker before unlocking so node:test cannot restore these mocks again.
          t.mock.reset();
          grants.delete('delete');
          // The browser count scenario starts with only the original conversation.
          await context(async () => {
            for (const conversationId of deleteConversationIds) {
              await cleanupConversation(owner.userId, conversationId);
            }
          }, instanceName);
        }

        grants.delete('create');
        const savedBeforeDenied = await chat.history();
        assert.ok(
          savedBeforeDenied.messages.some(
            message => message.text === 'Synthetic read marker was returned.',
          ),
        );
        assert.ok(
          savedBeforeDenied.messages.some(message => message.text.includes('Action completed:')),
        );
        assert.ok(savedBeforeDenied.messages.some(message => message.text === confirmedAnswer));
        assert.ok(!savedBeforeDenied.messages.some(message => message.text === partialAnswer));
        const deniedStart = modelRequests.length;
        const denied = await chat.send('Describe the unavailable create Action');
        assert.deepEqual(denied.stream.outcomes, [{ tool: contract, status: 'failed' }]);
        assert.deepEqual(dialogue(modelRequests[deniedStart]!.messages), [
          ...savedDialogue(savedBeforeDenied.messages),
          { role: 'user', content: denied.command.text },
        ]);
        assert.equal((await chat.history()).pendingProposal, null);

        grants.add('select');
        const countStart = modelRequests.length;
        const count = await chat.send(countQuestion, 'en-us');
        assert.deepEqual(count.stream.outcomes, completed(contract, aggregate));
        assert.ok(
          count.stream.events.some(
            event =>
              event.type === 'data-agent-progress' &&
              event.data.tool === aggregate &&
              event.data.status === 'completed' &&
              event.data.label === 'Aggregate Students',
          ),
        );
        assert.equal(count.stream.finish?.status, 'completed');
        assert.equal(count.stream.answer, countAnswer);
        assert.equal((await chat.history()).messages.at(-1)?.text, countAnswer);
        assert.deepEqual(
          modelRequests.slice(countStart).map(request => request.maxTokens),
          [101, 101, 101],
        );
        const unreportedStart = modelRequests.length;
        const unreported = await chat.send(unreportedCountQuestion, 'zh-cn');
        assert.ok(
          unreported.stream.events.some(
            event =>
              event.type === 'data-agent-progress' &&
              event.data.tool === aggregate &&
              event.data.status === 'completed' &&
              event.data.label === '学生统计',
          ),
        );
        assert.equal(unreported.stream.answer, countAnswer);
        assert.deepEqual(
          modelRequests.slice(unreportedStart).map(request => request.maxTokens),
          [101, 101, 101],
        );
        const overBudgetStart = modelRequests.length;
        const overBudget = await chat.send(overBudgetQuestion);
        assert.equal(overBudget.stream.finish?.status, 'completed');
        assert.equal(overBudget.stream.answer, countAnswer);
        assert.deepEqual(
          modelRequests.slice(overBudgetStart).map(request => request.maxTokens),
          [101, 101, 101],
        );
        const overBudgetRun = await json<DtoChatRun>(owner, 'status', overBudget.command);
        const usage = await context(
          () => ai().usage.get({ runId: overBudgetRun.id }),
          instanceName,
        );
        assert.equal(Number(usage?.outputTokens), 110);

        await context(
          () =>
            app.scope('cabloy-ai').service.configuration.saveScene(scene, {
              aiModel: alias,
              limits: { maxInputCharacters: 32_000, maxOutputTokens: 101, maxSteps: 2 },
            }),
          instanceName,
        );
        const limitedStart = modelRequests.length;
        const limited = await readStream(
          owner,
          {
            ...chat.target,
            requestKey: randomUUID(),
            text: countQuestion,
          },
          'chat_failed',
        );
        assert.deepEqual(limited.outcomes, completed(contract, aggregate));
        assert.equal(limited.finish?.status, 'failed');
        assert.equal(limited.answer, '');
        assert.deepEqual(
          modelRequests.slice(limitedStart).map(request => request.maxTokens),
          [101, 101],
        );

        expectedBrowserCount = await context(
          async () => String(await training().student.count({}, uncached)),
          instanceName,
        );
        if (process.env.CABLOY_AI_AGENT_BROWSER_VERIFY === '1') {
          await verifyInBrowser(owner, password, seedSuffix, 'count', expectedBrowserCount);
          // Browser sign-in/logout revokes the API token for this test-owned account.
          owner.token = await context(async () => {
            const user = await app.bean.user.findOneById(owner.userId);
            const auth = await app.scope('a-auth').model.auth.get({ userId: owner.userId });
            assert.ok(user && auth);
            const roles = await app.bean.role.findAllByUserId(owner.userId);
            const jwt = await app.bean.passport.signin({ user, auth, roles });
            return jwt.accessToken;
          }, instanceName);
        }

        const pagedChat = await conversation(owner);
        const currentPrompt = 'Recall the saved transcript';
        const recentPrompts = Array.from({ length: 101 }, (_, index) => ({
          role: 'user' as const,
          content: `Saved prompt ${index + 1}`,
        }));
        const oldestPrompt = { role: 'user' as const, content: 'An older short prompt' };
        const user = (content: string) => ({ role: 'user' as const, content });
        const reply = (content: string) => ({ role: 'assistant' as const, content });
        // With a 32k step budget (8k reserved for tools), 20k of history fits, but not
        // with the old 16k budget. The next whole run does not fit even if its short prompt would.
        const includedRun = [user('Retain this long answer'), reply('x'.repeat(15_500))];
        const excludedRun = [user('Do not retain half a turn'), reply('x'.repeat(6000))];
        const current = user(currentPrompt);
        await context(async () => {
          const { conversationId } = pagedChat.target;
          const identity = { conversationId, userId: owner.userId };
          const savedRuns = [
            [oldestPrompt],
            excludedRun,
            includedRun,
            ...recentPrompts.map(prompt => [prompt]),
          ];
          const runs = await ai().run.insertBulk(
            savedRuns.map(messages => ({
              ...identity,
              sourceProposalId: null,
              requestKey: randomUUID(),
              fingerprint: '0'.repeat(64),
              status: messages.length === 2 ? 'completed' : 'interrupted',
              deadlineAt: Date.now(),
              finishedAt: Date.now(),
              aiScene: scene,
              aiProvider: compatibleTestProvider,
              aiModel: alias,
              modelId,
            })),
          );
          await ai().message.insertBulk(
            runs.flatMap(({ id: runId }, index) =>
              savedRuns[index]!.map(({ role, content }) => ({
                ...identity,
                runId,
                role,
                text: content,
              })),
            ),
          );
        }, instanceName);
        assert.deepEqual(
          savedDialogue((await pagedChat.history()).messages),
          recentPrompts.slice(1),
        );
        const pagedStart = modelRequests.length;
        const paged = await pagedChat.send(currentPrompt);
        assert.equal(paged.stream.finish?.status, 'completed');
        assert.deepEqual(dialogue(modelRequests[pagedStart]!.messages), [
          ...includedRun,
          ...recentPrompts,
          current,
        ]);

        await context(
          () =>
            app.scope('cabloy-ai').service.configuration.saveScene(scene, {
              aiModel: alias,
              limits: { maxInputCharacters: 8000, maxSteps: 2 },
            }),
          instanceName,
        );
        const oversizedStart = modelRequests.length;
        const oversized = await readStream(
          owner,
          {
            ...pagedChat.target,
            requestKey: randomUUID(),
            text: oversizedFollowup,
          },
          'chat_failed',
        );
        assert.equal(oversized.finish?.status, 'failed');
        assert.deepEqual(oversized.outcomes, completed(loadSkillToolName));
        // The current prompt can use the headroom reserved against optional history.
        assert.deepEqual(
          modelRequests.slice(oversizedStart).map(request => dialogue(request.messages)),
          [[user(oversizedFollowup)]],
        );

        const responsesModelId = 'gpt-4o-mini';
        const responsesAlias = `${alias}-responses`;
        const answer = `当前共有 ${expectedBrowserCount} 名学生。`;
        const fragments = (id: string, index: number, text: string) => [
          {
            type: 'response.output_item.added',
            output_index: index,
            item: { type: 'message', id },
          },
          { type: 'response.output_text.delta', item_id: id, output_index: index, delta: text },
          { type: 'response.output_item.done', output_index: index, item: { type: 'message', id } },
        ];
        const callItem = {
          type: 'function_call',
          id: 'fc_student_count',
          call_id: 'call_student_count',
          name: aggregate,
          arguments: JSON.stringify({ aggrs: { count: ['*'] } }),
        };
        const requests: Array<{ store?: boolean; input: Record<string, unknown>[] }> = [];
        const unregisterResponses = registerResponsesTestFetch(
          responsesModelId,
          async (_input, init) => {
            const body = JSON.parse(String(init?.body)) as (typeof requests)[number];
            requests.push(body);
            if (body.input.some(item => item.type === 'item_reference')) {
              return Response.json(
                { error: { message: 'Stored items unavailable' } },
                { status: 502 },
              );
            }
            const first = requests.length === 1;
            const events = [
              {
                type: 'response.created',
                response: { id: `resp_${requests.length}`, created_at: 1, model: responsesModelId },
              },
              ...(first
                ? [
                    ...fragments('msg_preliminary', 0, '正在查询学生人数。'),
                    { type: 'response.output_item.added', output_index: 1, item: callItem },
                    {
                      type: 'response.output_item.done',
                      output_index: 1,
                      item: { ...callItem, status: 'completed' },
                    },
                  ]
                : fragments('msg_final', 0, answer)),
              { type: 'response.completed', response: {} },
            ];
            return new Response(
              events.map(event => `data: ${JSON.stringify(event)}\n\n`).join(''),
              {
                headers: { 'content-type': 'text/event-stream' },
              },
            );
          },
        );
        try {
          await context(async () => {
            const configuration = app.scope('cabloy-ai').service.configuration;
            responsesModelRowId = (
              await configuration.saveModel(responsesAlias, {
                provider: responsesTestProvider,
                modelId: responsesModelId,
              })
            ).id;
            await configuration.saveScene(scene, { aiModel: responsesAlias });
          }, instanceName);
          const responsesChat = await conversation(owner);
          const { stream, command } = await responsesChat.send(browserCountQuestion);
          assert.deepEqual(stream.outcomes, completed(aggregate));
          assert.equal(stream.finish?.status, 'completed');
          assert.equal(stream.answer, answer);
          assert.equal(requests.length, 2);
          assert.ok(requests.every(body => body.store === false));
          const continuation = requests[1]!.input;
          assert.ok(
            continuation.some(
              item => item.role === 'assistant' && item.content === '正在查询学生人数。',
            ),
          );
          assert.deepEqual(continuation.slice(-2), [
            {
              type: 'function_call',
              call_id: callItem.call_id,
              name: aggregate,
              arguments: callItem.arguments,
            },
            {
              type: 'function_call_output',
              call_id: callItem.call_id,
              output: JSON.stringify({ count_all: expectedBrowserCount }),
            },
          ]);
          const { status, errorCode } = await json<DtoChatRun>(owner, 'status', {
            ...responsesChat.target,
            requestKey: command.requestKey,
          });
          assert.deepEqual({ status, errorCode }, { status: 'completed', errorCode: null });
          const saved = await responsesChat.history();
          assert.equal(saved.conversation.activeRunId, null);
          assert.deepEqual(
            saved.messages.map(message => message.text),
            [browserCountQuestion, answer],
          );
        } finally {
          unregisterResponses();
        }

        await context(async () => {
          await app.scope('cabloy-ai').service.configuration.saveScene(scene, {
            aiModel: alias,
            limits: { maxOutputTokens: 1, maxSteps: 6 },
          });
        }, instanceName);
        const lowBudgetStart = modelRequests.length;
        const lowBudget = await chat.send('Tool-enabled turn with a one-token step cap');
        assert.equal(lowBudget.stream.finish?.status, 'completed');
        assert.equal(modelRequests.length, lowBudgetStart + 1);
        assert.equal(modelRequests[lowBudgetStart]!.maxTokens, 1);
        assert.ok(modelRequests[lowBudgetStart]!.names.includes(summary));

        await context(async () => {
          assert.ok(owner.roleId);
          await app.scope('home-user').model.role.update({ id: owner.roleId, siteIds: ['web'] });
        }, instanceName);
        const textOnly = await chat.send('Text-only turn with the same output budget');
        assert.equal(textOnly.stream.finish?.status, 'completed');
        assert.equal(textOnly.stream.answer, 'Ordinary Chat answer.');
        assert.deepEqual(
          modelRequests
            .slice(lowBudgetStart + 1)
            .map(({ names, maxTokens }) => ({ names, maxTokens })),
          [{ names: [], maxTokens: 1 }],
        );
        assert.deepEqual(dialogue(modelRequests[lowBudgetStart + 1]!.messages), [
          { role: 'user', content: textOnly.command.text },
        ]);
      } catch (error) {
        throw transportError ?? error;
      } finally {
        removePolicy?.();
        unregisterTransport();
        await context(async () => {
          if (sceneId != null) await ai().aiScene.deleteById(sceneId);
          if (responsesModelRowId != null) await ai().aiModel.deleteById(responsesModelRowId);
          if (modelRowId != null) await ai().aiModel.deleteById(modelRowId);
          for (const id of deleteIds) {
            await training().student.deleteById(id, { disableDeleted: true });
          }
        }, instanceName);
        await cleanup(actors, [...suffixes, seedSuffix], instanceName);
      }
    },
  );

  it('does not use a stale systemAdmin snapshot for native Action authorization', async () => {
    const actors: Actor[] = [];
    const instanceName = 'shareTest';
    const summary = 'training-student_student_summary';
    try {
      const owner = await createActor(actors, undefined, instanceName);
      await context(async () => {
        await app.bean.passport.checkAuthToken(owner.token);
        const passport = app.bean.passport.current;
        assert.ok(passport);
        // Simulate a request that acquired its Passport just before an administrator was demoted.
        const admin = await app.bean.role.findOneByName('systemAdmin');
        assert.ok(admin);
        await app.bean.passport.setCurrent({ ...passport, roles: [...passport.roles!, admin] });
        const stalePassport = app.bean.passport.current;
        assert.equal(await app.bean.passport.isSystemAdmin(), true);
        const agent = app.scope('cabloy-ai').service.agent;
        const catalog = await agent.catalog(ssrSiteId);
        assert.ok(await catalog.visibleTool(summary));
        assert.equal(await agent.canDisclose(ssrSiteId, owner.userId), true);
        await agent.withActor(ssrSiteId, owner.userId, async () => {
          assert.equal(await app.bean.passport.isSystemAdmin(), false);
          assert.equal(await catalog.visibleTool(summary), undefined);
        });
        assert.equal(app.bean.passport.current, stalePassport);
      }, instanceName);
    } finally {
      await cleanup(actors);
    }
  });

  it('answers directly, reads fresh catalog facts, and replays without MCP exchanges or personal grants', async () => {
    const release = await acquireTestLock('test-mcp');
    const actors: Actor[] = [];
    try {
      const before = mcpTransportSnapshot(app)?.contexts ?? 0;
      const owner = await createActor(actors);
      const chat = await conversation(owner);
      const expectedHistory: string[] = [];
      const turn = async (text: string, answer: string, ...tools: string[]) => {
        const result = await chat.send(text);
        assert.equal(result.stream.answer, answer);
        assert.deepEqual(result.stream.outcomes, completed(...tools));
        assert.equal(result.stream.finish?.status, 'completed');
        expectedHistory.push(text, answer);
        return result;
      };
      await turn('[chat-direct] Welcome.', 'AI test response: [chat-direct] Welcome.');
      await turn(
        '[catalog-list] Find matching products.',
        '1. Wireless Headphones\n2. Laptop\n3. TypeScript Handbook',
        contract,
        chatCatalogTools.search,
      );
      await turn('[chat-restate] What was first?', 'The first result was Wireless Headphones.');
      const { command, stream } = await turn(
        '[catalog-followup] Which category?',
        'Wireless Headphones is in Electronics.',
        contract,
        chatCatalogTools.search,
        chatCatalogTools.detail,
      );
      const replay = await readStream(owner, command);
      assert.deepEqual(
        replay.events.map(event => event.type),
        ['start', 'finish'],
      );
      assert.deepEqual(replay.finish, stream.finish);
      assert.deepEqual(
        (await chat.history()).messages.map(message => message.text),
        expectedHistory,
      );
      assert.equal(mcpTransportSnapshot(app)?.contexts ?? 0, before);
      assert.equal(
        (
          await context(() =>
            app.scope('mcp-auth').model.authorization.select({
              where: { userId: owner.userId, issuanceKind: 'personal' },
            }),
          )
        ).length,
        0,
      );
    } finally {
      try {
        await cleanup(actors);
      } finally {
        release();
      }
    }
  });

  it('prepares only named local tools and keeps selected writes behind review', async () => {
    const { getEffectCount, restoreEffectCount } = await import('vona-module-test-mcp');
    const release = await acquireTestLock('test-mcp');
    const actors: Actor[] = [];
    const before = getEffectCount();
    try {
      const owner = await createActor(actors);
      await context(async () => {
        await app.bean.passport.checkAuthToken(owner.token);
        const scope = app.scope('cabloy-ai');
        const { limits } = await scope.service.configuration.create('cabloy-ai:default');
        const prepare = (toolNames?: readonly string[], skillPaths?: readonly string[]) =>
          scope.service.agent.prepareTools({
            siteId: ssrSiteId,
            userId: owner.userId,
            toolNames,
            skillPaths,
            limits,
            deadlineAt: Date.now() + limits.stepTimeoutMs,
            signal: new AbortController().signal,
          });
        const emit = () => {};
        assert.equal(await prepare([]), undefined);
        const defaults = await (await prepare())?.(emit);
        assert.ok(defaults?.options.tools?.[chatCatalogTools.search]);
        assert.equal(defaults.options.maxSteps, 10);
        const readOnly = [chatCatalogTools.search];
        const queryPath = app.util.getAssetPathPhysical(
          'cabloy-ai',
          'skills',
          `${querySkill}/SKILL.md`,
        );
        const temp = await mkdtemp(join(tmpdir(), 'cabloy-chat-skills-'));
        try {
          const invalid = join(temp, 'invalid.md');
          const lazy = join(temp, 'lazy.md');
          await writeFile(invalid, '---\nname: invalid\n---\n# Missing description');
          const header = '---\nname: lazy-skill\ndescription: Test Skill metadata\n---\n';
          await writeFile(lazy, `${header}# Initial body`);
          for (const [paths, message] of [
            [[invalid], 'CHAT_SKILL_INVALID'],
            [[queryPath, queryPath], 'CHAT_SKILL_DUPLICATE_NAME'],
          ] as const) {
            const activate = await prepare(readOnly, paths);
            assert.ok(activate);
            await assert.rejects(() => activate(emit), { message });
          }

          const readAgent = await (await prepare(readOnly, [queryPath, lazy]))?.(emit);
          assert.ok(readAgent?.options.prepareStep);
          const scene = { role: 'system' as const, content: 'Keep the scene instructions.' };
          const first = await readAgent.options.prepareStep({
            stepNumber: 0,
            steps: [],
            messages: [],
            instructions: scene,
            initialInstructions: scene,
          });
          assert.deepEqual(first?.activeTools, [
            chatCatalogTools.search,
            loadSkillToolName,
            contract,
          ]);
          assert.ok(Array.isArray(first?.instructions));
          assert.deepEqual(first.instructions[0], scene);
          const firstHost = first.instructions[1]!.content;
          assert.match(firstHost, /cabloy-mcp-query: Find, filter/);
          assert.match(firstHost, /lazy-skill: Test Skill metadata/);
          assert.doesNotMatch(firstHost, /cabloy-mcp-mutations|# Initial body/);
          const load = readAgent.options.tools?.[loadSkillToolName]?.execute;
          assert.ok(load);
          const loadSkill = (skill: string) =>
            load({ skill }, { toolCallId: 'skill', messages: [], context: undefined });
          for (const name of ['cabloy-mcp-mutations', lazy]) {
            assert.deepEqual(await loadSkill(name), { error: 'tool_unavailable' });
          }
          await writeFile(lazy, `${header}# Guidance read on demand`);
          assert.deepEqual(await loadSkill('lazy-skill'), {
            skill: 'lazy-skill',
            guidance: '# Guidance read on demand',
          });
          const next = await readAgent.options.prepareStep({
            stepNumber: 1,
            steps: [],
            messages: [],
            instructions: first.instructions,
            initialInstructions: scene,
          });
          assert.ok(Array.isArray(next?.instructions));
          assert.equal(next.instructions.length, 2);
          assert.deepEqual(next.instructions[0], scene);
          assert.doesNotMatch(
            next.instructions[1]!.content,
            /Available Chat Skills|Guidance read on demand/,
          );
        } finally {
          await rm(temp, { recursive: true, force: true });
        }
        for (const name of ['unknown_chat_tool', 'mcp_test_action_semantic']) {
          const activate = await prepare([effectToolName, name]);
          assert.ok(activate);
          await assert.rejects(() => activate(emit), { message: 'CHAT_TOOL_UNAVAILABLE' });
        }

        const selected = await (await prepare([effectToolName, effectToolName], []))?.(emit);
        const tools = selected?.options.tools;
        const prepareStep = selected?.options.prepareStep;
        assert.ok(selected && tools && prepareStep);
        assert.deepEqual(Object.keys(tools), [effectToolName, contract, loadSkillToolName]);
        const scene = 'Test scene.';
        const first = await prepareStep({
          stepNumber: 0,
          steps: [],
          messages: [],
          instructions: scene,
          initialInstructions: scene,
        });
        assert.deepEqual(first?.activeTools, [effectToolName, loadSkillToolName, contract]);
        assert.ok(typeof first?.instructions === 'string');
        for (const name of skillNames) assert.ok(first.instructions.includes(`- ${name}: `));
        const call = (name: string, args: Record<string, unknown>) => {
          const execute = tools[name]?.execute;
          assert.ok(execute);
          return execute(args, { toolCallId: name, messages: [], context: undefined });
        };
        assert.deepEqual(
          await call(contract, { tool: chatCatalogTools.search, section: 'input' }),
          { error: 'tool_unavailable' },
        );
        const args = { params: { label: 'synthetic-chat' }, body: { amount: 2, note: null } };
        const prerequisitesMissing = { error: 'load_tool_contracts_in_an_earlier_step' };
        assert.deepEqual(await call(effectToolName, args), prerequisitesMissing);
        await call(contract, { tool: effectToolName, section: 'input' });
        await prepareStep({
          stepNumber: 1,
          steps: [],
          messages: [],
          instructions: first.instructions,
          initialInstructions: scene,
        });
        assert.deepEqual(await call(effectToolName, args), prerequisitesMissing);
        await call(contract, { tool: effectToolName, section: 'output' });
        assert.deepEqual(await call(effectToolName, args), prerequisitesMissing);
        await prepareStep({
          stepNumber: 2,
          steps: [],
          messages: [],
          instructions: first.instructions,
          initialInstructions: scene,
        });
        assert.deepEqual(await call(effectToolName, args), { status: 'awaiting_user_review' });
        assert.deepEqual(selected.proposal(), {
          controller: 'test-mcp.controller.toolFixture',
          action: 'effect',
          toolName: effectToolName,
          args,
        });
        assert.equal(getEffectCount(), before);
      });
    } finally {
      try {
        restoreEffectCount(before);
        await cleanup(actors);
      } finally {
        release();
      }
    }
  });

  it('guides image preparation through earlier contract and policy steps', async () => {
    const actors: Actor[] = [];
    try {
      const owner = await createActor(actors);
      await context(async () => {
        await app.bean.passport.checkAuthToken(owner.token);
        const scope = app.scope('cabloy-ai');
        const { limits } = await scope.service.configuration.create('cabloy-ai:default');
        const draftId = randomUUID();
        const activate = await scope.service.agent.prepareTools({
          siteId: ssrSiteId,
          userId: owner.userId,
          limits,
          deadlineAt: Date.now() + limits.stepTimeoutMs,
          signal: new AbortController().signal,
          imageDraftId: draftId,
          toolNames: [imagePolicyToolName, uploadImageToolName, studentCreateToolName],
        });
        const agent = await activate?.(() => {});
        assert.ok(agent?.options.prepareStep && agent.options.tools);
        const { prepareStep, tools } = agent.options;
        const step = (stepNumber: number) =>
          prepareStep({
            stepNumber,
            steps: [],
            messages: [],
            instructions: '',
            initialInstructions: '',
          });
        const call = (name: string, args: Record<string, unknown>) => {
          const execute = tools[name]?.execute;
          assert.ok(execute);
          // Match streamAgent: tool payloads are native JSON, not HTTP query values.
          return runWithZodQueryCoercion(false, () =>
            execute(args, { toolCallId: name, messages: [], context: undefined }),
          );
        };
        await step(0);
        const loaded = (await call(loadSkillToolName, { skill: imageSkillName })) as {
          skill: string;
          guidance: string;
        };
        assert.equal(loaded.skill, imageSkillName);
        assert.match(
          loaded.guidance,
          /section `input-output` per selected tool in the same model step[\s\S]*In a model step after loading the Skill and retrieving the contracts, call `a-image_image_getUploadPolicy`[\s\S]*In the next model step, after receiving those reads, call the Chat-only `cabloy_prepare_image` on its own/,
        );

        const imageScene = 'training-student:studentImage';
        const create = { tool: studentCreateToolName, field: 'imageId', args: imageStudentArgs };
        const prepare = () => call(prepareImageToolName, { imageScene, create });
        const readPolicy = async () => {
          const result = (await call(imagePolicyToolName, { imageScene })) as {
            imageScene: string;
          };
          assert.equal(result.imageScene, imageScene);
        };
        const expectRejection = (result: unknown, error: string) => {
          assert.ok(result && typeof result === 'object' && 'error' in result);
          assert.equal(result.error, error);
          assert.ok('guidance' in result && typeof result.guidance === 'string' && result.guidance);
          assert.equal(agent.proposal(), undefined);
          assert.equal(agent.hasFailed(), false);
          return result.guidance;
        };
        await step(1);
        expectRejection(await prepare(), 'load_image_contracts');
        for (const tool of [imagePolicyToolName, uploadImageToolName, studentCreateToolName]) {
          const input = await call(contract, { tool, section: 'input' });
          const output = await call(contract, { tool, section: 'output' });
          assert.ok(input && typeof input === 'object' && 'schema' in input);
          assert.ok(output && typeof output === 'object' && 'schema' in output);
          assert.deepEqual(await call(contract, { tool, section: 'input-output' }), {
            input: { ...input, tool, section: 'input', contractVersion: 1 },
            output: { ...output, tool, section: 'output', contractVersion: 1 },
          });
        }
        await readPolicy();
        await step(2);
        assert.match(expectRejection(await prepare(), 'read_image_policy'), /getUploadPolicy/);
        await readPolicy();
        expectRejection(await prepare(), 'wait_for_image_policy');
        assert.equal(agent.hasRejectedTool(), true);
        const students = () => training().student.select({ where: imageStudentArgs }, uncached);
        const images = () =>
          app.scope('a-image').model.image.select({ where: { imageScene } }, uncached);
        const before = [(await students()).length, (await images()).length];
        const ready = await step(3);
        assert.ok(ready?.activeTools?.includes(prepareImageToolName));
        assert.ok(!ready?.activeTools?.includes(uploadImageToolName));
        assert.ok(!ready?.activeTools?.includes(studentCreateToolName));
        expectRejection(
          await call(prepareImageToolName, { imageScene, create: { ...create, field: 'image' } }),
          'image_create_slot_mismatch',
        );
        expectRejection(
          await call(prepareImageToolName, { imageScene, create: { ...create, args: {} } }),
          'image_create_args_invalid',
        );
        assert.deepEqual(await prepare(), { status: 'awaiting_user_review' });
        const candidate = agent.proposal();
        assert.equal(candidate?.toolName, uploadImageToolName);
        assert.equal(candidate?.image?.draftId, draftId);
        assert.equal(candidate?.image?.policy.imageScene, imageScene);
        assert.deepEqual(candidate?.image?.create, {
          ...create,
          controller: 'training-student.controller.student',
          action: 'create',
          grouped: false,
        });
        assert.deepEqual([(await students()).length, (await images()).length], before);
      });
    } finally {
      await cleanup(actors);
    }
  });

  it('confirms a nested tool proposal and persists its object result without replaying the effect', async () => {
    const { getEffectCount, restoreEffectCount } = await import('vona-module-test-mcp');
    const release = await acquireTestLock('test-mcp');
    const actors: Actor[] = [];
    const before = getEffectCount();
    try {
      const owner = await createActor(actors);
      const chat = await conversation(owner);
      const unavailable = await chat.send('[chat-unadmitted-tool]');
      assert.equal(unavailable.stream.answer, 'The tool is unavailable.');
      assert.deepEqual(unavailable.stream.outcomes, [{ tool: contract, status: 'failed' }]);

      const { stream } = await chat.send('[chat-effect]');
      assert.equal(stream.finish?.status, 'awaiting_confirmation');
      assert.equal(getEffectCount(), before);
      const { pendingProposal } = await chat.history();
      assert.ok(pendingProposal);
      assert.equal(pendingProposal.toolName, effectToolName);
      assert.equal(pendingProposal.displayLabel, undefined);
      assert.deepEqual(
        Object.fromEntries(
          pendingProposal.preview.map(({ field, value }) => [field, JSON.parse(value)]),
        ),
        {
          params: { label: 'synthetic-chat' },
          body: { amount: 2, note: null },
        },
      );
      const decision = { ...chat.target, proposalId: pendingProposal.id, decision: 'confirm' };
      const result = await json<DtoChatRun>(owner, 'decision', decision);
      assert.equal(result.status, 'completed');
      assert.equal(result.errorCode, null);
      assert.deepEqual(await json<DtoChatRun>(owner, 'decision', decision), result);
      assert.equal(getEffectCount(), before + 2);
      const proposal = await context(() => ai().proposal.get({ id: pendingProposal.id }, uncached));
      assert.equal(proposal?.status, 'succeeded');
      assert.deepEqual(proposal?.result, {
        count: before + 2,
        label: 'synthetic-chat',
        note: null,
      });
      const history = await chat.history();
      assert.ok(
        history.messages.some(message =>
          message.text.includes(`Action completed: \`${effectToolName}\`.`),
        ),
      );
    } finally {
      try {
        restoreEffectCount(before);
        await cleanup(actors);
      } finally {
        release();
      }
    }
  });

  it('parks an exact proposal and commits only one Student across competing and replayed decisions', async () => {
    const actors: Actor[] = [];
    const suffix = randomStudentSuffix();
    try {
      const owner = await createActor(actors);
      const other = await createActor(actors);
      const chat = await conversation(owner);
      const early = await chat.send(`[student-early ${suffix} ${mobile} 2]`);
      assert.deepEqual(early.stream.outcomes, [
        ...completed(contract, contract),
        { tool: studentCreateToolName, status: 'failed' },
      ]);
      assert.equal((await chat.history()).pendingProposal, null);
      const invalid = await chat.send(`[student-invalid ${suffix} ${mobile} 2]`);
      assert.equal(invalid.stream.finish?.status, 'completed');
      assert.deepEqual(invalid.stream.outcomes.at(-1), {
        tool: studentCreateToolName,
        status: 'failed',
      });
      assert.equal((await chat.history()).pendingProposal, null);
      const { command, stream } = await chat.send(`[student-create ${suffix} ${mobile} 2]`);
      assert.equal(stream.answer, '');
      assert.equal(stream.finish?.status, 'awaiting_confirmation');
      assert.deepEqual(stream.outcomes, [
        ...completed(loadSkillToolName, contract, contract),
        { tool: studentCreateToolName, status: 'waiting' },
      ]);
      const pendingHistory = await chat.history();
      const { pendingProposal } = pendingHistory;
      assert.ok(pendingProposal);
      assert.deepEqual(
        pendingHistory.messages
          .filter(message => String(message.runId) === String(pendingProposal.runId))
          .map(({ role, text }) => [role, text]),
        [['user', command.text]],
      );
      assert.equal(pendingProposal.toolName, studentCreateToolName);
      assert.deepEqual(
        Object.fromEntries(pendingProposal.preview.map(({ field, value }) => [field, value])),
        {
          name: `Synthetic Student ${suffix}`,
          mobile,
          level: '2',
        },
      );
      const state = await json<DtoChatRun>(owner, 'status', command);
      assert.equal(state.status, 'awaiting_confirmation');
      assert.deepEqual(state.pendingProposal, pendingProposal);
      const decision: DtoChatDecision = {
        ...chat.target,
        proposalId: pendingProposal.id,
        decision: 'confirm',
      };
      await assertDenied(other, decision, 404);
      await assertDenied(owner, { ...decision, ssrSiteId: 'web' }, 404);
      const passport = await context(async () => {
        await app.bean.passport.checkAuthToken(owner.token);
        assert.ok(app.bean.passport.current?.auth);
        return app.bean.passport.current;
      });
      const decide = () => app.scope('cabloy-ai').service.proposal.decide(owner.userId, decision);
      const notFound = (error: unknown) => (error as { status?: number }).status === 404;
      await context(async () => {
        await app.bean.passport.setCurrent({
          ...passport,
          auth: { ...passport.auth!, id: other.authId! },
        });
        assert.equal(
          (
            await app
              .scope('cabloy-ai')
              .service.conversation.history(owner.userId, ssrSiteId, chat.target.conversationId)
          ).pendingProposal,
          null,
        );
        await assert.rejects(decide, notFound);
      });
      await app.bean.executor.mockCtx(
        async () => {
          await app.bean.passport.setCurrent(passport);
          await assert.rejects(decide, notFound);
        },
        { instanceName: 'shareTest' as any },
      );
      const extra = await request(owner, 'decision', {
        ...decision,
        args: pendingProposal.preview,
      });
      assert.ok([400, 422].includes(extra.status), 'decision rejects replacement arguments');
      await extra.text();
      assert.equal((await students(suffix)).length, 0, 'no Student exists before confirmation');

      // Each concurrent HTTP operation owns a separate authenticated request context.
      const results = await Promise.all([
        json<DtoChatRun>(owner, 'decision', decision),
        json<DtoChatRun>(owner, 'decision', decision),
      ]);
      for (const { status, errorCode } of results) {
        assert.ok(['confirming', 'running', 'completed'].includes(status), status);
        assert.equal(errorCode, null);
      }
      const replay = await json<DtoChatRun>(owner, 'decision', decision);
      assert.equal(replay.status, 'completed');
      assert.equal(replay.errorCode, null);
      assert.notEqual(String(replay.id), String(pendingProposal.runId));
      assert.notEqual(replay.requestKey, command.requestKey);
      assert.ok(results.some(result => result.status === 'completed' && result.id === replay.id));
      assert.deepEqual(await json<DtoChatRun>(owner, 'decision', decision), replay);
      await assertCreated(owner, suffix);
      const [row] = await students(suffix);
      const history = await chat.history();
      assert.deepEqual(
        history.messages
          .filter(message => String(message.runId) === String(replay.id))
          .map(({ role, text }) => [role, text]),
        [
          [
            'assistant',
            `[Open student record](/rest/resource/training-student%3Astudent/${row!.id})`,
          ],
        ],
      );
      await context(async () => {
        const where = {
          conversationId: decision.conversationId,
          userId: owner.userId,
          sourceProposalId: pendingProposal.id,
        };
        const children = await ai().run.select({ where }, uncached);
        assert.deepEqual(
          children.map(child => String(child.id)),
          [String(replay.id)],
        );
        const usage = await ai().usage.select(
          { where: { runId: replay.id, userId: owner.userId } },
          uncached,
        );
        assert.equal(usage.length, 1);
        assert.equal(Number(usage[0]!.outputTokens), 12, 'three fresh model calls');
      });
    } finally {
      await cleanup(actors, [suffix]);
    }
  });

  it('keeps the Action receipt when the continuation fails or an admitted child expires', async () => {
    const actors: Actor[] = [];
    const suffix = randomStudentSuffix();
    try {
      const owner = await createActor(actors);
      const chat = await conversation(owner);
      await chat.send(`[student-create ${suffix} ${mobile} 2] [continuation-error]`);
      const { pendingProposal } = await chat.history();
      assert.ok(pendingProposal);
      const command = { ...chat.target, proposalId: pendingProposal.id, decision: 'confirm' };
      const failed = await json<DtoChatRun>(owner, 'decision', command, 'zh-cn');
      assert.equal(failed.status, 'failed');
      assert.equal(failed.errorCode, 'chat_failed');
      assert.deepEqual(await json<DtoChatRun>(owner, 'decision', command), failed);
      const [row] = await students(suffix);
      assert.ok(row);
      const proposal = await context(() => ai().proposal.get({ id: pendingProposal.id }, uncached));
      assert.equal(proposal?.status, 'succeeded');
      assert.equal(String(proposal.result?.result), String(row.id));
      const history = await chat.history();
      assert.equal(history.conversation.activeRunId, null);
      assert.equal(history.messages.at(-1)?.text, localizedStudentReceipt(proposal.result));

      // Model the persisted state of a lost continuation owner; never dispatch again.
      await context(async () => {
        await ai().usage.delete(
          { runId: failed.id, userId: owner.userId },
          { disableDeleted: true },
        );
        await ai().run.update({
          id: failed.id,
          status: 'running',
          deadlineAt: Date.now() - 1,
          finishedAt: null,
          errorCode: null,
        });
        await ai().conversation.update({ id: chat.target.conversationId, activeRunId: failed.id });
      });
      const expired = await json<DtoChatRun>(owner, 'decision', command);
      assert.equal(expired.id, failed.id);
      assert.equal(expired.status, 'interrupted');
      assert.equal(expired.errorCode, 'chat_timeout');
      const reconciled = await chat.history();
      assert.equal(reconciled.conversation.activeRunId, null);
      assert.deepEqual(reconciled.messages, history.messages);
      assert.equal((await students(suffix)).length, 1);
    } finally {
      await cleanup(actors, [suffix]);
    }
  });

  it('does not write on rejection, expiry, a stranded claim, or revoked Site admission', async () => {
    const actors: Actor[] = [];
    const suffixes: string[] = [];
    try {
      const owner = await createActor(actors);
      const chat = await conversation(owner);
      for (const outcome of ['rejected', 'expired', 'unknown', 'unavailable'] as const) {
        const suffix = randomUUID();
        suffixes.push(suffix);
        await chat.send(`[student-create ${suffix} ${mobile} 2]`);
        const { pendingProposal } = await chat.history();
        assert.ok(pendingProposal);
        if (outcome === 'expired') {
          await context(() =>
            ai().proposal.update({ id: pendingProposal.id, expiresAt: Date.now() - 1 }),
          );
          assert.equal((await chat.history()).pendingProposal, null, 'reconcile after expiry');
        } else if (outcome === 'unknown') {
          // Simulate a lost dispatcher after the committed claim, without dispatching the Action.
          await context(async () => {
            await ai().proposal.update({ id: pendingProposal.id, status: 'claimed' });
            await ai().run.update({
              id: pendingProposal.runId,
              status: 'confirming',
              deadlineAt: Date.now() - 1,
            });
          });
          assert.equal(
            (await chat.history()).pendingProposal,
            null,
            'never reopen an expired claim',
          );
        } else if (outcome === 'unavailable') {
          await context(async () => {
            const role = await app.scope('home-user').model.role.insert({
              name: `ai-chat-${randomUUID()}`,
              title: 'Chat without Admin Site admission',
              siteIds: ['web'],
              aiChatAccess: true,
            });
            owner.roleId = role.id;
            await app.bean.role.replaceUserRoleIds(owner.userId, [role.id]);
          });
        }
        const result = await json<DtoChatRun>(owner, 'decision', {
          ...chat.target,
          proposalId: pendingProposal.id,
          decision: outcome === 'rejected' ? 'reject' : 'confirm',
        });
        assert.equal(result.status, 'completed');
        assert.equal(result.errorCode, `chat_proposal_${outcome}`);
        assert.equal((await students(suffix)).length, 0);
        assert.equal((await chat.history()).pendingProposal, null);
      }
      const text = '[chat-revoked-context] Write a brief thank-you note.';
      const revoked = await chat.send(text);
      assert.deepEqual(revoked.stream.outcomes, []);
      assert.equal(revoked.stream.answer, `AI test response: ${text}`);
    } finally {
      await cleanup(actors, suffixes);
    }
  });

  it(
    'recovers the confirmation card on reload and saves the acknowledged Student receipt',
    {
      skip: process.env.CABLOY_AI_AGENT_BROWSER_VERIFY !== '1',
      timeout: 180_000,
    },
    async () => {
      const actors: Actor[] = [];
      const suffix = randomUUID().replaceAll('-', '');
      try {
        const password = randomUUID();
        const owner = await createActor(actors, password);
        await verifyInBrowser(owner, password, suffix, 'proposal');
        // Browser login/logout may revoke our original JWT; assert persisted results directly.
        await context(async () => {
          const [proposal] = await ai().proposal.select(
            { where: { userId: owner.userId, status: 'succeeded' } },
            uncached,
          );
          assert.ok(proposal);
          const [row] = await training().student.select(
            { where: { name: `Synthetic Student ${suffix}` } },
            uncached,
          );
          assert.ok(row);
          assert.equal(String(row.id), String(proposal.result?.result));
          const messages = await ai().message.select({
            where: { runId: proposal.runId, userId: owner.userId, role: 'assistant_tool' },
          });
          assert.deepEqual(
            messages.map(item => item.text),
            [studentReceipt(proposal.result)],
          );
        });
        assert.equal((await students(suffix)).length, 1);
      } finally {
        await cleanup(actors, [suffix]);
      }
    },
  );

  it('replaces a Student photo only after separate upload and full-update confirmations', async t => {
    const actors: Actor[] = [];
    const studentIds: TableIdentity[] = [];
    const imageIds: TableIdentity[] = [];
    const suffix = randomStudentSuffix(24);
    const subject = {
      name: `Image replacement subject ${suffix}`,
      score: 91,
      description: 'Existing subject',
    };
    const record = {
      name: `Image replacement record ${suffix}`,
      description: 'Existing training record',
      subjectCount: 1,
      totalScore: 91,
      averageScore: 91,
      trainingTime: new Date('2026-06-15T09:30:00.000Z'),
    };
    const student = {
      name: `Synthetic Student Image-${suffix}`,
      mobile: imageReplacementMobile,
      level: 2,
      content: { descriptionMarkdown: `# Kept Student notes\n\n${suffix}` },
    };
    const emptyStudent = {
      name: `Synthetic Student Empty-${suffix}`,
      mobile: imageReplacementMobile,
      level: 1,
      content: { descriptionMarkdown: '' },
      trainingRecords: [],
    };
    const dimensions = { width: 512, height: 512 };
    const photo = (background: string) =>
      sharp({ create: { ...dimensions, channels: 3, background } })
        .jpeg()
        .toBuffer();
    const directory = await mkdtemp(join(tmpdir(), 'chat-image-replace-'));
    try {
      const owner = await createActor(actors, undefined, '', true);
      const filename = `original-${suffix}.jpg`;
      const file = join(directory, filename);
      const originalBytes = await photo('#4263eb');
      const replacementBytes = await photo('#087f5b');
      await writeFile(file, originalBytes);
      const { id, otherId, originalImageId } = await context(async () => {
        const image = await app.bean.image.upload(
          'image-native:native',
          { file, filename, contentType: 'image/jpeg', public: true },
          { imageScene: studentImageScene },
        );
        imageIds.push(image.id);
        const service = app.scope('training-student').service.student;
        const { id } = await service.create({
          ...student,
          imageId: image.id,
          trainingRecords: [{ ...record, trainingRecordSubjects: [subject] }],
        });
        studentIds.push(id);
        const { id: otherId } = await service.create(emptyStudent);
        studentIds.push(otherId);
        return { id, otherId, originalImageId: image.id };
      });
      const stored = (targetId = id) =>
        context(async () => {
          const row = await training().student.getById(targetId, {
            ...uncached,
            include: {
              content: true,
              contentHtml: true,
              trainingRecords: { include: { trainingRecordSubjects: true } },
            },
          });
          assert.ok(row);
          const { name, level, mobile, content, contentHtml, trainingRecords, imageId } = row;
          return {
            id: row.id,
            name,
            level,
            mobile,
            content,
            contentHtml,
            trainingRecords,
            imageId,
          };
        });
      const original = await stored();
      const emptyOriginal = await stored(otherId);
      assert.equal(emptyOriginal.imageId ?? null, null);
      assert.equal(emptyOriginal.mobile, imageReplacementMobile);
      assert.ok(emptyOriginal.content?.id);
      assert.equal(emptyOriginal.content.descriptionMarkdown, '');
      assert.deepEqual(emptyOriginal.trainingRecords, []);
      assert.equal(original.imageId, originalImageId);
      assert.equal(original.mobile, imageReplacementMobile);
      assert.equal(original.content?.descriptionMarkdown, student.content.descriptionMarkdown);
      assert.ok(original.content?.id);
      assert.equal(original.trainingRecords?.length, 1);
      const initialRecord = original.trainingRecords?.[0];
      assert.ok(initialRecord?.id);
      assert.equal(initialRecord.trainingRecordSubjects?.length, 1);
      const initialSubject = initialRecord.trainingRecordSubjects?.[0];
      assert.ok(initialSubject?.id);

      const isActor = () =>
        app.ctx.instanceName === '' &&
        String(app.bean.passport.currentUser?.id) === String(owner.userId);
      let denied: 'view' | 'update' | undefined;
      let ackOnly = false;
      let omitNestedIdAfterUpload = false;
      let uploadedThisTurn = false;
      let incompleteReads = 0;
      let continuationReads: TableIdentity[] = [];
      let expectedTarget = id;
      let dispatches = 0;
      // Keep the Student prototype patches from overlapping the MCP suites' mocks.
      const releaseStudentMocks = await acquireTestLock('test-mcp');
      let removePolicy: (() => void) | undefined;
      try {
        removePolicy = app.scope('a-rbac').event.resolvePolicy.on((request, next) => {
          if (
            !isActor() ||
            request.action.controllerBeanFullName !== 'training-student.controller.student'
          ) {
            return next();
          }
          const { action, actionKey } = request.action;
          return {
            allowed: (action === 'view' || action === 'update') && action !== denied,
            actionKey,
            action: request.action,
            terms: [{ dataScope: 'all' as const }],
          };
        });
        const nativeUpload = BeanImage.prototype.upload;
        t.mock.method(
          BeanImage.prototype,
          'upload',
          async function (this: BeanImage, ...args: Parameters<typeof nativeUpload>) {
            const image = await nativeUpload.apply(this, args);
            if (isActor() && args[2]?.imageScene === studentImageScene) {
              imageIds.push(image.id);
              uploadedThisTurn = true;
            }
            return image;
          },
        );
        const nativeUpdate = ServiceStudent.prototype.update;
        t.mock.method(
          ServiceStudent.prototype,
          'update',
          async function (this: ServiceStudent, ...args: Parameters<typeof nativeUpdate>) {
            if (isActor()) {
              ++dispatches;
              assert.equal(
                String(args[0]),
                String(expectedTarget),
                'dispatch only the pinned Student',
              );
              // The native controller still acknowledges null, but the stored link does not change.
              if (ackOnly) return undefined as unknown as Awaited<ReturnType<typeof nativeUpdate>>;
            }
            return await nativeUpdate.apply(this, args);
          },
        );
        const nativeView = ServiceStudent.prototype.view;
        t.mock.method(
          ServiceStudent.prototype,
          'view',
          async function (this: ServiceStudent, targetId: TableIdentity) {
            if (uploadedThisTurn && isActor()) continuationReads.push(targetId);
            const detail = await nativeView.call(this, targetId);
            const row = detail?.trainingRecords?.[0];
            if (
              !omitNestedIdAfterUpload ||
              !uploadedThisTurn ||
              !isActor() ||
              String(targetId) !== String(id) ||
              !row
            ) {
              return detail;
            }
            ++incompleteReads;
            const { id: _missing, ...incomplete } = row;
            return { ...detail, trainingRecords: [incomplete] } as typeof detail;
          },
        );
        const proposal = (proposalId: TableIdentity) =>
          context(() => ai().proposal.get({ id: proposalId, userId: owner.userId }, uncached));
        for (const scenario of [
          'wrong-field',
          'prepare-ordering',
          'wrong-target',
          'invalid-stage-args',
          'early-view',
          'early-stage',
          'revoked-read',
          'revoked-write',
          'changed-detail',
          'incomplete-detail',
          'unverified',
          'verified',
          'empty-detail',
        ] as const) {
          await t.test(scenario, async () => {
            uploadedThisTurn = false;
            continuationReads = [];
            const empty = scenario === 'empty-detail';
            const targetId = empty ? otherId : id;
            expectedTarget = targetId;
            const before = empty ? emptyOriginal : original;
            const uploadsBefore = imageIds.length;
            const writesBefore = dispatches;
            const chat = await conversation(owner);
            const fault =
              scenario === 'wrong-target'
                ? ` [wrong-target ${otherId}]`
                : scenario === 'wrong-field' ||
                    scenario === 'prepare-ordering' ||
                    scenario === 'invalid-stage-args' ||
                    scenario === 'early-view' ||
                    scenario === 'early-stage' ||
                    scenario === 'incomplete-detail'
                  ? ` [${scenario}]`
                  : '';
            const imageDraftId = randomUUID();
            const sent = await readStream(owner, {
              ...chat.target,
              requestKey: randomUUID(),
              imageDraftId,
              text: imageReplacePrompt(targetId) + fault,
            });
            const byTool = (a: { tool: string }, b: { tool: string }) =>
              a.tool.localeCompare(b.tool);
            assert.deepEqual(
              sent.outcomes.slice(0, 5).sort(byTool),
              completed(loadSkillToolName, contract, contract, contract, contract).sort(byTool),
            );
            if (scenario === 'prepare-ordering') {
              assert.deepEqual(sent.outcomes.slice(5, 6), completed(imagePolicyToolName));
              assert.deepEqual(
                sent.outcomes.slice(6, 8).sort(byTool),
                [
                  ...completed(studentViewToolName),
                  { tool: prepareImageToolName, status: 'failed' },
                ].sort(byTool),
              );
              assert.deepEqual(
                sent.outcomes.slice(8).sort(byTool),
                [...completed(contract), { tool: prepareImageToolName, status: 'waiting' }].sort(
                  byTool,
                ),
              );
            } else {
              assert.deepEqual(
                sent.outcomes.slice(5, 7).sort(byTool),
                completed(imagePolicyToolName, studentViewToolName).sort(byTool),
              );
              assert.deepEqual(sent.outcomes.slice(7), [
                {
                  tool: prepareImageToolName,
                  status: scenario === 'wrong-field' ? 'failed' : 'waiting',
                },
              ]);
            }
            assert.equal(imageIds.length, uploadsBefore, 'preparation never uploads');
            const pending = (await chat.history()).pendingProposal;
            if (scenario === 'wrong-field') {
              assert.equal(sent.finish?.status, 'completed');
              assert.equal(pending, null);
              assert.equal(dispatches, writesBefore);
              return;
            }
            assert.equal(sent.finish?.status, 'awaiting_confirmation');
            assert.ok(pending?.image);
            assert.equal(pending.toolName, uploadImageToolName);
            assert.deepEqual(
              Object.fromEntries(pending.preview.map(({ field, value }) => [field, value])),
              {
                tool: studentUpdateToolName,
                id: String(targetId),
                imageField: 'imageId',
                previousImageId: empty ? 'null' : String(originalImageId),
              },
            );
            if (scenario === 'prepare-ordering') {
              assert.equal(pending.image.draftId, imageDraftId);
              assert.equal(dispatches, writesBefore, 'preparation never updates the Student');
              assert.deepEqual(await stored(targetId), before);
              return;
            }
            const confirmUpload = await reviewChatImage(
              owner,
              chat.target,
              pending,
              replacementBytes,
              dimensions,
            );
            assert.equal(imageIds.length, uploadsBefore, 'sealing never uploads');
            omitNestedIdAfterUpload = scenario === 'incomplete-detail';
            const uploaded = await confirmUpload().finally(() => {
              omitNestedIdAfterUpload = false;
            });
            const receipt = await proposal(pending.id);
            assert.equal(receipt?.status, 'succeeded');
            const {
              result: { id: imageId },
            } = runWithZodQueryCoercion(false, () => chatImageReceiptSchema.parse(receipt.result));
            assert.equal(imageIds.length, uploadsBefore + 1);
            assert.equal(String(imageIds.at(-1)), String(imageId));
            assert.notEqual(String(imageId), String(originalImageId));
            const uploadReplay = await confirmUpload();
            assert.equal(
              uploadReplay.id,
              uploaded.id,
              'upload confirmation replays its continuation',
            );
            assert.equal(uploadReplay.status, uploaded.status);
            assert.equal(imageIds.length, uploadsBefore + 1);
            assert.deepEqual(await stored(targetId), before, 'upload leaves the Student untouched');
            assert.equal(dispatches, writesBefore);
            assert.deepEqual(
              continuationReads.map(String),
              [String(targetId)],
              'only the eligible pinned detail read reached the native Action',
            );

            const review = uploaded.pendingProposal;
            if (
              scenario === 'wrong-target' ||
              scenario === 'invalid-stage-args' ||
              scenario === 'early-stage' ||
              scenario === 'incomplete-detail'
            ) {
              assert.equal(
                uploaded.status,
                scenario === 'invalid-stage-args' ? 'failed' : 'completed',
              );
              assert.equal(review, null, 'unsafe staging calls never reach review');
              if (scenario === 'invalid-stage-args') return;
              const answer = (await chat.history()).messages.at(-1)?.text ?? '';
              if (scenario === 'incomplete-detail') {
                assert.equal(
                  incompleteReads,
                  1,
                  'the receipt-linked detail is missing a child identity',
                );
              }
              assert.match(answer, /not accepted/);
              return;
            }
            assert.equal(uploaded.status, 'awaiting_confirmation');
            assert.ok(review);
            assert.equal(review.toolName, studentUpdateToolName);
            assert.equal(review.image, undefined);
            assert.notEqual(review.id, pending.id);
            const values = Object.fromEntries(
              review.preview.map(({ field, value }) => [
                field,
                JSON.parse(value, function (this: Record<string, unknown>, key: string) {
                  return this[key];
                }),
              ]),
            );
            assert.deepEqual(values, {
              params: { id: String(targetId) },
              body: {
                ...(empty ? { ...emptyStudent, content: {} } : student),
                mobile: '000****1234',
                imageId,
                trainingRecords: empty
                  ? []
                  : [
                      {
                        ...record,
                        id: String(initialRecord.id),
                        deleted: false,
                        trainingTime: record.trainingTime.toISOString(),
                        trainingRecordSubjects: [
                          { ...subject, id: String(initialSubject.id), deleted: false },
                        ],
                      },
                    ],
              },
            });
            const decision = { ...chat.target, proposalId: review.id, decision: 'confirm' };
            if (scenario === 'early-view') {
              await json<DtoChatRun>(owner, 'decision', { ...decision, decision: 'reject' });
              assert.equal((await proposal(review.id))?.status, 'rejected');
              assert.equal(dispatches, writesBefore);
              return;
            }
            const confirmUpdate = () => json<DtoChatRun>(owner, 'decision', decision);
            denied =
              scenario === 'revoked-read'
                ? 'view'
                : scenario === 'revoked-write'
                  ? 'update'
                  : undefined;
            ackOnly = scenario === 'unverified';
            const changed = scenario === 'changed-detail';
            const name = `${student.name}!`;
            if (changed) await context(() => training().student.updateById(id, { name }));
            let result: DtoChatRun;
            try {
              result = await confirmUpdate();
            } finally {
              ackOnly = false;
              denied = undefined;
              if (changed) {
                assert.equal(
                  (await stored()).name,
                  name,
                  'confirmation must not overwrite a newer edit',
                );
                await context(() => training().student.updateById(id, { name: student.name }));
              }
            }
            assert.equal(result.status, 'completed');
            assert.equal(result.pendingProposal, null);
            assert.deepEqual(
              await proposal(pending.id),
              receipt,
              'later outcomes preserve the upload receipt',
            );
            assert.deepEqual(await confirmUpdate(), result);
            assert.equal(imageIds.length, uploadsBefore + 1);
            if (scenario === 'verified' || scenario === 'unverified' || empty) {
              const verified = scenario !== 'unverified';
              assert.equal(result.errorCode, null);
              assert.equal(
                dispatches,
                writesBefore + 1,
                'replay never re-dispatches the acknowledged update',
              );
              const updated = await proposal(review.id);
              assert.equal(updated?.status, 'succeeded');
              assert.deepEqual(updated.result, { result: null, imageReplacement: { verified } });
              assert.equal(
                (await chat.history()).messages.at(-1)?.text,
                verified ? imageReplacedAnswer : imageReplacementUnverifiedAnswer,
              );
              const { imageId: storedImageId, ...storedDetail } = await stored(targetId);
              const { imageId: oldImageId, ...originalDetail } = before;
              assert.equal(storedImageId, verified ? imageIds.at(-1) : oldImageId);
              assert.deepEqual(storedDetail, originalDetail);
              if (verified && !empty) {
                const [oldPhoto, newPhoto] = await context(() =>
                  Promise.all([
                    app.bean.image.downloadForDelivery(originalImageId, 'original'),
                    app.bean.image.downloadForDelivery(imageId, 'original'),
                  ]),
                );
                assert.deepEqual(oldPhoto.buffer, originalBytes, 'the old asset remains readable');
                assert.ok(newPhoto.buffer && !newPhoto.buffer.equals(oldPhoto.buffer!));
                const metadata = await sharp(newPhoto.buffer).metadata();
                assert.deepEqual([metadata.width, metadata.height], [512, 512]);
              }
            } else {
              assert.equal(result.errorCode, 'chat_proposal_unavailable');
              assert.equal((await proposal(review.id))?.status, 'unavailable');
              assert.equal(
                dispatches,
                writesBefore,
                'denied replacement never enters the native write',
              );
              assert.deepEqual(await stored(), original);
            }
          });
        }
      } finally {
        t.mock.reset();
        removePolicy?.();
        releaseStudentMocks();
      }
    } finally {
      try {
        await cleanup(actors);
      } finally {
        try {
          await context(async () => {
            for (const id of studentIds.toReversed())
              await app.scope('training-student').service.student.deleteForce(id);
            for (const id of imageIds.toReversed()) {
              await app.bean.image.delete(id);
              await app.scope('a-image').model.image.deleteById(id, { disableDeleted: true });
            }
          });
        } finally {
          await rm(directory, { recursive: true, force: true });
        }
      }
    }
  });

  it('stops a reviewed Chat upload if visibility changes before the native write', async t => {
    const actors: Actor[] = [];
    const imageScene = 'training-record:sceneImage';
    const imageModel = () => app.scope('a-image').model.image;
    const images = () =>
      imageModel().select(
        { where: { imageScene, filename: ['chat-image.jpg', 'chat-image.jpeg'] } },
        uncached,
      );
    const existingImages = new Set((await context(images)).map(row => String(row.id)));
    const uploadedImages = async () =>
      (await images()).filter(row => !existingImages.has(String(row.id)));
    try {
      const owner = await createActor(actors);
      const chat = await conversation(owner);
      const stream = await readStream(owner, {
        ...chat.target,
        requestKey: randomUUID(),
        imageDraftId: randomUUID(),
        text: '[chat-image-upload] Upload this photo to training-record:sceneImage.',
      });
      assert.equal(stream.finish?.status, 'awaiting_confirmation');
      const pending = (await chat.history()).pendingProposal;
      assert.ok(pending?.image);
      assert.equal(pending.image.policy.public, false);
      const dimensions = { width: 1280, height: 1280 };
      const bytes = await sharp({ create: { ...dimensions, channels: 3, background: '#4263eb' } })
        .jpeg()
        .toBuffer();
      const confirm = await reviewChatImage(owner, chat.target, pending, bytes, dimensions);

      const resolveUploadPolicy = BeanImageUploadPolicy.prototype.resolveUploadPolicy;
      let nativeChecks = 0;
      const policyChange = t.mock.method(
        BeanImageUploadPolicy.prototype,
        'resolveUploadPolicy',
        async function (
          this: BeanImageUploadPolicy,
          input: Parameters<typeof resolveUploadPolicy>[0],
        ) {
          const policy = await resolveUploadPolicy.call(this, input);
          if (
            input.imageScene !== imageScene ||
            String(this.app.ctx.bean.passport.currentUser?.id) !== String(owner.userId)
          ) {
            return policy;
          }
          // Introduce drift only in the native Action, after the Chat claim and its own checks.
          ++nativeChecks;
          return { ...policy, public: !policy.public };
        },
      );
      let run: DtoChatRun;
      try {
        run = await confirm();
        assert.equal(nativeChecks, 1);
      } finally {
        policyChange.mock.restore();
      }
      assert.equal(run.errorCode, 'chat_proposal_unknown');
      assert.deepEqual(await confirm(), run, 'restoring the policy does not permit a retry');
      await context(async () => {
        const proposal = await ai().proposal.get(
          { id: pending.id, userId: owner.userId },
          uncached,
        );
        assert.equal(proposal?.status, 'unknown');
        assert.equal(proposal?.result, null);
        const continuation = await ai().run.get(
          { sourceProposalId: pending.id, userId: owner.userId },
          uncached,
        );
        assert.ok(!continuation);
        assert.deepEqual(await uploadedImages(), []);
      });
    } finally {
      try {
        await context(async () => {
          for (const { id } of await uploadedImages()) {
            await app.bean.image.delete(id);
            await imageModel().deleteById(id, { disableDeleted: true });
          }
        });
      } finally {
        await cleanup(actors);
      }
    }
  });

  it(
    'uploads reviewed Chat images once and separately confirms Student creation and photo replacement',
    {
      skip: process.env.CABLOY_AI_AGENT_BROWSER_VERIFY !== '1',
      timeout: 180_000,
    },
    async () => {
      const actors: Actor[] = [];
      const fixtureStudents = () =>
        training().student.select({ where: imageStudentArgs }, uncached);
      const imageModel = () => app.scope('a-image').model.image;
      const fixtureImages = () =>
        imageModel().select(
          {
            where: {
              imageScene: ['training-student:studentImage', 'training-record:sceneImage'],
              filename: ['chat-image.jpg', 'chat-image.jpeg'],
            },
          },
          uncached,
        );
      const { existingStudents, existingImages } = await context(async () => ({
        existingStudents: new Set((await fixtureStudents()).map(row => String(row.id))),
        existingImages: new Set((await fixtureImages()).map(row => String(row.id))),
      }));
      const createdStudents = async () =>
        (await fixtureStudents()).filter(row => !existingStudents.has(String(row.id)));
      const uploadedImages = async () =>
        (await fixtureImages()).filter(row => !existingImages.has(String(row.id)));
      try {
        const password = randomUUID();
        const owner = await createActor(actors, password);
        await verifyInBrowser(owner, password, randomUUID(), 'image');
        await context(async () => {
          const rows = await createdStudents();
          assert.equal(rows.length, 1, 'one actual Student after repeated confirmation');
          const [student] = rows;
          assert.deepEqual(
            { name: student!.name, mobile: student!.mobile, level: student!.level },
            imageStudentArgs,
          );
          const proposals = await ai().proposal.select(
            { where: { userId: owner.userId } },
            uncached,
          );
          const creates = proposals.filter(row => row.toolName === studentCreateToolName);
          assert.equal(creates.length, 1, 'only the create pinned to the reviewed image');
          assert.equal(creates[0]!.status, 'succeeded');
          assert.equal(String(creates[0]!.result?.result), String(rows[0]!.id));

          const updates = proposals.filter(row => row.toolName === studentUpdateToolName);
          assert.equal(updates.length, 1, 'only the update pinned to the replacement image');
          assert.equal(updates[0]!.status, 'succeeded');
          assert.deepEqual(updates[0]!.result, {
            result: null,
            imageReplacement: { verified: true },
          });

          const uploads = proposals.filter(row => row.toolName === uploadImageToolName);
          assert.deepEqual(uploads.map(row => row.status).toSorted(), [
            'rejected',
            'succeeded',
            'succeeded',
            'succeeded',
          ]);
          const receipts = runWithZodQueryCoercion(false, () =>
            uploads
              .filter(row => row.status === 'succeeded')
              .map(row => String(chatImageReceiptSchema.parse(row.result).result.id))
              .toSorted(),
          );
          const images = await uploadedImages();
          assert.deepEqual(images.map(row => String(row.id)).toSorted(), receipts);
          const portraits = images.filter(
            row => row.imageScene === 'training-student:studentImage',
          );
          const sceneImage = images.find(row => row.imageScene === 'training-record:sceneImage');
          assert.equal(portraits.length, 2);
          assert.ok(sceneImage);
          const originalId = String(creates[0]!.args.imageId);
          const replacementId = String(student!.imageId);
          assert.notEqual(replacementId, originalId);
          assert.deepEqual(
            portraits.map(row => String(row.id)).toSorted(),
            [originalId, replacementId].toSorted(),
          );
          assert.equal(
            String((updates[0]!.args.body as { imageId: unknown }).imageId),
            replacementId,
          );
          for (const portrait of portraits) {
            assert.deepEqual(
              [portrait.contentType, portrait.width, portrait.height],
              ['image/jpeg', 512, 512],
            );
          }
        });
      } finally {
        try {
          await context(async () => {
            for (const { id } of await createdStudents()) {
              await training().studentContent.delete({ studentId: id }, { disableDeleted: true });
              await training().student.deleteById(id, { disableDeleted: true });
            }
            for (const { id } of await uploadedImages()) {
              await app.bean.image.delete(id);
              await imageModel().deleteById(id, { disableDeleted: true });
            }
          });
        } finally {
          await cleanup(actors);
        }
      }
    },
  );
});
