import type http from 'node:http';

import fse from 'fs-extra';
import { watch } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer, createServerModuleRunner } from 'vite';

import { collectCss, collectCssFromBundledChunks } from './collect-css-ssr.ts';
import { renderTeleports } from './teleports.ts';

let runtimeBuildQueue: Promise<unknown> = Promise.resolve();

export interface EmbeddedSsrDevRuntimeContext {
  app: {
    projectPath: string;
    server: http.Server;
    config: { server: { globalPrefix?: string } };
  };
  siteOptions: {
    siteId: string;
    publicPath?: string;
    envServer?: Record<string, string>;
    envClient?: Record<string, string>;
    dev: {
      flavor?: string;
      projectPath?: string;
      hmrPath?: string;
    };
  };
  siteName: string;
  moduleName: string;
  siteAssetDir: string;
}

interface QuasarDevRuntimePrivateApi {
  getCtx: (options: Record<string, unknown>) => any;
  QuasarConfigFile: new (options: Record<string, unknown>) => {
    init: () => Promise<void>;
    read: () => Promise<any>;
  };
  EntryFilesGenerator: new (ctx: any) => { generate: (config: any) => void };
  quasarSsrConfig: {
    viteClient: (config: any) => Promise<any>;
    viteServer: (config: any) => Promise<any>;
  };
  getDevSsrTemplateFn: (template: string, config: any) => (context: any) => string;
}

export interface EmbeddedSsrDevRuntime {
  warmup(): Promise<void>;
  handleHttp(
    req: http.IncomingMessage,
    res: http.ServerResponse<http.IncomingMessage>,
  ): Promise<true | undefined>;
  render(options: {
    req: http.IncomingMessage;
    res: http.ServerResponse<http.IncomingMessage>;
    filename: string;
    performAction?: (data: {
      method: string;
      path: string;
      query?: object;
      body?: unknown;
      headers?: object;
    }) => Promise<unknown>;
  }): Promise<string | undefined>;
  dispose(): Promise<void>;
}

export async function createEmbeddedSsrDevRuntime(
  context: EmbeddedSsrDevRuntimeContext,
): Promise<EmbeddedSsrDevRuntime> {
  const flavor = requireFlavor(context.siteOptions.dev.flavor, context.siteOptions.siteId);
  const siteId = requireSlugPart(String(context.siteOptions.siteId), 'siteId');
  const projectPath = path.resolve(
    context.siteOptions.dev.projectPath || path.resolve(context.app.projectPath, '..', 'zova'),
  );
  const slug = `${flavor}-${siteId}`;
  const generatedRoot = path.join(projectPath, `.quasar-embedded-${slug}`);
  const cacheRoot = path.join(generatedRoot, 'cache');
  const configTempDir = path.join(generatedRoot, 'config');
  const runtimeDir = `.zova-build-embedded-${slug}`;
  const runtimeRoot = path.join(projectPath, runtimeDir);
  const configuredHmrPath = context.siteOptions.dev.hmrPath || `/__zova_hmr/${slug}`;
  const ownsGeneratedRoot = !(await fse.pathExists(generatedRoot));
  const ownsRuntimeRoot = !(await fse.pathExists(runtimeRoot));
  const privateApi = await loadQuasarPrivateApi(projectPath);
  if (!context.app.server) {
    throw new Error(
      'Embedded SSR dev runtime requires the Vona HTTP server before initialization.',
    );
  }

  const prepared = await withRuntimeEnvironment(
    {
      FLAVOR: flavor,
      META_FLAVOR: flavor,
      APPMODE: 'ssr',
      META_APP_MODE: 'ssr',
      META_MODE: 'development',
      NODE_ENV: 'development',
      DEV: 'true',
      PROD: 'false',
      SSR: 'true',
      ZOVA_RUNTIME_DIR: runtimeDir,
      ZOVA_ISOLATED: 'true',
      ZOVA_QUASAR_ROOT: generatedRoot,
      ZOVA_QUASAR_CACHE: cacheRoot,
      ZOVA_QUASAR_CONFIG_DIR: configTempDir,
      ZOVA_PROJECT_PATH: projectPath,
    },
    async () => {
      const ctx = privateApi.getCtx({
        mode: 'ssr',
        dev: true,
        rootDir: projectPath,
        bundler: 'vite',
      });
      const configFile = new privateApi.QuasarConfigFile({
        ctx,
        host: '127.0.0.1',
        port: 0,
        verifyAddress: false,
      });
      await configFile.init();
      const quasarConf = await configFile.read();
      new privateApi.EntryFilesGenerator(ctx).generate(quasarConf);
      const [clientConfig, serverConfig] = await Promise.all([
        privateApi.quasarSsrConfig.viteClient(quasarConf),
        privateApi.quasarSsrConfig.viteServer(quasarConf),
      ]);
      clientConfig.experimental = { ...(clientConfig.experimental || {}), bundledDev: true };
      if (clientConfig.server?.hmr && typeof clientConfig.server.hmr === 'object') {
        delete clientConfig.server.hmr.port;
      }
      return {
        ctx,
        quasarConf,
        clientConfig,
        serverConfig,
        clientEntryFile: ctx.appPaths.resolve.entry('client-entry.js'),
        serverEntryFile: ctx.appPaths.resolve.entry('server-entry.js'),
        templateFile: ctx.appPaths.resolve.app('index.html'),
      };
    },
  );

  const clientConfig = prepared.clientConfig;
  clientConfig.appType = 'custom';
  const effectiveHmrPath = normalizeHmrPath(configuredHmrPath, clientConfig.base);
  const viteHmrPath = stripViteBase(effectiveHmrPath, clientConfig.base);
  clientConfig.server ??= {};
  clientConfig.server.middlewareMode = true;
  clientConfig.server.hmr = {
    ...(clientConfig.server.hmr || {}),
    server: context.app.server,
    path: viteHmrPath,
  };
  const serverConfig = prepared.serverConfig;
  serverConfig.server ??= {};
  serverConfig.server.middlewareMode = true;
  serverConfig.server.hmr = false;
  serverConfig.server.ws = false;

  let viteClient: Awaited<ReturnType<typeof createServer>> | undefined;
  let viteServer: Awaited<ReturnType<typeof createServer>> | undefined;
  let runner: ReturnType<typeof createServerModuleRunner> | undefined;
  let templateWatcher: ReturnType<typeof watch> | undefined;
  let onServerFileChange: (() => void) | undefined;
  try {
    viteClient = await createServer(clientConfig);
    viteServer = await createServer(serverConfig);
    runner = createServerModuleRunner(viteServer.environments.ssr);
    let disposePromise: Promise<void> | undefined;
    let clientBundlePromise: Promise<void> | undefined;
    let serverEntryPromise: Promise<any> | undefined;
    let serverRuntimePromise: Promise<any> | undefined;
    onServerFileChange = () => {
      runner?.clearCache();
      serverEntryPromise = undefined;
      serverRuntimePromise = undefined;
    };
    viteServer.watcher.on('change', onServerFileChange);
    viteServer.watcher.on('add', onServerFileChange);
    viteServer.watcher.on('unlink', onServerFileChange);
    let renderTemplate = privateApi.getDevSsrTemplateFn(
      await fse.readFile(prepared.templateFile, 'utf8'),
      prepared.quasarConf,
    );
    templateWatcher = watch(prepared.templateFile, { persistent: false }, async event => {
      if (event !== 'change') return;
      try {
        renderTemplate = privateApi.getDevSsrTemplateFn(
          await fse.readFile(prepared.templateFile, 'utf8'),
          prepared.quasarConf,
        );
      } catch {
        // Keep the last valid template; the next request will use it while the
        // editor is writing the file.
      }
    });
    const ensureClientBundleReady = async () => {
      if (!clientBundlePromise) {
        clientBundlePromise = viteClient!
          .transformRequest(prepared.clientEntryFile)
          .then(() => undefined);
        clientBundlePromise.catch(() => {
          clientBundlePromise = undefined;
        });
      }
      await clientBundlePromise;
    };
    const ensureServerEntryReady = async () => {
      if (!serverEntryPromise) {
        serverEntryPromise = runner!.import(prepared.serverEntryFile);
        serverEntryPromise.catch(() => {
          serverEntryPromise = undefined;
        });
      }
      return await serverEntryPromise;
    };
    const ensureServerRuntimeReady = async () => {
      if (!serverRuntimePromise) {
        serverRuntimePromise = (async () => {
          const renderApp = await ensureServerEntryReady();
          await renderApp.initialize({
            ...(context.siteOptions.envServer || {}),
            ZOVA_PROJECT_PATH: projectPath,
            APP_PUBLIC_PATH: context.siteOptions.publicPath || '',
          });
          return renderApp;
        })();
        serverRuntimePromise.catch(() => {
          serverRuntimePromise = undefined;
        });
      }
      return await serverRuntimePromise;
    };

    return {
      async warmup() {
        await Promise.all([ensureClientBundleReady(), ensureServerRuntimeReady()]);
      },
      async handleHttp(req, res) {
        if (isApiPath(context.app, req.url)) return undefined;
        if (isHmrPath(req.url, effectiveHmrPath)) {
          if (!res.writableEnded) {
            res.statusCode = 404;
            res.end('Vite HMR is available only through WebSocket upgrade.');
          }
          return true;
        }
        const url = req.url;
        req.url = stripPublicPath(url || '/', context.siteOptions.publicPath);
        const isViteOwnedPath = isViteOwnedAssetPath(req.url);
        if (isViteOwnedPath) installViteResponseGuards(res);
        if (clientConfig.experimental?.bundledDev) {
          const mappedUrl = mapBundledClientEntryUrl(
            req.url,
            projectPath,
            prepared.clientEntryFile,
          );
          const isBundledVirtualAsset = mappedUrl !== req.url && mappedUrl.startsWith('/assets/');
          const isBundledRuntimeAsset =
            isBundledVirtualAsset ||
            req.url === '/@vite/client' ||
            req.url === '/bundledDevClient.mjs' ||
            req.url === '/@rolldown/experimental-runtime.mjs' ||
            req.url.startsWith('/assets/');
          req.url = mappedUrl;
          if (isBundledRuntimeAsset) {
            // Full Bundle Dev emits the facade and its hashed chunks lazily. Build
            // the entry before serving a virtual asset, otherwise the first
            // browser request can fall through to the SSR HTML renderer.
            await ensureClientBundleReady();
          }
        }
        // Vite's bundled-dev memory-file middleware writes the body without
        // changing the status code. Vona initializes unmatched paths as 404,
        // so reset it before handing the request to Vite.
        if (clientConfig.experimental?.bundledDev) res.statusCode = 200;
        await new Promise<void>((resolve, reject) => {
          let settled = false;
          const settle = (error?: unknown) => {
            if (settled) return;
            settled = true;
            res.removeListener('finish', onFinish);
            res.removeListener('close', onClose);
            res.removeListener('error', onError);
            if (error) reject(error);
            else resolve();
          };
          const onFinish = () => settle();
          const onClose = () => settle();
          const onError = (error: unknown) => settle(error);
          res.once('finish', onFinish);
          res.once('close', onClose);
          res.once('error', onError);
          viteClient!.middlewares.handle(req, res, err => {
            req.url = url;
            if (isViteOwnedPath && !res.writableEnded && !res.destroyed) {
              res.statusCode = err ? 500 : 404;
              res.end();
              settle();
              return;
            }
            settle(err);
          });
          if (res.writableEnded || res.destroyed) settle();
        });
        req.url = url;
        // Vite-owned paths must never fall through to the SSR HTML renderer.
        // In particular, /@vite/lazy is asynchronous and can still be writing
        // its response after calling next(); letting Vona render HTML here
        // races Vite's later setHeader/end and causes ERR_HTTP_HEADERS_SENT.
        return isViteOwnedPath ? true : res.writableEnded || res.destroyed ? true : undefined;
      },

      async render({ req, res, filename, performAction }) {
        if (isApiPath(context.app, req.url) || isHmrPath(req.url, effectiveHmrPath))
          return undefined;
        const renderApp = await ensureServerRuntimeReady();
        const envClient = {
          ...(context.siteOptions.envClient || {}),
          APP_PUBLIC_PATH: context.siteOptions.publicPath || '',
        };
        const ssrContext: any = {
          req,
          res,
          performAction,
          state: {
            envClient,
            pagePathFull: stripPublicPath(req.url || '/', context.siteOptions.publicPath),
            pagePath: filename,
          },
          _meta: {},
          rendered(error: unknown) {
            this._renderedError = error;
          },
          onRendered(fn: Function) {
            (this._onRenderedList ||= []).push(fn);
          },
          _onRenderedList: [],
        };
        let renderAppInstance: any;
        let renderedError: unknown;
        let renderedFlushed = false;
        try {
          renderAppInstance = await renderApp.default(ssrContext);
          let runtimePageContent = '';
          let renderToStringError: unknown;
          try {
            runtimePageContent = await renderApp.renderToString(renderAppInstance, ssrContext);
          } catch (error) {
            renderToStringError = error;
          }
          renderedError = ssrContext._meta.renderError ?? renderToStringError;
          for (const fn of ssrContext._onRenderedList) fn(renderedError);
          ssrContext.rendered(renderedError);
          renderedFlushed = true;
          if (renderedError) {
            if (renderedError instanceof Error) throw renderedError;
            return renderedError as string;
          }
          ssrContext._meta.endingHeadTags ||= '';
          const moduleGraph = viteServer!.environments.ssr?.moduleGraph || viteServer!.moduleGraph;
          const entryModule = moduleGraph.getModuleById(
            prepared.serverEntryFile.replaceAll('\\', '/'),
          );
          if (entryModule) {
            ssrContext._meta.endingHeadTags += collectCss(
              [entryModule, ...(ssrContext.modules || [])]
                .map((item: any) =>
                  typeof item === 'string'
                    ? moduleGraph.getModuleById(path.resolve(item).replaceAll('\\', '/'))
                    : item,
                )
                .filter(Boolean),
            );
          }
          const clientModuleGraph =
            (viteClient as any).environments?.client?.moduleGraph ??
            (viteClient as any).moduleGraph;
          if (clientModuleGraph) {
            await ensureClientBundleReady();
            const clientEntryModule = clientModuleGraph.getModuleById(
              prepared.clientEntryFile.replaceAll('\\', '/'),
            );
            if (clientEntryModule) {
              ssrContext._meta.endingHeadTags += collectCss([clientEntryModule]);
            }
            if (clientConfig.experimental?.bundledDev) {
              const bundledDev = (viteClient as any).environments?.client?.bundledDev;
              const chunk = bundledDev?.facadeToChunk?.get(prepared.clientEntryFile);
              const source = chunk ? bundledDev?.memoryFiles?.get(chunk)?.source : undefined;
              if (chunk && typeof source === 'string') {
                ssrContext._meta.endingHeadTags += collectCssFromBundledChunks(
                  bundledDev.memoryFiles,
                  chunk,
                );
              }
            }
          }
          const html = await viteClient!.transformIndexHtml(
            req.url || '/',
            renderTemplate(ssrContext),
            req.url || '/',
          );
          return html.replace(
            '<!-- quasar:entry-point -->',
            `<div id="q-app">${runtimePageContent}</div>${renderTeleports(ssrContext.teleports)}`,
          );
        } catch (error) {
          renderedError = error;
          throw error;
        } finally {
          if (!renderedFlushed) {
            for (const fn of ssrContext._onRenderedList) fn(renderedError);
            ssrContext.rendered(renderedError);
          }
          ssrContext.modules?.clear?.();
          ssrContext.state = undefined;
          ssrContext.stateDefer = undefined;
          ssrContext.performAction = undefined;
          ssrContext.rendered = undefined;
          ssrContext._meta = undefined;
          ssrContext._onRenderedList.length = 0;
          renderAppInstance = undefined;
        }
      },

      async dispose() {
        disposePromise ??= (async () => {
          const currentRunner = runner;
          const currentServer = viteServer;
          const currentClient = viteClient;
          runner = undefined;
          viteServer = undefined;
          viteClient = undefined;
          if (currentServer && onServerFileChange) {
            currentServer.watcher.off('change', onServerFileChange);
            currentServer.watcher.off('add', onServerFileChange);
            currentServer.watcher.off('unlink', onServerFileChange);
          }
          onServerFileChange = undefined;
          templateWatcher?.close();
          templateWatcher = undefined;
          await Promise.allSettled([
            currentRunner?.close?.(),
            currentServer?.close(),
            currentClient?.close(),
          ]);
          await cleanupOwnedRuntimeDirs(
            ownsGeneratedRoot,
            ownsRuntimeRoot,
            generatedRoot,
            runtimeRoot,
          );
        })();
        await disposePromise;
      },
    };
  } catch (error) {
    templateWatcher?.close();
    await runner?.close?.().catch(() => {});
    await viteServer?.close().catch(() => {});
    await viteClient?.close().catch(() => {});
    await cleanupOwnedRuntimeDirs(ownsGeneratedRoot, ownsRuntimeRoot, generatedRoot, runtimeRoot);
    throw error;
  }
}

function requireFlavor(flavor: string | undefined, siteId: string) {
  if (!flavor || !/^[\w-]+$/.test(flavor)) {
    throw new Error(`Embedded SSR dev runtime requires a valid flavor for site ${siteId}.`);
  }
  return flavor;
}

function requireSlugPart(value: string, label: string) {
  if (!value || !/^[\w-]+$/.test(value)) {
    throw new Error(`Embedded SSR dev runtime requires a slug-safe ${label}: ${value}.`);
  }
  return value;
}

function isApiPath(app: EmbeddedSsrDevRuntimeContext['app'], url: string | undefined) {
  const pathname = new URL(url || '/', 'http://embedded.local').pathname;
  const prefix = app.config.server.globalPrefix;
  return !!prefix && (pathname === prefix || pathname.startsWith(`${prefix.replace(/\/$/, '')}/`));
}

function isHmrPath(url: string | undefined, hmrPath: string) {
  const pathname = new URL(url || '/', 'http://embedded.local').pathname.replace(/\/$/, '') || '/';
  const expected = new URL(hmrPath, 'http://embedded.local').pathname.replace(/\/$/, '') || '/';
  return pathname === expected;
}

function isViteOwnedAssetPath(url: string | undefined) {
  const pathname = new URL(url || '/', 'http://embedded.local').pathname;
  return (
    pathname === '/@vite/lazy' ||
    pathname.startsWith('/@vite/lazy_') ||
    pathname === '/@vite/client' ||
    pathname === '/bundledDevClient.mjs' ||
    pathname === '/@rolldown/experimental-runtime.mjs' ||
    pathname.startsWith('/@rolldown/') ||
    pathname.startsWith('/assets/')
  );
}

const SymbolViteResponseGuards = Symbol('SymbolViteResponseGuards');

function installViteResponseGuards(res: http.ServerResponse<http.IncomingMessage>) {
  const response = res as http.ServerResponse<http.IncomingMessage> & {
    [SymbolViteResponseGuards]?: boolean;
  };
  if (response[SymbolViteResponseGuards]) return;
  response[SymbolViteResponseGuards] = true;

  const originalSetHeader = res.setHeader.bind(res);
  res.setHeader = ((name: string, value: number | string | string[]) => {
    if (res.headersSent || res.destroyed || res.writableEnded) return res;
    return originalSetHeader(name, value);
  }) as typeof res.setHeader;

  const originalWriteHead = res.writeHead.bind(res) as (...args: any[]) => typeof res;
  res.writeHead = ((statusCode: number, ...args: any[]) => {
    if (res.headersSent || res.destroyed || res.writableEnded) return res;
    return originalWriteHead(statusCode, ...args);
  }) as typeof res.writeHead;

  const originalWrite = res.write.bind(res) as (...args: any[]) => boolean;
  res.write = ((...args: any[]) => {
    if (res.destroyed || res.writableEnded) return false;
    return originalWrite(...args);
  }) as typeof res.write;

  const originalEnd = res.end.bind(res) as (...args: any[]) => typeof res;
  res.end = ((...args: any[]) => {
    if (res.destroyed || res.writableEnded) return res;
    return originalEnd(...args);
  }) as typeof res.end;
}

function normalizeHmrPath(hmrPath: string, base: string | undefined) {
  const basePath = normalizePathname(base);
  const configuredPath = normalizePathname(hmrPath);
  if (
    basePath !== '/' &&
    (configuredPath === basePath || configuredPath.startsWith(`${basePath}/`))
  ) {
    return configuredPath;
  }
  return path.posix.join(basePath, configuredPath);
}

function stripViteBase(hmrPath: string, base: string | undefined) {
  const basePath = normalizePathname(base);
  if (basePath === '/') return hmrPath;
  return hmrPath === basePath
    ? '/'
    : hmrPath.startsWith(`${basePath}/`)
      ? hmrPath.slice(basePath.length)
      : hmrPath;
}

function normalizePathname(value: string | undefined) {
  const pathname = value && value !== './' ? value : '/';
  return `/${pathname}`.replace(/\/+/g, '/').replace(/\/$/, '') || '/';
}

async function cleanupOwnedRuntimeDirs(
  ownsGeneratedRoot: boolean,
  ownsRuntimeRoot: boolean,
  generatedRoot: string,
  runtimeRoot: string,
) {
  if (ownsRuntimeRoot) await fse.remove(runtimeRoot);
  if (ownsGeneratedRoot) await fse.remove(generatedRoot);
}

function stripPublicPath(url: string, publicPath?: string) {
  if (!publicPath) return url;
  const prefix = `/${publicPath.replace(/^\/+|\/+$/g, '')}`;
  return url === prefix ? '/' : url.startsWith(`${prefix}/`) ? url.slice(prefix.length) : url;
}

function mapBundledClientEntryUrl(url: string, projectPath: string, clientEntryFile: string) {
  const parsed = new URL(url || '/', 'http://embedded.local');
  const entryPath = `/${path.relative(projectPath, clientEntryFile).replaceAll(path.sep, '/')}`;
  const entryDir = path.posix.dirname(entryPath);
  if (parsed.pathname === entryPath) {
    parsed.pathname = '/assets/client-entry.js';
  } else if (parsed.pathname.startsWith(`${entryDir}/`)) {
    parsed.pathname = `/assets/${parsed.pathname.slice(entryDir.length + 1)}`;
  } else {
    const virtualAsset = parsed.pathname.match(/^\/\.quasar-embedded-[^/]+\/dev-ssr\/(.+)$/);
    if (!virtualAsset) return url;
    parsed.pathname = `/assets/${virtualAsset[1]}`;
  }
  return `${parsed.pathname}${parsed.search}`;
}

async function loadQuasarPrivateApi(projectPath: string): Promise<QuasarDevRuntimePrivateApi> {
  try {
    const projectRequire = createRequire(
      pathToFileURL(path.join(projectPath, 'package.json')).href,
    );
    let packageJson: string;
    try {
      packageJson = projectRequire.resolve('@cabloy/quasar-app-vite/package.json');
    } catch {
      packageJson = projectRequire.resolve('@quasar/app-vite/package.json');
    }
    const packageRoot = path.dirname(packageJson);
    const importFile = async (relative: string) =>
      await import(pathToFileURL(path.join(packageRoot, relative)).href);
    const [
      { getCtx },
      { QuasarConfigFile },
      { EntryFilesGenerator },
      { quasarSsrConfig },
      htmlTemplate,
    ] = await Promise.all([
      importFile('lib/utils/get-ctx.js'),
      importFile('lib/quasar-config-file.js'),
      importFile('lib/entry-files-generator.js'),
      importFile('lib/modes/ssr/ssr-config.js'),
      importFile('lib/utils/html-template.js'),
    ]);
    if (
      !getCtx ||
      !QuasarConfigFile ||
      !EntryFilesGenerator ||
      !quasarSsrConfig?.viteClient ||
      !htmlTemplate?.getDevSsrTemplateFn
    ) {
      throw new Error('Missing embedded SSR devserver API');
    }
    return {
      getCtx,
      QuasarConfigFile,
      EntryFilesGenerator,
      quasarSsrConfig,
      getDevSsrTemplateFn: htmlTemplate.getDevSsrTemplateFn,
    };
  } catch (error) {
    throw new Error(
      'Embedded SSR dev runtime requires compatible @cabloy/quasar-app-vite private APIs.',
      { cause: error },
    );
  }
}

async function withRuntimeEnvironment<T>(
  overrides: Record<string, string>,
  task: () => Promise<T>,
) {
  let resolveQueue!: (value?: unknown) => void;
  const previous = runtimeBuildQueue;
  runtimeBuildQueue = new Promise(resolve => (resolveQueue = resolve));
  await previous;
  const snapshot = new Map(Object.entries(process.env));
  try {
    for (const [key, value] of Object.entries(overrides)) {
      process.env[key] = value;
    }
    return await task();
  } finally {
    for (const key of Object.keys(process.env)) {
      if (!snapshot.has(key)) delete process.env[key];
    }
    for (const [key, value] of snapshot) {
      process.env[key] = value;
    }
    resolveQueue();
  }
}
