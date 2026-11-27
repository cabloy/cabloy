// eslint-disable
/** model: begin */
export * from '../model/cart.ts';
export * from '../model/order.ts';
export * from '../model/orderMine.ts';
export * from '../model/stockBalance.ts';
import { IModelOptionsCart } from '../model/cart.ts';
import { IModelOptionsOrder } from '../model/order.ts';
import { IModelOptionsOrderMine } from '../model/orderMine.ts';
import { IModelOptionsStockBalance } from '../model/stockBalance.ts';
import 'zova-module-a-model';
declare module 'zova-module-a-model' {

    export interface IModelRecord {
      'commerce-trade:cart': IModelOptionsCart;
'commerce-trade:order': IModelOptionsOrder;
'commerce-trade:orderMine': IModelOptionsOrderMine;
'commerce-trade:stockBalance': IModelOptionsStockBalance;
    }


}
declare module 'zova-module-commerce-trade' {

        export interface ModelCart {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ModelCart {
          get $beanFullName(): 'commerce-trade.model.cart';
          get $onionName(): 'commerce-trade:cart';
          get $onionOptions(): IModelOptionsCart;
        }

        export interface ModelOrder {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ModelOrder {
          get $beanFullName(): 'commerce-trade.model.order';
          get $onionName(): 'commerce-trade:order';
          get $onionOptions(): IModelOptionsOrder;
        }

        export interface ModelOrderMine {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ModelOrderMine {
          get $beanFullName(): 'commerce-trade.model.orderMine';
          get $onionName(): 'commerce-trade:orderMine';
          get $onionOptions(): IModelOptionsOrderMine;
        }

        export interface ModelStockBalance {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ModelStockBalance {
          get $beanFullName(): 'commerce-trade.model.stockBalance';
          get $onionName(): 'commerce-trade:stockBalance';
          get $onionOptions(): IModelOptionsStockBalance;
        }
}
/** model: end */
/** model: begin */
import type { ModelCart } from '../model/cart.ts';
import type { ModelOrder } from '../model/order.ts';
import type { ModelOrderMine } from '../model/orderMine.ts';
import type { ModelStockBalance } from '../model/stockBalance.ts';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordGeneral {
    'commerce-trade.model.cart': ModelCart;
'commerce-trade.model.order': ModelOrder;
'commerce-trade.model.orderMine': ModelOrderMine;
'commerce-trade.model.stockBalance': ModelStockBalance;
  }
}
/** model: end */
/** api: begin */
export * from '../api/commerceTradeCart.ts';
export * from '../api/commerceTradeCheckout.ts';
export * from '../api/commerceTradeOrder.ts';
export * from '../api/commerceTradeStockBalance.ts';

import 'zova';
declare module 'zova' {


}
declare module 'zova-module-commerce-trade' {

        export interface ApiCommerceTradeCart {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ApiCommerceTradeCart {
          get $beanFullName(): 'commerce-trade.api.commerceTradeCart';
          get $onionName(): 'commerce-trade:commerceTradeCart';

        }

        export interface ApiCommerceTradeCheckout {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ApiCommerceTradeCheckout {
          get $beanFullName(): 'commerce-trade.api.commerceTradeCheckout';
          get $onionName(): 'commerce-trade:commerceTradeCheckout';

        }

        export interface ApiCommerceTradeOrder {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ApiCommerceTradeOrder {
          get $beanFullName(): 'commerce-trade.api.commerceTradeOrder';
          get $onionName(): 'commerce-trade:commerceTradeOrder';

        }

        export interface ApiCommerceTradeStockBalance {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ApiCommerceTradeStockBalance {
          get $beanFullName(): 'commerce-trade.api.commerceTradeStockBalance';
          get $onionName(): 'commerce-trade:commerceTradeStockBalance';

        }
}
/** api: end */
/** api: begin */
import type { ApiCommerceTradeCart } from '../api/commerceTradeCart.ts';
import type { ApiCommerceTradeCheckout } from '../api/commerceTradeCheckout.ts';
import type { ApiCommerceTradeOrder } from '../api/commerceTradeOrder.ts';
import type { ApiCommerceTradeStockBalance } from '../api/commerceTradeStockBalance.ts';
export interface IModuleApi {
  'commerceTradeCart': ApiCommerceTradeCart;
'commerceTradeCheckout': ApiCommerceTradeCheckout;
'commerceTradeOrder': ApiCommerceTradeOrder;
'commerceTradeStockBalance': ApiCommerceTradeStockBalance;
}
/** api: end */
/** api: begin */

import 'zova';
declare module 'zova' {
  export interface IBeanRecordGeneral {
    'commerce-trade.api.commerceTradeCart': ApiCommerceTradeCart;
'commerce-trade.api.commerceTradeCheckout': ApiCommerceTradeCheckout;
'commerce-trade.api.commerceTradeOrder': ApiCommerceTradeOrder;
'commerce-trade.api.commerceTradeStockBalance': ApiCommerceTradeStockBalance;
  }
}
/** api: end */
/** openapi: begin */
export * from '../api/openapi/index.ts';
/** openapi: end */
/** apiSchema: begin */
export * from '../apiSchema/commerceTradeCart.ts';
export * from '../apiSchema/commerceTradeCheckout.ts';
export * from '../apiSchema/commerceTradeOrder.ts';
export * from '../apiSchema/commerceTradeStockBalance.ts';

import 'zova';
declare module 'zova' {


}
declare module 'zova-module-commerce-trade' {

        export interface ApiSchemaCommerceTradeCart {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ApiSchemaCommerceTradeCart {
          get $beanFullName(): 'commerce-trade.apiSchema.commerceTradeCart';
          get $onionName(): 'commerce-trade:commerceTradeCart';

        }

        export interface ApiSchemaCommerceTradeCheckout {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ApiSchemaCommerceTradeCheckout {
          get $beanFullName(): 'commerce-trade.apiSchema.commerceTradeCheckout';
          get $onionName(): 'commerce-trade:commerceTradeCheckout';

        }

        export interface ApiSchemaCommerceTradeOrder {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ApiSchemaCommerceTradeOrder {
          get $beanFullName(): 'commerce-trade.apiSchema.commerceTradeOrder';
          get $onionName(): 'commerce-trade:commerceTradeOrder';

        }

        export interface ApiSchemaCommerceTradeStockBalance {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ApiSchemaCommerceTradeStockBalance {
          get $beanFullName(): 'commerce-trade.apiSchema.commerceTradeStockBalance';
          get $onionName(): 'commerce-trade:commerceTradeStockBalance';

        }
}
/** apiSchema: end */
/** apiSchema: begin */
import type { ApiSchemaCommerceTradeCart } from '../apiSchema/commerceTradeCart.ts';
import type { ApiSchemaCommerceTradeCheckout } from '../apiSchema/commerceTradeCheckout.ts';
import type { ApiSchemaCommerceTradeOrder } from '../apiSchema/commerceTradeOrder.ts';
import type { ApiSchemaCommerceTradeStockBalance } from '../apiSchema/commerceTradeStockBalance.ts';
export interface IModuleApiSchema {
  'commerceTradeCart': ApiSchemaCommerceTradeCart;
'commerceTradeCheckout': ApiSchemaCommerceTradeCheckout;
'commerceTradeOrder': ApiSchemaCommerceTradeOrder;
'commerceTradeStockBalance': ApiSchemaCommerceTradeStockBalance;
}
/** apiSchema: end */
/** apiSchema: begin */

import 'zova';
declare module 'zova' {
  export interface IBeanRecordGeneral {
    'commerce-trade.apiSchema.commerceTradeCart': ApiSchemaCommerceTradeCart;
'commerce-trade.apiSchema.commerceTradeCheckout': ApiSchemaCommerceTradeCheckout;
'commerce-trade.apiSchema.commerceTradeOrder': ApiSchemaCommerceTradeOrder;
'commerce-trade.apiSchema.commerceTradeStockBalance': ApiSchemaCommerceTradeStockBalance;
  }
}
/** apiSchema: end */
/** controller: begin */
export * from '../component/formFieldAddressSnapshot/controller.tsx';
export * from '../component/tableCellActionAdjustStock/controller.tsx';
export * from '../component/tableCellActionRefund/controller.tsx';
export * from '../component/tableCellActionShip/controller.tsx';
export * from '../page/cart/controller.tsx';
export * from '../page/checkout/controller.tsx';
export * from '../page/order/controller.tsx';
export * from '../page/orders/controller.tsx';
export * from '../page/payment/controller.tsx';

import 'zova';
declare module 'zova' {


}
declare module 'zova-module-commerce-trade' {

        export interface ControllerFormFieldAddressSnapshot {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ControllerTableCellActionAdjustStock {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ControllerTableCellActionRefund {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ControllerTableCellActionShip {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ControllerPageCart {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ControllerPageCheckout {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ControllerPageOrder {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ControllerPageOrders {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface ControllerPagePayment {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }
}
/** controller: end */
/** controller: begin */
import type { ControllerFormFieldAddressSnapshot } from '../component/formFieldAddressSnapshot/controller.tsx';
import type { ControllerTableCellActionAdjustStock } from '../component/tableCellActionAdjustStock/controller.tsx';
import type { ControllerTableCellActionRefund } from '../component/tableCellActionRefund/controller.tsx';
import type { ControllerTableCellActionShip } from '../component/tableCellActionShip/controller.tsx';
import type { ControllerPageCart } from '../page/cart/controller.tsx';
import type { ControllerPageCheckout } from '../page/checkout/controller.tsx';
import type { ControllerPageOrder } from '../page/order/controller.tsx';
import type { ControllerPageOrders } from '../page/orders/controller.tsx';
import type { ControllerPagePayment } from '../page/payment/controller.tsx';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordLocal {
    'commerce-trade.controller.formFieldAddressSnapshot': ControllerFormFieldAddressSnapshot;
'commerce-trade.controller.tableCellActionAdjustStock': ControllerTableCellActionAdjustStock;
'commerce-trade.controller.tableCellActionRefund': ControllerTableCellActionRefund;
'commerce-trade.controller.tableCellActionShip': ControllerTableCellActionShip;
'commerce-trade.controller.pageCart': ControllerPageCart;
'commerce-trade.controller.pageCheckout': ControllerPageCheckout;
'commerce-trade.controller.pageOrder': ControllerPageOrder;
'commerce-trade.controller.pageOrders': ControllerPageOrders;
'commerce-trade.controller.pagePayment': ControllerPagePayment;
  }
}
/** controller: end */
/** pages: begin */
export * from './page/cart.ts';
import { NSControllerPageCart } from './page/cart.ts';
export * from './page/checkout.ts';
import { NSControllerPageCheckout } from './page/checkout.ts';
export * from './page/order.ts';
import { NSControllerPageOrder } from './page/order.ts';
export * from './page/orders.ts';
import { NSControllerPageOrders } from './page/orders.ts';
export * from './page/payment.ts';
import { NSControllerPagePayment } from './page/payment.ts';
export * from '../routes.ts';
import { TypePagePathSchema } from 'zova-module-a-router';
import 'zova';
declare module 'zova-module-a-router' {
export interface IPagePathRecord {
  '/commerce/trade/cart': TypePagePathSchema<NSControllerPageCart.ParamsInput,NSControllerPageCart.QueryInput>;
'/commerce/trade/checkout': TypePagePathSchema<NSControllerPageCheckout.ParamsInput,NSControllerPageCheckout.QueryInput>;
'/commerce/trade/order/:id': TypePagePathSchema<NSControllerPageOrder.ParamsInput,NSControllerPageOrder.QueryInput>;
'/commerce/trade/orders': TypePagePathSchema<NSControllerPageOrders.ParamsInput,NSControllerPageOrders.QueryInput>;
'/commerce/trade/payment/:paymentSessionId/:orderId': TypePagePathSchema<NSControllerPagePayment.ParamsInput,NSControllerPagePayment.QueryInput>;
}
export interface IPageNameRecord {
  'commerce-trade:order': TypePagePathSchema<NSControllerPageOrder.ParamsInput,NSControllerPageOrder.QueryInput>;
'commerce-trade:payment': TypePagePathSchema<NSControllerPagePayment.ParamsInput,NSControllerPagePayment.QueryInput>;
}
}
export const pagePathSchemas = {
'/commerce/trade/cart': {
          query: NSControllerPageCart.querySchema,
        },
'/commerce/trade/checkout': {
          query: NSControllerPageCheckout.querySchema,
        },
'/commerce/trade/orders': {
          query: NSControllerPageOrders.querySchema,
        },
};
export const pageNameSchemas = {
'commerce-trade:order': {
          params: NSControllerPageOrder.paramsSchema,
          query: NSControllerPageOrder.querySchema,
        },
'commerce-trade:payment': {
          params: NSControllerPagePayment.paramsSchema,
          query: NSControllerPagePayment.querySchema,
        },
};
declare module 'zova-module-commerce-trade' {
  export interface ControllerPageCart {
        $params: NSControllerPageCart.ParamsOutput;
$query: NSControllerPageCart.QueryOutput;
      }
export interface ControllerPageCheckout {
        $params: NSControllerPageCheckout.ParamsOutput;
$query: NSControllerPageCheckout.QueryOutput;
      }
export interface ControllerPageOrder {
        $params: NSControllerPageOrder.ParamsOutput;
$query: NSControllerPageOrder.QueryOutput;
      }
export interface ControllerPageOrders {
        $params: NSControllerPageOrders.ParamsOutput;
$query: NSControllerPageOrders.QueryOutput;
      }
export interface ControllerPagePayment {
        $params: NSControllerPagePayment.ParamsOutput;
$query: NSControllerPagePayment.QueryOutput;
      }
}
/** pages: end */

/** components: begin */
export * from './component/formFieldAddressSnapshot.ts';
import { ZFormFieldAddressSnapshot } from './component/formFieldAddressSnapshot.ts';
export * from './component/tableCellActionAdjustStock.ts';
import { ZTableCellActionAdjustStock } from './component/tableCellActionAdjustStock.ts';
export * from './component/tableCellActionRefund.ts';
import { ZTableCellActionRefund } from './component/tableCellActionRefund.ts';
export * from './component/tableCellActionShip.ts';
import { ZTableCellActionShip } from './component/tableCellActionShip.ts';
export const components = {
  'formFieldAddressSnapshot': ZFormFieldAddressSnapshot,
'tableCellActionAdjustStock': ZTableCellActionAdjustStock,
'tableCellActionRefund': ZTableCellActionRefund,
'tableCellActionShip': ZTableCellActionShip,
};
import 'zova';
declare module 'zova' {
export interface IComponentRecord {
  'commerce-trade:formFieldAddressSnapshot': ControllerFormFieldAddressSnapshot;
'commerce-trade:tableCellActionAdjustStock': ControllerTableCellActionAdjustStock;
'commerce-trade:tableCellActionRefund': ControllerTableCellActionRefund;
'commerce-trade:tableCellActionShip': ControllerTableCellActionShip;
}
export interface IZovaComponentRecord {
  'commerce-trade:formFieldAddressSnapshot': typeof ZFormFieldAddressSnapshot;
'commerce-trade:tableCellActionAdjustStock': typeof ZTableCellActionAdjustStock;
'commerce-trade:tableCellActionRefund': typeof ZTableCellActionRefund;
'commerce-trade:tableCellActionShip': typeof ZTableCellActionShip;
}
}
/** components: end */
/** tableCell: begin */
export * from '../bean/tableCell.actionAdjustStock.tsx';
export * from '../bean/tableCell.actionRefund.tsx';
export * from '../bean/tableCell.actionShip.tsx';
export * from '../bean/tableCell.skuAttributes.tsx';
import { ITableCellOptionsActionAdjustStock } from '../bean/tableCell.actionAdjustStock.tsx';
import { ITableCellOptionsActionRefund } from '../bean/tableCell.actionRefund.tsx';
import { ITableCellOptionsActionShip } from '../bean/tableCell.actionShip.tsx';
import { ITableCellOptionsSkuAttributes } from '../bean/tableCell.skuAttributes.tsx';
import 'zova-module-a-table';
declare module 'zova-module-a-table' {

    export interface ITableCellRecord {
      'commerce-trade:actionAdjustStock': ITableCellOptionsActionAdjustStock;
'commerce-trade:actionRefund': ITableCellOptionsActionRefund;
'commerce-trade:actionShip': ITableCellOptionsActionShip;
'commerce-trade:skuAttributes': ITableCellOptionsSkuAttributes;
    }


}
declare module 'zova-module-commerce-trade' {

        export interface TableCellActionAdjustStock {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface TableCellActionAdjustStock {
          get $beanFullName(): 'commerce-trade.tableCell.actionAdjustStock';
          get $onionName(): 'commerce-trade:actionAdjustStock';
          get $onionOptions(): ITableCellOptionsActionAdjustStock;
        }

        export interface TableCellActionRefund {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface TableCellActionRefund {
          get $beanFullName(): 'commerce-trade.tableCell.actionRefund';
          get $onionName(): 'commerce-trade:actionRefund';
          get $onionOptions(): ITableCellOptionsActionRefund;
        }

        export interface TableCellActionShip {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface TableCellActionShip {
          get $beanFullName(): 'commerce-trade.tableCell.actionShip';
          get $onionName(): 'commerce-trade:actionShip';
          get $onionOptions(): ITableCellOptionsActionShip;
        }

        export interface TableCellSkuAttributes {
          /** @internal */
          get scope(): ScopeModuleCommerceTrade;
        }

        export interface TableCellSkuAttributes {
          get $beanFullName(): 'commerce-trade.tableCell.skuAttributes';
          get $onionName(): 'commerce-trade:skuAttributes';
          get $onionOptions(): ITableCellOptionsSkuAttributes;
        }
}
/** tableCell: end */
/** tableCell: begin */
import type { TableCellActionAdjustStock } from '../bean/tableCell.actionAdjustStock.tsx';
import type { TableCellActionRefund } from '../bean/tableCell.actionRefund.tsx';
import type { TableCellActionShip } from '../bean/tableCell.actionShip.tsx';
import type { TableCellSkuAttributes } from '../bean/tableCell.skuAttributes.tsx';
import 'zova';
declare module 'zova' {
  export interface IBeanRecordGeneral {
    'commerce-trade.tableCell.actionAdjustStock': TableCellActionAdjustStock;
'commerce-trade.tableCell.actionRefund': TableCellActionRefund;
'commerce-trade.tableCell.actionShip': TableCellActionShip;
'commerce-trade.tableCell.skuAttributes': TableCellSkuAttributes;
  }
}
/** tableCell: end */
/** locale: begin */
import { locales } from './locales.ts';
/** locale: end */
/** scope: begin */
import { BeanScopeBase, type BeanScopeUtil, TypeModuleLocales, TypeLocaleBase } from 'zova';
import { Scope } from 'zova-module-a-bean';

@Scope()
export class ScopeModuleCommerceTrade extends BeanScopeBase {}

export interface ScopeModuleCommerceTrade {
  util: BeanScopeUtil;
locale: TypeModuleLocales<(typeof locales)[TypeLocaleBase]>;
api: IModuleApi;
apiSchema: IModuleApiSchema;
}

import 'zova';
declare module 'zova' {
  export interface IBeanScopeRecord {
    'commerce-trade': ScopeModuleCommerceTrade;
  }



  export interface IBeanScopeLocale {
    'commerce-trade': (typeof locales)[TypeLocaleBase];
  }


}

export function locale<K extends keyof (typeof locales)[TypeLocaleBase]>(key: K): `commerce-trade::${K}` {
  return `commerce-trade::${key}`;
}
/** scope: end */
