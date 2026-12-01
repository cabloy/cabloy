import { BeanBase } from 'vona';
import { AiScene } from 'vona-module-cabloy-ai';

@AiScene({
  aiModel: 'default',
  limits: {
    maxInputCharacters: 256_000,
    maxOutputTokens: 2048,
    maxSteps: 10,
    stepTimeoutMs: 120_000,
    confirmationWindowMs: 20 * 60_000,
  },
})
export class AiSceneDefault extends BeanBase {}
