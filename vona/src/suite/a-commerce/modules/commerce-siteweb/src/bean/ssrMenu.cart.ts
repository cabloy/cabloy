import type { IDecoratorSsrMenuOptions } from 'vona-module-a-ssr';

import { BeanBase } from 'vona';
import { $order } from 'vona-module-a-openapiutils';
import { SsrMenu } from 'vona-module-a-ssr';

import type { ISsrSiteOptionsCommerce } from './ssrSite.commerce.ts';

import { $locale } from '../.metadata/locales.ts';

export interface ISsrMenuOptionsCart extends IDecoratorSsrMenuOptions<ISsrSiteOptionsCommerce> {}

@SsrMenu<ISsrMenuOptionsCart>({
  item: {
    title: $locale('Cart'),
    order: $order(2),
    link: '/commerce/trade/cart',
  },
  site: ['commerce-siteweb:commerce'],
})
export class SsrMenuCart extends BeanBase {}
