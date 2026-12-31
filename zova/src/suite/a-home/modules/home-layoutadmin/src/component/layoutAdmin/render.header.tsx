import { RouterLink } from '@cabloy/vue-router';
import { MessageCircleIcon, PanelLeftIcon } from '@lucide/vue';
import { BeanRenderBase, Use } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZButton } from 'zova-module-basic-button';

import type { RenderLayoutAdmin } from './render.tsx';

@Render()
export class RenderHeader extends BeanRenderBase {
  @Use()
  $$r: RenderLayoutAdmin;

  public render() {
    return (
      <>
        <header class="sticky top-0 z-40 bg-background/95 backdrop-blur">
          <div class="flex min-h-14 items-center gap-2 px-3 sm:px-4">
            <ZButton
              class="admin-sidebar-expand"
              style={this.leftDrawerOpen ? { display: 'none' } : undefined}
              variant="ghost"
              size="icon"
              aria-label={this.scope.locale.ExpandSidebar()}
              title={this.scope.locale.ExpandSidebar()}
              onPerform={async () => {
                this.toggleLeftDrawer();
              }}
            >
              <PanelLeftIcon class="size-4" aria-hidden="true" />
            </ZButton>
            <div class="header-navigation min-w-0 flex-1 px-2">
              {this.$$r.$$renderTabs.renderTabItems()}
            </div>
            <div class="flex shrink-0 items-center gap-1" data-testid="header-actions">
              {this.sys.env.AI_CHAT_BOT_ENABLE === 'true' && this.$passport.aiChatAccess && (
                <RouterLink
                  to={this.$router.getPagePath('/cabloy/ai/chat')}
                  class="hidden size-8 items-center justify-center rounded-md hover:bg-muted lg:inline-flex"
                  aria-label={this.scope.locale.AiChat()}
                  title={this.scope.locale.AiChat()}
                  data-testid="ai-chat-nav"
                >
                  <MessageCircleIcon class="size-4" aria-hidden="true" />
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
