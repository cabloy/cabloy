import type { Constructable, MetadataKey } from 'vona';

import { appMetadata, appResource, BeanBase } from 'vona';
import { Service } from 'vona-module-a-bean';

import type { RequestMappingMetadata } from '../lib/decorator/request.ts';
import type { TypeWebUpgradeHandler, TypeWebUpgradeMatcher } from '../types/upgrade.ts';

import { SymbolRequestMappingHandler } from '../types/request.ts';

@Service()
export class ServiceWeb extends BeanBase {
  private _upgradeHandlers = new Set<{
    match: TypeWebUpgradeMatcher;
    handle: TypeWebUpgradeHandler;
  }>();

  private _upgradeListener?: TypeWebUpgradeHandler;

  public combineControllerActionApiPath(
    controller: Constructable,
    actionKey: MetadataKey,
    prefix?: string | boolean,
    simplify?: boolean,
  ): string | undefined {
    // beanOptions
    const beanOptions = appResource.getBean(controller);
    if (!beanOptions) return undefined;
    // controllerPath
    const controllerOptions = beanOptions.options as any;
    const controllerPath = controllerOptions.path;
    // actionPath
    const handlerMetadata = appMetadata.getMetadata<RequestMappingMetadata>(
      SymbolRequestMappingHandler,
      controller.prototype,
      actionKey,
    )!;
    const actionPath: string = handlerMetadata.path || '';
    // combine
    return this.app.util.combineApiPathControllerAndAction(
      beanOptions.module,
      controllerPath,
      actionPath,
      prefix,
      simplify,
    );
  }

  /** Register a path-scoped owner for the shared Vona HTTP upgrade stream. */
  public registerUpgradeHandler(match: TypeWebUpgradeMatcher, handle: TypeWebUpgradeHandler) {
    if (!this.app.server) return () => {};
    const entry = { match, handle };
    this._upgradeHandlers.add(entry);
    this._ensureUpgradeListener();
    return () => {
      this._upgradeHandlers.delete(entry);
      if (this._upgradeHandlers.size === 0) this._removeUpgradeListener();
    };
  }

  async appClose() {
    this._upgradeHandlers.clear();
    this._removeUpgradeListener();
  }

  private _ensureUpgradeListener() {
    if (this._upgradeListener || !this.app.server) return;
    this._upgradeListener = (req, socket, head) => {
      for (const entry of this._upgradeHandlers) {
        if (!entry.match(req)) continue;
        entry.handle(req, socket, head);
        return;
      }
    };
    this.app.server.on('upgrade', this._upgradeListener);
  }

  private _removeUpgradeListener() {
    if (!this._upgradeListener || !this.app.server) return;
    this.app.server.off('upgrade', this._upgradeListener);
    this._upgradeListener = undefined;
  }
}
