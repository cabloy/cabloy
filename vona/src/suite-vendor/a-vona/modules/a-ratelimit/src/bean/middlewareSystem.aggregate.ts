import type { Next } from 'vona';
import type {
  IDecoratorMiddlewareSystemOptions,
  IMiddlewareSystemExecute,
} from 'vona-module-a-aspect';

import { BeanBase } from 'vona';
import { MiddlewareSystem, SymbolMiddlewareSystemStaticChain } from 'vona-module-a-aspect';
import { MiddlewareSystemStatic } from 'vona-module-a-static';

import type { IRateLimitAggregatePolicy, RateLimitAggregateDenial } from '../types/rateLimit.ts';

export interface IMiddlewareSystemOptionsAggregate extends IDecoratorMiddlewareSystemOptions {
  rateLimit?: IRateLimitAggregatePolicy;
}

@MiddlewareSystem<IMiddlewareSystemOptionsAggregate>({
  enable: false,
  dependencies: 'a-logger:httpLog',
  dependents: ['a-metrics:health', 'a-instance:app'],
})
export class MiddlewareSystemAggregate extends BeanBase implements IMiddlewareSystemExecute {
  async execute(options: IMiddlewareSystemOptionsAggregate, next: Next) {
    const service = this.scope.service.rateLimitAggregate;
    const policy = service.validate(options);
    const ctx = this.ctx;
    const admit = async () => {
      const denial = await service.admitPolicy(policy);
      if (!denial) return true;
      this._rejectDenial(denial);
      return false;
    };
    const chain = ctx[SymbolMiddlewareSystemStaticChain];
    const target = chain?.findTarget('a-ratelimit:aggregate', 'a-static:static');
    if (chain && target?.beanClass === MiddlewareSystemStatic) {
      const staticMiddleware = target.getBean();
      if (
        staticMiddleware instanceof MiddlewareSystemStatic &&
        (await staticMiddleware.prepareStaticProof(ctx, target.options))
      ) {
        let admission: Promise<boolean> | undefined;
        chain.admitFallback = () => (admission ??= admit());
        return next();
      }
    }
    if (await admit()) return next();
  }

  private _rejectDenial(denial: RateLimitAggregateDenial) {
    if (denial.status === 429) {
      this.ctx.set('Retry-After', String(denial.retryAfterSeconds));
    }
    this._reject(
      denial.status,
      denial.status === 429 ? 'Too Many Requests' : 'Service Unavailable',
    );
  }

  private _reject(status: number, message: string) {
    this.ctx.status = status;
    this.ctx.type = 'application/json';
    this.ctx.body = { code: status, message };
  }
}
