// eslint-disable
import type { TypeEntityMeta,TypeModelsClassLikeGeneral,TypeSymbolKeyFieldsMore } from 'vona-module-a-orm';
import type { TypeEntityOptionsFields,TypeControllerOptionsActions } from 'vona-module-a-openapi';
import type { TableIdentity } from 'table-identity';
/** entity: begin */
export * from '../entity/legalAcceptance.tsx';
import type { IEntityOptionsLegalAcceptance } from '../entity/legalAcceptance.tsx';
import 'vona-module-a-orm';
declare module 'vona-module-a-orm' {

    export interface IEntityRecord {
      'home-legal:legalAcceptance': IEntityOptionsLegalAcceptance;
    }


}
declare module 'vona-module-home-legal' {

}
/** entity: end */
/** entity: begin */
import type { EntityLegalAcceptance } from '../entity/legalAcceptance.tsx';
export interface IModuleEntity {
  'legalAcceptance': EntityLegalAcceptanceMeta;
}
/** entity: end */
/** entity: begin */
export type EntityLegalAcceptanceTableName = 'homeLegalLegalAcceptance';
export type EntityLegalAcceptanceMeta=TypeEntityMeta<EntityLegalAcceptance,EntityLegalAcceptanceTableName>;
declare module 'vona-module-a-orm' {
  export interface ITableRecord {
    'homeLegalLegalAcceptance': EntityLegalAcceptanceMeta;
  }
}
declare module 'vona-module-home-legal' {

    export interface IEntityOptionsLegalAcceptance {
      fields?: TypeEntityOptionsFields<EntityLegalAcceptance, IEntityOptionsLegalAcceptance[TypeSymbolKeyFieldsMore]>;
    }
}
/** entity: end */
/** model: begin */
export * from '../model/legalAcceptance.ts';
import type { IModelOptionsLegalAcceptance } from '../model/legalAcceptance.ts';
import 'vona-module-a-orm';
declare module 'vona-module-a-orm' {

    export interface IModelRecord {
      'home-legal:legalAcceptance': IModelOptionsLegalAcceptance;
    }


}
declare module 'vona-module-home-legal' {

        export interface ModelLegalAcceptance {
          /** @internal */
          get scope(): ScopeModuleHomeLegal;
        }

          export interface ModelLegalAcceptance {
            get $beanFullName(): 'home-legal.model.legalAcceptance';
            get $onionName(): 'home-legal:legalAcceptance';
            get $onionOptions(): IModelOptionsLegalAcceptance;
          }
}
/** model: end */
/** model: begin */
import type { ModelLegalAcceptance } from '../model/legalAcceptance.ts';
export interface IModuleModel {
  'legalAcceptance': ModelLegalAcceptance;
}
/** model: end */
/** model: begin */

import 'vona';
declare module 'vona' {
  export interface IBeanRecordGeneral {
    'home-legal.model.legalAcceptance': ModelLegalAcceptance;
  }
}
/** model: end */
/** model: begin */
import type { IModelGetOptions, IModelMethodOptions, IModelSelectParams, TypeModelSelectAndCount, TypeModelRelationResult, TypeModelWhere, IModelInsertOptions, TypeModelMutateRelationData, IModelDeleteOptions, IModelUpdateOptions, IModelMutateOptions, IModelSelectCountParams, IModelIncrementParams, IModelSelectAggrParams, TypeModelAggrRelationResult, IModelSelectGroupParams, TypeModelGroupRelationResult } from 'vona-module-a-orm';
import { SymbolKeyEntity, SymbolKeyEntityMeta, SymbolKeyModelOptions } from 'vona-module-a-orm';
declare module 'vona-module-home-legal' {

  export interface ModelLegalAcceptance {
      [SymbolKeyEntity]: EntityLegalAcceptance;
      [SymbolKeyEntityMeta]: EntityLegalAcceptanceMeta;
      [SymbolKeyModelOptions]: IModelOptionsLegalAcceptance;
      get<T extends IModelGetOptions<EntityLegalAcceptance,ModelLegalAcceptance>>(where: TypeModelWhere<EntityLegalAcceptance>, options?: T): Promise<TypeModelRelationResult<EntityLegalAcceptance, ModelLegalAcceptance, T> | undefined>;
      /**
       * Retrieves one matching primary row with a pessimistic FOR UPDATE lock.
       * Requires an active transaction. The lock is released when that transaction completes.
       * Entity and query caches are bypassed.
       */
      getForUpdate<T extends IModelGetOptions<EntityLegalAcceptance,ModelLegalAcceptance>>(where: TypeModelWhere<EntityLegalAcceptance>, options?: T): Promise<TypeModelRelationResult<EntityLegalAcceptance, ModelLegalAcceptance, T> | undefined>;
      /**
       * Retrieves a primary row by ID with the same pessimistic FOR UPDATE lock semantics.
       * Requires an active transaction. The lock is released when that transaction completes.
       * Entity and query caches are bypassed.
       */
      getByIdForUpdate<T extends IModelGetOptions<EntityLegalAcceptance,ModelLegalAcceptance>>(id: TableIdentity, options?: T): Promise<TypeModelRelationResult<EntityLegalAcceptance, ModelLegalAcceptance, T> | undefined>;
      mget<T extends IModelGetOptions<EntityLegalAcceptance,ModelLegalAcceptance>>(ids: TableIdentity[], options?: T): Promise<TypeModelRelationResult<EntityLegalAcceptance, ModelLegalAcceptance, T>[]>;
      selectAndCount<T extends IModelSelectParams<EntityLegalAcceptance,ModelLegalAcceptance,ModelJoins>, ModelJoins extends TypeModelsClassLikeGeneral | undefined = undefined>(params?: T, options?: IModelMethodOptions, modelJoins?: ModelJoins): Promise<TypeModelSelectAndCount<EntityLegalAcceptance, ModelLegalAcceptance, T>>;
      select<T extends IModelSelectParams<EntityLegalAcceptance,ModelLegalAcceptance,ModelJoins>, ModelJoins extends TypeModelsClassLikeGeneral | undefined = undefined>(params?: T, options?: IModelMethodOptions, modelJoins?: ModelJoins): Promise<TypeModelRelationResult<EntityLegalAcceptance, ModelLegalAcceptance, T>[]>;
      insert<T extends IModelInsertOptions<EntityLegalAcceptance,ModelLegalAcceptance>>(data?: TypeModelMutateRelationData<EntityLegalAcceptance,ModelLegalAcceptance, T>, options?: T): Promise<TypeModelMutateRelationData<EntityLegalAcceptance,ModelLegalAcceptance, T, true>>;
      insertBulk<T extends IModelInsertOptions<EntityLegalAcceptance,ModelLegalAcceptance>>(items: TypeModelMutateRelationData<EntityLegalAcceptance,ModelLegalAcceptance, T>[], options?: T): Promise<TypeModelMutateRelationData<EntityLegalAcceptance,ModelLegalAcceptance, T, true>[]>;
      update<T extends IModelUpdateOptions<EntityLegalAcceptance,ModelLegalAcceptance>>(data: TypeModelMutateRelationData<EntityLegalAcceptance,ModelLegalAcceptance, T>, options?: T): Promise<TypeModelMutateRelationData<EntityLegalAcceptance,ModelLegalAcceptance, T>>;
      updateBulk<T extends IModelUpdateOptions<EntityLegalAcceptance,ModelLegalAcceptance>>(items: TypeModelMutateRelationData<EntityLegalAcceptance,ModelLegalAcceptance, T>[], options?: T): Promise<TypeModelMutateRelationData<EntityLegalAcceptance,ModelLegalAcceptance, T>[]>;
      delete<T extends IModelDeleteOptions<EntityLegalAcceptance,ModelLegalAcceptance>>(where?: TypeModelWhere<EntityLegalAcceptance>, options?: T): Promise<void>;
      deleteBulk<T extends IModelDeleteOptions<EntityLegalAcceptance,ModelLegalAcceptance>>(ids: TableIdentity[], options?: T): Promise<void>;
      mutate<T extends IModelMutateOptions<EntityLegalAcceptance,ModelLegalAcceptance>>(data?: TypeModelMutateRelationData<EntityLegalAcceptance,ModelLegalAcceptance, T>, options?: T): Promise<TypeModelMutateRelationData<EntityLegalAcceptance,ModelLegalAcceptance, T>>;
      mutateBulk<T extends IModelMutateOptions<EntityLegalAcceptance,ModelLegalAcceptance>>(items: TypeModelMutateRelationData<EntityLegalAcceptance,ModelLegalAcceptance, T>[], options?: T): Promise<TypeModelMutateRelationData<EntityLegalAcceptance,ModelLegalAcceptance, T>[]>;
      count<T extends IModelSelectCountParams<EntityLegalAcceptance,ModelLegalAcceptance,ModelJoins>, ModelJoins extends TypeModelsClassLikeGeneral | undefined = undefined>(params?: T, options?: IModelMethodOptions, modelJoins?: ModelJoins): Promise<string | undefined>;
      increment<T extends IModelIncrementParams<EntityLegalAcceptance,ModelLegalAcceptance,ModelJoins>, ModelJoins extends TypeModelsClassLikeGeneral | undefined = undefined>(params?: T, options?: IModelMethodOptions, modelJoins?: ModelJoins): Promise<number>;
      decrement<T extends IModelIncrementParams<EntityLegalAcceptance,ModelLegalAcceptance,ModelJoins>, ModelJoins extends TypeModelsClassLikeGeneral | undefined = undefined>(params?: T, options?: IModelMethodOptions, modelJoins?: ModelJoins): Promise<number>;
      aggregate<T extends IModelSelectAggrParams<EntityLegalAcceptance,ModelLegalAcceptance,ModelJoins>, ModelJoins extends TypeModelsClassLikeGeneral | undefined = undefined>(params?: T, options?: IModelMethodOptions, modelJoins?: ModelJoins): Promise<TypeModelAggrRelationResult<T>>;
      group<T extends IModelSelectGroupParams<EntityLegalAcceptance,ModelLegalAcceptance,ModelJoins>, ModelJoins extends TypeModelsClassLikeGeneral | undefined = undefined>(params?: T, options?: IModelMethodOptions, modelJoins?: ModelJoins): Promise<TypeModelGroupRelationResult<EntityLegalAcceptance, T>[]>;
      getById<T extends IModelGetOptions<EntityLegalAcceptance,ModelLegalAcceptance>>(id: TableIdentity, options?: T): Promise<TypeModelRelationResult<EntityLegalAcceptance, ModelLegalAcceptance, T> | undefined>;
updateById<T extends IModelUpdateOptions<EntityLegalAcceptance,ModelLegalAcceptance>>(id: TableIdentity, data: TypeModelMutateRelationData<EntityLegalAcceptance,ModelLegalAcceptance, T>, options?: T): Promise<TypeModelMutateRelationData<EntityLegalAcceptance,ModelLegalAcceptance, T>>;
deleteById<T extends IModelDeleteOptions<EntityLegalAcceptance,ModelLegalAcceptance>>(id: TableIdentity, options?: T): Promise<void>;
    }
}
declare module 'vona-module-a-orm' {
  export interface IModelClassRecord {
    'home-legal:legalAcceptance': ModelLegalAcceptance;
  }
}
/** model: end */
/** dto: begin */
export * from '../dto/legalAcceptanceReceipt.tsx';
export * from '../dto/legalDocument.tsx';
export * from '../dto/legalDocumentResult.tsx';
export * from '../dto/legalPublication.tsx';
export * from '../dto/legalStatus.tsx';
import type { IDtoOptionsLegalAcceptanceReceipt } from '../dto/legalAcceptanceReceipt.tsx';
import type { IDtoOptionsLegalDocument } from '../dto/legalDocument.tsx';
import type { IDtoOptionsLegalDocumentResult } from '../dto/legalDocumentResult.tsx';
import type { IDtoOptionsLegalPublication } from '../dto/legalPublication.tsx';
import type { IDtoOptionsLegalStatus } from '../dto/legalStatus.tsx';
import 'vona-module-a-web';
declare module 'vona-module-a-web' {

    export interface IDtoRecord {
      'home-legal:legalAcceptanceReceipt': IDtoOptionsLegalAcceptanceReceipt;
'home-legal:legalDocument': IDtoOptionsLegalDocument;
'home-legal:legalDocumentResult': IDtoOptionsLegalDocumentResult;
'home-legal:legalPublication': IDtoOptionsLegalPublication;
'home-legal:legalStatus': IDtoOptionsLegalStatus;
    }


}
declare module 'vona-module-home-legal' {

}
/** dto: end */
/** dto: begin */
import type { DtoLegalAcceptanceReceipt } from '../dto/legalAcceptanceReceipt.tsx';
import type { DtoLegalDocument } from '../dto/legalDocument.tsx';
import type { DtoLegalDocumentResult } from '../dto/legalDocumentResult.tsx';
import type { DtoLegalPublication } from '../dto/legalPublication.tsx';
import type { DtoLegalStatus } from '../dto/legalStatus.tsx';
declare module 'vona-module-home-legal' {

    export interface IDtoOptionsLegalAcceptanceReceipt {
      fields?: TypeEntityOptionsFields<DtoLegalAcceptanceReceipt, IDtoOptionsLegalAcceptanceReceipt[TypeSymbolKeyFieldsMore]>;
    }

    export interface IDtoOptionsLegalDocument {
      fields?: TypeEntityOptionsFields<DtoLegalDocument, IDtoOptionsLegalDocument[TypeSymbolKeyFieldsMore]>;
    }

    export interface IDtoOptionsLegalDocumentResult {
      fields?: TypeEntityOptionsFields<DtoLegalDocumentResult, IDtoOptionsLegalDocumentResult[TypeSymbolKeyFieldsMore]>;
    }

    export interface IDtoOptionsLegalPublication {
      fields?: TypeEntityOptionsFields<DtoLegalPublication, IDtoOptionsLegalPublication[TypeSymbolKeyFieldsMore]>;
    }

    export interface IDtoOptionsLegalStatus {
      fields?: TypeEntityOptionsFields<DtoLegalStatus, IDtoOptionsLegalStatus[TypeSymbolKeyFieldsMore]>;
    }
}
/** dto: end */
/** controller: begin */
export * from '../controller/legal.ts';
import type { IControllerOptionsLegal } from '../controller/legal.ts';
import 'vona-module-a-web';
declare module 'vona-module-a-web' {

    export interface IControllerRecord {
      'home-legal:legal': IControllerOptionsLegal;
    }


}
declare module 'vona-module-home-legal' {

        export interface ControllerLegal {
          /** @internal */
          get scope(): ScopeModuleHomeLegal;
        }

          export interface ControllerLegal {
            get $beanFullName(): 'home-legal.controller.legal';
            get $onionName(): 'home-legal:legal';
            get $onionOptions(): IControllerOptionsLegal;
          }
}
/** controller: end */
/** controller: begin */
// @ts-ignore ignore
import type { ControllerLegal } from '../controller/legal.ts';
declare module 'vona-module-home-legal' {

    export interface IControllerOptionsLegal {
      actions?: TypeControllerOptionsActions<ControllerLegal>;
    }
}
declare module 'vona-module-a-web' {
  export interface IApiPathGetRecord{
        '/home/legal/publication': undefined;
'/home/legal/termsService/:version/:locale': undefined;
'/home/legal/privacyPolicy/:version/:locale': undefined;
    }

}

/** controller: end */
/** service: begin */
export * from '../service/legal.ts';
export * from '../service/pendingSignin.ts';

import 'vona-module-a-bean';
declare module 'vona-module-a-bean' {

    export interface IServiceRecord {
      'home-legal:legal': never;
'home-legal:pendingSignin': never;
    }


}
declare module 'vona-module-home-legal' {

        export interface ServiceLegal {
          /** @internal */
          get scope(): ScopeModuleHomeLegal;
        }

          export interface ServiceLegal {
            get $beanFullName(): 'home-legal.service.legal';
            get $onionName(): 'home-legal:legal';
          }

        export interface ServicePendingSignin {
          /** @internal */
          get scope(): ScopeModuleHomeLegal;
        }

          export interface ServicePendingSignin {
            get $beanFullName(): 'home-legal.service.pendingSignin';
            get $onionName(): 'home-legal:pendingSignin';
          }
}
/** service: end */
/** service: begin */
import type { ServiceLegal } from '../service/legal.ts';
import type { ServicePendingSignin } from '../service/pendingSignin.ts';
export interface IModuleService {
  'legal': ServiceLegal;
'pendingSignin': ServicePendingSignin;
}
/** service: end */
/** service: begin */

import 'vona';
declare module 'vona' {
  export interface IBeanRecordGeneral {
    'home-legal.service.legal': ServiceLegal;
'home-legal.service.pendingSignin': ServicePendingSignin;
  }
}
/** service: end */
/** cacheRedis: begin */
export * from '../bean/cacheRedis.pendingSignin.ts';

import { type IDecoratorCacheRedisOptions } from 'vona-module-a-cache';
declare module 'vona-module-a-cache' {

    export interface ICacheRedisRecord {
      'home-legal:pendingSignin': IDecoratorCacheRedisOptions;
    }


}
declare module 'vona-module-home-legal' {

        export interface CacheRedisPendingSignin {
          /** @internal */
          get scope(): ScopeModuleHomeLegal;
        }

          export interface CacheRedisPendingSignin {
            get $beanFullName(): 'home-legal.cacheRedis.pendingSignin';
            get $onionName(): 'home-legal:pendingSignin';
            get $onionOptions(): IDecoratorCacheRedisOptions;
          }
}
/** cacheRedis: end */
/** cacheRedis: begin */
import type { CacheRedisPendingSignin } from '../bean/cacheRedis.pendingSignin.ts';
export interface IModuleCacheRedis {
  'pendingSignin': CacheRedisPendingSignin;
}
/** cacheRedis: end */
/** eventListener: begin */
export * from '../bean/eventListener.signinGate.ts';

import { type IDecoratorEventListenerOptions } from 'vona-module-a-event';
declare module 'vona-module-a-event' {

    export interface IEventListenerRecord {
      'home-legal:signinGate': IDecoratorEventListenerOptions;
    }


}
declare module 'vona-module-home-legal' {

        export interface EventListenerSigninGate {
          /** @internal */
          get scope(): ScopeModuleHomeLegal;
        }

          export interface EventListenerSigninGate {
            get $beanFullName(): 'home-legal.eventListener.signinGate';
            get $onionName(): 'home-legal:signinGate';
            get $onionOptions(): IDecoratorEventListenerOptions;
          }
}
/** eventListener: end */
/** meta: begin */
export * from '../bean/meta.index.ts';
export * from '../bean/meta.redlock.ts';
export * from '../bean/meta.version.ts';
import type { IMetaOptionsIndex } from 'vona-module-a-index';
import 'vona-module-a-meta';
declare module 'vona-module-a-meta' {

    export interface IMetaRecord {
      'home-legal:index': IMetaOptionsIndex;
'home-legal:redlock': never;
'home-legal:version': never;
    }


}
declare module 'vona-module-home-legal' {

        export interface MetaIndex {
          /** @internal */
          get scope(): ScopeModuleHomeLegal;
        }

          export interface MetaIndex {
            get $beanFullName(): 'home-legal.meta.index';
            get $onionName(): 'home-legal:index';
            get $onionOptions(): IMetaOptionsIndex;
          }

        export interface MetaRedlock {
          /** @internal */
          get scope(): ScopeModuleHomeLegal;
        }

          export interface MetaRedlock {
            get $beanFullName(): 'home-legal.meta.redlock';
            get $onionName(): 'home-legal:redlock';
          }

        export interface MetaVersion {
          /** @internal */
          get scope(): ScopeModuleHomeLegal;
        }

          export interface MetaVersion {
            get $beanFullName(): 'home-legal.meta.version';
            get $onionName(): 'home-legal:version';
          }
}
/** meta: end */
/** meta redlock: begin */
import type { MetaRedlock } from '../bean/meta.redlock.ts';
/** meta redlock: end */
/** config: begin */
export * from '../config/config.ts';
import type { config } from '../config/config.ts';
/** config: end */
/** locale: begin */
import { locales } from './locales.ts';
/** locale: end */
/** scope: begin */
import { BeanScopeBase, type BeanScopeUtil, type TypeModuleConfig, type TypeModuleLocales, type TypeLocaleBase } from 'vona';
import { Scope } from 'vona-module-a-bean';

@Scope()
export class ScopeModuleHomeLegal extends BeanScopeBase {}

export interface ScopeModuleHomeLegal {
  util: BeanScopeUtil;
config: TypeModuleConfig<typeof config>;
locale: TypeModuleLocales<(typeof locales)[TypeLocaleBase]>;
entity: IModuleEntity;
model: IModuleModel;
service: IModuleService;
cacheRedis: IModuleCacheRedis;
redlock: MetaRedlock;
}

import 'vona';
declare module 'vona' {
  export interface IBeanScopeRecord {
    'home-legal': ScopeModuleHomeLegal;
  }

  export interface IBeanScopeContainer {
    homeLegal: ScopeModuleHomeLegal;
  }

  export interface IBeanScopeConfig {
    'home-legal': ReturnType<typeof config>;
  }

  export interface IBeanScopeLocale {
    'home-legal': (typeof locales)[TypeLocaleBase];
  }


}
/** scope: end */
