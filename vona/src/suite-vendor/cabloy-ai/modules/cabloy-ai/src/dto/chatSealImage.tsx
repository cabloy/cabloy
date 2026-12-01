import type { TableIdentity } from 'table-identity';
import type { IDecoratorDtoOptions } from 'vona-module-a-web';

import { Api, v } from 'vona-module-a-openapiutils';
import { Dto } from 'vona-module-a-web';
import { z } from 'zod';

import type { TypeChatImageReview } from '../lib/chatImage.ts';

import { chatImageReviewSchema } from '../lib/chatImage.ts';
import { DtoChatHistoryRequest } from './chatHistoryRequest.tsx';

export interface IDtoOptionsChatSealImage extends IDecoratorDtoOptions {}

@Dto<IDtoOptionsChatSealImage>()
export class DtoChatSealImage extends DtoChatHistoryRequest {
  @Api.field(v.required(), v.tableIdentity())
  proposalId: TableIdentity;

  @Api.field(v.required(), z.string().regex(/^[a-f0-9]{64}$/))
  policyKey: string;

  @Api.field(v.required(), chatImageReviewSchema)
  review: TypeChatImageReview;
}
