<!-- 仓库：商城店可新增入库、库存调整并查看出入库记录；预约店仍按商品看库存 -->
<script lang="ts" setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';

import { Download, Plus, Upload } from '@element-plus/icons-vue';
import { useAccessStore } from '@vben/stores';
import { ElLoading, ElMessage, ElMessageBox } from 'element-plus';

import {
  adjustWarehouseGoodsApi,
  deleteWarehouseGoodsApi,
  getCatagoryListApi,
  getStockInventoryApi,
  getStockLedgerApi,
  getStoreListApi,
  inboundWarehouseGoodsApi,
  downloadWarehouseGoodsImportTemplateApi,
  importWarehouseGoodsApi,
  updateWarehouseGoodsApi,
  getStoreBrandApi,
} from '#/api';
import Filter from '#/components/filter/index.vue';
import Table from '#/components/table/index.vue';
import Tree from '#/components/tree/index.vue';
import { $t } from '#/locales';
import { ensurePcStoreId, pcStoreId } from '#/store';
import { formatDateTime, getDict, resolveFileUrl, toRelativeFilePath } from '#/utils';

const accessStore = useAccessStore();
const uploadHeaders = computed(() => ({
  Authorization: accessStore.accessToken ? `Bearer ${accessStore.accessToken}` : '',
}));
const uploadAction = '/api/file/upload';

const changeTypeDict = [
  { label: '期初', value: 'OPENING' },
  { label: '入库', value: 'INBOUND' },
  { label: '减货', value: 'OUTBOUND' },
  { label: '采购入库', value: 'PURCHASE_IN' },
  { label: '销售出库', value: 'SALE_OUT' },
  { label: '关单回库', value: 'CANCEL_RETURN' },
  { label: '退款回库', value: 'REFUND_RETURN' },
];

const storeUi = reactive({
  showStock: true,
});

function flagOn(value: any, fallback: boolean) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }
  return Number(value) === 1;
}

async function loadStoreUi(storeId?: any) {
  const id =
    storeId === null || storeId === undefined ? '' : String(storeId).trim();
  if (!id) {
    storeUi.showStock = true;
    return;
  }
  try {
    const res = await getStoreListApi({
      storeId: id,
      pageNum: 1,
      pageSize: 1,
    });
    if (res.code !== 200) {
      return;
    }
    const store = (res.data?.list || [])[0];
    if (!store) {
      return;
    }
    const defaultFlag = Number(store.miniappType) !== 2;
    storeUi.showStock = flagOn(store.showStock, defaultFlag);
  } catch (error) {
    console.log(error);
  }
}

const isLoading = ref(false);
const treeKey = ref(0);
const treeData = ref<Array<Record<string, any>>>([]);
const selectedCatagoryId = ref<any>(null);
const catagoryOptions = reactive<Array<{ label: string; value: any }>>([]);
const productStatusDict = reactive<Array<{ label: string; value: any }>>([]);
const total = ref(0);
const pageInfo = reactive({
  pageNum: 1,
  pageSize: 10,
});
const searchParams = ref<Record<string, any>>({});
const list = reactive<any[]>([]);

const ledgerVisible = ref(false);
const ledgerLoading = ref(false);
const ledgerTitle = ref('');
const ledgerProductId = ref('');
const ledgerList = reactive<any[]>([]);
const ledgerTotal = ref(0);
const ledgerPage = reactive({
  pageNum: 1,
  pageSize: 10,
});
const ledgerSearch = reactive({
  productName: '',
  changeType: '',
  bizNo: '',
});

const editVisible = ref(false);
const editSaving = ref(false);
const emptyLegacyFields = () => ({
  productImg: '',
  productCode: '',
  brand: '',
  packSpec: '',
  unit: '',
  packUnit: '',
  packQty: '',
  packPrice: '',
  packPurchasePrice: '',
  latestPurchasePrice: '',
  outboundPrice: '',
  discountPrice: '',
  customerName: '',
  initialPurchaseDate: '',
  purchaseDate: '',
  saleDate: '',
  remark: '',
});

const editForm = reactive({
  id: '',
  goodsName: '',
  barcode: '',
  spec: '',
  supplierName: '',
  catagoryId: '' as string | number,
  ...emptyLegacyFields(),
});

const importInputRef = ref<HTMLInputElement | null>(null);
const importing = ref(false);
let importLoading: ReturnType<typeof ElLoading.service> | null = null;

const closeImportLoading = () => {
  importLoading?.close();
  importLoading = null;
};
const importResultVisible = ref(false);
const importResult = reactive({
  successCount: 0,
  failCount: 0,
  failures: [] as Array<{ rowNum: number; goodsName: string; message: string }>,
});

const inboundImageList = ref<any[]>([]);
const editImageList = ref<any[]>([]);
const inboundVisible = ref(false);
const inboundSaving = ref(false);
const inboundForm = reactive({
  goodsName: '',
  barcode: '',
  spec: '',
  supplierName: '',
  catagoryId: '' as string | number,
  quantity: '',
  ...emptyLegacyFields(),
});
const inboundBrandOptions = ref<string[]>([]);
const editBrandOptions = ref<string[]>([]);
let inboundBrandTimer: ReturnType<typeof setTimeout> | undefined;
let editBrandTimer: ReturnType<typeof setTimeout> | undefined;

const searchBrandOptions = async (
  keyword: string,
  catagoryId: string | number,
  target: typeof inboundBrandOptions,
) => {
  const storeId = pcStoreId();
  if (!storeId || !catagoryId) {
    target.value = [];
    return;
  }
  const res = await getStoreBrandApi({
    storeId,
    catagoryId,
    brandName: String(keyword || '').trim() || undefined,
    pageNum: 1,
    pageSize: 10,
  });
  const names = (res?.data?.list || [])
    .map((item: any) => String(item.brandName || '').trim())
    .filter(Boolean);
  const current =
    target === inboundBrandOptions
      ? String(inboundForm.brand || '').trim()
      : String(editForm.brand || '').trim();
  if (current && !names.includes(current)) {
    names.unshift(current);
  }
  target.value = names;
};

const remoteInboundBrand = (keyword: string) => {
  if (inboundBrandTimer) clearTimeout(inboundBrandTimer);
  inboundBrandTimer = setTimeout(() => {
    searchBrandOptions(keyword, inboundForm.catagoryId, inboundBrandOptions);
  }, 200);
};

const remoteEditBrand = (keyword: string) => {
  if (editBrandTimer) clearTimeout(editBrandTimer);
  editBrandTimer = setTimeout(() => {
    searchBrandOptions(keyword, editForm.catagoryId, editBrandOptions);
  }, 200);
};

const adjustVisible = ref(false);
const adjustSaving = ref(false);
const adjustForm = reactive({
  id: '',
  goodsName: '',
  stockQty: 0,
  adjustType: 'in',
  quantity: '',
  remark: '',
});

const warehouseTableConfig = reactive({
  list: [
    { prop: 'productImg', label: $t('global.stockWarehouse.productImg'), type: 'image', width: '72px' },
    { prop: 'catagoryName', label: $t('global.stockWarehouse.category'), width: '96px', cellMode: 'nowrap' },
    { prop: 'goodsName', label: $t('global.stockWarehouse.goodsName'), minWidth: '140px' },
    { prop: 'productCode', label: $t('global.stockWarehouse.productCode'), width: '100px', cellMode: 'nowrap' },
    { prop: 'barcode', label: $t('global.stockWarehouse.barcode'), width: '120px', cellMode: 'nowrap' },
    { prop: 'brand', label: $t('global.stockWarehouse.brand'), width: '80px', cellMode: 'nowrap' },
    { prop: 'spec', label: $t('global.stockWarehouse.spec'), width: '80px', cellMode: 'nowrap' },
    { prop: 'packSpec', label: $t('global.stockWarehouse.packSpec'), width: '88px', cellMode: 'nowrap' },
    { prop: 'unit', label: $t('global.stockWarehouse.unit'), width: '64px', cellMode: 'nowrap' },
    { prop: 'latestPurchasePrice', label: $t('global.stockWarehouse.unitCost'), width: '108px', cellMode: 'nowrap' },
    { prop: 'outboundPrice', label: $t('global.stockWarehouse.unitPrice'), width: '88px', cellMode: 'nowrap' },
    { prop: 'packPurchasePrice', label: $t('global.stockWarehouse.packCost'), width: '120px', cellMode: 'nowrap' },
    { prop: 'packPrice', label: $t('global.stockWarehouse.packPrice'), width: '88px', cellMode: 'nowrap' },
    { prop: 'discountPrice', label: $t('global.stockWarehouse.discountPrice'), width: '80px', cellMode: 'nowrap' },
    // { prop: 'customerName', label: '客户名称', minWidth: '120px' },
    {
      prop: 'initialPurchaseDate',
      label: $t('global.stockWarehouse.initialPurchaseDate'),
      width: '108px',
      cellMode: 'nowrap',
      filter: (value: any) => formatDateTime(value, false),
    },
    {
      prop: 'purchaseDate',
      label: $t('global.stockWarehouse.purchaseDate'),
      width: '120px',
      cellMode: 'nowrap',
      filter: (value: any) => formatDateTime(value, false),
    },
    {
      prop: 'saleDate',
      label: $t('global.stockWarehouse.saleDate'),
      width: '120px',
      cellMode: 'nowrap',
      filter: (value: any) => formatDateTime(value, false),
    },
    { prop: 'supplierName', label: $t('global.stockWarehouse.supplier'), width: '96px' },
    // { prop: 'storeName', label: '店铺', minWidth: '140px' },
    // { prop: 'stockQty', label: $t('global.stockWarehouse.stockQty'), width: '80px', cellMode: 'nowrap' },
    { prop: 'saleNum', label: $t('global.stockWarehouse.saleNum'), width: '64px', cellMode: 'nowrap' },
    { prop: 'remark', label: $t('global.stockWarehouse.remark'), minWidth: '140px', cellMode: 'wrap' },
    {
      prop: 'listed',
      label: $t('global.stockWarehouse.listed'),
      width: '80px',
      cellMode: 'nowrap',
      filter: (value: any) =>
        Number(value) === 1
          ? $t('global.stockWarehouse.listedOn')
          : $t('global.stockWarehouse.listedNone'),
    },
    {
      prop: 'operation',
      label: $t('global.operation'),
      fixed: 'right',
      operations: [
        // { type: 'primary', label: '库存调整', isShow: () => true },
        { type: 'primary', label: $t('global.btn.edit'), isShow: () => true },
        // { type: 'primary', label: '库存流水', isShow: () => true },
        { type: 'danger', label: $t('global.btn.delete'), isShow: () => true },
      ],
    },
  ],
});

const productTableConfig = reactive({
  list: [
    { prop: 'productName', label: '商品', minWidth: '160px' },
    { prop: 'catagoryName', label: '分类', minWidth: '120px' },
    // { prop: 'storeName', label: '店铺', minWidth: '140px' },
    { prop: 'productNum', label: '当前库存' },
    { prop: 'saleNum', label: '已售' },
    {
      prop: 'productStatus',
      label: '状态',
      filter: (value: any) => {
        const hit = productStatusDict.find(
          (item) => Number(item.value) === Number(value),
        );
        return hit ? hit.label : value;
      },
    },
    {
      prop: 'operation',
      label: $t('global.operation'),
      fixed: 'right',
      operations: [{ type: 'primary', label: '库存流水', isShow: () => true }],
    },
  ],
});

const tableConfig = computed(() =>
  storeUi.showStock ? warehouseTableConfig : productTableConfig,
);

const ledgerTableConfig = reactive({
  list: [
    { prop: 'createdTime', label: '记账时间', minWidth: '170px' },
    { prop: 'productName', label: '货品', minWidth: '140px' },
    {
      prop: 'changeType',
      label: '类型',
      filter: (value: any) =>
        changeTypeDict.find((item) => item.value === value)?.label || value,
    },
    { prop: 'changeQty', label: '变动数量' },
    { prop: 'beforeQty', label: '变动前' },
    { prop: 'afterQty', label: '变动后' },
    { prop: 'bizNo', label: '单号', minWidth: '200px' },
    { prop: 'remark', label: '备注', minWidth: '140px' },
    { prop: 'createdBy', label: '操作人' },
  ],
});

const formConfig = reactive({
  list: [
    {
      type: 'input',
      prop: 'productName',
      label: $t('global.stockWarehouse.goodsName'),
      value: '',
      placeholder: $t('global.pleaseEnter') + $t('global.stockWarehouse.goodsName'),
    },
    {
      type: 'input',
      prop: 'productCode',
      label: $t('global.stockWarehouse.searchCode'),
      value: '',
      placeholder: $t('global.pleaseEnter') + $t('global.stockWarehouse.searchCode'),
    },
    {
      type: 'input',
      prop: 'barcode',
      label: $t('global.stockWarehouse.searchBarcode'),
      value: '',
      placeholder: $t('global.pleaseEnter') + $t('global.stockWarehouse.searchBarcode'),
    },
    {
      type: 'select',
      prop: 'listed',
      label: $t('global.stockWarehouse.searchListed'),
      value: '',
      placeholder: $t('global.pleaseSelect') + $t('global.stockWarehouse.searchListed'),
      options: [
        { label: $t('global.stockWarehouse.listedOn'), value: '1' },
        { label: $t('global.stockWarehouse.listedNone'), value: '0' },
      ],
    },
  ] as Array<Record<string, any>>,
});

const resolveStoreId = () => pcStoreId();

const resolveUiStoreId = () => pcStoreId();

const handleTreeSelected = (currentData: any) => {
  selectedCatagoryId.value = currentData?.id ?? null;
  pageInfo.pageNum = 1;
  getList();
};

const search = async (form: any) => {
  searchParams.value = { ...form };
  pageInfo.pageNum = 1;
  await loadStoreUi(resolveUiStoreId());
  getList();
};

const reset = () => {
  formConfig.list.forEach((item) => {
    item.value = null;
  });
  searchParams.value = {};
  selectedCatagoryId.value = null;
  treeKey.value += 1;
  pageInfo.pageNum = 1;
  getCatagoryTree();
  getList();
};

const handleCurrentChange = (currentPage: number) => {
  pageInfo.pageNum = currentPage;
  getList();
};

const handleSizeChange = (pageSize: number) => {
  pageInfo.pageSize = pageSize;
  getList();
};

const getList = async () => {
  const obj: Record<string, any> = {
    ...searchParams.value,
    pageNum: pageInfo.pageNum,
    pageSize: pageInfo.pageSize,
    catagoryId: selectedCatagoryId.value || undefined,
  };
  const storeId = resolveStoreId();
  if (storeId) {
    obj.storeId = storeId;
  } else {
    delete obj.storeId;
  }
  try {
    isLoading.value = true;
    const res = await getStockInventoryApi(obj);
    if (res.code === 200) {
      list.length = 0;
      list.push(...(res.data.list || []));
      total.value = res.data.total || 0;
    } else {
      ElMessage.error(res.msg || $t('global.message.searchError'));
    }
  } catch (error) {
    console.log(error);
  } finally {
    isLoading.value = false;
  }
};

const getCatagoryTree = async () => {
  const storeId = resolveStoreId();
  if (!storeId) {
    treeData.value = [];
    catagoryOptions.splice(0, catagoryOptions.length);
    return;
  }
  try {
    const res = await getCatagoryListApi({ storeId });
    if (res.code === 200) {
      const source = res.data?.list || res.data || [];
      const listData = Array.isArray(source) ? source : [];
      treeData.value = listData.map((item: any) => {
        const listed = Number(item.catagoryStatus) === 1;
        return {
          id: item.catagoryId,
          label: item.catagoryName,
          tag: listed ? '已上架到小程序' : '未上架到小程序',
          tagType: listed ? 'success' : 'info',
        };
      });
      catagoryOptions.splice(
        0,
        catagoryOptions.length,
        ...listData.map((item: any) => ({
          label: item.catagoryName,
          value: String(item.catagoryId),
        })),
      );
    } else {
      ElMessage.error(res.msg || $t('global.message.searchError'));
    }
  } catch (error) {
    console.log(error);
  }
};

const loadLedger = async () => {
  ledgerLoading.value = true;
  try {
    const params: Record<string, any> = {
      productName: ledgerSearch.productName || undefined,
      changeType: ledgerSearch.changeType || undefined,
      bizNo: ledgerSearch.bizNo || undefined,
      pageNum: ledgerPage.pageNum,
      pageSize: ledgerPage.pageSize,
    };
    if (ledgerProductId.value) {
      params.productId = ledgerProductId.value;
    }
    const storeId = resolveStoreId();
    if (storeId) {
      params.storeId = storeId;
    }
    const res = await getStockLedgerApi(params);
    if (res.code === 200) {
      ledgerList.length = 0;
      ledgerList.push(...(res.data.list || []));
      ledgerTotal.value = res.data.total || 0;
    } else {
      ElMessage.error(res.msg || '流水加载失败');
    }
  } finally {
    ledgerLoading.value = false;
  }
};

const openLedger = (row?: any) => {
  if (row) {
    ledgerProductId.value = String(row.goodsId || row.productId || '');
    ledgerTitle.value = `${row.goodsName || row.productName || '货品'} 的出入库记录`;
  } else {
    ledgerProductId.value = '';
    ledgerTitle.value = '出入库记录';
  }
  ledgerSearch.productName = '';
  ledgerSearch.changeType = '';
  ledgerSearch.bizNo = '';
  ledgerPage.pageNum = 1;
  ledgerVisible.value = true;
  loadLedger();
};

function dayText(value: any) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

function moneyText(value: any) {
  if (value === null || value === undefined || value === '') return '';
  return String(value);
}

function marginHint(price: any, cost: any) {
  const priceText = String(price ?? '').trim();
  const costText = String(cost ?? '').trim();
  if (!priceText || !costText) return '';
  const sale = Number(priceText);
  const purchase = Number(costText);
  if (!Number.isFinite(sale) || !Number.isFinite(purchase)) return '';
  const profit = Number((sale - purchase).toFixed(2));
  if (sale === 0) {
    return `${$t('global.stockWarehouse.grossProfit')} ${profit.toFixed(2)}`;
  }
  const rate = Number(((profit / sale) * 100).toFixed(2));
  return `${$t('global.stockWarehouse.grossProfit')} ${profit.toFixed(2)}，${$t('global.stockWarehouse.grossMargin')} ${rate.toFixed(2)}%`;
}

const inboundUnitMargin = computed(() =>
  marginHint(inboundForm.outboundPrice, inboundForm.latestPurchasePrice),
);
const inboundPackMargin = computed(() =>
  marginHint(inboundForm.packPrice, inboundForm.packPurchasePrice),
);
const editUnitMargin = computed(() =>
  marginHint(editForm.outboundPrice, editForm.latestPurchasePrice),
);
const editPackMargin = computed(() =>
  marginHint(editForm.packPrice, editForm.packPurchasePrice),
);

function imageListOf(value: any) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((path) => {
      const relativePath = toRelativeFilePath(path);
      return {
        url: resolveFileUrl(relativePath),
        path: relativePath,
        status: 'success',
        name: relativePath.split('/').pop(),
      };
    });
}

function imageValueOf(list: any[]) {
  return (list || [])
    .map((item) => toRelativeFilePath(item?.path || item?.url || item))
    .filter(Boolean)
    .join(',');
}

function onWarehouseImageSuccess(response: any, file: any) {
  if (response?.data) {
    const path = toRelativeFilePath(response.data);
    file.path = path;
    file.url = resolveFileUrl(path);
  }
}

function fillLegacyFields(target: Record<string, any>, row?: Record<string, any>) {
  const empty = emptyLegacyFields();
  Object.keys(empty).forEach((key) => {
    target[key] = empty[key as keyof typeof empty];
  });
  if (!row) return;
  target.productCode = row.productCode || '';
  target.brand = row.brand || '';
  target.packSpec = row.packSpec || '';
  target.unit = row.unit || '';
  target.packUnit = row.packUnit || '';
  target.packQty = row.packQty == null ? '' : String(row.packQty);
  target.packPrice = moneyText(row.packPrice);
  target.packPurchasePrice = moneyText(row.packPurchasePrice);
  target.latestPurchasePrice = moneyText(row.latestPurchasePrice);
  target.outboundPrice = moneyText(row.outboundPrice);
  target.discountPrice = moneyText(row.discountPrice);
  target.customerName = row.customerName || '';
  target.initialPurchaseDate = dayText(row.initialPurchaseDate);
  target.purchaseDate = dayText(row.purchaseDate);
  target.saleDate = dayText(row.saleDate);
  target.remark = row.remark || '';
  target.productImg = row.productImg || '';
}

function optionalText(value: any) {
  const text = String(value ?? '').trim();
  return text || undefined;
}

function optionalMoney(value: any, label: string) {
  const text = String(value ?? '').trim();
  if (!text) return undefined;
  const num = Number(text);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`${label}必须是大于等于0的数字`);
  }
  return Number(num.toFixed(2));
}

function requiredMoney(value: any, label: string) {
  const text = String(value ?? '').trim();
  if (!text) {
    throw new Error(`请填写${label}`);
  }
  const num = Number(text);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`${label}必须是大于等于0的数字`);
  }
  return Number(num.toFixed(2));
}

function legacyPayload(form: Record<string, any>) {
  return {
    productCode: optionalText(form.productCode),
    brand: optionalText(form.brand),
    packSpec: optionalText(form.packSpec),
    unit: optionalText(form.unit),
    packUnit: optionalText(form.packUnit),
    packQty: optionalText(form.packQty) ? Number(form.packQty) : null,
    packPrice: optionalMoney(form.packPrice, $t('global.stockWarehouse.packPrice')),
    packPurchasePrice: optionalMoney(form.packPurchasePrice, $t('global.stockWarehouse.packCost')),
    latestPurchasePrice: optionalMoney(form.latestPurchasePrice, $t('global.stockWarehouse.unitCost')),
    outboundPrice: requiredMoney(form.outboundPrice, $t('global.stockWarehouse.unitPrice')),
    discountPrice: optionalMoney(form.discountPrice, '优惠价'),
    customerName: optionalText(form.customerName),
    initialPurchaseDate: optionalText(form.initialPurchaseDate),
    purchaseDate: optionalText(form.purchaseDate),
    saleDate: optionalText(form.saleDate),
    remark: optionalText(form.remark),
    productImg: optionalText(form.productImg),
  };
}

const openInbound = () => {
  inboundForm.goodsName = '';
  inboundForm.barcode = '';
  inboundForm.spec = '';
  inboundForm.supplierName = '';
  inboundForm.catagoryId = selectedCatagoryId.value
    ? String(selectedCatagoryId.value)
    : '';
  inboundForm.quantity = '';
  inboundForm.remark = '';
  fillLegacyFields(inboundForm);
  inboundImageList.value = [];
  inboundVisible.value = true;
  searchBrandOptions('', inboundForm.catagoryId, inboundBrandOptions);
};

const openAdjust = (row: any) => {
  adjustForm.id = String(row.id || '');
  adjustForm.goodsName = row.goodsName || '';
  adjustForm.stockQty = Number(row.stockQty || 0);
  adjustForm.adjustType = 'in';
  adjustForm.quantity = '';
  adjustForm.remark = '';
  adjustVisible.value = true;
};

const handleClick = (row: any, label: string) => {
  if (label === '库存流水') {
    openLedger(row);
    return;
  }
  if (label === '库存调整') {
    openAdjust(row);
    return;
  }
  if (label === $t('global.btn.edit')) {
    editForm.id = String(row.id || '');
    editForm.goodsName = row.goodsName || '';
    editForm.barcode = row.barcode || '';
    editForm.spec = row.spec || '';
    editForm.supplierName = row.supplierName || '待完善';
    editForm.catagoryId = row.catagoryId ? String(row.catagoryId) : '';
    fillLegacyFields(editForm, row);
    editImageList.value = imageListOf(row.productImg);
    editVisible.value = true;
    searchBrandOptions('', editForm.catagoryId, editBrandOptions);
    return;
  }
  if (label === $t('global.btn.delete')) {
    handleDelete(row);
  }
};

const saveInbound = async () => {
  // 入库数量先注释，新增货品默认库存为 0
  const quantity = 0;
  if (!inboundForm.goodsName.trim()) {
    ElMessage.warning($t('global.stockWarehouse.needGoodsName'));
    return;
  }
  if (!inboundForm.catagoryId) {
    ElMessage.warning($t('global.stockWarehouse.needCategory'));
    return;
  }
  inboundSaving.value = true;
  try {
    let extra: Record<string, any>;
    try {
      inboundForm.productImg = imageValueOf(inboundImageList.value);
      extra = legacyPayload(inboundForm);
    } catch (error: any) {
      ElMessage.warning(error.message || '商品资料格式不正确');
      return;
    }
    const payload: Record<string, any> = {
      quantity,
      goodsName: inboundForm.goodsName.trim(),
      barcode: inboundForm.barcode.trim() || undefined,
      spec: inboundForm.spec.trim() || undefined,
      supplierName: inboundForm.supplierName.trim() || '待完善',
      catagoryId: inboundForm.catagoryId,
      remark: inboundForm.remark.trim() || undefined,
      ...extra,
    };
    const storeId = resolveStoreId();
    if (storeId) {
      payload.storeId = storeId;
    }
    const res = await inboundWarehouseGoodsApi(payload);
    if (res.code === 200) {
      ElMessage.success('入库成功');
      inboundVisible.value = false;
      getList();
    } else {
      ElMessage.error(res.msg || '入库失败');
    }
  } finally {
    inboundSaving.value = false;
  }
};

const saveBlob = async (blob: Blob, filename: string) => {
  if (blob.type && blob.type.includes('json')) {
    const text = await blob.text();
    try {
      const data = JSON.parse(text);
      ElMessage.error(data.msg || '下载失败');
    } catch {
      ElMessage.error('下载失败');
    }
    return;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

const downloadTemplate = async () => {
  try {
    const blob = await downloadWarehouseGoodsImportTemplateApi();
    await saveBlob(blob instanceof Blob ? blob : new Blob([blob]), '仓库商品导入模板.xlsx');
  } catch (error) {
    console.log(error);
  }
};

const openImport = () => {
  if (!resolveStoreId()) {
    ElMessage.warning('请先选择店铺');
    return;
  }
  importInputRef.value?.click();
};

const onImportFile = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) {
    return;
  }
  const name = file.name.toLowerCase();
  if (!name.endsWith('.xlsx') && !name.endsWith('.xls')) {
    ElMessage.warning('请上传xlsx或xls格式的Excel文件');
    return;
  }
  try {
    await ElMessageBox.confirm(
      `确认导入「${file.name}」到当前店铺仓库？分类将按中文名称匹配。`,
      '导入仓库商品',
      { type: 'warning', confirmButtonText: '开始导入', cancelButtonText: '取消' },
    );
  } catch {
    return;
  }
  importing.value = true;
  importLoading = ElLoading.service({
    lock: true,
    fullscreen: true,
    text: '正在导入仓库商品，请勿切换页面',
    background: 'rgba(0, 0, 0, 0.45)',
  });
  try {
    const payload: { file: File; storeId?: string } = { file };
    const storeId = resolveStoreId();
    if (storeId) {
      payload.storeId = String(storeId);
    }
    const res = await importWarehouseGoodsApi(payload);
    if (res.code === 200) {
      const data = res.data || {};
      importResult.successCount = Number(data.successCount || 0);
      importResult.failCount = Number(data.failCount || 0);
      importResult.failures = data.failures || [];
      getCatagoryTree();
      getList();
      if (importResult.failCount > 0) {
        importResultVisible.value = true;
        ElMessage.warning(res.msg || '部分数据导入失败');
      } else {
        ElMessage.success(res.msg || '导入成功');
      }
    } else {
      ElMessage.error(res.msg || '导入失败');
    }
  } catch (error) {
    console.log(error);
  } finally {
    importing.value = false;
    closeImportLoading();
  }
};

const saveAdjust = async () => {
  const quantity = Number(adjustForm.quantity);
  if (!Number.isInteger(quantity) || quantity <= 0) {
    ElMessage.warning('调整数量必须是大于0的整数');
    return;
  }
  if (adjustForm.adjustType === 'out' && quantity > Number(adjustForm.stockQty || 0)) {
    ElMessage.warning('减货数量不能大于当前库存');
    return;
  }
  adjustSaving.value = true;
  try {
    const res = await adjustWarehouseGoodsApi({
      id: adjustForm.id,
      quantity,
      adjustType: adjustForm.adjustType,
      remark: adjustForm.remark.trim() || undefined,
    });
    if (res.code === 200) {
      ElMessage.success(adjustForm.adjustType === 'out' ? '减货成功' : '补货成功');
      adjustVisible.value = false;
      getList();
    } else {
      ElMessage.error(res.msg || '库存调整失败');
    }
  } finally {
    adjustSaving.value = false;
  }
};

const saveEdit = async () => {
  if (!editForm.goodsName.trim()) {
    ElMessage.warning('请填写品名');
    return;
  }
  if (!editForm.catagoryId) {
    ElMessage.warning('请选择商品分类');
    return;
  }
  editSaving.value = true;
  try {
    let extra: Record<string, any>;
    try {
      editForm.productImg = imageValueOf(editImageList.value);
      extra = legacyPayload(editForm);
    } catch (error: any) {
      ElMessage.warning(error.message || '商品资料格式不正确');
      return;
    }
    const res = await updateWarehouseGoodsApi({
      id: editForm.id,
      goodsName: editForm.goodsName.trim(),
      barcode: editForm.barcode.trim(),
      spec: editForm.spec.trim(),
      supplierName: editForm.supplierName.trim() || '待完善',
      catagoryId: editForm.catagoryId,
      ...extra,
    });
    if (res.code === 200) {
      ElMessage.success($t('global.message.success'));
      editVisible.value = false;
      getList();
    } else {
      ElMessage.error(res.msg || '保存失败');
    }
  } finally {
    editSaving.value = false;
  }
};

const handleDelete = (row: any) => {
  const listed = Number(row.listed) === 1;
  ElMessageBox.confirm(
    listed
      ? '删除后该货品会从仓库移除，对应上架商品也会一并删除。'
      : '删除后该货品会从仓库移除。',
    $t('global.tip'),
    {
      confirmButtonText: $t('global.btn.confirm'),
      cancelButtonText: $t('global.btn.cancel'),
      type: 'warning',
    },
  ).then(async () => {
    const res = await deleteWarehouseGoodsApi(row.id);
    if (res.code === 200) {
      ElMessage.success($t('global.message.success'));
      getList();
    } else {
      ElMessage.error(res.msg || '删除失败');
    }
  });
};

const searchLedger = () => {
  ledgerPage.pageNum = 1;
  loadLedger();
};

const resetLedger = () => {
  ledgerSearch.productName = '';
  ledgerSearch.changeType = '';
  ledgerSearch.bizNo = '';
  ledgerPage.pageNum = 1;
  loadLedger();
};

const handleLedgerPage = (currentPage: number) => {
  ledgerPage.pageNum = currentPage;
  loadLedger();
};

const handleLedgerSize = (pageSize: number) => {
  ledgerPage.pageSize = pageSize;
  loadLedger();
};

onBeforeUnmount(() => {
  closeImportLoading();
});

onMounted(async () => {
  const dict = await getDict('product_status');
  productStatusDict.splice(0, productStatusDict.length, ...dict);
  await ensurePcStoreId();
  await loadStoreUi(resolveUiStoreId());
  await getCatagoryTree();
  getList();
});
</script>

<template>
  <div v-loading="isLoading" class="warehouse-page pd5">
    <el-card class="tree-card xy-scroll">
      <div class="tree-title">{{ $t('global.product.catagory') }}</div>
      <Tree
        :key="treeKey"
        :tree-data="treeData"
        :show-checkbox="false"
        @selected="handleTreeSelected"
      />
    </el-card>
    <div class="right-content">
      <el-card>
        <Filter :form-config="formConfig" @search="search" @reset="reset">
          <template #extra>
            <el-button
              v-if="storeUi.showStock"
              type="success"
              :icon="Plus"
              @click="openInbound()"
            >
              新增入库
            </el-button>
            <el-button
              v-if="storeUi.showStock"
              :icon="Download"
              @click="downloadTemplate"
            >
              下载导入模板
            </el-button>
            <el-button
              v-if="storeUi.showStock"
              type="primary"
              :icon="Upload"
              :loading="importing"
              @click="openImport"
            >
              导入
            </el-button>
            <!-- 出入库记录先注释
            <el-button
              v-if="storeUi.showStock"
              :icon="Tickets"
              @click="openLedger()"
            >
              出入库记录
            </el-button>
            -->
          </template>
        </Filter>
      </el-card>
      <el-card class="table-box mgt5">
        <Table
          :table-config="tableConfig"
          :list="list"
          :total="total"
          @handle-click="handleClick"
          @handle-current-change="handleCurrentChange"
          @handle-size-change="handleSizeChange"
        />
      </el-card>
    </div>

    <el-dialog
      v-model="ledgerVisible"
      :title="ledgerTitle"
      width="1080px"
      :close-on-click-modal="false"
    >
      <div class="ledger-filter">
        <el-input
          v-if="!ledgerProductId"
          v-model="ledgerSearch.productName"
          clearable
          placeholder="货品名称"
          style="width: 160px"
        />
        <el-select
          v-model="ledgerSearch.changeType"
          clearable
          placeholder="变动类型"
          style="width: 160px"
        >
          <el-option
            v-for="item in changeTypeDict"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
        <el-input
          v-model="ledgerSearch.bizNo"
          clearable
          placeholder="入库单号或订单号"
          style="width: 220px"
        />
        <el-button type="primary" @click="searchLedger">搜索</el-button>
        <el-button @click="resetLedger">重置</el-button>
      </div>
      <div v-loading="ledgerLoading" class="ledger-box">
        <Table
          :table-config="ledgerTableConfig"
          :list="ledgerList"
          :total="ledgerTotal"
          @handle-current-change="handleLedgerPage"
          @handle-size-change="handleLedgerSize"
        />
      </div>
    </el-dialog>

    <el-dialog
      v-model="inboundVisible"
      class="warehouse-dialog"
      width="860px"
      :close-on-click-modal="false"
    >
      <template #header>
        <div class="dialog-head">
          <div class="dialog-head-mark">入</div>
          <div>
            <div class="dialog-head-title">{{ $t('global.stockWarehouse.addTitle') }}</div>
            <div class="dialog-head-hint">{{ $t('global.stockWarehouse.addHint') }}</div>
          </div>
        </div>
      </template>
      <el-form label-width="120px" class="warehouse-form xy-scroll">
        <section class="form-section form-section--basic">
          <div class="form-section-head">
            <span class="form-section-mark">01</span>
            <div>
              <div class="form-section-title">{{ $t('global.stockWarehouse.basicInfo') }}</div>
              <div class="form-section-hint">{{ $t('global.stockWarehouse.basicHint') }}</div>
            </div>
          </div>
          <el-row :gutter="12">
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.category')" required>
                <el-select
                  v-model="inboundForm.catagoryId"
                  :placeholder="$t('global.stockWarehouse.needCategory')"
                  style="width: 100%"
                  @change="() => { inboundForm.brand = ''; searchBrandOptions('', inboundForm.catagoryId, inboundBrandOptions); }"
                >
                  <el-option
                    v-for="item in catagoryOptions"
                    :key="String(item.value)"
                    :label="item.label"
                    :value="item.value"
                  />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.goodsName')" required>
                <el-input v-model="inboundForm.goodsName" :placeholder="$t('global.stockWarehouse.needGoodsName')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.productCode')">
                <el-input v-model="inboundForm.productCode" :placeholder="$t('global.stockWarehouse.optional')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.barcode')">
                <el-input v-model="inboundForm.barcode" :placeholder="$t('global.stockWarehouse.optional')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.brand')">
                <el-select
                  v-model="inboundForm.brand"
                  filterable
                  remote
                  allow-create
                  default-first-option
                  clearable
                  :disabled="!inboundForm.catagoryId"
                  :remote-method="remoteInboundBrand"
                  :placeholder="$t('global.stockWarehouse.brandPlaceholder')"
                  style="width: 100%"
                >
                  <el-option
                    v-for="item in inboundBrandOptions"
                    :key="item"
                    :label="item"
                    :value="item"
                  />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.spec')">
                <el-input v-model="inboundForm.spec" :placeholder="$t('global.stockWarehouse.specPlaceholder')" />
              </el-form-item>
            </el-col>
            <el-col :span="24">
              <el-form-item :label="$t('global.stockWarehouse.remark')">
                <el-input v-model="inboundForm.remark" :placeholder="$t('global.stockWarehouse.remarkPlaceholder')" />
              </el-form-item>
            </el-col>
            <el-col :span="24">
              <el-form-item :label="$t('global.stockWarehouse.productImg')">
                <el-upload
                  v-model:file-list="inboundImageList"
                  :action="uploadAction"
                  :headers="uploadHeaders"
                  list-type="picture-card"
                  :limit="3"
                  :on-success="onWarehouseImageSuccess"
                >
                  <el-icon><Plus /></el-icon>
                </el-upload>
                <div class="el-upload__tip">{{ $t('global.stockWarehouse.imageTip') }}</div>
              </el-form-item>
            </el-col>
          </el-row>
        </section>
        <section class="form-section form-section--unit">
          <div class="form-section-head">
            <span class="form-section-mark">02</span>
            <div>
              <div class="form-section-title">{{ $t('global.stockWarehouse.unitInfo') }}</div>
              <div class="form-section-hint">{{ $t('global.stockWarehouse.unitHint') }}</div>
            </div>
          </div>
          <el-row :gutter="12">
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.unit')">
                <el-input v-model="inboundForm.unit" :placeholder="$t('global.stockWarehouse.unitPlaceholder')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.unitPrice')" required>
                <el-input v-model="inboundForm.outboundPrice" :placeholder="$t('global.stockWarehouse.needUnitPrice')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.unitCost')">
                <el-input v-model="inboundForm.latestPurchasePrice" :placeholder="$t('global.stockWarehouse.optional')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.discountPrice')">
                <el-input v-model="inboundForm.discountPrice" :placeholder="$t('global.stockWarehouse.optional')" />
              </el-form-item>
            </el-col>
            <el-col v-if="inboundUnitMargin" :span="24">
              <div class="margin-hint" :class="{ 'margin-hint--loss': inboundUnitMargin.includes('-') }">
                {{ inboundUnitMargin }}
              </div>
            </el-col>
          </el-row>
        </section>
        <section class="form-section form-section--pack">
          <div class="form-section-head">
            <span class="form-section-mark">03</span>
            <div>
              <div class="form-section-title">{{ $t('global.stockWarehouse.packInfo') }}</div>
              <div class="form-section-hint">{{ $t('global.stockWarehouse.packHint') }}</div>
            </div>
          </div>
          <el-row :gutter="12">
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.packSpec')">
                <el-input v-model="inboundForm.packSpec" :placeholder="$t('global.stockWarehouse.optional')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.packUnit')">
                <el-input v-model="inboundForm.packUnit" :placeholder="$t('global.stockWarehouse.packUnitPlaceholder')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.packQty')">
                <el-input v-model="inboundForm.packQty" :placeholder="$t('global.stockWarehouse.packQtyPlaceholder')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.packPrice')">
                <el-input v-model="inboundForm.packPrice" :placeholder="$t('global.stockWarehouse.optional')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.packCost')">
                <el-input v-model="inboundForm.packPurchasePrice" :placeholder="$t('global.stockWarehouse.optional')" />
              </el-form-item>
            </el-col>
            <el-col v-if="inboundPackMargin" :span="24">
              <div class="margin-hint" :class="{ 'margin-hint--loss': inboundPackMargin.includes('-') }">
                {{ inboundPackMargin }}
              </div>
            </el-col>
          </el-row>
        </section>
        <section class="form-section form-section--other">
          <div class="form-section-head">
            <span class="form-section-mark">04</span>
            <div>
              <div class="form-section-title">{{ $t('global.stockWarehouse.otherInfo') }}</div>
              <div class="form-section-hint">{{ $t('global.stockWarehouse.otherHint') }}</div>
            </div>
          </div>
          <el-row :gutter="12">
            <!-- 客户名称先注释
            <el-col :span="12">
              <el-form-item label="客户名称">
                <el-input v-model="inboundForm.customerName" placeholder="选填" />
              </el-form-item>
            </el-col>
            -->
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.supplier')">
                <el-input
                  v-model="inboundForm.supplierName"
                  :placeholder="$t('global.stockWarehouse.supplierPlaceholder')"
                />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.initialPurchaseDate')">
                <el-date-picker
                  v-model="inboundForm.initialPurchaseDate"
                  type="date"
                  value-format="YYYY-MM-DD"
                  :placeholder="$t('global.stockWarehouse.optional')"
                  style="width: 100%"
                />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.purchaseDate')">
                <el-date-picker
                  v-model="inboundForm.purchaseDate"
                  type="date"
                  value-format="YYYY-MM-DD"
                  :placeholder="$t('global.stockWarehouse.optional')"
                  style="width: 100%"
                />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.saleDate')">
                <el-date-picker
                  v-model="inboundForm.saleDate"
                  type="date"
                  value-format="YYYY-MM-DD"
                  :placeholder="$t('global.stockWarehouse.optional')"
                  style="width: 100%"
                />
              </el-form-item>
            </el-col>
            <!-- 入库数量先注释
            <el-col :span="12">
              <el-form-item label="入库数量">
                <el-input v-model="inboundForm.quantity" placeholder="请输入入库数量" />
              </el-form-item>
            </el-col>
            -->
          </el-row>
        </section>
      </el-form>
      <template #footer>
        <el-button @click="inboundVisible = false">取消</el-button>
        <el-button type="primary" :loading="inboundSaving" @click="saveInbound">
          确认入库
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="adjustVisible"
      title="库存调整"
      width="480px"
      :close-on-click-modal="false"
    >
      <el-form label-width="90px">
        <el-form-item label="货品名称">
          <el-input :model-value="adjustForm.goodsName" disabled />
        </el-form-item>
        <el-form-item label="当前库存">
          <el-input :model-value="String(adjustForm.stockQty)" disabled />
        </el-form-item>
        <el-form-item label="调整类型">
          <el-radio-group v-model="adjustForm.adjustType">
            <el-radio value="in">补货</el-radio>
            <el-radio value="out">减货</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="adjustForm.adjustType === 'out' ? '减货数量' : '补货数量'">
          <el-input
            v-model="adjustForm.quantity"
            :placeholder="adjustForm.adjustType === 'out' ? '请输入减货数量' : '请输入补货数量'"
          />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="adjustForm.remark" placeholder="选填" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="adjustVisible = false">取消</el-button>
        <el-button type="primary" :loading="adjustSaving" @click="saveAdjust">
          确认调整
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="editVisible"
      class="warehouse-dialog"
      width="860px"
      :close-on-click-modal="false"
    >
      <template #header>
        <div class="dialog-head">
          <div class="dialog-head-mark dialog-head-mark--edit">编</div>
          <div>
            <div class="dialog-head-title">{{ $t('global.stockWarehouse.editTitle') }}</div>
            <div class="dialog-head-hint">{{ $t('global.stockWarehouse.editHint') }}</div>
          </div>
        </div>
      </template>
      <el-form label-width="120px" class="warehouse-form xy-scroll">
        <section class="form-section form-section--basic">
          <div class="form-section-head">
            <span class="form-section-mark">01</span>
            <div>
              <div class="form-section-title">{{ $t('global.stockWarehouse.basicInfo') }}</div>
              <div class="form-section-hint">{{ $t('global.stockWarehouse.basicHint') }}</div>
            </div>
          </div>
          <el-row :gutter="12">
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.category')" required>
                <el-select
                  v-model="editForm.catagoryId"
                  :placeholder="$t('global.stockWarehouse.needCategory')"
                  style="width: 100%"
                  @change="() => { searchBrandOptions(editForm.brand, editForm.catagoryId, editBrandOptions); }"
                >
                  <el-option
                    v-for="item in catagoryOptions"
                    :key="String(item.value)"
                    :label="item.label"
                    :value="item.value"
                  />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.goodsName')" required>
                <el-input v-model="editForm.goodsName" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.productCode')">
                <el-input v-model="editForm.productCode" :placeholder="$t('global.stockWarehouse.optional')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.barcode')">
                <el-input v-model="editForm.barcode" :placeholder="$t('global.stockWarehouse.optional')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.brand')">
                <el-select
                  v-model="editForm.brand"
                  filterable
                  remote
                  allow-create
                  default-first-option
                  clearable
                  :disabled="!editForm.catagoryId"
                  :remote-method="remoteEditBrand"
                  :placeholder="$t('global.stockWarehouse.brandPlaceholder')"
                  style="width: 100%"
                >
                  <el-option
                    v-for="item in editBrandOptions"
                    :key="item"
                    :label="item"
                    :value="item"
                  />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.spec')">
                <el-input v-model="editForm.spec" :placeholder="$t('global.stockWarehouse.specPlaceholder')" />
              </el-form-item>
            </el-col>
            <el-col :span="24">
              <el-form-item :label="$t('global.stockWarehouse.remark')">
                <el-input v-model="editForm.remark" :placeholder="$t('global.stockWarehouse.remarkPlaceholder')" />
              </el-form-item>
            </el-col>
            <el-col :span="24">
              <el-form-item :label="$t('global.stockWarehouse.productImg')">
                <el-upload
                  v-model:file-list="editImageList"
                  :action="uploadAction"
                  :headers="uploadHeaders"
                  list-type="picture-card"
                  :limit="3"
                  :on-success="onWarehouseImageSuccess"
                >
                  <el-icon><Plus /></el-icon>
                </el-upload>
                <div class="el-upload__tip">{{ $t('global.stockWarehouse.imageTipEdit') }}</div>
              </el-form-item>
            </el-col>
          </el-row>
        </section>
        <section class="form-section form-section--unit">
          <div class="form-section-head">
            <span class="form-section-mark">02</span>
            <div>
              <div class="form-section-title">{{ $t('global.stockWarehouse.unitInfo') }}</div>
              <div class="form-section-hint">{{ $t('global.stockWarehouse.unitHint') }}</div>
            </div>
          </div>
          <el-row :gutter="12">
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.unit')">
                <el-input v-model="editForm.unit" :placeholder="$t('global.stockWarehouse.unitPlaceholder')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.unitPrice')" required>
                <el-input v-model="editForm.outboundPrice" :placeholder="$t('global.stockWarehouse.needUnitPrice')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.unitCost')">
                <el-input v-model="editForm.latestPurchasePrice" :placeholder="$t('global.stockWarehouse.optional')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.discountPrice')">
                <el-input v-model="editForm.discountPrice" :placeholder="$t('global.stockWarehouse.optional')" />
              </el-form-item>
            </el-col>
            <el-col v-if="editUnitMargin" :span="24">
              <div class="margin-hint" :class="{ 'margin-hint--loss': editUnitMargin.includes('-') }">
                {{ editUnitMargin }}
              </div>
            </el-col>
          </el-row>
        </section>
        <section class="form-section form-section--pack">
          <div class="form-section-head">
            <span class="form-section-mark">03</span>
            <div>
              <div class="form-section-title">{{ $t('global.stockWarehouse.packInfo') }}</div>
              <div class="form-section-hint">{{ $t('global.stockWarehouse.packHint') }}</div>
            </div>
          </div>
          <el-row :gutter="12">
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.packSpec')">
                <el-input v-model="editForm.packSpec" :placeholder="$t('global.stockWarehouse.optional')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.packUnit')">
                <el-input v-model="editForm.packUnit" :placeholder="$t('global.stockWarehouse.packUnitPlaceholder')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.packQty')">
                <el-input v-model="editForm.packQty" :placeholder="$t('global.stockWarehouse.packQtyPlaceholder')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.packPrice')">
                <el-input v-model="editForm.packPrice" :placeholder="$t('global.stockWarehouse.optional')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.packCost')">
                <el-input v-model="editForm.packPurchasePrice" :placeholder="$t('global.stockWarehouse.optional')" />
              </el-form-item>
            </el-col>
            <el-col v-if="editPackMargin" :span="24">
              <div class="margin-hint" :class="{ 'margin-hint--loss': editPackMargin.includes('-') }">
                {{ editPackMargin }}
              </div>
            </el-col>
          </el-row>
        </section>
        <section class="form-section form-section--other">
          <div class="form-section-head">
            <span class="form-section-mark">04</span>
            <div>
              <div class="form-section-title">{{ $t('global.stockWarehouse.otherInfo') }}</div>
              <div class="form-section-hint">{{ $t('global.stockWarehouse.otherHint') }}</div>
            </div>
          </div>
          <el-row :gutter="12">
            <!-- 客户名称先注释
            <el-col :span="12">
              <el-form-item label="客户名称">
                <el-input v-model="editForm.customerName" placeholder="选填" />
              </el-form-item>
            </el-col>
            -->
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.supplier')">
                <el-input v-model="editForm.supplierName" :placeholder="$t('global.stockWarehouse.supplierPlaceholder')" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.initialPurchaseDate')">
                <el-date-picker
                  v-model="editForm.initialPurchaseDate"
                  type="date"
                  value-format="YYYY-MM-DD"
                  :placeholder="$t('global.stockWarehouse.optional')"
                  style="width: 100%"
                />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.purchaseDate')">
                <el-date-picker
                  v-model="editForm.purchaseDate"
                  type="date"
                  value-format="YYYY-MM-DD"
                  :placeholder="$t('global.stockWarehouse.optional')"
                  style="width: 100%"
                />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item :label="$t('global.stockWarehouse.saleDate')">
                <el-date-picker
                  v-model="editForm.saleDate"
                  type="date"
                  value-format="YYYY-MM-DD"
                  :placeholder="$t('global.stockWarehouse.optional')"
                  style="width: 100%"
                />
              </el-form-item>
            </el-col>
          </el-row>
        </section>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="editSaving" @click="saveEdit">
          保存
        </el-button>
      </template>
    </el-dialog>

    <input
      ref="importInputRef"
      type="file"
      accept=".xlsx,.xls"
      style="display: none"
      @change="onImportFile"
    />

    <el-dialog
      v-model="importResultVisible"
      title="导入结果"
      width="720px"
      :close-on-click-modal="false"
    >
      <p class="import-summary">
        成功 {{ importResult.successCount }} 条，失败 {{ importResult.failCount }} 条
      </p>
      <el-table :data="importResult.failures" max-height="420" border>
        <el-table-column prop="rowNum" label="行号" width="80" />
        <el-table-column prop="goodsName" label="商品名称" min-width="160" />
        <el-table-column prop="message" label="失败原因" min-width="280" />
      </el-table>
      <template #footer>
        <el-button type="primary" @click="importResultVisible = false">知道了</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
@use "#/styles/style.scss" as *;

.warehouse-page {
  flex-direction: row;
  gap: 10px;
}

.tree-card {
  flex-shrink: 0;
  width: 200px;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
}

.tree-title {
  margin-bottom: 10px;
  font-weight: 600;
}

.right-content {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.table-box {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.ledger-filter {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
}

.ledger-box {
  display: flex;
  flex-direction: column;
  height: 460px;
  min-height: 0;
  overflow: hidden;
}

.import-summary {
  margin: 0 0 12px;
}

.dialog-head {
  display: flex;
  gap: 12px;
  align-items: center;
}

.dialog-head-mark {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  font-size: 16px;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(145deg, #14b8a6, #0f766e);
  border-radius: 10px;
}

.dialog-head-mark--edit {
  background: linear-gradient(145deg, #3b82f6, #1d4ed8);
}

.dialog-head-title {
  font-size: 16px;
  font-weight: 700;
  line-height: 1.2;
}

.dialog-head-hint {
  margin-top: 4px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.warehouse-form {
  max-height: 68vh;
  padding-right: 4px;
  overflow-y: auto;
}

.form-section {
  margin-bottom: 14px;
  padding: 14px 14px 2px;
  background: var(--el-fill-color-blank);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
  box-shadow: 0 1px 2px rgb(15 23 42 / 4%);
}

.form-section-head {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 12px;
  padding-bottom: 10px;
  border-bottom: 1px dashed var(--el-border-color-lighter);
}

.form-section-mark {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  font-size: 12px;
  font-weight: 700;
  color: #0f766e;
  background: #ccfbf1;
  border-radius: 8px;
}

.form-section--unit .form-section-mark {
  color: #1d4ed8;
  background: #dbeafe;
}

.form-section--pack .form-section-mark {
  color: #c2410c;
  background: #ffedd5;
}

.form-section--other .form-section-mark {
  color: #6d28d9;
  background: #ede9fe;
}

.form-section-title {
  font-weight: 700;
  line-height: 1.2;
}

.form-section-hint {
  margin-top: 2px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.form-section :deep(.el-form-item__label) {
  color: var(--el-text-color-regular);
}

.form-section--unit :deep(.el-input__wrapper),
.form-section--pack :deep(.el-input__wrapper) {
  background: var(--el-fill-color-light);
}

.margin-hint {
  margin: -4px 0 12px;
  padding: 8px 12px;
  font-size: 13px;
  line-height: 1.4;
  color: #0f766e;
  background: #f0fdfa;
  border-radius: 8px;
}

.margin-hint--loss {
  color: #b91c1c;
  background: #fef2f2;
}
</style>
