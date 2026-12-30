import type http from 'node:http';
import type { IInstanceRecord, ILocaleMagic, OmitNever } from 'vona';
import type {
  IOnionOptionsEnable,
  IOnionOptionsMatch,
  ServiceOnion,
  TypeOnionOptionsMatchRule,
} from 'vona-module-a-onion';

import type { ZovaConfigEnv } from './env.ts';

export type TypeSsrSitePerformAction = (data: ISsrSitePerformActionOptions) => Promise<any>;
export type TypeSsrSitePerformActionMethod = 'get' | 'post' | 'delete' | 'put' | 'patch';

export interface ISsrSitePerformActionOptions {
  method: TypeSsrSitePerformActionMethod;
  path: string;
  query?: object;
  body?: any;
  headers?: object;
}

export interface ISsrRenderOptionsBase {
  params?: unknown;
  query?: unknown;
}

export interface ISsrHandlerRenderOptionsBase {
  req: http.IncomingMessage;
  res: http.ServerResponse<http.IncomingMessage>;
}

export interface ISsrHandlerRenderOptions extends ISsrHandlerRenderOptionsBase {
  returnHtml?: boolean;
}

export interface ISsrHandlerRenderOptionsInner extends ISsrHandlerRenderOptionsBase {
  performAction?: TypeSsrSitePerformAction;
  state?: SSRContextState;
}

export interface SSRContextState {
  envClient?: ZovaConfigEnv;
  pagePathFull?: string;
  pagePath?: string;
  pageData?: unknown;
}

export interface ISsrSiteIdRecord {}

export interface ISsrSitePublicPathRecord {}

export interface ISsrSiteRecord {}

export interface ISsrSiteDiagnosticsOptions {
  buildCommand?: string;
}

export type TypeSsrSiteDevMode = 'proxy' | 'embedded';

export interface ISsrSiteDevOptions {
  /** Keep the legacy external Zova dev-server proxy as the default. */
  mode?: TypeSsrSiteDevMode;
  /** External Zova SSR dev-server origin used by proxy mode. */
  host?: string;
  /** Zova flavor used by an embedded runtime, for example cabloyBasicWeb. */
  flavor?: string;
  /** Zova project root used by an embedded runtime. */
  projectPath?: string;
  /** Optional module exporting createEmbeddedSsrDevRuntime(). */
  runtimeModule?: string;
  /** Site-specific Vite HMR path. */
  hmrPath?: string;
}

export type TypeMergePagesAndPagesData<Pages extends {} = {}, PagesData extends {} = {}> = {
  // @ts-ignore: ignore
  [K in keyof Pages]: Pages[K] & { data?: PagesData[K] };
};

export interface IDecoratorSsrSiteOptions<
  Pages extends {} = {},
  PagesData extends {} = {},
  Icons extends {} = {},
>
  extends
    IOnionOptionsEnable,
    IOnionOptionsMatch<TypeOnionOptionsMatchRule<keyof IInstanceRecord>> {
  siteId: keyof ISsrSiteIdRecord;
  title: string | ILocaleMagic;
  publicPath: keyof ISsrSitePublicPathRecord;
  bundlePath: string;
  diagnostics?: ISsrSiteDiagnosticsOptions;
  envServer?: ZovaConfigEnv;
  envClient?: ZovaConfigEnv;
  apiType: 'performAction' | 'api' | 'dev';
  dev: ISsrSiteDevOptions;
  pages: TypeMergePagesAndPagesData<Pages, PagesData>;
  icons: Icons;
}

declare module 'vona-module-a-openapiutils' {
  export interface IMcpSsrSiteRecord extends ISsrSiteRecord {}
}

declare module 'vona-module-a-onion' {
  export interface BeanOnion {
    ssrSite: ServiceOnion<ISsrSiteRecord>;
  }
}

declare module 'vona' {
  export interface ConfigOnions {
    ssrSite: OmitNever<ISsrSiteRecord>;
  }

  export interface IBeanSceneRecord {
    ssrSite: never;
  }
}
