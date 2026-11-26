import type { IDecoratorDtoOptions } from 'vona-module-a-web';

import { $makeMetadata, Api, v } from 'vona-module-a-openapiutils';
import { $Dto } from 'vona-module-a-orm';
import { Dto } from 'vona-module-a-web';
import { ZovaRender } from 'zova-rest-cabloy-basic-admin';

import type { TypeSkuMatrixUpdate, TypeSkuMatrixView } from '../lib/productSkuMatrix.ts';

import { $locale } from '../.metadata/locales.ts';
import { skuMatrixUpdateSchema, skuMatrixViewSchema } from '../lib/productSkuMatrix.ts';
import { ModelProduct } from '../model/product.ts';

export interface IDtoOptionsProductUpdate extends IDecoratorDtoOptions<
  'productContentForm' | 'skuMatrixForm'
> {}

@Dto<IDtoOptionsProductUpdate>({
  openapi: { title: $locale('UpdateProduct') },
  fields: {
    productContentForm: $makeMetadata(
      ZovaRender.fieldSource('productContentForm.descriptionMarkdown'),
      ZovaRender.field('basic-markdown:formFieldMarkdown'),
    ),
    skuMatrix: $makeMetadata(ZovaRender.visible(false), ZovaRender.readonly(true)),
    skuMatrixForm: $makeMetadata(ZovaRender.field('commerce-catalog:formFieldSkuMatrix')),
  },
  blocks: [
    ZovaRender.block('basic-pageentry:blockPageEntry', {
      pageTitleKey: 'title',
      blocks: [
        ZovaRender.block('basic-pageentry:blockForm', {
          blocks: [
            ZovaRender.block('basic-form:blockFormLayout', {
              formLayout: {
                children: [
                  {
                    type: 'group',
                    title: $locale('Product'),
                    children: [
                      {
                        type: 'section',
                        columns: { default: 1, md: 2 },
                        children: [
                          { type: 'field', name: 'title' },
                          { type: 'field', name: 'categoryId' },
                          { type: 'field', name: 'published' },
                          { type: 'field', name: 'description', span: { default: 1, md: 2 } },
                        ],
                      },
                    ],
                  },
                  {
                    type: 'group',
                    title: $locale('ProductContent'),
                    children: [
                      {
                        type: 'section',
                        children: [{ type: 'field', name: 'productContentForm' }],
                      },
                    ],
                  },
                  {
                    type: 'group',
                    title: $locale('SkuMatrix'),
                    children: [
                      {
                        type: 'section',
                        children: [{ type: 'field', name: 'skuMatrixForm' }],
                      },
                    ],
                  },
                ],
              },
            }),
          ],
        }),
        ZovaRender.block('basic-pageentry:blockToolbarRow', {
          actions: [
            ZovaRender.formActionRow('basic-form:actionSubmit', {
              permission: { actionInherit: 'update', formScene: ['create', 'edit'] },
            }),
            ZovaRender.formActionRow('basic-form:actionBack', { permission: { public: true } }),
          ],
        }),
      ],
    }),
  ],
})
export class DtoProductUpdate extends $Dto.update(() => ModelProduct, {
  columns: ['title', 'categoryId', 'published', 'description'],
  include: { productContentForm: true },
}) {
  @Api.field(ZovaRender.visible(false), ZovaRender.readonly(true), skuMatrixViewSchema.optional())
  skuMatrix?: TypeSkuMatrixView;

  @Api.field(v.title($locale('SkuMatrix')), skuMatrixUpdateSchema.optional())
  skuMatrixForm?: TypeSkuMatrixUpdate;
}
