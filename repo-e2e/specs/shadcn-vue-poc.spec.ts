import { expect, test } from '../scripts/managedTest.ts';

test.describe('shadcn-vue coexistence POC', () => {
  test('renders the Admin SSR page and preserves Zova interactions', async ({ page, request }) => {
    const serverResponse = await request.get('/admin/demo/basic/component');
    expect(serverResponse.ok()).toBe(true);
    const serverHtml = await serverResponse.text();
    expect(serverHtml).toContain('data-testid="shadcn-poc"');
    expect(serverHtml).toContain('shadcn-vue 共存 POC');

    const response = await page.goto('/admin/demo/basic/component', { waitUntil: 'load' });
    expect(response?.ok()).toBe(true);
    await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'admin');

    const poc = page.getByTestId('shadcn-poc');
    await expect(poc).toBeVisible();
    await expect(poc).toContainText('shadcn-vue 共存 POC');
    await expect(page.locator('body[data-theme]')).toHaveCount(1);
    await expect(page.locator('.shadcn-poc-button').first()).toBeVisible();
    await expect(page.locator('.shadcn-poc-card').first()).toBeVisible();

    const input = page.getByTestId('shadcn-poc-input');
    await input.fill('ab');
    await page.getByRole('button', { name: '提交 ZForm' }).click();
    await expect(page.getByRole('status')).toHaveCount(0);

    await input.fill('shadcn');
    await page.getByTestId('shadcn-poc-select').selectOption('2');
    await page.getByRole('button', { name: '提交 ZForm' }).click();
    await expect(page.getByRole('status')).toContainText('已提交：shadcn');

    await page.getByTestId('shadcn-poc-dialog-open').click();
    const dialog = page.getByRole('dialog').filter({ hasText: 'shadcn-vue POC Dialog' });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await page.getByRole('button', { name: '打开 Popover' }).click();
    await expect(page.getByText('Popover 内容可通过同一主题 token 渲染。')).toBeVisible();
    await page.getByRole('button', { name: '打开 Popover' }).click();
    await expect(page.getByText('Popover 内容可通过同一主题 token 渲染。')).toBeHidden();
  });

  test('renders the Web SSR page with the same hydrated component contract', async ({
    page,
    request,
  }) => {
    const serverResponse = await request.get('/demo/basic/component');
    expect(serverResponse.ok()).toBe(true);
    const serverHtml = await serverResponse.text();
    expect(serverHtml).toContain('data-testid="shadcn-poc"');
    expect(serverHtml).toContain('shadcn-vue 共存 POC');

    const response = await page.goto('/demo/basic/component', { waitUntil: 'load' });
    expect(response?.ok()).toBe(true);
    await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'web');
    await expect(page.getByTestId('shadcn-poc')).toBeVisible();
    await expect(page.locator('body[data-theme]')).toHaveCount(1);

    await page.getByTestId('shadcn-poc-dialog-open').click();
    await expect(
      page.getByRole('dialog').filter({ hasText: 'shadcn-vue POC Dialog' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close dialog' }).click();
    await expect(
      page.getByRole('dialog').filter({ hasText: 'shadcn-vue POC Dialog' }),
    ).toBeHidden();
  });
});
