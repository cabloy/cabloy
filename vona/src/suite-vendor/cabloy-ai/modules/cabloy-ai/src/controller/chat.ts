import type { TableIdentity } from 'table-identity';
import type { IUploadFile } from 'vona-module-a-upload';
import type { IUser } from 'vona-module-a-user';
import type { IDecoratorControllerOptions } from 'vona-module-a-web';

import { BeanBase } from 'vona';
import { Aspect } from 'vona-module-a-aspect';
import { Core } from 'vona-module-a-core';
import { imageUploadBase64MaxSize } from 'vona-module-a-image';
import { Api, v } from 'vona-module-a-openapiutils';
import { SymbolUploadValue } from 'vona-module-a-upload';
import { Arg, Controller, Web } from 'vona-module-a-web';
import { z } from 'zod';

import { DtoChatConversation } from '../dto/chatConversation.tsx';
import { DtoChatCreate } from '../dto/chatCreate.tsx';
import { DtoChatDecision } from '../dto/chatDecision.tsx';
import { DtoChatHistory } from '../dto/chatHistory.tsx';
import { DtoChatHistoryRequest } from '../dto/chatHistoryRequest.tsx';
import { DtoChatList } from '../dto/chatList.tsx';
import { DtoChatPin } from '../dto/chatPin.tsx';
import { DtoChatProposal } from '../dto/chatProposal.tsx';
import { DtoChatRename } from '../dto/chatRename.tsx';
import { DtoChatRun } from '../dto/chatRun.tsx';
import { DtoChatSealImage } from '../dto/chatSealImage.tsx';
import { DtoChatSend } from '../dto/chatSend.tsx';
import { DtoChatStatusRequest } from '../dto/chatStatusRequest.tsx';

export interface IControllerOptionsChat extends IDecoratorControllerOptions {}

// Ordinary Passport authentication remains enabled. Owner identity never comes from the body.
@Controller<IControllerOptionsChat>('chat')
@Aspect.guard('cabloy-ai:aiChatAccess')
export class ControllerChat extends BeanBase {
  @Web.post('create')
  @Api.body(DtoChatConversation)
  async create(
    @Arg.user() user: IUser,
    @Arg.body() command: DtoChatCreate,
  ): Promise<DtoChatConversation> {
    return await this.scope.service.conversation.create(user.id, command);
  }

  @Web.post('list')
  @Api.body(v.array(DtoChatConversation))
  async list(
    @Arg.user() user: IUser,
    @Arg.body() command: DtoChatList,
  ): Promise<DtoChatConversation[]> {
    return await this.scope.service.conversation.list(user.id, command.ssrSiteId);
  }

  @Web.post('history')
  @Api.body(DtoChatHistory)
  async history(
    @Arg.user() user: IUser,
    @Arg.body() command: DtoChatHistoryRequest,
  ): Promise<DtoChatHistory> {
    return await this.scope.service.conversation.history(
      user.id,
      command.ssrSiteId,
      command.conversationId,
    );
  }

  @Web.post('status')
  @Api.body(v.object(DtoChatRun), v.nullable())
  async status(
    @Arg.user() user: IUser,
    @Arg.body() command: DtoChatStatusRequest,
  ): Promise<DtoChatRun | null> {
    return await this.scope.service.run.status(user.id, command);
  }

  @Web.post('decision')
  @Api.body(DtoChatRun)
  async decision(
    @Arg.user() user: IUser,
    @Arg.body(v.object(DtoChatDecision, { strict: true })) command: DtoChatDecision,
  ): Promise<DtoChatRun> {
    return await this.scope.service.proposal.decide(user.id, command);
  }

  @Web.post('seal-image')
  @Api.body(DtoChatProposal)
  async sealImage(
    @Arg.user() user: IUser,
    @Arg.body(v.object(DtoChatSealImage, { strict: true })) command: DtoChatSealImage,
  ): Promise<DtoChatProposal> {
    return await this.scope.service.proposal.sealImage(user.id, command);
  }

  @Web.post('confirm-image')
  @Core.fileUpload({
    busboy: {
      limits: {
        files: 1,
        fields: 4,
        parts: 6,
        fieldSize: 1024,
        fileSize: imageUploadBase64MaxSize + 1,
      },
    },
  })
  @Api.body(DtoChatRun)
  @Api.contentType('application/json')
  async confirmImage(
    @Arg.user() user: IUser,
    @Arg.field('ssrSiteId', v.required(), z.string().min(1).max(255)) ssrSiteId: string,
    @Arg.field('conversationId', v.required(), v.tableIdentity()) conversationId: TableIdentity,
    @Arg.field('proposalId', v.required(), v.tableIdentity()) proposalId: TableIdentity,
    @Arg.field('reviewToken', v.required(), z.uuid()) reviewToken: string,
    @Arg.file('image', v.required()) file: IUploadFile,
  ): Promise<DtoChatRun> {
    const { fields, files } = this.ctx[SymbolUploadValue]!;
    const names = new Set(fields.map(field => field.name));
    if (
      names.size !== 4 ||
      fields.length !== 4 ||
      files.length !== 1 ||
      files[0].name !== 'image'
    ) {
      return this.app.throw(400, this.scope.locale.ChatProposalUnavailable());
    }
    return await this.scope.service.proposal.decide(
      user.id,
      { ssrSiteId, conversationId, proposalId, decision: 'confirm' },
      { file, reviewToken },
    );
  }

  @Web.post('remove')
  @Api.body(z.null())
  async remove(@Arg.user() user: IUser, @Arg.body() command: DtoChatHistoryRequest): Promise<void> {
    await this.scope.service.conversation.remove(
      user.id,
      command.ssrSiteId,
      command.conversationId,
    );
  }

  @Web.post('rename')
  @Api.body(DtoChatConversation)
  async rename(
    @Arg.user() user: IUser,
    @Arg.body() command: DtoChatRename,
  ): Promise<DtoChatConversation> {
    return await this.scope.service.conversation.rename(user.id, command);
  }

  @Web.post('pin')
  @Api.body(DtoChatConversation)
  async pin(
    @Arg.user() user: IUser,
    @Arg.body() command: DtoChatPin,
  ): Promise<DtoChatConversation> {
    return await this.scope.service.conversation.pin(user.id, command);
  }

  /** Native AI SDK UI Message Stream (text/event-stream), not a wrapped JSON result. */
  @Web.post('send')
  @Api.contentType('text/event-stream')
  @Api.bodyCustom(false, z.string())
  async send(@Arg.user() user: IUser, @Arg.body() command: DtoChatSend): Promise<void> {
    const failure = await this.scope.service.run.send(user.id, command);
    if (!failure) return;
    // Known pre-admission failures use the standard JSON error envelope without a stack.
    this.ctx.set('Cache-Control', 'no-store');
    this.ctx.response.status = failure.status;
    this.ctx.response.type = 'application/json';
    this.ctx.response.body = { code: failure.code, message: failure.message };
  }
}
