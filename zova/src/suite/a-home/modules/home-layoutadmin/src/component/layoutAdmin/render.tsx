import { BeanRenderBase, Use } from 'zova';
import { Render } from 'zova-module-a-bean';
import { Sheet, SheetContent } from 'components/ui/sheet';

import { RenderContent } from './render.content.tsx';
import { RenderHeader } from './render.header.tsx';
import { RenderLocale } from './render.locale.tsx';
import { RenderMenu } from './render.menu.tsx';
import { RenderSidebar } from './render.sidebar.tsx';
import { RenderTabs } from './render.tabs.tsx';
import { RenderTheme } from './render.theme.tsx';
import { RenderUser } from './render.user.tsx';

@Render()
export class RenderLayoutAdmin extends BeanRenderBase {
  @Use()
  $$renderHeader: RenderHeader;

  @Use()
  $$renderContent: RenderContent;

  @Use()
  $$renderSidebar: RenderSidebar;

  @Use()
  $$renderMenu: RenderMenu;

  @Use()
  $$renderTabs: RenderTabs;

  @Use()
  $$renderTheme: RenderTheme;

  @Use()
  $$renderLocale: RenderLocale;

  @Use()
  $$renderUser: RenderUser;

  public render() {
    return (
      <div
        class={[
          'min-h-screen bg-background text-foreground',
          this.leftDrawerOpen ? 'admin-layout-open' : '',
        ]}
        data-admin-layout
      >
        <Sheet open={this.leftDrawerOpenMobile} onUpdate:open={value => (this.leftDrawerOpenMobile = value)}>
          <SheetContent side="left" class="w-72 p-0 lg:hidden">
            {this.$$renderMenu.render(false)}
          </SheetContent>
        </Sheet>
        <div class="lg:flex">
          <aside
            class="hidden min-h-screen shrink-0 border-r border-border bg-muted/20 transition-[width] duration-200 lg:block"
            style={{ width: this.leftDrawerOpen ? `${this.scope.config.layout.sidebar.width}px` : '3.5rem' }}
            data-admin-sidebar
            data-sidebar-open={this.leftDrawerOpen ? 'true' : 'false'}
          >
            {this.$$renderSidebar.render()}
          </aside>
          <div class="min-w-0 flex-1" data-admin-page-container>
          {this.$$renderHeader.render()}
            <main class="min-w-0">{this.$$renderContent.render()}</main>
          </div>
        </div>
      </div>
    );
  }
}
