import type { IDecoratorSsrMenuGroupOptions } from 'vona-module-a-ssr';
import type { ISsrSiteOptionsAdmin } from 'vona-module-basic-siteadmin';

import { BeanBase } from 'vona';
import { $order } from 'vona-module-a-openapiutils';
import { SsrMenuGroup } from 'vona-module-a-ssr';

import { $locale } from '../.metadata/locales.ts';

export interface ISsrMenuGroupOptionsSystemManagement extends IDecoratorSsrMenuGroupOptions<ISsrSiteOptionsAdmin> {}

@SsrMenuGroup<ISsrMenuGroupOptionsSystemManagement>({
  item: {
    title: $locale('SystemManagement'),
    order: $order(2),
    icon: undefined,
  },
  site: ['basic-siteadmin:admin'],
})
export class SsrMenuGroupSystemManagement extends BeanBase {}
