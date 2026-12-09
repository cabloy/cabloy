import type { IDecoratorDtoOptions } from 'vona-module-a-web';

import { Api, v } from 'vona-module-a-openapiutils';
import { Dto } from 'vona-module-a-web';

export interface IDtoOptionsPendingSignin extends IDecoratorDtoOptions {}

@Dto<IDtoOptionsPendingSignin>()
export class DtoPendingSignin {
  @Api.field()
  challenge: string;

  @Api.field(v.max(128))
  version: string;
}
