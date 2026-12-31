import { RouterLink } from '@cabloy/vue-router';
import { GitBranchIcon } from '@lucide/vue';
import { Button } from 'components/ui/button/index.ts';
import { BeanRenderBase, Use } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZIcon } from 'zova-module-a-icon';
import { ZButton } from 'zova-module-basic-button';

import type { RenderLayoutAdmin } from './render.tsx';

@Render()
export class RenderHeader extends BeanRenderBase {
  @Use()
  $$r: RenderLayoutAdmin;

  public render() {
    return (
      <>
        <header class="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
          <div class="flex min-h-14 items-center gap-2 px-3 sm:px-4">
            <Button variant="outline" size="sm">
              <GitBranchIcon />
              New Branch
            </Button>
            <ZButton
              class="size-8 border-0 bg-transparent p-0 hover:bg-muted lg:hidden"
              aria-label={this.scope.locale.MoreActions()}
              onPerform={async () => {
                this.leftDrawerOpenMobile = true;
              }}
            >
              <ZIcon name="::menu" width={20} aria-hidden="true" />
            </ZButton>
            <ZButton
              class="size-8 border-0 bg-transparent p-0 hover:bg-muted lg:inline-flex"
              aria-label={this.scope.locale.Home()}
              onPerform={async () => {
                await this.app.$gotoHome();
              }}
            >
              <ZIcon name=":social:cabloy" width={20} />
            </ZButton>
            <div class="header-title min-w-0 truncate text-base font-semibold sm:text-lg">
              {this.sys.env.APP_TITLE}
            </div>
            <div class="header-navigation min-w-0 flex-1 px-2">
              {this.$$r.$$renderTabs.renderTabItems()}
            </div>
            <div class="flex shrink-0 items-center gap-1" data-testid="header-actions">
              {this.sys.env.AI_CHAT_BOT_ENABLE === 'true' && this.$passport.aiChatAccess && (
                <RouterLink
                  to={this.$router.getPagePath('/cabloy/ai/chat')}
                  class="hidden items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted lg:inline-flex"
                  aria-label={this.scope.locale.AiChat()}
                  title={this.scope.locale.AiChat()}
                  data-testid="ai-chat-nav"
                >
                  <ZIcon name="::comment-dots" width={20} aria-hidden="true" />
                  <span>{this.scope.locale.AiChat()}</span>
                </RouterLink>
              )}
              <div class="hidden items-center gap-1 lg:flex">
                {this.$$r.$$renderLocale.render()}
                {this.$$r.$$renderTheme.renderThemeDark()}
                {this.$$r.$$renderTheme.renderThemeName()}
                {this.$$r.$$renderUser.render()}
              </div>
            </div>
          </div>
          <div class="border-t border-border px-3 py-1 sm:px-4">
            {this.$$r.$$renderTabs.renderTabs()}
          </div>
        </header>
      </>
    );
  }
}
