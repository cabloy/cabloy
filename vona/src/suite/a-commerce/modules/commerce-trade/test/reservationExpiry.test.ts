import type { TableIdentity } from 'table-identity';

import assert from 'node:assert';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { acquireTestLock, app } from 'vona-mock';

import { BeanScheduleOrderExpiry } from '../src/bean/bean.scheduleOrderExpiry.ts';

interface IFixture {
  categoryId?: TableIdentity;
  productId?: TableIdentity;
  skuId?: TableIdentity;
  balanceId?: TableIdentity;
  userId?: TableIdentity;
  couponTemplateId?: TableIdentity;
  couponGrantId?: TableIdentity;
  cartId?: TableIdentity;
  addressId?: TableIdentity;
  orderId?: TableIdentity;
  orderLineId?: TableIdentity;
  reservationId?: TableIdentity;
  paymentAttemptId?: TableIdentity;
  paymentSessionId?: TableIdentity;
}

async function readOrderNoSequences() {
  return new Map(
    (await app.scope('commerce-trade').model.orderNoSequence.select()).map(row => [
      row.id,
      { dateKey: row.dateKey, nextSequence: row.nextSequence },
    ]),
  );
}

async function restoreOrderNoSequences(before: Awaited<ReturnType<typeof readOrderNoSequences>>) {
  // The commerce test lock excludes other writers throughout this fixture's lifetime.
  const model = app.scope('commerce-trade').model.orderNoSequence;
  for (const [id, { nextSequence }] of await readOrderNoSequences()) {
    const prior = before.get(id);
    if (!prior) {
      await model.deleteById(id);
    } else if (nextSequence !== prior.nextSequence) {
      await model.updateById(id, { nextSequence: prior.nextSequence });
    }
  }
}

async function assertNextOrderNo(
  fixture: IFixture,
  before: Awaited<ReturnType<typeof readOrderNoSequences>>,
) {
  const order = await app.scope('commerce-trade').model.order.getById(fixture.orderId!);
  assert.ok(order);
  assert.match(order.orderNo, /^\d{14}$/);
  const dateKey = order.orderNo.slice(0, 8);
  const baseline = [...before.values()].find(row => row.dateKey === dateKey)?.nextSequence ?? 0;
  assert.equal(order.orderNo, `${dateKey}${String(baseline + 1).padStart(6, '0')}`);
  const persisted = [...(await readOrderNoSequences()).values()].filter(
    row => row.dateKey === dateKey,
  );
  assert.deepEqual(persisted, [{ dateKey, nextSequence: baseline + 1 }]);
}

async function cleanup(fixture: IFixture) {
  const trade = app.scope('commerce-trade');
  const payment = app.scope('commerce-payment');
  const promotion = app.scope('commerce-promotion');
  const member = app.scope('commerce-member');
  const catalog = app.scope('commerce-catalog');
  if (fixture.orderId !== undefined)
    await trade.model.orderAudit.delete({ orderId: fixture.orderId });
  if (fixture.paymentAttemptId !== undefined)
    await payment.model.paymentAttempt.delete({ id: fixture.paymentAttemptId });
  if (fixture.paymentSessionId !== undefined)
    await app.scope('a-pay').model.paymentSession.deleteById(fixture.paymentSessionId);
  if (fixture.skuId !== undefined) await trade.model.stockAudit.delete({ skuId: fixture.skuId });
  if (fixture.reservationId !== undefined)
    await trade.model.stockReservation.delete({ id: fixture.reservationId });
  if (fixture.orderLineId !== undefined)
    await trade.model.orderLine.delete({ id: fixture.orderLineId });
  if (fixture.orderId !== undefined) await trade.model.order.delete({ id: fixture.orderId });
  if (fixture.cartId !== undefined) {
    await trade.model.cartItem.delete({ cartId: fixture.cartId });
    await trade.model.cart.delete({ id: fixture.cartId });
  }
  if (fixture.addressId !== undefined) await member.model.address.delete({ id: fixture.addressId });
  if (fixture.couponGrantId !== undefined) {
    await promotion.model.couponAudit.delete({ couponGrantId: fixture.couponGrantId });
    await promotion.model.couponGrant.delete({ id: fixture.couponGrantId });
  }
  if (fixture.couponTemplateId !== undefined)
    await promotion.model.couponTemplate.delete({ id: fixture.couponTemplateId });
  if (fixture.userId !== undefined) {
    await app.scope('home-user').model.roleUser.delete({ userId: fixture.userId });
    await app.bean.user.removeById(fixture.userId);
  }
  if (fixture.balanceId !== undefined)
    await trade.model.stockBalance.delete({ id: fixture.balanceId });
  if (fixture.skuId !== undefined) await catalog.model.sku.delete({ id: fixture.skuId });
  if (fixture.productId !== undefined)
    await catalog.model.product.delete({ id: fixture.productId });
  if (fixture.categoryId !== undefined)
    await catalog.model.category.delete({ id: fixture.categoryId });
}

async function createExpiredCheckoutFixture(fixture: IFixture, suffix: string) {
  const customerName = `schedule-expiry-customer-${suffix}`;
  const customer = await app.bean.user.register({ name: customerName }, true);
  fixture.userId = customer.id as number;
  await app.bean.passport.signinMock(customerName as any);
  try {
    const userId = app.bean.passport.currentUser!.id;
    fixture.categoryId = await app.bean.executor.performAction(
      'post',
      '/commerce/catalog/category',
      {
        body: { name: `schedule-expiry-category-${suffix}`, published: true },
      },
    );
    fixture.productId = await app.bean.executor.performAction('post', '/commerce/catalog/product', {
      body: {
        categoryId: fixture.categoryId,
        title: `schedule-expiry-product-${suffix}`,
        published: true,
      },
    });
    fixture.skuId = await app.bean.executor.performAction('post', '/commerce/catalog/sku', {
      body: {
        productId: fixture.productId,
        code: `schedule-expiry-sku-${suffix}`,
        priceCents: 899,
        attributes: [],
        lifecycle: 'active',
      },
    });
    assert.ok(fixture.skuId !== undefined);
    fixture.balanceId = (
      await app.scope('commerce-trade').service.stockBalance.adjustStock({
        skuId: fixture.skuId,
        delta: 1,
        reason: 'schedule expiry fixture',
        correlationId: `schedule-expiry-stock-${suffix}`,
      })
    ).id as number;
    fixture.addressId = await app.bean.executor.performAction(
      'post',
      '/commerce/member/address/createMine',
      {
        body: {
          recipientName: 'Schedule Expiry Customer',
          phone: '15555550135',
          countryCode: 'US',
          region: 'California',
          city: 'San Francisco',
          postalCode: '94105',
          addressLine1: '8 Market Street',
        },
      },
    );
    const cart = await app.scope('commerce-trade').model.cart.insert({ userId });
    fixture.cartId = cart.id as number;
    await app.scope('commerce-trade').model.cartItem.insert({
      cartId: cart.id,
      skuId: fixture.skuId,
      quantity: 1,
    });
    assert.ok(fixture.addressId !== undefined);
    const created = await app.scope('commerce-trade').service.order.checkout({
      addressId: fixture.addressId,
      correlationId: `schedule-expiry-${suffix}`,
    });
    fixture.orderId = created.orderId;
    fixture.paymentAttemptId = created.paymentAttemptId;
    fixture.paymentSessionId = created.paymentSessionId;
    const line = await app.scope('commerce-trade').model.orderLine.get({
      orderId: fixture.orderId,
    });
    fixture.orderLineId = line?.id as number;
    fixture.reservationId = (
      await app.scope('commerce-trade').model.stockReservation.get({ orderLineId: line?.id })
    )?.id as number;
    await app.scope('commerce-trade').model.order.updateById(fixture.orderId, {
      reservationExpiresAt: new Date(Date.now() - 1_000),
    });
  } finally {
    await app.bean.passport.signout();
  }
}

describe('reservationExpiry.test.ts', { concurrency: false }, () => {
  let releaseTestLock: (() => void) | undefined;

  before(async () => {
    releaseTestLock = await acquireTestLock('a-commerce');
  });

  after(() => {
    releaseTestLock?.();
  });

  it('expires an unpaid order and releases its reservation exactly once', async () => {
    await app.bean.executor.mockCtx(async () => {
      const fixture: IFixture = {};
      const suffix = randomUUID().slice(0, 12);
      try {
        const customerName = `expiry-customer-${suffix}`;
        const customer = await app.bean.user.register({ name: customerName }, true);
        fixture.userId = customer.id as number;
        await app.bean.passport.signinMock(customerName as any);
        const userId = app.bean.passport.currentUser!.id;
        fixture.categoryId = await app.bean.executor.performAction(
          'post',
          '/commerce/catalog/category',
          {
            body: { name: `expiry-category-${suffix}`, published: true },
          },
        );
        fixture.productId = await app.bean.executor.performAction(
          'post',
          '/commerce/catalog/product',
          {
            body: {
              categoryId: fixture.categoryId,
              title: `expiry-product-${suffix}`,
              published: true,
            },
          },
        );
        fixture.skuId = await app.bean.executor.performAction('post', '/commerce/catalog/sku', {
          body: {
            productId: fixture.productId,
            code: `expiry-sku-${suffix}`,
            priceCents: 899,
            attributes: [],
            lifecycle: 'active',
          },
        });
        assert.ok(fixture.skuId !== undefined);
        const balance = await app.scope('commerce-trade').service.stockBalance.adjustStock({
          skuId: fixture.skuId,
          delta: 1,
          reason: 'expiry fixture',
          correlationId: `expiry-stock-${suffix}`,
        });
        fixture.balanceId = balance.id as number;
        fixture.couponTemplateId = (
          await app.scope('commerce-promotion').model.couponTemplate.insert({
            name: `expiry-coupon-${suffix}`,
            state: 'active',
            currency: 'USD',
            discountCents: 500,
            minSpendCents: 800,
            validFrom: new Date(Date.now() - 1_000),
            validUntil: new Date(Date.now() + 60_000),
            issuedCount: 0,
            redeemedCount: 0,
          })
        ).id as number;
        fixture.couponGrantId = (
          await app.scope('commerce-promotion').service.coupon.issue({
            templateId: fixture.couponTemplateId,
            userId,
            correlationId: `expiry-coupon-${suffix}`,
            reason: 'expiry fixture',
          })
        ).id as number;
        fixture.addressId = await app.bean.executor.performAction(
          'post',
          '/commerce/member/address/createMine',
          {
            body: {
              recipientName: 'Expiry Customer',
              phone: '15555550124',
              countryCode: 'US',
              region: 'California',
              city: 'San Francisco',
              postalCode: '94105',
              addressLine1: '2 Market Street',
            },
          },
        );
        const cart = await app.scope('commerce-trade').model.cart.insert({ userId });
        fixture.cartId = cart.id as number;
        await app.scope('commerce-trade').model.cartItem.insert({
          cartId: cart.id,
          skuId: fixture.skuId,
          quantity: 1,
        });
        assert.ok(fixture.addressId !== undefined);
        const created = await app.scope('commerce-trade').service.order.checkout({
          addressId: fixture.addressId,
          couponGrantId: fixture.couponGrantId,
          correlationId: `expiry-${suffix}`,
        });
        fixture.orderId = created.orderId as number;
        fixture.paymentAttemptId = created.paymentAttemptId as number;
        const line = await app
          .scope('commerce-trade')
          .model.orderLine.get({ orderId: created.orderId });
        fixture.orderLineId = line?.id as number;
        const reservation = await app
          .scope('commerce-trade')
          .model.stockReservation.get({ orderLineId: line?.id });
        fixture.reservationId = reservation?.id as number;
        await app.scope('commerce-trade').model.order.updateById(created.orderId, {
          reservationExpiresAt: new Date(Date.now() - 1_000),
        });

        assert.equal(
          await app.scope('commerce-trade').service.order.expireIfDue(created.orderId),
          true,
        );
        assert.equal(
          await app.scope('commerce-trade').service.order.expireIfDue(created.orderId),
          false,
        );
        const order = await app.scope('commerce-trade').model.order.getById(created.orderId);
        assert.equal(order?.state, 'expired');
        const grant = await app
          .scope('commerce-promotion')
          .model.couponGrant.getById(fixture.couponGrantId!);
        assert.equal(grant?.state, 'available');
        assert.equal(grant?.reservationOrderId, undefined);
        assert.equal(grant?.reservationCorrelationId, undefined);
        assert.equal(grant?.reservedAt, undefined);
        const couponAudits = await app.scope('commerce-promotion').model.couponAudit.select({
          where: { couponGrantId: fixture.couponGrantId },
          orders: [['id', 'asc']],
        });
        assert.deepEqual(
          couponAudits.map(item => item.operation),
          ['issue', 'reserve', 'release'],
        );
        assert.equal(couponAudits.filter(item => item.operation === 'release').length, 1);
        const released = await app
          .scope('commerce-trade')
          .model.stockReservation.getById(reservation!.id);
        assert.equal(released?.state, 'released');
        const releasedBalance = await app
          .scope('commerce-trade')
          .model.stockBalance.getById(fixture.balanceId!);
        assert.deepEqual(
          [releasedBalance?.onHand, releasedBalance?.reserved, releasedBalance?.available],
          [1, 0, 1],
        );
        const stockAudits = await app.scope('commerce-trade').model.stockAudit.select({
          where: { skuId: fixture.skuId },
          orders: [['id', 'asc']],
        });
        assert.deepEqual(
          stockAudits.map(item => item.operation),
          ['adjust', 'reserve', 'release'],
        );
        assert.equal(stockAudits.filter(item => item.operation === 'release').length, 1);
        const attempt = await app
          .scope('commerce-payment')
          .model.paymentAttempt.getById(created.paymentAttemptId);
        assert.equal(attempt?.state, 'cancelled');
        const audits = await app.scope('commerce-trade').model.orderAudit.select({
          where: { orderId: created.orderId },
          orders: [['id', 'asc']],
        });
        assert.deepEqual(
          audits.map(item => item.operation),
          ['created', 'expired'],
        );
      } finally {
        await cleanup(fixture);
        await app.bean.passport.signout();
      }
    });
  });

  it('expires only the current instance due order when the schedule executes', async () => {
    const suffix = randomUUID().slice(0, 12);
    const defaultFixture: IFixture = {};
    const shareFixture: IFixture = {};
    const shareOptions = { instanceName: 'shareTest' as const };
    const defaultBefore = await app.bean.executor.mockCtx(readOrderNoSequences);
    const shareBefore = await app.bean.executor.mockCtx(readOrderNoSequences, shareOptions);
    try {
      const defaultAfter = await app.bean.executor.mockCtx(async () => {
        await createExpiredCheckoutFixture(defaultFixture, `default-${suffix}`);
        await assertNextOrderNo(defaultFixture, defaultBefore);
        return await readOrderNoSequences();
      });
      await app.bean.executor.mockCtx(async () => {
        assert.deepEqual(await readOrderNoSequences(), shareBefore);
        await createExpiredCheckoutFixture(shareFixture, `share-${suffix}`);
        await assertNextOrderNo(shareFixture, shareBefore);
      }, shareOptions);

      await app.bean.executor.mockCtx(async () => {
        assert.deepEqual(await readOrderNoSequences(), defaultAfter);
        await app.bean._getBean(BeanScheduleOrderExpiry).execute();
        const order = await app
          .scope('commerce-trade')
          .model.order.getById(defaultFixture!.orderId!);
        const reservation = await app
          .scope('commerce-trade')
          .model.stockReservation.getById(defaultFixture!.reservationId!);
        const paymentAttempt = await app
          .scope('commerce-payment')
          .model.paymentAttempt.getById(defaultFixture!.paymentAttemptId!);
        assert.equal(order?.state, 'expired');
        assert.equal(reservation?.state, 'released');
        assert.equal(paymentAttempt?.state, 'cancelled');
        await app.bean._getBean(BeanScheduleOrderExpiry).execute();
        const audits = await app.scope('commerce-trade').model.orderAudit.select({
          where: { orderId: defaultFixture!.orderId! },
          orders: [['id', 'asc']],
        });
        assert.deepEqual(
          audits.map(audit => audit.operation),
          ['created', 'expired'],
        );
      });

      await app.bean.executor.mockCtx(async () => {
        const order = await app.scope('commerce-trade').model.order.getById(shareFixture!.orderId!);
        const reservation = await app
          .scope('commerce-trade')
          .model.stockReservation.getById(shareFixture!.reservationId!);
        const paymentAttempt = await app
          .scope('commerce-payment')
          .model.paymentAttempt.getById(shareFixture!.paymentAttemptId!);
        assert.equal(order?.state, 'awaiting_payment');
        assert.equal(reservation?.state, 'reserved');
        assert.equal(paymentAttempt?.state, 'created');

        await app.bean._getBean(BeanScheduleOrderExpiry).execute();
        assert.equal(
          (await app.scope('commerce-trade').model.order.getById(shareFixture!.orderId!))?.state,
          'expired',
        );
        assert.equal(
          (
            await app
              .scope('commerce-trade')
              .model.stockReservation.getById(shareFixture!.reservationId!)
          )?.state,
          'released',
        );
        assert.equal(
          (
            await app
              .scope('commerce-payment')
              .model.paymentAttempt.getById(shareFixture!.paymentAttemptId!)
          )?.state,
          'cancelled',
        );
        await app.bean._getBean(BeanScheduleOrderExpiry).execute();
        const audits = await app.scope('commerce-trade').model.orderAudit.select({
          where: { orderId: shareFixture!.orderId! },
          orders: [['id', 'asc']],
        });
        assert.deepEqual(
          audits.map(audit => audit.operation),
          ['created', 'expired'],
        );
      }, shareOptions);
    } finally {
      try {
        await app.bean.executor.mockCtx(async () => {
          await cleanup(shareFixture);
          await restoreOrderNoSequences(shareBefore);
        }, shareOptions);
      } finally {
        await app.bean.executor.mockCtx(async () => {
          await cleanup(defaultFixture);
          await restoreOrderNoSequences(defaultBefore);
        });
      }
    }
  });
});
