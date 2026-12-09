import type { ZovaOpenapiConfigModule } from 'zova-openapi';

export default function (): ZovaOpenapiConfigModule {
  return {
    operations: {
      match: [
        /^Home(?!Legal_)/,
        /^HomeBaseMenu_*/,
        /^HomeBasePermission_*/,
        /^HomeUserPassport_*/,
        /^HomeUserAccount_*/,
        /^TestSsrToolOne_*/,
        /^Captcha_*/,
      ],
    },
  };
}
