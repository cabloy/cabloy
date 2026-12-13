import type { Next, VonaContext } from 'vona';
import type {
  IDecoratorMiddlewareSystemOptions,
  IMiddlewareSystemExecute,
} from 'vona-module-a-aspect';

import staticCache from '@cabloy/koa-static-cache';
import { isObject, isString } from '@cabloy/utils';
import range from 'koa-range';
import { LRUCache } from 'lru-cache';
import assert from 'node:assert';
import { existsSync, mkdirSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { BeanBase, compose } from 'vona';
import { MiddlewareSystem, SymbolMiddlewareSystemStaticChain } from 'vona-module-a-aspect';

import type {
  IStaticProxyDispatch,
  IStaticProxySelection,
  TypeResolveStaticSelection,
} from '../types/static.ts';

import { __ThisModule__ } from '../.metadata/this.ts';
import { lookupStaticCache } from '../lib/staticCacheLookup.ts';
import {
  SymbolResolveStaticSelection,
  SymbolStaticGetFullPathInner,
  SymbolStaticProxyDispatch,
} from '../types/static.ts';

const SymbolStaticProof = Symbol('SymbolStaticProof');
const SymbolStaticFileServing = Symbol('SymbolStaticFileServing');
const admissionDenied = Symbol('static admission denied');

declare module 'vona' {
  export interface VonaContext {
    [SymbolStaticProof]?: IStaticProof;
    [SymbolStaticFileServing]?: IStaticProof & IStaticFileSelection;
  }
}

interface IStaticMount {
  options: IMiddlewareSystemOptionsStatic & { dir: string; prefix: string; files?: unknown };
  cache?: LRUCache<string, { path?: string; mtime?: Date; buffer?: Buffer }>;
}

interface IStaticFileSelection {
  file: string;
  cached: boolean;
}

type IStaticProof = {
  mount: IStaticMount;
  index: number;
  key: string;
  method: string;
  url: string | undefined;
  pathname: string;
  host: string;
  instance: VonaContext['instance'];
} & (IStaticFileSelection | { proxy: IStaticProxySelection });

interface IStaticDirItem {
  prefix: string;
  dir: string;
}

export interface IMiddlewareSystemOptionsStatic extends IDecoratorMiddlewareSystemOptions {
  apiStaticPrefix: string;
  dir?: string;
  dirs: (string | IStaticDirItem)[];
  // support lazy load
  dynamic: boolean;
  preload: boolean;
  buffer?: boolean;
  maxFiles: number;
  maxAge?: number;
  alias: Record<string, string>;
  getFullPath: typeof getFullPath;
}

@MiddlewareSystem<IMiddlewareSystemOptionsStatic>({
  dependencies: 'a-security:securities',
  apiStaticPrefix: '/api/static/',
  dirs: [],
  dynamic: true,
  preload: false,
  maxFiles: 1000,
  alias: {
    '/favicon.ico': '/api/static/home/index/img/vona.png',
  },
  getFullPath,
  // maxAge: undefined,
  // buffer: false,
  // dir: '',
  // prefix: '/', // should be always '/', so as to support ssr site
})
export class MiddlewareSystemStatic extends BeanBase implements IMiddlewareSystemExecute {
  private _composer: any;
  private _mounts?: IStaticMount[];

  async prepareStaticProof(ctx: VonaContext, options: IMiddlewareSystemOptionsStatic) {
    const proof = await this._findProof(ctx, options);
    if (!proof) return false;
    ctx[SymbolStaticProof] = proof;
    return true;
  }

  async execute(options: IMiddlewareSystemOptionsStatic, next: Next) {
    const ctx = this.ctx;
    const proof = ctx[SymbolStaticProof];
    const admitFallback = ctx[SymbolMiddlewareSystemStaticChain]?.admitFallback;
    if (!proof || !admitFallback) return this._getComposer(options)(ctx, next);
    delete ctx[SymbolStaticProof];
    const current = await this._findProof(ctx, options);
    if (!current || !sameSelection(proof, current)) {
      if (await admitFallback()) return this._getComposer(options)(ctx, next);
      return;
    }
    this._getComposer(options);
    // All earlier mounts declined. Start at the mount selected by the proof.
    const cached = current.mount.cache?.peek(current.key);
    if ('proxy' in current) {
      if (!cached) return this._serveProxy(ctx, current, current.proxy, admitFallback, next);
    } else if (current.cached ? cached?.path === current.file : !cached) {
      ctx[SymbolStaticFileServing] = current;
      let missed = false;
      try {
        await this._rangeMiddleware(ctx, () =>
          this._servingMounts![current.index](ctx, async () => {
            missed = true;
          }),
        );
      } finally {
        delete ctx[SymbolStaticFileServing];
      }
      // koa-range may return 416 before invoking the selected mount.
      if (!missed) return;
    }
    if (await admitFallback()) return this._getComposer(options)(ctx, next);
  }

  private async _serveProxy(
    ctx: VonaContext,
    proof: IStaticProof,
    proxy: IStaticProxySelection,
    admitFallback: () => Promise<boolean>,
    next: Next,
  ) {
    const dispatch: IStaticProxyDispatch = {
      ...proxy,
      url: proof.url,
      pending: true,
      attempted: false,
      fallback: async () => {
        if (!(await admitFallback())) throw admissionDenied;
        dispatch.pending = false;
      },
    };
    const [selected, ...remaining] = this._servingMounts!.slice(proof.index);
    let fellThrough = false;
    ctx[SymbolStaticProxyDispatch] = dispatch;
    try {
      await this._rangeMiddleware(ctx, () =>
        selected(ctx, async () => {
          if (dispatch.pending) await dispatch.fallback();
          return compose(remaining)(ctx, async () => {
            fellThrough = true;
          });
        }),
      );
      // A malformed Range can short-circuit before any proxy attempt.
      if (dispatch.pending && !dispatch.attempted) await dispatch.fallback();
    } catch (error) {
      // Unwind koa-range so it cannot turn a denial body into a 206.
      if (error !== admissionDenied) throw error;
    } finally {
      delete ctx[SymbolStaticProxyDispatch];
    }
    if (fellThrough) return next();
  }

  private async _findProof(
    ctx: VonaContext,
    options: IMiddlewareSystemOptionsStatic,
  ): Promise<IStaticProof | undefined> {
    if (
      (ctx.method !== 'GET' && ctx.method !== 'HEAD') ||
      !this.app.meta.appReady ||
      this.app.meta.appClose ||
      !ctx.instance ||
      ctx.instance.disabled ||
      ctx.instanceName == null ||
      !this.app.meta.appReadyInstances[ctx.instanceName]
    ) {
      return;
    }
    const request = {
      method: ctx.method,
      url: ctx.req.url,
      pathname: ctx.path,
      host: ctx.host,
      instance: ctx.instance,
    };
    try {
      const mounts = this._getMounts(options);
      for (const [index, mount] of mounts.entries()) {
        const { key, candidate } = await lookupStaticCache(ctx, mount.options);
        if (key === undefined) continue;
        if (mount.options.preload !== false || (mount.options.files && !mount.cache)) return;
        const cached = mount.cache?.peek(key);
        if (cached) {
          if (
            !cached.path ||
            !cached.mtime ||
            (!cached.buffer && !(await isRegularFile(cached.path)))
          ) {
            return;
          }
          return { ...request, mount, index, key, file: cached.path, cached: true };
        }
        if (!candidate) continue;
        const { dir, filename } = candidate;
        const resolver = mount.options.getFullPath;
        let selection: string | IStaticProxySelection | false | undefined;
        if (resolver === getFullPath) {
          selection = await findStaticSelection(ctx, dir, filename, mount.options);
        } else if (!resolver) {
          selection = path.join(dir, filename);
          if (!selection.startsWith(dir)) continue;
        } else {
          return;
        }
        if (selection === false) return;
        if (selection && typeof selection !== 'string') {
          return { ...request, mount, index, key, proxy: selection };
        }
        if (selection && (await isRegularFile(selection))) {
          return { ...request, mount, index, key, file: selection, cached: false };
        }
      }
    } catch {
      // An inconclusive preflight must not replace admission or surface a serving error early.
    }
  }

  _getComposer(options: IMiddlewareSystemOptionsStatic) {
    if (!this._composer) {
      const middlewares = this._createMiddlewares(options);
      this._composer = compose(middlewares);
    }
    return this._composer;
  }

  private _getMounts(options: IMiddlewareSystemOptionsStatic) {
    if (this._mounts) return this._mounts;
    options = Object.assign(
      {
        maxAge: this.app.meta.isProd ? 31536000 : 0,
        buffer: !!this.app.meta.isProd,
        dir: this.app.config.server.publicDir,
        prefix: '/',
      },
      options,
    );

    const mounts = (options.dirs || []).concat(options.dir!).map(dirObj => {
      assert(
        isObject(dirObj) || isString(dirObj),
        '`config.static.dir` must be `string | Array<string|object>`.',
      );
      const newOptions = {
        ...options,
        ...(isString(dirObj) ? { dir: dirObj } : dirObj),
      } as IStaticMount['options'];
      assert(isString(newOptions.dir), '`config.static.dir` must specify a directory.');
      const cache =
        newOptions.dynamic && !newOptions.files
          ? new LRUCache<string, { path?: string; mtime?: Date; buffer?: Buffer }>({
              max: newOptions.maxFiles,
            })
          : undefined;
      if (cache) newOptions.files = cache;
      return { options: newOptions, cache };
    });
    this._mounts = mounts;
    return mounts;
  }

  private _rangeMiddleware = (ctx: VonaContext, next: Next) => {
    if (
      this._mounts?.some(({ options }) => options.prefix && ctx.path.startsWith(options.prefix))
    ) {
      return range(ctx, next);
    }
    return next();
  };

  private _servingMounts?: ((ctx: VonaContext, next: Next) => Promise<void>)[];

  _createMiddlewares(options: IMiddlewareSystemOptionsStatic) {
    this._servingMounts = this._getMounts(options).map(mount => {
      const newOptions = { ...mount.options };
      // ensure directory exists
      if (!existsSync(newOptions.dir)) {
        mkdirSync(newOptions.dir, { recursive: true });
      }

      const resolvePath = newOptions.getFullPath;
      newOptions.getFullPath = async function (ctx, dir, filename, options) {
        const selection = ctx[SymbolStaticFileServing];
        if (selection?.mount === mount) return selection.file;
        if (!resolvePath) {
          const fullPath = path.join(dir, filename);
          return fullPath.startsWith(dir) ? fullPath : undefined;
        }
        const result = await resolvePath.call(this, ctx, dir, filename, options);
        // A resolver can render SSR or proxy a response instead of returning a file.
        if (result === true) ctx.state.staticFileServed = false;
        return result;
      };
      const serve = staticCache(newOptions);
      return async (ctx: VonaContext, next: Next) => {
        let fellThrough = false;
        await serve(ctx, async () => {
          fellThrough = true;
          return next();
        });
        if (!fellThrough && ctx.state.staticFileServed !== false) {
          ctx.state.staticFileServed = true;
        }
      };
    });
    return [this._rangeMiddleware, ...this._servingMounts];
  }
}

function sameSelection(a: IStaticProof, b: IStaticProof) {
  if (
    a.mount !== b.mount ||
    a.key !== b.key ||
    a.method !== b.method ||
    a.url !== b.url ||
    a.pathname !== b.pathname ||
    a.host !== b.host ||
    a.instance !== b.instance
  ) {
    return false;
  }
  if ('proxy' in a) {
    return 'proxy' in b && a.proxy.site === b.proxy.site && a.proxy.target === b.proxy.target;
  }
  return 'file' in b && a.file === b.file;
}

async function isRegularFile(filename: string) {
  try {
    return (await stat(filename)).isFile();
  } catch {
    // The serving cache also declines stat failures.
    return false;
  }
}

async function findStaticSelection(
  ctx: VonaContext,
  dir: string,
  filename: string,
  options: IMiddlewareSystemOptionsStatic,
) {
  filename = filename.replaceAll('\\', '/');
  const getLocalPath = () => _getFullPathInner(ctx, dir, filename, options);
  const listeners = ctx.app
    .scope(__ThisModule__)
    .event.resolvePath.getListenersWithoutRuntimeHandlers();
  if (!listeners) return false;
  for (const [index, { beanOptions }] of listeners.entries()) {
    const beanClass = ctx.app.bean._getBeanClassForLookup(beanOptions.beanFullName);
    if (
      !beanClass ||
      beanClass !== beanOptions.beanClass ||
      !Object.hasOwn(beanClass, SymbolResolveStaticSelection)
    ) {
      return false;
    }
    const resolve = (beanClass as { [SymbolResolveStaticSelection]?: TypeResolveStaticSelection })[
      SymbolResolveStaticSelection
    ];
    if (!resolve) return false;
    const result = await resolve(ctx, { dir, filename, options }, getLocalPath);
    // A proxy exemption must not execute other listeners before its selected Site.
    if (result && typeof result === 'object' && index !== 0) return false;
    if (result !== undefined) return result;
  }
  return getLocalPath();
}

async function getFullPath(
  ctx: VonaContext,
  dir: string,
  filename: string,
  options: IMiddlewareSystemOptionsStatic,
): Promise<string | true | undefined> {
  filename = filename.replaceAll('\\', '/');
  if (process.env.META_MODE === 'dev' || ctx[SymbolStaticProxyDispatch]?.pending) {
    ctx[SymbolStaticGetFullPathInner] = () => {
      return _getFullPathInner(ctx, dir, filename, options);
    };
  }
  const scopeSelf = ctx.app.scope(__ThisModule__);
  return scopeSelf.event.resolvePath.emit(
    { dir, filename, options },
    ({ dir, filename, options }) => {
      return _getFullPathInner(ctx, dir, filename, options);
    },
  );
}

async function _getFullPathInner(
  ctx: VonaContext,
  dir: string,
  filename: string,
  options: IMiddlewareSystemOptionsStatic,
): Promise<string | undefined> {
  // trim prefix
  if (options.apiStaticPrefix !== '/') {
    const filePrefix = path.posix.normalize(options.apiStaticPrefix.replace(/^\//, ''));
    if (filename.indexOf(filePrefix) !== 0) {
      return;
      // cannot throw error
      // throw new Error(`invalid filename: ${filename}`);
    }
    filename = filename.slice(filePrefix.length);
  }
  // check
  const parts = filename.split('/');
  const wordFirst = parts.shift();
  // public
  if (wordFirst === 'public') {
    const fullPath = path.normalize(path.join(dir, parts.join(path.sep)));
    // files that can be accessd should be under options.dir
    if (fullPath.indexOf(dir) !== 0) throw new Error(`unsafe filename: ${filename}`);
    return fullPath;
  }
  // static
  const moduleRelativeName = `${wordFirst}-${parts.shift()}`;
  const module = ctx.app.meta.modules[moduleRelativeName];
  if (!module) {
    return;
    // cannot throw error
    // throw new Error(`invalid filename: ${filename}`);
  }
  const fullPath = ctx.app.util.getAssetPathPhysical(
    moduleRelativeName,
    'static',
    parts.join(path.sep),
  );
  return fullPath;
}
