import type { SchemaObject } from 'openapi3-ts/oas31';

import { nextTick, reactive } from 'vue';
import { z } from 'zod';
import { BeanControllerPageBase, Use } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { ZForm } from 'zova-module-a-form';
import { $QueryEnsureLoaded } from 'zova-module-a-model';
import { ZButton } from 'zova-module-basic-button';
import { ZPage } from 'zova-module-home-base';

import { getOrderStateText } from '../../lib/orderState.ts';
import { ModelOrderMine } from '../../model/orderMine.ts';

export const ControllerPageOrderSchemaParams = z.object({
  id: z.string(),
});
export const ControllerPageOrderSchemaQuery = z.object({});

@Controller()
export class ControllerPageOrder extends BeanControllerPageBase {
  @Use()
  $$modelOrderMine: ModelOrderMine;

  private _refundSchema?: SchemaObject;
  private _closeRefundDialog?: () => void;

  protected async __init__() {
    if (process.env.CLIENT) {
      this.$watch(
        () => this.orderId,
        () => this._closeRefundDialog?.(),
      );
    }
    await $QueryEnsureLoaded(() => this.queryOrder);
  }

  protected __dispose__() {
    this._closeRefundDialog?.();
  }

  get orderId() {
    return this.$params.id;
  }

  get queryOrder() {
    return this.$$modelOrderMine.viewMine(this.orderId);
  }

  private get _apiSchemasRefund() {
    return this.scope.apiSchema.commerceTradeOrder.requestRefund();
  }

  private async _openRefundDialog(trigger: HTMLButtonElement) {
    if (this._closeRefundDialog) return;
    const orderId = this.orderId;
    const mutation = this.$$modelOrderMine.requestRefund(orderId);
    if (mutation.isPending) return;

    let dismiss: (() => void) | undefined;
    let editor: HTMLElement | undefined;
    let focusObserver: MutationObserver | undefined;
    const close = () => {
      if (this._closeRefundDialog !== close) return;
      const restoreFocus = this.orderId === orderId;
      this._closeRefundDialog = undefined;
      focusObserver?.disconnect();
      dismiss?.();
      if (restoreFocus) {
        void nextTick(() => {
          if (!this._closeRefundDialog && this.orderId === orderId && trigger.isConnected) {
            trigger.focus();
          }
        });
      }
    };
    const isCurrent = () => this._closeRefundDialog === close && this.orderId === orderId;
    this._closeRefundDialog = close;
    try {
      await $QueryEnsureLoaded(() => this._apiSchemasRefund.sdk);
      if (!isCurrent()) return;
      this._refundSchema ??= this.$computed(() => {
        const schema = this._apiSchemasRefund.requestBody;
        if (!schema) return;
        const { idempotencyKey: _, ...properties } = schema.properties ?? {};
        return {
          ...schema,
          properties,
          required: schema.required?.filter(name => name !== 'idempotencyKey'),
        };
      });

      const draft = { reason: '' };
      const state = reactive({ confirming: false });
      let lastRequest: { reason: string; idempotencyKey: string } | undefined;
      const focusReason = () => {
        if (!isCurrent() || state.confirming) return;
        const textarea = editor?.querySelector('textarea');
        if (!textarea?.isConnected) return;
        focusObserver?.disconnect();
        textarea.focus();
      };
      const setEditor = (element: unknown) => {
        if (!(element instanceof HTMLElement) || editor === element) return;
        editor = element;
        // The schema-selected renderer can mount after the dialog body.
        focusObserver = new MutationObserver(focusReason);
        focusObserver.observe(editor, { childList: true, subtree: true });
        void nextTick(focusReason);
      };
      const dialog = this.$appModal.dialog(
        {
          title: this.scope.locale.RequestRefund(),
          onClose: close,
          slotDefault: () => (
            <div inert={state.confirming} ref={setEditor}>
              <ZForm<{ reason: string }>
                data={draft}
                schema={this._refundSchema}
                formTag="div"
                onSubmitData={async ({ value }) => {
                  const reason = value.reason.trim();
                  if (
                    !isCurrent() ||
                    !this._refundSchema ||
                    !reason ||
                    state.confirming ||
                    mutation.isPending
                  ) {
                    return;
                  }
                  state.confirming = true;
                  let confirmed: boolean;
                  try {
                    confirmed = await this.$appModal.confirm({
                      title: this.scope.locale.SubmitRefundRequest(),
                      text: this.scope.locale.RefundRequestConfirm(),
                    });
                  } finally {
                    state.confirming = false;
                  }
                  if (!isCurrent()) return;
                  if (!confirmed) {
                    await nextTick(focusReason);
                    return;
                  }
                  if (mutation.isPending) return;
                  const idempotencyKey =
                    lastRequest?.reason === reason
                      ? lastRequest.idempotencyKey
                      : crypto.randomUUID();
                  lastRequest = { reason, idempotencyKey };
                  await mutation.mutateAsync(lastRequest);
                  this.$logger.debug('commerce.refund.request completed');
                  if (isCurrent()) close();
                }}
                onShowError={async ({ error }) => {
                  if (!isCurrent()) return;
                  await this.$performCommand('basic-commands:alert', {
                    type: 'error',
                    text: error.message,
                  });
                }}
                slotHeader={() => (
                  <p class="mb-3 text-sm text-base-content/70">
                    {this.scope.locale.RefundRequestHelp()}
                  </p>
                )}
                slotFooter={form => {
                  const busy =
                    form.formState.isSubmitting || state.confirming || mutation.isPending;
                  return (
                    <div class="mt-4 flex justify-end gap-2">
                      <ZButton class="btn btn-ghost" disabled={busy} onClick={close}>
                        {this.scope.locale.Cancel()}
                      </ZButton>
                      <ZButton
                        class="btn btn-warning"
                        disabled={
                          busy || !this._refundSchema || !form.formState.values.reason.trim()
                        }
                        onPerform={async () => {
                          await form.submit();
                        }}
                      >
                        {this.scope.locale.SubmitRefundRequest()}
                      </ZButton>
                    </div>
                  );
                }}
              />
            </div>
          ),
        },
        { closeOnBackdrop: false, closeOnEscape: false, showCloseButton: false, maxWidth: 480 },
      );
      dismiss = () => dialog.close();
    } catch (error) {
      if (isCurrent()) throw error;
    } finally {
      if (!dismiss) close();
    }
  }

  protected render() {
    const query = this.queryOrder;
    const order = query?.data;
    return (
      <ZPage>
        <section class="mx-auto max-w-4xl p-6">
          {!order && !query?.error && (
            <p class="text-base-content/70">{this.scope.locale.LoadingOrder()}</p>
          )}
          {order && (
            <>
              <header class="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 class="text-3xl font-semibold">
                    {this.scope.locale.OrderTitle({ orderNo: order.orderNo })}
                  </h1>
                  <p class="mt-2 text-base-content/70">
                    {getOrderStateText(this.scope.locale, order.state)} · $
                    {(order.payableTotalCents / 100).toFixed(2)}
                  </p>
                </div>
                {(order.state === 'paid' || order.state === 'shipped') && (
                  <ZButton
                    class="btn btn-outline btn-warning ml-auto"
                    onClick={event =>
                      this._openRefundDialog(event.currentTarget as HTMLButtonElement)
                    }
                  >
                    {this.scope.locale.RequestRefund()}
                  </ZButton>
                )}
              </header>
              {order.refundRejection?.status === 'rejected' && (
                <section class="alert alert-warning mt-6 block">
                  <h2 class="font-semibold">{this.scope.locale.OrderStateRefundRejected()}</h2>
                  {order.refundRejection.reason && (
                    <p class="mt-1 whitespace-pre-wrap wrap-anywhere">
                      {this.scope.locale.RefundRejectionReason({
                        reason: order.refundRejection.reason,
                      })}
                    </p>
                  )}
                </section>
              )}
              <div class="mt-6 grid gap-6 md:grid-cols-2">
                <article class="card border border-base-300 bg-base-100 shadow-sm">
                  <div class="card-body">
                    <h2 class="card-title">{this.scope.locale.DeliveryAddress()}</h2>
                    <p>{order.addressSnapshot.recipientName}</p>
                    <p>{order.addressSnapshot.addressLine1}</p>
                    <p>
                      {order.addressSnapshot.city}, {order.addressSnapshot.region}{' '}
                      {order.addressSnapshot.postalCode}
                    </p>
                  </div>
                </article>
                <article class="card border border-base-300 bg-base-100 shadow-sm">
                  <div class="card-body">
                    <h2 class="card-title">{this.scope.locale.Payment()}</h2>
                    <p>{order.currency}</p>
                    <p>
                      {this.scope.locale.EligibleSubtotalAmount({
                        amount: `$${(order.eligibleSubtotalCents / 100).toFixed(2)}`,
                      })}
                    </p>
                    <p>
                      {this.scope.locale.DiscountAmount({
                        amount: `$${(order.discountCents / 100).toFixed(2)}`,
                      })}
                    </p>
                    <p class="font-semibold">
                      {this.scope.locale.PayableTotalAmount({
                        amount: `$${(order.payableTotalCents / 100).toFixed(2)}`,
                      })}
                    </p>
                  </div>
                </article>
                {order.shipment && (
                  <article class="card border border-base-300 bg-base-100 shadow-sm">
                    <div class="card-body">
                      <h2 class="card-title">{this.scope.locale.Shipment()}</h2>
                      <p>{order.shipment.carrier}</p>
                      <p>{order.shipment.trackingNumber}</p>
                      <p class="text-sm text-base-content/70">
                        {new Date(order.shipment.shippedAt).toLocaleString()}
                      </p>
                    </div>
                  </article>
                )}
              </div>
              <div class="mt-6 space-y-3">
                {order.lines.map(line => (
                  <article class="card border border-base-300 bg-base-100 shadow-sm">
                    <div class="card-body">
                      <h2 class="card-title">{line.titleSnapshot}</h2>
                      <p class="text-sm text-base-content/70">{line.skuCodeSnapshot}</p>
                      <p>
                        {this.scope.locale.OrderLineSummary({
                          quantity: line.quantity,
                          unitPrice: `$${(line.unitPriceCents / 100).toFixed(2)}`,
                          lineTotal: `$${(line.lineTotalCents / 100).toFixed(2)}`,
                        })}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
          {query?.error && (
            <div role="alert" class="alert alert-error mt-6">
              <span>{query.error.message}</span>
            </div>
          )}
        </section>
      </ZPage>
    );
  }
}
