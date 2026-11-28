import { BeanBase } from 'vona';
import { AiScene } from 'vona-module-cabloy-ai';

@AiScene({
  generation: { maxOutputTokens: 256 },
  request: { maxRetries: 0, timeout: 10_000 },
})
export class AiSceneGenerateTitle extends BeanBase {}
