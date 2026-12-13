import type {
  APIRequestContext,
  Browser,
  Locator,
  Page,
  Request,
  Route,
  TestInfo,
} from '@playwright/test';

import { selectCalendarDay } from '../scripts/datePicker.ts';
import { expect, test } from '../scripts/managedTest.ts';

const privateQueryOwners = [
  'commerce-trade.model.cart',
  'commerce-member.model.address',
  'commerce-trade.model.order',
  'commerce-promotion.model.coupon',
  'a-pay.model.paymentsession',
  'pay-mock.model.paymockpayment',
];
const addressResourceUrl =
  /\/commerce-admin\/rest\/resource\/commerce-member(?:%3A|:|%253A)address(?:[/?#]|$)/;
const addressMinePath = '/api/commerce/member/address/mine';
const addressActionPath = '/api/commerce/member/address';
const passportTestActivateCurrentPath = '/api/home/user/passportTest/activateCurrent';
const commerceFixturePath = '/api/commerce/trade/e2eFixture';

interface IOwnedCommerceFixture {
  customerToken?: string;
  customerName?: string;
  adminToken?: string;
  categoryId?: number | string;
  orderIds: Array<number | string>;
}

const ownedFixtures = new Map<string, IOwnedCommerceFixture>();

function ownedFixture(testInfo: TestInfo): IOwnedCommerceFixture {
  let fixture = ownedFixtures.get(testInfo.testId);
  if (!fixture) {
    fixture = { orderIds: [] };
    ownedFixtures.set(testInfo.testId, fixture);
  }
  return fixture;
}

async function fixtureRequest(
  request: APIRequestContext,
  method: 'post' | 'delete',
  path: string,
  token: string,
  data?: object,
) {
  const response = await request[method](path, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    ...(data ? { data } : {}),
  });
  if (!response.ok())
    throw new Error(`Commerce fixture ${method} ${path} failed (${response.status()})`);
  if (method === 'delete') return;
  return (await response.json()).data;
}

async function createOwnedCatalogue(browser: Browser, testInfo: TestInfo, withAttributes = false) {
  const fixture = ownedFixture(testInfo);
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await login(page, '/commerce-admin/', 'admin', '123456', 'commerceAdmin');
    const token = (await context.cookies()).find(cookie => cookie.name === 'token')?.value;
    if (!token) throw new Error('Commerce Admin fixture token unavailable');
    fixture.adminToken = token;
    // Server-side creation is transactional; record the returned category before
    // validating the response so assertion failures still trigger its cleanup.
    const catalogue = await fixtureRequest(
      context.request,
      'post',
      `${commerceFixturePath}/catalogue${withAttributes ? '?withAttributes=true' : ''}`,
      token,
    );
    fixture.categoryId = catalogue.categoryId;
    expectTableIdentity(catalogue.categoryId);
    expectTableIdentity(catalogue.skuId);
    expect(catalogue.initialStock).toBe(10);
    return catalogue as {
      categoryId: number | string;
      skuId: number | string;
      title: string;
      code: string;
      initialStock: number;
    };
  } finally {
    await context.close();
  }
}

async function createOwnedDraftCatalogue(page: Page, testInfo: TestInfo) {
  const token = (await page.context().cookies()).find(cookie => cookie.name === 'token')?.value;
  if (!token) throw new Error('Commerce Admin fixture token unavailable');
  const fixture = ownedFixture(testInfo);
  fixture.adminToken = token;
  const catalogue = await fixtureRequest(
    page.request,
    'post',
    `${commerceFixturePath}/catalogue?draft=true`,
    token,
  );
  fixture.categoryId = catalogue.categoryId;
  expectTableIdentity(catalogue.categoryId);
  expectTableIdentity(catalogue.productId);
  return {
    productId: catalogue.productId as number | string,
    title: catalogue.title as string,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  };
}

async function dispatchOwnedOutcome(
  request: APIRequestContext,
  testInfo: TestInfo,
  checkout: { orderId: number | string; paymentAttemptId: number | string },
  refundAttemptId?: number | string,
) {
  const token = ownedFixture(testInfo).customerToken;
  if (!token) throw new Error('Commerce customer fixture token unavailable');
  return await fixtureRequest(
    request,
    'post',
    `${commerceFixturePath}/order/${checkout.orderId}/${refundAttemptId ? 'refund' : 'payment'}/${refundAttemptId ?? checkout.paymentAttemptId}/dispatch`,
    token,
  );
}

// Playwright invokes afterEach even for partial setup and failed assertions. Never delete
// shared seed stock: remove only the IDs created by these tests, in reverse dependency order.
test.afterEach(async ({ request }, testInfo) => {
  const fixture = ownedFixtures.get(testInfo.testId);
  if (!fixture) return;
  ownedFixtures.delete(testInfo.testId);
  const errors: Error[] = [];
  const clean = async (label: string, action: () => Promise<unknown>) => {
    try {
      await action();
    } catch (error) {
      errors.push(new Error(`${label}: ${String(error)}`));
    }
  };
  if (fixture.customerToken) {
    for (const orderId of fixture.orderIds.toReversed()) {
      await clean(`order ${orderId}`, () =>
        fixtureRequest(
          request,
          'delete',
          `${commerceFixturePath}/order/${orderId}`,
          fixture.customerToken!,
        ),
      );
    }
    if (!errors.length) {
      await clean('customer Commerce resources', () =>
        fixtureRequest(
          request,
          'delete',
          `${commerceFixturePath}/customer`,
          fixture.customerToken!,
        ),
      );
    }
    // Keep the identity when Commerce cleanup fails, so its surviving records
    // retain their owner and can be identified and removed without a global sweep.
    if (!errors.length) {
      await clean('customer account', () =>
        fixtureRequest(
          request,
          'delete',
          '/api/home/user/passportTest/removeCurrentFixture',
          fixture.customerToken!,
        ),
      );
    }
  }
  // Preserve the catalogue if order/cart cleanup failed: deleting its SKU would
  // otherwise obscure the precise ownership of a surviving customer's records.
  if (!errors.length && fixture.categoryId && fixture.adminToken) {
    await clean(`catalogue ${fixture.categoryId}`, () =>
      fixtureRequest(
        request,
        'delete',
        `${commerceFixturePath}/catalogue/${fixture.categoryId}`,
        fixture.adminToken!,
      ),
    );
  }
  if (errors.length) throw new AggregateError(errors, 'Commerce E2E fixture cleanup failed');
});

interface IAddressFixture {
  addressLine1: string;
  addressLine2: string;
  city: string;
  countryCode: string;
  phone: string;
  postalCode: string;
  recipientName: string;
  region: string;
  updatedCity: string;
}

function collectPageErrors(page: Page) {
  const errors: Error[] = [];
  page.on('pageerror', error => {
    errors.push(error);
  });
  return errors;
}

function collectConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error' || /hydration mismatch/i.test(message.text())) {
      errors.push(message.text());
    }
  });
  return errors;
}

function waitForApiResponse(page: Page, method: string, path: string | RegExp) {
  return page.waitForResponse(response => {
    const url = new URL(response.url());
    return (
      response.request().method() === method &&
      (typeof path === 'string' ? url.pathname === path : path.test(url.pathname)) &&
      !response.request().headers()['x-vona-openapi-schema']
    );
  });
}

function expectTableIdentity(value: unknown) {
  expect(['string', 'number']).toContain(typeof value);
}

function waitForAddressResponse(page: Page, method: string, path: string | RegExp) {
  return waitForApiResponse(page, method, path);
}

function waitForAddressMine(page: Page) {
  return waitForAddressResponse(page, 'GET', addressMinePath);
}

async function getCustomerOrderNumber(
  request: APIRequestContext,
  testInfo: TestInfo,
  orderId: number | string,
): Promise<string> {
  const token = ownedFixture(testInfo).customerToken;
  if (!token) throw new Error('Commerce customer fixture token unavailable');
  const response = await request.get(`/api/commerce/trade/order/viewMine/${orderId}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  expect(response.ok()).toBeTruthy();
  const detail = (await response.json()).data;
  expect(String(detail.id)).toBe(String(orderId));
  expect(detail.orderNo).toMatch(/^\d{14}$/);
  return detail.orderNo;
}

async function getAdminOrderRow(page: Page, orderNo: string): Promise<Locator> {
  const row = page.getByRole('row').filter({
    has: page.getByRole('link', { name: orderNo, exact: true }),
  });
  await expect(row).toHaveCount(1);
  return row;
}

async function login(
  page: Page,
  path: string,
  username: string,
  password: string,
  hydratedSite: string,
) {
  await page.goto(path, { waitUntil: 'load' });
  await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', hydratedSite);
  if (!page.url().includes('/login')) {
    await page.waitForURL(/\/login(?:\?|$)/);
  }
  if (page.url().includes('/login')) {
    const usernameInput = page.getByPlaceholder('Your Username');
    const passwordInput = page.getByPlaceholder('Your Password');
    await usernameInput.fill(username);
    await passwordInput.fill(password);
    await expect(usernameInput).toHaveValue(username);
    await expect(passwordInput).toHaveValue(password);
    await expect(page.getByPlaceholder('Please input captcha')).not.toHaveValue('');
    const loginResponse = waitForApiResponse(page, 'POST', '/api/home/user/passport/login');
    await page.getByRole('button', { name: 'Login', exact: true }).click();
    const loginResponseValue = await loginResponse;
    if (!loginResponseValue.ok()) {
      throw new Error(
        `login failed: ${loginResponseValue.status()} ${await loginResponseValue.text()}`,
      );
    }
    await expect(page).not.toHaveURL(/\/login(?:\?|$)/);
  }
}

async function registerCustomer(
  request: APIRequestContext,
  testInfo: TestInfo,
): Promise<{ password: string; username: string }> {
  const id = `${testInfo.workerIndex}-${testInfo.parallelIndex ?? testInfo.retry}-${Date.now()}`;
  const username = `e2e-fixture-address-${id}`;
  const password = 'address-e2e-password';
  const captchaResponse = await request.post('/api/captcha/create', {
    data: { scene: 'captcha-simple:simple' },
  });
  expect(captchaResponse.ok()).toBeTruthy();
  const captcha = (await captchaResponse.json()).data;
  expect(captcha?.id).toEqual(expect.any(String));
  expect(captcha?.token).toEqual(expect.any(String));

  const baseURL = testInfo.project.use.baseURL;
  if (!baseURL) throw new Error('commerce E2E base URL is unavailable');
  const consumerUrl = new URL('/home/user/activation', baseURL).toString();
  const registerResponse = await request.post('/api/home/user/passport/register', {
    data: {
      username,
      email: `${username}@example.test`,
      password,
      passwordConfirm: password,
      consumerUrl,
      captcha: { id: captcha.id, token: captcha.token },
    },
  });
  expect(registerResponse.ok()).toBeTruthy();
  const registration = (await registerResponse.json()).data;
  expect(registration?.jwt?.accessToken).toEqual(expect.any(String));
  const fixture = ownedFixture(testInfo);
  fixture.customerToken = registration.jwt.accessToken;
  fixture.customerName = username;
  const activateResponse = await request.post(passportTestActivateCurrentPath, {
    headers: { Authorization: `Bearer ${registration.jwt.accessToken}` },
  });
  expect(activateResponse.ok()).toBeTruthy();
  return { username, password };
}

function createAddressFixture(testInfo: TestInfo): IAddressFixture {
  const id = `${testInfo.workerIndex}-${testInfo.parallelIndex ?? testInfo.retry}-${Date.now()}`;
  return {
    recipientName: `E2E Address ${id}`,
    phone: '15555550123',
    countryCode: 'US',
    region: 'California',
    city: `Original City ${id}`,
    postalCode: '94105',
    addressLine1: `1 Test Street ${id}`,
    addressLine2: 'Suite E2E',
    updatedCity: `Updated City ${id}`,
  };
}

function getAddressTextbox(page: Page, name: string): Locator {
  return page.getByRole('group', { name, exact: true }).getByRole('textbox');
}

async function fillAddressForm(page: Page, fixture: IAddressFixture) {
  await getAddressTextbox(page, 'Recipient Name *').fill(fixture.recipientName);
  await getAddressTextbox(page, 'Phone *').fill(fixture.phone);
  await getAddressTextbox(page, 'Country Code *').fill(fixture.countryCode);
  await getAddressTextbox(page, 'Region *').fill(fixture.region);
  await getAddressTextbox(page, 'City *').fill(fixture.city);
  await getAddressTextbox(page, 'Postal Code *').fill(fixture.postalCode);
  await getAddressTextbox(page, 'Address Line 1 *').fill(fixture.addressLine1);
  await getAddressTextbox(page, 'Address Line 2').fill(fixture.addressLine2);
}

async function createAddressThroughCustomerPage(
  browser: Browser,
  request: APIRequestContext,
  testInfo: TestInfo,
) {
  const customer = await registerCustomer(request, testInfo);
  const fixture = createAddressFixture(testInfo);
  const context = await browser.newContext();
  const page = await context.newPage();
  const pageErrors = collectPageErrors(page);

  await login(
    page,
    '/commerce/commerce/member/address',
    customer.username,
    customer.password,
    'commerce',
  );
  await expect(page).toHaveURL(/\/commerce\/commerce\/member\/address(?:\?|$)/);
  await expect(page.getByRole('heading', { name: 'Addresses' })).toBeVisible();
  await expect(page.getByText('No addresses yet.')).toBeVisible();

  await fillAddressForm(page, fixture);
  const createResponse = waitForAddressResponse(page, 'POST', `${addressActionPath}/createMine`);
  const mineResponse = waitForAddressMine(page);
  await page.getByRole('button', { name: 'Save address', exact: true }).click();
  await createResponse;
  await mineResponse;
  await expect(page.getByRole('heading', { name: fixture.recipientName })).toBeVisible();

  return { context, fixture, page, pageErrors };
}

async function deleteAddressThroughCustomerPage(page: Page, fixture: IAddressFixture) {
  const card = page
    .locator('article')
    .filter({ has: page.getByRole('heading', { name: fixture.recipientName }) });
  const deleteResponse = waitForAddressResponse(page, 'DELETE', /\/deleteMine\/[^/]+$/);
  const mineResponse = waitForAddressMine(page);
  await card.getByRole('button', { name: 'Delete', exact: true }).click();
  await deleteResponse;
  await mineResponse;
  await expect(page.getByRole('heading', { name: fixture.recipientName })).toHaveCount(0);
  await expect(page.getByText('No addresses yet.')).toBeVisible();
}

test(
  'ATP-SSR-01: anonymous Commerce HTML is public and hydration completes',
  { tag: ['@web', '@smoke'] },
  async ({ page, request }) => {
    const response = await request.get('/commerce');
    expect(response.ok()).toBeTruthy();
    expect(response.headers()['cache-control']).toBe('public, max-age=600');
    const html = await response.text();
    const normalizedHtml = html.toLowerCase();
    expect(normalizedHtml).not.toContain('data-zova-hydrated');
    expect(html).not.toContain('data-testid="commerce-layout-mine"');

    // Public menu labels and ordering are serialized; private queries are not.
    expect(privateQueryOwners.filter(owner => normalizedHtml.includes(owner))).toEqual([]);
    expect(html).not.toContain('data-testid="commerce-cart-quantity"');

    const pageErrors = collectPageErrors(page);
    const documentResponse = await page.goto('/commerce', { waitUntil: 'load' });
    expect(documentResponse?.ok()).toBeTruthy();
    await expect(page).toHaveURL(/\/commerce(?:\/|$)/);
    await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
    await expect(page.getByRole('heading', { name: 'Commerce catalogue' })).toBeVisible();
    await expect(page.getByText('Dashboard')).toHaveCount(0);
    await expect(page.locator('body')).toBeVisible();
    await expect(page).not.toHaveTitle(/error/i);
    expect(pageErrors).toEqual([]);
  },
);

test(
  'Commerce theme: public local preference mirrors session cookie without hydration mismatch',
  { tag: ['@web', '@ssr', '@theme'] },
  async ({ browser, request }, testInfo) => {
    const customer = await registerCustomer(request, testInfo);
    const context = await browser.newContext();
    await context.addInitScript(() => localStorage.setItem('themedark', 'true'));
    const page = await context.newPage();
    const pageErrors = collectPageErrors(page);
    const consoleErrors: string[] = [];
    page.on('console', message => {
      if (message.type() === 'error' || /hydration mismatch/i.test(message.text())) {
        consoleErrors.push(message.text());
      }
    });
    try {
      await page.goto('/commerce', { waitUntil: 'load' });
      await page.evaluate(() => localStorage.setItem('themedark', 'true'));
      await page.reload({ waitUntil: 'load' });
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
      await expect(page.locator('body')).toHaveAttribute('data-theme', 'dark');
      expect((await context.cookies()).find(cookie => cookie.name === 'themedark')?.value).toBe(
        'true',
      );

      await login(
        page,
        '/commerce/commerce/member/address',
        customer.username,
        customer.password,
        'commerce',
      );
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
      await expect(page.locator('body')).toHaveAttribute('data-theme', 'dark');
      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);
    } finally {
      await context.close();
    }
  },
);

test(
  'Commerce theme: session cookie mirrors public local preference without hydration mismatch',
  { tag: ['@web', '@ssr', '@theme'] },
  async ({ browser, request }, testInfo) => {
    const customer = await registerCustomer(request, testInfo);
    const context = await browser.newContext();
    const page = await context.newPage();
    const pageErrors = collectPageErrors(page);
    const consoleErrors = collectConsoleErrors(page);
    try {
      await login(
        page,
        '/commerce/commerce/member/address',
        customer.username,
        customer.password,
        'commerce',
      );
      await context.addCookies([
        {
          name: 'themedark',
          value: 'false',
          url: new URL(page.url()).origin,
        },
      ]);
      await page.reload({ waitUntil: 'load' });
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
      await expect(page.locator('body')).toHaveAttribute('data-theme', 'light');
      await expect.poll(() => page.evaluate(() => localStorage.getItem('themedark'))).toBe('false');
      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);

      const publicContext = await browser.newContext();
      await publicContext.addInitScript(() => localStorage.setItem('themedark', 'false'));
      const publicPage = await publicContext.newPage();
      const publicPageErrors = collectPageErrors(publicPage);
      const publicConsoleErrors = collectConsoleErrors(publicPage);
      try {
        await publicPage.goto('/commerce', { waitUntil: 'load' });
        await expect(publicPage.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
        await expect(publicPage.locator('body')).toHaveAttribute('data-theme', 'light');
        await expect
          .poll(() => publicPage.evaluate(() => localStorage.getItem('themedark')))
          .toBe('false');
        expect(
          (await publicContext.cookies()).find(cookie => cookie.name === 'themedark')?.value,
        ).toBe('false');
        expect(publicPageErrors).toEqual([]);
        expect(publicConsoleErrors).toEqual([]);
      } finally {
        await publicContext.close();
      }
    } finally {
      await context.close();
    }
  },
);

test(
  'Commerce theme: public auto preference mirrors resolved media value without hydration mismatch',
  { tag: ['@web', '@ssr', '@theme'] },
  async ({ browser }) => {
    const context = await browser.newContext();
    await context.addInitScript(() => localStorage.setItem('themedark', JSON.stringify('auto')));
    const page = await context.newPage();
    await page.emulateMedia({ colorScheme: 'dark' });
    const pageErrors = collectPageErrors(page);
    const consoleErrors = collectConsoleErrors(page);
    try {
      await page.goto('/commerce', { waitUntil: 'load' });
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
      await expect(page.locator('body')).toHaveAttribute('data-theme', 'dark');
      await expect
        .poll(() => page.evaluate(() => localStorage.getItem('themedark')))
        .toBe('"auto"');
      expect((await context.cookies()).find(cookie => cookie.name === 'themedark')?.value).toBe(
        'true',
      );
      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);
    } finally {
      await context.close();
    }
  },
);

test(
  'Commerce public SSR: theme cookie does not change SSR HTML',
  { tag: ['@web', '@ssr', '@theme'] },
  async ({ request }) => {
    const responses = await Promise.all([
      request.get('/commerce'),
      request.get('/commerce', { headers: { Cookie: 'themedark=true' } }),
      request.get('/commerce', { headers: { Cookie: 'themedark=false' } }),
    ]);
    const html = await Promise.all(responses.map(response => response.text()));
    for (const [index, response] of responses.entries()) {
      expect(response.status(), `public response ${index}`).toBe(200);
      expect(response.headers()['cache-control'], `public response ${index}`).toBe(
        'public, max-age=600',
      );
      expect(html[index].toLowerCase()).not.toContain('data-zova-hydrated');
      expect(html[index]).toContain('data-ssr-theme-dark-false="light"');
      expect(html[index]).toContain('data-ssr-theme-dark-true="dark"');
      expect(html[index]).not.toContain('ssr_cookie_themedark');
      expect(html[index]).toContain("window.matchMedia('(prefers-color-scheme: dark)')");
      expect(html[index]).not.toMatch(/<body[^>]*data-theme="(?:dark|light)"/);
    }
  },
);

test(
  'Commerce session SSR: theme cookie selects raw server theme',
  { tag: ['@web', '@ssr', '@theme'] },
  async ({ browser, request }, testInfo) => {
    const customer = await registerCustomer(request, testInfo);
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await login(
        page,
        '/commerce/commerce/member/address',
        customer.username,
        customer.password,
        'commerce',
      );
      const origin = new URL(page.url()).origin;
      const authCookies = (await context.cookies()).filter(cookie => cookie.name !== 'themedark');
      const getSessionHtml = async (value: string) => {
        const sessionContext = await browser.newContext();
        try {
          await sessionContext.addCookies([
            ...authCookies.map(({ domain, path, ...cookie }) => ({ ...cookie, url: origin })),
            { name: 'themedark', value, url: origin },
          ]);
          const response = await sessionContext.request.get('/commerce/commerce/member/address');
          return { response, html: await response.text() };
        } finally {
          await sessionContext.close();
        }
      };
      for (const [value, theme] of [
        ['true', 'dark'],
        ['false', 'light'],
      ] as const) {
        const { response, html } = await getSessionHtml(value);
        expect(response.status()).toBe(200);
        expect(response.headers()['cache-control']).toBe('private, no-store');
        expect(html).toContain(`data-theme="${theme}"`);
        expect(html).not.toContain('data-ssr-theme-dark-false');
        expect(html).not.toContain('data-ssr-theme-dark-true');
        expect(html).not.toContain("window.matchMedia('(prefers-color-scheme: dark)')");
        expect(html).toContain('Addresses');
      }
    } finally {
      await context.close();
    }
  },
);

test(
  'Commerce catalogue: public sellable inventory renders after hydration',
  { tag: ['@web', '@flow'] },
  async ({ page, request }) => {
    const pageErrors = collectPageErrors(page);
    const response = await page.goto('/commerce', { waitUntil: 'load' });
    expect(response?.ok()).toBeTruthy();
    await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
    await expect(page.getByRole('heading', { name: 'Commerce catalogue' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Wireless Headphones' })).toBeVisible();
    await expect(page.getByText('24 available')).toBeVisible();
    await page.getByRole('link', { name: 'Wireless Headphones' }).click();
    await expect(page).toHaveURL(/\/commerce\/product\/\d+(?:\/|$)/);
    await expect(page.getByRole('heading', { name: 'Wireless Headphones' })).toBeVisible();
    await expect(page.getByText('Black', { exact: true })).toBeVisible();
    await expect(page.getByText('HPH-BLK', { exact: true })).toHaveCount(0);

    await page.goBack();
    const keyboardLink = page.getByRole('link', { name: 'Mechanical Keyboard' });
    const keyboardPath = await keyboardLink.getAttribute('href');
    const keyboardResponse = await request.get(keyboardPath!);
    expect(keyboardResponse.ok()).toBeTruthy();
    expect(await keyboardResponse.text()).toContain('>US / RGB<');
    await keyboardLink.click();
    await expect(page.getByRole('heading', { name: 'Mechanical Keyboard' })).toBeVisible();
    for (const label of ['US / None', 'US / RGB', 'UK / None', 'UK / RGB']) {
      await expect(page.getByText(label, { exact: true })).toBeVisible();
    }
    for (const code of ['MKB-US', 'MKB-US-RGB', 'MKB-UK', 'MKB-UK-RGB']) {
      await expect(page.getByText(code, { exact: true })).toHaveCount(0);
    }

    await page.goBack();
    await page.getByRole('link', { name: 'Pour-Over Coffee Set' }).click();
    await expect(page.getByText('Standard', { exact: true })).toBeVisible();
    await expect(page.getByText('COF-SET-01', { exact: true })).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  },
);

test(
  'Commerce catalogue: localized Product navigation preserves locale',
  { tag: ['@web', '@flow'] },
  async ({ page, request }) => {
    const localizedPath = '/commerce/zh-cn';
    const response = await request.get(localizedPath);
    expect(response.ok()).toBeTruthy();
    const html = await response.text();
    expect(html.toLowerCase()).not.toContain('data-zova-hydrated');
    expect(html).toContain('商品目录');
    expect(html).toContain('当前价格和库存以结算时确认为准。');

    const pageErrors = collectPageErrors(page);
    const documentResponse = await page.goto(localizedPath, { waitUntil: 'load' });
    expect(documentResponse?.ok()).toBeTruthy();
    await expect(page).toHaveURL(/\/commerce\/zh-cn(?:\/|$)/);
    await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
    await expect(page.getByRole('heading', { name: '商品目录' })).toBeVisible();
    await expect(page.getByText('当前价格和库存以结算时确认为准。')).toBeVisible();
    await expect(page.getByText('库存 24 件')).toBeVisible();
    const ordersMenu = page.getByText('我的订单', { exact: true });
    await expect(ordersMenu).toBeVisible();
    await expect(
      page.locator('.navbar .menu-horizontal').filter({ has: ordersMenu }).locator('li'),
    ).toHaveText(['商城', '我的订单', '购物车']);

    const productLink = page.getByRole('link', { name: 'Wireless Headphones' });
    await expect(productLink).toHaveAttribute('href', /\/commerce\/zh-cn\/product\/\d+$/);
    const productPath = await productLink.getAttribute('href');
    const productResponse = await request.get(productPath!);
    expect(productResponse.ok()).toBeTruthy();
    expect((await productResponse.text()).toLowerCase()).not.toContain('data-zova-hydrated');
    await productLink.click();
    await expect(page).toHaveURL(/\/commerce\/zh-cn\/product\/\d+(?:\/|$)/);
    await expect(page.getByRole('heading', { name: 'Wireless Headphones' })).toBeVisible();
    await expect(page.getByText('Black', { exact: true })).toBeVisible();
    await expect(page.getByText('库存 24 件')).toBeVisible();
    await expect(page.getByText('购物车', { exact: true })).toHaveCount(1);
    await expect(page.locator('main').getByText('购物车', { exact: true })).toHaveCount(0);
    await ordersMenu.click();
    await expect(page).toHaveURL(/\/commerce\/login\?(?:.*&)?returnTo=/);
    expect(new URL(page.url()).searchParams.getAll('returnTo')).toEqual(['/commerce/trade/orders']);
    expect(pageErrors).toEqual([]);
  },
);

test(
  'Commerce Product: Cart is available from storefront navigation',
  { tag: ['@web', '@cart'] },
  async ({ page, request }) => {
    const productPath = '/commerce/product/1';
    const productResponse = await request.get(productPath);
    expect(productResponse.ok()).toBeTruthy();
    const productHtml = await productResponse.text();
    expect(productHtml.toLowerCase()).not.toContain('data-zova-hydrated');

    const pageErrors = collectPageErrors(page);
    const documentResponse = await page.goto(productPath, { waitUntil: 'load' });
    expect(documentResponse?.ok()).toBeTruthy();
    await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
    await expect(page).toHaveURL(productPath);
    await expect(page.getByRole('heading', { name: 'Mechanical Keyboard' })).toBeVisible();

    const cartMenu = page.getByText('Cart', { exact: true });
    await expect(cartMenu).toHaveCount(1);
    await expect(page.locator('main').getByText('Cart', { exact: true })).toHaveCount(0);
    await cartMenu.click();
    await expect(page).toHaveURL(/\/commerce\/login\?(?:.*&)?returnTo=/);
    expect(new URL(page.url()).searchParams.getAll('returnTo')).toEqual(['/commerce/trade/cart']);
    expect(pageErrors).toEqual([]);
  },
);

test(
  'Commerce Product: Cart quantity updates and stays out of public SSR',
  { tag: ['@web', '@cart'] },
  async ({ browser, request }, testInfo) => {
    const customer = await registerCustomer(request, testInfo);
    const context = await browser.newContext();
    try {
      const page = await context.newPage();
      const pageErrors = collectPageErrors(page);
      const consoleErrors = collectConsoleErrors(page);
      await login(
        page,
        '/commerce/commerce/trade/cart',
        customer.username,
        customer.password,
        'commerce',
      );
      await page.goto('/commerce/product/1', { waitUntil: 'load' });
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');

      const variant = page.getByRole('article').getByText('US / RGB', { exact: true });
      await expect(variant).toBeVisible();
      const addToCart = variant
        .locator('..')
        .getByRole('button', { name: 'Add to cart', exact: true });
      const badge = page.getByTestId('commerce-cart-quantity');
      await expect(badge).toHaveCount(0);
      await addToCart.click();
      await expect(badge).toHaveText('1');
      await addToCart.click();
      await expect(badge).toHaveText('2');

      const response = await page.reload({ waitUntil: 'load' });
      expect(response?.ok()).toBeTruthy();
      expect(response?.headers()['cache-control']).toBe('public, max-age=600');
      const html = await response!.text();
      expect(html).not.toContain('data-testid="commerce-cart-quantity"');
      expect(html).not.toContain('commerce-trade.model.cart');
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
      await expect(badge).toHaveText('2');
      await page.getByText('Cart', { exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Cart' })).toBeVisible();
      await expect(page.getByRole('spinbutton')).toHaveValue('2');
      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);
    } finally {
      await context.close();
    }
  },
);

test(
  'Commerce Address: session SSR protects an anonymous document request',
  { tag: ['@web', '@cart'] },
  async ({ page, request }) => {
    const path = '/commerce/commerce/member/address';
    const routePath = '/commerce/member/address';
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(302);
    expect(response.headers()['cache-control']).toBe('private, no-store');
    const html = await response.text();
    expect(html).not.toContain('ssr-body-ready-observer');
    expect(html).not.toContain('__leftDrawerOpenJS');
    expect(response.headers().location).toMatch(/^\/commerce\/login\?(?:.*&)?returnTo=/);

    const pageErrors = collectPageErrors(page);
    const documentResponse = await page.goto(path, { waitUntil: 'load' });
    expect(documentResponse?.ok()).toBeTruthy();
    await expect(page).toHaveURL(/\/commerce\/login\?(?:.*&)?returnTo=/);
    const loginUrl = new URL(page.url());
    expect(loginUrl.searchParams.getAll('returnTo')).toEqual([routePath]);
    await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Addresses' })).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  },
);

test(
  'ATP-ADDR-01: authenticated customer manages Address through Web self-service',
  { tag: ['@web', '@flow', '@address'] },
  async ({ browser, request }, testInfo) => {
    const { context, fixture, page, pageErrors } = await createAddressThroughCustomerPage(
      browser,
      request,
      testInfo,
    );
    try {
      const addressResponse = await context.request.get('/commerce/commerce/member/address');
      expect(addressResponse.ok()).toBeTruthy();
      expect(addressResponse.headers()['cache-control']).toBe('private, no-store');
      const addressHtml = await addressResponse.text();
      expect(addressHtml.toLowerCase()).not.toContain('data-zova-hydrated');
      expect(addressHtml).not.toContain('ssr-body-ready-observer');
      expect(addressHtml).not.toContain('__leftDrawerOpenJS');
      expect(addressHtml).toContain('data-testid="commerce-layout-mine"');
      expect(addressHtml).toContain(fixture.recipientName);
      expect(addressHtml).toContain(fixture.addressLine1);

      const coldPage = await context.newPage();
      try {
        const coldPageErrors = collectPageErrors(coldPage);
        const consoleErrors = collectConsoleErrors(coldPage);
        await coldPage.setViewportSize({ width: 390, height: 844 });
        const coldResponse = await coldPage.goto('/commerce/commerce/member/address', {
          waitUntil: 'load',
        });
        expect(coldResponse?.ok()).toBeTruthy();
        await expect(coldPage.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
        await expect(coldPage.getByRole('heading', { name: 'Addresses' })).toBeVisible();
        const coldCard = coldPage
          .locator('article')
          .filter({ has: coldPage.getByRole('heading', { name: fixture.recipientName }) });
        await expect(coldCard).toContainText(fixture.addressLine1);
        await expect(coldPage.getByRole('alert')).toHaveCount(0);

        const layout = coldPage.getByTestId('commerce-layout-mine');
        const menuButton = layout.getByRole('button', { name: 'Personal center' });
        const nav = layout.getByRole('navigation', { name: 'Personal center' });
        const commerce = nav.getByRole('listitem').filter({
          has: coldPage.getByText('Commerce', { exact: true }),
        });
        const addresses = commerce.getByRole('link', { name: 'Addresses', exact: true });
        const orders = commerce.getByRole('link', { name: 'My orders', exact: true });
        await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
        await expect(nav).toBeHidden();
        await menuButton.click();
        await expect(addresses).toHaveAttribute('aria-current', 'page');
        await expect(
          nav.getByRole('link', { name: 'Account Settings', exact: true }),
        ).toBeVisible();
        await orders.click();
        await expect(coldPage.getByRole('heading', { name: 'My orders' })).toBeVisible();
        await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
        await menuButton.click();
        await expect(orders).toHaveAttribute('aria-current', 'page');
        await addresses.click();
        await expect(coldCard).toContainText(fixture.addressLine1);

        const more = layout.getByRole('button', { name: 'More actions', exact: true });
        const panel = layout.locator('.header-actions-panel');
        await expect(panel).toBeHidden();
        await more.click();
        await expect(panel).toBeVisible();
        const language = panel.getByLabel('Language', { exact: true });
        await language.click();
        await language.focus();
        await expect(language).toBeFocused();
        await panel.getByRole('button', { name: 'Chinese', exact: true }).click();
        await expect(panel).toBeHidden();
        const moreChinese = layout.getByRole('button', { name: '更多操作', exact: true });
        await expect(moreChinese).toHaveAttribute('aria-expanded', 'false');
        await expect(coldPage.getByRole('heading', { name: '地址', exact: true })).toBeVisible();
        await moreChinese.click();
        await panel.getByLabel('语言', { exact: true }).click();
        await panel.getByRole('button', { name: '英语', exact: true }).click();
        await expect(
          coldPage.getByRole('heading', { name: 'Addresses', exact: true }),
        ).toBeVisible();
        expect(coldPageErrors).toEqual([]);
        expect(consoleErrors).toEqual([]);
      } finally {
        await coldPage.close();
      }

      const card = page
        .locator('article')
        .filter({ has: page.getByRole('heading', { name: fixture.recipientName }) });
      await card.getByRole('button', { name: 'Edit', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Add address' })).toHaveCount(0);
      const cityTextbox = getAddressTextbox(page, 'City *');
      await expect(cityTextbox).toHaveValue(fixture.city);
      await cityTextbox.fill(fixture.updatedCity);

      const updateResponse = waitForAddressResponse(page, 'PATCH', /\/updateMine\/[^/]+$/);
      const mineResponse = waitForAddressMine(page);
      await page.getByRole('button', { name: 'Save address', exact: true }).click();
      await updateResponse;
      await mineResponse;
      await expect(card).toContainText(fixture.updatedCity);
      await expect(card).not.toContainText(fixture.city);

      await deleteAddressThroughCustomerPage(page, fixture);
      await expect(page.getByRole('alert')).toHaveCount(0);
      expect(pageErrors).toEqual([]);
    } finally {
      await context.close();
    }
  },
);

test(
  'Phase 50/60: authenticated customer completes payment and observes operator shipment',
  { tag: ['@web', '@admin', '@flow', '@payment', '@shipment'] },
  async ({ browser, request }, testInfo) => {
    test.setTimeout(60_000);
    const { context, fixture, page, pageErrors } = await createAddressThroughCustomerPage(
      browser,
      request,
      testInfo,
    );
    try {
      const catalogue = await createOwnedCatalogue(browser, testInfo, true);
      await page.goto('/commerce', { waitUntil: 'load' });
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
      await expect(page.getByRole('heading', { name: 'Commerce catalogue' })).toBeVisible();

      const productLink = page.getByRole('link', { name: catalogue.title, exact: true });
      await expect(productLink).toBeVisible();
      await productLink.click();
      await expect(page).toHaveURL(/\/commerce\/product\/\d+(?:\/|$)/);
      await expect(page.getByRole('heading', { name: catalogue.title })).toBeVisible();
      await expect(
        page
          .getByRole('button', { name: 'Add to cart', exact: true })
          .locator('..')
          .getByText('Black / Small', { exact: true }),
      ).toBeVisible();
      await expect(page.getByText('$45.99')).toBeVisible();

      const addResponse = waitForApiResponse(page, 'POST', '/api/commerce/trade/cart/items');
      await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
      expect((await addResponse).ok()).toBeTruthy();

      await page.getByText('Cart', { exact: true }).click();
      await expect(page).toHaveURL(/\/commerce\/commerce\/trade\/cart(?:\/|$)/);
      await expect(page.getByRole('heading', { name: 'Cart' })).toBeVisible();
      const cartItem = page.locator('article').filter({ has: page.getByRole('spinbutton') });
      await expect(cartItem).toContainText(catalogue.code);
      await expect(cartItem).toContainText('$45.99');
      await expect(cartItem.getByRole('spinbutton')).toHaveValue('1');

      await page.getByRole('link', { name: 'Checkout', exact: true }).click();
      await expect(page).toHaveURL(/\/commerce\/commerce\/trade\/checkout(?:\/|$)/);
      await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
      const addressChoice = page.getByRole('radio', { name: new RegExp(fixture.recipientName) });
      await expect(addressChoice).toBeVisible();
      await addressChoice.check();
      const noCouponChoice = page.getByRole('radio', { name: 'No coupon', exact: true });
      await noCouponChoice.check();
      await expect(noCouponChoice).toBeChecked();
      await expect(page.getByRole('button', { name: 'Create order', exact: true })).toBeEnabled();

      const checkoutResponse = waitForApiResponse(page, 'POST', '/api/commerce/trade/checkout');
      await page.getByRole('button', { name: 'Create order', exact: true }).click();
      const checkoutResponseValue = await checkoutResponse;
      expect(checkoutResponseValue.ok()).toBeTruthy();
      const checkout = (await checkoutResponseValue.json()).data;
      ownedFixture(testInfo).orderIds.push(checkout.orderId);
      expectTableIdentity(checkout.orderId);
      expectTableIdentity(checkout.paymentAttemptId);
      expectTableIdentity(checkout.paymentSessionId);
      expect(checkout.state).toBe('awaiting_payment');
      expect(checkout.paymentAttemptState).toBe('created');
      expect(checkout.currency).toBe('USD');
      expect(checkout.payableTotalCents).toBe(4599);
      await expect(page).toHaveURL(
        new RegExp(
          `/commerce/commerce/trade/payment/${checkout.paymentSessionId}/${checkout.orderId}(?:/|$)`,
        ),
      );
      await expect(page.getByRole('heading', { name: 'Payment', exact: true })).toBeVisible();

      const startResponse = waitForApiResponse(
        page,
        'POST',
        new RegExp(`/api/pay/payment-session/${checkout.paymentSessionId}/start$`),
      );
      await page.getByRole('button', { name: 'Start payment', exact: true }).click();
      expect((await startResponse).ok()).toBeTruthy();
      await expect(page.getByText('Payment is being prepared.')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Mock payment simulator' })).toBeVisible();
      const completeResponse = waitForApiResponse(
        page,
        'POST',
        new RegExp(`/api/pay/mock/payment-session/${checkout.paymentSessionId}/complete$`),
      );
      await page.getByRole('button', { name: 'Payment succeeded', exact: true }).click();
      expect((await completeResponse).ok()).toBeTruthy();
      expect(await dispatchOwnedOutcome(request, testInfo, checkout)).toMatchObject({
        orderState: 'paid',
        attemptState: 'succeeded',
        stock: 9,
      });
      await expect(page).toHaveURL(
        new RegExp(`/commerce/commerce/trade/order/${checkout.orderId}(?:/|$)`),
        {
          timeout: 40_000,
        },
      );
      const orderNo = await getCustomerOrderNumber(request, testInfo, checkout.orderId);
      const orderTitle = `Order #${orderNo}`;
      const orderPath = `/commerce/commerce/trade/order/${checkout.orderId}`;
      const orderResponse = await context.request.get(orderPath);
      expect(orderResponse.ok()).toBeTruthy();
      expect(orderResponse.headers()['cache-control']).toBe('private, no-store');
      const orderHtml = await orderResponse.text();
      expect(orderHtml.toLowerCase()).not.toContain('data-zova-hydrated');
      expect(orderHtml).toContain('data-testid="commerce-layout-mine"');
      expect(orderHtml).toContain(orderTitle);
      expect(orderHtml).toContain('Paid · $45.99');
      expect(orderHtml).toContain('USD');
      expect(orderHtml).toContain(fixture.recipientName);
      expect(orderHtml).toContain(fixture.addressLine1);
      expect(orderHtml).toContain('Discount: $0.00');
      expect(orderHtml).toContain(catalogue.title);
      expect(orderHtml).toContain(catalogue.code);
      expect(orderHtml).toContain('1 × $45.99 = $45.99');

      const orderDocumentResponse = await page.reload({ waitUntil: 'load' });
      expect(orderDocumentResponse?.ok()).toBeTruthy();
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
      await expect(page.getByRole('heading', { name: orderTitle })).toBeVisible();
      const mineNav = page
        .getByTestId('commerce-layout-mine')
        .getByRole('navigation', { name: 'Personal center' });
      await expect(mineNav.getByRole('link', { name: 'My orders' })).toHaveAttribute(
        'aria-current',
        'location',
      );
      await expect(page.getByText('paid · $45.99')).toBeVisible();
      await expect(page.getByText(fixture.recipientName)).toBeVisible();
      await expect(page.getByText(fixture.addressLine1)).toBeVisible();
      await expect(page.getByText('Discount: $0.00')).toBeVisible();
      await expect(page.getByRole('heading', { name: catalogue.title })).toBeVisible();
      await expect(page.getByRole('paragraph').filter({ hasText: catalogue.code })).toBeVisible();
      await expect(page.getByText('1 × $45.99 = $45.99')).toBeVisible();

      const shipmentCarrier = 'Cabloy Express';
      const shipmentTrackingNumber = `E2E-${checkout.orderId}`;
      const adminContext = await browser.newContext();
      const adminPage = await adminContext.newPage();
      const adminPageErrors = collectPageErrors(adminPage);
      try {
        await adminPage.setViewportSize({ width: 1440, height: 900 });
        await login(adminPage, '/commerce-admin/', 'admin', '123456', 'commerceAdmin');
        await adminPage.goto('/commerce-admin/rest/resource/commerce-trade%3Aorder', {
          waitUntil: 'load',
        });
        await expect(adminPage.locator('html')).toHaveAttribute(
          'data-zova-hydrated',
          'commerceAdmin',
        );
        const orderRow = await getAdminOrderRow(adminPage, orderNo);
        await expect(orderRow).toBeVisible();
        await expect(orderRow.locator('td')).toHaveCount(7);
        await expect(
          adminPage.getByRole('columnheader', { name: 'Customer', exact: true }),
        ).toBeVisible();
        const { customerName } = ownedFixture(testInfo);
        expect(customerName).toBeTruthy();
        const customerCell = orderRow.getByRole('cell', { name: customerName, exact: true });
        await expect(customerCell).toBeVisible();
        const customerAvatar = customerCell.locator('img');
        await expect(customerAvatar).toBeVisible();
        await expect(customerAvatar).toHaveAttribute('alt', '');
        await expect
          .poll(() => customerAvatar.evaluate(image => (image as HTMLImageElement).naturalWidth))
          .toBeGreaterThan(0);
        await expect(customerCell.getByRole('link')).toHaveCount(0);
        await expect(orderRow).toContainText('Paid');
        await expect(
          adminPage.getByRole('columnheader', { name: 'Payable total (USD)', exact: true }),
        ).toBeVisible();
        await expect(orderRow.getByRole('cell', { name: '45.99', exact: true })).toBeVisible();
        await expect(orderRow).not.toContainText(fixture.recipientName);
        const orderViewResponse = waitForApiResponse(
          adminPage,
          'GET',
          `/api/commerce/trade/order/${checkout.orderId}`,
        );
        await expect(
          orderRow.getByRole('link', { name: String(checkout.orderId), exact: true }),
        ).toHaveCount(0);
        await orderRow.getByRole('link', { name: orderNo, exact: true }).click();
        const orderView = await orderViewResponse;
        expect(orderView.ok()).toBeTruthy();
        const orderData = (await orderView.json()).data;
        expect(String(orderData.id)).toBe(String(checkout.orderId));
        expect(orderData).toMatchObject({
          orderNo,
          currency: 'USD',
          payableTotalCents: 4599,
          discountCents: 0,
        });
        expect(orderData.lines[0].skuAttributesSnapshot).toEqual([
          { name: 'Color', value: 'Black' },
          { name: 'Size', value: 'Small' },
        ]);
        await expect(
          adminPage.getByTestId('tab-items').getByRole('tab', { name: orderNo, exact: true }),
        ).toBeVisible();
        const orderNumberField = adminPage.locator('input[name="orderNo"]');
        await expect(orderNumberField).toHaveValue(orderNo);
        await expect(orderNumberField).not.toBeEditable();
        await expect(adminPage.getByText('Money summary').first()).toBeVisible();
        await expect(adminPage.getByText('Payable total (USD)', { exact: true })).toBeVisible();
        await expect(adminPage.locator('input[name="payableTotalCents"]')).toHaveValue('45.99');
        await expect(adminPage.getByText('Discount (USD)', { exact: true })).toBeVisible();
        await expect(adminPage.locator('input[name="discountCents"]')).toHaveValue(/^0(?:\.00)?$/);
        await expect(adminPage.getByText('Delivery address').first()).toBeVisible();
        await expect(adminPage.getByText('Purchased lines').first()).toBeVisible();
        const deliveryAddress = adminPage.getByTestId('commerce-order-address-snapshot');
        await expect(deliveryAddress).toBeVisible();
        for (const text of [
          fixture.recipientName,
          fixture.addressLine1,
          fixture.addressLine2,
          `${fixture.city}, ${fixture.region} ${fixture.postalCode}`,
          fixture.countryCode,
          fixture.phone,
        ]) {
          await expect(deliveryAddress.getByText(text, { exact: true })).toBeVisible();
        }
        await expect(deliveryAddress).not.toContainText('[object Object]');
        await expect(adminPage.locator('input[name="addressSnapshot"]')).toHaveCount(0);
        await expect(
          adminPage.locator('input[name="couponSnapshot"]').locator('xpath=ancestor::fieldset[1]'),
        ).toHaveAccessibleName('Coupon snapshot');
        await expect(
          adminPage.getByRole('cell', { name: catalogue.title, exact: true }),
        ).toHaveCount(2);
        const purchasedRow = adminPage.getByRole('row').filter({
          has: adminPage.getByRole('cell', { name: catalogue.title, exact: true }),
        });
        const attributesCell = purchasedRow.getByRole('cell', { name: /Color: Black/ });
        await expect(attributesCell.getByText('Color: Black', { exact: true })).toBeVisible();
        await expect(attributesCell.getByText('Size: Small', { exact: true })).toBeVisible();
        await expect(attributesCell).not.toContainText('[object Object]');
        await expect(adminPage.getByRole('button', { name: 'Submit', exact: true })).toHaveCount(0);
        await adminPage.getByRole('button', { name: 'Back', exact: true }).click();
        await expect(orderRow).toBeVisible();
        const openShipmentButton = orderRow.getByRole('button', {
          name: 'Ship order',
          exact: true,
        });
        await expect(openShipmentButton).toHaveCount(1);
        await expect(orderRow.locator('input')).toHaveCount(0);
        await openShipmentButton.click();
        const shipmentDialog = adminPage.getByRole('dialog').filter({
          has: adminPage.getByRole('heading', { name: 'Ship order', exact: true }),
        });
        const shipmentConfirmation = adminPage.getByRole('dialog').filter({
          hasText: 'Ship this order with the entered shipment details?',
        });
        await expect(shipmentDialog).toBeVisible();
        const carrierField = shipmentDialog.locator('fieldset').filter({
          has: adminPage.locator('legend').filter({ hasText: /^Carrier$/ }),
        });
        const trackingNumberField = shipmentDialog.locator('fieldset').filter({
          has: adminPage.locator('legend').filter({ hasText: /^Tracking number$/ }),
        });
        const carrierInput = carrierField.getByRole('textbox');
        const trackingNumberInput = trackingNumberField.getByRole('textbox');
        await expect(shipmentDialog.getByRole('checkbox')).toHaveCount(0);
        const submitShipmentButton = shipmentDialog.getByRole('button', {
          name: 'Ship order',
          exact: true,
        });
        let shipmentRequestCount = 0;
        adminPage.on('request', request => {
          if (
            request.method() === 'POST' &&
            new URL(request.url()).pathname === `/api/commerce/trade/order/${checkout.orderId}/ship`
          ) {
            shipmentRequestCount++;
          }
        });
        await carrierInput.fill(shipmentCarrier);
        await trackingNumberInput.fill(shipmentTrackingNumber);
        await shipmentDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
        await expect(shipmentDialog).toHaveCount(0);
        await expect(orderRow).toContainText('Paid');
        await openShipmentButton.click();
        await expect(carrierInput).toHaveValue('');
        await expect(trackingNumberInput).toHaveValue('');
        await submitShipmentButton.click();
        await expect(carrierField.locator('.text-error')).toBeVisible();
        await expect(trackingNumberField.locator('.text-error')).toBeVisible();
        await expect(shipmentConfirmation).toHaveCount(0);
        await carrierInput.fill('   ');
        await trackingNumberInput.fill(shipmentTrackingNumber);
        await submitShipmentButton.click();
        await expect(carrierField.locator('.text-error')).toBeVisible();
        await expect(shipmentConfirmation).toHaveCount(0);
        await carrierInput.fill('x'.repeat(101));
        await submitShipmentButton.click();
        await expect(carrierField.locator('.text-error')).toBeVisible();
        await expect(shipmentConfirmation).toHaveCount(0);
        await carrierInput.fill(`  ${shipmentCarrier}  `);
        await trackingNumberInput.fill('x'.repeat(101));
        await submitShipmentButton.click();
        await expect(trackingNumberField.locator('.text-error')).toBeVisible();
        await expect(shipmentConfirmation).toHaveCount(0);
        await trackingNumberInput.fill(`  ${shipmentTrackingNumber}  `);
        await submitShipmentButton.click();
        await expect(shipmentConfirmation).toBeVisible();
        await expect(submitShipmentButton).toBeDisabled();
        expect(shipmentRequestCount).toBe(0);
        await shipmentConfirmation.getByRole('button', { name: 'No', exact: true }).click();
        await expect(shipmentConfirmation).toHaveCount(0);
        await expect(carrierInput).toHaveValue(`  ${shipmentCarrier}  `);
        await expect(trackingNumberInput).toHaveValue(`  ${shipmentTrackingNumber}  `);
        await expect(orderRow).toContainText('Paid');
        expect(shipmentRequestCount).toBe(0);
        await expect(submitShipmentButton).toBeEnabled();
        await trackingNumberInput.press('Enter');
        await expect(shipmentConfirmation).toBeVisible();
        const shipmentResponse = waitForApiResponse(
          adminPage,
          'POST',
          `/api/commerce/trade/order/${checkout.orderId}/ship`,
        );
        await shipmentConfirmation.getByRole('button', { name: 'Yes', exact: true }).click();
        const shipmentResult = await shipmentResponse;
        expect(shipmentResult.ok()).toBeTruthy();
        expect(shipmentResult.request().postDataJSON()).toEqual({
          carrier: `  ${shipmentCarrier}  `,
          trackingNumber: `  ${shipmentTrackingNumber}  `,
        });
        expect(shipmentRequestCount).toBe(1);
        await expect(shipmentDialog).toHaveCount(0);
        await expect(orderRow).toContainText('Shipped');
        expect(adminPageErrors).toEqual([]);
      } finally {
        await adminContext.close().catch(() => {});
      }

      const shippedDocumentResponse = await page.reload({ waitUntil: 'load' });
      expect(shippedDocumentResponse?.ok()).toBeTruthy();
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
      await expect(page.getByText('shipped · $45.99')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Shipment' })).toBeVisible();
      await expect(page.getByText(shipmentCarrier)).toBeVisible();
      await expect(page.getByText(shipmentTrackingNumber)).toBeVisible();

      const ordersPath = '/commerce/commerce/trade/orders';
      const ordersDocumentResponse = await page.goto(ordersPath, { waitUntil: 'load' });
      expect(ordersDocumentResponse?.ok()).toBeTruthy();
      await expect(page).toHaveURL(/\/commerce\/commerce\/trade\/orders(?:\/|$)/);
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
      await expect(page.getByRole('heading', { name: 'My orders' })).toBeVisible();
      const orderCard = page
        .locator('article')
        .filter({ has: page.getByRole('heading', { name: orderTitle }) });
      await expect(orderCard).toContainText('Shipped · $45.99');
      await expect(orderCard.getByRole('link', { name: orderTitle, exact: true })).toHaveAttribute(
        'href',
        orderPath,
      );

      await page.getByLabel('Language', { exact: true }).click();
      await page.getByRole('button', { name: 'Chinese', exact: true }).click();
      await expect(page.getByRole('heading', { name: '我的订单' })).toBeVisible();
      const chineseOrderTitle = `订单 #${orderNo}`;
      const chineseOrderCard = page
        .locator('article')
        .filter({ has: page.getByRole('heading', { name: chineseOrderTitle }) });
      await expect(chineseOrderCard).toContainText('已发货 · $45.99');
      const chineseOrdersResponse = await context.request.get(ordersPath);
      expect(chineseOrdersResponse.ok()).toBeTruthy();
      expect(chineseOrdersResponse.headers()['cache-control']).toBe('private, no-store');
      const chineseOrdersHtml = await chineseOrdersResponse.text();
      expect(chineseOrdersHtml).toContain(chineseOrderTitle);
      expect(chineseOrdersHtml).toContain('已发货 · $45.99');

      const historyLink = chineseOrderCard.getByRole('link', {
        name: chineseOrderTitle,
        exact: true,
      });
      await expect(historyLink).toHaveAttribute('href', orderPath);
      const historyDetailResponse = waitForApiResponse(
        page,
        'GET',
        `/api/commerce/trade/order/viewMine/${checkout.orderId}`,
      );
      await historyLink.click();
      await expect(page).toHaveURL(
        new RegExp(`/commerce/commerce/trade/order/${checkout.orderId}(?:/|$)`),
      );
      const historyDetail = await historyDetailResponse;
      expect(historyDetail.ok()).toBeTruthy();
      expect((await historyDetail.json()).data.orderNo).toBe(orderNo);
      await expect(page.getByRole('heading', { name: chineseOrderTitle })).toBeVisible();
      await expect(page.getByText('1 × $45.99 = $45.99')).toBeVisible();
      await expect(page.getByRole('alert')).toHaveCount(0);
      expect(pageErrors).toEqual([]);
    } finally {
      await context.close().catch(() => {});
    }
  },
);

test(
  'Payment callback: authenticated direct route reconciles after hydration',
  { tag: ['@web', '@flow', '@payment'] },
  async ({ browser, request }, testInfo) => {
    test.setTimeout(60_000);
    const { context, fixture, page, pageErrors } = await createAddressThroughCustomerPage(
      browser,
      request,
      testInfo,
    );
    try {
      const catalogue = await createOwnedCatalogue(browser, testInfo);
      await page.goto('/commerce', { waitUntil: 'load' });
      const productLink = page.getByRole('link', { name: catalogue.title, exact: true });
      await expect(productLink).toBeVisible();
      await productLink.click();
      await expect(page).toHaveURL(/\/commerce\/product\/\d+(?:\/|$)/);
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
      await expect(page.getByRole('heading', { name: catalogue.title })).toBeVisible();
      const addToCartButton = page.getByRole('button', { name: 'Add to cart', exact: true });
      await expect(
        addToCartButton.locator('..').getByText('Standard', { exact: true }),
      ).toBeVisible();
      await expect(addToCartButton).toBeEnabled();
      const addResponse = waitForApiResponse(page, 'POST', '/api/commerce/trade/cart/items');
      await addToCartButton.click();
      const added = await addResponse;
      expect(added.ok()).toBeTruthy();
      expect(added.request().postDataJSON()).toEqual({
        skuId: String(catalogue.skuId),
        quantity: 1,
      });
      await page.getByText('Cart', { exact: true }).click();
      await page.getByRole('link', { name: 'Checkout', exact: true }).click();
      const addressChoice = page.getByRole('radio', { name: new RegExp(fixture.recipientName) });
      await expect(addressChoice).toBeVisible();
      await addressChoice.check();
      await page.getByRole('radio', { name: 'No coupon', exact: true }).check();
      const checkoutResponse = waitForApiResponse(page, 'POST', '/api/commerce/trade/checkout');
      await page.getByRole('button', { name: 'Create order', exact: true }).click();
      const checkoutResponseValue = await checkoutResponse;
      expect(checkoutResponseValue.ok()).toBeTruthy();
      const checkout = (await checkoutResponseValue.json()).data;
      ownedFixture(testInfo).orderIds.push(checkout.orderId);
      expectTableIdentity(checkout.orderId);
      expectTableIdentity(checkout.paymentSessionId);
      const startResponse = waitForApiResponse(
        page,
        'POST',
        new RegExp(`/api/pay/payment-session/${checkout.paymentSessionId}/start$`),
      );
      await page.getByRole('button', { name: 'Start payment', exact: true }).click();
      expect((await startResponse).ok()).toBeTruthy();
      await expect(page.getByRole('heading', { name: 'Mock payment simulator' })).toBeVisible();
      const completeResponse = waitForApiResponse(
        page,
        'POST',
        new RegExp(`/api/pay/mock/payment-session/${checkout.paymentSessionId}/complete$`),
      );
      await page.getByRole('button', { name: 'Payment succeeded', exact: true }).click();
      expect((await completeResponse).ok()).toBeTruthy();
      expect(await dispatchOwnedOutcome(request, testInfo, checkout)).toMatchObject({
        orderState: 'paid',
        attemptState: 'succeeded',
        stock: 9,
      });
      await expect(page).toHaveURL(
        new RegExp(`/commerce/commerce/trade/order/${checkout.orderId}(?:/|$)`),
        {
          timeout: 40_000,
        },
      );

      const callbackPath = `/commerce/commerce/trade/payment/${checkout.paymentSessionId}/${checkout.orderId}?providerResult=return`;
      await page.evaluate(() => {
        localStorage.clear();
        sessionStorage.clear();
      });
      const callbackResponse = await context.request.get(callbackPath);
      expect(callbackResponse.ok()).toBeTruthy();
      const callbackHtml = (await callbackResponse.text()).toLowerCase();
      expect(callbackHtml).not.toContain('data-zova-hydrated');
      expect(callbackHtml).not.toContain('mock payment simulator');

      const reconcilePath = new RegExp(
        `/api/pay/payment-session/${checkout.paymentSessionId}/reconcile$`,
      );
      const paymentViewPath = new RegExp(`/api/pay/payment-session/${checkout.paymentSessionId}$`);
      const orderViewPath = new RegExp(`/api/commerce/trade/order/viewMine/${checkout.orderId}$`);
      let reconcileCount = 0;
      let paymentViewCount = 0;
      let orderViewCount = 0;
      page.on('request', request => {
        const url = new URL(request.url());
        if (request.method() !== 'GET') {
          if (request.method() === 'POST' && reconcilePath.test(url.pathname)) reconcileCount++;
          return;
        }
        if (paymentViewPath.test(url.pathname)) paymentViewCount++;
        if (orderViewPath.test(url.pathname)) orderViewCount++;
      });
      const reconcileResponse = waitForApiResponse(page, 'POST', reconcilePath);
      const documentResponse = await page.goto(callbackPath, { waitUntil: 'load' });
      expect(documentResponse?.ok()).toBeTruthy();
      expect((await reconcileResponse).ok()).toBeTruthy();
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
      await expect(page).toHaveURL(
        new RegExp(`/commerce/commerce/trade/order/${checkout.orderId}(?:/|$)`),
      );
      expect(reconcileCount).toBe(1);
      expect(paymentViewCount).toBeLessThanOrEqual(10);
      expect(orderViewCount).toBeLessThanOrEqual(5);
      await expect(page.getByText('paid · $45.99')).toBeVisible();
      await expect(page.getByRole('alert')).toHaveCount(0);
      expect(pageErrors).toEqual([]);
    } finally {
      await context.close().catch(() => {});
    }
  },
);

test(
  'PayPal browser cancel: customer can continue payment or open an awaiting order',
  { tag: ['@web', '@flow', '@payment'] },
  async ({ browser, request }, testInfo) => {
    test.setTimeout(60_000);
    const { context, fixture, page, pageErrors } = await createAddressThroughCustomerPage(
      browser,
      request,
      testInfo,
    );
    try {
      const catalogue = await createOwnedCatalogue(browser, testInfo);
      await page.goto('/commerce', { waitUntil: 'load' });
      const productLink = page.getByRole('link', { name: catalogue.title, exact: true });
      await expect(productLink).toBeVisible();
      await productLink.click();
      await expect(page).toHaveURL(/\/commerce\/product\/\d+(?:\/|$)/);
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
      await expect(page.getByRole('heading', { name: catalogue.title })).toBeVisible();
      const addToCartButton = page.getByRole('button', { name: 'Add to cart', exact: true });
      await expect(
        addToCartButton.locator('..').getByText('Standard', { exact: true }),
      ).toBeVisible();
      await expect(addToCartButton).toBeEnabled();
      const addResponse = waitForApiResponse(page, 'POST', '/api/commerce/trade/cart/items');
      await addToCartButton.click();
      const added = await addResponse;
      expect(added.ok()).toBeTruthy();
      expect(added.request().postDataJSON()).toEqual({
        skuId: String(catalogue.skuId),
        quantity: 1,
      });
      await page.getByText('Cart', { exact: true }).click();
      await page.getByRole('link', { name: 'Checkout', exact: true }).click();
      const addressChoice = page.getByRole('radio', { name: new RegExp(fixture.recipientName) });
      await expect(addressChoice).toBeVisible();
      await addressChoice.check();
      await page.getByRole('radio', { name: 'No coupon', exact: true }).check();
      const checkoutResponse = waitForApiResponse(page, 'POST', '/api/commerce/trade/checkout');
      await page.getByRole('button', { name: 'Create order', exact: true }).click();
      const checkoutResponseValue = await checkoutResponse;
      expect(checkoutResponseValue.ok()).toBeTruthy();
      const checkout = (await checkoutResponseValue.json()).data;
      ownedFixture(testInfo).orderIds.push(checkout.orderId);
      expectTableIdentity(checkout.orderId);
      expectTableIdentity(checkout.paymentSessionId);
      expect(checkout.state).toBe('awaiting_payment');

      const callbackPath = `/commerce/commerce/trade/payment/${checkout.paymentSessionId}/${checkout.orderId}?providerResult=cancel`;
      const paymentSessionPath = new RegExp(
        `/api/pay/payment-session/${checkout.paymentSessionId}$`,
      );
      const reconcilePath = new RegExp(
        `/api/pay/payment-session/${checkout.paymentSessionId}/reconcile$`,
      );
      const requiresActionSession = {
        id: checkout.paymentSessionId,
        state: 'requires_action',
        providerName: 'pay-paypal:paypal',
        nextAction: { kind: 'redirect', url: 'https://example.test/paypal-approval' },
        amountMinor: 4599,
        currency: 'USD',
      };
      const callbackResponse = await context.request.get(callbackPath);
      expect(callbackResponse.ok()).toBeTruthy();
      const callbackHtml = await callbackResponse.text();
      expect(callbackHtml).toContain('Start payment');
      expect(callbackHtml).not.toContain(
        'You returned from the payment provider without completing payment.',
      );

      let reconcileCount = 0;
      let reconcileSeen = false;
      let resolvePaymentSessionRefresh: () => void;
      const paymentSessionRefresh = new Promise<void>(resolve => {
        resolvePaymentSessionRefresh = resolve;
      });
      await page.route(
        url => paymentSessionPath.test(url.pathname) || reconcilePath.test(url.pathname),
        async route => {
          const request = route.request();
          const pathname = new URL(request.url()).pathname;
          if (request.method() === 'POST' && reconcilePath.test(pathname)) {
            reconcileCount++;
            reconcileSeen = true;
          } else if (
            reconcileSeen &&
            request.method() === 'GET' &&
            paymentSessionPath.test(pathname)
          ) {
            resolvePaymentSessionRefresh();
          }
          await route.fulfill({
            contentType: 'application/json',
            body: JSON.stringify({
              code: 0,
              message: '',
              data: requiresActionSession,
            }),
          });
        },
      );

      const reconcileResponse = waitForApiResponse(page, 'POST', reconcilePath);
      await page.goto(callbackPath, { waitUntil: 'load' });
      expect((await reconcileResponse).ok()).toBeTruthy();
      await paymentSessionRefresh;
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
      await expect(
        page.getByText(
          'You returned from the payment provider without completing payment. Your payment status has been refreshed. You can continue to payment or open your order.',
        ),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Start payment', exact: true })).toHaveCount(0);
      await expect(
        page.getByRole('button', { name: 'Continue to payment', exact: true }),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Open order', exact: true })).toBeVisible();
      await expect(
        page.getByText('Waiting for verified provider confirmation and order settlement…'),
      ).toHaveCount(0);
      await expect(page.getByRole('alert')).toHaveCount(0);
      expect(reconcileCount).toBe(1);

      await page.getByRole('button', { name: 'Open order', exact: true }).click();
      await expect(page).toHaveURL(
        new RegExp(`/commerce/commerce/trade/order/${checkout.orderId}(?:/|$)`),
      );
      expect(pageErrors).toEqual([]);
    } finally {
      await context.close().catch(() => {});
    }
  },
);

test(
  'Payment cancellation: customer observes the cancelled order after verified provider confirmation',
  { tag: ['@web', '@flow', '@payment'] },
  async ({ browser, request }, testInfo) => {
    test.setTimeout(60_000);
    const { context, fixture, page, pageErrors } = await createAddressThroughCustomerPage(
      browser,
      request,
      testInfo,
    );
    try {
      const catalogue = await createOwnedCatalogue(browser, testInfo);
      await page.goto('/commerce', { waitUntil: 'load' });
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
      const productLink = page.getByRole('link', { name: catalogue.title, exact: true });
      await expect(productLink).toBeVisible();
      await productLink.click();
      await expect(page).toHaveURL(/\/commerce\/product\/\d+(?:\/|$)/);
      await expect(page.getByRole('heading', { name: catalogue.title })).toBeVisible();
      const addResponse = waitForApiResponse(page, 'POST', '/api/commerce/trade/cart/items');
      await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
      expect((await addResponse).ok()).toBeTruthy();
      await page.getByText('Cart', { exact: true }).click();
      await expect(page).toHaveURL(/\/commerce\/commerce\/trade\/cart(?:\/|$)/);
      await page.getByRole('link', { name: 'Checkout', exact: true }).click();
      await expect(page).toHaveURL(/\/commerce\/commerce\/trade\/checkout(?:\/|$)/);
      const addressChoice = page.getByRole('radio', { name: new RegExp(fixture.recipientName) });
      await expect(addressChoice).toBeVisible();
      await addressChoice.check();
      await page.getByRole('radio', { name: 'No coupon', exact: true }).check();
      const checkoutResponse = waitForApiResponse(page, 'POST', '/api/commerce/trade/checkout');
      await page.getByRole('button', { name: 'Create order', exact: true }).click();
      const checkoutResponseValue = await checkoutResponse;
      expect(checkoutResponseValue.ok()).toBeTruthy();
      const checkout = (await checkoutResponseValue.json()).data;
      ownedFixture(testInfo).orderIds.push(checkout.orderId);
      expectTableIdentity(checkout.orderId);
      expectTableIdentity(checkout.paymentSessionId);
      const startResponse = waitForApiResponse(
        page,
        'POST',
        new RegExp(`/api/pay/payment-session/${checkout.paymentSessionId}/start$`),
      );
      await page.getByRole('button', { name: 'Start payment', exact: true }).click();
      expect((await startResponse).ok()).toBeTruthy();
      await expect(page.getByText('Payment is being prepared.')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Mock payment simulator' })).toBeVisible();
      const cancelResponse = waitForApiResponse(
        page,
        'POST',
        new RegExp(`/api/pay/mock/payment-session/${checkout.paymentSessionId}/complete$`),
      );
      await page.getByRole('button', { name: 'Cancel payment', exact: true }).click();
      expect((await cancelResponse).ok()).toBeTruthy();
      expect(await dispatchOwnedOutcome(request, testInfo, checkout)).toMatchObject({
        orderState: 'cancelled',
        attemptState: 'cancelled',
        stock: 10,
      });
      await expect(page).toHaveURL(
        new RegExp(`/commerce/commerce/trade/order/${checkout.orderId}(?:/|$)`),
        {
          timeout: 40_000,
        },
      );
      await expect(page.getByText('cancelled · $45.99')).toBeVisible();
      await expect(page.getByRole('alert')).toHaveCount(0);
      expect(pageErrors).toEqual([]);
    } finally {
      await context.close().catch(() => {});
    }
  },
);

function wholeOrderRefundScenario(fulfilment: 'unshipped' | 'shipped') {
  return async (
    { browser, request }: { browser: Browser; request: APIRequestContext },
    testInfo: TestInfo,
  ) => {
    test.setTimeout(120_000);
    const { context, fixture, page, pageErrors } = await createAddressThroughCustomerPage(
      browser,
      request,
      testInfo,
    );
    try {
      const catalogue = await createOwnedCatalogue(browser, testInfo);
      await page.goto('/commerce', { waitUntil: 'load' });
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
      await expect(page.getByRole('heading', { name: 'Commerce catalogue' })).toBeVisible();
      const productLink = page.getByRole('link', { name: catalogue.title, exact: true });
      await expect(productLink).toBeVisible();
      await productLink.click();
      await expect(page).toHaveURL(/\/commerce\/product\/\d+(?:\/|$)/);
      await expect(page.getByRole('heading', { name: catalogue.title })).toBeVisible();
      await expect(
        page
          .getByRole('button', { name: 'Add to cart', exact: true })
          .locator('..')
          .getByText('Standard', { exact: true }),
      ).toBeVisible();
      await expect(page.getByText('$45.99')).toBeVisible();
      const addResponse = waitForApiResponse(page, 'POST', '/api/commerce/trade/cart/items');
      await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
      expect((await addResponse).ok()).toBeTruthy();
      await page.getByText('Cart', { exact: true }).click();
      await expect(page).toHaveURL(/\/commerce\/commerce\/trade\/cart(?:\/|$)/);
      await page.getByRole('link', { name: 'Checkout', exact: true }).click();
      await expect(page).toHaveURL(/\/commerce\/commerce\/trade\/checkout(?:\/|$)/);
      const addressChoice = page.getByRole('radio', { name: new RegExp(fixture.recipientName) });
      await addressChoice.check();
      await page.getByRole('radio', { name: 'No coupon', exact: true }).check();
      const checkoutResponse = waitForApiResponse(page, 'POST', '/api/commerce/trade/checkout');
      await page.getByRole('button', { name: 'Create order', exact: true }).click();
      const checkoutResponseValue = await checkoutResponse;
      expect(checkoutResponseValue.ok()).toBeTruthy();
      const checkout = (await checkoutResponseValue.json()).data;
      ownedFixture(testInfo).orderIds.push(checkout.orderId);
      expectTableIdentity(checkout.orderId);
      expectTableIdentity(checkout.paymentAttemptId);
      expectTableIdentity(checkout.paymentSessionId);
      await expect(page.getByRole('heading', { name: 'Payment', exact: true })).toBeVisible();
      const startResponse = waitForApiResponse(
        page,
        'POST',
        new RegExp(`/api/pay/payment-session/${checkout.paymentSessionId}/start$`),
      );
      await page.getByRole('button', { name: 'Start payment', exact: true }).click();
      expect((await startResponse).ok()).toBeTruthy();
      await expect(page.getByText('Payment is being prepared.')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Mock payment simulator' })).toBeVisible();
      const completeResponse = waitForApiResponse(
        page,
        'POST',
        new RegExp(`/api/pay/mock/payment-session/${checkout.paymentSessionId}/complete$`),
      );
      await page.getByRole('button', { name: 'Payment succeeded', exact: true }).click();
      expect((await completeResponse).ok()).toBeTruthy();
      const paidOutcome = await dispatchOwnedOutcome(request, testInfo, checkout);
      expect(paidOutcome).toMatchObject({
        orderState: 'paid',
        attemptState: 'succeeded',
        stock: catalogue.initialStock - 1,
      });
      await expect(page.getByText('paid · $45.99')).toBeVisible({ timeout: 40_000 });

      const orderNo = await getCustomerOrderNumber(request, testInfo, checkout.orderId);
      const shipment =
        fulfilment === 'shipped'
          ? { carrier: 'Cabloy Express', trackingNumber: `E2E-${checkout.orderId}` }
          : undefined;
      const shipmentHeading = page.getByRole('heading', { name: 'Shipment', exact: true });
      const shipmentCard = page.locator('article').filter({ has: shipmentHeading });
      const expectShipment = async () => {
        if (!shipment) {
          await expect(shipmentHeading).toHaveCount(0);
          return;
        }
        await expect(shipmentHeading).toBeVisible();
        await expect(shipmentCard.getByText(shipment.carrier, { exact: true })).toBeVisible();
        await expect(
          shipmentCard.getByText(shipment.trackingNumber, { exact: true }),
        ).toBeVisible();
      };
      const submitRefundRequest = async () => {
        await expectShipment();
        const refundButton = page.getByRole('button', { name: 'Request refund', exact: true });
        const refundDialog = page.getByRole('dialog').filter({
          has: page.getByRole('heading', { name: 'Request refund', exact: true }),
        });
        const refundReason = refundDialog
          .locator('fieldset')
          .filter({ has: page.locator('legend').filter({ hasText: /^Reason for refund$/ }) })
          .locator('textarea[name="reason"]');
        const submitButton = refundDialog.getByRole('button', { name: 'Submit refund request' });
        const confirmation = page.getByRole('dialog').filter({
          has: page.getByRole('heading', { name: 'Submit refund request', exact: true }),
        });
        const confirmButton = confirmation.getByRole('button', { name: 'Yes', exact: true });
        const reason = 'E2E refund request';
        const draftReason = `  ${reason}  `;
        const refundPath = `/api/commerce/trade/order/${checkout.orderId}/requestRefund`;
        const matchesRefundPath = (url: URL) => url.pathname === refundPath;
        const isRefundPost = (request: Request) =>
          request.method() === 'POST' &&
          matchesRefundPath(new URL(request.url())) &&
          !request.headers()['x-vona-openapi-schema'];
        const refundPosts: Request[] = [];
        const observeRefund = (request: Request) => {
          if (isRefundPost(request)) refundPosts.push(request);
        };
        page.on('request', observeRefund);
        try {
          await refundButton.click();
          await expect(refundReason).toBeFocused();
          await expect(refundReason).toHaveAttribute('rows', '3');
          await expect(refundDialog.getByRole('textbox')).toHaveCount(1);
          await expect(refundDialog.locator('[name="idempotencyKey"]')).toHaveCount(0);
          await expect(submitButton).toBeDisabled();
          await refundReason.fill('   ');
          await expect(submitButton).toBeDisabled();
          await refundReason.fill(draftReason);
          await refundDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
          await expect(refundDialog).toHaveCount(0);
          await expect(refundButton).toBeFocused();
          expect(refundPosts).toHaveLength(0);

          await refundButton.click();
          await expect(refundReason).toHaveValue('');
          await refundReason.fill(draftReason);
          await submitButton.click();
          await expect(confirmation).toBeVisible();
          await expect(confirmation).toContainText(
            'Submit this whole-order refund request for review?',
          );
          await expect(confirmation.locator('input, textarea, select')).toHaveCount(0);
          await expect(refundDialog.locator('textarea')).toHaveValue(draftReason);
          expect(refundPosts).toHaveLength(0);
          await confirmation.getByRole('button', { name: 'No', exact: true }).click();
          await expect(refundReason).toHaveValue(draftReason);
          await expect(refundReason).toBeFocused();
          await expect(confirmation).toHaveCount(0);
          expect(refundPosts).toHaveLength(0);
          await submitButton.click();

          if (!shipment) {
            const message = 'Refund submission temporarily unavailable';
            const failRefund = async (route: Route) => {
              if (!isRefundPost(route.request())) return await route.fallback();
              await route.fulfill({ status: 500, json: { code: 500, message } });
            };
            await page.route(matchesRefundPath, failRefund);
            try {
              const failedResponse = waitForApiResponse(page, 'POST', refundPath);
              await confirmButton.click();
              expect((await failedResponse).status()).toBe(500);
              const errorDialog = page.getByRole('dialog').filter({ hasText: message });
              await errorDialog.getByRole('button', { name: 'Close', exact: true }).click();
              await expect(confirmation).toHaveCount(0);
              await expect(refundReason).toHaveValue(draftReason);
              await expect(submitButton).toBeEnabled();
              await submitButton.click();
              expect(refundPosts).toHaveLength(1);
            } finally {
              await page.unroute(matchesRefundPath, failRefund);
            }
          }

          const requestResponse = waitForApiResponse(page, 'POST', refundPath);
          await confirmButton.click();
          const response = await requestResponse;
          expect(response.ok()).toBeTruthy();
          const body = response.request().postDataJSON();
          expect(body).toEqual({ reason, idempotencyKey: expect.any(String) });
          await expect(refundDialog).toHaveCount(0);
          await expect(page.getByText('Refund requested · $45.99')).toBeVisible();
          await expect(refundButton).toHaveCount(0);
          expect(refundPosts).toHaveLength(shipment ? 1 : 2);
          if (!shipment) expect(refundPosts[0]!.postDataJSON()).toEqual(body);
          await expectShipment();
        } finally {
          page.off('request', observeRefund);
        }
      };
      if (!shipment) await submitRefundRequest();

      const adminContext = await browser.newContext();
      const adminPage = await adminContext.newPage();
      const adminPageErrors = collectPageErrors(adminPage);
      const adminConsoleErrors = collectConsoleErrors(adminPage);
      try {
        await adminPage.setViewportSize({ width: 1440, height: 900 });
        await login(adminPage, '/commerce-admin/', 'admin', '123456', 'commerceAdmin');
        await adminPage.goto('/commerce-admin/rest/resource/commerce-trade%3Aorder', {
          waitUntil: 'load',
        });
        await expect(adminPage.locator('html')).toHaveAttribute(
          'data-zova-hydrated',
          'commerceAdmin',
        );
        const orderRow = await getAdminOrderRow(adminPage, orderNo);
        await expect(orderRow).toBeVisible();
        if (shipment) {
          await orderRow.getByRole('button', { name: 'Ship order', exact: true }).click();
          const shipmentDialog = adminPage.getByRole('dialog').filter({
            has: adminPage.getByRole('heading', { name: 'Ship order', exact: true }),
          });
          await shipmentDialog
            .locator('fieldset')
            .filter({ has: adminPage.locator('legend').filter({ hasText: /^Carrier$/ }) })
            .getByRole('textbox')
            .fill(shipment.carrier);
          await shipmentDialog
            .locator('fieldset')
            .filter({ has: adminPage.locator('legend').filter({ hasText: /^Tracking number$/ }) })
            .getByRole('textbox')
            .fill(shipment.trackingNumber);
          await shipmentDialog.getByRole('button', { name: 'Ship order', exact: true }).click();
          const shipmentResponse = waitForApiResponse(
            adminPage,
            'POST',
            `/api/commerce/trade/order/${checkout.orderId}/ship`,
          );
          await adminPage
            .getByRole('dialog')
            .filter({ hasText: 'Ship this order with the entered shipment details?' })
            .getByRole('button', { name: 'Yes', exact: true })
            .click();
          expect((await shipmentResponse).ok()).toBeTruthy();
          await expect(shipmentDialog).toHaveCount(0);
          await expect(orderRow).toContainText('Shipped');

          const shippedDocument = await page.reload({ waitUntil: 'load' });
          expect(shippedDocument?.ok()).toBeTruthy();
          await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
          await expect(page.getByText('shipped · $45.99')).toBeVisible();
          await submitRefundRequest();
          await adminPage.reload({ waitUntil: 'load' });
          await expect(adminPage.locator('html')).toHaveAttribute(
            'data-zova-hydrated',
            'commerceAdmin',
          );
        }
        await expect(
          orderRow.getByRole('button', { name: 'Review refund', exact: true }),
        ).toBeVisible();
        await expect(
          orderRow.getByRole('button', { name: 'Approve refund', exact: true }),
        ).toHaveCount(0);
        await expect(
          orderRow.getByRole('button', { name: 'Reject refund', exact: true }),
        ).toHaveCount(0);
        const reviewButton = orderRow.getByRole('button', { name: 'Review refund', exact: true });
        const reviewDialog = adminPage.getByRole('dialog').filter({
          has: adminPage.getByRole('heading', { name: 'Refund decision', exact: true }),
        });
        const reviewReason = reviewDialog
          .locator('fieldset')
          .filter({ has: adminPage.locator('legend').filter({ hasText: /^Decision reason$/ }) })
          .locator('textarea[name="reason"]');
        const approveButton = reviewDialog.getByRole('button', {
          name: 'Approve refund',
          exact: true,
        });
        const rejectButton = reviewDialog.getByRole('button', {
          name: 'Reject refund',
          exact: true,
        });
        const approvalDialog = adminPage.getByRole('dialog').filter({
          hasText: 'Approve this whole-order refund request? This does not execute the refund.',
        });
        const rejectionDialog = adminPage.getByRole('dialog').filter({
          hasText:
            'Reject this whole-order refund request? The customer will see the reason. Do not include internal notes.',
        });
        const reviewPath = `/api/commerce/trade/order/${checkout.orderId}`;
        const approvePath = `${reviewPath}/approveRefund`;
        const rejectPath = `${reviewPath}/rejectRefund`;
        const reviewPosts: string[] = [];
        const observeReview = (request: Request) => {
          const path = new URL(request.url()).pathname;
          if (
            request.method() === 'POST' &&
            (path === approvePath || path === rejectPath) &&
            !request.headers()['x-vona-openapi-schema']
          ) {
            reviewPosts.push(path);
          }
        };
        adminPage.on('request', observeReview);
        try {
          const schemaResponse = adminPage.waitForResponse(
            response =>
              new URL(response.url()).pathname.endsWith('/approveRefund') &&
              !!response.request().headers()['x-vona-openapi-schema'],
          );
          await reviewButton.click();
          const schema = await schemaResponse;
          expect(schema.ok()).toBeTruthy();
          const { components } = (await schema.json()).data.doc;
          expect(components.schemas['commerce-trade.dto.refundReview']).toMatchObject({
            required: expect.arrayContaining(['reason', 'idempotencyKey']),
            properties: {
              reason: {
                title: 'Decision reason',
                minLength: 1,
                maxLength: 255,
                rest: { form: { render: 'basic-text:formFieldTextarea', options: { rows: 3 } } },
              },
              idempotencyKey: { minLength: 1, maxLength: 100 },
            },
          });
          await expect(reviewReason).toBeVisible();
          await expect(reviewDialog.getByRole('checkbox')).toHaveCount(0);
          await expect(reviewDialog.locator('[name="idempotencyKey"]')).toHaveCount(0);
          await expect(approveButton).toBeDisabled();
          await expect(rejectButton).toBeDisabled();
          await reviewReason.fill('   ');
          await expect(approveButton).toBeDisabled();
          await expect(rejectButton).toBeDisabled();

          const draftReason = '  E2E review reason  ';
          await reviewReason.fill(draftReason);
          for (const [button, confirmation] of [
            [approveButton, approvalDialog],
            [rejectButton, rejectionDialog],
          ] as const) {
            await button.click();
            await expect(confirmation).toBeVisible();
            await expect(confirmation.getByRole('textbox')).toHaveCount(0);
            expect(reviewPosts).toEqual([]);
            await confirmation.getByRole('button', { name: 'No', exact: true }).click();
            await expect(confirmation).toHaveCount(0);
            await expect(reviewReason).toHaveValue(draftReason);
            expect(reviewPosts).toEqual([]);
          }

          if (shipment) {
            await rejectButton.click();
            await expect(rejectionDialog).toBeVisible();
            expect(reviewPosts).toEqual([]);
            const rejectResponse = waitForApiResponse(adminPage, 'POST', rejectPath);
            await rejectionDialog.getByRole('button', { name: 'Yes', exact: true }).click();
            const response = await rejectResponse;
            expect(response.ok()).toBeTruthy();
            expect(response.request().postDataJSON()).toEqual({
              reason: draftReason.trim(),
              idempotencyKey: expect.any(String),
            });
            await expect(rejectionDialog).toHaveCount(0);
            await expect(reviewDialog).toHaveCount(0);
            await expect(orderRow).toContainText('Shipped');
            expect(reviewPosts).toEqual([rejectPath]);

            const orderDocument = await page.reload({ waitUntil: 'load' });
            expect(orderDocument?.ok()).toBeTruthy();
            expect(orderDocument!.headers()['cache-control']).toBe('private, no-store');
            const orderHtml = await orderDocument!.text();
            const rejectionReasonText = `Rejection reason: ${draftReason.trim()}`;
            expect(orderHtml).toMatch(/<h2[^>]*>Refund rejected<\/h2>/);
            expect(orderHtml).toContain(rejectionReasonText);

            await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerce');
            const rejectionHeading = page.getByRole('heading', {
              name: 'Refund rejected',
              exact: true,
            });
            const rejectionReason = page.getByText(rejectionReasonText, { exact: true });
            await expect(rejectionHeading).toBeVisible();
            await expect(rejectionReason).toBeVisible();
            await expect(page.getByText('Shipped · $45.99', { exact: true })).toBeVisible();
            await submitRefundRequest();
            await expect(rejectionHeading).toHaveCount(0);
            await expect(rejectionReason).toHaveCount(0);
            await adminPage.reload({ waitUntil: 'load' });
            await expect(adminPage.locator('html')).toHaveAttribute(
              'data-zova-hydrated',
              'commerceAdmin',
            );
            await reviewButton.click();
            await reviewReason.fill(draftReason);
          }

          await approveButton.click();
          await expect(approvalDialog).toBeVisible();
          expect(reviewPosts).toEqual(shipment ? [rejectPath] : []);
          const approveResponse = waitForApiResponse(adminPage, 'POST', approvePath);
          await approvalDialog.getByRole('button', { name: 'Yes', exact: true }).click();
          const response = await approveResponse;
          expect(response.ok()).toBeTruthy();
          expect(response.request().postDataJSON()).toEqual({
            reason: draftReason.trim(),
            idempotencyKey: expect.any(String),
          });
          await expect(approvalDialog).toHaveCount(0);
          await expect(reviewDialog).toHaveCount(0);
          expect(reviewPosts).toEqual(shipment ? [rejectPath, approvePath] : [approvePath]);
        } finally {
          adminPage.off('request', observeReview);
        }
        await expect(orderRow).toContainText('Refund approved');
        await expect(
          orderRow.getByRole('button', { name: 'Execute refund', exact: true }),
        ).toHaveCount(1);
        await expect(
          orderRow.getByRole('button', { name: 'Inspect refund recovery', exact: true }),
        ).toHaveCount(0);
        await expect(orderRow.getByRole('checkbox')).toHaveCount(0);
        await orderRow.getByRole('button', { name: 'Execute refund', exact: true }).click();
        const refundExecutionTitle = adminPage.getByRole('heading', { name: 'Refund execution' });
        await expect(refundExecutionTitle).toBeVisible();
        const refundExecutionDialog = adminPage
          .locator('div.card')
          .filter({ has: refundExecutionTitle });
        const executionButton = refundExecutionDialog.getByRole('button', {
          name: 'Execute refund',
          exact: true,
        });
        await expect(executionButton).toBeDisabled();
        if (!shipment) {
          const unavailableRecoveryResponse = waitForApiResponse(
            adminPage,
            'GET',
            `/api/commerce/trade/order/${checkout.orderId}/refundRecovery`,
          );
          await refundExecutionDialog
            .getByRole('button', { name: 'Inspect refund recovery', exact: true })
            .click();
          expect((await unavailableRecoveryResponse).status()).toBe(404);
          await expect(
            refundExecutionDialog.getByText(
              'Refund recovery is not available yet. Execute the refund first to create a provider refund submission.',
            ),
          ).toBeVisible();
          await expect(refundExecutionDialog.getByText(/Provider operation:/)).toHaveCount(0);
          await expect(refundExecutionDialog.getByPlaceholder('Recovery reason')).toHaveCount(0);
          await expect(
            refundExecutionDialog.getByRole('button', {
              name: 'Reconcile provider refund',
              exact: true,
            }),
          ).toHaveCount(0);
          await expect(
            refundExecutionDialog.getByRole('button', { name: 'Retry refund', exact: true }),
          ).toHaveCount(0);
          expect(
            adminConsoleErrors.filter(error =>
              /refund recovery is not available|AxiosError/i.test(error),
            ),
          ).toEqual([]);
        }
        await refundExecutionDialog.locator('input[name="executionConfirmed"]').check();
        const executeResponse = waitForApiResponse(
          adminPage,
          'POST',
          `/api/commerce/trade/order/${checkout.orderId}/executeRefund`,
        );
        await executionButton.click();
        const executeResponseValue = await executeResponse;
        expect(executeResponseValue.ok()).toBeTruthy();
        const executeResult = (await executeResponseValue.json()).data;
        expectTableIdentity(executeResult.refundAttemptId);
        expectTableIdentity(executeResult.refundOperationId);
        expect([
          executeResult.orderState,
          executeResult.refundState,
          executeResult.refundAttemptState,
        ]).toEqual(['refund_approved', 'approved', 'created']);
        await expect(refundExecutionTitle).toHaveCount(0);
        if (!shipment) {
          await orderRow.getByRole('button', { name: 'Execute refund', exact: true }).click();
          await expect(refundExecutionTitle).toBeVisible();
          const recoveryResponse = waitForApiResponse(
            adminPage,
            'GET',
            `/api/commerce/trade/order/${checkout.orderId}/refundRecovery`,
          );
          await adminPage
            .getByRole('button', { name: 'Inspect refund recovery', exact: true })
            .click();
          expect((await recoveryResponse).ok()).toBeTruthy();
          await expect(adminPage.getByText(/Provider operation:/)).toBeVisible();
          await expect(
            adminPage.getByText(
              'A provider refund identifier is available. Wait for the verified provider webhook; do not resubmit or reconcile by querying.',
            ),
          ).toBeVisible();
          await expect(
            refundExecutionDialog.getByRole('button', {
              name: 'Reconcile provider refund',
              exact: true,
            }),
          ).toHaveCount(0);
        }
        // The Admin mock button is intentionally hidden in the production-built SSR UI.
        // Use the existing dev/test Admin API to submit its signed mock webhook, then
        // dispatch the linked event under the customer's separate identity.
        const adminToken = ownedFixture(testInfo).adminToken;
        if (!adminToken) throw new Error('Commerce Admin fixture token unavailable');
        const completeRefund = await adminContext.request.post(
          `/api/pay/mock/payment-session/refund-operation/${executeResult.refundOperationId}/complete`,
          { headers: { Authorization: `Bearer ${adminToken}` }, data: { outcome: 'succeeded' } },
        );
        expect(completeRefund.ok()).toBeTruthy();
        expect(
          await dispatchOwnedOutcome(request, testInfo, checkout, executeResult.refundAttemptId),
        ).toMatchObject({
          orderState: 'refunded',
          refundState: 'refunded',
          stock: shipment ? paidOutcome.stock : catalogue.initialStock,
        });
        await expect
          .poll(
            async () => {
              await adminPage.reload({ waitUntil: 'load' });
              const currentOrderRow = await getAdminOrderRow(adminPage, orderNo);
              return (await currentOrderRow.textContent()) ?? '';
            },
            { timeout: 40_000 },
          )
          .toContain('Refunded');
        await expect(await getAdminOrderRow(adminPage, orderNo)).toContainText('Refunded');
        expect(adminPageErrors).toEqual([]);
      } finally {
        await adminContext.close().catch(() => {});
      }

      // The session SSR reload serializes the refreshed order detail, so no browser API request is
      // required before the page renders the refunded state.
      await page.reload({ waitUntil: 'load' });
      await expect(page.getByText('refunded · $45.99')).toBeVisible();
      await expect(page.getByText('1 × $45.99 = $45.99')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Request refund', exact: true })).toHaveCount(
        0,
      );
      await expectShipment();
      await expect(page.getByRole('alert')).toHaveCount(0);
      expect(pageErrors).toEqual([]);
    } finally {
      await context.close().catch(() => {});
    }
  };
}

test(
  'Phase 60: customer requests and operator executes a whole-order refund',
  { tag: ['@web', '@admin', '@flow', '@payment', '@refund'] },
  wholeOrderRefundScenario('unshipped'),
);

test(
  'Phase 60: whole-order refund after shipment keeps tracking and consumed stock',
  { tag: ['@web', '@admin', '@flow', '@payment', '@refund', '@shipment'] },
  wholeOrderRefundScenario('shipped'),
);

test(
  'ATP-SPC-05: systemAdmin inspects readonly Address Resource without mutation controls',
  { tag: ['@admin', '@flow', '@address'] },
  async ({ browser, request }, testInfo) => {
    test.setTimeout(60_000);
    const customer = await createAddressThroughCustomerPage(browser, request, testInfo);
    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    const adminPageErrors = collectPageErrors(adminPage);
    const addressMutationMethods: string[] = [];
    adminPage.on('request', request => {
      const url = new URL(request.url());
      if (
        url.pathname.startsWith(addressActionPath) &&
        ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method())
      ) {
        addressMutationMethods.push(request.method());
      }
    });

    try {
      await adminPage.setViewportSize({ width: 1440, height: 900 });
      await login(adminPage, '/commerce-admin/', 'admin', '123456', 'commerceAdmin');
      await adminPage.goto('/commerce-admin/rest/resource/commerce-member%3Aaddress', {
        waitUntil: 'load',
      });
      await expect(adminPage).toHaveURL(addressResourceUrl);
      const fixtureRow = adminPage.getByRole('row', { name: customer.fixture.recipientName });
      await expect(fixtureRow).toBeVisible();
      await expect(fixtureRow).toContainText(customer.fixture.recipientName);
      await expect(fixtureRow).toContainText(customer.fixture.phone);
      await expect(fixtureRow).toContainText(customer.fixture.countryCode);
      await expect(fixtureRow).toContainText(customer.fixture.city);
      await expect(fixtureRow).not.toContainText(customer.fixture.region);
      await expect(fixtureRow).not.toContainText(customer.fixture.postalCode);
      await expect(fixtureRow).not.toContainText(customer.fixture.addressLine1);
      await expect(fixtureRow).not.toContainText(customer.fixture.addressLine2);
      await expect(adminPage.getByRole('button', { name: 'Create', exact: true })).toHaveCount(0);
      await expect(
        adminPage.locator('a[href*="/rest/resource/"]').filter({ hasText: 'Create' }),
      ).toHaveCount(0);

      const addressId = await fixtureRow.getByRole('cell').first().textContent();
      expect(addressId).toMatch(/^\d+$/);
      await expect(fixtureRow.getByRole('link', { name: addressId! })).toHaveCount(1);
      await adminPage.goto(`/commerce-admin/rest/resource/commerce-member%3Aaddress/${addressId}`, {
        waitUntil: 'load',
      });
      await expect(adminPage).toHaveURL(
        /\/commerce-admin\/rest\/resource\/commerce-member(?:%3A|:|%253A)address\/\d+(?:[/?#]|$)/,
      );
      await expect(
        adminPage.getByRole('group', { name: 'Address Line 1 *' }).getByRole('textbox'),
      ).toHaveValue(customer.fixture.addressLine1);
      await expect(
        adminPage.getByRole('group', { name: 'City *' }).getByRole('textbox'),
      ).toHaveValue(customer.fixture.city);
      await expect(adminPage.getByRole('button', { name: 'Back', exact: true })).toBeVisible();
      await expect(adminPage.getByRole('button', { name: 'Submit', exact: true })).toHaveCount(0);
      expect(addressMutationMethods).toEqual([]);
      expect(adminPageErrors).toEqual([]);

      await deleteAddressThroughCustomerPage(customer.page, customer.fixture);
      await expect(customer.page.getByRole('alert')).toHaveCount(0);
      expect(customer.pageErrors).toEqual([]);
    } finally {
      await adminContext.close().catch(() => {});
      await customer.context.close().catch(() => {});
    }
  },
);

test(
  'ATP-SPC-01: Coupon Template renders semantic Admin field controls',
  { tag: ['@admin', '@flow', '@fia'] },
  async ({ browser }) => {
    test.setTimeout(60_000);
    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    const adminPageErrors = collectPageErrors(adminPage);
    const adminConsoleErrors = collectConsoleErrors(adminPage);
    try {
      await adminPage.setViewportSize({ width: 1440, height: 900 });
      await login(adminPage, '/commerce-admin/', 'admin', '123456', 'commerceAdmin');
      await adminPage.goto(
        '/commerce-admin/rest/resource/commerce-promotion%3AcouponTemplate/create',
        {
          waitUntil: 'load',
        },
      );
      await expect(adminPage).toHaveURL(
        /\/commerce-admin\/rest\/resource\/commerce-promotion(?:%3A|:|%253A)couponTemplate\/create(?:[/?#]|$)/,
      );

      await expect(adminPage.locator('html')).toHaveAttribute(
        'data-zova-hydrated',
        'commerceAdmin',
      );
      // Commerce Admin consumes the same task shell: its current create task
      // remains reachable through the bounded, keyboard-operable compact list.
      const tabItems = adminPage.getByTestId('tab-items');
      const allTabs = adminPage.getByTestId('tab-items-more');
      const tabList = adminPage.getByTestId('tab-items-list');
      await expect(tabItems).toHaveAttribute('data-compact', 'false');
      await expect(tabItems.getByRole('tab')).toHaveCount(1);
      await expect(tabItems.getByRole('tab')).toHaveAttribute('aria-selected', 'true');
      await adminPage.setViewportSize({ width: 320, height: 900 });
      await expect(tabItems).toHaveAttribute('data-compact', 'true');
      await expect(tabItems.getByRole('tab')).toHaveCount(1);
      await expect(tabItems.getByRole('tab')).toHaveAttribute('aria-selected', 'true');
      await expect(allTabs).toHaveAccessibleName('All tabs');
      await allTabs.focus();
      await allTabs.press('Enter');
      await expect(tabList).toBeVisible();
      await expect(tabList).toHaveAttribute('role', 'group');
      await expect(tabList).toHaveAccessibleName('All tabs');
      await expect(tabList.locator('.tab-items-select')).toHaveCount(1);
      await expect(tabList.locator('.tab-items-select')).toHaveAttribute('aria-current', 'page');
      await expect(tabList.locator('.tab-items-select')).toBeFocused();
      const popupBox = (await tabList.boundingBox())!;
      expect(popupBox.x).toBeGreaterThanOrEqual(-1);
      expect(popupBox.x + popupBox.width).toBeLessThanOrEqual(321);
      expect(popupBox.y).toBeGreaterThanOrEqual(-1);
      expect(popupBox.y + popupBox.height).toBeLessThanOrEqual(901);
      await adminPage.keyboard.press('Escape');
      await expect(tabList).toBeHidden();
      await expect(allTabs).toBeFocused();
      await adminPage.setViewportSize({ width: 1440, height: 900 });
      await expect(tabItems).toHaveAttribute('data-compact', 'false');

      for (const groupName of [
        'Basic Information',
        'Discount Policy',
        'Validity Window',
        'Usage Limits',
      ]) {
        await expect(adminPage.getByRole('group', { name: groupName })).toBeVisible();
      }

      const state = adminPage
        .getByRole('group', { name: 'Template State *' })
        .getByRole('combobox');
      await expect(state).toBeVisible();
      await state.selectOption({ label: 'Active' });
      await expect(state).toHaveValue('active');

      const discountInput = adminPage
        .getByRole('group', { name: 'Fixed Discount *' })
        .getByRole('textbox');
      const minSpendInput = adminPage
        .getByRole('group', { name: 'Minimum Spend *' })
        .getByRole('textbox');
      await discountInput.fill('12.34');
      await minSpendInput.fill('45.67');
      await expect(discountInput).toHaveValue('12.34');
      await expect(minSpendInput).toHaveValue('45.67');
      const validFrom = adminPage
        .getByRole('group', { name: 'Valid From *' })
        .getByRole('button', { name: /^Valid From(?:, |$)/ });
      const validUntil = adminPage
        .getByRole('group', { name: 'Valid Until *' })
        .getByRole('button', { name: /^Valid Until(?:, |$)/ });
      await expect(validFrom).toBeVisible();
      await expect(validUntil).toBeVisible();

      await adminPage
        .getByRole('group', { name: 'Name *' })
        .getByRole('textbox')
        .fill('E2E Coupon Template');
      await adminPage.getByRole('group', { name: 'Currency *' }).getByRole('textbox').fill('USD');
      await selectCalendarDay(validFrom, '2026-08-04');
      await selectCalendarDay(validUntil, '2026-12-31');
      await adminPage
        .getByRole('group', { name: 'Total Issue Limit' })
        .getByRole('textbox')
        .fill('10');
      await adminPage
        .getByRole('group', { name: 'Total Usage Limit' })
        .getByRole('textbox')
        .fill('10');
      await adminPage
        .getByRole('group', { name: 'Per-customer Issue Limit' })
        .getByRole('textbox')
        .fill('1');

      await expect(adminPage.getByRole('button', { name: 'Submit', exact: true })).toBeVisible();
      await expect(adminPage.getByRole('button', { name: 'Back', exact: true })).toBeVisible();
      expect(adminPageErrors).toEqual([]);
      expect(adminConsoleErrors.filter(message => /hydration/i.test(message))).toEqual([]);
    } finally {
      await adminContext.close().catch(() => {});
    }
  },
);

test(
  'ATP-SPC-02: Category renders semantic Admin relation and publication controls',
  { tag: ['@admin', '@flow', '@category'] },
  async ({ browser }, testInfo) => {
    test.setTimeout(60_000);
    const suffix = `${testInfo.workerIndex}-${testInfo.parallelIndex ?? testInfo.retry}-${Date.now()}`;
    const parentName = `E2E Category Parent ${suffix}`;
    const childName = `E2E Category Child ${suffix}`;
    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    const adminPageErrors = collectPageErrors(adminPage);
    const categoryCreatePath = '/commerce-admin/rest/resource/commerce-catalog%3Acategory/create';
    const categoryListPath = '/commerce-admin/rest/resource/commerce-catalog%3Acategory';
    const categoryActionPath = '/api/commerce/catalog/category';
    let parentId: number | string | undefined;
    let childId: number | string | undefined;
    let headers: { Authorization: string } | undefined;
    try {
      await adminPage.setViewportSize({ width: 1440, height: 900 });
      await login(adminPage, '/commerce-admin/', 'admin', '123456', 'commerceAdmin');
      const accessToken = (await adminContext.cookies()).find(
        cookie => cookie.name === 'token',
      )?.value;
      expect(accessToken).toBeTruthy();
      headers = { Authorization: `Bearer ${accessToken}` };

      const parentCreateResponse = await adminPage.request.post(categoryActionPath, {
        data: { name: parentName, published: false },
        headers,
      });
      expect(parentCreateResponse.ok()).toBeTruthy();
      parentId = (await parentCreateResponse.json()).data;
      expectTableIdentity(parentId);

      await adminPage.goto(categoryCreatePath, { waitUntil: 'load' });
      await expect(adminPage.locator('html')).toHaveAttribute(
        'data-zova-hydrated',
        'commerceAdmin',
      );
      const parentPublication = adminPage
        .getByRole('group', { name: 'Published' })
        .getByRole('combobox');
      await expect(parentPublication).toBeVisible();
      await expect(parentPublication.locator('option')).toHaveText([
        '',
        'Unpublished',
        'Published',
      ]);
      await parentPublication.selectOption({ label: 'Unpublished' });
      await expect(parentPublication).toHaveValue('false');

      const parentPicker = adminPage
        .getByRole('group', { name: 'Parent category' })
        .getByRole('combobox');
      await expect(parentPicker).toBeVisible();
      await parentPicker.selectOption({ label: parentName });
      const parentValue = await parentPicker.inputValue();
      expect(parentValue).toBe(String(parentId));
      const childPublication = adminPage
        .getByRole('group', { name: 'Published' })
        .getByRole('combobox');
      await childPublication.selectOption({ label: 'Published' });
      await expect(childPublication).toHaveValue('true');

      const childCreateResponse = await adminPage.request.post(categoryActionPath, {
        data: { name: childName, parentId: parentValue, published: true },
        headers,
      });
      expect(childCreateResponse.ok()).toBeTruthy();
      childId = (await childCreateResponse.json()).data;
      expectTableIdentity(childId);

      await adminPage.goto(categoryListPath, { waitUntil: 'load' });
      const childRow = adminPage.getByRole('row', { name: new RegExp(childName) });
      await expect(childRow).toBeVisible();
      await expect(childRow.getByText(parentName, { exact: true })).toBeVisible();
      await expect(childRow.getByText('Published', { exact: true })).toBeVisible();

      await adminPage.goto(`${categoryListPath}/${parentId}/edit`, { waitUntil: 'load' });
      await expect(
        adminPage.getByRole('group', { name: 'Published' }).getByRole('combobox'),
      ).toHaveValue('false');

      await adminPage.goto(`${categoryListPath}/${childId}/edit`, { waitUntil: 'load' });
      await expect(
        adminPage.getByRole('group', { name: 'Published' }).getByRole('combobox'),
      ).toHaveValue('true');

      await adminPage.goto(`${categoryListPath}/${childId}`, { waitUntil: 'load' });
      await expect(
        adminPage.getByRole('group', { name: 'Parent category' }).getByRole('textbox'),
      ).toHaveValue(parentName);
      await expect(
        adminPage.getByRole('group', { name: 'Published' }).getByRole('textbox'),
      ).toHaveValue('Published');
      await expect(adminPage.getByRole('button', { name: 'Submit', exact: true })).toHaveCount(0);
      expect(adminPageErrors).toEqual([]);
    } finally {
      if (childId && headers) {
        const response = await adminPage.request.delete(`${categoryActionPath}/${childId}`, {
          headers,
        });
        expect(response.ok()).toBeTruthy();
      }
      if (parentId && headers) {
        const response = await adminPage.request.delete(`${categoryActionPath}/${parentId}`, {
          headers,
        });
        expect(response.ok()).toBeTruthy();
      }
      await adminContext.close().catch(() => {});
    }
  },
);

test(
  'ATP-SPC-02: Product renders semantic Admin relation and publication controls',
  { tag: ['@admin', '@flow', '@product'] },
  async ({ browser }, testInfo) => {
    test.setTimeout(60_000);
    const suffix = `${testInfo.workerIndex}-${testInfo.parallelIndex ?? testInfo.retry}-${Date.now()}`;
    const categoryName = `E2E Product Category ${suffix}`;
    const productTitle = `E2E Product ${suffix}`;
    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    const adminPageErrors = collectPageErrors(adminPage);
    const productCreatePath = '/commerce-admin/rest/resource/commerce-catalog%3Aproduct/create';
    const productListPath = '/commerce-admin/rest/resource/commerce-catalog%3Aproduct';
    const categoryActionPath = '/api/commerce/catalog/category';
    const productActionPath = '/api/commerce/catalog/product';
    let categoryId: number | string | undefined;
    let productId: number | string | undefined;
    let headers: { Authorization: string } | undefined;
    try {
      await adminPage.setViewportSize({ width: 1440, height: 900 });
      await login(adminPage, '/commerce-admin/', 'admin', '123456', 'commerceAdmin');
      const accessToken = (await adminContext.cookies()).find(
        cookie => cookie.name === 'token',
      )?.value;
      expect(accessToken).toBeTruthy();
      headers = { Authorization: `Bearer ${accessToken}` };

      const categoryResponse = await adminPage.request.post(categoryActionPath, {
        data: { name: categoryName, published: true },
        headers,
      });
      expect(categoryResponse.ok()).toBeTruthy();
      categoryId = (await categoryResponse.json()).data;
      expectTableIdentity(categoryId);

      await adminPage.goto(productCreatePath, { waitUntil: 'load' });
      const categoryPicker = adminPage
        .getByRole('group', { name: 'Category' })
        .getByRole('combobox');
      await expect(categoryPicker).toBeVisible();
      await categoryPicker.selectOption({ label: categoryName });
      await expect(categoryPicker).toHaveValue(String(categoryId));
      const publication = adminPage.getByRole('group', { name: 'Published' }).getByRole('combobox');
      await expect(publication).toBeVisible();
      await publication.selectOption({ label: 'Unpublished' });
      await expect(publication).toHaveValue('false');

      const productResponse = await adminPage.request.post(productActionPath, {
        data: { categoryId, title: productTitle, published: false },
        headers,
      });
      expect(productResponse.ok()).toBeTruthy();
      productId = (await productResponse.json()).data;
      expectTableIdentity(productId);

      await adminPage.goto(productListPath, { waitUntil: 'load' });
      const productRow = adminPage.getByRole('row', { name: new RegExp(productTitle) });
      await expect(productRow).toBeVisible();
      await expect(productRow.getByText(categoryName, { exact: true })).toBeVisible();
      await expect(productRow.getByText('Unpublished', { exact: true })).toBeVisible();

      await adminPage.goto(`${productListPath}/${productId}`, { waitUntil: 'load' });
      await expect(
        adminPage.getByRole('group', { name: 'Category' }).getByRole('textbox'),
      ).toHaveValue(categoryName);
      await expect(
        adminPage.getByRole('group', { name: 'Published' }).getByRole('textbox'),
      ).toHaveValue('Unpublished');
      await expect(adminPage.getByRole('button', { name: 'Submit', exact: true })).toHaveCount(0);
      expect(adminPageErrors).toEqual([]);
    } finally {
      if (productId && headers) {
        const response = await adminPage.request.delete(`${productActionPath}/${productId}`, {
          headers,
        });
        expect(response.ok()).toBeTruthy();
      }
      if (categoryId && headers) {
        const response = await adminPage.request.delete(`${categoryActionPath}/${categoryId}`, {
          headers,
        });
        expect(response.ok()).toBeTruthy();
      }
      await adminContext.close().catch(() => {});
    }
  },
);

test(
  'ATP-MATRIX-01: Commerce Admin Product SKU matrix persists variants and audited stock',
  { tag: ['@admin', '@flow', '@product', '@sku', '@stock'] },
  async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    const pageErrors = collectPageErrors(page);
    const consoleErrors = collectConsoleErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page, '/commerce-admin/', 'admin', '123456', 'commerceAdmin');
    const { productId, title, headers } = await createOwnedDraftCatalogue(page, testInfo);
    const productPath = `/api/commerce/catalog/product/${productId}`;
    const listPath = '/commerce-admin/rest/resource/commerce-catalog%3Aproduct';
    const editUrl = new RegExp(`/commerce-catalog(?:%3A|:|%253A)product/${productId}/edit$`);
    const matrix = page.getByTestId('commerce-variant-matrix');
    const dimensions = matrix.getByTestId('matrix-dimension');
    const rows = matrix.getByTestId('matrix-sku-row');
    const rowFor = (color: string, size: string) =>
      rows.filter({
        has: page.getByRole('rowheader', { name: `${color} / ${size}`, exact: true }),
      });
    const stockedRow = rowFor('Red', 'Small');
    const stock = stockedRow.getByTestId('matrix-sku-stock');
    const readMatrix = async () => {
      const response = await page.request.get(productPath, { headers });
      expect(response.ok()).toBeTruthy();
      return (await response.json()).data.skuMatrix as {
        items: Array<{ id: number | string; code: string }>;
      };
    };
    const openEdit = async () => {
      const response = await page.goto(listPath, { waitUntil: 'load' });
      expect(response?.ok()).toBeTruthy();
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerceAdmin');
      const productRow = page.getByRole('row').filter({ hasText: title });
      await productRow.getByRole('button', { name: 'Edit', exact: true }).click();
      await expect(page).toHaveURL(editUrl);
      await expect(matrix).toBeVisible();
    };
    const save = async () => {
      const saved = waitForApiResponse(page, 'PATCH', productPath);
      await page.getByRole('button', { name: 'Submit', exact: true }).click();
      const response = await saved;
      expect(response.ok(), `Product update returned ${response.status()}`).toBeTruthy();
      await expect(page).toHaveURL(listPath);
    };

    await openEdit();
    const sidebar = page.locator('.drawer-side');
    await expect(sidebar.locator('a').filter({ hasText: /^Product$/ })).toHaveCount(1);
    await expect(sidebar.locator('a').filter({ hasText: /^SKU$/i })).toHaveCount(0);
    await matrix.getByTestId('matrix-configure').click();
    const addDimension = matrix.getByTestId('matrix-add-dimension');
    await expect(addDimension).toBeVisible();
    for (const [index, [name, first, second]] of [
      ['Color', 'Red', 'Blue'],
      ['Size', 'Small', 'Large'],
    ].entries()) {
      await addDimension.click();
      const dimension = dimensions.nth(index);
      await dimension.getByTestId('matrix-dimension-label').fill(name);
      const labels = dimension.getByTestId('matrix-value-label');
      await labels.nth(0).fill(first);
      await dimension.getByTestId('matrix-add-value').click();
      await labels.nth(1).fill(second);
    }

    await expect(rows).toHaveCount(4);
    for (const color of ['Red', 'Blue']) {
      for (const size of ['Small', 'Large']) {
        const code = rowFor(color, size).getByTestId('matrix-sku-code');
        await expect(code).not.toHaveValue('');
        await code.fill(`${title}-${color}-${size}`);
      }
    }
    await stockedRow.getByTestId('matrix-sku-price').fill('1999');
    await stockedRow.getByTestId('matrix-sku-lifecycle').selectOption('active');
    await stock.fill('5');
    await save();
    await openEdit();
    await expect(rows).toHaveCount(4);
    await expect(stockedRow.getByTestId('matrix-sku-code')).toHaveValue(`${title}-Red-Small`);
    await expect(stockedRow.getByTestId('matrix-sku-price')).toHaveValue('1999');
    await expect(stockedRow.getByTestId('matrix-sku-lifecycle')).toHaveValue('active');
    await expect(stock).toHaveValue('5');
    const before = await readMatrix();
    expect(before.items).toHaveLength(4);
    const retained = before.items
      .filter(item => item.code.endsWith('-Small'))
      .map(({ id, code }) => ({ id, code }));
    expect(retained).toHaveLength(2);
    const stockedSku = retained.find(item => item.code === `${title}-Red-Small`);
    if (!stockedSku) throw new Error('Saved Red / Small SKU is missing');
    expectTableIdentity(stockedSku.id);

    await stock.fill('9');
    await save();
    const auditPath = '/api/commerce/trade/stockAudit';
    const auditsResponse = await page.request.get(auditPath, {
      headers,
      params: { skuId: String(stockedSku.id) },
    });
    expect(auditsResponse.ok()).toBeTruthy();
    const audits = (await auditsResponse.json()).data.list as Array<{
      id: number | string;
      skuId: number | string;
      operation: string;
      delta: number;
    }>;
    expect(audits).toHaveLength(2);
    const adjustment = audits.find(audit => audit.delta === 4);
    if (!adjustment) throw new Error('Expected a +4 stock adjustment');
    expect(adjustment).toMatchObject({ skuId: stockedSku.id, operation: 'adjust', delta: 4 });
    const auditResponse = await page.request.get(`${auditPath}/${adjustment.id}`, { headers });
    expect(auditResponse.ok()).toBeTruthy();
    expect((await auditResponse.json()).data).toMatchObject({
      priorOnHand: 5,
      onHand: 9,
      reason: 'Product SKU matrix update',
      correlationId: expect.any(String),
    });

    await openEdit();
    await expect(stock).toHaveValue('9');
    // Remove only unstocked rows: the application intentionally retains any
    // stock ledger for removed SKUs, while fixture cleanup owns live SKU IDs.
    const largeValue = dimensions.nth(1).getByTestId('matrix-value').nth(1);
    await expect(largeValue.getByTestId('matrix-value-label')).toHaveValue('Large');
    await largeValue.getByTestId('matrix-remove-value').click();
    const confirmations = matrix.getByTestId('matrix-confirm-removal');
    await expect(confirmations).toHaveCount(2);
    for (const color of ['Red', 'Blue']) {
      await confirmations
        .and(matrix.getByRole('checkbox', { name: new RegExp(`${title}-${color}-Large`) }))
        .check();
    }
    await save();
    await openEdit();
    await expect(rows).toHaveCount(2);
    await expect(rows.filter({ hasText: 'Large' })).toHaveCount(0);
    await expect(stock).toHaveValue('9');
    const after = await readMatrix();
    expect(after.items).toHaveLength(2);
    expect(after.items).toEqual(
      expect.arrayContaining(retained.map(item => expect.objectContaining(item))),
    );
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  },
);

test(
  'ATP-SPC-02: Direct SKU Resource and independent stock adjustment still work',
  { tag: ['@admin', '@flow', '@sku'] },
  async ({ browser }, testInfo) => {
    test.setTimeout(60_000);
    const stockActionPath = '/api/commerce/trade/stockBalance/adjustStock';
    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    const adminPageErrors = collectPageErrors(adminPage);
    const skuListPath = '/commerce-admin/rest/resource/commerce-catalog%3Asku';
    const skuActionPath = '/api/commerce/catalog/sku';
    try {
      await adminPage.setViewportSize({ width: 1440, height: 900 });
      await login(adminPage, '/commerce-admin/', 'admin', '123456', 'commerceAdmin');
      const { productId, title, headers } = await createOwnedDraftCatalogue(adminPage, testInfo);
      const skuCode = `${title}-SKU`;

      await adminPage.goto(`${skuListPath}/create`, { waitUntil: 'load' });
      const productField = adminPage.getByRole('group', { name: 'Product' });
      await expect(productField).toBeVisible();
      const productPicker = productField.getByRole('combobox');
      await expect(productPicker).toBeVisible();
      await expect(productPicker).toHaveValue('');
      const lifecycle = adminPage
        .getByRole('group', { name: 'SKU lifecycle' })
        .getByRole('combobox');
      await expect(lifecycle).toBeVisible();
      await expect(lifecycle.locator('option')).toHaveText([
        '',
        'Draft',
        'Active',
        'Inactive',
        'Archived',
      ]);
      await expect(adminPage.getByRole('group', { name: 'Price (cents)' })).toBeVisible();

      const skuResponse = await adminPage.request.post(skuActionPath, {
        data: { code: skuCode, productId, priceCents: 1234, lifecycle: 'draft' },
        headers,
      });
      expect(skuResponse.ok()).toBeTruthy();
      const skuId = (await skuResponse.json()).data;
      expectTableIdentity(skuId);

      await adminPage.goto(skuListPath, { waitUntil: 'load' });
      const skuRow = adminPage.getByRole('row', { name: new RegExp(skuCode) });
      await expect(skuRow).toBeVisible();
      await expect(skuRow.getByText('12.34', { exact: true })).toBeVisible();
      await expect(skuRow.getByText('0', { exact: true })).toBeVisible();
      await expect(skuRow.getByText('Draft', { exact: true })).toBeVisible();
      await expect(skuRow.getByRole('link', { name: skuCode, exact: true })).toBeVisible();
      const adjustStockButton = skuRow.getByRole('button', { name: 'Adjust stock', exact: true });
      await expect(adjustStockButton).toBeVisible();
      await expect(adminPage.locator('html')).toHaveAttribute(
        'data-zova-hydrated',
        'commerceAdmin',
      );
      await adjustStockButton.click();
      await expect(adminPage.getByRole('dialog')).toBeVisible();
      await expect(adminPage.getByRole('dialog').getByText(skuCode, { exact: true })).toBeVisible();
      await expect(adminPage.getByRole('dialog').getByText('0', { exact: true })).toBeVisible();
      const deltaInput = adminPage.getByRole('group', { name: 'Delta' }).getByRole('spinbutton');
      const reasonInput = adminPage.getByRole('group', { name: 'Reason' }).getByRole('textbox');
      await deltaInput.fill('7');
      await reasonInput.fill('Initial E2E stock');
      const stockRequest = adminPage.waitForRequest(request => {
        return request.method() === 'POST' && new URL(request.url()).pathname === stockActionPath;
      });
      const stockResponse = adminPage.waitForResponse(response => {
        return (
          response.request().method() === 'POST' &&
          new URL(response.url()).pathname === stockActionPath
        );
      });
      await adminPage
        .getByRole('dialog')
        .getByRole('button', { name: 'Adjust stock', exact: true })
        .click();
      const stockRequestValue = await stockRequest;
      expect(stockRequestValue.postDataJSON()).toMatchObject({
        skuId,
        delta: 7,
        reason: 'Initial E2E stock',
        correlationId: expect.any(String),
      });
      expect((await stockResponse).ok()).toBeTruthy();
      await expect(adminPage.getByRole('dialog')).toHaveCount(0);
      await expect(skuRow.getByText('7', { exact: true })).toBeVisible();
      await expect(
        adminPage.locator('section').getByText('SKU code', { exact: true }),
      ).toBeVisible();
      const createdAtHeader = adminPage
        .getByRole('columnheader')
        .getByRole('button', { name: 'Sort by createdAt', exact: true });
      await expect(createdAtHeader).toBeVisible();
      await expect(createdAtHeader).toContainText('Created At');
      await expect(adminPage.getByRole('group', { name: 'Attributes' })).toHaveCount(0);

      await adminPage.goto(`${skuListPath}/${skuId}`, { waitUntil: 'load' });
      await expect(
        adminPage.getByRole('group', { name: 'SKU lifecycle' }).getByRole('textbox'),
      ).toHaveValue('Draft');
      await expect(adminPage.getByRole('button', { name: 'Submit', exact: true })).toHaveCount(0);
      await expect(adminPage.getByRole('button', { name: 'Back', exact: true })).toBeVisible();
      expect(adminPageErrors).toEqual([]);
    } finally {
      await adminContext.close().catch(() => {});
    }
  },
);

test(
  'ATP-SPC-04: Stock Admin resources remain readonly and mutation-free',
  { tag: ['@admin', '@flow', '@stock'] },
  async ({ browser }) => {
    test.setTimeout(60_000);
    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    const adminPageErrors = collectPageErrors(adminPage);
    const mutationMethods: string[] = [];
    adminPage.on('request', request => {
      const url = new URL(request.url());
      if (
        url.pathname.includes('/api/commerce/trade/stock') &&
        ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method())
      ) {
        mutationMethods.push(request.method());
      }
    });

    try {
      await adminPage.setViewportSize({ width: 1440, height: 900 });
      await login(adminPage, '/commerce-admin/', 'admin', '123456', 'commerceAdmin');

      for (const [resourcePath, title] of [
        ['commerce-trade%3AstockBalance', 'Stock Balance'],
        ['commerce-trade%3AstockAudit', 'Stock Audit'],
      ] as const) {
        await adminPage.goto(`/commerce-admin/rest/resource/${resourcePath}`, {
          waitUntil: 'load',
        });
        await expect(adminPage).toHaveURL(
          new RegExp(
            `/commerce-admin/rest/resource/commerce-trade(?:%3A|:|%253A)${title === 'Stock Balance' ? 'stockBalance' : 'stockAudit'}(?:[/?#]|$)`,
          ),
        );
        await expect(adminPage.getByText(title, { exact: true }).first()).toBeVisible();
        await expect(adminPage.getByRole('button', { name: 'Create', exact: true })).toHaveCount(0);
        await expect(
          adminPage.locator('a[href*="/rest/resource/"]').filter({ hasText: 'Create' }),
        ).toHaveCount(0);
        await expect(adminPage.getByRole('button', { name: 'Submit', exact: true })).toHaveCount(0);
      }

      expect(mutationMethods).toEqual([]);
      expect(adminPageErrors).toEqual([]);
    } finally {
      await adminContext.close().catch(() => {});
    }
  },
);

test(
  'Commerce Cart: anonymous browser is redirected to login',
  { tag: ['@web', '@cart'] },
  async ({ page, request }) => {
    const path = '/commerce/commerce/trade/cart';
    const response = await request.get(path);
    expect(response.ok()).toBeTruthy();
    expect((await response.text()).toLowerCase()).not.toContain('data-zova-hydrated');

    const pageErrors = collectPageErrors(page);
    const documentResponse = await page.goto(path, { waitUntil: 'load' });
    expect(documentResponse?.ok()).toBeTruthy();
    await expect(page).toHaveURL(/\/commerce\/login\?(?:.*&)?returnTo=/);
    expect(pageErrors).toEqual([]);
  },
);

test(
  'Phase 50: anonymous payment and order routes remain SSR-neutral and protected',
  { tag: ['@web', '@flow'] },
  async ({ page, request }) => {
    const routes = [
      ['/commerce/commerce/trade/checkout', '/commerce/trade/checkout'],
      ['/commerce/commerce/trade/payment/1/1', '/commerce/trade/payment/1/1'],
      ['/commerce/commerce/trade/orders', '/commerce/trade/orders'],
      ['/commerce/commerce/trade/order/1', '/commerce/trade/order/1'],
    ] as const;
    for (const [path, routePath] of routes) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status(), path).toBe(302);
      expect(response.headers()['cache-control'], path).toBe('private, no-store');
      expect(response.headers().location, path).toMatch(/^\/commerce\/login\?(?:.*&)?returnTo=/);
      const html = await response.text();
      expect(html.toLowerCase(), path).not.toContain('data-zova-hydrated');
      expect(html, path).not.toContain('Payment Customer');
      expect(html, path).not.toContain('Payment succeeded');
      expect(html, path).not.toContain('Order #');
      expect(html, path).not.toContain('Checkout');
      expect(html, path).not.toContain('Mock payment simulator');
      expect(html, path).not.toContain('My orders');

      const pageErrors = collectPageErrors(page);
      const documentResponse = await page.goto(path, { waitUntil: 'load' });
      expect(documentResponse?.ok(), path).toBeTruthy();
      await expect(page, path).toHaveURL(/\/commerce\/login\?(?:.*&)?returnTo=/);
      const loginUrl = new URL(page.url());
      expect(loginUrl.searchParams.getAll('returnTo'), path).toEqual([routePath]);
      expect(pageErrors, path).toEqual([]);
    }
  },
);

test(
  'ATP-SSR-02: Commerce Admin is an independent SSR site',
  { tag: ['@admin', '@smoke'] },
  async ({ page, request }) => {
    const response = await request.get('/commerce-admin/', { maxRedirects: 0 });
    expect(response.status()).toBe(302);
    const loginPath = response.headers().location;
    expect(loginPath).toMatch(/^\/commerce-admin\/login(?:\?|$)/);

    const loginResponse = await request.get(loginPath!);
    expect(loginResponse.ok()).toBeTruthy();
    expect((await loginResponse.text()).toLowerCase()).not.toContain('data-zova-hydrated');

    const pageErrors = collectPageErrors(page);
    const documentResponse = await page.goto('/commerce-admin/', { waitUntil: 'load' });
    expect(documentResponse?.ok()).toBeTruthy();
    await expect(page).toHaveURL(/\/commerce-admin\/login(?:\?|$)/);
    await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'commerceAdmin');
    await expect(page.locator('body')).toBeVisible();
    expect(pageErrors).toEqual([]);
  },
);
