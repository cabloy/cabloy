import type { TableIdentity } from 'table-identity';

import { TableIdentity as TableIdentityUtil } from 'table-identity';

export async function invalidateResourceMutationQueries(options: {
  operation: 'create' | 'update' | 'delete';
  ids?: readonly TableIdentity[];
  invalidateQueries: (options: { queryKey: readonly unknown[] }) => Promise<void>;
  keyItemRoot: (id: TableIdentity) => readonly unknown[];
}): Promise<void> {
  const { operation, ids, invalidateQueries, keyItemRoot } = options;
  await invalidateQueries({ queryKey: ['select'] });
  if (operation === 'create' || !ids?.length) return;
  const seen = new Set<string>();
  await Promise.all(
    ids
      .filter(id => TableIdentityUtil.isValid(id))
      .filter(id => {
        const key = String(id);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map(id => invalidateQueries({ queryKey: keyItemRoot(id) })),
  );
}
