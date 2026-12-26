import type { IModuleMain } from 'vona';

import { BeanSimple } from 'vona';

export class Main extends BeanSimple implements IModuleMain {
  async moduleLoading() {}
  async moduleLoaded() {}
  async configLoaded(config: unknown) {
    if (!this.app.meta.isTest) return;
    const { applyTestAgentFixtureConfig, publishSelectedTestAgentScenarioManifest } =
      await import('./lib/testing/agentLifecycle.ts');
    await applyTestAgentFixtureConfig(this.app, config as never);
    await publishSelectedTestAgentScenarioManifest(this.app, config as never);
  }
}
