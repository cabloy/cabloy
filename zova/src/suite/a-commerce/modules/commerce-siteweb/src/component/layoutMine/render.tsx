import { RouterLink } from '@cabloy/vue-router';
import { BeanRenderBase, Use } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZIcon } from 'zova-module-a-icon';
import { ZRouterViewEmpty } from 'zova-module-a-router';
import { ZButton } from 'zova-module-basic-button';

import { RenderLocale } from './render.locale.tsx';
import { RenderTheme } from './render.theme.tsx';
import { RenderUser } from './render.user.tsx';

@Render()
export class RenderLayoutMine extends BeanRenderBase {
  @Use()
  $$renderLocale: RenderLocale;

  @Use()
  $$renderTheme: RenderTheme;

  @Use()
  $$renderUser: RenderUser;

  public render() {
    const storefront = this.app.$getPagePathHome();
    return (
      <div class={this.cLayout} data-testid="commerce-layout-mine">
        <header class="navbar sticky top-0 z-20 flex-wrap gap-2 bg-base-300">
          <RouterLink
            class="btn btn-square btn-ghost"
            to={storefront}
            aria-label={this.scope.locale.Storefront()}
          >
            <ZIcon name=":social:cabloy" width={24} />
          </RouterLink>
          <span class="min-w-0 flex-1 text-xl">{this.sys.env.APP_TITLE}</span>
          <RouterLink class="btn btn-ghost shrink-0" to={storefront}>
            {this.scope.locale.Storefront()}
          </RouterLink>
          <ZButton
            class="btn btn-ghost lg:hidden"
            aria-expanded={this.mobileMenuOpen}
            aria-controls="commerce-layoutmine-navigation"
            onPerform={() => {
              this.closeHeaderActions();
              this.mobileMenuOpen = !this.mobileMenuOpen;
            }}
          >
            {this.scope.locale.PersonalCenter()}
          </ZButton>
          <div
            ref={ref => {
              if (!this.ctx.disposed)
                this.setHeaderActionsElement?.((ref as HTMLDivElement | null) ?? undefined);
            }}
            class="relative ml-auto flex-none lg:ml-0"
            onFocusout={event => {
              if (!this.ctx.disposed) this.onHeaderActionsFocusout?.(event);
            }}
            onKeydown={event => {
              if (!this.ctx.disposed) this.onHeaderActionsKeydown?.(event);
            }}
          >
            <ZButton
              type="button"
              class="btn btn-square btn-ghost lg:hidden"
              aria-label={this.scope.locale.MoreActions()}
              title={this.scope.locale.MoreActions()}
              aria-expanded={this.headerActionsOpen}
              aria-controls={this.headerActionsId}
              onPerform={() => this.toggleHeaderActions()}
            >
              <ZIcon name="::more-horiz" width={24} aria-hidden="true" />
            </ZButton>
            <div
              id={this.headerActionsId}
              class={[
                'header-actions-panel absolute right-0 top-full z-30 rounded-box bg-base-100 shadow-lg lg:static lg:block lg:bg-transparent lg:shadow-none',
                this.headerActionsOpen ? 'block' : 'hidden',
              ]}
            >
              <ul class="menu w-full lg:w-auto lg:menu-horizontal">
                {this.$$renderLocale.render()}
                {this.$$renderTheme.renderThemeDark()}
                {this.$$renderUser.render()}
              </ul>
            </div>
          </div>
        </header>
        <div class="mine-body">
          <aside
            class={[
              'mine-sidebar border-base-300 bg-base-200 lg:block',
              this.mobileMenuOpen ? 'block' : 'hidden',
            ]}
          >
            <nav
              id="commerce-layoutmine-navigation"
              aria-label={this.scope.locale.PersonalCenter()}
            >
              <ul class="menu w-full gap-1 p-4">
                <li class="menu-title">{this.scope.locale.PersonalCenter()}</li>
                {this.menuGroups.map(group => {
                  const items = group.items.map(item => {
                    const route = this.$currentRoute;
                    const current = route?.path === item.href;
                    const orderDetail =
                      item.path === '/commerce/trade/orders' &&
                      route?.name === 'commerce-trade:order';
                    return (
                      <li key={item.path}>
                        <RouterLink
                          to={item.href}
                          class={current || orderDetail ? 'active text-primary' : ''}
                          aria-current={current ? 'page' : orderDetail ? 'location' : undefined}
                          nativeOnClick={() => {
                            this.mobileMenuOpen = false;
                          }}
                        >
                          {item.title}
                        </RouterLink>
                      </li>
                    );
                  });
                  return group.title ? (
                    <li key={group.title}>
                      <span class="menu-title">{group.title}</span>
                      <ul>{items}</ul>
                    </li>
                  ) : (
                    items
                  );
                })}
              </ul>
            </nav>
          </aside>
          <main class="min-w-0">
            <ZRouterViewEmpty />
          </main>
        </div>
      </div>
    );
  }
}
