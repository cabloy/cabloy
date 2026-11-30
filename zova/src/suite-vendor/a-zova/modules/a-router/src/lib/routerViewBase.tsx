import type { RouteLocationNormalizedLoadedGeneric } from '@cabloy/vue-router';

import { RouterView } from '@cabloy/vue-router';
import { h, KeepAlive, Transition } from 'vue';
import { BeanControllerBase, cast } from 'zova';

import type { IPageMeta } from '../types/pageMeta.ts';
import type { IRouterViewSlotParams, IRouteViewRouteMeta } from '../types/routerView.ts';

import { pageRouteKey, routerViewKey } from './const.ts';

export interface IRouterViewPropsBase {}

export class BeanRouterViewBase extends BeanControllerBase implements IRouterViewPropsBase {
  protected async __init__() {
    this.bean._setBean(routerViewKey, this);
    this.$router.addRouterView(this);
  }

  protected __dispose__() {
    this.$router.removeRouterView(this);
  }

  public backRoute(_route: RouteLocationNormalizedLoadedGeneric) {
    return false;
  }

  public forwardRoute(_route: RouteLocationNormalizedLoadedGeneric) {
    return false;
  }

  public setPageMeta(_route: RouteLocationNormalizedLoadedGeneric, _pageMeta: IPageMeta) {}

  protected prepareRouteMeta(_route: RouteLocationNormalizedLoadedGeneric): IRouteViewRouteMeta {
    throw new Error('Not Implemented');
  }

  protected getKeepAliveInclude(): string[] | undefined {
    throw new Error('Not Implemented');
  }

  protected getPageHostProviders(): Record<string, unknown> | undefined {
    return undefined;
  }

  protected getPageCache(
    _component: IRouterViewSlotParams,
    routeMeta: IRouteViewRouteMeta,
  ): { key: string; include: string[] | undefined } {
    return { key: routeMeta.componentKey, include: this.getKeepAliveInclude() };
  }

  protected render() {
    const slots = {
      default: (component: IRouterViewSlotParams) => {
        const routeMeta = this.prepareRouteMeta(component.route);
        return h(Transition, null, {
          default: () => {
            const { key, include } = this.getPageCache(component, routeMeta);
            const vnode = h(component.Component as any, {
              key,
              route: component.route,
            });
            cast(vnode).zovaHostProviders = {
              ...this.getPageHostProviders(),
              [pageRouteKey]: component.route,
              'a-router.bean.router': this.$router,
            };
            return [h(KeepAlive, { include }, [vnode])];
          },
        });
      },
    };
    return <RouterView v-slots={slots}></RouterView>;
  }
}
