import assert from 'node:assert';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { app } from 'vona-mock';
import {
  DtoProductCreate,
  DtoProductPublic,
  DtoProductPublicDetail,
  DtoProductSelectResItem,
  DtoProductUpdate,
  DtoProductView,
} from 'vona-module-commerce-catalog';

function findComponent(apiJson: any, predicate: (properties: any) => boolean) {
  return Object.values(apiJson.components!.schemas as any).find(item => {
    return predicate((item as any).properties);
  }) as any;
}

function getEntryBlocks(component: any) {
  const pageEntry = component?.rest?.blocks?.[0];
  const formBlock = pageEntry?.options?.blocks?.[0];
  const toolbarBlock = pageEntry?.options?.blocks?.[1];
  assert.equal(pageEntry?.render, 'basic-pageentry:blockPageEntry');
  assert.equal(formBlock?.render, 'basic-pageentry:blockForm');
  assert.equal(toolbarBlock?.render, 'basic-pageentry:blockToolbarRow');
  return { formBlock, toolbarBlock };
}

function getEntryForm(component: any) {
  return getEntryBlocks(component).toolbarBlock;
}

function assertProductFormGroups(component: any, productFields: string[], matrix = false) {
  const { formBlock } = getEntryBlocks(component);
  const layoutBlock = formBlock?.options?.blocks?.[0];
  assert.equal(layoutBlock?.render, 'basic-form:blockFormLayout');
  const groups = layoutBlock?.options?.formLayout?.children;
  const expectedFields = [productFields, ['productContentForm']];
  if (matrix) expectedFields.push(['skuMatrixForm']);
  assert.deepEqual(
    groups?.map((group: any) => group.type),
    expectedFields.map(() => 'group'),
  );
  assert.deepEqual(
    groups.map((group: any) => group.children[0].children.map((field: any) => field.name)),
    expectedFields,
  );
}

describe('productPresentation.test.ts', () => {
  it('action:product:presentationMetadata', async () => {
    await app.bean.executor.mockCtx(async () => {
      const createJson = await app.bean.openapi.generateJsonOfClass(DtoProductCreate);
      const createComponent = findComponent(createJson, properties => {
        return properties?.title && properties?.categoryId && properties?.published;
      });
      assert.deepEqual(Object.keys(createComponent.properties).sort(), [
        'categoryId',
        'description',
        'productContentForm',
        'published',
        'title',
      ]);
      assert.equal(
        createComponent.properties.categoryId.rest.form.render,
        'basic-resource:formFieldResourcePicker',
      );
      assert.deepEqual(createComponent.properties.categoryId.rest.form.options, {
        resource: 'commerce-catalog:category',
        relationName: 'category',
      });
      assert.equal(
        createComponent.properties.published.rest.form.render,
        'basic-select:formFieldSelect',
      );
      assert.deepEqual(
        createComponent.properties.published.rest.form.options.items.map((item: any) => item.value),
        [false, true],
      );
      assert.equal(
        createComponent.properties.productContentForm.rest.fieldSource,
        'productContentForm.descriptionMarkdown',
      );
      assert.equal(
        createComponent.properties.productContentForm.rest.form.render,
        'basic-markdown:formFieldMarkdown',
      );
      assert.equal(createComponent.properties.published.default, false);
      assertProductFormGroups(createComponent, ['title', 'categoryId', 'published', 'description']);
      const createToolbar = getEntryForm(createComponent);
      assert.deepEqual(
        createToolbar.options.actions.map((action: any) => action.render),
        ['basic-form:actionSubmit', 'basic-form:actionBack'],
      );

      const updateJson = await app.bean.openapi.generateJsonOfClass(DtoProductUpdate);
      const updateComponent = findComponent(updateJson, properties => {
        return properties?.title && properties?.categoryId && properties?.published;
      });
      assert.deepEqual(Object.keys(updateComponent.properties).sort(), [
        'categoryId',
        'description',
        'productContentForm',
        'published',
        'skuMatrix',
        'skuMatrixForm',
        'title',
      ]);
      assert.equal(updateComponent.properties.skuMatrix.rest.visible, false);
      assert.equal(updateComponent.properties.skuMatrix.rest.readonly, true);
      assert.notEqual(updateComponent.required?.includes('skuMatrix'), true);
      assert.notEqual(updateComponent.required?.includes('skuMatrixForm'), true);
      const matrixForm = updateComponent.properties.skuMatrixForm;
      assert.equal(matrixForm.rest.form.render, 'commerce-catalog:formFieldSkuMatrix');
      assert.deepEqual(Object.keys(matrixForm.properties).sort(), [
        'dimensions',
        'items',
        'removedSkuIds',
        'revision',
      ]);
      assert.equal(matrixForm.properties.dimensions.maxItems, 4);
      assert.equal(matrixForm.properties.dimensions.items.properties.values.maxItems, 25);
      assert.equal(matrixForm.properties.items.maxItems, 100);
      const formItem = matrixForm.properties.items.items;
      assert.deepEqual(Object.keys(formItem.properties).sort(), [
        'code',
        'id',
        'key',
        'lifecycle',
        'priceCents',
        'stock',
      ]);
      assert.notEqual(formItem.required?.includes('stock'), true);
      assert.deepEqual(Object.keys(formItem.properties.stock.properties).sort(), [
        'expectedOnHand',
        'targetOnHand',
      ]);
      assert.equal(
        updateComponent.properties.categoryId.rest.form.render,
        'basic-resource:formFieldResourcePicker',
      );
      assert.equal(
        updateComponent.properties.published.rest.form.render,
        'basic-select:formFieldSelect',
      );
      assert.equal(
        updateComponent.properties.productContentForm.rest.fieldSource,
        'productContentForm.descriptionMarkdown',
      );
      assert.equal(
        updateComponent.properties.productContentForm.rest.form.render,
        'basic-markdown:formFieldMarkdown',
      );
      assertProductFormGroups(
        updateComponent,
        ['title', 'categoryId', 'published', 'description'],
        true,
      );

      const viewJson = await app.bean.openapi.generateJsonOfClass(DtoProductView);
      const viewComponent = findComponent(viewJson, properties => {
        return (
          properties?.id && properties?.categoryId && properties?.category && properties?.published
        );
      });
      assert.deepEqual(Object.keys(viewComponent.properties.category.properties).sort(), [
        'id',
        'name',
        'published',
      ]);
      assert.equal(viewComponent.properties.iid.rest.visible, false);
      assert.equal(viewComponent.properties.deleted.rest.visible, false);
      assert.equal(
        viewComponent.properties.categoryId.rest.form.render,
        'basic-resource:formFieldResourcePicker',
      );
      assert.deepEqual(viewComponent.properties.categoryId.rest.form.options, {
        resource: 'commerce-catalog:category',
        relationName: 'category',
      });
      assert.equal(
        viewComponent.properties.published.rest.form.render,
        'basic-select:formFieldSelect',
      );
      assert.equal(
        viewComponent.properties.productContentForm.rest.fieldSource,
        'productContentForm.descriptionMarkdown',
      );
      assert.equal(
        viewComponent.properties.productContentForm.rest.form.render,
        'basic-markdown:formFieldMarkdown',
      );
      assert.equal(viewComponent.properties.skuMatrixForm, undefined);
      assert.equal(viewComponent.required?.includes('skuMatrix'), true);
      const matrix = viewComponent.properties.skuMatrix;
      assert.deepEqual(Object.keys(matrix.properties).sort(), [
        'configured',
        'dimensions',
        'items',
        'revision',
      ]);
      assert.deepEqual(Object.keys(matrix.properties.items.items.properties).sort(), [
        'available',
        'code',
        'id',
        'key',
        'lifecycle',
        'onHand',
        'priceCents',
        'reserved',
      ]);
      assertProductFormGroups(viewComponent, [
        'id',
        'title',
        'categoryId',
        'published',
        'description',
        'createdAt',
        'updatedAt',
      ]);
      const viewToolbar = getEntryForm(viewComponent);
      assert.deepEqual(
        viewToolbar.options.actions.map((action: any) => action.render),
        ['basic-form:actionBack'],
      );

      const listJson = await app.bean.openapi.generateJsonOfClass(DtoProductSelectResItem);
      const listComponent = findComponent(listJson, properties => properties?._operationsRow);
      assert.deepEqual(Object.keys(listComponent.properties.category.properties).sort(), [
        'id',
        'name',
        'published',
      ]);
      assert.equal(
        listComponent.properties.categoryId.rest.table.render,
        'basic-resource:resourcePicker',
      );
      assert.deepEqual(listComponent.properties.categoryId.rest.table.columnProps, {
        resource: 'commerce-catalog:category',
        relationName: 'category',
      });
      assert.equal(listComponent.properties.published.rest.table.render, 'basic-select:select');
      assert.deepEqual(
        listComponent.properties.published.rest.table.columnProps.items.map(
          (item: any) => item.value,
        ),
        [false, true],
      );
      assert.deepEqual(
        listComponent.properties._operationsRow.rest.table.columnProps.actions.map(
          (action: any) => action.render,
        ),
        ['basic-table:actionUpdate', 'basic-table:actionDelete'],
      );

      const publicProductJson = await app.bean.openapi.generateJsonOfClass(DtoProductPublic);
      const publicProductComponent = findComponent(
        publicProductJson,
        properties => properties?.skuAvailables && properties?.description,
      );
      assert.equal(publicProductComponent.properties.descriptionHtml, undefined);

      const publicDetailJson = await app.bean.openapi.generateJsonOfClass(DtoProductPublicDetail);
      const publicDetailComponent = findComponent(
        publicDetailJson,
        properties => properties?.skuAvailables && properties?.descriptionHtml,
      );
      assert.deepEqual(publicDetailComponent.properties.descriptionHtml.type, ['string', 'null']);
      assert.equal(publicDetailComponent.properties.descriptionMarkdown, undefined);
      assert.equal(
        publicProductComponent.properties.skuAvailables.items.$ref,
        '#/components/schemas/commerce-catalog.dto.productPublicSku',
      );
      assert.equal(
        publicDetailComponent.properties.skuAvailables.items.$ref,
        '#/components/schemas/commerce-catalog.dto.productPublicDetailSku',
      );
      const listSku = findComponent(
        publicProductJson,
        properties => properties?.code && properties?.available,
      );
      const detailSku = findComponent(
        publicDetailJson,
        properties => properties?.specificationValues,
      );
      assert.equal(listSku.properties.specificationValues, undefined);
      assert.ok(detailSku.required.includes('specificationValues'));
      assert.equal(detailSku.properties.specificationValues.type, 'array');
      assert.equal(detailSku.properties.specificationValues.items.type, 'string');

      for (const component of [
        createComponent,
        listComponent,
        publicProductComponent,
        publicDetailComponent,
      ]) {
        assert.equal(component.properties.skuMatrix, undefined);
        assert.equal(component.properties.skuMatrixForm, undefined);
        assert.equal(component.properties.skuMatrixDimensions, undefined);
      }

      const filterBlock = listComponent.rest.blocks[0].options.blocks[0];
      const filterLayout = filterBlock.options.blocks[0].options.formLayout;
      const section = filterLayout.children[0];
      assert.equal(section.type, 'section');
      assert.equal(section.layout, 'flow');
      assert.deepEqual(
        section.children.slice(0, 2).map((field: any) => field.name),
        ['title', 'createdAt'],
      );
      assert.equal(section.children[2].block.render, 'basic-page:blockFilterActions');
    });
  });

  it('reads configured SKU matrices and inventory from the managed seed', async () => {
    await app.bean.executor.mockCtx(async () => {
      const catalog = app.scope('commerce-catalog');
      const fixtures: Array<{
        title: string;
        dimensions: string[];
        variants: Array<[Array<[string, string]>, string, number, number]>;
      }> = [
        {
          title: 'Wireless Headphones',
          dimensions: ['color'],
          variants: [[[['color', 'black']], 'HPH-BLK', 7999, 24]],
        },
        {
          title: 'Mechanical Keyboard',
          dimensions: ['layout', 'lighting'],
          variants: [
            [
              [
                ['layout', 'us'],
                ['lighting', 'none'],
              ],
              'MKB-US',
              12999,
              15,
            ],
            [
              [
                ['layout', 'us'],
                ['lighting', 'rgb'],
              ],
              'MKB-US-RGB',
              14999,
              8,
            ],
            [
              [
                ['layout', 'uk'],
                ['lighting', 'none'],
              ],
              'MKB-UK',
              12999,
              10,
            ],
            [
              [
                ['layout', 'uk'],
                ['lighting', 'rgb'],
              ],
              'MKB-UK-RGB',
              14999,
              6,
            ],
          ],
        },
        {
          title: 'Pour-Over Coffee Set',
          dimensions: [],
          variants: [[[], 'COF-SET-01', 4599, 30]],
        },
      ];
      for (const { title, dimensions, variants } of fixtures) {
        const product = await catalog.model.product.get({ title });
        assert.ok(product);
        const matrix = (await catalog.service.product.view(product.id))?.skuMatrix;
        assert.ok(matrix?.configured);
        assert.deepEqual(
          matrix.dimensions.map(item => item.key),
          dimensions,
        );
        assert.deepEqual(
          matrix.items.map(({ key, code, priceCents, lifecycle, onHand, reserved, available }) => ({
            key,
            code,
            priceCents,
            lifecycle,
            onHand,
            reserved,
            available,
          })),
          variants.map(([values, code, priceCents, onHand]) => ({
            key: JSON.stringify(values),
            code,
            priceCents,
            lifecycle: 'active',
            onHand,
            reserved: 0,
            available: onHand,
          })),
        );
      }
    });
  });

  it('action:product:categoryProjection', async () => {
    await app.bean.executor.mockCtx(async () => {
      const suffix = randomUUID().slice(0, 12);
      let categoryId: number | string | undefined;
      let productId: number | string | undefined;
      await app.bean.passport.signinMock();
      try {
        categoryId = await app.bean.executor.performAction('post', '/commerce/catalog/category', {
          body: { name: `presentation-product-category-${suffix}`, published: true },
        });
        productId = await app.bean.executor.performAction('post', '/commerce/catalog/product', {
          body: {
            categoryId,
            title: `presentation-product-${suffix}`,
            published: false,
          },
        });

        const view: any = await app.bean.executor.performAction(
          'get',
          '/commerce/catalog/product/:id',
          {
            params: { id: productId },
          },
        );
        assert.equal(view.skuMatrix.configured, false);
        assert.deepEqual(view.skuMatrix.dimensions, []);
        assert.deepEqual(view.skuMatrix.items, []);
        assert.equal(String(view.categoryId), String(categoryId));
        assert.deepEqual(view.category, {
          id: categoryId,
          name: `presentation-product-category-${suffix}`,
          published: true,
        });

        const select: any = await app.bean.executor.performAction(
          'get',
          '/commerce/catalog/product',
        );
        const item = select.list.find((entry: any) => String(entry.id) === String(productId));
        assert.ok(item);
        assert.deepEqual(item.category, {
          id: categoryId,
          name: `presentation-product-category-${suffix}`,
          published: true,
        });
        assert.equal(item.published, false);
      } finally {
        if (productId) {
          await app.bean.executor.performAction('delete', '/commerce/catalog/product/:id', {
            params: { id: productId },
          });
        }
        if (categoryId) {
          await app.bean.executor.performAction('delete', '/commerce/catalog/category/:id', {
            params: { id: categoryId },
          });
        }
        await app.bean.passport.signout();
      }
    });
  });
});
