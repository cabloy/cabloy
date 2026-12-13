import { BeanBase } from 'vona';
import { AiScene } from 'vona-module-cabloy-ai';

@AiScene({ modelSource: 'invocation', request: { maxRetries: 0 } })
export class AiSceneInvocationFixture extends BeanBase {}
