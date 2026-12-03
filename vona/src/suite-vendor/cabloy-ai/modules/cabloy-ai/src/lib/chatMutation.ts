import type { TableIdentity as TypeTableIdentity } from 'table-identity';
import type { IControllerToolEntry } from 'vona-module-a-ssr';

import { TableIdentity } from 'table-identity';
import { runWithZodQueryCoercion } from 'vona';
import { z } from 'zod';

export const chatResourceMutationOperationSchema = z.enum(['create', 'update', 'delete']);
export type TypeChatResourceMutationOperation = z.infer<typeof chatResourceMutationOperationSchema>;

const chatResourceMutationIdentitySchema = z.union([z.string().min(1), z.number().finite()]);

export const chatResourceMutationSchema = z
  .object({
    resource: z.string().min(1),
    operation: chatResourceMutationOperationSchema,
    ids: z.array(chatResourceMutationIdentitySchema).min(1).optional(),
  })
  .strict();

export type TypeChatResourceMutation = z.infer<typeof chatResourceMutationSchema>;

function normalizeIdentity(value: unknown): TypeTableIdentity | undefined {
  if (typeof value === 'string') {
    if (!value.trim()) return;
    return TableIdentity.isValid(value) ? value : undefined;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return;
    return TableIdentity.isValid(value) ? value : undefined;
  }
}

function normalizeIds(values: readonly unknown[]): TypeTableIdentity[] | undefined {
  const result: TypeTableIdentity[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const id = normalizeIdentity(value);
    if (id === undefined) return;
    const key = String(id);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(id);
    }
  }
  return result.length ? result : undefined;
}

function objectValue(value: unknown, key: string): unknown {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

function routeId(args: Record<string, unknown>): TypeTableIdentity | undefined {
  const params = objectValue(args.params, 'id');
  return normalizeIdentity(params === undefined ? args.id : params);
}

function createId(result: Record<string, unknown>): TypeTableIdentity | undefined {
  return normalizeIdentity(result.result);
}

/**
 * Derive the small, public synchronization payload only after a tool Action
 * has returned an acknowledged result. Never inspect arbitrary nested output.
 */
export function deriveChatResourceMutation(
  entry: Pick<IControllerToolEntry, 'resource' | 'resourceMutationOperation'>,
  args: Record<string, unknown>,
  result: Record<string, unknown>,
): TypeChatResourceMutation | undefined {
  const resource = entry.resource;
  const operation = entry.resourceMutationOperation;
  if (!resource || !operation) return;

  let ids: TypeTableIdentity[] | undefined;
  if (operation === 'create') {
    const id = createId(result);
    ids = id === undefined ? undefined : [id];
  } else {
    const id = routeId(args);
    if (id !== undefined) {
      ids = [id];
    } else {
      const body = objectValue(args, 'body');
      const bulkIds = objectValue(body, 'ids') ?? args.ids;
      if (Array.isArray(bulkIds)) ids = normalizeIds(bulkIds);
    }
  }

  // These IDs are already normalized, not URL query values.
  return runWithZodQueryCoercion(false, () =>
    chatResourceMutationSchema.parse({ resource, operation, ...(ids && { ids }) }),
  );
}
