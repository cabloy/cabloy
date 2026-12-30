import type { IThemeRecord } from 'zova-module-a-style';

import { BeanRenderBase, ClientOnly } from 'zova';
import { Render } from 'zova-module-a-bean';
import { $icon } from 'zova-module-a-icon';
import { ZButton } from 'zova-module-basic-button';
import { closeNearestDetails } from 'zova-module-home-base';

@Render()
export class RenderTheme extends BeanRenderBase {
  renderThemeDark() {
    const themes = [
      {
        mode: false,
        title: this.scope.locale.ThemeLight(),
      },
      {
        mode: true,
        title: this.scope.locale.ThemeDark(),
      },
      {
        mode: 'auto',
        title: this.scope.locale.ThemeAuto(),
      },
    ];
    return (
      <div class="relative min-w-0">
        <details>
          <summary
            class="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted"
            aria-label={this.scope.locale.ColorMode()}
            title={this.scope.locale.ColorMode()}
          >
            {$icon('::dark-theme', 24)}
            <span class="lg:hidden">{this.scope.locale.ColorMode()}</span>
          </summary>
          <ClientOnly>
            <ul class="absolute right-0 z-50 mt-2 w-48 rounded-lg border border-border bg-popover p-2 text-popover-foreground shadow-lg">
              {themes.map(item => {
                return (
                  <li
                    key={item.mode.toString()}
                    class={this.$theme.darkMode === item.mode ? 'disabled' : ''}
                  >
                    <ZButton
                      class="w-full justify-start border-0 bg-transparent text-left hover:bg-muted"
                      disabled={this.$theme.darkMode === item.mode}
                      onPerform={event => {
                        this.$theme.darkMode = item.mode as any;
                        closeNearestDetails({ currentTarget: event.target });
                      }}
                    >
                      {$icon(this.$theme.darkMode === item.mode ? '::done' : '::none', 24)}
                      {item.title}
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

  renderThemeName() {
    const themes = this.getThemeNames();
    return (
      <div class="relative min-w-0">
        <details>
          <summary
            class="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted"
            aria-label={this.scope.locale.ThemeOrange()}
          >
            {$icon(':outline:theme-outline', 24)}
          </summary>
          <ClientOnly>
            <ul class="absolute right-0 z-50 mt-2 w-48 rounded-lg border border-border bg-popover p-2 text-popover-foreground shadow-lg">
              {themes.map(item => {
                return (
                  <li key={item.name} class={this.$theme.name === item.name ? 'disabled' : ''}>
                    <a
                      class="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted"
                      onClick={event => {
                        this.$theme.name = item.name as keyof IThemeRecord;
                        closeNearestDetails(event);
                      }}
                    >
                      {$icon(this.$theme.name === item.name ? '::done' : '::none', 24)}
                      {item.title}
                    </a>
                  </li>
                );
              })}
            </ul>
          </ClientOnly>
        </details>
      </div>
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
