import type { SchemaObject } from 'openapi3-ts/oas31';
import type { TableIdentity } from 'table-identity';
import type { IJsxRenderContextTableCell } from 'zova-module-a-table';
import type { ModelPayMockPayment } from 'zova-module-pay-mock';

import { nextTick, reactive } from 'vue';
import { BeanControllerBase, Use } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { ZForm } from 'zova-module-a-form';
import { $QueryEnsureLoaded } from 'zova-module-a-model';
import { ZButton } from 'zova-module-basic-button';

import type {
  ApiSchemaCommerceTradeDtoOrderSelectResItem,
  ApiSchemaCommerceTradeDtoRefundRecoveryView,
} from '../../api/openapi/schemas.ts';
import type { ITableCellOptionsActionRefund } from '../../bean/tableCell.actionRefund.tsx';
import type { ModelOrder } from '../../model/order.ts';

export interface ControllerTableCellActionRefundProps extends ITableCellOptionsActionRefund {}

type RefundDecision = 'approve' | 'reject';
type RefundDecisionDraft = { reason: string };

@Controller()
export class ControllerTableCellActionRefund extends BeanControllerBase {
  static $propsDefault = {};

  @Use({ injectionScope: 'host' })
  $$renderContext: IJsxRenderContextTableCell;

  @Use({ beanFullName: 'commerce-trade.model.order' })
  $$modelOrder: ModelOrder;

  @Use({ beanFullName: 'pay-mock.model.payMockPayment' })
  $$modelPayMockPayment: ModelPayMockPayment;

  executionConfirmed = false;
  recoveryOpen = false;
  recoveryLoaded = false;
  recoveryUnavailable = false;
  recoveryError?: unknown;
  mockCompletionError?: unknown;
  mockCompletionSucceeded = false;
  recoveryReason = '';
  retryRiskAcknowledged = false;
  reconcileIdempotencyKey?: string;
  retryIdempotencyKey?: string;

  private _reviewSchema?: SchemaObject;
  private _closeRefundDecision?: () => void;

  protected async __init__() {
    if (process.env.CLIENT) {
      this.$watch(
        () => this._reviewableOrderId,
        () => this._closeRefundDecision?.(),
      );
    }
  }

  protected __dispose__() {
    this._closeRefundDecision?.();
  }

  private get _orderId() {
    return this.$$renderContext.cellContext.row.id as TableIdentity;
  }

  private get _order() {
    return this.$$renderContext.cellContext.row
      .original as ApiSchemaCommerceTradeDtoOrderSelectResItem;
  }

  private get _reviewableOrderId() {
    return this._order.state === 'refund_requested' ? this._orderId : undefined;
  }

  private get _apiSchemasReview() {
    return this.scope.apiSchema.commerceTradeOrder.approveRefund();
  }

  private async _openRefundDecisionDialog() {
    const orderId = this._reviewableOrderId;
    if (orderId === undefined || this._closeRefundDecision) return;

    let dismissReview: (() => void) | undefined;
    const closeReview = () => {
      if (this._closeRefundDecision !== closeReview) return;
      this._closeRefundDecision = undefined;
      dismissReview?.();
    };
    const isCurrent = () =>
      this._closeRefundDecision === closeReview && this._reviewableOrderId === orderId;
    this._closeRefundDecision = closeReview;
    try {
      await $QueryEnsureLoaded(() => this._apiSchemasReview.sdk);
      if (!isCurrent()) return;
      this._reviewSchema ??= this.$computed(() => {
        const schema = this._apiSchemasReview.requestBody;
        if (!schema) return;
        const { idempotencyKey: _, ...properties } = schema.properties ?? {};
        return {
          ...schema,
          properties,
          required: schema.required?.filter(name => name !== 'idempotencyKey'),
        };
      });

      const draft: RefundDecisionDraft = { reason: '' };
      const state = reactive({ confirming: false });
      const lastRequests: Partial<
        Record<RefundDecision, { reason: string; idempotencyKey: string }>
      > = {};
      const approve = this.$$modelOrder.approveRefund(orderId);
      const reject = this.$$modelOrder.rejectRefund(orderId);
      const isPending = () => approve.isPending || reject.isPending;
      let editor: HTMLElement | undefined;
      const submit = async (decision: RefundDecision, reason: string) => {
        const approved = decision === 'approve';
        state.confirming = true;
        let confirmed: boolean;
        try {
          confirmed = await this.$appModal.confirm({
            title: approved ? this.scope.locale.ApproveRefund() : this.scope.locale.RejectRefund(),
            text: approved
              ? this.scope.locale.ApproveRefundConfirm()
              : this.scope.locale.RejectRefundConfirm(),
          });
        } finally {
          state.confirming = false;
        }
        if (!isCurrent()) return;
        if (!confirmed) {
          await nextTick();
          if (isCurrent() && !state.confirming) editor?.querySelector('textarea')?.focus();
          return;
        }
        if (isPending()) return;
        const previous = lastRequests[decision];
        const idempotencyKey =
          previous?.reason === reason ? previous.idempotencyKey : crypto.randomUUID();
        const payload = { reason, idempotencyKey };
        lastRequests[decision] = payload;
        await (approved ? approve : reject).mutateAsync(payload);
        this.$logger.debug(`commerce.refund.review ${decision} completed`);
        closeReview();
      };
      const review = this.$appModal.dialog(
        {
          title: this.scope.locale.RefundDecision(),
          onClose: closeReview,
          slotDefault: () => (
            <div
              inert={state.confirming}
              ref={(element: unknown) => {
                editor = element instanceof HTMLElement ? element : undefined;
              }}
            >
              <ZForm<RefundDecisionDraft, RefundDecision>
                data={draft}
                schema={this._reviewSchema}
                formTag="div"
                onSubmitData={async ({ value, meta }) => {
                  const reason = value.reason.trim();
                  if (
                    !isCurrent() ||
                    !this._reviewSchema ||
                    !reason ||
                    state.confirming ||
                    isPending()
                  ) {
                    return;
                  }
                  if (meta === 'approve' || meta === 'reject') await submit(meta, reason);
                }}
                onShowError={async ({ error }) => {
                  if (!isCurrent()) return;
                  await this.$performCommand('basic-commands:alert', {
                    type: 'error',
                    text: error.message,
                  });
                }}
                slotFooter={form => {
                  const busy = form.formState.isSubmitting || state.confirming || isPending();
                  const disabled =
                    busy || !this._reviewSchema || !form.formState.values.reason.trim();
                  return (
                    <div class="mt-4 flex justify-end gap-2">
                      <ZButton class="btn btn-ghost" disabled={busy} onClick={closeReview}>
                        {this.scope.locale.Cancel()}
                      </ZButton>
                      <ZButton
                        class="btn btn-error"
                        disabled={disabled}
                        onPerform={async () => {
                          await form.submit('reject');
                        }}
                      >
                        {this.scope.locale.RejectRefund()}
                      </ZButton>
                      <ZButton
                        class="btn btn-warning"
                        disabled={disabled}
                        onPerform={async () => {
                          await form.submit('approve');
                        }}
                      >
                        {this.scope.locale.ApproveRefund()}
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
      dismissReview = () => review.close();
    } catch (error) {
      if (isCurrent()) throw error;
    } finally {
      if (!dismissReview) closeReview();
    }
  }

  private get _executionPending() {
    return this.$$modelOrder.executeRefund(this._orderId).isPending;
  }

  private get _recoveryActionPending() {
    return (
      this.$$modelOrder.reconcileRefund(this._orderId).isPending ||
      this.$$modelOrder.retryRefund(this._orderId).isPending
    );
  }

  private get _mockCompletion() {
    const recovery = this._recovery().data as
      | ApiSchemaCommerceTradeDtoRefundRecoveryView
      | undefined;
    if (!recovery || recovery.providerName !== 'pay-mock:mock') return undefined;
    if (recovery.refundOperationState !== 'pending') return undefined;
    return this.$$modelPayMockPayment.completeRefund(recovery.refundOperationId);
  }

  private get _mockCompletionAvailable() {
    return (
      this.sys.env.META_MODE !== 'production' &&
      this.recoveryOpen &&
      this.recoveryDisposition === 'await_webhook'
    );
  }

  private get recoveryDisposition() {
    const recovery = this._recovery().data as
      | ApiSchemaCommerceTradeDtoRefundRecoveryView
      | undefined;
    return recovery?.recoveryDisposition;
  }

  private async _completeMockRefund() {
    const mutation = this._mockCompletion;
    if (!mutation || mutation.isPending) return;
    this.mockCompletionError = undefined;
    try {
      await mutation.mutateAsync({ outcome: 'succeeded' });
      this.mockCompletionSucceeded = true;
      this.recoveryError = undefined;
      this.recoveryUnavailable = false;
      this.recoveryLoaded = true;
      await this.$$modelOrder.select()?.refetch();
    } catch (error) {
      this.mockCompletionError = error;
    }
  }

  private async _execute(close: () => void) {
    if (!this.executionConfirmed || this._executionPending) return;
    await this.$$modelOrder.executeRefund(this._orderId).mutateAsync(undefined);
    close();
  }

  private _recovery() {
    const orderId = this._orderId;
    return this.$$modelOrder.refundRecovery(orderId);
  }

  private _isRecoveryUnavailable(error: unknown) {
    const candidate = error as { code?: unknown; message?: unknown; status?: unknown } | undefined;
    const status = candidate?.code ?? candidate?.status;
    return status === 404 && candidate?.message === 'refund recovery is not available';
  }

  private async _loadRecovery() {
    this.recoveryError = undefined;
    this.recoveryUnavailable = false;
    const result = await this._recovery().refetch();
    if (result.error) {
      if (this._isRecoveryUnavailable(result.error)) {
        this.recoveryUnavailable = true;
        this.recoveryLoaded = true;
      } else {
        this.recoveryError = result.error;
        this.recoveryLoaded = false;
      }
      return;
    }
    this.recoveryLoaded = true;
  }

  private async _toggleRecovery() {
    this.recoveryOpen = !this.recoveryOpen;
    if (this.recoveryOpen && !this.recoveryLoaded) {
      await this._loadRecovery();
    }
  }

  private async _reconcile() {
    const reason = this.recoveryReason.trim();
    if (!reason || this._recoveryActionPending) return;
    const orderId = this._orderId;
    const actionIdempotencyKey = this.reconcileIdempotencyKey ?? crypto.randomUUID();
    this.reconcileIdempotencyKey = actionIdempotencyKey;
    await this.$$modelOrder
      .reconcileRefund(orderId)
      .mutateAsync({ reason, actionIdempotencyKey, acknowledgeRetryRisk: false });
    this.reconcileIdempotencyKey = undefined;
    await this._loadRecovery();
  }

  private async _retry() {
    const reason = this.recoveryReason.trim();
    if (!reason || !this.retryRiskAcknowledged || this._recoveryActionPending) return;
    const orderId = this._orderId;
    const actionIdempotencyKey = this.retryIdempotencyKey ?? crypto.randomUUID();
    this.retryIdempotencyKey = actionIdempotencyKey;
    await this.$$modelOrder
      .retryRefund(orderId)
      .mutateAsync({ reason, actionIdempotencyKey, acknowledgeRetryRisk: true });
    this.retryIdempotencyKey = undefined;
    await this._loadRecovery();
  }

  private _resetExecutionDialogState() {
    this.executionConfirmed = false;
    this.mockCompletionError = undefined;
    this.mockCompletionSucceeded = false;
    this.recoveryOpen = false;
    this.recoveryLoaded = false;
    this.recoveryUnavailable = false;
    this.recoveryError = undefined;
    this.recoveryReason = '';
    this.retryRiskAcknowledged = false;
    this.reconcileIdempotencyKey = undefined;
    this.retryIdempotencyKey = undefined;
  }

  private _openRefundExecutionDialog() {
    this._resetExecutionDialogState();
    this.$appModal.dialog(
      {
        title: this.scope.locale.RefundExecution(),
        slotDefault: () => {
          const recovery = this.recoveryOpen ? this._recovery() : undefined;
          const recoveryData = recovery?.data as
            | ApiSchemaCommerceTradeDtoRefundRecoveryView
            | undefined;
          return (
            <div class="flex flex-col items-start gap-3">
              <label class="label m-0 cursor-pointer justify-start gap-2 p-0">
                <input
                  class="checkbox checkbox-sm"
                  name="executionConfirmed"
                  type="checkbox"
                  v-model={this.executionConfirmed}
                />
                <span class="label-text">{this.scope.locale.Confirm()}</span>
              </label>
              <button
                class="btn btn-outline btn-sm"
                type="button"
                onClick={() => this._toggleRecovery()}
              >
                {this.scope.locale.InspectRefundRecovery()}
              </button>
              {this.recoveryOpen && (
                <section class="w-full rounded border border-base-300 p-3 text-sm">
                  {recovery?.isFetching && !recoveryData && (
                    <div class="flex items-center gap-2">
                      <span class="loading loading-spinner text-primary"></span>
                      <span>{this.scope.locale.LoadingRefundRecovery()}</span>
                    </div>
                  )}
                  {this.recoveryUnavailable && (
                    <div role="alert" class="alert alert-info">
                      <span>{this.scope.locale.RefundRecoveryUnavailable()}</span>
                    </div>
                  )}
                  {this.mockCompletionSucceeded && (
                    <div role="status" class="alert alert-success">
                      <span>{this.scope.locale.MockRefundCompleted()}</span>
                    </div>
                  )}
                  {this.recoveryError && !this.mockCompletionSucceeded && (
                    <div role="alert" class="alert alert-error">
                      <span>{this.scope.locale.RefundRecoveryLoadFailed()}</span>
                      <button
                        class="btn btn-outline btn-sm"
                        type="button"
                        onClick={() => this._loadRecovery()}
                      >
                        {this.scope.locale.RetryInspectRefundRecovery()}
                      </button>
                    </div>
                  )}
                  {recoveryData &&
                    !this.mockCompletionSucceeded &&
                    !this.recoveryUnavailable &&
                    !this.recoveryError && (
                      <>
                        <p>
                          {this.scope.locale.RefundRecoveryState({
                            state: recoveryData.providerOperationState,
                            attemptCount: recoveryData.attemptCount,
                          })}
                        </p>
                        {recoveryData.providerRefundId && (
                          <p>
                            {this.scope.locale.RefundRecoveryProviderRefundId({
                              providerRefundId: recoveryData.providerRefundId,
                            })}
                          </p>
                        )}
                        {recoveryData.errorSummary && <p>{recoveryData.errorSummary}</p>}
                        <p class="text-base-content/70">{recoveryData.recoveryMessage}</p>
                        {recoveryData.recoveryDisposition === 'await_webhook' && (
                          <div class="mt-2 w-full rounded border border-info/40 bg-info/10 p-3">
                            <p>{this.scope.locale.RefundAwaitingProviderConfirmation()}</p>
                            {recoveryData.providerName === 'pay-mock:mock' &&
                              this._mockCompletionAvailable && (
                                <>
                                  <p class="mt-1 text-base-content/70">
                                    {this.scope.locale.MockRefundSimulatorHelp()}
                                  </p>
                                  <button
                                    class="btn btn-info btn-sm mt-2"
                                    type="button"
                                    disabled={this._mockCompletion?.isPending}
                                    onClick={() => this._completeMockRefund()}
                                  >
                                    {this._mockCompletion?.isPending && (
                                      <span class="loading loading-spinner loading-xs"></span>
                                    )}
                                    {this.scope.locale.CompleteMockRefund()}
                                  </button>
                                  {this.mockCompletionError && (
                                    <p role="alert" class="mt-2 text-error">
                                      {this.scope.locale.MockRefundCompletionFailed()}
                                    </p>
                                  )}
                                </>
                              )}
                          </div>
                        )}
                        {recoveryData.recoveryDisposition !== 'none' &&
                          recoveryData.recoveryDisposition !== 'await_webhook' && (
                            <input
                              class="input input-bordered input-sm mt-2 w-full"
                              name="recoveryReason"
                              placeholder={this.scope.locale.RefundRecoveryReason()}
                              v-model={this.recoveryReason}
                            />
                          )}
                        {(recoveryData.recoveryDisposition === 'query_only' ||
                          recoveryData.recoveryDisposition === 'reconcile_only') && (
                          <ZButton
                            class="btn btn-outline btn-sm mt-2"
                            disabled={this._recoveryActionPending}
                            onPerform={() => this._reconcile()}
                          >
                            {this.scope.locale.ReconcileProviderRefund()}
                          </ZButton>
                        )}
                        {recoveryData.recoveryDisposition === 'retry_same_key' && (
                          <>
                            <label class="label cursor-pointer mt-2 justify-start gap-2">
                              <input
                                class="checkbox checkbox-sm"
                                name="retryRiskAcknowledged"
                                type="checkbox"
                                v-model={this.retryRiskAcknowledged}
                              />
                              <span class="label-text text-xs">
                                {this.scope.locale.AcknowledgeRefundRetryRisk()}
                              </span>
                            </label>
                            <ZButton
                              class="btn btn-warning btn-sm"
                              disabled={this._recoveryActionPending}
                              onPerform={() => this._retry()}
                            >
                              {this.scope.locale.RetryRefund()}
                            </ZButton>
                          </>
                        )}
                      </>
                    )}
                </section>
              )}
            </div>
          );
        },
        slotActions: dialog => {
          const disabled = !this.executionConfirmed || this._executionPending;
          return (
            <>
              {this._executionPending && <span class="loading loading-spinner text-primary"></span>}
              <button class="btn btn-ghost" type="button" onClick={dialog.close}>
                {this.scope.locale.Cancel()}
              </button>
              <ZButton
                class="btn btn-warning"
                disabled={disabled}
                onPerform={() => this._execute(dialog.close)}
              >
                {this.scope.locale.ExecuteRefund()}
              </ZButton>
            </>
          );
        },
        onClose: () => this._resetExecutionDialogState(),
      },
      {
        closeOnBackdrop: false,
        closeOnEscape: false,
        maxWidth: 560,
        showCloseButton: true,
      },
    );
  }

  protected render() {
    const props = this.$props as ControllerTableCellActionRefundProps;
    if (this._order.state === 'refund_requested') {
      return (
        <ZButton class={props.class} onPerform={() => this._openRefundDecisionDialog()}>
          {this.scope.locale.ReviewRefund()}
        </ZButton>
      );
    }
    return (
      <button class={props.class} type="button" onClick={() => this._openRefundExecutionDialog()}>
        {this.scope.locale.ExecuteRefund()}
      </button>
    );
  }
}
