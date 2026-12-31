import type { IThemeHandler, IThemeHandlerApplyParams } from 'zova-module-a-style';

import { BeanBase, UseScope } from 'zova';
import { Meta } from 'zova-module-a-meta';
import { ScopeModuleASsr } from 'zova-module-a-ssr';

@Meta()
export class MetaThemeHandler extends BeanBase implements IThemeHandler {
  @UseScope()
  $$scopeSsr: ScopeModuleASsr;

  async apply({ name, dark }: IThemeHandlerApplyParams): Promise<void> {
    // `data-theme` selects the brand theme; shadcn-vue uses the `dark` class for light/dark mode.
    if (process.env.CLIENT) {
      // client
      // Apply immediately as well as through the meta store. This keeps the visible
      // shadcn-vue color mode in sync with the theme selection without waiting for
      // the debounced meta update cycle.
      document.body.classList.toggle('dark', dark);
      document.body.setAttribute('data-theme', name);
      this.$useMeta({
        bodyAttr: { 'data-theme': name },
        bodyClass: { dark },
      });
    } else {
      // server
      if (!this.$ssr.profileOptions.useCookie) {
        // BeanTheme applies twice in SSR Web mode so both dark/light markers are available here.
        this.$useMeta({
          bodyAttr: {
            'data-theme': name,
            [`data-ssr-theme-dark-${dark}`]: dark ? 'dark' : 'light',
          },
        });
      } else {
        this.$useMeta({
          bodyAttr: { 'data-theme': name },
          bodyClass: { dark },
        });
      }
    }
  }
}
