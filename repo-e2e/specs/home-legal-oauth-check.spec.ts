import type { APIRequestContext, Page } from '@playwright/test';

import { expect, test } from '../scripts/managedTest.ts';

test.use({ trace: 'off', video: 'off', screenshot: 'off' });

const fixturePort = process.env.CABLOY_LOCAL_OAUTH_CHECK_PORT;
const accountPath = '/home/user/account';
const loginApi = '/api/home/user/passport/login/auth-oauth/oauth/github';
const callbackApi = '/api/auth/passport/callback';
const exchangeApi = '/api/home/user/passport/createPassportJwtFromOauthCode';
const continueApi = '/api/home/user/passport/continueSignin';
const publicationApi = '/api/home/legal/publication';
const isPublicationApi = (url: URL) => url.pathname === publicationApi;

test.skip(
  !process.env.VONA_TEST_RUN_ID || !fixturePort || process.env.CABLOY_HOME_LEGAL_E2E !== '1',
  'Requires the managed loopback OAuth fixture',
);

async function getPublication(request: APIRequestContext) {
  const response = await request.get(publicationApi, { headers: { Accept: 'application/json' } });
  expect(response.ok()).toBe(true);
  return (await response.json()).data.publication as { version: string };
}

function waitForEndpoint(page: Page, path: string) {
  return page.waitForResponse(response => new URL(response.url()).pathname === path);
}

async function expectConsentVersion(page: Page, version: string) {
  const fieldset = page.locator('fieldset').filter({
    has: page.getByRole('checkbox', { name: /I have read and agree/ }),
  });
  for (const [name, document] of [
    ['Terms of Service', 'termsService'],
    ['Privacy Policy', 'privacyPolicy'],
  ]) {
    const link = fieldset.getByRole('link', { name, exact: true });
    await expect(link).toBeVisible();
    await expect
      .poll(async () => {
        const href = await link.getAttribute('href');
        if (!href) return;
        const url = new URL(href, page.url());
        return [url.pathname, url.searchParams.get('document'), url.searchParams.get('version')];
      })
      .toEqual(['/home/legal', document, version]);
  }
}

for (const stale of [false, true]) {
  test(
    stale
      ? 'GitHub callback requires fresh consent after an earlier publication'
      : 'GitHub login records original-page consent and returns to the account',
    async ({ page, request }) => {
      const publication = await getPublication(request);
      expect(publication).toEqual({ version: 'e2e-v1' });
      const priorVersion = 'e2e-v0';
      let accessToken: string | undefined;
      try {
        if (stale) {
          // Keep an old browser snapshot until Vona rejects it; the fixture never changes server config.
          await page.route(isPublicationApi, route =>
            route.fulfill({
              json: {
                code: 0,
                data: { publication: { version: priorVersion } },
              },
            }),
          );
          await page.goto(`/home/login/register?returnTo=${encodeURIComponent(accountPath)}`);
          await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'web');
          await page.getByRole('button', { name: 'Login', exact: true }).click();
        } else {
          await page.goto(accountPath);
        }
        await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'web');
        const consent = page.getByRole('checkbox', { name: /I have read and agree/ });
        const github = page.getByRole('button', { name: 'Sign in with GitHub' });
        await expect(github).toBeDisabled();
        await expectConsentVersion(page, stale ? priorVersion : publication.version);
        await consent.check();
        const begin = waitForEndpoint(page, loginApi);
        await github.click();
        const start = await begin;
        expect(start.status()).toBe(302);
        expect(start.request().method()).toBe('POST');
        expect(start.request().headers().origin).toBe(new URL(start.url()).origin);
        expect(new URLSearchParams(start.request().postData()!).get('legalVersion')).toBe(
          stale ? priorVersion : publication.version,
        );
        const provider = new URL((await start.headerValue('location'))!);
        expect(provider.origin).toBe(`http://127.0.0.1:${fixturePort}`);
        expect(provider.searchParams.has('browserProof')).toBe(false);
        const nonceCookie = (await start.headerValues('set-cookie')).find(cookie =>
          cookie.startsWith('vona-oauth-browser='),
        );
        expect(
          Boolean(
            nonceCookie && /; httponly/i.test(nonceCookie) && /; samesite=lax/i.test(nonceCookie),
          ),
        ).toBe(true);
        const callback = waitForEndpoint(page, callbackApi);
        const exchange = stale ? undefined : waitForEndpoint(page, exchangeApi);
        await page.getByRole('link', { name: 'Return to Cabloy' }).click();
        const returned = await callback;
        expect(returned.status()).toBe(302);
        const target = new URL((await returned.headerValue('location'))!);
        expect(target.searchParams.get('returnTo')).toBe(accountPath);
        expect(new URLSearchParams(target.hash.slice(1)).has('x-vona-signin-challenge')).toBe(
          stale,
        );
        expect(target.searchParams.has('x-vona-oauth-code')).toBe(!stale);
        if (stale) {
          await expect.poll(() => new URL(page.url()).pathname).toBe('/home/legal/legalConsent');
          expect((await page.context().cookies()).some(cookie => cookie.name === 'token')).toBe(
            false,
          );
          await expect(consent).not.toBeChecked();
          await expectConsentVersion(page, priorVersion);
          const continueButton = page.getByRole('button', { name: 'Accept and continue' });
          await expect(continueButton).toBeDisabled();
          await consent.check();
          await page.unroute(isPublicationApi);
          const rejected = waitForEndpoint(page, continueApi);
          await continueButton.click();
          const rejectedResponse = await rejected;
          expect(rejectedResponse.status()).toBe(409);
          expect(rejectedResponse.request().postDataJSON()?.legalVersion).toBe(priorVersion);
          expect((await page.context().cookies()).some(cookie => cookie.name === 'token')).toBe(
            false,
          );
          await expectConsentVersion(page, publication.version);
          await expect(consent).not.toBeChecked();
          await expect(continueButton).toBeDisabled();
          await consent.check();
          const continued = waitForEndpoint(page, continueApi);
          await continueButton.click();
          const completed = await continued;
          expect(completed.ok()).toBe(true);
          expect(completed.request().postDataJSON()?.legalVersion).toBe(publication.version);
          const { data } = await completed.json();
          accessToken = data.jwt.accessToken;
          expect(data.legalAcceptance?.legalVersion).toBe(publication.version);
          expect(data.passport.user.name).toBe('e2e-fixture-home-legal-oauth');
        } else {
          const completed = await exchange!;
          expect(completed.ok()).toBe(true);
          const { data } = await completed.json();
          accessToken = data.jwt.accessToken;
          expect(data.legalAcceptance?.legalVersion).toBe(publication.version);
          expect(data.passport.user.name).toBe('e2e-fixture-home-legal-oauth');
        }
        await expect(page).toHaveURL(accountPath);
        await expect(page.getByRole('heading', { name: 'Account Settings' })).toBeVisible();
      } finally {
        if (accessToken) {
          const removed = await request.delete('/api/home/user/passportTest/removeCurrentFixture', {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          expect(removed.ok()).toBe(true);
        }
      }
    },
  );
}
