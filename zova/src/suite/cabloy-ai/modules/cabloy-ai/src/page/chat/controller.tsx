import { markRaw, nextTick } from 'vue';
import { BeanControllerPageBase, Use } from 'zova';
import { Controller } from 'zova-module-a-bean';

import { ModelChat } from '../../model/chat.ts';

@Controller()
export class ControllerPageChat extends BeanControllerPageBase {
  @Use()
  $$modelChat: ModelChat;

  draft = '';
  mobileConversationsOpen = false;
  protected _sendButton?: HTMLButtonElement;
  protected _imageInput?: HTMLInputElement;
  protected _proposalImageInput?: HTMLInputElement;
  protected _messagesElement?: HTMLDivElement;
  protected _messagesContent?: HTMLDivElement;
  protected _messagesObserver?: ResizeObserver;
  protected _messagesMounted = false;
  protected _messagesDisposed = false;
  protected _followMessagesBottom = true;
  protected _programmaticScrollTop?: number;
  private _conversationModal?: AbortController;

  protected get _chatActive() {
    return !this.ctx.disposed && this.$pageHost?.active !== false && this.$$modelChat.canUseChat;
  }

  protected async __init__() {
    this.$controllerMounted(() => {
      this.$ssr.handleDirectOrOnHydrated(() => {
        if (this.ctx.disposed || this._messagesDisposed) return;
        this._messagesMounted = true;
        this._observeMessages();
      });
    });
    if (process.env.CLIENT) {
      this.$watch(
        () => this._chatActive,
        active => {
          if (!active) {
            this._disconnectMessages();
            this._cancelConversationModal();
            this.$$modelChat.cancelImagePreparation();
          } else {
            void nextTick(() => this._observeMessages());
          }
        },
        { flush: 'sync' },
      );
      this.$watch(
        () => this.$$modelChat.accountGeneration,
        () => {
          this._cancelConversationModal();
          this._resetComposer();
        },
        { flush: 'sync' },
      );
    }
    await this.$$modelChat.prepare();
    this.$watch(
      () => this.$$modelChat.selectedId,
      () => this._resetComposer(),
    );
  }

  private _resetComposer() {
    this.draft = '';
    this.mobileConversationsOpen = false;
    this._resetMessagesFollow();
  }

  async selectConversation(id: NonNullable<ModelChat['selectedId']>) {
    this.mobileConversationsOpen = false;
    await this.$$modelChat.select(id);
  }

  async send() {
    const draft = this.draft;
    const text = draft.trim();
    if (!text) return;
    const model = this.$$modelChat;
    const account = model.accountGeneration;
    const needsConversation = model.selectedId === undefined;
    const task = model.send(text);
    if (!task) return;
    this._resetMessagesFollow();
    if (!needsConversation) this.draft = '';
    const rejected = await task;
    if (
      rejected &&
      !this.ctx.disposed &&
      model.accountGeneration === account &&
      model.selectedId === rejected.conversationId &&
      !this.draft
    ) {
      this.draft = draft;
    }
  }

  protected _handleImageSelection(
    event: Event,
    proposal?: Parameters<ModelChat['selectImage']>[1],
  ) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (this._chatActive) this.$$modelChat.selectImage(files, proposal);
  }

  protected _handleImagePaste(
    event: ClipboardEvent,
    proposal?: Parameters<ModelChat['selectImage']>[1],
  ) {
    const files = Array.from(event.clipboardData?.files ?? []).filter(file =>
      file.type.startsWith('image/'),
    );
    if (!files.length) return;
    event.preventDefault();
    this.$$modelChat.selectImage(files, proposal);
  }

  protected _handleInputKeydown(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229)
      return;
    event.preventDefault();
    if (event.repeat) return;
    this._sendButton?.click();
  }

  async retry() {
    this._resetMessagesFollow();
    await this.$$modelChat.retry();
  }

  protected async _rename(item: { id: number | string; title: string }) {
    await this._askConversation(
      signal =>
        this.$appModal.prompt(
          {
            title: this.scope.locale.RenameConversationTitle(),
            text: this.scope.locale.RenameConversationPrompt(),
            defaultValue: item.title || this.scope.locale.NewConversation(),
          },
          undefined,
          signal,
        ),
      async title => {
        if (title?.trim()) await this.$$modelChat.rename(item.id, title.trim());
      },
    );
  }

  protected async _delete(item: { id: number | string }) {
    await this._askConversation(
      signal =>
        this.$appModal.confirm(
          {
            title: this.scope.locale.DeleteConversation(),
            text: this.scope.locale.DeleteConversationConfirm(),
          },
          undefined,
          signal,
        ),
      async confirmed => {
        if (confirmed) await this.$$modelChat.remove(item.id);
      },
    );
  }

  private async _askConversation<T>(
    open: (signal: AbortSignal) => Promise<T>,
    perform: (result: T) => Promise<void>,
  ) {
    if (!this._chatActive) return;
    this._cancelConversationModal();
    const controller = markRaw(new AbortController());
    this._conversationModal = controller;
    try {
      const result = await open(controller.signal);
      if (this._chatActive && !controller.signal.aborted) await perform(result);
    } finally {
      if (this._conversationModal === controller) this._conversationModal = undefined;
    }
  }

  private _cancelConversationModal() {
    this._conversationModal?.abort();
    this._conversationModal = undefined;
  }

  setMessagesElement(element?: HTMLDivElement) {
    if (element === this._messagesElement) return;
    this._disconnectMessages();
    this._messagesElement = element;
    this._observeMessages();
  }

  setMessagesContent(element?: HTMLDivElement) {
    if (element === this._messagesContent) return;
    this._disconnectMessages();
    this._messagesContent = element;
    this._observeMessages();
  }

  protected _observeMessages() {
    const element = this._messagesElement;
    const content = this._messagesContent;
    if (
      !this._messagesMounted ||
      this._messagesDisposed ||
      !this._chatActive ||
      !element ||
      !content
    ) {
      return;
    }
    this._disconnectMessages();
    const observer = markRaw(
      new ResizeObserver(() => {
        if (observer === this._messagesObserver) this._scrollMessagesToBottom(element);
      }),
    );
    observer.observe(element);
    observer.observe(content);
    this._messagesObserver = observer;
    this._scrollMessagesToBottom(element);
  }

  protected _disconnectMessages() {
    this._messagesObserver?.disconnect();
    this._messagesObserver = undefined;
    this._programmaticScrollTop = undefined;
  }

  protected _handleMessagesScroll() {
    const element = this._messagesElement;
    if (!this._messagesObserver || !element || !this._chatActive) return;
    if (
      this._programmaticScrollTop !== undefined &&
      element.scrollTop === this._programmaticScrollTop
    ) {
      this._programmaticScrollTop = undefined;
      return;
    }
    this._programmaticScrollTop = undefined;
    this._followMessagesBottom =
      element.scrollHeight - element.clientHeight - element.scrollTop <= 64;
  }

  protected _scrollMessagesToBottom(element = this._messagesElement) {
    if (!element || !this._followMessagesBottom || !this._chatActive || !element.isConnected)
      return;
    element.scrollTop = Math.max(0, element.scrollHeight - element.clientHeight);
    this._programmaticScrollTop = element.scrollTop;
  }

  protected _resetMessagesFollow() {
    this._followMessagesBottom = true;
    this._programmaticScrollTop = undefined;
    void nextTick(() => {
      if (this._messagesDisposed || this.ctx.disposed) return;
      this._scrollMessagesToBottom();
    });
  }

  protected __dispose__() {
    this._messagesDisposed = true;
    this._cancelConversationModal();
    this._sendButton = undefined;
    this._imageInput = undefined;
    this._proposalImageInput = undefined;
    this._messagesMounted = false;
    this._disconnectMessages();
    this._messagesElement = undefined;
    this._messagesContent = undefined;
  }
}
