import { RouterLink } from '@cabloy/vue-router';
import { z } from 'zod';
import { BeanControllerPageBase, Use } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { $QueriesEnsureLoaded } from 'zova-module-a-model';
import { ZButton } from 'zova-module-basic-button';
import { ModelAddressMine } from 'zova-module-commerce-member';
import { ModelCoupon } from 'zova-module-commerce-promotion';
import { ZPage } from 'zova-module-home-base';

import { ModelCart } from '../../model/cart.ts';

export const ControllerPageCheckoutSchemaParams = z.object({});
export const ControllerPageCheckoutSchemaQuery = z.object({});

@Controller()
export class ControllerPageCheckout extends BeanControllerPageBase {
  @Use()
  $$modelCart: ModelCart;

  @Use()
  $$modelAddressMine: ModelAddressMine;

  @Use()
  $$modelCoupon: ModelCoupon;

  addressId?: string;
  couponGrantId?: string;
  providerCandidateKey?: string;
  submitting = false;

  protected async __init__() {
    await $QueriesEnsureLoaded(
      () => this.queryAddresses,
      () => this.queryCoupons,
      () => this.queryPaymentMethods,
    );
  }

  get queryAddresses() {
    return this.$$modelAddressMine.mine({ pageNo: 1, pageSize: 100 });
  }

  get queryCoupons() {
    return this.$$modelCoupon.mine();
  }

  get queryPaymentMethods() {
    return this.$$modelCart.paymentMethods();
  }

  private _getAddressPagePath(): string {
    return this.$router.getPagePath('/commerce/member/address');
  }

  async checkout() {
    if (!this.addressId || this.submitting) return;
    this.submitting = true;
    try {
      const result = await this.$$modelCart.checkout().mutateAsync({
        addressId: this.addressId,
        couponGrantId: this.couponGrantId,
        correlationId: `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`,
        providerCandidateKey: this.providerCandidateKey,
      });
      await this.$router.push(
        this.$router.getPagePath('/commerce/trade/payment/:paymentSessionId/:orderId', {
          params: {
            paymentSessionId: String(result.paymentSessionId),
            orderId: String(result.orderId),
          },
        }),
      );
    } finally {
      this.submitting = false;
    }
  }

  protected render() {
    const addresses = this.queryAddresses?.data?.list ?? [];
    const coupons = this.queryCoupons?.data ?? [];
    const paymentMethods = this.queryPaymentMethods?.data;
    if (
      this.$ssr.isRuntimeSsrHydrated &&
      !this.providerCandidateKey &&
      paymentMethods?.defaultKey
    ) {
      this.providerCandidateKey = paymentMethods.defaultKey;
    }
    return (
      <ZPage>
        <section class="mx-auto max-w-3xl p-6">
          <div class="flex items-center justify-between gap-4">
            <h1 class="text-3xl font-semibold">{this.scope.locale.Checkout()}</h1>
            <RouterLink class="btn btn-outline btn-sm" to={this._getAddressPagePath()}>
              {this.scope.locale.Addresses()}
            </RouterLink>
          </div>
          <div class="mt-6 space-y-6">
            <fieldset class="space-y-2">
              <legend class="font-semibold">{this.scope.locale.DeliveryAddress()}</legend>
              {addresses.map(address => (
                <label class="flex cursor-pointer gap-3 rounded border border-base-300 p-3">
                  <input
                    type="radio"
                    name="address"
                    value={String(address.id)}
                    v-model={this.addressId}
                  />
                  <span>
                    {address.recipientName} · {address.addressLine1}, {address.city}
                  </span>
                </label>
              ))}
              {addresses.length === 0 && (
                <p class="text-base-content/70">{this.scope.locale.AddAddressBeforeCheckout()}</p>
              )}
            </fieldset>
            <fieldset class="space-y-2">
              <legend class="font-semibold">{this.scope.locale.PaymentMethod()}</legend>
              {paymentMethods?.items.map(method => (
                <label class="flex cursor-pointer gap-3 rounded border border-base-300 p-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value={method.key}
                    v-model={this.providerCandidateKey}
                  />
                  <span>{method.label}</span>
                </label>
              ))}
            </fieldset>
            <fieldset class="space-y-2">
              <legend class="font-semibold">{this.scope.locale.Coupon()}</legend>
              <label class="flex cursor-pointer gap-3 rounded border border-base-300 p-3">
                <input type="radio" name="coupon" value="" v-model={this.couponGrantId} />
                <span>{this.scope.locale.NoCoupon()}</span>
              </label>
              {coupons.map(coupon => (
                <label class="flex cursor-pointer gap-3 rounded border border-base-300 p-3">
                  <input
                    type="radio"
                    name="coupon"
                    value={String(coupon.id)}
                    v-model={this.couponGrantId}
                  />
                  <span>
                    {coupon.templateName} · ${(coupon.discountCents / 100).toFixed(2)}
                  </span>
                </label>
              ))}
            </fieldset>
            <ZButton
              class="btn btn-primary"
              disabled={!this.addressId || !this.providerCandidateKey || this.submitting}
              onPerform={() => this.checkout()}
            >
              {this.scope.locale.CreateOrder()}
            </ZButton>
          </div>
        </section>
      </ZPage>
    );
  }
}
