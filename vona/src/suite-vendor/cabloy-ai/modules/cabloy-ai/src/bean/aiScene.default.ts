import { BeanBase } from 'vona';
import { AiScene } from 'vona-module-cabloy-ai';

@AiScene({
  aiModel: 'default',
  limits: { maxInputCharacters: 128_000, maxOutputTokens: 20480, maxSteps: 10 },
})
export class AiSceneDefault extends BeanBase {}
