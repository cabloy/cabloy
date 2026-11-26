import type { TableIdentity } from 'table-identity';

import { createHash, randomUUID } from 'node:crypto';
import { BeanBase } from 'vona';
import { Service } from 'vona-module-a-bean';

import type { EntityProduct } from '../entity/product.tsx';
import type { EntitySku } from '../entity/sku.tsx';
import type {
  TypeSkuMatrixDimensions,
  TypeSkuMatrixUpdate,
  TypeSkuMatrixView,
} from '../lib/productSkuMatrix.ts';

import { skuMatrixUpdateSchema } from '../lib/productSkuMatrix.ts';

const uncached = { disableCacheEntity: true, disableCacheQuery: true };

@Service()
export class ServiceSkuMatrix extends BeanBase {
  async view(product: EntityProduct): Promise<TypeSkuMatrixView> {
    const skus = await this._selectSkus(product.id);
    const balances = skus.length
      ? await this.$scope.commerceTrade.model.stockBalance.select({
          where: { skuId: skus.map(sku => sku.id) },
          columns: ['skuId', 'onHand', 'reserved', 'available'],
        })
      : [];
    const bySkuId = new Map(balances.map(balance => [String(balance.skuId), balance]));
    return {
      revision: this._revision(product, skus),
      configured: product.skuMatrixDimensions != null,
      dimensions: product.skuMatrixDimensions ?? [],
      items: skus.map(sku => {
        const balance = bySkuId.get(String(sku.id));
        return {
          id: sku.id,
          key: sku.combinationKey ?? undefined,
          code: sku.code,
          priceCents: sku.priceCents,
          lifecycle: sku.lifecycle,
          onHand: balance?.onHand ?? 0,
          reserved: balance?.reserved ?? 0,
          available: balance?.available ?? 0,
        };
      }),
    };
  }

  // Called within the Product transaction, with the Product row already locked.
  async sync(product: EntityProduct, input: TypeSkuMatrixUpdate) {
    const parsed = skuMatrixUpdateSchema.safeParse(input);
    if (!parsed.success) this.app.throw(400, 'Invalid SKU matrix');
    const matrix = parsed.data;
    const combinations = this._combinations(matrix.dimensions);
    const existing = await this._lockSkus(product.id);
    if (matrix.revision !== this._revision(product, existing)) {
      this.app.throw(409, 'SKU matrix changed; reload the product before saving');
    }
    if (matrix.items.length !== combinations.size) this.app.throw(400, 'Incomplete SKU matrix');
    const byId = new Map(existing.map(sku => [String(sku.id), sku]));
    const byKey = new Map(
      existing.filter(sku => sku.combinationKey != null).map(sku => [sku.combinationKey!, sku]),
    );
    const retained = new Set<string>();
    const keys = new Set<string>();
    const codes = new Set<string>();
    const rows = matrix.items.map(item => {
      const attributes = combinations.get(item.key);
      if (!attributes || keys.has(item.key))
        this.app.throw(400, 'Invalid or repeated SKU combination');
      keys.add(item.key);
      const code = item.code.trim();
      if (!code) this.app.throw(400, 'SKU code is required');
      if (codes.has(code)) this.app.throw(409, 'Repeated SKU code in matrix');
      codes.add(code);
      const matched = byKey.get(item.key);
      const sku = item.id === undefined ? matched : byId.get(String(item.id));
      if (
        item.id !== undefined &&
        (!sku ||
          (sku.combinationKey != null && sku.combinationKey !== item.key) ||
          (matched && matched.id !== sku.id))
      ) {
        this.app.throw(400, 'SKU does not belong to this product combination');
      }
      if (sku) {
        if (retained.has(String(sku.id))) this.app.throw(400, 'SKU is assigned more than once');
        retained.add(String(sku.id));
        this.scope.service.sku.assertLifecycle(sku, item.lifecycle);
      }
      return { item, sku, code, attributes };
    });
    const removed = existing.filter(sku => !retained.has(String(sku.id)));
    const confirmed = new Set((matrix.removedSkuIds ?? []).map(String));
    if (confirmed.size !== removed.length || removed.some(sku => !confirmed.has(String(sku.id)))) {
      this.app.throw(400, 'Confirm removal of every SKU not assigned to a combination');
    }

    this.$logger.debug('product.skuMatrix.sync validated');
    const correlationId = randomUUID();
    await this._removeSkus(removed, correlationId);
    for (const { item, sku, code, attributes } of rows) {
      if (sku?.code !== code) await this.scope.service.sku.ensureCodeAvailable(code, sku?.id);
      const data = {
        code,
        priceCents: item.priceCents,
        lifecycle: item.lifecycle,
        attributes,
        combinationKey: item.key,
      };
      if (sku) {
        await this.scope.model.sku.updateById(sku.id, data);
      }
      const skuId =
        sku?.id ?? (await this.scope.model.sku.insert({ ...data, productId: product.id })).id;
      if (item.stock) {
        await this.$scope.commerceTrade.service.stockBalance.setOnHandForProduct(
          skuId,
          item.stock,
          correlationId,
        );
      }
    }
    await this.scope.model.product.updateById(product.id, {
      skuMatrixDimensions: matrix.dimensions,
    });
  }

  async removeAll(productId: TableIdentity) {
    await this._removeSkus(await this._lockSkus(productId), randomUUID());
  }

  private _selectSkus(productId: TableIdentity) {
    return this.scope.model.sku.select({ where: { productId }, orders: [['id', 'asc']] }, uncached);
  }

  private async _lockSkus(productId: TableIdentity) {
    const skus: EntitySku[] = [];
    for (const { id } of await this._selectSkus(productId)) {
      const sku = await this.scope.model.sku.getByIdForUpdate(id);
      if (sku && String(sku.productId) === String(productId)) skus.push(sku);
    }
    return skus;
  }

  private async _removeSkus(skus: EntitySku[], correlationId: string) {
    const trade = this.$scope.commerceTrade;
    for (const sku of skus) {
      await trade.service.stockBalance.clearOnHandForProductRemoval(sku.id, correlationId);
      await trade.model.cartItem.delete({ skuId: sku.id });
      await this.scope.model.sku.deleteById(sku.id, { disableDeleted: true });
    }
  }

  private _revision(product: EntityProduct, skus: EntitySku[]) {
    // Keep inventory out of this token; individual stock intents carry their own baseline.
    const snapshot = [
      String(product.id),
      product.skuMatrixDimensions ?? null,
      skus.map(sku => [
        String(sku.id),
        sku.combinationKey ?? null,
        sku.code,
        sku.priceCents,
        sku.lifecycle,
      ]),
    ];
    return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
  }

  private _combinations(dimensions: TypeSkuMatrixDimensions) {
    const dimensionKeys = new Set<string>();
    let count = 1;
    for (const dimension of dimensions) {
      const values = new Set(dimension.values.map(value => value.key));
      if (
        dimensionKeys.has(dimension.key) ||
        values.size !== dimension.values.length ||
        !dimension.label.trim() ||
        dimension.values.some(value => !value.label.trim())
      ) {
        this.app.throw(400, 'Invalid or repeated SKU specification');
      }
      dimensionKeys.add(dimension.key);
      count *= values.size;
      if (count > 100) this.app.throw(400, 'SKU matrix cannot exceed 100 combinations');
    }
    const choices = dimensions.reduce<
      { dimensionKey: string; valueKey: string; name: string; value: string }[][]
    >(
      (rows, dimension) =>
        rows.flatMap(row =>
          dimension.values.map(value => [
            ...row,
            {
              dimensionKey: dimension.key,
              valueKey: value.key,
              name: dimension.label.trim(),
              value: value.label.trim(),
            },
          ]),
        ),
      [[]],
    );
    return new Map(
      choices.map(row => [
        JSON.stringify(row.map(item => [item.dimensionKey, item.valueKey]).sort()),
        row.map(({ name, value }) => ({ name, value })),
      ]),
    );
  }
}
