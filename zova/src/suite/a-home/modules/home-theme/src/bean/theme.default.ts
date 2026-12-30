import type {
  IDecoratorThemeOptions,
  IThemeApplyParams,
  IThemeApplyResult,
  IThemeBase,
  ThemeToken,
} from 'zova-module-a-style';

import { BeanThemeBase, Theme } from 'zova-module-a-style';

export interface IThemeOptionsDefault extends IDecoratorThemeOptions {}

@Theme<IThemeOptionsDefault>()
export class ThemeDefault extends BeanThemeBase implements IThemeBase {
  async apply({ name, dark }: IThemeApplyParams): Promise<IThemeApplyResult> {
    const token: ThemeToken = {
      color: {
        primary: dark ? 'oklch(0.985 0 0)' : 'oklch(0.205 0 0)',
      },
      var: {
        borderColor: dark ? 'oklch(1 0 0 / 10%)' : 'oklch(0.922 0 0)',
      },
      component: {
        page: {
          background: dark ? 'oklch(0.145 0 0)' : 'oklch(1 0 0)',
          color: dark ? 'oklch(0.985 0 0)' : 'oklch(0.145 0 0)',
        },
      },
    };
    return {
      token: this.mergeOptionsToken({ name, dark }, token),
    };
  }
}
