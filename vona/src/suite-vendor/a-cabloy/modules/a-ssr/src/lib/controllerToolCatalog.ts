import type { Constructable, VonaApplication } from 'vona';
import type { IValidationFailureCapture } from 'vona-module-a-executor';
import type { IMcpToolOptions } from 'vona-module-a-openapiutils';
import type { IAnalysisPolicy, IQueryPolicy, TypeAnalysisMode } from 'vona-module-a-orm';

import { appMetadata, runWithZodQueryCoercion } from 'vona';
import { SymbolMcpOptions } from 'vona-module-a-openapiutils';
import { checkQueryBudget, PublicQueryError, validateQuery } from 'vona-module-a-orm';
import { RateLimitError, RateLimitUnavailableError } from 'vona-module-a-ratelimit';
import { getCacheControllerRoutes, recordResourceNameToRoutePath } from 'vona-module-a-web';
import z from 'zod';

import type { IDecoratorSsrSiteOptions } from '../types/ssrSite.ts';
import type { TypeControllerToolContractSection } from './controllerToolContract.ts';
import type { IControllerQueryCapability } from './controllerToolQuery.ts';
import type { IControllerToolObjectSchema, ToolSchema } from './controllerToolSchema.ts';

import { compactToolSchema, queryRepairHint, toolContractName } from './controllerToolContract.ts';
import { summarizeToolQueries } from './controllerToolDiagnostics.ts';
import { compileControllerToolSchema } from './controllerToolJsonSchema.ts';
import { controllerToolQuery } from './controllerToolQuery.ts';
import {
  closeMutationInputSchema,
  isPrimitiveSchema,
  normalizeDateTransport,
  resolveSchema,
  serializeDateTransport,
  strictInputSchema,
  toolSchema,
  UnsupportedActionContract,
} from './controllerToolSchema.ts';
import { toolValidationData } from './controllerToolValidation.ts';

export interface IControllerToolDiagnostic {
  controller: string;
  action: string;
  reason: string;
}

export interface IControllerToolIdentity {
  controller: string;
  action: string;
}

export interface IControllerToolCatalogOptions {
  /** Explicit, enabled site ID under the current request's instance and host. */
  ssrSiteId?: string;
  usage: NonNullable<IMcpToolOptions['usage']>;
  includeTool?(identity: IControllerToolIdentity): boolean;
  isToolVisible?(identity: IControllerToolIdentity, controller: Constructable): Promise<boolean>;
  /** Additional names owned by the consumer, not Controller Actions. */
  reservedNames?: readonly string[];
  formatDescription?(
    description: string,
    hints: { standardCrudUpdate: boolean; hasQuery: boolean },
  ): string;
}

export interface IControllerToolDeclaration {
  name: string;
  description: string;
  inputSchema: IControllerToolObjectSchema;
  outputSchema: IControllerToolObjectSchema;
}

export interface IControllerToolCallOptions {
  beforeDispatch?(): void;
  onDispatch?(queries: () => ReturnType<typeof summarizeToolQueries>): void;
}

export type TypeControllerToolCallResult =
  | { ok: true; data: Record<string, unknown> }
  | {
      ok: false;
      message: string;
      rateLimit?: RateLimitError['errors'] | RateLimitUnavailableError['errors'];
      resourceNotFound?: true;
    };

export class ControllerToolInputError extends Error {
  constructor(
    public readonly data?:
      | ReturnType<typeof toolValidationData>
      | { queryCode: string; path: string; hint: string },
  ) {
    super('Invalid tool arguments');
  }
}

export class ControllerToolAccessError extends Error {}

export interface IControllerToolEntry {
  identity: IControllerToolIdentity;
  controller: Constructable;
  controllerSummary: string;
  summary: string;
  displayLabel?: string;
  declaration: IControllerToolDeclaration;
  readOnly: boolean;
  queryCapabilities: IControllerQueryCapability[];
  inputContract: ToolSchema;
  outputContract: ToolSchema;
  compactPaths: { input: string[][]; output: string[][] };
  resource?: string;
  standardCrudUpdate: boolean;
  resourceMutationOperation?: 'create' | 'update' | 'delete';
  /** Native JSON body location in the tool input: root when flat, otherwise `body`. */
  bodyArgumentPath?: [] | ['body'];
  /** Check native query limits and exact input schema without calling the Action. */
  validate(args: Record<string, unknown>): Promise<void>;
  /** Revalidate, then dispatch through ordinary Action guards, pipes and interceptors. */
  call(
    args: Record<string, unknown>,
    options?: IControllerToolCallOptions,
  ): Promise<TypeControllerToolCallResult>;
}

function objectValidator(schema: z.ZodType): z.ZodObject | undefined {
  if (schema instanceof z.ZodObject) return schema;
  if (
    schema instanceof z.ZodOptional ||
    schema instanceof z.ZodNullable ||
    schema instanceof z.ZodDefault
  ) {
    return objectValidator(schema.unwrap() as z.ZodType);
  }
  return undefined;
}

/** Project opted-in Controller Actions for one consumer under an enabled SSR Site. */
export async function createControllerToolCatalog(
  app: VonaApplication,
  options: IControllerToolCatalogOptions,
) {
  const { ssrSiteId, usage } = options;
  const audience = usage === 'mcp' ? 'MCP' : 'Chat';
  const ssrSite = ssrSiteId
    ? app
        .scope('a-ssr')
        .service.ssr.getSitesEnabled()
        .find(site => (site.beanOptions.options as IDecoratorSsrSiteOptions).siteId === ssrSiteId)
    : undefined;
  if (!ssrSite) {
    throw new Error(`Enabled ${audience} SSR Site required`);
  }
  const registeredSites = new Set<string>(
    Object.values(app.bean.onion.ssrSite.onionsNormal).map(site => site.name),
  );
  const ssrSiteOptions = ssrSite.beanOptions.options as IDecoratorSsrSiteOptions;
  return runWithZodQueryCoercion(true, async () => {
    const tools = new Map<string, IControllerToolEntry>();
    const diagnostics: IControllerToolDiagnostic[] = [];
    const routes = getCacheControllerRoutes(app);
    for (const controller of app.bean.onion.controller.getOnionsEnabledCached()) {
      for (const route of routes[controller.beanOptions.beanFullName] ?? []) {
        const declaration = appMetadata.getOwnMetadata<IMcpToolOptions>(
          SymbolMcpOptions,
          route.controller.prototype,
          route.action,
        );
        if (!declaration || (declaration.usage !== undefined && declaration.usage !== usage))
          continue;
        // Validate declarations even when another Site is selected. Site exclusion must
        // happen before public-name collisions or schema compilation can cross boundaries.
        const sites = declaration.ssrSites as unknown;
        if (
          sites !== undefined &&
          (!Array.isArray(sites) ||
            !sites.length ||
            sites.some(site => typeof site !== 'string' || !registeredSites.has(site)) ||
            new Set(sites).size !== sites.length)
        ) {
          throw new Error(
            `Invalid ${audience} tool ssrSites: ${controller.beanOptions.beanFullName}#${route.action}`,
          );
        }
        if (Array.isArray(sites) && !sites.includes(ssrSite.name)) continue;
        const identity = { controller: controller.beanOptions.beanFullName, action: route.action };
        if (options.includeTool && !options.includeTool({ ...identity })) continue;
        const name =
          declaration.name ??
          `${controller.beanOptions.beanFullName.replace('.controller.', '_').replace(/[^\w-]/g, '_')}_${route.action}`;
        if (
          !/^[\w-]{1,128}$/.test(name) ||
          tools.has(name) ||
          name === toolContractName ||
          options.reservedNames?.includes(name)
        ) {
          throw new Error(`Invalid or duplicate ${audience} tool name: ${name}`);
        }
        try {
          const contract = app
            .scope('a-openapi')
            .service.openapi.getControllerActionContract(route.controller, route.action);
          if (
            contract.contentType !== 'application/json' ||
            (contract.openapiOptions?.httpCode !== undefined &&
              contract.openapiOptions.httpCode !== 200)
          ) {
            throw new UnsupportedActionContract('Only JSON/200 Actions are supported');
          }
          if (typeof contract.openapiOptions?.bodySchemaWrapper === 'function') {
            throw new UnsupportedActionContract('Custom response wrappers are not supported');
          }
          if (
            contract.request.headers ||
            contract.argsMeta.some(
              arg =>
                arg.extractValue ||
                ['request', 'response', 'rawBody', 'field', 'fields', 'file', 'files'].includes(
                  arg.type,
                ),
            )
          ) {
            throw new UnsupportedActionContract(
              'Native, upload or header bindings are not supported',
            );
          }
          // Filter pipe factories carry the native policy resolved from the DTO. Do not
          // reconstruct business limits from a second transport-specific configuration.
          const queryBindings = contract.argsMeta.flatMap(arg =>
            arg.pipes.flatMap(pipe => {
              const info = pipe() as {
                pipeName: string;
                options?: {
                  query?: IQueryPolicy;
                  analysis?: IAnalysisPolicy;
                  analysisMode?: TypeAnalysisMode;
                };
              };
              return info.pipeName === 'a-web:filter' && info.options?.query
                ? [
                    {
                      type: arg.type === 'param' ? 'params' : arg.type,
                      field: arg.field,
                      ...info.options,
                      query: info.options.query,
                    },
                  ]
                : [];
            }),
          );
          const document = await app.bean.openapi.generateJsonOfControllerAction(
            route.controller,
            route.action,
            'V31',
            { includeExcluded: true, schemaTarget: 'mcp' },
          );
          const operation = Object.values(document.paths ?? {})
            .map(path => (path as any)?.[route.routeMethod])
            .find(Boolean);
          if (!operation)
            throw new UnsupportedActionContract('Action has no representable operation');
          const schemas = (document.components?.schemas ?? {}) as Record<string, ToolSchema>;
          const locations: Record<string, ToolSchema> = {};
          for (const parameter of operation.parameters ?? []) {
            if (!['path', 'query'].includes(parameter.in)) {
              throw new UnsupportedActionContract(
                'Only path, query and JSON body inputs are supported',
              );
            }
            const location = parameter.in === 'path' ? 'params' : 'query';
            const group = (locations[location] ??= {
              type: 'object',
              properties: {},
              required: [],
              additionalProperties: false,
            });
            group.properties[parameter.name] =
              parameter.in === 'path'
                ? { allOf: [parameter.schema, { not: { const: '' } }] }
                : parameter.schema;
            if (parameter.required) group.required.push(parameter.name);
          }
          if (operation.requestBody) {
            const body = operation.requestBody.content?.['application/json']?.schema;
            if (!body) throw new UnsupportedActionContract('JSON body required');
            locations.body = body;
          }
          const keys = Object.keys(locations);
          const flat =
            keys.length === 1 && resolveSchema(locations[keys[0]], schemas).type === 'object';
          const input: ToolSchema = flat
            ? strictInputSchema(locations[keys[0]], schemas)
            : {
                type: 'object',
                properties: Object.fromEntries(
                  keys.map(key => [
                    key,
                    resolveSchema(locations[key], schemas).type === 'object'
                      ? strictInputSchema(locations[key], schemas)
                      : locations[key],
                  ]),
                ),
                required: keys.filter(key => key !== 'body' || operation.requestBody.required),
                additionalProperties: false,
              };
          const response = operation.responses?.['200']?.content?.['application/json']?.schema;
          if (!response) throw new UnsupportedActionContract('JSON response schema required');
          const envelope = resolveSchema(response, schemas);
          const rawOutput =
            contract.openapiOptions?.bodySchemaWrapper === false
              ? envelope
              : envelope.properties?.data;
          if (!rawOutput)
            throw new UnsupportedActionContract('Business response schema unavailable');
          let output = resolveSchema(rawOutput, schemas);
          // OpenAPI represents optional object reads as object|null. Missing resources
          // are errors, so the successful tool contract contains only the object.
          if (
            Array.isArray(output.type) &&
            output.type.includes('object') &&
            output.type.every((type: string) => type === 'object' || type === 'null')
          ) {
            output = { ...output, type: 'object' };
          }
          let validator = contract.response;
          if (declaration.output?.pick) {
            const object = objectValidator(validator);
            if (
              !object ||
              output.type !== 'object' ||
              declaration.output.pick.some(key => !object.shape[key] || !output.properties?.[key])
            ) {
              throw new Error(`Invalid ${audience} output.pick: ${name}`);
            }
            const pick = new Set(declaration.output.pick);
            output = {
              ...output,
              properties: Object.fromEntries(
                Object.entries(output.properties).filter(([key]) => pick.has(key)),
              ),
              required: (output.required ?? []).filter((key: string) => pick.has(key)),
              additionalProperties: false,
            };
            validator = z.object(
              Object.fromEntries(declaration.output.pick.map(key => [key, object.shape[key]])),
            );
          }
          if (!output.type && !output.anyOf && !output.oneOf && !output.allOf && !output.enum) {
            throw new UnsupportedActionContract('Typed response contract required');
          }
          const direct = output.type === 'object';
          const readOnly = declaration.readOnly ?? route.routeMethod === 'get';
          const runtimeInputSchema = toolSchema(input, schemas);
          if (!readOnly) closeMutationInputSchema(runtimeInputSchema);
          const inputContract = toolSchema(input, schemas, { preserveRest: true });
          if (!readOnly) closeMutationInputSchema(inputContract);
          let discoveryInput = input;
          let queryCapabilities: IControllerQueryCapability[] = [];
          if (queryBindings.length) {
            try {
              const projected = controllerToolQuery(input, schemas, queryBindings, flat);
              discoveryInput = projected.input;
              queryCapabilities = projected.bindings;
            } catch (error) {
              if (!(error instanceof UnsupportedActionContract)) throw error;
              diagnostics.push({
                controller: controller.beanOptions.beanFullName,
                action: route.action,
                reason: `Query compaction unavailable: ${error.message}`,
              });
            }
          }
          const fullOutput = direct
            ? output
            : {
                type: 'object',
                properties: { result: rawOutput },
                required: ['result'],
                additionalProperties: false,
              };
          const outputContract = toolSchema(fullOutput, schemas, { preserveRest: true });
          const inputPaths = declaration.discovery?.input ?? [];
          const outputPaths = declaration.discovery?.output ?? [];
          const inputSchema = toolSchema(
            compactToolSchema(discoveryInput, schemas, inputPaths, 'input'),
            schemas,
          );
          if (!readOnly) closeMutationInputSchema(inputSchema);
          const outputSchema = toolSchema(
            compactToolSchema(fullOutput, schemas, outputPaths, 'output'),
            schemas,
          );
          const compactPaths = {
            input: [
              ...queryCapabilities
                .map(binding => [...binding.argumentPath, 'where'])
                .filter(
                  path => !inputPaths.some(parent => parent.every((part, i) => part === path[i])),
                ),
              ...inputPaths,
            ],
            output: outputPaths,
          };
          const inputCheck = compileControllerToolSchema(runtimeInputSchema);
          const outputCheck = isPrimitiveSchema(rawOutput, schemas)
            ? compileControllerToolSchema(outputContract)
            : undefined;
          const resource = Object.entries(recordResourceNameToRoutePath).find(
            ([, routePathInfo]) => routePathInfo.controller === route.controller,
          )?.[0];
          const standardCrudUpdate =
            declaration.standardCrudUpdate ??
            (resource !== undefined && route.action === 'update' && readOnly === false);
          const resourceMutationOperation = declaration.resourceMutationOperation;
          const businessDescription = declaration.description
            ? app.meta.text(declaration.description)
            : operation.description ||
              operation.summary ||
              `${controller.beanOptions.beanFullName}#${route.action}`;
          const displayLabel =
            usage === 'agentFunction'
              ? app.meta.text(operation.summary ?? '').trim() || undefined
              : undefined;
          const hasQuery = queryBindings.length > 0;
          const description = options.formatDescription
            ? options.formatDescription(businessDescription, { standardCrudUpdate, hasQuery })
            : queryCapabilities.length
              ? `${businessDescription}\n\nCall ${toolContractName} with section "query" for the exact native query grammar and limits.`
              : businessDescription;
          const tool: IControllerToolDeclaration = {
            name,
            description:
              inputPaths.length || outputPaths.length
                ? `${description}\n\nSome input or output subtrees have compact discovery declarations. Call ${toolContractName} with {"tool":"${name}"} for an overview, or section "input" / "output" for the complete public contract. Compaction does not change validation or returned business data.`
                : description,
            inputSchema,
            outputSchema,
          };
          async function validateAndBind(args: Record<string, unknown>) {
            const values = flat ? { [keys[0]]: args } : args;
            const bound: Record<string, unknown> = {};
            try {
              for (const binding of queryBindings) {
                const group = values[binding.type];
                const value =
                  binding.field && group && typeof group === 'object'
                    ? (group as Record<string, unknown>)[binding.field]
                    : group;
                // Iterative native limits must run before date traversal, AJV or
                // recursive Zod unions, including calls over the in-memory transport.
                checkQueryBudget(value, binding.query.limits);
                if (value && typeof value === 'object' && !Array.isArray(value)) {
                  const controls = ['where', 'orders', 'pageNo', 'pageSize', 'groups', 'aggrs'];
                  validateQuery(
                    binding.query,
                    Object.fromEntries(
                      Object.entries(value).filter(([key]) => controls.includes(key)),
                    ),
                    binding.analysisMode ?? 'select',
                    binding.analysis,
                  );
                }
              }
              const valid = inputCheck(
                serializeDateTransport(args, runtimeInputSchema, runtimeInputSchema.$defs ?? {}),
              );
              for (const key of keys) {
                bound[key] = normalizeDateTransport(values[key], locations[key], schemas);
              }
              if (!valid) {
                // Do not expose raw validation details (which can contain unknown field names).
                throw new ControllerToolInputError({
                  issues: [{ message: 'Arguments do not match the input contract', path: [] }],
                });
              }
            } catch (error) {
              if (error instanceof PublicQueryError) {
                throw new ControllerToolInputError({
                  queryCode: error.queryCode,
                  path: error.path,
                  hint: queryRepairHint,
                });
              }
              if (error instanceof ControllerToolInputError) throw error;
              throw new ControllerToolInputError();
            }
            return bound;
          }
          const entry: IControllerToolEntry = {
            identity,
            controller: route.controller,
            resource,
            ...(resourceMutationOperation && { resourceMutationOperation }),
            ...(locations.body && { bodyArgumentPath: flat ? [] : ['body'] }),
            controllerSummary: controller.beanOptions.options?.summary
              ? app.meta.text(controller.beanOptions.options.summary)
              : '',
            summary: operation.summary ?? '',
            displayLabel,
            declaration: tool,
            readOnly,
            standardCrudUpdate,
            queryCapabilities,
            inputContract,
            outputContract,
            compactPaths,
            async validate(args) {
              await runWithZodQueryCoercion(true, () => validateAndBind(args));
            },
            async call(args, callOptions = {}) {
              requireContext();
              const bound = await runWithZodQueryCoercion(true, () => validateAndBind(args));
              if (usage === 'agentFunction' && !(await targetVisible(entry))) {
                throw new ControllerToolAccessError('Tool unavailable');
              }
              callOptions.onDispatch?.(() =>
                summarizeToolQueries(
                  queryBindings
                    .filter(binding => binding.type === 'query')
                    .map(binding => {
                      const group = bound[binding.type];
                      const value =
                        binding.field && group && typeof group === 'object'
                          ? (group as Record<string, unknown>)[binding.field]
                          : group;
                      const location = resolveSchema(locations[binding.type], schemas);
                      const querySchema = binding.field
                        ? resolveSchema(location.properties?.[binding.field] ?? {}, schemas)
                        : location;
                      return {
                        policy: binding.query,
                        namedFilters: Object.keys(querySchema.properties ?? {}),
                        value,
                      };
                    }),
                ),
              );
              callOptions.beforeDispatch?.();
              let validationFailure: ReturnType<typeof toolValidationData> | undefined;
              const validationFailureCapture: IValidationFailureCapture = {
                capture(location, issues) {
                  if (!keys.includes(location) || validationFailure) return;
                  validationFailure = toolValidationData(
                    issues as z.core.$ZodIssue[],
                    flat ? [] : [location],
                    runtimeInputSchema,
                  );
                },
              };
              try {
                const result = await runWithZodQueryCoercion(false, () =>
                  app.bean.executor.performAction(route.routeMethod as any, route.routePathRaw, {
                    ...bound,
                    ...(bound.query === undefined ? {} : { queryNative: true }),
                    innerAccess: false,
                    validationFailureCapture,
                  }),
                );
                validationFailure = undefined;
                if (result === undefined || (direct && result === null)) {
                  return { ok: false, message: 'Resource not found', resourceNotFound: true };
                }
                if (outputCheck && !outputCheck({ result })) {
                  return { ok: false, message: 'Action failed' };
                }
                const parsed = await runWithZodQueryCoercion(true, () =>
                  validator.parseAsync(result),
                );
                const serialized = JSON.stringify(direct ? parsed : { result: parsed });
                // Chat forwards protocol JSON to the model. Keep date-looking strings literal
                // instead of letting Vona's JSON reviver turn them into native Dates.
                const structuredContent = (
                  usage === 'agentFunction'
                    ? JSON.parse(serialized, function (this: Record<string, unknown>, key: string) {
                        return this[key];
                      })
                    : JSON.parse(serialized)
                ) as Record<string, unknown>;
                return { ok: true, data: structuredContent };
              } catch (error) {
                if (validationFailure) {
                  throw new ControllerToolInputError(validationFailure);
                }
                if (error instanceof RateLimitError || error instanceof RateLimitUnavailableError) {
                  return {
                    ok: false,
                    message:
                      error instanceof RateLimitError ? 'Too Many Requests' : 'Service Unavailable',
                    rateLimit: error.errors,
                  };
                }
                if (error instanceof PublicQueryError) {
                  throw new ControllerToolInputError({
                    queryCode: error.queryCode,
                    path: error.path,
                    hint: queryRepairHint,
                  });
                }
                return { ok: false, message: 'Action failed' };
              }
            },
          };
          tools.set(name, entry);
        } catch (error) {
          if (!(error instanceof UnsupportedActionContract)) throw error;
          diagnostics.push({
            controller: controller.beanOptions.beanFullName,
            action: route.action,
            reason: error.message,
          });
        }
      }
    }
    function requireContext() {
      if (!app.ctx) throw new ControllerToolAccessError('Request context required');
    }

    async function targetVisible(item: IControllerToolEntry): Promise<boolean> {
      try {
        return options.isToolVisible
          ? await options.isToolVisible({ ...item.identity }, item.controller)
          : await app.ctx.bean.permission.checkPermissionControllerActionGuards(
              item.controller,
              item.identity.action,
            );
      } catch {
        throw new ControllerToolAccessError('Tool discovery failed');
      }
    }

    async function visibleTool(name: string, allowed?: (item: IControllerToolEntry) => boolean) {
      requireContext();
      const item = tools.get(name);
      return item && (!allowed || allowed(item)) && (await targetVisible(item)) ? item : undefined;
    }

    async function visibleTools(allowed?: (item: IControllerToolEntry) => boolean) {
      requireContext();
      const visible: IControllerToolEntry[] = [];
      // Guard checks temporarily own route state on this context, so never fan them out.
      for (const item of tools.values()) {
        if ((!allowed || allowed(item)) && (await targetVisible(item))) visible.push(item);
      }
      return visible;
    }

    async function describe(
      name: string,
      section: TypeControllerToolContractSection = 'overview',
      allowed?: (item: IControllerToolEntry) => boolean,
    ) {
      const target = await visibleTool(name, allowed);
      if (!target || (section === 'query' && !target.queryCapabilities.length)) return undefined;
      return section === 'query'
        ? {
            grammarVersion: target.queryCapabilities.some(
              binding => Object.keys(binding.capabilities.query.relations ?? {}).length > 0,
            )
              ? 2
              : 1,
            tool: target.declaration.name,
            bindings: target.queryCapabilities,
          }
        : section === 'input' || section === 'output'
          ? {
              contractVersion: 1,
              tool: target.declaration.name,
              section,
              schema: section === 'input' ? target.inputContract : target.outputContract,
              ...(usage === 'agentFunction' &&
                section === 'input' &&
                !target.readOnly && { description: target.declaration.description }),
            }
          : {
              contractVersion: 1,
              tool: target.declaration.name,
              readOnly: target.readOnly,
              sections: [
                'overview',
                'input',
                'output',
                ...(target.queryCapabilities.length ? ['query'] : []),
              ],
              input: {
                type: target.inputContract.type,
                compactPaths: target.compactPaths.input,
              },
              output: {
                type: target.outputContract.type,
                compactPaths: target.compactPaths.output,
              },
            };
    }

    return {
      tools: tools as ReadonlyMap<string, IControllerToolEntry>,
      diagnostics,
      ssrSiteOptions,
      visibleTool,
      visibleTools,
      describe,
    };
  });
}
