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
