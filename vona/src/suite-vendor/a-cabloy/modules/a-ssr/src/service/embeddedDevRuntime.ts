import type http from 'node:http';
import type { VonaApplication } from 'vona';

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { BeanBase } from 'vona';
import { Service } from 'vona-module-a-bean';

import type { IDecoratorSsrSiteOptions } from '../types/ssrSite.ts';
import type { TypeSsrSitePerformAction } from '../types/ssrSite.ts';

export interface IEmbeddedSsrDevRuntimeContext {
  app: VonaApplication;
  siteOptions: IDecoratorSsrSiteOptions;
  siteName: string;
  moduleName: string;
  siteAssetDir: string;
}

export interface IEmbeddedSsrDevRuntime {
  /** Warm the client Full Bundle Dev entry without rendering a request. */
  warmup?(): Promise<void>;
  /** Handle a Vite-owned development asset/source request. */
  handleHttp(
    req: http.IncomingMessage,
    res: http.ServerResponse<http.IncomingMessage>,
  ): Promise<true | undefined>;
  /** Render an SSR document using the current Vona request context. */
  render(options: {
    req: http.IncomingMessage;
    res: http.ServerResponse<http.IncomingMessage>;
    filename: string;
  }): Promise<true | string | undefined>;
  dispose(): Promise<void>;
}

export interface IEmbeddedSsrDevRuntimeFactory {
  create(context: IEmbeddedSsrDevRuntimeContext): Promise<IEmbeddedSsrDevRuntime>;
}

/**
 * Owns the optional embedded Zova runtime for one Vona SSR Site.
 *
 * The factory is deliberately loaded from Zova instead of importing Quasar's
 * private CLI internals from Vona. Until a Zova runtime factory is configured,
 * embedded mode fails with a diagnostic error and legacy proxy mode is intact.
 */
@Service()
export class ServiceEmbeddedDevRuntime extends BeanBase {
  private _runtimePromise?: Promise<IEmbeddedSsrDevRuntime>;

  async handleHttp(
    siteOptions: IDecoratorSsrSiteOptions,
    siteName: string,
    moduleName: string,
    siteAssetDir: string,
    req: http.IncomingMessage,
    res: http.ServerResponse<http.IncomingMessage>,
  ) {
    const runtime = await this.ensureReady(siteOptions, siteName, moduleName, siteAssetDir);
    return await runtime.handleHttp(req, res);
  }

  async render(
    siteOptions: IDecoratorSsrSiteOptions,
    siteName: string,
    moduleName: string,
    siteAssetDir: string,
    options: {
      req: http.IncomingMessage;
      res: http.ServerResponse<http.IncomingMessage>;
      filename: string;
      performAction?: TypeSsrSitePerformAction;
    },
  ) {
    const runtime = await this.ensureReady(siteOptions, siteName, moduleName, siteAssetDir);
    const startedAt = Date.now();
    const result = await runtime.render(options);
    if (this.app.meta.isDev && typeof result === 'string') {
      const pagePath = new URL(options.req.url || '/', 'http://embedded.local').pathname;
      console.info(
        `[embedded-ssr] rendered site=${String(siteOptions.siteId)} path=${pagePath} durationMs=${Date.now() - startedAt}`,
      );
    }
    return result;
  }

  async warmup(
    siteOptions: IDecoratorSsrSiteOptions,
    siteName: string,
    moduleName: string,
    siteAssetDir: string,
  ) {
    const runtime = await this.ensureReady(siteOptions, siteName, moduleName, siteAssetDir);
    await runtime.warmup?.();
  }

  async dispose() {
    const runtime = this._runtimePromise
      ? await this._runtimePromise.catch(() => undefined)
      : undefined;
    this._runtimePromise = undefined;
    await runtime?.dispose();
  }

  private async ensureReady(
    siteOptions: IDecoratorSsrSiteOptions,
    siteName: string,
    moduleName: string,
    siteAssetDir: string,
  ) {
    if (this.app.config.server.workers !== 1) {
      throw new Error(
        `Embedded SSR dev runtime requires SERVER_WORKERS=1 (site: ${String(siteOptions.siteId)}, workers: ${this.app.config.server.workers}).`,
      );
    }
    if (!this._runtimePromise) {
      const runtimePromise = this._create(siteOptions, siteName, moduleName, siteAssetDir);
      this._runtimePromise = runtimePromise;
      runtimePromise.catch(() => {
        if (this._runtimePromise === runtimePromise) this._runtimePromise = undefined;
      });
    }
    return await this._runtimePromise;
  }

  private async _create(
    siteOptions: IDecoratorSsrSiteOptions,
    siteName: string,
    moduleName: string,
    siteAssetDir: string,
  ) {
    const dev = siteOptions.dev;
    const runtimeModule = dev.runtimeModule;
    if (!runtimeModule) {
      throw new Error(
        `Embedded SSR dev runtime requires dev.runtimeModule for site ${String(siteOptions.siteId)}. Configure a Zova module exporting createEmbeddedSsrDevRuntime().`,
      );
    }
    const modulePath = path.isAbsolute(runtimeModule)
      ? runtimeModule
      : path.resolve(dev.projectPath || this.app.projectPath, runtimeModule);
    const moduleUrl = `${pathToFileURL(modulePath).href}?embedded=${Date.now()}`;
    const imported = (await import(moduleUrl)) as Partial<IEmbeddedSsrDevRuntimeFactory> & {
      default?: Partial<IEmbeddedSsrDevRuntimeFactory>;
    };
    const factory = imported.create ?? imported.default?.create;
    if (typeof factory !== 'function') {
      throw new TypeError(
        `Embedded SSR dev runtime module must export create(context): ${modulePath}`,
      );
    }
    return await factory({
      app: this.app,
      siteOptions,
      siteName,
      moduleName,
      siteAssetDir,
    });
  }
}
