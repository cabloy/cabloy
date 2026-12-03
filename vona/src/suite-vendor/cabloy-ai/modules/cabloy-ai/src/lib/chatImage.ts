import type { JSONSchema7 } from 'ai';
import type { IControllerToolEntry, ToolSchema } from 'vona-module-a-ssr';

import { asSchema, jsonSchema } from 'ai';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import sharp from 'sharp';
import { deepExtend, runWithZodQueryCoercion } from 'vona';
import {
  imageUploadBase64MaxSize,
  imageUploadBase64MimeTypes,
  matchesImageMimeType,
} from 'vona-module-a-image';
import { resolveSchema } from 'vona-module-a-ssr';
import { z } from 'zod';

import { chatToolPayloadSchema } from './chatProposal.ts';

export const prepareImageToolName = 'cabloy_prepare_image';
export const imageSkillName = 'cabloy-mcp-image';
export const stageImageReplacementToolName = 'cabloy_stage_image_replacement';
export const uploadImageToolName = 'a-image_image_uploadBase64';
export const imagePolicyToolName = 'a-image_image_getUploadPolicy';
export const chatImageMaxPixels = 16_000_000;

const scene = z.string().min(1).max(128);
const toolName = z.string().regex(/^[\w-]{1,128}$/);
const field = z.string().min(1).max(128);
const mimeType = z.enum(imageUploadBase64MimeTypes);
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const dimension = z.number().int().positive().max(chatImageMaxPixels);

const imageIdentity = z.union([z.number().int().positive(), z.string().regex(/^[1-9]\d{0,19}$/)]);
const replaceTargetSchema = z.strictObject({
  tool: toolName,
  view: toolName,
  field,
  id: imageIdentity,
});
export const chatImageDraftSchema = z.uuid();
export const chatImagePrepareSchema = z
  .strictObject({
    imageScene: scene,
    create: z.strictObject({ tool: toolName, field, args: chatToolPayloadSchema }).optional(),
    replace: replaceTargetSchema.optional(),
  })
  .refine(value => !(value.create && value.replace));

export const chatImagePrepareInputSchema = jsonSchema<z.infer<typeof chatImagePrepareSchema>>(
  () =>
    z.toJSONSchema(chatImagePrepareSchema, {
      target: 'draft-07',
      io: 'input',
      override: ({ jsonSchema }) => {
        // JSON object keys are already strings. Keep the recursive value constraints.
        if (isDeepStrictEqual(jsonSchema.propertyNames, { type: 'string' })) {
          delete jsonSchema.propertyNames;
        }
      },
    }) as JSONSchema7,
  { validate: asSchema(chatImagePrepareSchema).validate },
);

// Expose only the browser preparation surface, not provider/client options or scene metadata.
const processingSchema = z.object({
  enableCrop: z.boolean().optional(),
  cropAspectRatio: z.number().positive().optional(),
  cropShape: z.enum(['rect', 'round']).optional(),
  resize: z
    .object({
      width: dimension.optional(),
      height: dimension.optional(),
      fit: z.enum(['scale-down', 'contain', 'cover', 'crop', 'pad']).optional(),
      background: z.string().optional(),
      format: z.enum(['auto', 'webp', 'jpeg', 'png']).optional(),
      quality: z.number().optional(),
    })
    .optional(),
});

const nativePolicySchema = z.object({
  imageScene: scene,
  public: z.boolean(),
  maxSize: z.number().int().positive().optional(),
  mimeTypes: z.array(z.string()).optional(),
  extensions: z.array(z.string()).optional(),
  processing: processingSchema.optional(),
});

const policySchema = nativePolicySchema.extend({
  maxSize: z.number().int().positive().max(imageUploadBase64MaxSize),
  mimeTypes: z.array(mimeType).min(1),
  extensions: z.array(z.string()).min(1),
  maxPixels: z.literal(chatImageMaxPixels),
});

export const chatImageReviewSchema = z.strictObject({
  digest,
  size: z.number().int().positive().max(imageUploadBase64MaxSize),
  mimeType,
  width: dimension,
  height: dimension,
});
export type TypeChatImageReview = z.infer<typeof chatImageReviewSchema>;
const reviewedImageSchema = chatImageReviewSchema.extend({ token: z.uuid() });
const bindingLabelSchema = z.strictObject({ tool: toolName, field });
export const chatImageProposalSchema = z.strictObject({
  draftId: chatImageDraftSchema,
  policy: policySchema,
  policyKey: digest,
  create: bindingLabelSchema.optional(),
  review: reviewedImageSchema.optional(),
});
export type TypeChatImageProposal = z.infer<typeof chatImageProposalSchema>;

const bindingSchema = bindingLabelSchema.extend({
  controller: z.string(),
  action: z.literal('create'),
  grouped: z.boolean(),
  args: chatToolPayloadSchema,
});
const replaceBindingSchema = replaceTargetSchema.extend({
  controller: z.string(),
  previousImageId: imageIdentity.nullable(),
});
export const chatImageStateSchema = chatImageProposalSchema
  .extend({
    create: bindingSchema.optional(),
    replace: replaceBindingSchema.optional(),
  })
  .refine(value => !(value.create && value.replace));
export type TypeChatImageState = z.infer<typeof chatImageStateSchema>;
export type TypeChatImageBinding = z.infer<typeof bindingSchema>;
export type TypeChatImageReplaceBinding = z.infer<typeof replaceBindingSchema>;
export type TypeChatImageIdentity = z.infer<typeof imageIdentity>;
export const chatImageReceiptSchema = z.strictObject({
  result: z.strictObject({ id: imageIdentity }),
});
export type TypeChatImageReceipt = z.infer<typeof chatImageReceiptSchema>;

const formats = {
  'image/jpeg': { format: 'jpeg', extensions: ['.jpg', '.jpeg'] },
  'image/png': { format: 'png', extensions: ['.png'] },
  'image/webp': { format: 'webp', extensions: ['.webp'] },
} as const;

export function resolveChatImagePolicy(raw: unknown, imageScene: string) {
  const parsed = nativePolicySchema.safeParse(raw);
  if (!parsed.success || parsed.data.imageScene !== imageScene) return;
  const { maxSize, mimeTypes, extensions, processing, public: isPublic } = parsed.data;
  const allowedExtension = (extension: string) =>
    !extensions?.length || extensions.includes(extension);
  const allowedMimeTypes = imageUploadBase64MimeTypes.filter(
    type =>
      (!mimeTypes?.length || matchesImageMimeType(type, mimeTypes)) &&
      formats[type].extensions.some(allowedExtension),
  );
  const allowedExtensions = allowedMimeTypes
    .flatMap(type => [...formats[type].extensions])
    .filter(allowedExtension);
  const resize = processing?.resize;
  if (
    !allowedMimeTypes.length ||
    (resize?.format &&
      resize.format !== 'auto' &&
      !allowedMimeTypes.some(type => formats[type].format === resize.format)) ||
    (resize?.width ?? 1) * (resize?.height ?? 1) > chatImageMaxPixels
  ) {
    return;
  }
  const policy = {
    imageScene,
    public: isPublic,
    maxSize: Math.min(maxSize ?? imageUploadBase64MaxSize, imageUploadBase64MaxSize),
    mimeTypes: allowedMimeTypes,
    extensions: allowedExtensions,
    maxPixels: chatImageMaxPixels,
    ...(processing && { processing }),
  } as const;
  return { policy, policyKey: sha256(JSON.stringify(policy)) };
}

export function sha256(value: string | Buffer) {
  return createHash('sha256').update(value).digest('hex');
}

export function reviewedImageFilename(
  policy: TypeChatImageState['policy'],
  review: TypeChatImageReview,
) {
  const { size, mimeType, width, height } = review;
  const resize = policy.processing?.resize;
  if (
    size > policy.maxSize ||
    !policy.mimeTypes.includes(mimeType) ||
    width * height > policy.maxPixels ||
    (resize?.width && resize.width !== width) ||
    (resize?.height && resize.height !== height) ||
    (resize?.format && resize.format !== 'auto' && resize.format !== formats[mimeType].format)
  ) {
    return;
  }
  const extension = formats[mimeType].extensions.find(item => policy.extensions.includes(item));
  if (extension) return `chat-image${extension}`;
}

export async function validateReviewedImage(bytes: Buffer, review: TypeChatImageReview) {
  if (bytes.length !== review.size || sha256(bytes) !== review.digest) return false;
  try {
    const image = sharp(bytes, { limitInputPixels: chatImageMaxPixels, failOn: 'warning' });
    // Reject animation, orientation-dependent dimensions, and mismatched MIME, then decode
    // all reviewed pixels. Never transform the bytes that will be sent to the native Action.
    const { format, width, height, orientation, pages } = await image.metadata();
    if (
      format !== formats[review.mimeType].format ||
      width !== review.width ||
      height !== review.height ||
      (orientation !== undefined && orientation !== 1) ||
      (pages !== undefined && pages !== 1)
    ) {
      return false;
    }
    await image.toColourspace('srgb').raw().toBuffer();
    return true;
  } catch {
    return false;
  }
}

export function isChatImageAction(entry: IControllerToolEntry, name: string) {
  return (
    entry.declaration.name === name &&
    entry.identity.controller === 'a-image.controller.image' &&
    (name === uploadImageToolName
      ? entry.identity.action === 'uploadBase64' && !entry.readOnly
      : name === imagePolicyToolName &&
        entry.identity.action === 'getUploadPolicy' &&
        entry.readOnly)
  );
}

export function chatImageCreateSlot(entry: IControllerToolEntry) {
  if (entry.readOnly || entry.identity.action !== 'create') return;
  return chatImageSlot(entry);
}

export function chatImageReplaceSlot(entry: IControllerToolEntry) {
  if (
    entry.readOnly ||
    !entry.standardCrudUpdate ||
    entry.identity.action !== 'update' ||
    !entry.resource
  ) {
    return;
  }
  // A standard record update takes its identity from the route, not the editable body.
  if (!entry.inputContract.properties?.params || entry.bodyArgumentPath?.length !== 1) return;
  return chatImageSlot(entry);
}

function chatImageSlot(entry: IControllerToolEntry) {
  if (!entry.bodyArgumentPath) return;
  const root = entry.inputContract;
  const defs = root.$defs ?? {};
  const grouped = entry.bodyArgumentPath.length > 0;
  const body = grouped && root.properties?.body ? resolveSchema(root.properties.body, defs) : root;
  const schemaScene = body.rest?.schemaScene;
  const slots: { field: string; imageScene: string; grouped: boolean }[] = [];
  for (const [field, property] of Object.entries(body.properties ?? {})) {
    const schema = resolveSchema(property as ToolSchema, defs);
    const base = schema.rest;
    if (!base) continue;
    const rest = deepExtend(
      {},
      base,
      ['form-view', 'form-create', 'filter'].includes(schemaScene) ? base.form : undefined,
      schemaScene ? base[schemaScene] : undefined,
    );
    if (
      rest.readonly === true ||
      schema.readOnly === true ||
      rest.fieldSource ||
      !['basic-image:formFieldImage', 'start-image:formFieldImage'].includes(rest.render as string)
    ) {
      continue;
    }
    const imageScene = scene.safeParse(rest.options?.imageScene);
    const choices = (schema.anyOf ?? schema.oneOf ?? [schema]).map(
      (item: ToolSchema) => resolveSchema(item, defs).type,
    );
    if (
      imageScene.success &&
      choices.some((type: string) => ['string', 'number', 'integer'].includes(type)) &&
      choices.every((type: string) => ['string', 'number', 'integer', 'null'].includes(type))
    ) {
      slots.push({ field, imageScene: imageScene.data, grouped });
    }
  }
  if (slots.length === 1) return slots[0];
}

export function isChatImageReplaceView(update: IControllerToolEntry, view: IControllerToolEntry) {
  return (
    !!update.resource &&
    view.resource === update.resource &&
    view.identity.controller === update.identity.controller &&
    view.readOnly &&
    view.identity.action === 'view'
  );
}

export function matchesChatImageReplaceBinding(
  entry: IControllerToolEntry,
  binding: TypeChatImageReplaceBinding,
  imageScene: string,
) {
  return (
    entry.declaration.name === binding.tool &&
    entry.identity.controller === binding.controller &&
    isDeepStrictEqual(chatImageReplaceSlot(entry), {
      field: binding.field,
      imageScene,
      grouped: true,
    })
  );
}

export function chatImageDetailIdentity(
  view: IControllerToolEntry,
  detail: Record<string, unknown>,
  id: TypeChatImageIdentity,
  field: string,
) {
  const contract = resolveSchema(view.outputContract, view.outputContract.$defs ?? {});
  if (
    !contract.properties ||
    !Object.hasOwn(contract.properties, 'id') ||
    !Object.hasOwn(contract.properties, field) ||
    !Object.hasOwn(detail, 'id') ||
    detail.id !== id
  ) {
    return;
  }
  if (!Object.hasOwn(detail, field)) {
    if (!contract.required?.includes(field)) return null;
    return;
  }
  const value = detail[field];
  if (value === null) return null;
  const parsed = runWithZodQueryCoercion(false, () => imageIdentity.safeParse(value));
  if (parsed.success && parsed.data === value) return parsed.data;
}

export function argsWithChatImage(
  binding: TypeChatImageBinding,
  id: TypeChatImageReceipt['result']['id'],
) {
  const args = binding.args;
  return binding.grouped
    ? { ...args, body: { ...(args.body as object), [binding.field]: id } }
    : { ...args, [binding.field]: id };
}

export function matchesChatImageBinding(
  entry: IControllerToolEntry,
  binding: TypeChatImageBinding,
  imageScene: string,
) {
  return (
    entry.declaration.name === binding.tool &&
    entry.identity.controller === binding.controller &&
    entry.identity.action === binding.action &&
    isDeepStrictEqual(chatImageCreateSlot(entry), {
      field: binding.field,
      imageScene,
      grouped: binding.grouped,
    })
  );
}
