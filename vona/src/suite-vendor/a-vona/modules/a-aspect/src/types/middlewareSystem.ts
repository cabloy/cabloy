import type { Next, OmitNever, VonaContext } from 'vona';
import type {
  IOnionOptionsDeps,
  ServiceOnion,
  TypeOnionOptionsBaseSimple,
} from 'vona-module-a-onion';

export interface IMiddlewareSystemRecord {}

// A middleware may certify that it does not take ownership of or rewrite this request
// before a later middleware handles a confirmed file.
export const SymbolMiddlewareSystemPassesStatic = Symbol('SymbolMiddlewareSystemPassesStatic');
export const SymbolMiddlewareSystemStaticChain = Symbol('SymbolMiddlewareSystemStaticChain');

export interface IMiddlewareSystemStaticChain {
  findTarget<T extends keyof IMiddlewareSystemRecord>(
    from: keyof IMiddlewareSystemRecord,
    name: T,
  ):
    | {
        options: IMiddlewareSystemRecord[T];
        beanClass: Function;
        getBean: () => IMiddlewareSystemExecute;
      }
    | undefined;
  admitFallback?: () => Promise<boolean>;
}

declare module 'vona' {
  export interface VonaContext {
    [SymbolMiddlewareSystemStaticChain]?: IMiddlewareSystemStaticChain;
  }
}

export type TypeMiddlewareSystemPassesStatic = (
  ctx: VonaContext,
  options: IDecoratorMiddlewareSystemOptions,
) => boolean;

export interface IMiddlewareSystemExecute {
  execute(options: IDecoratorMiddlewareSystemOptions, next: Next): Promise<any>;
}

export interface IDecoratorMiddlewareSystemOptions
  // not use IApiPathRecord, because has no matched route
  extends TypeOnionOptionsBaseSimple<string>, IOnionOptionsDeps<keyof IMiddlewareSystemRecord> {}

declare module 'vona-module-a-onion' {
  export interface BeanOnion {
    middlewareSystem: ServiceOnion<IMiddlewareSystemRecord>;
  }
}

declare module 'vona' {
  export interface ConfigOnions {
    middlewareSystem: OmitNever<IMiddlewareSystemRecord>;
  }

  export interface IBeanSceneRecord {
    middlewareSystem: never;
  }
}
