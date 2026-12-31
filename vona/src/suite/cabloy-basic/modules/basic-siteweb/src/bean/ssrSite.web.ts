import type { IDecoratorSsrSiteOptions } from 'vona-module-a-ssr';
import type { IIconRecord, IPagePathRecord } from 'zova-rest-cabloy-basic-web';

import path from 'node:path';
import { useApp } from 'vona';
import { BeanSsrSiteBase, SsrSite } from 'vona-module-a-ssr';

import { $locale } from '../.metadata/locales.ts';

const app = useApp();

declare module 'vona-module-a-ssr' {
  export interface ISsrSiteIdRecord {
    web: never;
  }

  export interface ISsrSitePublicPathRecord {
    '': never;
  }
}

export interface ISsrSiteOptionsWebPages extends IPagePathRecord {}

export interface ISsrSiteOptionsWebPagesData {}

export interface ISsrSiteOptionsWeb extends IDecoratorSsrSiteOptions<
  ISsrSiteOptionsWebPages,
  ISsrSiteOptionsWebPagesData,
  IIconRecord
> {}

@SsrSite<ISsrSiteOptionsWeb>({
  siteId: 'web',
  title: $locale('SiteTitle'),
  publicPath: '',
  bundlePath: 'ssr-cabloyBasicWeb-5.0.0',
  dev: {
    flavor: 'cabloyBasicWeb',
    projectPath: path.resolve(app.projectPath, '..', 'zova'),
    hmrPath: '/__zova_hmr/web',
  },
  diagnostics: {
    buildCommand: 'npm run build:zova:web',
  },
})
export class SsrSiteWeb extends BeanSsrSiteBase<ISsrSiteOptionsWeb> {}
