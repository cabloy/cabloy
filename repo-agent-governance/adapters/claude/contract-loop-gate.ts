#!/usr/bin/env node
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  evaluateEditedFiles,
  extractTextEdit,
  formatPostToolUseOutput,
  readHookPayload,
} from '../../repo-agent-governance/tools/contract-loop/hook-runtime.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

function runClaudeHook(): number {
  // Cursor can import this Claude-compatible bridge alongside its native hook. Its native
  // Cursor's native adapter owns that event.
  if (process.env.CURSOR_PROJECT_DIR) return 0;
  const payload = readHookPayload();
  if (!payload) return 0;
  const message = evaluateEditedFiles(ROOT, [extractTextEdit(payload)], payload.cwd);
  if (!message) return 0;
  // eslint-disable-next-line
  console.log(JSON.stringify(formatPostToolUseOutput(message)));
  return 0;
}

process.exit(runClaudeHook());
