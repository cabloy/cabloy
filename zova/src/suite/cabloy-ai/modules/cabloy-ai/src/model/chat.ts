import type { ServiceComposer } from 'zova-module-a-fetch';
import type { IDecoratorModelOptions } from 'zova-module-a-model';
import type { ModelResource } from 'zova-module-rest-resource';

import { computed, markRaw } from 'vue';
import { $QueryEnsureLoaded, BeanModelBase, Model } from 'zova-module-a-model';
import { loadImage, prepareImageFile, resolveImageProcessing } from 'zova-module-basic-image';

import type {
  ApiApiCabloyAiChatdecisionRequestBody,
  ApiApiCabloyAiChatsealImageRequestBody,
} from '../api/cabloyAiChat.ts';
import type {
  ApiSchemaCabloyAiDtoChatHistory,
  ApiSchemaCabloyAiDtoChatMessage,
  ApiSchemaCabloyAiDtoChatRun,
} from '../api/openapi/schemas.ts';
import type {
  ChatAgentProgress,
  ChatConfigurationError,
  ChatSendCommand,
  ChatStreamMessage,
} from '../lib/aiStreamAdapter.ts';

import {
  ChatSendRejectedError,
  createAiStreamAdapter,
  isChatConfigurationError,
} from '../lib/aiStreamAdapter.ts';

export interface IModelOptionsChat extends IDecoratorModelOptions {}

type ConversationId = number | string;
type ChatProposal = NonNullable<ApiSchemaCabloyAiDtoChatHistory['pendingProposal']>;
type ImageReview = ApiApiCabloyAiChatsealImageRequestBody['review'];

interface LocalImage {
  draftId: string;
  file: File;
  url: string;
}

interface ReviewedImage {
  file: File;
  url: string;
  policyKey: string;
  review: ImageReview & { token: string };
}

export const chatImageAccept = 'image/jpeg,image/png,image/webp';
const imageTypes: readonly string[] = chatImageAccept.split(',');
const imageExtensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const historyFastIntervalMs = 1500;
const historyFastWindowMs = 6000;
const historySlowIntervalMs = 15_000;
const historyPollingWindowMs = 60_000;

export type ChatMessageView = Pick<ApiSchemaCabloyAiDtoChatMessage, 'role' | 'text'> & {
  key: string;
  createdAt?: ApiSchemaCabloyAiDtoChatMessage['createdAt'];
  pending?: boolean;
};

type LocalChatSendCommand = ChatSendCommand & { sentAt: Date };

type ChatHistoryData = ApiSchemaCabloyAiDtoChatHistory & {
  __locale: string;
};

@Model<IModelOptionsChat>()
export class ModelChat extends BeanModelBase {
  selectedId?: ConversationId;
  creating = false;
  streaming = false;
  unsettled = false;
  mutating = false;
  mutationError?: string;
  agentProgress: ReadonlyArray<ChatAgentProgress> = [];
  deciding = false;
  imagePreparing = false;
  private _imageSource?: LocalImage;
  private _submittedImageDraftId?: string;
  private _imageReview?: ReviewedImage;
  private _closeImageCrop?: () => void;
  private _imageSealing = false;
  private _imageGeneration = 0;
  private _ambiguousImageProposals = new Set<string>();
  private _imageError?:
    | 'ChatImageInvalid'
    | 'ChatImageUnsupportedBrowser'
    | 'ChatImagePrepareFailed'
    | 'ChatImageReviewChanged'
    | 'ChatImageSealUnconfirmed';

  private _streamMessage?: ChatStreamMessage;
  private _error?:
    | 'ResponseInterrupted'
    | 'DecisionStateUnconfirmed'
    | 'ContinuationIncomplete'
    | 'ContinuationOutputLimit'
    | 'ResponseOutputLimit'
    | 'SavedStateUnconfirmed'
    | 'RequestFailed'
    | 'RequestAborted'
    | 'RequestInterrupted'
    | 'RequestPending'
    | ChatConfigurationError;

  private _command?: LocalChatSendCommand;
  private _abort?: AbortController;
  private _task?: Promise<ChatSendCommand | undefined>;
  private _adapter?: ReturnType<typeof createAiStreamAdapter>;
  private _composer?: ServiceComposer;
  private _revision = 0;
  private _accountGeneration = 0;
  private _disposed = false;
  private _titleRefreshTimers = markRaw(new Map<string, ReturnType<typeof setTimeout>>());
  private _historyMutationSeen = new Map<string, Set<string>>();
  private _historyMutationHydrated = new Set<string>();
  private _historyMutationQueues = new Map<string, Promise<void>>();
  private _pendingLocaleRefresh?: string;
  private _localeRefreshFailed?: string;

  get canUseChat() {
    const passport = this.$passport;
    return (
      passport.isAuthenticated &&
      passport.aiChatAccess &&
      passport.isPassportSiteAdmitted(passport.passport)
    );
  }

  private get _available() {
    return !this._disposed && this.canUseChat;
  }

  get accountGeneration() {
    return this._accountGeneration;
  }

  get error(): string | undefined {
    return this._error ? this.scope.locale[this._error]() : undefined;
  }

  get hasConfigurationError() {
    return this._error !== undefined && isChatConfigurationError(this._error);
  }

  get imageError() {
    return this._imageError ? this.scope.locale[this._imageError]() : undefined;
  }

  get composerImage() {
    const source = this._imageSource;
    if (source && source.draftId !== this._submittedImageDraftId) {
      return { name: source.file.name, url: source.url };
    }
  }

  proposalImage(proposal: ChatProposal) {
    const image = proposal.image;
    const source = this._imageSource;
    if (image && source?.draftId === image.draftId) {
      return { name: source.file.name, url: source.url };
    }
  }

  reviewedImage(proposal: ChatProposal) {
    const local = this._reviewedImage(proposal.image);
    if (!local) return;
    const { mimeType, size, width, height } = local.review;
    return { url: local.url, mimeType, size, width, height };
  }

  imageConfirmationUncertain(proposal: ChatProposal) {
    return this._ambiguousImageProposals.has(String(proposal.id));
  }

  private _reviewedImage(image: ChatProposal['image']) {
    const local = this._imageReview;
    if (
      local &&
      image?.review?.token === local.review.token &&
      image.policyKey === local.policyKey
    ) {
      return local;
    }
  }

  protected async __init__() {
    this.$watch(
      [
        () => this.$passport.passport?.instanceId,
        () => this.$passport.passport?.auth?.id,
        () => this.$passport.user?.id,
        () => this.sys.env.SITE_ID,
        () => this.canUseChat,
      ],
      () => this._changeAccount(),
      { flush: 'sync' },
    );
    if (process.env.CLIENT) {
      this.$watch(
        [() => this.selectedId, () => this.history()?.data],
        ([conversationId, data]) => {
          if (conversationId !== undefined && data) {
            void this._observeHistoryMutations(conversationId, data);
          }
        },
        { flush: 'post', immediate: true },
      );
      this.$watch(
        [
          () => this.accountGeneration,
          () => this.selectedId,
          () => this.history()?.data?.conversation.activeRunId,
        ],
        ([account, id, runId], [previousAccount, previousId, previousRunId]) => {
          if (
            account !== previousAccount ||
            id === undefined ||
            id !== previousId ||
            runId !== null ||
            previousRunId == null
          ) {
            return;
          }
          const list = this.conversations();
          if (
            list?.data?.some(
              item =>
                String(item.id) === String(id) &&
                String(item.activeRunId) === String(previousRunId),
            )
          ) {
            void list.refetch({ cancelRefetch: false }).catch(() => {});
          }
        },
      );
      this.$watch(
        () => this.history()?.data?.pendingProposal,
        (proposal, previous) => {
          if (this._imageReview && !this._reviewedImage(proposal?.image)) {
            this._clearImageReview();
          }
          const source = this._imageSource;
          if (!source) return;
          if (proposal && source.draftId !== proposal.image?.draftId) {
            this.clearImage();
          } else if (
            !proposal &&
            source.draftId === this._submittedImageDraftId &&
            (previous?.image?.draftId === source.draftId ||
              (!this.creating && this._command?.imageDraftId !== source.draftId))
          ) {
            // A dismissed or consumed proposal must not return its file to the composer.
            this.clearImage();
          }
        },
      );
    }
    this.$watch(
      [
        () => this.app.meta.locale.current,
        () => this.selectedId,
        () => this.history()?.data?.__locale,
        () => this.history()?.fetchStatus,
      ],
      () => this._refreshPendingProposalLocale(),
      { flush: 'post' },
    );
  }

  private _accountKey() {
    return [
      this.sys.env.SITE_ID,
      this.$passport.passport?.instanceId,
      this.$passport.passport?.auth?.id,
      this.$passport.user?.id,
    ] as const;
  }

  private _canLoad(account: ReturnType<ModelChat['_accountKey']>) {
    return (
      this._available && this._accountKey().every((value, position) => value === account[position])
    );
  }

  protected __dispose__() {
    this._disposed = true;
    ++this._revision;
    this._abort?.abort();
    this.clearImage();
    this._clearTitleRefreshes();
    this._historyMutationSeen.clear();
    this._historyMutationHydrated.clear();
    this._historyMutationQueues.clear();
  }

  conversations() {
    if (!this._available) return;
    const account = this._accountKey();
    const [ssrSiteId] = account;
    return this.$useStateData({
      queryKey: ['list', ...account],
      queryFn: ({ signal }) => this.scope.api.cabloyAiChat.list({ ssrSiteId }, { signal }),
      enabled: () => this._canLoad(account),
      retry: false,
      meta: { persister: false },
    });
  }

  private _historyKey(conversationId: ConversationId) {
    return ['history', ...this._accountKey(), String(conversationId)];
  }

  private _historyRefetchInterval(conversationId: ConversationId) {
    let observation: { account: number; runId: string; startedAt: number; exhausted: boolean };
    const interval = ({
      state: { data, fetchStatus },
    }: {
      state: { data: ChatHistoryData | undefined; fetchStatus: string };
    }): number | false => {
      const runId = data?.conversation.activeRunId;
      if (runId == null) return false;
      const now = performance.now();
      const account = this.accountGeneration;
      if (observation?.account !== account || observation.runId !== String(runId)) {
        observation = { account, runId: String(runId), startedAt: now, exhausted: false };
      }
      if (data?.pendingProposal) {
        return Math.max(historyFastIntervalMs, data.pendingProposal.expiresAt - Date.now());
      }
      const elapsed = now - observation.startedAt;
      const remaining = historyPollingWindowMs - elapsed;
      if (remaining <= 0) {
        if (!observation.exhausted) {
          observation.exhausted = true;
          this.$logger.debug('ai.chat.history polling paused');
        }
        return false;
      }
      if (fetchStatus !== 'idle') return false;
      return elapsed < historyFastWindowMs
        ? Math.min(historyFastIntervalMs, historyFastWindowMs - elapsed)
        : Math.min(historySlowIntervalMs, remaining);
    };
    // QueryObserver does not re-evaluate callback conditions at each timer tick.
    return computed(() =>
      process.env.CLIENT &&
      this.selectedId === conversationId &&
      !this.streaming &&
      this.$pageHost?.active !== false
        ? interval
        : (false as const),
    );
  }

  history(conversationId = this.selectedId) {
    if (!this._available || conversationId === undefined) return;
    const account = this._accountKey();
    const [ssrSiteId] = account;
    return this.$useStateData<ChatHistoryData>({
      queryKey: this._historyKey(conversationId),
      queryFn: async ({ signal }) => {
        const locale = this.app.meta.locale.current;
        const localeHeader = this.sys.env.APP_LOCALE_HEADER_KEY;
        const data = await this.scope.api.cabloyAiChat.history(
          { ssrSiteId, conversationId },
          {
            signal,
            headers: localeHeader ? { [localeHeader]: locale } : undefined,
          },
        );
        return { ...data, __locale: locale };
      },
      enabled: () => this._canLoad(account),
      refetchOnWindowFocus: true,
      refetchInterval: this._historyRefetchInterval(conversationId),
      retry: false,
      meta: { persister: false },
    });
  }

  proposalDisplayLabel(proposal: NonNullable<ApiSchemaCabloyAiDtoChatHistory['pendingProposal']>) {
    const data = this.history()?.data;
    return data?.__locale === this.app.meta.locale.current ? proposal.displayLabel : undefined;
  }

  private _observeHistoryMutations(conversationId: ConversationId, data: ChatHistoryData) {
    const key = String(conversationId);
    const account = this.accountGeneration;
    const previous = this._historyMutationQueues.get(key) ?? Promise.resolve();
    const current = previous.then(() => this._consumeHistoryMutations(key, data, account));
    const tracked = current.finally(() => {
      if (this._historyMutationQueues.get(key) === tracked) {
        this._historyMutationQueues.delete(key);
      }
    });
    this._historyMutationQueues.set(key, tracked);
    return tracked;
  }

  private async _consumeHistoryMutations(key: string, data: ChatHistoryData, account: number) {
    if (!this._isCurrentAccount(account)) return;
    const seen = this._historyMutationSeen.get(key) ?? new Set<string>();
    this._historyMutationSeen.set(key, seen);
    const messages = data.messages;
    if (!this._historyMutationHydrated.has(key)) {
      for (const message of messages) seen.add(String(message.id));
      this._historyMutationHydrated.add(key);
      return;
    }
    for (const message of messages) {
      if (!this._isCurrentAccount(account)) return;
      const mutation = message.resourceMutation;
      const messageKey = String(message.id);
      if (!mutation || seen.has(messageKey)) continue;
      try {
        const modelResource = (await this.bean._getBeanSelector(
          'rest-resource.model.resource',
          true,
          mutation.resource,
        )) as ModelResource;
        if (!this._isCurrentAccount(account)) return;
        await modelResource.invalidateResourceMutation(
          mutation.operation,
          mutation.ids ?? undefined,
        );
        if (!this._isCurrentAccount(account)) return;
        seen.add(messageKey);
        this.$logger.debug('ai.chat.resource mutation invalidated');
      } catch {
        if (!this._isCurrentAccount(account)) return;
        this.$logger.debug('ai.chat.resource mutation invalidation failed');
      }
    }
  }

  private _refreshPendingProposalLocale() {
    const history = this.history();
    const locale = this.app.meta.locale.current;
    if (!history || history.data?.__locale === locale) {
      this._pendingLocaleRefresh = undefined;
      this._localeRefreshFailed = undefined;
      return;
    }
    if (this._pendingLocaleRefresh !== locale) this._pendingLocaleRefresh = undefined;
    if (
      history.fetchStatus !== 'idle' ||
      this._pendingLocaleRefresh === locale ||
      this._localeRefreshFailed === locale
    ) {
      return;
    }
    this._pendingLocaleRefresh = locale;
    const revision = this._revision;
    void history
      .refetch({ cancelRefetch: false })
      .then(() => {
        if (this._current(revision) && this.history()?.data?.__locale === locale) {
          this._localeRefreshFailed = undefined;
        }
      })
      .catch(() => {
        if (this._current(revision)) this._localeRefreshFailed = locale;
      });
  }

  get pendingUserSentAt() {
    return this._command?.sentAt;
  }

  messages(saved: ApiSchemaCabloyAiDtoChatMessage[] = []): ChatMessageView[] {
    const messages: ChatMessageView[] = saved.map(({ runId, role, text, createdAt }) => ({
      key: `${runId}:${role}`,
      role,
      text,
      createdAt,
    }));
    const command = this._command;
    if (!command) return messages;
    // Saved history replaces the live turn without moving or remounting its bubbles.
    const runId = this._streamMessage?.metadata?.runId ?? this.status(command)?.data?.id;
    if (runId !== undefined && saved.some(message => String(message.runId) === String(runId))) {
      return messages;
    }
    const turnKey = runId ?? command.requestKey;
    messages.push({
      key: `${turnKey}:user`,
      role: 'user',
      text: command.text,
      createdAt: command.sentAt,
      pending: true,
    });
    const text = this._streamMessage?.parts
      .filter(part => part.type === 'text')
      .map(part => part.text)
      .join('');
    if (text)
      messages.push({ key: `${turnKey}:assistant`, role: 'assistant', text, pending: true });
    return messages;
  }

  status(command = this._command) {
    if (!this._available || !command) return;
    const { ssrSiteId, conversationId, requestKey } = command;
    return this.$useStateData({
      queryKey: ['status', ...this._accountKey(), String(conversationId), requestKey],
      queryFn: ({ signal }) =>
        this.scope.api.cabloyAiChat.status({ ssrSiteId, conversationId, requestKey }, { signal }),
      enabled: false,
      retry: false,
      meta: { persister: false, disableSuspenseOnInit: true, ssr: { dehydrate: false } },
    });
  }

  async prepare() {
    const revision = this._revision;
    await $QueryEnsureLoaded(() => this.conversations());
    if (!this._current(revision)) return;
    this.selectedId = this.conversations()?.data?.[0]?.id;
    await $QueryEnsureLoaded(() => this.history());
  }

  async create(preserveImage = false) {
    if (!this._available || this.creating || this.deciding) return;
    const account = this.accountGeneration;
    this.creating = true;
    if (!preserveImage) this.clearImage();
    const selection = this.select(undefined);
    const revision = this._revision;
    try {
      await selection;
      if (!this._current(revision)) return;
      const conversation = await this.scope.api.cabloyAiChat.create({
        ssrSiteId: this.sys.env.SITE_ID,
      });
      if (!this._current(revision)) return;
      this.selectedId = conversation.id;
      await this.conversations()?.refetch({ throwOnError: true });
      if (!this._current(revision)) return;
      await $QueryEnsureLoaded(() => this.history());
      if (!this._current(revision)) return;
      this.$logger.debug('ai.chat.conversation created');
      return conversation.id;
    } catch (error) {
      if (this._isCurrentAccount(account)) throw error;
    } finally {
      if (this._isCurrentAccount(account)) this.creating = false;
    }
  }

  async rename(conversationId: ConversationId, title: string) {
    return this._mutateConversation(conversationId, 'renamed', () =>
      this.scope.api.cabloyAiChat.rename({
        ssrSiteId: this.sys.env.SITE_ID,
        conversationId,
        title,
      }),
    );
  }

  async setPinned(conversationId: ConversationId, pinned: boolean) {
    return this._mutateConversation(conversationId, pinned ? 'pinned' : 'unpinned', () =>
      this.scope.api.cabloyAiChat.pin({ ssrSiteId: this.sys.env.SITE_ID, conversationId, pinned }),
    );
  }

  async remove(conversationId: ConversationId) {
    return this._mutateConversation(conversationId, 'removed', () =>
      this.scope.api.cabloyAiChat.remove({ ssrSiteId: this.sys.env.SITE_ID, conversationId }),
    );
  }

  private async _mutateConversation(
    conversationId: ConversationId,
    action: 'renamed' | 'pinned' | 'unpinned' | 'removed',
    perform: () => Promise<unknown>,
  ) {
    if (!this._available || this.mutating) return;
    const account = this.accountGeneration;
    this.mutating = true;
    this.mutationError = undefined;
    try {
      await perform();
      if (!this._isCurrentAccount(account)) return;
      const list = this.conversations();
      await list?.refetch({ throwOnError: true });
      if (!this._isCurrentAccount(account)) return;
      if (conversationId === this.selectedId) {
        if (action === 'removed') await this.select(list?.data?.[0]?.id);
        else await this.history(conversationId)?.refetch({ throwOnError: true });
      }
      if (this._isCurrentAccount(account)) this.$logger.debug(`ai.chat.conversation ${action}`);
    } catch (error) {
      if (!this._isCurrentAccount(account)) return;
      this.mutationError = error instanceof Error ? error.message : String(error);
      throw error;
    } finally {
      if (this._isCurrentAccount(account)) this.mutating = false;
    }
  }

  async select(conversationId: ConversationId | undefined) {
    if (!this._available || conversationId === this.selectedId || this.deciding) return;
    const account = this.accountGeneration;
    ++this._revision;
    this._abort?.abort();
    this.streaming = false;
    this.unsettled = false;
    this._command = undefined;
    this._streamMessage = undefined;
    this.agentProgress = [];
    this._error = undefined;
    this.mutationError = undefined;
    this.clearImage();
    this.selectedId = conversationId;
    const history = this.history();
    try {
      if (history?.data) await history.refetch({ throwOnError: true });
      else await $QueryEnsureLoaded(() => history);
    } catch (error) {
      if (this._isCurrentAccount(account)) throw error;
    }
  }

  selectImage(files: File[], proposal?: ChatProposal) {
    if (
      !process.env.CLIENT ||
      !this._available ||
      this._disposed ||
      !files.length ||
      this.creating ||
      this.streaming ||
      this.unsettled ||
      this.deciding ||
      this.imagePreparing
    ) {
      return;
    }
    const pending = this.history()?.data?.pendingProposal;
    const context = proposal && pending?.id === proposal.id ? pending.image : undefined;
    if (proposal ? !context || this.imageConfirmationUncertain(proposal) : !!pending) return;
    this.clearImage();
    const [file] = files;
    if (files.length !== 1 || !file || !file.size || !imageTypes.includes(file.type)) {
      this._imageError = 'ChatImageInvalid';
      return;
    }
    // UUIDs and review digests use browser crypto. No weak fallback on insecure origins.
    if (!globalThis.crypto?.subtle || !globalThis.crypto.randomUUID) {
      this._imageError = 'ChatImageUnsupportedBrowser';
      return;
    }
    const draftId = context?.draftId ?? globalThis.crypto.randomUUID();
    this._imageSource = { draftId, file, url: URL.createObjectURL(file) };
    if (context) this._submittedImageDraftId = draftId;
  }

  cancelImagePreparation() {
    // Once dispatched, a seal can still reconcile while the page is hidden.
    if (this.imagePreparing && !this._imageSealing) this._invalidateImagePreparation();
  }

  private _invalidateImagePreparation() {
    ++this._imageGeneration;
    this._closeImageCrop?.();
    this._closeImageCrop = undefined;
    this._imageSealing = false;
    this.imagePreparing = false;
  }

  clearImage() {
    if (!process.env.CLIENT) return;
    this._invalidateImagePreparation();
    if (this._imageSource) URL.revokeObjectURL(this._imageSource.url);
    this._imageSource = undefined;
    this._submittedImageDraftId = undefined;
    this._imageError = undefined;
    this._clearImageReview();
  }

  private _clearImageReview() {
    if (this._imageReview) URL.revokeObjectURL(this._imageReview.url);
    this._imageReview = undefined;
  }

  async prepareImage(proposal: ChatProposal) {
    const conversationId = this.selectedId;
    const source = this._imageSource;
    const image = proposal.image;
    const history = this.history();
    if (
      !process.env.CLIENT ||
      conversationId === undefined ||
      !history ||
      !image ||
      source?.draftId !== image.draftId ||
      !this._available ||
      this.deciding ||
      this.streaming ||
      this.imagePreparing ||
      this.imageConfirmationUncertain(proposal)
    ) {
      return;
    }
    const generation = ++this._imageGeneration;
    const current = () => this._available && generation === this._imageGeneration;
    const currentProposal = () => {
      const pending = history.data?.pendingProposal;
      return (
        pending?.id === proposal.id &&
        pending.image?.policyKey === image.policyKey &&
        pending.expiresAt > Date.now()
      );
    };
    if (!currentProposal()) return;
    this._clearImageReview();
    this._imageError = undefined;
    this.imagePreparing = true;
    try {
      const { policy } = image;
      const original = await loadImage(source.url);
      if (!current() || !currentProposal()) return;
      if (original.naturalWidth * original.naturalHeight > policy.maxPixels) {
        this._imageError = 'ChatImagePrepareFailed';
        return;
      }
      const locale = this.scope.locale;
      const processing = resolveImageProcessing(
        policy.processing,
        {},
        {
          title: locale.ChatImageCropTitle(),
          adjust: locale.ChatImageCropAdjust(),
          cancel: locale.ChatImageCropCancel(),
          apply: locale.ChatImageCropApply(),
        },
      );
      // Always encode a static copy so orientation metadata, animation and the original
      // filename never change what the user sees versus what the server validates.
      const encoded = await prepareImageFile(source.file, {
        appModal: {
          dialog: (options, config) => {
            const dialog = this.$appModal.dialog(options, config);
            this._closeImageCrop = () => dialog.close();
            return dialog;
          },
        },
        crop: processing.crop,
        resize: processing.resize ?? {},
      });
      if (!current() || !currentProposal() || !encoded) return;
      const mimeType = policy.mimeTypes.find(type => type === encoded.type);
      if (!mimeType || !encoded.size || encoded.size > policy.maxSize) {
        this._imageError = 'ChatImagePrepareFailed';
        return;
      }
      const file = new File([encoded], `chat-image.${imageExtensions[mimeType]}`, {
        type: mimeType,
      });
      const url = URL.createObjectURL(file);
      try {
        const { naturalWidth: width, naturalHeight: height } = await loadImage(url);
        if (!width || !height || width * height > policy.maxPixels)
          throw new Error('invalid image dimensions');
        const hash = await globalThis.crypto.subtle.digest('SHA-256', await file.arrayBuffer());
        const digest = Array.from(new Uint8Array(hash), byte =>
          byte.toString(16).padStart(2, '0'),
        ).join('');
        if (!current() || !currentProposal()) return;
        const review: ImageReview = { digest, size: file.size, mimeType, width, height };
        this._imageSealing = true;
        const sealed = await this.scope.api.cabloyAiChat.sealImage({
          ssrSiteId: this.sys.env.SITE_ID,
          conversationId,
          proposalId: proposal.id,
          policyKey: image.policyKey,
          review,
        });
        if (!current() || !currentProposal()) return;
        const saved = sealed?.image?.review;
        if (
          !saved?.token ||
          sealed.id !== proposal.id ||
          sealed.image?.draftId !== image.draftId ||
          sealed.image.policyKey !== image.policyKey ||
          saved.digest !== digest ||
          saved.size !== review.size ||
          saved.mimeType !== mimeType ||
          saved.width !== width ||
          saved.height !== height
        ) {
          throw new Error('image review changed');
        }
        this._imageReview = { file, url, policyKey: image.policyKey, review: saved };
        // Keep the localized query's proposal data and update only the image seal.
        this.$setQueryData<ChatHistoryData>(this._historyKey(conversationId), data =>
          data?.pendingProposal?.id === proposal.id
            ? { ...data, pendingProposal: { ...data.pendingProposal, image: sealed.image } }
            : data,
        );
        this.$logger.debug('ai.chat.image sealed');
      } finally {
        if (this._imageReview?.url !== url) URL.revokeObjectURL(url);
      }
    } catch {
      if (!current()) return;
      this._imageError = this._imageSealing ? 'ChatImageSealUnconfirmed' : 'ChatImagePrepareFailed';
      if (this._imageSealing) {
        const result = await history.refetch({ cancelRefetch: false }).catch(() => undefined);
        const refreshed = result?.data?.pendingProposal;
        if (
          current() &&
          refreshed?.id === proposal.id &&
          refreshed.image?.policyKey !== image.policyKey
        ) {
          this._imageError = 'ChatImageReviewChanged';
        }
      }
    } finally {
      if (current()) {
        this._closeImageCrop = undefined;
        this._imageSealing = false;
        this.imagePreparing = false;
      }
    }
  }

  async confirmImage(proposal: ChatProposal) {
    const conversationId = this.selectedId;
    const pending = this.history()?.data?.pendingProposal;
    const reviewed = this._reviewedImage(pending?.image);
    if (
      !process.env.CLIENT ||
      conversationId === undefined ||
      pending?.id !== proposal.id ||
      !reviewed ||
      pending.expiresAt <= Date.now() ||
      !this._available ||
      this.streaming ||
      this.deciding ||
      this.imagePreparing ||
      this.imageConfirmationUncertain(proposal)
    ) {
      return;
    }
    this._clearImageReview();
    this._imageError = undefined;
    // Consume this exact File/token pair before dispatch; a transport failure cannot replay it.
    return this._applyProposalDecision(
      conversationId,
      () =>
        this.scope.api.cabloyAiChat.confirmImage({
          ssrSiteId: this.sys.env.SITE_ID,
          conversationId,
          proposalId: proposal.id,
          reviewToken: reviewed.review.token,
          image: reviewed.file,
        }),
      error => {
        const response = error as { code?: unknown; response?: { status?: number } } | undefined;
        const code = Number(response?.response?.status ?? response?.code);
        if (code === 409 || code === 422) {
          this._imageError = 'ChatImageReviewChanged';
        } else {
          this._ambiguousImageProposals.add(String(proposal.id));
        }
      },
    );
  }

  async decideProposal(
    conversationId: ConversationId,
    proposalId: ApiApiCabloyAiChatdecisionRequestBody['proposalId'],
    decision: ApiApiCabloyAiChatdecisionRequestBody['decision'],
  ) {
    if (!this._available || this.deciding || this.streaming || this.selectedId !== conversationId) {
      return;
    }
    const history = this.history(conversationId);
    const proposal = history?.data?.pendingProposal;
    if (!proposal || proposal.id !== proposalId || (proposal.image && decision === 'confirm'))
      return;
    if (proposal.image) this.clearImage();
    return this._applyProposalDecision(conversationId, () =>
      this.scope.api.cabloyAiChat.decision({
        ssrSiteId: this.sys.env.SITE_ID,
        conversationId,
        proposalId,
        decision,
      }),
    );
  }

  private async _applyProposalDecision(
    conversationId: ConversationId,
    perform: () => Promise<ApiSchemaCabloyAiDtoChatRun>,
    onError?: (error: unknown) => void,
  ) {
    const history = this.history(conversationId)!;
    const revision = this._revision;
    this.deciding = true;
    this._error = undefined;
    try {
      try {
        let run: ApiSchemaCabloyAiDtoChatRun;
        try {
          run = await perform();
        } catch (error) {
          if (this._current(revision)) onError?.(error);
          throw error;
        }
        if (this._current(revision)) {
          if (run.status === 'interrupted' && run.errorCode === 'chat_output_limit') {
            this._error = 'ContinuationOutputLimit';
          } else if (run.status === 'failed' || run.status === 'interrupted') {
            this._error = 'ContinuationIncomplete';
          }
          this.$logger.debug('ai.chat.proposal decision returned');
        }
      } finally {
        // Check durable history even on a transport error. Never retry the decision automatically.
        if (this._current(revision)) {
          await history.refetch({ throwOnError: true });
          if (this._current(revision)) {
            this.agentProgress = [];
            await this.conversations()?.refetch({ throwOnError: true });
          }
        }
      }
    } catch {
      if (this._current(revision) && !this._imageError) this._error = 'DecisionStateUnconfirmed';
    } finally {
      if (this._current(revision)) this.deciding = false;
    }
  }

  send(text: string): Promise<ChatSendCommand | undefined> | undefined {
    text = text.trim();
    if (
      !this._available ||
      !text ||
      this.creating ||
      this.streaming ||
      this.unsettled ||
      this.deciding ||
      this.history()?.data?.conversation.activeRunId != null
    ) {
      return;
    }
    const imageDraftId = this._imageSource?.draftId;
    this._submittedImageDraftId = imageDraftId;
    const draft: Omit<LocalChatSendCommand, 'conversationId'> = {
      ssrSiteId: this.sys.env.SITE_ID,
      requestKey: globalThis.crypto.randomUUID(),
      text,
      imageDraftId,
      sentAt: new Date(),
    };
    if (this.selectedId === undefined) return this._createAndSend(draft);
    return this._start({ ...draft, conversationId: this.selectedId });
  }

  private async _createAndSend(draft: Omit<LocalChatSendCommand, 'conversationId'>) {
    const creation = this.create(true);
    const revision = this._revision;
    let conversationId: ConversationId | undefined;
    try {
      conversationId = await creation;
    } finally {
      if (conversationId === undefined && this._current(revision)) {
        this._submittedImageDraftId = undefined;
      }
    }
    if (!this._current(revision) || conversationId === undefined) return;
    return this._start({ ...draft, conversationId });
  }

  /** A network-ambiguous attempt keeps the same durable request key on retry. */
  retry() {
    if (
      !this._available ||
      !this._command ||
      this.streaming ||
      this.deciding ||
      this.history()?.data?.pendingProposal
    ) {
      return;
    }
    return this._start(this._command);
  }

  private _start(command: LocalChatSendCommand) {
    const revision = ++this._revision;
    // A rejection of a retry alone cannot settle an earlier ambiguous attempt.
    const retrying = this._command?.requestKey === command.requestKey;
    this._command = command;
    this._error = undefined;
    this._streamMessage = undefined;
    this.agentProgress = [];
    this.streaming = true;
    this.unsettled = true;
    this._abort = markRaw(new AbortController());
    this._task = this._send(command, this._abort, revision, retrying);
    return this._task;
  }

  private async _send(
    command: ChatSendCommand,
    abort: AbortController,
    revision: number,
    retrying: boolean,
  ): Promise<ChatSendCommand | undefined> {
    this.$logger.debug('ai.chat.stream started');
    let frame: number | undefined;
    let latestMessage: ChatStreamMessage | undefined;
    let completed = false;
    let rejection: ChatConfigurationError | undefined;
    const publish = () => {
      frame = undefined;
      const message = latestMessage;
      latestMessage = undefined;
      if (!message || !this._current(revision) || abort.signal.aborted) return;
      this._streamMessage = message;
      this.agentProgress = message.parts.flatMap(part =>
        part.type === 'data-agent-progress' && part.id ? [{ ...part.data, id: part.id }] : [],
      );
    };
    try {
      this._adapter ??= markRaw(createAiStreamAdapter(() => this._prepareStreamRequest()));
      if (!this._current(revision)) return;
      for await (const message of this._adapter.send(command, abort.signal)) {
        if (!this._current(revision)) return;
        // Drain every chunk, but render only the latest snapshot per frame. Text and
        // tool progress use the same snapshot so a reset cannot lag behind progress.
        latestMessage = message;
        frame ??= requestAnimationFrame(publish);
      }
      if (frame !== undefined) cancelAnimationFrame(frame);
      // Flush at EOF even when the tab is not painting.
      publish();
      completed = this._streamMessage?.metadata?.status === 'completed';
    } catch (error) {
      if (
        this._current(revision) &&
        !abort.signal.aborted &&
        error instanceof ChatSendRejectedError
      ) {
        rejection = error.reason;
        this.$logger.debug(`ai.chat.stream.rejected reason=${rejection}`);
      } else if (this._current(revision) && !abort.signal.aborted) {
        // Never retain SDK/provider messages or response bodies.
        const names = [
          'TypeError',
          'ReferenceError',
          'DataCloneError',
          'AI_TypeValidationError',
          'AI_JSONParseError',
          'AI_UIMessageStreamError',
          'AI_APICallError',
        ];
        const name = error instanceof Error && names.includes(error.name) ? error.name : 'unknown';
        this.$logger.debug(`ai.chat.stream.failed ${name}`);
        this._error = 'ResponseInterrupted';
      }
    } finally {
      if (frame !== undefined) cancelAnimationFrame(frame);
      if (this._current(revision)) {
        this.streaming = false;
        if (rejection && !retrying) {
          this._streamMessage = undefined;
          this._submittedImageDraftId = undefined;
          this._command = undefined;
          this.unsettled = false;
          this._error = rejection;
          this._abort = undefined;
        } else {
          // Bridge to authoritative history only after a successful, unaborted finish.
          if (!completed || abort.signal.aborted) this._streamMessage = undefined;
          const answer = this._streamMessage;
          // A completed proposal can be replayed as metadata, but never as a live answer.
          const answeredRunId = answer?.parts.some(part => part.type === 'text' && part.text.trim())
            ? answer.metadata?.runId
            : undefined;
          try {
            await this.refresh(revision, answeredRunId);
          } catch {
            if (this._current(revision)) {
              this._streamMessage = undefined;
              this._error = 'SavedStateUnconfirmed';
            }
          }
          if (this._current(revision)) {
            this._abort = undefined;
            this.$logger.debug('ai.chat.stream reconciled');
          }
        }
      }
    }
    if (this._current(revision) && rejection && !retrying) return command;
  }

  async stop() {
    this._abort?.abort();
    await this._task;
  }

  async refreshSavedHistory() {
    await this.history()?.refetch({ cancelRefetch: false, throwOnError: true });
  }

  async refresh(revision = this._revision, answeredRunId?: string) {
    if (!this._current(revision)) return;
    const command = this._command;
    const query = this.status(command);
    let terminalRun: ApiSchemaCabloyAiDtoChatRun | undefined;
    if (query && command?.conversationId === this.selectedId) {
      // Transport close and durable server finalization may settle a moment apart.
      for (let attempt = 0; attempt < 12; attempt++) {
        const result = await query.refetch({ throwOnError: true });
        if (!this._current(revision)) return;
        if (
          result.data &&
          result.data.status !== 'running' &&
          result.data.status !== 'confirming'
        ) {
          terminalRun = result.data;
          break;
        }
        if (attempt < 11) await new Promise(resolve => setTimeout(resolve, 150));
      }
    }
    const history = this.history();
    await history?.refetch({ throwOnError: true });
    if (!this._current(revision)) return;
    if (terminalRun) {
      const draftId = command?.imageDraftId;
      const saved = history?.data;
      const proposal = saved?.pendingProposal;
      if (
        draftId &&
        this._imageSource?.draftId === draftId &&
        this._submittedImageDraftId === draftId &&
        proposal?.image?.draftId !== draftId
      ) {
        if (
          terminalRun.status === 'completed' &&
          terminalRun.errorCode == null &&
          answeredRunId === String(terminalRun.id) &&
          saved &&
          saved.conversation.activeRunId == null &&
          !proposal
        ) {
          this._submittedImageDraftId = undefined;
          this.$logger.debug('ai.chat.image retained in composer');
        } else {
          this.clearImage();
        }
      }
      this.unsettled = false;
      this._command = undefined;
      this._streamMessage = undefined;
      if (terminalRun.status !== 'completed' && terminalRun.status !== 'awaiting_confirmation') {
        this.agentProgress = this.agentProgress.map(item =>
          item.status === 'running' || item.status === 'waiting'
            ? { ...item, status: 'failed' }
            : item,
        );
      }
      switch (terminalRun.status) {
        case 'awaiting_confirmation':
        case 'completed':
          this._error = undefined;
          break;
        case 'failed':
          this._error = 'RequestFailed';
          break;
        case 'aborted':
          this._error = 'RequestAborted';
          break;
        default:
          this._error =
            terminalRun.status === 'interrupted' && terminalRun.errorCode === 'chat_output_limit'
              ? 'ResponseOutputLimit'
              : 'RequestInterrupted';
      }
    } else if (command && !this.streaming) {
      this._streamMessage = undefined;
      this._error = 'RequestPending';
    }
    const firstAnswer = history?.data?.messages.find(message => message.role === 'assistant');
    if (
      command &&
      terminalRun?.status === 'completed' &&
      history?.data?.conversation.title === '' &&
      String(firstAnswer?.runId) === String(terminalRun.id)
    ) {
      this._refreshTitle(command.conversationId);
    }
    await this.conversations()?.refetch({ throwOnError: true });
  }

  private _refreshTitle(conversationId: ConversationId) {
    const id = String(conversationId);
    if (this._titleRefreshTimers.has(id)) return;
    const account = this._accountKey();
    const startedAt = Date.now();
    const offsets = [750, 2500, 12_000]; // Allow the default 10s title request to finish and save.
    const schedule = (index: number) => {
      const timer = setTimeout(
        () => {
          if (this._titleRefreshTimers.get(id) !== timer) return;
          this._titleRefreshTimers.delete(id);
          if (!this._canLoad(account)) return;
          const list = this.conversations();
          const item = list?.data?.find(item => String(item.id) === id);
          const history =
            this.selectedId === conversationId ? this.history(conversationId) : undefined;
          const listPending = item?.title === '';
          const historyPending = history?.data?.conversation.title === '';
          if (!listPending && !historyPending) return;
          // Avoid competing with authoritative refetches, including during rename or removal.
          if (!this.mutating && globalThis.navigator.onLine) {
            if (listPending && list?.fetchStatus === 'idle')
              void list.refetch({ cancelRefetch: false }).catch(() => {});
            if (historyPending && history.fetchStatus === 'idle')
              void history.refetch({ cancelRefetch: false }).catch(() => {});
          }
          if (index + 1 < offsets.length) schedule(index + 1);
        },
        Math.max(0, startedAt + offsets[index]! - Date.now()),
      );
      this._titleRefreshTimers.set(id, timer);
    };
    schedule(0);
  }

  private _clearTitleRefreshes() {
    for (const timer of this._titleRefreshTimers.values()) clearTimeout(timer);
    this._titleRefreshTimers.clear();
  }

  private async _prepareStreamRequest() {
    // Reuse the framework JWT adapter, refresh/expiry rules, and locale/timezone
    // request onions, without routing a native streaming response through Axios.
    this._composer ??= await this.bean._newBean('a-fetch.service.composer', true, this.$fetch, [
      { name: 'a-interceptor:headers' },
      { name: 'a-interceptor:jwt' },
    ]);
    const baseURL = this.sys.util.getOpenApiBaseURL('OPENAPI_BASE_URL_CABLOY_AI');
    return this._composer.executeRequest({
      ...this.sys.util.apiActionConfigPrepare(baseURL, { authToken: true }, true),
      url: this.sys.util.getApiPath('/cabloy/ai/chat/send'),
      method: 'POST',
      headers: {},
    });
  }

  private _current(revision: number) {
    return this._available && revision === this._revision;
  }

  private _isCurrentAccount(account: number) {
    return this._available && account === this._accountGeneration;
  }

  private _changeAccount() {
    ++this._revision;
    ++this._accountGeneration;
    this._clearTitleRefreshes();
    this.clearImage();
    this._ambiguousImageProposals.clear();
    this._historyMutationSeen.clear();
    this._historyMutationHydrated.clear();
    this._historyMutationQueues.clear();
    this.agentProgress = [];
    this._abort?.abort();
    this._abort = undefined;
    this._task = undefined;
    this.selectedId = undefined;
    this.creating = false;
    this.streaming = false;
    this.unsettled = false;
    this.deciding = false;
    this.mutating = false;
    this._pendingLocaleRefresh = undefined;
    this._localeRefreshFailed = undefined;
    this._streamMessage = undefined;
    this._error = undefined;
    this.mutationError = undefined;
    this._command = undefined;
    // These private queries intentionally have no browser persister. The normal
    // DB-persister identity reset therefore needs its memory-only counterpart.
    void this.$queryClient.resetQueries(this.$normalizeFilters()).catch(() => {});
  }
}
