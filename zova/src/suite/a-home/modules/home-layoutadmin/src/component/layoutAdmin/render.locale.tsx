import { LanguagesIcon } from '@lucide/vue';
import { BeanRenderBase, ClientOnly } from 'zova';
import { Render } from 'zova-module-a-bean';

import { Button } from 'components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from 'components/ui/dropdown-menu';

@Render()
export class RenderLocale extends BeanRenderBase {
  public render() {
    const locales = this.sys.config.locale.items;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button variant="ghost" size="icon" aria-label={this.scope.locale.Language()} title={this.scope.locale.Language()}><LanguagesIcon class="size-4" aria-hidden="true" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent class="w-48">
          <ClientOnly>
            <DropdownMenuRadioGroup modelValue={this.app.meta.locale.current}>
              {Object.keys(locales).map(key => (
                <DropdownMenuRadioItem key={key} value={key} disabled={this.app.meta.locale.current === key} onSelect={() => { this.app.meta.locale.current = key as any; }}>
                  {this.$scopeBase.locale[locales[key]]()}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </ClientOnly>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
}
