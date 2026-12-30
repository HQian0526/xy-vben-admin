import { requestClient } from '#/api/request';

/**
 * 获取商城订单列表
 */
export async function getMallOrderListApi(param: any) {
  return requestClient.get('/mallOrder/findMallOrder', {
    params: param,
  });
}

/**
 * 查询单个订单（含明细）
 */
export async function getMallOrderDetailApi(orderNo: string) {
  return requestClient.get('/mallOrder/queryOrder', {
    params: { orderNo },
  });
}

/** 商家或业务员调整订单商品 */
export async function adjustMallOrderItemsApi(data: {
  orderNo: string;
  items: Array<{
    productId: string | number;
    quantity: number;
    saleUnit?: string;
    redeemItemId?: string | number;
    price?: number;
  }>;
}) {
  return requestClient.post('/mallOrder/adjustItems', data);
}

/** 查看订单时确认线下已收款 */
export async function collectMallOrderPaidApi(data: { orderNo: string; payMethod: string }) {
  return requestClient.post('/mallOrder/offlineCollect', data);
}

/** 业务开单按电话精确匹配本店顾客 */
export async function matchStaffCustomerApi(param: { phone: string; storeId?: string | number }) {
  return requestClient.get('/mallOrder/staffMatchCustomer', {
    params: param,
  });
}

/** 业务开单按客户名称联想本店顾客 */
export async function suggestStaffCustomerApi(param: {
  customerName: string;
  storeId?: string | number;
}) {
  return requestClient.get('/mallOrder/staffSuggestCustomer', {
    params: param,
  });
}

/** 业务代开单预览 */
export async function previewStaffCheckoutApi(data: any) {
  return requestClient.post('/mallOrder/staffPreviewCheckout', data);
}

/** 业务代开单 */
export async function staffCheckoutApi(data: any) {
  return requestClient.post('/mallOrder/staffCheckout', data);
}

/**
 * 订单退款
 */
export async function refundMallOrderApi(data: any) {
  return requestClient.post('/mallOrder/refund', data);
}

export async function getMallSalesReportApi(param: any) {
  return requestClient.get('/mallSalesReport/query', {
    params: param,
  });
}

export async function exportMallSalesReportApi(param: any) {
  return requestClient.download('/mallSalesReport/export', {
    params: param,
  });
}

/**
 * 店铺订单金额流水（年/季/月/日）
 * 商家查本店；管理员必须传 storeId
 */
export async function getMallIncomeFlowApi(param: any) {
  return requestClient.get('/mallOrder/incomeFlow', {
    params: param,
  });
}

/**
 * 店铺资金明细（一单一收入 / 一单一退款）
 * 商家查本店；管理员必须传 storeId
 */
export async function getMallFinanceLedgerApi(param: any) {
  return requestClient.get('/mallOrder/financeLedger', {
    params: param,
  });
}

/**
 * 商家待结算金额、今日收入
 */
export async function getMallSettlementSummaryApi(param?: any) {
  return requestClient.get('/mallOrder/settlementSummary', {
    params: param,
  });
}

/**
 * 管理员：待结算店铺列表
 */
export async function getPendingSettlementStoresApi(param: any) {
  return requestClient.get('/mallOrder/pendingSettlementStores', {
    params: param,
  });
}

/**
 * 管理员：标记店铺已结算（打款线下进行）
 */
export async function settleStoreApi(data: { storeId: string | number }) {
  return requestClient.post('/mallOrder/settleStore', data);
}
