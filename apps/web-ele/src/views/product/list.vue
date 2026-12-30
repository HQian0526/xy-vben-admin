<!-- eslint-disable vue/no-unused-refs -->
<!-- eslint-disable unicorn/prefer-spread -->
<!-- eslint-disable no-console -->
<!-- 商品列表页：左侧分类树 + 右侧模糊查询与列表 -->
<script lang="ts" setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';

import { Plus } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';

import {
  addProductApi,
  deleteProductApi,
  editProductApi,
  getCatagoryListApi,
  getProductListApi,
  getStoreListApi,
  getUnlistedWarehouseGoodsApi,
  getWarehouseGoodsApi,
  batchShelfWarehouseGoodsApi,
} from '#/api';
import Edit from '#/components/edit/index.vue';
import Filter from '#/components/filter/index.vue';
import Table from '#/components/table/index.vue';
import Tree from '#/components/tree/index.vue';
import { $t } from '#/locales';
import { ensurePcStoreId, pcStoreId } from '#/store';
import { getDict, toRelativeFilePath } from '#/utils';

/**
 * 店铺小程序权限（「系统管理-小程序权限配置」中维护）：
 * showStock 控制商品弹窗是否可设置库存，enablePay 控制是否可设置价格/会员价
 */
const storeUi = reactive({
  showStock: true,
  enablePay: true,
  enableRecharge: true,
  miniappType: 1,
});

const showStockField = computed(() => storeUi.showStock);
const usesWarehouse = computed(
  () => showStockField.value && Number(storeUi.miniappType) !== 2,
);
const showPayFields = computed(() => storeUi.enablePay);
const showMemberPrice = computed(
  () => storeUi.enablePay && storeUi.enableRecharge,
);

function flagOn(value: any, fallback: boolean) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }
  return Number(value) === 1;
}

/**
 * 拉取店铺小程序权限：库存是否展示、是否接入支付。
 * 取不到配置时按「全部展示」，保持原有录入能力。
 */
async function loadStoreUi(storeId?: any) {
  const id =
    storeId === null || storeId === undefined ? '' : String(storeId).trim();
  if (!id) {
    storeUi.showStock = true;
    storeUi.enablePay = true;
    storeUi.enableRecharge = true;
    storeUi.miniappType = 1;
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
    // 预约服务类店铺默认不展示库存，与后端 MiniappUiHelper 一致
    const defaultFlag = Number(store.miniappType) !== 2;
    storeUi.showStock = flagOn(store.showStock, defaultFlag);
    storeUi.enablePay = flagOn(store.enablePay, true);
    storeUi.enableRecharge =
      storeUi.enablePay && flagOn(store.enableRecharge, true);
    storeUi.miniappType = Number(store.miniappType) === 2 ? 2 : 1;
  } catch (error) {
    console.log(error);
  }
}

const isLoading = ref(false);
const treeKey = ref(0);
//* *************左侧树相关变量**************
const treeData = ref<Array<{ id: any; label: string }>>([]); // 一层分类树数据
const selectedCatagoryId = ref<any>(null); // 当前选中的分类id
// 弹窗「所属分类」下拉选项（与左侧树同源）
const catagoryOptions = reactive<Array<{ label: string; value: any }>>([]);
const unlistedWarehouse = ref<any[]>([]);
const warehouseGoods = ref<any[]>([]);
const selectedWarehouse = ref<any>(null);
const typedProductName = ref('');
const warehousePickerVisible = ref(false);
const warehousePickerKeyword = ref('');
const warehousePickerId = ref('');
const declinedWarehouseNames = ref<string[]>([]);
const editForm = ref();
//* *************table相关变量**************
const productStatusDict = reactive<Array<{ label: string; value: any }>>([]); // 商品状态字典
const total = ref(10);
const pageInfo = reactive({
  pageNum: 1,
  pageSize: 10,
});
const searchParams = ref<Record<string, any>>({}); // 缓存查询条件，供分页复用
const shelfVisible = ref(false);
const shelfSaving = ref(false);
const shelfLoading = ref(false);
const shelfKeyword = ref('');
const shelfRows = ref<any[]>([]);
const shelfTableRef = ref();
const shelfPage = reactive({
  pageNum: 1,
  pageSize: 10,
  total: 0,
});
const shelfSelectedMap = reactive<Record<string, any>>({});
let shelfRestoring = false;
// 表格配置
const tableColumns = [
    {
      prop: 'productImg',
      label: $t('global.product.productImg'),
      type: 'image',
      width: '90px',
    },
    {
      prop: 'productName',
      label: $t('global.product.productName'),
    },
    {
      prop: 'orderNum',
      label: $t('global.product.orderNum'),
      width: '90px',
    },
    {
      prop: 'price',
      label: $t('global.product.price'),
    },
    {
      prop: 'limitQty',
      label: '限购',
      width: '110px',
      cellMode: 'nowrap',
      filter: (_value: any, row: any) => formatLimitText(row),
    },
    {
      prop: 'memberPrice',
      label: $t('global.product.memberPrice'),
      filter: (value: any) => {
        return value == null || value === '' ? '-' : value;
      },
    },
    {
      prop: 'productNum',
      label: $t('global.product.productNum'),
    },
    {
      prop: 'saleNum',
      label: $t('global.product.saleNum'),
    },
    {
      prop: 'remark',
      label: $t('global.product.remark'),
      width: '280px',
    },
    {
      prop: 'createdBy',
      label: $t('global.product.createdBy'),
    },
    {
      prop: 'createdTime',
      label: $t('global.createdTime'),
      filter: (value: any) => {
        return value ? value.slice(0, 10) : '';
      },
    },
    {
      prop: 'productStatus',
      label: $t('global.product.productStatus'),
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
      operations: [
        {
          type: 'primary',
          label: $t('global.btn.edit'),
          isShow: () => !usesWarehouse.value,
        },
        {
          type: 'warning',
          label: $t('global.btn.offShelf'),
          isShow: (item: any) => Number(item.productStatus) === 1,
        },
        {
          type: 'danger',
          label: $t('global.btn.delete'),
          isShow: () => !showStockField.value && !usesWarehouse.value,
        },
      ],
    },
];
const tableConfig = computed(() => ({
  list: tableColumns.filter(
    (col) => col.prop !== 'memberPrice' || showMemberPrice.value,
  ),
}));
// 表格数据
const list = reactive<any[]>([]);

//* *************filter相关变量**************
// const isCollapsed = ref(false);
// 头部搜索框：商品名称、状态模糊/筛选
const formConfig = reactive({
  list: [
    {
      type: 'input',
      prop: 'productName',
      label: $t('global.product.productName'),
      value: '',
      placeholder: `${$t('global.pleaseEnter')}${$t('global.product.productName')}`,
    },
    {
      type: 'select',
      prop: 'productStatus',
      label: $t('global.product.productStatus'),
      value: '',
      placeholder: `${$t('global.pleaseSelect')}${$t('global.product.productStatus')}`,
      options: productStatusDict,
    },
  ] as Array<Record<string, any>>,
});
//* *************edit相关变量**************
const itemVisible = ref(false); // 是否展示弹窗
const formTitle = ref(''); // 弹窗标题
const formInfo = ref<Record<string, any>>({}); // 弹窗其他信息
// 弹窗表单配置（价格/会员价、库存按店铺权限动态显示）
const editConfigBase = [
  {
    label: $t('global.product.belongCatagory'),
    name: 'catagoryId',
    type: 'select',
    span: 24,
    options: catagoryOptions,
  },
  {
    label: $t('global.product.productName'),
    name: 'productName',
    type: 'input',
    span: 24,
  },
  {
    label: '条码',
    name: 'barcode',
    type: 'input',
    span: 24,
    placeholder: '选填',
  },
  {
    label: '规格',
    name: 'spec',
    type: 'input',
    span: 24,
    placeholder: '选填，如 1*15',
  },
  {
    label: '小单位限购',
    name: 'limitSmall',
    type: 'number',
    span: 24,
    min: 0,
    placeholder: '0或不填表示不限，按瓶等小单位',
  },
  {
    label: '大单位限购',
    name: 'limitPack',
    type: 'number',
    span: 24,
    min: 0,
    placeholder: '0或不填表示不限，按件等大单位',
  },
  {
    label: $t('global.product.price'),
    name: 'price',
    type: 'input',
    span: 24,
    onlyNumber: true,
    placeholder: '选填',
    append: {
      label: '元',
    },
  },
  {
    label: $t('global.product.memberPrice'),
    name: 'memberPrice',
    type: 'input',
    span: 24,
    onlyNumber: true,
    placeholder: '选填，须低于常规价',
    append: {
      label: '元',
    },
  },
  {
    label: $t('global.product.productNum'),
    name: 'productNum',
    type: 'input',
    span: 24,
    placeholder: '选填，作为期初库存',
  },
  {
    label: $t('global.product.productStatus'),
    name: 'productStatus',
    type: 'select',
    span: 24,
    options: productStatusDict,
  },
  {
    label: $t('global.product.orderNum'),
    name: 'orderNum',
    type: 'number',
    span: 24,
    min: 0,
  },
  // {
  //   label: $t('global.product.homeRecommend'),
  //   name: 'homeRecommend',
  //   type: 'select',
  //   span: 24,
  //   options: [
  //     { label: '否', value: 0 },
  //     { label: '是', value: 1 },
  //   ],
  // },
  {
    label: $t('global.product.remark'),
    name: 'remark',
    type: 'textarea',
    span: 24,
  },
  {
    label: $t('global.product.productImg'),
    name: 'productImg',
    type: 'uploadImg',
    span: 24,
    limit: 3,
    sortable: true,
    tip: '最多上传3张，拖动图片可调整顺序，第一张为封面',
  },
];
const editConfig = computed(() =>
  editConfigBase
    .filter((item) => {
      // 未开启「库存是否展示」→ 不显示库存设置
      if (item.name === 'productNum') {
        return showStockField.value;
      }
      // 未开启「是否接入支付功能」→ 不显示价格、会员价
      if (item.name === 'price') {
        return showPayFields.value;
      }
      if (item.name === 'memberPrice') {
        return showMemberPrice.value;
      }
      const mode = Number(formInfo.value?.sellMode);
      const packQty = Number(formInfo.value?.packQty || 0);
      if (item.name === 'limitSmall') {
        return mode !== 2;
      }
      if (item.name === 'limitPack') {
        return mode !== 1 && packQty > 1;
      }
      return true;
    })
    .map((item) => {
      const adding = formTitle.value === $t('global.btn.add');
      if (item.name === 'productName' && adding && usesWarehouse.value) {
        return {
          ...item,
          type: 'autocomplete',
          placeholder: '请输入商品名称，若商品不在仓库中，则自动同步到仓库',
          fetchSuggestions: fetchWarehouseSuggestions,
          formatSuggestion: formatWarehouseSuggestion,
          onSelect: applyWarehouseSuggestion,
          onInput: onProductNameInput,
          onBlur: onProductNameBlur,
          append: {
            label: '从仓库选择',
            filter: openWarehousePicker,
          },
        };
      }
      if (item.name !== 'productNum') {
        return item;
      }
      const fromWarehouse = Boolean(selectedWarehouse.value);
      return {
        ...item,
        readonly: !adding || fromWarehouse,
        placeholder: !adding
          ? usesWarehouse.value
            ? '库存请通过仓库入库调整'
            : '库存不可修改'
          : fromWarehouse
            ? '已带出仓库库存，不可修改'
            : '选填，作为期初库存',
      };
    }),
);
// 弹窗表单校验规则：价格、库存均为选填，只保留格式校验
const editRules = computed<Record<string, any>>(() => {
  const rules: Record<string, any> = {
    catagoryId: [
      {
        required: true,
        message: $t('global.product.belongCatagory') + $t('global.required'),
        trigger: 'change',
      },
    ],
    productName: [
      {
        required: true,
        message: $t('global.product.productName') + $t('global.required'),
        trigger: 'blur',
      },
    ],
  };
  if (showPayFields.value) {
    rules.price = [
      {
        pattern: /^\d+(\.\d+)?$/,
        message: `${$t('global.pleaseEnter')}数字`,
        trigger: 'blur',
      },
    ];
    if (showMemberPrice.value) {
      rules.memberPrice = [
        {
          pattern: /^\d+(\.\d+)?$/,
          message: `${$t('global.pleaseEnter')}数字`,
          trigger: 'blur',
        },
      ];
    }
  }
  return rules;
});

// 左侧树单选：按分类筛选商品
const handleTreeSelected = (currentData: any) => {
  console.log('currentData', currentData);
  selectedCatagoryId.value = currentData?.id ?? null;
  pageInfo.pageNum = 1;
  getProductList();
};

const search = async (form: any) => {
  searchParams.value = { ...form };
  pageInfo.pageNum = 1;
  getProductList();
};

const reset = () => {
  formConfig.list.forEach((item) => {
    item.value = null;
  });
  searchParams.value = {};
  pageInfo.pageNum = 1;
  selectedCatagoryId.value = null;
  treeKey.value += 1;
  getCatagoryTree();
  getProductList();
};

function optionalLimit(value: any) {
  if (value === '' || value === null || value === undefined) {
    return 0;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function formatLimitText(row: any) {
  const limit = Number(row?.limitQty || 0);
  if (!(limit > 0)) {
    return '不限';
  }
  const packQty = Number(row?.packQty || 0);
  if (
    Number(row?.sellMode) !== 1 &&
    packQty > 1 &&
    row?.packUnit &&
    limit >= packQty &&
    limit % packQty === 0
  ) {
    return `${limit / packQty}${row.packUnit}`;
  }
  return `${limit}${row?.unit || ''}`;
}

function limitFormFields(row: any) {
  const limit = Number(row?.limitQty || 0);
  const packQty = Number(row?.packQty || 0);
  const mode = Number(row?.sellMode);
  if (!(limit > 0)) {
    return { limitSmall: 0, limitPack: 0 };
  }
  if (mode === 2 && packQty > 1 && limit % packQty === 0) {
    return { limitSmall: 0, limitPack: limit / packQty };
  }
  if (mode !== 1 && packQty > 1 && limit % packQty === 0) {
    return { limitSmall: limit, limitPack: limit / packQty };
  }
  return { limitSmall: limit, limitPack: 0 };
}

function resolveLimitQty(data: any, source: any) {
  const small = optionalLimit(data?.limitSmall);
  const pack = optionalLimit(data?.limitPack);
  const packQty = Number(source?.packQty || 0);
  const mode = Number(source?.sellMode);
  if (small < 0 || pack < 0 || !Number.isInteger(small) || !Number.isInteger(pack)) {
    ElMessage.warning('限购数量须为整数');
    return null;
  }
  if (mode === 2) {
    if (!(pack > 0)) {
      return 0;
    }
    if (!(packQty > 1)) {
      ElMessage.warning('该商品没有大单位换算，不能按大单位限购');
      return null;
    }
    return pack * packQty;
  }
  if (mode === 1 || !(packQty > 1)) {
    return small;
  }
  if (small > 0 && pack > 0 && small !== pack * packQty) {
    ElMessage.warning('大小单位限购需按包装数量折算成同一额度');
    return null;
  }
  if (pack > 0) {
    return pack * packQty;
  }
  return small;
}

// 点击操作列按钮
const handleClick = async (row: any, label: string) => {
  console.log('row', row);
  console.log('label', label);
  switch (label) {
    // 删除
    case $t('global.btn.delete'): {
      handleDelete(row);
      break;
    }
    // 编辑
    case $t('global.btn.edit'): {
      formTitle.value = label;
      formInfo.value = {
        ...row,
        ...limitFormFields(row),
      }; // 确保是新的对象引用
      if (
        row.catagoryId &&
        !catagoryOptions.some(
          (item) => String(item.value) === String(row.catagoryId),
        )
      ) {
        catagoryOptions.push({
          label: row.catagoryName || String(row.catagoryId),
          value: row.catagoryId,
          keepValue: true,
        });
      }
      // 打开前同步一次店铺权限，避免切换店铺后权限过期
      await loadStoreUi(resolveUiStoreId());
      itemVisible.value = true;
      break;
    }
    // 下架
    case $t('global.btn.offShelf'): {
      handleOffShelf(row);
      break;
    }
    // No default
  }
};

// 表格分页
const handleCurrentChange = (currentPage: number) => {
  console.log('currentPage', currentPage);
  pageInfo.pageNum = currentPage;
  getProductList();
};

// 表格分页大小
const handleSizeChange = (pageSize: number) => {
  console.log('pageSize', pageSize);
  pageInfo.pageSize = pageSize;
  getProductList();
};

// 关闭编辑弹窗
const closeDialog = () => {
  itemVisible.value = false;
};

// 确定编辑弹窗
const confirmDialog = async (title: string, data: any) => {
  console.log('title', title);
  console.log('data', data);
  // 处理商品图片：提交相对路径，不传完整回显地址
  const productImg = Array.isArray(data.productImg)
    ? data.productImg
        .map((item: any) => toRelativeFilePath(item))
        .filter(Boolean)
        .join(',')
    : toRelativeFilePath(data.productImg);
  const payload = {
    ...data,
    productImg,
    catagoryId: data.catagoryId || selectedCatagoryId.value,
    memberPrice:
      data.memberPrice === '' || data.memberPrice == null
        ? 0
        : Number(data.memberPrice),
  };
  if (
    showMemberPrice.value &&
    payload.memberPrice > 0 &&
    Number(payload.price) > 0 &&
    payload.memberPrice >= Number(payload.price)
  ) {
    ElMessage.warning('会员价须低于常规价');
    return;
  }
  const storeId = resolveStoreId();
  if (storeId) {
    payload.storeId = storeId;
  } else {
    delete payload.storeId;
  }
  // 店铺未开启对应权限时，不提交相关字段（后端保留原值 / 走默认值）
  if (!showPayFields.value) {
    delete payload.price;
    delete payload.memberPrice;
  } else if (!showMemberPrice.value) {
    delete payload.memberPrice;
  }
  if (!showStockField.value || title !== $t('global.btn.add')) {
    delete payload.productNum;
    delete payload.warehouseGoodsBizId;
    delete payload.syncWarehouse;
  }
  if (usesWarehouse.value && title === $t('global.btn.add')) {
    const bound = await ensureWarehouseChoice(payload);
    if (!bound) {
      return;
    }
    if (selectedWarehouse.value) {
      payload.warehouseGoodsBizId = String(selectedWarehouse.value.goodsId);
      payload.productName = selectedWarehouse.value.goodsName;
      payload.productNum = selectedWarehouse.value.stockQty ?? 0;
      delete payload.syncWarehouse;
    } else {
      delete payload.warehouseGoodsBizId;
      payload.syncWarehouse = true;
    }
  }
  const limitQty = resolveLimitQty(data, formInfo.value);
  if (limitQty == null) {
    return;
  }
  payload.limitQty = limitQty;
  delete payload.limitSmall;
  delete payload.limitPack;
  // 价格、库存为选填：空值统一转 null，避免空字符串提交到后端
  ['price', 'productNum'].forEach((key) => {
    if (key in payload) {
      const raw = payload[key];
      payload[key] =
        raw === '' || raw === null || raw === undefined ? null : Number(raw);
    }
  });
  const priceValue = Number(payload.price);
  // 已接入支付的店铺：新增的上架商品必须填价格，否则顾客下单会失败
  const isAdding = title === $t('global.btn.add');
  const onShelf =
    payload.productStatus === null ||
    payload.productStatus === undefined ||
    Number(payload.productStatus) === 1;
  if (
    isAdding &&
    showPayFields.value &&
    onShelf &&
    (payload.price === null || payload.price === undefined)
  ) {
    ElMessage.warning('该店铺已接入支付，请填写商品价格');
    return;
  }
  if (
    showMemberPrice.value &&
    payload.memberPrice > 0 &&
    Number.isFinite(priceValue) &&
    priceValue > 0 &&
    payload.memberPrice >= priceValue
  ) {
    ElMessage.warning('会员价须低于常规价');
    return;
  }
  try {
    const res =
      title === $t('global.btn.add')
        ? await addProductApi(payload)
        : await editProductApi(payload);
    if (res.code === 200) {
      ElMessage({
        type: 'success',
        message: $t('global.message.success'),
      });
      getProductList();
      itemVisible.value = false;
    } else {
      ElMessage({
        type: 'error',
        message: res.msg || res.message,
      });
    }
  } catch {}
};

// 新增
const shelfSelectedRows = () => Object.values(shelfSelectedMap);

const clearShelfSelected = () => {
  Object.keys(shelfSelectedMap).forEach((key) => {
    delete shelfSelectedMap[key];
  });
};

const loadShelfPage = async () => {
  const storeId = resolveStoreId();
  if (!storeId) {
    ElMessage.warning($t('global.product.selectStore'));
    return;
  }
  shelfLoading.value = true;
  try {
    const res = await getWarehouseGoodsApi({
      storeId,
      goodsName: shelfKeyword.value.trim() || undefined,
      pageNum: shelfPage.pageNum,
      pageSize: shelfPage.pageSize,
    });
    if (res.code !== 200) {
      ElMessage.error(res.msg || '仓库商品加载失败');
      return;
    }
    shelfRestoring = true;
    shelfRows.value = (res.data?.list || []).map((item: any) => {
      const saved = shelfSelectedMap[String(item.id)];
      return {
        ...item,
        shelfQty: saved ? saved.shelfQty : (item.stockQty ?? 0),
      };
    });
    shelfPage.total = Number(res.data?.total || 0);
    await nextTick();
    shelfRows.value.forEach((row) => {
      if (shelfSelectedMap[String(row.id)]) {
        shelfSelectedMap[String(row.id)] = row;
        shelfTableRef.value?.toggleRowSelection(row, true);
      }
    });
  } finally {
    shelfRestoring = false;
    shelfLoading.value = false;
  }
};

const openShelfDialog = async () => {
  if (!resolveStoreId()) {
    ElMessage.warning($t('global.product.selectStore'));
    return;
  }
  shelfKeyword.value = '';
  shelfPage.pageNum = 1;
  clearShelfSelected();
  shelfVisible.value = true;
  await loadShelfPage();
};

const searchShelf = () => {
  shelfPage.pageNum = 1;
  loadShelfPage();
};

const onShelfPageChange = (pageNum: number) => {
  shelfPage.pageNum = pageNum;
  loadShelfPage();
};

const onShelfSelectionChange = (rows: any[]) => {
  if (shelfRestoring) {
    return;
  }
  const pageIds = new Set(shelfRows.value.map((item) => String(item.id)));
  pageIds.forEach((id) => {
    delete shelfSelectedMap[id];
  });
  (rows || []).forEach((row) => {
    shelfSelectedMap[String(row.id)] = row;
  });
};

const confirmShelf = async () => {
  const selected = shelfSelectedRows();
  if (!selected.length) {
    ElMessage.warning('请勾选要上架的商品');
    return;
  }
  const listed = selected.find((item) => Number(item.listed) === 1);
  if (listed) {
    ElMessage.warning('该商品已上架不可重复上架');
    return;
  }
  const items = [];
  for (const item of selected) {
    const quantity = Number(item.shelfQty);
    if (!Number.isInteger(quantity) || quantity < 0) {
      ElMessage.warning(`请填写「${item.goodsName}」的上架库存`);
      return;
    }
    items.push({ id: item.id, quantity });
  }
  shelfSaving.value = true;
  try {
    const payload: Record<string, any> = { items };
    const storeId = resolveStoreId();
    if (storeId) {
      payload.storeId = storeId;
    }
    const res = await batchShelfWarehouseGoodsApi(payload);
    if (res.code === 200) {
      ElMessage.success('上架成功');
      shelfVisible.value = false;
      getProductList();
    } else {
      ElMessage.error(res.msg || '上架失败');
    }
  } finally {
    shelfSaving.value = false;
  }
};

const handleAdd = async () => {
  if (usesWarehouse.value) {
    await openShelfDialog();
    return;
  }
  if (!resolveStoreId()) {
    ElMessage.warning($t('global.product.selectStore'));
    return;
  }
  formTitle.value = $t('global.btn.add');
  selectedWarehouse.value = null;
  typedProductName.value = '';
  declinedWarehouseNames.value = [];
  // 默认挂到当前选中分类（可在弹窗下拉中修改），状态默认上架（1）
  formInfo.value = {
    catagoryId: selectedCatagoryId.value || undefined,
    productStatus: 1,
    orderNum: 0,
    homeRecommend: 0,
  };
  // 打开前同步一次店铺权限，避免切换店铺后权限过期
  await loadStoreUi(resolveUiStoreId());
  await loadWarehouseSuggestions();
  itemVisible.value = true;
};

// 下架：将商品状态改为下架
const handleOffShelf = (row: any) => {
  console.log('row', row);
  try {
    ElMessageBox.confirm(
      $t('global.message.confirmOffShelf'),
      $t('global.tip'),
      {
        confirmButtonText: $t('global.btn.confirm'),
        cancelButtonText: $t('global.btn.cancel'),
        type: 'warning',
      },
    ).then(async () => {
      const res = await editProductApi({ id: row.id, productStatus: 0 });
      console.log('res', res);
      if (res.code === 200) {
        ElMessage({
          type: 'success',
          message: $t('global.message.success'),
        });
        getProductList();
      } else {
        ElMessage({
          type: 'error',
          message: $t('global.message.error'),
        });
      }
    });
  } catch (error) {
    console.log(error);
  }
};

// 删除
const handleDelete = (row: any) => {
  console.log('row', row);
  try {
    ElMessageBox.confirm($t('global.message.confirmDelete'), $t('global.tip'), {
      confirmButtonText: $t('global.btn.confirm'),
      cancelButtonText: $t('global.btn.cancel'),
      type: 'warning',
    }).then(async () => {
      const res = await deleteProductApi([row.id]);
      console.log('res', res);
      if (res.code === 200) {
        ElMessage({
          type: 'success',
          message: $t('global.message.success'),
        });
        getProductList();
      } else {
        ElMessage({
          type: 'error',
          message: $t('global.message.error'),
        });
      }
    });
  } catch (error) {
    console.log(error);
  }
};

let warehousePrompting = false;

const isWarehouseListed = (item: any) => {
  if (item?.listed === undefined || item?.listed === null || item?.listed === '') {
    return false;
  }
  return Number(item.listed) !== 0;
};

const warehouseSuggestionSource = () =>
  warehouseGoods.value.length > 0 ? warehouseGoods.value : unlistedWarehouse.value;

const formatWarehouseSuggestion = (option: any) => {
  const stockText = `库存 ${option.stockQty ?? 0}`;
  return isWarehouseListed(option)
    ? `${option.goodsName}（已上架，${stockText}）`
    : `${option.goodsName}（${stockText}）`;
};

const fetchWarehouseSuggestions = (query: string, callback: (items: any[]) => void) => {
  const keyword = String(query || '').trim().toLowerCase();
  const items = warehouseSuggestionSource()
    .filter((item) => {
      const name = String(item.goodsName || '').toLowerCase();
      return !keyword || name.includes(keyword);
    })
    .map((item) => ({
      value: item.goodsName,
      goodsId: String(item.goodsId),
      goodsName: item.goodsName,
      barcode: item.barcode || '',
      spec: item.spec || '',
      stockQty: item.stockQty ?? 0,
      listed: item.listed ?? 0,
    }));
  callback(items);
};

const applyWarehouseSuggestion = (item: any, formData?: Record<string, any>) => {
  if (isWarehouseListed(item)) {
    ElMessage.warning(`仓库中的「${item.goodsName}」已经上架，请换一个商品名称`);
    return;
  }
  selectedWarehouse.value = item;
  typedProductName.value = String(item.goodsName || '').trim();
  const target = formData || editForm.value?.getFormData?.();
  if (target) {
    target.productName = item.goodsName;
    target.barcode = item.barcode || '';
    target.spec = item.spec || '';
    target.productNum = item.stockQty ?? 0;
  }
};

const pickerWarehouseGoods = computed(() => {
  const keyword = warehousePickerKeyword.value.trim().toLowerCase();
  return warehouseSuggestionSource().filter((item) => {
    const name = String(item.goodsName || '').toLowerCase();
    return !keyword || name.includes(keyword);
  });
});

const openWarehousePicker = async () => {
  if (!usesWarehouse.value) {
    return;
  }
  await loadWarehouseSuggestions();
  warehousePickerKeyword.value = '';
  warehousePickerId.value = selectedWarehouse.value
    ? String(selectedWarehouse.value.goodsId)
    : '';
  warehousePickerVisible.value = true;
};

const chooseWarehouseRow = (row: any) => {
  if (isWarehouseListed(row)) {
    ElMessage.warning(`仓库中的「${row.goodsName}」已经上架，请选择其他货品`);
    return;
  }
  warehousePickerId.value = String(row.goodsId);
};

const confirmWarehousePicker = () => {
  const hit = warehouseSuggestionSource().find(
    (item) => String(item.goodsId) === String(warehousePickerId.value),
  );
  if (!hit) {
    ElMessage.warning('请选择仓库货品');
    return;
  }
  if (isWarehouseListed(hit)) {
    ElMessage.warning(`仓库中的「${hit.goodsName}」已经上架，请选择其他货品`);
    return;
  }
  applyWarehouseSuggestion(
    {
      goodsId: String(hit.goodsId),
      goodsName: hit.goodsName,
      barcode: hit.barcode || '',
      spec: hit.spec || '',
      stockQty: hit.stockQty ?? 0,
      listed: hit.listed ?? 0,
    },
    editForm.value?.getFormData?.(),
  );
  warehousePickerVisible.value = false;
};

const readProductName = (value: any, formData?: Record<string, any>) => {
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value).trim();
  }
  const fromEvent = value?.target?.value;
  if (fromEvent !== undefined && fromEvent !== null) {
    return String(fromEvent).trim();
  }
  return String(formData?.productName || '').trim();
};

const onProductNameInput = (value: any, formData?: Record<string, any>) => {
  const target = formData || editForm.value?.getFormData?.();
  const name = readProductName(value, target);
  typedProductName.value = name;
  if (
    selectedWarehouse.value &&
    name !== String(selectedWarehouse.value.goodsName || '').trim()
  ) {
    selectedWarehouse.value = null;
    if (target) {
      target.productNum = '';
    }
  }
};

watch(
  () => editForm.value?.getFormData?.()?.productName,
  (name) => {
    if (!itemVisible.value || formTitle.value !== $t('global.btn.add')) {
      return;
    }
    onProductNameInput(name, editForm.value?.getFormData?.());
  },
);

const findWarehouseByName = (name: string) => {
  const target = name.trim();
  return (
    unlistedWarehouse.value.find(
      (item) => String(item.goodsName || '').trim() === target,
    ) ||
    warehouseGoods.value.find(
      (item) => String(item.goodsName || '').trim() === target,
    )
  );
};

const onProductNameBlur = async (formData: Record<string, any>) => {
  if (!usesWarehouse.value || formTitle.value !== $t('global.btn.add')) {
    return;
  }
  window.setTimeout(() => {
    if (selectedWarehouse.value) {
      return;
    }
    void promptWarehouseDuplicate(String(formData.productName || ''), formData);
  }, 200);
};

const promptWarehouseDuplicate = async (
  rawName: string,
  formData?: Record<string, any>,
) => {
  const name = rawName.trim();
  if (
    warehousePrompting ||
    !name ||
    selectedWarehouse.value ||
    declinedWarehouseNames.value.includes(name)
  ) {
    return !warehousePrompting;
  }
  warehousePrompting = true;
  try {
    const hit = findWarehouseByName(name);
    if (!hit) {
      return true;
    }
    if (isWarehouseListed(hit)) {
      ElMessage.warning(`仓库中的「${name}」已经上架，请换一个商品名称`);
      return false;
    }
    await ElMessageBox.confirm(
      `仓库中已有同名货品「${name}」，是否使用仓库中对应的商品？`,
      $t('global.tip'),
      {
        confirmButtonText: '是',
        cancelButtonText: '否',
        type: 'warning',
        distinguishCancelAndClose: true,
      },
    );
    applyWarehouseSuggestion(
      {
        goodsId: String(hit.goodsId),
        goodsName: hit.goodsName,
        stockQty: hit.stockQty ?? 0,
        listed: hit.listed ?? 0,
      },
      formData,
    );
    return true;
  } catch (action) {
    if (action === 'cancel') {
      declinedWarehouseNames.value.push(name);
      selectedWarehouse.value = null;
      return true;
    }
    return false;
  } finally {
    warehousePrompting = false;
  }
};

const ensureWarehouseChoice = async (payload: Record<string, any>) => {
  if (selectedWarehouse.value) {
    return true;
  }
  return promptWarehouseDuplicate(String(payload.productName || ''), payload);
};

const loadWarehouseSuggestions = async () => {
  unlistedWarehouse.value = [];
  warehouseGoods.value = [];
  if (!usesWarehouse.value) {
    return;
  }
  const storeId = resolveStoreId();
  if (!storeId) {
    return;
  }
  try {
    const [unlistedRes, allRes] = await Promise.all([
      getUnlistedWarehouseGoodsApi({ storeId }),
      getWarehouseGoodsApi({ storeId, pageNum: 1, pageSize: 9999 }),
    ]);
    if (unlistedRes.code === 200) {
      unlistedWarehouse.value = unlistedRes.data || [];
    }
    if (allRes.code === 200) {
      warehouseGoods.value = allRes.data?.list || [];
    }
  } catch (error) {
    console.log(error);
  }
};

const resolveStoreId = () => pcStoreId();

const resolveUiStoreId = () => pcStoreId();

// 获取商品列表
const getProductList = async () => {
  const obj: Record<string, any> = {
    ...searchParams.value,
    pageNum: pageInfo.pageNum,
    pageSize: pageInfo.pageSize,
    // 左侧树选中的分类；未选则查该店全部商品
    catagoryId: selectedCatagoryId.value || undefined,
  };
  const storeId = resolveStoreId();
  if (storeId) {
    obj.storeId = storeId;
  } else {
    delete obj.storeId;
  }
  // 仓库店的上架商品页只看已经上架到小程序的商品
  if (usesWarehouse.value) {
    obj.productStatus = 1;
  }
  try {
    isLoading.value = true;
    const res = await getProductListApi(obj);
    if (res.code === 200) {
      // 正确的方式：先清空数组再添加新数据
      list.length = 0; // 清空数组但保持响应性
      list.push(...(res.data.list || [])); // 添加新数据
      total.value = res.data.total || 0;
      isLoading.value = false;
    } else {
      isLoading.value = false;
      ElMessage({
        type: 'error',
        message: $t('global.message.searchError'),
      });
    }
  } catch (error) {
    isLoading.value = false;
    console.log(error);
  }
};

const applyCatagorySource = (listData: any[]) => {
  treeData.value = listData.map((item: any) => ({
    id: item.catagoryId,
    label: item.catagoryName,
  }));
  catagoryOptions.splice(
    0,
    catagoryOptions.length,
    ...listData.map((item: any) => ({
      label: item.catagoryName,
      value: item.catagoryId,
      // 分类id可能为雪花算法长整型，避免被转 Number 丢精度
      keepValue: true,
    })),
  );
};

// 获取左侧分类树：管理员按所选店铺，商户由后端限定本店
const getCatagoryTree = async () => {
  const params: Record<string, any> = {};
  const storeId = resolveStoreId();
  if (!storeId) {
    applyCatagorySource([]);
    return;
  }
  params.storeId = storeId;
  try {
    const res = await getCatagoryListApi(params);
    if (res.code === 200) {
      const source = res.data?.list || res.data || [];
      const listData = (Array.isArray(source) ? source : []).filter(
        (item: any) => Number(item.catagoryStatus) === 1,
      );
      applyCatagorySource(listData);
    } else {
      ElMessage({
        type: 'error',
        message: $t('global.message.searchError'),
      });
    }
  } catch (error) {
    console.log(error);
  }
};

onMounted(async () => {
  const dict1 = await getDict('product_status');
  productStatusDict.splice(0, productStatusDict.length, ...dict1);
  await ensurePcStoreId();
  await getCatagoryTree();
  await loadStoreUi(resolveUiStoreId());
  if (usesWarehouse.value) {
    const statusIndex = formConfig.list.findIndex(
      (item) => item.prop === 'productStatus',
    );
    if (statusIndex >= 0) {
      formConfig.list.splice(statusIndex, 1);
    }
  }
  getProductList();
});
</script>

<template>
  <div v-loading="isLoading" class="product-list-page pd5">
    <!-- 左侧：商品分类树（一层） -->
    <el-card class="tree-card xy-scroll">
      <div class="tree-title">{{ $t('global.product.catagory') }}</div>
      <Tree
        :key="treeKey"
        :tree-data="treeData"
        :show-checkbox="false"
        @selected="handleTreeSelected"
      />
    </el-card>
    <!-- 右侧：头部查询 + 底部列表 -->
    <div class="right-content">
      <el-card>
        <!-- 头部搜索框 -->
        <Filter :form-config="formConfig" @search="search" @reset="reset">
          <template #extra>
            <div class="button-group">
              <el-button type="success" :icon="Plus" @click="handleAdd">
                {{ usesWarehouse ? '新增上架商品' : $t('global.btn.add') }}
              </el-button>
            </div>
          </template>
        </Filter>
      </el-card>
      <el-card class="table-box mgt5">
        <!-- 表格 -->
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
    <!-- 编辑弹窗 -->
    <Edit
      ref="editForm"
      label-width="100px"
      :form-config="editConfig"
      :form-rules="editRules"
      :title="formTitle"
      :form-info="formInfo"
      :visible="itemVisible"
      @close="closeDialog"
      @confirm="confirmDialog"
    />
    <el-dialog
      v-model="shelfVisible"
      title="新增上架商品"
      width="1040px"
      :close-on-click-modal="false"
    >
      <div class="shelf-search">
        <el-input
          v-model="shelfKeyword"
          clearable
          placeholder="搜索品名"
          @keyup.enter="searchShelf"
          @clear="searchShelf"
        />
        <el-button type="primary" @click="searchShelf">搜索</el-button>
      </div>
      <el-table
        ref="shelfTableRef"
        v-loading="shelfLoading"
        :data="shelfRows"
        row-key="id"
        max-height="420"
        border
        @selection-change="onShelfSelectionChange"
      >
        <el-table-column type="selection" width="48" />
        <el-table-column prop="goodsName" label="品名" min-width="180" />
        <el-table-column prop="productCode" label="商品编码" min-width="120" />
        <el-table-column prop="barcode" label="条码" min-width="140" />
        <el-table-column prop="catagoryName" label="商品分类" min-width="120" />
        <el-table-column label="上架状态" width="100">
          <template #default="{ row }">
            {{ Number(row.listed) === 1 ? '已上架' : Number(row.listed) === 2 ? '已下架' : '未上架' }}
          </template>
        </el-table-column>
        <el-table-column label="上架库存" width="140">
          <template #default="{ row }">
            <el-input v-model="row.shelfQty" placeholder="请输入库存" />
          </template>
        </el-table-column>
      </el-table>
      <div class="shelf-pager">
        <span>已选 {{ Object.keys(shelfSelectedMap).length }} 件</span>
        <el-pagination
          background
          layout="total, prev, pager, next"
          :total="shelfPage.total"
          :page-size="shelfPage.pageSize"
          :current-page="shelfPage.pageNum"
          @current-change="onShelfPageChange"
        />
      </div>
      <template #footer>
        <el-button @click="shelfVisible = false">取消</el-button>
        <el-button type="primary" :loading="shelfSaving" @click="confirmShelf">
          确定
        </el-button>
      </template>
    </el-dialog>
    <el-dialog
      v-model="warehousePickerVisible"
      title="从仓库选择"
      width="640px"
      append-to-body
    >
      <el-input
        v-model="warehousePickerKeyword"
        clearable
        placeholder="搜索货品名称"
      />
      <el-table
        class="warehouse-picker-table"
        :data="pickerWarehouseGoods"
        highlight-current-row
        max-height="360"
        @row-click="chooseWarehouseRow"
      >
        <el-table-column width="56">
          <template #default="{ row }">
            <el-radio
              v-model="warehousePickerId"
              :value="String(row.goodsId)"
              :disabled="isWarehouseListed(row)"
              @click.stop
            >
              &nbsp;
            </el-radio>
          </template>
        </el-table-column>
        <el-table-column prop="goodsName" label="货品名称" min-width="160" />
        <el-table-column prop="stockQty" label="库存" width="90" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            {{ isWarehouseListed(row) ? '已上架' : '未上架' }}
          </template>
        </el-table-column>
      </el-table>
      <div v-if="pickerWarehouseGoods.length === 0" class="warehouse-picker-empty">
        当前店铺仓库暂无匹配货品
      </div>
      <template #footer>
        <el-button @click="warehousePickerVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmWarehousePicker">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
@use "#/styles/style.scss" as *;

.product-list-page {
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

.button-group {
  display: inline-flex;
}

.shelf-search {
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
}

.shelf-pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
}

.warehouse-picker-table {
  margin-top: 12px;
}

.warehouse-picker-empty {
  margin-top: 12px;
  color: var(--el-text-color-secondary);
  text-align: center;
}
</style>
