import type { UIMessage, UIMessageChunk } from 'ai';
import type { AxiosRequestConfig } from 'axios';

import { DefaultChatTransport, readUIMessageStream } from 'ai';

interface ChatAgentProgressData {
  tool: string;
  status: 'running' | 'waiting' | 'completed' | 'failed';
  label?: string;
}

export type ChatAgentProgress = ChatAgentProgressData & { id: string };

interface ChatStreamMetadata {
  runId: string;
  requestKey: string;
  conversationId: string;
  status: string;
  errorCode?: string | null;
}

export type ChatStreamMessage = UIMessage<
  ChatStreamMetadata,
  { 'agent-progress': ChatAgentProgressData }
>;

export interface ChatSendCommand {
  ssrSiteId: string;
  conversationId: number | string;
  requestKey: string;
  text: string;
  imageDraftId?: string;
}

function parseAgentProgress(chunk: UIMessageChunk): ChatAgentProgress | undefined {
  if (chunk.type !== 'data-agent-progress' || chunk.transient) return;
  const { id, data } = chunk;
  if (!id || !/^tool-[1-9]\d{0,5}$/.test(id)) return;
  if (!data || typeof data !== 'object' || !('status' in data) || !('tool' in data)) return;
  const { tool, status } = data;
  if (typeof tool !== 'string' || !/^[\w-]{1,128}$/.test(tool)) return;
  if (Object.keys(data).some(key => key !== 'tool' && key !== 'status' && key !== 'label')) return;
  if (status !== 'running' && status !== 'waiting' && status !== 'completed' && status !== 'failed')
    return;
  const label = 'label' in data && typeof data.label === 'string' ? data.label.trim() : '';
  return {
    id,
    tool,
    status,
    ...(label && label.length <= 256 && !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(label) && { label }),
  };
}

function projectMetadata(value: unknown, command: ChatSendCommand): ChatStreamMetadata | undefined {
  if (!value || typeof value !== 'object') return;
  const { conversationId, requestKey, runId, status, errorCode } = value as Partial<
    Record<keyof ChatStreamMetadata, unknown>
  >;
  if (
    conversationId !== String(command.conversationId) ||
    requestKey !== command.requestKey ||
    typeof runId !== 'string' ||
    !/^[\w-]{1,100}$/.test(runId) ||
    typeof status !== 'string' ||
    ![
      'running',
      'awaiting_confirmation',
      'confirming',
      'completed',
      'failed',
      'aborted',
      'interrupted',
    ].includes(status)
  ) {
    return;
  }
  return {
    conversationId,
    requestKey,
    runId,
    status,
    ...(errorCode === null ||
    (typeof errorCode === 'string' && /^chat_[a-z_]{1,60}$/.test(errorCode))
      ? { errorCode }
      : {}),
  };
}

/** Native SDK protocol; the Model supplies the normal authenticated request path. */
export function createAiStreamAdapter(prepareRequest: () => Promise<AxiosRequestConfig>) {
  return {
    // oxlint-disable-next-line @stylistic/generator-star-spacing
    async *send(command: ChatSendCommand, signal: AbortSignal) {
      const prepared = await prepareRequest();
      signal.throwIfAborted();
      const headers: Record<string, string> = {};
      for (const [key, value] of Object.entries(prepared.headers ?? {})) {
        if (value !== undefined && value !== null) headers[key] = String(value);
      }
      const { ssrSiteId, conversationId, requestKey, text, imageDraftId } = command;
      const transport = new DefaultChatTransport<ChatStreamMessage>({
        api: `${(prepared.baseURL ?? '').replace(/\/$/, '')}${prepared.url}`,
        headers,
        credentials: prepared.withCredentials ? 'include' : 'same-origin',
        // The server alone owns history, scene and tool/model selection.
        prepareSendMessagesRequest: () => ({
          body: { ssrSiteId, conversationId, requestKey, text, imageDraftId },
        }),
      });
      const stream = await transport.sendMessages({
        trigger: 'submit-message',
        chatId: String(conversationId),
        messageId: undefined,
        messages: [],
        abortSignal: signal,
      });
      // Only admit Chat's projected protocol before the SDK merges parts into UI snapshots.
      const progressById = new Map<string, ChatAgentProgress>();
      const safeStream = stream.pipeThrough(
        new TransformStream<UIMessageChunk, UIMessageChunk>({
          transform(chunk, controller) {
            switch (chunk.type) {
              case 'start': {
                const messageMetadata = projectMetadata(chunk.messageMetadata, command);
                controller.enqueue({ type: 'start', messageId: chunk.messageId, messageMetadata });
                break;
              }
              case 'finish':
                controller.enqueue({
                  type: 'finish',
                  finishReason: chunk.finishReason,
                  messageMetadata: projectMetadata(chunk.messageMetadata, command),
                });
                break;
              case 'text-start':
              case 'text-end':
                controller.enqueue({ type: chunk.type, id: chunk.id });
                break;
              case 'reset-step':
                controller.enqueue({ type: 'reset-step' });
                break;
              case 'text-delta':
                controller.enqueue({ type: 'text-delta', id: chunk.id, delta: chunk.delta });
                break;
              case 'error':
                controller.enqueue({ type: 'error', errorText: 'chat_stream_failed' });
                break;
              case 'data-agent-progress': {
                const progress = parseAgentProgress(chunk);
                if (!progress) break;
                const { id, ...data } = progress;
                const previous = progressById.get(id);
                if (
                  previous &&
                  (previous.tool !== data.tool ||
                    previous.status === data.status ||
                    previous.status === 'completed' ||
                    previous.status === 'failed' ||
                    data.status === 'running')
                ) {
                  break;
                }
                if (previous?.label) data.label = previous.label;
                progressById.set(id, { id, ...data });
                controller.enqueue({ type: 'data-agent-progress', id, data });
                break;
              }
            }
          },
        }),
      );
      for await (const message of readUIMessageStream<ChatStreamMessage>({
        stream: safeStream,
        terminateOnError: true,
      })) {
        signal.throwIfAborted();
        yield message;
      }
    },
  };
}
