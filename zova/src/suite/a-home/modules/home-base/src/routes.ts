import type { IModuleRoute } from 'zova-module-a-router';

import { ZPageAuthCallback } from './.metadata/page/authCallback.ts';
import { ZPageErrorAccessDenied } from './.metadata/page/errorAccessDenied.ts';
import { ZPageErrorExpired } from './.metadata/page/errorExpired.ts';
import { ZPageErrorNotFound } from './.metadata/page/errorNotFound.ts';

export const routes: IModuleRoute[] = [
  {
    path: '/:catchAll(.*)*',
    component: ZPageErrorNotFound,
    meta: {
      absolute: true,
      layout: 'empty',
      requiresAuth: false,
      ssrProfile: 'public',
    },
  },
  {
    path: 'errorAccessDenied',
    component: ZPageErrorAccessDenied,
    meta: {
      layout: 'empty',
      requiresAuth: false,
      ssrProfile: 'public',
    },
  },
  {
    path: '/404',
    component: ZPageErrorNotFound,
    meta: {
      absolute: true,
      layout: 'empty',
      requiresAuth: false,
      ssrProfile: 'public',
      ssrProfileOptions: { responseCache: { expires: 0 } },
    },
  },
  {
    path: 'errorExpired',
    component: ZPageErrorExpired,
    meta: {
      layout: 'empty',
      requiresAuth: false,
      ssrProfile: 'public',
    },
  },
  {
    path: 'authCallback',
    component: ZPageAuthCallback,
    meta: {
      layout: 'empty',
      requiresAuth: false,
      ssrProfile: 'public',
    },
  },
];
