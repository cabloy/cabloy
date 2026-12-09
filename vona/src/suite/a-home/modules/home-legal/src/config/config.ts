import type { VonaApplication } from 'vona';

import { assertTestAppIdentity } from 'vona';

export function isManagedLegalTest(app: VonaApplication) {
  return (
    app.meta.isTest &&
    process.env.CABLOY_HOME_LEGAL_E2E === '1' &&
    assertTestAppIdentity(app.meta.env.META_MODE, app.meta.env.VONA_TEST_RUN_ID, app.name)
  );
}

export function config(app: VonaApplication) {
  if (isManagedLegalTest(app)) {
    return { enabled: true, publication: { version: 'e2e-v1' } };
  }
  if (app.meta.isDev) {
    return { enabled: true, publication: { version: 'dev-v1' } };
  }
  return { enabled: false, publication: { version: '' } };
}
