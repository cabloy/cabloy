import type { IDecoratorDtoOptions } from 'vona-module-a-web';

import { Api, v } from 'vona-module-a-openapiutils';
import { Dto } from 'vona-module-a-web';

import { DtoLegalPublication } from './legalPublication.tsx';

export interface IDtoOptionsLegalStatus extends IDecoratorDtoOptions {}

@Dto<IDtoOptionsLegalStatus>()
export class DtoLegalStatus {
  @Api.field(v.optional(), v.object(DtoLegalPublication))
  publication?: DtoLegalPublication;
}
