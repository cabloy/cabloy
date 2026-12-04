import { defineAsyncComponent, toRaw } from 'vue';

import { useSys } from '../composables/useSys.ts';

const componentNames = new WeakMap<object, string>();

/** @internal */
export function getZovaAsyncComponentName(component: unknown): string | undefined {
  if (component && typeof component === 'object') return componentNames.get(toRaw(component));
}

export function createZovaComponentAsync(module: string, name?: string) {
  const component = defineAsyncComponent(() => {
    return new Promise(resolve => {
      const sys = useSys();
      sys.meta.component.use(module, name).then(value => {
        resolve(value as any);
      });
    });
  });
  componentNames.set(component, module.includes(':') ? module : `${module}:${name}`);
  return component;
}
