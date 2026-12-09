import type { IApiActionOptions } from 'zova-module-a-api';

import { Api, BeanApiBase } from 'zova-module-a-api';

import type { paths } from './openapi/index.ts';

import { OpenApiBaseURL } from './openapi/index.ts';

/** HomeLegal_publication */
export const ApiApiHomeLegalpublicationPath = '/api/home/legal/publication';
export type ApiApiHomeLegalpublicationPath = '/api/home/legal/publication';
export type ApiApiHomeLegalpublicationMethod = 'get';
export type ApiApiHomeLegalpublicationResponseBody =
  paths[ApiApiHomeLegalpublicationPath][ApiApiHomeLegalpublicationMethod]['responses']['200']['content']['application/json']['data'];

/** HomeLegal_termsService */
export const ApiApiHomeLegaltermsServicePath = '/api/home/legal/termsService/{version}/{locale}';
export type ApiApiHomeLegaltermsServicePath = '/api/home/legal/termsService/{version}/{locale}';
export type ApiApiHomeLegaltermsServiceMethod = 'get';
export type ApiApiHomeLegaltermsServiceRequestParams =
  paths[ApiApiHomeLegaltermsServicePath][ApiApiHomeLegaltermsServiceMethod]['parameters']['path'];
export type ApiApiHomeLegaltermsServiceResponseBody =
  paths[ApiApiHomeLegaltermsServicePath][ApiApiHomeLegaltermsServiceMethod]['responses']['200']['content']['application/json']['data'];

/** HomeLegal_privacyPolicy */
export const ApiApiHomeLegalprivacyPolicyPath = '/api/home/legal/privacyPolicy/{version}/{locale}';
export type ApiApiHomeLegalprivacyPolicyPath = '/api/home/legal/privacyPolicy/{version}/{locale}';
export type ApiApiHomeLegalprivacyPolicyMethod = 'get';
export type ApiApiHomeLegalprivacyPolicyRequestParams =
  paths[ApiApiHomeLegalprivacyPolicyPath][ApiApiHomeLegalprivacyPolicyMethod]['parameters']['path'];
export type ApiApiHomeLegalprivacyPolicyResponseBody =
  paths[ApiApiHomeLegalprivacyPolicyPath][ApiApiHomeLegalprivacyPolicyMethod]['responses']['200']['content']['application/json']['data'];

@Api()
export class ApiHomeLegal extends BeanApiBase {
  publication(options?: IApiActionOptions) {
    return this.$fetch.get<any, ApiApiHomeLegalpublicationResponseBody>(
      ApiApiHomeLegalpublicationPath,
      this.$configPrepare(OpenApiBaseURL(this.sys), options),
    );
  }

  termsService(
    options: {
      params: ApiApiHomeLegaltermsServiceRequestParams;
    } & IApiActionOptions,
  ) {
    return this.$fetch.get<any, ApiApiHomeLegaltermsServiceResponseBody>(
      this.$pathTranslate(ApiApiHomeLegaltermsServicePath, options.params),
      this.$configPrepare(OpenApiBaseURL(this.sys), options),
    );
  }

  privacyPolicy(
    options: {
      params: ApiApiHomeLegalprivacyPolicyRequestParams;
    } & IApiActionOptions,
  ) {
    return this.$fetch.get<any, ApiApiHomeLegalprivacyPolicyResponseBody>(
      this.$pathTranslate(ApiApiHomeLegalprivacyPolicyPath, options.params),
      this.$configPrepare(OpenApiBaseURL(this.sys), options),
    );
  }
}
