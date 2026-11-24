import type { IDecoratorSsrMenuOptions } from 'vona-module-a-ssr';

import { BeanBase } from 'vona';
import { $order } from 'vona-module-a-openapiutils';
import { SsrMenu } from 'vona-module-a-ssr';

import type { ISsrSiteOptionsCommerce } from './ssrSite.commerce.ts';

import { $locale } from '../.metadata/locales.ts';

export interface ISsrMenuOptionsMyOrders extends IDecoratorSsrMenuOptions<ISsrSiteOptionsCommerce> {}

@SsrMenu<ISsrMenuOptionsMyOrders>({
  item: {
    title: $locale('MyOrders'),
    order: $order(3),
    link: '/commerce/trade/orders',
  },
  site: ['commerce-siteweb:commerce'],
})
export class SsrMenuMyOrders extends BeanBase {}
