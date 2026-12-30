import type { Page } from '@playwright/test';

import { expect, test } from '../scripts/managedTest.ts';

async function expectZovaCardAttrsProbe(page: Page) {
  const probe = page.getByTestId('zova-card-attrs-probe');
  const cardRoot = probe.locator(':scope > div').first();
  await expect(cardRoot).toHaveClass(/zova-card-attrs-probe-root/);
  await expect(cardRoot).toHaveCSS('outline-width', '1px');
  await expect(cardRoot).toHaveAttribute('id', 'zova-card-attrs-probe-root');
  await expect(cardRoot).toHaveAttribute('role', 'region');
  await expect(cardRoot).toHaveAttribute('aria-label', 'Zova Card attrs probe');
  await expect(cardRoot).toHaveAttribute('data-probe', 'zova-card-attrs-probe');
  await expect(probe.getByTestId('zova-card-controller-state')).toHaveText('ready');
  await expect(probe.getByTestId('zova-card-slot-header')).toHaveText('declared slot');
  await expect(probe.getByTestId('zova-card-slot-footer')).toHaveText('declared footer');
  await expect(probe.getByTestId('zova-card-prop-header')).toHaveText('Prop: Runtime props Card');
  await expect(cardRoot).not.toHaveAttribute('unknownObject');
  await expect(cardRoot).not.toHaveAttribute('unknownFunction');
  await expect(page.locator('[unknownObject]')).toHaveCount(0);
  await expect(page.locator('[unknownFunction]')).toHaveCount(0);
}

async function probeCardProps(page: Page) {
  const probe = page.getByTestId('zova-card-attrs-probe');
  await probe.getByRole('button', { name: 'Reset Time', exact: true }).click();
  await expect(probe.getByTestId('zova-card-reset-count')).toHaveText('1');
  await probe.getByTestId('zova-card-update-header').click();
  await expect(probe.getByTestId('zova-card-prop-header')).toHaveText('Prop: Updated Card');
  await probe.getByTestId('zova-card-update-header').click();
  await expect(probe.getByTestId('zova-card-prop-header')).toHaveText('Prop: default header');
}

async function probeButtonProps(page: Page) {
  const button = page.getByTestId('zova-button-runtime-probe');
  await expect(button).toHaveAttribute('id', 'zova-button-runtime-probe');
  await expect(button).toHaveAttribute('type', 'button');
  await expect(button).toHaveAttribute('aria-label', 'Zova Button runtime probe');
  await expect(page.getByTestId('zova-button-controller-state')).toHaveText('ready');
  await expect(button).toHaveClass(/zova-button-runtime-probe/);
  await expect(button).toHaveCSS('outline-width', '1px');
  await expect(button).not.toHaveAttribute('unknownButtonObject');
  await expect(button).not.toHaveAttribute('unknownButtonFunction');
  await expect(page.locator('[unknownButtonObject]')).toHaveCount(0);
  await expect(page.locator('[unknownButtonFunction]')).toHaveCount(0);
  const loadingButton = page.getByTestId('zova-button-loading-probe');
  await expect(loadingButton).toBeDisabled();
  await expect(loadingButton).toHaveAttribute('aria-busy', 'true');
  await expect(loadingButton.locator('.loading-spinner')).toHaveCount(1);
  await button.click();
  await expect(page.getByTestId('zova-card-reset-count')).toHaveText('11');
}

async function probeDtoFormFields(page: Page) {
  const input = page.getByTestId('dto-form-field-input');
  await expect(input).toHaveAttribute('type', 'password');
  await expect(input).toHaveAttribute('placeholder', 'DTO password input');
  await expect(input).toHaveAttribute('autocomplete', 'new-password');
  await expect(input).toHaveAttribute('maxlength', '20');
  await expect(input).toHaveAttribute('aria-label', 'DTO password input');
  await expect(input).toHaveValue('DTO configured value');
  await input.fill('dto-value');
  await input.blur();
  await expect(page.getByTestId('dto-form-field-input-state')).toHaveText('dto-value:1:1:');

  const select = page.getByTestId('dto-form-field-select');
  await expect(select).toHaveAttribute('aria-label', 'DTO quantity');
  await expect(select).toHaveAttribute('aria-describedby', 'dto-form-field-select-help');
  await expect(select).toHaveAttribute('data-testid', 'dto-form-field-select');
  await expect(select).not.toBeDisabled();
  await expect(select).toContainText('DTO quantity 1');
  await select.selectOption('2');
  await expect(select).toContainText('DTO quantity 2');
  await expect(page.getByTestId('dto-form-field-select-state')).toHaveText('2:1');
}

async function probeSelectProps(page: Page) {
  const select = page.getByTestId('zova-select-runtime-probe');
  await expect(select).toHaveAttribute('id', 'zova-select-runtime-probe');
  await expect(select).toHaveAttribute('aria-label', 'Zova Select runtime probe');
  await expect(select).toHaveClass(/zova-select-runtime-probe/);
  await expect(select).toHaveCSS('outline-width', '1px');
  await select.selectOption('b');
  await expect(page.getByTestId('zova-select-runtime-state')).toHaveText('b:1:0:b');
  await select.focus();
  await select.blur();
  await expect(page.getByTestId('zova-select-runtime-state')).toHaveText('b:1:1:b');
}

async function expectDialogKeyboardInteraction(page: Page) {
  const trigger = page.getByTestId('shadcn-poc-dialog-open');
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'shadcn-vue POC Dialog' });
  const close = dialog.getByRole('button', { name: 'Close', exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleDescription(/caller-owned Dialog/);
  await expect(dialog.getByRole('heading', { name: 'shadcn-vue POC Dialog' })).toBeFocused();
  const footerClose = dialog.getByRole('button', { name: '关闭', exact: true });
  await page.keyboard.press('Tab');
  await expect(footerClose).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await expect(close).not.toHaveCSS('box-shadow', 'none');
  await page.keyboard.press('Tab');
  await expect(footerClose).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await footerClose.click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
}

test.describe('shadcn-vue coexistence POC', () => {
  test('renders the Admin SSR page and preserves Zova interactions', async ({ page, request }) => {
    const serverResponse = await request.get('/admin/demo/basic/component');
    expect(serverResponse.ok()).toBe(true);
    const serverHtml = await serverResponse.text();
    expect(serverHtml).toContain('data-testid="shadcn-poc"');
    expect(serverHtml).toContain('shadcn-vue 共存 POC');
    expect(serverHtml).toContain(
      'id="zova-card-attrs-probe-root" role="region" aria-label="Zova Card attrs probe" data-probe="zova-card-attrs-probe"',
    );
    expect(serverHtml).toContain('Runtime props Card');
    expect(serverHtml).not.toContain('must-not-reach-dom');
    expect(serverHtml).not.toMatch(
      /(?:unknownObject|unknownFunction|unknownButtonObject|unknownButtonFunction)=/,
    );
    expect(serverHtml).toContain(
      'id="zova-button-runtime-probe" data-testid="zova-button-runtime-probe" aria-label="Zova Button runtime probe"',
    );
    for (const attribute of [
      'type="password"',
      'placeholder="DTO password input"',
      'autocomplete="new-password"',
      'maxlength="20"',
      'aria-label="DTO password input"',
      'data-testid="dto-form-field-input"',
    ]) {
      expect(serverHtml).toContain(attribute);
    }
    expect(serverHtml).not.toContain('unknownObject');

    const response = await page.goto('/admin/demo/basic/component', { waitUntil: 'load' });
    expect(response?.ok()).toBe(true);
    await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'admin');

    const poc = page.getByTestId('shadcn-poc');
    await expect(poc).toBeVisible();
    await expect(poc).toContainText('shadcn-vue 共存 POC');
    await expect(page.locator('body[data-theme]')).toHaveCount(1);
    await expect(poc.locator('[data-slot="card"]').first()).toBeVisible();
    await expect(poc.locator('[data-slot="badge"]')).toHaveText('Card / Badge');
    await expectZovaCardAttrsProbe(page);
    await probeCardProps(page);
    await probeButtonProps(page);
    await probeSelectProps(page);
    await probeDtoFormFields(page);

    const input = page.getByTestId('shadcn-poc-input');
    await expect(input).toHaveAttribute('placeholder', '输入至少 3 个字符');
    await expect(input).toHaveAttribute('data-blur-count', '0');
    await input.fill('ab');
    await input.blur();
    await expect(input).toHaveAttribute('data-blur-count', '1');
    await page.getByRole('button', { name: '提交 ZForm' }).click();
    await expect(page.getByRole('status')).toHaveCount(0);

    await input.fill('shadcn');
    const quantity = page.getByRole('combobox', { name: '数量', exact: true });
    await expect(quantity).toHaveAttribute('data-blur-count', '0');
    await quantity.focus();
    await quantity.blur();
    await expect(quantity).toHaveAttribute('data-blur-count', '1');
    await quantity.click();
    await page.getByRole('option', { name: '数量 2' }).click();
    await expect(quantity).toContainText('数量 2');
    await page.getByRole('button', { name: '提交 ZForm' }).click();
    await expect(page.getByRole('status')).toHaveText('已提交：shadcn（数量 2）');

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
    await expect(page.getByTestId('shadcn-poc-button-default')).toHaveCSS(
      'background-color',
      'rgb(242, 130, 56)',
    );
    await darkModeSelect.selectOption('true');
    await expect(page.locator('body')).toHaveAttribute('data-theme', 'dark');
    await darkModeSelect.selectOption('false');
    await expect(page.locator('body')).toHaveAttribute('data-theme', 'light');

    await expectDialogKeyboardInteraction(page);

    const popoverTrigger = page.getByRole('button', { name: '打开 Popover' });
    await popoverTrigger.click();
    const popover = page.locator('[data-slot="popover-content"]');
    await expect(popover).toBeInViewport();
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
    expect(serverHtml).toContain(
      'id="zova-card-attrs-probe-root" role="region" aria-label="Zova Card attrs probe" data-probe="zova-card-attrs-probe"',
    );
    expect(serverHtml).toContain('Runtime props Card');
    expect(serverHtml).not.toContain('must-not-reach-dom');
    expect(serverHtml).not.toMatch(
      /(?:unknownObject|unknownFunction|unknownButtonObject|unknownButtonFunction)=/,
    );
    expect(serverHtml).toContain(
      'id="zova-button-runtime-probe" data-testid="zova-button-runtime-probe" aria-label="Zova Button runtime probe"',
    );
    for (const attribute of [
      'type="password"',
      'placeholder="DTO password input"',
      'autocomplete="new-password"',
      'maxlength="20"',
      'aria-label="DTO password input"',
      'data-testid="dto-form-field-input"',
    ]) {
      expect(serverHtml).toContain(attribute);
    }
    expect(serverHtml).not.toContain('unknownObject');

    const response = await page.goto('/demo/basic/component', { waitUntil: 'load' });
    expect(response?.ok()).toBe(true);
    await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'web');
    await expect(page.getByTestId('shadcn-poc')).toBeVisible();
    await expect(page.locator('body[data-theme]')).toHaveCount(1);
    await expectZovaCardAttrsProbe(page);
    await probeCardProps(page);
    await probeButtonProps(page);
    await probeSelectProps(page);
    await probeDtoFormFields(page);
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
    await expect(page.getByTestId('shadcn-poc-button-default')).toHaveCSS(
      'background-color',
      'rgb(242, 130, 56)',
    );
    await darkModeSelect.selectOption('true');
    await expect(page.locator('body')).toHaveAttribute('data-theme', 'dark');
    await darkModeSelect.selectOption('false');
    await expect(page.locator('body')).toHaveAttribute('data-theme', 'light');

    await expectDialogKeyboardInteraction(page);

    const popoverTrigger = page.getByRole('button', { name: '打开 Popover' });
    await popoverTrigger.click();
    const popover = page.locator('[data-slot="popover-content"]');
    await expect(popover).toBeInViewport();
    await expect(popoverTrigger).toHaveAttribute('aria-controls', await popover.getAttribute('id'));
    await expect(popover).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(popover).toBeHidden();
    await expect(popoverTrigger).toBeFocused();
  });

  test('hydrates closed Dialogs and portals each instance to body after interaction', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || /hydration|teleport/i.test(message.text())) {
        errors.push(message.text());
      }
    });
    const response = await page.goto('/demo/basic/component', { waitUntil: 'load' });
    expect(response?.ok()).toBe(true);
    const serverHtml = await response!.text();
    expect(serverHtml).toContain('data-testid="shadcn-poc-dialog-open"');
    expect(serverHtml).toContain('data-testid="shadcn-poc-second-dialog-open"');
    expect(serverHtml).not.toContain('data-slot="dialog-content"');
    await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'web');

    const trigger = page.getByTestId('shadcn-poc-dialog-open');
    const secondTrigger = page.getByTestId('shadcn-poc-second-dialog-open');
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'shadcn-vue POC Dialog' });
    await expect(dialog).toBeVisible();
    await expect(page.locator('body > [data-slot="dialog-overlay"]')).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-controls', (await dialog.getAttribute('id')) ?? '');
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();

    await secondTrigger.press('Enter');
    const secondDialog = page.getByRole('dialog', { name: 'Second shared Dialog' });
    await expect(secondDialog.getByRole('heading', { name: 'Second shared Dialog' })).toBeFocused();
    await expect(dialog).toBeHidden();
    await page.keyboard.press('Tab');
    await expect(secondDialog.getByRole('button', { name: 'Close', exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(secondDialog).toBeHidden();
    await expect(secondTrigger).toBeFocused();

    await trigger.click();
    await expect(dialog).toBeVisible();
    await page.locator('body > [data-slot="dialog-overlay"]').click({ position: { x: 4, y: 4 } });
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(errors).toEqual([]);
  });
});
