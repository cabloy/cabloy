import type { Page } from '@playwright/test';

import { expect, test } from '../scripts/managedTest.ts';

async function openPoc(page: Page) {
  const response = await page.goto('/demo/basic/component', { waitUntil: 'load' });
  expect(response?.ok()).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'web');
  await expect(page.getByTestId('shadcn-poc')).toBeVisible();
  await expect(page.getByTestId('reka-primitive-ref-state')).toHaveText('ready');
  await expect(page.getByTestId('reka-primitive-as-child-ref-state')).toHaveText('ready');
}

test.describe('Reka UI regression matrix', () => {
  test('Dialog keeps its caller-owned open state and portal contract', async ({ page }) => {
    await openPoc(page);
    const trigger = page.getByTestId('shadcn-poc-dialog-open');
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'shadcn-vue POC Dialog' });
    await expect(dialog).toBeVisible();
    await expect(page.locator('body > [data-slot="dialog-overlay"]')).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'shadcn-vue POC Dialog' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('Popover opens through the trigger and renders its portal content', async ({ page }) => {
    await openPoc(page);
    const trigger = page.getByRole('button', { name: '打开 Popover', exact: true });
    await trigger.click();
    const popover = page.locator('[data-slot="popover-content"]');
    await expect(popover).toBeVisible();
    await expect(page.getByTestId('reka-popover-content-ref-state')).toHaveText('ready');
    await expect(popover).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-controls', await popover.getAttribute('id'));
    await page.keyboard.press('Escape');
    await expect(popover).toBeHidden();
    // Popover may retain its content component while closed; the DOM is hidden, but the object ref
    // can remain attached until the portal subtree is actually unmounted.
    await expect(page.getByTestId('reka-popover-content-ref-state')).toHaveText('ready');
    await expect(trigger).toBeFocused();
  });

  test('Select opens and commits an option through the Reka Select surface', async ({ page }) => {
    await openPoc(page);
    const select = page.getByRole('combobox', { name: '数量', exact: true });
    await select.click();
    await expect(page.getByRole('option', { name: '数量 2', exact: true })).toBeVisible();
    await page.getByRole('option', { name: '数量 2', exact: true }).click();
    await expect(select).toContainText('数量 2');
  });

  test('FocusScope traps focus inside Dialog and restores it to the trigger', async ({ page }) => {
    await openPoc(page);
    const trigger = page.getByTestId('shadcn-poc-dialog-open');
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'shadcn-vue POC Dialog' });
    const close = dialog.getByRole('button', { name: 'Close', exact: true });
    const footerClose = dialog.getByRole('button', { name: '关闭', exact: true });
    await expect(dialog.getByRole('heading', { name: 'shadcn-vue POC Dialog' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(footerClose).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(close).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(footerClose).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
  });

  test('Popper positions Popover content and maintains the trigger relationship', async ({
    page,
  }) => {
    await openPoc(page);
    const trigger = page.getByRole('button', { name: '打开 Popover', exact: true });
    await trigger.click();
    const popover = page.locator('[data-slot="popover-content"]');
    await expect(popover).toBeVisible();
    await expect(popover).toBeInViewport();
    await expect(popover).toHaveAttribute('data-state', 'open');
    await expect(trigger).toHaveAttribute('aria-controls', await popover.getAttribute('id'));
  });

  test('DismissableLayer closes Dialog and Popover on outside interaction', async ({ page }) => {
    await openPoc(page);
    const dialogTrigger = page.getByTestId('shadcn-poc-dialog-open');
    await dialogTrigger.click();
    const dialog = page.getByRole('dialog', { name: 'shadcn-vue POC Dialog' });
    await page.locator('body > [data-slot="dialog-overlay"]').click({ position: { x: 4, y: 4 } });
    await expect(dialog).toBeHidden();
    await expect(dialogTrigger).toBeFocused();

    const popoverTrigger = page.getByRole('button', { name: '打开 Popover', exact: true });
    await popoverTrigger.click();
    const popover = page.locator('[data-slot="popover-content"]');
    await expect(popover).toBeVisible();
    await page.mouse.click(4, 4);
    await expect(popover).toBeHidden();
  });
});
