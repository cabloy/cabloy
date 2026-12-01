import type {
  RouteLocationMatched,
  RouteLocationNormalizedLoadedGeneric,
} from '@cabloy/vue-router';
import type {
  BeanBase,
  BeanContainer,
  IControllerData,
  IMonkeyAppClose,
  IMonkeyAppInitialize,
  IMonkeyAppInitialized,
  IMonkeyAppReady,
  IMonkeyBeanInit,
  IMonkeyController,
  ZovaContext,
} from 'zova';
import type { ErrorSSR } from 'zova-module-a-ssr';

import * as ModuleInfo from '@cabloy/module-info';
import { checkErrorJwtExpired } from '@cabloy/utils';
import { onActivated, onBeforeUnmount, onDeactivated, shallowReactive } from 'vue';
import { BeanControllerPageBase, BeanSimple, cast, useComputed } from 'zova';

import type { BeanRouter } from './bean/bean.router.ts';
import type { SysRouter } from './bean/sys.router.ts';
import type { IPageHost } from './types/pageHost.ts';
import type { TypePageSchema } from './types/router.ts';

import { pageHostKey, routerViewKey } from './lib/const.ts';
import { getCurrentRoute, getPageRoute, getRealRouteName, getRouteMatched } from './lib/utils.ts';
import { ServiceRouterGuards } from './service/routerGuards.ts';
import { SymbolRouterHistory } from './types/utils.ts';

export class Monkey
  extends BeanSimple
  implements
    IMonkeyAppInitialize,
    IMonkeyAppInitialized,
    IMonkeyAppReady,
    IMonkeyAppClose,
    IMonkeyBeanInit,
    IMonkeyController
{
  private _beanRouter: BeanRouter;
  private _sysRouter: SysRouter;
  private _pageHosts = new WeakMap<ZovaContext, IPageHost>();
  serviceRouterGuards: ServiceRouterGuards;

  private async _getSysRouter() {
    if (!this._sysRouter) {
      this._sysRouter = (await this.sys.bean._getBean('a-router.sys.router', false)) as SysRouter;
    }
    return this._sysRouter;
  }

  async getBeanRouter() {
    if (!this._beanRouter) {
      // markReactive: true
      this._beanRouter = this.app.meta.$router = (await this.bean._getBean(
        'a-router.bean.router',
        true,
        true,
      )) as BeanRouter;
    }
    return this._beanRouter;
  }

  async appInitialize() {
    if (process.env.SERVER) {
      const pagePathFull = this.app.$getCurrentPagePath();
      if (pagePathFull) {
        const sysRouter = await this._getSysRouter();
        const route = await sysRouter.resolveRoute(pagePathFull, true, false);
        if (route) {
          // ssr profile
          this.ctx.meta.$ssr._setProfile(
            route.meta.ssrProfile,
            route.meta.ssrProfileOptions,
            route.meta.locale,
          );
          // locale
          this.ctx.meta.$ssr._setLocale(route, sysRouter.router);
        }
      }
    }
    // router
    this.serviceRouterGuards = await this.bean._newBean(ServiceRouterGuards, false);
    //  ssr errorHandler
    if (process.env.CLIENT) {
      this._ssrErrorHandler();
    }
  }

  async appInitialized() {
    const beanRouter = await this.getBeanRouter();
    // emit event
    await this.app.meta.event.emit('a-router:routerGuards', beanRouter);
  }

  appClose(): void {
    if (this.serviceRouterGuards) {
      this.serviceRouterGuards.dispose();
    }
    this._beanRouter?.dispose();
  }

  async appReady() {
    const beanRouter = await this.getBeanRouter();
    // pagePath
    if (process.env.CLIENT && this.ctx.meta.$ssr.isRuntimeSsrPreHydration) {
      const pagePathFull = this.ctx.meta.$ssr.state.pagePathFull;
      if (pagePathFull) {
        const routerHistory = beanRouter.router[SymbolRouterHistory];
        routerHistory.push(pagePathFull);
      }
    }
    // use router
    this.app.vue.use(beanRouter);
    // ssr
    if (process.env.SERVER) {
      // push
      const pagePath = this.app.$getCurrentPagePath()!;
      beanRouter.push(pagePath);
      await beanRouter.isReady();
    } else if (process.env.CLIENT && this.ctx.meta.$ssr.isRuntimeSsrPreHydration) {
      await beanRouter.isReady();
    }
  }

  async beanInit(bean: BeanContainer, beanInstance: BeanBase) {
    bean.defineProperty(beanInstance, '$router', {
      enumerable: false,
      configurable: true,
      get() {
        return bean._getBeanFromHost('a-router.bean.router');
      },
    });
    bean.defineProperty(beanInstance, '$routerView', {
      enumerable: false,
      configurable: true,
      get() {
        return bean._getBeanFromHost({ name: routerViewKey });
      },
    });
    bean.defineProperty(beanInstance, '$pageRoute', {
      enumerable: false,
      configurable: true,
      get() {
        return useComputed(() => {
          return getPageRoute(cast(bean).ctx);
        });
      },
    });
    bean.defineProperty(beanInstance, '$pageHost', {
      enumerable: false,
      configurable: true,
      get() {
        return bean._getBeanFromHost({ name: pageHostKey }) ?? undefined;
      },
    });
    bean.defineProperty(beanInstance, '$currentRoute', {
      enumerable: false,
      configurable: true,
      get() {
        return useComputed(() => {
          return getCurrentRoute(cast(bean).ctx);
        });
      },
    });
  }

  controllerDataPrepare(controllerData: IControllerData, ctx: ZovaContext) {
    if (controllerData.context.page) {
      this._initPageHost(ctx);
    }
    controllerData.context.route = getPageRoute(ctx);
  }

  private _initPageHost(ctx: ZovaContext) {
    const existing = this._pageHosts.get(ctx);
    if (existing) {
      ctx.bean._setBean(pageHostKey, existing);
      return;
    }

    const pageHost = shallowReactive({ active: true });
    this._pageHosts.set(ctx, pageHost);
    ctx.bean._setBean(pageHostKey, pageHost);
    if (!process.env.CLIENT) return;

    ctx.util.instanceScope(() => {
      onActivated(() => {
        pageHost.active = true;
      });
      onDeactivated(() => {
        pageHost.active = false;
      });
      onBeforeUnmount(() => {
        pageHost.active = false;
      });
    });
  }

  controllerDataInit(controllerData: IControllerData, controller: BeanBase) {
    // only for controller page
    if (!(controller instanceof BeanControllerPageBase)) return;
    const route = controllerData.context.route;
    this._initControllerRoute(route, controller);
  }

  controllerDataUpdate(controller: BeanBase) {
    // only for controller page
    if (!(controller instanceof BeanControllerPageBase)) return;
    const route = getPageRoute(cast<ZovaContext>(cast(controller).ctx));
    this._initControllerRoute(route, controller);
  }

  private _initControllerRoute(
    route: RouteLocationNormalizedLoadedGeneric | undefined,
    controller: BeanControllerPageBase,
  ) {
    if (!route) return;
    const routeMatched = getRouteMatched(route);
    if (!routeMatched) return;
    // check if the same
    if (controller.$routeMatched && !this._checkIfRouteSame(routeMatched, controller.$routeMatched))
      return;
    // check if changed
    const changed = !controller.$route || controller.$route.fullPath !== route.fullPath;
    if (!changed) return;
    // update $params/$query
    const routeName = getRealRouteName(routeMatched.name);
    const schemaKey = routeName || String(routeMatched.path);
    let schemas: TypePageSchema | undefined;
    const moduleInfo = ModuleInfo.parseInfo(ModuleInfo.parseName(schemaKey));
    if (!moduleInfo) {
      // do nothing
      return;
    }
    if (!this.app.meta.module.exists(moduleInfo.relativeName)) {
      // do nothing
      return;
    }
    const module = this.app.meta.module.get(moduleInfo.relativeName, false);
    if (!module) {
      void this.app.meta.module
        .use(moduleInfo.relativeName)
        .then(() => {
          if (cast(controller).ctx.disposed) return;
          const currentRoute = getPageRoute(cast<ZovaContext>(cast(controller).ctx));
          if (!currentRoute || currentRoute.fullPath !== route.fullPath) return;
          this._initControllerRoute(currentRoute, controller);
        })
        .catch(err => {
          console.error('failed to load route module', moduleInfo.relativeName, err);
        });
      return;
    }
    controller.$route = route;
    controller.$routeMatched = routeMatched;
    if (routeName) {
      schemas = module.resource.pageNameSchemas?.[schemaKey];
    } else {
      schemas = module.resource.pagePathSchemas?.[schemaKey];
    }
    if (schemas?.params) {
      const params = schemas.params.parse(route.params);
      if (!controller.$params) {
        controller.$params = process.env.SERVER ? params : shallowReactive(params as any);
      } else {
        // hold the same $params ref
        Object.assign(controller.$params as any, params);
      }
    }
    if (schemas?.query) {
      const query = schemas.query.parse(route.query);
      if (!controller.$query) {
        controller.$query = process.env.SERVER ? query : shallowReactive(query as any);
      } else {
        // hold the same $query ref
        Object.assign(controller.$query as any, query);
      }
    }
  }

  private _checkIfRouteSame(route1: RouteLocationMatched, route2: RouteLocationMatched) {
    return (route1.name && route1.name === route2.name) || route1.path === route2.path;
  }

  private _ssrErrorHandler() {
    if (!process.env.CLIENT) return;
    this.app.meta.event.on('app:errorHandler', (data, next) => {
      const code = Number(data.err.code);
      if (
        data.load?.kind === 'controller-load' &&
        ([301, 302, 600].includes(code) || (code === 401 && !this.app.$isCurrentPageLogin()))
      ) {
        data.load.disposition = 'handled';
      }
      const err = next();
      if (!err || !(err instanceof Error)) return err;
      return this._errorHandlerDefaultClient(err);
    });
  }

  private _errorHandlerDefaultClient(err: ErrorSSR) {
    if (!process.env.CLIENT) return err;
    // client
    if ([301, 302].includes(Number(err.code))) {
      this.app.$gotoPage(err.pagePath!);
      return undefined;
    }
    // COMPONENT_UNMOUNTED
    if (Number(err.code) === 600) {
      // do nothing
      return undefined;
    }
    // 401
    if (Number(err.code) === 401 && !this.app.$isCurrentPageLogin()) {
      if (checkErrorJwtExpired(err)) {
        this.app.$gotoPage('/home/base/errorExpired', { returnTo: true });
      } else {
        this.app.$gotoLogin();
      }
      return undefined;
    }
    // not handled
    return err;
  }
}
