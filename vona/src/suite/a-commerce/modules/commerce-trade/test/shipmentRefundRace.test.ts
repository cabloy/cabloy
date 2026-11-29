import type { TableIdentity } from 'table-identity';

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { acquireTestLock, app } from 'vona-mock';

import type { DtoRefundResult } from '../src/dto/refundResult.tsx';
import type { DtoShipmentView } from '../src/dto/shipmentView.tsx';
import type { ShipmentFailureStage } from '../src/service/order.ts';

interface IFixture {
  orderId?: TableIdentity;
  orderLineId?: TableIdentity;
  userId?: TableIdentity;
  categoryId?: TableIdentity;
  productId?: TableIdentity;
  skuId?: TableIdentity;
  balanceId?: TableIdentity;
}

async function cleanup(fixture: IFixture) {
  const trade = app.scope('commerce-trade');
  const payment = app.scope('commerce-payment');
  const catalog = app.scope('commerce-catalog');
  if (fixture.orderId !== undefined) {
    await payment.model.refundAudit.delete({ orderId: fixture.orderId });
    await payment.model.refundAttempt.delete({ orderId: fixture.orderId });
    await payment.model.refundRequest.delete({ orderId: fixture.orderId });
    await trade.model.orderAudit.delete({ orderId: fixture.orderId });
    await trade.model.shipment.delete({ orderId: fixture.orderId });
  }
  if (fixture.balanceId !== undefined)
    await trade.model.stockAudit.delete({ stockBalanceId: fixture.balanceId });
  if (fixture.orderLineId !== undefined) {
    await trade.model.stockReservation.delete({ orderLineId: fixture.orderLineId });
    await trade.model.orderLine.delete({ id: fixture.orderLineId });
  }
  if (fixture.orderId !== undefined) await trade.model.order.delete({ id: fixture.orderId });
  if (fixture.balanceId !== undefined)
    await trade.model.stockBalance.delete({ id: fixture.balanceId });
  if (fixture.skuId !== undefined) await catalog.model.sku.delete({ id: fixture.skuId });
  if (fixture.productId !== undefined)
    await catalog.model.product.delete({ id: fixture.productId });
  if (fixture.categoryId !== undefined)
    await catalog.model.category.delete({ id: fixture.categoryId });
  if (fixture.userId !== undefined) {
    await app.scope('home-user').model.roleUser.delete({ userId: fixture.userId });
    await app.bean.user.removeById(fixture.userId);
  }
}

async function createPaidOrder(fixture: IFixture, suffix: string) {
  const trade = app.scope('commerce-trade');
  const catalog = app.scope('commerce-catalog');
  const customerName = `shipment-refund-${suffix}`;
  const customer = await app.bean.user.register({ name: customerName }, true);
  fixture.userId = customer.id;
  await app.bean.passport.signinMock(customerName as any);
  try {
    const order = await trade.model.order.insert({
      orderNo: '20000101000006',
      userId: customer.id,
      addressId: 1,
      correlationId: `shipment-refund-order-${suffix}`,
      addressSnapshot: {
        recipientName: 'Shipment Refund Customer',
        phone: '15555550136',
        countryCode: 'US',
        region: 'California',
        city: 'San Francisco',
        postalCode: '94105',
        addressLine1: '9 Market Street',
      },
      state: 'paid',
      currency: 'USD',
      eligibleSubtotalCents: 100,
      discountCents: 0,
      payableTotalCents: 100,
      reservationExpiresAt: new Date(Date.now() + 60_000),
    });
    fixture.orderId = order.id;

    // Materialize consumed stock so a premature refund restore cannot pass unnoticed.
    const category = await catalog.model.category.insert({ name: customerName, published: true });
    fixture.categoryId = category.id;
    const product = await catalog.model.product.insert({
      categoryId: category.id,
      title: customerName,
      published: true,
    });
    fixture.productId = product.id;
    const sku = await catalog.model.sku.insert({
      productId: product.id,
      code: customerName,
      priceCents: 100,
      attributes: [],
      lifecycle: 'active',
    });
    fixture.skuId = sku.id;
    const line = await trade.model.orderLine.insert({
      orderId: order.id,
      productId: product.id,
      skuId: sku.id,
      skuCodeSnapshot: sku.code,
      titleSnapshot: product.title,
      skuAttributesSnapshot: [],
      unitPriceCents: 100,
      quantity: 1,
      eligibleSubtotalCents: 100,
      lineTotalCents: 100,
    });
    fixture.orderLineId = line.id;
    const reason = 'shipment/refund contention fixture';
    const stock = trade.service.stockBalance;
    const balance = await stock.adjustStock({
      skuId: sku.id,
      delta: 3,
      correlationId: `${customerName}:adjust-stock`,
      reason,
    });
    fixture.balanceId = balance.id;
    const reservation = await stock.reserve({
      skuId: sku.id,
      orderLineId: line.id,
      quantity: 1,
      correlationId: `${customerName}:reserve-stock`,
      reason,
    });
    await stock.consume({ reservationId: reservation.id, reason });
    return {
      orderId: order.id,
      customerName,
      userId: customer.id,
      balanceId: balance.id,
      reservationId: reservation.id,
    };
  } finally {
    await app.bean.passport.signout();
  }
}

type PaidOrder = Awaited<ReturnType<typeof createPaidOrder>>;

async function withPaidOrder(run: (order: PaidOrder) => Promise<void>) {
  const fixture: IFixture = {};
  try {
    const order = await app.bean.executor.mockCtx(() =>
      createPaidOrder(fixture, randomUUID().slice(0, 12)),
    );
    await run(order);
  } finally {
    await app.bean.executor.mockCtx(() => cleanup(fixture));
  }
}

async function runInMockCtx<TResult>(
  customerName: string | undefined,
  operation: () => Promise<TResult>,
): Promise<TResult> {
  return await app.bean.executor.mockCtx(async () => {
    if (customerName === undefined) {
      await app.bean.passport.signinMock();
    } else {
      await app.bean.passport.signinMock(customerName as any);
    }
    try {
      return await operation();
    } finally {
      await app.bean.passport.signout();
    }
  });
}

async function waitForStage<T>(entered: Promise<T>, operation: Promise<unknown>, label: string) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      entered,
      operation.then(() => {
        throw new Error(`${label} completed before reaching its contention stage`);
      }),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error(`${label} did not reach its contention stage`)),
          5_000,
        );
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

async function postgresBackendPid(): Promise<number> {
  const db = app.bean.database.current;
  assert.ok(db.inTransaction, 'contention stage must run on the transaction connection');
  const result = await db.connection.raw('select pg_backend_pid() as pid');
  const pid = result.rows[0]?.pid;
  assert.equal(typeof pid, 'number');
  return pid;
}

async function waitForPostgresWaiter(waiterPid: number, holderPid: number): Promise<void> {
  assert.notEqual(waiterPid, holderPid, 'contenders must use distinct PostgreSQL sessions');
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    const result = await app.bean.database.current.connection.raw(
      `
        select wait_event_type, query
          from pg_stat_activity
         where pid = ?
           and ? = any(pg_blocking_pids(pid))
      `,
      [waiterPid, holderPid],
    );
    if (result.rows[0]) {
      assert.equal(result.rows[0].wait_event_type, 'Lock');
      assert.match(result.rows[0].query, /\bcommerceTradeOrder\b/i);
      assert.match(result.rows[0].query, /\bfor update\b/i);
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.fail(`PostgreSQL backend ${waiterPid} was not blocked by backend ${holderPid}`);
}

async function contendForOrder<THolder, TWaiter>(
  startHolder: (pause: () => Promise<void>) => Promise<THolder>,
  startWaiter: (beforeLock: () => Promise<void>) => Promise<TWaiter>,
) {
  const holding = Promise.withResolvers<number>();
  const waiting = Promise.withResolvers<number>();
  const release = Promise.withResolvers<void>();
  const holder = startHolder(async () => {
    holding.resolve(await postgresBackendPid());
    await release.promise;
  });
  let waiter: Promise<TWaiter> | undefined;
  try {
    const holderPid = await waitForStage(holding.promise, holder, 'lock holder');
    const competing = (waiter = startWaiter(async () => {
      waiting.resolve(await postgresBackendPid());
    }));
    const waiterPid = await waitForStage(waiting.promise, competing, 'lock waiter');
    await app.bean.executor.mockCtx(() => waitForPostgresWaiter(waiterPid, holderPid));
    release.resolve();
    return await Promise.allSettled([holder, competing]);
  } catch (error) {
    release.resolve();
    await Promise.allSettled([holder, waiter]);
    throw error;
  }
}

function startShipment(
  orderId: TableIdentity,
  trackingNumber: string,
  contentionStage: ShipmentFailureStage,
  callback: () => Promise<void>,
) {
  return runInMockCtx(undefined, () =>
    app
      .scope('commerce-trade')
      .service.order.shipForTest(orderId, { carrier: 'Cabloy Express', trackingNumber }, stage => {
        if (stage === contentionStage) return callback();
      }),
  );
}

function fulfilled<T>(result: PromiseSettledResult<T>): T {
  if (result.status === 'rejected') throw result.reason;
  return result.value;
}

function assertShipmentConflict(result: PromiseSettledResult<DtoShipmentView>) {
  assert.ok(result.status === 'rejected', 'expected shipment to reject after the refund commits');
  assert.equal(result.reason?.code, 409);
}

async function assertPersistedRefundOutcome(
  fixture: PaidOrder,
  refund: DtoRefundResult,
  expected: {
    orderState: DtoRefundResult['orderState'];
    refundState: DtoRefundResult['refundState'];
    refundAttemptState?: DtoRefundResult['refundAttemptState'];
    shipment?: DtoShipmentView;
    orderAudits: readonly (readonly [operation: string, fromState: string, toState: string])[];
    refundAuditStates: readonly string[];
    stockRestored?: boolean;
  },
): Promise<void> {
  await app.bean.executor.mockCtx(async () => {
    const { orderId, userId, balanceId, reservationId } = fixture;
    const trade = app.scope('commerce-trade');
    const payment = app.scope('commerce-payment');
    const order = await trade.model.order.getById(orderId);
    assert.equal(order?.state, expected.orderState);

    const shipments = await trade.model.shipment.select({ where: { orderId } });
    assert.deepEqual(
      shipments.map(({ id, carrier, trackingNumber, shippedAt }) => ({
        id,
        carrier,
        trackingNumber,
        shippedAt,
      })),
      expected.shipment ? [expected.shipment] : [],
    );
    const requests = await payment.model.refundRequest.select({ where: { orderId } });
    assert.equal(requests.length, 1);
    const [request] = requests;
    assert.ok(request);
    assert.deepEqual(
      [request.userId, request.state, request.currency, request.amountCents],
      [userId, expected.refundState, 'USD', 100],
    );
    const attempts = await payment.model.refundAttempt.select({ where: { orderId } });
    assert.deepEqual(
      attempts.map(item => [item.refundRequestId, item.state]),
      expected.refundAttemptState ? [[request.id, expected.refundAttemptState]] : [],
    );
    assert.equal(attempts[0]?.refundOperationId ?? undefined, undefined);
    assert.deepEqual(
      { ...refund, refundOperationId: refund.refundOperationId ?? undefined },
      {
        orderId,
        refundRequestId: request.id,
        refundAttemptId: attempts[0]?.id,
        refundOperationId: undefined,
        orderState: expected.orderState,
        refundState: expected.refundState,
        refundAttemptState: expected.refundAttemptState,
        currency: 'USD',
        amountCents: 100,
      },
    );

    const orderAudits = await trade.model.orderAudit.select({
      where: { orderId },
      orders: [['id', 'asc']],
    });
    assert.deepEqual(
      orderAudits.map(item => [item.operation, item.fromState, item.toState]),
      expected.orderAudits,
    );
    const refundAudits = await payment.model.refundAudit.select({
      where: { orderId },
      orders: [['id', 'asc']],
    });
    assert.deepEqual(
      refundAudits.map(item => [item.refundRequestId, item.toRefundState]),
      expected.refundAuditStates.map(state => [request.id, state]),
    );

    const balance = await trade.model.stockBalance.getById(balanceId);
    const reservation = await trade.model.stockReservation.getById(reservationId);
    const onHand = expected.stockRestored ? 3 : 2;
    assert.deepEqual([balance?.onHand, balance?.reserved, balance?.available], [onHand, 0, onHand]);
    assert.equal(reservation?.state, expected.stockRestored ? 'restored' : 'consumed');
    const stockAudits = await trade.model.stockAudit.select({
      where: { stockBalanceId: balanceId },
      orders: [['id', 'asc']],
    });
    const stockOperations = ['adjust', 'reserve', 'consume'];
    if (expected.stockRestored) stockOperations.push('restore');
    assert.deepEqual(
      stockAudits.map(item => item.operation),
      stockOperations,
    );
  });
}

const postgresOnly = {
  skip: process.env.DATABASE_DEFAULT_CLIENT !== 'pg' && 'requires PostgreSQL row-lock contention',
};

describe('shipmentRefundRace.test.ts', { concurrency: false }, () => {
  let releaseTestLock: (() => void) | undefined;

  before(async () => {
    releaseTestLock = await acquireTestLock('a-commerce');
  });

  after(() => {
    releaseTestLock?.();
  });

  it(
    'rejects shipment when the refund request holds the PostgreSQL order lock first',
    postgresOnly,
    async () => {
      await withPaidOrder(async fixture => {
        const [requestResult, shipmentResult] = await contendForOrder(
          pause =>
            runInMockCtx(fixture.customerName, () =>
              app
                .scope('commerce-trade')
                .service.order.requestRefundForTest(
                  fixture.orderId,
                  { reason: 'race request', idempotencyKey: 'shipment-refund-request-first' },
                  stage => {
                    if (stage === 'afterRefundRequestOrderState') return pause();
                  },
                ),
            ),
          beforeLock => startShipment(fixture.orderId, 'CAB-RFD-1', 'beforeOrderLock', beforeLock),
        );
        const request = fulfilled(requestResult);
        assertShipmentConflict(shipmentResult);
        await assertPersistedRefundOutcome(fixture, request, {
          orderState: 'refund_requested',
          refundState: 'requested',
          orderAudits: [['refund_requested', 'paid', 'refund_requested']],
          refundAuditStates: ['requested'],
        });
      });
    },
  );

  it(
    'permits the waiting refund request when shipment holds the PostgreSQL order lock first',
    postgresOnly,
    async () => {
      await withPaidOrder(async fixture => {
        const trackingNumber = 'CAB-RFD-2';
        const [shipmentResult, requestResult] = await contendForOrder(
          pause => startShipment(fixture.orderId, trackingNumber, 'afterOrderState', pause),
          beforeLock =>
            runInMockCtx(fixture.customerName, () =>
              app
                .scope('commerce-trade')
                .service.order.requestRefundForTest(
                  fixture.orderId,
                  { reason: 'race request', idempotencyKey: 'shipment-refund-shipment-first' },
                  stage => {
                    if (stage === 'beforeRefundRequestOrderLock') return beforeLock();
                  },
                ),
            ),
        );
        const shipment = fulfilled(shipmentResult);
        const request = fulfilled(requestResult);
        assert.deepEqual(
          [shipment.carrier, shipment.trackingNumber],
          ['Cabloy Express', trackingNumber],
        );
        await assertPersistedRefundOutcome(fixture, request, {
          orderState: 'refund_requested',
          refundState: 'requested',
          shipment,
          orderAudits: [
            ['shipped', 'paid', 'shipped'],
            ['refund_requested', 'shipped', 'refund_requested'],
          ],
          refundAuditStates: ['requested'],
        });
      });
    },
  );

  it(
    'rejects shipment when refund approval contends for the locked refund-requested order',
    postgresOnly,
    async () => {
      await withPaidOrder(async fixture => {
        await runInMockCtx(fixture.customerName, () =>
          app.scope('commerce-trade').service.order.requestRefund(fixture.orderId, {
            reason: 'race approval request',
            idempotencyKey: 'shipment-refund-race-approval-request-1',
          }),
        );
        const [approvalResult, shipmentResult] = await contendForOrder(
          pause =>
            runInMockCtx(undefined, () =>
              app
                .scope('commerce-trade')
                .service.order.reviewRefundForTest(
                  fixture.orderId,
                  { reason: 'race approval', idempotencyKey: 'shipment-refund-race-approval-1' },
                  'approved',
                  stage => {
                    if (stage === 'afterRefundReviewOrderState') return pause();
                  },
                ),
            ),
          beforeLock =>
            startShipment(fixture.orderId, 'CAB-RFD-APPROVAL-1', 'beforeOrderLock', beforeLock),
        );
        const approval = fulfilled(approvalResult);
        assertShipmentConflict(shipmentResult);
        await assertPersistedRefundOutcome(fixture, approval, {
          orderState: 'refund_approved',
          refundState: 'approved',
          refundAttemptState: 'created',
          orderAudits: [
            ['refund_requested', 'paid', 'refund_requested'],
            ['refund_approved', 'refund_requested', 'refund_approved'],
          ],
          refundAuditStates: ['requested', 'approved'],
        });
      });
    },
  );

  it(
    'rejects shipment when successful refund execution contends for the locked approved order',
    postgresOnly,
    async () => {
      await withPaidOrder(async fixture => {
        await runInMockCtx(fixture.customerName, () =>
          app.scope('commerce-trade').service.order.requestRefund(fixture.orderId, {
            reason: 'race execution request',
            idempotencyKey: 'shipment-refund-race-execution-request-1',
          }),
        );
        await runInMockCtx(undefined, () =>
          app.scope('commerce-trade').service.order.approveRefund(fixture.orderId, {
            reason: 'race execution approval',
            idempotencyKey: 'shipment-refund-race-execution-approval-1',
          }),
        );
        const [executionResult, shipmentResult] = await contendForOrder(
          pause =>
            runInMockCtx(undefined, () =>
              app.scope('commerce-trade').service.order.applyRefundOutcomeForTest(
                fixture.orderId,
                {
                  outcome: 'succeeded',
                  idempotencyKey: 'shipment-refund-race-execution-outcome-1',
                },
                stage => {
                  if (stage === 'afterRefundOutcomeOrderState') return pause();
                },
              ),
            ),
          beforeLock =>
            startShipment(fixture.orderId, 'CAB-RFD-EXECUTION-1', 'beforeOrderLock', beforeLock),
        );
        const execution = fulfilled(executionResult);
        assertShipmentConflict(shipmentResult);
        await assertPersistedRefundOutcome(fixture, execution, {
          orderState: 'refunded',
          refundState: 'refunded',
          refundAttemptState: 'succeeded',
          orderAudits: [
            ['refund_requested', 'paid', 'refund_requested'],
            ['refund_approved', 'refund_requested', 'refund_approved'],
            ['refunded', 'refund_approved', 'refunded'],
          ],
          refundAuditStates: ['requested', 'approved', 'refunded'],
          stockRestored: true,
        });
      });
    },
  );
});
