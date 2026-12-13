import type { Next } from 'vona';
import type { IDecoratorInterceptorOptionsGlobal, IInterceptorExecute } from 'vona-module-a-aspect';

import { BeanBase, Global } from 'vona';
import { Interceptor } from 'vona-module-a-aspect';

import type { BodyParserOptions } from '../types/bodyParser.ts';

export interface IInterceptorOptionsBodyReq extends IDecoratorInterceptorOptionsGlobal {
  parser: BodyParserOptions;
  /** Do not retain the raw body or propagate parser details from this action. */
  sensitive?: boolean;
}

@Interceptor<IInterceptorOptionsBodyReq>({
  dependencies: 'a-openapischema:openapiSchema',
  parser: {
    enableTypes: ['json', 'form'],
    encoding: 'utf8',
    formLimit: '20mb',
    jsonLimit: '20mb',
    textLimit: '20mb',
    xmlLimit: '20mb',
    jsonStrict: true,
    detectJSON: undefined,
    parsedMethods: ['POST', 'PUT', 'PATCH', 'DELETE'],
    extendTypes: {},
  },
})
@Global()
export class InterceptorBodyReq extends BeanBase implements IInterceptorExecute {
  async execute(options: IInterceptorOptionsBodyReq, next: Next) {
    // parse
    if (!options.sensitive) {
      await this.bean.bodyReq.parse(options.parser);
      return next();
    }
    try {
      await this.bean.bodyReq.parse(options.parser, true);
      return await next();
    } finally {
      Reflect.deleteProperty(this.ctx.request, 'body');
      Reflect.deleteProperty(this.ctx.request, 'rawBody');
    }
  }
}
