import type { VonaApplication } from 'vona';

import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { summarizeToolQueries } from 'vona-module-a-ssr';

export { summarizeToolQueries } from 'vona-module-a-ssr';

export interface IToolCallDiagnostic {
  callId: string;
  tool: string;
  started: number;
  outcome: 'success' | 'unavailable' | 'invalid_arguments' | 'resource_not_found' | 'action_failed';
}

export function beginToolCall(tool: string): IToolCallDiagnostic {
  return { callId: randomUUID(), tool, started: performance.now(), outcome: 'action_failed' };
}

export function recordToolCall(
  app: VonaApplication,
  call: IToolCallDiagnostic,
  stage: 'received' | 'dispatch' | 'settled',
  queries?: () => Parameters<typeof summarizeToolQueries>[0],
): void {
  recordToolCallWithQuerySummary(
    app,
    call,
    stage,
    queries && (() => summarizeToolQueries(queries())),
  );
}

export function recordToolCallWithQuerySummary(
  app: VonaApplication,
  call: IToolCallDiagnostic,
  stage: 'received' | 'dispatch' | 'settled',
  queries?: () => ReturnType<typeof summarizeToolQueries>,
): void {
  try {
    app.bean.logger.getChild('mcp').debug(`mcp.tool.call ${stage}`, {
      callId: call.callId,
      tool: call.tool,
      ...(stage === 'dispatch' && queries ? queries() : {}),
      ...(stage === 'settled'
        ? {
            outcome: call.outcome,
            durationMs: Math.round((performance.now() - call.started) * 100) / 100,
          }
        : {}),
    });
  } catch {
    // Diagnostics must not change tool execution or expose an unsafe exception.
  }
}
