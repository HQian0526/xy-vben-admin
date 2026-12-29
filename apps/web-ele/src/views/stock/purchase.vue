<!-- 采购入库：草稿不改库存，确认后写入库存和流水 -->
<script lang="ts" setup>
import { onMounted, reactive, ref } from 'vue';

import { Plus } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';

import {
  confirmPurchaseApi,
  getProductListApi,
  getPurchaseDetailApi,
  getPurchaseListApi,
  getStoreListApi,
  getWarehouseGoodsApi,
  savePurchaseApi,
  voidPurchaseApi,
} from '#/api';
import Filter from '#/components/filter/index.vue';
import Table from '#/components/table/index.vue';
import { $t } from '#/locales';
import { ensurePcStoreId, pcStoreId } from '#/store';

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

const resolveUiStoreId = () => pcStoreId();

const statusDict = [
  { label: '草稿', value: 0 },
  { label: '已入库', value: 1 },
  { label: '已作废', value: 2 },
];

const isLoading = ref(false);
const productOptions = ref<Array<{ label: string; value: string }>>([]);
const total = ref(0);
const pageInfo = reactive({
  pageNum: 1,
  pageSize: 10,
});
const searchParams = ref<Record<string, any>>({});
const list = reactive<any[]>([]);

const dialogVisible = ref(false);
const dialogReadonly = ref(false);
const saving = ref(false);
const form = reactive({
  id: '' as string,
  supplierName: '',
  remark: '',
  items: [] as Array<{
    productId: string;
    quantity: number;
    purchasePrice: number | undefined;
  }>,
});

const tableConfig = reactive({
  list: [
    { prop: 'purchaseNo', label: '采购单号', minWidth: '200px' },
    // { prop: 'storeName', label: '店铺', minWidth: '140px' },
    { prop: 'supplierName', label: '供应商', minWidth: '120px' },
    {
      prop: 'status',
      label: '状态',
      filter: (value: any) =>
        statusDict.find((item) => item.value === Number(value))?.label || value,
    },
    { prop: 'inboundTime', label: '入库时间', minWidth: '170px' },
    { prop: 'createdTime', label: '创建时间', minWidth: '170px' },
    { prop: 'remark', label: '备注', minWidth: '140px' },
    {
      prop: 'operation',
      label: $t('global.operation'),
      fixed: 'right',
      width: '240px',
      operations: [
        { type: 'primary', label: '查看', isShow: () => true },
        {
          type: 'primary',
          label: $t('global.btn.edit'),
          isShow: (row: any) => Number(row.status) === 0,
        },
        {
          type: 'success',
          label: '确认入库',
          isShow: (row: any) => Number(row.status) === 0,
        },
        {
          type: 'danger',
          label: '作废',
          isShow: (row: any) => Number(row.status) === 0,
        },
      ],
    },
  ],
});

const formConfig = reactive({
  list: [
    {
      type: 'input',
      prop: 'purchaseNo',
      label: '采购单号',
      value: '',
      placeholder: '请输入采购单号',
    },
    {
      type: 'input',
      prop: 'supplierName',
      label: '供应商',
      value: '',
      placeholder: '请输入供应商',
    },
    {
      type: 'select',
      prop: 'status',
      label: '状态',
      value: '',
      placeholder: '请选择状态',
      options: statusDict,
    },
  ] as Array<Record<string, any>>,
});

const resolveStoreId = () => pcStoreId();

const search = (formData: any) => {
  searchParams.value = { ...formData };
  pageInfo.pageNum = 1;
  getList();
};

const reset = () => {
  formConfig.list.forEach((item) => {
    item.value = null;
  });
  searchParams.value = {};
  pageInfo.pageNum = 1;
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
  };
  const storeId = resolveStoreId();
  if (storeId) {
    obj.storeId = storeId;
  } else {
    delete obj.storeId;
  }
  try {
    isLoading.value = true;
    const res = await getPurchaseListApi(obj);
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

const loadProducts = async () => {
  await loadStoreUi(resolveUiStoreId());
  const params: Record<string, any> = { pageNum: 1, pageSize: 999 };
  const storeId = resolveStoreId();
  if (storeId) {
    params.storeId = storeId;
  }
  if (storeUi.showStock) {
    const res = await getWarehouseGoodsApi(params);
    if (res.code === 200) {
      productOptions.value = (res.data.list || []).map((item: any) => ({
        label: `${item.goodsName}（库存 ${item.stockQty ?? 0}）`,
        value: String(item.goodsId),
      }));
    }
    return;
  }
  const res = await getProductListApi(params);
  if (res.code === 200) {
    productOptions.value = (res.data.list || []).map((item: any) => ({
      label: `${item.productName}（库存 ${item.productNum ?? 0}）`,
      value: String(item.productId),
    }));
  }
};

const resetForm = () => {
  form.id = '';
  form.supplierName = '';
  form.remark = '';
  form.items = [{ productId: '', quantity: 1, purchasePrice: undefined }];
};

const handleAdd = async () => {
  if (!resolveStoreId()) {
    ElMessage.warning($t('global.product.selectStore'));
    return;
  }
  dialogReadonly.value = false;
  resetForm();
  await loadProducts();
  dialogVisible.value = true;
};

const openDetail = async (row: any, readonly: boolean) => {
  const res = await getPurchaseDetailApi(row.id);
  if (res.code !== 200) {
    ElMessage.error(res.msg || '采购单加载失败');
    return;
  }
  const detail = res.data || {};
  form.id = String(detail.id || '');
  form.supplierName = detail.supplierName || '';
  form.remark = detail.remark || '';
  form.items = (detail.items || []).map((item: any) => ({
    productId: String(item.warehouseGoodsId || item.productId || ''),
    quantity: Number(item.quantity) || 1,
    purchasePrice:
      item.purchasePrice == null ? undefined : Number(item.purchasePrice),
  }));
  if (form.items.length === 0) {
    form.items = [{ productId: '', quantity: 1, purchasePrice: undefined }];
  }
  dialogReadonly.value = readonly;
  await loadProducts();
  dialogVisible.value = true;
};

const addItem = () => {
  form.items.push({ productId: '', quantity: 1, purchasePrice: undefined });
};

const removeItem = (index: number) => {
  form.items.splice(index, 1);
};

const saveDraft = async () => {
  if (form.items.some((item) => !item.productId || Number(item.quantity) <= 0)) {
    ElMessage.warning('请选择商品，且数量大于 0');
    return;
  }
  saving.value = true;
  try {
    const payload: Record<string, any> = {
      id: form.id || undefined,
      supplierName: form.supplierName,
      remark: form.remark,
      items: form.items.map((item) => ({
        productId: item.productId,
        warehouseGoodsId: storeUi.showStock ? item.productId : undefined,
        quantity: Number(item.quantity),
        purchasePrice: item.purchasePrice,
      })),
    };
    const storeId = resolveStoreId();
    if (storeId) {
      payload.storeId = storeId;
    }
    const res = await savePurchaseApi(payload);
    if (res.code === 200) {
      ElMessage.success('草稿已保存');
      dialogVisible.value = false;
      getList();
    } else {
      ElMessage.error(res.msg || '保存失败');
    }
  } finally {
    saving.value = false;
  }
};

const confirmInbound = async (row: any) => {
  try {
    await ElMessageBox.confirm(
      '确认入库后会增加库存，并写入库存流水。',
      $t('global.tip'),
      { type: 'warning' },
    );
  } catch {
    return;
  }
  const res = await confirmPurchaseApi(row.id);
  if (res.code === 200) {
    ElMessage.success('已入库');
    getList();
  } else {
    ElMessage.error(res.msg || '入库失败');
  }
};

const voidDraft = async (row: any) => {
  try {
    await ElMessageBox.confirm('作废后不能再入库。', $t('global.tip'), {
      type: 'warning',
    });
  } catch {
    return;
  }
  const res = await voidPurchaseApi(row.id);
  if (res.code === 200) {
    ElMessage.success('已作废');
    getList();
  } else {
    ElMessage.error(res.msg || '作废失败');
  }
};

const handleClick = (row: any, label: string) => {
  if (label === '查看') {
    openDetail(row, true);
  } else if (label === $t('global.btn.edit')) {
    openDetail(row, false);
  } else if (label === '确认入库') {
    confirmInbound(row);
  } else if (label === '作废') {
    voidDraft(row);
  }
};

onMounted(async () => {
  await ensurePcStoreId();
  await loadStoreUi(resolveStoreId());
  getList();
});
</script>

<template>
  <div v-loading="isLoading" class="pd5">
    <el-card>
      <Filter :form-config="formConfig" @search="search" @reset="reset">
        <template #extra>
          <div class="button-group">
            <el-button type="success" :icon="Plus" @click="handleAdd">
              新建采购单
            </el-button>
          </div>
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

    <el-dialog
      v-model="dialogVisible"
      :title="dialogReadonly ? '采购单详情' : form.id ? '编辑采购单' : '新建采购单'"
      width="760px"
      :close-on-click-modal="false"
    >
      <el-form label-width="90px">
        <el-form-item label="供应商">
          <el-input
            v-model="form.supplierName"
            :disabled="dialogReadonly"
            placeholder="选填，第一期直接填写名称"
          />
        </el-form-item>
        <el-form-item label="备注">
          <el-input
            v-model="form.remark"
            :disabled="dialogReadonly"
            type="textarea"
            :rows="2"
          />
        </el-form-item>
        <el-form-item :label="storeUi.showStock ? '仓库货品' : '商品'">
          <div class="item-list">
            <div v-for="(item, index) in form.items" :key="index" class="item-row">
              <el-select
                v-model="item.productId"
                filterable
                :disabled="dialogReadonly"
                :placeholder="storeUi.showStock ? '选择仓库货品' : '选择商品'"
                class="item-select"
              >
                <el-option
                  v-for="option in productOptions"
                  :key="option.value"
                  :label="option.label"
                  :value="option.value"
                />
              </el-select>
              <el-input-number
                v-model="item.quantity"
                :min="1"
                :disabled="dialogReadonly"
                controls-position="right"
              />
              <el-input-number
                v-model="item.purchasePrice"
                :min="0"
                :precision="2"
                :disabled="dialogReadonly"
                placeholder="进价"
                controls-position="right"
              />
              <el-button
                v-if="!dialogReadonly && form.items.length > 1"
                type="danger"
                link
                @click="removeItem(index)"
              >
                删除
              </el-button>
            </div>
            <el-button v-if="!dialogReadonly" type="primary" link @click="addItem">
              {{ storeUi.showStock ? '添加货品' : '添加商品' }}
            </el-button>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">关闭</el-button>
        <el-button
          v-if="!dialogReadonly"
          type="primary"
          :loading="saving"
          @click="saveDraft"
        >
          保存草稿
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
@use "#/styles/style.scss" as *;

.button-group {
  display: inline-flex;
  margin-left: 10px;
}

.item-list {
  width: 100%;
}

.item-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}

.item-select {
  flex: 1;
  min-width: 180px;
}
</style>
