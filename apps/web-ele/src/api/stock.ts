import { requestClient } from '#/api/request';

/** 当前库存查询 */
export async function getStockInventoryApi(param: any) {
  return requestClient.get('/stock/findStock', {
    params: param,
  });
}

/** 库存流水 */
export async function getStockLedgerApi(param: any) {
  return requestClient.get('/stock/findLedger', {
    params: param,
  });
}

/** 采购单列表 */
export async function getPurchaseListApi(param: any) {
  return requestClient.get('/stock/findPurchase', {
    params: param,
  });
}

/** 采购单详情 */
export async function getPurchaseDetailApi(id: string | number) {
  return requestClient.get('/stock/getPurchase', {
    params: { id },
  });
}

/** 保存采购草稿 */
export async function savePurchaseApi(data: any) {
  return requestClient.post('/stock/savePurchase', data);
}

/** 确认采购入库 */
export async function confirmPurchaseApi(id: string | number) {
  return requestClient.post('/stock/confirmPurchase', { id });
}

/** 作废采购草稿 */
export async function voidPurchaseApi(id: string | number) {
  return requestClient.post('/stock/voidPurchase', { id });
}

/** 仓库货品列表 */
export async function getWarehouseGoodsApi(param: any) {
  return requestClient.get('/stock/findWarehouseGoods', {
    params: param,
  });
}

/** 未上架仓库货品 */
export async function getUnlistedWarehouseGoodsApi(param: any) {
  return requestClient.get('/stock/findUnlistedWarehouseGoods', {
    params: param,
  });
}

/** 仓库入库：新增货品或给已有货品补货 */
export async function inboundWarehouseGoodsApi(data: any) {
  return requestClient.post('/stock/inboundWarehouseGoods', data);
}

/** 从仓库勾选货品并填写上架库存后批量上架 */
export async function batchShelfWarehouseGoodsApi(data: {
  storeId?: string | number;
  items: Array<{ id: string | number; quantity: number }>;
}) {
  return requestClient.post('/stock/batchShelfWarehouseGoods', data);
}

/** 仓库货品上架或下架，status 1 上架，0 下架 */
export async function shelfWarehouseGoodsApi(data: {
  id: string | number;
  listed: number;
}) {
  return requestClient.post('/stock/shelfWarehouseGoods', data);
}

/** 按仓库页字段导入 Excel */
export async function importWarehouseGoodsApi(data: {
  file: File;
  storeId?: string | number;
}) {
  return requestClient.upload('/stock/importWarehouseGoods', data, {
    timeout: 120_000,
  });
}

/** 下载仓库商品导入模板 */
export async function downloadWarehouseGoodsImportTemplateApi() {
  return requestClient.download('/stock/warehouseGoodsImportTemplate');
}

/** 库存调整：补货或减货 */
export async function adjustWarehouseGoodsApi(data: any) {
  return requestClient.post('/stock/adjustWarehouseGoods', data);
}

/** 修改仓库货品 */
export async function updateWarehouseGoodsApi(data: any) {
  return requestClient.post('/stock/updateWarehouseGoods', data);
}

/** 删除仓库货品 */
export async function deleteWarehouseGoodsApi(id: string | number) {
  return requestClient.post('/stock/deleteWarehouseGoods', { id });
}

/** 库存告警阈值 */
export async function getStockAlertConfigApi(param?: any) {
  return requestClient.get('/stock/stockAlertConfig', {
    params: param,
  });
}

/** 保存库存告警阈值 */
export async function saveStockAlertConfigApi(data: {
  storeId?: string | number;
  thresholdQty: number;
}) {
  return requestClient.post('/stock/saveStockAlertConfig', data);
}

/** 库存告警列表 */
export async function getStockAlertListApi(param: any) {
  return requestClient.get('/stock/findStockAlert', {
    params: param,
  });
}

/** 库存告警数量，用于菜单提示 */
export async function getStockAlertCountApi(param?: any) {
  return requestClient.get('/stock/stockAlertCount', {
    params: param,
  });
}
