import type { TableIdentity } from 'table-identity';

import { catchError } from '@cabloy/utils';
import assert from 'node:assert';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { acquireTestLock, app } from 'vona-mock';

interface IFixture {
  categoryId?: TableIdentity;
  productId?: TableIdentity;
  skuId?: TableIdentity;
  replacementSkuId?: TableIdentity;
  addressId?: TableIdentity;
  cartId?: TableIdentity;
  orderId?: TableIdentity;
  paymentAttemptId?: TableIdentity;
  paymentSessionId?: TableIdentity;
  couponTemplateId?: TableIdentity;
  couponGrantId?: TableIdentity;
  userId?: TableIdentity;
}

async function cleanup(fixture: IFixture) {
  const promotion = app.scope('commerce-promotion');
  const payment = app.scope('commerce-payment');
  const trade = app.scope('commerce-trade');
  const catalog = app.scope('commerce-catalog');
  const member = app.scope('commerce-member');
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
  if (fixture.paymentSessionId !== undefined) {
    await app.scope('a-pay').model.paymentSession.delete({ id: fixture.paymentSessionId });
  }
  for (const skuId of [fixture.skuId, fixture.replacementSkuId]) {
    if (skuId !== undefined) await trade.model.stockAudit.delete({ skuId });
  }
  if (fixture.orderId !== undefined) {
    await trade.model.orderAudit.delete({ orderId: fixture.orderId });
    const lines = await trade.model.orderLine.select({ where: { orderId: fixture.orderId } });
    for (const line of lines) {
      await trade.model.stockReservation.delete({ orderLineId: line.id });
    }
    await trade.model.orderLine.delete({ orderId: fixture.orderId });
    await trade.model.order.delete({ id: fixture.orderId });
  }
  if (fixture.cartId !== undefined) {
    await trade.model.cartItem.delete({ cartId: fixture.cartId });
    await trade.model.cart.delete({ id: fixture.cartId });
  }
  if (fixture.couponGrantId !== undefined) {
    await promotion.model.couponAudit.delete({ couponGrantId: fixture.couponGrantId });
    await promotion.model.couponGrant.delete({ id: fixture.couponGrantId });
  }
  if (fixture.couponTemplateId !== undefined) {
    await promotion.model.couponTemplate.delete({ id: fixture.couponTemplateId });
  }
  for (const skuId of [fixture.skuId, fixture.replacementSkuId]) {
    if (skuId === undefined) continue;
    await trade.model.stockReservation.delete({ skuId });
    await trade.model.stockBalance.delete({ skuId });
    await catalog.model.sku.delete({ id: skuId });
  }
  if (fixture.productId !== undefined)
    await catalog.model.product.delete({ id: fixture.productId });
  if (fixture.categoryId !== undefined)
    await catalog.model.category.delete({ id: fixture.categoryId });
  if (fixture.addressId !== undefined) await member.model.address.delete({ id: fixture.addressId });
  if (fixture.userId !== undefined) {
    await app.scope('home-user').model.roleUser.delete({ userId: fixture.userId });
    await app.bean.user.removeById(fixture.userId);
  }
}

describe('orderSnapshot.test.ts', { concurrency: false }, () => {
  let releaseTestLock: (() => void) | undefined;

  before(async () => {
    releaseTestLock = await acquireTestLock('a-commerce');
  });

  after(() => {
    releaseTestLock?.();
  });

  it('persists catalog and address facts independently from later source changes', async () => {
    await app.bean.executor.mockCtx(async () => {
      const fixture: IFixture = {};
      const suffix = randomUUID().slice(0, 12);
      try {
        await app.bean.passport.signinMock();
        fixture.categoryId = await app.bean.executor.performAction(
          'post',
          '/commerce/catalog/category',
          {
            body: { name: `snapshot category ${suffix}`, published: true },
          },
        );
        fixture.productId = await app.bean.executor.performAction(
          'post',
          '/commerce/catalog/product',
          {
            body: {
              categoryId: fixture.categoryId,
              title: `snapshot product ${suffix}`,
              published: true,
            },
          },
        );
        fixture.skuId = (
          await app.scope('commerce-catalog').model.sku.insert({
            productId: fixture.productId,
            code: `snapshot-sku-${suffix}`,
            priceCents: 1299,
            attributes: [{ name: 'Color', value: 'Black' }],
            lifecycle: 'active',
          })
        ).id as number;
        await app.scope('commerce-trade').service.stockBalance.adjustStock({
          skuId: fixture.skuId,
          delta: 2,
          reason: 'snapshot fixture',
          correlationId: `snapshot-stock-${suffix}`,
        });
        await app.bean.passport.signout();

        const customerName = `snapshot-customer-${suffix}`;
        const customer = await app.bean.user.register({ name: customerName }, true);
        fixture.userId = customer.id as number;
        await app.bean.passport.signinMock(customerName as any);
        const customerId = app.bean.passport.currentUser!.id;
        assert.equal(String(customerId), String(fixture.userId));

        fixture.couponTemplateId = (
          await app.scope('commerce-promotion').model.couponTemplate.insert({
            name: `snapshot coupon ${suffix}`,
            state: 'active',
            currency: 'USD',
            discountCents: 500,
            minSpendCents: 1_000,
            validFrom: new Date(Date.now() - 1_000),
            validUntil: new Date(Date.now() + 60_000),
            issuedCount: 0,
            redeemedCount: 0,
          })
        ).id as number;
        fixture.couponGrantId = (
          await app.scope('commerce-promotion').service.coupon.issue({
            templateId: fixture.couponTemplateId,
            userId: customerId,
            correlationId: `snapshot-coupon-${suffix}`,
            reason: 'snapshot fixture',
          })
        ).id as number;
        fixture.addressId = await app.bean.executor.performAction(
          'post',
          '/commerce/member/address/createMine',
          {
            body: {
              recipientName: 'Snapshot Recipient',
              phone: '15555550123',
              countryCode: 'US',
              region: 'California',
              city: 'San Francisco',
              postalCode: '94105',
              addressLine1: '1 Market Street',
            },
          },
        );

        const productId = fixture.productId;
        const addressId = fixture.addressId;
        const skuId = fixture.skuId;
        assert.ok(productId !== undefined);
        assert.ok(addressId !== undefined);
        assert.ok(skuId !== undefined);
        const trade = app.scope('commerce-trade');
        const command = {
          addressId,
          couponGrantId: fixture.couponGrantId,
          correlationId: `snapshot-order-${suffix}`,
          lines: [{ skuId, quantity: 2 }],
        };
        await app.bean.database.current.transaction.begin(async () => {
          await assert.rejects(
            () => trade.service.order.createSnapshot(command),
            /Order creation must own its transaction/,
          );
        });
        const created = await trade.service.order.createSnapshot(command);
        fixture.orderId = created.order.id;
        const replay = await trade.service.order.createSnapshot(command);
        assert.equal(replay.order.id, created.order.id);
        assert.match(created.order.orderNo, /^\d{14}$/);
        assert.equal(replay.order.orderNo, created.order.orderNo);
        assert.equal(replay.lines[0].id, created.lines[0].id);
        const [_, conflict] = await catchError(() =>
          app.scope('commerce-trade').service.order.createSnapshot({
            addressId,
            correlationId: `snapshot-order-${suffix}`,
            lines: [{ skuId, quantity: 1 }],
          }),
        );
        assert.equal(conflict?.code, 409);
        assert.equal(created.order.discountCents, 500);
        assert.equal(created.order.payableTotalCents, 2098);
        assert.equal(created.order.couponSnapshot?.couponGrantId, fixture.couponGrantId);
        assert.equal(created.order.couponSnapshot?.couponCode, `snapshot-coupon-${suffix}`);
        assert.equal(created.lines[0].titleSnapshot, `snapshot product ${suffix}`);
        assert.deepEqual(created.lines[0].skuAttributesSnapshot, [
          { name: 'Color', value: 'Black' },
        ]);

        await app.scope('commerce-catalog').model.product.updateById(productId, {
          title: 'Changed product title',
          published: false,
        });
        await app.scope('commerce-catalog').model.sku.updateById(fixture.skuId, {
          code: 'changed-sku-code',
          priceCents: 9999,
          attributes: [{ name: 'Color', value: 'Blue' }],
          lifecycle: 'inactive',
        });
        await app.scope('commerce-member').model.address.updateById(addressId, {
          city: 'Oakland',
          addressLine1: 'Changed address',
        });

        const snapshot = await app
          .scope('commerce-trade')
          .service.order.viewSnapshot(created.order.id);
        assert.equal(snapshot?.order.addressSnapshot.city, 'San Francisco');
        assert.equal(snapshot?.order.addressSnapshot.addressLine1, '1 Market Street');
        assert.equal(snapshot?.order.discountCents, 500);
        assert.equal(snapshot?.order.payableTotalCents, 2098);
        assert.equal(snapshot?.order.couponSnapshot?.templateName, `snapshot coupon ${suffix}`);
        assert.equal(snapshot?.lines.length, 1);
        assert.equal(snapshot?.lines[0].skuCodeSnapshot, `snapshot-sku-${suffix}`);
        assert.equal(snapshot?.lines[0].titleSnapshot, `snapshot product ${suffix}`);
        assert.deepEqual(snapshot?.lines[0].skuAttributesSnapshot, [
          { name: 'Color', value: 'Black' },
        ]);
        assert.equal(snapshot?.lines[0].unitPriceCents, 1299);
        assert.equal(snapshot?.lines[0].eligibleSubtotalCents, 2598);
        assert.equal(snapshot?.lines[0].lineTotalCents, 2598);
        const reservation = await app.scope('commerce-trade').model.stockReservation.get({
          orderLineId: created.lines[0].id,
        });
        assert.equal(reservation?.state, 'reserved');
      } finally {
        await cleanup(fixture);
        await app.bean.passport.signout();
      }
    });
  });

  it('allocates the first daily order numbers to concurrent snapshots without duplicates', async () => {
    // No other Commerce scenario creates orders in this managed test instance.
    const options = { instanceName: 'isolateTest' as const };
    const fixture: IFixture = {};
    const suffix = randomUUID().slice(0, 12);
    const customerName = `first-order-number-${suffix}`;
    const correlationIds = [`${customerName}-a`, `${customerName}-b`];
    let ownsSequenceRows = false;
    try {
      await app.bean.executor.mockCtx(async () => {
        const trade = app.scope('commerce-trade');
        const catalog = app.scope('commerce-catalog');
        assert.deepEqual(await trade.model.orderNoSequence.select(), []);
        ownsSequenceRows = true;
        const customer = await app.bean.user.register({ name: customerName }, true);
        fixture.userId = customer.id;
        fixture.categoryId = (
          await catalog.model.category.insert({
            name: customerName,
            published: true,
          })
        ).id;
        fixture.productId = (
          await catalog.model.product.insert({
            categoryId: fixture.categoryId,
            title: customerName,
            published: true,
          })
        ).id;
        fixture.skuId = (
          await catalog.model.sku.insert({
            productId: fixture.productId,
            code: customerName,
            priceCents: 1299,
            attributes: [],
            lifecycle: 'active',
          })
        ).id;
        await trade.service.stockBalance.adjustStock({
          skuId: fixture.skuId,
          delta: 2,
          reason: 'first order number fixture',
          correlationId: `${customerName}-stock`,
        });
        fixture.addressId = (
          await app.scope('commerce-member').model.address.insert({
            userId: fixture.userId,
            recipientName: 'First Order Customer',
            phone: '15555550123',
            countryCode: 'US',
            region: 'California',
            city: 'San Francisco',
            postalCode: '94105',
            addressLine1: '1 Market Street',
          })
        ).id;
      }, options);

      const results = await Promise.allSettled(
        correlationIds.map(correlationId =>
          app.bean.executor.mockCtx(async () => {
            await app.bean.passport.signinMock(customerName as any);
            try {
              return await app.scope('commerce-trade').service.order.createSnapshot({
                addressId: fixture.addressId!,
                correlationId,
                lines: [{ skuId: fixture.skuId!, quantity: 1 }],
              });
            } finally {
              await app.bean.passport.signout();
            }
          }, options),
        ),
      );
      for (const result of results) {
        if (result.status === 'rejected') throw result.reason;
      }

      await app.bean.executor.mockCtx(async () => {
        const trade = app.scope('commerce-trade');
        const numbersByDate = new Map<string, string[]>();
        for (const correlationId of correlationIds) {
          const orders = await trade.model.order.select({ where: { correlationId } });
          assert.equal(orders.length, 1);
          const orderNo = orders[0].orderNo;
          assert.match(orderNo, /^\d{14}$/);
          const dateKey = orderNo.slice(0, 8);
          const numbers = numbersByDate.get(dateKey) ?? [];
          numbers.push(orderNo.slice(8));
          numbersByDate.set(dateKey, numbers);
        }
        const sequences = await trade.model.orderNoSequence.select();
        assert.equal(sequences.length, numbersByDate.size);
        // The contenders may straddle UTC midnight; each date starts at one.
        for (const [dateKey, numbers] of numbersByDate) {
          assert.deepEqual(numbers.sort(), ['000001', '000002'].slice(0, numbers.length));
          assert.deepEqual(
            sequences.filter(row => row.dateKey === dateKey).map(row => row.nextSequence),
            [numbers.length],
          );
        }
        const balance = await trade.model.stockBalance.get({ skuId: fixture.skuId! });
        assert.deepEqual([balance?.reserved, balance?.available], [2, 0]);
      }, options);
    } finally {
      await app.bean.executor.mockCtx(async () => {
        const trade = app.scope('commerce-trade');
        if (fixture.skuId !== undefined)
          await trade.model.stockAudit.delete({ skuId: fixture.skuId });
        for (const correlationId of correlationIds) {
          const orders = await trade.model.order.select({ where: { correlationId } });
          for (const { id } of orders) await cleanup({ orderId: id });
        }
        if (ownsSequenceRows) {
          // This isolated Commerce counter table was empty before the contenders ran.
          for (const { id } of await trade.model.orderNoSequence.select()) {
            await trade.model.orderNoSequence.deleteById(id);
          }
        }
        await cleanup(fixture);
      }, options);
    }
  });

  it('keeps the order snapshot and refunds to the original balance after a matrix SKU is removed', async () => {
    await app.bean.executor.mockCtx(async () => {
      const fixture: IFixture = {};
      const suffix = randomUUID().slice(0, 12);
      const original = {
        addressCity: 'San Francisco',
        addressLine1: '1 Market Street',
        couponName: `refund snapshot coupon ${suffix}`,
        productTitle: `refund snapshot product ${suffix}`,
        skuCode: `refund-snapshot-sku-${suffix}`,
        attributes: [{ name: 'Color', value: 'Black' }],
      };
      const catalog = app.scope('commerce-catalog');
      const trade = app.scope('commerce-trade');
      const colorKey = JSON.stringify([['color', 'black']]);
      try {
        await app.bean.passport.signinMock();
        fixture.categoryId = await app.bean.executor.performAction(
          'post',
          '/commerce/catalog/category',
          { body: { name: `refund snapshot category ${suffix}`, published: true } },
        );
        fixture.productId = await app.bean.executor.performAction(
          'post',
          '/commerce/catalog/product',
          {
            body: { categoryId: fixture.categoryId, title: original.productTitle, published: true },
          },
        );
        const initial = await catalog.service.product.view(fixture.productId!);
        assert.ok(initial);
        const dimensions = [
          { key: 'color', label: 'Color', values: [{ key: 'black', label: 'Black' }] },
        ];
        await catalog.service.product.update(fixture.productId!, {
          skuMatrixForm: {
            revision: initial.skuMatrix.revision,
            dimensions,
            items: [
              {
                key: colorKey,
                code: original.skuCode,
                priceCents: 1499,
                lifecycle: 'active',
                stock: { expectedOnHand: 0, targetOnHand: 2 },
              },
            ],
          },
        });
        const sku = await catalog.model.sku.get({
          productId: fixture.productId!,
          code: original.skuCode,
        });
        assert.ok(sku);
        fixture.skuId = sku.id;
        const originalBalance = await trade.model.stockBalance.get({ skuId: sku.id });
        assert.ok(originalBalance);
        await app.bean.passport.signout();

        const customerName = `refund-snapshot-customer-${suffix}`;
        const customer = await app.bean.user.register({ name: customerName }, true);
        fixture.userId = customer.id as number;
        await app.bean.passport.signinMock(customerName as any);
        const userId = app.bean.passport.currentUser!.id;
        fixture.couponTemplateId = (
          await app.scope('commerce-promotion').model.couponTemplate.insert({
            name: original.couponName,
            state: 'active',
            currency: 'USD',
            discountCents: 500,
            minSpendCents: 1_000,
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
            correlationId: `refund-snapshot-coupon-${suffix}`,
            reason: 'refund snapshot fixture',
          })
        ).id as number;
        fixture.addressId = await app.bean.executor.performAction(
          'post',
          '/commerce/member/address/createMine',
          {
            body: {
              recipientName: 'Refund Snapshot Recipient',
              phone: '15555550123',
              countryCode: 'US',
              region: 'California',
              city: original.addressCity,
              postalCode: '94105',
              addressLine1: original.addressLine1,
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
        const productId = fixture.productId;
        const addressId = fixture.addressId;
        assert.ok(productId !== undefined);
        assert.ok(addressId !== undefined);
        assert.equal((await trade.service.cart.current()).items[0].priceCents, 1499);
        await app.bean.passport.signout();
        await app.bean.passport.signinMock();
        const configured = await catalog.service.product.view(productId);
        assert.ok(configured);
        await catalog.service.product.update(productId, {
          skuMatrixForm: {
            revision: configured.skuMatrix.revision,
            dimensions,
            items: [
              {
                key: colorKey,
                id: sku.id,
                code: original.skuCode,
                priceCents: 1299,
                lifecycle: 'active',
              },
            ],
          },
        });
        await app.bean.passport.signout();
        await app.bean.passport.signinMock(customerName as any);

        const checkout = await trade.service.order.checkout({
          addressId,
          couponGrantId: fixture.couponGrantId,
          correlationId: `refund-snapshot-checkout-${suffix}`,
        });
        fixture.orderId = checkout.orderId;
        fixture.paymentAttemptId = checkout.paymentAttemptId;
        fixture.paymentSessionId = checkout.paymentSessionId;
        assert.equal(checkout.payableTotalCents, 799);
        const reservation = await trade.model.stockReservation.get({ skuId: sku.id });
        assert.ok(reservation);
        assert.equal(reservation.state, 'reserved');
        assert.equal(reservation.stockBalanceId, originalBalance.id);
        await trade.service.order.applyPaymentOutcome(checkout.paymentAttemptId, {
          outcome: 'succeeded',
          idempotencyKey: `refund-snapshot-payment-${suffix}`,
        });
        assert.equal(
          (await trade.model.stockReservation.getById(reservation.id))?.state,
          'consumed',
        );

        // A resting cart line for the former SKU must be cleared without touching the order line.
        await trade.service.cart.addItem({ skuId: sku.id, quantity: 1 });
        const restingItem = await trade.model.cartItem.get({ cartId: cart.id, skuId: sku.id });
        assert.ok(restingItem);
        await app.bean.passport.signout();
        await app.bean.passport.signinMock();
        const beforeRemoval = await catalog.service.product.view(productId);
        assert.ok(beforeRemoval);
        const replacementCode = `${original.skuCode}-replacement`;
        await catalog.service.product.update(productId, {
          title: 'Changed refund product title',
          skuMatrixForm: {
            revision: beforeRemoval.skuMatrix.revision,
            dimensions: [
              { key: 'color', label: 'Color', values: [{ key: 'blue', label: 'Blue' }] },
            ],
            items: [
              {
                key: JSON.stringify([['color', 'blue']]),
                code: replacementCode,
                priceCents: 9999,
                lifecycle: 'active',
              },
            ],
            removedSkuIds: [sku.id],
          },
        });
        const replacement = await catalog.model.sku.get({ productId, code: replacementCode });
        assert.ok(replacement);
        fixture.replacementSkuId = replacement.id;
        assert.notEqual(replacement.id, sku.id);
        assert.equal(await catalog.model.sku.getById(sku.id, { disableDeleted: true }), undefined);
        assert.equal(await trade.model.cartItem.getById(restingItem.id), undefined);
        assert.equal((await trade.model.stockBalance.getById(originalBalance.id))?.onHand, 0);
        assert.equal(await catalog.service.product.viewPublic(productId), undefined);
        await app.bean.passport.signout();
        await app.bean.passport.signinMock(customerName as any);
        await app.scope('commerce-member').model.address.updateById(addressId, {
          city: 'Oakland',
          addressLine1: 'Changed refund address',
        });
        await app
          .scope('commerce-promotion')
          .model.couponTemplate.updateById(fixture.couponTemplateId, {
            name: 'Changed refund coupon',
            discountCents: 999,
          });

        await app.scope('commerce-trade').service.order.requestRefund(fixture.orderId, {
          reason: 'snapshot refund request',
          idempotencyKey: `refund-snapshot-request-${suffix}`,
        });
        await app.bean.passport.signout();
        await app.bean.passport.signinMock();
        await app.scope('commerce-trade').service.order.approveRefund(fixture.orderId, {
          reason: 'snapshot refund approval',
          idempotencyKey: `refund-snapshot-approval-${suffix}`,
        });
        await app.scope('commerce-trade').service.order.applyRefundOutcome(fixture.orderId, {
          outcome: 'succeeded',
          idempotencyKey: `refund-snapshot-outcome-${suffix}`,
        });
        await app.bean.passport.signout();
        await app.bean.passport.signinMock(customerName as any);

        const detail = await app.scope('commerce-trade').service.order.viewMine(fixture.orderId);
        assert.equal(detail?.state, 'refunded');
        assert.equal(detail?.shipment, undefined);
        assert.equal(detail?.addressSnapshot.city, original.addressCity);
        assert.equal(detail?.addressSnapshot.addressLine1, original.addressLine1);
        assert.equal(detail?.couponSnapshot?.templateName, original.couponName);
        assert.equal(detail?.couponSnapshot?.fixedDiscountCents, 500);
        assert.equal(detail?.discountCents, 500);
        assert.equal(detail?.payableTotalCents, 799);
        assert.equal(detail?.lines.length, 1);
        assert.deepEqual(
          detail?.lines[0] && {
            skuCodeSnapshot: detail.lines[0].skuCodeSnapshot,
            titleSnapshot: detail.lines[0].titleSnapshot,
            skuAttributesSnapshot: detail.lines[0].skuAttributesSnapshot,
            unitPriceCents: detail.lines[0].unitPriceCents,
            quantity: detail.lines[0].quantity,
            lineTotalCents: detail.lines[0].lineTotalCents,
          },
          {
            skuCodeSnapshot: original.skuCode,
            titleSnapshot: original.productTitle,
            skuAttributesSnapshot: original.attributes,
            unitPriceCents: 1299,
            quantity: 1,
            lineTotalCents: 1299,
          },
        );
        const restored = await trade.model.stockReservation.getById(reservation.id);
        assert.equal(restored?.state, 'restored');
        assert.equal(restored?.stockBalanceId, originalBalance.id);
        const balance = await trade.model.stockBalance.getById(originalBalance.id);
        assert.deepEqual([balance?.skuId, balance?.onHand, balance?.reserved], [sku.id, 1, 0]);
        const restoreAudit = await trade.model.stockAudit.get({
          stockReservationId: reservation.id,
          operation: 'restore',
        });
        assert.equal(restoreAudit?.stockBalanceId, originalBalance.id);
        assert.equal(restoreAudit?.delta, 1);
        assert.equal(await catalog.model.sku.getById(sku.id, { disableDeleted: true }), undefined);
        assert.equal(await trade.model.stockBalance.get({ skuId: replacement.id }), undefined);
        assert.equal(await catalog.service.product.viewPublic(productId), undefined);
        await assert.rejects(() => trade.service.cart.addItem({ skuId: sku.id, quantity: 1 }), {
          code: 404,
        });
        const liveAddress = await app.scope('commerce-member').model.address.getById(addressId);
        const liveCoupon = await app
          .scope('commerce-promotion')
          .model.couponTemplate.getById(fixture.couponTemplateId);
        assert.deepEqual(
          [liveAddress?.city, liveCoupon?.name],
          ['Oakland', 'Changed refund coupon'],
        );
      } finally {
        await cleanup(fixture);
        await app.bean.passport.signout();
      }
    });
  });
});
