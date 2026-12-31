import type { VNode } from 'vue';

import { BeanRenderBase } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZItemLink } from 'zova-module-home-base';

import { TypeMenuItem, TypeMenuTree } from '../../.metadata/index.ts';

@Render()
export class RenderMenu extends BeanRenderBase {
  _renderMenuItem(item: TypeMenuItem) {
    const titleLocale = item.title ?? '';
    if (item.folder) {
      return (
        <li>
          <h2 class="px-2 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{titleLocale}</h2>
          <ul>{this._renderMenuItems(item.children)}</ul>
        </li>
      );
    }
    if (item.separator) {
      return <li></li>;
    }
    let to: any;
    if (!item.external) {
      to = {};
      if (this.$router.isRouterName(item.link)) {
        to.name = item.link;
      } else {
        to.path = item.link;
      }
      if (item.meta?.params && to.name) {
        to.params = item.meta?.params;
      }
      if (item.meta?.query) to.query = item.meta?.query;
    }
    return (
      <li key={item.title ?? undefined}>
        <ZItemLink
          title={titleLocale}
          description={item.description ?? undefined}
          icon={item.icon as any}
          href={item.external ? (item.link ?? undefined) : undefined}
          to={to}
        />
      </li>
    );
  }

  _renderMenuItems(items?: TypeMenuTree) {
    if (!items) return;
    const domItems: VNode[] = [];
    for (const item of items) {
      domItems.push(this._renderMenuItem(item));
    }
    return domItems;
  }

  public render(collapsed = false) {
    const menuTree = this.$$modelMenu.menuTree;
    if (!menuTree) return;
    const domItems = this._renderMenuItems(menuTree);
    return (
      <ul
        class={[
          'flex min-h-full w-full flex-col gap-1 bg-muted/20 text-foreground [&>li>ul]:ps-0',
          collapsed
            ? 'items-center px-1 py-3 [&_h2]:hidden [&_a>div]:hidden [&_a]:flex [&_a]:size-10 [&_a]:items-center [&_a]:justify-center [&_a]:rounded-md [&_a]:p-0 [&_a>svg]:m-0'
            : 'p-4',
        ]}
        data-sidebar-collapsed={collapsed ? 'true' : 'false'}
      >
        {domItems}
      </ul>
    );
  }
}
