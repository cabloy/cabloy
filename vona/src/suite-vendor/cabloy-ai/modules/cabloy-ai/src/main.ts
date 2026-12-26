import type { IModuleMain } from 'vona';

import { BeanSimple } from 'vona';

import {
  applyTestAgentFixtureConfig,
  publishSelectedTestAgentScenarioManifest,
} from './lib/testing/agentLifecycle.ts';

export class Main extends BeanSimple implements IModuleMain {
  async moduleLoading() {}
  async moduleLoaded() {}
  async configLoaded(config: unknown) {
    applyTestAgentFixtureConfig(this.app, config as never);
    await publishSelectedTestAgentScenarioManifest(this.app, config as never);
  }
}
