import type { ScopeModuleCommerceTrade } from '../.metadata/index.ts';

export function getOrderStateText(locale: ScopeModuleCommerceTrade['locale'], state: string) {
  switch (state) {
    case 'awaiting_payment':
      return locale.OrderStateAwaitingPayment();
    case 'paid':
      return locale.OrderStatePaid();
    case 'refund_requested':
      return locale.OrderStateRefundRequested();
    case 'refund_approved':
      return locale.OrderStateRefundApproved();
    case 'refund_rejected':
      return locale.OrderStateRefundRejected();
    case 'shipped':
      return locale.OrderStateShipped();
    case 'refunded':
      return locale.OrderStateRefunded();
    case 'cancelled':
      return locale.OrderStateCancelled();
    case 'expired':
      return locale.OrderStateExpired();
    default:
      return state;
  }
}
