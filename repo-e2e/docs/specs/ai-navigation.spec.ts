import { expect, test } from '@playwright/test';

const aiEntries = [
  ['Overview', '/ai/'],
  ['AI Spec-Driven Development', '/ai/ai-spec-driven-development.html'],
  ['Developer Resources', '/ai/introduction.html'],
  ['MCP Integration', '/mcp/mcp-guide.html'],
  ['AI SDK, Agents & Chat', '/backend/ai-guide.html'],
] as const;

const chatToolsAnchor = 'local-controller-tools-in-cabloy-basic-admin-chat';

test('DOCS-AI-01: desktop AI navigation unifies the existing guide URLs', async ({ page }) => {
  await page.goto('/backend/introduction');

  const nav = page.getByRole('navigation', { name: 'Main Navigation' });
  const aiMenu = nav.locator('.VPNavBarMenuGroup').filter({
    has: page.getByRole('button', { name: 'AI', exact: true }),
  });
  const sidebar = page.getByRole('navigation', { name: 'Sidebar Navigation' });
  const chatSidebarLink = sidebar.getByRole('link', { name: 'AI SDK, Agents & Chat', exact: true });
  await expect(aiMenu).not.toHaveClass(/\bactive\b/);
  await expect(chatSidebarLink).toBeVisible();

  await aiMenu.getByRole('button', { name: 'AI', exact: true }).press('Enter');
  for (const [name, url] of aiEntries) {
    const link = aiMenu.getByRole('link', { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', url);
  }
  await aiMenu.getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^AI Overview\b/, level: 1 })).toBeVisible();
  await expect(sidebar.getByRole('link', { name: 'Overview', exact: true })).toBeVisible();

  await page.goto('/mcp/mcp-controller-tools');
  await expect(aiMenu).toHaveClass(/\bactive\b/);
  const activeItem = sidebar.locator('.VPSidebarItem.is-active > .item');
  await expect(activeItem.getByRole('link', { name: 'MCP Controller Tools' })).toBeVisible();
  await expect(sidebar.getByRole('link', { name: 'Agent Governance', exact: true })).toBeHidden();

  await page.goto(`/backend/ai-guide#${chatToolsAnchor}`);
  await expect(aiMenu).toHaveClass(/\bactive\b/);
  await expect(activeItem.getByRole('link', { name: 'AI SDK, Agents & Chat' })).toBeVisible();
  await expect(
    sidebar.getByRole('heading', { name: 'MCP Integration', exact: true }),
  ).toBeVisible();
  await expect(page.locator(`#${chatToolsAnchor}`)).toBeInViewport();
});

test('DOCS-AI-02: mobile AI navigation opens the shared sidebar on a legacy guide', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');

  await page.getByRole('button', { name: 'mobile navigation' }).click();
  const menu = page.locator('.VPNavScreen');
  await menu.getByRole('button', { name: 'AI', exact: true }).click();
  for (const [name, url] of aiEntries) {
    const link = menu.getByRole('link', { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', url);
  }
  await menu.getByRole('link', { name: 'Developer Resources', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: /^AI Developer Resources\b/, level: 1 }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  const sidebar = page.getByRole('navigation', { name: 'Sidebar Navigation' });
  const activeItem = sidebar.locator('.VPSidebarItem.is-active > .item');
  await expect(
    activeItem.getByRole('link', { name: 'Introduction', exact: true }),
  ).toBeInViewport();
  await expect(
    sidebar.getByRole('link', { name: 'AI SDK, Agents & Chat', exact: true }),
  ).toBeVisible();
});
