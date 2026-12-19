import type { IUploadFile } from 'vona-module-a-upload';
import type { IUser } from 'vona-module-a-user';
import type { IDecoratorControllerOptions } from 'vona-module-a-web';

import fse from 'fs-extra';
import { BeanBase } from 'vona';
import { Core } from 'vona-module-a-core';
import { Api, Mcp, v } from 'vona-module-a-openapiutils';
import { Passport } from 'vona-module-a-user';
import { Arg, Controller, Web } from 'vona-module-a-web';
import z from 'zod';

import type { TypeImageVariantInput } from '../types/image.ts';
import type { IImageSceneRecord } from '../types/imageScene.ts';

import { $locale } from '../.metadata/locales.ts';
import { DtoImageDeliveryRequest } from '../dto/imageDeliveryRequest.ts';
import { DtoImageDirectUploadFinalizeRequest } from '../dto/imageDirectUploadFinalizeRequest.ts';
import { DtoImageDirectUploadFinalizeResponse } from '../dto/imageDirectUploadFinalizeResponse.ts';
import { DtoImageDirectUploadRequest } from '../dto/imageDirectUploadRequest.ts';
import { DtoImageDirectUploadResponse } from '../dto/imageDirectUploadResponse.ts';
import { DtoImageUploadBase64Request } from '../dto/imageUploadBase64Request.tsx';
import { DtoImageUploadPolicyRequest } from '../dto/imageUploadPolicyRequest.ts';
import { DtoImageUploadPolicyResponse } from '../dto/imageUploadPolicyResponse.ts';
import { DtoImageUploadResponse } from '../dto/imageUploadResponse.ts';
import { DtoImageUploadUrlRequest } from '../dto/imageUploadUrlRequest.ts';

export interface IControllerOptionsImage extends IDecoratorControllerOptions {}

@Controller<IControllerOptionsImage>({ path: 'image', summary: $locale('ImageController') })
export class ControllerImage extends BeanBase {
  @Mcp.tool({
    description: $locale('ImageUploadBase64Description'),
    readOnly: false,
  })
  @Web.post('upload-base64', { summary: $locale('ImageUploadBase64') })
  @Api.body(DtoImageUploadResponse)
  async uploadBase64(@Arg.body() data: DtoImageUploadBase64Request) {
    return await this.scope.service.imageUpload.uploadBase64(data);
  }

  @Mcp.tool({
    description: $locale('ImageUploadPolicyDescription'),
    readOnly: true,
  })
  @Web.post('upload-policy', { summary: $locale('ImageUploadPolicy') })
  @Api.body(DtoImageUploadPolicyResponse)
  async getUploadPolicy(@Arg.body() data: DtoImageUploadPolicyRequest) {
    return await this.bean.imageUploadPolicy.resolveSceneUploadPolicy(data);
  }

  @Web.post('upload')
  @Core.fileUpload({
    busboy: {
      limits: {
        fields: 1,
        files: 1,
        parts: 3,
      },
    },
  })
  @Api.body(DtoImageUploadResponse)
  @Api.contentType('application/json')
  async upload(
    @Arg.field('imageScene', v.required(), z.string()) imageScene: keyof IImageSceneRecord,
    @Arg.file('image', v.required()) file: IUploadFile,
  ) {
    const stat = await fse.stat(file.file);
    const policy = await this.bean.imageUploadPolicy.resolveUploadPolicy({
      imageScene,
      size: Number(stat.size),
      mimeType: file.info.mimeType,
    });
    await this.bean.imageUploadPolicy.validateUploadFile(
      {
        file: file.file,
        filename: file.info.filename,
        mimeType: file.info.mimeType,
      },
      policy,
    );
    const image = await this.bean.image.upload(
      policy.providerName,
      {
        file: file.file,
        filename: file.info.filename,
        contentType: file.info.mimeType,
        public: policy.public,
      },
      {
        clientName: policy.clientName,
        meta: policy.meta,
        imageScene: policy.imageScene,
      },
    );
    return await this.bean.image.createImageActionResponse(image);
  }

  @Web.post('direct-upload')
  @Api.body(DtoImageDirectUploadResponse)
  async createDirectUpload(@Arg.body() data: DtoImageDirectUploadRequest, @Arg.user() user: IUser) {
    const policy = await this.bean.imageUploadPolicy.resolveUploadPolicy({
      imageScene: data.imageScene,
      size: data.size,
      mimeType: data.mimeType,
    });
    return await this.bean.image.createDirectUpload(
      policy.providerName,
      {
        filename: data.filename,
        contentType: data.contentType ?? data.mimeType,
        public: policy.public,
        expiry: data.expiry,
        customId: data.customId,
      },
      {
        clientName: policy.clientName,
        meta: policy.meta,
        imageScene: policy.imageScene,
        uploaderUserId: user.id,
      },
    );
  }

  @Web.post('direct-upload/finalize')
  @Api.body(DtoImageDirectUploadFinalizeResponse)
  async finalizeDirectUpload(
    @Arg.body() data: DtoImageDirectUploadFinalizeRequest,
    @Arg.user() user: IUser,
  ) {
    const image = await this.bean.image.finalizeDirectUpload(data.imageId, user.id);
    return await this.bean.image.createImageActionResponse(image);
  }

  @Web.post('upload-url')
  @Api.body(DtoImageUploadResponse)
  async uploadUrl(@Arg.body() data: DtoImageUploadUrlRequest) {
    const policy = await this.bean.imageUploadPolicy.resolveUploadPolicy({
      imageScene: data.imageScene,
      size: data.size,
      mimeType: data.mimeType,
    });
    const image = await this.bean.image.uploadUrl(
      policy.providerName,
      {
        url: data.url,
        filename: data.filename,
        contentType: data.contentType,
        public: policy.public,
      },
      {
        clientName: policy.clientName,
        meta: policy.meta,
        imageScene: policy.imageScene,
      },
    );
    return await this.bean.image.createImageActionResponse(image);
  }

  @Web.get('delivery')
  @Passport.public()
  async delivery(@Arg.query(v.object(DtoImageDeliveryRequest)) query: DtoImageDeliveryRequest) {
    const { imageId } = query;
    const image = await this.bean.image.get(imageId);
    if (!image) return this.app.throw(404);
    let request: TypeImageVariantInput = query.token
      ? undefined
      : {
          variantName: query.variantName as any,
          transformOptions: query.transformOptions as any,
        };
    if (query.token || !image.public) {
      const payload = await this.bean.imageUploadPolicy.verifyDeliveryToken(
        query.token,
        this.scope.util.combineApiPath('image/delivery', false, true),
      );
      if (String(payload.imageId) !== String(imageId)) {
        return this.app.throw(401);
      }
      if (payload.audienceUserId !== undefined) {
        const auth = await this.bean.passport.checkAuthToken(
          this.bean.jwt.extractAuthTokenFromAllWays(),
          undefined,
          { path: this.ctx.path },
        );
        if (!auth) return this.app.throw(401);
        const user = auth.passport.user;
        if (!user || user.anonymous) return this.app.throw(401);
        if (String(user.id) !== String(payload.audienceUserId)) return this.app.throw(403);
      }
      request = payload.request;
    }
    const result = await this.bean.image.downloadForDelivery(imageId, request, {
      protected: !image.public,
    });
    if (result.kind === 'url') {
      if (!result.url) {
        throw new Error(`image delivery url missing: ${imageId}`);
      }
      this.ctx.redirect(result.url);
      return;
    }
    if (result.contentType) {
      this.ctx.type = result.contentType;
    }
    this.ctx.body = result.buffer;
  }
}
