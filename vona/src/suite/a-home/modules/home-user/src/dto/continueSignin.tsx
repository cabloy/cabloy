import type { IDecoratorDtoOptions } from 'vona-module-a-web';

import { Api, v } from 'vona-module-a-openapiutils';
import { Dto } from 'vona-module-a-web';

export interface IDtoOptionsContinueSignin extends IDecoratorDtoOptions {}

@Dto<IDtoOptionsContinueSignin>()
export class DtoContinueSignin {
  @Api.field(v.regex(/^[a-f0-9]{64}$/))
  challenge: string;

  @Api.field(v.regex(/^[a-f0-9]{64}$/))
  browserProof: string;

  @Api.field(v.min(1), v.max(128))
  legalVersion: string;
}
