import type { IDecoratorDtoOptions } from 'vona-module-a-web';

import { Api, v } from 'vona-module-a-openapiutils';
import { Dto } from 'vona-module-a-web';

import { DtoLegalDocument } from './legalDocument.tsx';

export interface IDtoOptionsLegalDocumentResult extends IDecoratorDtoOptions {}

@Dto<IDtoOptionsLegalDocumentResult>()
export class DtoLegalDocumentResult {
  @Api.field(v.object(DtoLegalDocument))
  document: DtoLegalDocument;
}
