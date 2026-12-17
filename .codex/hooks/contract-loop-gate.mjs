#!/usr/bin/env node
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  evaluateEditedFiles,
  extractCodexEditedFiles,
  extractTextEdit,
  formatPostToolUseOutput,
  readHookPayload,
} from '../../repo-agent-governance/tools/contract-loop/hook-runtime.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

function runCodexHook() {
  const payload = readHookPayload();
  if (!payload) return 0;
  const edits = extractCodexEditedFiles(payload);
  if (!edits.length) edits.push(extractTextEdit(payload));
  const message = evaluateEditedFiles(ROOT, edits, payload.cwd);
  if (!message) return 0;
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(formatPostToolUseOutput(message)));
  return 0;
}

process.exit(runCodexHook());
