import { RouterLink } from '@cabloy/vue-router';
import { z } from 'zod';
import { BeanControllerPageBase, Use } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { $QueryEnsureLoaded } from 'zova-module-a-model';
import { ZButton } from 'zova-module-basic-button';
import { ZPage } from 'zova-module-home-base';

import { getOrderStateText } from '../../lib/orderState.ts';
import { ModelOrderMine } from '../../model/orderMine.ts';

export const ControllerPageOrdersSchemaParams = z.object({});
export const ControllerPageOrdersSchemaQuery = z.object({});

@Controller()
export class ControllerPageOrders extends BeanControllerPageBase {
  @Use()
  $$modelOrderMine: ModelOrderMine;

  pageNo = 1;
  readonly pageSize = 10;

  protected async __init__() {
    await $QueryEnsureLoaded(() => this.queryOrders);
  }

  get queryOrders() {
    return this.$$modelOrderMine.mine({ pageNo: this.pageNo, pageSize: this.pageSize });
  }

  protected render() {
    const query = this.queryOrders;
    const orders = query?.data?.list ?? [];
    const pageCount = query?.data?.pageCount ?? 0;
    return (
      <ZPage>
        <section class="mx-auto max-w-4xl p-6">
          <h1 class="text-3xl font-semibold">{this.scope.locale.MyOrders()}</h1>
          <div class="mt-6 space-y-3">
            {orders.map(order => (
              <article class="card border border-base-300 bg-base-100 shadow-sm">
                <div class="card-body flex-row items-center justify-between">
                  <div>
                    <h2 class="font-semibold">{this.scope.locale.OrderTitle({ id: order.id })}</h2>
                    <p class="text-sm text-base-content/70">
                      {getOrderStateText(this.scope.locale, order.state)} · $
                      {(order.payableTotalCents / 100).toFixed(2)}
                    </p>
                  </div>
                  <RouterLink
                    class="btn btn-outline btn-sm"
                    to={this.$router.getPagePath('/commerce/trade/order/:id', {
                      params: { id: String(order.id) },
                    })}
                  >
                    {this.scope.locale.ViewOrder()}
                  </RouterLink>
                </div>
              </article>
            ))}
          </div>
          {pageCount > 1 && (
            <div class="mt-6 flex items-center justify-between">
              <ZButton
                class="btn btn-outline btn-sm"
                disabled={this.pageNo <= 1}
                onPerform={() => {
                  this.pageNo -= 1;
                }}
              >
                {this.scope.locale.PreviousPage()}
              </ZButton>
              <span class="text-sm text-base-content/70">
                {this.scope.locale.OrdersPageSummary({ pageNo: this.pageNo, pageCount })}
              </span>
              <ZButton
                class="btn btn-outline btn-sm"
                disabled={this.pageNo >= pageCount}
                onPerform={() => {
                  this.pageNo += 1;
                }}
              >
                {this.scope.locale.NextPage()}
              </ZButton>
            </div>
          )}
          {query?.error && (
            <div role="alert" class="alert alert-error mt-6">
              <span>{this.scope.locale.OrdersLoadFailed()}</span>
            </div>
          )}
        </section>
      </ZPage>
    );
  }
}
