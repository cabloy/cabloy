import type { ModuleNode } from 'vite';

export const SymbolCssResult = Symbol('vite-ssr-css-result');

const hashCode = (moduleId: string) => {
  let hash = 0;
  let i;
  let chr;
  if (moduleId.length === 0) return hash;
  for (i = 0; i < moduleId.length; i += 1) {
    chr = moduleId.charCodeAt(i);
    hash = (hash << 5) - hash + chr;
    hash |= 0; // Convert to 32bit integer
  }
  return hash;
};

const moduleIsStyle = (mod: ModuleNode) => {
  const id = mod?.id || mod?.file || '';
  const cleanId = id.split('?')[0];
  const isStyle =
    cleanId.endsWith('.sass') ||
    cleanId.endsWith('.scss') ||
    cleanId.endsWith('.css') ||
    id.includes('vue&type=style');
  return isStyle && (mod?.ssrModule || mod?.ssrTransformResult || mod?.transformResult);
};

function getCssContent(mod) {
  if (mod._ssrModule?.[SymbolCssResult]) return mod._ssrModule[SymbolCssResult];
  if (mod.ssrModule && typeof mod.ssrModule.default === 'string' && mod.ssrModule.default) {
    return mod.ssrModule.default;
  }
  const __vite_ssr_exports__ = { default: '' };
  const transformResult = mod.ssrTransformResult || mod.transformResult;
  if (!transformResult?.code) return '';
  const cssLiteral = transformResult.code.match(
    /__vite__css\s*=\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/,
  );
  if (cssLiteral) {
    try {
      return cssLiteral[1].startsWith('"')
        ? JSON.parse(cssLiteral[1])
        : cssLiteral[1]
            .slice(1, -1)
            .replace(/\\(['\\])/g, '$1')
            .replace(/\\n/g, '\n');
    } catch {
      // Fall through to Vite's SSR module evaluation.
    }
  }
  // eslint-disable-next-line
  eval(transformResult.code);
  return __vite_ssr_exports__.default;
}

export const collectCss = (
  mods: ModuleNode[] | Set<ModuleNode>,
  styles = new Map(),
  checkedMods = new Set(),
) => {
  return _collectCss(mods, styles, checkedMods);
};

function _collectCss(
  mods: ModuleNode[] | Set<ModuleNode>,
  styles = new Map(),
  checkedMods = new Set(),
) {
  let result = '';

  mods.forEach(mod => {
    if (moduleIsStyle(mod)) {
      styles.set(mod.url, getCssContent(mod));
    }

    if (!checkedMods.has(mod.id)) {
      checkedMods.add(mod.id);
      if (mod?.importedModules?.size > 0) {
        _collectCss(mod.importedModules, styles, checkedMods);
      }
      if (mod?.dynamicallyImportedModules?.size > 0) {
        _collectCss(mod.dynamicallyImportedModules, styles, checkedMods);
      }
    }
  });

  Array.from(styles.entries())
    .reverse()
    .forEach(([id, content]) => {
      result = result.concat(
        `<style vite-css-module-id="${hashCode(id)}">${(content || '').replaceAll('\n', '')}</style>`,
      );
    });

  return result;
}

/**
 * Client listener to detect updated modules through HMR,
 * and remove the initial styled attached to the head
 */
export const removeCssHotReloaded = () => {
  if (!(import.meta as any).hot) {
    return;
  }

  (import.meta as any).hot.on('vite:beforeUpdate', module => {
    module.updates.forEach(update => {
      const moduleStyle = document.querySelector(
        `[vite-module-id="${hashCode(update.acceptedPath)}"]`,
      );

      if (moduleStyle) {
        moduleStyle.remove();
      }
    });
  });
};
