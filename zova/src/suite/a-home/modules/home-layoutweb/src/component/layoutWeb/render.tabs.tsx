import type { RouteLocationRaw } from '@cabloy/vue-router';
import type { VNode } from 'vue';

import { RouterLink } from '@cabloy/vue-router';
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from 'components/ui/navigation-menu';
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
      <NavigationMenu class="w-full max-w-none justify-start">
        <NavigationMenuList class="flex-wrap justify-start gap-1">
          {$$modelTabs.tabs.map(tab =>
            this._renderMenuItem(tab.info as TypeMenuItem, true, tab.tabKey),
          )}
        </NavigationMenuList>
      </NavigationMenu>
    );
    if (!$$modelTabs.cache) return domWrapper;
    return <ClientOnly>{domWrapper}</ClientOnly>;
  }

  public renderMobileTabs(): VNode | undefined {
    const $$modelTabs = this.$$modelTabs;
    if (!$$modelTabs) return;
    return (
      <div class="flex flex-col gap-1">
        {$$modelTabs.tabs.map(tab =>
          this._renderMobileMenuItem(tab.info as TypeMenuItem, tab.tabKey),
        )}
      </div>
    );
  }

  private _renderMenuItem(item: TypeMenuItem, _topLevel = false, tabKey?: string): VNode {
    if (item.folder) return this._renderMenuFolder(item, tabKey);
    if (item.separator)
      return (
        <div key={`${this._getMenuItemKey(item)}:separator`} class="mx-1 h-px flex-1 bg-border" />
      );
    return this._renderMenuLeaf(item, tabKey);
  }

  private _renderMenuFolder(item: TypeMenuGroup, tabKey?: string): VNode {
    const isActive = this._hasActiveDescendant(item);
    return (
      <NavigationMenuItem key={this._getMenuItemKey(item)} value={tabKey}>
        <NavigationMenuTrigger class={this._getMenuItemClassName(isActive)}>
          {this._renderItemIcon(item.icon as any)}
          <span class="truncate">{item.title ?? ''}</span>
        </NavigationMenuTrigger>
        <NavigationMenuContent>
          <div class="grid min-w-48 gap-1">
            {item.children.map(child => this._renderMenuItem(child, false))}
          </div>
        </NavigationMenuContent>
      </NavigationMenuItem>
    );
  }

  private _renderMenuLeaf(item: TypeMenuLeaf, tabKey?: string): VNode {
    const key = this._getMenuItemKey(item);
    const className = this._getMenuItemClassName(this._isMenuLeafActive(item, tabKey));
    const content = this._renderMenuItemContent(item.icon as any, item.title ?? '', item);
    if (item.external) {
      return (
        <NavigationMenuItem key={key}>
          <NavigationMenuLink
            as="a"
            href={item.link ?? undefined}
            target={item.target ?? '_blank'}
            class={className}
          >
            {content}
          </NavigationMenuLink>
        </NavigationMenuItem>
      );
    }
    const to = this._buildMenuTo(item);
    if (!to)
      return (
        <NavigationMenuItem key={key}>
          <NavigationMenuLink class={className}>{content}</NavigationMenuLink>
        </NavigationMenuItem>
      );
    return (
      <NavigationMenuItem key={key}>
        <NavigationMenuLink as-child class={className}>
          <RouterLink to={to}>{content}</RouterLink>
        </NavigationMenuLink>
      </NavigationMenuItem>
    );
  }

  private _renderMobileMenuItem(item: TypeMenuItem, tabKey?: string): VNode {
    if (item.folder) {
      return (
        <div key={this._getMenuItemKey(item)} class="rounded-md border border-border p-1">
          <div class="px-3 py-2 text-sm font-medium">{item.title}</div>
          <div class="flex flex-col gap-1">
            {item.children.map(child => this._renderMobileMenuItem(child, tabKey))}
          </div>
        </div>
      );
    }
    if (item.separator)
      return <div key={`${this._getMenuItemKey(item)}:separator`} class="my-1 h-px bg-border" />;
    const content = this._renderMenuItemContent(item.icon as any, item.title ?? '', item);
    const className = this._getMenuItemClassName(this._isMenuLeafActive(item, tabKey));
    if (item.external)
      return (
        <a
          key={this._getMenuItemKey(item)}
          class={className}
          href={item.link ?? undefined}
          target={item.target ?? '_blank'}
        >
          {content}
        </a>
      );
    const to = this._buildMenuTo(item);
    return to ? (
      <RouterLink key={this._getMenuItemKey(item)} class={className} to={to}>
        {content}
      </RouterLink>
    ) : (
      <span key={this._getMenuItemKey(item)} class={className}>
        {content}
      </span>
    );
  }

  private _buildMenuTo(item: TypeMenuLeaf): RouteLocationRaw | undefined {
    if (!item.link) return;
    if (this.$router.isRouterName(item.link))
      return {
        name: item.link,
        params: item.meta?.params as Record<string, any> | undefined,
        query: item.meta?.query as Record<string, any> | undefined,
      };
    return this.$router.getPagePath(item.link as never, item.meta as never);
  }

  private _hasActiveDescendant(item: TypeMenuGroup): boolean {
    return item.children.some(child =>
      child.folder ? this._hasActiveDescendant(child) : this._isMenuLeafCurrent(child),
    );
  }
  private _isMenuLeafActive(item: TypeMenuLeaf, tabKey?: string): boolean {
    return (
      (!item.external && !!item.link && !!tabKey && tabKey === this.$$modelTabs.tabKeyCurrent) ||
      this._isMenuLeafCurrent(item)
    );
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
    return icon ? <ZIcon name={icon as any} width="20" height="20" /> : undefined;
  }
  public _renderRouterViewTabs(): VNode {
    return <ZRouterViewTabs />;
  }
}
