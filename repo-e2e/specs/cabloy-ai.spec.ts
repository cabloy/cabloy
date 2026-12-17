import type { APIRequestContext, Page, Request, Response } from '@playwright/test';

import { randomBytes } from 'node:crypto';

import { expect, test } from '../scripts/managedTest.ts';

const chatPath = '/cabloy/ai/chat';
const chatApiPath = '/api/cabloy/ai/chat';
const chatSiteId = 'web';
const responsePrefix = 'AI test response: ';
const streamTimeout = 30_000;
const sites = [
  { id: 'admin', prefix: '/admin', admin: true },
  { id: 'web', prefix: '', admin: false },
  { id: 'commerce', prefix: '/commerce', admin: false },
  { id: 'commerceAdmin', prefix: '/commerce-admin', admin: true },
] as const;

type Site = (typeof sites)[number];
type Identity = string | number;
type Account = {
  id: Identity;
  username: string;
  password: string;
  headers: Record<string, string>;
};
type PassportJwt = {
  passport: { user: { id: Identity }; roles: Array<{ name: string }> };
  jwt: { accessToken: string };
};
type Conversation = { id: Identity; title: string; activeRunId: Identity | null };
type Send = { ssrSiteId: Site['id']; conversationId: Identity; requestKey: string; text: string };
type Run = {
  id: Identity;
  conversationId: Identity;
  requestKey: string;
  status: 'running' | 'completed' | 'failed' | 'aborted' | 'interrupted';
};
type History = {
  conversation: Conversation;
  messages: Array<{
    id: Identity;
    runId: Identity;
    role: 'user' | 'assistant';
    text: string;
    createdAt: string;
  }>;
};

// Registration/login credentials must never enter retained browser artifacts.
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test.beforeEach(() => {
  if (!process.env.VONA_TEST_RUN_ID) {
    throw new Error('AI browser tests require the root-managed test:e2e runner');
  }
});

function waitForApiResponse(page: Page, path: string) {
  return page.waitForResponse(response => {
    return (
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === path &&
      !response.request().headers()['x-vona-openapi-schema']
    );
  });
}

async function createCaptcha(request: APIRequestContext) {
  const response = await request.post('/api/captcha/create', {
    data: { scene: 'captcha-simple:simple' },
  });
  expect(response.ok()).toBe(true);
  const { id, token } = (await response.json()).data;
  expect(typeof id === 'string' && typeof token === 'string').toBe(true);
  return { id, token };
}

async function loginAccount(
  request: APIRequestContext,
  { username, password }: Pick<Account, 'username' | 'password'>,
) {
  const response = await request.post('/api/home/user/passport/login', {
    data: { username, password, captcha: await createCaptcha(request) },
  });
  expect(response.ok()).toBe(true);
  const { passport, jwt } = (await response.json()).data as PassportJwt;
  return {
    account: {
      username,
      password,
      id: passport.user.id,
      headers: { Accept: 'application/json', Authorization: `Bearer ${jwt.accessToken}` },
    },
    roles: passport.roles.map(role => role.name),
  };
}

async function registerAccount(
  request: APIRequestContext,
  origin: string,
  onRegistered: (account: Account) => void,
) {
  // Reuse the established self-register/activate/login/removeCurrentFixture lifecycle.
  const username = `e2e-fixture-ai-${randomBytes(12).toString('hex')}`;
  const password = 'account-e2e-password';
  const response = await request.post('/api/home/user/passport/register', {
    data: {
      username,
      email: `${username}@example.test`,
      password,
      passwordConfirm: password,
      consumerUrl: `${origin}/home/user/activation`,
      captcha: await createCaptcha(request),
    },
  });
  expect(response.ok()).toBe(true);
  const registered = (await response.json()).data as PassportJwt;
  const account: Account = {
    id: registered.passport.user.id,
    username,
    password,
    headers: { Accept: 'application/json', Authorization: `Bearer ${registered.jwt.accessToken}` },
  };
  onRegistered(account);
  const activated = await request.post('/api/home/user/passportTest/activateCurrent', {
    headers: account.headers,
  });
  expect(activated.ok()).toBe(true);
  const loggedIn = await loginAccount(request, account);
  expect(String(loggedIn.account.id) === String(account.id)).toBe(true);
  expect(loggedIn.roles).toContain('registeredUser');
  account.headers = loggedIn.account.headers;
  return account;
}

async function submitLogin(page: Page, account: Pick<Account, 'username' | 'password'>) {
  await page.getByPlaceholder('Your Username').fill(account.username);
  await page.getByPlaceholder('Your Password').fill(account.password);
  await expect(page.getByPlaceholder('Please input captcha')).not.toHaveValue('');
  const login = waitForApiResponse(page, '/api/home/user/passport/login');
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  expect((await login).ok()).toBe(true);
}

async function loginBrowser(page: Page, account: Account) {
  await page.goto(`/login?${new URLSearchParams({ returnTo: chatPath })}`, {
    waitUntil: 'load',
  });
  await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'web');
  await submitLogin(page, account);
  await expect(page).toHaveURL(chatPath);
  await expect(page.getByTestId('ai-chat-nav')).toHaveAttribute('href', chatPath);
  await expect(page.getByTestId('ai-chat-input')).toBeVisible();
}

async function postChat<T>(
  request: APIRequestContext,
  account: Account,
  action: string,
  data: Record<string, unknown>,
  ssrSiteId: Site['id'] = chatSiteId,
): Promise<T> {
  const response = await request.post(`${chatApiPath}/${action}`, {
    headers: account.headers,
    data: { ...data, ssrSiteId },
  });
  if (!response.ok()) throw new Error(`AI ${action} API returned HTTP ${response.status()}`);
  return (await response.json()).data as T;
}

function isSendRequest(request: Request) {
  return (
    request.method() === 'POST' &&
    new URL(request.url()).pathname === `${chatApiPath}/send` &&
    !request.headers()['x-vona-openapi-schema']
  );
}

function observeBrowser(page: Page, sends: Send[]) {
  const errors = { page: 0, hydration: 0 };
  // Retain counts, not arbitrary exception/console text that could contain credentials.
  page.on('pageerror', () => errors.page++);
  page.on('console', message => {
    if (/hydrat(?:ion|e).*mismatch|mismatch.*hydrat/i.test(message.text())) errors.hydration++;
  });
  page.on('request', outgoing => {
    if (isSendRequest(outgoing)) {
      const body = outgoing.postDataJSON() as Send;
      sends.push({
        ssrSiteId: body.ssrSiteId,
        conversationId: body.conversationId,
        requestKey: body.requestKey,
        text: body.text,
      });
    }
  });
  return errors;
}

test('AI chat: a configuration rejection keeps the draft; an ambiguous send retries the same key', async ({
  page,
  request,
  baseURL,
}) => {
  let account: Account | undefined;
  let completed = false;
  const sends: Send[] = [];
  observeBrowser(page, sends);
  try {
    account = await registerAccount(request, new URL(baseURL!).origin, value => (account = value));
    await loginBrowser(page, account);
    const input = page.getByTestId('ai-chat-input');
    const send = page.getByTestId('ai-chat-send');
    const alert = page.getByTestId('ai-chat-error');
    const retry = page.getByRole('button', { name: 'Retry same request' });
    const prompt = 'Hi from the Chat admission regression';

    // Exercise the real browser transport with the envelope verified by the backend test.
    await page.route(
      `**${chatApiPath}/send`,
      route =>
        route.fulfill({
          status: 503,
          json: { code: 'cabloy-ai:1002', message: 'Do not display this response text' },
        }),
      { times: 1 },
    );
    await input.fill(prompt);
    await send.click();
    await expect(alert).toContainText('Message not sent');
    await expect(alert).toContainText('AI_MODEL_DEFAULT_MODELID');
    await expect(alert).not.toContainText('Do not display this response text');
    await expect(alert.getByRole('link', { name: 'Model setup guide' })).toBeVisible();
    await expect(input).toHaveValue(prompt);
    await expect(send).toBeEnabled();
    await expect(retry).toHaveCount(0);
    expect(await readRun(request, account, sends[0])).toBeNull();
    expect((await readHistory(request, account, sends[0].conversationId)).messages).toEqual([]);

    // Lose the response before admission. The existing ambiguous path must keep its key.
    await page.route(`**${chatApiPath}/send`, route => route.abort('failed'), { times: 1 });
    await send.click();
    await expect(alert).toContainText('The request is not yet confirmed');
    await expect(retry).toBeEnabled();
    expect(sends[1].requestKey).not.toBe(sends[0].requestKey);
    const retried = waitForApiResponse(page, `${chatApiPath}/send`);
    await retry.click();
    expect((await retried).ok()).toBe(true);
    expect(sends[2]).toEqual(sends[1]);
    const run = await waitForTerminal(request, account, sends[2]);
    expect(run.status).toBe('completed');
    expectCompletedHistory(await readHistory(request, account, sends[2].conversationId), prompt);
    await expect(alert).toHaveCount(0);
    completed = true;
  } finally {
    if (account) await finishTest(page, completed, () => cleanupFixtures(request, account!, sends));
  }
});

function conversationRow(page: Page, id: Identity) {
  return page.locator(`[data-testid="ai-chat-conversation"][data-conversation-id="${id}"]`);
}

async function newConversation(
  page: Page,
  onCreated?: (conversation: Conversation) => void,
): Promise<Conversation> {
  const created = waitForApiResponse(page, `${chatApiPath}/create`);
  await page.getByTestId('ai-chat-new').click();
  const response = await created;
  expect(response.ok()).toBe(true);
  const conversation = (await response.json()).data as Conversation;
  onCreated?.(conversation);
  await expect(conversationRow(page, conversation.id)).toBeVisible();
  return conversation;
}

async function sendMessage(page: Page, text: string): Promise<Send> {
  return (await openStream(page, text)).send;
}

async function openStream(page: Page, text: string): Promise<{ send: Send; response: Response }> {
  await page.getByTestId('ai-chat-input').fill(text);
  const sent = waitForApiResponse(page, `${chatApiPath}/send`);
  await page.getByTestId('ai-chat-send').click();
  const response = await sent;
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('text/event-stream');
  const body = response.request().postDataJSON() as Send;
  expect(body.text).toBe(text);
  expect(typeof body.requestKey === 'string' && body.requestKey.length > 0).toBe(true);
  return { send: body, response };
}

async function expectIncrementalText(page: Page, prompt: string, repeatedGrowth = false) {
  // The official test-mode SDK model delays actual HTTP chunks for [slow] prompts.
  // Observe live text, not merely a loading indicator.
  if (repeatedGrowth) {
    const bubble = page.getByTestId('ai-chat-stream').locator('.chat-bubble');
    for (const partial of [
      responsePrefix,
      `${responsePrefix}${prompt.slice(0, Math.ceil(prompt.length / 2))}`,
    ]) {
      await expect(bubble).toHaveText(partial, { timeout: streamTimeout, useInnerText: false });
      await expect(page.getByTestId('ai-chat-status')).toHaveText('Receiving response…');
      await expect(page.getByTestId('ai-chat-stop')).toBeEnabled();
    }
    return;
  }
  await expect
    .poll(
      async () => {
        const stream = page.getByTestId('ai-chat-stream');
        if (!(await stream.count())) return false;
        const text = (await stream.textContent()) ?? '';
        return text.includes(responsePrefix) && !text.includes(`${responsePrefix}${prompt}`);
      },
      { timeout: streamTimeout },
    )
    .toBe(true);
  await expect(page.getByTestId('ai-chat-stop')).toBeEnabled();
}

async function readMessageScroll(page: Page) {
  return await page.getByTestId('ai-chat-messages').evaluate(element => ({
    scrollTop: element.scrollTop,
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
    bottomDistance: element.scrollHeight - element.clientHeight - element.scrollTop,
  }));
}

function readRun(request: APIRequestContext, account: Account, send: Send) {
  const { conversationId, requestKey, ssrSiteId } = send;
  return postChat<Run | null>(
    request,
    account,
    'status',
    { conversationId, requestKey },
    ssrSiteId,
  );
}

async function waitForTerminal(request: APIRequestContext, account: Account, send: Send) {
  let run: Run | null = null;
  await expect
    .poll(
      async () => {
        run = await readRun(request, account, send);
        return run?.status ?? 'missing';
      },
      { timeout: streamTimeout },
    )
    .toMatch(/^(completed|failed|aborted|interrupted)$/);
  return run! as Run;
}

async function readHistory(
  request: APIRequestContext,
  account: Account,
  conversationId: Identity,
  ssrSiteId: Site['id'] = chatSiteId,
) {
  return await postChat<History>(request, account, 'history', { conversationId }, ssrSiteId);
}

function expectCompletedHistory(history: History, prompt: string) {
  expect(history.conversation.activeRunId).toBeNull();
  expect(history.messages.map(({ role, text }) => ({ role, text }))).toEqual([
    { role: 'user', text: prompt },
    { role: 'assistant', text: `${responsePrefix}${prompt}` },
  ]);
  expect(history.messages[0].runId).toBe(history.messages[1].runId);
}

class CleanupError extends Error {}

async function cleanupConversations(
  request: APIRequestContext,
  account: Account,
  sends: Send[],
  conversationIds: Identity[],
  ssrSiteId: Site['id'],
) {
  const failures: string[] = [];
  for (const conversationId of conversationIds) {
    let lastOperation = 'conversation remove';
    let lastStatus: number | undefined;
    try {
      await expect
        .poll(
          async () => {
            // Status reconciles an expired claim; transport close normally aborts immediately.
            for (const send of sends.filter(
              send =>
                send.ssrSiteId === ssrSiteId &&
                String(send.conversationId) === String(conversationId),
            )) {
              lastOperation = 'run status';
              lastStatus = undefined;
              const status = await request.post(`${chatApiPath}/status`, {
                headers: account.headers,
                data: { ssrSiteId, conversationId, requestKey: send.requestKey },
              });
              lastStatus = status.status();
              if (!status.ok()) return lastStatus;
            }
            lastOperation = 'conversation remove';
            lastStatus = undefined;
            const removed = await request.post(`${chatApiPath}/remove`, {
              headers: account.headers,
              data: { ssrSiteId, conversationId },
            });
            lastStatus = removed.status();
            return lastStatus;
          },
          { timeout: 65_000, intervals: [100, 250, 500, 1_000] },
        )
        .toBe(200);
    } catch {
      failures.push(
        `${lastOperation}: ${lastStatus === undefined ? 'no response' : `HTTP ${lastStatus}`}`,
      );
    }
  }
  if (failures.length) throw new CleanupError(failures.join(', '));
}

async function cleanupFixtures(
  request: APIRequestContext,
  account: Account,
  sends: Send[],
  ssrSiteId: Site['id'] = chatSiteId,
) {
  // For a fresh private account, the owned list is the precise fixture set.
  const list = await request
    .post(`${chatApiPath}/list`, { headers: account.headers, data: { ssrSiteId } })
    .catch(() => {
      throw new CleanupError('conversation list: no response');
    });
  if (!list.ok()) throw new CleanupError(`conversation list: HTTP ${list.status()}`);
  let conversations: Conversation[];
  try {
    conversations = (await list.json()).data as Conversation[];
    if (!Array.isArray(conversations)) throw new TypeError();
  } catch {
    throw new CleanupError('conversation list: invalid response');
  }
  await cleanupConversations(
    request,
    account,
    sends,
    conversations.map(({ id }) => id),
    ssrSiteId,
  );
  // Do not delete the owner while its persisted dependencies remain.
  const removed = await request
    .delete('/api/home/user/passportTest/removeCurrentFixture', {
      headers: account.headers,
    })
    .catch(() => {
      throw new CleanupError('fixture account remove: no response');
    });
  if (!removed.ok()) throw new CleanupError(`fixture account remove: HTTP ${removed.status()}`);
}

async function finishTest(page: Page, completed: boolean, cleanup: () => Promise<void>) {
  const failures: string[] = [];
  try {
    // Abort any live HTTP stream and clear credentials before automatic failure context collection.
    await page.goto('about:blank');
  } catch {
    failures.push('navigate away: failed');
  }
  try {
    await cleanup();
  } catch (error) {
    failures.push(error instanceof CleanupError ? error.message : 'fixture cleanup: failed');
  }
  if (!failures.length) return;
  const detail = failures.join('; ');
  if (completed) throw new Error(`AI browser fixture cleanup failed (${detail})`);
  console.warn(
    `AI browser fixture cleanup also failed (${detail}); original test failure preserved`,
  );
}

async function loginAtSiteHome(page: Page, site: Site, account: Account) {
  const login = `${site.prefix}/login`;
  // returnTo is router-local; the router adds the Site prefix to the browser URL.
  await page.goto(`${login}?${new URLSearchParams({ returnTo: '/' })}`, { waitUntil: 'load' });
  await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', site.id);
  await submitLogin(page, account);
  await expect(page).toHaveURL(`${site.prefix}/`);
}

async function enterChat(page: Page, site: Site) {
  // Header visibility is configured independently of the route. Use the live Site router
  // even when the header entry is disabled; do not reload the document or change Site settings.
  await page.locator('#q-app').evaluate(async (element, path) => {
    const mount = element as Element & {
      __vue_app__?: { zova?: { $gotoPage(path: string): Promise<unknown> } };
    };
    const app = mount.__vue_app__?.zova;
    if (!app) throw new Error('Mounted Zova application not found');
    await app.$gotoPage(path);
  }, chatPath);
  await expect(page).toHaveURL(`${site.prefix}${chatPath}`);
  await expect(page.getByTestId('ai-chat-input')).toBeVisible();
}

async function goBackFromChat(page: Page, homeUrl: string) {
  await page.goBack();
  await expect(page).toHaveURL(homeUrl);
  await expect(page.getByTestId('ai-chat')).toBeHidden();
}

function suspendHistoryReceipts(page: Page) {
  return page.locator('#q-app').evaluateHandle(async element => {
    // Keep the model alive across navigation so the Passport change, not page disposal,
    // is what makes the queued work stale.
    const app = (element as any).__vue_app__?.zova;
    if (!app) throw new Error('Mounted Zova application not found');
    const chat = await app.bean._getBean('cabloy-ai.model.chat', true);
    const bean = chat.bean;
    const getBeanSelector = bean._getBeanSelector;
    const lookupStarted = Promise.withResolvers<void>();
    const releaseLookup = Promise.withResolvers<void>();
    const invalidated: string[] = [];
    const observe = (id: string) =>
      chat._observeHistoryMutations('fixture-conversation', {
        messages: [{ id, resourceMutation: { resource: `ai-e2e:${id}`, operation: 'update' } }],
      });
    bean._getBeanSelector = async function (name: string, reactive: boolean, selector: string) {
      if (name !== 'rest-resource.model.resource' || !selector?.startsWith('ai-e2e:')) {
        return getBeanSelector.call(this, name, reactive, selector);
      }
      const receipt = selector.slice('ai-e2e:'.length);
      if (receipt === 'old-resolving') {
        lookupStarted.resolve();
        await releaseLookup.promise;
      }
      return { invalidateResourceMutation: () => invalidated.push(receipt) };
    };
    await observe('old-history');
    const resolving = observe('old-resolving');
    const queued = observe('old-queued');
    const originalGeneration = chat.accountGeneration;
    await lookupStarted.promise;
    return {
      async afterRelogin() {
        releaseLookup.resolve();
        await Promise.all([resolving, queued]);
        await observe('new-history');
        await observe('new-receipt');
        await observe('new-receipt');
        return {
          accountChanged: chat.accountGeneration !== originalGeneration,
          canUseChat: chat.canUseChat,
          invalidated,
        };
      },
      async dispose() {
        releaseLookup.resolve();
        try {
          await Promise.all([resolving, queued]);
        } finally {
          bean._getBeanSelector = getBeanSelector;
        }
      },
    };
  });
}

for (const site of sites) {
  test(
    `AI chat: ${site.id} keeps the original SSE on same-document navigation without a visible tab`,
    { tag: ['@ai', '@ssr', '@flow', `@${site.id}`] },
    async ({ page, request, baseURL }) => {
      test.setTimeout(120_000);
      if (!baseURL) throw new Error('Managed E2E origin unavailable');
      let account: Account | undefined;
      let completed = false;
      let conversationId: Identity | undefined;
      const sends: Send[] = [];
      const errors = observeBrowser(page, sends);
      const ended = new Map<Request, 'finished' | 'failed'>();
      page.on('requestfinished', outgoing => {
        if (isSendRequest(outgoing)) ended.set(outgoing, 'finished');
      });
      page.on('requestfailed', outgoing => {
        if (isSendRequest(outgoing)) ended.set(outgoing, 'failed');
      });
      try {
        if (site.admin) {
          const loggedIn = await loginAccount(request, { username: 'admin', password: '123456' });
          expect(loggedIn.roles).toContain('systemAdmin');
          account = loggedIn.account;
        } else {
          account = await registerAccount(
            request,
            new URL(baseURL).origin,
            value => (account = value),
          );
        }
        await loginAtSiteHome(page, site, account);
        const homeUrl = page.url();
        // A document marker also detects replacement by a document restored from browser cache.
        const documentMarker = page.locator('html');
        await documentMarker.evaluate(element =>
          element.setAttribute('data-ai-e2e-document', 'original'),
        );
        const chatTabs = page.getByRole('tab', { name: /AI Chat|Private AI chat/i });
        await expect(chatTabs).toHaveCount(0);
        await enterChat(page, site);
        await expect(documentMarker).toHaveAttribute('data-ai-e2e-document', 'original');
        const input = page.getByTestId('ai-chat-input');
        await input.evaluate(element => element.setAttribute('data-ai-e2e-composer', 'original'));
        const conversation = await newConversation(page, value => (conversationId = value.id));
        const selected = conversationRow(page, conversation.id).locator('button[aria-pressed]');
        await expect(selected).toHaveAttribute('aria-pressed', 'true');
        await expect(chatTabs).toHaveCount(0);

        const prompt = `[slow] Return to chat ${randomBytes(8).toString('hex')}`;
        const { send, response } = await openStream(page, prompt);
        const originalRequest = response.request();
        expect(send.ssrSiteId).toBe(site.id);
        expect(String(send.conversationId)).toBe(String(conversation.id));
        await expectIncrementalText(page, prompt);
        await goBackFromChat(page, homeUrl);
        await expect(documentMarker).toHaveAttribute('data-ai-e2e-document', 'original');
        await expect(chatTabs).toHaveCount(0);
        expect(ended.has(originalRequest)).toBe(false);
        expect((await readRun(request, account, send))?.status).toBe('running');
        expect(ended.has(originalRequest)).toBe(false);

        await enterChat(page, site);
        await expect(documentMarker).toHaveAttribute('data-ai-e2e-document', 'original');
        await expect(input).toHaveAttribute('data-ai-e2e-composer', 'original');
        await expect(selected).toHaveAttribute('aria-pressed', 'true');
        await expect(chatTabs).toHaveCount(0);
        const run = await waitForTerminal(request, account, send);
        expect(run).toMatchObject({ status: 'completed', requestKey: send.requestKey });
        await expect
          .poll(() => ended.get(originalRequest), { timeout: streamTimeout })
          .toBe('finished');
        await expect(page.getByTestId('ai-chat-messages')).toContainText(
          `${responsePrefix}${prompt}`,
        );
        const history = await readHistory(request, account, conversation.id, site.id);
        expectCompletedHistory(history, prompt);
        expect(String(history.messages[0].runId)).toBe(String(run.id));
        expect(sends).toEqual([send]);
        expect(errors).toEqual({ page: 0, hydration: 0 });
        completed = true;
      } finally {
        await finishTest(page, completed, async () => {
          if (!account) return;
          if (!site.admin) {
            await cleanupFixtures(request, account, sends, site.id);
          } else if (conversationId !== undefined) {
            await cleanupConversations(request, account, sends, [conversationId], site.id);
          }
        });
      }
    },
  );
}

test(
  'AI chat: Admin copies exact bubble text and Markdown with feedback only on success',
  { tag: ['@admin', '@ai', '@flow'] },
  async ({ page, request, baseURL }) => {
    test.setTimeout(120_000);
    if (!baseURL) throw new Error('Managed E2E origin unavailable');
    const site = sites[0];
    const { account } = await loginAccount(request, { username: 'admin', password: '123456' });
    const sends: Send[] = [];
    const errors = observeBrowser(page, sends);
    let conversationId: Identity | undefined;
    let completed = false;
    try {
      await loginAtSiteHome(page, site, account);
      const homeUrl = page.url();
      await enterChat(page, site);
      const conversation = await newConversation(page, value => (conversationId = value.id));
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], {
        origin: new URL(baseURL).origin,
      });
      const prompt = `[slow] Copy ${randomBytes(8).toString('hex')}\n\n\`\`\`js\nconst value = 1;\n\`\`\`\n\n[Example](https://example.com)`;
      const messages = page.getByTestId('ai-chat-messages');
      const user = messages.locator('article.chat-end');
      const assistant = messages.locator('article.chat-start');
      const userCopy = user.getByRole('button', { name: 'Copy message' });
      const assistantCopy = assistant.getByRole('button', { name: 'Copy message' });
      // The Windows clipboard returns CRLF. Compare the original text apart from native line endings.
      const readClipboard = () =>
        page.evaluate(async () => (await navigator.clipboard.readText()).replaceAll('\r\n', '\n'));
      try {
        const { promise: sendGate, resolve: releaseSend } = Promise.withResolvers<void>();
        const userTime = user.locator('time');
        await page.route(`**${chatApiPath}/send`, async route => {
          if (isSendRequest(route.request())) await sendGate;
          await route.continue();
        });
        const beforeSend = Date.now();
        const [send] = await Promise.all([
          sendMessage(page, prompt),
          (async () => {
            try {
              // The real request is still held, so the timestamp cannot come from history.
              await expect(userTime).toBeVisible();
              const sentAt = Date.parse((await userTime.getAttribute('datetime')) ?? '');
              expect(sentAt).toBeGreaterThanOrEqual(beforeSend);
              expect(sentAt).toBeLessThanOrEqual(Date.now());
              await expect(assistant).toHaveCount(0);
              await expect(userCopy.locator('use')).toHaveAttribute('xlink:href', /copy-outline$/);
              await userCopy.focus();
              await userCopy.press('Enter');
              await expect.poll(readClipboard).toBe(prompt);
              await expect(user.locator('footer').getByRole('status')).toHaveText('Copied');
            } finally {
              releaseSend();
            }
          })(),
        ]);
        expect((await waitForTerminal(request, account, send)).status).toBe('completed');
        const history = await readHistory(request, account, conversation.id, site.id);
        expectCompletedHistory(history, prompt);
        for (const [bubble, message] of [user, assistant].map(
          (bubble, i) => [bubble, history.messages[i]] as const,
        )) {
          await expect(bubble.locator('time')).toHaveAttribute(
            'datetime',
            new Date(message.createdAt).toISOString(),
          );
          await expect(bubble.locator('time')).toHaveText(/^Today \d|^Yesterday \d/);
        }
        await expect(assistant.locator('.chat-bubble pre')).toContainText('const value = 1;');
        const footer = assistant.locator('footer');
        const feedback = footer.getByRole('status');
        const originalWidth = (await footer.boundingBox())?.width;
        await assistantCopy.click();
        await expect.poll(readClipboard).toBe(history.messages[1].text);
        await expect(feedback).toBeVisible();
        await expect(feedback).toHaveText('Copied');
        await expect(assistantCopy.locator('use')).toHaveAttribute('xlink:href', /-done$/);
        expect((await footer.boundingBox())?.width).toBe(originalWidth);
        await expect(feedback).toBeEmpty();
        await userCopy.click();
        const userFeedback = user.locator('footer').getByRole('status');
        await expect(userFeedback).toHaveText('Copied');
        await assistantCopy.click();
        await expect(feedback).toHaveText('Copied');
        await expect(userFeedback).toBeEmpty();

        // A write started before leaving the cached page must not report an error on return.
        await page.evaluate(() => {
          Object.defineProperty(navigator.clipboard, 'writeText', {
            configurable: true,
            value: () =>
              new Promise<void>((_, reject) => {
                document.documentElement.dataset.copyPending = 'true';
                window.addEventListener(
                  'reject-test-copy',
                  () => {
                    delete document.documentElement.dataset.copyPending;
                    reject(new DOMException('Stale clipboard denial', 'NotAllowedError'));
                  },
                  { once: true },
                );
              }),
          });
        });
        await assistantCopy.click();
        await expect(page.locator('html')).toHaveAttribute('data-copy-pending', 'true');
        await goBackFromChat(page, homeUrl);
        await enterChat(page, site);
        await expect(assistantCopy).toHaveAttribute('aria-busy', 'true');
        await page.evaluate(() => window.dispatchEvent(new Event('reject-test-copy')));
        await expect(assistantCopy).toBeEnabled();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(feedback).toBeEmpty();

        // Force browser rejection at the actual clipboard boundary; ZButton owns the error UI.
        await page.evaluate(() => {
          Object.defineProperty(navigator.clipboard, 'writeText', {
            configurable: true,
            value: () => Promise.reject(new DOMException('Clipboard denied', 'NotAllowedError')),
          });
        });
        await assistantCopy.click();
        await expect(page.getByRole('dialog').getByText('Clipboard denied')).toBeVisible();
        await expect(feedback).toBeEmpty();
        await expect.poll(readClipboard).toBe(history.messages[1].text);
      } finally {
        await page.evaluate(() => {
          window.dispatchEvent(new Event('reject-test-copy'));
          Reflect.deleteProperty(navigator.clipboard, 'writeText');
          return navigator.clipboard.writeText('');
        });
      }
      expect(errors).toEqual({ page: 0, hydration: 0 });
      completed = true;
    } finally {
      await finishTest(page, completed, async () => {
        if (conversationId !== undefined) {
          await cleanupConversations(request, account, sends, [conversationId], site.id);
        }
      });
    }
  },
);

test(
  'AI chat: selecting the header link closes the narrow Admin actions menu',
  { tag: ['@admin', '@ai', '@flow', '@layout'] },
  async ({ page }) => {
    const site = sites[0];
    await page.setViewportSize({ width: 600, height: 900 });
    await loginAtSiteHome(page, site, { username: 'admin', password: '123456' });

    const actions = page.getByTestId('header-actions');
    const more = actions.getByRole('button', { name: 'More actions', exact: true });
    const panel = actions.locator('.header-actions-panel');
    await more.click();
    await expect(panel).toBeVisible();
    await panel.getByTestId('ai-chat-nav').click();
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toBeHidden();
    await expect(page).toHaveURL(`${site.prefix}${chatPath}`);
    await expect(page.getByTestId('ai-chat-input')).toBeVisible();
  },
);

const adminTasks = [
  {
    site: sites[0],
    resource: 'training-student%3Astudent',
    width: 1440,
    workspaceTitle: undefined,
  },
  {
    site: sites[3],
    resource: 'commerce-promotion%3AcouponTemplate',
    width: 320,
    workspaceTitle: 'Coupon Template',
  },
] as const;

for (const { site, resource, width, workspaceTitle } of adminTasks) {
  test(
    `AI chat: ${site.id} returns to the recent business task from the header`,
    { tag: ['@admin', '@ai', '@flow', '@layout'] },
    async ({ page }) => {
      test.setTimeout(60_000);
      const errors = observeBrowser(page, []);
      const input = page.getByTestId('ai-chat-input');
      const returnLink = page.getByTestId('recent-tab-link');
      const taskTabs = page.getByTestId('tab-items');
      const documentMarker = page.locator('html');
      const taskPath = `${site.prefix}/rest/resource/${resource}/create?from=workbench#task`;
      let completed = false;
      try {
        await page.setViewportSize({ width, height: 900 });
        await loginAtSiteHome(page, site, { username: 'admin', password: '123456' });
        await page.goto(taskPath);
        await expect(documentMarker).toHaveAttribute('data-zova-hydrated', site.id);
        await expect(taskTabs).toHaveAttribute('data-compact', String(width < 600));
        const activeTask = taskTabs.getByRole('tab', { selected: true });
        await expect(activeTask).toBeVisible();
        if (workspaceTitle) {
          await expect(page.getByRole('group', { name: 'Basic Information' })).toBeVisible();
        } else {
          await expect(activeTask).toHaveText(/\S/);
        }
        const title = workspaceTitle ?? (await activeTask.textContent())?.trim();
        await expect(returnLink).toHaveCount(0);
        await documentMarker.evaluate(element =>
          element.setAttribute('data-ai-e2e-document', 'original'),
        );

        await enterChat(page, site);
        await expect(returnLink).toBeVisible();
        await expect(returnLink).toHaveAccessibleName(`Return to ${title}`);
        await expect(returnLink).toHaveAttribute('href', taskPath);
        await expect(returnLink).not.toHaveAttribute('aria-current', 'page');
        await expect(page.locator('[role="tab"].tab-active')).toHaveCount(0);
        await expect(taskTabs).toHaveCount(0);
        const draft = 'Unsent draft while switching to a business task';
        await input.fill(draft);
        await returnLink.focus();
        await returnLink.press('Enter');
        await expect(page).toHaveURL(taskPath);
        await expect(documentMarker).toHaveAttribute('data-ai-e2e-document', 'original');
        await expect(activeTask).toBeVisible();
        await expect(returnLink).toHaveCount(0);

        await enterChat(page, site);
        await expect(input).toHaveValue(draft);
        await expect(returnLink).toHaveAttribute('href', taskPath);
        // The ordinary tabs may be restored; the return target never is.
        await page.reload();
        await expect(documentMarker).toHaveAttribute('data-zova-hydrated', site.id);
        await expect(input).toBeVisible();
        await expect(returnLink).toHaveCount(0);
        expect(errors).toEqual({ page: 0, hydration: 0 });
        completed = true;
      } finally {
        await finishTest(page, completed, async () => {});
      }
    },
  );
}

test(
  'AI chat: Admin bounds history polling for a recovered run and can refresh saved state',
  { tag: ['@admin', '@ai', '@flow'] },
  async ({ page, request }) => {
    const site = sites[0];
    let account: Account | undefined;
    let conversation: Conversation | undefined;
    let completed = false;
    const sends: Send[] = [];
    const errors = observeBrowser(page, sends);
    try {
      account = (await loginAccount(request, { username: 'admin', password: '123456' })).account;
      conversation = await postChat<Conversation>(request, account, 'create', {}, site.id);
      const id = conversation.id;
      let activeRunId: Identity | null = 8;
      let historyReads = 0;
      await page.route(`**${chatApiPath}/history`, async route => {
        const req = route.request();
        if (
          req.method() !== 'POST' ||
          req.headers()['x-vona-openapi-schema'] ||
          String(req.postDataJSON().conversationId) !== String(id)
        ) {
          await route.continue();
          return;
        }
        historyReads++;
        await route.fulfill({
          json: {
            code: 0,
            data: {
              conversation: { ...conversation, activeRunId },
              pendingProposal: null,
              messages: [],
            },
          },
        });
      });
      await page.clock.install();
      await loginAtSiteHome(page, site, account);
      const homeUrl = page.url();
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 60_000));
      await enterChat(page, site);
      const row = conversationRow(page, id).locator('button[aria-pressed]');
      if ((await row.getAttribute('aria-pressed')) !== 'true') await row.click();
      const status = page.getByTestId('ai-chat-status');
      const input = page.getByTestId('ai-chat-input');
      await expect(status).toHaveText('Waiting for saved request state.');
      await expect(input).toBeDisabled();

      let before = historyReads;
      await page.clock.runFor(1500);
      await expect.poll(() => historyReads).toBe(before + 1);
      await page.goBack();
      await expect(page).toHaveURL(homeUrl);
      // Advance the route's leave transition without reaching the next poll.
      await page.clock.runFor(100);
      await expect(page.getByTestId('ai-chat')).toBeHidden();
      before = historyReads;
      await page.clock.runFor(4400);
      expect(historyReads).toBe(before);
      await enterChat(page, site);

      before = historyReads;
      await page.clock.runFor(10_000);
      expect(historyReads).toBe(before);
      await page.clock.runFor(5000);
      await expect.poll(() => historyReads).toBe(before + 1);
      before = historyReads;
      await page.clock.fastForward(40_000);
      await expect.poll(() => historyReads).toBe(before + 1);
      before = historyReads;
      await page.clock.runFor(20_000);
      expect(historyReads).toBe(before);
      await expect(input).toBeDisabled();

      activeRunId = null;
      const refreshed = waitForApiResponse(page, `${chatApiPath}/history`);
      await page.getByRole('button', { name: 'Refresh saved state' }).click();
      expect((await refreshed).ok()).toBe(true);
      await expect(status).toHaveText('Ready');
      await expect(input).toBeEnabled();
      expect(historyReads).toBe(before + 1);
      expect(sends).toEqual([]);
      expect(errors).toEqual({ page: 0, hydration: 0 });
      completed = true;
    } finally {
      await finishTest(page, completed, async () => {
        if (account && conversation) {
          await cleanupConversations(request, account, sends, [conversation.id], site.id);
        }
      });
    }
  },
);

test(
  'AI chat: Web draft and dialogs respect same-document hiding and logout',
  { tag: ['@web', '@ai', '@flow'] },
  async ({ page, request, baseURL }) => {
    test.setTimeout(120_000);
    if (!baseURL) throw new Error('Managed E2E origin unavailable');
    let account: Account | undefined;
    let completed = false;
    let attemptedLogout = false;
    const sends: Send[] = [];
    const errors = observeBrowser(page, sends);
    let imageCleanupErrors = 0;
    // Zova reports teardown errors to the console rather than as uncaught page errors.
    page.on('console', message => {
      if (message.type() === 'error' && message.text().includes("reading 'clearImage'")) {
        imageCleanupErrors++;
      }
    });
    const site = sites[1];
    try {
      account = await registerAccount(request, new URL(baseURL).origin, value => (account = value));
      await loginAtSiteHome(page, site, account);
      const homeUrl = page.url();
      await enterChat(page, site);
      const conversation = await newConversation(page);
      const row = conversationRow(page, conversation.id);
      const input = page.getByTestId('ai-chat-input');
      const draft = 'An unsent draft\nwith two lines';
      const documentMarker = page.locator('html');
      await documentMarker.evaluate(element =>
        element.setAttribute('data-ai-e2e-document', 'original'),
      );
      await input.evaluate(element => element.setAttribute('data-ai-e2e-composer', 'original'));
      await input.fill(draft);

      for (const action of ['rename', 'delete']) {
        await row.getByRole('button', { name: 'More actions', exact: true }).click();
        await row.getByTestId(`ai-chat-${action}`).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        if (action === 'rename') await dialog.getByRole('textbox').fill('Unsubmitted title');
        await goBackFromChat(page, homeUrl);
        await expect(dialog).toHaveCount(0);
        await enterChat(page, site);
        await expect(dialog).toHaveCount(0);
        await expect(input).toHaveValue(draft);
        await expect(row.locator('button[aria-pressed]')).toHaveAttribute('aria-pressed', 'true');
      }
      const history = await readHistory(request, account, conversation.id);
      expect(history.conversation.title).toBe(conversation.title);
      expect(history.messages).toEqual([]);

      // Logout while Chat is hidden. Re-enter as the same user in the same document:
      // the persisted conversation may return, but its previous composer and queued receipts cannot.
      const receipts = await suspendHistoryReceipts(page);
      try {
        await goBackFromChat(page, homeUrl);
        const logout = page.getByText('Logout', { exact: true });
        const userMenu = page.locator('details').filter({ has: logout });
        await userMenu.locator('summary').click();
        const loggedOut = waitForApiResponse(page, '/api/home/user/passport/logout');
        attemptedLogout = true;
        await logout.click();
        expect((await loggedOut).ok()).toBe(true);
        await expect(page).toHaveURL(url => url.pathname === '/login');
        await expect(page.getByTestId('ai-chat-nav')).toHaveCount(0);
        await expect(documentMarker).toHaveAttribute('data-ai-e2e-document', 'original');
        await submitLogin(page, account);
        await expect(page.getByTestId('ai-chat-nav')).toBeVisible();
        expect(await receipts.evaluate(state => state.afterRelogin())).toEqual({
          accountChanged: true,
          canUseChat: true,
          invalidated: ['new-receipt'],
        });
      } finally {
        await receipts.evaluate(state => state.dispose());
        await receipts.dispose();
      }
      await enterChat(page, site);
      await expect(documentMarker).toHaveAttribute('data-ai-e2e-document', 'original');
      await expect(input).not.toHaveAttribute('data-ai-e2e-composer', 'original');
      await expect(input).toHaveValue('');
      await expect(row).toBeVisible();
      expect(sends).toEqual([]);
      expect(errors).toEqual({ page: 0, hydration: 0 });
      expect(imageCleanupErrors, 'chat image cleanup console errors').toBe(0);
      completed = true;
    } finally {
      await finishTest(page, completed, async () => {
        if (!account) return;
        // Auth-mode logout may revoke the API credential issued for this same login identity.
        if (attemptedLogout) {
          try {
            account.headers = (await loginAccount(request, account)).account.headers;
          } catch {
            throw new CleanupError('fixture account reauthenticate: failed');
          }
        }
        await cleanupFixtures(request, account, sends);
      });
    }
  },
);

test(
  'AI chat: first send creates a conversation, incremental text persists and session SSR reload hydrates saved history',
  { tag: ['@web', '@ssr', '@ai', '@flow'] },
  async ({ page, request, baseURL }) => {
    test.setTimeout(120_000);
    if (!baseURL) throw new Error('Managed E2E origin unavailable');
    let account: Account | undefined;
    let completed = false;
    const sends: Send[] = [];
    const errors = observeBrowser(page, sends);
    const prompt = `[slow] Saved chat ${randomBytes(8).toString('hex')}\n${'Scrollable response line. '.repeat(80).trimEnd()}`;
    const { promise: savedHistoryGate, resolve: releaseSavedHistory } =
      Promise.withResolvers<void>();
    try {
      account = await registerAccount(
        request,
        new URL(baseURL).origin,
        registered => (account = registered),
      );
      await loginBrowser(page, account);
      const input = page.getByTestId('ai-chat-input');
      await expect(input).toBeEnabled();
      await expect(page.getByTestId('ai-chat-conversation')).toHaveCount(0);
      await expect(page.getByTestId('ai-chat-send')).toBeDisabled();
      await input.press('Enter');
      await expect(input).toHaveValue('');
      await input.fill('First line');
      await input.press('End');
      await input.press('Shift+Enter');
      await input.press('a');
      await expect(input).toHaveValue('First line\na');
      await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
      await input.dispatchEvent('keydown', { key: 'Enter', keyCode: 229 });
      await input.dispatchEvent('keydown', { key: 'Enter', repeat: true });
      expect(await postChat<Conversation[]>(request, account, 'list', {})).toEqual([]);
      expect(sends).toHaveLength(0);
      await input.fill(prompt);

      // A failed creation must leave the draft available for another attempt.
      await page.route(
        `**${chatApiPath}/create`,
        route =>
          route.fulfill({ status: 503, json: { code: 503, message: 'Service unavailable' } }),
        { times: 1 },
      );
      await page.getByTestId('ai-chat-send').click();
      const creationError = page.getByRole('dialog');
      await expect(creationError).toContainText('Service unavailable');
      await creationError.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(creationError).toHaveCount(0);
      await expect(input).toBeEnabled();
      await expect(input).toHaveValue(prompt);
      expect(await postChat<Conversation[]>(request, account, 'list', {})).toEqual([]);
      expect(sends).toHaveLength(0);

      // Keep the first browser reads untitled without delaying the actual SSE response.
      let showTitle = false;
      let savedHistoryBlocked = false;
      const titleReads = /\/api\/cabloy\/ai\/chat\/(history|list)$/;
      await page.route(titleReads, async route => {
        if (showTitle || route.request().headers()['x-vona-openapi-schema']) {
          await route.continue();
          return;
        }
        const response = await route.fetch();
        if (!response.ok()) {
          await route.fulfill({ response });
          return;
        }
        const json = (await response.json()) as { data: History | Conversation[] };
        const conversations = Array.isArray(json.data) ? json.data : [json.data.conversation];
        for (const conversation of conversations) conversation.title = '';
        if (
          !Array.isArray(json.data) &&
          json.data.messages.some(item => item.role === 'assistant')
        ) {
          savedHistoryBlocked = true;
          await savedHistoryGate;
        }
        await route.fulfill({ response, json });
      });

      let releaseCreation!: () => void;
      const creationGate = new Promise<void>(resolve => {
        releaseCreation = resolve;
      });
      await page.route(
        `**${chatApiPath}/create`,
        async route => {
          await creationGate;
          await route.continue();
        },
        { times: 1 },
      );
      const created = waitForApiResponse(page, `${chatApiPath}/create`);
      const sent = waitForApiResponse(page, `${chatApiPath}/send`);
      try {
        await input.press('Enter');
        await expect(input).toBeDisabled();
        const sendButton = page.getByTestId('ai-chat-send');
        await expect(sendButton).toBeDisabled();
        await expect(sendButton).toHaveAccessibleName('Send');
        await expect(page.getByTestId('ai-chat-new')).toBeDisabled();
        const spinner = sendButton.locator('.basic-button__spinner');
        await expect(spinner).toBeVisible();
        await expect(spinner).toHaveCSS('mask-image', /^url\(/);
        const body = page.locator('body');
        const colorMode = page
          .getByTestId('header-actions')
          .locator('summary[aria-label="Color mode"]');
        for (const mode of ['Dark', 'Light']) {
          const theme = mode.toLowerCase();
          if ((await body.getAttribute('data-theme')) !== theme) {
            await colorMode.click();
            await page.getByRole('button', { name: mode, exact: true }).click();
          }
          await expect(body).toHaveAttribute('data-theme', theme);
          const contrast = await spinner.evaluate(element => {
            const button = element.closest('button')!;
            // Resolve CSS colors and composite the translucent disabled button over the chat panel.
            const ctx = element.ownerDocument.createElement('canvas').getContext('2d')!;
            const luminance = () => {
              const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, value => {
                const channel = value / 255;
                return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
              });
              return 0.2126 * r + 0.7152 * g + 0.0722 * b;
            };
            for (const element of [button.closest('main')!, button]) {
              ctx.fillStyle = getComputedStyle(element).backgroundColor;
              ctx.fillRect(0, 0, 1, 1);
            }
            const background = luminance();
            ctx.fillStyle = getComputedStyle(element).backgroundColor;
            ctx.fillRect(0, 0, 1, 1);
            const foreground = luminance();
            return (
              (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05)
            );
          });
          expect(contrast, `${mode} spinner contrast`).toBeGreaterThanOrEqual(4.5);
        }
      } finally {
        releaseCreation();
      }
      const createdResponse = await created;
      expect(createdResponse.ok()).toBe(true);
      const conversation = (await createdResponse.json()).data as Conversation;
      const sentResponse = await sent;
      expect(sentResponse.status()).toBe(200);
      const send = sentResponse.request().postDataJSON() as Send;
      expect(send.text).toBe(prompt);
      expect(String(send.conversationId)).toBe(String(conversation.id));
      await expect(input).toHaveValue('');
      expect(await postChat<Conversation[]>(request, account, 'list', {})).toHaveLength(1);
      const stream = page.getByTestId('ai-chat-stream');
      const streamBubble = stream.locator('.chat-bubble');
      await expect(streamBubble).toHaveText(responsePrefix, {
        timeout: streamTimeout,
        useInnerText: false,
      });
      await expect(streamBubble.locator('.markdown-renderer')).toHaveCSS(
        'content-visibility',
        'visible',
      );
      await expect(page.getByTestId('ai-chat-status')).toHaveText('Receiving response…');
      await expect(
        page.getByTestId('ai-chat-messages').locator('article.chat-end .chat-header'),
      ).toHaveText('You');
      // Mark the live article to verify the save handoff updates it in place.
      await stream.evaluate(article => article.setAttribute('data-observed-live-reply', ''));
      await expect
        .poll(async () => (await readMessageScroll(page)).bottomDistance, {
          timeout: streamTimeout,
        })
        .toBeLessThanOrEqual(2);
      const prefixScroll = await readMessageScroll(page);
      expect(prefixScroll.scrollHeight).toBeGreaterThan(prefixScroll.clientHeight);
      expect(prefixScroll.bottomDistance).toBeLessThanOrEqual(2);

      await page.getByTestId('ai-chat-messages').evaluate(element => {
        element.scrollTop = 0;
      });
      await expect
        .poll(async () => (await readMessageScroll(page)).bottomDistance, {
          timeout: streamTimeout,
        })
        .toBeGreaterThan(64);
      const pausedScroll = await readMessageScroll(page);
      await expect(streamBubble).toHaveText(
        `${responsePrefix}${prompt.slice(0, Math.ceil(prompt.length / 2))}`,
        { timeout: streamTimeout, useInnerText: false },
      );
      await expect(page.getByTestId('ai-chat-status')).toHaveText('Receiving response…');
      const pausedGrowth = await readMessageScroll(page);
      expect(pausedGrowth.scrollHeight).toBeGreaterThan(pausedScroll.scrollHeight);
      expect(pausedGrowth.bottomDistance).toBeGreaterThan(64);

      await page.getByTestId('ai-chat-messages').evaluate(element => {
        element.scrollTop = element.scrollHeight;
      });
      await expect
        .poll(async () => (await readMessageScroll(page)).bottomDistance, {
          timeout: streamTimeout,
        })
        .toBeLessThanOrEqual(64);
      expect((await waitForTerminal(request, account, send)).status).toBe('completed');
      // Hold back only the saved history response so the handoff gap is observable.
      try {
        await expect.poll(() => savedHistoryBlocked, { timeout: streamTimeout }).toBe(true);
        await expect(page.getByTestId('ai-chat-stop')).toHaveCount(0);
        await expect(streamBubble).toHaveText(`${responsePrefix}${prompt}`, {
          useInnerText: false,
        });
        await expect(stream.locator('time')).toHaveCount(0);
        await expect(stream.getByRole('button', { name: 'Copy message' })).toHaveCount(0);
      } finally {
        releaseSavedHistory();
      }
      const history = await readHistory(request, account, conversation.id);
      expectCompletedHistory(history, prompt);
      await expect(page.getByTestId('ai-chat-status')).toHaveText('Ready');
      await expect(stream).toHaveCount(0);
      await expect(
        page.getByTestId('ai-chat-messages').locator('[data-observed-live-reply]'),
      ).toContainText(`${responsePrefix}${prompt}`);
      await expect(page.getByTestId('ai-chat-messages').locator('article.chat')).toHaveCount(2);
      await expect(page.getByTestId('ai-chat-error')).toHaveCount(0);
      const heading = page.getByTestId('ai-chat').getByRole('heading', { level: 2 });
      const row = conversationRow(page, conversation.id);
      await expect(input).toBeEnabled();
      await expect(heading).toHaveText('New conversation');
      await expect(
        row.getByRole('button', { name: 'New conversation', exact: true }),
      ).toBeVisible();
      // Keep the title hidden beyond the old 6.5s refresh window.
      await page.waitForTimeout(8_000);
      showTitle = true;
      const title = `${responsePrefix}${prompt.replace(/\s+/g, ' ')}`.slice(0, 120);
      await expect(heading).toHaveText(title, { timeout: 10_000 });
      await expect(row.getByRole('button', { name: title, exact: true })).toBeVisible();
      await expect(page.getByTestId('ai-chat-status')).toHaveText('Ready');
      await page.unroute(titleReads);

      const document = await page.reload({ waitUntil: 'load' });
      expect(document?.ok()).toBe(true);
      expect(document!.headers()['cache-control']).toBe('private, no-store');
      const serverMessages = await page.evaluate(
        html => {
          const transcript = new DOMParser()
            .parseFromString(html, 'text/html')
            .querySelector('[data-testid="ai-chat-messages"]');
          return {
            text: transcript?.textContent,
            times: Array.from(transcript?.querySelectorAll('time') ?? [], time => time.dateTime),
          };
        },
        await document!.text(),
      );
      const timestamps = history.messages.map(message => new Date(message.createdAt).toISOString());
      expect(serverMessages.text).toContain(`${responsePrefix}${prompt}`);
      expect(serverMessages.times).toEqual(timestamps);
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'web');
      const transcript = page.getByTestId('ai-chat-messages');
      await expect(transcript).toContainText(`${responsePrefix}${prompt}`);
      await expect(transcript.getByRole('button', { name: 'Copy message' })).toHaveCount(2);
      for (const [i, timestamp] of timestamps.entries()) {
        await expect(transcript.locator('time').nth(i)).toHaveAttribute('datetime', timestamp);
      }
      const reloaded = await readHistory(request, account, conversation.id);
      expectCompletedHistory(reloaded, prompt);
      expect(reloaded.messages.map(message => message.id)).toEqual(
        history.messages.map(message => message.id),
      );
      expect(sends).toHaveLength(1);
      expect(errors).toEqual({ page: 0, hydration: 0 });
      completed = true;
    } finally {
      releaseSavedHistory();
      await finishTest(page, completed, async () => {
        if (account) await cleanupFixtures(request, account, sends);
      });
    }
  },
);

test(
  'AI chat: Stop reconciles terminal history and permits a subsequent completed turn',
  { tag: ['@web', '@ai', '@flow'] },
  async ({ page, request, baseURL }) => {
    test.setTimeout(120_000);
    if (!baseURL) throw new Error('Managed E2E origin unavailable');
    let account: Account | undefined;
    let completed = false;
    const sends: Send[] = [];
    const errors = observeBrowser(page, sends);
    try {
      account = await registerAccount(
        request,
        new URL(baseURL).origin,
        registered => (account = registered),
      );
      await loginBrowser(page, account);
      const conversation = await newConversation(page);
      const prompt = `[slow] Stop chat ${randomBytes(8).toString('hex')}`;
      const stopped = await sendMessage(page, prompt);
      await expectIncrementalText(page, prompt);
      await page.getByTestId('ai-chat-stop').click();
      expect((await waitForTerminal(request, account, stopped)).status).toBe('aborted');
      const history = await readHistory(request, account, conversation.id);
      expect(history.conversation.activeRunId).toBeNull();
      expect(history.messages).toEqual([]);
      // The chat should recover without a manual refresh.
      await expect(page.getByTestId('ai-chat-input')).toBeEnabled();
      await expect(page.getByTestId('ai-chat-status')).toHaveText('Ready');
      await expect(page.getByTestId('ai-chat-stream')).toHaveCount(0);
      await expect(page.getByTestId('ai-chat-messages')).not.toContainText(prompt);

      // A stopped partial response is not model history or a permanently held active claim.
      const recoveredPrompt = `Recovered chat ${randomBytes(8).toString('hex')}`;
      const recovered = await sendMessage(page, recoveredPrompt);
      expect((await waitForTerminal(request, account, recovered)).status).toBe('completed');
      await expect(page.getByTestId('ai-chat-messages')).toContainText(
        `${responsePrefix}${recoveredPrompt}`,
      );
      expectCompletedHistory(await readHistory(request, account, conversation.id), recoveredPrompt);
      expect(errors).toEqual({ page: 0, hydration: 0 });
      completed = true;
    } finally {
      await finishTest(page, completed, async () => {
        if (account) await cleanupFixtures(request, account, sends);
      });
    }
  },
);

test(
  'AI chat: conversation switching and page disposal abort old streams without leaking text',
  { tag: ['@web', '@ai', '@flow'] },
  async ({ page, request, baseURL }) => {
    test.setTimeout(120_000);
    if (!baseURL) throw new Error('Managed E2E origin unavailable');
    let account: Account | undefined;
    let completed = false;
    const sends: Send[] = [];
    const errors = observeBrowser(page, sends);
    try {
      account = await registerAccount(
        request,
        new URL(baseURL).origin,
        registered => (account = registered),
      );
      await loginBrowser(page, account);
      const first = await newConversation(page);
      const second = await newConversation(page);
      await conversationRow(page, first.id).locator('button[aria-pressed]').click();
      const switchedPrompt = `[slow] Switched chat ${randomBytes(8).toString('hex')}`;
      const switched = await sendMessage(page, switchedPrompt);
      await expectIncrementalText(page, switchedPrompt);
      await conversationRow(page, second.id).locator('button[aria-pressed]').click();
      expect((await waitForTerminal(request, account, switched)).status).toBe('aborted');
      await expect(page.getByTestId('ai-chat-messages')).not.toContainText(switchedPrompt);
      await expect(page.getByTestId('ai-chat-messages')).not.toContainText(responsePrefix);
      expect((await readHistory(request, account, first.id)).messages).toEqual([]);

      const secondPrompt = `Separate chat ${randomBytes(8).toString('hex')}`;
      const secondSend = await sendMessage(page, secondPrompt);
      expect(String(secondSend.conversationId)).toBe(String(second.id));
      expect((await waitForTerminal(request, account, secondSend)).status).toBe('completed');
      expectCompletedHistory(await readHistory(request, account, second.id), secondPrompt);
      await expect(page.getByTestId('ai-chat-messages')).toContainText(
        `${responsePrefix}${secondPrompt}`,
      );
      await expect(page.getByTestId('ai-chat-messages')).not.toContainText(switchedPrompt);

      await conversationRow(page, first.id).locator('button[aria-pressed]').click();
      const disposedPrompt = `[slow] Disposed chat ${randomBytes(8).toString('hex')}`;
      const disposed = await sendMessage(page, disposedPrompt);
      await expectIncrementalText(page, disposedPrompt);
      await page.goto('/home/user/account', { waitUntil: 'load' });
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'web');
      expect((await waitForTerminal(request, account, disposed)).status).toBe('aborted');
      expect((await readHistory(request, account, first.id)).messages).toEqual([]);
      await page.goto(chatPath, { waitUntil: 'load' });
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'web');
      await conversationRow(page, second.id).locator('button[aria-pressed]').click();
      await expect(page.getByTestId('ai-chat-messages')).toContainText(
        `${responsePrefix}${secondPrompt}`,
      );
      await expect(page.getByTestId('ai-chat-messages')).not.toContainText(disposedPrompt);
      expectCompletedHistory(await readHistory(request, account, second.id), secondPrompt);
      expect(errors).toEqual({ page: 0, hydration: 0 });
      completed = true;
    } finally {
      await finishTest(page, completed, async () => {
        if (account) await cleanupFixtures(request, account, sends);
      });
    }
  },
);
