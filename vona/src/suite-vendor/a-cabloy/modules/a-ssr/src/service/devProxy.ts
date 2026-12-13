import type http from 'node:http';
import type { VonaContext } from 'vona';

import Server from 'http-proxy';
import web_outgoing from 'http-proxy/lib/http-proxy/passes/web-outgoing.js';
import { BeanBase } from 'vona';
import { Service } from 'vona-module-a-bean';
import { SymbolStaticGetFullPathInner } from 'vona-module-a-static';

import type { IDecoratorSsrSiteOptions } from '../types/ssrSite.ts';

interface IDevProxyRecord {
  resolve: Function;
  reject: Function;
  options: Server.ServerOptions;
}

const SymbolDevProxyRecordId = Symbol('SymbolDevProxyRecordId');

export async function isDevProxyClaimedLocally(
  ctx: VonaContext,
  req: http.IncomingMessage,
  getLocalPath = ctx[SymbolStaticGetFullPathInner],
) {
  if (req.url === '/') return false;
  if (await getLocalPath?.()) return true;
  return ctx.app.router.find(ctx.req.method as any, ctx.url) !== null;
}

@Service()
export class ServiceDevProxy extends BeanBase {
  private _siteOptions: IDecoratorSsrSiteOptions;
  private _devProxy: Server;
  private _devProxyCounter: number = 0;
  private _devProxyPromises: Record<number, IDevProxyRecord> = {};
  // private _devProxyNotRunning: boolean = false;

  protected __init__(siteOptions: IDecoratorSsrSiteOptions) {
    this._siteOptions = siteOptions;
    const devProxy = (this._devProxy = Server.createProxyServer());
    devProxy.on('proxyRes', ((
      proxyRes: http.ServerResponse<http.IncomingMessage>,
      req: http.IncomingMessage,
      res: http.ServerResponse<http.IncomingMessage>,
    ) => {
      const record = this._devProxyPromises[req[SymbolDevProxyRecordId]];
      if (!record) return;
      if (proxyRes.statusCode === 404) {
        delete this._devProxyPromises[req[SymbolDevProxyRecordId]];
        return record.resolve(undefined);
      }
      for (const key in web_outgoing) {
        if (web_outgoing[key](req, res, proxyRes, record.options)) {
          break;
        }
      }
      proxyRes.pipe(res);
    }) as any);
    devProxy.on('end', (req: http.IncomingMessage) => {
      const record = this._devProxyPromises[req[SymbolDevProxyRecordId]];
      if (!record) return;
      delete this._devProxyPromises[req[SymbolDevProxyRecordId]];
      record.resolve(true);
    });
    devProxy.on('error', (err: Error, req: http.IncomingMessage) => {
      const record = this._devProxyPromises[req[SymbolDevProxyRecordId]];
      if (!record) return;
      delete this._devProxyPromises[req[SymbolDevProxyRecordId]];
      if (err.code === ('ECONNREFUSED' as any)) {
        // this._devProxyNotRunning = true;
        return record.resolve(undefined);
      }
      record.reject(err);
    });
  }

  public async dispose() {
    if (this._devProxy) {
      this._devProxy.removeAllListeners();
      this._devProxy.close();
      this._devProxy = undefined as any;
    }
  }

  public async web(
    req: http.IncomingMessage,
    res: http.ServerResponse<http.IncomingMessage>,
    onForward?: () => void,
  ): Promise<true | undefined> {
    if (await isDevProxyClaimedLocally(this.ctx, req)) return undefined;
    onForward?.();
    return new Promise((resolve, reject) => {
      const options = {
        target: this._siteOptions.dev.host,
        changeOrigin: true,
        selfHandleResponse: true,
      };
      req[SymbolDevProxyRecordId] = ++this._devProxyCounter;
      this._devProxyPromises[req[SymbolDevProxyRecordId]] = { resolve, reject, options };
      this._devProxy.web(req, res, options);
    });
  }
}
