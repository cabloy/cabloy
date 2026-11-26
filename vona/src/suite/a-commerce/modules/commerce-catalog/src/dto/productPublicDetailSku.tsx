import type { IDecoratorDtoOptions } from 'vona-module-a-web';

import { Api, v } from 'vona-module-a-openapiutils';
import { Dto } from 'vona-module-a-web';
import z from 'zod';

import { DtoProductPublicSku } from './productPublicSku.tsx';

export interface IDtoOptionsProductPublicDetailSku extends IDecoratorDtoOptions {}

@Dto<IDtoOptionsProductPublicDetailSku>()
export class DtoProductPublicDetailSku extends DtoProductPublicSku {
  @Api.field(v.required(), v.array(z.string()))
  specificationValues: string[];
}
