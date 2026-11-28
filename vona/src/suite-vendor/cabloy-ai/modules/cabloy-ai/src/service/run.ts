import type { LanguageModelUsage, ModelMessage, UIMessageChunk } from 'ai';
import type { TableIdentity } from 'table-identity';

import { pipeUIMessageStreamToResponse } from 'ai';
import { createHash, randomUUID } from 'node:crypto';
import { finished } from 'node:stream/promises';
import { BeanBase, runWithZodQueryCoercion } from 'vona';
import { Service } from 'vona-module-a-bean';
import { Core } from 'vona-module-a-core';

import type { DtoChatProposal } from '../dto/chatProposal.tsx';
import type { DtoChatRun } from '../dto/chatRun.tsx';
import type { DtoChatSend } from '../dto/chatSend.tsx';
import type { DtoChatStatusRequest } from '../dto/chatStatusRequest.tsx';
import type { EntityConversation } from '../entity/conversation.tsx';
import type { EntityRun, TypeChatRunStatus } from '../entity/run.tsx';
import type { createAgentTools } from '../lib/agentTools.ts';
import type { IChatProposalCandidate } from '../lib/chatProposal.ts';
import type {
  AiInvocation,
  IAiAgentFailure,
  IAiAgentSummary,
  TypeAiAgentBoundaryEvent,
  TypeAiAgentTextEvent,
} from '../lib/invocation.ts';
import type { IAiLimits } from '../types/aiScene.ts';
import type { ServiceAgent } from './agent.ts';

import { chatTransactionRetry } from './conversation.ts';

function chatFingerprint(text: string) {
  return createHash('sha256').update(text).digest('hex');
}

interface IChatIdentity {
  aiScene: string;
  aiProvider: string;
  aiModel: string;
  modelId: string;
}
type ChatAgent = Awaited<ReturnType<typeof createAgentTools>>;

interface IChatOutcome {
  status: Exclude<TypeChatRunStatus, 'running' | 'confirming'>;
  text?: string;
  usage?: LanguageModelUsage;
  errorCode?: string;
  proposal?: IChatProposalCandidate;
  usedTools?: boolean;
}

@Service()
export class ServiceRun extends BeanBase {
  async prepare(
    userId: TableIdentity,
    command: DtoChatSend,
    identity: IChatIdentity,
    limits: IAiLimits,
  ): Promise<{ run: EntityRun; replay: boolean }> {
    return await this.scope.service.conversation.serializeWrite(() =>
      this.prepareTransaction(userId, command, identity, limits),
    );
  }

  @Core.transaction()
  @Core.retryable(chatTransactionRetry)
  private async prepareTransaction(
    userId: TableIdentity,
    command: DtoChatSend,
    identity: IChatIdentity,
    limits: IAiLimits,
  ): Promise<{ run: EntityRun; replay: boolean }> {
    const text = this.validateCommand(command, limits.maxInputCharacters);
    const conversation = await this.scope.service.conversation.lockOwned(
      userId,
      command.ssrSiteId,
      command.conversationId,
    );
    await this.reconcileLocked(userId, conversation);
    const fingerprint = chatFingerprint(text);
    const existing = await this.scope.model.run.get(
      { conversationId: conversation.id, userId, requestKey: command.requestKey },
      {
        disableCacheEntity: true,
        disableCacheQuery: true,
      },
    );
    if (existing) {
      if (existing.sourceProposalId != null || existing.fingerprint !== fingerprint)
        this.app.throw(409, this.scope.locale.RequestKeyTextConflict());
      return { run: existing as EntityRun, replay: true };
    }
    if (conversation.activeRunId != null)
      this.app.throw(409, this.scope.locale.ConversationHasActiveRun());
    const run = await this.scope.model.run.insert({
      conversationId: conversation.id,
      userId,
      requestKey: command.requestKey,
      fingerprint,
      status: 'running',
      deadlineAt: Date.now() + limits.timeoutMs,
      finishedAt: null,
      errorCode: null,
      ...identity,
    });
    await this.scope.model.message.insert({
      conversationId: conversation.id,
      userId,
      runId: run.id,
      role: 'user',
      text,
    });
    await this.scope.model.conversation.update({ id: conversation.id, activeRunId: run.id });
    this.$logger.debug('ai.chat.run.admitted');
    return { run, replay: false };
  }

  /** Called by the successful receipt transaction under the conversation lock. */
  async prepareContinuationLocked(
    parent: EntityRun,
    sourceProposalId: TableIdentity,
    bound: AiInvocation | undefined,
  ): Promise<EntityRun> {
    const now = Date.now();
    const run = await this.scope.model.run.insert({
      conversationId: parent.conversationId,
      userId: parent.userId,
      sourceProposalId,
      requestKey: randomUUID(),
      fingerprint: parent.fingerprint,
      status: bound ? 'running' : 'failed',
      deadlineAt: now + (bound?.limits.timeoutMs ?? 0),
      finishedAt: bound ? null : now,
      errorCode: bound ? null : 'chat_failed',
      aiScene: parent.aiScene,
      aiProvider: parent.aiProvider,
      aiModel: parent.aiModel,
      modelId: parent.modelId,
      ...bound?.identity,
    });
    if (!bound) await this.persistUsage(run, undefined);
    this.$logger.debug(`ai.chat.continuation.admitted status=${run.status}`);
    return run;
  }

  async reconcile(
    userId: TableIdentity,
    ssrSiteId: string,
    conversationId: TableIdentity,
  ): Promise<void> {
    await this.scope.service.conversation.serializeWrite(() =>
      this.reconcileTransaction(userId, ssrSiteId, conversationId),
    );
  }

  @Core.transaction()
  @Core.retryable(chatTransactionRetry)
  private async reconcileTransaction(
    userId: TableIdentity,
    ssrSiteId: string,
    conversationId: TableIdentity,
  ): Promise<void> {
    const conversation = await this.scope.service.conversation.lockOwned(
      userId,
      ssrSiteId,
      conversationId,
    );
    await this.reconcileLocked(userId, conversation);
  }

  async reconcileLocked(userId: TableIdentity, conversation: EntityConversation): Promise<void> {
    if (conversation.activeRunId == null) return;
    const run = await this.scope.model.run.getForUpdate({
      id: conversation.activeRunId,
      conversationId: conversation.id,
      userId,
    });
    if (run?.status === 'awaiting_confirmation' || run?.status === 'confirming') {
      await this.scope.service.proposal.reconcileLocked(conversation, run);
      return;
    }
    if (run?.status === 'running' && Number(run.deadlineAt) > Date.now()) return;
    if (run?.status === 'running') {
      await this.scope.model.run.update({
        id: run.id,
        status: 'interrupted',
        finishedAt: Date.now(),
        errorCode: 'chat_timeout',
      });
      await this.persistUsage(run, undefined);
      this.$logger.debug('ai.chat.run.expired');
    }
    await this.scope.model.conversation.update({ id: conversation.id, activeRunId: null });
    conversation.activeRunId = null;
  }

  async status(userId: TableIdentity, command: DtoChatStatusRequest): Promise<DtoChatRun | null> {
    await this.reconcile(userId, command.ssrSiteId, command.conversationId);
    const run = await this.scope.model.run.get(
      {
        conversationId: command.conversationId,
        userId,
        requestKey: command.requestKey,
      },
      {
        disableCacheEntity: true,
        disableCacheQuery: true,
      },
    );
    if (!run) return null;
    return this.toDto(run, await this.scope.service.proposal.pendingForRun(run, command.ssrSiteId));
  }

  async finalize(
    userId: TableIdentity,
    ssrSiteId: string,
    runId: TableIdentity,
    conversationId: TableIdentity,
    outcome: IChatOutcome,
  ): Promise<DtoChatRun> {
    return await this.scope.service.conversation.serializeWrite(() =>
      this.finalizeTransaction(userId, ssrSiteId, runId, conversationId, outcome),
    );
  }

  @Core.transaction()
  @Core.retryable(chatTransactionRetry)
  private async finalizeTransaction(
    userId: TableIdentity,
    ssrSiteId: string,
    runId: TableIdentity,
    conversationId: TableIdentity,
    outcome: IChatOutcome,
  ): Promise<DtoChatRun> {
    const conversation = await this.scope.service.conversation.lockOwned(
      userId,
      ssrSiteId,
      conversationId,
    );
    const run = await this.scope.model.run.getForUpdate({
      id: runId,
      conversationId,
      userId,
    });
    if (!run) this.app.throw(404, this.scope.locale.RunNotFound());
    // Both fences are required: an expired owner may finish after another turn was admitted.
    if (run.status !== 'running' || String(conversation.activeRunId) !== String(runId))
      return this.toDto(run);
    if (Number(run.deadlineAt) <= Date.now())
      outcome = { status: 'interrupted', errorCode: 'chat_timeout', usage: outcome.usage };
    if (outcome.status === 'awaiting_confirmation') {
      if (!outcome.proposal) throw new Error('CHAT_PROPOSAL_REQUIRED');
      const pending = await this.scope.service.proposal.stageLocked(
        conversation,
        run,
        outcome.proposal,
      );
      await this.persistUsage(run, outcome.usage);
      return this.toDto(
        { ...run, status: 'awaiting_confirmation', deadlineAt: pending.expiresAt },
        pending,
      );
    }
    if (outcome.status === 'completed') {
      await this.scope.model.message.insert({
        conversationId,
        userId,
        runId,
        role: outcome.usedTools ? 'assistant_tool' : 'assistant',
        text: outcome.text ?? '',
      });
    }
    const changes = {
      status: outcome.status,
      finishedAt: Date.now(),
      errorCode: outcome.errorCode ?? null,
    };
    await this.scope.model.run.update({ id: runId, ...changes });
    await this.persistUsage(run, outcome.usage);
    await this.scope.model.conversation.update({ id: conversationId, activeRunId: null });
    this.$logger.debug('ai.chat.run.terminal');
    return this.toDto({ ...run, ...changes });
  }

  async send(userId: TableIdentity, command: DtoChatSend): Promise<void> {
    // Authorize before resolving deployment configuration. Browser fields never select a scene/model.
    await this.scope.service.conversation.requireOwned(
      userId,
      command.ssrSiteId,
      command.conversationId,
    );
    const text = this.validateCommand(command, 32000);
    await this.reconcile(userId, command.ssrSiteId, command.conversationId);
    const existing = await this.scope.model.run.get(
      {
        conversationId: command.conversationId,
        userId,
        requestKey: command.requestKey,
      },
      { disableCacheEntity: true, disableCacheQuery: true },
    );
    if (existing) {
      if (existing.sourceProposalId != null || existing.fingerprint !== chatFingerprint(text))
        this.app.throw(409, this.scope.locale.RequestKeyTextConflict());
      await this.replay(existing as EntityRun);
      return;
    }
    // Only new admission depends on current deployment availability. Prepare rechecks under lock.
    const bound = await this.bean.ai.create('cabloy-ai:default');
    const modelMode = this.scope.service.agent.modelMode(
      command.ssrSiteId,
      bound.isScriptedTestModel,
    );
    this.validateCommand(command, bound.limits.maxInputCharacters);
    if (JSON.stringify([{ role: 'user', content: text }]).length > bound.limits.maxInputCharacters)
      this.app.throw(422, this.scope.locale.InvalidChatText());
    const { run, replay } = await this.prepare(userId, command, bound.identity, bound.limits);
    if (replay) {
      await this.replay(run);
      return;
    }
    // Provider wire schemas are strict, not HTTP query-string inputs. Keep the
    // complete lazy stream and finalization lifecycle inside this async boundary.
    await runWithZodQueryCoercion(false, () =>
      this.execute(userId, command, run, bound, modelMode),
    );
  }

  async continueConfirmed(
    siteId: string,
    run: EntityRun,
    bound: AiInvocation,
  ): Promise<DtoChatRun> {
    const { userId, conversationId, sourceProposalId } = run;
    const signal = AbortSignal.timeout(Math.max(1, Number(run.deadlineAt) - Date.now()));
    const agentService = this.scope.service.agent;
    let outcome: IChatOutcome;
    try {
      outcome = await runWithZodQueryCoercion(false, async () => {
        if (sourceProposalId == null) throw new Error('CHAT_CONTINUATION_SOURCE_REQUIRED');
        const uncached = { disableCacheEntity: true, disableCacheQuery: true };
        const confirmed = await this.scope.model.proposal.get(
          { id: sourceProposalId, userId, conversationId, ssrSiteId: siteId, status: 'succeeded' },
          uncached,
        );
        if (!confirmed || confirmed.result == null)
          throw new Error('CHAT_CONTINUATION_SOURCE_UNAVAILABLE');
        const prompt = await this.scope.model.message.get(
          { userId, conversationId, runId: confirmed.runId, role: 'user' },
          uncached,
        );
        const mode = agentService.modelMode(siteId, bound.isScriptedTestModel);
        if (!prompt || mode === 'text') throw new Error('CHAT_CONTINUATION_UNAVAILABLE');
        const activate = await agentService.prepareTools({
          siteId,
          userId,
          limits: bound.limits,
          deadlineAt: Number(run.deadlineAt),
          signal,
          confirmedSource: confirmed,
        });
        const agent = await activate?.(() => {});
        if (!agent) throw new Error('CHAT_CONTINUATION_UNAVAILABLE');
        const toolCallId = `confirmed-${sourceProposalId}`;
        const messages: ModelMessage[] = [
          { role: 'user', content: prompt.text },
          {
            role: 'assistant',
            content: [
              {
                type: 'tool-call',
                toolCallId,
                toolName: confirmed.toolName,
                input: confirmed.args,
              },
            ],
          },
          {
            role: 'tool',
            content: [
              {
                type: 'tool-result',
                toolCallId,
                toolName: confirmed.toolName,
                output: { type: 'json', value: confirmed.result },
              },
            ],
          },
        ];
        await this.prependHistory(
          userId,
          conversationId,
          messages,
          mode === 'fixture',
          Math.floor(bound.limits.maxInputCharacters / agent.options.maxSteps),
          confirmed.runId,
        );
        // prepareStep checks the confirmed source before every provider call. The same
        // check in invokeAgent prevents persistence if disclosure has since been revoked.
        const result = await this.invokeAgent(bound, messages, signal, agent, {
          failure: failure =>
            this.$logger.debug(`ai.chat.continuation.failure family=${failure.family}`),
          outcome: () => this.$logger.debug('ai.chat.continuation.incomplete'),
        });
        return { ...result, usedTools: true };
      });
    } catch {
      this.$logger.debug('ai.chat.continuation.unavailable');
      outcome = { status: 'failed', errorCode: 'chat_failed' };
    }
    if (signal.aborted)
      outcome = { status: 'interrupted', errorCode: 'chat_timeout', usage: outcome.usage };
    return await this.finalize(userId, siteId, run.id, conversationId, outcome);
  }

  private async prependUnansweredPrompts(
    userId: TableIdentity,
    run: EntityRun,
    messages: ModelMessage[],
    budget: number,
  ): Promise<void> {
    const { conversationId } = run;
    // Limit before filtering so recovery never skips over an intervening turn.
    const previous = await this.scope.model.run.select({
      where: { conversationId, userId, id: { _lt_: run.id } },
      orders: [['id', 'desc']],
      limit: 2,
    });
    const runIds: TableIdentity[] = [];
    for (const item of previous) {
      if (item.sourceProposalId != null || !['failed', 'interrupted'].includes(item.status)) break;
      runIds.push(item.id);
    }
    if (!runIds.length) return;
    const prompts = await this.scope.model.message.select({
      where: { conversationId, userId, runId: runIds, role: 'user' },
    });
    const texts = new Map(prompts.map(prompt => [String(prompt.runId), prompt.text]));
    for (const id of runIds) {
      const content = texts.get(String(id));
      if (!content) break;
      const prompt: ModelMessage = { role: 'user', content };
      if (JSON.stringify([prompt, ...messages]).length > budget) break;
      messages.unshift(prompt);
    }
  }

  private async prependHistory(
    userId: TableIdentity,
    conversationId: TableIdentity,
    messages: ModelMessage[],
    includeToolHistory: boolean,
    budget: number,
    excludeRunId?: TableIdentity,
  ): Promise<boolean> {
    const history = await this.scope.service.conversation.completedMessages(userId, conversationId);
    let includedToolHistory = false;
    for (let index = history.length - 2; index >= 0; index--) {
      const user = history[index]!;
      const assistant = history[index + 1]!;
      if (
        user.role !== 'user' ||
        assistant.role === 'user' ||
        String(user.runId) !== String(assistant.runId) ||
        String(user.runId) === String(excludeRunId) ||
        (assistant.role === 'assistant_tool' && !includeToolHistory)
      ) {
        continue;
      }
      const pair: ModelMessage[] = [
        { role: 'user', content: user.text },
        { role: 'assistant', content: assistant.text },
      ];
      if (JSON.stringify([...pair, ...messages]).length > budget) break;
      messages.unshift(...pair);
      if (assistant.role === 'assistant_tool') includedToolHistory = true;
      index--;
    }
    return includedToolHistory;
  }

  private async invokeAgent(
    bound: AiInvocation,
    messages: ModelMessage[],
    signal: AbortSignal,
    agent: ChatAgent,
    diagnose: {
      failure: (failure: IAiAgentFailure) => void;
      outcome: (summary: IAiAgentSummary) => void;
    },
    onText?: (event: TypeAiAgentTextEvent) => void,
    onBoundary?: (event: TypeAiAgentBoundaryEvent) => void,
  ): Promise<IChatOutcome> {
    const result = await bound.streamAgent({
      ...(agent?.options ?? { maxSteps: 1 }),
      // Keep Controller Tool context self-contained when using a Responses gateway.
      ...(agent &&
        bound.providerFactory === 'openai' && { providerOptions: { openai: { store: false } } }),
      messages,
      abortSignal: signal,
      maxRetries: 0,
      onText,
      onBoundary,
    });
    const { usage } = result;
    if (result.status === 'failed') diagnose.failure(result.failure);
    if (result.status === 'finished' && !signal.aborted) {
      const { summary } = result;
      const {
        finishReason,
        text,
        invalidToolCalls,
        finalStepToolCalls,
        providerExecutedToolCalls,
      } = summary;
      const proposal = agent?.proposal();
      const toolFailed = agent?.hasFailed() || invalidToolCalls > 0;
      if (
        agent &&
        finishReason === 'length' &&
        !proposal &&
        !toolFailed &&
        !agent.hasRejectedTool() &&
        !finalStepToolCalls &&
        !providerExecutedToolCalls &&
        (await agent.checkDisclosures()) &&
        !signal.aborted
      ) {
        this.$logger.debug('ai.chat.run.output_limit');
        return { status: 'interrupted', errorCode: 'chat_output_limit', usage };
      }
      const failed = agent
        ? toolFailed ||
          (proposal
            ? !['stop', 'tool-calls'].includes(finishReason)
            : finishReason !== 'stop' ||
              !!finalStepToolCalls ||
              providerExecutedToolCalls > 0 ||
              !text.trim())
        : ['error', 'content-filter', 'tool-calls', 'interrupted'].includes(finishReason) ||
          !text.trim();
      if (failed) {
        diagnose.outcome(summary);
      } else if (!agent || (await agent.checkDisclosures())) {
        return proposal
          ? { status: 'awaiting_confirmation', proposal, usage }
          : { status: 'completed', text, usage, usedTools: agent?.usedTools() };
      }
    }
    return { status: 'failed', errorCode: 'chat_failed', usage };
  }

  private async replay(run: EntityRun): Promise<void> {
    const response = this.ctx.res;
    const metadata = this.metadata(this.toDto(run));
    const stream = new ReadableStream<UIMessageChunk>({
      start(controller) {
        controller.enqueue({
          type: 'start',
          messageId: String(run.id),
          messageMetadata: metadata,
        });
        controller.enqueue({ type: 'finish', messageMetadata: metadata });
        controller.close();
      },
    });
    this.ctx.status = 200;
    this.ctx.respond = false;
    await pipeUIMessageStreamToResponse({ response, stream });
  }

  private async execute(
    userId: TableIdentity,
    command: DtoChatSend,
    run: EntityRun,
    bound: AiInvocation,
    modelMode: ReturnType<ServiceAgent['modelMode']>,
  ): Promise<void> {
    const response = this.ctx.res;
    const abort = new AbortController();
    let timedOut = false;
    let disconnected = false;
    let terminal: Promise<DtoChatRun> | undefined;
    let failureLogged = false;
    let hasAgentTool = () => false;
    const diagnoseFailure = ({
      phase,
      family,
      httpStatus,
    }:
      | IAiAgentFailure
      | {
          phase: 'pump' | 'start' | 'finalize';
          family: 'unknown' | 'finalize_failed';
          httpStatus?: undefined;
        }) => {
      if (failureLogged) return;
      failureLogged = true;
      this.$logger.info(
        `ai.chat.run.failure phase=${phase} family=${family} afterTool=${hasAgentTool()} httpStatus=${httpStatus ?? 'unknown'}`,
      );
    };
    const diagnoseAgentOutcome = (summary: IAiAgentSummary) => {
      const { finishReason, steps, toolCalls, invalidToolCalls, providerExecutedToolCalls, text } =
        summary;
      const family = hasAgentTool()
        ? invalidToolCalls
          ? 'invalid_tool_call_after_tool'
          : providerExecutedToolCalls
            ? 'provider_executed_tool_after_tool'
            : finishReason !== 'stop'
              ? 'non_stop_finish_after_tool'
              : !text.trim()
                ? 'empty_final_text_after_tool'
                : 'agent_outcome_failed_after_tool'
        : 'chat_outcome_failed';
      this.$logger.info(
        `ai.chat.run.outcome family=${family} finishReason=${finishReason} steps=${steps} toolCalls=${toolCalls} invalidToolCalls=${invalidToolCalls} providerExecutedToolCalls=${providerExecutedToolCalls} finalTextCharacters=${text.length}`,
      );
    };
    const settle = (outcome: IChatOutcome) =>
      (terminal ??= this.finalize(
        userId,
        command.ssrSiteId,
        run.id,
        run.conversationId,
        outcome,
      ).catch(error => {
        diagnoseFailure({ phase: 'finalize', family: 'finalize_failed' });
        throw error;
      }));
    const abortOutcome = (): IChatOutcome =>
      timedOut
        ? { status: 'interrupted', errorCode: 'chat_timeout' }
        : { status: 'aborted', errorCode: 'chat_aborted' };
    const onClose = () => {
      if (response.writableFinished) return;
      disconnected = true;
      abort.abort();
    };
    response.once('close', onClose);
    if (response.destroyed) onClose();
    const timeout = setTimeout(
      () => {
        timedOut = true;
        abort.abort();
      },
      Math.max(1, Number(run.deadlineAt) - Date.now()),
    );
    const startedAt = performance.now();
    let firstTextMs: number | undefined;
    let lastTextMs: number | undefined;
    const textWindows: { ms: number; deltas: number; characters: number }[] = [];
    let execution: Promise<void> | undefined;
    let shouldName = false;
    try {
      const agentService = this.scope.service.agent;
      const siteId = command.ssrSiteId;
      const canDisclose = () => agentService.canDisclose(siteId, userId);
      const siteAdmitted = await canDisclose();
      const activateTools =
        siteAdmitted && modelMode !== 'text'
          ? await agentService.prepareTools({
              siteId,
              userId,
              limits: bound.limits,
              deadlineAt: Number(run.deadlineAt),
              signal: abort.signal,
            })
          : undefined;
      const stream = new ReadableStream<UIMessageChunk>({
        start: controller => {
          const emit = (chunk: UIMessageChunk) => {
            if (!disconnected) controller.enqueue(chunk);
          };
          execution = (async () => {
            try {
              emit({
                type: 'start',
                messageId: String(run.id),
                messageMetadata: this.metadata(this.toDto(run)),
              });
              let previewActive = true;
              let previewHasPart = false;
              const previewParts = new Map<string, string>();
              const previewOrder: string[] = [];
              const resetPreview = () => {
                if (!previewActive) return;
                previewActive = false;
                if (previewHasPart) emit({ type: 'reset-step' });
                previewHasPart = false;
                previewParts.clear();
                previewOrder.length = 0;
              };
              const agent = await activateTools?.(chunk => {
                if (chunk.type === 'data-agent-progress') resetPreview();
                emit(chunk);
              });
              hasAgentTool = () => !!agent?.usedTools();
              const agentOptions = agent?.options ?? { maxSteps: 1 };
              const messages: ModelMessage[] = [{ role: 'user', content: command.text.trim() }];
              let includedToolHistory = false;
              if (siteAdmitted && (modelMode !== 'text' || bound.isScriptedTestModel)) {
                const budget = Math.floor(bound.limits.maxInputCharacters / agentOptions.maxSteps);
                await this.prependUnansweredPrompts(userId, run, messages, budget);
                includedToolHistory = await this.prependHistory(
                  userId,
                  command.conversationId,
                  messages,
                  modelMode === 'fixture' && !!agent,
                  budget,
                );
              }
              if (messages.length > 1 && !(await canDisclose())) {
                messages.splice(0, messages.length - 1);
                includedToolHistory = false;
              }
              // Tool-derived context and confirmed continuations never expose provisional prose.
              if (includedToolHistory) previewActive = false;
              let outcome = await this.invokeAgent(
                bound,
                messages,
                abort.signal,
                agent,
                { failure: diagnoseFailure, outcome: diagnoseAgentOutcome },
                part => {
                  if (!previewActive) return;
                  if (part.type === 'text-start') {
                    previewParts.set(part.id, '');
                    previewOrder.push(part.id);
                    previewHasPart = true;
                    emit({ type: part.type, id: part.id });
                    return;
                  }
                  if (part.type === 'text-end') {
                    emit({ type: part.type, id: part.id });
                    return;
                  }
                  if (part.type !== 'text-delta') return;
                  const current = previewParts.get(part.id);
                  if (current === undefined) return;
                  previewParts.set(part.id, current + part.text);
                  if (part.text.length) {
                    const ms = Math.round(performance.now() - startedAt);
                    firstTextMs ??= ms;
                    lastTextMs = ms;
                    const windowMs = Math.floor(ms / 250) * 250;
                    let window = textWindows.at(-1);
                    if (window?.ms !== windowMs) {
                      window = { ms: windowMs, deltas: 0, characters: 0 };
                      textWindows.push(window);
                    }
                    window.deltas++;
                    window.characters += part.text.length;
                  }
                  emit({ type: 'text-delta', id: part.id, delta: part.text });
                },
                boundary => {
                  if (
                    boundary.type === 'tool' ||
                    (boundary.type === 'step' && boundary.stepNumber > 0)
                  ) {
                    resetPreview();
                  }
                },
              );
              if (abort.signal.aborted) outcome = { ...abortOutcome(), usage: outcome.usage };
              const final = await settle(outcome);
              clearTimeout(timeout);
              const waiting = final.status === 'awaiting_confirmation';
              agent?.finishProposal(waiting ? 'waiting' : 'failed');
              const previewText = previewActive
                ? previewOrder.map(id => previewParts.get(id) ?? '').join('')
                : '';
              if (final.status === 'completed') {
                if (outcome.text && previewText !== outcome.text) {
                  resetPreview();
                  emit({ type: 'text-start', id: 'agent-answer' });
                  emit({ type: 'text-delta', id: 'agent-answer', delta: outcome.text });
                  emit({ type: 'text-end', id: 'agent-answer' });
                }
                // Unmarked providers in the managed fixture must not receive a second request.
                shouldName =
                  modelMode === 'ordinary' || (modelMode === 'text' && bound.isScriptedTestModel);
              } else {
                resetPreview();
                if (!waiting) emit({ type: 'error', errorText: final.errorCode ?? 'chat_failed' });
              }
              emit({
                type: 'finish',
                finishReason: final.status === 'completed' || waiting ? 'stop' : 'error',
                messageMetadata: this.metadata(final),
              });
            } catch {
              diagnoseFailure({ phase: 'pump', family: 'unknown' });
              try {
                const final = await settle(
                  abort.signal.aborted
                    ? abortOutcome()
                    : { status: 'failed', errorCode: 'chat_failed' },
                );
                emit({ type: 'error', errorText: final.errorCode ?? 'chat_failed' });
                emit({
                  type: 'finish',
                  finishReason: 'error',
                  messageMetadata: this.metadata(final),
                });
              } catch {
                // Do not claim a terminal outcome when its transaction could not commit.
                // A later authoritative read reconciles the bounded running claim.
                this.$logger.info('ai.chat.run.finalization_failed');
                emit({ type: 'error', errorText: 'chat_persistence_failed' });
              }
            } finally {
              if (!disconnected) controller.close();
            }
          })();
          // Native pump errors are deliberately sanitized, never raw database/provider errors.
          void execution.catch(() => {
            if (!disconnected) controller.error(new Error('chat_stream_failed'));
          });
        },
        cancel: () => {
          disconnected = true;
          abort.abort();
        },
      });
      this.ctx.status = 200;
      this.ctx.respond = false;
      await pipeUIMessageStreamToResponse({ response, stream });
      if (shouldName && !disconnected && !response.writableFinished) {
        await finished(response, { readable: false, cleanup: true });
      }
    } catch {
      shouldName = false;
      diagnoseFailure({ phase: 'start', family: 'unknown' });
      abort.abort();
      try {
        await settle(
          disconnected ? abortOutcome() : { status: 'failed', errorCode: 'chat_failed' },
        );
      } catch {
        this.$logger.info('ai.chat.run.finalization_failed');
      }
      if (!this.ctx.respond && !response.destroyed && !response.writableEnded) response.end();
      if (this.ctx.respond) this.app.throw(503, this.scope.locale.ChatCouldNotStart());
    } finally {
      // Join each owner even if another rejected. Never leak persistence/provider diagnostics
      // to the framework error filter after native response ownership has transferred.
      await Promise.allSettled([execution, terminal]);
      clearTimeout(timeout);
      response.off('close', onClose);
      // One content-free summary at the SDK-to-SSE boundary, never per-token logs.
      this.$logger.debug(
        `ai.chat.stream.timing ${JSON.stringify({
          firstTextMs: firstTextMs ?? null,
          lastTextMs: lastTextMs ?? null,
          durationMs: Math.round(performance.now() - startedAt),
          textWindows,
        })}`,
      );
    }
    if (shouldName && !abort.signal.aborted && response.writableFinished) {
      // The browser can reconcile now, but the awaited Action still owns the Vona context.
      await this.scope.service.conversation.generateTitle(
        userId,
        command.ssrSiteId,
        run.conversationId,
        run.id,
        command.text.trim(),
        bound,
      );
    }
  }

  private validateCommand(command: DtoChatSend, maxInput: number): string {
    if (typeof command.requestKey !== 'string' || !/^[\w-]{1,100}$/.test(command.requestKey))
      this.app.throw(422, this.scope.locale.InvalidRequestKey());
    const text = typeof command.text === 'string' ? command.text.trim() : '';
    if (!text || text.length > Math.min(32000, maxInput))
      this.app.throw(422, this.scope.locale.InvalidChatText());
    return text;
  }

  private async persistUsage(run: EntityRun, usage: LanguageModelUsage | undefined): Promise<void> {
    const tokens = (value: number | undefined) =>
      Number.isSafeInteger(value) && value! >= 0 ? value! : null;
    await this.scope.model.usage.insert({
      conversationId: run.conversationId,
      userId: run.userId,
      runId: run.id,
      inputTokens: tokens(usage?.inputTokens),
      outputTokens: tokens(usage?.outputTokens),
      totalTokens: tokens(usage?.totalTokens),
      cacheReadTokens: tokens(usage?.inputTokenDetails?.cacheReadTokens),
      cacheWriteTokens: tokens(usage?.inputTokenDetails?.cacheWriteTokens),
    });
  }

  private metadata(run: DtoChatRun) {
    return {
      runId: String(run.id),
      conversationId: String(run.conversationId),
      requestKey: run.requestKey,
      status: run.status,
      errorCode: run.errorCode,
    };
  }

  toDto(run: EntityRun, pendingProposal: DtoChatProposal | null = null): DtoChatRun {
    return {
      id: run.id,
      conversationId: run.conversationId,
      requestKey: run.requestKey,
      status: run.status,
      deadlineAt: Number(run.deadlineAt),
      finishedAt: run.finishedAt == null ? null : Number(run.finishedAt),
      errorCode: run.errorCode ?? null,
      pendingProposal,
    };
  }
}
