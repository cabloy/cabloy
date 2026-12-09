import type { IApiSchemaOptions } from 'zova-module-a-api';

import { BeanBase } from 'zova';
import { ApiSchema } from 'zova-module-a-api';

import {
  ApiApiHomeLegalpublicationPath,
  ApiApiHomeLegaltermsServicePath,
  ApiApiHomeLegalprivacyPolicyPath,
} from '../api/homeLegal.ts';

@ApiSchema()
export class ApiSchemaHomeLegal extends BeanBase {
  publication(options?: IApiSchemaOptions) {
    return this.$sdk.createApiSchemas(ApiApiHomeLegalpublicationPath, 'get', options);
  }

  termsService(options?: IApiSchemaOptions) {
    return this.$sdk.createApiSchemas(ApiApiHomeLegaltermsServicePath, 'get', options);
  }

  privacyPolicy(options?: IApiSchemaOptions) {
    return this.$sdk.createApiSchemas(ApiApiHomeLegalprivacyPolicyPath, 'get', options);
  }
}
