import { readFileSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';

import {
  analyze,
  analyzeEdit,
  analyzePath,
  buildMessages,
  hasSignal,
  isCodeFile,
  normalizePath,
  resolveEdition,
  toPosixPath,
} from './core.mjs';

function readText(filePath) {
  try {
    return readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
}

function isDirectory(filePath) {
  try {
    return statSync(filePath).isDirectory();
  } catch {
    return false;
  }
}

function canonicalPath(filePath) {
  let current = filePath;
  const missingSegments = [];
  for (;;) {
    try {
      return path.resolve(realpathSync(current), ...missingSegments);
    } catch {
      const parent = path.dirname(current);
      if (parent === current) return filePath;
      missingSegments.unshift(path.basename(current));
      current = parent;
    }
  }
}

function isInside(root, candidate) {
  const relative = path.relative(canonicalPath(root), canonicalPath(candidate));
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..');
}

export function readHookPayload() {
  try {
    return JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    return null;
  }
}

export function extractTextEdit(payload) {
  const input = payload?.tool_input;
  if (typeof input?.old_string !== 'string' || typeof input.new_string !== 'string') return null;
  const filePath = input.path ?? input.file_path ?? input.target_file;
  return {
    filePath,
    operation: 'update',
    added: input.new_string.split(/\r?\n/),
    removed: input.old_string.split(/\r?\n/),
  };
}

export function extractCodexEditedFiles(payload) {
  const command = payload?.tool_input?.command;
  if (typeof command !== 'string') return [];
  const entries = [];
  let entry;
  const headerPattern = /^\*\*\* (Add|Update|Delete) File:(.*)$|^\*\*\* Move to:(.*)$/;

  for (const line of command.split(/\r?\n/)) {
    const header = headerPattern.exec(line);
    if (header) {
      const [, verb, sourcePath, destinationPath] = header;
      if (destinationPath !== undefined) {
        const destination = destinationPath.trim();
        if (entry?.operation === 'update' && destination) {
          entry.movedFrom = entry.filePath;
          entry.filePath = destination;
        }
        continue;
      }
      const filePath = sourcePath.trim();
      entry = filePath ? { operation: verb.toLowerCase(), filePath, added: [], removed: [] } : null;
      if (entry) entries.push(entry);
    } else if (entry && line.startsWith('+')) {
      entry.added.push(line.slice(1));
    } else if (entry && line.startsWith('-')) {
      entry.removed.push(line.slice(1));
    }
  }
  return entries;
}

// Retain the path-only export for callers that only need the historical view.
export function extractCodexEditedFilePaths(payload) {
  return extractCodexEditedFiles(payload).map(entry => entry.filePath);
}

export function formatPostToolUseOutput(message) {
  return { hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: message } };
}

function resolvePathBase(root, candidate) {
  if (typeof candidate !== 'string' || !candidate) return root;
  const pathBase = normalizePath(root, candidate);
  if (!pathBase || !isInside(root, pathBase) || !isDirectory(pathBase)) return root;
  return pathBase;
}

export function evaluateEditedFiles(root, entries, payloadCwd) {
  const pathBase = resolvePathBase(root, payloadCwd);
  const resolution = resolveEdition(root);
  const edition = resolution.kind === 'resolved' ? resolution.edition : null;
  const inspectionFailures = new Set();
  const result = { forwardReason: null, reverseReason: null };
  const recordSignal = signal => {
    result.forwardReason ??= signal.forwardReason;
    result.reverseReason ??= signal.reverseReason;
  };

  for (const entry of entries) {
    if (!entry || typeof entry.filePath !== 'string') continue;
    const filePath = normalizePath(pathBase, entry.filePath);
    if (!filePath || !isCodeFile(filePath) || !isInside(root, filePath)) continue;

    if (entry.operation === 'delete') {
      recordSignal(analyzePath(filePath));
      continue;
    }

    if (entry.movedFrom || (!entry.added.length && !entry.removed.length)) {
      const content = readText(filePath);
      if (content === null) {
        const relativePath = toPosixPath(path.relative(root, filePath));
        inspectionFailures.add(
          `Contract loop: Could not inspect edited source \`${relativePath}\`.`,
        );
        continue;
      }
      // Moves can alter registration without changing any source lines.
      if (entry.movedFrom) {
        const originalPath = normalizePath(pathBase, entry.movedFrom);
        if (originalPath && isCodeFile(originalPath) && isInside(root, originalPath)) {
          recordSignal(analyze(originalPath, content, edition));
        }
        recordSignal(analyze(filePath, content, edition));
      }
    }
    recordSignal(analyzeEdit(filePath, entry.added, entry.removed));
  }
  const guidance = hasSignal(result) ? [buildMessages(result, resolution)] : [];
  return [...guidance, ...inspectionFailures].join('\n');
}
