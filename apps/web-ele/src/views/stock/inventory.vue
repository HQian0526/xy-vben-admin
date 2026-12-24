<!-- 仓库：商城店可新增入库、库存调整并查看出入库记录；预约店仍按商品看库存 -->
<script lang="ts" setup>
import { computed, onMounted, reactive, ref } from 'vue';

import { Plus, Tickets } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';

import {
  adjustWarehouseGoodsApi,
  deleteWarehouseGoodsApi,
  getCatagoryListApi,
  getStockInventoryApi,
  getStockLedgerApi,
  getStoreListApi,
  inboundWarehouseGoodsApi,
  updateWarehouseGoodsApi,
} from '#/api';
import Filter from '#/components/filter/index.vue';
import Table from '#/components/table/index.vue';
import Tree from '#/components/tree/index.vue';
import { $t } from '#/locales';
import { ensurePcStoreId, pcStoreId } from '#/store';
import { getDict } from '#/utils';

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
const editForm = reactive({
  id: '',
  goodsName: '',
  barcode: '',
  spec: '',
  supplierName: '',
  catagoryId: '' as string | number,
});

const inboundVisible = ref(false);
const inboundSaving = ref(false);
const inboundForm = reactive({
  goodsName: '',
  barcode: '',
  spec: '',
  supplierName: '',
  catagoryId: '' as string | number,
  quantity: '',
  remark: '',
});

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
    { prop: 'goodsName', label: '货品名称', minWidth: '160px' },
    { prop: 'catagoryName', label: '分类', minWidth: '120px' },
    { prop: 'supplierName', label: '供应商', minWidth: '120px' },
    { prop: 'storeName', label: '店铺', minWidth: '140px' },
    { prop: 'stockQty', label: '当前库存' },
    { prop: 'saleNum', label: '已售' },
    {
      prop: 'listed',
      label: '上架状态',
      filter: (value: any) => {
        if (Number(value) === 1) return '已上架';
        if (Number(value) === 2) return '已下架';
        return '未上架';
      },
    },
    {
      prop: 'operation',
      label: $t('global.operation'),
      fixed: 'right',
      operations: [
        { type: 'primary', label: '库存调整', isShow: () => true },
        { type: 'primary', label: $t('global.btn.edit'), isShow: () => true },
        { type: 'primary', label: '库存流水', isShow: () => true },
        { type: 'danger', label: $t('global.btn.delete'), isShow: () => true },
      ],
    },
  ],
});

const productTableConfig = reactive({
  list: [
    { prop: 'productName', label: '商品', minWidth: '160px' },
    { prop: 'catagoryName', label: '分类', minWidth: '120px' },
    { prop: 'storeName', label: '店铺', minWidth: '140px' },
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
    { prop: 'bizNo', label: '单号', minWidth: '180px' },
    { prop: 'remark', label: '备注', minWidth: '140px' },
    { prop: 'createdBy', label: '操作人' },
  ],
});

const formConfig = reactive({
  list: [
    {
      type: 'input',
      prop: 'productName',
      label: '货品名称',
      value: '',
      placeholder: '请输入货品名称',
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
  inboundVisible.value = true;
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
    editVisible.value = true;
    return;
  }
  if (label === $t('global.btn.delete')) {
    handleDelete(row);
  }
};

const saveInbound = async () => {
  const quantity = Number(inboundForm.quantity);
  if (!Number.isInteger(quantity) || quantity <= 0) {
    ElMessage.warning('入库数量必须是大于0的整数');
    return;
  }
  if (!inboundForm.goodsName.trim()) {
    ElMessage.warning('请填写货品名称');
    return;
  }
  if (!inboundForm.catagoryId) {
    ElMessage.warning('请选择商品分类');
    return;
  }
  inboundSaving.value = true;
  try {
    const payload: Record<string, any> = {
      quantity,
      goodsName: inboundForm.goodsName.trim(),
      barcode: inboundForm.barcode.trim() || undefined,
      spec: inboundForm.spec.trim() || undefined,
      supplierName: inboundForm.supplierName.trim() || '待完善',
      catagoryId: inboundForm.catagoryId,
      remark: inboundForm.remark.trim() || undefined,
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
    ElMessage.warning('请填写货品名称');
    return;
  }
  if (!editForm.catagoryId) {
    ElMessage.warning('请选择商品分类');
    return;
  }
  editSaving.value = true;
  try {
    const res = await updateWarehouseGoodsApi({
      id: editForm.id,
      goodsName: editForm.goodsName.trim(),
      barcode: editForm.barcode.trim(),
      spec: editForm.spec.trim(),
      supplierName: editForm.supplierName.trim() || '待完善',
      catagoryId: editForm.catagoryId,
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
    <el-card class="tree-card">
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
              :icon="Tickets"
              @click="openLedger()"
            >
              出入库记录
            </el-button>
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
      title="新增入库"
      width="480px"
      :close-on-click-modal="false"
    >
      <el-form label-width="90px">
        <el-form-item label="商品分类">
          <el-select
            v-model="inboundForm.catagoryId"
            placeholder="请选择商品分类"
            style="width: 100%"
          >
            <el-option
              v-for="item in catagoryOptions"
              :key="String(item.value)"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="货品名称">
          <el-input
            v-model="inboundForm.goodsName"
            placeholder="请输入货品名称"
          />
        </el-form-item>
        <el-form-item label="条码">
          <el-input v-model="inboundForm.barcode" placeholder="选填" />
        </el-form-item>
        <el-form-item label="规格">
          <el-input v-model="inboundForm.spec" placeholder="选填，如 1*15" />
        </el-form-item>
        <el-form-item label="供应商">
          <el-input
            v-model="inboundForm.supplierName"
            placeholder="选填，默认待完善"
          />
        </el-form-item>
        <el-form-item label="入库数量">
          <el-input v-model="inboundForm.quantity" placeholder="请输入入库数量" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="inboundForm.remark" placeholder="选填" />
        </el-form-item>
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
      title="编辑仓库货品"
      width="480px"
      :close-on-click-modal="false"
    >
      <el-form label-width="90px">
        <el-form-item label="商品分类">
          <el-select
            v-model="editForm.catagoryId"
            placeholder="请选择商品分类"
            style="width: 100%"
          >
            <el-option
              v-for="item in catagoryOptions"
              :key="String(item.value)"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="货品名称">
          <el-input v-model="editForm.goodsName" />
        </el-form-item>
        <el-form-item label="条码">
          <el-input v-model="editForm.barcode" placeholder="选填" />
        </el-form-item>
        <el-form-item label="规格">
          <el-input v-model="editForm.spec" placeholder="选填，如 1*15" />
        </el-form-item>
        <el-form-item label="供应商">
          <el-input v-model="editForm.supplierName" placeholder="待完善" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="editSaving" @click="saveEdit">
          保存
        </el-button>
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
  height: 460px;
}
</style>
