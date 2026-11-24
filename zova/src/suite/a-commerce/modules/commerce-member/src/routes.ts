import { IModuleRoute } from 'zova-module-a-router';

import { ZPageAddress } from './.metadata/page/address.ts';

export const routes: IModuleRoute[] = [
  {
    path: 'address',
    component: ZPageAddress,
    meta: { layout: 'mine', requiresAuth: true, ssrProfile: 'session' },
  },
];
