import type { IModuleMain, Next, VonaApplication, VonaContext } from 'vona';
import type {
  IDecoratorMiddlewareSystemOptions,
  IMiddlewareSystemExecute,
  IMiddlewareSystemStaticChain,
  IMiddlewareSystemRecord,
  TypeMiddlewareSystemPassesStatic,
} from 'vona-module-a-aspect';
import type { IOnionSlice } from 'vona-module-a-onion';

import Router from 'find-my-way';
import { BeanSimple, compose } from 'vona';
import {
  SymbolCacheComposeMiddlewareSystems,
  SymbolMiddlewareSystemPassesStatic,
  SymbolMiddlewareSystemStaticChain,
} from 'vona-module-a-aspect';
import { SymbolRouterMiddleware } from 'vona-module-a-executor';

import { __ThisModule__ } from './.metadata/this.ts';

const SymbolRouter = Symbol('SymbolRouter');

export class Main extends BeanSimple implements IModuleMain {
  private [SymbolRouter]: Router.Instance<Router.HTTPVersion.V1>;

  async moduleLoading() {}
  async moduleLoaded() {
    const config = this.app.scope(__ThisModule__).config;
    const self = this;
    // router
    Object.defineProperty(this.app, 'router', {
      get() {
        if (!self[SymbolRouter]) {
          self[SymbolRouter] = Router(config.router);
        }
        return self[SymbolRouter];
      },
    });
    // register controllers
    for (const controller of this.bean.onion.controller.getOnionsEnabledCached()) {
      this.bean.router.registerController(controller.beanOptions.beanFullName);
    }
    // middleware: system
    this.app.use((ctx, next) => {
      const app = this.app;
      const chain = (app.meta[SymbolCacheComposeMiddlewareSystems] ??= composeMiddlewareSystems(
        app,
        app.bean.onion.middlewareSystem.getOnionsEnabled(),
      ));
      return chain(ctx, next);
    });
    // middleware: router
    this.app[SymbolRouterMiddleware] = routerMiddleware(this[SymbolRouter]);
    this.app.use(this.app[SymbolRouterMiddleware]);
  }

  async configLoaded(_config: any) {}
}

function routerMiddleware(router: Router.Instance<Router.HTTPVersion.V1>) {
  return function (ctx: VonaContext) {
    return new Promise((resolve, reject) => {
      (router as any).lookup(ctx.req, ctx.res, ctx, (err: Error | null, result: any) => {
        if (err) reject(err);
        resolve(result);
      });
    });
  };
}

/** @internal Compose the effective, ordered system middleware list. */
export function composeMiddlewareSystems(
  app: VonaApplication,
  items: IOnionSlice<IMiddlewareSystemRecord, keyof IMiddlewareSystemRecord>[],
) {
  const chain = compose(items.map(item => _wrapOnion(app, item)));
  if (!items.some(item => item.name === 'a-ratelimit:aggregate')) return chain;
  return async (ctx: VonaContext, next: Next) => {
    const boundary: IMiddlewareSystemStaticChain = {
      findTarget: (from, name) => _findStaticTarget(app, ctx, items, from, name),
    };
    ctx[SymbolMiddlewareSystemStaticChain] = boundary;
    try {
      return await chain(ctx, async () => {
        if (boundary.admitFallback && !(await boundary.admitFallback())) return;
        return next();
      });
    } finally {
      delete ctx[SymbolMiddlewareSystemStaticChain];
    }
  };
}

function _findStaticTarget<T extends keyof IMiddlewareSystemRecord>(
  app: VonaApplication,
  ctx: VonaContext,
  items: IOnionSlice<IMiddlewareSystemRecord, keyof IMiddlewareSystemRecord>[],
  from: keyof IMiddlewareSystemRecord,
  name: T,
) {
  const source = items.findIndex(item => item.name === from);
  const target = items.findIndex(item => item.name === name);
  if (source < 0 || target <= source) return;
  for (let index = source + 1; index <= target; index++) {
    const { beanOptions } = items[index];
    const options = beanOptions.options as IDecoratorMiddlewareSystemOptions;
    // Do not pre-run user selectors (including stateful regular expressions).
    if (options.match != null || options.ignore != null || options.meta != null) return;
    const beanClass = app.bean._getBeanClassForLookup(beanOptions.beanFullName);
    if (!beanClass || beanClass !== beanOptions.beanClass) return;
    if (index === target) {
      return {
        options: options as IMiddlewareSystemRecord[T],
        beanClass,
        getBean: () => _getMiddleware(app, beanOptions.beanFullName),
      };
    }
    if (
      !Object.hasOwn(beanClass, SymbolMiddlewareSystemPassesStatic) ||
      (beanClass as { [SymbolMiddlewareSystemPassesStatic]?: TypeMiddlewareSystemPassesStatic })[
        SymbolMiddlewareSystemPassesStatic
      ]?.(ctx, options) !== true
    ) {
      return;
    }
  }
}

function _wrapOnion<T extends keyof IMiddlewareSystemRecord>(
  app: VonaApplication,
  item: IOnionSlice<IMiddlewareSystemRecord, T>,
) {
  const fn = (_ctx: VonaContext, next: Next) => {
    const options = item.beanOptions.options!;
    if (!app.bean.onion.checkOnionOptionsEnabled(options, app.ctx.path)) {
      return next();
    }
    // execute
    return _getMiddleware(app, item.beanOptions.beanFullName).execute(options, next);
  };
  fn._name = item.name;
  return fn;
}

function _getMiddleware(app: VonaApplication, beanFullName: string) {
  const beanInstance = app.bean._getBean<IMiddlewareSystemExecute>(beanFullName as any);
  if (!beanInstance) throw new Error(`middlewareSystem bean not found: ${beanFullName}`);
  return beanInstance;
}
