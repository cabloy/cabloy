import type { TableIdentity } from 'table-identity';
import type { DtoProductUpdate, DtoProductView } from 'vona-module-commerce-catalog';

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { acquireTestLock, app } from 'vona-mock';

type MatrixUpdate = NonNullable<DtoProductUpdate['skuMatrixForm']>;
type MatrixRow = MatrixUpdate['items'][number];

interface IProductFixture {
  categoryId?: TableIdentity;
  productId?: TableIdentity;
  skuIds: Set<TableIdentity>;
}

const productPath = '/commerce/catalog/product/:id';
const skuPath = '/commerce/catalog/sku/:id';
const physical = { disableDeleted: true };
const uncachedPhysical = { ...physical, disableCacheEntity: true, disableCacheQuery: true };
const otherInstance = { instanceName: 'shareTest' as any };
const color = {
  key: 'color',
  label: 'Color',
  values: [
    { key: 'red', label: 'Red' },
    { key: 'blue', label: 'Blue' },
  ],
};
const size = {
  key: 'size',
  label: 'Size',
  values: [
    { key: 's', label: 'Small' },
    { key: 'l', label: 'Large' },
  ],
};

function row(code: string, key = '[]', fields: Partial<MatrixRow> = {}): MatrixRow {
  return { key, code, priceCents: 1250, lifecycle: 'active', ...fields };
}

function colorKey(value: string) {
  return JSON.stringify([['color', value]]);
}

function variantKey(colorValue: string, sizeValue: string) {
  return JSON.stringify([
    ['color', colorValue],
    ['size', sizeValue],
  ]);
}

async function asAdmin<T>(fn: () => Promise<T>, options?: typeof otherInstance): Promise<T> {
  return await app.bean.executor.mockCtx(async () => {
    await app.bean.passport.signinMock();
    try {
      return await fn();
    } finally {
      await app.bean.passport.signout();
    }
  }, options);
}

async function createProduct(fixtures: IProductFixture[], title: string) {
  const fixture: IProductFixture = { skuIds: new Set() };
  fixtures.push(fixture);
  const catalog = app.scope('commerce-catalog');
  fixture.categoryId = (
    await catalog.model.category.insert({ name: `Matrix ${randomUUID()}`, published: true })
  ).id;
  const product = await catalog.service.product.create({
    categoryId: fixture.categoryId,
    title,
    published: true,
    productContentForm: undefined,
  });
  fixture.productId = product.id;
  return { id: product.id, fixture };
}

async function cleanup(fixtures: IProductFixture[]) {
  const catalog = app.scope('commerce-catalog');
  const trade = app.scope('commerce-trade');
  for (const { categoryId, productId, skuIds } of fixtures.toReversed()) {
    if (productId !== undefined) {
      const skus = await catalog.model.sku.select({ where: { productId } }, uncachedPhysical);
      for (const sku of skus) skuIds.add(sku.id);
    }
    for (const skuId of skuIds) {
      await trade.model.stockAudit.delete({ skuId }, physical);
      await trade.model.stockReservation.delete({ skuId }, physical);
      await trade.model.stockBalance.delete({ skuId }, physical);
      await catalog.model.sku.delete({ id: skuId }, physical);
    }
    if (productId !== undefined) {
      await catalog.model.productContent.delete({ productId }, physical);
      await catalog.model.product.delete({ id: productId }, physical);
    }
    if (categoryId !== undefined) await catalog.model.category.delete({ id: categoryId }, physical);
  }
}

async function readProduct(id: TableIdentity, fixture?: IProductFixture): Promise<DtoProductView> {
  const product = await app.bean.executor.performAction('get', productPath, { params: { id } });
  assert.ok(product?.skuMatrix);
  for (const item of product.skuMatrix.items) fixture?.skuIds.add(item.id);
  return product;
}

async function patchProduct(id: TableIdentity, body: Partial<DtoProductUpdate>) {
  const current = await readProduct(id);
  return app.bean.executor.performAction('patch', productPath, {
    params: { id },
    body: {
      title: current.title,
      categoryId: current.categoryId,
      published: current.published,
      productContentForm: undefined,
      ...body,
    },
  });
}

function removeProduct(id: TableIdentity) {
  return app.bean.executor.performAction('delete', productPath, { params: { id } });
}

function putMatrix(
  id: TableIdentity,
  skuMatrixForm: MatrixUpdate,
  fields: Partial<DtoProductUpdate> = {},
) {
  return patchProduct(id, { ...fields, skuMatrixForm });
}

function stock(expectedOnHand: number, targetOnHand: number) {
  return { expectedOnHand, targetOnHand };
}

describe('productSkuMatrix.test.ts', { concurrency: false }, () => {
  let releaseTestLock: (() => void) | undefined;

  before(async () => {
    releaseTestLock = await acquireTestLock('a-commerce');
  });

  after(() => {
    releaseTestLock?.();
  });

  it('saves all combinations, preserves retained IDs, and audits only explicit inventory deltas', async () => {
    await asAdmin(async () => {
      const fixtures: IProductFixture[] = [];
      const title = `matrix-diff-${randomUUID()}`;
      const catalog = app.scope('commerce-catalog');
      const trade = app.scope('commerce-trade');
      try {
        const { id, fixture } = await createProduct(fixtures, title);
        const initial = (await readProduct(id)).skuMatrix;
        assert.equal(initial.configured, false);
        assert.deepEqual(initial.items, []);
        const redSmall = row(`${title}-rs`, variantKey('red', 's'), { stock: stock(0, 3) });
        const redLarge = row(`${title}-rl`, variantKey('red', 'l'));
        const blueSmall = row(`${title}-bs`, variantKey('blue', 's'), { stock: stock(0, 2) });
        const blueLarge = row(`${title}-bl`, variantKey('blue', 'l'), { lifecycle: 'archived' });
        await putMatrix(
          id,
          {
            revision: initial.revision,
            dimensions: [color, size],
            items: [redSmall, redLarge, blueSmall, blueLarge],
          },
          {
            title,
            categoryId: fixture.categoryId!,
            published: true,
            productContentForm: { descriptionMarkdown: 'Original matrix' },
          },
        );
        const saved = await readProduct(id, fixture);
        const baseline = saved.skuMatrix;
        assert.equal(saved.productContentForm?.descriptionMarkdown, 'Original matrix');
        assert.equal(baseline.configured, true);
        assert.deepEqual(baseline.dimensions, [color, size]);
        assert.notEqual(baseline.revision, initial.revision);
        assert.deepEqual(
          new Set(baseline.items.map(item => item.key)),
          new Set([redSmall.key, redLarge.key, blueSmall.key, blueLarge.key]),
        );
        const retained = baseline.items.find(item => item.key === redSmall.key)!;
        const retainedEmpty = baseline.items.find(item => item.key === redLarge.key)!;
        const removed = baseline.items.find(item => item.key === blueSmall.key)!;
        const archived = baseline.items.find(item => item.key === blueLarge.key)!;
        assert.deepEqual(
          [archived.lifecycle, archived.onHand, archived.reserved, archived.available],
          ['archived', 0, 0, 0],
        );

        const publicProduct = () => catalog.service.product.viewPublic(id);
        assert.equal((await publicProduct())?.available, 5);
        // Only Trade writes here; the warmed Catalog query must lose and regain the SKU.
        await trade.service.stockBalance.adjustStock({
          skuId: retained.id,
          delta: -3,
          reason: 'independent stock edit',
          correlationId: `${title}-zero`,
        });
        assert.deepEqual(
          (await publicProduct())?.skuAvailables.map(item => String(item.id)),
          [String(removed.id)],
        );
        await trade.service.stockBalance.adjustStock({
          skuId: retained.id,
          delta: 4,
          reason: 'independent stock edit',
          correlationId: `${title}-restock`,
        });
        assert.equal((await publicProduct())?.available, 6);
        assert.deepEqual(
          new Set((await publicProduct())?.skuAvailables.map(item => String(item.id))),
          new Set([String(retained.id), String(removed.id)]),
        );
        const refreshed = (await readProduct(id)).skuMatrix;
        assert.equal(refreshed.revision, baseline.revision);
        assert.equal(refreshed.items.find(item => item.key === redSmall.key)?.onHand, 4);

        const renamedColor = {
          ...color,
          label: 'Finish',
          values: [{ key: 'red', label: 'Crimson' }],
        };
        await putMatrix(id, {
          revision: baseline.revision,
          dimensions: [{ ...size, values: size.values.toReversed() }, renamedColor],
          items: [
            row(redLarge.code, redLarge.key, { id: retainedEmpty.id, stock: stock(0, 0) }),
            row(redSmall.code, redSmall.key, {
              id: retained.id,
              priceCents: 1400,
              stock: stock(4, 7),
            }),
          ],
          removedSkuIds: [removed.id, archived.id],
        });
        const updated = (await readProduct(id)).skuMatrix;
        assert.notEqual(updated.revision, baseline.revision);
        assert.deepEqual(
          new Map(updated.items.map(item => [item.key, String(item.id)])),
          new Map([
            [redSmall.key, String(retained.id)],
            [redLarge.key, String(retainedEmpty.id)],
          ]),
        );
        const sku = await catalog.model.sku.getById(retained.id);
        assert.equal(sku?.priceCents, 1400);
        assert.deepEqual(
          new Map(sku?.attributes?.map(({ name, value }) => [name, value])),
          new Map([
            ['Finish', 'Crimson'],
            ['Size', 'Small'],
          ]),
        );
        assert.equal(await catalog.model.sku.getById(removed.id, uncachedPhysical), undefined);
        assert.equal(await catalog.model.sku.getById(archived.id, uncachedPhysical), undefined);
        assert.equal((await publicProduct())?.available, 7);
        assert.deepEqual(
          (await publicProduct())?.skuAvailables.map(item => String(item.id)),
          [String(retained.id)],
        );

        const audits = await trade.model.stockAudit.select({
          where: { skuId: [retained.id, retainedEmpty.id, removed.id, archived.id] },
          orders: [['id', 'asc']],
        });
        assert.equal(audits.length, 6);
        const changed = audits.find(
          audit => audit.reason === 'Product SKU matrix update' && audit.priorOnHand === 4,
        );
        const cleared = audits.find(audit => audit.reason === 'Product SKU matrix removal');
        assert.ok(changed && cleared && changed.correlationId);
        assert.equal(changed.correlationId, cleared.correlationId);
        assert.deepEqual(
          [changed.operation, changed.delta, changed.priorOnHand, changed.onHand],
          ['adjust', 3, 4, 7],
        );
        assert.deepEqual(
          [cleared.operation, cleared.delta, cleared.priorOnHand, cleared.onHand],
          ['adjust', -2, 2, 0],
        );
        assert.deepEqual(
          [String(changed.skuId), String(cleared.skuId)],
          [String(retained.id), String(removed.id)],
        );
        assert.equal(await trade.model.stockBalance.get({ skuId: retainedEmpty.id }), undefined);

        await patchProduct(id, { title: `${title} (basic edit)` });
        const basicEdit = await readProduct(id);
        assert.equal(basicEdit.title, `${title} (basic edit)`);
        assert.deepEqual(basicEdit.skuMatrix, updated);
      } finally {
        await cleanup(fixtures);
      }
    });
  });

  it('rejects out-of-bound specifications, invalid cents, and incomplete or repeated combinations', async () => {
    await asAdmin(async () => {
      const fixtures: IProductFixture[] = [];
      const title = `matrix-bounds-${randomUUID()}`;
      const options = (key: string, count: number) => ({
        key,
        label: key,
        values: Array.from({ length: count }, (_, i) => ({ key: `v${i}`, label: `Value ${i}` })),
      });
      try {
        const { id } = await createProduct(fixtures, title);
        const baseline = (await readProduct(id)).skuMatrix;
        const defaultRow = row(`${title}-default`);
        const red = row(`${title}-red`, colorKey('red'));
        for (const body of [
          {
            dimensions: Array.from({ length: 5 }, (_, i) => options(`dimension${i}`, 1)),
            items: [defaultRow],
          },
          { dimensions: [options('size', 26)], items: [defaultRow] },
          { dimensions: [], items: [{ ...defaultRow, priceCents: -1 }] },
          { dimensions: [], items: [{ ...defaultRow, priceCents: 12.5 }] },
          { dimensions: [], items: Array.from<MatrixRow>({ length: 101 }).fill(defaultRow) },
        ]) {
          await assert.rejects(() => putMatrix(id, { ...body, revision: baseline.revision }), {
            code: 422,
          });
        }
        await assert.rejects(
          () =>
            putMatrix(id, {
              revision: baseline.revision,
              dimensions: [options('size', 10), options('width', 11)],
              items: [defaultRow],
            }),
          { code: 400, message: /100 combinations/ },
        );
        for (const items of [[red], [red, { ...red, code: `${title}-duplicate` }]]) {
          await assert.rejects(
            () =>
              putMatrix(id, {
                revision: baseline.revision,
                dimensions: [color],
                items,
              }),
            { code: 400 },
          );
        }
        assert.deepEqual((await readProduct(id)).skuMatrix, baseline);
      } finally {
        await cleanup(fixtures);
      }
    });
  });

  it('requires explicit legacy mapping and guards matrix ownership, lifecycle, and standalone SKU writes', async () => {
    await asAdmin(async () => {
      const fixtures: IProductFixture[] = [];
      const title = `matrix-guard-${randomUUID()}`;
      try {
        const { id, fixture } = await createProduct(fixtures, title);
        const { id: otherId } = await createProduct(fixtures, `${title}-other`);
        const standalone = (productId: TableIdentity, code: string) =>
          app.bean.executor.performAction('post', '/commerce/catalog/sku', {
            body: { productId, code, priceCents: 1250, lifecycle: 'draft' },
          });
        const legacyCode = `${title}-legacy`;
        const legacySkuId = await standalone(id, legacyCode);
        const otherSkuId = await standalone(otherId, `${title}-other-sku`);
        const initial = (await readProduct(id, fixture)).skuMatrix;
        assert.equal(initial.configured, false);
        assert.deepEqual(
          initial.items.map(item => [String(item.id), item.key]),
          [[String(legacySkuId), undefined]],
        );
        const update = { revision: initial.revision, dimensions: [] };
        await assert.rejects(
          () => putMatrix(id, { ...update, items: [row(`${title}-replacement`)] }),
          { code: 400 },
        );
        await assert.rejects(
          () =>
            putMatrix(id, {
              ...update,
              items: [row(legacyCode, '[]', { id: otherSkuId })],
              removedSkuIds: [legacySkuId],
            }),
          { code: 400 },
        );
        await assert.rejects(
          () =>
            putMatrix(id, {
              ...update,
              items: [row(legacyCode, '[]', { id: legacySkuId })],
              removedSkuIds: [otherSkuId],
            }),
          { code: 400 },
        );
        assert.deepEqual((await readProduct(id)).skuMatrix, initial);

        await putMatrix(id, {
          ...update,
          items: [row(legacyCode, '[]', { id: legacySkuId, lifecycle: 'archived' })],
        });
        const configured = (await readProduct(id)).skuMatrix;
        assert.equal(configured.configured, true);
        assert.deepEqual(
          configured.items.map(item => [String(item.id), item.key]),
          [[String(legacySkuId), '[]']],
        );
        assert.equal(
          (await app.bean.executor.performAction('get', skuPath, { params: { id: legacySkuId } }))
            .code,
          legacyCode,
        );
        for (const write of [
          () => standalone(id, `${title}-new`),
          () =>
            app.bean.executor.performAction('patch', skuPath, {
              params: { id: legacySkuId },
              body: {
                productId: id,
                code: legacyCode,
                priceCents: 999,
                lifecycle: 'archived',
              },
            }),
          () => app.bean.executor.performAction('delete', skuPath, { params: { id: legacySkuId } }),
          () =>
            app.bean.executor.performAction('patch', skuPath, {
              params: { id: otherSkuId },
              body: {
                productId: id,
                code: `${title}-other-sku`,
                priceCents: 1250,
                lifecycle: 'draft',
              },
            }),
          () =>
            putMatrix(id, {
              ...update,
              revision: configured.revision,
              items: [row(legacyCode, '[]', { id: legacySkuId })],
            }),
        ]) {
          await assert.rejects(write, { code: 409 });
        }
        assert.deepEqual((await readProduct(id)).skuMatrix, configured);
        assert.equal(
          String((await app.scope('commerce-catalog').model.sku.getById(otherSkuId))?.productId),
          String(otherId),
        );
      } finally {
        await cleanup(fixtures);
      }
    });
  });

  it('scopes matrix row IDs, removals, and code uniqueness to the active instance', async () => {
    const local: IProductFixture[] = [];
    const foreign: IProductFixture[] = [];
    const code = `matrix-tenant-${randomUUID()}`;
    try {
      const other = await asAdmin(async () => {
        const { id, fixture } = await createProduct(foreign, `${code}-foreign`);
        const { revision } = (await readProduct(id)).skuMatrix;
        await putMatrix(id, { revision, dimensions: [], items: [row(code)] });
        return { id, matrix: (await readProduct(id, fixture)).skuMatrix };
      }, otherInstance);

      await asAdmin(async () => {
        const { id, fixture } = await createProduct(local, `${code}-local`);
        const { revision } = (await readProduct(id)).skuMatrix;
        const update = { revision, dimensions: [], items: [row(code)] };
        assert.equal(
          await app.bean.executor.performAction('get', productPath, { params: { id: other.id } }),
          null,
        );
        await assert.rejects(
          () =>
            app.bean.executor.performAction('patch', productPath, {
              params: { id: other.id },
              body: {
                title: 'foreign product write',
                categoryId: 1,
                published: true,
                productContentForm: undefined,
                skuMatrixForm: { ...update, items: [row(code)] },
              },
            }),
          { code: 404 },
        );
        await removeProduct(other.id);
        await assert.rejects(
          () =>
            putMatrix(id, {
              ...update,
              items: [row(code, '[]', { id: other.matrix.items[0].id })],
            }),
          { code: 400 },
        );
        await assert.rejects(
          () => putMatrix(id, { ...update, removedSkuIds: [other.matrix.items[0].id] }),
          { code: 400 },
        );
        await putMatrix(id, update);
        assert.deepEqual(
          (await readProduct(id, fixture)).skuMatrix.items.map(item => item.code),
          [code],
        );
      });

      await asAdmin(async () => {
        assert.deepEqual((await readProduct(other.id)).skuMatrix, other.matrix);
      }, otherInstance);
    } finally {
      await app.bean.executor.mockCtx(() => cleanup(local));
      await app.bean.executor.mockCtx(() => cleanup(foreign), otherInstance);
    }
  });

  it('rejects stale matrix or stock edits and rolls back a multi-row write or Product delete on stock conflict', async () => {
    await asAdmin(async () => {
      const fixtures: IProductFixture[] = [];
      const title = `matrix-rollback-${randomUUID()}`;
      const trade = app.scope('commerce-trade');
      try {
        const { id, fixture } = await createProduct(fixtures, title);
        const initial = (await readProduct(id)).skuMatrix;
        const red = row(`${title}-red`, colorKey('red'), { stock: stock(0, 4) });
        const blue = row(`${title}-blue`, colorKey('blue'), { stock: stock(0, 4) });
        const originalContent = 'Before the conflicting edit';
        await putMatrix(
          id,
          { revision: initial.revision, dimensions: [color], items: [red, blue] },
          {
            productContentForm: { descriptionMarkdown: originalContent },
          },
        );
        const baseline = (await readProduct(id, fixture)).skuMatrix;
        const redId = baseline.items.find(item => item.key === red.key)!.id;
        const blueId = baseline.items.find(item => item.key === blue.key)!.id;
        const reservation = await trade.service.stockBalance.reserve({
          skuId: blueId,
          quantity: 2,
          reason: 'matrix rollback fixture',
          correlationId: title,
        });
        const before = await readProduct(id);
        assert.equal(before.skuMatrix.revision, baseline.revision);
        assert.deepEqual(
          before.skuMatrix.items.map(item => [item.onHand, item.reserved, item.available]),
          [
            [4, 0, 4],
            [4, 2, 2],
          ],
        );
        const readAudits = () =>
          trade.model.stockAudit.select({
            where: { skuId: [redId, blueId] },
            orders: [['id', 'asc']],
          });
        const auditIds = (await readAudits()).map(audit => audit.id);
        const patch = (revision: string, expected: number, target: number) =>
          putMatrix(
            id,
            {
              revision,
              dimensions: [color],
              items: [
                row(red.code, red.key, { id: redId, priceCents: 1599, stock: stock(4, 6) }),
                row(blue.code, blue.key, { id: blueId, stock: stock(expected, target) }),
              ],
            },
            {
              title: 'Should not persist',
              productContentForm: { descriptionMarkdown: 'Should not persist' },
            },
          );
        await assert.rejects(() => patch(initial.revision, 4, 3), {
          code: 409,
          message: /matrix changed/i,
        });
        await assert.rejects(() => patch(baseline.revision, 3, 4), {
          code: 409,
          message: /stock changed/i,
        });
        await assert.rejects(() => patch(baseline.revision, 4, 1), { code: 409 });
        await assert.rejects(() => removeProduct(id), {
          code: 409,
          message: /active stock reservations/i,
        });
        const after = await readProduct(id);
        assert.equal(after.title, title);
        assert.equal(after.productContentForm?.descriptionMarkdown, originalContent);
        assert.deepEqual(after.skuMatrix, before.skuMatrix);
        assert.deepEqual(
          (await readAudits()).map(audit => audit.id),
          auditIds,
        );
        assert.equal(
          (await trade.model.stockReservation.getById(reservation.id))?.state,
          'reserved',
        );
      } finally {
        await cleanup(fixtures);
      }
    });
  });

  it('serializes a matrix removal against a competing stock reservation', async t => {
    if (process.env.DATABASE_DEFAULT_CLIENT !== 'pg') {
      t.skip('requires PostgreSQL row-lock contention');
      return;
    }
    const fixtures: IProductFixture[] = [];
    const title = `matrix-reserve-race-${randomUUID()}`;
    try {
      const { id, skuId, revision } = await asAdmin(async () => {
        const { id, fixture } = await createProduct(fixtures, title);
        const initial = (await readProduct(id)).skuMatrix;
        await putMatrix(id, {
          revision: initial.revision,
          dimensions: [],
          items: [row(`${title}-original`, '[]', { stock: stock(0, 1) })],
        });
        const configured = (await readProduct(id, fixture)).skuMatrix;
        return { id, skuId: configured.items[0].id, revision: configured.revision };
      });
      const [removed, reserved] = await Promise.allSettled([
        asAdmin(() =>
          putMatrix(id, {
            revision,
            dimensions: [{ ...color, values: [color.values[0]] }],
            items: [row(`${title}-replacement`, colorKey('red'))],
            removedSkuIds: [skuId],
          }),
        ),
        asAdmin(() =>
          app.scope('commerce-trade').service.stockBalance.reserve({
            skuId,
            quantity: 1,
            reason: 'matrix removal reservation race',
            correlationId: title,
          }),
        ),
      ]);
      await asAdmin(async () => {
        const catalog = app.scope('commerce-catalog');
        const trade = app.scope('commerce-trade');
        const balance = await trade.model.stockBalance.get({ skuId });
        const reservations = await trade.model.stockReservation.select({ where: { skuId } });
        const audits = await trade.model.stockAudit.select({
          where: { skuId },
          orders: [['id', 'asc']],
        });
        const view = (await readProduct(id)).skuMatrix;
        const sku = await catalog.model.sku.getById(skuId, uncachedPhysical);
        assert.ok(balance);
        if (removed.status === 'fulfilled') {
          assert.equal(reserved.status, 'rejected');
          assert.ok([404, 409].includes(reserved.reason?.code));
          assert.ok(sku == null);
          assert.deepEqual([balance.onHand, balance.reserved, balance.available], [0, 0, 0]);
          assert.deepEqual(reservations, []);
          assert.deepEqual(
            audits.map(audit => audit.operation),
            ['adjust', 'adjust'],
          );
          assert.equal(audits[1].delta, -1);
          assert.deepEqual(
            view.items.map(item => item.code),
            [`${title}-replacement`],
          );
        } else {
          assert.equal(removed.reason?.code, 409);
          assert.equal(reserved.status, 'fulfilled');
          assert.ok(sku);
          assert.deepEqual([balance.onHand, balance.reserved, balance.available], [1, 1, 0]);
          assert.deepEqual(
            reservations.map(item => [item.id, item.state]),
            [[reserved.value.id, 'reserved']],
          );
          assert.deepEqual(
            audits.map(audit => audit.operation),
            ['adjust', 'reserve'],
          );
          assert.deepEqual(
            view.items.map(item => item.code),
            [`${title}-original`],
          );
        }
      });
    } finally {
      await app.bean.executor.mockCtx(() => cleanup(fixtures));
    }
  });

  it('commits only one same-instance code across competing matrix and standalone creates', async () => {
    const fixtures: IProductFixture[] = [];
    const code = `matrix-code-race-${randomUUID()}`;
    try {
      const { id, otherId, revision } = await asAdmin(async () => {
        const { id } = await createProduct(fixtures, `${code}-matrix`);
        const { id: otherId } = await createProduct(fixtures, `${code}-standalone`);
        return { id, otherId, revision: (await readProduct(id)).skuMatrix.revision };
      });
      const [matrix, standalone] = await Promise.allSettled([
        asAdmin(() => putMatrix(id, { revision, dimensions: [], items: [row(code)] })),
        asAdmin(() =>
          app.bean.executor.performAction('post', '/commerce/catalog/sku', {
            body: { productId: otherId, code, priceCents: 999, lifecycle: 'draft' },
          }),
        ),
      ]);
      const winner = matrix.status === 'fulfilled' ? matrix : standalone;
      const loser = matrix.status === 'fulfilled' ? standalone : matrix;
      assert.equal(winner.status, 'fulfilled');
      assert.equal(loser.status, 'rejected');
      assert.equal(loser.reason?.code, 409);
      await asAdmin(async () => {
        const view = (await readProduct(id)).skuMatrix;
        const skus = await app.scope('commerce-catalog').model.sku.select({ where: { code } });
        assert.equal(skus.length, 1);
        assert.equal(
          String(skus[0].productId),
          String(matrix.status === 'fulfilled' ? id : otherId),
        );
        assert.equal(view.configured, matrix.status === 'fulfilled');
        assert.equal(view.items.length, matrix.status === 'fulfilled' ? 1 : 0);
      });
    } finally {
      await app.bean.executor.mockCtx(() => cleanup(fixtures));
    }
  });
});
