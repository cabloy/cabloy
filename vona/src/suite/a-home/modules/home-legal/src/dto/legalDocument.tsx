import type { IDecoratorDtoOptions } from 'vona-module-a-web';

import { Api, v } from 'vona-module-a-openapiutils';
import { Dto } from 'vona-module-a-web';

export interface IDtoOptionsLegalDocument extends IDecoratorDtoOptions {}

@Dto<IDtoOptionsLegalDocument>()
export class DtoLegalDocument {
  @Api.field(v.max(128))
  version: string;

  @Api.field()
  text: string;
}
