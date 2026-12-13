import type { VonaContext } from 'vona';

import type { TypeEventResolvePathData } from '../bean/event.resolvePath.ts';

export const SymbolStaticGetFullPathInner = Symbol('SymbolStaticGetFullPathInner');
export const SymbolResolveStaticSelection = Symbol('SymbolResolveStaticSelection');
export const SymbolStaticProxyDispatch = Symbol('SymbolStaticProxyDispatch');

export interface IStaticProxySelection {
  site: string;
  target: string;
}

export interface IStaticProxyDispatch extends IStaticProxySelection {
  url: string | undefined;
  pending: boolean;
  attempted: boolean;
  fallback: () => Promise<void>;
}

// Only undefined lets the lookup move on to the next listener. False means
// the normal resolver could handle the request and must run after admission.
export type TypeResolveStaticSelection = (
  ctx: VonaContext,
  data: TypeEventResolvePathData,
  getLocalPath: () => Promise<string | undefined>,
) => Promise<string | IStaticProxySelection | false | undefined>;

declare module 'vona' {
  export interface VonaContext {
    [SymbolStaticProxyDispatch]?: IStaticProxyDispatch;
  }

  export interface ContextState {
    staticFileServed?: boolean;
  }
}

declare module 'vona-module-a-meta' {
  export interface IMetaNameRecord {
    static: never;
  }
}
