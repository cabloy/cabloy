import type { TableIdentity } from 'table-identity';
import type { IRefundOutcomeEvent } from 'vona-module-a-pay';

import assert from 'node:assert';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { acquireTestLock, app } from 'vona-mock';

interface IFixture {
  categoryId?: TableIdentity;
  productId?: TableIdentity;
  skuId?: TableIdentity;
  balanceId?: TableIdentity;
  templateId?: TableIdentity;
  grantId?: TableIdentity;
  addressId?: TableIdentity;
  cartId?: TableIdentity;
  userId?: TableIdentity;
  customerName?: string;
  orderId?: TableIdentity;
  paymentAttemptId?: TableIdentity;
  paymentSessionId?: TableIdentity;
}

async function cleanup(fixture: IFixture) {
  const trade = app.scope('commerce-trade');
  const payment = app.scope('commerce-payment');
  const promotion = app.scope('commerce-promotion');
  const catalog = app.scope('commerce-catalog');
  const member = app.scope('commerce-member');
  const pay = app.scope('a-pay');
  if (fixture.paymentSessionId !== undefined) {
    const refundOperations = await pay.model.refundOperation.select({
      where: { paymentSessionId: fixture.paymentSessionId },
    });
    for (const refundOperation of refundOperations) {
      const providerOperation = await pay.model.providerOperation.get({
        refundOperationId: refundOperation.id,
        kind: 'refund',
      });
      if (providerOperation) {
        await pay.model.providerOperationRecoveryAudit.delete({
          providerOperationId: providerOperation.id,
        });
      }
      await pay.model.outboxEvent.delete({ refundOperationId: refundOperation.id });
      await pay.model.webhookInbox.delete({ refundOperationId: refundOperation.id });
      await pay.model.providerOperation.delete({ refundOperationId: refundOperation.id });
      await pay.model.refundOperation.delete({ id: refundOperation.id });
    }
    await pay.model.outboxEvent.delete({ paymentSessionId: fixture.paymentSessionId });
    await pay.model.webhookInbox.delete({ paymentSessionId: fixture.paymentSessionId });
    await pay.model.providerOperation.delete({ paymentSessionId: fixture.paymentSessionId });
  }
  if (fixture.orderId !== undefined) {
    const requests = await payment.model.refundRequest.select({
      where: { orderId: fixture.orderId },
    });
    for (const request of requests) {
      await payment.model.refundAudit.delete({ refundRequestId: request.id });
      await payment.model.refundAttempt.delete({ refundRequestId: request.id });
    }
    await payment.model.refundRequest.delete({ orderId: fixture.orderId });
    await trade.model.shipment.delete({ orderId: fixture.orderId });
  }
  if (fixture.paymentAttemptId !== undefined) {
    await payment.model.paymentAudit.delete({ paymentAttemptId: fixture.paymentAttemptId });
    await payment.model.paymentAttempt.delete({ id: fixture.paymentAttemptId });
  }
  if (fixture.paymentSessionId !== undefined)
    await pay.model.paymentSession.delete({ id: fixture.paymentSessionId });
  if (fixture.orderId !== undefined)
    await trade.model.orderAudit.delete({ orderId: fixture.orderId });
  if (fixture.skuId !== undefined) await trade.model.stockAudit.delete({ skuId: fixture.skuId });
  if (fixture.orderId !== undefined) {
    const lines = await trade.model.orderLine.select({ where: { orderId: fixture.orderId } });
    for (const line of lines) await trade.model.stockReservation.delete({ orderLineId: line.id });
    await trade.model.orderLine.delete({ orderId: fixture.orderId });
    await trade.model.order.delete({ id: fixture.orderId });
  }
  if (fixture.cartId !== undefined) {
    await trade.model.cartItem.delete({ cartId: fixture.cartId });
    await trade.model.cart.delete({ id: fixture.cartId });
  }
  if (fixture.addressId !== undefined) await member.model.address.delete({ id: fixture.addressId });
  if (fixture.grantId !== undefined) {
    await promotion.model.couponAudit.delete({ couponGrantId: fixture.grantId });
    await promotion.model.couponGrant.delete({ id: fixture.grantId });
  }
  if (fixture.templateId !== undefined)
    await promotion.model.couponTemplate.delete({ id: fixture.templateId });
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

async function createPaidOrder(suffix: string, fixture: IFixture = {}): Promise<IFixture> {
  await app.bean.passport.signinMock();
  fixture.categoryId = await app.bean.executor.performAction('post', '/commerce/catalog/category', {
    body: { name: `refund-category-${suffix}`, published: true },
  });
  fixture.productId = await app.bean.executor.performAction('post', '/commerce/catalog/product', {
    body: { categoryId: fixture.categoryId, title: `refund-product-${suffix}`, published: true },
  });
  fixture.skuId = await app.bean.executor.performAction('post', '/commerce/catalog/sku', {
    body: {
      productId: fixture.productId,
      code: `refund-sku-${suffix}`,
      priceCents: 1299,
      attributes: [],
      lifecycle: 'active',
    },
  });
  assert.ok(fixture.skuId !== undefined);
  fixture.balanceId = (
    await app.scope('commerce-trade').service.stockBalance.adjustStock({
      skuId: fixture.skuId,
      delta: 1,
      reason: 'refund fixture',
      correlationId: `refund-stock-${suffix}`,
    })
  ).id as number;
  await app.bean.passport.signout();
  fixture.customerName = `refund-customer-${suffix}`;
  const customer = await app.bean.user.register({ name: fixture.customerName }, true);
  fixture.userId = customer.id as number;
  await app.bean.passport.signinMock(fixture.customerName as any);
  const userId = app.bean.passport.currentUser!.id;
  fixture.templateId = (
    await app.scope('commerce-promotion').model.couponTemplate.insert({
      name: `refund-coupon-${suffix}`,
      state: 'active',
      currency: 'USD',
      discountCents: 500,
      minSpendCents: 1000,
      validFrom: new Date(Date.now() - 1_000),
      validUntil: new Date(Date.now() + 60_000),
      issuedCount: 0,
      redeemedCount: 0,
    })
  ).id as number;
  fixture.grantId = (
    await app.scope('commerce-promotion').service.coupon.issue({
      templateId: fixture.templateId,
      userId,
      correlationId: `refund-coupon-${suffix}`,
      reason: 'refund fixture',
    })
  ).id as number;
  fixture.addressId = await app.bean.executor.performAction(
    'post',
    '/commerce/member/address/createMine',
    {
      body: {
        recipientName: 'Refund Customer',
        phone: '15555550136',
        countryCode: 'US',
        region: 'California',
        city: 'San Francisco',
        postalCode: '94105',
        addressLine1: '9 Market Street',
      },
    },
  );
  const cart = await app.scope('commerce-trade').model.cart.insert({ userId });
  fixture.cartId = cart.id as number;
  await app
    .scope('commerce-trade')
    .model.cartItem.insert({ cartId: cart.id, skuId: fixture.skuId, quantity: 1 });
  assert.ok(fixture.addressId !== undefined);
  const checkout = await app.scope('commerce-trade').service.order.checkout({
    addressId: fixture.addressId,
    couponGrantId: fixture.grantId,
    correlationId: `refund-checkout-${suffix}`,
  });
  fixture.orderId = checkout.orderId as number;
  fixture.paymentAttemptId = checkout.paymentAttemptId as number;
  fixture.paymentSessionId = checkout.paymentSessionId as number;
  const pay = app.scope('a-pay');
  await pay.service.paymentSession.start(fixture.paymentSessionId);
  await app
    .scope('pay-mock')
    .service.payMock.completePaymentSession(fixture.paymentSessionId, 'succeeded');
  const outbox = await pay.model.outboxEvent.get({
    paymentSessionId: fixture.paymentSessionId,
    eventType: 'payment.outcome.v1',
  });
  await pay.queue.outboxDispatch.pushAsync({ outboxEventId: outbox!.id });
  return fixture;
}

const shipmentCommand = { carrier: 'Cabloy Express', trackingNumber: 'CAB-REFUND' };

async function shipFixture(fixture: IFixture) {
  await app.bean.passport.signout();
  await app.bean.passport.signinMock();
  const shipment = await app
    .scope('commerce-trade')
    .service.order.ship(fixture.orderId!, shipmentCommand);
  await app.bean.passport.signout();
  await app.bean.passport.signinMock(fixture.customerName as any);
  return shipment;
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

async function withTimeout<TResult>(promise: Promise<TResult>, message: string): Promise<TResult> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error(message)), 5_000);
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

async function waitForHolderStage(
  entered: Promise<void>,
  holder: Promise<unknown>,
  label: string,
): Promise<void> {
  return await withTimeout(
    Promise.race([
      entered,
      holder.then(
        () =>
          Promise.reject(new Error(`${label} completed before reaching its lock-holding stage`)),
        error => Promise.reject(error),
      ),
    ]),
    `${label} did not reach its lock-holding stage`,
  );
}

async function waitForPostgresWaiter(waiterPid: number, holderPid: number): Promise<void> {
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    const result = await app.bean.database.current.connection.raw(
      `
        select wait_event_type
          from pg_stat_activity
         where pid = ?
           and ? = any(pg_blocking_pids(pid))
      `,
      [waiterPid, holderPid],
    );
    if (result.rows[0]) {
      assert.equal(result.rows[0].wait_event_type, 'Lock');
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.fail(`PostgreSQL backend ${waiterPid} was not blocked by backend ${holderPid}`);
}

describe('refundLifecycle.test.ts', { concurrency: false }, () => {
  let releaseTestLock: (() => void) | undefined;

  before(async () => {
    releaseTestLock = await acquireTestLock('a-commerce');
  });

  after(() => {
    releaseTestLock?.();
  });

  it('refunds a paid order exactly once, restores stock, and keeps the coupon redeemed', async () => {
    await app.bean.executor.mockCtx(async () => {
      const fixture: IFixture = {};
      try {
        Object.assign(fixture, await createPaidOrder(randomUUID().slice(0, 12)));
        const order = app.scope('commerce-trade').service.order;
        const request = await order.requestRefund(fixture.orderId!, {
          reason: 'wrong item',
          idempotencyKey: 'request-success-1',
        });
        const requestReplay = await order.requestRefund(fixture.orderId!, {
          reason: 'wrong item',
          idempotencyKey: 'request-success-1',
        });
        assert.deepEqual(requestReplay, request);
        await app.bean.passport.signout();
        await app.bean.passport.signinMock();
        const approved = await order.approveRefund(fixture.orderId!, {
          reason: 'approved',
          idempotencyKey: 'approve-success-1',
        });
        const approvedReplay = await order.approveRefund(fixture.orderId!, {
          reason: 'approved',
          idempotencyKey: 'approve-success-1',
        });
        assert.deepEqual(approvedReplay, approved);
        const settled = await order.applyRefundOutcome(fixture.orderId!, {
          outcome: 'succeeded',
          idempotencyKey: 'outcome-success-1',
        });
        const settledReplay = await order.applyRefundOutcome(fixture.orderId!, {
          outcome: 'succeeded',
          idempotencyKey: 'outcome-success-1',
        });
        assert.deepEqual(settledReplay, settled);
        const line = await app
          .scope('commerce-trade')
          .model.orderLine.get({ orderId: fixture.orderId });
        const reservation = await app
          .scope('commerce-trade')
          .model.stockReservation.get({ orderLineId: line?.id });
        const balance = await app
          .scope('commerce-trade')
          .model.stockBalance.getById(fixture.balanceId!);
        const grant = await app
          .scope('commerce-promotion')
          .model.couponGrant.getById(fixture.grantId!);
        const audits = await app
          .scope('commerce-payment')
          .model.refundAudit.select({ where: { orderId: fixture.orderId } });
        assert.deepEqual(
          [settled.orderState, settled.refundState, settled.refundAttemptState],
          ['refunded', 'refunded', 'succeeded'],
        );
        assert.equal(reservation?.state, 'restored');
        assert.deepEqual([balance?.onHand, balance?.reserved, balance?.available], [1, 0, 1]);
        assert.equal(grant?.state, 'redeemed');
        assert.deepEqual(audits.map(item => item.toRefundState).sort(), [
          'approved',
          'refunded',
          'requested',
        ]);
      } finally {
        await app.bean.passport.signout();
        await cleanup(fixture);
      }
    });
  });

  it('requires recovery instead of creating a second refund operation', async () => {
    await app.bean.executor.mockCtx(async () => {
      const fixture: IFixture = {};
      try {
        Object.assign(fixture, await createPaidOrder(randomUUID().slice(0, 12)));
        const order = app.scope('commerce-trade').service.order;
        await order.requestRefund(fixture.orderId!, {
          reason: 'provider recovery',
          idempotencyKey: 'provider-recovery-request-1',
        });
        await app.bean.passport.signout();
        await app.bean.passport.signinMock();
        await order.approveRefund(fixture.orderId!, {
          reason: 'provider recovery approved',
          idempotencyKey: 'provider-recovery-approve-1',
        });
        const executed = await order.executeRefund(fixture.orderId!);
        await assert.rejects(order.executeRefund(fixture.orderId!), { status: 409 });
        const pay = app.scope('a-pay');
        assert.ok(executed.refundOperationId !== undefined);
        const refundOperation = await pay.model.refundOperation.getById(executed.refundOperationId);
        const providerOperation = await pay.model.providerOperation.get({
          refundOperationId: refundOperation?.id,
          kind: 'refund',
        });
        assert.ok(providerOperation);
        assert.equal(
          (
            await pay.model.refundOperation.select({
              where: { paymentSessionId: fixture.paymentSessionId },
            })
          ).length,
          1,
        );
      } finally {
        await app.bean.passport.signout();
        await cleanup(fixture);
      }
    });
  });

  it('keeps long provider refund event references distinct and replays the same event once', async () => {
    const sharedPrefix = 'provider-refund-event-'.padEnd(100, 'x');
    const eventIds = [`${sharedPrefix}A`, `${sharedPrefix}B`];
    const fixtures: IFixture[] = [];
    try {
      for (const [index, eventId] of eventIds.entries()) {
        await app.bean.executor.mockCtx(async () => {
          const fixture = await createPaidOrder(randomUUID().slice(0, 12));
          fixtures.push(fixture);
          const order = app.scope('commerce-trade').service.order;
          const shipped = index === 1;
          if (shipped) await shipFixture(fixture);
          await order.requestRefund(fixture.orderId!, {
            reason: 'long provider event',
            idempotencyKey: `long-event-request-${index}`,
          });
          await app.bean.passport.signout();
          await app.bean.passport.signinMock();
          const approved = await order.approveRefund(fixture.orderId!, {
            reason: 'long provider event approved',
            idempotencyKey: `long-event-approve-${index}`,
          });
          const executed = await order.executeRefund(fixture.orderId!);
          const event = {
            eventId,
            paymentSessionId: fixture.paymentSessionId!,
            refundOperationId: executed.refundOperationId!,
            businessReference: String(executed.refundAttemptId),
            providerName: 'pay-mock:mock',
            state: 'failed' as const,
            providerRefundId: `provider-refund-${index}`,
            amountMinor: 799,
            currency: 'USD',
          };
          const first = await order.settleRefundFromProvider(event);
          const replay = await order.settleRefundFromProvider(event);
          assert.deepEqual(replay, first);
          assert.deepEqual(
            [first.orderState, first.refundState, first.refundAttemptState],
            [shipped ? 'shipped' : 'paid', 'failed', 'failed'],
          );
          const orderAudit = await app.scope('commerce-trade').model.orderAudit.get({
            orderId: fixture.orderId,
            operation: 'refund_failed',
          });
          assert.deepEqual(
            [orderAudit?.fromState, orderAudit?.toState],
            ['refund_approved', shipped ? 'shipped' : 'paid'],
          );
          const audits = await app.scope('commerce-payment').model.refundAudit.select({
            where: { refundRequestId: approved.refundRequestId },
          });
          const [audit] = audits.filter(item => item.toRefundState === 'failed');
          assert.ok(audit?.idempotencyKey !== undefined);
          assert.equal(audit.idempotencyKey.length <= 100, true);
          assert.equal(audit?.correlationId.length <= 100, true);
        });
      }
      await app.bean.executor.mockCtx(async () => {
        const failedAudits = await Promise.all(
          fixtures.map(async fixture => {
            const request = await app.scope('commerce-payment').model.refundRequest.get({
              orderId: fixture.orderId,
            });
            return (
              await app.scope('commerce-payment').model.refundAudit.select({
                where: { refundRequestId: request?.id },
              })
            ).find(item => item.toRefundState === 'failed');
          }),
        );
        assert.notEqual(failedAudits[0]?.idempotencyKey, failedAudits[1]?.idempotencyKey);
        assert.notEqual(failedAudits[0]?.correlationId, failedAudits[1]?.correlationId);
      });
    } finally {
      for (const fixture of fixtures.reverse()) {
        await app.bean.executor.mockCtx(async () => {
          await app.bean.passport.signout();
          await cleanup(fixture);
        });
      }
    }
  });

  for (const shipped of [false, true]) {
    it(`settles a mock-provider refund through the durable outbox for a ${shipped ? 'shipped' : 'paid'} order`, async () => {
      await app.bean.executor.mockCtx(async () => {
        const fixture: IFixture = {};
        try {
          await createPaidOrder(randomUUID().slice(0, 12), fixture);
          const trade = app.scope('commerce-trade');
          const order = trade.service.order;
          const shipment = shipped ? await shipFixture(fixture) : undefined;
          const command = {
            reason: 'provider-backed refund',
            idempotencyKey: 'provider-backed-request-1',
          };
          const request = await order.requestRefund(fixture.orderId!, command);
          assert.deepEqual(await order.requestRefund(fixture.orderId!, command), request);
          assert.deepEqual(
            [request.orderState, request.refundState, request.amountCents],
            ['refund_requested', 'requested', 799],
          );
          await app.bean.passport.signout();
          await app.bean.passport.signinMock();
          if (shipment)
            assert.deepEqual(await order.ship(fixture.orderId!, shipmentCommand), shipment);
          await order.approveRefund(fixture.orderId!, {
            reason: 'provider-backed approval',
            idempotencyKey: 'provider-backed-approve-1',
          });
          const executed = await order.executeRefund(fixture.orderId!);
          assert.ok(executed.refundAttemptId);
          assert.ok(executed.refundOperationId);
          assert.deepEqual(
            [executed.orderState, executed.refundState, executed.refundAttemptState],
            ['refund_approved', 'approved', 'created'],
          );
          const pay = app.scope('a-pay');
          const refundOperation = await pay.model.refundOperation.getById(
            executed.refundOperationId,
          );
          const refundAttempt = await app
            .scope('commerce-payment')
            .model.refundAttempt.getById(executed.refundAttemptId);
          assert.equal(
            String(refundAttempt?.refundOperationId),
            String(executed.refundOperationId),
          );
          assert.equal(refundOperation?.state, 'pending');
          const receipt = await app
            .scope('pay-mock')
            .service.payMock.completeRefundOperation(executed.refundOperationId, 'succeeded');
          assert.deepEqual(receipt, {
            refundOperationId: executed.refundOperationId,
            accepted: true,
          });
          const outbox = await pay.model.outboxEvent.get({
            refundOperationId: executed.refundOperationId,
            eventType: 'refund.outcome.v1',
          });
          assert.ok(outbox);
          await pay.queue.outboxDispatch.pushAsync({ outboxEventId: outbox.id });
          await pay.queue.outboxDispatch.pushAsync({ outboxEventId: outbox.id });
          const [
            dispatched,
            settledOrder,
            settledRequest,
            settledAttempt,
            line,
            balance,
            grant,
            audits,
          ] = await Promise.all([
            pay.model.outboxEvent.getById(outbox.id),
            app.scope('commerce-trade').model.order.getById(fixture.orderId!),
            app.scope('commerce-payment').model.refundRequest.getById(executed.refundRequestId),
            app.scope('commerce-payment').model.refundAttempt.getById(executed.refundAttemptId),
            app.scope('commerce-trade').model.orderLine.get({ orderId: fixture.orderId }),
            app.scope('commerce-trade').model.stockBalance.getById(fixture.balanceId!),
            app.scope('commerce-promotion').model.couponGrant.getById(fixture.grantId!),
            app
              .scope('commerce-payment')
              .model.refundAudit.select({ where: { orderId: fixture.orderId } }),
          ]);
          const reservation = await app
            .scope('commerce-trade')
            .model.stockReservation.get({ orderLineId: line?.id });
          assert.deepEqual([dispatched?.state, dispatched?.attemptCount], ['dispatched', 1]);
          assert.deepEqual(
            [settledOrder?.state, settledRequest?.state, settledAttempt?.state, reservation?.state],
            ['refunded', 'refunded', 'succeeded', shipped ? 'consumed' : 'restored'],
          );
          const available = shipped ? 0 : 1;
          assert.deepEqual(
            [balance?.onHand, balance?.reserved, balance?.available],
            [available, 0, available],
          );
          assert.equal(grant?.state, 'redeemed');
          assert.equal(audits.filter(audit => audit.toRefundState === 'refunded').length, 1);
          const replay = await order.settleRefundFromProvider(
            outbox.payload as IRefundOutcomeEvent,
          );
          assert.deepEqual(
            [replay.orderState, replay.refundState, replay.refundAttemptState],
            ['refunded', 'refunded', 'succeeded'],
          );
          if (shipment) {
            assert.deepEqual(await order.ship(fixture.orderId!, shipmentCommand), shipment);
            await assert.rejects(
              order.ship(fixture.orderId!, {
                ...shipmentCommand,
                trackingNumber: 'CAB-CONFLICT',
              }),
              { status: 409 },
            );
          }
          const orderAudits = await trade.model.orderAudit.select({
            where: { orderId: fixture.orderId },
            orders: [['id', 'asc']],
          });
          assert.deepEqual(
            orderAudits
              .filter(audit => audit.operation.startsWith('refund'))
              .map(audit => [audit.operation, audit.fromState, audit.toState]),
            [
              ['refund_requested', shipped ? 'shipped' : 'paid', 'refund_requested'],
              ['refund_approved', 'refund_requested', 'refund_approved'],
              ['refunded', 'refund_approved', 'refunded'],
            ],
          );
          assert.equal(
            orderAudits.filter(audit => audit.operation === 'shipped').length,
            shipped ? 1 : 0,
          );
          const shipments = await trade.model.shipment.select({
            where: { orderId: fixture.orderId },
          });
          assert.equal(shipments.length, shipped ? 1 : 0);
          const restores = await trade.model.stockAudit.select({
            where: { skuId: fixture.skuId, operation: 'restore' },
          });
          assert.equal(restores.length, shipped ? 0 : 1);
          await app.bean.passport.signout();
          await app.bean.passport.signinMock(fixture.customerName as any);
          const detail = await order.viewMine(fixture.orderId!);
          assert.equal(detail?.state, 'refunded');
          assert.deepEqual(detail?.shipment, shipment);
        } finally {
          await app.bean.passport.signout();
          await cleanup(fixture);
        }
      });
    });
  }

  for (const shipped of [false, true]) {
    it(`allows a fresh request after rejection and failure for a ${shipped ? 'shipped' : 'paid'} order`, async () => {
      await app.bean.executor.mockCtx(async () => {
        const fixture: IFixture = {};
        try {
          await createPaidOrder(randomUUID().slice(0, 12), fixture);
          const trade = app.scope('commerce-trade');
          const order = trade.service.order;
          const shipment = shipped ? await shipFixture(fixture) : undefined;
          const resumeState = shipped ? 'shipped' : 'paid';
          const command = { reason: 'first', idempotencyKey: 'request-rejected-1' };
          const first = await order.requestRefund(fixture.orderId!, command);
          await app.bean.passport.signout();
          await app.bean.passport.signinMock();
          const rejected = await order.rejectRefund(fixture.orderId!, {
            reason: '  declined  ',
            idempotencyKey: 'reject-1',
          });
          assert.deepEqual([rejected.orderState, rejected.refundState], [resumeState, 'rejected']);
          await app.bean.passport.signout();
          await app.bean.passport.signinMock(fixture.customerName as any);
          const rejectedDetail = await order.viewMine(fixture.orderId!);
          assert.equal(rejectedDetail?.state, resumeState);
          assert.deepEqual(rejectedDetail?.shipment, shipment);
          assert.deepEqual(rejectedDetail?.refundRejection, {
            status: 'rejected',
            reason: 'declined',
          });
          assert.deepEqual(await order.requestRefund(fixture.orderId!, command), rejected);
          const second = await order.requestRefund(fixture.orderId!, {
            reason: 'second',
            idempotencyKey: 'request-rejected-2',
          });
          assert.notEqual(String(second.refundRequestId), String(first.refundRequestId));
          const requestedDetail = await order.viewMine(fixture.orderId!);
          assert.equal(requestedDetail?.state, 'refund_requested');
          assert.equal(requestedDetail?.refundRejection, undefined);
          await app.bean.passport.signout();
          await app.bean.passport.signinMock();
          const approved = await order.approveRefund(fixture.orderId!, {
            reason: 'approved',
            idempotencyKey: 'approve-failed-1',
          });
          const failed = await order.applyRefundOutcome(fixture.orderId!, {
            outcome: 'failed',
            idempotencyKey: 'outcome-failed-1',
          });
          assert.deepEqual(
            [failed.orderState, failed.refundState, failed.refundAttemptState],
            [resumeState, 'failed', 'failed'],
          );
          await app.bean.passport.signout();
          await app.bean.passport.signinMock(fixture.customerName as any);
          const detail = await order.viewMine(fixture.orderId!);
          assert.equal(detail?.state, resumeState);
          assert.deepEqual(detail?.shipment, shipment);
          assert.equal(detail?.refundRejection, undefined);
          const third = await order.requestRefund(fixture.orderId!, {
            reason: 'third',
            idempotencyKey: 'request-failed-3',
          });
          assert.notEqual(String(third.refundRequestId), String(second.refundRequestId));
          assert.ok(approved.refundAttemptId);
          const requests = await app
            .scope('commerce-payment')
            .model.refundRequest.select({ where: { orderId: fixture.orderId } });
          assert.deepEqual(requests.map(item => item.state).sort(), [
            'failed',
            'rejected',
            'requested',
          ]);
          const orderAudits = await trade.model.orderAudit.select({
            where: { orderId: fixture.orderId, operation: ['refund_rejected', 'refund_failed'] },
            orders: [['id', 'asc']],
          });
          assert.deepEqual(
            orderAudits.map(audit => [audit.operation, audit.fromState, audit.toState]),
            [
              ['refund_rejected', 'refund_requested', resumeState],
              ['refund_failed', 'refund_approved', resumeState],
            ],
          );
          const line = await trade.model.orderLine.get({ orderId: fixture.orderId });
          const reservation = await trade.model.stockReservation.get({ orderLineId: line?.id });
          const balance = await trade.model.stockBalance.getById(fixture.balanceId!);
          assert.equal(reservation?.state, 'consumed');
          assert.deepEqual([balance?.onHand, balance?.reserved, balance?.available], [0, 0, 0]);
          if (shipped) {
            await app.bean.passport.signout();
            await app.bean.passport.signinMock();
            await order.approveRefund(fixture.orderId!, {
              reason: 'approved after failure',
              idempotencyKey: 'approve-after-failure',
            });
            const success = {
              outcome: 'succeeded' as const,
              idempotencyKey: 'direct-shipped-success',
            };
            const settled = await order.applyRefundOutcome(fixture.orderId!, success);
            assert.deepEqual(
              [settled.orderState, settled.refundState, settled.refundAttemptState],
              ['refunded', 'refunded', 'succeeded'],
            );
            assert.deepEqual(await order.applyRefundOutcome(fixture.orderId!, success), settled);
            assert.equal(
              (await trade.model.stockReservation.getById(reservation!.id))?.state,
              'consumed',
            );
            assert.deepEqual(await trade.model.stockBalance.getById(fixture.balanceId!), balance);
          }
        } finally {
          await app.bean.passport.signout();
          await cleanup(fixture);
        }
      });
    });
  }

  it('accepts one concurrent PostgreSQL refund success without duplicate effects', async t => {
    if (process.env.DATABASE_DEFAULT_CLIENT !== 'pg') {
      t.skip('requires PostgreSQL row-lock contention');
      return;
    }
    const fixture: IFixture = {};
    try {
      await app.bean.executor.mockCtx(async () => {
        Object.assign(fixture, await createPaidOrder(randomUUID().slice(0, 12)));
        await app.bean.passport.signout();
      });
      await runInMockCtx(fixture.customerName, async () => {
        await app.scope('commerce-trade').service.order.requestRefund(fixture.orderId!, {
          reason: 'concurrent outcome request',
          idempotencyKey: 'concurrent-outcome-request-1',
        });
      });
      await runInMockCtx(undefined, async () => {
        await app.scope('commerce-trade').service.order.approveRefund(fixture.orderId!, {
          reason: 'concurrent outcome approval',
          idempotencyKey: 'concurrent-outcome-approval-1',
        });
      });

      const entered = Promise.withResolvers<void>();
      const release = Promise.withResolvers<void>();
      let holderPid: number | undefined;
      const holder = runInMockCtx(undefined, async () => {
        return await app
          .scope('commerce-trade')
          .service.order.applyRefundOutcomeForTest(
            fixture.orderId!,
            { outcome: 'succeeded', idempotencyKey: 'concurrent-outcome-success-1' },
            async stage => {
              if (stage !== 'afterRefundAttemptState') return;
              const result = await app.bean.database.current.connection.raw(
                'select pg_backend_pid() as pid',
              );
              holderPid = result.rows[0].pid;
              entered.resolve();
              await release.promise;
            },
          );
      });
      const waiterReady = Promise.withResolvers<void>();
      const releaseWaiter = Promise.withResolvers<void>();
      let waiterPid: number | undefined;
      let waiter: Promise<unknown> | undefined;
      let results: PromiseSettledResult<unknown>[] | undefined;
      try {
        await waitForHolderStage(entered.promise, holder, 'refund success holder');
        assert.notEqual(holderPid, undefined);
        waiter = runInMockCtx(undefined, async () => {
          return await app
            .scope('commerce-trade')
            .service.order.applyRefundOutcomeForTest(
              fixture.orderId!,
              { outcome: 'succeeded', idempotencyKey: 'concurrent-outcome-success-1' },
              async stage => {
                if (stage !== 'beforeRefundOutcomeOrderLock') return;
                const result = await app.bean.database.current.connection.raw(
                  'select pg_backend_pid() as pid',
                );
                waiterPid = result.rows[0].pid;
                waiterReady.resolve();
                await releaseWaiter.promise;
              },
            );
        });
        await waitForHolderStage(waiterReady.promise, waiter, 'refund success waiter');
        assert.notEqual(waiterPid, undefined);
        releaseWaiter.resolve();
        await app.bean.executor.mockCtx(async () => {
          await waitForPostgresWaiter(waiterPid!, holderPid!);
        });
      } finally {
        releaseWaiter.resolve();
        release.resolve();
        results = await Promise.allSettled([holder, waiter].filter(Boolean));
      }
      assert.equal(
        results!.filter(result => result.status === 'fulfilled').length,
        2,
        JSON.stringify(results),
      );
      const [first, second] = results!;
      if (first.status !== 'fulfilled' || second.status !== 'fulfilled') return;
      assert.deepEqual(second.value, first.value);
      await app.bean.executor.mockCtx(async () => {
        const trade = app.scope('commerce-trade');
        const payment = app.scope('commerce-payment');
        const line = await trade.model.orderLine.get({ orderId: fixture.orderId });
        const reservation = await trade.model.stockReservation.get({ orderLineId: line?.id });
        const balance = await trade.model.stockBalance.getById(fixture.balanceId!);
        const grant = await app
          .scope('commerce-promotion')
          .model.couponGrant.getById(fixture.grantId!);
        const requests = await payment.model.refundRequest.select({
          where: { orderId: fixture.orderId },
        });
        const attempts = await payment.model.refundAttempt.select({
          where: { refundRequestId: requests[0]?.id },
        });
        const refundAudits = await payment.model.refundAudit.select({
          where: { orderId: fixture.orderId },
        });
        const orderAudits = await trade.model.orderAudit.select({
          where: { orderId: fixture.orderId },
        });
        const stockAudits = await trade.model.stockAudit.select({
          where: { skuId: fixture.skuId },
        });
        assert.deepEqual(
          [requests.length, requests[0]?.state, attempts.length, attempts[0]?.state],
          [1, 'refunded', 1, 'succeeded'],
        );
        assert.equal(reservation?.state, 'restored');
        assert.deepEqual([balance?.onHand, balance?.reserved, balance?.available], [1, 0, 1]);
        assert.equal(grant?.state, 'redeemed');
        assert.equal(refundAudits.filter(audit => audit.toRefundState === 'refunded').length, 1);
        assert.equal(orderAudits.filter(audit => audit.operation === 'refunded').length, 1);
        assert.equal(stockAudits.filter(audit => audit.operation === 'restore').length, 1);
      });
    } finally {
      await app.bean.executor.mockCtx(async () => {
        await cleanup(fixture);
      });
    }
  });

  it('treats foreign customers and instances as absent without creating refund effects', async () => {
    const fixture: IFixture = {};
    let foreignUserId: number | undefined;
    let foreignInstanceUserId: number | undefined;
    try {
      await app.bean.executor.mockCtx(async () => {
        Object.assign(fixture, await createPaidOrder(randomUUID().slice(0, 12)));
        const order = app.scope('commerce-trade').service.order;
        await order.requestRefund(fixture.orderId!, {
          reason: 'owner refund request',
          idempotencyKey: 'owner-refund-request-1',
        });
        await app.bean.passport.signout();
        await app.bean.passport.signinMock();
        await order.rejectRefund(fixture.orderId!, {
          reason: 'owner-visible rejection',
          idempotencyKey: 'owner-refund-rejection-1',
        });
        const foreignName = `refund-foreign-${randomUUID().slice(0, 12)}`;
        const foreign = await app.bean.user.register({ name: foreignName }, true);
        foreignUserId = foreign.id as number;
        await app.bean.passport.signout();
        await app.bean.passport.signinMock(foreignName as any);
        try {
          assert.equal(
            await app.scope('commerce-trade').service.order.viewMine(fixture.orderId!),
            undefined,
          );
          await assert.rejects(
            app.scope('commerce-trade').service.order.requestRefund(fixture.orderId!, {
              reason: 'foreign customer',
              idempotencyKey: 'foreign-customer-refund-1',
            }),
            (error: any) => error.code === 404,
          );
        } finally {
          await app.bean.passport.signout();
        }
      });
      await app.bean.executor.mockCtx(
        async () => {
          const foreignName = `refund-instance-${randomUUID().slice(0, 12)}`;
          const foreign = await app.bean.user.register({ name: foreignName }, true);
          foreignInstanceUserId = foreign.id as number;
          await app.bean.passport.signinMock(foreignName as any);
          try {
            assert.equal(
              await app.scope('commerce-trade').service.order.viewMine(fixture.orderId!),
              undefined,
            );
            await assert.rejects(
              app.scope('commerce-trade').service.order.requestRefund(fixture.orderId!, {
                reason: 'foreign instance request',
                idempotencyKey: 'foreign-instance-refund-request-1',
              }),
              (error: any) => error.code === 404,
            );
            await app.bean.passport.signout();
            await app.bean.passport.signinMock();
            for (const operation of [
              () =>
                app.scope('commerce-trade').service.order.approveRefund(fixture.orderId!, {
                  reason: 'foreign instance approval',
                  idempotencyKey: 'foreign-instance-refund-approval-1',
                }),
              () =>
                app.scope('commerce-trade').service.order.applyRefundOutcome(fixture.orderId!, {
                  outcome: 'succeeded',
                  idempotencyKey: 'foreign-instance-refund-outcome-1',
                }),
            ]) {
              await assert.rejects(operation(), (error: any) => error.code === 404);
            }
          } finally {
            await app.bean.passport.signout();
          }
        },
        { instanceName: 'shareTest' as any },
      );
      await app.bean.executor.mockCtx(async () => {
        const order = await app.scope('commerce-trade').model.order.getById(fixture.orderId!);
        const requests = await app.scope('commerce-payment').model.refundRequest.select({
          where: { orderId: fixture.orderId },
        });
        const line = await app
          .scope('commerce-trade')
          .model.orderLine.get({ orderId: fixture.orderId });
        const reservation = await app.scope('commerce-trade').model.stockReservation.get({
          orderLineId: line?.id,
        });
        const balance = await app
          .scope('commerce-trade')
          .model.stockBalance.getById(fixture.balanceId!);
        const grant = await app
          .scope('commerce-promotion')
          .model.couponGrant.getById(fixture.grantId!);
        assert.equal(order?.state, 'paid');
        assert.deepEqual(
          requests.map(request => request.state),
          ['rejected'],
        );
        assert.equal(reservation?.state, 'consumed');
        assert.deepEqual([balance?.onHand, balance?.reserved, balance?.available], [0, 0, 0]);
        assert.equal(grant?.state, 'redeemed');
      });
    } finally {
      await app.bean.executor.mockCtx(async () => {
        if (foreignUserId !== undefined) {
          await app.scope('home-user').model.roleUser.delete({ userId: foreignUserId });
          await app.bean.user.removeById(foreignUserId);
        }
        await cleanup(fixture);
      });
      await app.bean.executor.mockCtx(
        async () => {
          if (foreignInstanceUserId !== undefined) {
            await app.scope('home-user').model.roleUser.delete({ userId: foreignInstanceUserId });
            await app.bean.user.removeById(foreignInstanceUserId);
          }
        },
        { instanceName: 'shareTest' as any },
      );
    }
  });

  it('denies anonymous and non-admin refund actions', async () => {
    await app.bean.executor.mockCtx(async () => {
      const fixture: IFixture = {};
      try {
        Object.assign(fixture, await createPaidOrder(randomUUID().slice(0, 12)));
        await app.bean.passport.signout();
        await assert.rejects(
          app.bean.executor.performAction('post', '/commerce/trade/order/:id/requestRefund', {
            params: { id: fixture.orderId },
            innerAccess: false,
            body: { reason: 'anonymous', idempotencyKey: 'anonymous-1' },
          }),
          (error: any) => error.code === 401,
        );
        await app.bean.passport.signinMock(fixture.customerName as any);
        await app.scope('commerce-trade').service.order.requestRefund(fixture.orderId!, {
          reason: 'customer',
          idempotencyKey: 'customer-1',
        });
        await assert.rejects(
          app.bean.executor.performAction('post', '/commerce/trade/order/:id/approveRefund', {
            params: { id: fixture.orderId },
            innerAccess: false,
            body: { reason: 'not admin', idempotencyKey: 'not-admin-1' },
          }),
          (error: any) => error.code === 403,
        );
      } finally {
        await app.bean.passport.signout();
        await cleanup(fixture);
      }
    });
  });
});
