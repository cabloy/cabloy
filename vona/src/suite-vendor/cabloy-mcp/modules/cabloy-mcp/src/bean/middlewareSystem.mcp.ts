import type { Next, VonaContext } from 'vona';
import type {
  IDecoratorMiddlewareSystemOptions,
  IMiddlewareSystemExecute,
} from 'vona-module-a-aspect';

import { BeanBase } from 'vona';
import { MiddlewareSystem, SymbolMiddlewareSystemPassesStatic } from 'vona-module-a-aspect';

import { mcpRequestSiteId } from '../lib/resourceServer.ts';

export interface IMiddlewareSystemOptionsMcp extends IDecoratorMiddlewareSystemOptions {}

@MiddlewareSystem<IMiddlewareSystemOptionsMcp>({
  dependents: ['a-logger:httpLog', 'a-instance:app'],
})
export class MiddlewareSystemMcp extends BeanBase implements IMiddlewareSystemExecute {
  static [SymbolMiddlewareSystemPassesStatic](ctx: VonaContext) {
    return ctx.path !== '/mcp' && !mcpRequestSiteId(ctx.path);
  }

  async execute(_options: IMiddlewareSystemOptionsMcp, next: Next) {
    if (MiddlewareSystemMcp[SymbolMiddlewareSystemPassesStatic](this.ctx)) return next();
    this.ctx.respond = false;
    const { handleMcpRequest } = await import('../lib/mcpTransport.ts');
    await handleMcpRequest(this.app, this.ctx.req, this.ctx.res);
  }
}
