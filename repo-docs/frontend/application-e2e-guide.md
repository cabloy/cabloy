# Writing Application E2E Tests

Use this guide to add a Playwright scenario for a business flow through Vona integrated SSR. The workflow applies to Cabloy Basic and Cabloy Start. The Account example and commands below use the `__CABLOY_BASIC__` checkout. Select the current edition's site, flavor and build commands in [SSR browser checks](/reference/repo-scripts#ssr-browser-checks).

## Choose the spec and the outcome

Extend the owning spec when it already covers the flow. For a new business area, put a distinct `*.spec.ts` file directly under `repo-e2e/specs/`. Import the managed Playwright fixture in an application spec.

```ts
import { expect, test } from '../scripts/managedTest.ts';
```

Name the scenario for the behavior it proves and reuse the spec's tags, such as `@web` and `@flow`. Choose a user action and an observable result. Include a reload check when persistence is part of the contract. Cover business-specific rejection paths at the layer that owns the guarantee, and reuse existing login and site-admission coverage when the integration is unchanged. See [Verification](/ai/verification#reuse-system-assurance-at-the-owning-layer).

## Walk through an account profile save

The `ATP-ACCOUNT-WEB-01` scenario in `repo-e2e/specs/home-user-account.spec.ts` verifies that saving a display name updates the user's Web experience and preserves the login username. The shorter example below uses that spec's existing account and response helpers and adds a direct reload check.

Use the owning module's `seed()` for shared read-only baseline data. For mutable data, create a unique test-owned fixture through an existing setup path. In this example `registerAccountUser` records the account as soon as registration succeeds, before activation or later setup can fail. Use its identity in `finally` to remove only the owned account. The browser signs in through the normal UI, and the save under test goes through the form.

```ts
test(
  'Profile display name persists after reload',
  { tag: ['@account', '@web', '@flow'] },
  async ({ page, request }, testInfo) => {
    let ownedAccount: RegisteredAccount | undefined;
    try {
      const account = await registerAccountUser(request, testInfo, registered => {
        ownedAccount = registered;
      });

      await page.goto(`/login?returnTo=${encodeURIComponent(accountPath)}`, { waitUntil: 'load' });
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'web');
      await page.getByPlaceholder('Your Username').fill(account.username);
      await page.getByPlaceholder('Your Password').fill(account.password);
      await expect(page.getByPlaceholder('Please input captcha')).not.toHaveValue('');
      const loginResponse = waitForApiResponse(page, 'POST', passportLoginApiPath);
      await page.getByRole('button', { name: 'Login', exact: true }).click();
      expect((await loginResponse).ok()).toBe(true);
      await expect(page).toHaveURL(accountPath);
      await expect(page.getByRole('heading', { name: 'Account Settings' })).toBeVisible();

      const displayName = page
        .getByRole('group', { name: 'Display name', exact: true })
        .getByRole('textbox');
      const profileName = `Profile ${crypto.randomUUID().slice(0, 8)}`;
      await displayName.fill(profileName);
      const saveResponse = waitForApiResponse(page, 'PATCH', accountProfileApiPath);
      await page.getByRole('button', { name: 'Save profile', exact: true }).click();
      const saved = await saveResponse;
      expect(saved.ok()).toBe(true);
      expect((await saved.json()).data).toMatchObject({
        name: account.username,
        displayName: profileName,
      });
      await expect(page.getByText('Profile saved.', { exact: true })).toBeVisible();

      await page.reload({ waitUntil: 'load' });
      await expect(page.locator('html')).toHaveAttribute('data-zova-hydrated', 'web');
      await expect(displayName).toHaveValue(profileName);
      await expect(page.getByRole('textbox', { name: 'User name', exact: true })).toHaveValue(
        account.username,
      );
    } finally {
      if (ownedAccount) await removeAccountFixture(request, ownedAccount);
    }
  },
);
```

The hydration marker is checked after each full-document load. The URL and heading establish that the Account page is ready after login. The response wait starts before clicking Save, then the assertions check the status, returned data, confirmation and reloaded values. See [SSR interaction readiness](/frontend/scripts#wait-for-ssr-interaction-readiness) and [HTTP response contracts](/frontend/scripts#check-http-response-contracts).

## Run the scenario and check CI selection

Install Chromium when setting up the checkout. If frontend build inputs changed, build the affected SSR/REST pair and run `npm run deps:vona` before testing. With current artifacts, run the existing Account scenario from the repository root.

```bash
npm run test:e2e home-user-account -- --grep ATP-ACCOUNT-WEB-01
```

To run a new scenario, use its spec basename and match its title with `--grep`. The managed runner supplies an isolated test database, Redis namespace and Vona listener and runs the module seeds. See [SSR browser checks](/reference/repo-scripts#ssr-browser-checks) and [Test isolation and development data](/reference/repo-scripts#test-isolation-and-development-data).

In Cabloy Basic, `.github/workflows/playwright-e2e.yml` selects spec basenames explicitly. A new scenario in `home-user-account.spec.ts` is picked up by the Basic job. For a new spec file, check the owning job's selection and add the basename there if the spec belongs in that CI baseline. For failed runs, see [Browser failure reports](/frontend/scripts#debug-logging-and-browser-failure-reports) and [CI artifact locations](/reference/repo-scripts#native-windows-managed-tests).
