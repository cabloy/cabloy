import type { TableIdentity } from 'table-identity';
import type { IDecoratorDtoOptions } from 'vona-module-a-web';

import { Api, v } from 'vona-module-a-openapiutils';
import { Dto } from 'vona-module-a-web';
import { z } from 'zod';

export interface IDtoOptionsChatProposal extends IDecoratorDtoOptions {}

@Dto<IDtoOptionsChatProposal>()
export class DtoChatProposal {
  @Api.field(v.required(), v.tableIdentity())
  id: TableIdentity;

  @Api.field(v.required(), v.tableIdentity())
  runId: TableIdentity;

  @Api.field(v.required(), z.string())
  toolName: string;

  @Api.field(v.optional(), z.string())
  displayLabel?: string;

  @Api.field(v.required(), z.array(z.object({ field: z.string(), value: z.string() })))
  preview: { field: string; value: string }[];

  @Api.field(v.required(), z.number().int())
  expiresAt: number;
}
