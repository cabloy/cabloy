import type { Next, VonaContext } from 'vona';
import type {
  IDecoratorMiddlewareSystemOptions,
  IMiddlewareSystemExecute,
} from 'vona-module-a-aspect';

import { BeanBase } from 'vona';
import { MiddlewareSystem, SymbolMiddlewareSystemPassesStatic } from 'vona-module-a-aspect';

import { handleMcpResourceMetadata, mcpResourceMetadataPath } from '../lib/resourceServer.ts';

export interface IMiddlewareSystemOptionsResourceMetadata extends IDecoratorMiddlewareSystemOptions {}

@MiddlewareSystem<IMiddlewareSystemOptionsResourceMetadata>({
  dependents: ['a-logger:httpLog', 'a-instance:app'],
})
export class MiddlewareSystemResourceMetadata extends BeanBase implements IMiddlewareSystemExecute {
  static [SymbolMiddlewareSystemPassesStatic](ctx: VonaContext) {
    return (
      ctx.path !== mcpResourceMetadataPath && !ctx.path.startsWith(`${mcpResourceMetadataPath}/`)
    );
  }

  async execute(_options: IMiddlewareSystemOptionsResourceMetadata, next: Next) {
    if (MiddlewareSystemResourceMetadata[SymbolMiddlewareSystemPassesStatic](this.ctx))
      return next();
    this.ctx.respond = false;
    handleMcpResourceMetadata(this.app, this.ctx.req, this.ctx.res);
  }
}
