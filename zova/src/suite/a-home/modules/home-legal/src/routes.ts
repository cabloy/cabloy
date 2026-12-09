import type { IModuleRoute } from 'zova-module-a-router';

import { ZPageLegal } from './.metadata/page/legal.ts';
import { ZPageLegalConsent } from './.metadata/page/legalConsent.ts';

export const routes: IModuleRoute[] = [
  {
    path: '',
    component: ZPageLegal,
    meta: { layout: 'empty', requiresAuth: false, ssrProfile: 'public' },
  },
  {
    path: 'legalConsent',
    component: ZPageLegalConsent,
    meta: { layout: 'empty', requiresAuth: false, ssrProfile: 'public' },
  },
];
