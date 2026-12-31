import { RouterLink } from '@cabloy/vue-router';
import { HouseIcon, MessageCircleIcon } from '@lucide/vue';
import { BeanRenderBase, Use } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZButton } from 'zova-module-basic-button';

import type { RenderLayoutWeb } from './render.tsx';

@Render()
export class RenderHeader extends BeanRenderBase {
  @Use()
  $$r: RenderLayoutWeb;

  @Use({ beanFullName: 'home-layoutweb.render.header' })
  $$renderHomeHeader: {
    scope: { locale: { AiChat: () => string } };
  };

  public render() {
    return (
      <header class="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
        <div class="mx-auto flex min-h-16 w-full max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
          <ZButton
            class="size-8 shrink-0 border-0 bg-transparent p-0 hover:bg-muted"
            aria-label={this.scope.locale.Storefront()}
            onPerform={async () => {
              await this.app.$gotoHome();
            }}
          >
            <HouseIcon class="size-4" aria-hidden="true" />
          </ZButton>
          <div class="min-w-0 shrink-0">
            <div class="truncate text-base font-semibold sm:text-lg">{this.sys.env.APP_TITLE}</div>
            <div class="text-muted-foreground hidden text-xs sm:block">
              {this.scope.locale.Storefront()}
            </div>
          </div>
          <nav class="hidden min-w-0 flex-1 lg:block" aria-label={this.scope.locale.Storefront()}>
            {this.$$r.$$renderTabs.renderTabs()}
          </nav>
          <div class="ml-auto flex items-center gap-1">
            {this.sys.env.AI_CHAT_BOT_ENABLE === 'true' && (
              <RouterLink
                to={this.$router.getPagePath('/cabloy/ai/chat')}
                class="hidden size-8 items-center justify-center rounded-md hover:bg-muted lg:inline-flex"
                aria-label={this.$$renderHomeHeader.scope.locale.AiChat()}
                title={this.$$renderHomeHeader.scope.locale.AiChat()}
                data-testid="ai-chat-nav"
              >
                <MessageCircleIcon class="size-4" aria-hidden="true" />
              </RouterLink>
            )}
            <div class="hidden items-center gap-1 lg:flex">
              {this.$$r.$$renderLocale.render()}
              {this.$$r.$$renderTheme.renderThemeDark()}
              {this.$$r.$$renderUser.render()}
            </div>
          </div>
        </div>
      </header>
    );
  }
}
