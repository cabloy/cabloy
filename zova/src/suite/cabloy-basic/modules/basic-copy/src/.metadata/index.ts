// eslint-disable
/** controller: begin */
export * from '../component/copy/controller.tsx';

import 'zova';
declare module 'zova' {


}
declare module 'zova-module-basic-copy' {

        export interface ControllerCopy {
          /** @internal */
          get scope(): ScopeModuleBasicCopy;
        }
}
/** controller: end */
/** controller: begin */
import type { ControllerCopy } from '../component/copy/controller.tsx';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordLocal {
    'basic-copy.controller.copy': ControllerCopy;
  }
}
/** controller: end */

/** components: begin */
export * from './component/copy.ts';
import { ZCopy } from './component/copy.ts';
export const components = {
  'copy': ZCopy,
};
import 'zova';
declare module 'zova' {
export interface IComponentRecord {
  'basic-copy:copy': ControllerCopy;
}
export interface IZovaComponentRecord {
  'basic-copy:copy': typeof ZCopy;
}
}
/** components: end */
/** locale: begin */
import { locales } from './locales.ts';
/** locale: end */
/** scope: begin */
import { BeanScopeBase, type BeanScopeUtil, TypeModuleLocales, TypeLocaleBase } from 'zova';
import { Scope } from 'zova-module-a-bean';

@Scope()
export class ScopeModuleBasicCopy extends BeanScopeBase {}

export interface ScopeModuleBasicCopy {
  util: BeanScopeUtil;
locale: TypeModuleLocales<(typeof locales)[TypeLocaleBase]>;
}

import 'zova';
declare module 'zova' {
  export interface IBeanScopeRecord {
    'basic-copy': ScopeModuleBasicCopy;
  }



  export interface IBeanScopeLocale {
    'basic-copy': (typeof locales)[TypeLocaleBase];
  }


}

export function locale<K extends keyof (typeof locales)[TypeLocaleBase]>(key: K): `basic-copy::${K}` {
  return `basic-copy::${key}`;
}
/** scope: end */
