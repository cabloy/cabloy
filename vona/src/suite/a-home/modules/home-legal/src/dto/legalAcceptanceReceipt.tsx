import type { IDecoratorDtoOptions } from 'vona-module-a-web';

import { Api, v } from 'vona-module-a-openapiutils';
import { Dto } from 'vona-module-a-web';

export interface IDtoOptionsLegalAcceptanceReceipt extends IDecoratorDtoOptions {}

@Dto<IDtoOptionsLegalAcceptanceReceipt>()
export class DtoLegalAcceptanceReceipt {
  @Api.field()
  legalId: string;

  @Api.field(v.max(128))
  legalVersion: string;
}
