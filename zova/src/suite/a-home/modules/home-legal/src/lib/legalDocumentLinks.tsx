import type { ZovaApplication } from 'zova';

import { RouterLink } from '@cabloy/vue-router';

export const legalDocuments = ['termsService', 'privacyPolicy'] as const;
export type LegalDocumentKind = (typeof legalDocuments)[number];

export function renderLegalDocumentLink(
  app: ZovaApplication,
  document: LegalDocumentKind,
  version: string,
) {
  const locale = app.bean.scope('home-legal').locale;
  const to = app.$getPagePath('/home/legal', { query: { document, version } });
  return (
    <RouterLink key={document} class="link link-primary" to={to}>
      {document === 'termsService' ? locale.TermsOfService() : locale.PrivacyPolicy()}
    </RouterLink>
  );
}
