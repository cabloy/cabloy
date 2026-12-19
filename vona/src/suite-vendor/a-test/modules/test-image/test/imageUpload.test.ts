import { catchError } from '@cabloy/utils';
import assert from 'node:assert';
import { Blob } from 'node:buffer';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import { app } from 'vona-mock';
import { $apiPath } from 'vona-module-a-openapiutils';

const tinyPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFAAH/e+m+7wAAAABJRU5ErkJggg==',
  'base64',
);
const uploadImageFilenameChinese = '测试图片.png';

function createCloudflareResponse(result: Record<string, any>) {
  return JSON.stringify({
    success: true,
    errors: [],
    messages: [],
    result,
  });
}

async function createCloudflareServer() {
  const server = createServer((req, res) => {
    const url = req.url ?? '';
    const method = req.method ?? 'GET';
    let result: Record<string, any> | undefined;
    if (url.includes('/images/v2/direct_upload') && method === 'POST') {
      result = {
        id: 'cf-direct-api-1',
        uploadURL: 'https://upload.imagedelivery.net/hash123/cf-direct-api-1',
        requireSignedURLs: true,
        draft: true,
        variants: ['https://imagedelivery.net/hash123/cf-direct-api-1/public'],
      };
    } else if (url.includes('/images/v1/cf-direct-api-1') && method === 'GET') {
      result = {
        id: 'cf-direct-api-1',
        filename: 'direct.png',
        draft: false,
        requireSignedURLs: true,
        variants: ['https://imagedelivery.net/hash123/cf-direct-api-1/public'],
      };
    } else if (url.includes('/images/v1') && method === 'POST') {
      result = {
        id: 'cf-upload-url-api-1',
        filename: 'image.png',
        requireSignedURLs: true,
        variants: ['https://imagedelivery.net/hash123/cf-upload-url-api-1/public'],
      };
    }
    if (!result) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(createCloudflareResponse(result));
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject);
      resolve();
    });
  });
  const address = server.address();
  if (!address || typeof address === 'string') {
    await new Promise<void>((resolve, reject) =>
      server.close(error => (error ? reject(error) : resolve())),
    );
    throw new Error('Cloudflare test server did not expose a TCP address');
  }
  return {
    apiBaseUrl: `http://127.0.0.1:${address.port}`,
    async close() {
      await new Promise<void>((resolve, reject) =>
        server.close(error => (error ? reject(error) : resolve())),
      );
    },
  };
}

describe('imageUpload.test.ts', { concurrency: false }, () => {
  it('action:image:upload and uploadBase64 APIs require auth', async () => {
    await app.bean.executor.mockCtx(async () => {
      const [res, err] = await catchError(async () => {
        const formData = new FormData();
        formData.append('imageScene', 'training-student:studentImage');
        formData.append('image', new (Blob as any)([tinyPng], { type: 'image/png' }), 'image.png');
        const url = app.util.getAbsoluteUrlByApiPath($apiPath('/image/upload'));
        const response = await fetch(url, {
          method: 'POST',
          body: formData,
        });
        if (!response.ok) {
          const error: any = new Error(`http error: ${response.status}`);
          error.code = response.status;
          throw error;
        }
        return await response.json();
      });
      assert.equal(res, undefined);
      assert.equal(err?.code, 401);
      const base64Response = await fetch(app.util.getAbsoluteUrlByApiPath('/image/upload-base64'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageScene: 'training-student:studentImage',
          filename: 'image.png',
          mimeType: 'image/png',
          base64: tinyPng.toString('base64'),
        }),
      });
      assert.equal(base64Response.status, 401);
    });
  });

  it('action:image:upload api', async () => {
    await app.bean.executor.mockCtx(async () => {
      const jwt = await app.bean.passport.signinMock('admin');
      try {
        const uploadPolicyUrl = app.util.getAbsoluteUrlByApiPath('/image/upload-policy');
        const uploadPolicyRes = await fetch(uploadPolicyUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${jwt.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            imageScene: 'training-student:studentImage',
          }),
        });
        assert.equal(uploadPolicyRes.ok, true);
        const uploadPolicyData = await uploadPolicyRes.json();
        assert.equal(uploadPolicyData.data.imageScene, 'training-student:studentImage');
        assert.equal(uploadPolicyData.data.public, true);
        assert.equal(uploadPolicyData.data.directUpload, false);
        assert.deepEqual(uploadPolicyData.data.processing, {
          enableCrop: true,
          cropAspectRatio: 1,
          resize: {
            width: 512,
            height: 512,
            fit: 'cover',
            format: 'jpeg',
            quality: 90,
          },
        });
        for (const key of ['provider', 'providerName', 'clientName', 'clientOptions', 'meta']) {
          assert.equal(key in uploadPolicyData.data, false);
        }

        const uploadImage = async (filename: string) => {
          const formData = new FormData();
          formData.append('imageScene', 'training-student:studentImage');
          formData.append('image', new (Blob as any)([tinyPng], { type: 'image/png' }), filename);
          const url = app.util.getAbsoluteUrlByApiPath($apiPath('/image/upload'));
          const res = await fetch(url, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${jwt.accessToken}`,
            },
            body: formData,
          });
          assert.equal(res.ok, true);
          return await res.json();
        };

        for (const filename of ['image.png', uploadImageFilenameChinese]) {
          const data = await uploadImage(filename);
          assert.equal(data.data.filename, filename);
          assert.equal(typeof data.data.url, 'string');
          assert.equal(data.data.url.length > 0, true);
          assert.equal('provider' in data.data, false);
          assert.equal('resourceId' in data.data, false);
          assert.equal('uploadedAt' in data.data, false);
          assert.equal('variants' in data.data, false);
          assert.equal('clientName' in data.data, false);
          assert.equal('imageScene' in data.data, false);
          assert.equal('status' in data.data, false);
          assert.equal('draftExpiresAt' in data.data, false);
          assert.equal('finalizedAt' in data.data, false);
        }
      } finally {
        await app.bean.passport.signout();
      }
    });
  });

  it('action:image:upload api validates multipart shape', async () => {
    await app.bean.executor.mockCtx(async () => {
      const jwt = await app.bean.passport.signinMock('admin');
      try {
        const uploadUrl = app.util.getAbsoluteUrlByApiPath($apiPath('/image/upload'));
        const upload = async (formData: FormData) => {
          return await fetch(uploadUrl, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${jwt.accessToken}`,
            },
            body: formData,
          });
        };

        const missingScene = new FormData();
        missingScene.append(
          'image',
          new (Blob as any)([tinyPng], { type: 'image/png' }),
          'image.png',
        );
        assert.equal((await upload(missingScene)).status, 422);

        const missingImage = new FormData();
        missingImage.append('imageScene', 'training-student:studentImage');
        assert.equal((await upload(missingImage)).status, 422);

        const extraField = new FormData();
        extraField.append('imageScene', 'training-student:studentImage');
        extraField.append('extra', 'extra');
        extraField.append(
          'image',
          new (Blob as any)([tinyPng], { type: 'image/png' }),
          'image.png',
        );
        assert.equal((await upload(extraField)).status, 413);
      } finally {
        await app.bean.passport.signout();
      }
    });
  });

  it('action:image:native direct-upload api rejected', { concurrency: false }, async () => {
    await app.bean.executor.mockCtx(async () => {
      const jwt = await app.bean.passport.signinMock('admin');
      try {
        const directUrl = app.util.getAbsoluteUrlByApiPath('/image/direct-upload');
        const directRes = await fetch(directUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${jwt.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            imageScene: 'training-student:studentImage',
            size: tinyPng.length,
            mimeType: 'image/png',
            filename: 'direct-native.png',
          }),
        });
        assert.equal(directRes.ok, false);
        assert.equal(directRes.status, 403);
        const directData = await directRes.json();
        assert.equal(
          directData.message,
          'Image provider does not support createDirectUpload: image-native:native',
        );
      } finally {
        await app.bean.passport.signout();
      }
    });
  });

  it('action:image:direct-upload and upload-url api', async () => {
    await app.bean.executor.mockCtx(async () => {
      const clientName = `api-${randomUUID()}`;
      const jwt = await app.bean.passport.signinMock('admin');
      const resolveUploadContextRaw = app.bean.imageUploadPolicy.resolveUploadContext.bind(
        app.bean.imageUploadPolicy,
      );
      let cloudflareServer: Awaited<ReturnType<typeof createCloudflareServer>> | undefined;
      try {
        cloudflareServer = await createCloudflareServer();
        const provider = await app.bean.imageProvider.get({
          providerName: 'image-cloudflare:cloudflare',
          clientName,
        });
        await app.bean.imageProvider.scope.model.imageProvider.updateById(provider.id, {
          clientOptions: {
            accountId: 'account123',
            apiToken: 'token123',
            accountHash: 'hash123',
            signingKey: 'signing-secret',
            apiBaseUrl: cloudflareServer.apiBaseUrl,
          } as any,
        });
        app.bean.imageUploadPolicy.resolveUploadContext = async data => {
          const context = await resolveUploadContextRaw(data);
          return {
            ...context,
            providerName: 'image-cloudflare:cloudflare',
            clientName,
          };
        };
        const resolveProviderRaw = (app.bean.imageUploadPolicy as any)._resolveProvider.bind(
          app.bean.imageUploadPolicy,
        );
        (app.bean.imageUploadPolicy as any)._resolveProvider = async () => ({
          providerName: 'image-cloudflare:cloudflare',
          clientName,
        });
        try {
          const uploadPolicyUrl = app.util.getAbsoluteUrlByApiPath('/image/upload-policy');
          const uploadPolicyRes = await fetch(uploadPolicyUrl, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${jwt.accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              imageScene: 'training-record:sceneImage',
            }),
          });
          assert.equal(uploadPolicyRes.ok, true);
          const uploadPolicyData = await uploadPolicyRes.json();
          assert.equal(uploadPolicyData.data.imageScene, 'training-record:sceneImage');
          assert.equal(uploadPolicyData.data.public, false);
          assert.equal(uploadPolicyData.data.directUpload, true);
          assert.equal(uploadPolicyData.data.multiple, true);
          assert.deepEqual(uploadPolicyData.data.processing, {
            enableCrop: false,
            resize: {
              width: 1280,
              height: 1280,
              fit: 'contain',
              format: 'jpeg',
              quality: 90,
            },
          });
          for (const key of ['provider', 'providerName', 'clientName', 'clientOptions', 'meta']) {
            assert.equal(key in uploadPolicyData.data, false);
          }
        } finally {
          (app.bean.imageUploadPolicy as any)._resolveProvider = resolveProviderRaw;
        }

        const directUrl = app.util.getAbsoluteUrlByApiPath('/image/direct-upload');
        const directRes = await fetch(directUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${jwt.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            imageScene: 'training-record:sceneImage',
            size: tinyPng.length,
            mimeType: 'image/png',
            filename: 'direct.png',
          }),
        });
        assert.equal(directRes.ok, true);
        const directData = await directRes.json();
        assert.equal(directData.data.uploadUrl.includes('upload.imagedelivery.net'), true);
        assert.equal(directData.data.public, false);
        assert.equal('provider' in directData.data, false);
        assert.equal('resourceId' in directData.data, false);
        assert.equal('uploadedAt' in directData.data, false);
        assert.equal('clientName' in directData.data, false);
        assert.equal('draft' in directData.data, false);
        assert.equal('imageScene' in directData.data, false);
        assert.equal('status' in directData.data, false);
        assert.equal('draftExpiresAt' in directData.data, false);

        const imageRecord = await app.bean.image.scope.model.image.getById(directData.data.id);
        assert.equal(
          String(imageRecord?.uploaderUserId),
          String(app.bean.passport.currentUser?.id),
        );
        const [, ownerError] = await catchError(() =>
          app.bean.image.finalizeDirectUpload(directData.data.id, randomUUID()),
        );
        assert.equal(ownerError?.code, 403);

        const finalizeUrl = app.util.getAbsoluteUrlByApiPath('/image/direct-upload/finalize');
        const finalizeRes = await fetch(finalizeUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${jwt.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            imageId: directData.data.id,
          }),
        });
        assert.equal(finalizeRes.ok, true);
        const finalizeData = await finalizeRes.json();
        assert.equal(
          finalizeData.data.url.startsWith(
            'https://imagedelivery.net/hash123/cf-direct-api-1/public',
          ),
          true,
        );
        assert.equal(finalizeData.data.url.includes('sig='), true);
        assert.equal(finalizeData.data.signed, true);
        assert.equal('provider' in finalizeData.data, false);
        assert.equal('resourceId' in finalizeData.data, false);
        assert.equal('uploadedAt' in finalizeData.data, false);
        assert.equal('clientName' in finalizeData.data, false);
        assert.equal('variants' in finalizeData.data, false);
        assert.equal('imageScene' in finalizeData.data, false);
        assert.equal('status' in finalizeData.data, false);
        assert.equal('draftExpiresAt' in finalizeData.data, false);
        assert.equal('finalizedAt' in finalizeData.data, false);

        const finalizeAgainRes = await fetch(finalizeUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${jwt.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            imageId: directData.data.id,
          }),
        });
        assert.equal(finalizeAgainRes.ok, true);
        assert.equal((await finalizeAgainRes.json()).data.id, directData.data.id);

        const uploadUrl = app.util.getAbsoluteUrlByApiPath('/image/upload-url');
        const uploadUrlRes = await fetch(uploadUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${jwt.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            imageScene: 'training-record:sceneImage',
            url: 'https://example.com/image.png',
            size: tinyPng.length,
            mimeType: 'image/png',
            filename: 'image.png',
          }),
        });
        assert.equal(uploadUrlRes.ok, true);
        const uploadUrlData = await uploadUrlRes.json();
        assert.equal(uploadUrlData.data.public, false);
        assert.equal(uploadUrlData.data.signed, true);
        assert.equal('provider' in uploadUrlData.data, false);
        assert.equal('resourceId' in uploadUrlData.data, false);
        assert.equal('uploadedAt' in uploadUrlData.data, false);
        assert.equal('clientName' in uploadUrlData.data, false);
        assert.equal('variants' in uploadUrlData.data, false);
        assert.equal('imageScene' in uploadUrlData.data, false);
        assert.equal('status' in uploadUrlData.data, false);
        assert.equal('draftExpiresAt' in uploadUrlData.data, false);
        assert.equal('finalizedAt' in uploadUrlData.data, false);
      } finally {
        app.bean.imageUploadPolicy.resolveUploadContext = resolveUploadContextRaw;
        await app.bean.imageProvider.scope.model.imageProvider.delete({
          providerName: 'image-cloudflare:cloudflare',
          clientName,
        });
        await cloudflareServer?.close();
        await app.bean.passport.signout();
      }
    });
  });
});
