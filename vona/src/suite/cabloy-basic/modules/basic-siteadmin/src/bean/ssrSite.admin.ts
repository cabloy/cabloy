import type { IDecoratorSsrSiteOptions } from 'vona-module-a-ssr';
import type { IIconRecord, IPagePathRecord } from 'zova-rest-cabloy-basic-admin';

import path from 'node:path';
import { useApp } from 'vona';
import { BeanSsrSiteBase, SsrSite } from 'vona-module-a-ssr';

import { $locale } from '../.metadata/locales.ts';

const app = useApp();

declare module 'vona-module-a-ssr' {
  export interface ISsrSiteIdRecord {
    admin: never;
  }

  export interface ISsrSitePublicPathRecord {
    admin: never;
  }
}

export interface ISsrSiteOptionsAdminPages extends IPagePathRecord {}

export interface ISsrSiteOptionsAdminPagesData {}

export interface ISsrSiteOptionsAdmin extends IDecoratorSsrSiteOptions<
  ISsrSiteOptionsAdminPages,
  ISsrSiteOptionsAdminPagesData,
  IIconRecord
> {}

@SsrSite<ISsrSiteOptionsAdmin>({
  siteId: 'admin',
  title: $locale('SiteTitle'),
  publicPath: 'admin',
  bundlePath: 'ssr-cabloyBasicAdmin-5.0.0',
  dev: {
    flavor: 'cabloyBasicAdmin',
    projectPath: path.resolve(app.projectPath, '..', 'zova'),
    hmrPath: '/admin/__zova_hmr/admin',
  },
  diagnostics: {
    buildCommand: 'npm run build:zova:admin',
  },
})
export class SsrSiteAdmin extends BeanSsrSiteBase<ISsrSiteOptionsAdmin> {}
