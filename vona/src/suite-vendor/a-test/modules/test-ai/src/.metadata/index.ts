// eslint-disable
/** aiScene: begin */
export * from '../bean/aiScene.invocationFixture.ts';

import { type IAiSceneOptions } from 'vona-module-cabloy-ai';
declare module 'vona-module-cabloy-ai' {

    export interface IAiSceneRecord {
      'test-ai:invocationFixture': IAiSceneOptions;
    }


}
declare module 'vona-module-test-ai' {

        export interface AiSceneInvocationFixture {
          /** @internal */
          get scope(): ScopeModuleTestAi;
        }

          export interface AiSceneInvocationFixture {
            get $beanFullName(): 'test-ai.aiScene.invocationFixture';
            get $onionName(): 'test-ai:invocationFixture';
            get $onionOptions(): IAiSceneOptions;
          }
}
/** aiScene: end */
/** scope: begin */
import { BeanScopeBase, type BeanScopeUtil } from 'vona';
import { Scope } from 'vona-module-a-bean';

@Scope()
export class ScopeModuleTestAi extends BeanScopeBase {}

export interface ScopeModuleTestAi {
  util: BeanScopeUtil;
}

import 'vona';
declare module 'vona' {
  export interface IBeanScopeRecord {
    'test-ai': ScopeModuleTestAi;
  }

  export interface IBeanScopeContainer {
    testAi: ScopeModuleTestAi;
  }






}
/** scope: end */
