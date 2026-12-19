import { BeanBase } from 'vona';
import { FileScene } from 'vona-module-a-file';

@FileScene({
  provider: {
    providerName: 'file-cloudflare:cloudflare',
    clientName: 'test-upload',
  },
  public: false,
  upload: {
    maxSize: 2 * 1024 * 1024,
    mimeTypes: ['text/plain'],
    extensions: ['.txt'],
  },
})
export class FileSceneCloudflareFile extends BeanBase {}
