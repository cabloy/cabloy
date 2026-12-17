import type { LanguageModelUsage, ModelMessage, UIMessageChunk } from 'ai';
import type { TableIdentity } from 'table-identity';

import { pipeUIMessageStreamToResponse } from 'ai';
import { createHash, randomUUID } from 'node:crypto';
import { finished } from 'node:stream/promises';
import { BeanBase, runWithZodQueryCoercion } from 'vona';
import { Service } from 'vona-module-a-bean';
import { Core } from 'vona-module-a-core';
import { toolContractName } from 'vona-module-a-ssr';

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

import { defaultAgentMaxSteps } from '../lib/agentTools.ts';
import {
  chatImageDraftSchema,
  chatImageReceiptSchema,
  imagePolicyToolName,
  prepareImageToolName,
  uploadImageToolName,
} from '../lib/chatImage.ts';
import { chatToolPayloadSchema, restoreStoredToolPayload } from '../lib/chatProposal.ts';
import { loadSkillToolName } from '../lib/chatToolNames.ts';
import { AiConfigurationUnavailableError } from '../lib/configuration.ts';
import { maxAiTimerMs } from '../lib/invocation.ts';
import { chatTransactionRetry } from './conversation.ts';

const runOverheadMs = 10_000;

export interface IChatContinuation {
  bound: AiInvocation;
  durationMs: number;
}

function chatFingerprint(text: string, imageDraftId?: string) {
  // Preserve existing text-only fingerprints. Domain-separate image turns from UTF-8 text.
  const hash = createHash('sha256');
  if (imageDraftId) hash.update(Buffer.from([0xff])).update(imageDraftId);
  return hash.update(text).digest('hex');
}

interface IChatIdentity {
  aiScene: string;
  aiProvider: string;
  aiModel: string;
  modelId: string;
}
type ChatAgent = Awaited<ReturnType<typeof createAgentTools>>;

type IChatOutcome = {
  text?: string;
  usage?: LanguageModelUsage;
  errorCode?: string;
  usedTools?: boolean;
} & (
  | {
      status: 'awaiting_confirmation';
      proposal: IChatProposalCandidate;
      confirmationWindowMs: number;
    }
  | { status: Exclude<TypeChatRunStatus, 'running' | 'confirming' | 'awaiting_confirmation'> }
);

@Service()
export class ServiceRun extends BeanBase {
  runDuration(limits: IAiLimits): number {
    const { stepTimeoutMs, maxSteps = defaultAgentMaxSteps } = limits;
    const duration = maxSteps * stepTimeoutMs + runOverheadMs;
    if (!Number.isSafeInteger(maxSteps) || maxSteps < 1) throw new Error('AI_STEP_LIMIT_INVALID');
    if (!Number.isSafeInteger(stepTimeoutMs) || stepTimeoutMs < 1 || duration > maxAiTimerMs)
      throw new Error('AI_TIMEOUT_INVALID');
    return duration;
  }

  async prepare(
    userId: TableIdentity,
    command: DtoChatSend,
    identity: IChatIdentity,
    limits: IAiLimits,
  ): Promise<{ run: EntityRun; replay: boolean }> {
    const durationMs = this.runDuration(limits);
    return await this.scope.service.conversation.serializeWrite(() =>
      this.prepareTransaction(userId, command, identity, limits.maxInputCharacters, durationMs),
    );
  }

  @Core.transaction()
  @Core.retryable(chatTransactionRetry)
  private async prepareTransaction(
    userId: TableIdentity,
    command: DtoChatSend,
    identity: IChatIdentity,
    maxInputCharacters: number,
    durationMs: number,
  ): Promise<{ run: EntityRun; replay: boolean }> {
    const text = this.validateCommand(command, maxInputCharacters);
    const conversation = await this.scope.service.conversation.lockOwned(
      userId,
      command.ssrSiteId,
      command.conversationId,
    );
    await this.reconcileLocked(userId, conversation);
    const fingerprint = chatFingerprint(text, command.imageDraftId);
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
      deadlineAt: Date.now() + durationMs,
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
    continuation: IChatContinuation | undefined,
  ): Promise<EntityRun> {
    const now = Date.now();
    const bound = continuation?.bound;
    const run = await this.scope.model.run.insert({
      conversationId: parent.conversationId,
      userId: parent.userId,
      sourceProposalId,
      requestKey: randomUUID(),
      fingerprint: parent.fingerprint,
      status: bound ? 'running' : 'failed',
      deadlineAt: now + (continuation?.durationMs ?? 0),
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
      const pending = await this.scope.service.proposal.stageLocked(
        conversation,
        run,
        outcome.proposal,
        outcome.confirmationWindowMs,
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

  async send(userId: TableIdentity, command: DtoChatSend) {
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
      if (
        existing.sourceProposalId != null ||
        existing.fingerprint !== chatFingerprint(text, command.imageDraftId)
      ) {
        this.app.throw(409, this.scope.locale.RequestKeyTextConflict());
      }
      await this.replay(existing as EntityRun);
      return;
    }
    // Only new admission depends on current deployment availability. Prepare rechecks under lock.
    let bound: AiInvocation;
    try {
      bound = await this.bean.ai.create('cabloy-ai:default');
    } catch (error) {
      if (!(error instanceof AiConfigurationUnavailableError)) throw error;
      this.$logger.debug(`ai.chat.admission.rejected reason=${error.reason}`);
      return this.scope.error[error.reason].parseFail();
    }
    const modelMode = this.scope.service.agent.modelMode(
      command.ssrSiteId,
      bound.isScriptedTestModel,
    );
    this.validateCommand(command, bound.limits.maxInputCharacters);
    if (
      JSON.stringify([{ role: 'user', content: text }]).length > bound.limits.maxInputCharacters
    ) {
      this.app.throw(422, this.scope.locale.InvalidChatText());
    }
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
        const parent = await this.scope.model.run.get(
          { id: confirmed.runId, userId, conversationId },
          uncached,
        );
        if (!parent) throw new Error('CHAT_CONTINUATION_SOURCE_UNAVAILABLE');
        let rootRunId = parent.id;
        if (parent.sourceProposalId != null) {
          // The only two-write chain is an acknowledged image followed by its pinned binding.
          const proof = await this.scope.service.proposal.imageBindingProof(
            siteId,
            parent,
            confirmed.authId,
          );
          if (
            !proof ||
            confirmed.toolName !== proof.binding.tool ||
            confirmed.controller !== proof.binding.controller ||
            confirmed.action !== (proof.kind === 'create' ? 'create' : 'update')
          ) {
            throw new Error('CHAT_CONTINUATION_SOURCE_UNAVAILABLE');
          }
          const upload = await this.scope.model.proposal.get(
            {
              id: parent.sourceProposalId,
              userId,
              conversationId,
              ssrSiteId: siteId,
              authId: confirmed.authId,
              status: 'succeeded',
            },
            uncached,
          );
          if (!upload) throw new Error('CHAT_CONTINUATION_SOURCE_UNAVAILABLE');
          rootRunId = upload.runId;
        }
        const imageResult =
          confirmed.toolName === uploadImageToolName
            ? chatImageReceiptSchema.parse(confirmed.result)
            : undefined;
        const imageBinding =
          imageResult && (confirmed.image?.create || confirmed.image?.replace)
            ? await this.scope.service.proposal.imageBindingProof(siteId, run, confirmed.authId)
            : undefined;
        const prompt = await this.scope.model.message.get(
          { userId, conversationId, runId: rootRunId, role: 'user' },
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
          imageBinding,
        });
        const agent = await activate?.(() => {});
        if (!agent) throw new Error('CHAT_CONTINUATION_UNAVAILABLE');
        const args = chatToolPayloadSchema.parse(restoreStoredToolPayload(confirmed.args));
        const receipt =
          imageResult ?? chatToolPayloadSchema.parse(restoreStoredToolPayload(confirmed.result));
        // This Action ran in Vona, not in this model turn. Send its receipt as data, not tool history.
        const messages: ModelMessage[] = [
          {
            role: 'user',
            content: JSON.stringify({
              request: prompt.text,
              confirmedAction: { toolName: confirmed.toolName, args, result: receipt },
            }),
          },
        ];
        await this.prependHistory(
          run,
          messages,
          this.historyBudget(bound, agent),
          signal,
          new Set([String(rootRunId), String(confirmed.runId)]),
        );
        // prepareStep checks the confirmed source before every provider call. The same
        // check in invokeAgent prevents persistence if disclosure has since been revoked.
        const result = await this.invokeAgent(bound, messages, signal, agent, {
          failure: ({ phase, family, httpStatus }) =>
            this.$logger.debug(
              `ai.chat.continuation.failure phase=${phase} family=${family} httpStatus=${httpStatus ?? 'unknown'}`,
            ),
          outcome: ({
            finishReason,
            steps,
            toolCalls,
            invalidToolCalls,
            finalStepToolCalls,
            providerExecutedToolCalls,
            text,
          }) =>
            this.$logger.debug(
              `ai.chat.continuation.incomplete finishReason=${finishReason} steps=${steps} toolCalls=${toolCalls} invalidToolCalls=${invalidToolCalls} finalStepToolCalls=${finalStepToolCalls} providerExecutedToolCalls=${providerExecutedToolCalls} finalTextCharacters=${text.trim().length}`,
            ),
          disclosureDenied: () => this.$logger.debug('ai.chat.continuation.disclosure_denied'),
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

  private historyBudget(bound: AiInvocation, agent: ChatAgent): number {
    const budget = bound.inputMessageBudget(agent?.prepareInitialInstructions);
    const headroom =
      agent && agent.options.maxSteps > 1
        ? Math.min(32_000, Math.floor(bound.limits.maxInputCharacters / 4))
        : 0;
    return budget - headroom;
  }

  private async prependHistory(
    run: EntityRun,
    messages: ModelMessage[],
    budget: number,
    signal: AbortSignal,
    excludedRuns?: ReadonlySet<string>,
  ): Promise<boolean> {
    const { userId, conversationId } = run;
    const history: ModelMessage[] = [];
    let beforeRunId: TableIdentity | undefined = run.id;
    let remaining = budget - JSON.stringify(messages).length;
    let includedToolHistory = false;
    // Fit the newest whole runs first; never strand half a turn at the budget boundary.
    while (beforeRunId != null && remaining > 0) {
      signal.throwIfAborted();
      const page = await this.scope.service.conversation.savedMessagePage(
        userId,
        conversationId,
        beforeRunId,
      );
      beforeRunId = page.nextBeforeRunId;
      for (let index = page.messages.length - 1; index >= 0;) {
        const runId = String(page.messages[index]!.runId);
        const turn: ModelMessage[] = [];
        let usedTools = false;
        while (index >= 0 && String(page.messages[index]!.runId) === runId) {
          const message = page.messages[index--]!;
          if (excludedRuns?.has(runId)) continue;
          usedTools ||= message.role === 'assistant_tool';
          turn.push({
            role: message.role === 'user' ? 'user' : 'assistant',
            content: message.text,
          });
        }
        if (!turn.length) continue;
        // Replacing the turn's brackets with a comma counts the exact added JSON length.
        const characters = JSON.stringify(turn).length - 1;
        if (characters > remaining) {
          beforeRunId = undefined;
          break;
        }
        remaining -= characters;
        history.push(...turn);
        includedToolHistory ||= usedTools;
      }
    }
    messages.unshift(...history.reverse());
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
      disclosureDenied?: () => void;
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
    if (result.status === 'aborted' && result.timedOut) {
      this.$logger.debug('ai.chat.run.model_timeout');
      return { status: 'interrupted', errorCode: 'chat_timeout', usage };
    }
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
      const pendingQueryRepair = agent?.hasPendingQueryRepair();
      if (pendingQueryRepair) this.$logger.debug('ai.chat.query_repair.unresolved');
      const toolFailed = agent?.hasFailed() || pendingQueryRepair || invalidToolCalls > 0;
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
        if (proposal) {
          const { confirmationWindowMs } = bound.limits;
          if (confirmationWindowMs === undefined)
            throw new Error('CHAT_CONFIRMATION_WINDOW_REQUIRED');
          return { status: 'awaiting_confirmation', proposal, confirmationWindowMs, usage };
        }
        return { status: 'completed', text, usage, usedTools: agent?.usedTools() };
      } else {
        diagnose.disclosureDenied?.();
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
    const startedAt = performance.now();
    const elapsedMs = () => Math.round(performance.now() - startedAt);
    const imageTiming = command.imageDraftId
      ? {
          runId: String(run.id),
          events: [] as ({ ms: number; stage: string } & (
            | { stepNumber?: number }
            | { tool: string; status: string }
          ))[],
          droppedEvents: 0,
          settled: null as { ms: number; status: TypeChatRunStatus; imageProposal: boolean } | null,
        }
      : undefined;
    const markImage = (
      stage: string,
      detail?: { stepNumber: number } | { tool: string; status: string },
    ) => {
      if (!imageTiming) return;
      if (imageTiming.events.length < 48) {
        imageTiming.events.push({ ms: elapsedMs(), stage, ...detail });
      } else {
        imageTiming.droppedEvents++;
      }
    };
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
      (terminal ??= this.finalize(userId, command.ssrSiteId, run.id, run.conversationId, outcome)
        .then(final => {
          if (imageTiming) {
            imageTiming.settled = {
              ms: elapsedMs(),
              status: final.status,
              imageProposal: !!final.pendingProposal?.image,
            };
          }
          return final;
        })
        .catch(error => {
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
              allowQueryRepair: modelMode === 'ordinary',
              imageDraftId: command.imageDraftId,
            })
          : undefined;
      const stream = new ReadableStream<UIMessageChunk>({
        start: controller => {
          const emit = (chunk: UIMessageChunk) => {
            if (disconnected) return;
            controller.enqueue(chunk);
            if (!imageTiming) return;
            if (chunk.type === 'start' || chunk.type === 'finish') markImage(`sse-${chunk.type}`);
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
                if (!imageTiming || disconnected || chunk.type !== 'data-agent-progress') return;
                const { tool, status } = chunk.data as { tool: string; status: string };
                const category =
                  tool === loadSkillToolName
                    ? 'skill'
                    : tool === toolContractName
                      ? 'contract'
                      : tool === imagePolicyToolName
                        ? 'policy'
                        : tool === prepareImageToolName
                          ? 'prepare'
                          : 'other';
                markImage('sse-progress', { tool: category, status });
              });
              hasAgentTool = () => !!agent?.usedTools();
              const messages: ModelMessage[] = [{ role: 'user', content: command.text.trim() }];
              let includedToolHistory = false;
              if (siteAdmitted && (modelMode !== 'text' || bound.isScriptedTestModel)) {
                includedToolHistory = await this.prependHistory(
                  run,
                  messages,
                  this.historyBudget(bound, agent),
                  abort.signal,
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
                  if (boundary.type !== 'tool') {
                    markImage(
                      boundary.type === 'before-model'
                        ? 'sdk-before-model'
                        : 'sdk-first-step-event',
                      {
                        stepNumber: boundary.stepNumber,
                      },
                    );
                  }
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
          durationMs: elapsedMs(),
          textWindows,
          ...(imageTiming && { image: { ...imageTiming, disconnected, timedOut } }),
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
    if (
      command.imageDraftId !== undefined &&
      !chatImageDraftSchema.safeParse(command.imageDraftId).success
    ) {
      this.app.throw(422, this.scope.locale.ChatProposalUnavailable());
    }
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
