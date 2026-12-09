export interface paths {
  '/api/image/upload-base64': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Upload image content */
    post: operations['Image_uploadBase64'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/image/upload-policy': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Get image upload policy */
    post: operations['Image_getUploadPolicy'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/image/upload': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['Image_upload'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/image/direct-upload': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['Image_createDirectUpload'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/image/direct-upload/finalize': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['Image_finalizeDirectUpload'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/image/upload-url': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['Image_uploadUrl'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/image/delivery': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['Image_delivery'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/captcha/create': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['Captcha_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/captcha/refresh': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['Captcha_refresh'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/captcha/verifyImmediate': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['Captcha_verifyImmediate'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/pay/payment-callback/return': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['PayPaymentCallback_returned'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/pay/payment-callback/cancel': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['PayPaymentCallback_cancelled'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/pay/payment-session/{id}/start': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['PayPaymentSession_start'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/pay/payment-session/{id}/reconcile': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['PayPaymentSession_reconcile'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/pay/payment-session/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['PayPaymentSession_view'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/member/address/mine': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceMemberAddress_mine'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/member/address/viewMine/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceMemberAddress_viewMine'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/member/address/createMine': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CommerceMemberAddress_createMine'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/member/address/updateMine/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch: operations['CommerceMemberAddress_updateMine'];
    trace?: never;
  };
  '/api/commerce/member/address/deleteMine/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete: operations['CommerceMemberAddress_deleteMine'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/member/address': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceMemberAddress_select'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/member/address/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceMemberAddress_view'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/legal/publication': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['HomeLegal_publication'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/legal/termsService/{version}/{locale}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['HomeLegal_termsService'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/legal/privacyPolicy/{version}/{locale}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['HomeLegal_privacyPolicy'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/account/current': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['HomeUserAccount_current'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/account/profile': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch: operations['HomeUserAccount_updateProfile'];
    trace?: never;
  };
  '/api/home/user/account/activation/consume': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['HomeUserAccount_consumeActivation'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/account/password/change': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['HomeUserAccount_changePassword'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/account/password-set/issue': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['HomeUserAccount_issuePasswordSetLink'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/account/password-set/consume': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['HomeUserAccount_consumePasswordSet'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/account/password-reset/request': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['HomeUserAccount_requestPasswordReset'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/account/password-reset/consume': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['HomeUserAccount_consumePasswordReset'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/passport/current': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['HomeUserPassport_current'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/passport/logout': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['HomeUserPassport_logout'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/passport/register': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['HomeUserPassport_register'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/passport/login': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['HomeUserPassport_login'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/passport/continueSignin': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['HomeUserPassport_continueSignin'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/passport/login/{module}/{providerName}/{clientName?}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['HomeUserPassport_loginOauth'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/passport/associate/{module}/{providerName}/{clientName?}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['HomeUserPassport_associate'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/passport/migrate/{module}/{providerName}/{clientName?}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['HomeUserPassport_migrate'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/passport/refreshAuthToken': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['HomeUserPassport_refreshAuthToken'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/passport/createPassportJwtFromOauthCode': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['HomeUserPassport_createPassportJwtFromOauthCode'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/user/passport/createTempAuthToken': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['HomeUserPassport_createTempAuthToken'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/siteadmin/operator/context': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceSiteadminOperator_context'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/promotion/coupon/mine': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommercePromotionCoupon_mine'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/promotion/coupon/issue': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CommercePromotionCoupon_issue'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/promotion/couponTemplate': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommercePromotionCouponTemplate_select'];
    put?: never;
    post: operations['CommercePromotionCouponTemplate_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/promotion/couponTemplate/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommercePromotionCouponTemplate_view'];
    put?: never;
    post?: never;
    delete: operations['CommercePromotionCouponTemplate_delete'];
    options?: never;
    head?: never;
    patch: operations['CommercePromotionCouponTemplate_update'];
    trace?: never;
  };
  '/api/commerce/trade/cart': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceTradeCart_current'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/cart/items': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CommerceTradeCart_addItem'];
    delete: operations['CommerceTradeCart_clear'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/cart/items/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete: operations['CommerceTradeCart_deleteItem'];
    options?: never;
    head?: never;
    patch: operations['CommerceTradeCart_updateItem'];
    trace?: never;
  };
  '/api/commerce/trade/checkout/payment-methods': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceTradeCheckout_paymentMethods'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/checkout': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CommerceTradeCheckout_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/order/mine': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceTradeOrder_mine'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/order/viewMine/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceTradeOrder_viewMine'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/order/{id}/requestRefund': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CommerceTradeOrder_requestRefund'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/order/{id}/approveRefund': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CommerceTradeOrder_approveRefund'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/order/{id}/rejectRefund': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CommerceTradeOrder_rejectRefund'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/order/{id}/executeRefund': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CommerceTradeOrder_executeRefund'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/order/{id}/refundRecovery': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceTradeOrder_refundRecovery'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/order/{id}/reconcileRefund': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CommerceTradeOrder_reconcileRefund'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/order/{id}/retryRefund': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CommerceTradeOrder_retryRefund'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/order/{id}/ship': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CommerceTradeOrder_ship'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/order': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceTradeOrder_select'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/order/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceTradeOrder_view'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/stockAudit': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceTradeStockAudit_select'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/stockAudit/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceTradeStockAudit_view'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/stockBalance/adjustStock': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CommerceTradeStockBalance_adjustStock'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/stockBalance': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceTradeStockBalance_select'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/trade/stockBalance/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceTradeStockBalance_view'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/catalog/category': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceCatalogCategory_select'];
    put?: never;
    post: operations['CommerceCatalogCategory_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/catalog/category/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceCatalogCategory_view'];
    put?: never;
    post?: never;
    delete: operations['CommerceCatalogCategory_delete'];
    options?: never;
    head?: never;
    patch: operations['CommerceCatalogCategory_update'];
    trace?: never;
  };
  '/api/commerce/catalog/product': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceCatalogProduct_select'];
    put?: never;
    post: operations['CommerceCatalogProduct_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/catalog/product/public': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceCatalogProduct_selectPublic'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/catalog/product/public/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceCatalogProduct_viewPublic'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/catalog/product/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceCatalogProduct_view'];
    put?: never;
    post?: never;
    delete: operations['CommerceCatalogProduct_delete'];
    options?: never;
    head?: never;
    patch: operations['CommerceCatalogProduct_update'];
    trace?: never;
  };
  '/api/commerce/catalog/sku': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceCatalogSku_select'];
    put?: never;
    post: operations['CommerceCatalogSku_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/commerce/catalog/sku/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['CommerceCatalogSku_view'];
    put?: never;
    post?: never;
    delete: operations['CommerceCatalogSku_delete'];
    options?: never;
    head?: never;
    patch: operations['CommerceCatalogSku_update'];
    trace?: never;
  };
  '/api/home/base/menu/{publicPath?}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['HomeBaseMenu_retrieveMenus'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/base/permission/{resource}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['HomeBasePermission_retrievePermissions'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/home/base/siteCatalog': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['HomeBaseSiteCatalog_select'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** @description Home */
    get: operations['Home_index'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/training/record': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** List Training Records */
    get: operations['TrainingRecord_select'];
    put?: never;
    post: operations['TrainingRecord_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/training/record/highestScoresBySubject': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Find Highest Scores by Subject */
    get: operations['TrainingRecord_highestScoresBySubject'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/training/record/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** View Training Record */
    get: operations['TrainingRecord_view'];
    put?: never;
    post?: never;
    delete: operations['TrainingRecord_delete'];
    options?: never;
    head?: never;
    patch: operations['TrainingRecord_update'];
    trace?: never;
  };
  '/api/training/student': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** List Students */
    get: operations['TrainingStudent_select'];
    put?: never;
    /** Create Student */
    post: operations['TrainingStudent_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/training/student/group': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Group Students */
    get: operations['TrainingStudent_group'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/training/student/aggregate': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Aggregate Students */
    get: operations['TrainingStudent_aggregate'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/training/student/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** View Student */
    get: operations['TrainingStudent_view'];
    put?: never;
    post?: never;
    /** Delete Student */
    delete: operations['TrainingStudent_delete'];
    options?: never;
    head?: never;
    /** Update Student */
    patch: operations['TrainingStudent_update'];
    trace?: never;
  };
  '/api/training/student/summary/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** View Student Summary */
    get: operations['TrainingStudent_summary'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/training/student/bulk/delete': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Bulk Delete Students */
    post: operations['TrainingStudent_deleteBulk'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/training/student/deleteForce/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    /** Permanently Delete Student */
    delete: operations['TrainingStudent_deleteForce'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/layoutprofile/load': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['Layoutprofile_load'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/layoutprofile/save': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['Layoutprofile_save'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/layoutprofile/reset': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete: operations['Layoutprofile_reset'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/file/upload-policy': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['File_getUploadPolicy'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/file/upload': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['File_upload'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/file/direct-upload': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['File_createDirectUpload'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/file/direct-upload/finalize': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['File_finalizeDirectUpload'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/file/upload-url': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['File_uploadUrl'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/file/download': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['File_download'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/pay/mock/payment-session/{id}/complete': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['PayMockMockPayment_complete'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/pay/mock/payment-session/refund-operation/{id}/complete': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['PayMockMockPayment_completeRefund'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/cabloy/ai/chat/create': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CabloyAiChat_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/cabloy/ai/chat/list': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CabloyAiChat_list'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/cabloy/ai/chat/history': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CabloyAiChat_history'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/cabloy/ai/chat/status': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CabloyAiChat_status'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/cabloy/ai/chat/decision': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CabloyAiChat_decision'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/cabloy/ai/chat/seal-image': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CabloyAiChat_sealImage'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/cabloy/ai/chat/confirm-image': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CabloyAiChat_confirmImage'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/cabloy/ai/chat/remove': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CabloyAiChat_remove'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/cabloy/ai/chat/rename': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CabloyAiChat_rename'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/cabloy/ai/chat/pin': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CabloyAiChat_pin'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/cabloy/ai/chat/send': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['CabloyAiChat_send'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/auth/passport/isAuthenticated': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestAuthPassport_isAuthenticated'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/auth/passport/current': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestAuthPassport_current'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/captcha/signin': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['TestCaptcha_signin'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/auth/accessToken/mine': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['McpAuthAccessToken_mine'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/auth/accessToken/createMine': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['McpAuthAccessToken_createMine'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/auth/accessToken/deleteMine/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete: operations['McpAuthAccessToken_deleteMine'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/mcp/auth/summary': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['Authorization_summary'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/mcp/auth/decision': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['Authorization_decision'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/auth/authorizationGrant/mine': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['McpAuthAuthorizationGrant_mine'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/auth/authorizationGrant/revokeMine/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['McpAuthAuthorizationGrant_revokeMine'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/auth/authorizationGrant/deleteMine/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete: operations['McpAuthAuthorizationGrant_deleteMine'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/auth/customScope/mine': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** List personal MCP scopes */
    get: operations['McpAuthCustomScope_mine'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/auth/customScope/catalog': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Available MCP tools */
    get: operations['McpAuthCustomScope_catalog'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/auth/customScope/createMine': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Create personal MCP scope */
    post: operations['McpAuthCustomScope_createMine'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/auth/customScope/updateMine/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Update personal MCP scope */
    post: operations['McpAuthCustomScope_updateMine'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/auth/customScope/deleteMine/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    /** Delete personal MCP scope */
    delete: operations['McpAuthCustomScope_deleteMine'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/cabloy/mcp/accessTokenTest/read': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /**
     * Read MCP test values
     * @description Returns fixed array values for managed MCP browser tests.
     */
    get: operations['CabloyMcpAccessTokenTest_read'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/test/catalog/categories': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestMcpCatalog_categories'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/test/catalog/products': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestMcpCatalog_products'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/test/catalog/products/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestMcpCatalog_detail'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/test/catalog/excluded': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestMcpCatalog_excluded'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/test/actions/status': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /**
     * Action Web summary
     * @description Action Web description
     */
    get: operations['TestMcpToolFixture_status'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/test/actions/effect/{label}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['TestMcpToolFixture_effect'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/test/actions/semantic': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['TestMcpToolFixture_semantic'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/test/actions/array': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestMcpToolFixture_array'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/test/actions/unsupported': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestMcpToolFixture_unsupported'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/test/actions/excluded': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestMcpToolFixture_excluded'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/mcp/test/actions/closed': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Action Web summary */
    get: operations['TestMcpToolFixture_closed'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/rest/product': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestRestProduct_select'];
    put?: never;
    post: operations['TestRestProduct_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/rest/product/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestRestProduct_view'];
    put?: never;
    post?: never;
    delete: operations['TestRestProduct_delete'];
    options?: never;
    head?: never;
    patch: operations['TestRestProduct_update'];
    trace?: never;
  };
  '/api/test/ssr/toolMinimal/test': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestSsrToolMinimal_test'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/ssr/toolOne/test/{id?}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestSsrToolOne_testGet'];
    put?: never;
    post: operations['TestSsrToolOne_test'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/ssr/toolTwo/test/{id?}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestSsrToolTwo_test'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/dtoTest/getUserLazy': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaDtoTest_getUserLazy'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/dtoTest/getUserDynamic': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaDtoTest_getPostDynamic'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/dtoTest/getUserStats': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaDtoTest_getUserStats'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/dtoTest/getUserStatsGroup': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaDtoTest_getUserStatsGroup'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/dtoTest/createUser': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['TestVonaDtoTest_createUser'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/dtoTest/updateUser/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch: operations['TestVonaDtoTest_updateUser'];
    trace?: never;
  };
  '/api/test/vona/dtoTest/getCategoryTree': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaDtoTest_getCategoryTree'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/dtoTest/getCategoryTree2': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaDtoTest_getCategoryTree2'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/guardPassport/testRoleName': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaGuardPassport_testRoleName'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/guardPassport/testRoleNameFail': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaGuardPassport_testRoleNameFail'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/guardPassport/testRoleNameControllerShouldNotExecute': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaGuardPassport_testRoleNameControllerShouldNotExecute'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/guardPassport/testPublic': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaGuardPassport_testPublic'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/guardPassport/testActivatedFalse': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaGuardPassport_testActivatedFalse'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['Onion_index'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/echo': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['Onion_echo'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/onion/echo2/{userId}/{userName}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['Onion_echo2'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/onion/echo3/{userId}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['Onion_echo3'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/onion/echo4': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['Onion_echo4'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/onion/echo5': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['Onion_echo5'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/onion/echo6': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['Onion_echo6'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/onion/echo7': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['Onion_echo7'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/order/create': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['TestVonaOrder_create'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/order/update/{id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['TestVonaOrder_update'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/order/findAll': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaOrder_findAll'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/order/findMany': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaOrder_findMany'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/post/group': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaPost_group'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/post/aggregate': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaPost_aggregate'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/post/findManyEcho': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaPost_findManyEcho'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/post/findMany': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['TestVonaPost_findMany'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/serializer/echoSimple': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['TestVonaSerializer_echoSimple'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/serializer/echoArray': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['TestVonaSerializer_echoArray'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/serializer/echoLazy': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['TestVonaSerializer_echoLazy'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/upload/fields': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['TestVonaUpload_fields'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/upload/file': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['TestVonaUpload_file'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/upload/strict': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['TestVonaUpload_strict'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/test/vona/upload/files': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['TestVonaUpload_files'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
}
export type webhooks = Record<string, never>;
export interface components {
  schemas: {
    'test-vona.dto.postCreate': {
      /** @description Title */
      title: string;
      userId: number | string;
      stars?: number | undefined;
    };
    'test-vona.dto.userCreate': {
      name: string;
      age?: number | undefined;
      scores?: number | undefined;
      posts?:
        | {
            /** @description Title */
            title: string;
          }[]
        | undefined;
      roles?:
        | {
            id: number | string;
            deleted?: boolean | undefined;
          }[]
        | undefined;
    };
    'test-vona.entity.product': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /**
       * Format: date-time
       * @description Updated At
       */
      updatedAt: Date;
      /**
       * @description Deleted
       * @default false
       */
      deleted?: boolean;
      /**
       * @description Instance ID
       * @default 0
       */
      iid?: number;
      /** @description ID */
      id: number | string;
      /** @description Name */
      name: string;
      /** @description Price */
      price: number;
      /** @description Quantity */
      quantity: number;
      /** @description Amount */
      amount: number;
      orderId: number | string;
    };
    'a-image.dto.imageUploadResponse': {
      id: number | string;
      filename?: string | undefined;
      contentType?: string | undefined;
      size?: number | undefined;
      width?: number | undefined;
      height?: number | undefined;
      public?: boolean | undefined;
      url?: string | undefined;
      signed?: boolean | undefined;
    };
    'a-image.dto.imageUploadBase64Request': {
      imageScene: string;
      filename: string;
      /** @enum {string} */
      mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
      base64: string;
    };
    'a-image.dto.imageUploadPolicyResponse': {
      imageScene: string;
      maxSize?: number | undefined;
      mimeTypes?: string[] | undefined;
      extensions?: string[] | undefined;
      multiple?: boolean | undefined;
      public?: boolean | undefined;
      directUpload?: boolean | undefined;
      processing?: components['schemas']['a-image.dto.imageProcessingOptions_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
    };
    'a-image.dto.imageProcessingOptions_2d063d28bc7243bed02ebd8bddf1212a93c6305b':
      | {
          enableCrop?: boolean | undefined;
          cropAspectRatio?: number | undefined;
          /** @enum {string|null} */
          cropShape?: 'rect' | 'round' | null | undefined;
          resize?: components['schemas']['a-image.dto.imageResizeOptions_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
        }
      | undefined;
    'a-image.dto.imageResizeOptions_2d063d28bc7243bed02ebd8bddf1212a93c6305b':
      | {
          width?: number | undefined;
          height?: number | undefined;
          /** @enum {string|null} */
          fit?: 'scale-down' | 'contain' | 'cover' | 'crop' | 'pad' | null | undefined;
          background?: string | undefined;
          /** @enum {string|null} */
          format?: 'auto' | 'avif' | 'webp' | 'jpeg' | 'png' | null | undefined;
          quality?: number | undefined;
        }
      | undefined;
    'a-image.dto.imageUploadPolicyRequest': {
      imageScene: string;
    };
    'a-image.dto.imageDirectUploadResponse': {
      id: number | string;
      uploadUrl: string;
      filename?: string | undefined;
      public?: boolean | undefined;
    };
    'a-image.dto.imageDirectUploadRequest': {
      imageScene: string;
      filename?: string | undefined;
      size: number;
      mimeType: string;
      contentType?: string | undefined;
      expiry?: string | undefined;
      customId?: string | undefined;
    };
    'a-image.dto.imageDirectUploadFinalizeResponse': {
      id: number | string;
      filename?: string | undefined;
      contentType?: string | undefined;
      size?: number | undefined;
      width?: number | undefined;
      height?: number | undefined;
      public?: boolean | undefined;
      url?: string | undefined;
      signed?: boolean | undefined;
    };
    'a-image.dto.imageDirectUploadFinalizeRequest': {
      imageId: number | string;
    };
    'a-image.dto.imageUploadUrlRequest': {
      imageScene: string;
      /** Format: uri */
      url: string;
      size: number;
      mimeType: string;
      filename?: string | undefined;
      contentType?: string | undefined;
    };
    'a-image.dto.imageTransformOptions_2d063d28bc7243bed02ebd8bddf1212a93c6305b':
      | {
          width?: number | undefined;
          height?: number | undefined;
          /** @enum {string|null} */
          fit?: 'scale-down' | 'contain' | 'cover' | 'crop' | 'pad' | null | undefined;
          /** @enum {string|null} */
          gravity?: 'auto' | 'center' | 'top' | 'bottom' | 'left' | 'right' | null | undefined;
          background?: string | undefined;
          quality?: number | undefined;
          /** @enum {string|null} */
          format?: 'auto' | 'avif' | 'webp' | 'jpeg' | 'png' | null | undefined;
          dpr?: number | undefined;
          rotate?: number | undefined;
          sharpen?: number | undefined;
        }
      | undefined;
    'a-captcha.dto.captchaData': {
      id: string;
      provider: string;
      token?: unknown;
      payload?: unknown;
      /** @enum {string} */
      status?: 'accepted' | 'rejected' | 'unknown' | 'limited';
      serverNow?: number;
      expiresAt?: number;
      resendAt?: number;
      retryAt?: number;
    };
    'a-pay.dto.paymentSessionView': {
      id: number | string;
      /** @enum {string} */
      state:
        | 'created'
        | 'starting'
        | 'requires_action'
        | 'processing'
        | 'succeeded'
        | 'failed'
        | 'cancelled'
        | 'expired';
      providerName: string;
      nextAction?:
        | {
            /** @enum {string} */
            kind: 'redirect';
            /** Format: uri */
            url: string;
          }
        | {
            /** @enum {string} */
            kind: 'embedded';
            clientToken: string;
            publishableConfig?:
              | {
                  [key: string]: string;
                }
              | undefined;
          }
        | {
            /** @enum {string} */
            kind: 'pending';
            retryAfterSeconds?: number | undefined;
          }
        | {
            /** @enum {string} */
            kind: 'completed';
          }
        | undefined;
      amountMinor: number;
      currency: string;
    };
    'commerce-member.dto.addressMineRes': {
      list: components['schemas']['commerce-member.dto.addressMineItem'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'commerce-member.dto.addressMineItem': {
      /** @description ID */
      id: number | string;
      /** @description Recipient Name */
      recipientName: string;
      /** @description Phone */
      phone: string;
      /** @description Country Code */
      countryCode: string;
      /** @description Region */
      region: string;
      /** @description City */
      city: string;
      /** @description Postal Code */
      postalCode: string;
      /** @description Address Line 1 */
      addressLine1: string;
      /** @description Address Line 2 */
      addressLine2?: string | undefined;
    };
    /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
    'CommerceAddressMineQueryPredicate_d3af71cfbdf079447b85b6e1216f5e85916fd9fd':
      | {
          and: components['schemas']['CommerceAddressMineQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceAddressMineQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceAddressMineQueryPredicate'];
        };
    'CommerceAddressMineQueryPredicate':
      | {
          and: components['schemas']['CommerceAddressMineQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceAddressMineQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceAddressMineQueryPredicate'];
        };
    'commerce-member.dto.addressMineView_2d063d28bc7243bed02ebd8bddf1212a93c6305b':
      | {
          /** @description ID */
          id: number | string;
          /** @description Recipient Name */
          recipientName: string;
          /** @description Phone */
          phone: string;
          /** @description Country Code */
          countryCode: string;
          /** @description Region */
          region: string;
          /** @description City */
          city: string;
          /** @description Postal Code */
          postalCode: string;
          /** @description Address Line 1 */
          addressLine1: string;
          /** @description Address Line 2 */
          addressLine2?: string | undefined;
        }
      | undefined;
    'commerce-member.dto.addressMineCreate': {
      /** @description Recipient Name */
      recipientName: string;
      /** @description Phone */
      phone: string;
      /** @description Country Code */
      countryCode: string;
      /** @description Region */
      region: string;
      /** @description City */
      city: string;
      /** @description Postal Code */
      postalCode: string;
      /** @description Address Line 1 */
      addressLine1: string;
      /** @description Address Line 2 */
      addressLine2?: string | undefined;
    };
    'commerce-member.dto.addressMineUpdate': {
      /** @description Recipient Name */
      recipientName: string;
      /** @description Phone */
      phone: string;
      /** @description Country Code */
      countryCode: string;
      /** @description Region */
      region: string;
      /** @description City */
      city: string;
      /** @description Postal Code */
      postalCode: string;
      /** @description Address Line 1 */
      addressLine1: string;
      /** @description Address Line 2 */
      addressLine2?: string | undefined;
    };
    'commerce-member.dto.addressSelectRes': {
      list: components['schemas']['commerce-member.dto.addressSelectResItem'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'commerce-member.dto.addressSelectResItem': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /** @description ID */
      id?: unknown;
      /** @description Recipient Name */
      recipientName: string;
      /** @description Phone */
      phone: string;
      /** @description Country Code */
      countryCode: string;
      /** @description City */
      city: string;
      /** @description Operations */
      _operationsRow?: unknown;
    };
    /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
    'CommerceAddressSelectQueryPredicate_def18399a3bc1ac6e068bee835d0528b6f53ec0c':
      | {
          /** @enum {string} */
          field: 'recipientName';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'phone';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceAddressSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceAddressSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceAddressSelectQueryPredicate'];
        };
    'CommerceAddressSelectQueryPredicate':
      | {
          /** @enum {string} */
          field: 'recipientName';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'phone';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceAddressSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceAddressSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceAddressSelectQueryPredicate'];
        };
    'commerce-member.dto.addressView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_425dbecccd52e19e24888f99e1b1670233afa875':
      | {
          /**
           * Format: date-time
           * @description Created At
           */
          createdAt: Date;
          /**
           * Format: date-time
           * @description Updated At
           */
          updatedAt: Date;
          /** @description ID */
          id: number | string;
          /** @description Recipient Name */
          recipientName: string;
          /** @description Phone */
          phone: string;
          /** @description Country Code */
          countryCode: string;
          /** @description Region */
          region: string;
          /** @description City */
          city: string;
          /** @description Postal Code */
          postalCode: string;
          /** @description Address Line 1 */
          addressLine1: string;
          /** @description Address Line 2 */
          addressLine2?: string | undefined;
        }
      | undefined;
    'home-legal.dto.legalStatus': {
      publication?: components['schemas']['home-legal.dto.legalPublication_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
    };
    'home-legal.dto.legalPublication_2d063d28bc7243bed02ebd8bddf1212a93c6305b':
      | {
          version: string;
        }
      | undefined;
    'home-legal.dto.legalDocumentResult': {
      document: components['schemas']['home-legal.dto.legalDocument'];
    };
    'home-legal.dto.legalDocument': {
      version: string;
      text: string;
    };
    'home-user.dto.accountCurrent': {
      name: string;
      displayName?: string | undefined;
      avatar?: string | undefined;
      locale?: unknown;
      tz?: string | undefined;
      hasSimpleAuth: boolean;
      canSendSetPasswordLink: boolean;
      eligibleEmailMasked?: string | undefined;
    };
    'home-user.dto.accountProfileUpdate': {
      /** @description Display name */
      displayName?: string | undefined;
      /**
       * Avatar
       * @description Absolute HTTP(S) avatar URL or API delivery URL
       */
      avatar?: string | undefined;
      /** @description Locale */
      locale?: string | undefined;
      /** @description Time zone */
      tz?: string | undefined;
    };
    'home-user.dto.accountActivation': {
      token: string;
    };
    'home-user.dto.accountRelogin': {
      requiresRelogin: boolean;
    };
    'home-user.dto.accountPasswordChange': {
      /** @description Current Password */
      currentPassword: string;
      /** @description New Password */
      newPassword: string;
      /** @description Confirm Password */
      passwordConfirm: string;
    };
    'home-user.dto.accountPasswordSetIssue': {
      /** Format: email */
      email: string;
      consumerUrl: string;
    };
    'home-user.dto.accountPasswordSet': {
      token: string;
      /** @description Password */
      newPassword: string;
      /** @description Confirm Password */
      passwordConfirm: string;
    };
    'home-user.dto.accountPasswordResetRequestResult': {
      accepted: boolean;
    };
    'home-user.dto.accountPasswordResetRequest': {
      /** Format: email */
      email: string;
      consumerUrl: string;
      captcha: components['schemas']['a-captcha.dto.captchaVerify_67c39cad0735f2460ecc6bef838440b07c4dcfa9_626802c24df1498cec99aab0854fedf90c9b6dd3_43998cdb3349d6c975ac80a4a27a0c532758260d'];
    };
    'a-captcha.dto.captchaVerify_67c39cad0735f2460ecc6bef838440b07c4dcfa9_626802c24df1498cec99aab0854fedf90c9b6dd3_43998cdb3349d6c975ac80a4a27a0c532758260d': {
      id: string;
      token: string;
    };
    'home-user.dto.accountPasswordReset': {
      token: string;
      /** @description Password */
      newPassword: string;
      /** @description Confirm Password */
      passwordConfirm: string;
    };
    'home-user.dto.passport_2d063d28bc7243bed02ebd8bddf1212a93c6305b':
      | {
          instanceId: number | string | undefined;
          user: components['schemas']['home-user.dto.passportUser'];
          auth: components['schemas']['a-auth.dto.auth'];
          roles: components['schemas']['home-user.entity.role'][];
        }
      | undefined;
    'home-user.dto.passportUser': {
      id: number | string;
      name: string;
      displayName?: string | undefined;
      avatar?: string | undefined;
      email?: string | undefined;
      mobile?: string | undefined;
      activated?: boolean | undefined;
      /**
       * @default active
       * @enum {string}
       */
      accountStatus?: 'active' | 'disabled';
      locale?: unknown;
      tz?: string | undefined;
      anonymous?: boolean | undefined;
    };
    'a-auth.dto.auth': {
      /** @description ID */
      id: number | string;
      profileId: string;
      authProvider?: {
        /** @description ID */
        id: number;
        providerName: string;
        clientName: string;
      };
    };
    'home-user.entity.role': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /**
       * Format: date-time
       * @description Updated At
       */
      updatedAt: Date;
      /**
       * @description Deleted
       * @default false
       */
      deleted?: boolean;
      /**
       * @description Instance ID
       * @default 0
       */
      iid?: number;
      /** @description ID */
      id: number | string;
      /** @description Role Name */
      name: string;
      /** @description Role Title */
      title: string;
      /** @description Role Locales */
      titleLocales?:
        | {
            [key: string]: string;
          }
        | undefined;
      siteIds: string[];
      /**
       * @description MCP Access
       * @default false
       */
      mcpAccess?: boolean;
      /**
       * @description AI Chat Access
       * @default false
       */
      aiChatAccess?: boolean;
      /** @default false */
      builtin?: boolean;
    };
    'home-user.dto.passportJwt': {
      passport: components['schemas']['home-user.dto.passport'];
      jwt: components['schemas']['a-jwt.dto.jwtToken'];
      legalAcceptance?: components['schemas']['home-legal.dto.legalAcceptanceReceipt_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
    };
    'home-user.dto.passport': {
      instanceId: number | string | undefined;
      user: components['schemas']['home-user.dto.passportUser'];
      auth: components['schemas']['a-auth.dto.auth'];
      roles: components['schemas']['home-user.entity.role'][];
    };
    'a-jwt.dto.jwtToken': {
      accessToken: string;
      refreshToken: string;
      expiresIn: number;
    };
    'home-legal.dto.legalAcceptanceReceipt_2d063d28bc7243bed02ebd8bddf1212a93c6305b':
      | {
          legalId: string;
          legalVersion: string;
        }
      | undefined;
    'home-user.dto.register': {
      /** @description User Name */
      username: string;
      /**
       * Format: email
       * @description Email
       */
      email: string;
      consumerUrl: string;
      /** @description Password */
      password: string;
      /** @description Confirm Password */
      passwordConfirm: string;
      captcha: components['schemas']['a-captcha.dto.captchaVerify_67c39cad0735f2460ecc6bef838440b07c4dcfa9_626802c24df1498cec99aab0854fedf90c9b6dd3_43998cdb3349d6c975ac80a4a27a0c532758260d_fe1c0b7987268ac2639aeede8219432bd033f0fb_14b847a76fdc8492b6e6623bdf9c784f9cff9414'];
      legalVersion?: string | undefined;
    };
    /** @description Captcha */
    'a-captcha.dto.captchaVerify_67c39cad0735f2460ecc6bef838440b07c4dcfa9_626802c24df1498cec99aab0854fedf90c9b6dd3_43998cdb3349d6c975ac80a4a27a0c532758260d_fe1c0b7987268ac2639aeede8219432bd033f0fb_14b847a76fdc8492b6e6623bdf9c784f9cff9414': {
      id: string;
      token: string;
    };
    'home-user.dto.pendingSignin': {
      challenge: string;
      version: string;
    };
    'home-user.dto.login': {
      username: string;
      password: string;
      captcha: components['schemas']['a-captcha.dto.captchaVerify_67c39cad0735f2460ecc6bef838440b07c4dcfa9_f73253d699f0fd90b98fded80a123a0a180dbca2_144c29cc01b745c0021a6682766a475fe639fb8f_626802c24df1498cec99aab0854fedf90c9b6dd3_9aa4df25b9311e645e1c9dfbe6b7ece6398da661'];
      legalVersion?: string | undefined;
      browserProof?: string | undefined;
    };
    'a-captcha.dto.captchaVerify_67c39cad0735f2460ecc6bef838440b07c4dcfa9_f73253d699f0fd90b98fded80a123a0a180dbca2_144c29cc01b745c0021a6682766a475fe639fb8f_626802c24df1498cec99aab0854fedf90c9b6dd3_9aa4df25b9311e645e1c9dfbe6b7ece6398da661': {
      id: string;
      token: string;
    };
    'home-user.dto.continueSignin': {
      challenge: string;
      browserProof: string;
      legalVersion: string;
    };
    'commerce-siteadmin.dto.operatorContext': {
      instanceId: string;
      instanceName: string;
      userId: string;
      userName: string;
      displayName?: string | undefined;
    };
    'commerce-promotion.dto.couponMineItem': {
      id: number | string;
      couponCode: string;
      templateName: string;
      /** @enum {string} */
      currency: 'USD';
      discountCents: number;
      minSpendCents: number;
      /** Format: date-time */
      validUntil: Date;
    };
    'commerce-promotion.dto.couponIssue': {
      templateId: number | string;
      userId: number | string;
      correlationId: string;
      reason: string;
    };
    'commerce-promotion.dto.couponTemplateCreate': {
      /** @description Name */
      name: string;
      /**
       * @description Template State
       * @enum {string}
       */
      state: 'draft' | 'active';
      /**
       * @description Currency
       * @enum {string}
       */
      currency: 'USD';
      /** @description Fixed Discount */
      discountCents: number;
      /** @description Minimum Spend */
      minSpendCents: number;
      /**
       * Format: date-time
       * @description Valid From
       */
      validFrom: Date;
      /**
       * Format: date-time
       * @description Valid Until
       */
      validUntil: Date;
      /** @description Total Issue Limit */
      totalIssueLimit?: number | undefined;
      /** @description Total Usage Limit */
      totalUsageLimit?: number | undefined;
      /** @description Per-customer Issue Limit */
      perCustomerIssueLimit?: number | undefined;
      /** @description Description */
      description?: string | undefined;
    };
    'commerce-promotion.dto.couponTemplateSelectRes': {
      list: components['schemas']['commerce-promotion.dto.couponTemplateSelectResItem'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'commerce-promotion.dto.couponTemplateSelectResItem': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /**
       * Format: date-time
       * @description Updated At
       */
      updatedAt: Date;
      /**
       * @description Deleted
       * @default false
       */
      deleted?: boolean;
      /**
       * @description Instance ID
       * @default 0
       */
      iid?: number;
      /** @description ID */
      id: number | string;
      /** @description Name */
      name: string;
      /**
       * @description Template State
       * @enum {string}
       */
      state: 'draft' | 'active' | 'disabled';
      /**
       * @description Currency
       * @enum {string}
       */
      currency: 'USD';
      /** @description Fixed Discount */
      discountCents: number;
      /** @description Minimum Spend */
      minSpendCents: number;
      /**
       * Format: date-time
       * @description Valid From
       */
      validFrom: Date;
      /**
       * Format: date-time
       * @description Valid Until
       */
      validUntil: Date;
      /** @description Total Issue Limit */
      totalIssueLimit?: number | undefined;
      /** @description Total Usage Limit */
      totalUsageLimit?: number | undefined;
      /** @description Per-customer Issue Limit */
      perCustomerIssueLimit?: number | undefined;
      /** @description Issued Count */
      issuedCount: number;
      /** @description Redeemed Count */
      redeemedCount: number;
      /** @description Description */
      description?: string | undefined;
      /** @description Operations */
      _operationsRow?: unknown;
    };
    /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
    'CommerceCouponTemplateSelectQueryPredicate_d61c3f4ef8772e3933d4c79b81df2438f73872d7':
      | {
          /** @enum {string} */
          field: 'name';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceCouponTemplateSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceCouponTemplateSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceCouponTemplateSelectQueryPredicate'];
        };
    'CommerceCouponTemplateSelectQueryPredicate':
      | {
          /** @enum {string} */
          field: 'name';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceCouponTemplateSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceCouponTemplateSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceCouponTemplateSelectQueryPredicate'];
        };
    'commerce-promotion.dto.couponTemplateView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_1d62395e34dfbba135d0cb6c480ac77d9135c4d6':
      | {
          /**
           * Format: date-time
           * @description Created At
           */
          createdAt: Date;
          /**
           * Format: date-time
           * @description Updated At
           */
          updatedAt: Date;
          /**
           * @description Deleted
           * @default false
           */
          deleted?: boolean;
          /**
           * @description Instance ID
           * @default 0
           */
          iid?: number;
          /** @description ID */
          id: number | string;
          /** @description Name */
          name: string;
          /**
           * @description Template State
           * @enum {string}
           */
          state: 'draft' | 'active' | 'disabled';
          /**
           * @description Currency
           * @enum {string}
           */
          currency: 'USD';
          /** @description Fixed Discount */
          discountCents: number;
          /** @description Minimum Spend */
          minSpendCents: number;
          /**
           * Format: date-time
           * @description Valid From
           */
          validFrom: Date;
          /**
           * Format: date-time
           * @description Valid Until
           */
          validUntil: Date;
          /** @description Total Issue Limit */
          totalIssueLimit?: number | undefined;
          /** @description Total Usage Limit */
          totalUsageLimit?: number | undefined;
          /** @description Per-customer Issue Limit */
          perCustomerIssueLimit?: number | undefined;
          /** @description Issued Count */
          issuedCount: number;
          /** @description Redeemed Count */
          redeemedCount: number;
          /** @description Description */
          description?: string | undefined;
        }
      | undefined;
    'commerce-promotion.dto.couponTemplateUpdate': {
      name?: string | undefined;
      /** @enum {string|null} */
      state?: 'draft' | 'active' | 'disabled' | null | undefined;
      description?: string | undefined;
    };
    'commerce-trade.dto.cartView': {
      id?: number | string | undefined;
      items: components['schemas']['commerce-trade.dto.cartItem'][];
    };
    /** @description Cart Item */
    'commerce-trade.dto.cartItem': {
      id: number | string;
      skuId: number | string;
      quantity: number;
      skuCode: string;
      productTitle: string;
      priceCents: number;
      available: number;
    };
    /** @description Add Cart Item */
    'commerce-trade.dto.cartAddItem': {
      /** @description SKU ID */
      skuId: number | string;
      /** @description Quantity */
      quantity: number;
    };
    /** @description Update Cart Item */
    'commerce-trade.dto.cartUpdateItem': {
      /** @description Quantity */
      quantity: number;
    };
    'commerce-trade.dto.checkoutPaymentMethods': {
      items: components['schemas']['commerce-trade.dto.checkoutPaymentMethod'][];
      defaultKey: string;
    };
    'commerce-trade.dto.checkoutPaymentMethod': {
      key: string;
      label: string;
      /** @enum {string} */
      interaction: 'redirect' | 'embedded';
    };
    'commerce-trade.dto.checkoutResult': {
      orderId: number | string;
      paymentAttemptId: number | string;
      paymentSessionId: number | string;
      /** @enum {string} */
      state: 'awaiting_payment' | 'paid' | 'cancelled' | 'expired';
      /** @enum {string} */
      paymentAttemptState: 'created' | 'succeeded' | 'failed' | 'cancelled';
      /** @enum {string} */
      currency: 'USD';
      payableTotalCents: number;
      /** Format: date-time */
      reservationExpiresAt: Date;
    };
    'commerce-trade.dto.checkoutCreate': {
      addressId: number | string;
      couponGrantId?: number | string | undefined;
      correlationId: string;
      providerCandidateKey?: string | undefined;
    };
    'commerce-trade.dto.orderMineRes': {
      list: components['schemas']['commerce-trade.dto.orderSummary'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'commerce-trade.dto.orderSummary': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /** @description ID */
      id: number | string;
      /** @description Order number */
      orderNo: string;
      /** @enum {string} */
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
      /** @enum {string} */
      currency: 'USD';
      /**
       * @description Server-calculated order total after discounts, in integer USD cents. 4599 means USD 45.99.
       * @example 4599
       */
      payableTotalCents: number;
    };
    /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
    'CommerceOrderMineQueryPredicate_0a3ee10c437a1f050c4f2edbd349f1ec006fae28':
      | {
          /** @enum {string} */
          field: 'state';
          /** @enum {string} */
          op: 'eq';
          /** @enum {string} */
          value:
            | 'awaiting_payment'
            | 'paid'
            | 'refund_requested'
            | 'refund_approved'
            | 'refund_rejected'
            | 'shipped'
            | 'refunded'
            | 'cancelled'
            | 'expired';
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceOrderMineQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceOrderMineQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceOrderMineQueryPredicate'];
        };
    'CommerceOrderMineQueryPredicate':
      | {
          /** @enum {string} */
          field: 'state';
          /** @enum {string} */
          op: 'eq';
          /** @enum {string} */
          value:
            | 'awaiting_payment'
            | 'paid'
            | 'refund_requested'
            | 'refund_approved'
            | 'refund_rejected'
            | 'shipped'
            | 'refunded'
            | 'cancelled'
            | 'expired';
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceOrderMineQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceOrderMineQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceOrderMineQueryPredicate'];
        };
    'commerce-trade.dto.orderDetail_2d063d28bc7243bed02ebd8bddf1212a93c6305b':
      | {
          id: number | string;
          /** @description Order number */
          orderNo: string;
          /** @enum {string} */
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
          /** @enum {string} */
          currency: 'USD';
          eligibleSubtotalCents: number;
          discountCents: number;
          payableTotalCents: number;
          /** Format: date-time */
          reservationExpiresAt: Date;
          addressSnapshot: components['schemas']['commerce-trade.dto.orderAddressSnapshot'];
          couponSnapshot?: components['schemas']['commerce-trade.dto.orderCouponSnapshot_fe1c0b7987268ac2639aeede8219432bd033f0fb_2d063d28bc7243bed02ebd8bddf1212a93c6305b_e49fb09a1f19e04c7c2fc9c2181abae62485aa68'];
          shipment?: components['schemas']['commerce-trade.dto.shipmentView_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
          refundRejection?:
            | {
                /** @enum {string} */
                status: 'rejected';
                reason?: string | undefined;
              }
            | undefined;
          lines: {
            id: number | string;
            skuCodeSnapshot: string;
            titleSnapshot: string;
            skuAttributesSnapshot: components['schemas']['commerce-trade.dto.orderLineSkuAttributeSnapshot'][];
            unitPriceCents: number;
            quantity: number;
            lineTotalCents: number;
          }[];
        }
      | undefined;
    'commerce-trade.dto.orderAddressSnapshot': {
      recipientName: string;
      phone: string;
      countryCode: string;
      region: string;
      city: string;
      postalCode: string;
      addressLine1: string;
      addressLine2?: string | undefined;
    };
    /** @description Coupon snapshot */
    'commerce-trade.dto.orderCouponSnapshot_fe1c0b7987268ac2639aeede8219432bd033f0fb_2d063d28bc7243bed02ebd8bddf1212a93c6305b_e49fb09a1f19e04c7c2fc9c2181abae62485aa68':
      | {
          couponGrantId: number | string;
          couponTemplateId: number | string;
          couponCode: string;
          templateName: string;
          /** @enum {string} */
          currency: 'USD';
          fixedDiscountCents: number;
          minSpendCents: number;
          appliedDiscountCents: number;
        }
      | undefined;
    'commerce-trade.dto.shipmentView_2d063d28bc7243bed02ebd8bddf1212a93c6305b':
      | {
          /** @description ID */
          id: number | string;
          carrier: string;
          trackingNumber: string;
          /** Format: date-time */
          shippedAt: Date;
        }
      | undefined;
    'commerce-trade.dto.orderLineSkuAttributeSnapshot': {
      name: string;
      value: string;
    };
    'commerce-trade.dto.refundResult': {
      orderId: number | string;
      refundRequestId: number | string;
      refundAttemptId?: number | string | undefined;
      refundOperationId?: number | string | undefined;
      /** @enum {string} */
      orderState:
        | 'paid'
        | 'shipped'
        | 'refund_requested'
        | 'refund_approved'
        | 'refund_rejected'
        | 'refunded';
      /** @enum {string} */
      refundState: 'requested' | 'approved' | 'rejected' | 'refunded' | 'failed';
      /** @enum {string|null} */
      refundAttemptState?: 'created' | 'succeeded' | 'failed' | null | undefined;
      /** @enum {string} */
      currency: 'USD';
      amountCents: number;
    };
    'commerce-trade.dto.refundRequestCreate': {
      /** @description Reason for refund */
      reason: string;
      idempotencyKey: string;
    };
    'commerce-trade.dto.refundReview': {
      /** @description Decision reason */
      reason: string;
      idempotencyKey: string;
    };
    'commerce-trade.dto.refundRecoveryView': {
      orderId: number | string;
      refundRequestId: number | string;
      refundAttemptId: number | string;
      refundOperationId: number | string;
      providerOperationId: number | string;
      providerName: string;
      /** @enum {string} */
      environment: 'sandbox' | 'live';
      /** @enum {string} */
      refundOperationState:
        | 'created'
        | 'submitting'
        | 'pending'
        | 'succeeded'
        | 'failed'
        | 'cancelled';
      /** @enum {string} */
      providerOperationState:
        | 'created'
        | 'claimed'
        | 'submitted'
        | 'succeeded'
        | 'failed'
        | 'reconciliation_required';
      attemptCount: number;
      providerRefundId?: string | undefined;
      errorCode?: string | undefined;
      errorSummary?: string | undefined;
      /** Format: date-time */
      submittedAt?: Date;
      /** Format: date-time */
      finalizedAt?: Date;
      /** @enum {string} */
      recoveryDisposition:
        | 'none'
        | 'await_webhook'
        | 'reconcile_only'
        | 'query_only'
        | 'retry_same_key';
      recoveryMessage: string;
    };
    'commerce-trade.dto.refundRecoveryAction': {
      reason: string;
      actionIdempotencyKey: string;
      acknowledgeRetryRisk?: boolean | undefined;
    };
    'commerce-trade.dto.shipmentView': {
      /** @description ID */
      id: number | string;
      carrier: string;
      trackingNumber: string;
      /** Format: date-time */
      shippedAt: Date;
    };
    'commerce-trade.dto.orderShip': {
      /** @description Carrier */
      carrier: string;
      /** @description Tracking number */
      trackingNumber: string;
    };
    'commerce-trade.dto.orderSelectRes': {
      list: components['schemas']['commerce-trade.dto.orderSelectResItem'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'commerce-trade.dto.orderSelectResItem': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /** @description ID */
      id: number | string;
      /** @description Order number */
      orderNo: string;
      /**
       * @description Order state
       * @enum {string}
       */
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
      /**
       * Payable total (USD)
       * @description Server-calculated order total after discounts, in integer USD cents. 4599 means USD 45.99.
       * @example 4599
       */
      payableTotalCents: number;
      /**
       * Format: date-time
       * @description Reservation deadline
       */
      reservationExpiresAt: Date;
      /** @description Customer */
      customer?: {
        /** @description ID */
        id: number | string;
        /** @description User Name */
        name: string;
        /** @description Display name */
        displayName?: string | undefined;
        /** @description Avatar */
        avatar?: string | undefined;
      };
      /** @description Operations */
      _operationsRow?: unknown;
    };
    /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
    'CommerceOrderSelectQueryPredicate_970617f292d62839b07db728c1c90b8c567a9fe4':
      | {
          /** @enum {string} */
          field: 'state';
          /** @enum {string} */
          op: 'eq';
          /** @enum {string} */
          value:
            | 'awaiting_payment'
            | 'paid'
            | 'refund_requested'
            | 'refund_approved'
            | 'refund_rejected'
            | 'shipped'
            | 'refunded'
            | 'cancelled'
            | 'expired';
        }
      | {
          /** @enum {string} */
          field: 'state';
          /** @enum {string} */
          op: 'in';
          value: (
            | 'awaiting_payment'
            | 'paid'
            | 'refund_requested'
            | 'refund_approved'
            | 'refund_rejected'
            | 'shipped'
            | 'refunded'
            | 'cancelled'
            | 'expired'
          )[];
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceOrderSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceOrderSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceOrderSelectQueryPredicate'];
        };
    'CommerceOrderSelectQueryPredicate':
      | {
          /** @enum {string} */
          field: 'state';
          /** @enum {string} */
          op: 'eq';
          /** @enum {string} */
          value:
            | 'awaiting_payment'
            | 'paid'
            | 'refund_requested'
            | 'refund_approved'
            | 'refund_rejected'
            | 'shipped'
            | 'refunded'
            | 'cancelled'
            | 'expired';
        }
      | {
          /** @enum {string} */
          field: 'state';
          /** @enum {string} */
          op: 'in';
          value: (
            | 'awaiting_payment'
            | 'paid'
            | 'refund_requested'
            | 'refund_approved'
            | 'refund_rejected'
            | 'shipped'
            | 'refunded'
            | 'cancelled'
            | 'expired'
          )[];
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceOrderSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceOrderSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceOrderSelectQueryPredicate'];
        };
    'commerce-trade.dto.orderView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_944e70e44ec7a38c146b67cda562eb6ee61826b4':
      | {
          /**
           * Format: date-time
           * @description Created At
           */
          createdAt: Date;
          /**
           * Format: date-time
           * @description Updated At
           */
          updatedAt: Date;
          /** @description ID */
          id: number | string;
          /** @description Order number */
          orderNo: string;
          addressSnapshot: components['schemas']['commerce-trade.dto.orderAdminAddressSnapshot_3ef354592140f491a3551db638de98ee02f3aab6_577488697b683983fb5c0523a806c0dc7de6f38c_9e664a691f49cd5dcbd2ed05f27eea5c1d93be38'];
          couponSnapshot?: components['schemas']['commerce-trade.dto.orderCouponSnapshot_fe1c0b7987268ac2639aeede8219432bd033f0fb_2d063d28bc7243bed02ebd8bddf1212a93c6305b_e49fb09a1f19e04c7c2fc9c2181abae62485aa68'];
          /** @description Order state */
          state?: unknown;
          /** @description Currency */
          currency?: unknown;
          /**
           * Eligible subtotal (USD)
           * @description Subtotal eligible for discounts, in integer USD cents.
           * @example 5099
           */
          eligibleSubtotalCents: number;
          /**
           * Discount (USD)
           * @description Applied order discount in integer USD cents.
           * @example 500
           */
          discountCents: number;
          /**
           * Payable total (USD)
           * @description Server-calculated order total after discounts, in integer USD cents. 4599 means USD 45.99.
           * @example 4599
           */
          payableTotalCents: number;
          /**
           * Format: date-time
           * @description Reservation deadline
           */
          reservationExpiresAt: Date;
          /** @description Purchased lines */
          lines: unknown[];
          shipment?: {
            /** @description ID */
            id: number | string;
            carrier: string;
            trackingNumber: string;
            /** Format: date-time */
            shippedAt: Date;
          };
          _lines?: components['schemas']['commerce-trade.dto.orderAdminLineResItem'][] | undefined;
        }
      | undefined;
    'commerce-trade.dto.orderAdminAddressSnapshot_3ef354592140f491a3551db638de98ee02f3aab6_577488697b683983fb5c0523a806c0dc7de6f38c_9e664a691f49cd5dcbd2ed05f27eea5c1d93be38': {
      recipientName: string;
      phone: string;
      countryCode: string;
      region: string;
      city: string;
      postalCode: string;
      addressLine1: string;
      addressLine2?: string | undefined;
    };
    'commerce-trade.dto.orderAdminLineResItem': {
      /** @description ID */
      id: number | string;
      /** @description SKU code */
      skuCodeSnapshot: string;
      /** @description Product title */
      titleSnapshot: string;
      /** @description SKU attributes */
      skuAttributesSnapshot: components['schemas']['commerce-trade.dto.orderLineSkuAttributeSnapshot'][];
      /**
       * Unit price (USD)
       * @description Unit price captured for the order line, in integer USD cents.
       * @example 2549
       */
      unitPriceCents: number;
      /** @description Quantity */
      quantity: number;
      /**
       * Eligible subtotal (USD)
       * @description Subtotal eligible for discounts, in integer USD cents.
       * @example 5098
       */
      eligibleSubtotalCents: number;
      /**
       * Line total (USD)
       * @description Total captured for the order line, in integer USD cents.
       * @example 5098
       */
      lineTotalCents: number;
    };
    'commerce-trade.dto.stockAuditSelectRes': {
      list: components['schemas']['commerce-trade.dto.stockAuditSelectResItem'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'commerce-trade.dto.stockAuditSelectResItem': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /** @description ID */
      id?: unknown;
      /** @description SKU ID */
      skuId: number | string;
      /**
       * @description Stock Operation
       * @enum {string}
       */
      operation: 'adjust' | 'reserve' | 'consume' | 'release' | 'restore';
      /** @description Delta */
      delta: number;
      sku?: components['schemas']['commerce-trade.dto.stockSkuRef_2d063d28bc7243bed02ebd8bddf1212a93c6305b_1816ff740d81c738ec055c7038bbd93beb9405a7_1e820476987d0f2c1bdfcf191436842ebed36849'];
      /** @description Operations */
      _operationsRow?: unknown;
    };
    'commerce-trade.dto.stockSkuRef_2d063d28bc7243bed02ebd8bddf1212a93c6305b_1816ff740d81c738ec055c7038bbd93beb9405a7_1e820476987d0f2c1bdfcf191436842ebed36849':
      | {
          id: number | string;
          code: string;
        }
      | undefined;
    /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
    'CommerceStockAuditSelectQueryPredicate_315e8d6d9ad8bb6d178d9b6f1f6c51e7ffcf7b76':
      | {
          /** @enum {string} */
          field: 'skuId';
          /** @enum {string} */
          op: 'eq';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceStockAuditSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceStockAuditSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceStockAuditSelectQueryPredicate'];
        };
    'CommerceStockAuditSelectQueryPredicate':
      | {
          /** @enum {string} */
          field: 'skuId';
          /** @enum {string} */
          op: 'eq';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceStockAuditSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceStockAuditSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceStockAuditSelectQueryPredicate'];
        };
    'commerce-trade.dto.stockAuditView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_425dbecccd52e19e24888f99e1b1670233afa875':
      | {
          /**
           * Format: date-time
           * @description Created At
           */
          createdAt: Date;
          /**
           * Format: date-time
           * @description Updated At
           */
          updatedAt: Date;
          /** @description ID */
          id: number | string;
          /** @description Stock Balance ID */
          stockBalanceId: number | string;
          /** @description SKU ID */
          skuId: number | string;
          /** @description Stock Reservation ID */
          stockReservationId?: number | string | undefined;
          /** @description Actor ID */
          actorId?: number | string | undefined;
          /**
           * @description Stock Operation
           * @enum {string}
           */
          operation: 'adjust' | 'reserve' | 'consume' | 'release' | 'restore';
          /** @description Delta */
          delta: number;
          /** @description Reason */
          reason: string;
          /** @description Correlation ID */
          correlationId: string;
          /** @description Prior On Hand */
          priorOnHand: number;
          /** @description Prior Reserved */
          priorReserved: number;
          /** @description Prior Available */
          priorAvailable: number;
          /** @description On Hand */
          onHand: number;
          /** @description Reserved */
          reserved: number;
          /** @description Available */
          available: number;
          sku?: components['schemas']['commerce-trade.dto.stockSkuRef_2d063d28bc7243bed02ebd8bddf1212a93c6305b_1816ff740d81c738ec055c7038bbd93beb9405a7_1e820476987d0f2c1bdfcf191436842ebed36849'];
        }
      | undefined;
    'commerce-trade.entity.stockBalance': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /**
       * Format: date-time
       * @description Updated At
       */
      updatedAt: Date;
      /**
       * @description Deleted
       * @default false
       */
      deleted?: boolean;
      /**
       * @description Instance ID
       * @default 0
       */
      iid?: number;
      /** @description ID */
      id: number | string;
      /** @description SKU ID */
      skuId: number | string;
      /** @description On Hand */
      onHand: number;
      /** @description Reserved */
      reserved: number;
      /** @description Available */
      available: number;
    };
    /** @description Adjust Stock */
    'commerce-trade.dto.stockAdjust_547d396d7d4e6779b11e00d9c0dcffd2672390ab': {
      /** @description SKU ID */
      skuId: number | string;
      /** @description Delta */
      delta: number;
      /** @description Reason */
      reason: string;
      /** @description Correlation ID */
      correlationId: string;
    };
    'commerce-trade.dto.stockBalanceSelectRes': {
      list: components['schemas']['commerce-trade.dto.stockBalanceSelectResItem'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'commerce-trade.dto.stockBalanceSelectResItem': {
      /** @description ID */
      id?: unknown;
      /** @description SKU ID */
      skuId: number | string;
      /** @description On Hand */
      onHand: number;
      /** @description Reserved */
      reserved: number;
      /** @description Available */
      available: number;
      sku?: components['schemas']['commerce-trade.dto.stockSkuRef_2d063d28bc7243bed02ebd8bddf1212a93c6305b_1816ff740d81c738ec055c7038bbd93beb9405a7_1e820476987d0f2c1bdfcf191436842ebed36849'];
      /** @description Operations */
      _operationsRow?: unknown;
    };
    /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
    'CommerceStockBalanceSelectQueryPredicate_315e8d6d9ad8bb6d178d9b6f1f6c51e7ffcf7b76':
      | {
          /** @enum {string} */
          field: 'skuId';
          /** @enum {string} */
          op: 'eq';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceStockBalanceSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceStockBalanceSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceStockBalanceSelectQueryPredicate'];
        };
    'CommerceStockBalanceSelectQueryPredicate':
      | {
          /** @enum {string} */
          field: 'skuId';
          /** @enum {string} */
          op: 'eq';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceStockBalanceSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceStockBalanceSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceStockBalanceSelectQueryPredicate'];
        };
    'commerce-trade.dto.stockBalanceView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_425dbecccd52e19e24888f99e1b1670233afa875':
      | {
          /**
           * Format: date-time
           * @description Created At
           */
          createdAt: Date;
          /**
           * Format: date-time
           * @description Updated At
           */
          updatedAt: Date;
          /** @description ID */
          id: number | string;
          /** @description SKU ID */
          skuId: number | string;
          /** @description On Hand */
          onHand: number;
          /** @description Reserved */
          reserved: number;
          /** @description Available */
          available: number;
          sku?: components['schemas']['commerce-trade.dto.stockSkuRef_2d063d28bc7243bed02ebd8bddf1212a93c6305b_1816ff740d81c738ec055c7038bbd93beb9405a7_1e820476987d0f2c1bdfcf191436842ebed36849'];
        }
      | undefined;
    'commerce-catalog.dto.categoryCreate': {
      /** @description Name */
      name: string;
      /** @description Parent category */
      parentId?: number | string | undefined;
      /**
       * @description Published
       * @default false
       */
      published?: boolean;
      /** @description Description */
      description?: string | undefined;
    };
    'commerce-catalog.dto.categorySelectRes': {
      list: components['schemas']['commerce-catalog.dto.categorySelectResItem'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'commerce-catalog.dto.categorySelectResItem': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /**
       * Format: date-time
       * @description Updated At
       */
      updatedAt: Date;
      /**
       * @description Deleted
       * @default false
       */
      deleted?: boolean;
      /**
       * @description Instance ID
       * @default 0
       */
      iid?: number;
      /** @description ID */
      id: number | string;
      /** @description Name */
      name: string;
      /** @description Parent category */
      parentId?: number | string | undefined;
      /**
       * @description Published
       * @default false
       */
      published?: boolean;
      /** @description Description */
      description?: string | undefined;
      parent?: {
        /** @description ID */
        id: number | string;
        /** @description Name */
        name: string;
      };
      /** @description Operations */
      _operationsRow?: unknown;
    };
    /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
    'CommerceCategorySelectQueryPredicate_d61c3f4ef8772e3933d4c79b81df2438f73872d7':
      | {
          /** @enum {string} */
          field: 'name';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceCategorySelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceCategorySelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceCategorySelectQueryPredicate'];
        };
    'CommerceCategorySelectQueryPredicate':
      | {
          /** @enum {string} */
          field: 'name';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceCategorySelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceCategorySelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceCategorySelectQueryPredicate'];
        };
    'commerce-catalog.dto.categoryView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_425dbecccd52e19e24888f99e1b1670233afa875':
      | {
          /**
           * Format: date-time
           * @description Created At
           */
          createdAt: Date;
          /**
           * Format: date-time
           * @description Updated At
           */
          updatedAt: Date;
          /**
           * @description Deleted
           * @default false
           */
          deleted?: boolean;
          /**
           * @description Instance ID
           * @default 0
           */
          iid?: number;
          /** @description ID */
          id: number | string;
          /** @description Name */
          name: string;
          /** @description Parent category */
          parentId?: number | string | undefined;
          /**
           * @description Published
           * @default false
           */
          published?: boolean;
          /** @description Description */
          description?: string | undefined;
          parent?: {
            /** @description ID */
            id: number | string;
            /** @description Name */
            name: string;
          };
        }
      | undefined;
    'commerce-catalog.dto.categoryUpdate': {
      /** @description Name */
      name: string;
      /** @description Parent category */
      parentId?: number | string | undefined;
      /**
       * @description Published
       * @default false
       */
      published?: boolean;
      /** @description Description */
      description?: string | undefined;
    };
    /** @description Create product */
    'commerce-catalog.dto.productCreate': {
      /** @description Product title */
      title: string;
      /** @description Category */
      categoryId: number | string;
      /**
       * @description Published
       * @default false
       */
      published?: boolean;
      /** @description Description */
      description?: string | undefined;
      productContentForm?: {
        /** @description Product description (Markdown) */
        descriptionMarkdown?: string | undefined;
      };
    };
    'commerce-catalog.dto.productSelectRes': {
      list: components['schemas']['commerce-catalog.dto.productSelectResItem'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'commerce-catalog.dto.productSelectResItem': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /**
       * Format: date-time
       * @description Updated At
       */
      updatedAt: Date;
      /**
       * @description Deleted
       * @default false
       */
      deleted?: boolean;
      /**
       * @description Instance ID
       * @default 0
       */
      iid?: number;
      /** @description ID */
      id: number | string;
      /** @description Product title */
      title: string;
      /** @description Category */
      categoryId: number | string;
      /**
       * @description Published
       * @default false
       */
      published?: boolean;
      /** @description Description */
      description?: string | undefined;
      category?: {
        /** @description ID */
        id: number | string;
        /** @description Name */
        name: string;
        /**
         * @description Published
         * @default false
         */
        published?: boolean;
      };
      /** @description Operations */
      _operationsRow?: unknown;
    };
    /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
    'CommerceProductSelectQueryPredicate_03426885e7632f969a0370d0e9649a1932575f69':
      | {
          /** @enum {string} */
          field: 'title';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceProductSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceProductSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceProductSelectQueryPredicate'];
        };
    'CommerceProductSelectQueryPredicate':
      | {
          /** @enum {string} */
          field: 'title';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceProductSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceProductSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceProductSelectQueryPredicate'];
        };
    'commerce-catalog.dto.productPublicSelectRes': {
      list: components['schemas']['commerce-catalog.dto.productPublic'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'commerce-catalog.dto.productPublic': {
      id: number | string;
      /** @description Product title */
      title: string;
      /** @description Description */
      description?: string | undefined;
      /** @description Category */
      categoryId: number | string;
      /** @description Name */
      categoryName: string;
      /** @description Price (cents) */
      priceCents: number;
      /** @description Available */
      available: number;
      skuAvailables: components['schemas']['commerce-catalog.dto.productPublicSku'][];
    };
    'commerce-catalog.dto.productPublicSku': {
      id: number | string;
      /** @description SKU code */
      code: string;
      /** @description Price (cents) */
      priceCents: number;
      /** @description Available */
      available: number;
    };
    'commerce-catalog.dto.productPublicDetail_2d063d28bc7243bed02ebd8bddf1212a93c6305b':
      | {
          id: number | string;
          /** @description Product title */
          title: string;
          /** @description Description */
          description?: string | undefined;
          /** @description Category */
          categoryId: number | string;
          /** @description Name */
          categoryName: string;
          /** @description Price (cents) */
          priceCents: number;
          /** @description Available */
          available: number;
          skuAvailables: components['schemas']['commerce-catalog.dto.productPublicDetailSku'][];
          /** @description Product description (HTML) */
          descriptionHtml?: string | undefined;
        }
      | undefined;
    'commerce-catalog.dto.productPublicDetailSku': {
      id: number | string;
      /** @description SKU code */
      code: string;
      /** @description Price (cents) */
      priceCents: number;
      /** @description Available */
      available: number;
      specificationValues: string[];
    };
    /** @description Product details */
    'commerce-catalog.dto.productView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_ee5cd700842cfa626e9928e6fdd5fe966dc0ee0c':
      | {
          /**
           * Format: date-time
           * @description Created At
           */
          createdAt: Date;
          /**
           * Format: date-time
           * @description Updated At
           */
          updatedAt: Date;
          /**
           * @description Deleted
           * @default false
           */
          deleted?: boolean;
          /**
           * @description Instance ID
           * @default 0
           */
          iid?: number;
          /** @description ID */
          id: number | string;
          /** @description Product title */
          title: string;
          /** @description Category */
          categoryId: number | string;
          /**
           * @description Published
           * @default false
           */
          published?: boolean;
          /** @description Description */
          description?: string | undefined;
          category?: {
            /** @description ID */
            id: number | string;
            /** @description Name */
            name: string;
            /**
             * @description Published
             * @default false
             */
            published?: boolean;
          };
          productContentForm?: {
            /** @description ID */
            id: number | string;
            productId: number | string;
            /** @description Product description (Markdown) */
            descriptionMarkdown?: string | undefined;
          };
          skuMatrix: {
            revision: string;
            configured: boolean;
            dimensions: {
              key: string;
              label: string;
              values: {
                key: string;
                label: string;
              }[];
            }[];
            items: {
              code: string;
              priceCents: number;
              /** @enum {string} */
              lifecycle: 'draft' | 'active' | 'inactive' | 'archived';
              key?: string | undefined;
              id: string | number;
              onHand: number;
              reserved: number;
              available: number;
            }[];
          };
        }
      | undefined;
    /** @description Update product */
    'commerce-catalog.dto.productUpdate': {
      /** @description Product title */
      title: string;
      /** @description Category */
      categoryId: number | string;
      /**
       * @description Published
       * @default false
       */
      published?: boolean;
      /** @description Description */
      description?: string | undefined;
      productContentForm?: {
        /**
         * @description Deleted
         * @default false
         */
        deleted?: boolean | undefined;
        /** @description ID */
        id?: number | string | undefined;
        /** @description Product description (Markdown) */
        descriptionMarkdown?: string | undefined;
      };
      skuMatrix?:
        | {
            revision: string;
            configured: boolean;
            dimensions: {
              key: string;
              label: string;
              values: {
                key: string;
                label: string;
              }[];
            }[];
            items: {
              code: string;
              priceCents: number;
              /** @enum {string} */
              lifecycle: 'draft' | 'active' | 'inactive' | 'archived';
              key?: string | undefined;
              id: string | number;
              onHand: number;
              reserved: number;
              available: number;
            }[];
          }
        | undefined;
      /** @description SKU matrix */
      skuMatrixForm?:
        | {
            revision: string;
            dimensions: {
              key: string;
              label: string;
              values: {
                key: string;
                label: string;
              }[];
            }[];
            items: {
              code: string;
              priceCents: number;
              /** @enum {string} */
              lifecycle: 'draft' | 'active' | 'inactive' | 'archived';
              key: string;
              id?: string | number | undefined;
              stock?:
                | {
                    expectedOnHand: number;
                    targetOnHand: number;
                  }
                | undefined;
            }[];
            removedSkuIds?: (string | number)[] | undefined;
          }
        | undefined;
    };
    'commerce-catalog.dto.skuCreate': {
      /** @description SKU code */
      code: string;
      /** @description Product */
      productId: number | string;
      /** @description Price (cents) */
      priceCents: number;
      /**
       * @description SKU lifecycle
       * @default draft
       * @enum {string}
       */
      lifecycle?: 'draft' | 'active' | 'inactive' | 'archived';
    };
    'commerce-catalog.dto.skuSelectRes': {
      list: components['schemas']['commerce-catalog.dto.skuSelectResItem'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'commerce-catalog.dto.skuSelectResItem': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /**
       * Format: date-time
       * @description Updated At
       */
      updatedAt: Date;
      /**
       * @description Deleted
       * @default false
       */
      deleted?: boolean;
      /**
       * @description Instance ID
       * @default 0
       */
      iid?: number;
      /** @description ID */
      id: number | string;
      /** @description SKU code */
      code: string;
      /** @description Product */
      productId: number | string;
      /** @description Price (cents) */
      priceCents: number;
      /**
       * @description SKU lifecycle
       * @default draft
       * @enum {string}
       */
      lifecycle?: 'draft' | 'active' | 'inactive' | 'archived';
      product?: {
        /** @description ID */
        id: number | string;
        /** @description Product title */
        title: string;
      };
      /** @description Available */
      available: number;
      /** @description Operations */
      _operationsRow?: unknown;
    };
    /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
    'CommerceSkuSelectQueryPredicate_eb5bdf68e6f783d6ca46936f7a2d4c42bc6728dc':
      | {
          /** @enum {string} */
          field: 'code';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceSkuSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceSkuSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceSkuSelectQueryPredicate'];
        };
    'CommerceSkuSelectQueryPredicate':
      | {
          /** @enum {string} */
          field: 'code';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['CommerceSkuSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['CommerceSkuSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['CommerceSkuSelectQueryPredicate'];
        };
    'commerce-catalog.dto.skuView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_425dbecccd52e19e24888f99e1b1670233afa875':
      | {
          /**
           * Format: date-time
           * @description Created At
           */
          createdAt: Date;
          /**
           * Format: date-time
           * @description Updated At
           */
          updatedAt: Date;
          /**
           * @description Deleted
           * @default false
           */
          deleted?: boolean;
          /**
           * @description Instance ID
           * @default 0
           */
          iid?: number;
          /** @description ID */
          id: number | string;
          /** @description SKU code */
          code: string;
          /** @description Product */
          productId: number | string;
          /** @description Price (cents) */
          priceCents: number;
          /**
           * @description SKU lifecycle
           * @default draft
           * @enum {string}
           */
          lifecycle?: 'draft' | 'active' | 'inactive' | 'archived';
          product?: {
            /** @description ID */
            id: number | string;
            /** @description Product title */
            title: string;
          };
        }
      | undefined;
    'commerce-catalog.dto.skuUpdate': {
      /** @description SKU code */
      code: string;
      /** @description Product */
      productId: number | string;
      /** @description Price (cents) */
      priceCents: number;
      /**
       * @description SKU lifecycle
       * @default draft
       * @enum {string}
       */
      lifecycle?: 'draft' | 'active' | 'inactive' | 'archived';
    };
    'a-menu.dto.menus': {
      menus?: components['schemas']['a-menu.dto.menuItem'][] | undefined;
      groups?: components['schemas']['a-menu.dto.menuGroup'][] | undefined;
    };
    'a-menu.dto.menuItem': {
      name: string;
      title?: string | undefined;
      description?: string | undefined;
      icon?: string | undefined;
      order?: number | undefined;
      group?: string | string[] | undefined;
      separator?: boolean | undefined;
      link?: string | undefined;
      external?: boolean | undefined;
      target?: string | undefined;
      meta?: components['schemas']['a-menu.dto.menuItemMeta_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
    };
    'a-menu.dto.menuItemMeta_2d063d28bc7243bed02ebd8bddf1212a93c6305b':
      | {
          params?: unknown;
          query?: unknown;
        }
      | undefined;
    'a-menu.dto.menuGroup': {
      name: string;
      title?: string | undefined;
      description?: string | undefined;
      icon?: string | undefined;
      order?: number | undefined;
      group?: string | string[] | undefined;
      collapsed?: boolean | undefined;
    };
    'a-permission.dto.permissions': {
      roleIds?: (number | string)[] | undefined;
      roleNames?: string[] | undefined;
      actions?:
        | {
            [key: string]:
              | boolean
              | {
                  key: string;
                  allowed: boolean;
                  matcher:
                    | {
                        /** @enum {string} */
                        mode: 'all';
                      }
                    | {
                        /** @enum {string} */
                        mode: 'any';
                        rules: {
                          field: string;
                          values: string[];
                        }[];
                      };
                };
          }
        | undefined;
    };
    'home-base.dto.siteCatalogSelectRes': {
      list: components['schemas']['home-base.dto.siteCatalogSelectResItem'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'home-base.dto.siteCatalogSelectResItem': {
      siteId: string;
      title: string;
    };
    /** @description Add Student Training Record */
    'training-record.dto.recordCreate': {
      /** @description Training Record Name */
      name: string;
      /** @description Student */
      studentId: number | string;
      /** @description Subject Count */
      subjectCount?: number | undefined;
      /** @description Total Score */
      totalScore?: number | undefined;
      /** @description Average Score */
      averageScore?: number | undefined;
      /**
       * Format: date-time
       * @description Training Time
       */
      trainingTime?: Date;
      /** @description Scene Photos */
      sceneImageIds?: (number | string)[] | undefined;
      /** @description Dossier Files */
      dossierFileIds?: (number | string)[] | undefined;
      /** @description Description */
      description?: string | undefined;
      /** @description Student Training Record Details */
      trainingRecordSubjects?:
        | {
            /** @description Subject Name */
            name: string;
            /** @description Subject Score */
            score: number;
            /** @description Description */
            description?: string | undefined;
          }[]
        | undefined;
      _trainingRecordSubjects?:
        | components['schemas']['training-record.dto.detailRecordSubjectResItem'][]
        | undefined;
    };
    'training-record.dto.detailRecordSubjectResItem': {
      /**
       * @description Deleted
       * @default false
       */
      deleted?: boolean;
      /** @description ID */
      id: number | string;
      /** @description Subject Name */
      name: string;
      /** @description Subject Score */
      score: number;
      /** @description Description */
      description?: string | undefined;
      /** @description # */
      _lineNumber?: number | undefined;
      /** @description Operations */
      _operationsRow?: unknown;
    };
    'training-record.dto.recordSelectRes': {
      list: components['schemas']['training-record.dto.recordSelectResItem'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'training-record.dto.recordSelectResItem': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /**
       * Format: date-time
       * @description Updated At
       */
      updatedAt: Date;
      /**
       * @description Deleted
       * @default false
       */
      deleted?: boolean;
      /**
       * @description Instance ID
       * @default 0
       */
      iid?: number;
      /** @description ID */
      id: number | string;
      /** @description Training Record Name */
      name: string;
      /** @description Student */
      studentId: number | string;
      /** @description Subject Count */
      subjectCount?: number | undefined;
      /** @description Total Score */
      totalScore?: number | undefined;
      /** @description Average Score */
      averageScore?: number | undefined;
      /**
       * Format: date-time
       * @description Training Time
       */
      trainingTime?: Date;
      /** @description Scene Photos */
      sceneImageIds?: (number | string)[] | undefined;
      /** @description Dossier Files */
      dossierFileIds?: (number | string)[] | undefined;
      /** @description Description */
      description?: string | undefined;
      student?: {
        /** @description ID */
        id: number | string;
        /** @description Student Name */
        name: string;
      };
      sceneImages?: components['schemas']['a-image.dto.imageView'][] | undefined;
      /** @description Dossier Files */
      dossierFiles?: components['schemas']['a-file.dto.fileView'][] | undefined;
      /** @description Operations */
      _operationsRow?: unknown;
    };
    'a-image.dto.imageView': {
      id: number | string;
      url: string;
      filename?: string | undefined;
      width?: number | undefined;
      height?: number | undefined;
      public?: boolean | undefined;
      /** @default true */
      signed?: boolean;
    };
    'a-file.dto.fileView': {
      id: number | string;
      filename?: string | undefined;
      contentType?: string | undefined;
      size?: number | undefined;
      public?: boolean | undefined;
      /** Format: date-time */
      uploadedAt?: Date;
      downloadUrl: string;
      /** @default true */
      signed?: boolean;
    };
    /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
    'TrainingRecordSelectQueryPredicate_c98d2500213d354338d42ca1caeedb367a4ba2b5':
      | {
          /** @enum {string} */
          field: 'name';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'studentId';
          /** @enum {string} */
          op: 'eq';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'studentName';
          /** @enum {string} */
          op: 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['TrainingRecordSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['TrainingRecordSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['TrainingRecordSelectQueryPredicate'];
        };
    'TrainingRecordSelectQueryPredicate':
      | {
          /** @enum {string} */
          field: 'name';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'studentId';
          /** @enum {string} */
          op: 'eq';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'studentName';
          /** @enum {string} */
          op: 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['TrainingRecordSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['TrainingRecordSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['TrainingRecordSelectQueryPredicate'];
        };
    'training-record.dto.highestScoresBySubjectResItem': {
      /** @description Subject Record ID */
      subjectRecordId: number | string;
      /** @description Subject Name */
      subjectName: string;
      /** @description Subject Score */
      score: number;
      /** @description Training Record ID */
      trainingRecordId: number | string;
      /** @description Training Record Name */
      trainingRecordName: string;
      /**
       * Format: date-time
       * @description Training Time
       */
      trainingTime?: Date;
      /** @description Student ID */
      studentId: number | string;
      /** @description Student Name */
      studentName: string;
    };
    /** @description View Student Training Record */
    'training-record.dto.recordView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_af25dd5e68319a8b4b21ffed2a2341616402cb54':
      | {
          /**
           * Format: date-time
           * @description Created At
           */
          createdAt: Date;
          /**
           * Format: date-time
           * @description Updated At
           */
          updatedAt: Date;
          /**
           * @description Deleted
           * @default false
           */
          deleted?: boolean;
          /**
           * @description Instance ID
           * @default 0
           */
          iid?: number;
          /** @description ID */
          id: number | string;
          /** @description Training Record Name */
          name: string;
          /** @description Student */
          studentId: number | string;
          /** @description Subject Count */
          subjectCount?: number | undefined;
          /** @description Total Score */
          totalScore?: number | undefined;
          /** @description Average Score */
          averageScore?: number | undefined;
          /**
           * Format: date-time
           * @description Training Time
           */
          trainingTime?: Date;
          /** @description Scene Photos */
          sceneImageIds?: (number | string)[] | undefined;
          /** @description Dossier Files */
          dossierFileIds?: (number | string)[] | undefined;
          /** @description Description */
          description?: string | undefined;
          student?: {
            /** @description ID */
            id: number | string;
            /** @description Student Name */
            name: string;
          };
          /** @description Student Training Record Details */
          trainingRecordSubjects: {
            /**
             * @description Deleted
             * @default false
             */
            deleted?: boolean;
            /** @description ID */
            id: number | string;
            /** @description Subject Name */
            name: string;
            /** @description Subject Score */
            score: number;
            /** @description Description */
            description?: string | undefined;
          }[];
          sceneImages?: components['schemas']['a-image.dto.imageView'][] | undefined;
          /** @description Dossier Files */
          dossierFiles?: components['schemas']['a-file.dto.fileView'][] | undefined;
          _trainingRecordSubjects?:
            | components['schemas']['training-record.dto.detailRecordSubjectResItem'][]
            | undefined;
        }
      | undefined;
    /** @description Edit Student Training Record */
    'training-record.dto.recordUpdate': {
      /** @description Training Record Name */
      name: string;
      /** @description Student */
      studentId: number | string;
      /** @description Subject Count */
      subjectCount?: number | undefined;
      /** @description Total Score */
      totalScore?: number | undefined;
      /** @description Average Score */
      averageScore?: number | undefined;
      /**
       * Format: date-time
       * @description Training Time
       */
      trainingTime?: Date;
      /** @description Scene Photos */
      sceneImageIds?: (number | string)[] | undefined;
      /** @description Dossier Files */
      dossierFileIds?: (number | string)[] | undefined;
      /** @description Description */
      description?: string | undefined;
      /** @description Student Training Record Details */
      trainingRecordSubjects?:
        | {
            /**
             * @description Deleted
             * @default false
             */
            deleted?: boolean | undefined;
            /** @description ID */
            id?: number | string | undefined;
            /** @description Subject Name */
            name: string;
            /** @description Subject Score */
            score: number;
            /** @description Description */
            description?: string | undefined;
          }[]
        | undefined;
      _trainingRecordSubjects?:
        | components['schemas']['training-record.dto.detailRecordSubjectResItem'][]
        | undefined;
    };
    /** @description Add Student */
    'training-student.dto.studentCreate': {
      /** @description Student Name */
      name: string;
      /** @description Mobile */
      mobile: string;
      /** @description Student Image */
      imageId?: number | string | undefined;
      /**
       * Training Stage
       * @description 1=Foundation Track; 2=Progress Track; 3=Advanced Workshop
       */
      level: 1 | 2 | 3;
      /** @description Student Training Records */
      trainingRecords?:
        | {
            /** @description Training Record Name */
            name: string;
            /** @description Subject Count */
            subjectCount?: number | undefined;
            /** @description Total Score */
            totalScore?: number | undefined;
            /** @description Average Score */
            averageScore?: number | undefined;
            /**
             * Format: date-time
             * @description Training Time
             */
            trainingTime?: Date;
            /** @description Scene Photos */
            sceneImageIds?: (number | string)[] | undefined;
            /** @description Dossier Files */
            dossierFileIds?: (number | string)[] | undefined;
            /** @description Description */
            description?: string | undefined;
            /** @description Student Training Record Details */
            trainingRecordSubjects?:
              | {
                  /** @description Subject Name */
                  name: string;
                  /** @description Subject Score */
                  score: number;
                  /** @description Description */
                  description?: string | undefined;
                }[]
              | undefined;
            sceneImages?:
              | {
                  id?: number | string | undefined;
                  url?: string | undefined;
                  filename?: string | undefined;
                  width?: number | undefined;
                  height?: number | undefined;
                  public?: boolean | undefined;
                  /** @default true */
                  signed?: boolean | undefined;
                }[]
              | undefined;
            /** @description Dossier Files */
            dossierFiles?:
              | {
                  id?: number | string | undefined;
                  filename?: string | undefined;
                  contentType?: string | undefined;
                  size?: number | undefined;
                  public?: boolean | undefined;
                  /** Format: date-time */
                  uploadedAt?: Date;
                  downloadUrl?: string | undefined;
                  /** @default true */
                  signed?: boolean | undefined;
                }[]
              | undefined;
            _trainingRecordSubjects?:
              | components['schemas']['training-record.dto.detailRecordSubjectResItem'][]
              | undefined;
          }[]
        | undefined;
      content?: {
        /** @description Description Markdown */
        descriptionMarkdown?: string | undefined;
      };
      _trainingRecords?:
        | components['schemas']['training-student.dto.detailRecordResItem'][]
        | undefined;
    };
    'training-student.dto.detailRecordResItem': {
      /**
       * @description Deleted
       * @default false
       */
      deleted?: boolean;
      /** @description ID */
      id: number | string;
      /** @description Training Record Name */
      name: string;
      /** @description Subject Count */
      subjectCount?: number | undefined;
      /** @description Total Score */
      totalScore?: number | undefined;
      /** @description Average Score */
      averageScore?: number | undefined;
      /**
       * Format: date-time
       * @description Training Time
       */
      trainingTime?: Date;
      /** @description Scene Photos */
      sceneImageIds?: (number | string)[] | undefined;
      /** @description Dossier Files */
      dossierFileIds?: (number | string)[] | undefined;
      /** @description Description */
      description?: string | undefined;
      /** @description Student Training Record Details */
      trainingRecordSubjects?: unknown;
      sceneImages?:
        | {
            id?: number | string | undefined;
            url?: string | undefined;
            filename?: string | undefined;
            width?: number | undefined;
            height?: number | undefined;
            public?: boolean | undefined;
            /** @default true */
            signed?: boolean | undefined;
          }[]
        | undefined;
      /** @description Dossier Files */
      dossierFiles?:
        | {
            id?: number | string | undefined;
            filename?: string | undefined;
            contentType?: string | undefined;
            size?: number | undefined;
            public?: boolean | undefined;
            /** Format: date-time */
            uploadedAt?: Date;
            downloadUrl?: string | undefined;
            /** @default true */
            signed?: boolean | undefined;
          }[]
        | undefined;
      /** @description # */
      _lineNumber?: number | undefined;
      /** @description Operations */
      _operationsRow?: unknown;
    };
    'training-student.dto.studentSelectRes': {
      list: components['schemas']['training-student.dto.studentSelectResItem'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'training-student.dto.studentSelectResItem': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /**
       * Format: date-time
       * @description Updated At
       */
      updatedAt: Date;
      /**
       * @description Deleted
       * @default false
       */
      deleted?: boolean;
      /**
       * @description Instance ID
       * @default 0
       */
      iid?: number;
      /** @description ID */
      id: number | string;
      /** @description Student Name */
      name: string;
      /** @description Mobile */
      mobile: string;
      /** @description Student Image */
      imageId?: number | string | undefined;
      /**
       * Training Stage
       * @description 1=Foundation Track; 2=Progress Track; 3=Advanced Workshop
       */
      level: 1 | 2 | 3;
      image?: components['schemas']['a-image.dto.imageView_a83c3e638bca4b30ec8675860cdc52d66f6a16d1_2d063d28bc7243bed02ebd8bddf1212a93c6305b_efb37794d7c03c65122279f90d79919f009c34e5_1816ff740d81c738ec055c7038bbd93beb9405a7_537cd6552a384183a9457fb6a920bbae337277f6'];
      /** @description Operations */
      _operationsRow?: unknown;
    };
    'a-image.dto.imageView_a83c3e638bca4b30ec8675860cdc52d66f6a16d1_2d063d28bc7243bed02ebd8bddf1212a93c6305b_efb37794d7c03c65122279f90d79919f009c34e5_1816ff740d81c738ec055c7038bbd93beb9405a7_537cd6552a384183a9457fb6a920bbae337277f6':
      | {
          id: number | string;
          url: string;
          filename?: string | undefined;
          width?: number | undefined;
          height?: number | undefined;
          public?: boolean | undefined;
          /** @default true */
          signed?: boolean;
        }
      | undefined;
    /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
    'TrainingStudentSelectQueryPredicate_54a0ebee845ee3c6d712254a18e29643b04fc4cd':
      | {
          /** @enum {string} */
          field: 'id';
          /** @enum {string} */
          op: 'eq';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'id';
          /** @enum {string} */
          op: 'in';
          value: string[];
        }
      | {
          /** @enum {string} */
          field: 'name';
          /** @enum {string} */
          op: 'eq' | 'containsI' | 'startsWith';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'level';
          /** @enum {string} */
          op: 'eq' | 'gte';
          value: 1 | 2 | 3;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          /** @enum {string} */
          relation: 'trainingRecords';
          /** @enum {string} */
          op: 'exists' | 'notExists';
          where?: components['schemas']['TrainingStudentSelecttrainingRecordsPredicate'];
        }
      | {
          and: components['schemas']['TrainingStudentSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['TrainingStudentSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['TrainingStudentSelectQueryPredicate'];
        };
    'TrainingStudentSelecttrainingRecordsPredicate':
      | {
          /** @enum {string} */
          field: 'name';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'subjectCount';
          /** @enum {string} */
          op: 'eq' | 'gte' | 'lte';
          value: number;
        }
      | {
          /** @enum {string} */
          field: 'totalScore';
          /** @enum {string} */
          op: 'eq' | 'gte' | 'lte';
          value: number;
        }
      | {
          /** @enum {string} */
          field: 'averageScore';
          /** @enum {string} */
          op: 'eq' | 'gte' | 'lte';
          value: number;
        }
      | {
          /** @enum {string} */
          field: 'trainingTime';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['TrainingStudentSelecttrainingRecordsPredicate'][];
        }
      | {
          or: components['schemas']['TrainingStudentSelecttrainingRecordsPredicate'][];
        }
      | {
          not: components['schemas']['TrainingStudentSelecttrainingRecordsPredicate'];
        };
    'TrainingStudentSelectQueryPredicate':
      | {
          /** @enum {string} */
          field: 'id';
          /** @enum {string} */
          op: 'eq';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'id';
          /** @enum {string} */
          op: 'in';
          value: string[];
        }
      | {
          /** @enum {string} */
          field: 'name';
          /** @enum {string} */
          op: 'eq' | 'containsI' | 'startsWith';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'level';
          /** @enum {string} */
          op: 'eq' | 'gte';
          value: 1 | 2 | 3;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          /** @enum {string} */
          relation: 'trainingRecords';
          /** @enum {string} */
          op: 'exists' | 'notExists';
          where?: components['schemas']['TrainingStudentSelecttrainingRecordsPredicate'];
        }
      | {
          and: components['schemas']['TrainingStudentSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['TrainingStudentSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['TrainingStudentSelectQueryPredicate'];
        };
    'training-student.dto.studentGroupResItem': {
      /**
       * Training Stage
       * @description 1=Foundation Track; 2=Progress Track; 3=Advanced Workshop
       */
      level?: 1 | 2 | 3 | undefined;
      count_all?: string | undefined;
      count_imageId?: string | undefined;
    };
    'training-student.dto.studentAggregateRes': {
      count_all?: string | undefined;
      count_imageId?: string | undefined;
    };
    /** @description View Student */
    'training-student.dto.studentView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_224b9a806e560db154f60602675e30f96d6b84d4':
      | {
          /**
           * Format: date-time
           * @description Created At
           */
          createdAt: Date;
          /**
           * Format: date-time
           * @description Updated At
           */
          updatedAt: Date;
          /**
           * @description Deleted
           * @default false
           */
          deleted?: boolean;
          /**
           * @description Instance ID
           * @default 0
           */
          iid?: number;
          /** @description ID */
          id: number | string;
          /** @description Student Name */
          name: string;
          /** @description Mobile */
          mobile: string;
          /** @description Student Image */
          imageId?: number | string | undefined;
          /**
           * Training Stage
           * @description 1=Foundation Track; 2=Progress Track; 3=Advanced Workshop
           */
          level: 1 | 2 | 3;
          /** @description Student Training Records */
          trainingRecords: {
            /**
             * @description Deleted
             * @default false
             */
            deleted?: boolean;
            /** @description ID */
            id: number | string;
            /** @description Training Record Name */
            name: string;
            /** @description Subject Count */
            subjectCount?: number | undefined;
            /** @description Total Score */
            totalScore?: number | undefined;
            /** @description Average Score */
            averageScore?: number | undefined;
            /**
             * Format: date-time
             * @description Training Time
             */
            trainingTime?: Date;
            /** @description Scene Photos */
            sceneImageIds?: (number | string)[] | undefined;
            /** @description Dossier Files */
            dossierFileIds?: (number | string)[] | undefined;
            /** @description Description */
            description?: string | undefined;
            /** @description Student Training Record Details */
            trainingRecordSubjects: {
              /**
               * @description Deleted
               * @default false
               */
              deleted?: boolean;
              /** @description ID */
              id: number | string;
              /** @description Subject Name */
              name: string;
              /** @description Subject Score */
              score: number;
              /** @description Description */
              description?: string | undefined;
            }[];
            sceneImages?:
              | {
                  id?: number | string | undefined;
                  url?: string | undefined;
                  filename?: string | undefined;
                  width?: number | undefined;
                  height?: number | undefined;
                  public?: boolean | undefined;
                  /** @default true */
                  signed?: boolean | undefined;
                }[]
              | undefined;
            /** @description Dossier Files */
            dossierFiles?:
              | {
                  id?: number | string | undefined;
                  filename?: string | undefined;
                  contentType?: string | undefined;
                  size?: number | undefined;
                  public?: boolean | undefined;
                  /** Format: date-time */
                  uploadedAt?: Date;
                  downloadUrl?: string | undefined;
                  /** @default true */
                  signed?: boolean | undefined;
                }[]
              | undefined;
            _trainingRecordSubjects?:
              | components['schemas']['training-record.dto.detailRecordSubjectResItem'][]
              | undefined;
          }[];
          content?: {
            /** @description Description Markdown */
            descriptionMarkdown?: string | undefined;
          };
          image?: components['schemas']['a-image.dto.imageView_a83c3e638bca4b30ec8675860cdc52d66f6a16d1_2d063d28bc7243bed02ebd8bddf1212a93c6305b_efb37794d7c03c65122279f90d79919f009c34e5_1816ff740d81c738ec055c7038bbd93beb9405a7_537cd6552a384183a9457fb6a920bbae337277f6'];
          _trainingRecords?:
            | components['schemas']['training-student.dto.detailRecordResItem'][]
            | undefined;
          _descriptionMarkdown?: string | undefined;
        }
      | undefined;
    /** @description Edit Student */
    'training-student.dto.studentUpdate': {
      /** @description Student Name */
      name: string;
      /** @description Mobile */
      mobile: string;
      /** @description Student Image */
      imageId?: number | string | undefined;
      /**
       * Training Stage
       * @description 1=Foundation Track; 2=Progress Track; 3=Advanced Workshop
       */
      level: 1 | 2 | 3;
      /** @description Student Training Records */
      trainingRecords?:
        | {
            /**
             * @description Deleted
             * @default false
             */
            deleted?: boolean | undefined;
            /** @description ID */
            id?: number | string | undefined;
            /** @description Training Record Name */
            name: string;
            /** @description Subject Count */
            subjectCount?: number | undefined;
            /** @description Total Score */
            totalScore?: number | undefined;
            /** @description Average Score */
            averageScore?: number | undefined;
            /**
             * Format: date-time
             * @description Training Time
             */
            trainingTime?: Date;
            /** @description Scene Photos */
            sceneImageIds?: (number | string)[] | undefined;
            /** @description Dossier Files */
            dossierFileIds?: (number | string)[] | undefined;
            /** @description Description */
            description?: string | undefined;
            /** @description Student Training Record Details */
            trainingRecordSubjects?:
              | {
                  /**
                   * @description Deleted
                   * @default false
                   */
                  deleted?: boolean | undefined;
                  /** @description ID */
                  id?: number | string | undefined;
                  /** @description Subject Name */
                  name: string;
                  /** @description Subject Score */
                  score: number;
                  /** @description Description */
                  description?: string | undefined;
                }[]
              | undefined;
            sceneImages?:
              | {
                  id?: number | string | undefined;
                  url?: string | undefined;
                  filename?: string | undefined;
                  width?: number | undefined;
                  height?: number | undefined;
                  public?: boolean | undefined;
                  /** @default true */
                  signed?: boolean | undefined;
                }[]
              | undefined;
            /** @description Dossier Files */
            dossierFiles?:
              | {
                  id?: number | string | undefined;
                  filename?: string | undefined;
                  contentType?: string | undefined;
                  size?: number | undefined;
                  public?: boolean | undefined;
                  /** Format: date-time */
                  uploadedAt?: Date;
                  downloadUrl?: string | undefined;
                  /** @default true */
                  signed?: boolean | undefined;
                }[]
              | undefined;
            _trainingRecordSubjects?:
              | components['schemas']['training-record.dto.detailRecordSubjectResItem'][]
              | undefined;
          }[]
        | undefined;
      content?: {
        /**
         * @description Deleted
         * @default false
         */
        deleted?: boolean | undefined;
        /** @description ID */
        id?: number | string | undefined;
        /** @description Description Markdown */
        descriptionMarkdown?: string | undefined;
      };
      _trainingRecords?:
        | components['schemas']['training-student.dto.detailRecordResItem'][]
        | undefined;
    };
    'training-student.dto.studentSummary_2d063d28bc7243bed02ebd8bddf1212a93c6305b':
      | {
          /** @description ID */
          id: number | string;
          /** @description Student Name */
          name: string;
          /** @description Mobile */
          mobile: string;
          /**
           * Training Stage
           * @description 1=Foundation Track; 2=Progress Track; 3=Advanced Workshop
           */
          level: 1 | 2 | 3;
          /** @description Description */
          descriptionMarkdown?: string | undefined;
          /** @description Description HTML */
          descriptionHtml?: string | undefined;
          /** @description Level Title */
          levelTitle: string;
          /** @description Description Length */
          descriptionLength: number;
          /** @description Summary */
          summaryText: string;
        }
      | undefined;
    'training-student.dto.studentDeleteBulk': {
      ids: (number | string)[];
    };
    'a-layoutprofile.dto.layoutProfile_2d063d28bc7243bed02ebd8bddf1212a93c6305b':
      | {
          /** @enum {number} */
          version: 1;
          schemaFingerprint?: string | undefined;
          columns: {
            key: string;
            visible: true | false;
            width: 'auto' | number;
          }[];
        }
      | undefined;
    'a-layoutprofile.dto.layoutProfile': {
      /** @enum {number} */
      version: 1;
      schemaFingerprint?: string | undefined;
      columns: {
        key: string;
        visible: true | false;
        width: 'auto' | number;
      }[];
    };
    'a-layoutprofile.dto.layoutProfileSave': {
      layoutKey: string;
      profile: {
        /** @enum {number} */
        version: 1;
        schemaFingerprint?: string | undefined;
        columns: {
          key: string;
          visible: true | false;
          width: 'auto' | number;
        }[];
      };
    };
    'a-file.dto.fileUploadPolicyResponse': {
      fileScene: string;
      maxSize?: number | undefined;
      mimeTypes?: string[] | undefined;
      extensions?: string[] | undefined;
      multiple?: boolean | undefined;
      public?: boolean | undefined;
      directUpload: boolean;
    };
    'a-file.dto.fileUploadPolicyRequest': {
      fileScene: string;
    };
    'a-file.dto.fileUploadResponse': {
      id: number | string;
      filename?: string | undefined;
      contentType?: string | undefined;
      size?: number | undefined;
      public?: boolean | undefined;
      /** Format: date-time */
      uploadedAt?: Date;
      url?: string | undefined;
      signed?: boolean | undefined;
    };
    'a-file.dto.fileDirectUploadResponse': {
      id: number | string;
      uploadUrl: string;
      headers?:
        | {
            [key: string]: string;
          }
        | undefined;
      /** @enum {string|null} */
      method?: 'PUT' | 'POST' | null | undefined;
      filename?: string | undefined;
      public?: boolean | undefined;
    };
    'a-file.dto.fileDirectUploadRequest': {
      fileScene: string;
      filename?: string | undefined;
      size: number;
      mimeType: string;
      contentType?: string | undefined;
      expiry?: string | undefined;
    };
    'a-file.dto.fileDirectUploadFinalizeResponse': {
      id: number | string;
      filename?: string | undefined;
      contentType?: string | undefined;
      size?: number | undefined;
      public?: boolean | undefined;
      /** Format: date-time */
      uploadedAt?: Date;
      url?: string | undefined;
      signed?: boolean | undefined;
    };
    'a-file.dto.fileDirectUploadFinalizeRequest': {
      fileId: number | string;
    };
    'a-file.dto.fileUploadUrlRequest': {
      fileScene: string;
      /** Format: uri */
      url: string;
      size: number;
      mimeType: string;
      filename?: string | undefined;
      contentType?: string | undefined;
      objectKey?: string | undefined;
    };
    'pay-mock.dto.mockPaymentReceipt': {
      paymentSessionId: number | string;
      accepted: boolean;
    };
    'pay-mock.dto.mockPaymentComplete': {
      /** @enum {string} */
      outcome: 'succeeded' | 'failed' | 'cancelled';
    };
    'pay-mock.dto.mockRefundReceipt': {
      refundOperationId: number | string;
      accepted: boolean;
    };
    'pay-mock.dto.mockRefundComplete': {
      /** @enum {string} */
      outcome: 'succeeded' | 'failed' | 'cancelled';
    };
    'cabloy-ai.dto.chatConversation': {
      id: number | string;
      title: string;
      activeRunId: number | string;
      pinned: boolean;
    };
    'cabloy-ai.dto.chatCreate': {
      ssrSiteId: string;
      title?: string | undefined;
    };
    'cabloy-ai.dto.chatList': {
      ssrSiteId: string;
    };
    'cabloy-ai.dto.chatHistory': {
      conversation: components['schemas']['cabloy-ai.dto.chatConversation_626802c24df1498cec99aab0854fedf90c9b6dd3'];
      messages: components['schemas']['cabloy-ai.dto.chatMessage'][];
      pendingProposal: components['schemas']['cabloy-ai.dto.chatProposal_626802c24df1498cec99aab0854fedf90c9b6dd3'];
    };
    'cabloy-ai.dto.chatConversation_626802c24df1498cec99aab0854fedf90c9b6dd3': {
      id: number | string;
      title: string;
      activeRunId: number | string;
      pinned: boolean;
    };
    'cabloy-ai.dto.chatMessage': {
      id: number | string;
      runId: number | string;
      /** @enum {string} */
      role: 'user' | 'assistant';
      text: string;
      /** Format: date-time */
      createdAt: Date;
      resourceMutation:
        | {
            resource: string;
            /** @enum {string} */
            operation: 'create' | 'update' | 'delete';
            ids?: (string | number)[] | undefined;
          }
        | undefined;
    };
    'cabloy-ai.dto.chatProposal_626802c24df1498cec99aab0854fedf90c9b6dd3': {
      id: number | string;
      runId: number | string;
      toolName: string;
      displayLabel?: string | undefined;
      preview: {
        field: string;
        value: string;
      }[];
      expiresAt: number;
      image?:
        | {
            /** Format: uuid */
            draftId: string;
            policy: {
              imageScene: string;
              public: boolean;
              maxSize: number;
              mimeTypes: ('image/png' | 'image/jpeg' | 'image/webp')[];
              extensions: string[];
              processing?:
                | {
                    enableCrop?: boolean | undefined;
                    cropAspectRatio?: number | undefined;
                    /** @enum {string|null} */
                    cropShape?: 'rect' | 'round' | null | undefined;
                    resize?:
                      | {
                          width?: number | undefined;
                          height?: number | undefined;
                          /** @enum {string|null} */
                          fit?:
                            | 'scale-down'
                            | 'contain'
                            | 'cover'
                            | 'crop'
                            | 'pad'
                            | null
                            | undefined;
                          background?: string | undefined;
                          /** @enum {string|null} */
                          format?: 'auto' | 'webp' | 'jpeg' | 'png' | null | undefined;
                          quality?: number | undefined;
                        }
                      | undefined;
                  }
                | undefined;
              /** @enum {number} */
              maxPixels: 16000000;
            };
            policyKey: string;
            create?:
              | {
                  tool: string;
                  field: string;
                }
              | undefined;
            review?:
              | {
                  digest: string;
                  size: number;
                  /** @enum {string} */
                  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
                  width: number;
                  height: number;
                  /** Format: uuid */
                  token: string;
                }
              | undefined;
          }
        | undefined;
    };
    'cabloy-ai.dto.chatHistoryRequest': {
      ssrSiteId: string;
      conversationId: number | string;
    };
    'cabloy-ai.dto.chatRun': {
      id: number | string;
      conversationId: number | string;
      requestKey: string;
      /** @enum {string} */
      status:
        | 'running'
        | 'awaiting_confirmation'
        | 'confirming'
        | 'completed'
        | 'failed'
        | 'aborted'
        | 'interrupted';
      deadlineAt: number;
      finishedAt: number | undefined;
      errorCode: string | undefined;
      pendingProposal: components['schemas']['cabloy-ai.dto.chatProposal_626802c24df1498cec99aab0854fedf90c9b6dd3'];
    };
    'cabloy-ai.dto.chatStatusRequest': {
      ssrSiteId: string;
      conversationId: number | string;
      requestKey: string;
    };
    'cabloy-ai.dto.chatDecision': {
      ssrSiteId: string;
      conversationId: number | string;
      proposalId: number | string;
      /** @enum {string} */
      decision: 'confirm' | 'reject';
    };
    'cabloy-ai.dto.chatProposal': {
      id: number | string;
      runId: number | string;
      toolName: string;
      displayLabel?: string | undefined;
      preview: {
        field: string;
        value: string;
      }[];
      expiresAt: number;
      image?:
        | {
            /** Format: uuid */
            draftId: string;
            policy: {
              imageScene: string;
              public: boolean;
              maxSize: number;
              mimeTypes: ('image/png' | 'image/jpeg' | 'image/webp')[];
              extensions: string[];
              processing?:
                | {
                    enableCrop?: boolean | undefined;
                    cropAspectRatio?: number | undefined;
                    /** @enum {string|null} */
                    cropShape?: 'rect' | 'round' | null | undefined;
                    resize?:
                      | {
                          width?: number | undefined;
                          height?: number | undefined;
                          /** @enum {string|null} */
                          fit?:
                            | 'scale-down'
                            | 'contain'
                            | 'cover'
                            | 'crop'
                            | 'pad'
                            | null
                            | undefined;
                          background?: string | undefined;
                          /** @enum {string|null} */
                          format?: 'auto' | 'webp' | 'jpeg' | 'png' | null | undefined;
                          quality?: number | undefined;
                        }
                      | undefined;
                  }
                | undefined;
              /** @enum {number} */
              maxPixels: 16000000;
            };
            policyKey: string;
            create?:
              | {
                  tool: string;
                  field: string;
                }
              | undefined;
            review?:
              | {
                  digest: string;
                  size: number;
                  /** @enum {string} */
                  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
                  width: number;
                  height: number;
                  /** Format: uuid */
                  token: string;
                }
              | undefined;
          }
        | undefined;
    };
    'cabloy-ai.dto.chatSealImage': {
      ssrSiteId: string;
      conversationId: number | string;
      proposalId: number | string;
      policyKey: string;
      review: {
        digest: string;
        size: number;
        /** @enum {string} */
        mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
        width: number;
        height: number;
      };
    };
    'cabloy-ai.dto.chatRename': {
      ssrSiteId: string;
      conversationId: number | string;
      title: string;
    };
    'cabloy-ai.dto.chatPin': {
      ssrSiteId: string;
      conversationId: number | string;
      pinned: boolean;
    };
    'cabloy-ai.dto.chatSend': {
      ssrSiteId: string;
      conversationId: number | string;
      requestKey: string;
      text: string;
      /** Format: uuid */
      imageDraftId?: string | undefined;
    };
    'test-captcha.dto.signin': {
      username: string;
      password: string;
      captcha?: unknown;
    };
    'mcp-auth.dto.accessTokenMineRes': {
      list: components['schemas']['mcp-auth.dto.accessToken'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'mcp-auth.dto.accessToken': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /** @description ID */
      id: number | string;
      /** @default  */
      name?: string;
      scope: string;
      tokenExpiresAt: number;
      /** @enum {string} */
      status: 'active' | 'expired' | 'revoked';
    };
    'mcp-auth.dto.accessTokenCreateRes': {
      /** @description ID */
      id: number | string;
      resource: string;
      scope: string;
      tokenExpiresAt: number;
      accessToken: string;
    };
    'mcp-auth.dto.accessTokenCreate': {
      /** @description Name */
      name: string;
      /**
       * Scope
       * @description Choose mcp:read, mcp:all, or one of your current personal MCP scopes.
       * @default mcp:read
       */
      scope?: string;
      /**
       * Lifetime (seconds)
       * @description A positive whole number of seconds. Defaults to seven days; no product maximum.
       * @default 604800
       */
      expiresIn?: number;
    };
    'mcp-auth.dto.authorizationSummary': {
      clientName: string;
      resource: string;
      ssrSiteId: string;
      scopesUrl: string;
      scope: string;
      options: components['schemas']['mcp-auth.dto.mcpScopeOption'][];
      expiresAt: number;
    };
    'mcp-auth.dto.mcpScopeOption': {
      scope: string;
      name: string;
      description: string;
      tools: components['schemas']['mcp-auth.dto.mcpScopeTool'][];
      allowed: boolean;
      /** @enum {string|null} */
      reason?:
        | 'outside_requested_scope'
        | 'outside_client_scope'
        | 'tools_unavailable'
        | null
        | undefined;
    };
    'mcp-auth.dto.mcpScopeTool': {
      name: string;
      controller: string;
      action: string;
      controllerSummary: string;
      summary: string;
      description: string;
      readOnly: boolean;
      available: boolean;
    };
    'mcp-auth.dto.authorizationRedirect': {
      redirectUrl: string;
    };
    'mcp-auth.dto.authorizationDecision': {
      request: string;
      allow: boolean;
      scope?: ('mcp:all' | 'mcp:read') | string | undefined;
    };
    'mcp-auth.dto.authorizationGrantMineRes': {
      list: components['schemas']['mcp-auth.dto.authorizationGrant'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'mcp-auth.dto.authorizationGrant': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /** @description ID */
      id: number | string;
      resource: string;
      scope: string;
      /** @default  */
      requestedScope?: string;
      /** @enum {string} */
      state: 'pending' | 'codeReady' | 'tokenActive' | 'denied' | 'revoked';
      expiresAt: number;
      tokenExpiresAt: number;
      /** @default false */
      refreshEnabled?: boolean;
      /** @default 0 */
      refreshExpiresAt?: number;
      clientId: string;
      clientName: string;
    };
    'mcp-auth.dto.customScopeMineRes': {
      list: components['schemas']['mcp-auth.dto.customScopeView'][];
    };
    'mcp-auth.dto.customScopeView': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /**
       * Format: date-time
       * @description Updated At
       */
      updatedAt: Date;
      /** @description ID */
      id: number | string;
      /** Format: uri */
      resource: string;
      scope: string;
      /**
       * Name
       * @description Use 1–100 letters, digits, underscores or hyphens. Names are case-sensitive; test becomes mcp:custom:test.
       */
      name: string;
      /** @description Description */
      description: string;
      /** @description Tools */
      tools: components['schemas']['mcp-auth.dto.mcpToolIdentity'][];
    };
    'mcp-auth.dto.mcpToolIdentity': {
      name: string;
      controller: string;
      action: string;
    };
    'mcp-auth.dto.mcpTool': {
      name: string;
      controller: string;
      action: string;
      controllerSummary: string;
      summary: string;
      description: string;
      readOnly: boolean;
    };
    'mcp-auth.dto.customScopeCreate_1ff20af69286149eb0b25291d9450172f7bd0054': {
      /**
       * Name
       * @description Use 1–100 letters, digits, underscores or hyphens. Names are case-sensitive; test becomes mcp:custom:test.
       */
      name: string;
      /** @description Description */
      description: string;
      /** @description Tools */
      tools: components['schemas']['mcp-auth.dto.mcpToolIdentity'][];
    };
    'test-mcp.dto.categoryPublicSelectRes': {
      list: components['schemas']['test-mcp.dto.categoryPublic'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'test-mcp.dto.categoryPublic': {
      id: number | string;
      name: string;
      description?: string | undefined;
    };
    'test-mcp.dto.productPublicSelectRes': {
      list: components['schemas']['test-mcp.dto.productPublic'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'test-mcp.dto.productPublic': {
      id: number | string;
      title: string;
      description?: string | undefined;
      categoryId: number | string;
      categoryName: string;
      priceCents: number;
      available: number;
      skuAvailables: components['schemas']['test-mcp.dto.productPublicSku'][];
    };
    'test-mcp.dto.productPublicSku': {
      id: number | string;
      code: string;
      priceCents: number;
      available: number;
    };
    'test-mcp.dto.productPublicDetail_2d063d28bc7243bed02ebd8bddf1212a93c6305b':
      | {
          id: number | string;
          title: string;
          description?: string | undefined;
          categoryId: number | string;
          categoryName: string;
          priceCents: number;
          available: number;
          skuAvailables: components['schemas']['test-mcp.dto.productPublicSku'][];
          descriptionHtml?: string | undefined;
        }
      | undefined;
    /** @description Create Product */
    'test-rest.dto.productCreate': {
      /** @description Name */
      name: string;
      /** @description Description */
      description?: string | undefined;
      /** @description Price */
      price: number;
      /** @description Quantity */
      quantity: number;
      /** @description Amount */
      amount: number;
      /** @description Custom */
      _custom?: string | undefined;
      /** @description Test */
      _test?: string | undefined;
    };
    'test-rest.dto.productSelectRes': {
      list: components['schemas']['test-rest.dto.productSelectResItem'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'test-rest.dto.productSelectResItem': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /**
       * Format: date-time
       * @description Updated At
       */
      updatedAt: Date;
      /**
       * @description Deleted
       * @default false
       */
      deleted?: boolean;
      /**
       * @description Instance ID
       * @default 0
       */
      iid?: number;
      /** @description ID */
      id: number | string;
      /** @description Name */
      name: string;
      /** @description Description */
      description?: string | undefined;
      /** @description Price */
      price: number;
      /** @description Quantity */
      quantity: number;
      /** @description Amount */
      amount: number;
      /** @description Custom */
      _custom?: string | undefined;
      /** @description Operations */
      _operationsRow?: unknown;
    };
    /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
    'TestRestProductSelectQueryPredicate_d61c3f4ef8772e3933d4c79b81df2438f73872d7':
      | {
          /** @enum {string} */
          field: 'name';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['TestRestProductSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['TestRestProductSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['TestRestProductSelectQueryPredicate'];
        };
    'TestRestProductSelectQueryPredicate':
      | {
          /** @enum {string} */
          field: 'name';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          and: components['schemas']['TestRestProductSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['TestRestProductSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['TestRestProductSelectQueryPredicate'];
        };
    'test-rest.dto.productView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_425dbecccd52e19e24888f99e1b1670233afa875':
      | {
          /**
           * Format: date-time
           * @description Created At
           */
          createdAt: Date;
          /**
           * Format: date-time
           * @description Updated At
           */
          updatedAt: Date;
          /**
           * @description Deleted
           * @default false
           */
          deleted?: boolean;
          /**
           * @description Instance ID
           * @default 0
           */
          iid?: number;
          /** @description ID */
          id: number | string;
          /** @description Name */
          name: string;
          /** @description Description */
          description?: string | undefined;
          /** @description Price */
          price: number;
          /** @description Quantity */
          quantity: number;
          /** @description Amount */
          amount: number;
          /** @description Custom */
          _custom?: string | undefined;
        }
      | undefined;
    /** @description Update Product */
    'test-rest.dto.productUpdate': {
      /** @description Name */
      name: string;
      /** @description Description */
      description?: string | undefined;
      /** @description Price */
      price: number;
      /** @description Quantity */
      quantity: number;
      /** @description Amount */
      amount: number;
      /** @description Custom */
      _custom?: string | undefined;
    };
    'test-ssr.dto.testResult': {
      id: number | string;
      /**
       * @description Name
       * @default tom
       */
      name?: string;
      married: boolean;
      details: components['schemas']['test-ssr.dto.testDetail'][];
      /** @default custom */
      _custom1?: string | undefined;
      /** @default custom */
      _custom2?: string | undefined;
      /** @default custom */
      _custom5?: string | undefined;
      _customCopy?: string | undefined;
      _customCopied?: boolean | undefined;
    };
    'test-ssr.dto.testDetail': {
      name: string;
      price: number;
      quantity: number;
      amount: number;
    };
    'test-ssr.dto.testBody': {
      id: number | string;
      /**
       * @description Name
       * @default tom
       */
      name?: string;
      married: boolean;
      details: components['schemas']['test-ssr.dto.testDetail'][];
      /** @default custom */
      _custom1?: string | undefined;
      /** @default custom */
      _custom2?: string | undefined;
      /** @default custom */
      _custom5?: string | undefined;
      _customCopy?: string | undefined;
      _customCopied?: boolean | undefined;
    };
    'test-vona.dto.userLazy': {
      name: string;
      user?: components['schemas']['test-vona.dto.userLazy_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
      roles?: components['schemas']['test-vona.dto.roleLazy'][] | undefined;
    };
    'test-vona.dto.userLazy_2d063d28bc7243bed02ebd8bddf1212a93c6305b': {
      name: string;
      user?: components['schemas']['test-vona.dto.userLazy_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
      roles?: components['schemas']['test-vona.dto.roleLazy'][] | undefined;
    };
    'test-vona.dto.roleLazy': {
      name: string;
      users?: components['schemas']['test-vona.dto.userLazy'][] | undefined;
    };
    'test-vona.entity.user_2c7d642ee581efa300341e343180fbb0ecdc785d_1816ff740d81c738ec055c7038bbd93beb9405a7_2d063d28bc7243bed02ebd8bddf1212a93c6305b': {
      /** @description ID */
      id: number | string;
      name: string;
    };
    'test-vona.entity.post_a6ba2076b5b70a3c098374cc82d418bd1ab226c3_2d063d28bc7243bed02ebd8bddf1212a93c6305b': {
      count_all?: string | undefined;
      count_title?: string | undefined;
      sum_stars?: string | undefined;
    };
    'test-vona.entity.post_729883d7de16ce4401b26f75bebe618c8948ff64': {
      /** @description Title */
      title: string;
      count_all?: string | undefined;
      count_title?: string | undefined;
      sum_stars?: string | undefined;
    };
    'test-vona.dto.userCreate_1ff20af69286149eb0b25291d9450172f7bd0054': {
      name: string;
      age?: number | undefined;
      scores?: number | undefined;
      posts?:
        | {
            /** @description Title */
            title: string;
          }[]
        | undefined;
      roles?:
        | {
            id: number | string;
            deleted?: boolean | undefined;
          }[]
        | undefined;
    };
    'test-vona.dto.userUpdate_fb27bcbbc8bfc8a865e086eb43abd766c7107326': {
      name: string;
      age?: number | undefined;
      scores?: number | undefined;
      posts?:
        | {
            /**
             * @description Deleted
             * @default false
             */
            deleted?: boolean | undefined;
            /** @description ID */
            id?: number | string | undefined;
            /** @description Title */
            title: string;
          }[]
        | undefined;
    };
    'test-vona.entity.category_2c7d642ee581efa300341e343180fbb0ecdc785d': {
      /** @description ID */
      id: number | string;
      name: string;
      children: components['schemas']['test-vona.entity.category_2c7d642ee581efa300341e343180fbb0ecdc785d'][];
    };
    'test-vona.dto.categoryTree': {
      /** @description ID */
      id: number | string;
      name: string;
      children: components['schemas']['test-vona.entity.category_2c7d642ee581efa300341e343180fbb0ecdc785d'][];
    };
    /** @description User */
    'test-vona.dto.user': {
      /** @description User ID */
      id: number | string;
      name: string;
      married: boolean;
    };
    'test-vona.dto.orderCreate': {
      /**
       * @description Order No
       * @default
       */
      orderNo?: string;
      /** @description Remark */
      remark?: string | undefined;
      products?:
        | components['schemas']['test-vona.entity.product_29731960f3f38d3572bc2f8a01a7498bfe927055'][]
        | undefined;
    };
    'test-vona.entity.product_29731960f3f38d3572bc2f8a01a7498bfe927055': {
      /** @description Name */
      name: string;
      /** @description Price */
      price: number;
      /** @description Quantity */
      quantity: number;
      /** @description Amount */
      amount: number;
    };
    'test-vona.dto.orderUpdate': {
      /**
       * @description Order No
       * @default
       */
      orderNo?: string;
      /** @description Remark */
      remark?: string | undefined;
      products?:
        | components['schemas']['test-vona.entity.product_9cf2c6bcd41713270c34bcfce21b7b4942e3fbc6'][]
        | undefined;
    };
    'test-vona.entity.product_9cf2c6bcd41713270c34bcfce21b7b4942e3fbc6': {
      /**
       * @description Deleted
       * @default false
       */
      deleted?: boolean | undefined;
      /** @description ID */
      id?: number | string | undefined;
      /** @description Name */
      name: string;
      /** @description Price */
      price: number;
      /** @description Quantity */
      quantity: number;
      /** @description Amount */
      amount: number;
    };
    'test-vona.dto.orderSelectResItem': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /**
       * Format: date-time
       * @description Updated At
       */
      updatedAt: Date;
      /**
       * @description Deleted
       * @default false
       */
      deleted?: boolean;
      /**
       * @description Instance ID
       * @default 0
       */
      iid?: number;
      /** @description ID */
      id: number | string;
      /**
       * @description Order No
       * @default
       */
      orderNo?: string;
      /** @description Remark */
      remark?: string | undefined;
      userId: number | string;
      user?: components['schemas']['test-vona.entity.user_2c7d642ee581efa300341e343180fbb0ecdc785d_1816ff740d81c738ec055c7038bbd93beb9405a7_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
      products: components['schemas']['test-vona.entity.product_bce173590aaef19772f1ae3a82196493c2633e2e'][];
    };
    'test-vona.entity.product_bce173590aaef19772f1ae3a82196493c2633e2e': {
      /** @description ID */
      id: number | string;
      /** @description Name */
      name: string;
      /** @description Price */
      price: number;
      /** @description Quantity */
      quantity: number;
      /** @description Amount */
      amount: number;
    };
    /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
    'TestOrderQueryQueryPredicate_c0657f566117588522c1a36adbe1bdd4c08cc436':
      | {
          /** @enum {string} */
          field: 'orderNo';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'remark';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'userName';
          /** @enum {string} */
          op: 'containsI';
          value: string;
        }
      | {
          and: components['schemas']['TestOrderQueryQueryPredicate'][];
        }
      | {
          or: components['schemas']['TestOrderQueryQueryPredicate'][];
        }
      | {
          not: components['schemas']['TestOrderQueryQueryPredicate'];
        };
    'TestOrderQueryQueryPredicate':
      | {
          /** @enum {string} */
          field: 'orderNo';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'remark';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'userName';
          /** @enum {string} */
          op: 'containsI';
          value: string;
        }
      | {
          and: components['schemas']['TestOrderQueryQueryPredicate'][];
        }
      | {
          or: components['schemas']['TestOrderQueryQueryPredicate'][];
        }
      | {
          not: components['schemas']['TestOrderQueryQueryPredicate'];
        };
    'test-vona.dto.orderSelectRes': {
      list: components['schemas']['test-vona.dto.orderSelectResItem'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
    'TestOrderQueryPageQueryPredicate_63c2737623a5b6c6ffa37f0562d47a9981863c6b':
      | {
          /** @enum {string} */
          field: 'orderNo';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'remark';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          and: components['schemas']['TestOrderQueryPageQueryPredicate'][];
        }
      | {
          or: components['schemas']['TestOrderQueryPageQueryPredicate'][];
        }
      | {
          not: components['schemas']['TestOrderQueryPageQueryPredicate'];
        };
    'TestOrderQueryPageQueryPredicate':
      | {
          /** @enum {string} */
          field: 'orderNo';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'remark';
          /** @enum {string} */
          op: 'eq' | 'containsI';
          value: string;
        }
      | {
          and: components['schemas']['TestOrderQueryPageQueryPredicate'][];
        }
      | {
          or: components['schemas']['TestOrderQueryPageQueryPredicate'][];
        }
      | {
          not: components['schemas']['TestOrderQueryPageQueryPredicate'];
        };
    'test-vona.dto.postGroup': {
      /** @description Title */
      title?: string | undefined;
      userId?: number | string | undefined;
      count_all?: string | undefined;
      count_stars?: string | undefined;
      sum_stars?: string | undefined;
      avg_stars?: string | undefined;
      min_stars?: string | undefined;
      max_stars?: string | undefined;
    };
    /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
    'TestPostSelectQueryPredicate_d0635cc2c6b14134be97757f9bd00bf2ff67341c':
      | {
          /** @enum {string} */
          field: 'title';
          /** @enum {string} */
          op: 'eq' | 'containsI' | 'startsWith';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'title';
          /** @enum {string} */
          op: 'isNull' | 'isNotNull';
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'isNull' | 'isNotNull';
        }
      | {
          /** @enum {string} */
          field: 'userId';
          /** @enum {string} */
          op: 'eq';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'userId';
          /** @enum {string} */
          op: 'in';
          value: string[];
        }
      | {
          /** @enum {string} */
          field: 'stars';
          /** @enum {string} */
          op: 'eq' | 'gte' | 'gt' | 'lte' | 'lt';
          value: number;
        }
      | {
          /** @enum {string} */
          field: 'userName';
          /** @enum {string} */
          op: 'eqI';
          value: string;
        }
      | {
          and: components['schemas']['TestPostSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['TestPostSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['TestPostSelectQueryPredicate'];
        };
    'TestPostSelectQueryPredicate':
      | {
          /** @enum {string} */
          field: 'title';
          /** @enum {string} */
          op: 'eq' | 'containsI' | 'startsWith';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'title';
          /** @enum {string} */
          op: 'isNull' | 'isNotNull';
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'gte' | 'lt' | 'lte';
          /** Format: date-time */
          value: Date;
        }
      | {
          /** @enum {string} */
          field: 'createdAt';
          /** @enum {string} */
          op: 'isNull' | 'isNotNull';
        }
      | {
          /** @enum {string} */
          field: 'userId';
          /** @enum {string} */
          op: 'eq';
          value: string;
        }
      | {
          /** @enum {string} */
          field: 'userId';
          /** @enum {string} */
          op: 'in';
          value: string[];
        }
      | {
          /** @enum {string} */
          field: 'stars';
          /** @enum {string} */
          op: 'eq' | 'gte' | 'gt' | 'lte' | 'lt';
          value: number;
        }
      | {
          /** @enum {string} */
          field: 'userName';
          /** @enum {string} */
          op: 'eqI';
          value: string;
        }
      | {
          and: components['schemas']['TestPostSelectQueryPredicate'][];
        }
      | {
          or: components['schemas']['TestPostSelectQueryPredicate'][];
        }
      | {
          not: components['schemas']['TestPostSelectQueryPredicate'];
        };
    'test-vona.dto.postAggregate': {
      count_all?: string | undefined;
      count_stars?: string | undefined;
      sum_stars?: string | undefined;
      avg_stars?: string | undefined;
      min_stars?: string | undefined;
      max_stars?: string | undefined;
    };
    'test-vona.dto.postSelectReq': {
      where?: components['schemas']['TestPostSelectQueryPredicate_d0635cc2c6b14134be97757f9bd00bf2ff67341c'];
      orders?:
        | {
            /** @enum {string} */
            field: 'id' | 'title' | 'createdAt' | 'userId' | 'stars' | 'userName';
            /** @enum {string} */
            direction: 'asc' | 'desc';
          }[]
        | undefined;
      pageNo?: number | undefined;
      pageSize?: number | undefined;
      /** @description Created At */
      createdAt?: string | undefined;
      /** @description Title */
      title?: string | undefined;
      userName?: string | undefined;
    };
    'test-vona.dto.postSelectRes': {
      list: components['schemas']['test-vona.dto.postSelectResItem'][];
      total: string;
      pageCount: number;
      pageSize: number;
      pageNo: number;
    };
    'test-vona.dto.postSelectResItem': {
      /**
       * Format: date-time
       * @description Created At
       */
      createdAt: Date;
      /**
       * Format: date-time
       * @description Updated At
       */
      updatedAt: Date;
      /**
       * @description Deleted
       * @default false
       */
      deleted?: boolean;
      /**
       * @description Instance ID
       * @default 0
       */
      iid?: number;
      /** @description ID */
      id: number | string;
      /** @description Title */
      title: string;
      userId: number | string;
      stars?: number | undefined;
      postContent?: {
        /** @description ID */
        id: number | string;
        content: string;
      };
      user?: components['schemas']['test-vona.entity.user_2c7d642ee581efa300341e343180fbb0ecdc785d_1816ff740d81c738ec055c7038bbd93beb9405a7_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
      /** @description Operations */
      _operationsRow?: unknown;
    };
    'test-vona.dto.serializerSimple': {
      password: string;
      password2: string;
      email: string;
      /** Format: email */
      email2: string;
      /** Format: email */
      email3: string;
      email4: string;
      /** Format: email */
      email5: string;
      /** Format: email */
      email6: string;
      /** Format: email */
      email7: string;
      firstName: string;
      lastName: string;
      fullName?: string | undefined;
      fullName2?: string | undefined;
      fullName3?: string | undefined;
      fullName4?: string | undefined;
    };
    'test-vona.dto.serializerArray': {
      /** @description Simple */
      simples: components['schemas']['test-vona.dto.serializerSimple'][];
      /** @description Simple */
      simplesLazy: components['schemas']['test-vona.dto.serializerSimple'][];
    };
    'test-vona.dto.serializerLazy': {
      simple: components['schemas']['test-vona.dto.serializerSimple_1c4b95bcfe8fe28a56dbcc7028097cf11836b4fc'];
      simpleLazy?: components['schemas']['test-vona.dto.serializerSimple_542f7be0da9b85a67248a6a1a3629e72de5fdb33_0544b269faee0bd5cd6c610dee78c5be0d490831'];
    };
    'test-vona.dto.serializerSimple_1c4b95bcfe8fe28a56dbcc7028097cf11836b4fc': {
      password: string;
      password2: string;
      email: string;
      /** Format: email */
      email2: string;
      /** Format: email */
      email3: string;
      email4: string;
      /** Format: email */
      email5: string;
      /** Format: email */
      email6: string;
      /** Format: email */
      email7: string;
      firstName: string;
      lastName: string;
      fullName?: string | undefined;
      fullName2?: string | undefined;
      fullName3?: string | undefined;
      fullName4?: string | undefined;
    };
    /**
     * title
     * @description description
     */
    'test-vona.dto.serializerSimple_542f7be0da9b85a67248a6a1a3629e72de5fdb33_0544b269faee0bd5cd6c610dee78c5be0d490831': {
      password: string;
      password2: string;
      email: string;
      /** Format: email */
      email2: string;
      /** Format: email */
      email3: string;
      email4: string;
      /** Format: email */
      email5: string;
      /** Format: email */
      email6: string;
      /** Format: email */
      email7: string;
      firstName: string;
      lastName: string;
      fullName?: string | undefined;
      fullName2?: string | undefined;
      fullName3?: string | undefined;
      fullName4?: string | undefined;
    };
  };
  responses: never;
  parameters: never;
  requestBodies: never;
  headers: never;
  pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
  Image_uploadBase64: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['a-image.dto.imageUploadBase64Request'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-image.dto.imageUploadResponse'];
          };
        };
      };
    };
    authToken: true;
  };
  Image_getUploadPolicy: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['a-image.dto.imageUploadPolicyRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-image.dto.imageUploadPolicyResponse'];
          };
        };
      };
    };
    authToken: true;
  };
  Image_upload: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'multipart/form-data': {
          imageScene: string;
          /** Format: binary */
          image: Blob;
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-image.dto.imageUploadResponse'];
          };
        };
      };
    };
    authToken: true;
  };
  Image_createDirectUpload: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['a-image.dto.imageDirectUploadRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-image.dto.imageDirectUploadResponse'];
          };
        };
      };
    };
    authToken: true;
  };
  Image_finalizeDirectUpload: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['a-image.dto.imageDirectUploadFinalizeRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-image.dto.imageDirectUploadFinalizeResponse'];
          };
        };
      };
    };
    authToken: true;
  };
  Image_uploadUrl: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['a-image.dto.imageUploadUrlRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-image.dto.imageUploadResponse'];
          };
        };
      };
    };
    authToken: true;
  };
  Image_delivery: {
    parameters: {
      query: {
        imageId: number | string;
        variantName?: string | undefined;
        transformOptions?: components['schemas']['a-image.dto.imageTransformOptions_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
        token?: string | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  Captcha_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': {
          scene: string;
          payload?: unknown;
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-captcha.dto.captchaData'];
          };
        };
      };
    };
  };
  Captcha_refresh: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': {
          id?: string | undefined;
          scene: string;
          payload?: unknown;
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-captcha.dto.captchaData'];
          };
        };
      };
    };
  };
  Captcha_verifyImmediate: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': {
          id: string;
          token?: unknown;
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: string;
          };
        };
      };
    };
  };
  PayPaymentCallback_returned: {
    parameters: {
      query: {
        state: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  PayPaymentCallback_cancelled: {
    parameters: {
      query: {
        state: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  PayPaymentSession_start: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-pay.dto.paymentSessionView'];
          };
        };
      };
    };
    authToken: true;
  };
  PayPaymentSession_reconcile: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-pay.dto.paymentSessionView'];
          };
        };
      };
    };
    authToken: true;
  };
  PayPaymentSession_view: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-pay.dto.paymentSessionView'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceMemberAddress_mine: {
    parameters: {
      query?: {
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['CommerceAddressMineQueryPredicate_d3af71cfbdf079447b85b6e1216f5e85916fd9fd'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'createdAt';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
        pageNo?: number | undefined;
        pageSize?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-member.dto.addressMineRes'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceMemberAddress_viewMine: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['commerce-member.dto.addressMineView_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceMemberAddress_createMine: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-member.dto.addressMineCreate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: number | string;
          };
        };
      };
    };
    authToken: true;
  };
  CommerceMemberAddress_updateMine: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-member.dto.addressMineUpdate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  CommerceMemberAddress_deleteMine: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  CommerceMemberAddress_select: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        recipientName?: string | undefined;
        phone?: string | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['CommerceAddressSelectQueryPredicate_def18399a3bc1ac6e068bee835d0528b6f53ec0c'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'recipientName' | 'phone' | 'createdAt';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
        pageNo?: number | undefined;
        pageSize?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-member.dto.addressSelectRes'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceMemberAddress_view: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['commerce-member.dto.addressView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_425dbecccd52e19e24888f99e1b1670233afa875'];
          };
        };
      };
    };
    authToken: true;
  };
  HomeLegal_publication: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['home-legal.dto.legalStatus'];
          };
        };
      };
    };
  };
  HomeLegal_termsService: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        version: string;
        locale: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['home-legal.dto.legalDocumentResult'];
          };
        };
      };
    };
  };
  HomeLegal_privacyPolicy: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        version: string;
        locale: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['home-legal.dto.legalDocumentResult'];
          };
        };
      };
    };
  };
  HomeUserAccount_current: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['home-user.dto.accountCurrent'];
          };
        };
      };
    };
    authToken: true;
  };
  HomeUserAccount_updateProfile: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['home-user.dto.accountProfileUpdate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['home-user.dto.accountCurrent'];
          };
        };
      };
    };
    authToken: true;
  };
  HomeUserAccount_consumeActivation: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['home-user.dto.accountActivation'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  HomeUserAccount_changePassword: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['home-user.dto.accountPasswordChange'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['home-user.dto.accountRelogin'];
          };
        };
      };
    };
    authToken: true;
  };
  HomeUserAccount_issuePasswordSetLink: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['home-user.dto.accountPasswordSetIssue'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  HomeUserAccount_consumePasswordSet: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['home-user.dto.accountPasswordSet'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['home-user.dto.accountRelogin'];
          };
        };
      };
    };
  };
  HomeUserAccount_requestPasswordReset: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['home-user.dto.accountPasswordResetRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['home-user.dto.accountPasswordResetRequestResult'];
          };
        };
      };
    };
  };
  HomeUserAccount_consumePasswordReset: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['home-user.dto.accountPasswordReset'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['home-user.dto.accountRelogin'];
          };
        };
      };
    };
  };
  HomeUserPassport_current: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['home-user.dto.passport_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
          };
        };
      };
    };
  };
  HomeUserPassport_logout: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  HomeUserPassport_register: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['home-user.dto.register'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['home-user.dto.passportJwt'];
          };
        };
      };
    };
  };
  HomeUserPassport_login: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['home-user.dto.login'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data:
              | components['schemas']['home-user.dto.passportJwt']
              | components['schemas']['home-user.dto.pendingSignin'];
          };
        };
      };
    };
  };
  HomeUserPassport_continueSignin: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['home-user.dto.continueSignin'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['home-user.dto.passportJwt'];
          };
        };
      };
    };
  };
  HomeUserPassport_loginOauth: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        module: string;
        providerName: string;
        clientName: ((string | undefined) | undefined) | undefined;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': {
          redirect: string;
          legalVersion?: string | undefined;
          browserProof?: string | undefined;
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  HomeUserPassport_associate: {
    parameters: {
      query?: {
        redirect?: string | undefined;
      };
      header?: never;
      path: {
        module: string;
        providerName: string;
        clientName: ((string | undefined) | undefined) | undefined;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['home-user.dto.passportJwt'];
          };
        };
      };
    };
    authToken: true;
  };
  HomeUserPassport_migrate: {
    parameters: {
      query?: {
        redirect?: string | undefined;
      };
      header?: never;
      path: {
        module: string;
        providerName: string;
        clientName: ((string | undefined) | undefined) | undefined;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['home-user.dto.passportJwt'];
          };
        };
      };
    };
    authToken: true;
  };
  HomeUserPassport_refreshAuthToken: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': {
          refreshToken: string;
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-jwt.dto.jwtToken'];
          };
        };
      };
    };
  };
  HomeUserPassport_createPassportJwtFromOauthCode: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': {
          code: string;
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['home-user.dto.passportJwt'];
          };
        };
      };
    };
  };
  HomeUserPassport_createTempAuthToken: {
    parameters: {
      query?: {
        path?: string | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: string;
          };
        };
      };
    };
    authToken: true;
  };
  CommerceSiteadminOperator_context: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-siteadmin.dto.operatorContext'];
          };
        };
      };
    };
    authToken: true;
  };
  CommercePromotionCoupon_mine: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-promotion.dto.couponMineItem'][];
          };
        };
      };
    };
    authToken: true;
  };
  CommercePromotionCoupon_issue: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-promotion.dto.couponIssue'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: number | string;
          };
        };
      };
    };
    authToken: true;
  };
  CommercePromotionCouponTemplate_select: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        name?: string | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['CommerceCouponTemplateSelectQueryPredicate_d61c3f4ef8772e3933d4c79b81df2438f73872d7'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'name' | 'createdAt';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
        pageNo?: number | undefined;
        pageSize?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-promotion.dto.couponTemplateSelectRes'];
          };
        };
      };
    };
    authToken: true;
  };
  CommercePromotionCouponTemplate_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-promotion.dto.couponTemplateCreate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: number | string;
          };
        };
      };
    };
    authToken: true;
  };
  CommercePromotionCouponTemplate_view: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['commerce-promotion.dto.couponTemplateView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_1d62395e34dfbba135d0cb6c480ac77d9135c4d6'];
          };
        };
      };
    };
    authToken: true;
  };
  CommercePromotionCouponTemplate_delete: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  CommercePromotionCouponTemplate_update: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-promotion.dto.couponTemplateUpdate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeCart_current: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.cartView'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeCart_addItem: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-trade.dto.cartAddItem'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.cartView'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeCart_clear: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.cartView'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeCart_deleteItem: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.cartView'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeCart_updateItem: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-trade.dto.cartUpdateItem'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.cartView'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeCheckout_paymentMethods: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.checkoutPaymentMethods'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeCheckout_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-trade.dto.checkoutCreate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.checkoutResult'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeOrder_mine: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        state?:
          | 'awaiting_payment'
          | 'paid'
          | 'shipped'
          | 'cancelled'
          | 'expired'
          | null
          | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['CommerceOrderMineQueryPredicate_0a3ee10c437a1f050c4f2edbd349f1ec006fae28'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'state' | 'createdAt';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
        pageNo?: number | undefined;
        pageSize?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.orderMineRes'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeOrder_viewMine: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['commerce-trade.dto.orderDetail_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeOrder_requestRefund: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-trade.dto.refundRequestCreate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.refundResult'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeOrder_approveRefund: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-trade.dto.refundReview'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.refundResult'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeOrder_rejectRefund: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-trade.dto.refundReview'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.refundResult'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeOrder_executeRefund: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.refundResult'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeOrder_refundRecovery: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.refundRecoveryView'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeOrder_reconcileRefund: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-trade.dto.refundRecoveryAction'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.refundRecoveryView'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeOrder_retryRefund: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-trade.dto.refundRecoveryAction'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.refundRecoveryView'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeOrder_ship: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-trade.dto.orderShip'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.shipmentView'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeOrder_select: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        state?:
          | 'awaiting_payment'
          | 'paid'
          | 'refund_requested'
          | 'refund_approved'
          | 'refund_rejected'
          | 'shipped'
          | 'refunded'
          | 'cancelled'
          | 'expired'
          | null
          | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['CommerceOrderSelectQueryPredicate_970617f292d62839b07db728c1c90b8c567a9fe4'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'state' | 'createdAt';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
        pageNo?: number | undefined;
        pageSize?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.orderSelectRes'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeOrder_view: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['commerce-trade.dto.orderView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_944e70e44ec7a38c146b67cda562eb6ee61826b4'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeStockAudit_select: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        skuId?: number | string | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['CommerceStockAuditSelectQueryPredicate_315e8d6d9ad8bb6d178d9b6f1f6c51e7ffcf7b76'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'skuId' | 'createdAt';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
        pageNo?: number | undefined;
        pageSize?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.stockAuditSelectRes'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeStockAudit_view: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['commerce-trade.dto.stockAuditView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_425dbecccd52e19e24888f99e1b1670233afa875'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeStockBalance_adjustStock: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-trade.dto.stockAdjust_547d396d7d4e6779b11e00d9c0dcffd2672390ab'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.entity.stockBalance'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeStockBalance_select: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        skuId?: number | string | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['CommerceStockBalanceSelectQueryPredicate_315e8d6d9ad8bb6d178d9b6f1f6c51e7ffcf7b76'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'skuId' | 'createdAt';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
        pageNo?: number | undefined;
        pageSize?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-trade.dto.stockBalanceSelectRes'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceTradeStockBalance_view: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['commerce-trade.dto.stockBalanceView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_425dbecccd52e19e24888f99e1b1670233afa875'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceCatalogCategory_select: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        name?: string | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['CommerceCategorySelectQueryPredicate_d61c3f4ef8772e3933d4c79b81df2438f73872d7'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'name' | 'createdAt';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
        pageNo?: number | undefined;
        pageSize?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-catalog.dto.categorySelectRes'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceCatalogCategory_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-catalog.dto.categoryCreate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: number | string;
          };
        };
      };
    };
    authToken: true;
  };
  CommerceCatalogCategory_view: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['commerce-catalog.dto.categoryView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_425dbecccd52e19e24888f99e1b1670233afa875'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceCatalogCategory_delete: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  CommerceCatalogCategory_update: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-catalog.dto.categoryUpdate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  CommerceCatalogProduct_select: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        title?: string | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['CommerceProductSelectQueryPredicate_03426885e7632f969a0370d0e9649a1932575f69'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'title' | 'createdAt';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
        pageNo?: number | undefined;
        pageSize?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-catalog.dto.productSelectRes'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceCatalogProduct_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-catalog.dto.productCreate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: number | string;
          };
        };
      };
    };
    authToken: true;
  };
  CommerceCatalogProduct_selectPublic: {
    parameters: {
      query?: {
        categoryId?: number | string | undefined;
        title?: string | undefined;
        pageNo?: number;
        pageSize?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-catalog.dto.productPublicSelectRes'];
          };
        };
      };
    };
  };
  CommerceCatalogProduct_viewPublic: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['commerce-catalog.dto.productPublicDetail_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
          };
        };
      };
    };
  };
  CommerceCatalogProduct_view: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['commerce-catalog.dto.productView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_ee5cd700842cfa626e9928e6fdd5fe966dc0ee0c'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceCatalogProduct_delete: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  CommerceCatalogProduct_update: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-catalog.dto.productUpdate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  CommerceCatalogSku_select: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        code?: string | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['CommerceSkuSelectQueryPredicate_eb5bdf68e6f783d6ca46936f7a2d4c42bc6728dc'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'code' | 'createdAt';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
        pageNo?: number | undefined;
        pageSize?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['commerce-catalog.dto.skuSelectRes'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceCatalogSku_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-catalog.dto.skuCreate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: number | string;
          };
        };
      };
    };
    authToken: true;
  };
  CommerceCatalogSku_view: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['commerce-catalog.dto.skuView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_425dbecccd52e19e24888f99e1b1670233afa875'];
          };
        };
      };
    };
    authToken: true;
  };
  CommerceCatalogSku_delete: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  CommerceCatalogSku_update: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['commerce-catalog.dto.skuUpdate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  HomeBaseMenu_retrieveMenus: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        publicPath: ((string | undefined) | undefined) | undefined;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-menu.dto.menus'];
          };
        };
      };
    };
  };
  HomeBasePermission_retrievePermissions: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        resource: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-permission.dto.permissions'];
          };
        };
      };
    };
    authToken: true;
  };
  HomeBaseSiteCatalog_select: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['home-base.dto.siteCatalogSelectRes'];
          };
        };
      };
    };
    authToken: true;
  };
  Home_index: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  TrainingRecord_select: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        name?: string | undefined;
        studentId?: string | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['TrainingRecordSelectQueryPredicate_c98d2500213d354338d42ca1caeedb367a4ba2b5'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'name' | 'studentId' | 'studentName' | 'createdAt';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
        pageNo?: number | undefined;
        pageSize?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['training-record.dto.recordSelectRes'];
          };
        };
      };
    };
    authToken: true;
  };
  TrainingRecord_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['training-record.dto.recordCreate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: number | string;
          };
        };
      };
    };
    authToken: true;
  };
  TrainingRecord_highestScoresBySubject: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['training-record.dto.highestScoresBySubjectResItem'][];
          };
        };
      };
    };
    authToken: true;
  };
  TrainingRecord_view: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['training-record.dto.recordView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_af25dd5e68319a8b4b21ffed2a2341616402cb54'];
          };
        };
      };
    };
    authToken: true;
  };
  TrainingRecord_delete: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  TrainingRecord_update: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['training-record.dto.recordUpdate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  TrainingStudent_select: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        name?: string | undefined;
        /** @description 1=Foundation Track; 2=Progress Track; 3=Advanced Workshop */
        level?: 1 | 2 | 3 | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['TrainingStudentSelectQueryPredicate_54a0ebee845ee3c6d712254a18e29643b04fc4cd'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'name' | 'level' | 'createdAt';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
        pageNo?: number | undefined;
        pageSize?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['training-student.dto.studentSelectRes'];
          };
        };
      };
    };
    authToken: true;
  };
  TrainingStudent_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['training-student.dto.studentCreate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: number | string;
          };
        };
      };
    };
    authToken: true;
  };
  TrainingStudent_group: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        name?: string | undefined;
        /** @description 1=Foundation Track; 2=Progress Track; 3=Advanced Workshop */
        level?: 1 | 2 | 3 | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['TrainingStudentSelectQueryPredicate_54a0ebee845ee3c6d712254a18e29643b04fc4cd'];
        aggrs?: {
          count?: ('*' | 'imageId')[] | undefined;
        };
        groups?: 'level'[];
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['training-student.dto.studentGroupResItem'][];
          };
        };
      };
    };
    authToken: true;
  };
  TrainingStudent_aggregate: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        name?: string | undefined;
        /** @description 1=Foundation Track; 2=Progress Track; 3=Advanced Workshop */
        level?: 1 | 2 | 3 | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['TrainingStudentSelectQueryPredicate_54a0ebee845ee3c6d712254a18e29643b04fc4cd'];
        aggrs?: {
          count?: ('*' | 'imageId')[] | undefined;
        };
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['training-student.dto.studentAggregateRes'];
          };
        };
      };
    };
    authToken: true;
  };
  TrainingStudent_view: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['training-student.dto.studentView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_224b9a806e560db154f60602675e30f96d6b84d4'];
          };
        };
      };
    };
    authToken: true;
  };
  TrainingStudent_delete: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  TrainingStudent_update: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['training-student.dto.studentUpdate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  TrainingStudent_summary: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['training-student.dto.studentSummary_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
          };
        };
      };
    };
    authToken: true;
  };
  TrainingStudent_deleteBulk: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['training-student.dto.studentDeleteBulk'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  TrainingStudent_deleteForce: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  Layoutprofile_load: {
    parameters: {
      query: {
        layoutKey: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['a-layoutprofile.dto.layoutProfile_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
          };
        };
      };
    };
    authToken: true;
  };
  Layoutprofile_save: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['a-layoutprofile.dto.layoutProfileSave'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-layoutprofile.dto.layoutProfile'];
          };
        };
      };
    };
    authToken: true;
  };
  Layoutprofile_reset: {
    parameters: {
      query: {
        layoutKey: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  File_getUploadPolicy: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['a-file.dto.fileUploadPolicyRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-file.dto.fileUploadPolicyResponse'];
          };
        };
      };
    };
    authToken: true;
  };
  File_upload: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'multipart/form-data': {
          fileScene: string;
          /** Format: binary */
          file: Blob;
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-file.dto.fileUploadResponse'];
          };
        };
      };
    };
    authToken: true;
  };
  File_createDirectUpload: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['a-file.dto.fileDirectUploadRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-file.dto.fileDirectUploadResponse'];
          };
        };
      };
    };
    authToken: true;
  };
  File_finalizeDirectUpload: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['a-file.dto.fileDirectUploadFinalizeRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-file.dto.fileDirectUploadFinalizeResponse'];
          };
        };
      };
    };
    authToken: true;
  };
  File_uploadUrl: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['a-file.dto.fileUploadUrlRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['a-file.dto.fileUploadResponse'];
          };
        };
      };
    };
    authToken: true;
  };
  File_download: {
    parameters: {
      query: {
        fileId: number | string;
        token?: string | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  PayMockMockPayment_complete: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['pay-mock.dto.mockPaymentComplete'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['pay-mock.dto.mockPaymentReceipt'];
          };
        };
      };
    };
    authToken: true;
  };
  PayMockMockPayment_completeRefund: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['pay-mock.dto.mockRefundComplete'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['pay-mock.dto.mockRefundReceipt'];
          };
        };
      };
    };
    authToken: true;
  };
  CabloyAiChat_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['cabloy-ai.dto.chatCreate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['cabloy-ai.dto.chatConversation'];
          };
        };
      };
    };
    authToken: true;
  };
  CabloyAiChat_list: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['cabloy-ai.dto.chatList'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['cabloy-ai.dto.chatConversation'][];
          };
        };
      };
    };
    authToken: true;
  };
  CabloyAiChat_history: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['cabloy-ai.dto.chatHistoryRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['cabloy-ai.dto.chatHistory'];
          };
        };
      };
    };
    authToken: true;
  };
  CabloyAiChat_status: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['cabloy-ai.dto.chatStatusRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['cabloy-ai.dto.chatRun'];
          };
        };
      };
    };
    authToken: true;
  };
  CabloyAiChat_decision: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['cabloy-ai.dto.chatDecision'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['cabloy-ai.dto.chatRun'];
          };
        };
      };
    };
    authToken: true;
  };
  CabloyAiChat_sealImage: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['cabloy-ai.dto.chatSealImage'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['cabloy-ai.dto.chatProposal'];
          };
        };
      };
    };
    authToken: true;
  };
  CabloyAiChat_confirmImage: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'multipart/form-data': {
          ssrSiteId: string;
          conversationId: number | string;
          proposalId: number | string;
          /** Format: uuid */
          reviewToken: string;
          /** Format: binary */
          image: Blob;
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['cabloy-ai.dto.chatRun'];
          };
        };
      };
    };
    authToken: true;
  };
  CabloyAiChat_remove: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['cabloy-ai.dto.chatHistoryRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  CabloyAiChat_rename: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['cabloy-ai.dto.chatRename'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['cabloy-ai.dto.chatConversation'];
          };
        };
      };
    };
    authToken: true;
  };
  CabloyAiChat_pin: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['cabloy-ai.dto.chatPin'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['cabloy-ai.dto.chatConversation'];
          };
        };
      };
    };
    authToken: true;
  };
  CabloyAiChat_send: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['cabloy-ai.dto.chatSend'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'text/event-stream': string;
        };
      };
    };
    authToken: true;
  };
  TestAuthPassport_isAuthenticated: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: boolean;
          };
        };
      };
    };
    authToken: true;
  };
  TestAuthPassport_current: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  TestCaptcha_signin: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['test-captcha.dto.signin'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  McpAuthAccessToken_mine: {
    parameters: {
      query: {
        ssrSiteId: string;
        pageNo?: number;
        pageSize?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['mcp-auth.dto.accessTokenMineRes'];
          };
        };
      };
    };
    authToken: true;
  };
  McpAuthAccessToken_createMine: {
    parameters: {
      query: {
        ssrSiteId: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['mcp-auth.dto.accessTokenCreate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['mcp-auth.dto.accessTokenCreateRes'];
          };
        };
      };
    };
    authToken: true;
  };
  McpAuthAccessToken_deleteMine: {
    parameters: {
      query: {
        ssrSiteId: string;
      };
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  Authorization_summary: {
    parameters: {
      query: {
        request: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['mcp-auth.dto.authorizationSummary'];
          };
        };
      };
    };
    authToken: true;
  };
  Authorization_decision: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['mcp-auth.dto.authorizationDecision'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['mcp-auth.dto.authorizationRedirect'];
          };
        };
      };
    };
    authToken: true;
  };
  McpAuthAuthorizationGrant_mine: {
    parameters: {
      query: {
        ssrSiteId: string;
        pageNo?: number;
        pageSize?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['mcp-auth.dto.authorizationGrantMineRes'];
          };
        };
      };
    };
    authToken: true;
  };
  McpAuthAuthorizationGrant_revokeMine: {
    parameters: {
      query: {
        ssrSiteId: string;
      };
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  McpAuthAuthorizationGrant_deleteMine: {
    parameters: {
      query: {
        ssrSiteId: string;
      };
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  McpAuthCustomScope_mine: {
    parameters: {
      query: {
        ssrSiteId: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['mcp-auth.dto.customScopeMineRes'];
          };
        };
      };
    };
    authToken: true;
  };
  McpAuthCustomScope_catalog: {
    parameters: {
      query: {
        ssrSiteId: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['mcp-auth.dto.mcpTool'][];
          };
        };
      };
    };
    authToken: true;
  };
  McpAuthCustomScope_createMine: {
    parameters: {
      query: {
        ssrSiteId: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['mcp-auth.dto.customScopeCreate_1ff20af69286149eb0b25291d9450172f7bd0054'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['mcp-auth.dto.customScopeView'];
          };
        };
      };
    };
    authToken: true;
  };
  McpAuthCustomScope_updateMine: {
    parameters: {
      query: {
        ssrSiteId: string;
      };
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['mcp-auth.dto.customScopeCreate_1ff20af69286149eb0b25291d9450172f7bd0054'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['mcp-auth.dto.customScopeView'];
          };
        };
      };
    };
    authToken: true;
  };
  McpAuthCustomScope_deleteMine: {
    parameters: {
      query: {
        ssrSiteId: string;
      };
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  CabloyMcpAccessTokenTest_read: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: string[];
          };
        };
      };
    };
  };
  TestMcpCatalog_categories: {
    parameters: {
      query?: {
        pageNo?: number;
        pageSize?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-mcp.dto.categoryPublicSelectRes'];
          };
        };
      };
    };
  };
  TestMcpCatalog_products: {
    parameters: {
      query?: {
        pageNo?: number;
        pageSize?: number;
        categoryId?: number | string | undefined;
        title?: string | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-mcp.dto.productPublicSelectRes'];
          };
        };
      };
    };
  };
  TestMcpCatalog_detail: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['test-mcp.dto.productPublicDetail_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
          };
        };
      };
    };
  };
  TestMcpCatalog_excluded: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-mcp.dto.categoryPublicSelectRes'];
          };
        };
      };
    };
  };
  TestMcpToolFixture_status: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: {
              count: number;
            };
          };
        };
      };
    };
  };
  TestMcpToolFixture_effect: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        label: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': {
          amount: number;
          priority?: number | undefined;
          note?: string | undefined;
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: {
              count: number;
              label: string;
              priority?: number | undefined;
              note?: string | undefined;
            };
          };
        };
      };
    };
  };
  TestMcpToolFixture_semantic: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': {
          value: string;
          serverOwned: string;
          /** Format: date-time */
          at?: Date;
          strict?:
            | {
                writable: string;
                serverOwned: string;
              }
            | undefined;
          loose?:
            | ({
                writable: string;
                serverOwned: string;
              } & {
                [key: string]: unknown;
              })
            | undefined;
          catchall?:
            | ({
                writable: string;
                serverOwned: string;
              } & {
                [key: string]: number;
              })
            | undefined;
          /** @enum {string|null} */
          failure?: 'status422' | 'zod' | null | undefined;
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: {
              value: string;
              serverOwned: string;
              /** Format: date-time */
              at?: Date;
              strict?:
                | {
                    writable: string;
                  }
                | undefined;
              loose?:
                | ({
                    writable: string;
                  } & {
                    [key: string]: unknown;
                  })
                | undefined;
              catchall?:
                | ({
                    writable: string;
                  } & {
                    [key: string]: number;
                  })
                | undefined;
              /** @enum {string|null} */
              failure?: 'status422' | 'zod' | null | undefined;
            };
          };
        };
      };
    };
  };
  TestMcpToolFixture_array: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: string[];
          };
        };
      };
    };
  };
  TestMcpToolFixture_unsupported: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'text/plain': string;
        };
      };
    };
  };
  TestMcpToolFixture_excluded: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'text/plain': string;
        };
      };
    };
  };
  TestMcpToolFixture_closed: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: {
              count: number;
            };
          };
        };
      };
    };
  };
  TestRestProduct_select: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        name?: string | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['TestRestProductSelectQueryPredicate_d61c3f4ef8772e3933d4c79b81df2438f73872d7'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'name' | 'createdAt';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
        pageNo?: number | undefined;
        pageSize?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-rest.dto.productSelectRes'];
          };
        };
      };
    };
    authToken: true;
  };
  TestRestProduct_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['test-rest.dto.productCreate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: number | string;
          };
        };
      };
    };
    authToken: true;
  };
  TestRestProduct_view: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: components['schemas']['test-rest.dto.productView_2d063d28bc7243bed02ebd8bddf1212a93c6305b_425dbecccd52e19e24888f99e1b1670233afa875'];
          };
        };
      };
    };
    authToken: true;
  };
  TestRestProduct_delete: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  TestRestProduct_update: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: number | string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['test-rest.dto.productUpdate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: undefined;
          };
        };
      };
    };
    authToken: true;
  };
  TestSsrToolMinimal_test: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  TestSsrToolOne_testGet: {
    parameters: {
      query: {
        name: string;
      };
      header?: never;
      path: {
        id: ((number | undefined) | (string | undefined) | (undefined | undefined)) | undefined;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  TestSsrToolOne_test: {
    parameters: {
      query: {
        name: string;
      };
      header?: never;
      path: {
        id: ((number | undefined) | (string | undefined) | (undefined | undefined)) | undefined;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['test-ssr.dto.testBody'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-ssr.dto.testResult'];
          };
        };
      };
    };
    authToken: true;
  };
  TestSsrToolTwo_test: {
    parameters: {
      query: {
        name: string;
      };
      header?: never;
      path: {
        id: ((number | undefined) | (string | undefined) | (undefined | undefined)) | undefined;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-ssr.dto.testResult'];
          };
        };
      };
    };
  };
  TestVonaDtoTest_getUserLazy: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-vona.dto.userLazy'];
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaDtoTest_getPostDynamic: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: {
              /**
               * Created At
               * Format: date-time
               */
              createdAt: Date;
              /**
               * Updated At
               * Format: date-time
               */
              updatedAt: Date;
              /**
               * Deleted
               * @default false
               */
              deleted?: boolean;
              /**
               * Instance ID
               * @default 0
               */
              iid?: number;
              /** ID */
              id: number | string;
              /** Title */
              title: string;
              userId: number | string;
              stars?: number | undefined;
              user?: components['schemas']['test-vona.entity.user_2c7d642ee581efa300341e343180fbb0ecdc785d_1816ff740d81c738ec055c7038bbd93beb9405a7_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
            };
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaDtoTest_getUserStats: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: {
              /**
               * Created At
               * Format: date-time
               */
              createdAt: Date;
              /**
               * Updated At
               * Format: date-time
               */
              updatedAt: Date;
              /**
               * Deleted
               * @default false
               */
              deleted?: boolean;
              /**
               * Instance ID
               * @default 0
               */
              iid?: number;
              /** ID */
              id: number | string;
              name: string;
              age?: number | undefined;
              scores?: number | undefined;
              posts?: components['schemas']['test-vona.entity.post_a6ba2076b5b70a3c098374cc82d418bd1ab226c3_2d063d28bc7243bed02ebd8bddf1212a93c6305b'];
            };
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaDtoTest_getUserStatsGroup: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: {
              /**
               * Created At
               * Format: date-time
               */
              createdAt: Date;
              /**
               * Updated At
               * Format: date-time
               */
              updatedAt: Date;
              /**
               * Deleted
               * @default false
               */
              deleted?: boolean;
              /**
               * Instance ID
               * @default 0
               */
              iid?: number;
              /** ID */
              id: number | string;
              name: string;
              age?: number | undefined;
              scores?: number | undefined;
              posts: components['schemas']['test-vona.entity.post_729883d7de16ce4401b26f75bebe618c8948ff64'][];
            };
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaDtoTest_createUser: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['test-vona.dto.userCreate_1ff20af69286149eb0b25291d9450172f7bd0054'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaDtoTest_updateUser: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: unknown;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['test-vona.dto.userUpdate_fb27bcbbc8bfc8a865e086eb43abd766c7107326'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaDtoTest_getCategoryTree: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: {
              /** ID */
              id: number | string;
              name: string;
              children: components['schemas']['test-vona.entity.category_2c7d642ee581efa300341e343180fbb0ecdc785d'][];
            }[];
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaDtoTest_getCategoryTree2: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-vona.dto.categoryTree'][];
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaGuardPassport_testRoleName: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaGuardPassport_testRoleNameFail: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaGuardPassport_testRoleNameControllerShouldNotExecute: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaGuardPassport_testPublic: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  TestVonaGuardPassport_testActivatedFalse: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  Onion_index: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  Onion_echo: {
    parameters: {
      query?: {
        id?: number;
        name?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': {
          /** @description User ID */
          id: number;
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: string | undefined;
          };
        };
      };
    };
  };
  Onion_echo2: {
    parameters: {
      query: {
        id: number | string;
        name: string;
        married: boolean;
      };
      header?: never;
      path: {
        userId: number;
        userName: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': {
          /** @description User ID */
          id: number;
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-vona.dto.user'];
          };
        };
      };
    };
  };
  Onion_echo3: {
    parameters: {
      query?: {
        id?: number | undefined;
      };
      header: {
        Accept: string;
      };
      path: {
        userId: number;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  Onion_echo4: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: {
      content: {
        'application/json': components['schemas']['test-vona.dto.user'][] | undefined;
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-vona.dto.user'][];
          };
        };
      };
    };
  };
  Onion_echo5: {
    parameters: {
      query?: {
        ids?: number[];
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  Onion_echo6: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  Onion_echo7: {
    parameters: {
      query?: {
        age?: number | undefined;
        nullableAge?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  TestVonaOrder_create: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['test-vona.dto.orderCreate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: number | string;
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaOrder_update: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: unknown;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['test-vona.dto.orderUpdate'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaOrder_findAll: {
    parameters: {
      query?: {
        orderNo?: string | undefined;
        remark?: string | undefined;
        userName?: string | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['TestOrderQueryQueryPredicate_c0657f566117588522c1a36adbe1bdd4c08cc436'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'orderNo' | 'remark' | 'createdAt' | 'userName';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-vona.dto.orderSelectResItem'][];
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaOrder_findMany: {
    parameters: {
      query?: {
        orderNo?: string | undefined;
        remark?: string | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['TestOrderQueryPageQueryPredicate_63c2737623a5b6c6ffa37f0562d47a9981863c6b'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'orderNo' | 'remark' | 'createdAt';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
        pageNo?: number | undefined;
        pageSize?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-vona.dto.orderSelectRes'];
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaPost_group: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        title?: string | undefined;
        userName?: string | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['TestPostSelectQueryPredicate_d0635cc2c6b14134be97757f9bd00bf2ff67341c'];
        aggrs?: {
          count?: ('*' | 'stars')[] | undefined;
          sum?: 'stars'[] | undefined;
          avg?: 'stars'[] | undefined;
          min?: 'stars'[] | undefined;
          max?: 'stars'[] | undefined;
        };
        groups?: ('title' | 'userId')[];
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-vona.dto.postGroup'][];
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaPost_aggregate: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        title?: string | undefined;
        userName?: string | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['TestPostSelectQueryPredicate_d0635cc2c6b14134be97757f9bd00bf2ff67341c'];
        aggrs?: {
          count?: ('*' | 'stars')[] | undefined;
          sum?: 'stars'[] | undefined;
          avg?: 'stars'[] | undefined;
          min?: 'stars'[] | undefined;
          max?: 'stars'[] | undefined;
        };
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-vona.dto.postAggregate'];
          };
        };
      };
    };
    authToken: true;
  };
  TestVonaPost_findManyEcho: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        title?: string | undefined;
        userName?: string | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['TestPostSelectQueryPredicate_d0635cc2c6b14134be97757f9bd00bf2ff67341c'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'title' | 'createdAt' | 'userId' | 'stars' | 'userName';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
        pageNo?: number | undefined;
        pageSize?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-vona.dto.postSelectReq'];
          };
        };
      };
    };
  };
  TestVonaPost_findMany: {
    parameters: {
      query?: {
        createdAt?: string | undefined;
        title?: string | undefined;
        userName?: string | undefined;
        /** @description Recursive Boolean predicate: use explicit leaves { field, op, value }, nonempty { and: [...] } / { or: [...] } groups, or { not: predicate }. Field-value maps such as { fieldName: value } are not supported inside where. The isNull and isNotNull operators omit value; in and notIn require nonempty value arrays. Use only fields, operators and value types admitted by this schema and respect its query limits. Omit where for no added restriction. Supplied named filters combine with where by AND. */
        where?: components['schemas']['TestPostSelectQueryPredicate_d0635cc2c6b14134be97757f9bd00bf2ff67341c'];
        orders?:
          | {
              /** @enum {string} */
              field: 'id' | 'title' | 'createdAt' | 'userId' | 'stars' | 'userName';
              /** @enum {string} */
              direction: 'asc' | 'desc';
            }[]
          | undefined;
        pageNo?: number | undefined;
        pageSize?: number | undefined;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-vona.dto.postSelectRes'];
          };
        };
      };
    };
  };
  TestVonaSerializer_echoSimple: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['test-vona.dto.serializerSimple'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-vona.dto.serializerSimple'];
          };
        };
      };
    };
  };
  TestVonaSerializer_echoArray: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['test-vona.dto.serializerArray'][];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-vona.dto.serializerArray'][];
          };
        };
      };
    };
  };
  TestVonaSerializer_echoLazy: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['test-vona.dto.serializerLazy'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data: components['schemas']['test-vona.dto.serializerLazy'];
          };
        };
      };
    };
  };
  TestVonaUpload_fields: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'multipart/form-data': {
          checkes: string[];
          /**
           * your name
           * @default zhennann
           */
          name?: string;
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  TestVonaUpload_file: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'multipart/form-data': {
          /** @default zhennann */
          name?: string;
          /** Format: binary */
          welcome: Blob;
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  TestVonaUpload_strict: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'multipart/form-data': {
          name: string;
          /** Format: binary */
          welcome: Blob;
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
  TestVonaUpload_files: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'multipart/form-data': {
          /** images */
          images: Blob[];
          /**
           * single file
           * Format: binary
           */
          welcome1: Blob;
          /** Format: binary */
          welcome2: Blob;
          /** more files */
          blobs: Blob[];
        };
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': {
            code: string;
            message: string;
            data?: unknown;
          };
        };
      };
    };
  };
}
