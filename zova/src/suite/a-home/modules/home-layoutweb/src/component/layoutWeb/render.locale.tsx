import { BeanRenderBase, ClientOnly } from 'zova';
import { Render } from 'zova-module-a-bean';
import { $icon } from 'zova-module-a-icon';
import { ZButton } from 'zova-module-basic-button';
import { closeNearestDetails } from 'zova-module-home-base';

@Render()
export class RenderLocale extends BeanRenderBase {
  public render() {
    const currentRoute = this.$currentRoute;
    const metaLocale = currentRoute?.meta?.locale;
    const locales = this.app.meta.locale.getItems(currentRoute?.meta?.locales);
    return (
      <div class="relative min-w-0">
        <details>
          <summary
            class="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted"
            aria-label={this.scope.locale.Language()}
            title={this.scope.locale.Language()}
          >
            {$icon('::language', 24)}
            <span class="lg:hidden">{this.scope.locale.Language()}</span>
          </summary>
          <ClientOnly>
            <ul class="absolute right-0 z-50 mt-2 w-48 rounded-lg border border-border bg-popover p-2 text-popover-foreground shadow-lg">
              {Object.keys(locales).map(key => {
                const title = this.$scopeBase.locale[locales[key]]();
                return (
                  <li key={key} class={this.app.meta.locale.current === key ? 'disabled' : ''}>
                    <ZButton
                      class="w-full justify-start border-0 bg-transparent text-left hover:bg-muted"
                      disabled={this.app.meta.locale.current === key}
                      onPerform={async event => {
                        closeNearestDetails({ currentTarget: event.target });
                        if (metaLocale) {
                          const options = {
                            params: {
                              ...currentRoute.params,
                              locale: key === this.sys.config.locale.default ? '' : key,
                            },
                            query: currentRoute.query,
                          };
                          const name = this.$router.getRealRouteName(currentRoute.name);
                          const alias =
                            name && this.$router.getAliasPath(name as never, options as never);
                          // A root alias with only a query must not resolve against the current path.
                          const target = alias?.startsWith('?') ? `/${alias}` : alias;
                          await this.app.$gotoPage(
                            target || currentRoute.matched[0].path,
                            target ? undefined : options,
                          );
                        } else {
                          this.app.meta.locale.current = key as any;
                        }
                      }}
                    >
                      {$icon(this.app.meta.locale.current === key ? '::done' : '::none', 24)}
                      {title}
                    </ZButton>
                  </li>
                );
              })}
            </ul>
          </ClientOnly>
        </details>
      </div>
    );
  }
}
