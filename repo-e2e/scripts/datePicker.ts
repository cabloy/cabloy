import type { Locator } from '@playwright/test';

import { expect } from './managedTest.ts';

export async function openDatePicker(trigger: Locator) {
  await trigger.click();
  const id = await trigger.getAttribute('aria-controls');
  const popup = trigger.page().locator(`[id="${id}"]`);
  await expect(popup).toBeVisible();
  return popup;
}

export async function selectCalendarDay(trigger: Locator, date: string) {
  const popup = await openDatePicker(trigger);
  const calendar = popup.locator('calendar-date');
  await expect(calendar.getByRole('table')).toBeVisible();
  const start = await calendar.evaluate(element => {
    const calendar = element as HTMLElement & { focusedDate?: string; value?: string };
    const now = new Date();
    return calendar.focusedDate || calendar.value || `${now.getFullYear()}-${now.getMonth() + 1}`;
  });
  const [year, month, day] = date.split('-').map(Number);
  const [startYear, startMonth] = start.split('-').map(Number);
  const delta = (year - startYear) * 12 + month - startMonth;
  const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' });
  const monthName = (year: number, month: number) =>
    monthFormat.format(Date.UTC(year, month - 1, 1));
  const direction = Math.sign(delta);
  const step = calendar.getByRole('button', {
    name: delta < 0 ? 'Previous' : 'Next',
    exact: true,
  });
  for (let i = 1; i <= Math.abs(delta); i++) {
    await step.click();
    await expect(
      calendar.getByRole('table', {
        name: monthName(startYear, startMonth + i * direction),
        exact: true,
      }),
    ).toBeVisible();
  }
  await calendar
    .getByRole('button', { name: `${monthName(year, month)} ${day}`, exact: true })
    .click();
  await expect(popup).toBeHidden();
  await expect(trigger).toHaveText(date);
}

export async function clearCalendarDay(trigger: Locator) {
  const popup = await openDatePicker(trigger);
  await popup.getByRole('button', { name: 'Clear date', exact: true }).click();
  await expect(popup).toBeHidden();
}
