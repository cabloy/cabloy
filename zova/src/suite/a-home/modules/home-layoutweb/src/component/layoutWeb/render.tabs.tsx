import type { RouteLocationRaw } from '@cabloy/vue-router';
import type { VNode } from 'vue';

import { RouterLink } from '@cabloy/vue-router';
import { BeanRenderBase, ClientOnly } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZIcon } from 'zova-module-a-icon';
import { ZRouterViewTabs } from 'zova-module-a-routertabs';

import type { TypeMenuGroup, TypeMenuItem } from '../../model/menu.ts';

export type TypeMenuLeaf = Exclude<TypeMenuItem, TypeMenuGroup>;

@Render()
export class RenderTabs extends BeanRenderBase {
  menuItemExtra?: (item: TypeMenuLeaf) => VNode | undefined;

  public renderTabs(): VNode | undefined {
    const $$modelTabs = this.$$modelTabs;
    if (!$$modelTabs) return;
    const domWrapper = (
      <ul class="flex w-full flex-wrap items-center gap-1">
        {$$modelTabs.tabs.map(tab =>
          this._renderMenuItem(tab.info as TypeMenuItem, true, tab.tabKey),
        )}
      </ul>
    );
    if (!$$modelTabs.cache) return domWrapper;
    return <ClientOnly>{domWrapper}</ClientOnly>;
  }

  public renderMobileTabs(): VNode | undefined {
    const $$modelTabs = this.$$modelTabs;
    if (!$$modelTabs) return;
    return (
      <ul class="flex flex-col gap-1">
        {$$modelTabs.tabs.map(tab =>
          this._renderMenuItem(tab.info as TypeMenuItem, true, tab.tabKey),
        )}
      </ul>
    );
  }

  private _renderMenuItem(item: TypeMenuItem, topLevel = false, tabKey?: string): VNode {
    if (item.folder) return this._renderMenuFolder(item, topLevel);
    if (item.separator) return this._renderMenuSeparator(item, topLevel);
    return this._renderMenuLeaf(item, topLevel, tabKey);
  }

  private _renderMenuFolder(item: TypeMenuGroup, _topLevel: boolean): VNode {
    const isActive = this._hasActiveDescendant(item);
    const title = item.title ?? '';
    return (
      <li key={this._getMenuItemKey(item)} class="min-w-0">
        <details>
          <summary class={this._getMenuItemClassName(isActive)}>
            {this._renderItemIcon(item.icon as any)}
            <span class="truncate">{title}</span>
          </summary>
          <ul class="mt-1 rounded-md border border-border bg-popover p-2 shadow-sm">
            {item.children.map(child => this._renderMenuItem(child, false))}
          </ul>
        </details>
      </li>
    );
  }

  private _renderMenuLeaf(item: TypeMenuLeaf, _topLevel: boolean, tabKey?: string): VNode {
    const title = item.title ?? '';
    const key = this._getMenuItemKey(item);
    const className = this._getMenuItemClassName(this._isMenuLeafActive(item, tabKey));
    const domContent = this._renderMenuItemContent(item.icon as any, title, item);
    if (item.external) {
      return (
        <li key={key}>
          <a class={className} href={item.link ?? undefined} target={item.target ?? '_blank'}>
            {domContent}
          </a>
        </li>
      );
    }
    const tabRouteLocation = this._buildMenuTo(item);
    if (!tabRouteLocation)
      return (
        <li key={key}>
          <span class={className}>{domContent}</span>
        </li>
      );
    return (
      <li key={key}>
        <RouterLink class={className} to={tabRouteLocation}>
          {domContent}
        </RouterLink>
      </li>
    );
  }

  private _renderMenuSeparator(item: TypeMenuLeaf, topLevel: boolean): VNode {
    const key = `${this._getMenuItemKey(item)}:separator`;
    return topLevel ? (
      <li key={key} class="mx-1 self-center text-muted-foreground/50">
        <span aria-hidden="true">|</span>
      </li>
    ) : (
      <li key={key} class="my-1 h-px bg-border" />
    );
  }

  private _buildMenuTo(item: TypeMenuLeaf): RouteLocationRaw | undefined {
    if (!item.link) return;
    if (this.$router.isRouterName(item.link)) {
      return {
        name: item.link,
        params: item.meta?.params as Record<string, any> | undefined,
        query: item.meta?.query as Record<string, any> | undefined,
      };
    }
    return this.$router.getPagePath(item.link as never, item.meta as never);
  }

  private _hasActiveDescendant(item: TypeMenuGroup): boolean {
    return item.children.some(child =>
      child.folder ? this._hasActiveDescendant(child) : this._isMenuLeafCurrent(child),
    );
  }

  private _isMenuLeafActive(item: TypeMenuLeaf, tabKey?: string): boolean {
    if (item.external || !item.link) return false;
    if (tabKey && tabKey === this.$$modelTabs.tabKeyCurrent) return true;
    return this._isMenuLeafCurrent(item);
  }

  private _isMenuLeafCurrent(item: TypeMenuLeaf): boolean {
    return !item.external && !!item.link && this.$router.checkActiveOfFullPath(item.link);
  }

  private _getMenuItemKey(item: TypeMenuItem): string {
    return item.name || (item.folder ? item.title : item.link) || item.title || '';
  }

  private _getMenuItemClassName(isActive: boolean): string {
    return `flex min-w-0 items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors hover:bg-muted ${isActive ? 'bg-primary/10 text-primary' : 'text-foreground'}`;
  }

  protected _renderMenuItemExtra(_item: TypeMenuLeaf): VNode | undefined {
    return undefined;
  }

  protected _renderMenuItemContent(
    icon: string | undefined,
    title: string,
    item?: TypeMenuLeaf,
  ): VNode {
    return (
      <>
        {this._renderItemIcon(icon)}
        <span class="truncate">{title}</span>
        {item && (this.menuItemExtra ? this.menuItemExtra(item) : this._renderMenuItemExtra(item))}
      </>
    );
  }

  private _renderItemIcon(icon?: string): VNode | undefined {
    if (!icon) return;
    return <ZIcon name={icon as any} width="20" height="20" />;
  }

  public _renderRouterViewTabs(): VNode {
    return <ZRouterViewTabs />;
  }
}
