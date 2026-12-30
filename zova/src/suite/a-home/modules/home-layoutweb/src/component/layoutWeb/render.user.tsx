import { RouterLink } from '@cabloy/vue-router';
import { withModifiers } from 'vue';
import { BeanRenderBase, ClientOnly } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZButton } from 'zova-module-basic-button';
import { resolveImagePreviewUrl } from 'zova-module-basic-image';
import { closeNearestDetails } from 'zova-module-home-base';

@Render()
export class RenderUser extends BeanRenderBase {
  public render() {
    const accountName = () =>
      this.$passport.isAuthenticated ? this.$passport.displayName : this.scope.locale.NotLoggedIn();
    return (
      <div class="relative min-w-0">
        <details>
          <summary
            class="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted"
            aria-label={this.scope.locale.Account()}
            title={this.scope.locale.Account()}
          >
            <ClientOnly
              v-slots={{
                placeholder: () => (
                  <img
                    class="h-6 w-6 shrink-0 rounded-full object-cover"
                    alt=""
                    src={this.$scopeBase.config.avatar.empty}
                  />
                ),
                default: () => (
                  <img
                    class="h-6 w-6 shrink-0 rounded-full object-cover"
                    alt=""
                    src={
                      resolveImagePreviewUrl(
                        this.$passport.user?.avatar,
                        this.sys.config.api.baseURL,
                      ) || this.$scopeBase.config.avatar.empty
                    }
                  />
                ),
              }}
            />
            <span class="min-w-0 truncate lg:hidden">
              <ClientOnly v-slots={{ default: accountName }} />
            </span>
          </summary>
          <ClientOnly>
            <ul class="absolute right-0 z-50 mt-2 w-56 rounded-lg border border-border bg-popover p-2 text-popover-foreground shadow-lg">
              <li class="mb-1 whitespace-normal wrap-anywhere border-b border-border pb-2 text-sm font-medium">
                {accountName()}
              </li>
              {this.$passport.isAuthenticated ? (
                <>
                  <li>
                    <RouterLink
                      to={this.$router.getPagePath('/home/user/account')}
                      nativeOnClick={withModifiers(closeNearestDetails, ['left', 'exact'])}
                    >
                      {this.scope.locale['Account Settings']()}
                    </RouterLink>
                  </li>
                  <li>
                    <ZButton
                      onPerform={async event => {
                        closeNearestDetails({ currentTarget: event.target });
                        await this.$passport.logout().mutateAsync();
                      }}
                    >
                      {this.scope.locale.Logout()}
                    </ZButton>
                  </li>
                </>
              ) : (
                <li>
                  <RouterLink
                    to={this.app.$getPagePathLogin(true)}
                    nativeOnClick={withModifiers(closeNearestDetails, ['left', 'exact'])}
                  >
                    {this.scope.locale.Login()}
                  </RouterLink>
                </li>
              )}
            </ul>
          </ClientOnly>
        </details>
      </div>
    );
  }
}
