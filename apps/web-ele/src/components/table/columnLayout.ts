export type CellMode = 'full' | 'nowrap' | 'wrap';

const NOWRAP_PROPS = new Set([
  'phone',
  'contact',
  'identityPhone',
  'customerPhone',
  'email',
  'ipAddress',
  'sex',
  'quantity',
  'price',
  'memberPrice',
  'payAmount',
  'discountAmount',
  'refundAmount',
  'amount',
  'stockQty',
  'productNum',
  'saleNum',
  'soldNum',
  'changeQty',
  'beforeQty',
  'afterQty',
  'orderNum',
  'sort',
  'memberBalance',
  'pendingAmount',
  'orderCount',
  'totalAmount',
  'seckillPrice',
  'seckillStock',
  'remainStock',
  'limitPerUser',
  'businessFee',
  'barcode',
  'productCode',
  'latestPurchasePrice',
  'outboundPrice',
  'discountPrice',
  'unit',
  'spec',
  'packSpec',
]);

const FULL_PROPS = new Set([
  'id',
  'storeId',
  'productId',
  'catagoryId',
  'areaId',
  'bindStoreId',
  'orderNo',
  'applyNo',
  'purchaseNo',
  'contractNo',
  'bizNo',
  'printerSn',
  'appId',
  'mchId',
  'menuCode',
  'code',
]);

export function isTimeProp(prop?: string) {
  const name = String(prop || '');
  return name === 'time' || /(?:Time|Date)$/.test(name);
}

export function isPhoneProp(prop?: string) {
  const name = String(prop || '');
  return /(?:Phone|phone|contact)$/.test(name) || name === 'contact';
}

export function resolveCellMode(item: Record<string, any>): CellMode {
  if (item?.cellMode === 'full' || item?.cellMode === 'nowrap' || item?.cellMode === 'wrap') {
    return item.cellMode;
  }
  const prop = String(item?.prop || '');
  if (item?.type === 'tag' || item?.type === 'image') {
    return 'nowrap';
  }
  if (FULL_PROPS.has(prop) || /(?:Id|No|Sn)$/.test(prop)) {
    return 'nowrap';
  }
  if (isTimeProp(prop) || isPhoneProp(prop) || NOWRAP_PROPS.has(prop)) {
    return 'nowrap';
  }
  if (/(?:Status|Type|Label)$/.test(prop) || prop === 'expired' || prop === 'deleted') {
    return 'nowrap';
  }
  return 'wrap';
}

export function resolveMinWidth(item: Record<string, any>, mode: CellMode) {
  if (item?.minWidth) {
    return item.minWidth;
  }
  if (item?.width) {
    return undefined;
  }
  const prop = String(item?.prop || '');
  if (FULL_PROPS.has(prop) || /(?:Id|No|Sn)$/.test(prop)) {
    return '200px';
  }
  if (isTimeProp(prop)) {
    return '176px';
  }
  if (isPhoneProp(prop)) {
    return '128px';
  }
  if (prop === 'address' || prop === 'remark' || prop === 'businessDesc') {
    return '180px';
  }
  if (prop === 'storeName' || prop === 'productName' || prop === 'goodsName') {
    return '140px';
  }
  if (mode === 'nowrap') {
    return '100px';
  }
  return '120px';
}
