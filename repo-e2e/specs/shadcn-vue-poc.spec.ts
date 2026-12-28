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

    await expect(page.getByTestId('shadcn-poc-foundation')).toBeVisible();
    for (const testId of [
      'shadcn-poc-button-default',
      'shadcn-poc-button-secondary',
      'shadcn-poc-button-outline',
      'shadcn-poc-button-destructive',
    ]) {
      await expect(page.getByTestId(testId)).toBeVisible();
    }

    const themeSelect = page.getByLabel('POC theme');
    const darkModeSelect = page.getByLabel('POC dark mode');
    await themeSelect.selectOption('home-theme:orange');
    await expect(page.getByTestId('shadcn-poc-theme-state')).toContainText('home-theme:orange');
    await expect(page.locator('body')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('body')).toHaveCSS('--color-primary', '#f28238');
    await darkModeSelect.selectOption('true');
    await expect(page.locator('body')).toHaveAttribute('data-theme', 'dark');
    await darkModeSelect.selectOption('false');
    await expect(page.locator('body')).toHaveAttribute('data-theme', 'light');

    const dialogTrigger = page.getByTestId('shadcn-poc-dialog-open');
    await dialogTrigger.click();
    const dialog = page.getByRole('dialog').filter({ hasText: 'shadcn-vue POC Dialog' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-labelledby', /.+/);
    await expect(page.locator(':focus')).toHaveAttribute('aria-label', 'Close dialog');
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toHaveText('关闭');
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toHaveAttribute('aria-label', 'Close dialog');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(dialogTrigger).toBeFocused();

    const popoverTrigger = page.getByRole('button', { name: '打开 Popover' });
    await popoverTrigger.click();
    const popover = page.locator('.shadcn-poc-popover-content');
    await expect(popover).toBeVisible();
    await expect(popoverTrigger).toHaveAttribute('aria-controls', await popover.getAttribute('id'));
    await expect(popover).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(popover).toBeHidden();
    await expect(popoverTrigger).toBeFocused();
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
    await expect(page.getByTestId('shadcn-poc-foundation')).toBeVisible();
    for (const testId of [
      'shadcn-poc-button-default',
      'shadcn-poc-button-secondary',
      'shadcn-poc-button-outline',
      'shadcn-poc-button-destructive',
    ]) {
      await expect(page.getByTestId(testId)).toBeVisible();
    }

    const themeSelect = page.getByLabel('POC theme');
    const darkModeSelect = page.getByLabel('POC dark mode');
    await themeSelect.selectOption('home-theme:orange');
    await expect(page.getByTestId('shadcn-poc-theme-state')).toContainText('home-theme:orange');
    await expect(page.locator('body')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('body')).toHaveCSS('--color-primary', '#f28238');
    await darkModeSelect.selectOption('true');
    await expect(page.locator('body')).toHaveAttribute('data-theme', 'dark');
    await darkModeSelect.selectOption('false');
    await expect(page.locator('body')).toHaveAttribute('data-theme', 'light');

    const dialogTrigger = page.getByTestId('shadcn-poc-dialog-open');
    await dialogTrigger.click();
    const dialog = page.getByRole('dialog').filter({ hasText: 'shadcn-vue POC Dialog' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-labelledby', /.+/);
    await expect(page.locator(':focus')).toHaveAttribute('aria-label', 'Close dialog');
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toHaveText('关闭');
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toHaveAttribute('aria-label', 'Close dialog');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(dialogTrigger).toBeFocused();

    const popoverTrigger = page.getByRole('button', { name: '打开 Popover' });
    await popoverTrigger.click();
    const popover = page.locator('.shadcn-poc-popover-content');
    await expect(popover).toBeVisible();
    await expect(popoverTrigger).toHaveAttribute('aria-controls', await popover.getAttribute('id'));
    await expect(popover).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(popover).toBeHidden();
    await expect(popoverTrigger).toBeFocused();
  });

  test('hydrates and operates two shared Dialogs in independent portal hosts', async ({ page }) => {
    const response = await page.goto('/demo/basic/component', { waitUntil: 'load' });
    expect(response?.ok()).toBe(true);
    const serverHtml = await response!.text();
    expect(serverHtml.match(/data-slot="dialog-portal"/g)).toHaveLength(2);
    await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'web');
    const hosts = page.locator('[data-slot="dialog-portal"]');
    await expect(hosts).toHaveCount(2);
    const first = hosts.nth(0);
    const second = hosts.nth(1);
    await expect(first).toHaveAttribute('id', /^shadcn-dialog-/);
    await expect(second).toHaveAttribute('id', /^shadcn-dialog-/);
    expect(await first.getAttribute('id')).not.toBe(await second.getAttribute('id'));
    await expect(first).toBeEmpty();
    await expect(second).toBeEmpty();

    const trigger = page.getByTestId('shadcn-poc-dialog-open');
    await trigger.click();
    const dialog = first.getByRole('dialog', { name: 'shadcn-vue POC Dialog' });
    await expect(dialog).toBeVisible();
    await expect(second).toBeEmpty();
    await dialog.getByRole('button', { name: 'Close dialog' }).click();
    await expect(first).toBeEmpty();
    await expect(trigger).toBeFocused();

    const secondTrigger = page.getByRole('button', { name: '打开第二个 Dialog' });
    await secondTrigger.click();
    await expect(second.getByRole('dialog', { name: 'Second shared Dialog' })).toBeVisible();
    await expect(first).toBeEmpty();
    await page.keyboard.press('Escape');
    await expect(second).toBeEmpty();
    await expect(secondTrigger).toBeFocused();

    await trigger.click();
    await expect(dialog).toBeVisible();
    await first.locator('[data-slot="dialog-overlay"]').click({ position: { x: 4, y: 4 } });
    await expect(first).toBeEmpty();
    await expect(trigger).toBeFocused();
  });
});
