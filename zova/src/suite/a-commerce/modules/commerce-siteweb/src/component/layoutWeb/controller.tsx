import type { ModelTabs, ModelTabsOptions, RouteTabInitial } from 'zova-module-a-routertabs';
import type { ModelMenu } from 'zova-module-home-layoutweb';

import { BeanControllerBase, Use } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { $QueryEnsureLoaded } from 'zova-module-a-model';

@Controller()
export class ControllerLayoutWeb extends BeanControllerBase {
  $$modelTabs: ModelTabs;

  @Use({ beanFullName: 'home-layoutweb.model.menu' })
  $$modelMenu: ModelMenu;

  protected async __init__() {
    await $QueryEnsureLoaded(() => this.$$modelMenu.retrieveMenus());
    await this._initTabs();
  }

  private async _initTabs() {
    const configTabs = this.scope.config.tabs;
    const tabsOptions: ModelTabsOptions = {
      max: configTabs.max,
      maxItems: configTabs.maxItems,
      cache: configTabs.cache,
      getInitialTabs: () => this._getInitialTabs(),
    };
    this.$$modelTabs = await this.bean._getBeanSelector(
      'a-routertabs.model.tabs',
      true,
      configTabs.scene,
      tabsOptions,
    );
    this.$watch(
      () => this.$$modelMenu.retrieveMenus().data,
      () => this.$$modelTabs.resetAllTabInfos(),
    );
  }

  private _getInitialTabs() {
    return this.$$modelMenu.menuTree?.map(item => {
      return {
        tabKey: item.folder ? item.name : item.link,
        info: item,
      } as RouteTabInitial;
    });
  }
}
