import type { TableIdentity } from 'table-identity';
import type { IDecoratorEntityOptions } from 'vona-module-a-orm';

import { Api, v } from 'vona-module-a-openapiutils';
import { Entity, EntityBase } from 'vona-module-a-orm';
import { z } from 'zod';

import type { TypeChatImageState } from '../lib/chatImage.ts';
import type { TypeChatToolPayload } from '../lib/chatProposal.ts';

import { chatImageStateSchema } from '../lib/chatImage.ts';
import { chatToolPayloadSchema } from '../lib/chatProposal.ts';

export interface IEntityOptionsProposal extends IDecoratorEntityOptions {}
export const chatProposalStatuses = [
  'pending',
  'claimed',
  'succeeded',
  'rejected',
  'expired',
  'unavailable',
  'unknown',
] as const;
export type TypeChatProposalStatus = (typeof chatProposalStatuses)[number];

@Entity<IEntityOptionsProposal>('cabloyAiProposal')
export class EntityProposal extends EntityBase {
  @Api.field(v.required(), v.tableIdentity())
  userId: TableIdentity;

  @Api.field(v.required(), v.tableIdentity())
  authId: TableIdentity;

  @Api.field(v.required(), v.tableIdentity())
  conversationId: TableIdentity;

  @Api.field(v.required(), v.tableIdentity())
  runId: TableIdentity;

  @Api.field(v.required(), z.string().max(255))
  ssrSiteId: string;

  @Api.field(v.required(), z.string().max(255))
  controller: string;

  @Api.field(v.required(), z.string().max(100))
  action: string;

  @Api.field(v.required(), z.string().max(128))
  toolName: string;

  @Api.field(v.required(), chatToolPayloadSchema)
  args: TypeChatToolPayload;

  @Api.field(chatImageStateSchema, v.nullable())
  image?: TypeChatImageState | null;

  @Api.field(v.required(), z.number().int())
  expiresAt: number;

  @Api.field(v.required(), z.enum(chatProposalStatuses))
  status: TypeChatProposalStatus;

  @Api.field(chatToolPayloadSchema, v.nullable())
  result: TypeChatToolPayload | null;
}
