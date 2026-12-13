import { BeanBase } from 'vona';
import { Service } from 'vona-module-a-bean';

import type { IMiddlewareSystemOptionsAggregate } from '../bean/middlewareSystem.aggregate.ts';
import type {
  IRateLimitAggregatePolicy,
  IRateLimitResult,
  RateLimitAggregateDenial,
} from '../types/rateLimit.ts';

@Service()
export class ServiceRateLimitAggregate extends BeanBase {
  async admitConfigured(): Promise<RateLimitAggregateDenial | undefined> {
    const options = this.bean.onion.middlewareSystem.getOnionOptions('a-ratelimit:aggregate');
    if (!options || !this.bean.onion.checkOnionOptionsEnabled(options, this.ctx.path)) return;
    return this.admit(options);
  }

  async admit(
    options: IMiddlewareSystemOptionsAggregate,
  ): Promise<RateLimitAggregateDenial | undefined> {
    return this.admitPolicy(this.validate(options));
  }

  validate(options: IMiddlewareSystemOptionsAggregate): IRateLimitAggregatePolicy {
    return this.scope.service.rateLimit.validateAggregatePolicy(options.rateLimit);
  }

  async admitPolicy(
    policy: IRateLimitAggregatePolicy,
  ): Promise<RateLimitAggregateDenial | undefined> {
    let result: IRateLimitResult;
    try {
      result = await this.scope.service.rateLimit.admitAggregate(policy);
    } catch (error) {
      this.$logger.warn({
        event: 'rate_limit.redis_error',
        scope: 'aggregate',
        mode: policy.mode,
        error: error instanceof Error ? error.name : 'Error',
      });
      if (policy.mode === 'observe') return;
      return { status: 503 };
    }
    if (result.allowed) return;
    this.$logger.warn({
      event: policy.mode === 'observe' ? 'rate_limit.would_reject' : 'rate_limit.rejected',
      scope: 'aggregate',
      mode: policy.mode,
      limit: policy.limit,
    });
    if (policy.mode === 'observe') return;
    return {
      status: 429,
      limit: result.limit,
      retryAfterSeconds: result.retryAfterSeconds,
    };
  }
}
