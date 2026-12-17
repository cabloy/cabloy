import type { TableIdentity } from 'table-identity';

import { BeanBase, deepExtend } from 'vona';
import { Service } from 'vona-module-a-bean';
import { ZodError } from 'zod';

import type {
  AiAdminStatus,
  AiModelAdminCreate,
  AiModelAdminUpdate,
  AiProviderAdminCreate,
  AiProviderAdminUpdate,
  AiSceneAdminUpdate,
  IAiModelAdminListItem,
  IAiModelAdminView,
  IAiProviderAdminListItem,
  IAiProviderAdminView,
  IAiSceneAdminListItem,
  IAiSceneAdminView,
  IAiTuningAdminView,
} from '../lib/configurationAdmin.ts';
import type { IAiSceneOptions, IAiSceneRecord, TypeAiSceneOverrides } from '../types/aiScene.ts';
import type { IAiModelDefinition, IAiProviderDefinition } from '../types/config.ts';

import { isScriptedTestModel } from '../config/config.test.ts';
import { getAiSceneModelSource } from '../lib/aiScene.ts';
import {
  aiCallOverridesSchema,
  aiConfigNameSchema,
  aiInvocationSceneSchema,
  aiModelSchema,
  aiProviderSchema,
  aiProviderStoredSchema,
  aiSceneSchema,
  assertAiDatabaseDocument,
  AiConfigurationUnavailableError,
  parseAiConfiguration,
} from '../lib/configuration.ts';
import {
  aiAdminDisplayBaseURL,
  aiAdminMaskApiKey,
  aiAdminMaxRetriesSchema,
  aiAdminModelIdSchema,
  aiAdminTemperatureSchema,
  aiModelAdminCreateSchema,
  aiModelAdminUpdateSchema,
  aiProviderAdminCreateSchema,
  aiProviderAdminUpdateSchema,
  aiResourceNameSchema,
  aiSceneAdminUpdateSchema,
  isAiResourceName,
  readAiAdminField,
} from '../lib/configurationAdmin.ts';
import { AiInvocation } from '../lib/invocation.ts';

const freshOverride = { disableCacheEntity: true, disableCacheQuery: true };
const factoriesRequiringApiKey = new Set([
  'alibaba',
  'anthropic',
  'deepseek',
  'google',
  'openai',
  'xai',
]);

function isProviderApiKeyMissing(factory: string, apiKey?: string): boolean {
  return factoriesRequiringApiKey.has(factory) && !apiKey?.trim();
}

type AiDefinitionByKind = {
  provider: IAiProviderDefinition & { adminRoute?: true };
  model: IAiModelDefinition;
  scene: IAiSceneOptions;
};
type AiConfigKind = keyof AiDefinitionByKind;
type AiOverrideRow<T> = { id: TableIdentity; name: string; overrides: T };

function namesForAdmin(code: object, rows: { name: string }[] = []): string[] {
  return [...new Set([...Object.keys(code), ...rows.map(row => row.name)])]
    .filter(isAiResourceName)
    .sort();
}

function overrideMap<T extends { name: string }>(rows: T[]): Map<string, T[]> {
  const byName = new Map<string, T[]>();
  for (const row of rows) {
    const group = byName.get(row.name);
    if (group) group.push(row);
    else byName.set(row.name, [row]);
  }
  return byName;
}

function ownDefinition<T>(definitions: Record<string, T>, name: string): T | undefined {
  return Object.hasOwn(definitions, name) ? definitions[name] : undefined;
}

function patchTuning<T extends IAiModelDefinition>(
  stored: T | undefined,
  { temperature, maxRetries }: AiSceneAdminUpdate,
): T {
  const document: T = deepExtend({}, stored);
  if (temperature === null) {
    if (document.generation) {
      delete document.generation.temperature;
      if (!Object.keys(document.generation).length) delete document.generation;
    }
  } else if (temperature !== undefined) {
    document.generation = { ...document.generation, temperature };
  }
  if (maxRetries === null) {
    if (document.request) {
      delete document.request.maxRetries;
      if (!Object.keys(document.request).length) delete document.request;
    }
  } else if (maxRetries !== undefined) {
    document.request = { ...document.request, maxRetries };
  }
  return document;
}

@Service()
export class ServiceConfiguration extends BeanBase {
  async create(
    sceneName: keyof IAiSceneRecord,
    overrides?: TypeAiSceneOverrides,
  ): Promise<AiInvocation> {
    const scene = await this.resolveScene(sceneName, overrides);
    const modelName = scene.aiModel;
    if (!modelName) {
      throw new AiConfigurationUnavailableError(
        'ChatConfigurationUnavailable',
        'AI_SCENE_MODEL_REQUIRED',
      );
    }
    const model = await this.resolveModel(modelName);
    const providerName = model.provider!;
    const provider = await this.resolveProvider(providerName);
    const factory = this.scope.config.providerFactories[provider.factory!];
    const options = deepExtend({}, provider.options);
    // Require a connection key before the SDK can fall back to its own environment variable.
    if (isProviderApiKeyMissing(provider.factory!, options.apiKey)) {
      throw new AiConfigurationUnavailableError(
        'ChatProviderCredentialRequired',
        'AI_CREDENTIAL_REQUIRED',
      );
    }
    let languageModel;
    try {
      languageModel = factory(options).languageModel(model.modelId!);
    } catch (error) {
      // Keep the trusted facade's existing error message and never attach factory errors as a cause.
      const reason =
        error instanceof AiConfigurationUnavailableError
          ? error.reason
          : 'ChatConfigurationUnavailable';
      throw new AiConfigurationUnavailableError(reason, 'AI_FACTORY_FAILED');
    }
    if (
      !languageModel ||
      typeof languageModel === 'string' ||
      !['v2', 'v3', 'v4'].includes(languageModel.specificationVersion) ||
      typeof languageModel.doGenerate !== 'function' ||
      typeof languageModel.doStream !== 'function'
    ) {
      throw new AiConfigurationUnavailableError(
        'ChatConfigurationUnavailable',
        'AI_FACTORY_INVALID_MODEL',
      );
    }
    return new AiInvocation(
      languageModel,
      {
        aiScene: sceneName,
        aiProvider: providerName,
        aiModel: modelName,
        modelId: model.modelId!,
      },
      {
        ...deepExtend({}, model.generation, scene.generation),
        ...deepExtend({}, model.request, scene.request),
        providerOptions: deepExtend({}, model.providerOptions, scene.providerOptions),
        instructions: scene.instructions,
      },
      deepExtend(
        { maxInputCharacters: 32_000, maxOutputTokens: 4096, stepTimeoutMs: 60_000 },
        scene.limits,
      ),
      this.app.meta.isTest && isScriptedTestModel(languageModel),
      provider.factory,
    );
  }

  async resolveProvider(name: string): Promise<IAiProviderDefinition> {
    return await this.resolveProviderByName(name);
  }

  private async resolveProviderByName(
    name: string,
    fresh?: typeof freshOverride,
  ): Promise<IAiProviderDefinition> {
    parseAiConfiguration(aiConfigNameSchema, name);
    const row = this.singleOverride(await this.readOverrides('provider', name, fresh));
    if (!row && !Object.hasOwn(this.scope.config.aiProviders, name)) {
      throw new AiConfigurationUnavailableError(
        'ChatProviderConfigurationRequired',
        'AI_PROVIDER_FACTORY_NOT_REGISTERED',
      );
    }
    const stored = row ? this.readProviderDocument(row.overrides) : undefined;
    const config = this.providerEffective(name, stored);
    this.validateProvider(config);
    if (config.enabled === false) {
      throw new AiConfigurationUnavailableError(
        'ChatConfigurationUnavailable',
        'AI_PROVIDER_DISABLED',
      );
    }
    return config;
  }

  async resolveModel(name: string): Promise<IAiModelDefinition> {
    parseAiConfiguration(aiConfigNameSchema, name);
    const row = this.singleOverride(await this.readOverrides('model', name));
    if (!row && !Object.hasOwn(this.scope.config.aiModels, name)) {
      throw new AiConfigurationUnavailableError(
        'ChatConfigurationUnavailable',
        'AI_MODEL_INCOMPLETE',
      );
    }
    if (row) assertAiDatabaseDocument(row.overrides);
    const config = this.modelEffective(name, row?.overrides);
    await this.validateModel(config);
    if (config.enabled === false) {
      throw new AiConfigurationUnavailableError(
        'ChatConfigurationUnavailable',
        'AI_MODEL_DISABLED',
      );
    }
    return config;
  }

  async resolveScene(
    name: keyof IAiSceneRecord,
    overrides?: TypeAiSceneOverrides,
  ): Promise<IAiSceneOptions> {
    this.assertScene(name);
    const row = this.singleOverride(await this.readOverrides('scene', name));
    if (row) assertAiDatabaseDocument(row.overrides);
    const schema = this.sceneSchema(name);
    const scene = this.sceneEffective(name, row?.overrides);
    if (scene.enabled === false) {
      throw new AiConfigurationUnavailableError(
        'ChatConfigurationUnavailable',
        'AI_SCENE_DISABLED',
      );
    }
    const resolved: IAiSceneOptions = parseAiConfiguration(
      schema,
      deepExtend({}, scene, parseAiConfiguration(aiCallOverridesSchema, overrides ?? {})),
    );
    if (this.supportsSceneModelOverride(name) && !resolved.aiModel) {
      throw new AiConfigurationUnavailableError(
        'ChatConfigurationUnavailable',
        'AI_SCENE_MODEL_REQUIRED',
      );
    }
    return resolved;
  }

  async listProvidersForAdmin(): Promise<IAiProviderAdminListItem[]> {
    const rows = await this.readOverrides('provider');
    const index = overrideMap(rows);
    const providers = this.scope.config.aiProviders;
    return namesForAdmin(providers, rows).map(name => ({
      ...this.providerForAdmin(name, index),
      databaseOnly: index.get(name)?.length === 1 && !Object.hasOwn(providers, name),
    }));
  }

  async listModelsForAdmin(): Promise<IAiModelAdminListItem[]> {
    const [rows, providers] = await Promise.all([
      this.readOverrides('model'),
      this.readOverrides('provider'),
    ]);
    const index = overrideMap(rows);
    const providerIndex = overrideMap(providers);
    return namesForAdmin(this.scope.config.aiModels, rows).map(
      name => this.modelForAdmin(name, index, providerIndex).view,
    );
  }

  async listScenesForAdmin(): Promise<IAiSceneAdminListItem[]> {
    const [rows, models, providers] = await Promise.all([
      this.readOverrides('scene'),
      this.readOverrides('model'),
      this.readOverrides('provider'),
    ]);
    const index = overrideMap(rows);
    const modelIndex = overrideMap(models);
    const providerIndex = overrideMap(providers);
    return namesForAdmin(this.bean.onion.aiScene.onionsNormal).map(name =>
      this.sceneForAdmin(name as keyof IAiSceneRecord, index, modelIndex, providerIndex),
    );
  }

  async viewProviderForAdmin(name: string): Promise<IAiProviderAdminView | undefined> {
    parseAiConfiguration(aiResourceNameSchema, name);
    const rows = await this.readOverrides('provider', name);
    if (!rows.length && !Object.hasOwn(this.scope.config.aiProviders, name)) return;
    return this.providerForAdmin(name, overrideMap(rows), true);
  }

  async viewModelForAdmin(name: string): Promise<IAiModelAdminView | undefined> {
    parseAiConfiguration(aiResourceNameSchema, name);
    const rows = await this.readOverrides('model', name);
    if (!rows.length && !Object.hasOwn(this.scope.config.aiModels, name)) return;
    const providers = overrideMap(await this.readOverrides('provider'));
    const fallbackProvider = rows.length === 1 ? this.modelResetProvider(name) : undefined;
    return {
      ...this.modelForAdmin(name, overrideMap(rows), providers).view,
      canReset:
        fallbackProvider !== undefined &&
        this.isModelResetProviderConfigured(fallbackProvider, providers),
    };
  }

  async listModelProviderOptionsForAdmin(name: string): Promise<string[] | undefined> {
    parseAiConfiguration(aiResourceNameSchema, name);
    if (!Object.hasOwn(this.scope.config.aiModels, name)) {
      if (!(await this.readOverrides('model', name)).length) return;
    }
    return await this.listModelCreateProviderOptionsForAdmin();
  }

  async listModelCreateProviderOptionsForAdmin(): Promise<string[]> {
    const rows = await this.scope.model.aiProvider.select({ columns: ['name'] });
    const index = overrideMap(rows);
    return namesForAdmin(this.scope.config.aiProviders, rows).filter(provider =>
      this.isModelProviderEligible(provider, index.get(provider)?.length ?? 0),
    );
  }

  async listSceneModelOptionsForAdmin(name: string): Promise<string[] | undefined> {
    parseAiConfiguration(aiResourceNameSchema, name);
    if (!this.hasScene(name)) return;
    if (!this.supportsSceneModelOverride(name)) return [];
    const rows = await this.scope.model.aiModel.select({ columns: ['name'] });
    const index = overrideMap(rows);
    return namesForAdmin(this.scope.config.aiModels, rows).filter(model =>
      this.isSceneModelEligible(model, index.get(model)?.length ?? 0),
    );
  }

  async viewSceneForAdmin(name: string): Promise<IAiSceneAdminView | undefined> {
    parseAiConfiguration(aiResourceNameSchema, name);
    if (!this.hasScene(name)) return;
    const [rows, models, providers] = await Promise.all([
      this.readOverrides('scene', name),
      this.readOverrides('model'),
      this.readOverrides('provider'),
    ]);
    const modelIndex = overrideMap(models);
    return {
      ...this.sceneForAdmin(name, overrideMap(rows), modelIndex, overrideMap(providers)),
      canReset:
        rows.length === 1 &&
        (await this.canRestoreScene(name, model => modelIndex.get(model)?.length ?? 0)),
    };
  }

  listProviderFactoriesForAdmin(): string[] {
    return Object.keys(this.scope.config.providerFactories)
      .filter(factory => this.hasProviderFactory(factory))
      .toSorted();
  }

  async createProviderForAdmin(
    input: AiProviderAdminCreate,
  ): Promise<'created' | 'conflict' | 'invalidFactory'> {
    try {
      const { name, factory, baseURL, apiKey } = parseAiConfiguration(
        aiProviderAdminCreateSchema,
        input,
      );
      const result = await this.withOverrideRowsLock('provider', name, async rows => {
        if (rows.length || Object.hasOwn(this.scope.config.aiProviders, name)) return 'conflict';
        if (!this.hasProviderFactory(factory)) return 'invalidFactory';
        const document: IAiProviderDefinition = { factory };
        if (baseURL !== undefined || apiKey !== undefined) {
          document.options = {
            ...(baseURL !== undefined && { baseURL }),
            ...(apiKey !== undefined && { apiKey }),
          };
        }
        assertAiDatabaseDocument(document, 'provider');
        await this.writeOverride('provider', name, undefined, document);
        return 'created';
      });
      if (result === 'created')
        this.$logger.debug('ai.configuration.admin.provider.create accepted');
      return result;
    } catch {
      this.$logger.debug('ai.configuration.admin.provider.create failed');
      throw new Error('AI_CONFIGURATION_CREATE_FAILED');
    }
  }

  async updateProviderForAdmin(
    name: string,
    input: AiProviderAdminUpdate,
  ): Promise<boolean | 'invalidFactory'> {
    return await this.updateForAdmin('provider', name, async row => {
      const {
        factory,
        baseURL,
        enabled,
        keyIntent = 'keep',
        apiKey,
      } = parseAiConfiguration(aiProviderAdminUpdateSchema, input);
      if (!row && !Object.hasOwn(this.scope.config.aiProviders, name)) return false;
      if (factory !== undefined && !this.hasProviderFactory(factory)) return 'invalidFactory';
      const onlyURL = keyIntent === 'keep' && factory === undefined && enabled === undefined;
      if (onlyURL && baseURL === undefined) return true;
      const document = row ? this.readProviderDocument(row.overrides) : {};
      if (onlyURL && baseURL === '' && document.options?.baseURL === undefined) return true;
      if (factory !== undefined) document.factory = factory;
      if (enabled !== undefined) document.enabled = enabled;
      if (baseURL) document.options = { ...document.options, baseURL };
      else if (baseURL === '' && document.options) delete document.options.baseURL;
      if (keyIntent === 'set') document.options = { ...document.options, apiKey };
      else if (keyIntent === 'clear' && document.options) delete document.options.apiKey;
      if (document.options && !Object.keys(document.options).length) delete document.options;
      assertAiDatabaseDocument(document, 'provider');
      const parsed = parseAiConfiguration(aiProviderSchema, document);
      if (row || Object.keys(parsed).length)
        await this.writeOverride('provider', name, row, parsed);
      return true;
    });
  }

  async resetProviderForAdmin(name: string): Promise<'reset' | 'notFound' | 'unavailable'> {
    try {
      parseAiConfiguration(aiResourceNameSchema, name);
      const result = await this.withOverrideLock('provider', name, async row => {
        if (!row && !Object.hasOwn(this.scope.config.aiProviders, name)) return 'notFound';
        if (!this.canRestoreProvider(name)) return 'unavailable';
        if (row) await this.scope.model.aiProvider.delete({ id: row.id });
        return 'reset';
      });
      if (result === 'reset') this.$logger.debug('ai.configuration.admin.provider.reset accepted');
      return result;
    } catch {
      this.$logger.debug('ai.configuration.admin.provider.reset failed');
      throw new Error('AI_CONFIGURATION_RESET_FAILED');
    }
  }

  async deleteProviderForAdmin(name: string): Promise<'deleted' | 'notFound' | 'conflict'> {
    try {
      parseAiConfiguration(aiResourceNameSchema, name);
      const result = await this.withOverrideRowsLock('provider', name, async rows => {
        if (Object.hasOwn(this.scope.config.aiProviders, name)) return 'conflict';
        if (!rows.length) return 'notFound';
        if (rows.length !== 1 || (await this.hasModelReference(name))) return 'conflict';
        await this.scope.model.aiProvider.delete(
          { id: rows[0]!.id },
          { disableDeleted: true, deleted: false },
        );
        return 'deleted';
      });
      if (result === 'deleted')
        this.$logger.debug('ai.configuration.admin.provider.delete accepted');
      return result;
    } catch {
      this.$logger.debug('ai.configuration.admin.provider.delete failed');
      throw new Error('AI_CONFIGURATION_DELETE_FAILED');
    }
  }

  async createModelForAdmin(
    input: AiModelAdminCreate,
  ): Promise<'created' | 'conflict' | 'invalidProvider'> {
    const { name, provider, modelId, temperature, maxRetries } = parseAiConfiguration(
      aiModelAdminCreateSchema,
      input,
    );
    const result = await this.withOverrideRowsLock('model', name, async rows => {
      if (rows.length || Object.hasOwn(this.scope.config.aiModels, name)) return 'conflict';
      if (!(await this.isModelProviderEligibleForWrite(provider))) return 'invalidProvider';
      const document = patchTuning({ provider, modelId }, { temperature, maxRetries });
      assertAiDatabaseDocument(document);
      await this.writeOverride('model', name, undefined, document);
      return 'created';
    });
    if (result === 'created') this.$logger.debug('ai.configuration.admin.model.create accepted');
    return result;
  }

  async updateModelForAdmin(
    name: string,
    input: AiModelAdminUpdate,
  ): Promise<boolean | 'invalidProvider'> {
    return await this.updateForAdmin('model', name, async row => {
      if (!row && !Object.hasOwn(this.scope.config.aiModels, name)) return false;
      const update = parseAiConfiguration(aiModelAdminUpdateSchema, input);
      const { provider, modelId, temperature, maxRetries } = update;
      if ([provider, modelId, temperature, maxRetries].every(value => value === undefined)) {
        return true;
      }
      const document = patchTuning(row?.overrides, update);
      if (provider !== undefined) {
        if (!(await this.isModelProviderEligibleForWrite(provider))) return 'invalidProvider';
        document.provider = provider;
      }
      if (modelId !== undefined) document.modelId = modelId;
      assertAiDatabaseDocument(document);
      const parsed = parseAiConfiguration(aiModelSchema, document);
      this.modelEffective(name, parsed);
      if (row || Object.keys(parsed).length) await this.writeOverride('model', name, row, parsed);
      return true;
    });
  }

  async resetModelForAdmin(name: string): Promise<'reset' | 'notFound' | 'unavailable'> {
    try {
      parseAiConfiguration(aiResourceNameSchema, name);
      const result = await this.withOverrideRowsLock('model', name, async rows => {
        if (!rows.length && !Object.hasOwn(this.scope.config.aiModels, name)) return 'notFound';
        const provider = this.modelResetProvider(name);
        if (rows.length > 1 || provider === undefined) return 'unavailable';
        const providers = overrideMap(
          await this.readOverrides('provider', provider, freshOverride),
        );
        if (!this.isModelResetProviderConfigured(provider, providers)) return 'unavailable';
        if (rows[0]) await this.scope.model.aiModel.delete({ id: rows[0].id });
        return 'reset';
      });
      if (result === 'reset') this.$logger.debug('ai.configuration.admin.model.reset accepted');
      return result;
    } catch {
      this.$logger.debug('ai.configuration.admin.model.reset failed');
      throw new Error('AI_CONFIGURATION_RESET_FAILED');
    }
  }

  async updateSceneForAdmin(
    name: string,
    input: AiSceneAdminUpdate,
  ): Promise<boolean | 'invalidModel'> {
    return await this.updateForAdmin('scene', name, async row => {
      if (!this.hasScene(name)) return false;
      const { aiModel, temperature, maxRetries } = parseAiConfiguration(
        aiSceneAdminUpdateSchema,
        input,
      );
      if (aiModel === undefined && temperature === undefined && maxRetries === undefined)
        return true;
      if (aiModel !== undefined) {
        if (!this.supportsSceneModelOverride(name)) return 'invalidModel';
        const models = await this.readOverrides('model', aiModel, freshOverride);
        if (!this.isSceneModelEligible(aiModel, models.length)) return 'invalidModel';
      }
      const document = patchTuning(row?.overrides, { temperature, maxRetries });
      if (aiModel !== undefined) document.aiModel = aiModel;
      assertAiDatabaseDocument(document);
      const parsed = parseAiConfiguration(this.sceneSchema(name), document);
      this.sceneEffective(name, parsed);
      if (row || Object.keys(parsed).length) await this.writeOverride('scene', name, row, parsed);
      return true;
    });
  }

  async resetSceneForAdmin(name: string): Promise<'reset' | 'notFound' | 'unavailable'> {
    try {
      parseAiConfiguration(aiResourceNameSchema, name);
      const result = await this.withOverrideRowsLock('scene', name, async rows => {
        if (!this.hasScene(name)) return 'notFound';
        if (
          rows.length > 1 ||
          !(await this.canRestoreScene(
            name,
            async model => (await this.readOverrides('model', model, freshOverride)).length,
          ))
        ) {
          return 'unavailable';
        }
        if (rows[0]) await this.scope.model.aiScene.delete({ id: rows[0].id });
        return 'reset';
      });
      if (result === 'reset') this.$logger.debug('ai.configuration.admin.scene.reset accepted');
      return result;
    } catch {
      this.$logger.debug('ai.configuration.admin.scene.reset failed');
      throw new Error('AI_CONFIGURATION_RESET_FAILED');
    }
  }

  async saveProvider(name: string, overrides: IAiProviderDefinition) {
    parseAiConfiguration(aiConfigNameSchema, name);
    assertAiDatabaseDocument(overrides, 'provider');
    const document = parseAiConfiguration(aiProviderSchema, overrides);
    this.validateProvider(this.providerEffective(name, document));
    return await this.withOverrideLock('provider', name, row =>
      this.writeOverride('provider', name, row, document),
    );
  }

  async saveModel(name: string, overrides: IAiModelDefinition) {
    parseAiConfiguration(aiConfigNameSchema, name);
    assertAiDatabaseDocument(overrides);
    const document = parseAiConfiguration(aiModelSchema, overrides);
    return await this.withOverrideLock('model', name, async row => {
      await this.validateModel(this.modelEffective(name, document), freshOverride);
      return await this.writeOverride('model', name, row, document);
    });
  }

  async saveScene(name: keyof IAiSceneRecord, overrides: IAiSceneOptions) {
    this.assertScene(name);
    assertAiDatabaseDocument(overrides);
    const document = parseAiConfiguration(this.sceneSchema(name), overrides);
    const effective = this.sceneEffective(name, document);
    if (this.supportsSceneModelOverride(name)) {
      if (!effective.aiModel) {
        throw new AiConfigurationUnavailableError(
          'ChatConfigurationUnavailable',
          'AI_SCENE_MODEL_REQUIRED',
        );
      }
      await this.resolveModel(effective.aiModel);
    }
    return await this.withOverrideLock('scene', name, row =>
      this.writeOverride('scene', name, row, document),
    );
  }

  private providerEffective(name: string, stored?: IAiProviderDefinition): IAiProviderDefinition {
    return parseAiConfiguration(
      aiProviderSchema,
      deepExtend(
        {},
        this.scope.config.base?.aiProviders,
        ownDefinition(this.scope.config.aiProviders, name),
        stored,
      ),
    );
  }

  private modelEffective(name: string, stored?: IAiModelDefinition): IAiModelDefinition {
    return parseAiConfiguration(
      aiModelSchema,
      deepExtend(
        {},
        this.scope.config.base?.aiModels,
        ownDefinition(this.scope.config.aiModels, name),
        stored,
      ),
    );
  }

  private sceneEffective(name: keyof IAiSceneRecord, stored?: IAiSceneOptions): IAiSceneOptions {
    return parseAiConfiguration(
      this.sceneSchema(name),
      deepExtend({}, this.bean.onion.aiScene.getOnionOptionsDynamic(name), stored),
    );
  }

  private async canRestoreScene(
    name: keyof IAiSceneRecord,
    modelRowCount: (model: string) => number | Promise<number>,
  ): Promise<boolean> {
    let scene: IAiSceneOptions;
    try {
      scene = this.sceneEffective(name);
    } catch (error) {
      if (error instanceof ZodError) return false;
      throw error;
    }
    if (!this.supportsSceneModelOverride(name)) return true;
    const { aiModel } = scene;
    // Restoring a binding requires an exact identity, not an invocation-ready Model.
    return (
      isAiResourceName(aiModel) && this.isSceneModelEligible(aiModel, await modelRowCount(aiModel))
    );
  }

  private sceneSchema(name: keyof IAiSceneRecord) {
    return this.supportsSceneModelOverride(name) ? aiSceneSchema : aiInvocationSceneSchema;
  }

  private supportsSceneModelOverride(name: keyof IAiSceneRecord): boolean {
    const { beanClass } = this.bean.onion.aiScene.getOnionSlice(name).beanOptions;
    return getAiSceneModelSource(beanClass) === 'scene';
  }

  private providerForAdmin(
    name: string,
    index: Map<string, AiOverrideRow<IAiProviderDefinition>[]>,
    includeFactories = false,
  ): IAiProviderAdminView {
    const rows = index.get(name) ?? [];
    const view: IAiProviderAdminView = {
      id: name,
      status: 'invalid',
      canReset: rows.length === 1 && this.canRestoreProvider(name),
    };
    if (includeFactories) {
      view.providerFactories = this.listProviderFactoriesForAdmin();
    }
    try {
      const row = this.singleOverride(rows);
      const stored = row ? this.readProviderDocument(row.overrides) : undefined;
      const effective = this.providerEffective(name, stored);
      const { enabled, factory, options } = effective;
      const apiKeyMasked = aiAdminMaskApiKey(options?.apiKey);
      if (apiKeyMasked) view.apiKeyMasked = apiKeyMasked;
      view.enabled = enabled !== false;
      if (factory && this.hasProviderFactory(factory)) view.factory = factory;
      const baseURL = aiAdminDisplayBaseURL(options?.baseURL, options?.apiKey);
      if (baseURL) view.baseURL = baseURL;
      view.status = this.providerStatus(effective);
    } catch {
      // Management projects invalid entries without returning their documents or parse errors.
    }
    return view;
  }

  private providerStatus({ enabled, factory, options }: IAiProviderDefinition): AiAdminStatus {
    if (enabled === false) return 'disabled';
    if (!factory) return 'incomplete';
    if (!this.hasProviderFactory(factory)) return 'invalid';
    if (isProviderApiKeyMissing(factory, options?.apiKey)) return 'incomplete';
    if (factory === 'openaiCompatible' && !options?.baseURL) return 'incomplete';
    return 'configured';
  }

  private canRestoreProvider(name: string): boolean {
    if (!Object.hasOwn(this.scope.config.aiProviders, name)) return false;
    try {
      return this.providerStatus(this.providerEffective(name)) === 'configured';
    } catch {
      return false;
    }
  }

  private modelResetProvider(name: string): string | undefined {
    if (!Object.hasOwn(this.scope.config.aiModels, name)) return;
    try {
      const { enabled, provider, modelId } = this.modelEffective(name);
      if (enabled !== false && modelId) return parseAiConfiguration(aiConfigNameSchema, provider);
    } catch {
      // Invalid inherited configuration cannot be restored.
    }
  }

  private isModelResetProviderConfigured(
    name: string,
    providers: Map<string, AiOverrideRow<IAiProviderDefinition>[]>,
  ): boolean {
    return (
      this.isModelProviderEligible(name, providers.get(name)?.length ?? 0) &&
      this.providerForAdmin(name, providers).status === 'configured'
    );
  }

  private modelForAdmin(
    name: string,
    index: Map<string, AiOverrideRow<IAiModelDefinition>[]>,
    providers: Map<string, AiOverrideRow<IAiProviderDefinition>[]>,
  ): { view: IAiModelAdminListItem; effective?: IAiModelDefinition } {
    const rows = index.get(name) ?? [];
    const view: IAiModelAdminListItem = this.tuningForAdmin(name, rows);
    try {
      const stored = this.singleOverride(rows)?.overrides;
      if (rows.length) assertAiDatabaseDocument(stored);
      const effective = this.modelEffective(name, stored);
      const { enabled, provider, modelId } = effective;
      view.effectiveTemperature = effective.generation?.temperature;
      view.effectiveMaxRetries = effective.request?.maxRetries;
      view.status =
        enabled === false
          ? 'disabled'
          : !provider ||
              !modelId ||
              !this.hasDefinition(this.scope.config.aiProviders, providers, provider)
            ? 'incomplete'
            : this.providerForAdmin(provider, providers).status;
      view.provider = readAiAdminField(aiResourceNameSchema, provider);
      view.modelId = readAiAdminField(aiAdminModelIdSchema, modelId);
      return { view, effective };
    } catch {
      return { view };
    }
  }

  private sceneForAdmin(
    name: keyof IAiSceneRecord,
    index: Map<string, AiOverrideRow<IAiSceneOptions>[]>,
    models: Map<string, AiOverrideRow<IAiModelDefinition>[]>,
    providers: Map<string, AiOverrideRow<IAiProviderDefinition>[]>,
  ): IAiSceneAdminListItem {
    const rows = index.get(name) ?? [];
    const view: IAiSceneAdminListItem = {
      ...this.tuningForAdmin(name, rows),
      supportsModelOverride: this.supportsSceneModelOverride(name),
    };
    try {
      const stored = this.singleOverride(rows)?.overrides;
      if (rows.length) assertAiDatabaseDocument(stored);
      const scene = this.sceneEffective(name, stored);
      view.aiModel = readAiAdminField(aiResourceNameSchema, scene.aiModel);
      const model =
        scene.aiModel && this.hasDefinition(this.scope.config.aiModels, models, scene.aiModel)
          ? this.modelForAdmin(scene.aiModel, models, providers)
          : undefined;
      view.effectiveTemperature =
        scene.generation?.temperature ?? model?.effective?.generation?.temperature;
      view.effectiveMaxRetries = scene.request?.maxRetries ?? model?.effective?.request?.maxRetries;
      view.status =
        scene.enabled === false
          ? 'disabled'
          : view.supportsModelOverride
            ? (model?.view.status ?? 'incomplete')
            : 'configured';
    } catch {
      // Keep the safe sparse fields available when effective configuration is invalid.
    }
    return view;
  }

  private tuningForAdmin<T extends IAiModelDefinition>(
    name: string,
    rows: AiOverrideRow<T>[],
  ): IAiTuningAdminView {
    const stored = rows.length === 1 ? rows[0].overrides : undefined;
    return {
      id: name,
      hasOverride: rows.length > 0,
      status: 'invalid' satisfies AiAdminStatus,
      temperature: readAiAdminField(aiAdminTemperatureSchema, stored?.generation?.temperature),
      maxRetries: readAiAdminField(aiAdminMaxRetriesSchema, stored?.request?.maxRetries),
    };
  }

  private isModelProviderEligible(name: string, rowCount: number): boolean {
    return rowCount === 1 || (rowCount === 0 && Object.hasOwn(this.scope.config.aiProviders, name));
  }

  private async isModelProviderEligibleForWrite(name: string): Promise<boolean> {
    const rows = await this.readOverrides('provider', name, freshOverride);
    return this.isModelProviderEligible(name, rows.length);
  }

  private hasDefinition<T>(
    definitions: Record<string, T>,
    rows: Map<string, unknown>,
    name: string,
  ) {
    return Object.hasOwn(definitions, name) || rows.has(name);
  }

  private isSceneModelEligible(name: string, rowCount: number): boolean {
    return rowCount === 1 || (rowCount === 0 && Object.hasOwn(this.scope.config.aiModels, name));
  }

  private hasScene(name: string): name is keyof IAiSceneRecord {
    return Object.hasOwn(this.bean.onion.aiScene.onionsNormal, name);
  }

  private assertScene(name: keyof IAiSceneRecord): void {
    parseAiConfiguration(aiConfigNameSchema, name);
    if (!this.hasScene(name)) throw new Error('AI_SCENE_NOT_REGISTERED');
  }

  private async readOverrides<K extends AiConfigKind>(
    kind: K,
    name?: string,
    fresh?: typeof freshOverride,
  ): Promise<AiOverrideRow<AiDefinitionByKind[K]>[]> {
    const { aiProvider, aiModel, aiScene } = this.scope.model;
    const params = {
      columns: ['id', 'name', 'overrides'] as ('id' | 'name' | 'overrides')[],
      where: name === undefined ? undefined : { name },
    };
    const rows =
      kind === 'provider'
        ? await aiProvider.select(params, fresh)
        : kind === 'model'
          ? await aiModel.select(params, fresh)
          : await aiScene.select(params, fresh);
    // SQL equality can include other spellings under a case-insensitive collation.
    return (name === undefined ? rows : rows.filter(row => row.name === name)) as AiOverrideRow<
      AiDefinitionByKind[K]
    >[];
  }

  private singleOverride<T>(rows: AiOverrideRow<T>[]): AiOverrideRow<T> | undefined {
    if (rows.length > 1) throw new Error('AI_CONFIGURATION_DUPLICATE_OVERRIDE');
    return rows[0];
  }

  private async withOverrideLock<K extends AiConfigKind, T>(
    kind: K,
    name: string,
    apply: (row: AiOverrideRow<AiDefinitionByKind[K]> | undefined) => Promise<T>,
  ): Promise<T> {
    return await this.withOverrideRowsLock(kind, name, rows => apply(this.singleOverride(rows)));
  }

  private async withOverrideRowsLock<K extends AiConfigKind, T>(
    kind: K,
    name: string,
    apply: (rows: AiOverrideRow<AiDefinitionByKind[K]>[]) => Promise<T>,
  ): Promise<T> {
    return await this.$scope.redlock.service.redlock.lock(`cabloy-ai:${kind}:${name}`, async () => {
      const write = async () => await apply(await this.readOverrides(kind, name, freshOverride));
      return kind === 'scene' ? await write() : await this.writeProviderOrModel(name, write);
    });
  }

  private async writeProviderOrModel<T>(name: string, write: () => Promise<T>): Promise<T> {
    const { aiProvider, aiModel } = this.scope.model;
    const db = aiProvider.db;
    if (db !== aiModel.db) throw new Error('AI_CONFIGURATION_DATASOURCE_MISMATCH');
    // Joining a caller's transaction cannot guarantee its isolation or a fresh snapshot.
    if (db.inTransaction) throw new Error('AI_CONFIGURATION_REQUIRES_OWN_TRANSACTION');
    if (db.dialectName === 'pg' || db.dialectName === 'mysql2') {
      return await db.transaction.begin(write, { isolationLevel: 'SERIALIZABLE' });
    }
    if (db.dialectName !== 'better-sqlite3') {
      throw new Error('AI_CONFIGURATION_UNSUPPORTED_DATASOURCE');
    }
    return await db.transaction.begin(async () => {
      // SQLite has no FOR UPDATE. Reserve the writer before any read, even for an absent name.
      await aiProvider
        .builder()
        .where({ name, iid: this.ctx.instance.id, deleted: false })
        .update({ id: aiProvider.raw('??', ['id']) as any });
      return await write();
    });
  }

  private async hasModelReference(provider: string): Promise<boolean> {
    const index = overrideMap(await this.readOverrides('model', undefined, freshOverride));
    const names = new Set([...Object.keys(this.scope.config.aiModels), ...index.keys()]);
    for (const name of names) {
      try {
        parseAiConfiguration(aiConfigNameSchema, name);
        const row = this.singleOverride(index.get(name) ?? []);
        if (row) {
          assertAiDatabaseDocument(row.overrides);
          parseAiConfiguration(aiModelSchema, row.overrides);
        }
        if (this.modelEffective(name, row?.overrides).provider === provider) return true;
      } catch {
        // An ambiguous binding must not be treated as proof that a Provider is unused.
        return true;
      }
    }
    return false;
  }

  private async updateForAdmin<
    K extends AiConfigKind,
    T extends boolean | 'invalidFactory' | 'invalidProvider' | 'invalidModel',
  >(
    kind: K,
    name: string,
    apply: (row: AiOverrideRow<AiDefinitionByKind[K]> | undefined) => Promise<T>,
  ): Promise<T> {
    try {
      parseAiConfiguration(aiResourceNameSchema, name);
      const updated = await this.withOverrideLock(kind, name, apply);
      if (updated === true) this.$logger.debug(`ai.configuration.admin.${kind}.update accepted`);
      return updated;
    } catch {
      // Driver and schema failures may contain the credential or the full stored document.
      this.$logger.debug(`ai.configuration.admin.${kind}.update failed`);
      throw new Error('AI_CONFIGURATION_UPDATE_FAILED');
    }
  }

  private async writeOverride<K extends AiConfigKind>(
    kind: K,
    name: string,
    row: AiOverrideRow<AiDefinitionByKind[K]> | undefined,
    overrides: AiDefinitionByKind[K],
  ) {
    const id = row?.id;
    if (kind === 'provider') {
      const model = this.scope.model.aiProvider;
      return id === undefined
        ? await model.insert({ name, overrides })
        : await model.update({ id, overrides });
    }
    if (kind === 'model') {
      const model = this.scope.model.aiModel;
      return id === undefined
        ? await model.insert({ name, overrides })
        : await model.update({ id, overrides });
    }
    const model = this.scope.model.aiScene;
    return id === undefined
      ? await model.insert({ name, overrides })
      : await model.update({ id, overrides });
  }

  private readProviderDocument(value: unknown): IAiProviderDefinition {
    assertAiDatabaseDocument(value, 'provider');
    // Older overrides may contain a routing marker; it no longer affects resolution.
    const { adminRoute: _adminRoute, ...document } = parseAiConfiguration(
      aiProviderStoredSchema,
      value,
    );
    return document;
  }

  private hasProviderFactory(name: string): boolean {
    const factories = this.scope.config.providerFactories;
    return Object.hasOwn(factories, name) && typeof factories[name] === 'function';
  }

  private validateProvider(config: IAiProviderDefinition): void {
    if (!config.factory || !this.hasProviderFactory(config.factory)) {
      throw new AiConfigurationUnavailableError(
        'ChatProviderConfigurationRequired',
        'AI_PROVIDER_FACTORY_NOT_REGISTERED',
      );
    }
  }

  private async validateModel(
    config: IAiModelDefinition,
    fresh?: typeof freshOverride,
  ): Promise<void> {
    if (!config.provider) {
      throw new AiConfigurationUnavailableError(
        'ChatProviderConfigurationRequired',
        'AI_MODEL_INCOMPLETE',
      );
    }
    if (!config.modelId?.trim())
      throw new AiConfigurationUnavailableError('ChatModelIdRequired', 'AI_MODEL_INCOMPLETE');
    await this.resolveProviderByName(config.provider, fresh);
  }
}
