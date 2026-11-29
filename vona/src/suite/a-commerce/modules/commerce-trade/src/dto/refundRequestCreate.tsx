import type { IDecoratorDtoOptions } from 'vona-module-a-web';

import { Api, v } from 'vona-module-a-openapiutils';
import { Dto } from 'vona-module-a-web';
import { ZovaRender } from 'zova-rest-cabloy-basic-admin';

import { $locale } from '../.metadata/locales.ts';

export interface IDtoOptionsRefundRequestCreate extends IDecoratorDtoOptions {}

@Dto<IDtoOptionsRefundRequestCreate>()
export class DtoRefundRequestCreate {
  @Api.field(
    v.title($locale('RefundReason')),
    v.required(),
    v.min(1),
    v.max(255),
    ZovaRender.field('basic-text:formFieldTextarea', { rows: 3 }),
  )
  reason: string;

  @Api.field(v.required(), v.min(1), v.max(100))
  idempotencyKey: string;
}
