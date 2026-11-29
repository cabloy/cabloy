import type { Page } from '@playwright/test';

import { expect, test } from '../scripts/managedTest.ts';

const chatPath = '/admin/cabloy/ai/chat';
const chatApi = '/api/cabloy/ai/chat';
const directPrompt = '[chat-direct] Draft a short welcome message.';
const directAnswer = `AI test response: ${directPrompt}`;
const listPrompt = '[catalog-list] List the products matching o.';
const listTitles = ['Wireless Headphones', 'Laptop', 'TypeScript Handbook'];
const restatePrompt = '[chat-restate] What was the first result?';
const restateAnswer = 'The first result was Wireless Headphones.';
const followupPrompt = '[catalog-followup] What category is the first result in?';
const followupAnswer = 'Wireless Headphones is in Electronics.';

test.use({
  ...(process.env.CABLOY_AI_AGENT_BROWSER_CHROME === '1' && { channel: 'chrome' }),
  trace: 'off',
  video: 'off',
  screenshot: 'off',
});

function responseFor(page: Page, path: string) {
  return page.waitForResponse(
    response =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === path &&
      !response.request().headers()['x-vona-openapi-schema'],
  );
}

test(
  'Admin AI Chat uses local tools and restores an exact Student proposal before confirmation',
  {
    tag: ['@admin', '@ssr', '@ai'],
  },
  async ({ page, baseURL, request }) => {
    const {
      CABLOY_AI_AGENT_BROWSER_PREPARED: prepared,
      CABLOY_AI_AGENT_BROWSER_ORIGIN: origin,
      CABLOY_AI_AGENT_BROWSER_USERNAME: username,
      CABLOY_AI_AGENT_BROWSER_PASSWORD: password,
      CABLOY_AI_AGENT_BROWSER_STUDENT: studentSuffix,
      CABLOY_AI_AGENT_BROWSER_SCENARIO: scenario,
      CABLOY_AI_AGENT_BROWSER_COUNT: expectedCount,
      CABLOY_AI_AGENT_BROWSER_INSTANCE: instanceName,
      CABLOY_AI_AGENT_BROWSER_INSTANCE_HEADER: instanceHeader,
      VONA_TEST_RUN_ID: runId,
    } = process.env;
    test.skip(
      !prepared,
      'Requires the Agent test to prepare a private account and server-side grant',
    );
    if (
      !runId ||
      prepared !== runId ||
      !username ||
      !password ||
      !origin ||
      !baseURL ||
      !studentSuffix ||
      !/^[a-z0-9-]{1,64}$/i.test(studentSuffix) ||
      (scenario !== 'proposal' && scenario !== 'count') ||
      (scenario === 'count' &&
        (instanceName !== 'shareTest' || !instanceHeader || !/^\d+$/.test(expectedCount ?? '')))
    ) {
      throw new Error('Agent browser fixture does not match the managed run');
    }
    const studentName = `Synthetic Student ${studentSuffix}`;
    const studentPrompt = `[student-name ${studentSuffix}]`;
    const studentFollowup = '[student-fields 00000001234 2]';
    const clarification = 'What is the mobile number and training stage?';
    const target = new URL(origin);
    if (
      target.origin !== origin ||
      target.port !== new URL(baseURL).port ||
      target.protocol !== 'http:' ||
      !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)
    ) {
      throw new Error('Agent browser fixture requires the managed loopback origin');
    }
    const instanceHeaders =
      instanceName && instanceHeader ? { [instanceHeader]: instanceName } : {};
    if (instanceName) {
      await page.route(`${origin}/**`, route =>
        route.continue({ headers: { ...route.request().headers(), ...instanceHeaders } }),
      );
    }
    let loginToken: string | undefined;
    try {
      console.warn('ai-chat-agent-browser-login');
      const errors = { page: 0, hydration: 0 };
      page.on('pageerror', () => errors.page++);
      page.on('console', message => {
        if (/hydrat(?:ion|e).*mismatch|mismatch.*hydrat/i.test(message.text())) errors.hydration++;
      });
      await test.step('Sign in to the prepared Admin account', async () => {
        await page.goto(`${origin}/admin/login`, { waitUntil: 'load' });
        await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'admin');
        await page.getByPlaceholder('Your Username').fill(username);
        await page.getByPlaceholder('Your Password').fill(password);
        await expect(page.getByPlaceholder('Please input captcha')).not.toHaveValue('');
        const login = responseFor(page, '/api/home/user/passport/login');
        await page.getByRole('button', { name: 'Login', exact: true }).click();
        const response = await login;
        expect(response.ok()).toBe(true);
        loginToken = (await response.json()).data?.jwt?.accessToken;
        expect(typeof loginToken === 'string').toBe(true);
        await expect(page).not.toHaveURL(url => url.pathname === '/admin/login');
        await page.goto(`${origin}${chatPath}`, { waitUntil: 'load' });
        await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'admin');
      });

      console.warn('ai-chat-agent-browser-send');
      const toggle = page.getByTestId('ai-chat-agent-toggle');
      const progress = page.getByTestId('ai-chat-agent-progress-item');
      const conversations = page.getByTestId('ai-chat-conversation');
      const messages = page.getByTestId('ai-chat-messages');
      const replies = messages.locator('article.chat-start .chat-bubble');
      const card = page.getByTestId('ai-chat-pending-proposal');
      const confirm = card.getByTestId('ai-chat-confirm');
      const reject = card.getByTestId('ai-chat-reject');
      const status = page.getByTestId('ai-chat-status');
      let conversationId: string | undefined;
      const requestKeys = new Set<string>();
      const send = async (
        text: string,
        expectedProgress: string[],
        messageCount: number,
        pending = false,
      ) => {
        await page.getByTestId('ai-chat-input').fill(text);
        const sent = responseFor(page, `${chatApi}/send`);
        await page.getByTestId('ai-chat-send').click();
        const response = await sent;
        expect(response.ok()).toBe(true);
        expect(response.headers()['x-vercel-ai-ui-message-stream']).toBe('v1');
        const body = response.request().postDataJSON();
        expect(body).toEqual({
          ssrSiteId: 'admin',
          conversationId: expect.anything(),
          requestKey: expect.any(String),
          text,
        });
        expect(requestKeys.has(body.requestKey)).toBe(false);
        requestKeys.add(body.requestKey);
        conversationId ??= String(body.conversationId);
        expect(String(body.conversationId)).toBe(conversationId);
        if (expectedProgress.length) await expect(progress).toHaveText(expectedProgress);
        await expect(status).toHaveText(pending ? 'Waiting for confirmation' : 'Ready');
        await expect(conversations).toHaveCount(scenario === 'count' ? 2 : 1);
        await expect(conversations.first()).toHaveAttribute('data-conversation-id', conversationId);
        await expect(messages.locator('article')).toHaveCount(messageCount);
        if (!expectedProgress.length) await expect(progress).toHaveCount(0);
        await expect(page.getByTestId('ai-chat-error')).toHaveCount(0);
      };

      if (scenario === 'count') {
        await test.step('Count students in ordinary Chat and reload the saved reply', async () => {
          const prompt = '当前有多少学生';
          const answer = `当前共有 ${expectedCount} 名学生。`;
          await expect(toggle).toHaveCount(0);
          await expect(conversations).toHaveCount(1);
          await page.getByTestId('ai-chat-new').click();
          await expect(conversations).toHaveCount(2);
          const settled = responseFor(page, `${chatApi}/status`);
          await send(prompt, ['Aggregate Students: Completed'], 2);
          const result = await (await settled).json();
          expect({ status: result.data?.status, errorCode: result.data?.errorCode }).toEqual({
            status: 'completed',
            errorCode: null,
          });
          await expect(replies.last()).toHaveText(answer);
          await page.reload({ waitUntil: 'load' });
          await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'admin');
          await expect(replies.last()).toHaveText(answer);
          await expect(page.getByTestId('ai-chat-error')).toHaveCount(0);
          expect(errors).toEqual({ page: 0, hydration: 0 });
        });
        await test.step('Keep the unanswered prompt and follow up in the same conversation', async () => {
          const question = '[chat-output-limit] Explain the framework.';
          const followup = '请继续';
          const answer = 'Here is a shorter framework explanation.';
          const partial = 'Unfinished framework explanation.';
          const prompts = messages.locator('article.chat-end .chat-bubble');
          await page.getByTestId('ai-chat-input').fill(question);
          const sent = responseFor(page, `${chatApi}/send`);
          await page.getByTestId('ai-chat-send').click();
          const response = await sent;
          expect(response.ok()).toBe(true);
          expect(response.headers()['x-vercel-ai-ui-message-stream']).toBe('v1');
          const body = response.request().postDataJSON();
          expect(String(body.conversationId)).toBe(conversationId);
          expect(requestKeys.has(body.requestKey)).toBe(false);
          requestKeys.add(body.requestKey);
          await expect(page.getByTestId('ai-chat-error')).toHaveText(
            'The response reached the length limit. Try asking for a shorter answer.',
          );
          await expect(status).toHaveText('Ready');
          await expect(prompts).toHaveText(['当前有多少学生', question]);
          await expect(replies).toHaveText([`当前共有 ${expectedCount} 名学生。`]);
          await expect(messages).not.toContainText(partial);
          await send(followup, [], 5);
          await expect(replies.last()).toHaveText(answer);
          await page.reload({ waitUntil: 'load' });
          await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'admin');
          await expect(prompts).toHaveText(['当前有多少学生', question, followup]);
          await expect(replies).toHaveText([`当前共有 ${expectedCount} 名学生。`, answer]);
          await expect(messages).not.toContainText(partial);
          expect(errors).toEqual({ page: 0, hydration: 0 });
        });
        console.warn('ai-chat-agent-browser-count-passed');
        return;
      }

      await test.step('Send a direct reply without a mode switch or a pre-created conversation', async () => {
        await expect(toggle).toHaveCount(0);
        await expect(conversations).toHaveCount(0);
        await send(directPrompt, [], 2);
        await expect(replies.nth(0)).toHaveText(directAnswer);
      });

      await test.step('Search the catalog and show only the safe tool progress and ordered answer', async () => {
        await send(
          listPrompt,
          ['Read tool contract: Completed', 'commerce_products_search: Completed'],
          4,
        );
        await expect(replies.nth(1).locator('ol > li')).toHaveText(listTitles);
        await expect(messages).not.toContainText('Checking local tools');
      });

      await test.step('Restate the first result without using tools', async () => {
        await send(restatePrompt, [], 6);
        await expect(replies.nth(2)).toHaveText(restateAnswer);
      });

      await test.step('Look up the category for the first result in the same conversation', async () => {
        await send(
          followupPrompt,
          [
            'Read tool contract: Completed',
            'commerce_products_search: Completed',
            'commerce_product_detail: Completed',
          ],
          8,
        );
        await expect(replies.nth(3)).toHaveText(followupAnswer);
        await expect(messages).not.toContainText('Checking local tools');
      });

      const selectLocale = async (label: 'Chinese' | '英语') => {
        const actions = page.getByTestId('header-actions');
        const panel = actions.locator(':scope > .header-actions-panel');
        const more = actions.locator('button').first();
        const locale = panel.locator(':scope > ul > li > details').first();
        if (!(await panel.isVisible())) await more.click();
        await expect(panel).toBeVisible();
        await locale.locator('summary').click();
        await locale.getByText(label, { exact: true }).click();
      };

      const checkPreview = async (locale: 'en-us' | 'zh-cn' = 'en-us') => {
        const copy =
          locale === 'zh-cn'
            ? {
                title: '确认操作',
                tool: '工具',
                label: '创建学生',
                deadline: '确认截止时间',
                explanation: '请在截止时间前确认，逾期将不执行此操作。',
              }
            : {
                title: 'Confirm action',
                tool: 'Tool',
                label: 'Create Student',
                deadline: 'Confirmation deadline',
                explanation:
                  'Confirm before this deadline. After it passes, the action will not run.',
              };
        await expect(card.getByRole('heading', { name: copy.title })).toBeVisible();
        await expect(card.locator('dt')).toHaveText(['name', 'mobile', 'level']);
        await expect(card.locator('dd')).toHaveText([studentName, '00000001234', '2']);
        await expect(
          card
            .locator('div')
            .filter({ hasText: `${copy.tool}:` })
            .first(),
        ).toContainText(`${copy.tool}: ${copy.label}`);
        const deadline = card.locator('footer');
        await expect(deadline).toContainText(copy.deadline);
        await expect(deadline).toContainText(copy.explanation);
        await expect(deadline.locator('time')).toHaveAttribute('datetime', /^\d{4}-\d\d-\d\dT/);
        await expect(confirm).toBeEnabled();
        await expect(reject).toBeEnabled();
        await expect(page.getByTestId('ai-chat-send')).toBeDisabled();
        return deadline.locator('time');
      };

      const discovery = [
        'Load action guidance: Completed',
        'Read tool contract: Completed',
        'Read tool contract: Completed',
      ];
      await test.step('Ask for missing fields, then propose the Student in the same conversation', async () => {
        await send(studentPrompt, discovery, 10);
        await expect(replies.last()).toHaveText(clarification);
        await expect(card).toHaveCount(0);
        await send(
          studentFollowup,
          [...discovery, 'Create Student: Waiting for confirmation'],
          11,
          true,
        );
        const deadline = await checkPreview();
        const deadlineIso = await deadline.getAttribute('datetime');
        await selectLocale('Chinese');
        await checkPreview('zh-cn');
        await selectLocale('英语');
        await checkPreview();
        await expect(deadline).toHaveAttribute('datetime', deadlineIso!);
        await expect(replies).toHaveCount(5);
        await expect(messages).not.toContainText('Checking local tools');
        await expect(messages).not.toContainText('Action completed');
      });

      await test.step('Reload the saved proposal without replaying tool progress', async () => {
        const document = await page.reload({ waitUntil: 'load' });
        expect(document?.ok()).toBe(true);
        const serverHtml = await document!.text();
        expect(serverHtml).not.toContain('data-testid="ai-chat-agent-toggle"');
        expect(serverHtml).not.toContain('data-testid="ai-chat-agent-progress-item"');
        await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'admin');
        await expect(toggle).toHaveCount(0);
        await expect(conversations).toHaveCount(1);
        await expect(conversations).toHaveAttribute('data-conversation-id', conversationId!);
        await expect(messages.locator('article')).toHaveCount(11);
        await expect(messages.locator('article.chat-end .chat-bubble').last()).toHaveText(
          studentFollowup,
        );
        await expect(replies.nth(4)).toHaveText(clarification);
        await expect(replies.nth(0)).toHaveText(directAnswer);
        await expect(replies.nth(1).locator('ol > li')).toHaveText(listTitles);
        await expect(replies.nth(2)).toHaveText(restateAnswer);
        await expect(replies.nth(3)).toHaveText(followupAnswer);
        await expect(progress).toHaveCount(0);
        await checkPreview();
      });

      await test.step('Confirm the exact proposal and reload its receipt and authorized link', async () => {
        const sent = responseFor(page, `${chatApi}/decision`);
        await confirm.click();
        const response = await sent;
        expect(response.ok()).toBe(true);
        const body = response.request().postDataJSON();
        expect(body).toEqual({
          ssrSiteId: 'admin',
          conversationId: expect.anything(),
          proposalId: expect.anything(),
          decision: 'confirm',
        });
        expect(String(body.conversationId)).toBe(conversationId);

        const receipt = replies.nth(5);
        const receiptPattern =
          /Action completed: Create Student\.[\s\S]*"result":\s*"?(\d+)"?(?=\s*[,}])/;
        await expect(receipt).toHaveText(receiptPattern);
        const receiptText = (await receipt.textContent()) ?? '';
        const studentId = receiptPattern.exec(receiptText)?.[1];
        expect(studentId).toBeDefined();
        const pagePath = `/rest/resource/training-student%3Astudent/${studentId}`;
        const browserPath = `/admin${pagePath}`;
        const href = `${origin}${browserPath}`;
        const continuation = replies.nth(6);
        const recordLink = continuation.getByRole('link');
        const checkConfirmedHistory = async () => {
          await expect(card).toHaveCount(0);
          await expect(status).toHaveText('Ready');
          await expect(conversations).toHaveAttribute('data-conversation-id', conversationId!);
          await expect(messages.locator('article')).toHaveCount(13);
          await expect(receipt).toHaveText(receiptText);
          await expect(continuation).toHaveText('Open student record');
          await expect(continuation.getByRole('link')).toHaveCount(1);
          await expect(recordLink).toBeVisible();
          await expect(recordLink).toHaveAttribute('href', browserPath);
          await expect(recordLink).not.toHaveAttribute('href', pagePath);
          await expect(page.getByTestId('ai-chat-error')).toHaveCount(0);
        };
        await checkConfirmedHistory();
        await recordLink.click();
        await expect(page).toHaveURL(href);
        await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'admin');
        await page.goto(`${origin}${chatPath}`, { waitUntil: 'load' });
        await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'admin');
        await expect(recordLink).toHaveAttribute('href', browserPath);

        await page.reload({ waitUntil: 'load' });
        await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'admin');
        await checkConfirmedHistory();
        await expect(progress).toHaveCount(0);
        expect(errors).toEqual({ page: 0, hydration: 0 });
      });
    } finally {
      if (loginToken) {
        const response = await request.post(`${origin}/api/home/user/passport/logout`, {
          headers: { ...instanceHeaders, Authorization: `Bearer ${loginToken}` },
          maxRedirects: 0,
        });
        expect(response.ok()).toBe(true);
      }
    }
    console.warn('ai-chat-agent-browser-proposal-passed');
  },
);
