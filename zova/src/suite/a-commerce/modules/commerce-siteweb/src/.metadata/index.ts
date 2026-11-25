// eslint-disable
/** controller: begin */
export * from '../component/layoutMine/controller.tsx';
export * from '../component/layoutWeb/controller.tsx';

import 'zova';
declare module 'zova' {


}
declare module 'zova-module-commerce-siteweb' {

        export interface ControllerLayoutMine {
          /** @internal */
          get scope(): ScopeModuleCommerceSiteweb;
        }

        export interface ControllerLayoutWeb {
          /** @internal */
          get scope(): ScopeModuleCommerceSiteweb;
        }
}
/** controller: end */
/** controller: begin */
import type { ControllerLayoutMine } from '../component/layoutMine/controller.tsx';
import type { ControllerLayoutWeb } from '../component/layoutWeb/controller.tsx';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordLocal {
    'commerce-siteweb.controller.layoutMine': ControllerLayoutMine;
'commerce-siteweb.controller.layoutWeb': ControllerLayoutWeb;
  }
}
/** controller: end */

/** components: begin */
export * from './component/layoutMine.ts';
import { ZLayoutMine } from './component/layoutMine.ts';
export * from './component/layoutWeb.ts';
import { ZLayoutWeb } from './component/layoutWeb.ts';
export const components = {
  'layoutMine': ZLayoutMine,
'layoutWeb': ZLayoutWeb,
};
import 'zova';
declare module 'zova' {
export interface IComponentRecord {
  'commerce-siteweb:layoutMine': ControllerLayoutMine;
'commerce-siteweb:layoutWeb': ControllerLayoutWeb;
}
export interface IZovaComponentRecord {
  'commerce-siteweb:layoutMine': typeof ZLayoutMine;
'commerce-siteweb:layoutWeb': typeof ZLayoutWeb;
}
}
/** components: end */
/** render: begin */
export * from '../component/layoutMine/render.locale.tsx';
export * from '../component/layoutMine/render.theme.tsx';
export * from '../component/layoutMine/render.tsx';
export * from '../component/layoutMine/render.user.tsx';
export * from '../component/layoutWeb/render.content.tsx';
export * from '../component/layoutWeb/render.header.tsx';
export * from '../component/layoutWeb/render.tabs.tsx';
export * from '../component/layoutWeb/render.tsx';

import 'zova';
declare module 'zova' {


}
declare module 'zova-module-commerce-siteweb' {

        export interface RenderLocale {
          /** @internal */
          get scope(): ScopeModuleCommerceSiteweb;
        }

        export interface RenderTheme {
          /** @internal */
          get scope(): ScopeModuleCommerceSiteweb;
        }

        export interface RenderLayoutMine {
          /** @internal */
          get scope(): ScopeModuleCommerceSiteweb;
        }

        export interface RenderUser {
          /** @internal */
          get scope(): ScopeModuleCommerceSiteweb;
        }

        export interface RenderContent {
          /** @internal */
          get scope(): ScopeModuleCommerceSiteweb;
        }

        export interface RenderHeader {
          /** @internal */
          get scope(): ScopeModuleCommerceSiteweb;
        }

        export interface RenderTabs {
          /** @internal */
          get scope(): ScopeModuleCommerceSiteweb;
        }

        export interface RenderLayoutWeb {
          /** @internal */
          get scope(): ScopeModuleCommerceSiteweb;
        }
}
/** render: end */
/** render: begin */
import type { RenderLocale } from '../component/layoutMine/render.locale.tsx';
import type { RenderTheme } from '../component/layoutMine/render.theme.tsx';
import type { RenderLayoutMine } from '../component/layoutMine/render.tsx';
import type { RenderUser } from '../component/layoutMine/render.user.tsx';
import type { RenderContent } from '../component/layoutWeb/render.content.tsx';
import type { RenderHeader } from '../component/layoutWeb/render.header.tsx';
import type { RenderTabs } from '../component/layoutWeb/render.tabs.tsx';
import type { RenderLayoutWeb } from '../component/layoutWeb/render.tsx';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordLocal {
    'commerce-siteweb.render.locale': RenderLocale;
'commerce-siteweb.render.theme': RenderTheme;
'commerce-siteweb.render.layoutMine': RenderLayoutMine;
'commerce-siteweb.render.user': RenderUser;
'commerce-siteweb.render.content': RenderContent;
'commerce-siteweb.render.header': RenderHeader;
'commerce-siteweb.render.tabs': RenderTabs;
'commerce-siteweb.render.layoutWeb': RenderLayoutWeb;
  }
}
/** render: end */
/** style: begin */
export * from '../component/layoutMine/style.ts';
export * from '../component/layoutWeb/style.ts';

import 'zova';
declare module 'zova' {


}
declare module 'zova-module-commerce-siteweb' {

        export interface StyleLayoutMine {
          /** @internal */
          get scope(): ScopeModuleCommerceSiteweb;
        }

        export interface StyleLayoutWeb {
          /** @internal */
          get scope(): ScopeModuleCommerceSiteweb;
        }
}
/** style: end */
/** style: begin */
import type { StyleLayoutMine } from '../component/layoutMine/style.ts';
import type { StyleLayoutWeb } from '../component/layoutWeb/style.ts';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordLocal {
    'commerce-siteweb.style.layoutMine': StyleLayoutMine;
'commerce-siteweb.style.layoutWeb': StyleLayoutWeb;
  }
}
/** style: end */
/** config: begin */
export * from '../config/config.ts';
import { config } from '../config/config.ts';
/** config: end */
/** locale: begin */
import { locales } from './locales.ts';
/** locale: end */
/** scope: begin */
import { BeanScopeBase, type BeanScopeUtil, TypeModuleConfig, TypeModuleLocales, TypeLocaleBase } from 'zova';
import { Scope } from 'zova-module-a-bean';

@Scope()
export class ScopeModuleCommerceSiteweb extends BeanScopeBase {}

export interface ScopeModuleCommerceSiteweb {
  util: BeanScopeUtil;
config: TypeModuleConfig<typeof config>;
locale: TypeModuleLocales<(typeof locales)[TypeLocaleBase]>;
}

import 'zova';
declare module 'zova' {
  export interface IBeanScopeRecord {
    'commerce-siteweb': ScopeModuleCommerceSiteweb;
  }

  export interface IBeanScopeConfig {
    'commerce-siteweb': ReturnType<typeof config>;
  }

  export interface IBeanScopeLocale {
    'commerce-siteweb': (typeof locales)[TypeLocaleBase];
  }


}

export function locale<K extends keyof (typeof locales)[TypeLocaleBase]>(key: K): `commerce-siteweb::${K}` {
  return `commerce-siteweb::${key}`;
}
/** scope: end */
