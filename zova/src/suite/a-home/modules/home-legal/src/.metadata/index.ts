// eslint-disable
/** model: begin */
export * from '../model/legal.ts';
import { IModelOptionsLegal } from '../model/legal.ts';
import 'zova-module-a-model';
declare module 'zova-module-a-model' {

    export interface IModelRecord {
      'home-legal:legal': IModelOptionsLegal;
    }


}
declare module 'zova-module-home-legal' {

        export interface ModelLegal {
          /** @internal */
          get scope(): ScopeModuleHomeLegal;
        }

        export interface ModelLegal {
          get $beanFullName(): 'home-legal.model.legal';
          get $onionName(): 'home-legal:legal';
          get $onionOptions(): IModelOptionsLegal;
        }
}
/** model: end */
/** model: begin */
import type { ModelLegal } from '../model/legal.ts';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordGeneral {
    'home-legal.model.legal': ModelLegal;
  }
}
/** model: end */
/** api: begin */
export * from '../api/homeLegal.ts';

import 'zova';
declare module 'zova' {


}
declare module 'zova-module-home-legal' {

        export interface ApiHomeLegal {
          /** @internal */
          get scope(): ScopeModuleHomeLegal;
        }

        export interface ApiHomeLegal {
          get $beanFullName(): 'home-legal.api.homeLegal';
          get $onionName(): 'home-legal:homeLegal';

        }
}
/** api: end */
/** api: begin */
import type { ApiHomeLegal } from '../api/homeLegal.ts';
export interface IModuleApi {
  'homeLegal': ApiHomeLegal;
}
/** api: end */
/** api: begin */

import 'zova';
declare module 'zova' {
  export interface IBeanRecordGeneral {
    'home-legal.api.homeLegal': ApiHomeLegal;
  }
}
/** api: end */
/** openapi: begin */
export * from '../api/openapi/index.ts';
/** openapi: end */
/** apiSchema: begin */
export * from '../apiSchema/homeLegal.ts';

import 'zova';
declare module 'zova' {


}
declare module 'zova-module-home-legal' {

        export interface ApiSchemaHomeLegal {
          /** @internal */
          get scope(): ScopeModuleHomeLegal;
        }

        export interface ApiSchemaHomeLegal {
          get $beanFullName(): 'home-legal.apiSchema.homeLegal';
          get $onionName(): 'home-legal:homeLegal';

        }
}
/** apiSchema: end */
/** apiSchema: begin */
import type { ApiSchemaHomeLegal } from '../apiSchema/homeLegal.ts';
export interface IModuleApiSchema {
  'homeLegal': ApiSchemaHomeLegal;
}
/** apiSchema: end */
/** apiSchema: begin */

import 'zova';
declare module 'zova' {
  export interface IBeanRecordGeneral {
    'home-legal.apiSchema.homeLegal': ApiSchemaHomeLegal;
  }
}
/** apiSchema: end */
/** controller: begin */
export * from '../component/legalConsentControl/controller.tsx';
export * from '../page/legal/controller.tsx';
export * from '../page/legalConsent/controller.tsx';

import 'zova';
declare module 'zova' {


}
declare module 'zova-module-home-legal' {

        export interface ControllerLegalConsentControl {
          /** @internal */
          get scope(): ScopeModuleHomeLegal;
        }

        export interface ControllerPageLegal {
          /** @internal */
          get scope(): ScopeModuleHomeLegal;
        }

        export interface ControllerPageLegalConsent {
          /** @internal */
          get scope(): ScopeModuleHomeLegal;
        }
}
/** controller: end */
/** controller: begin */
import type { ControllerLegalConsentControl } from '../component/legalConsentControl/controller.tsx';
import type { ControllerPageLegal } from '../page/legal/controller.tsx';
import type { ControllerPageLegalConsent } from '../page/legalConsent/controller.tsx';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordLocal {
    'home-legal.controller.legalConsentControl': ControllerLegalConsentControl;
'home-legal.controller.pageLegal': ControllerPageLegal;
'home-legal.controller.pageLegalConsent': ControllerPageLegalConsent;
  }
}
/** controller: end */
/** pages: begin */
export * from './page/legal.ts';
import { NSControllerPageLegal } from './page/legal.ts';
export * from './page/legalConsent.ts';
export * from '../routes.ts';
import { TypePagePathSchema } from 'zova-module-a-router';
import 'zova';
declare module 'zova-module-a-router' {
export interface IPagePathRecord {
  '/home/legal': TypePagePathSchema<undefined,NSControllerPageLegal.QueryInput>;
'/home/legal/legalConsent': TypePagePathSchema<undefined,undefined>;
}
export interface IPageNameRecord {

}
}
export const pagePathSchemas = {
'/home/legal': {
          query: NSControllerPageLegal.querySchema,
        },
};
export const pageNameSchemas = {

};
declare module 'zova-module-home-legal' {
  export interface ControllerPageLegal {
        $query: NSControllerPageLegal.QueryOutput;
      }
}
/** pages: end */

/** components: begin */
export * from './component/legalConsentControl.ts';
import { ZLegalConsentControl } from './component/legalConsentControl.ts';
export const components = {
  'legalConsentControl': ZLegalConsentControl,
};
import 'zova';
declare module 'zova' {
export interface IComponentRecord {
  'home-legal:legalConsentControl': ControllerLegalConsentControl;
}
export interface IZovaComponentRecord {
  'home-legal:legalConsentControl': typeof ZLegalConsentControl;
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
export class ScopeModuleHomeLegal extends BeanScopeBase {}

export interface ScopeModuleHomeLegal {
  util: BeanScopeUtil;
locale: TypeModuleLocales<(typeof locales)[TypeLocaleBase]>;
api: IModuleApi;
apiSchema: IModuleApiSchema;
}

import 'zova';
declare module 'zova' {
  export interface IBeanScopeRecord {
    'home-legal': ScopeModuleHomeLegal;
  }



  export interface IBeanScopeLocale {
    'home-legal': (typeof locales)[TypeLocaleBase];
  }


}

export function locale<K extends keyof (typeof locales)[TypeLocaleBase]>(key: K): `home-legal::${K}` {
  return `home-legal::${key}`;
}
/** scope: end */
