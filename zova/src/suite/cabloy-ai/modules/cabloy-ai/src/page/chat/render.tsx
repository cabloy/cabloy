import type { ComponentPublicInstance } from 'vue';

import { BeanRenderBase, ClientOnly } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZButton } from 'zova-module-basic-button';
import { ZRowOperations } from 'zova-module-basic-table';
import { ZPage } from 'zova-module-home-base';

import { ZChatMessages } from '../../.metadata/component/chatMessages.ts';
import { chatImageAccept } from '../../model/chat.ts';

@Render()
export class RenderPageChat extends BeanRenderBase {
  render() {
    const model = this.$$modelChat;
    const account = model.accountGeneration;
    const suppressLateError = () => !this._chatActive || account !== model.accountGeneration;
    const conversations = model.conversations();
    if (!conversations) return <ZPage />;
    const history = model.history();
    const conversation = history?.data?.conversation;
    const proposal = history?.data?.pendingProposal;
    const composerImage = model.composerImage;
    const reviewedImage = proposal && model.reviewedImage(proposal);
    const imageUncertain = !!proposal?.image && model.imageConfirmationUncertain(proposal);
    // A failed background refresh does not invalidate usable saved data.
    const loadFailed =
      (!conversations.data && conversations.error) || (!history?.data && history?.error);
    const agentStatus = {
      running: () => this.scope.locale.ChatAgentRunning(),
      waiting: () => this.scope.locale.ChatAgentWaiting(),
      completed: () => this.scope.locale.ChatAgentCompleted(),
      failed: () => this.scope.locale.ChatAgentFailed(),
    };
    const progress = model.agentProgress.filter(
      item => item.status !== 'waiting' || proposal || model.streaming || model.unsettled,
    );
    const busy =
      model.creating ||
      model.streaming ||
      model.unsettled ||
      model.deciding ||
      !!conversation?.activeRunId;
    const pinnedConversations = conversations.data?.filter(item => item.pinned) ?? [];
    const otherConversations = conversations.data?.filter(item => !item.pinned) ?? [];
    const renderConversations = (items: typeof pinnedConversations) =>
      items.map(item => {
        const busy = model.mutating || model.deciding || item.activeRunId !== null;
        return (
          <div
            key={item.id}
            class="flex items-center gap-1"
            data-testid="ai-chat-conversation"
            data-conversation-id={item.id}
          >
            <ZButton
              class={[
                'btn btn-ghost min-w-0 flex-1 justify-start text-left',
                {
                  'btn-active': item.id === model.selectedId,
                },
              ]}
              disabled={model.mutating || model.deciding}
              aria-pressed={item.id === model.selectedId}
              onPerform={() => this.selectConversation(item.id)}
              onError={suppressLateError}
            >
              <span
                class="min-w-0 truncate"
                title={item.title || this.scope.locale.NewConversation()}
              >
                {item.pinned && <span aria-hidden="true">📌 </span>}
                {item.title || this.scope.locale.NewConversation()}
              </span>
            </ZButton>
            <ZRowOperations
              compact
              slotPrimary={() => (
                <>
                  <ZButton
                    class="btn btn-ghost btn-sm"
                    data-testid="ai-chat-pin"
                    data-conversation-id={item.id}
                    aria-label={
                      item.pinned
                        ? this.scope.locale.UnpinConversation()
                        : this.scope.locale.PinConversation()
                    }
                    title={
                      item.pinned
                        ? this.scope.locale.UnpinConversation()
                        : this.scope.locale.PinConversation()
                    }
                    disabled={busy}
                    onPerform={() => model.setPinned(item.id, !item.pinned)}
                    onError={suppressLateError}
                  >
                    {item.pinned ? '📌' : '☆'}
                    <span>
                      {item.pinned
                        ? this.scope.locale.UnpinConversation()
                        : this.scope.locale.PinConversation()}
                    </span>
                  </ZButton>
                  <ZButton
                    class="btn btn-ghost btn-sm"
                    data-testid="ai-chat-rename"
                    data-conversation-id={item.id}
                    aria-label={this.scope.locale.RenameConversation()}
                    title={this.scope.locale.RenameConversation()}
                    disabled={busy}
                    onPerform={() => this._rename(item)}
                    onError={suppressLateError}
                  >
                    ✎<span>{this.scope.locale.RenameConversation()}</span>
                  </ZButton>
                  <ZButton
                    class="btn btn-ghost btn-sm text-error"
                    data-testid="ai-chat-delete"
                    data-conversation-id={item.id}
                    aria-label={this.scope.locale.DeleteConversation()}
                    title={this.scope.locale.DeleteConversation()}
                    disabled={busy}
                    onPerform={() => this._delete(item)}
                    onError={suppressLateError}
                  >
                    ×<span>{this.scope.locale.DeleteConversation()}</span>
                  </ZButton>
                </>
              )}
            />
          </div>
        );
      });
    return (
      <ZPage>
        <section class="mx-auto w-full max-w-6xl p-4 md:p-6" data-testid="ai-chat">
          <header class="mb-5 flex flex-wrap items-center gap-2">
            <ZButton
              class="btn btn-outline"
              data-testid="ai-chat-new"
              disabled={model.creating || model.deciding}
              onPerform={async () => {
                await model.create();
              }}
              onError={suppressLateError}
            >
              {this.scope.locale.NewConversation()}
            </ZButton>
            <ZButton
              class="btn btn-outline md:hidden"
              data-testid="ai-chat-conversations-toggle"
              aria-expanded={this.mobileConversationsOpen}
              aria-controls="ai-chat-conversations"
              onPerform={() => {
                this.mobileConversationsOpen = !this.mobileConversationsOpen;
              }}
            >
              {this.scope.locale.Conversations()}
            </ZButton>
          </header>
          <div class="grid gap-4 md:grid-cols-[15rem_minmax(0,1fr)]">
            <aside
              class={[
                'rounded-box border border-base-300 bg-base-100 p-3 md:block',
                this.mobileConversationsOpen ? 'block' : 'hidden',
              ]}
            >
              <nav
                id="ai-chat-conversations"
                aria-label={this.scope.locale.Conversations()}
                class="mt-3 max-h-96 space-y-2 overflow-y-auto"
              >
                {pinnedConversations.length > 0 && (
                  <section>
                    <h3 class="mb-2 px-2 text-xs font-semibold text-base-content/60">
                      {this.scope.locale.PinnedConversations()}
                    </h3>
                    <div class="space-y-2">{renderConversations(pinnedConversations)}</div>
                  </section>
                )}
                {otherConversations.length > 0 && (
                  <section class={pinnedConversations.length > 0 ? 'mt-4' : undefined}>
                    <h3 class="mb-2 px-2 text-xs font-semibold text-base-content/60">
                      {this.scope.locale.Recent()}
                    </h3>
                    <div class="space-y-2">{renderConversations(otherConversations)}</div>
                  </section>
                )}
                {conversations.data?.length === 0 && (
                  <p class="p-2 text-sm text-base-content/60">
                    {this.scope.locale.NoSavedConversations()}
                  </p>
                )}
              </nav>
            </aside>
            <main class="flex min-w-0 flex-col rounded-box border border-base-300 bg-base-100 p-4">
              <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 class="min-w-0 truncate font-semibold">
                  {conversation
                    ? conversation.title || this.scope.locale.NewConversation()
                    : this.scope.locale.StartConversation()}
                </h2>
              </div>
              <div
                class="min-h-64 max-h-[55vh] flex-1 overflow-y-auto"
                aria-label={this.scope.locale.Messages()}
                data-testid="ai-chat-messages"
                onScroll={() => this._handleMessagesScroll()}
                ref={(element: Element | ComponentPublicInstance | null) => {
                  if (!this.ctx.disposed)
                    this.setMessagesElement?.((element as HTMLDivElement | null) ?? undefined);
                }}
              >
                <div
                  class="space-y-4"
                  ref={(element: Element | ComponentPublicInstance | null) => {
                    if (!this.ctx.disposed)
                      this.setMessagesContent?.((element as HTMLDivElement | null) ?? undefined);
                  }}
                >
                  <ZChatMessages
                    model={model}
                    saved={history?.data?.messages}
                    markdownClass={this.cMarkdown}
                  />
                  {model.selectedId === undefined && (
                    <p class="text-base-content/60">{this.scope.locale.CreateConversationHint()}</p>
                  )}
                </div>
              </div>
              <p
                class="mt-3 min-h-5 text-sm text-base-content/60"
                role="status"
                data-testid="ai-chat-status"
              >
                {model.streaming
                  ? this.scope.locale.ReceivingResponse()
                  : model.deciding
                    ? this.scope.locale.ChatProposalSaving()
                    : proposal
                      ? this.scope.locale.ChatAgentWaiting()
                      : model.unsettled || conversation?.activeRunId
                        ? this.scope.locale.WaitingForSavedRequestState()
                        : this.scope.locale.ChatReady()}
              </p>
              {progress.length > 0 && (
                <ul
                  class="mt-2 space-y-1 text-sm text-base-content/70"
                  aria-live="polite"
                  data-testid="ai-chat-agent-progress"
                >
                  {progress.map(item => (
                    <li key={item.id} data-testid="ai-chat-agent-progress-item">
                      {this._toolLabel(item.tool, item.label)}
                      {`: ${agentStatus[item.status]()}`}
                    </li>
                  ))}
                </ul>
              )}
              {proposal && conversation && (
                <section
                  key={proposal.id}
                  class="rounded-box my-3 border border-warning bg-base-200 p-4"
                  aria-labelledby="ai-chat-proposal-title"
                  data-testid="ai-chat-pending-proposal"
                >
                  <h3 id="ai-chat-proposal-title" class="font-semibold">
                    {proposal.image
                      ? this.scope.locale.ChatImageTitle()
                      : this.scope.locale.ChatProposalTitle()}
                  </h3>
                  {proposal.image ? (
                    this._renderImageProposal(proposal, suppressLateError)
                  ) : (
                    <>
                      <p class="mt-1 text-sm">{this.scope.locale.ChatProposalDescription()}</p>
                      <div class="mt-3 text-sm">
                        <span class="font-medium">{this.scope.locale.ChatProposalTool()}: </span>
                        <span class="break-all">
                          {model.proposalDisplayLabel(proposal) ?? proposal.toolName}
                        </span>
                      </div>
                      {this._renderProposalPreview(proposal.preview)}
                    </>
                  )}
                  <footer class="mt-4 border-t border-base-300 pt-3 text-sm">
                    <p class="font-medium">{this.scope.locale.ChatProposalDeadline()}</p>
                    <p class="mt-1 text-base-content/70">
                      {this.scope.locale.ChatProposalDeadlineDescription()}
                    </p>
                    <time class="mt-1 block" datetime={new Date(proposal.expiresAt).toISOString()}>
                      {new Date(proposal.expiresAt).toLocaleString(this.app.meta.locale.current, {
                        timeZone: this.app.meta.locale.tz,
                      })}
                    </time>
                  </footer>
                  <div class="mt-4 flex flex-wrap justify-end gap-2">
                    <ZButton
                      class="btn btn-outline"
                      data-testid="ai-chat-reject"
                      disabled={model.deciding || model.streaming}
                      onPerform={() => model.decideProposal(conversation.id, proposal.id, 'reject')}
                    >
                      {this.scope.locale.ChatProposalReject()}
                    </ZButton>
                    {proposal.image ? (
                      <ZButton
                        class="btn btn-primary"
                        data-testid="ai-chat-confirm-image"
                        disabled={
                          model.deciding ||
                          model.streaming ||
                          model.imagePreparing ||
                          imageUncertain ||
                          !reviewedImage
                        }
                        onPerform={() => model.confirmImage(proposal)}
                      >
                        {this.scope.locale.ChatImageConfirm()}
                      </ZButton>
                    ) : (
                      <ZButton
                        class="btn btn-primary"
                        data-testid="ai-chat-confirm"
                        disabled={model.deciding || model.streaming}
                        onPerform={() =>
                          model.decideProposal(conversation.id, proposal.id, 'confirm')
                        }
                      >
                        {this.scope.locale.ChatProposalConfirm()}
                      </ZButton>
                    )}
                  </div>
                </section>
              )}
              {(model.imageError || model.error || model.mutationError || loadFailed) && (
                <div role="alert" class="alert alert-warning my-3" data-testid="ai-chat-error">
                  <span>
                    {model.error ||
                      model.imageError ||
                      model.mutationError ||
                      this.scope.locale.ConversationHistoryLoadFailed()}
                  </span>
                  {model.hasConfigurationError && (
                    <a
                      class="link"
                      href="https://cabloy.com/ai/ai-providers-and-models.html#configure-a-deployment"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {this.scope.locale.ChatConfigurationGuide()}
                    </a>
                  )}
                </div>
              )}
              <label class="mt-3 flex flex-col gap-2">
                <span class="text-sm font-medium">{this.scope.locale.ChatMessage()}</span>
                <textarea
                  class="textarea textarea-bordered min-h-24 w-full resize-y"
                  data-testid="ai-chat-input"
                  placeholder={this.scope.locale.TypeMessage()}
                  maxlength={32000}
                  disabled={busy}
                  onKeydown={event => this._handleInputKeydown(event)}
                  onPaste={event => this._handleImagePaste(event)}
                  v-model={this.draft}
                />
              </label>
              {composerImage && (
                <div class="mt-3 flex items-center gap-3" data-testid="ai-chat-image-attachment">
                  <img
                    class="size-16 rounded object-contain"
                    src={composerImage.url}
                    alt={this.scope.locale.ChatImageSelected()}
                  />
                  <div class="min-w-0">
                    <div class="truncate" title={composerImage.name}>
                      {composerImage.name}
                    </div>
                    <div class="text-sm">{this.scope.locale.ChatImageNotUploaded()}</div>
                  </div>
                  <ZButton
                    class="btn btn-ghost btn-sm"
                    disabled={busy}
                    onPerform={() => model.clearImage()}
                  >
                    {this.scope.locale.ChatImageRemove()}
                  </ZButton>
                </div>
              )}
              <div class="mt-3 flex flex-wrap justify-end gap-2">
                <ClientOnly>
                  <input
                    ref={element => {
                      this._imageInput = (element as HTMLInputElement | null) ?? undefined;
                    }}
                    type="file"
                    class="hidden"
                    accept={chatImageAccept}
                    data-testid="ai-chat-image-input"
                    disabled={busy}
                    onChange={event => this._handleImageSelection(event)}
                  />
                  <ZButton
                    class="btn btn-outline"
                    disabled={busy}
                    onPerform={() => this._imageInput?.click()}
                  >
                    {composerImage
                      ? this.scope.locale.ChatImageReplace()
                      : this.scope.locale.ChatImageAttach()}
                  </ZButton>
                </ClientOnly>
                {conversation?.activeRunId != null &&
                  !proposal &&
                  !model.streaming &&
                  !model.unsettled &&
                  !model.deciding && (
                    <ZButton
                      class="btn btn-outline"
                      onPerform={() => model.refreshSavedHistory()}
                      onError={suppressLateError}
                    >
                      {this.scope.locale.ChatRefreshSavedState()}
                    </ZButton>
                  )}
                {model.unsettled && !model.streaming && !proposal && (
                  <ZButton class="btn btn-outline" onPerform={() => this.retry()}>
                    {this.scope.locale.RetrySameRequest()}
                  </ZButton>
                )}
                {model.streaming && (
                  <ZButton
                    class="btn btn-outline"
                    data-testid="ai-chat-stop"
                    onPerform={() => model.stop()}
                  >
                    {this.scope.locale.ChatStop()}
                  </ZButton>
                )}
                <ZButton
                  class="btn btn-primary"
                  data-testid="ai-chat-send"
                  ref={(element: Element | ComponentPublicInstance | null) => {
                    this._sendButton = (element as HTMLButtonElement | null) ?? undefined;
                  }}
                  disabled={busy || !this.draft.trim()}
                  onPerform={() => this.send()}
                  onError={suppressLateError}
                >
                  {this.scope.locale.ChatSend()}
                </ZButton>
              </div>
            </main>
          </div>
        </section>
      </ZPage>
    );
  }

  private _renderImageProposal(
    proposal: Parameters<typeof this.$$modelChat.prepareImage>[0],
    suppressLateError: () => boolean,
  ) {
    const model = this.$$modelChat;
    const locale = this.scope.locale;
    const image = proposal.image!;
    const source = model.proposalImage(proposal);
    const reviewed = model.reviewedImage(proposal);
    const uncertain = model.imageConfirmationUncertain(proposal);
    const needsPreview = !!source && !reviewed && !uncertain;
    const disabled = model.streaming || model.deciding || model.imagePreparing;
    const primaryClass = 'btn-primary enabled:text-white';
    return (
      <div
        data-testid="ai-chat-image-proposal"
        onPaste={event => this._handleImagePaste(event, proposal)}
      >
        <p class="mt-1 text-sm">{locale.ChatImageDescription()}</p>
        <dl class="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
          <dt class="font-medium">{locale.ChatImageScene()}</dt>
          <dd class="break-all" data-testid="ai-chat-image-scene">
            {image.policy.imageScene}
          </dd>
          <dt class="font-medium">{locale.ChatImageVisibility()}</dt>
          <dd>{image.policy.public ? locale.ChatImagePublic() : locale.ChatImagePrivate()}</dd>
        </dl>
        {image.create ? (
          <section
            class="mt-3 rounded-box border border-base-300 p-3"
            data-testid="ai-chat-image-create"
          >
            <h4 class="text-sm font-medium">{locale.ChatImageCreateTitle()}</h4>
            <p class="my-1 text-sm">{locale.ChatImageCreateDescription()}</p>
            <dl class="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
              <dt class="font-medium">{locale.ChatProposalTool()}</dt>
              <dd class="break-all">{image.create.tool}</dd>
              <dt class="font-medium">{locale.ChatImageCreateField()}</dt>
              <dd class="break-all">{image.create.field}</dd>
            </dl>
            {proposal.preview.length > 0 && this._renderProposalPreview(proposal.preview)}
          </section>
        ) : (
          proposal.preview.length > 0 && (
            <section
              class="mt-3 rounded-box border border-base-300 p-3"
              data-testid="ai-chat-image-replace"
            >
              <h4 class="text-sm font-medium">{locale.ChatImageReplaceTitle()}</h4>
              <p class="my-1 text-sm">{locale.ChatImageReplaceDescription()}</p>
              {this._renderProposalPreview(proposal.preview)}
            </section>
          )
        )}
        <ClientOnly>
          {source ? (
            <div class="mt-3 flex flex-wrap items-center gap-3">
              <img
                class="size-16 rounded object-contain"
                src={source.url}
                alt={locale.ChatImageSelected()}
              />
              <span class="min-w-0 truncate text-sm" title={source.name}>
                {source.name}
              </span>
            </div>
          ) : (
            <p class="mt-3 text-sm">{locale.ChatImageReselect()}</p>
          )}
          {reviewed && (
            <figure class="mt-3 space-y-2" data-testid="ai-chat-image-review">
              <img
                class="max-h-64 max-w-full rounded-box object-contain"
                src={reviewed.url}
                alt={locale.ChatImagePreview()}
              />
              <figcaption class="text-sm">{`${reviewed.width} × ${reviewed.height} · ${reviewed.mimeType} · ${reviewed.size.toLocaleString(this.app.meta.locale.current)} B`}</figcaption>
            </figure>
          )}
          {needsPreview && (
            <p class="mt-3 text-sm" id="ai-chat-image-preview-hint">
              {locale.ChatImagePreviewHint()}
            </p>
          )}
          <div class="mt-3 flex flex-wrap gap-2">
            <input
              ref={element => {
                this._proposalImageInput = (element as HTMLInputElement | null) ?? undefined;
              }}
              type="file"
              class="hidden"
              accept={chatImageAccept}
              data-testid="ai-chat-proposal-image-input"
              disabled={disabled || uncertain}
              onChange={event => this._handleImageSelection(event, proposal)}
            />
            {source && (
              <ZButton
                class={['btn btn-sm', needsPreview ? primaryClass : 'btn-outline']}
                data-testid="ai-chat-prepare-image"
                aria-describedby={needsPreview ? 'ai-chat-image-preview-hint' : undefined}
                disabled={disabled || uncertain}
                onPerform={() => model.prepareImage(proposal)}
              >
                {locale.ChatImagePreviewAction()}
              </ZButton>
            )}
            <ZButton
              class={['btn btn-sm', source || uncertain ? 'btn-outline' : primaryClass]}
              disabled={disabled || uncertain}
              onPerform={() => this._proposalImageInput?.click()}
            >
              {source ? locale.ChatImageReplace() : locale.ChatImageChoose()}
            </ZButton>
          </div>
        </ClientOnly>
        {uncertain && (
          <div class="mt-3">
            <p role="alert" class="text-sm">
              {locale.ChatImageConfirmUncertain()}
            </p>
            <ZButton
              class="btn btn-outline btn-sm mt-2"
              onPerform={() => model.refresh()}
              onError={suppressLateError}
            >
              {locale.ChatRefreshSavedState()}
            </ZButton>
          </div>
        )}
      </div>
    );
  }

  private _renderProposalPreview(preview: { field: string; value: string }[]) {
    return (
      <dl class="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
        {preview.map(({ field, value }) => (
          <>
            <dt class="font-medium break-all" key={`${field}:label`}>
              {field}
            </dt>
            <dd class="whitespace-pre-wrap wrap-anywhere" key={`${field}:value`}>
              {value}
            </dd>
          </>
        ))}
      </dl>
    );
  }

  private _toolLabel(tool: string, label?: string) {
    const locale = this.scope.locale;
    switch (tool) {
      case 'cabloy_tool_contract':
        return locale.ChatAgentContract();
      case 'cabloy_load_skill':
        return locale.ChatAgentSkill();
      case 'cabloy_prepare_image':
        return locale.ChatImagePrepare();
      case 'cabloy_resource_page_links':
        return locale.ChatAgentResourcePageLinks();
      default:
        return label ?? tool;
    }
  }
}
