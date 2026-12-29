import assert from 'node:assert/strict';
import test from 'node:test';
import { isShallow, watchSyncEffect } from 'vue';

import type { ZovaApplication } from '../src/core/app/application.ts';
import type { ZovaContext } from '../src/core/context/context.ts';

import { BeanControllerBase } from '../src/bean/beanControllerBase.ts';

class TestController extends BeanControllerBase {
  constructor(instance: Pick<ZovaContext['instance'], 'attrs' | 'props' | 'type' | 'vnode'>) {
    super();
    this.ctx = { instance, disposed: false } as ZovaContext;
    this.app = { meta: { module: { _monkeyModuleSync() {} } } } as unknown as ZovaApplication;
  }
}

function createController(hasRuntimeProps: boolean, attrs: Record<string, unknown>) {
  const controller = new TestController({
    type: hasRuntimeProps ? { props: { label: null } } : {},
    attrs,
    props: { label: 'normalized' },
    vnode: { props: { label: 'raw', id: 'initial' } } as ZovaContext['instance']['vnode'],
  });
  controller.__initControllerData({ context: { slots: {} } });
  return controller;
}

test('Controller attrs initialize, update and remove keys without changing props or Vue attrs', () => {
  const style = { color: 'red' };
  const vueAttrs: Record<string, unknown> = { id: 'initial', style };
  const controller = createController(true, vueAttrs);
  const attrs = controller.$attrs as typeof vueAttrs;
  assert.notEqual(attrs, vueAttrs);
  assert.equal(isShallow(attrs), !process.env.SERVER);
  assert.equal(attrs.style, style);
  assert.deepEqual(controller.$props, { label: 'normalized' });

  const observed: unknown[] = [];
  const stop = watchSyncEffect(() => observed.push(attrs.id));
  try {
    vueAttrs.id = 'updated';
    delete vueAttrs.style;
    vueAttrs.title = 'added';
    controller.__updateControllerData();

    assert.equal(controller.$attrs, attrs);
    assert.equal(attrs.id, 'updated');
    assert.equal(attrs.title, 'added');
    assert.equal(Object.hasOwn(attrs, 'style'), false);
    assert.deepEqual(controller.$props, { label: 'normalized' });
    assert.deepEqual(observed, process.env.SERVER ? ['initial'] : ['initial', 'updated']);

    attrs.id = 'local';
    assert.equal(vueAttrs.id, 'updated');
  } finally {
    stop();
  }
});

test('adding Controller attrs leaves the legacy raw vnode props fallback intact', () => {
  const controller = createController(false, { id: 'initial' });
  assert.deepEqual(controller.$props, { label: 'raw', id: 'initial' });
  assert.equal((controller.$attrs as { id: string }).id, 'initial');
});
