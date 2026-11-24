// eslint-disable
/** controller: begin */
export * from '../component/layoutMine/controller.tsx';

import 'zova';
declare module 'zova' {


}
declare module 'zova-module-commerce-siteweb' {

        export interface ControllerLayoutMine {
          /** @internal */
          get scope(): ScopeModuleCommerceSiteweb;
        }
}
/** controller: end */
/** controller: begin */
import type { ControllerLayoutMine } from '../component/layoutMine/controller.tsx';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordLocal {
    'commerce-siteweb.controller.layoutMine': ControllerLayoutMine;
  }
}
/** controller: end */

/** components: begin */
export * from './component/layoutMine.ts';
import { ZLayoutMine } from './component/layoutMine.ts';
export const components = {
  'layoutMine': ZLayoutMine,
};
import 'zova';
declare module 'zova' {
export interface IComponentRecord {
  'commerce-siteweb:layoutMine': ControllerLayoutMine;
}
export interface IZovaComponentRecord {
  'commerce-siteweb:layoutMine': typeof ZLayoutMine;
}
}
/** components: end */
/** render: begin */
export * from '../component/layoutMine/render.locale.tsx';
export * from '../component/layoutMine/render.theme.tsx';
export * from '../component/layoutMine/render.tsx';
export * from '../component/layoutMine/render.user.tsx';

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
}
/** render: end */
/** render: begin */
import type { RenderLocale } from '../component/layoutMine/render.locale.tsx';
import type { RenderTheme } from '../component/layoutMine/render.theme.tsx';
import type { RenderLayoutMine } from '../component/layoutMine/render.tsx';
import type { RenderUser } from '../component/layoutMine/render.user.tsx';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordLocal {
    'commerce-siteweb.render.locale': RenderLocale;
'commerce-siteweb.render.theme': RenderTheme;
'commerce-siteweb.render.layoutMine': RenderLayoutMine;
'commerce-siteweb.render.user': RenderUser;
  }
}
/** render: end */
/** style: begin */
export * from '../component/layoutMine/style.ts';

import 'zova';
declare module 'zova' {


}
declare module 'zova-module-commerce-siteweb' {

        export interface StyleLayoutMine {
          /** @internal */
          get scope(): ScopeModuleCommerceSiteweb;
        }
}
/** style: end */
/** style: begin */
import type { StyleLayoutMine } from '../component/layoutMine/style.ts';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordLocal {
    'commerce-siteweb.style.layoutMine': StyleLayoutMine;
  }
}
/** style: end */
/** locale: begin */
import { locales } from './locales.ts';
/** locale: end */
/** scope: begin */
import { BeanScopeBase, type BeanScopeUtil, TypeModuleLocales, TypeLocaleBase } from 'zova';
import { Scope } from 'zova-module-a-bean';

@Scope()
export class ScopeModuleCommerceSiteweb extends BeanScopeBase {}

export interface ScopeModuleCommerceSiteweb {
  util: BeanScopeUtil;
locale: TypeModuleLocales<(typeof locales)[TypeLocaleBase]>;
}

import 'zova';
declare module 'zova' {
  export interface IBeanScopeRecord {
    'commerce-siteweb': ScopeModuleCommerceSiteweb;
  }



  export interface IBeanScopeLocale {
    'commerce-siteweb': (typeof locales)[TypeLocaleBase];
  }


}

export function locale<K extends keyof (typeof locales)[TypeLocaleBase]>(key: K): `commerce-siteweb::${K}` {
  return `commerce-siteweb::${key}`;
}
/** scope: end */
