import type { UIMessageChunk } from 'ai';
import type { TableIdentity as TypeTableIdentity } from 'table-identity';
import type { IImageSceneRecord } from 'vona-module-a-image';
import type { IControllerToolEntry, IDecoratorSsrSiteOptions } from 'vona-module-a-ssr';

import { isDeepStrictEqual } from 'node:util';
import { TableIdentity } from 'table-identity';
import { assertTestAppIdentity, BeanBase, runWithZodQueryCoercion } from 'vona';
import { Service } from 'vona-module-a-bean';
import { withReviewedImageUploadPolicy } from 'vona-module-a-image';
import { roleSiteIdAll } from 'vona-module-a-openapiutils';
import { createControllerToolCatalog, resourcePageLinksToolName } from 'vona-module-a-ssr';

import type { EntityProposal } from '../entity/proposal.tsx';
import type {
  TypeChatImageBinding,
  TypeChatImageIdentity,
  TypeChatImageReceipt,
  TypeChatImageReplaceBinding,
  TypeChatImageState,
} from '../lib/chatImage.ts';
import type { TypeChatResourceMutation } from '../lib/chatMutation.ts';
import type { IChatProposalCandidate, TypeChatToolPayload } from '../lib/chatProposal.ts';
import type { IAiLimits } from '../types/aiScene.ts';

import { createAgentTools, normalizeControllerToolDisplayLabel } from '../lib/agentTools.ts';
import {
  argsWithChatImage,
  chatImageDetailIdentity,
  chatImageReceiptSchema,
  imagePolicyToolName,
  isChatImageAction,
  isChatImageReplaceView,
  matchesChatImageBinding,
  matchesChatImageReplaceBinding,
  prepareImageToolName,
  resolveChatImagePolicy,
  reviewedImageFilename,
  stageImageReplacementToolName,
  uploadImageToolName,
} from '../lib/chatImage.ts';
import { projectChatImageUpdateBody } from '../lib/chatImageProjection.ts';
import { deriveChatResourceMutation } from '../lib/chatMutation.ts';
import { chatToolPayloadSchema } from '../lib/chatProposal.ts';
import { loadSkillToolName } from '../lib/chatToolNames.ts';

export type TypeChatImageBindingProof = {
  imageScene: string;
  receipt: TypeChatImageReceipt;
} & (
  | { kind: 'create'; binding: TypeChatImageBinding }
  | { kind: 'replace'; binding: TypeChatImageReplaceBinding }
);

type TypeAgentToolsActivator = (
  emit: (chunk: UIMessageChunk) => void,
) => ReturnType<typeof createAgentTools>;

@Service()
export class ServiceAgent extends BeanBase {
  private get testFixture() {
    const { env, isTest } = this.app.meta;
    const fixture = isTest && this.scope.config.agentFixture;
    if (
      fixture &&
      this.ctx.instanceName === fixture.instanceName &&
      assertTestAppIdentity(env.META_MODE, env.VONA_TEST_RUN_ID, this.app.name)
    ) {
      return fixture;
    }
  }

  modelMode(siteId: string, isScriptedTestModel: boolean) {
    const fixture = this.testFixture;
    if (!fixture) return 'ordinary';
    if (siteId !== fixture.siteId) return 'text';
    // The scripted Site can contain synthetic fixture prompts even on a brand-new turn.
    if (!isScriptedTestModel) this.app.throw(503, this.scope.locale.ChatCouldNotStart());
    return 'fixture';
  }

  async canDisclose(siteId: string, userId: TypeTableIdentity): Promise<boolean> {
    return !!(await this.currentRoles(siteId, userId));
  }

  private async currentRoles(siteId: string, userId: TypeTableIdentity) {
    const { appReady, appClose } = this.app.meta;
    const passport = this.bean.passport;
    const instanceName = this.ctx.instanceName;
    if (
      !appReady ||
      appClose ||
      !passport.isAuthenticated ||
      !passport.isActivated ||
      !passport.isAccountActive ||
      this.ctx.state.passportAuthTokenClient === 'mcpAccess' ||
      !TableIdentity.isEqual(passport.currentUser?.id, userId) ||
      passport.currentAuth?.id == null ||
      typeof instanceName !== 'string' ||
      !this.ctx.instance ||
      !this.$scope.ssr.service.ssr
        .getSitesEnabled(instanceName)
        .some(site => (site.beanOptions.options as IDecoratorSsrSiteOptions).siteId === siteId)
    ) {
      return;
    }

    const models = this.$scope.homeUser.model;
    const uncached = { disableCacheEntity: true, disableCacheQuery: true };
    const user = await models.user.get({ id: userId }, uncached);
    if (!user || !user.activated || user.accountStatus === 'disabled') return;
    const memberships = await models.roleUser.builderSelect().where({ userId }).select('roleId');
    if (!memberships.length) return;
    const roles = await models.role.select(
      { where: { id: memberships.map(item => item.roleId) } },
      uncached,
    );
    if (
      roles.some(role => role.aiChatAccess === true) &&
      roles.some(role => role.siteIds?.includes(siteId) || role.siteIds?.includes(roleSiteIdAll))
    ) {
      return roles;
    }
  }

  async withActor<T>(siteId: string, userId: TypeTableIdentity, operation: () => Promise<T>) {
    const state = this.ctx.state;
    const passport = state.passport;
    const roles = await this.currentRoles(siteId, userId);
    if (!roles || !passport || state.passport !== passport)
      throw new Error('CHAT_AGENT_DISCLOSURE_DENIED');
    // Native guards (including the systemAdmin shortcut) and child dispatch share this state.
    // Replace only the role snapshot, and only for the serialized catalog operation.
    state.passport = { ...passport, roles };
    try {
      return await operation();
    } finally {
      state.passport = passport;
    }
  }

  catalog(siteId: string) {
    const fixture = this.testFixture;
    return createControllerToolCatalog(this.app, {
      ssrSiteId: siteId,
      usage: 'agentFunction',
      reservedNames: [
        loadSkillToolName,
        resourcePageLinksToolName,
        prepareImageToolName,
        stageImageReplacementToolName,
      ],
      ...(fixture && { includeTool: identity => !!fixture.toolPolicy(identity) }),
    });
  }

  async prepareTools(options: {
    siteId: string;
    userId: TypeTableIdentity;
    toolNames?: readonly string[];
    skillPaths?: readonly string[];
    limits: IAiLimits;
    deadlineAt: number;
    signal: AbortSignal;
    confirmedSource?: Pick<EntityProposal, 'authId' | 'toolName' | 'controller' | 'action'>;
    allowQueryRepair?: boolean;
    imageDraftId?: string;
    imageBinding?: TypeChatImageBindingProof;
  }): Promise<TypeAgentToolsActivator | undefined> {
    const {
      siteId,
      userId,
      toolNames,
      skillPaths,
      limits,
      deadlineAt,
      signal,
      confirmedSource,
      imageDraftId,
      imageBinding,
    } = options;
    if (toolNames?.length === 0) return;
    const fixture = this.testFixture;
    if (fixture && fixture.siteId !== siteId) {
      if (toolNames) throw new Error('CHAT_TOOL_UNAVAILABLE');
      return;
    }
    const selection = toolNames && [...toolNames];
    const selectedSkillPaths = skillPaths && [...skillPaths];
    const skillRoot = this.app.util.getAssetPathPhysical('cabloy-ai', 'skills');
    const catalog = await this.catalog(siteId);
    // Open the catalog before taking SSE ownership; resolve visibility when the run starts.
    return (emit: (chunk: UIMessageChunk) => void) =>
      createAgentTools({
        catalog,
        toolNames: selection,
        limits,
        deadlineAt,
        signal,
        emit,
        withActor: operation => this.withActor(siteId, userId, operation),
        allowsTool: entry => this.allowsTool(entry),
        prepareProposal: (entry, args) => this.prepareProposal(entry, args),
        validateImageCreate: (entry, binding) => this.validateImageCreate(entry, binding),
        projectImageReplacement: (entry, view, target, detail, imageId) =>
          this.projectImageReplacement(entry, view, target, detail, imageId),
        debug: message => this.$logger.debug(message),
        skillRoot,
        skillPaths: selectedSkillPaths,
        confirmedSource,
        allowQueryRepair: options.allowQueryRepair,
        imageDraftId,
        imageBinding,
        sameAuth:
          confirmedSource &&
          (() => TableIdentity.isEqual(this.bean.passport.currentAuth?.id, confirmedSource.authId)),
      });
  }

  allowsTool(entry: IControllerToolEntry): boolean {
    const fixture = this.testFixture;
    return !fixture || fixture.toolPolicy(entry.identity)?.readOnly === entry.readOnly;
  }

  async prepareProposal(
    entry: IControllerToolEntry,
    rawArgs: unknown,
  ): Promise<IChatProposalCandidate | undefined> {
    if (entry.readOnly || !this.allowsTool(entry)) return;
    const parsed = runWithZodQueryCoercion(false, () => chatToolPayloadSchema.safeParse(rawArgs));
    if (!parsed.success) return;
    const policy = this.testFixture?.toolPolicy(entry.identity);
    if (
      policy?.readOnly === false &&
      !runWithZodQueryCoercion(false, () => policy.accepts(parsed.data))
    ) {
      return;
    }
    await entry.validate(parsed.data);
    return { ...entry.identity, toolName: entry.declaration.name, args: parsed.data };
  }

  async validateImageCreate(entry: IControllerToolEntry, binding: TypeChatImageBinding) {
    const body = binding.grouped ? binding.args.body : binding.args;
    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      Object.hasOwn(body, binding.field)
    ) {
      return false;
    }
    // Check the shape including required fields without persisting or sending a dummy identity.
    // Fixture restrictions also apply to the actual acknowledged invocation at proposal time.
    const sample = this.imageIdIsNumeric() ? 1 : '1';
    try {
      await entry.validate(argsWithChatImage(binding, sample));
      return true;
    } catch {
      return false;
    }
  }

  async projectImageReplacement(
    entry: IControllerToolEntry,
    view: IControllerToolEntry,
    target: Pick<TypeChatImageReplaceBinding, 'id' | 'field'>,
    detail: Record<string, unknown>,
    imageId?: TypeChatImageIdentity,
  ): Promise<
    { args: TypeChatToolPayload; previousImageId: TypeChatImageIdentity | null } | undefined
  > {
    const { id, field } = target;
    const previousImageId = chatImageDetailIdentity(view, detail, id, field);
    if (previousImageId === undefined) return;
    const body = projectChatImageUpdateBody(entry, view, detail, field);
    if (!body) return;
    const sample = this.imageIdIsNumeric() ? 1 : '1';
    const args = { params: { id }, body: { ...body, [field]: imageId ?? sample } };
    try {
      await entry.validate(args);
    } catch {
      return;
    }
    return { args, previousImageId };
  }

  private async readImageReplacement(
    catalog: Awaited<ReturnType<ServiceAgent['catalog']>>,
    binding: TypeChatImageReplaceBinding,
    imageScene: string,
    imageId?: TypeChatImageIdentity,
    beforeDispatch?: () => void,
  ) {
    const entry = await catalog.visibleTool(binding.tool, item => this.allowsTool(item));
    const view = entry && (await catalog.visibleTool(binding.view, item => this.allowsTool(item)));
    if (
      !entry ||
      !view ||
      !matchesChatImageReplaceBinding(entry, binding, imageScene) ||
      !isChatImageReplaceView(entry, view)
    ) {
      this.$logger.debug('ai.chat.image.replacement_tools_unavailable');
      throw new Error('CHAT_IMAGE_REPLACE_UNAVAILABLE');
    }
    const result = await view.call({ id: binding.id }, { beforeDispatch });
    if (!result.ok) {
      this.$logger.debug('ai.chat.image.replacement_detail_unavailable');
      throw new Error('CHAT_IMAGE_REPLACE_UNAVAILABLE');
    }
    const projected = await this.projectImageReplacement(
      entry,
      view,
      binding,
      result.data,
      imageId,
    );
    if (!projected || projected.previousImageId !== binding.previousImageId) {
      this.$logger.debug(
        projected
          ? 'ai.chat.image.replacement_previous_image_changed'
          : 'ai.chat.image.replacement_projection_unavailable',
      );
      throw new Error('CHAT_IMAGE_REPLACE_UNAVAILABLE');
    }
    return { entry, view, args: projected.args };
  }

  private imageIdIsNumeric() {
    return this.app.util.getModuleConfigRaw('a-orm')?.table?.identityType === 'number';
  }

  async proposalDisplayLabel(
    siteId: string,
    userId: TypeTableIdentity,
    proposal: Pick<EntityProposal, 'toolName' | 'controller' | 'action'>,
  ): Promise<string | undefined> {
    return await this.withActor(siteId, userId, async () => {
      const catalog = await this.catalog(siteId);
      const entry = await catalog.visibleTool(
        proposal.toolName,
        item =>
          !item.readOnly &&
          item.identity.controller === proposal.controller &&
          item.identity.action === proposal.action &&
          this.allowsTool(item),
      );
      return normalizeControllerToolDisplayLabel(entry?.displayLabel);
    });
  }

  async refreshImagePolicy(
    siteId: string,
    userId: TypeTableIdentity,
    proposal: IChatProposalCandidate,
  ) {
    return await this.withActor(siteId, userId, () => this.resolveImageProposal(siteId, proposal));
  }

  private async resolveImageProposal(siteId: string, proposal: IChatProposalCandidate) {
    const image = proposal.image;
    if (!image) throw new Error('CHAT_IMAGE_UNAVAILABLE');
    const catalog = await this.catalog(siteId);
    const visible = (name: string) => catalog.visibleTool(name, entry => this.allowsTool(entry));
    const upload = await visible(uploadImageToolName);
    const policyTool = await visible(imagePolicyToolName);
    if (
      !upload ||
      !policyTool ||
      !isChatImageAction(upload, uploadImageToolName) ||
      !isChatImageAction(policyTool, imagePolicyToolName) ||
      proposal.toolName !== uploadImageToolName ||
      proposal.controller !== upload.identity.controller ||
      proposal.action !== upload.identity.action
    ) {
      throw new Error('CHAT_IMAGE_UNAVAILABLE');
    }
    const imageScene = image.policy.imageScene;
    if (image.create) {
      const target = await visible(image.create.tool);
      if (!target || !matchesChatImageBinding(target, image.create, imageScene)) {
        throw new Error('CHAT_IMAGE_CREATE_UNAVAILABLE');
      }
    }
    if (image.replace) await this.readImageReplacement(catalog, image.replace, imageScene);
    const policy = resolveChatImagePolicy(
      await this.bean.imageUploadPolicy.resolveSceneUploadPolicy({
        imageScene: imageScene as keyof IImageSceneRecord,
      }),
      imageScene,
    );
    if (!policy) throw new Error('CHAT_IMAGE_POLICY_UNAVAILABLE');
    return { upload, ...policy };
  }

  async bindProposal(
    siteId: string,
    userId: TypeTableIdentity,
    proposal: IChatProposalCandidate,
    imageBinding?: TypeChatImageBindingProof,
  ) {
    await this.withActor(siteId, userId, () =>
      this.resolveProposal(siteId, proposal, imageBinding),
    );
  }

  private async resolveProposal(
    siteId: string,
    proposal: IChatProposalCandidate,
    imageBinding?: TypeChatImageBindingProof,
    beforeDispatch?: () => void,
  ) {
    const fixture = this.testFixture;
    if (fixture && fixture.siteId !== siteId) throw new Error('CHAT_TOOL_UNAVAILABLE');
    const catalog = await this.catalog(siteId);
    const entry = await catalog.visibleTool(proposal.toolName, item => this.allowsTool(item));
    if (
      !entry ||
      isChatImageAction(entry, uploadImageToolName) ||
      entry.identity.controller !== proposal.controller ||
      entry.identity.action !== proposal.action ||
      (imageBinding?.kind === 'create' &&
        (!matchesChatImageBinding(entry, imageBinding.binding, imageBinding.imageScene) ||
          !isDeepStrictEqual(
            proposal.args,
            argsWithChatImage(imageBinding.binding, imageBinding.receipt.result.id),
          ))) ||
      !(await this.prepareProposal(entry, proposal.args))
    ) {
      throw new Error('CHAT_TOOL_UNAVAILABLE');
    }
    if (imageBinding?.kind === 'replace') {
      const { binding, imageScene, receipt } = imageBinding;
      if (!matchesChatImageReplaceBinding(entry, binding, imageScene))
        throw new Error('CHAT_IMAGE_REPLACE_UNAVAILABLE');
      const current = await this.readImageReplacement(
        catalog,
        binding,
        imageScene,
        receipt.result.id,
        beforeDispatch,
      );
      if (!isDeepStrictEqual(proposal.args, current.args)) {
        this.$logger.debug('ai.chat.image.replacement_review_changed');
        throw new Error('CHAT_IMAGE_REPLACE_UNAVAILABLE');
      }
      return { entry, view: current.view };
    }
    return { entry, view: undefined };
  }

  async dispatchProposal(
    siteId: string,
    userId: TypeTableIdentity,
    proposal: IChatProposalCandidate,
    deadlineAt: number,
    imageBytes?: Buffer,
    imageBinding?: TypeChatImageBindingProof,
  ): Promise<{
    data: TypeChatToolPayload;
    resourceMutation?: TypeChatResourceMutation;
  }> {
    const beforeDispatch = () => {
      if (Date.now() >= deadlineAt) throw new Error('CHAT_PROPOSAL_EXPIRED');
    };
    const dispatched = await this.withActor(siteId, userId, async () => {
      if (proposal.image) {
        return {
          data: await this.dispatchImage(siteId, proposal, proposal.image, imageBytes, deadlineAt),
        };
      }
      const { entry, view } = await this.resolveProposal(
        siteId,
        proposal,
        imageBinding,
        beforeDispatch,
      );
      const result = await entry.call(proposal.args, { beforeDispatch });
      if (!result.ok) throw new Error('CHAT_PROPOSAL_UNACKNOWLEDGED');
      const data = runWithZodQueryCoercion(false, () => chatToolPayloadSchema.parse(result.data));
      return {
        data,
        view,
        ...(entry.resourceMutationOperation && {
          resourceMutation: deriveChatResourceMutation(entry, proposal.args, data),
        }),
      };
    });
    const { data } = dispatched;
    const view = 'view' in dispatched ? dispatched.view : undefined;
    const resourceMutation =
      'resourceMutation' in dispatched ? dispatched.resourceMutation : undefined;
    if (imageBinding?.kind !== 'replace' || !view)
      return { data, ...(resourceMutation && { resourceMutation }) };

    // Native acknowledgment is durable even if the fresh, authorized read-back fails.
    const { binding, receipt } = imageBinding;
    let verified = false;
    try {
      verified = await this.withActor(siteId, userId, async () => {
        const result = await view.call({ id: binding.id }, { beforeDispatch });
        return (
          result.ok &&
          chatImageDetailIdentity(view, result.data, binding.id, binding.field) ===
            receipt.result.id
        );
      });
    } catch {
      // No retry or compensation: the write has already been acknowledged.
    }
    this.$logger.debug(
      verified ? 'ai.chat.image.replacement_verified' : 'ai.chat.image.replacement_unverified',
    );
    return {
      data: { ...data, imageReplacement: { verified } },
      ...(resourceMutation && { resourceMutation }),
    };
  }

  private async dispatchImage(
    siteId: string,
    proposal: IChatProposalCandidate,
    image: TypeChatImageState,
    bytes: Buffer | undefined,
    deadlineAt: number,
  ): Promise<TypeChatImageReceipt> {
    const { upload, policy, policyKey } = await this.resolveImageProposal(siteId, proposal);
    const review = image.review;
    const filename = review && reviewedImageFilename(policy, review);
    if (!bytes || !review || !filename || policyKey !== image.policyKey) {
      throw new Error('CHAT_IMAGE_REVIEW_UNAVAILABLE');
    }
    const args = {
      imageScene: policy.imageScene,
      filename,
      mimeType: review.mimeType,
      base64: bytes.toString('base64'),
    };
    const fixture = this.testFixture?.toolPolicy(upload.identity);
    if (fixture?.readOnly === false && !fixture.accepts(args)) {
      throw new Error('CHAT_IMAGE_UNAVAILABLE');
    }
    const result = await withReviewedImageUploadPolicy(
      nativePolicy => {
        const native = resolveChatImagePolicy(nativePolicy, policy.imageScene);
        if (Date.now() >= deadlineAt || native?.policyKey !== policyKey) {
          throw new Error('CHAT_IMAGE_REVIEW_UNAVAILABLE');
        }
      },
      () =>
        upload.call(args, {
          beforeDispatch: () => {
            if (Date.now() >= deadlineAt) throw new Error('CHAT_PROPOSAL_EXPIRED');
          },
        }),
    );
    if (!result.ok) throw new Error('CHAT_PROPOSAL_UNACKNOWLEDGED');
    const receipt = runWithZodQueryCoercion(false, () =>
      chatImageReceiptSchema.parse({ result: { id: result.data.id } }),
    );
    const imageIdIsNumeric = this.imageIdIsNumeric();
    if (
      (imageIdIsNumeric && typeof receipt.result.id !== 'number') ||
      (!imageIdIsNumeric && typeof receipt.result.id !== 'string') ||
      result.data.public !== policy.public
    ) {
      throw new Error('CHAT_PROPOSAL_UNACKNOWLEDGED');
    }
    return receipt;
  }
}
