import { Sheet, SheetContent, SheetTrigger } from 'components/ui/sheet';
import { BeanRenderBase, Use } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZIcon } from 'zova-module-a-icon';
import { ZButton } from 'zova-module-basic-button';
import { RenderLocale } from 'zova-module-home-layoutweb';
import { RenderTheme } from 'zova-module-home-layoutweb';
import { RenderUser } from 'zova-module-home-layoutweb';

import { RenderContent } from './render.content.tsx';
import { RenderHeader } from './render.header.tsx';
import { RenderTabs } from './render.tabs.tsx';

@Render()
export class RenderLayoutWeb extends BeanRenderBase {
  @Use({ beanFullName: 'home-layoutweb.render.locale' })
  $$renderLocale: RenderLocale;

  @Use({ beanFullName: 'home-layoutweb.render.theme' })
  $$renderTheme: RenderTheme;

  @Use({ beanFullName: 'home-layoutweb.render.user' })
  $$renderUser: RenderUser;

  @Use()
  $$renderContent: RenderContent;

  @Use()
  $$renderTabs: RenderTabs;

  @Use()
  $$renderHeader: RenderHeader;

  public render() {
    return (
      <div class="min-h-screen bg-background text-foreground">
        {this.$$renderHeader.render()}
        <main class="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {this.$$renderContent.render()}
        </main>
        <Sheet>
          <SheetTrigger as-child>
            <ZButton
              class="fixed right-4 bottom-4 z-40 size-10 shadow-lg lg:hidden"
              aria-label={this.scope.locale.MoreActions()}
            >
              <ZIcon name="::menu" width={20} aria-hidden="true" />
            </ZButton>
          </SheetTrigger>
          <SheetContent side="left" class="lg:hidden">
            <div class="border-b border-border pb-4">
              <div class="text-lg font-semibold">{this.sys.env.APP_TITLE}</div>
              <div class="text-muted-foreground text-sm">{this.scope.locale.Storefront()}</div>
            </div>
            <nav aria-label={this.scope.locale.Storefront()} class="min-h-0 flex-1 overflow-y-auto">
              {this.$$renderTabs.renderMobileTabs()}
            </nav>
            <div class="border-t border-border pt-4">
              <div class="flex flex-col gap-2">
                {this.$$renderLocale.render()}
                {this.$$renderTheme.renderThemeName()}
                {this.$$renderTheme.renderThemeDark()}
                {this.$$renderUser.render()}
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    );
  }
}
