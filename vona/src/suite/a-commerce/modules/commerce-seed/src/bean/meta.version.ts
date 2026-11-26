import type { IMetaVersionSeed, IMetaVersionSeedOptions } from 'vona-module-a-version';

import { BeanBase } from 'vona';
import { Meta } from 'vona-module-a-meta';

@Meta()
export class MetaVersion extends BeanBase implements IMetaVersionSeed {
  async seed(_options: IMetaVersionSeedOptions) {
    const scopeCatalog = this.$scope.commerceCatalog;

    const electronics = await scopeCatalog.model.category.insert({
      name: 'Electronics',
      published: true,
      description: 'Consumer electronics for Commerce testing.',
    });
    const homeKitchen = await scopeCatalog.model.category.insert({
      name: 'Home & Kitchen',
      published: true,
      description: 'Home and kitchen products for Commerce testing.',
    });

    const products = [
      {
        categoryId: electronics.id,
        title: 'Mechanical Keyboard',
        description: 'A compact mechanical keyboard for daily work.',
        dimensions: [
          {
            key: 'layout',
            label: 'Keyboard Layout',
            values: [
              { key: 'us', label: 'US' },
              { key: 'uk', label: 'UK' },
            ],
          },
          {
            key: 'lighting',
            label: 'Lighting',
            values: [
              { key: 'none', label: 'None' },
              { key: 'rgb', label: 'RGB' },
            ],
          },
        ],
        variants: [
          {
            values: { layout: 'us', lighting: 'none' },
            code: 'MKB-US',
            priceCents: 12999,
            onHand: 15,
          },
          {
            values: { layout: 'us', lighting: 'rgb' },
            code: 'MKB-US-RGB',
            priceCents: 14999,
            onHand: 8,
          },
          {
            values: { layout: 'uk', lighting: 'none' },
            code: 'MKB-UK',
            priceCents: 12999,
            onHand: 10,
          },
          {
            values: { layout: 'uk', lighting: 'rgb' },
            code: 'MKB-UK-RGB',
            priceCents: 14999,
            onHand: 6,
          },
        ],
      },
      {
        categoryId: electronics.id,
        title: 'Wireless Headphones',
        description: 'Comfortable wireless headphones with clear sound.',
        dimensions: [{ key: 'color', label: 'Color', values: [{ key: 'black', label: 'Black' }] }],
        variants: [{ values: { color: 'black' }, code: 'HPH-BLK', priceCents: 7999, onHand: 24 }],
      },
      {
        categoryId: homeKitchen.id,
        title: 'Pour-Over Coffee Set',
        description: 'A complete pour-over coffee brewing set.',
        dimensions: [],
        variants: [{ values: {}, code: 'COF-SET-01', priceCents: 4599, onHand: 30 }],
      },
    ];

    for (const { dimensions, variants, ...fields } of products) {
      const product = await scopeCatalog.model.product.insert({ ...fields, published: true });
      const { revision } = await scopeCatalog.service.skuMatrix.view(product);
      await scopeCatalog.service.product.update(product.id, {
        skuMatrixForm: {
          revision,
          dimensions,
          items: variants.map(({ values, code, priceCents, onHand }) => ({
            key: JSON.stringify(Object.entries(values).sort()),
            code,
            priceCents,
            lifecycle: 'active' as const,
            stock: { expectedOnHand: 0, targetOnHand: onHand },
          })),
        },
      });
    }
  }
}
