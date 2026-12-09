import type { IDecoratorDtoOptions } from 'vona-module-a-web';

import { Api, v } from 'vona-module-a-openapiutils';
import { Dto } from 'vona-module-a-web';

export interface IDtoOptionsLegalPublication extends IDecoratorDtoOptions {}

@Dto<IDtoOptionsLegalPublication>()
export class DtoLegalPublication {
  @Api.field(v.max(128))
  version: string;
}
