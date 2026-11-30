import type { IControllerToolIdentity } from 'vona-module-a-ssr';

import { z } from 'zod';

import type { TypeChatImageState } from './chatImage.ts';

export const chatToolPayloadSchema = z.record(z.string(), z.json());
export type TypeChatToolPayload = z.infer<typeof chatToolPayloadSchema>;

// Proposal arguments were validated as wire JSON before storage. Vona's JSON
// column reader can revive ISO timestamps; restore them before strict validation.
export function restoreStoredToolPayload(value: unknown): unknown {
  if (value instanceof Date && Number.isFinite(value.getTime())) return value.toISOString();
  if (Array.isArray(value)) return value.map(restoreStoredToolPayload);
  if (
    value &&
    typeof value === 'object' &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
  ) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, restoreStoredToolPayload(item)]),
    );
  }
  return value;
}

export interface IChatProposalCandidate extends IControllerToolIdentity {
  toolName: string;
  args: TypeChatToolPayload;
  image?: TypeChatImageState;
}
