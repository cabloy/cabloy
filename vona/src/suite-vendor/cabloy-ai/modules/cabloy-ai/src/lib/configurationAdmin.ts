import { z } from 'zod';

import {
  aiConfigNameSchema,
  aiModelSchema,
  aiProviderSchema,
  parseAiConfiguration,
} from './configuration.ts';

// The Resource router also treats create and picker as static paths (case-insensitively).
export const aiResourceNameSchema = aiConfigNameSchema.refine(
  name =>
    !/[^\w:.-]/.test(name) &&
    !['.', '..', 'create', 'picker', 'prototype'].includes(name.toLowerCase()) &&
    !Object.getOwnPropertyNames(Object.prototype).some(
      key => key.toLowerCase() === name.toLowerCase(),
    ),
  'Invalid AI configuration name',
);

export const aiProviderKeyIntentSchema = z.enum(['keep', 'set', 'clear']);
export const aiProviderKeySchema = aiProviderSchema.shape.options
  .unwrap()
  .shape.apiKey.unwrap()
  .max(4096);
export const aiProviderAdminFactorySchema = z.string().min(1);
export const aiProviderAdminEnabledUpdateSchema = z.preprocess((value, ctx) => {
  // Keep the JSON boolean contract even when OpenAPI probes with query coercion enabled.
  if (value !== undefined && typeof value !== 'boolean') {
    ctx.addIssue('Availability must be a boolean when supplied');
  }
  return value;
}, aiProviderSchema.shape.enabled);
const aiProviderAdminBaseURLSchema = z.url().refine(isAiAdminBaseURL);
export const aiProviderAdminCreateSchema = z.strictObject({
  name: aiResourceNameSchema,
  factory: aiProviderAdminFactorySchema,
  baseURL: aiProviderAdminBaseURLSchema.optional(),
  apiKey: aiProviderKeySchema.regex(/\S/).optional(),
});
export const aiProviderAdminBaseURLUpdateSchema = z.preprocess(
  (value, ctx) => {
    // OpenAPI probes with query coercion enabled, which otherwise treats null as omission.
    if (value === null) ctx.addIssue('Base URL must be a string when supplied');
    return value;
  },
  z.union([aiProviderAdminBaseURLSchema, z.literal('')]).optional(),
);
export const aiProviderAdminUpdateSchema = z
  .strictObject(
    {
      factory: aiProviderAdminFactorySchema.optional(),
      baseURL: aiProviderAdminBaseURLUpdateSchema,
      enabled: aiProviderAdminEnabledUpdateSchema,
      keyIntent: aiProviderKeyIntentSchema.optional(),
      apiKey: aiProviderKeySchema.optional(),
    },
    { error: 'Invalid Provider update' },
  )
  .refine(
    ({ keyIntent, apiKey }) => (keyIntent === 'set' ? !!apiKey?.trim() : apiKey === undefined),
    'Provide a new key only when replacing the stored key',
  );

export const aiAdminTemperatureSchema = aiModelSchema.shape.generation
  .unwrap()
  .shape.temperature.unwrap();
export const aiAdminMaxRetriesSchema = aiModelSchema.shape.request
  .unwrap()
  .shape.maxRetries.unwrap();
const aiTuningAdminFields = {
  temperature: aiAdminTemperatureSchema.optional(),
  maxRetries: aiAdminMaxRetriesSchema.optional(),
};
const aiTuningAdminPatchFields = {
  temperature: aiAdminTemperatureSchema.nullable().optional(),
  maxRetries: aiAdminMaxRetriesSchema.nullable().optional(),
};
export const aiSceneAdminUpdateSchema = z.strictObject({
  aiModel: aiResourceNameSchema.optional(),
  ...aiTuningAdminPatchFields,
});

export const aiAdminModelIdSchema = z.string().max(200).regex(/\S/);
export const aiModelAdminCreateSchema = z.strictObject({
  name: aiResourceNameSchema,
  provider: aiResourceNameSchema,
  modelId: aiAdminModelIdSchema,
  ...aiTuningAdminFields,
});
export const aiModelAdminUpdateSchema = z.strictObject({
  provider: aiResourceNameSchema.optional(),
  modelId: aiAdminModelIdSchema.optional(),
  ...aiTuningAdminPatchFields,
});

export const aiAdminStatusSchema = z.enum(['configured', 'incomplete', 'disabled', 'invalid']);
export type AiAdminStatus = z.infer<typeof aiAdminStatusSchema>;
export type AiProviderAdminCreate = z.infer<typeof aiProviderAdminCreateSchema>;
export type AiProviderAdminUpdate = z.infer<typeof aiProviderAdminUpdateSchema>;
export type AiSceneAdminUpdate = z.infer<typeof aiSceneAdminUpdateSchema>;
export type AiModelAdminCreate = z.infer<typeof aiModelAdminCreateSchema>;
export type AiModelAdminUpdate = z.infer<typeof aiModelAdminUpdateSchema>;

export interface IAiAdminView {
  id: string;
  hasOverride: boolean;
  status: AiAdminStatus;
}

export interface IAiProviderAdminView {
  id: string;
  factory?: string;
  apiKeyMasked?: string;
  baseURL?: string;
  enabled?: boolean;
  status: AiAdminStatus;
  canReset: boolean;
  providerFactories?: string[];
}

export interface IAiProviderAdminListItem extends IAiProviderAdminView {
  databaseOnly: boolean;
}

export function aiAdminMaskApiKey(value: string | undefined): string | undefined {
  if (!value) return;
  const characters = Array.from(value);
  // Never reveal the entire credential when the prefix and suffix would touch or overlap.
  if (characters.length <= 10) return '••••••••';
  return `${characters.slice(0, 6).join('')}...${characters.slice(-4).join('')}`;
}

function isAiAdminBaseURL(value: string): boolean {
  if (!/^https?:\/\//i.test(value) || /[\s\\?#@]/.test(value)) return false;
  const url = URL.parse(value);
  return !!url && !url.username && !url.password && !url.search && !url.hash;
}

export function aiAdminDisplayBaseURL(
  value: string | undefined,
  apiKey?: string,
): string | undefined {
  if (!value || !isAiAdminBaseURL(value)) return;
  if (apiKey) {
    // Credentials must stay write-only even when embedded in a URL path.
    try {
      if (value.includes(apiKey) || decodeURIComponent(value).includes(apiKey)) return;
    } catch {
      return;
    }
  }
  return value;
}

export interface IAiTuningAdminView extends IAiAdminView {
  temperature?: number;
  maxRetries?: number;
  effectiveTemperature?: number;
  effectiveMaxRetries?: number;
}

export interface IAiSceneAdminListItem extends IAiTuningAdminView {
  aiModel?: string;
  supportsModelOverride: boolean;
}

export interface IAiSceneAdminView extends IAiSceneAdminListItem {
  canReset: boolean;
}

export interface IAiModelAdminListItem extends IAiTuningAdminView {
  provider?: string;
  modelId?: string;
}

export interface IAiModelAdminView extends IAiModelAdminListItem {
  canReset: boolean;
}

export function isAiResourceName(name: unknown): name is string {
  return aiResourceNameSchema.safeParse(name).success;
}

export function readAiAdminField<T extends z.ZodType>(
  schema: T,
  value: unknown,
): z.output<T> | undefined {
  try {
    return parseAiConfiguration(schema, value);
  } catch {
    // Invalid stored values do not enter the form; the status reports invalid configuration.
  }
}
