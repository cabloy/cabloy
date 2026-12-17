#!/usr/bin/env node
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  evaluateEditedFiles,
  extractTextEdit,
  readHookPayload,
} from '../../repo-agent-governance/tools/contract-loop/hook-runtime.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

function runCursorHook() {
  const payload = readHookPayload();
  if (payload?.hook_event_name !== 'postToolUse') return 0;
  const message = evaluateEditedFiles(ROOT, [extractTextEdit(payload)], payload.cwd);
  if (!message) return 0;
  // eslint-disable-next-line no-console
  console.log(JSON.stringify({ additional_context: message }));
  return 0;
}

process.exit(runCursorHook());
