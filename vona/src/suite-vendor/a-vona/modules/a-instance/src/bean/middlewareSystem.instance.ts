import type { Next } from 'vona';
import type {
  IDecoratorMiddlewareSystemOptions,
  IMiddlewareSystemExecute,
} from 'vona-module-a-aspect';

import { BeanBase } from 'vona';
import { MiddlewareSystem, SymbolMiddlewareSystemPassesStatic } from 'vona-module-a-aspect';

export interface IMiddlewareSystemOptionsInstance extends IDecoratorMiddlewareSystemOptions {}

@MiddlewareSystem<IMiddlewareSystemOptionsInstance>({ dependencies: 'a-instance:app' })
export class MiddlewareSystemInstance extends BeanBase implements IMiddlewareSystemExecute {
  static [SymbolMiddlewareSystemPassesStatic]() {
    return true;
  }

  async execute(_options: IMiddlewareSystemOptionsInstance, next: Next) {
    // health probes must not select or initialize a tenant instance
    if (this.ctx.path.startsWith('/health/')) return next();
    // init instance
    await this.scope.service.instance.initInstance();
    // next
    return next();
  }
}
