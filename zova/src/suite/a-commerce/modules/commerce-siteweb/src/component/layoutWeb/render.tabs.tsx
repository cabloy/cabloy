import type { VNode } from 'vue';
import type { ModelCart } from 'zova-module-commerce-trade';
import type { TypeMenuLeaf, RenderTabs as HomeRenderTabs } from 'zova-module-home-layoutweb';

import { Badge } from 'components/ui/badge';
import { BeanRenderBase, ClientOnly, Use } from 'zova';
import { Render } from 'zova-module-a-bean';

@Render()
export class RenderTabs extends BeanRenderBase {
  @Use({ beanFullName: 'home-layoutweb.render.tabs' })
  $$renderHomeTabs: HomeRenderTabs;

  @Use({ beanFullName: 'commerce-trade.model.cart' })
  $$modelCart: ModelCart;

  public renderTabs(): VNode | undefined {
    this.$$renderHomeTabs.menuItemExtra = item => this._renderMenuItemExtra(item);
    return this.$$renderHomeTabs.renderTabs();
  }

  public renderMobileTabs(): VNode | undefined {
    this.$$renderHomeTabs.menuItemExtra = item => this._renderMenuItemExtra(item);
    return this.$$renderHomeTabs.renderMobileTabs();
  }

  public _renderRouterViewTabs(): VNode {
    return this.$$renderHomeTabs._renderRouterViewTabs();
  }

  private _renderMenuItemExtra(item: TypeMenuLeaf): VNode | undefined {
    if (item.link !== '/commerce/trade/cart') return;
    return <ClientOnly v-slots={{ default: () => this._renderCartQuantity() }} />;
  }

  private _renderCartQuantity(): VNode | undefined {
    const cart = this.$$modelCart.current()?.data;
    const quantity = cart?.items.reduce((total, item) => total + item.quantity, 0) ?? 0;
    if (quantity === 0) return;
    return (
      <Badge class="ml-1 h-5 px-1.5" data-testid="commerce-cart-quantity">
        {quantity}
      </Badge>
    );
  }
}
