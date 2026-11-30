import '../../../a-model/test/lib/modelLoader.mjs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';

const modelMetadata = new URL('../../../a-model/src/.metadata/this.ts', import.meta.url).href;
const modelPersistence = new URL('../../../a-model/src/lib/modelPersistence.ts', import.meta.url)
  .href;

// Reuse the model fixture's container-free imports, but retain the real deep
// option merge needed by $useStateLocalAsync (including its default factory).
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'zova') return { url: 'tabs-test:zova', shortCircuit: true };
    if (specifier === 'localforage') {
      return nextResolve(specifier, {
        ...context,
        parentURL: new URL('../../../a-model/test/lib/modelPersistence.test.ts', import.meta.url)
          .href,
      });
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'tabs-test:zova') {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          import { extend } from ${JSON.stringify(import.meta.resolve('@cabloy/extend'))};
          export class BeanBase {}
          export class BeanSimple {}
          export const SymbolBeanFullName = Symbol.for('model-test-bean');
          export const cast = value => value;
          export const deepExtend = (...values) => extend(true, ...values);
        `,
      };
    }
    if (url === modelMetadata) {
      return {
        format: 'module',
        shortCircuit: true,
        source: "export const __ThisModule__ = 'a-model';",
      };
    }
    if (url === modelPersistence) {
      const { source } = nextLoad(url, context);
      return {
        format: 'module',
        shortCircuit: true,
        source: stripTypeScriptTypes(source.toString(), { mode: 'transform' }),
      };
    }
    return nextLoad(url, context);
  },
});
