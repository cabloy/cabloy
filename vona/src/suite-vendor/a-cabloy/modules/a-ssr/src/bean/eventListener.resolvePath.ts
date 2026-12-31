import type { VonaContext } from 'vona';
import type { IEventExecute, NextEvent } from 'vona-module-a-event';
import type { TypeEventResolvePathData, TypeEventResolvePathResult } from 'vona-module-a-static';

import { isNil } from '@cabloy/utils';
import { BeanBase, deepExtend } from 'vona';
import { EventListener } from 'vona-module-a-event';
import { SymbolResolveStaticSelection, SymbolStaticProxyDispatch } from 'vona-module-a-static';

import type { ServiceSsr } from '../service/ssr.ts';
import type { IDecoratorSsrSiteOptions } from '../types/ssrSite.ts';

import { __ThisModule__ } from '../.metadata/this.ts';
import { BeanSsrSiteBase, SymbolSsrSiteOptionsSnapshot } from '../lib/beanSsrSiteBase.ts';
import { getSsrBundleDir, lookupSsrClientFile } from '../lib/ssrClientFile.ts';
import { isDevProxyClaimedLocally } from '../service/devProxy.ts';

type TypeEventData = TypeEventResolvePathData;
type TypeEventResult = TypeEventResolvePathResult;
type TypeSsrSite = ReturnType<ServiceSsr['getSitesEnabled']>[number];

@EventListener({ match: 'a-static:resolvePath' })
export class EventListenerResolvePath
  extends BeanBase
  implements IEventExecute<TypeEventData, TypeEventResult>
{
  static async [SymbolResolveStaticSelection](
    ctx: VonaContext,
    data: TypeEventData,
    getLocalPath: () => Promise<string | undefined>,
  ) {
    if (isSocketPath(ctx)) return false;
    const sites = ctx.app.scope(__ThisModule__).service.ssr.getSitesForStaticLookup();
    if (!sites) return false;
    for (const { site, filename } of matchingSites(sites, data.filename)) {
      const options = getStockSiteOptions(ctx, site);
      if (!options) return false;
      if (options.apiType === 'dev') {
        if (options.dev?.mode === 'embedded') return false;
        const target = options.dev?.host;
        if (!target || !ctx.app.meta.isDev || isApiPath(ctx)) return false;
        if (await isDevProxyClaimedLocally(ctx, ctx.req, getLocalPath)) return false;
        return { site: site.beanOptions.beanFullName, target };
      }
      if (options.apiType !== 'api' && options.apiType !== 'performAction') return false;
      const bundle = getSsrBundleDir(ctx.app, site.beanOptions.module, options.bundlePath);
      // Even when this site has no file, it may render the request.
      return (await lookupSsrClientFile(bundle, filename))?.file ?? false;
    }
  }

  async execute(
    data: TypeEventData,
    next: NextEvent<TypeEventData, TypeEventResult>,
  ): Promise<TypeEventResult> {
    const ctx = this.ctx;
    if (isSocketPath(ctx)) return next();
    const dispatch = ctx[SymbolStaticProxyDispatch];
    for (const { site, filename } of matchingSites(
      this.scope.service.ssr.getSitesEnabled(),
      data.filename,
    )) {
      const { beanFullName } = site.beanOptions;
      if (dispatch?.pending && dispatch.site !== beanFullName) await dispatch.fallback();
      const beanInstance = this.bean._getBean<BeanSsrSiteBase>(beanFullName as any);
      const stockProxy =
        dispatch?.site === beanFullName &&
        dispatch.url === ctx.req.url &&
        beanInstance.resolvePath === BeanSsrSiteBase.prototype.resolvePath &&
        beanInstance.siteOptions.apiType === 'dev' &&
        beanInstance.siteOptions.dev?.mode !== 'embedded' &&
        beanInstance.siteOptions.dev?.host === dispatch.target;
      if (stockProxy && dispatch.attempted) continue;
      if (dispatch?.pending) {
        if (stockProxy && ctx.app.meta.isDev && !isApiPath(ctx)) {
          const result = await beanInstance.resolvePath({ ...data, filename }, () => {
            dispatch.attempted = true;
          });
          if (result) return result;
          await dispatch.fallback();
          continue;
        }
        await dispatch.fallback();
      }
      const res = await beanInstance.resolvePath({ ...data, filename });
      if (res) return res;
    }
    if (dispatch?.pending) await dispatch.fallback();
    return next();
  }
}

function* matchingSites(sites: TypeSsrSite[], filename: string) {
  for (const site of sites) {
    const siteOptions = site.beanOptions.options as IDecoratorSsrSiteOptions;
    const publicPath = siteOptions.publicPath as string;
    if (isNil(publicPath)) {
      throw new Error(`Should specify publicPath of ssr site: ${site.beanOptions.beanFullName}`);
    }
    if (!publicPath) {
      yield { site, filename };
    } else if (filename === publicPath || filename.startsWith(`${publicPath}/`)) {
      yield { site, filename: filename.slice(publicPath.length + 1) };
    }
  }
}

function isApiPath(ctx: VonaContext) {
  const prefix = ctx.app.config.server.globalPrefix;
  return (
    !!prefix &&
    (ctx.path === prefix || ctx.path.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`))
  );
}

function isSocketPath(ctx: VonaContext) {
  const prefix = ctx.app.scope('a-socket').config.globalPrefix;
  return (
    !!prefix &&
    (ctx.path === prefix || ctx.path.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`))
  );
}

function getStockSiteOptions(ctx: VonaContext, site: TypeSsrSite) {
  const { beanFullName } = site.beanOptions;
  const beans = ctx.app.bean;
  const beanClass = beans._getBeanClassForLookup(beanFullName);
  if (!beanClass || beanClass !== site.beanOptions.beanClass) return;
  const candidate = beans._peekBean<BeanSsrSiteBase>(beanFullName) ?? beanClass.prototype;
  const base = BeanSsrSiteBase.prototype;
  if (candidate.resolvePath !== base.resolvePath || candidate.render !== base.render) return;
  for (let owner = candidate; owner !== base; owner = Object.getPrototypeOf(owner)) {
    if (!owner || Object.hasOwn(owner, 'siteOptions')) return;
  }
  // A warm Site may already have resolved instance-specific options. Do not replace these
  // with a new dynamic merge or memoize the options early on a cold Site.
  return (
    candidate[SymbolSsrSiteOptionsSnapshot] ??
    deepExtend<IDecoratorSsrSiteOptions>(
      {},
      ctx.app.scope(__ThisModule__).config.site.default,
      beans.onion.ssrSite.getOnionOptionsDynamic(site.name),
    )
  );
}
