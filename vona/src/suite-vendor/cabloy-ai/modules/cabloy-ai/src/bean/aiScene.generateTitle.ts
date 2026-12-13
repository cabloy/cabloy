import { BeanBase } from 'vona';
import { AiScene } from 'vona-module-cabloy-ai';

@AiScene({
  modelSource: 'invocation',
  request: { maxRetries: 0 },
  limits: { maxOutputTokens: 256, stepTimeoutMs: 20_000 },
})
export class AiSceneGenerateTitle extends BeanBase {}
