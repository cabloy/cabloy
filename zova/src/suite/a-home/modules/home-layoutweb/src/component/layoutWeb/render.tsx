import { Sheet, SheetContent, SheetTrigger } from 'components/ui/sheet';
import { BeanRenderBase, Use } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZIcon } from 'zova-module-a-icon';
import { ZButton } from 'zova-module-basic-button';

import { RenderContent } from './render.content.tsx';
import { RenderHeader } from './render.header.tsx';
import { RenderLocale } from './render.locale.tsx';
import { RenderTabs } from './render.tabs.tsx';
import { RenderTheme } from './render.theme.tsx';
import { RenderUser } from './render.user.tsx';

@Render()
export class RenderLayoutWeb extends BeanRenderBase {
  @Use()
  $$renderTheme: RenderTheme;

  @Use()
  $$renderLocale: RenderLocale;

  @Use()
  $$renderTabs: RenderTabs;

  @Use()
  $$renderUser: RenderUser;

  @Use()
  $$renderContent: RenderContent;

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
              <div class="text-muted-foreground text-sm">{this.scope.locale.MoreActions()}</div>
            </div>
            <nav aria-label={this.scope.locale.Home()} class="min-h-0 flex-1 overflow-y-auto">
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
