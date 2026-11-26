import type { TableIdentity } from 'table-identity';
import type { IQueryParams } from 'vona-module-a-orm';

import { BeanBase } from 'vona';
import { Service } from 'vona-module-a-bean';
import { Core } from 'vona-module-a-core';

import type { DtoSkuCreate } from '../dto/skuCreate.tsx';
import type { DtoSkuSelectRes } from '../dto/skuSelectRes.tsx';
import type { DtoSkuUpdate } from '../dto/skuUpdate.tsx';
import type { DtoSkuView } from '../dto/skuView.tsx';
import type { EntitySku } from '../entity/sku.tsx';
import type { ModelSku } from '../model/sku.ts';

const allowedLifecycleTransitions: Record<EntitySku['lifecycle'], EntitySku['lifecycle'][]> = {
  draft: ['active', 'archived'],
  active: ['inactive', 'archived'],
  inactive: ['active', 'archived'],
  archived: [],
};

const serializationRetryOptions = {
  retries: 6,
  factor: 2,
  minTimeout: 10,
  maxTimeout: 160,
  randomize: true,
  errorCodes: [
    '40001',
    '40P01',
    'ER_LOCK_DEADLOCK',
    'ER_LOCK_WAIT_TIMEOUT',
    'SQLITE_BUSY',
    'SQLITE_BUSY_SNAPSHOT',
  ],
  ownerOnly: true,
};

@Service()
export class ServiceSku extends BeanBase {
  @Core.transaction({ isolationLevel: 'SERIALIZABLE' })
  @Core.retryable(serializationRetryOptions)
  async create(sku: DtoSkuCreate): Promise<EntitySku> {
    await this._lockUnconfiguredProduct(sku.productId);
    await this.ensureCodeAvailable(sku.code);
    return await this.scope.model.sku.insert(sku);
  }

  async select(params?: IQueryParams<ModelSku>): Promise<DtoSkuSelectRes> {
    const result = await this.scope.model.sku.selectAndCount({
      ...params,
      include: {
        product: { columns: ['id', 'title'] },
      },
    });
    if (result.list.length === 0) return result as unknown as DtoSkuSelectRes;

    const balances = await this.$scope.commerceTrade.model.stockBalance.select({
      columns: ['skuId', 'available'],
      where: {
        skuId: result.list.map(sku => sku.id),
      },
    });
    const availableBySkuId = new Map(
      balances.map(balance => [String(balance.skuId), balance.available]),
    );
    return {
      ...result,
      list: result.list.map(sku => ({
        ...sku,
        available: availableBySkuId.get(String(sku.id)) ?? 0,
      })),
    } as DtoSkuSelectRes;
  }

  async view(id: TableIdentity): Promise<DtoSkuView | undefined> {
    return await this.scope.model.sku.getById(id, {
      include: {
        product: { columns: ['id', 'title'] },
      },
    });
  }

  @Core.transaction({ isolationLevel: 'SERIALIZABLE' })
  @Core.retryable(serializationRetryOptions)
  async update(id: TableIdentity, sku: DtoSkuUpdate) {
    const currentSku = await this._lockStandaloneSku(id, sku.productId);
    if (!currentSku) this.app.throw(404, 'SKU not found');
    if (sku.lifecycle !== undefined) this.assertLifecycle(currentSku, sku.lifecycle);
    if (sku.code) await this.ensureCodeAvailable(sku.code, id);
    return await this.scope.model.sku.updateById(id, sku);
  }

  @Core.transaction({ isolationLevel: 'SERIALIZABLE' })
  @Core.retryable(serializationRetryOptions)
  async delete(id: TableIdentity) {
    if (await this._lockStandaloneSku(id)) await this.scope.model.sku.deleteById(id);
  }

  private async _lockStandaloneSku(id: TableIdentity, targetProductId?: TableIdentity) {
    const current = await this.scope.model.sku.getById(id, {
      disableCacheEntity: true,
      disableCacheQuery: true,
    });
    if (!current) return;
    const products = new Set([
      String(current.productId),
      String(targetProductId ?? current.productId),
    ]);
    for (const id of [...products].toSorted()) await this._lockUnconfiguredProduct(id);
    const locked = await this.scope.model.sku.getByIdForUpdate(id);
    if (locked && String(locked.productId) !== String(current.productId)) {
      this.app.throw(409, 'SKU product changed; reload before saving');
    }
    return locked;
  }

  private async _lockUnconfiguredProduct(productId: TableIdentity) {
    const product = await this.scope.model.product.getByIdForUpdate(productId);
    if (!product) this.app.throw(404, 'SKU product not found');
    if (product.skuMatrixDimensions != null)
      this.app.throw(409, 'Manage SKUs in the product matrix');
  }

  assertLifecycle(sku: EntitySku, lifecycle: EntitySku['lifecycle']) {
    if (
      lifecycle !== sku.lifecycle &&
      !allowedLifecycleTransitions[sku.lifecycle].includes(lifecycle)
    ) {
      this.app.throw(409, `cannot transition SKU lifecycle from ${sku.lifecycle} to ${lifecycle}`);
    }
  }

  async ensureCodeAvailable(code: string, excludedId?: TableIdentity) {
    const sku = await this.scope.model.sku.get(
      { code, ...(excludedId === undefined ? {} : { id: { _notEq_: excludedId } }) },
      { disableCacheEntity: true, disableCacheQuery: true },
    );
    if (sku) this.app.throw(409, `SKU code already exists: ${code}`);
  }
}
