import type { IThemeRecord } from 'zova-module-a-style';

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
export class RenderTheme extends BeanRenderBase {
  renderThemeDark() {
    const themes = [
      { mode: false, title: this.scope.locale.ThemeLight() },
      { mode: true, title: this.scope.locale.ThemeDark() },
      { mode: 'auto', title: this.scope.locale.ThemeAuto() },
    ];
    return (
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button
            variant="ghost"
            size="icon"
            class="size-9"
            aria-label={this.scope.locale.ColorMode()}
            title={this.scope.locale.ColorMode()}
          >
            {$icon('::dark-theme', 24)}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent class="w-48">
          <ClientOnly>
            <DropdownMenuRadioGroup modelValue={String(this.$theme.darkMode)}>
              {themes.map(item => (
                <DropdownMenuRadioItem
                  key={String(item.mode)}
                  value={String(item.mode)}
                  onSelect={() => {
                    this.$theme.darkMode = item.mode as any;
                  }}
                >
                  {item.title}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </ClientOnly>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  renderThemeName() {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button
            variant="ghost"
            size="icon"
            class="size-9"
            aria-label={this.scope.locale.ThemeOrange()}
            title={this.scope.locale.ThemeOrange()}
          >
            {$icon(':outline:theme-outline', 24)}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent class="w-48">
          <ClientOnly>
            <DropdownMenuRadioGroup modelValue={this.$theme.name}>
              {this.getThemeNames().map(item => (
                <DropdownMenuRadioItem
                  key={item.name}
                  value={item.name}
                  onSelect={() => {
                    this.$theme.name = item.name as keyof IThemeRecord;
                  }}
                >
                  {item.title}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </ClientOnly>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  getThemeNames() {
    return [
      {
        name: 'home-theme:orange' satisfies keyof IThemeRecord,
        title: this.scope.locale.ThemeOrange(),
      },
      {
        name: 'home-theme:default' satisfies keyof IThemeRecord,
        title: this.scope.locale.ThemeBlue(),
      },
    ];
  }
}
