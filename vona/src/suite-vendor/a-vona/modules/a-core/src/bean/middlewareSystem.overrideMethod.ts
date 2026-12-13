import type { Next, VonaContext } from 'vona';
import type {
  IDecoratorMiddlewareSystemOptions,
  IMiddlewareSystemExecute,
} from 'vona-module-a-aspect';

import overrideMethodImport from 'koa-override';
import { BeanBase } from 'vona';
import { MiddlewareSystem, SymbolMiddlewareSystemPassesStatic } from 'vona-module-a-aspect';

const overrideMethod = overrideMethodImport as any;

export interface IMiddlewareSystemOptionsOverrideMethod extends IDecoratorMiddlewareSystemOptions {
  allowedMethods?: string[];
}

@MiddlewareSystem<IMiddlewareSystemOptionsOverrideMethod>({
  dependencies: 'a-core:notfound',
  allowedMethods: ['POST'],
})
export class MiddlewareSystemOverrideMethod extends BeanBase implements IMiddlewareSystemExecute {
  private _overrideMethod: any;

  static [SymbolMiddlewareSystemPassesStatic](
    ctx: VonaContext,
    options: IMiddlewareSystemOptionsOverrideMethod,
  ) {
    return !(options.allowedMethods ?? ['POST']).includes(ctx.method);
  }

  async execute(options: IMiddlewareSystemOptionsOverrideMethod, next: Next) {
    if (!this._overrideMethod) {
      this._overrideMethod = overrideMethod(options);
    }
    return this._overrideMethod(this.ctx, next);
  }
}
