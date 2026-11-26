import { z } from 'zod';

const optionKey = z.string().regex(/^[a-z0-9_-]{1,32}$/);
const identity = z.union([z.string().regex(/^\d+$/).max(20), z.number().int().positive()]);
const quantity = z.number().int().min(0).max(2_147_483_647);
const lifecycle = z.enum(['draft', 'active', 'inactive', 'archived']);
const option = z.object({ key: optionKey, label: z.string().min(1).max(100) });

export const skuMatrixDimensionsSchema = z
  .array(
    option.extend({
      values: z
        .array(option.extend({ label: z.string().min(1).max(255) }))
        .min(1)
        .max(25),
    }),
  )
  .max(4);

const skuFields = {
  code: z.string().min(1).max(100),
  priceCents: quantity,
  lifecycle,
};
const combinationKey = z.string().min(2).max(300);
const revision = z.string().regex(/^[a-f0-9]{64}$/);

export const skuMatrixUpdateSchema = z.object({
  revision,
  dimensions: skuMatrixDimensionsSchema,
  items: z
    .array(
      z.object({
        ...skuFields,
        key: combinationKey,
        id: identity.optional(),
        stock: z.object({ expectedOnHand: quantity, targetOnHand: quantity }).optional(),
      }),
    )
    .min(1)
    .max(100),
  removedSkuIds: z.array(identity).max(100).optional(),
});

export const skuMatrixViewSchema = z.object({
  revision,
  configured: z.boolean(),
  dimensions: skuMatrixDimensionsSchema,
  items: z.array(
    z.object({
      ...skuFields,
      key: combinationKey.optional(),
      id: identity,
      onHand: quantity,
      reserved: quantity,
      available: quantity,
    }),
  ),
});

export type TypeSkuMatrixDimensions = z.infer<typeof skuMatrixDimensionsSchema>;
export type TypeSkuMatrixUpdate = z.infer<typeof skuMatrixUpdateSchema>;
export type TypeSkuMatrixView = z.infer<typeof skuMatrixViewSchema>;
