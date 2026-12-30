import type { IStartupExecute } from 'vona-module-a-startup';

import { BeanBase } from 'vona';
import { Startup } from 'vona-module-a-startup';

import type { IDecoratorSsrSiteOptions } from '../types/ssrSite.ts';

/** Validate embedded dev settings before the first browser request. */
@Startup({ after: true })
export class StartupEmbeddedDevRuntime extends BeanBase implements IStartupExecute {
  async execute() {
    if (!this.app.meta.isDev) return;
    const sites = this.$scope.ssr.service.ssr.getSitesEnabled();
    const embeddedSites = sites.filter(site => {
      const options = site.beanOptions.options as IDecoratorSsrSiteOptions;
      return options.apiType === 'dev' && options.dev?.mode === 'embedded';
    });
    if (embeddedSites.length === 0) return;
    if (this.app.config.server.workers !== 1) {
      throw new Error(
        `Embedded SSR dev runtime requires SERVER_WORKERS=1 (workers: ${this.app.config.server.workers}).`,
      );
    }
    for (const site of embeddedSites) {
      const options = site.beanOptions.options as IDecoratorSsrSiteOptions;
      if (!options.dev.runtimeModule) {
        throw new Error(
          `Embedded SSR dev runtime requires dev.runtimeModule for site ${String(options.siteId)}.`,
        );
      }
      if (!options.dev.flavor) {
        throw new Error(
          `Embedded SSR dev runtime requires dev.flavor for site ${String(options.siteId)}.`,
        );
      }
    }
  }
}
