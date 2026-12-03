import assert from 'node:assert/strict';
import test from 'node:test';
import { deriveChatResourceMutation } from 'vona-module-cabloy-ai/testing';

const entry = (operation: 'create' | 'update' | 'delete' = 'update') => ({
  resource: 'training-student:student',
  resourceMutationOperation: operation,
});

test('derives a create mutation only from the acknowledged top-level result', () => {
  assert.deepEqual(
    deriveChatResourceMutation(
      entry('create'),
      {},
      { result: 'student-1', nested: { id: 'ignored' } },
    ),
    {
      resource: 'training-student:student',
      operation: 'create',
      ids: ['student-1'],
    },
  );
  assert.deepEqual(deriveChatResourceMutation(entry('create'), {}, { result: 12 }), {
    resource: 'training-student:student',
    operation: 'create',
    ids: [12],
  });
  assert.deepEqual(deriveChatResourceMutation(entry('create'), {}, { nested: { result: 13 } }), {
    resource: 'training-student:student',
    operation: 'create',
  });
});

test('derives update and delete IDs from validated route arguments', () => {
  assert.deepEqual(
    deriveChatResourceMutation(entry('update'), { params: { id: 'student-2' }, id: 'wrong' }, {}),
    {
      resource: 'training-student:student',
      operation: 'update',
      ids: ['student-2'],
    },
  );
  assert.deepEqual(deriveChatResourceMutation(entry('delete'), { id: 3 }, {}), {
    resource: 'training-student:student',
    operation: 'delete',
    ids: [3],
  });
  assert.deepEqual(
    deriveChatResourceMutation(entry('update'), { params: { id: '0' }, id: 'fallback' }, {}),
    {
      resource: 'training-student:student',
      operation: 'update',
    },
  );
});

test('normalizes explicit bulk IDs without guessing from arbitrary output', () => {
  assert.deepEqual(
    deriveChatResourceMutation(
      entry('delete'),
      { body: { ids: [1, '1', '2', 2] } },
      { result: { id: 'not-an-authoritative-route-id' } },
    ),
    {
      resource: 'training-student:student',
      operation: 'delete',
      ids: [1, '2'],
    },
  );
  assert.deepEqual(deriveChatResourceMutation(entry('delete'), { ids: ['a', '', 4] }, {}), {
    resource: 'training-student:student',
    operation: 'delete',
  });
  assert.deepEqual(deriveChatResourceMutation(entry('delete'), { body: { ids: [] } }, {}), {
    resource: 'training-student:student',
    operation: 'delete',
  });
});

test('omits events when trusted mutation metadata is absent', () => {
  assert.equal(deriveChatResourceMutation({ resource: 'x' }, {}, {}), undefined);
  assert.equal(
    deriveChatResourceMutation({ resourceMutationOperation: 'delete' }, {}, {}),
    undefined,
  );
  assert.equal(deriveChatResourceMutation({ resource: '' }, {}, {}), undefined);
});

test('returns only the allowlisted synchronization fields', () => {
  const mutation = deriveChatResourceMutation(entry('update'), { id: 'student-4' }, {});
  assert.deepEqual(Object.keys(mutation ?? {}).sort(), ['ids', 'operation', 'resource']);
});
