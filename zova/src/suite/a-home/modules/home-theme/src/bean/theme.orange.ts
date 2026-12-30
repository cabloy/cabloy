import type {
  IDecoratorThemeOptions,
  IThemeApplyParams,
  IThemeApplyResult,
  IThemeBase,
  ThemeToken,
} from 'zova-module-a-style';

import { BeanThemeBase, Theme } from 'zova-module-a-style';

export interface IThemeOptionsOrange extends IDecoratorThemeOptions {}

@Theme<IThemeOptionsOrange>()
export class ThemeOrange extends BeanThemeBase implements IThemeBase {
  async apply({ name, dark }: IThemeApplyParams): Promise<IThemeApplyResult> {
    const token: ThemeToken = {
      color: {
        primary: '#f28238',
      },
      var: {
        borderColor: '#f28d49',
      },
      component: {
        page: {
          background: dark ? 'oklch(0.2533 0.016 252.42)' : 'oklch(1 0 0)',
          color: dark ? 'oklch(0.985 0 0)' : 'oklch(0.145 0 0)',
        },
      },
    };
    return {
      token: this.mergeOptionsToken({ name, dark }, token),
    };
  }
}
