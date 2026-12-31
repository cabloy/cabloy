import type { VNode } from 'vue';

import { RouterLink } from '@cabloy/vue-router';
import { withModifiers } from 'vue';
import { BeanRenderBase, ClientOnly } from 'zova';
import { Render } from 'zova-module-a-bean';
import { $iconName, IIconRecord, ZIcon } from 'zova-module-a-icon';
import { IRouteViewRouteItem } from 'zova-module-a-router';
import { RouteTab, ZRouterViewTabs } from 'zova-module-a-routertabs';
import { ZButton } from 'zova-module-basic-button';

@Render()
export class RenderTabs extends BeanRenderBase {
  public renderTabs() {
    const $$modelTabs = this.$$modelTabs;
    if (!$$modelTabs) return;
    const domTabs: VNode[] = [];
    for (const tab of $$modelTabs.tabs) {
      domTabs.push(this._renderTab(tab));
    }
    const domWrapper = (
      <div
        role="tablist"
        class="flex h-12 items-center gap-1 overflow-x-auto border-b border-border"
      >
        {domTabs}
      </div>
    );
    if (!this.$$modelTabs.cache) return domWrapper;
    const domPlaceholder = (
      <div
        role="tablist"
        class="flex h-12 items-center gap-1 overflow-x-auto border-b border-border"
        aria-hidden="true"
      />
    );
    return <ClientOnly v-slots={{ placeholder: () => domPlaceholder, default: () => domWrapper }} />;
  }

  private _renderTab(tab: RouteTab) {
    const $$modelTabs = this.$$modelTabs;
    const { tabKey, info } = tab;
    const className = tabKey === $$modelTabs.tabKeyCurrent ? 'tab-active text-primary' : '';
    const titleLocale = info?.title || '';
    const tabIcon = this.getTabIcon(tab);
    return (
      <a
        key={tabKey}
        role="tab"
        class={`inline-flex items-center gap-2 rounded-t-md border-b-2 border-transparent px-3 py-2 text-sm transition-colors hover:bg-muted ${className ? 'border-primary text-primary' : 'text-muted-foreground'} ${this.cTab}`}
        onClick={() => {
          $$modelTabs.activeTab(tabKey);
        }}
      >
        {!!tabIcon && <ZIcon name={tabIcon as any} width="24" height="24"></ZIcon>}
        {titleLocale}
        {!tab.affix && (
          <ZIcon
            class="tab-close hidden rounded-sm hover:bg-muted"
            name="::close"
            width="16"
            height="16"
            nativeOnClick={withModifiers(() => {
              $$modelTabs.deleteTab(tabKey);
            }, ['stop'])}
          ></ZIcon>
        )}
      </a>
    );
  }

  public renderTabItems() {
    const $$modelTabs = this.$$modelTabs;
    if (!$$modelTabs) return;
    const tabCurrent = $$modelTabs.tabCurrent;
    if (!tabCurrent) {
      if (this.$currentRoute?.meta.keepAliveWithoutTab !== true) return;
      return (
        <ClientOnly
          v-slots={{
            placeholder: () => this._renderTabItemsPlaceholder(),
            default: () => this._renderRecentTabLink(),
          }}
        />
      );
    }
    if (!tabCurrent.items) return;
    const tabKey = tabCurrent.tabKey;
    const tabItemAnchor = tabCurrent.items.find(item => item.componentKey === tabKey);
    const onCustomRenderIsolate = tabItemAnchor?.pageMeta?.onCustomRenderIsolate;
    if (onCustomRenderIsolate) {
      const domContent = onCustomRenderIsolate(tabCurrent);
      if (!this.$$modelTabs.cache) return domContent;
      return (
        <ClientOnly
          v-slots={{ placeholder: () => this._renderTabItemsPlaceholder(), default: () => domContent }}
        />
      );
    }
    const pageTitleAnchor = tabItemAnchor?.pageMeta?.pageTitle;
    if (pageTitleAnchor) {
      const domWrapper = <div class="flex items-center justify-center">{pageTitleAnchor}</div>;
      if (!this.$$modelTabs.cache) return domWrapper;
      return (
        <ClientOnly
          v-slots={{ placeholder: () => this._renderTabItemsPlaceholder(), default: () => domWrapper }}
        />
      );
    }

    const tabItems = tabCurrent.items.filter(item => item.componentKey !== tabKey);
    if (!tabItems.length) return;
    const visibleItems = this.tabItemsCompact
      ? tabItems.filter(item => item.componentKey === $$modelTabs.componentKeyCurrent)
      : tabItems;
    const domTabs: VNode[] = [];
    for (const tabItem of visibleItems) {
      const { componentKey } = tabItem;
      const current = componentKey === $$modelTabs.componentKeyCurrent;
      const className = current ? 'tab-active text-primary' : '';
      const pageContent = this.getTabItemContent(tabItem);
      const tabItemIcon = this.getTabItemIcon(tabItem);
      const domTab = (
        <a
          key={componentKey}
          role="tab"
          aria-selected={current}
          tabindex={0}
          class={`flex items-center gap-2 border-b-2 border-transparent px-3 py-2 text-sm ${className ? 'border-primary text-primary' : 'text-muted-foreground'} ${this.cTab}`}
          onKeydown={event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              void $$modelTabs.activeTabItem(tabKey, componentKey);
            }
          }}
          onClick={() => {
            $$modelTabs.activeTabItem(tabKey, componentKey);
          }}
        >
          {!!tabItemIcon && <ZIcon name={tabItemIcon} width="24" height="24"></ZIcon>}
          <div
            class="overflow-hidden text-ellipsis whitespace-nowrap"
            style={{ display: 'inline-block', maxWidth: this.scope.config.tabItem.maxWidth }}
          >
            {pageContent}
          </div>
          <ZIcon
            class="tab-close hidden hover:bg-slate-400 rounded-sm"
            name="::close"
            width="16"
            height="16"
            nativeOnClick={withModifiers(() => {
              $$modelTabs.deleteTabItem(tabKey, componentKey, false);
            }, ['stop'])}
          ></ZIcon>
        </a>
      );
      domTabs.push(domTab);
    }
    const domWrapper = (
      <div
        class={`tab-items ${this.cTabItems} ${this.tabItemsCompact ? 'is-compact' : ''}`}
        data-testid="tab-items"
        data-compact={this.tabItemsCompact ? 'true' : 'false'}
        ref={ref => {
          if (!this.ctx.disposed)
            this.setTabItemsElement?.((ref as HTMLDivElement | null) ?? undefined);
        }}
      >
        <div
          class={`tab-items-viewport ${this.tabItemsOverflowStart ? 'has-start' : ''} ${this.tabItemsOverflowEnd ? 'has-end' : ''}`}
        >
          <div class="tab-items-scroll">
            <div role="tablist" class="tab-items-content flex items-center">
              {domTabs}
            </div>
          </div>
        </div>
        <ZButton
          class="tab-items-more border-0 bg-transparent text-foreground hover:bg-muted"
          data-testid="tab-items-more"
          aria-label={this.scope.locale.AllTabs()}
          title={this.scope.locale.AllTabs()}
          aria-controls={this.tabItemsMenuId}
          aria-expanded={this.tabItemsMenuOpen}
          {...{ 'popovertarget': this.tabItemsMenuId, 'data-hydrate-ignore-popovertarget': '' }}
        >
          <span aria-hidden="true">▾</span>
        </ZButton>
        <div
          id={this.tabItemsMenuId}
          ref={ref => {
            if (!this.ctx.disposed)
              this.setTabItemsMenuElement?.((ref as HTMLDivElement | null) ?? undefined);
          }}
          {...{ popover: 'auto' }}
          class={`${this.cTabItemsMenu} rounded-lg border border-border bg-popover p-2 text-popover-foreground shadow-lg`}
          data-testid="tab-items-list"
          role="group"
          aria-label={this.scope.locale.AllTabs()}
        >
          {tabItems.map(tabItem => {
            const current = tabItem.componentKey === $$modelTabs.componentKeyCurrent;
            const icon = this.getTabItemIcon(tabItem);
            return (
              <div key={tabItem.componentKey} class="tab-items-row flex items-center gap-1">
                <ZButton
                  class={`tab-items-select border-0 bg-transparent text-left ${current ? 'bg-muted text-primary' : 'hover:bg-muted'}`}
                  aria-current={current ? 'page' : undefined}
                  onPerform={async () => {
                    this.closeTabItemsMenu();
                    await $$modelTabs.activeTabItem(tabKey, tabItem.componentKey);
                  }}
                >
                  {!!icon && <ZIcon name={icon} width={20} aria-hidden="true" />}
                  <span class="tab-items-label">{this.getTabItemContent(tabItem)}</span>
                  {current && <ZIcon name="::done" width={16} aria-hidden="true" />}
                </ZButton>
                <ZButton
                  class="shrink-0 border-0 bg-transparent hover:bg-muted"
                  aria-label={this.scope.locale.CloseTab(tabItem.pageMeta?.pageTitle || '')}
                  title={this.scope.locale.CloseTab(tabItem.pageMeta?.pageTitle || '')}
                  onPerform={async () => {
                    await $$modelTabs.deleteTabItem(tabKey, tabItem.componentKey, false);
                    if (tabItems.length === 1) this.closeTabItemsMenu();
                  }}
                >
                  <ZIcon name="::close" width={16} aria-hidden="true" />
                </ZButton>
              </div>
            );
          })}
        </div>
      </div>
    );
    if (!this.$$modelTabs.cache) return domWrapper;
    return (
      <ClientOnly
        v-slots={{ placeholder: () => this._renderTabItemsPlaceholder(), default: () => domWrapper }}
      />
    );
  }

  private _renderTabItemsPlaceholder() {
    return <div class={`tab-items ${this.cTabItems}`} aria-hidden="true" />;
  }

  private _renderRecentTabLink() {
    const recent = this.$$modelTabs.recentTabItem;
    if (!recent || recent.item.fullPath === this.$currentRoute?.fullPath) return;
    const title =
      recent.item.pageMeta?.pageTitle || recent.tab.info?.title || this.scope.locale.RecentPage();
    const label = this.scope.locale.ReturnToTab(title);
    return (
      <RouterLink
        to={recent.item.fullPath}
        class="recent-tab-link flex w-fit max-w-full min-w-0 flex-nowrap items-center justify-start gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted"
        title={label}
        data-testid="recent-tab-link"
      >
        <ZIcon name="::arrow-back" width={18} class="shrink-0" aria-hidden="true" />
        <span class="min-w-0 truncate">{label}</span>
      </RouterLink>
    );
  }

  private getTabItemContent(tabItem: IRouteViewRouteItem) {
    const pageMeta = tabItem.pageMeta;
    return pageMeta?.onCustomRender ? pageMeta.onCustomRender(tabItem) : pageMeta?.pageTitle || '';
  }

  public getTabIcon(tab: RouteTab) {
    const { info, items } = tab;
    // pageDirty
    const hasPageDirty = items && items.some(item => !!item.pageMeta?.pageDirty);
    if (hasPageDirty) return $iconName('::asterisk');
    // default
    return info?.icon ? info?.icon : '';
  }

  public getTabItemIcon(tabItem: IRouteViewRouteItem): keyof IIconRecord | '' {
    const { pageMeta } = tabItem;
    if (pageMeta?.pageDirty) return '::asterisk';
    if (pageMeta?.formMeta?.formScene === 'create') return '::add';
    if (pageMeta?.formMeta?.formScene === 'edit') return '::edit';
    return '';
  }

  _renderRouterViewTabs() {
    return <ZRouterViewTabs></ZRouterViewTabs>;
  }
}
