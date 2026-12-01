import type { CallToolResult, Tool } from '@modelcontextprotocol/server';
import type { Constructable, VonaApplication } from 'vona';
import type {
  IControllerToolEntry,
  IControllerToolIdentity,
  TypeControllerToolContractSection,
} from 'vona-module-a-ssr';
import type { TypeMcpScope } from 'vona-module-mcp-auth';

import { fromJsonSchema, ProtocolError, Server } from '@modelcontextprotocol/server';
import { runWithZodQueryCoercion } from 'vona';
import {
  ControllerToolAccessError,
  ControllerToolInputError,
  createControllerToolCatalog,
  resourcePageLinksTargetActions,
} from 'vona-module-a-ssr';
import { recordResourceNameToRoutePath } from 'vona-module-a-web';
import { isMcpScope } from 'vona-module-mcp-auth';

import type { IResourcePageLink, IResourcePageLinkRequest } from './resourcePageLinks.ts';

import { toolContract, toolContractName } from './controllerToolContract.ts';
import {
  beginToolCall,
  recordToolCall,
  recordToolCallWithQuerySummary,
} from './controllerToolDiagnostics.ts';
import {
  resourcePageLinksResult,
  resourcePageLinksTool,
  resourcePageLinksToolName,
  resolveResourcePageLinks,
} from './resourcePageLinks.ts';

export type { IControllerToolDiagnostic, IControllerToolIdentity } from 'vona-module-a-ssr';

export interface IControllerToolCatalogEntry extends IControllerToolIdentity {
  name: string;
  controllerSummary: string;
  summary: string;
  description: string;
  readOnly: boolean;
}

export interface IControllerToolServerOptions {
  /** Explicit enabled Site boundary; absence is never an all-Sites registry. */
  ssrSiteId?: string;
  includeTool?(identity: IControllerToolIdentity): boolean;
  isToolVisible?(identity: IControllerToolIdentity, controller: Constructable): Promise<boolean>;
  /** Exact consented bindings, not names alone or a dynamic include expression. */
  toolAccess?: ReadonlyArray<IControllerToolIdentity & { name: string }>;
  toolAccessReadOnly?: boolean;
  logout?(): Promise<void>;
}

const logoutName = 'cabloy_logout';
const logoutTool: Tool = {
  name: logoutName,
  description:
    'Call only when the user explicitly asks to log out of this MCP server or revoke its current authorization. Revokes the credential used for this request, including OAuth refresh capability. All connections sharing that authorization or personal access token lose access; independent authorizations remain unchanged. Does not close the conversation, clear client credentials or history, or log out of the website. Reconnect requires a new authorization or personal access token.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  outputSchema: {
    type: 'object',
    properties: { loggedOut: { type: 'boolean', const: true }, message: { type: 'string' } },
    required: ['loggedOut', 'message'],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
};

function failure(message: string): CallToolResult {
  return { isError: true, content: [{ type: 'text', text: message }] };
}

/** Opt-in mapping only; every call retains the ordinary Action authorization boundary. */
export async function createControllerToolServer(
  app: VonaApplication,
  scope?: TypeMcpScope,
  serverOptions: IControllerToolServerOptions = {},
) {
  if (!isMcpScope(scope) || (scope.startsWith('mcp:custom:') && !serverOptions.toolAccess)) {
    throw new Error('MCP authorization scope required');
  }
  const catalog = await createControllerToolCatalog(app, {
    ssrSiteId: serverOptions.ssrSiteId,
    usage: 'mcp',
    includeTool: serverOptions.includeTool,
    isToolVisible: serverOptions.isToolVisible,
    reservedNames: [resourcePageLinksToolName, logoutName],
    formatDescription(description, { standardCrudUpdate, hasQuery }) {
      if (standardCrudUpdate) {
        description +=
          '\n\nFull CRUD update, not patch: use cabloy-mcp-mutations and read the current resource first.';
      }
      if (hasQuery) description += '\n\nUse the cabloy-mcp-query Skill for this query.';
      return description;
    },
  });
  const { tools, diagnostics, ssrSiteOptions } = catalog;
  return runWithZodQueryCoercion(true, () => {
    const work = new Set<Promise<unknown>>();
    function track<T>(fn: () => Promise<T>): Promise<T> {
      const pending = Promise.resolve().then(() => runWithZodQueryCoercion(true, fn));
      work.add(pending);
      void pending.then(
        () => work.delete(pending),
        () => work.delete(pending),
      );
      return pending;
    }
    const bindingKey = (name: string, identity: IControllerToolIdentity) =>
      JSON.stringify([name, identity.controller, identity.action]);
    const exactTools = new Set(serverOptions.toolAccess?.map(tool => bindingKey(tool.name, tool)));
    const allowed = (item: IControllerToolEntry) =>
      scope === 'mcp:all' ||
      (scope === 'mcp:read'
        ? item.readOnly
        : exactTools.has(bindingKey(item.declaration.name, item.identity)) &&
          (!serverOptions.toolAccessReadOnly || item.readOnly));
    async function visibleTools() {
      try {
        return await catalog.visibleTools(allowed);
      } catch (error) {
        if (error instanceof ControllerToolAccessError)
          throw new ProtocolError(-32603, error.message);
        throw new ProtocolError(-32603, 'Tool discovery failed');
      }
    }
    async function targetVisible(item: IControllerToolEntry) {
      return catalog.visibleTool(item.declaration.name, allowed);
    }
    const logoutInputCheck = fromJsonSchema(
      logoutTool.inputSchema as Parameters<typeof fromJsonSchema>[0],
    )['~standard'];
    const contractInputCheck = fromJsonSchema(
      toolContract.inputSchema as Parameters<typeof fromJsonSchema>[0],
    )['~standard'];
    const resourcePageLinksInputCheck = fromJsonSchema(
      resourcePageLinksTool.inputSchema as Parameters<typeof fromJsonSchema>[0],
    )['~standard'];
    const env = app.meta.env;
    const server = new Server(
      {
        name: env.APP_NAME?.trim() || 'cabloy-mcp-actions',
        version: env.APP_VERSION?.trim() || '0.1.0',
      },
      { capabilities: { tools: {} } },
    );
    server.setRequestHandler('tools/list', () =>
      track(async () => {
        const visible = await visibleTools();
        const resourceTools = visible.filter(item => item.resource);
        return {
          tools: [
            ...visible.map(item => ({
              ...item.declaration,
              annotations: {
                readOnlyHint: item.readOnly,
                ...(item.readOnly ? { destructiveHint: false } : {}),
              },
            })),
            ...(visible.length ? [toolContract] : []),
            ...(resourceTools.length ? [resourcePageLinksTool] : []),
            ...(serverOptions.logout ? [logoutTool] : []),
          ],
        };
      }),
    );
    server.setRequestHandler('tools/call', request =>
      track(async () => {
        if (!app.ctx) throw new ProtocolError(-32603, 'Request context required');
        const contractCall = request.params.name === toolContractName;
        const resourcePageLinksCall = request.params.name === resourcePageLinksToolName;
        const logoutCall = request.params.name === logoutName && serverOptions.logout;
        const tool = tools.get(request.params.name);
        const admitted = tool && allowed(tool);
        const diagnostic = beginToolCall(
          logoutCall
            ? logoutName
            : contractCall
              ? toolContractName
              : resourcePageLinksCall
                ? resourcePageLinksToolName
                : admitted
                  ? tool.declaration.name
                  : 'unavailable',
        );
        recordToolCall(app, diagnostic, 'received');
        try {
          if (logoutCall) {
            if ((await logoutInputCheck.validate(request.params.arguments ?? {})).issues) {
              diagnostic.outcome = 'invalid_arguments';
              throw new ProtocolError(-32602, 'Invalid tool arguments');
            }
            recordToolCall(app, diagnostic, 'dispatch');
            try {
              await logoutCall();
            } catch {
              return failure('Logout could not be confirmed. Reconnect if access is required.');
            }
            const structuredContent = {
              loggedOut: true,
              message:
                'Current MCP authorization revoked. All connections sharing it lose access. Reconnect with a new authorization or personal access token.',
            };
            diagnostic.outcome = 'success';
            return {
              content: [{ type: 'text' as const, text: JSON.stringify(structuredContent) }],
              structuredContent,
            };
          }
          if (resourcePageLinksCall) {
            const args = request.params.arguments ?? {};
            if ((await resourcePageLinksInputCheck.validate(args)).issues) {
              diagnostic.outcome = 'invalid_arguments';
              throw new ProtocolError(-32602, 'Invalid tool arguments');
            }
            const source = tools.get(args.sourceTool as string);
            if (!source || !source.resource || !allowed(source) || !(await targetVisible(source))) {
              diagnostic.outcome = 'unavailable';
              throw new ProtocolError(-32602, 'Tool unavailable');
            }
            const requests = args.links as IResourcePageLinkRequest[];
            const routePathInfo = recordResourceNameToRoutePath[source.resource];
            if (!routePathInfo) {
              diagnostic.outcome = 'unavailable';
              throw new ProtocolError(-32602, 'Tool unavailable');
            }
            const resolved: IResourcePageLink[] = [];
            for (const requestItem of requests) {
              const action = resourcePageLinksTargetActions[requestItem.page];
              const target = action
                ? tools.get(
                    [...tools.entries()].find(
                      ([, candidate]) =>
                        candidate.resource === source.resource &&
                        candidate.identity.action === action,
                    )?.[0] ?? '',
                  )
                : undefined;
              if (!target || !allowed(target) || !(await targetVisible(target))) continue;
              try {
                resolved.push(
                  resolveResourcePageLinks({
                    protocol: app.util.protocol,
                    host: app.util.host,
                    publicPath: String(ssrSiteOptions.publicPath),
                    businessResource: source.resource,
                    requests: [requestItem],
                  })[0],
                );
              } catch {
                diagnostic.outcome = 'invalid_arguments';
                throw new ProtocolError(-32602, 'Invalid tool arguments');
              }
            }
            if (!resolved.length) {
              diagnostic.outcome = 'success';
              return resourcePageLinksResult({
                sourceTool: source.declaration.name,
                resource: source.resource,
                links: [],
              });
            }
            diagnostic.outcome = 'success';
            return resourcePageLinksResult({
              sourceTool: source.declaration.name,
              resource: source.resource,
              links: resolved,
            });
          }
          if (contractCall) {
            const args = request.params.arguments ?? {};
            if ((await contractInputCheck.validate(args)).issues) {
              diagnostic.outcome = 'invalid_arguments';
              throw new ProtocolError(-32602, 'Invalid tool arguments');
            }
            const structuredContent = await catalog.describe(
              args.tool as string,
              args.section as TypeControllerToolContractSection | undefined,
              allowed,
            );
            if (!structuredContent) {
              diagnostic.outcome = 'unavailable';
              throw new ProtocolError(-32602, 'Tool unavailable');
            }
            diagnostic.outcome = 'success';
            return {
              content: [{ type: 'text' as const, text: JSON.stringify(structuredContent) }],
              structuredContent,
            };
          }
          if (!admitted) {
            diagnostic.outcome = 'unavailable';
            throw new ProtocolError(-32602, 'Tool unavailable');
          }
          const result = await tool.call(request.params.arguments ?? {}, {
            onDispatch: queries =>
              recordToolCallWithQuerySummary(app, diagnostic, 'dispatch', queries),
          });
          if (!result.ok) {
            if (result.resourceNotFound) diagnostic.outcome = 'resource_not_found';
            return {
              ...failure(result.message),
              ...(result.rateLimit ? { _meta: { 'cabloy/rateLimit': result.rateLimit } } : {}),
            };
          }
          diagnostic.outcome = 'success';
          return {
            content: [{ type: 'text' as const, text: JSON.stringify(result.data) }],
            structuredContent: result.data,
          };
        } catch (error) {
          if (error instanceof ControllerToolInputError) {
            diagnostic.outcome = 'invalid_arguments';
            throw new ProtocolError(-32602, error.message, error.data);
          }
          if (error instanceof ControllerToolAccessError) {
            throw new ProtocolError(-32603, error.message);
          }
          if (admitted && error instanceof ProtocolError && error.code === -32602) {
            diagnostic.outcome = 'invalid_arguments';
          }
          throw error;
        } finally {
          recordToolCall(app, diagnostic, 'settled');
        }
      }),
    );
    return Object.assign(server, {
      diagnostics,
      async catalog(): Promise<IControllerToolCatalogEntry[]> {
        return (await visibleTools()).map(item => ({
          ...item.identity,
          name: item.declaration.name,
          controllerSummary: item.controllerSummary,
          summary: item.summary,
          description: item.declaration.description,
          readOnly: item.readOnly,
        }));
      },
      async settleWork() {
        while (work.size) await Promise.allSettled([...work]);
      },
    });
  });
}
