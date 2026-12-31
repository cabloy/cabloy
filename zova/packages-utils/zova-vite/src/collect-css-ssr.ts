import type { ModuleNode } from 'vite';

import path from 'node:path';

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

/**
 * Full Bundle Dev folds CSS modules into the emitted JavaScript chunk instead
 * of exposing them as client module-graph nodes. Extract those generated CSS
 * literals so Embedded SSR keeps the same first-paint styles.
 */
export const collectCssFromBundledChunks = (memoryFiles: any, entryChunk: string) => {
  const styles = new Map<string, string>();
  const checkedChunks = new Set<string>();
  const cssLiteral = /__vite__css(?:\$[\w$]+)?\s*=\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g;
  const visit = (chunkId: string) => {
    if (checkedChunks.has(chunkId)) return;
    checkedChunks.add(chunkId);
    const source = memoryFiles?.get(chunkId)?.source;
    if (typeof source !== 'string') return;

    let match: RegExpExecArray | null;
    let index = 0;
    while ((match = cssLiteral.exec(source))) {
      try {
        const content = match[1].startsWith('"')
          ? JSON.parse(match[1])
          : match[1]
              .slice(1, -1)
              .replace(/\\(['\\])/g, '$1')
              .replace(/\\n/g, '\n');
        if (content) styles.set(`${chunkId}:${index++}`, content);
      } catch {
        // Ignore a malformed optional CSS literal and continue with the rest.
      }
    }
    cssLiteral.lastIndex = 0;

    const importPattern = /(?:from\s*|import\s*\(\s*)(["'])([^"']+)\1/g;
    let imported: RegExpExecArray | null;
    while ((imported = importPattern.exec(source))) {
      const specifier = imported[2];
      if (!specifier.startsWith('.')) continue;
      const importedChunk = path.posix.normalize(
        path.posix.join(path.posix.dirname(chunkId), specifier),
      );
      if (memoryFiles?.has(importedChunk)) visit(importedChunk);
    }
  };

  visit(entryChunk);
  let result = '';
  Array.from(styles.entries())
    .reverse()
    .forEach(([id, content]) => {
      result += `<style vite-css-module-id="${hashCode(id)}">${content.replaceAll('\n', '')}</style>`;
    });
  return result;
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
