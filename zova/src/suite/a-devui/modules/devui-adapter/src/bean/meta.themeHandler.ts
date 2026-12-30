import type { IThemeHandler, IThemeHandlerApplyParams } from 'zova-module-a-style';

import { BeanBase, UseScope } from 'zova';
import { Meta } from 'zova-module-a-meta';
import { ScopeModuleASsr } from 'zova-module-a-ssr';

@Meta()
export class MetaThemeHandler extends BeanBase implements IThemeHandler {
  @UseScope()
  $$scopeSsr: ScopeModuleASsr;

  async apply({ dark }: IThemeHandlerApplyParams): Promise<void> {
    // themeName
    const themeName = dark ? 'dark' : 'light';
    // data-theme
    if (process.env.CLIENT) {
      // client
      this.$useMeta({
        bodyAttr: { 'data-theme': themeName },
      });
    } else {
      // server
      if (!this.$ssr.profileOptions.useCookie) {
        // BeanTheme applies twice in SSR Web mode so both dark/light markers are available here.
        this.$useMeta({ bodyAttr: { [`data-ssr-theme-dark-${dark}`]: themeName } });
      } else {
        this.$useMeta({
          bodyAttr: { 'data-theme': themeName },
        });
      }
    }
  }
}
