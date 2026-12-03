import assert from 'node:assert/strict';
import test from 'node:test';

import { invalidateResourceMutationQueries } from '../../src/lib/resourceMutation.ts';

function createHarness() {
  const calls: (readonly unknown[])[] = [];
  return {
    calls,
    invalidateQueries: async (options: { queryKey: readonly unknown[] }) => {
      calls.push(options.queryKey);
    },
    keyItemRoot: (id: string | number) => ['item', id] as const,
  };
}

test('create invalidates only the selected resource list queries', async () => {
  const harness = createHarness();
  await invalidateResourceMutationQueries({
    operation: 'create',
    ids: [7],
    ...harness,
  });
  assert.deepEqual(harness.calls, [['select']]);
});

test('update and delete invalidate the selected list and valid item roots', async () => {
  const update = createHarness();
  await invalidateResourceMutationQueries({
    operation: 'update',
    ids: [7, 'student-8', 7, 0, ''],
    ...update,
  });
  assert.deepEqual(update.calls, [['select'], ['item', 7], ['item', 'student-8']]);

  const deletion = createHarness();
  await invalidateResourceMutationQueries({ operation: 'delete', ...deletion });
  assert.deepEqual(deletion.calls, [['select']]);
});

test('invalid or duplicate IDs never fabricate item query keys', async () => {
  const harness = createHarness();
  await invalidateResourceMutationQueries({
    operation: 'delete',
    ids: [0, '0', '', 0, ''],
    ...harness,
  });
  assert.deepEqual(harness.calls, [['select']]);
});
