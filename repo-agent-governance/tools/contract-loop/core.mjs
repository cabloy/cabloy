import { existsSync } from 'node:fs';
import path from 'node:path';

export const TARGET_PATTERNS = [
  ['zova/src/module/', '.ts'],
  ['zova/src/module/', '.tsx'],
  ['zova/src/module/', '.jsx'],
  ['zova/src/module-vendor/', '.ts'],
  ['zova/src/module-vendor/', '.tsx'],
  ['zova/src/module-vendor/', '.jsx'],
  ['zova/src/suite/', '.ts'],
  ['zova/src/suite/', '.tsx'],
  ['zova/src/suite/', '.jsx'],
  ['zova/src/suite-vendor/', '.ts'],
  ['zova/src/suite-vendor/', '.tsx'],
  ['zova/src/suite-vendor/', '.jsx'],
  ['vona/src/', '.ts'],
  ['vona/src/', '.tsx'],
  ['vona/src/', '.jsx'],
];

const FORWARD_PATH_MARKERS = ['/controller/', '/dto/', '/entity/'];
const FORWARD_CONTENT_MARKERS = ['@Web.', '@Api.field', '@Api.body', 'v.openapi(', '@Dto<'];
const SHARED_REVERSE_VONA_CONTENT_MARKERS = ['ZovaRender.', 'tableActionRow(', 'tableActionBulk('];
const REVERSE_ZOVA_PATH_MARKERS = ['/src/bean/tableCell.', '/src/.metadata/'];
const REVERSE_ZOVA_CONTENT_MARKERS = [
  'IResourceFormFieldRecord',
  'IResourceTableActionRowRecord',
  'IResourceTableActionBulkRecord',
  'ITableCellRecord',
  '@TableCell<',
  '@TableCell(',
];

const FORWARD_DECORATOR = /^@(?:(?:Web|Api|Arg)\.|(?:Controller|Resource|Dto|Entity)\s*[<(])/;
const SCHEMA_MEMBER = /^\s*(?:(?:declare|readonly|public)\s+)*\w+\??\s*[!:]/;
const API_METHOD = /^(?:async\s+)?\w+\s*\([^)]*\)\s*(?::[^;]+)?\{$/;
const SHARED_RENDER_MEMBER = /^\s*['"][\w-]+:(?:formField|action)[\w-]+['"]\??\s*:/;

export const EDITION_CONFIGS = {
  basic: {
    id: 'basic',
    reverseVonaContentMarkers: ['zova-rest-cabloy-basic-admin'],
  },
  start: {
    id: 'start',
    reverseVonaContentMarkers: ['zova-rest-cabloy-start-admin'],
  },
};

const FALLBACK_REVERSE_VONA_CONTENT_MARKERS = [
  ...SHARED_REVERSE_VONA_CONTENT_MARKERS,
  ...EDITION_CONFIGS.basic.reverseVonaContentMarkers,
  ...EDITION_CONFIGS.start.reverseVonaContentMarkers,
];

export function toPosixPath(value) {
  return value.split(path.sep).join('/');
}

export function normalizePath(root, value) {
  if (!value) return null;
  try {
    const candidate = path.isAbsolute(value) ? value : path.join(root, value);
    return toPosixPath(path.resolve(candidate));
  } catch {
    return null;
  }
}

export function resolveEdition(root) {
  const hasBasic = existsSync(path.resolve(root, '__CABLOY_BASIC__'));
  const hasStart = existsSync(path.resolve(root, '__CABLOY_START__'));
  if (hasBasic && hasStart) return { kind: 'ambiguous' };
  if (!hasBasic && !hasStart) return { kind: 'missing' };
  return { kind: 'resolved', edition: hasBasic ? EDITION_CONFIGS.basic : EDITION_CONFIGS.start };
}

function containsAny(text, needles) {
  return needles.some(needle => text.includes(needle));
}

function pathContainsAny(filePath, needles) {
  return needles.some(needle => filePath.includes(needle));
}

function getReverseVonaContentMarkers(edition) {
  if (!edition) return FALLBACK_REVERSE_VONA_CONTENT_MARKERS;
  return [...SHARED_REVERSE_VONA_CONTENT_MARKERS, ...edition.reverseVonaContentMarkers];
}

export function isCodeFile(filePath) {
  return TARGET_PATTERNS.some(
    ([prefix, suffix]) => filePath.includes(prefix) && filePath.endsWith(suffix),
  );
}

function detectForwardPath(filePath) {
  if (filePath.includes('/vona/src/') && pathContainsAny(filePath, FORWARD_PATH_MARKERS)) {
    return 'Backend contract source may have changed.';
  }
  return null;
}

function detectForwardContent(filePath, content) {
  if (filePath.includes('/vona/src/') && containsAny(content, FORWARD_CONTENT_MARKERS)) {
    return 'Backend contract source may have changed.';
  }
  return null;
}

function detectReversePath(filePath) {
  if (filePath.includes('/zova/src/') && pathContainsAny(filePath, REVERSE_ZOVA_PATH_MARKERS)) {
    return 'Frontend-owned resources or metadata may affect backend consumers.';
  }
  return null;
}

function detectReverseContent(filePath, content, reverseVonaContentMarkers) {
  if (filePath.includes('/vona/src/') && containsAny(content, reverseVonaContentMarkers)) {
    return 'Vona code is consuming frontend metadata or render resources.';
  }
  if (filePath.includes('/zova/src/') && containsAny(content, REVERSE_ZOVA_CONTENT_MARKERS)) {
    return 'Frontend-owned resources or metadata may affect backend consumers.';
  }
  return null;
}

export function analyzePath(filePath) {
  return {
    forwardReason: detectForwardPath(filePath),
    reverseReason: detectReversePath(filePath),
  };
}

export function analyze(filePath, content, edition) {
  const pathResult = analyzePath(filePath);
  return {
    forwardReason: pathResult.forwardReason ?? detectForwardContent(filePath, content),
    reverseReason:
      pathResult.reverseReason ??
      detectReverseContent(filePath, content, getReverseVonaContentMarkers(edition)),
  };
}

export function hasSignal(result) {
  return Boolean(result.forwardReason || result.reverseReason);
}

export function analyzeEdit(filePath, added, removed) {
  const activeLines = lines =>
    new Set(lines.map(line => line.trim()).filter(line => line && !/^(?:\/\/|\/\*|\*)/.test(line)));
  const before = activeLines(removed);
  const after = activeLines(added);
  const changes = [...before.difference(after), ...after.difference(before)];
  const changedText = changes.join('\n');

  const forwardContract =
    filePath.includes('/vona/src/') &&
    changes.some(
      line =>
        FORWARD_DECORATOR.test(line) ||
        (pathContainsAny(filePath, ['/src/dto/', '/src/entity/']) && SCHEMA_MEMBER.test(line)) ||
        (filePath.includes('/src/controller/') && API_METHOD.test(line)),
    );
  const reverseRegistration =
    filePath.includes('/zova/src/') && changes.some(line => SHARED_RENDER_MEMBER.test(line));
  return {
    forwardReason:
      detectForwardContent(filePath, changedText) ??
      (forwardContract ? 'Backend contract source may have changed.' : null),
    reverseReason:
      detectReverseContent(filePath, changedText, FALLBACK_REVERSE_VONA_CONTENT_MARKERS) ??
      (reverseRegistration ? 'Shared frontend renderer registration may have changed.' : null),
  };
}

export function buildMessages(result, resolution) {
  const messages = [];
  if (result.forwardReason) {
    messages.push(
      'Forward chain: Verify the OpenAPI change and regenerate affected Zova consumers if needed.',
    );
  }
  if (result.reverseReason) {
    messages.push(
      'Reverse chain: If Vona consumes this change, build the affected Zova SSR/REST pairs before running npm run deps:vona.',
    );
  }
  if (resolution && resolution.kind !== 'resolved') {
    messages.push('Resolve the Cabloy edition before selecting build or generation commands.');
  }
  return messages.join(' ');
}
