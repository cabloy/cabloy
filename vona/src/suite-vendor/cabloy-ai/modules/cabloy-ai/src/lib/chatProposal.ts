import type { IControllerToolIdentity } from 'vona-module-a-ssr';

import { z } from 'zod';

import type { TypeChatImageState } from './chatImage.ts';

export const chatToolPayloadSchema = z.record(z.string(), z.json());
export type TypeChatToolPayload = z.infer<typeof chatToolPayloadSchema>;

export interface IChatProposalCandidate extends IControllerToolIdentity {
  toolName: string;
  args: TypeChatToolPayload;
  image?: TypeChatImageState;
}
