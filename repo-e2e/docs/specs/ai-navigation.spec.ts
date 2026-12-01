import { expect, test } from '@playwright/test';

const aiEntries = [
  ['Overview', '/ai/'],
  ['AI Spec-Driven Development', '/ai/ai-spec-driven-development.html'],
  ['Developer Resources', '/ai/introduction.html'],
  ['MCP Integration', '/mcp/mcp-guide.html'],
  ['AI SDK, Agents & Chat', '/ai/ai-guide.html'],
] as const;

const sdkGuides = [
  ['Introduction', '/ai/ai-guide.html'],
  ['Configure Providers & Models', '/ai/ai-providers-and-models.html'],
  ['Generate Text with AI Scenes', '/ai/ai-scenes.html'],
  ['Run a Tool-Enabled Agent', '/ai/ai-agents.html'],
  ['Use Private Chat', '/ai/ai-private-chat.html'],
  ['Use Controller Tools in Chat', '/ai/ai-chat-controller-tools.html'],
] as const;

const chatToolsAnchor = 'local-controller-tools-in-cabloy-basic-admin-chat';

test('DOCS-AI-01: desktop AI navigation groups the SDK, Agent, and Chat guides', async ({
  page,
}) => {
  await page.goto('/backend/introduction');

  const nav = page.getByRole('navigation', { name: 'Main Navigation' });
  await expect(nav.locator(':scope > a, :scope > .VPNavBarMenuGroup > button')).toHaveText([
    'Home',
    'Docs',
    'AI Native',
    'Demo',
    'Blogs',
    'Editions',
    'Reference',
  ]);
  const aiMenu = nav.locator('.VPNavBarMenuGroup').filter({
    has: page.getByRole('button', { name: 'AI Native', exact: true }),
  });
  const sidebar = page.getByRole('navigation', { name: 'Sidebar Navigation' });
  const chatSidebarLink = sidebar.getByRole('link', { name: 'AI SDK, Agents & Chat', exact: true });
  await expect(aiMenu).not.toHaveClass(/\bactive\b/);
  await expect(chatSidebarLink).toHaveAttribute('href', '/ai/ai-guide.html');
  await chatSidebarLink.click();
  await expect(page).toHaveURL('/ai/ai-guide.html');
  await expect(aiMenu).toHaveClass(/\bactive\b/);

  await aiMenu.getByRole('button', { name: 'AI Native', exact: true }).press('Enter');
  for (const [name, url] of aiEntries) {
    const link = aiMenu.getByRole('link', { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', url);
  }
  await aiMenu.getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^AI Overview\b/, level: 1 })).toBeVisible();
  await expect(sidebar.getByRole('heading', { name: 'AI Native', exact: true })).toBeVisible();
  await expect(sidebar.getByRole('link', { name: 'Overview', exact: true })).toBeVisible();

  await page.goto('/mcp/mcp-controller-tools');
  await expect(aiMenu).toHaveClass(/\bactive\b/);
  const activeItem = sidebar.locator('.VPSidebarItem.is-active > .item');
  await expect(activeItem.getByRole('link', { name: 'MCP Controller Tools' })).toBeVisible();
  await expect(sidebar.getByRole('link', { name: 'Agent Governance', exact: true })).toBeHidden();

  const sdkToggle = sidebar.getByRole('button', { name: /^AI SDK, Agents & Chat/ });
  const sdkSection = sdkToggle.locator('..');
  const introduction = sdkSection.getByRole('link', { name: 'Introduction', exact: true });
  await expect(introduction).toBeHidden();
  await sdkToggle.click();
  await expect(page).toHaveURL(/\/mcp\/mcp-controller-tools(?:\.html)?$/);
  const sdkLinks = sdkSection.getByRole('link');
  await expect(sdkLinks).toHaveText(sdkGuides.map(([name]) => name));
  for (const [index, [, url]] of sdkGuides.entries()) {
    await expect(sdkLinks.nth(index)).toHaveAttribute('href', url);
  }
  await sdkToggle.click();
  await expect(introduction).toBeHidden();
  await sdkToggle.click();
  await introduction.click();
  await expect(page).toHaveURL('/ai/ai-guide.html');
  await expect(aiMenu).toHaveClass(/\bactive\b/);
  await expect(activeItem.getByRole('link', { name: 'Introduction', exact: true })).toBeVisible();
  await sdkSection.getByRole('link', { name: 'Run a Tool-Enabled Agent', exact: true }).click();
  await expect(aiMenu).toHaveClass(/\bactive\b/);
  await expect(activeItem.getByRole('link', { name: 'Run a Tool-Enabled Agent' })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /^Run a Tool-Enabled Agent\b/, level: 1 }),
  ).toBeVisible();
});

test('DOCS-AI-03: legacy Chat deep links lead to their canonical sections', async ({ page }) => {
  for (const [extension, legacy, name, destination] of [
    ['', chatToolsAnchor, 'Use Controller Tools in Chat', 'local-controller-tools-in-chat'],
    ['.html', 'upload-an-image-in-chat', 'Upload an image in Chat', 'upload-an-image-in-chat'],
  ] as const) {
    const queryAndHash = `?source=bookmark#${legacy}`;
    await page.goto(`/backend/ai-guide${extension}${queryAndHash}`);
    await expect(page).toHaveURL(`/ai/ai-guide.html${queryAndHash}`);
    const anchor = page.locator(`#${legacy}`);
    await expect(anchor).toBeInViewport();
    await anchor.locator('..').getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(`/ai/ai-chat-controller-tools.html#${destination}`);
    await expect(page.locator(`h2#${destination}`)).toBeInViewport();
  }
});

test('DOCS-AI-02: mobile AI navigation opens the shared sidebar on the SDK guide', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');

  await page.getByRole('button', { name: 'mobile navigation' }).click();
  const menu = page.locator('.VPNavScreen');
  await menu.getByRole('button', { name: 'AI Native', exact: true }).click();
  for (const [name, url] of aiEntries) {
    const link = menu.getByRole('link', { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', url);
  }
  await menu.getByRole('link', { name: 'AI SDK, Agents & Chat', exact: true }).click();
  await expect(page).toHaveURL('/ai/ai-guide.html');
  await expect(
    page.getByRole('heading', { name: /^Cabloy AI SDK, Agents, and Chat Guide\b/, level: 1 }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  const sidebar = page.getByRole('navigation', { name: 'Sidebar Navigation' });
  const activeItem = sidebar.locator('.VPSidebarItem.is-active > .item');
  await expect(
    activeItem.getByRole('link', { name: 'Introduction', exact: true }),
  ).toBeInViewport();
  await expect(sidebar.getByRole('button', { name: /^AI SDK, Agents & Chat/ })).toBeVisible();
});
