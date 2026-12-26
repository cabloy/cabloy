import type { APIRequestContext, Page } from '@playwright/test';

import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import {
  assertManagedAiAgentScenarioBinding,
  loadManagedAiAgentScenarioManifest,
} from '../scripts/aiAgentScenario.ts';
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
const vonaProjectPath = fileURLToPath(new URL('../../vona/', import.meta.url));

test.use({
  ...(process.env.CABLOY_AI_AGENT_BROWSER_CHROME === '1' && { channel: 'chrome' }),
  trace: 'off',
  video: 'off',
  screenshot: 'off',
});

function scenarioKeyForBrowserMode(scenario: 'count' | 'proposal' | 'image') {
  return scenario === 'image'
    ? 'training-student:chat-image-replacement'
    : `training-student:chat-${scenario}`;
}

function responseFor(page: Page, path: string) {
  return page.waitForResponse(
    response =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === path &&
      !response.request().headers()['x-vona-openapi-schema'],
  );
}

async function verifyImageChat(
  page: Page,
  request: APIRequestContext,
  origin: string,
  token: string,
) {
  const uploadPrompt = '[chat-image-upload] Upload this photo to training-record:sceneImage.';
  const studentNamePrompt = '请新建学生，姓名叫Kevin';
  const studentFieldsPrompt = '手机号111111111111，培训级别是基础班，请使用这张照片。';
  const attachment = page.getByTestId('ai-chat-image-attachment');
  const submit = page.getByTestId('ai-chat-send');
  const status = page.getByTestId('ai-chat-status');
  const replies = page.getByTestId('ai-chat-messages').locator('article.chat-start .chat-bubble');
  const card = page.getByTestId('ai-chat-pending-proposal');
  const imageCard = page.getByTestId('ai-chat-image-proposal');
  const prepareImage = imageCard.getByRole('button', { name: 'Preview image', exact: true });
  const reviewedImage = imageCard.getByTestId('ai-chat-image-review');
  const uploadConfirm = card.getByTestId('ai-chat-confirm-image');
  const crop = page.getByRole('dialog').filter({ hasText: 'Crop image' });
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
  const jsonPost = async (action: string, data: object) => {
    const response = await request.post(`${origin}${chatApi}/${action}`, { headers, data });
    expect(response.ok(), action).toBe(true);
    const payload = await response.json();
    expect(payload.code).toBe(0);
    return payload.data;
  };
  const makePhoto = async (name: string, background: string, foreground: string) => {
    const photo = await page.evaluate(
      ({ background, foreground }) => {
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 480;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, 640, 480);
        ctx.fillStyle = foreground;
        ctx.fillRect(250, 140, 140, 200);
        return canvas.toDataURL('image/png').split(',')[1]!;
      },
      { background, foreground },
    );
    return { name, mimeType: 'image/png', buffer: Buffer.from(photo, 'base64') };
  };
  const file = await makePhoto('synthetic-photo.png', '#4263eb', '#f3bc35');
  const browserWrites: string[] = [];
  page.on('request', incoming => {
    if (incoming.headers()['x-vona-openapi-schema']) return;
    const path = new URL(incoming.url()).pathname;
    if (
      (incoming.method() === 'POST' &&
        [
          `${chatApi}/confirm-image`,
          `${chatApi}/decision`,
          '/api/image/upload',
          '/api/image/upload-base64',
          '/api/training/student',
        ].includes(path)) ||
      (incoming.method() === 'PATCH' && /^\/api\/training\/student\/[^/]+$/.test(path))
    ) {
      browserWrites.push(path);
    }
  });
  const pickImage = (photo = file) => page.getByTestId('ai-chat-image-input').setInputFiles(photo);
  const send = async (text: string, hasImageDraft: boolean) => {
    await page.getByTestId('ai-chat-input').fill(text);
    const sent = responseFor(page, `${chatApi}/send`);
    await submit.click();
    const response = await sent;
    expect(response.ok()).toBe(true);
    expect(response.headers()['x-vercel-ai-ui-message-stream']).toBe('v1');
    const body = response.request().postDataJSON();
    expect(body).toEqual({
      ssrSiteId: 'admin',
      conversationId: expect.anything(),
      requestKey: expect.any(String),
      text,
      ...(hasImageDraft && { imageDraftId: expect.stringMatching(/^[0-9a-f-]{36}$/) }),
    });
    const { ssrSiteId, conversationId, requestKey, imageDraftId } = body;
    return { target: { ssrSiteId, conversationId }, requestKey, imageDraftId };
  };
  const expectImageProposal = async ({
    target,
    imageDraftId,
  }: Awaited<ReturnType<typeof send>>) => {
    await expect(imageCard).toBeVisible();
    const { pendingProposal } = await jsonPost('history', target);
    expect(pendingProposal?.image?.draftId).toBe(imageDraftId);
    return pendingProposal;
  };
  const readStudent = async (id: string) => {
    const detail = await request.get(`${origin}/api/training/student/${id}`, { headers });
    expect(detail.ok()).toBe(true);
    const { code, data } = await detail.json();
    expect(code).toBe(0);
    expect(String(data.id)).toBe(id);
    return data;
  };
  const readPhoto = async (url: string) => {
    const delivery = await request.get(new URL(url, origin).href);
    expect(delivery.ok()).toBe(true);
    expect(delivery.headers()['content-type']).toMatch(/^image\/jpeg\b/);
    return createHash('sha256')
      .update(await delivery.body())
      .digest('hex');
  };
  const readReceipt = async (target: object, runId: string) => {
    const { messages } = await jsonPost('history', target);
    const receipts = messages.filter(
      (message: { runId: string; role: string }) =>
        String(message.runId) === String(runId) && message.role === 'assistant',
    );
    expect(receipts).toHaveLength(1);
    const text: string = receipts[0].text;
    return JSON.parse(text.slice(text.indexOf('\n\n') + 2));
  };
  const confirmBytes = (target: object, reviewToken: string, original: Buffer) =>
    request.post(`${origin}${chatApi}/confirm-image`, {
      headers,
      multipart: {
        ...Object.fromEntries(Object.entries(target).map(([key, value]) => [key, String(value)])),
        reviewToken,
        image: { name: 'reviewed.jpg', mimeType: 'image/jpeg', buffer: original },
      },
    });
  const studentCount = async () => {
    const response = await request.get(`${origin}/api/training/student`, {
      headers,
      params: { where: JSON.stringify({ field: 'name', op: 'eq', value: 'Kevin' }), pageSize: 5 },
    });
    expect(response.ok()).toBe(true);
    const { code, data } = await response.json();
    expect(code).toBe(0);
    expect(String(data.total)).toMatch(/^\d+$/);
    return Number(data.total);
  };
  const initialStudents = await studentCount();

  await test.step('Ask for the missing attachment, then reject unreviewed bytes and the upload', async () => {
    await send(uploadPrompt, false);
    await expect(replies.last()).toHaveText('Attach an image to continue.');
    await expect(imageCard).toHaveCount(0);
    await expect(status).toHaveText('Ready');
    await pickImage();
    const sent = await send(uploadPrompt, true);
    const { target } = sent;
    const pending = await expectImageProposal(sent);
    expect(pending.image.policy.imageScene).toBe('training-record:sceneImage');
    expect(pending.image.create).toBeUndefined();
    await expect(uploadConfirm).toBeDisabled();
    const mismatched = Buffer.from(
      await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 1280;
        canvas.height = 1280;
        return canvas.toDataURL('image/jpeg').split(',')[1]!;
      }),
      'base64',
    );
    const uploadTarget = { ...target, proposalId: pending.id };
    const reviewRequest = {
      ...uploadTarget,
      policyKey: pending.image.policyKey,
      review: {
        digest: createHash('sha256').update('not the selected bytes').digest('hex'),
        size: mismatched.length,
        mimeType: 'image/jpeg',
        width: 1280,
        height: 1280,
      },
    };
    const firstSeal = await jsonPost('seal-image', reviewRequest);
    const sealed = await jsonPost('seal-image', reviewRequest);
    expect(sealed.image.review.token).not.toBe(firstSeal.image.review.token);
    expect(
      (await confirmBytes(uploadTarget, firstSeal.image.review.token, mismatched)).status(),
    ).toBe(409);
    expect((await confirmBytes(uploadTarget, sealed.image.review.token, mismatched)).status()).toBe(
      422,
    );
    expect((await jsonPost('history', target)).pendingProposal.id).toBe(pending.id);
    const declined = responseFor(page, `${chatApi}/decision`);
    await card.getByTestId('ai-chat-reject').click();
    expect((await declined).ok()).toBe(true);
    await expect(imageCard).toHaveCount(0);
    await expect(status).toHaveText('Ready');
    await expect(attachment).toHaveCount(0);
    expect(browserWrites).toEqual([`${chatApi}/decision`]);
    expect(await studentCount()).toBe(initialStudents);
  });

  await test.step('Confirm an upload-only image and get just the safe receipt', async () => {
    await pickImage();
    await expectImageProposal(await send(uploadPrompt, true));
    await expect(imageCard.getByTestId('ai-chat-image-scene')).toHaveText(
      'training-record:sceneImage',
    );
    await expect(imageCard.getByTestId('ai-chat-image-create')).toHaveCount(0);
    await expect(prepareImage).toHaveAccessibleDescription(
      'Preview the image first. It won’t be uploaded until you confirm.',
    );
    await expect(uploadConfirm).toBeDisabled();
    await prepareImage.click();
    await expect(reviewedImage.getByRole('img')).toBeVisible();
    await expect(prepareImage).toHaveAccessibleDescription('');
    await expect(uploadConfirm).toBeEnabled();
    const uploaded = responseFor(page, `${chatApi}/confirm-image`);
    await uploadConfirm.click();
    expect((await uploaded).ok()).toBe(true);
    await expect(status).toHaveText('Ready');
    await expect(replies.last()).toHaveText(/^Image uploaded: [1-9]\d*\.$/);
    await expect(card).toHaveCount(0);
    expect(await studentCount()).toBe(initialStudents);
  });

  const clarification =
    await test.step('Keep the local photo when required fields are missing', async () => {
      await pickImage();
      const preview = attachment.getByRole('img');
      const previewUrl = await preview.getAttribute('src');
      const sent = await send(studentNamePrompt, true);
      await expect(replies.last()).toHaveText('请补充手机号和培训级别。');
      await expect(status).toHaveText('Ready');
      const run = await jsonPost('status', { ...sent.target, requestKey: sent.requestKey });
      expect(run).toMatchObject({ status: 'completed', errorCode: null, pendingProposal: null });
      const history = await jsonPost('history', sent.target);
      expect(history.pendingProposal).toBeNull();
      await expect(card).toHaveCount(0);
      await expect(attachment).toContainText(file.name);
      await expect(attachment).toContainText('Selected on this device. Not uploaded.');
      await expect(preview).toHaveAttribute('src', previewUrl!);
      await expect(preview).toHaveJSProperty('naturalWidth', 640);
      await expect(attachment.getByRole('button', { name: 'Remove image' })).toBeEnabled();
      await expect(page.getByRole('button', { name: 'Replace image' })).toBeEnabled();
      expect(browserWrites).toEqual([`${chatApi}/decision`, `${chatApi}/confirm-image`]);
      expect(await studentCount()).toBe(initialStudents);
      return sent;
    });

  const created =
    await test.step('Crop the retained photo and confirm upload before a separate create review', async () => {
      const sent = await send(studentFieldsPrompt, true);
      const { target } = sent;
      expect(target).toEqual(clarification.target);
      expect(sent.requestKey).not.toBe(clarification.requestKey);
      expect(sent.imageDraftId).toBe(clarification.imageDraftId);
      const uploadProposal = await expectImageProposal(sent);
      const progress = page
        .getByTestId('ai-chat-agent-progress-item')
        .filter({ hasText: 'Prepare image for review:' });
      await expect(progress).toHaveText([
        'Prepare image for review: Failed',
        'Prepare image for review: Waiting for confirmation',
      ]);
      await expect(page.getByTestId('ai-chat-error')).toHaveCount(0);
      await expect(attachment).toHaveCount(0);
      const uploadTarget = { ...target, proposalId: uploadProposal.id };
      await expect(imageCard.getByTestId('ai-chat-image-scene')).toHaveText(
        'training-student:studentImage',
      );
      await expect(imageCard.getByTestId('ai-chat-image-create')).toContainText('imageId');
      await expect(uploadConfirm).toBeDisabled();
      await prepareImage.click();
      await expect(crop).toBeVisible();
      await expect(uploadConfirm).toBeDisabled();
      const apply = crop.getByRole('button', { name: 'Apply crop', exact: true });
      await expect(apply).toBeEnabled();
      const [sealResponse] = await Promise.all([
        responseFor(page, `${chatApi}/seal-image`),
        apply.click(),
      ]);
      expect(sealResponse.ok()).toBe(true);
      const { policyKey, review } = sealResponse.request().postDataJSON();
      expect(sealResponse.request().postDataJSON()).toEqual({
        ...uploadTarget,
        policyKey: expect.stringMatching(/^[0-9a-f]{64}$/),
        review: {
          digest: expect.stringMatching(/^[0-9a-f]{64}$/),
          size: expect.any(Number),
          mimeType: 'image/jpeg',
          width: 512,
          height: 512,
        },
      });
      const sealedProposal = (await sealResponse.json()).data;
      expect(sealedProposal.image).toMatchObject({
        policyKey,
        create: { tool: 'training-student_student_create', field: 'imageId' },
        review: { ...review, token: expect.any(String) },
      });
      await expect(crop).toBeHidden();
      await expect(reviewedImage.getByRole('img')).toBeVisible();
      await expect(reviewedImage.locator('figcaption')).toHaveText(/^512 × 512 · image\/jpeg · /);
      await expect(uploadConfirm).toBeEnabled();
      expect(browserWrites).toEqual([`${chatApi}/decision`, `${chatApi}/confirm-image`]);
      expect(await studentCount()).toBe(initialStudents);

      const reviewedBytes = Buffer.from(
        await reviewedImage.getByRole('img').evaluate(async (image: HTMLImageElement) => {
          const blob = await (await fetch(image.src)).blob();
          return Array.from(new Uint8Array(await blob.arrayBuffer()));
        }),
      );
      expect(reviewedBytes.length).toBe(review.size);
      expect(createHash('sha256').update(reviewedBytes).digest('hex')).toBe(review.digest);
      // Submit the same review from independent requests; either request may claim it first.
      const confirmReviewed = () =>
        confirmBytes(uploadTarget, sealedProposal.image.review.token, reviewedBytes);
      const rival = Promise.withResolvers<Awaited<ReturnType<typeof confirmReviewed>>>();
      await page.route(
        `${origin}${chatApi}/confirm-image`,
        async route => {
          try {
            const [, reply] = await Promise.all([route.continue(), confirmReviewed()]);
            rival.resolve(reply);
          } catch (error) {
            rival.reject(error);
          }
        },
        { times: 1 },
      );
      const [uploadResponse, rivalResponse] = await Promise.all([
        responseFor(page, `${chatApi}/confirm-image`),
        rival.promise,
        uploadConfirm.click(),
      ]);
      expect(uploadResponse.ok()).toBe(true);
      expect(uploadResponse.request().headers()['content-type']).toMatch(
        /^multipart\/form-data; boundary=/,
      );
      expect(rivalResponse.ok()).toBe(true);
      expect((await confirmReviewed()).ok()).toBe(true);
      await expect(
        card.getByRole('heading', { name: 'Confirm action', exact: true }),
      ).toBeVisible();
      await expect(card.getByTestId('ai-chat-confirm')).toBeEnabled();
      const { pendingProposal } = await jsonPost('history', target);
      const recordId = pendingProposal.id;
      const imageId = pendingProposal.preview.find(
        (item: { field: string }) => item.field === 'imageId',
      )?.value;
      expect(imageId).toMatch(/^[1-9]\d*$/);
      await expect(card.locator('dt')).toHaveText(['name', 'mobile', 'level', 'imageId']);
      await expect(card.locator('dd')).toHaveText(['Kevin', '111111111111', '1', imageId]);
      expect(await studentCount()).toBe(initialStudents);

      const confirmation = responseFor(page, `${chatApi}/decision`);
      await card.getByTestId('ai-chat-confirm').click();
      expect((await confirmation).ok()).toBe(true);
      await expect(status).toHaveText('Ready');
      await expect(card).toHaveCount(0);
      const link = replies.last().getByRole('link', { name: 'Open student record' });
      await expect(link).toHaveAttribute(
        'href',
        /\/admin\/rest\/resource\/training-student%3Astudent\/[1-9]\d*$/,
      );
      await jsonPost('decision', { ...target, proposalId: recordId, decision: 'confirm' });
      expect(await studentCount()).toBe(initialStudents + 1);
      await page.reload({ waitUntil: 'load' });
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'admin');
      await expect(link).toBeVisible();
      await expect(card).toHaveCount(0);
      await expect(page.getByTestId('ai-chat-error')).toHaveCount(0);
      const detailPath = (await link.getAttribute('href'))!;
      const studentId = detailPath.split('/').at(-1)!;
      const student = await readStudent(studentId);
      expect(student).toMatchObject({ name: 'Kevin', mobile: '111****11111', level: 1 });
      expect(String(student.imageId)).toBe(imageId);
      expect(String(student.image.id)).toBe(imageId);
      await link.click();
      await expect(page).toHaveURL(`${origin}${detailPath}`);
      const portrait = page.getByRole('img', { name: /^chat-image\.jpe?g$/ });
      await expect(portrait).toBeVisible();
      await expect(portrait).toHaveJSProperty('naturalWidth', 512);
      await expect(portrait).toHaveJSProperty('naturalHeight', 512);
      expect(browserWrites).toEqual([
        `${chatApi}/decision`,
        `${chatApi}/confirm-image`,
        `${chatApi}/confirm-image`,
        `${chatApi}/decision`,
      ]);
      return { studentId, imageId, student, target };
    });

  await test.step('Replace the same Student photo only after a second confirmation', async () => {
    const { studentId, imageId, student } = created;
    const { name, mobile, level, content, trainingRecords } = student;
    const oldPhoto = await readPhoto(student.image.url);
    const preserved = {
      name,
      mobile,
      level,
      ...(Object.hasOwn(student, 'content') && { content }),
      trainingRecords,
    };
    const updateTool = 'training-student_student_update';
    const firstWrite = browserWrites.length;

    await page.goto(`${origin}${chatPath}`, { waitUntil: 'load' });
    await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'admin');
    await expect(replies.last().getByRole('link', { name: 'Open student record' })).toBeVisible();
    const replacement = await makePhoto('synthetic-replacement.png', '#087f5b', '#d6336c');
    await pickImage(replacement);
    const sent = await send(
      `[chat-image-replace] Replace the Student photo for id ${studentId}.`,
      true,
    );
    const { target } = sent;
    expect(target).toEqual(created.target);
    const uploadProposal = await expectImageProposal(sent);
    await expect(
      card.getByRole('heading', { name: 'Review image upload', exact: true }),
    ).toBeVisible();
    await expect(imageCard.getByTestId('ai-chat-image-scene')).toHaveText(
      'training-student:studentImage',
    );
    await expect(imageCard.getByTestId('ai-chat-image-create')).toHaveCount(0);
    const preview = imageCard.getByTestId('ai-chat-image-replace');
    await expect(preview.locator('dt')).toHaveText(['tool', 'id', 'imageField', 'previousImageId']);
    await expect(preview.locator('dd')).toHaveText([updateTool, studentId, 'imageId', imageId]);
    await expect(card.getByTestId('ai-chat-confirm')).toHaveCount(0);
    await expect(uploadConfirm).toBeDisabled();
    await prepareImage.click();
    await expect(crop).toBeVisible();
    await expect(uploadConfirm).toBeDisabled();
    await crop.getByRole('button', { name: 'Apply crop', exact: true }).click();
    await expect(reviewedImage.getByRole('img')).toBeVisible();
    await expect(uploadConfirm).toBeEnabled();
    expect(browserWrites.slice(firstWrite)).toEqual([]);
    expect(String((await readStudent(studentId)).imageId)).toBe(imageId);

    const [uploaded] = await Promise.all([
      responseFor(page, `${chatApi}/confirm-image`),
      uploadConfirm.click(),
    ]);
    expect(uploaded.ok()).toBe(true);
    expect(uploaded.request().headers()['content-type']).toMatch(
      /^multipart\/form-data; boundary=/,
    );
    const { code: uploadCode, data: uploadRun } = await uploaded.json();
    expect(uploadCode).toBe(0);
    // The receipt acknowledges the new upload; the Student must still link the old image.
    const afterUpload = await readStudent(studentId);
    expect(String(afterUpload.imageId)).toBe(imageId);
    expect(String(afterUpload.image.id)).toBe(imageId);
    const uploadReceipt = await readReceipt(target, uploadProposal.runId);
    const replacementId = String(uploadReceipt.result.id);
    expect(replacementId).toMatch(/^[1-9]\d*$/);
    expect(replacementId).not.toBe(imageId);
    expect(browserWrites.slice(firstWrite)).toEqual([`${chatApi}/confirm-image`]);

    await expect(card.getByRole('heading', { name: 'Confirm action', exact: true })).toBeVisible();
    await expect(imageCard).toHaveCount(0);
    const updateConfirm = card.getByTestId('ai-chat-confirm');
    await expect(updateConfirm).toBeEnabled();
    const updateProposal = uploadRun.pendingProposal;
    expect(uploadRun.status).toBe('awaiting_confirmation');
    expect(updateProposal).toMatchObject({ toolName: updateTool });
    expect(updateProposal.id).not.toBe(uploadProposal.id);
    await expect(card.locator('dt')).toHaveText(['params', 'body']);
    const [params, body] = (await card.locator('dd').allTextContents()).map(value =>
      JSON.parse(value),
    );
    expect(String(params.id)).toBe(studentId);
    expect(String(body.imageId)).toBe(replacementId);
    expect(body).toMatchObject({ name, mobile, level });
    expect(body.trainingRecords).toEqual(trainingRecords);
    expect(body.content?.descriptionMarkdown ?? '').toBe(content?.descriptionMarkdown ?? '');

    const [confirmed] = await Promise.all([
      responseFor(page, `${chatApi}/decision`),
      updateConfirm.click(),
    ]);
    expect(confirmed.ok()).toBe(true);
    expect(confirmed.request().headers()['content-type']).toMatch(/^application\/json\b/);
    expect(confirmed.request().postDataJSON()).toEqual({
      ...target,
      proposalId: updateProposal.id,
      decision: 'confirm',
    });
    const { code: decisionCode, data: updateRun } = await confirmed.json();
    expect(decisionCode).toBe(0);
    expect(updateRun).toMatchObject({
      status: 'completed',
      errorCode: null,
      pendingProposal: null,
    });
    await expect(status).toHaveText('Ready');
    await expect(card).toHaveCount(0);
    await expect(replies.last()).toHaveText('Student photo replaced.');
    expect(await readReceipt(target, updateProposal.runId)).toEqual({
      result: null,
      imageReplacement: { verified: true },
    });
    expect(browserWrites.slice(firstWrite)).toEqual([
      `${chatApi}/confirm-image`,
      `${chatApi}/decision`,
    ]);
    const updated = await readStudent(studentId);
    expect(String(updated.imageId)).toBe(replacementId);
    expect(String(updated.image.id)).toBe(replacementId);
    expect(updated).toMatchObject(preserved);
    expect(await readPhoto(updated.image.url)).not.toBe(oldPhoto);
    expect(await readPhoto(student.image.url)).toBe(oldPhoto);
    expect(await studentCount()).toBe(initialStudents + 1);
    await expect(page.getByTestId('ai-chat-error')).toHaveCount(0);
  });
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
      CABLOY_AI_AGENT_BROWSER_SCENARIO_KEY: declaredScenarioKey,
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
      (scenario !== 'proposal' && scenario !== 'count' && scenario !== 'image') ||
      (scenario === 'count' &&
        (instanceName !== 'shareTest' || !instanceHeader || !/^\d+$/.test(expectedCount ?? '')))
    ) {
      throw new Error('Agent browser fixture does not match the managed run');
    }
    const expectedScenarioKey = scenarioKeyForBrowserMode(scenario);
    if (declaredScenarioKey !== expectedScenarioKey) {
      throw new Error('Agent browser fixture Scenario declaration does not match its mode');
    }
    const manifest = await loadManagedAiAgentScenarioManifest({
      projectPath: vonaProjectPath,
      runId,
    });
    assertManagedAiAgentScenarioBinding(manifest, expectedScenarioKey);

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
    if (scenario === 'image') test.setTimeout(90_000);
    let loginToken: string | undefined;
    const logout = async () => {
      if (!loginToken) return;
      const response = await request.post(`${origin}/api/home/user/passport/logout`, {
        headers: { ...instanceHeaders, Authorization: `Bearer ${loginToken}` },
        maxRedirects: 0,
      });
      expect(response.ok()).toBe(true);
    };
    let failed = false;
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
      if (scenario === 'image') {
        await verifyImageChat(page, request, origin, loginToken!);
        expect(errors).toEqual({ page: 0, hydration: 0 });
        console.warn('ai-chat-agent-browser-image-passed');
        return;
      }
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

      await test.step('Append training and subjects without supplying new child IDs', async () => {
        const headers = { Authorization: `Bearer ${loginToken}`, Accept: 'application/json' };
        const studentApi = `${origin}/api/training/student`;
        const existingTraining = {
          name: 'Existing Training',
          trainingRecordSubjects: [{ name: 'Existing Subject', score: 91 }],
        };
        const newTraining = {
          name: 'Full-Stack Development',
          trainingRecordSubjects: [
            { name: 'Backend Development', score: 98 },
            { name: 'Frontend Development', score: 90 },
          ],
        };
        const readTraining = async (id: string) => {
          const response = await request.get(`${studentApi}/${id}`, { headers });
          expect(response.ok()).toBe(true);
          const { code, data } = await response.json();
          expect(code).toBe(0);
          return data.trainingRecords;
        };
        let id: string | undefined;
        let failed = false;
        try {
          const created = await request.post(studentApi, {
            headers,
            data: {
              name: `Synthetic Student Nested-${studentSuffix}`,
              mobile: '00000001234',
              level: 2,
              trainingRecords: [existingTraining],
            },
          });
          expect(created.ok()).toBe(true);
          const { code, data } = await created.json();
          expect(code).toBe(0);
          expect(String(data)).toMatch(/^[1-9]\d*$/);
          id = String(data);
          const before = await readTraining(id);
          expect(before).toHaveLength(1);
          const [existing] = before;
          const [existingSubject] = existing.trainingRecordSubjects;
          await send(
            `[student-add-training ${id}]`,
            [
              ...discovery,
              'Read tool contract: Completed',
              'Read tool contract: Completed',
              'View Student: Completed',
              'Update Student: Waiting for confirmation',
            ],
            14,
            true,
          );
          await expect(card.locator('dt')).toHaveText(['params', 'body']);
          const [params, body] = (await card.locator('dd').allTextContents()).map(value =>
            JSON.parse(value),
          );
          expect({ ...params, id: String(params.id) }).toEqual({ id });
          expect(body).not.toHaveProperty('id');
          expect(body.trainingRecords).toHaveLength(2);
          const [kept, proposed] = body.trainingRecords;
          expect(String(kept.id)).toBe(String(existing.id));
          expect(kept.name).toBe(existing.name);
          expect(kept.trainingRecordSubjects).toHaveLength(1);
          const [keptSubject] = kept.trainingRecordSubjects;
          expect(String(keptSubject.id)).toBe(String(existingSubject.id));
          expect(keptSubject).toMatchObject(existingTraining.trainingRecordSubjects[0]!);
          expect(proposed).toEqual(newTraining);
          expect(await readTraining(id)).toEqual(before);

          const decision = responseFor(page, `${chatApi}/decision`);
          await confirm.click();
          const response = await decision;
          expect(response.ok()).toBe(true);
          expect((await response.json()).data).toMatchObject({
            status: 'completed',
            errorCode: null,
            pendingProposal: null,
          });
          await expect(card).toHaveCount(0);
          await expect(replies.last()).toHaveText('Student training update acknowledged.');
          const after = await readTraining(id);
          expect(after).toHaveLength(2);
          expect(after).toContainEqual(existing);
          const added = after.find((record: { name: string }) => record.name === newTraining.name);
          expect(String(added?.id)).toMatch(/^[1-9]\d*$/);
          expect(added.id).not.toBe(existing.id);
          const subjects = added.trainingRecordSubjects as {
            id: string | number;
            name: string;
            score: number;
          }[];
          expect(
            subjects
              .map(({ name, score }) => ({ name, score }))
              .sort((a, b) => a.name.localeCompare(b.name)),
          ).toEqual(newTraining.trainingRecordSubjects);
          const subjectIds = subjects.map(subject => String(subject.id));
          expect(subjectIds.every(id => /^[1-9]\d*$/.test(id))).toBe(true);
          expect(new Set([String(existingSubject.id), ...subjectIds]).size).toBe(3);
          expect(errors).toEqual({ page: 0, hydration: 0 });
        } catch (error) {
          failed = true;
          throw error;
        } finally {
          if (id) {
            const cleanup = async () => {
              const deleted = await request.delete(`${studentApi}/deleteForce/${id}`, { headers });
              expect(deleted.ok()).toBe(true);
            };
            if (failed) await cleanup().catch(() => {});
            else await cleanup();
          }
        }
      });
    } catch (error) {
      failed = true;
      throw error;
    } finally {
      // A logout failure must not mask the original test failure.
      if (failed) await logout().catch(() => {});
      else await logout();
    }
    console.warn('ai-chat-agent-browser-proposal-passed');
  },
);
