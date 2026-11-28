import type { TableIdentity } from 'table-identity';
import type { IDecoratorDtoOptions } from 'vona-module-a-web';

import { Api, v } from 'vona-module-a-openapiutils';
import { Dto } from 'vona-module-a-web';
import { z } from 'zod';

import { DtoChatHistoryRequest } from './chatHistoryRequest.tsx';

export interface IDtoOptionsChatDecision extends IDecoratorDtoOptions {}

@Dto<IDtoOptionsChatDecision>()
export class DtoChatDecision extends DtoChatHistoryRequest {
  @Api.field(v.required(), v.tableIdentity())
  proposalId: TableIdentity;

  @Api.field(v.required(), z.enum(['confirm', 'reject']))
  decision: 'confirm' | 'reject';
}
