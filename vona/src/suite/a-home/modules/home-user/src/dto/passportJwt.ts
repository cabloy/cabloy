import type { IDecoratorDtoOptions } from 'vona-module-a-web';

import { DtoJwtToken } from 'vona-module-a-jwt';
import { Api, v } from 'vona-module-a-openapiutils';
import { Dto } from 'vona-module-a-web';
import { DtoLegalAcceptanceReceipt } from 'vona-module-home-legal';

import { DtoPassport } from './passport.ts';

export interface IDtoOptionsPassportJwt extends IDecoratorDtoOptions {}

@Dto<IDtoOptionsPassportJwt>()
export class DtoPassportJwt {
  @Api.field()
  passport: DtoPassport;

  @Api.field()
  jwt: DtoJwtToken;

  @Api.field(v.optional(), v.object(DtoLegalAcceptanceReceipt))
  legalAcceptance?: DtoLegalAcceptanceReceipt;
}
