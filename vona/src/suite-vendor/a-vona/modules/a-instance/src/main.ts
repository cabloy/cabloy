import type { IInstanceRecord, IModuleMain, VonaContext } from 'vona';

import { BeanSimple } from 'vona';

const SymbolInstanceName = Symbol('SymbolInstanceName');
const SymbolInstanceNameSource = Symbol('SymbolInstanceNameSource');

type InstanceNameSource = 'explicit' | 'custom' | 'query' | 'header' | 'subdomains';

export function getInstanceNameSource(ctx: VonaContext): InstanceNameSource | undefined {
  return ctx[SymbolInstanceNameSource];
}

export class Main extends BeanSimple implements IModuleMain {
  async moduleLoading() {}
  async moduleLoaded() {
    this.app.context.__getInstanceName = function (this: VonaContext) {
      return __getInstanceName(this);
    };
    this.app.context.__setInstanceName = function (
      this: VonaContext,
      instanceName: keyof IInstanceRecord,
    ) {
      return __setInstanceName(this, instanceName);
    };
  }

  async configLoaded(_config: any) {}
}

function __setInstanceName(
  ctx: VonaContext,
  instanceName: keyof IInstanceRecord | undefined | null,
  source: InstanceNameSource = 'explicit',
) {
  ctx[SymbolInstanceName] = instanceName;
  ctx[SymbolInstanceNameSource] = source;
}

function __getInstanceName(ctx: VonaContext) {
  if (Object.prototype.hasOwnProperty.call(ctx, SymbolInstanceName)) {
    return ctx[SymbolInstanceName];
  }

  const options = ctx.app.config.instance;

  let instanceName;
  let source: InstanceNameSource = 'subdomains';

  // 1. getInstanceName
  if (instanceName === undefined && options.getInstanceName) {
    instanceName = options.getInstanceName(ctx);
    source = 'custom';
  }

  // 2. query
  if (instanceName === undefined && options.queryField) {
    instanceName = ctx.request.query[options.queryField];
    source = 'query';
  }

  // 3. header
  if (instanceName === undefined && options.headerField) {
    instanceName = ctx.request.headers[options.headerField];
    source = 'header';
  }

  // 4. subdomains
  if (instanceName === undefined) {
    instanceName = ctx.subdomains.join('.');
    source = 'subdomains';
  }

  // special: null
  if (instanceName === 'null') instanceName = null;

  __setInstanceName(ctx, instanceName, source);
  return instanceName;
}
