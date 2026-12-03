import type { IUploadFile } from 'vona-module-a-upload';

import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { TableIdentity } from 'table-identity';
import { BeanBase, runWithZodQueryCoercion } from 'vona';
import { Service } from 'vona-module-a-bean';
import { Core } from 'vona-module-a-core';

import type { DtoChatDecision } from '../dto/chatDecision.tsx';
import type { DtoChatProposal } from '../dto/chatProposal.tsx';
import type { DtoChatRun } from '../dto/chatRun.tsx';
import type { DtoChatSealImage } from '../dto/chatSealImage.tsx';
import type { EntityConversation } from '../entity/conversation.tsx';
import type { EntityProposal, TypeChatProposalStatus } from '../entity/proposal.tsx';
import type { EntityRun } from '../entity/run.tsx';
import type { TypeChatResourceMutation } from '../lib/chatMutation.ts';
import type { IChatProposalCandidate, TypeChatToolPayload } from '../lib/chatProposal.ts';
import type { AiInvocation } from '../lib/invocation.ts';
import type { TypeChatImageBindingProof } from './agent.ts';
import type { IChatContinuation } from './run.ts';

import {
  chatImageReceiptSchema,
  chatImageReviewSchema,
  chatImageStateSchema,
  reviewedImageFilename,
  uploadImageToolName,
  validateReviewedImage,
} from '../lib/chatImage.ts';
import { chatToolPayloadSchema, restoreStoredToolPayload } from '../lib/chatProposal.ts';
import { chatTransactionRetry } from './conversation.ts';

const dispatchMs = 60_000;
const uncached = { disableCacheEntity: true, disableCacheQuery: true };

type ProposalOutcome =
  | {
      status: 'succeeded';
      result: TypeChatToolPayload;
      resourceMutation?: TypeChatResourceMutation;
      displayLabel?: string;
    }
  | { status: Exclude<TypeChatProposalStatus, 'pending' | 'claimed' | 'succeeded'> };

type Claim = { run: EntityRun; candidate?: IChatProposalCandidate };

@Service()
export class ServiceProposal extends BeanBase {
  /** Called only by Run after its deadline and active-run checks, in the same locked transaction. */
  async stageLocked(
    conversation: EntityConversation,
    run: EntityRun,
    candidate: IChatProposalCandidate,
    confirmationWindowMs: number,
  ): Promise<DtoChatProposal> {
    const authId = this.actorAuthId(conversation.userId);
    if (authId == null) {
      this.app.throw(409, this.scope.locale.ChatProposalUnavailable());
    }
    const expiresAt = Date.now() + confirmationWindowMs;
    const proposal = await this.scope.model.proposal.insert({
      userId: conversation.userId,
      authId,
      ssrSiteId: conversation.ssrSiteId,
      conversationId: conversation.id,
      runId: run.id,
      ...candidate,
      status: 'pending',
      expiresAt,
      result: null,
    });
    await this.scope.model.run.update({
      id: run.id,
      status: 'awaiting_confirmation',
      deadlineAt: expiresAt,
    });
    this.$logger.debug('ai.chat.proposal.staged');
    return this.preview(proposal, candidate.args);
  }

  /** True when this service handled the active fence, including a still-live proposal. */
  async reconcileLocked(conversation: EntityConversation, run: EntityRun): Promise<boolean> {
    if (run.status !== 'awaiting_confirmation' && run.status !== 'confirming') return false;
    const proposal = await this.scope.model.proposal.getForUpdate({
      userId: conversation.userId,
      ssrSiteId: conversation.ssrSiteId,
      conversationId: conversation.id,
      runId: run.id,
    });
    if (run.status === 'awaiting_confirmation') {
      if (
        proposal?.status === 'pending' &&
        Number(proposal.expiresAt) > Date.now() &&
        Number(run.deadlineAt) > Date.now()
      ) {
        return true;
      }
      await this.completeLocked(conversation, run, proposal, {
        status: proposal?.status === 'pending' ? 'expired' : 'unavailable',
      });
    } else {
      if (proposal?.status === 'claimed' && Number(run.deadlineAt) > Date.now()) return true;
      // A claim is never reopened. The Action may already have committed.
      await this.completeLocked(conversation, run, proposal, { status: 'unknown' });
    }
    return true;
  }

  async pending(conversation: EntityConversation): Promise<DtoChatProposal | null> {
    if (conversation.activeRunId == null) return null;
    return await this.readPending(
      conversation.userId,
      conversation.ssrSiteId,
      conversation.id,
      conversation.activeRunId,
    );
  }

  async pendingForRun(run: EntityRun, ssrSiteId: string): Promise<DtoChatProposal | null> {
    if (run.status !== 'awaiting_confirmation') return null;
    return await this.readPending(run.userId, ssrSiteId, run.conversationId, run.id);
  }

  private async readPending(
    userId: TableIdentity,
    ssrSiteId: string,
    conversationId: TableIdentity,
    runId: TableIdentity,
  ): Promise<DtoChatProposal | null> {
    const authId = this.actorAuthId(userId);
    if (authId == null || !(await this.scope.service.agent.canDisclose(ssrSiteId, userId)))
      return null;
    const proposal = await this.scope.model.proposal.get(
      { userId, authId, ssrSiteId, conversationId, runId, status: 'pending' },
      uncached,
    );
    if (!proposal || Number(proposal.expiresAt) <= Date.now()) return null;
    const candidate = this.candidate(proposal);
    if (!candidate) return null;
    let displayLabel: string | undefined;
    try {
      displayLabel = await this.scope.service.agent.proposalDisplayLabel(
        ssrSiteId,
        userId,
        proposal,
      );
    } catch {
      this.$logger.debug('ai.chat.proposal.label_unavailable');
    }
    if (Number(proposal.expiresAt) <= Date.now()) return null;
    return this.preview(proposal, candidate.args, displayLabel);
  }

  async sealImage(userId: TableIdentity, command: DtoChatSealImage): Promise<DtoChatProposal> {
    const authId = this.actorAuthId(userId);
    if (authId == null) this.notFound();
    const owner = this.scope.service.conversation;
    await owner.requireOwned(userId, command.ssrSiteId, command.conversationId);
    const proposal = await this.scope.model.proposal.get(
      this.decisionBinding(userId, authId, command),
      uncached,
    );
    if (!proposal) this.notFound();
    const snapshot = this.snapshot(proposal);
    const image = snapshot?.candidate.image;
    if (!image || proposal.status !== 'pending' || Number(proposal.expiresAt) <= Date.now())
      this.imageUnavailable();
    const current = await this.currentImagePolicy(userId, command.ssrSiteId, snapshot.candidate);
    const { policy, policyKey } = current;
    if (command.policyKey !== image.policyKey) this.imageUnavailable();
    const review = runWithZodQueryCoercion(false, () =>
      chatImageReviewSchema.safeParse(command.review),
    );
    if (
      policyKey === command.policyKey &&
      (!review.success || !reviewedImageFilename(policy, review.data))
    ) {
      this.app.throw(422, this.scope.locale.ChatProposalUnavailable());
    }
    const sealed = await owner.serializeWrite(() =>
      this.sealTransaction(userId, authId, command, snapshot, {
        ...image,
        policy,
        policyKey,
        review:
          policyKey === command.policyKey && review.success
            ? { ...review.data, token: randomUUID() }
            : undefined,
      }),
    );
    if (!sealed.image?.review) this.imageUnavailable();
    return sealed;
  }

  @Core.transaction()
  @Core.retryable(chatTransactionRetry)
  private async sealTransaction(
    userId: TableIdentity,
    authId: TableIdentity,
    command: DtoChatSealImage,
    snapshot: NonNullable<ReturnType<ServiceProposal['snapshot']>>,
    image: NonNullable<IChatProposalCandidate['image']>,
  ): Promise<DtoChatProposal> {
    const { conversation, proposal, run } = await this.lockDecision(userId, authId, command);
    if (
      !TableIdentity.isEqual(conversation.activeRunId, run.id) ||
      run.status !== 'awaiting_confirmation' ||
      proposal.status !== 'pending' ||
      Number(proposal.expiresAt) <= Date.now() ||
      Number(run.deadlineAt) <= Date.now() ||
      !isDeepStrictEqual(snapshot, this.snapshot(proposal))
    ) {
      this.imageUnavailable();
    }
    await this.scope.model.proposal.update({ id: proposal.id, image });
    this.$logger.debug(image.review ? 'ai.chat.image.sealed' : 'ai.chat.image.policy_changed');
    return this.preview({ ...proposal, image }, snapshot.candidate.args);
  }

  private async currentImagePolicy(
    userId: TableIdentity,
    siteId: string,
    candidate: IChatProposalCandidate,
  ) {
    try {
      return await this.scope.service.agent.refreshImagePolicy(siteId, userId, candidate);
    } catch {
      this.imageUnavailable();
    }
  }

  async imageBindingProof(
    siteId: string,
    run: EntityRun,
    authId: TableIdentity,
  ): Promise<TypeChatImageBindingProof | undefined> {
    if (run.sourceProposalId == null) return;
    const source = await this.scope.model.proposal.get(
      {
        id: run.sourceProposalId,
        userId: run.userId,
        conversationId: run.conversationId,
        ssrSiteId: siteId,
        authId,
        status: 'succeeded',
      },
      uncached,
    );
    const image = source && this.candidate(source)?.image;
    const receipt = runWithZodQueryCoercion(false, () =>
      chatImageReceiptSchema.safeParse(source?.result),
    );
    if (
      source?.toolName !== uploadImageToolName ||
      source.controller !== 'a-image.controller.image' ||
      source.action !== 'uploadBase64' ||
      !image?.review ||
      !receipt.success
    ) {
      throw new Error('CHAT_IMAGE_BINDING_UNAVAILABLE');
    }
    const proof = { imageScene: image.policy.imageScene, receipt: receipt.data };
    if (image.replace) return { ...proof, kind: 'replace', binding: image.replace };
    if (image.create) return { ...proof, kind: 'create', binding: image.create };
    throw new Error('CHAT_IMAGE_BINDING_UNAVAILABLE');
  }

  async decide(
    userId: TableIdentity,
    command: DtoChatDecision,
    upload?: { file: IUploadFile; reviewToken: string },
  ): Promise<DtoChatRun> {
    const authId = this.actorAuthId(userId);
    if (authId == null) this.notFound();
    const owner = this.scope.service.conversation;
    await owner.requireOwned(userId, command.ssrSiteId, command.conversationId);
    // REQUIRED must not join a caller-owned transaction across the external Action boundary.
    if (this.scope.model.proposal.db.inTransaction)
      this.app.throw(409, this.scope.locale.ChatProposalUnavailable());
    const where = this.decisionBinding(userId, authId, command);
    const proposal = await this.scope.model.proposal.get(where, uncached);
    if (!proposal) this.notFound();

    let authorized: ReturnType<ServiceProposal['snapshot']> | undefined;
    let imageBytes: Buffer | undefined;
    let imageBinding: TypeChatImageBindingProof | undefined;
    if (command.decision === 'confirm' && Boolean(proposal.image) !== Boolean(upload))
      this.imageUnavailable();
    if (
      command.decision === 'confirm' &&
      proposal.status === 'pending' &&
      Number(proposal.expiresAt) > Date.now()
    ) {
      const snapshot = this.snapshot(proposal);
      if (upload) {
        const image = snapshot?.candidate.image;
        if (!snapshot || !image?.review || image.review.token !== upload.reviewToken)
          this.imageUnavailable();
        const { policy, policyKey } = await this.currentImagePolicy(
          userId,
          proposal.ssrSiteId,
          snapshot.candidate,
        );
        if (policyKey !== image.policyKey || !reviewedImageFilename(policy, image.review))
          this.imageUnavailable();
        if (upload.file.info.mimeType !== image.review.mimeType)
          this.app.throw(422, this.scope.locale.ChatProposalUnavailable());
        imageBytes = await readFile(upload.file.file);
        if (!(await validateReviewedImage(imageBytes, image.review)))
          this.app.throw(422, this.scope.locale.ChatProposalUnavailable());
        authorized = snapshot;
      } else {
        try {
          if (snapshot) {
            const run = await this.scope.model.run.get(
              { id: proposal.runId, userId, conversationId: proposal.conversationId },
              uncached,
            );
            if (!run) this.notFound();
            imageBinding = await this.imageBindingProof(proposal.ssrSiteId, run, authId);
            await this.scope.service.agent.bindProposal(
              proposal.ssrSiteId,
              userId,
              snapshot.candidate,
              imageBinding,
            );
            authorized = snapshot;
          }
        } catch {
          this.$logger.debug('ai.chat.proposal.authorization_denied');
        }
      }
    }
    const runs = this.scope.service.run;
    // On SQLite, keep competing Chat writes out of the native Action's write window.
    const decision = await owner.serializeWrite(async () => {
      const claim = await this.claimTransaction(userId, authId, command, authorized);
      if (!claim.candidate) return { run: claim.run };

      // Only the request whose database claim was committed may call the Action. No retry here.
      let outcome: ProposalOutcome;
      try {
        const result = await this.scope.service.agent.dispatchProposal(
          command.ssrSiteId,
          userId,
          claim.candidate,
          Number(claim.run.deadlineAt),
          imageBytes,
          imageBinding,
        );
        let displayLabel: string | undefined;
        try {
          displayLabel = await this.scope.service.agent.proposalDisplayLabel(
            command.ssrSiteId,
            userId,
            claim.candidate,
          );
        } catch {
          this.$logger.debug('ai.chat.proposal.receipt_label_unavailable');
        }
        outcome = {
          status: 'succeeded',
          result: result.data,
          ...(result.resourceMutation && { resourceMutation: result.resourceMutation }),
          displayLabel,
        };
      } catch {
        outcome = { status: 'unknown' };
      }
      let continuation: IChatContinuation | undefined;
      if (outcome.status === 'succeeded') {
        try {
          const bound = await this.bean.ai.create('cabloy-ai:default');
          continuation = { bound, durationMs: runs.runDuration(bound.limits) };
        } catch {
          // Model configuration failure must not discard an acknowledged Action result.
          this.$logger.debug('ai.chat.continuation.unavailable');
        }
      }
      return await this.receiptTransaction(userId, authId, command, outcome, continuation);
    });
    if (decision.continuation) {
      // The decision request owns the actor context, not a detached task. No SQLite
      // write queue or DB transaction is held while the model runs.
      return await runs.continueConfirmed(command.ssrSiteId, decision.run, decision.continuation);
    }
    return runs.toDto(decision.run);
  }

  @Core.transaction()
  @Core.retryable(chatTransactionRetry)
  private async claimTransaction(
    userId: TableIdentity,
    authId: TableIdentity,
    command: DtoChatDecision,
    authorized: ReturnType<ServiceProposal['snapshot']>,
  ): Promise<Claim> {
    const { conversation, proposal, run } = await this.lockDecision(userId, authId, command);
    if (
      !TableIdentity.isEqual(conversation.activeRunId, run.id) ||
      run.status !== 'awaiting_confirmation' ||
      proposal.status !== 'pending'
    ) {
      await this.scope.service.run.reconcileLocked(userId, conversation);
      // Reconciliation can close a concurrently claimed and now expired run.
      const fresh = await this.scope.model.run.getForUpdate({
        id: run.id,
        conversationId: conversation.id,
        userId,
      });
      const continuation =
        proposal.status === 'succeeded'
          ? await this.scope.model.run.get(
              { conversationId: conversation.id, userId, sourceProposalId: proposal.id },
              uncached,
            )
          : undefined;
      return { run: continuation ?? fresh ?? run };
    }
    if (Number(proposal.expiresAt) <= Date.now() || Number(run.deadlineAt) <= Date.now())
      return { run: await this.completeLocked(conversation, run, proposal, { status: 'expired' }) };
    if (command.decision === 'reject') {
      return {
        run: await this.completeLocked(conversation, run, proposal, { status: 'rejected' }),
      };
    }
    // Authorization belongs to the exact persisted invocation read before the lock.
    if (!authorized || !isDeepStrictEqual(authorized, this.snapshot(proposal))) {
      if (proposal.image) this.imageUnavailable();
      return {
        run: await this.completeLocked(conversation, run, proposal, { status: 'unavailable' }),
      };
    }
    const deadlineAt = Date.now() + dispatchMs;
    await this.scope.model.proposal.update({ id: proposal.id, status: 'claimed' });
    await this.scope.model.run.update({ id: run.id, status: 'confirming', deadlineAt });
    this.$logger.debug('ai.chat.proposal.claimed');
    return { run: { ...run, status: 'confirming', deadlineAt }, candidate: authorized.candidate };
  }

  @Core.transaction()
  @Core.retryable(chatTransactionRetry)
  private async receiptTransaction(
    userId: TableIdentity,
    authId: TableIdentity,
    command: DtoChatDecision,
    outcome: ProposalOutcome,
    prepared: IChatContinuation | undefined,
  ): Promise<{ run: EntityRun; continuation?: AiInvocation }> {
    const { conversation, proposal, run } = await this.lockDecision(userId, authId, command);
    if (
      !TableIdentity.isEqual(conversation.activeRunId, run.id) ||
      run.status !== 'confirming' ||
      proposal.status !== 'claimed'
    ) {
      return { run };
    }
    const continuation =
      outcome.status === 'succeeded'
        ? await this.scope.service.run.prepareContinuationLocked(run, proposal.id, prepared)
        : undefined;
    const completed = await this.completeLocked(
      conversation,
      run,
      proposal,
      outcome,
      continuation?.status === 'running' ? continuation.id : null,
    );
    return {
      run: continuation ?? completed,
      continuation: continuation ? prepared?.bound : undefined,
    };
  }

  private async lockDecision(
    userId: TableIdentity,
    authId: TableIdentity,
    command: Pick<DtoChatDecision, 'proposalId' | 'conversationId' | 'ssrSiteId'>,
  ) {
    const conversation = await this.scope.service.conversation.lockOwned(
      userId,
      command.ssrSiteId,
      command.conversationId,
    );
    const proposal = await this.scope.model.proposal.getForUpdate(
      this.decisionBinding(userId, authId, command),
    );
    if (!proposal) this.notFound();
    const run = await this.scope.model.run.getForUpdate({
      id: proposal.runId,
      userId,
      conversationId: conversation.id,
    });
    if (!run) this.notFound();
    return { conversation, proposal, run };
  }

  private async completeLocked(
    conversation: EntityConversation,
    run: EntityRun,
    proposal: EntityProposal | undefined,
    outcome: ProposalOutcome,
    activeRunId: TableIdentity | null = null,
  ): Promise<EntityRun> {
    const locale = this.scope.locale;
    const text = {
      succeeded: () => {
        if (outcome.status !== 'succeeded' || !proposal) return locale.ChatProposalUnknown();
        // Render projected data as a Markdown code block, never as Markdown instructions or links.
        const receipt = JSON.stringify(outcome.result, null, 2)
          .split('\n')
          .map(line => `    ${line}`)
          .join('\n');
        return `${locale.ChatProposalSucceeded(`\`${outcome.displayLabel ?? proposal.toolName}\``)}\n\n${receipt}`;
      },
      rejected: () => locale.ChatProposalRejected(),
      expired: () => locale.ChatProposalExpired(),
      unavailable: () => locale.ChatProposalUnavailable(),
      unknown: () => locale.ChatProposalUnknown(),
    }[outcome.status]();
    if (proposal) {
      await this.scope.model.proposal.update({
        id: proposal.id,
        status: outcome.status,
        result: outcome.status === 'succeeded' ? outcome.result : null,
      });
    }
    await this.scope.model.message.insert({
      userId: run.userId,
      conversationId: conversation.id,
      runId: run.id,
      role: 'assistant_tool',
      text,
      resourceMutation: outcome.status === 'succeeded' ? (outcome.resourceMutation ?? null) : null,
    });
    const changes = {
      status: 'completed' as const,
      finishedAt: Date.now(),
      errorCode: outcome.status === 'succeeded' ? null : `chat_proposal_${outcome.status}`,
    };
    await this.scope.model.run.update({ id: run.id, ...changes });
    await this.scope.model.conversation.update({ id: conversation.id, activeRunId });
    conversation.activeRunId = activeRunId;
    this.$logger.debug(`ai.chat.proposal.${outcome.status}`);
    return { ...run, ...changes };
  }

  private candidate(proposal: EntityProposal): IChatProposalCandidate | undefined {
    const { toolName, controller, action } = proposal;
    // Persisted JSON is not query input: preserve the reviewed types and values.
    const args = runWithZodQueryCoercion(false, () =>
      chatToolPayloadSchema.safeParse(restoreStoredToolPayload(proposal.args)),
    );
    if (!args.success) return;
    if (proposal.image == null) return { toolName, controller, action, args: args.data };
    const image = runWithZodQueryCoercion(false, () =>
      chatImageStateSchema.safeParse(restoreStoredToolPayload(proposal.image)),
    );
    if (image.success) return { toolName, controller, action, args: args.data, image: image.data };
  }

  private snapshot(proposal: EntityProposal) {
    const candidate = this.candidate(proposal);
    if (candidate) {
      return { candidate, runId: String(proposal.runId), expiresAt: Number(proposal.expiresAt) };
    }
  }

  private preview(
    proposal: EntityProposal,
    args: TypeChatToolPayload,
    displayLabel?: string,
  ): DtoChatProposal {
    const image = proposal.image;
    const replacement = image?.replace;
    const values = replacement
      ? {
          tool: replacement.tool,
          id: replacement.id,
          imageField: replacement.field,
          previousImageId: replacement.previousImageId,
        }
      : image
        ? (image.create?.args ?? {})
        : args;
    return {
      id: proposal.id,
      runId: proposal.runId,
      toolName: proposal.toolName,
      ...(displayLabel && { displayLabel }),
      ...(image && {
        image: {
          draftId: image.draftId,
          policy: image.policy,
          policyKey: image.policyKey,
          ...(image.create && { create: { tool: image.create.tool, field: image.create.field } }),
          ...(image.review && { review: image.review }),
        },
      }),
      preview: Object.entries(values).map(([field, value]) => ({
        field,
        value: typeof value === 'string' ? value : JSON.stringify(value, null, 2),
      })),
      expiresAt: Number(proposal.expiresAt),
    };
  }

  private decisionBinding(
    userId: TableIdentity,
    authId: TableIdentity,
    command: Pick<DtoChatDecision, 'proposalId' | 'conversationId' | 'ssrSiteId'>,
  ) {
    return {
      id: command.proposalId,
      userId,
      authId,
      ssrSiteId: command.ssrSiteId,
      conversationId: command.conversationId,
    };
  }

  private actorAuthId(userId: TableIdentity): TableIdentity | undefined {
    const passport = this.bean.passport;
    if (
      !passport.isAuthenticated ||
      !passport.isActivated ||
      !passport.isAccountActive ||
      this.ctx.state.passportAuthTokenClient === 'mcpAccess' ||
      !TableIdentity.isEqual(passport.currentUser?.id, userId)
    ) {
      return undefined;
    }
    return passport.currentAuth?.id;
  }

  private imageUnavailable(): never {
    return this.app.throw(409, this.scope.locale.ChatProposalUnavailable());
  }

  private notFound(): never {
    return this.app.throw(404, this.scope.locale.ChatProposalNotFound());
  }
}
