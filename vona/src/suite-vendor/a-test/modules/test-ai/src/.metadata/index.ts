// eslint-disable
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
