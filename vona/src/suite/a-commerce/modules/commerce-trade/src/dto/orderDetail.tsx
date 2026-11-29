import type { TableIdentity } from 'table-identity';
import type { IDecoratorDtoOptions } from 'vona-module-a-web';

import { Api, v } from 'vona-module-a-openapiutils';
import { Dto } from 'vona-module-a-web';
import { z } from 'zod';

import { $locale } from '../.metadata/locales.ts';
import { DtoOrderAddressSnapshot } from './orderAddressSnapshot.tsx';
import { DtoOrderCouponSnapshot } from './orderCouponSnapshot.tsx';
import { DtoOrderLineSkuAttributeSnapshot } from './orderLineSkuAttributeSnapshot.tsx';
import { DtoShipmentView } from './shipmentView.tsx';

export interface IDtoOptionsOrderDetail extends IDecoratorDtoOptions {}

class DtoOrderDetailLine {
  @Api.field(v.tableIdentity())
  id: TableIdentity;

  @Api.field(v.required())
  skuCodeSnapshot: string;

  @Api.field(v.required())
  titleSnapshot: string;

  @Api.field(v.array(DtoOrderLineSkuAttributeSnapshot))
  skuAttributesSnapshot: DtoOrderLineSkuAttributeSnapshot[];

  @Api.field(z.number().int().nonnegative())
  unitPriceCents: number;

  @Api.field(z.number().int().positive())
  quantity: number;

  @Api.field(z.number().int().nonnegative())
  lineTotalCents: number;
}

class DtoOrderRefundRejection {
  @Api.field(z.literal('rejected'))
  status: 'rejected';

  @Api.field(z.string().optional())
  reason?: string;
}

@Dto<IDtoOptionsOrderDetail>()
export class DtoOrderDetail {
  @Api.field(v.tableIdentity())
  id: TableIdentity;

  @Api.field(v.title($locale('OrderNo')), z.string().regex(/^\d{14}$/))
  orderNo: string;

  @Api.field(
    z.enum([
      'awaiting_payment',
      'paid',
      'refund_requested',
      'refund_approved',
      'refund_rejected',
      'shipped',
      'refunded',
      'cancelled',
      'expired',
    ]),
  )
  state:
    | 'awaiting_payment'
    | 'paid'
    | 'refund_requested'
    | 'refund_approved'
    | 'refund_rejected'
    | 'shipped'
    | 'refunded'
    | 'cancelled'
    | 'expired';

  @Api.field(z.literal('USD'))
  currency: 'USD';

  @Api.field(z.number().int().nonnegative())
  eligibleSubtotalCents: number;

  @Api.field(z.number().int().nonnegative())
  discountCents: number;

  @Api.field(z.number().int().nonnegative())
  payableTotalCents: number;

  @Api.field(v.required())
  reservationExpiresAt: Date;

  @Api.field(v.object(DtoOrderAddressSnapshot))
  addressSnapshot: DtoOrderAddressSnapshot;

  @Api.field(v.optional(), v.object(DtoOrderCouponSnapshot))
  couponSnapshot?: DtoOrderCouponSnapshot;

  @Api.field(v.optional(), v.object(DtoShipmentView))
  shipment?: DtoShipmentView;

  @Api.field(v.optional(), v.object(DtoOrderRefundRejection))
  refundRejection?: DtoOrderRefundRejection;

  @Api.field(v.array(DtoOrderDetailLine))
  lines: DtoOrderDetailLine[];
}
