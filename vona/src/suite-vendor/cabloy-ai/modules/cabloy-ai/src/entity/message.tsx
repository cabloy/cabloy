import type { TableIdentity } from 'table-identity';
import type { IDecoratorEntityOptions } from 'vona-module-a-orm';

import { Api, v } from 'vona-module-a-openapiutils';
import { Entity, EntityBase } from 'vona-module-a-orm';
import { z } from 'zod';

import type { TypeChatResourceMutation } from '../lib/chatMutation.ts';

import { chatResourceMutationSchema } from '../lib/chatMutation.ts';

export interface IEntityOptionsMessage extends IDecoratorEntityOptions {}

@Entity<IEntityOptionsMessage>('cabloyAiMessage')
export class EntityMessage extends EntityBase {
  @Api.field(v.required(), v.tableIdentity())
  conversationId: TableIdentity;

  @Api.field(v.required(), v.tableIdentity())
  userId: TableIdentity;

  @Api.field(v.required(), v.tableIdentity())
  runId: TableIdentity;

  /** Tool-assisted replies and receipts are saved as transcript text, not tool protocol. */
  @Api.field(v.required(), z.enum(['user', 'assistant', 'assistant_tool']))
  role: 'user' | 'assistant' | 'assistant_tool';

  @Api.field(v.required(), z.string())
  text: string;

  @Api.field(v.required(), v.nullable(), chatResourceMutationSchema)
  resourceMutation: TypeChatResourceMutation | null;
}
