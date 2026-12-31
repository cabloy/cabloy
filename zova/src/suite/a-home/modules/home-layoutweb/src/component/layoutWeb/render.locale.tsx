import { Button } from 'components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from 'components/ui/dropdown-menu';
import { BeanRenderBase, ClientOnly } from 'zova';
import { Render } from 'zova-module-a-bean';
import { $icon } from 'zova-module-a-icon';

@Render()
export class RenderLocale extends BeanRenderBase {
  public render() {
    const currentRoute = this.$currentRoute;
    const metaLocale = currentRoute?.meta?.locale;
    const locales = this.app.meta.locale.getItems(currentRoute?.meta?.locales);
    return (
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button
            variant="ghost"
            size="icon"
            class="size-9"
            aria-label={this.scope.locale.Language()}
            title={this.scope.locale.Language()}
          >
            {$icon('::language', 24)}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent class="w-48">
          <ClientOnly>
            <DropdownMenuRadioGroup modelValue={this.app.meta.locale.current}>
              {Object.keys(locales).map(key => {
                const title = this.$scopeBase.locale[locales[key]]();
                return (
                  <DropdownMenuRadioItem
                    key={key}
                    value={key}
                    disabled={this.app.meta.locale.current === key}
                    onSelect={async () => {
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
                    {title}
                  </DropdownMenuRadioItem>
                );
              })}
            </DropdownMenuRadioGroup>
          </ClientOnly>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
}
