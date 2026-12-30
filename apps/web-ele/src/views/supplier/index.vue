<!-- 按门店维护供应商，到货入库和供货记录 -->
<script lang="ts" setup>
import { onMounted, reactive, ref } from 'vue';

import { Box, Plus } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';

import {
  addSupplierApi,
  deleteSupplierApi,
  editSupplierApi,
  getSupplierInboundDetailApi,
  getSupplierInboundListApi,
  getSupplierListApi,
} from '#/api';
import Edit from '#/components/edit/index.vue';
import Filter from '#/components/filter/index.vue';
import Table from '#/components/table/index.vue';
import { $t } from '#/locales';
import { ensurePcStoreId, pcStoreId } from '#/store';
import { formatDateTime } from '#/utils';

import Arrival from './arrival.vue';
import { openInboundPrint } from './printInbound';

const isLoading = ref(false);
const total = ref(0);
const pageInfo = reactive({
  pageNum: 1,
  pageSize: 10,
});
const searchParams = ref<Record<string, any>>({});
const arrivalSupplier = ref<Record<string, any> | null>(null);
const arrivalInboundId = ref('');
const supplierPickerVisible = ref(false);
const supplierPickerLoading = ref(false);
const supplierPickerKeyword = ref('');
const supplierPickerList = ref<any[]>([]);
const supplierPickerTotal = ref(0);
const supplierPickerPage = reactive({ pageNum: 1, pageSize: 10 });
const recordsVisible = ref(false);
const recordsSupplier = ref<Record<string, any> | null>(null);
const recordsLoading = ref(false);
const records = ref<any[]>([]);
const recordsTotal = ref(0);
const recordsPage = reactive({ pageNum: 1, pageSize: 10 });
const tableConfig = reactive({
  list: [
    {
      prop: 'categoryName',
      label: $t('global.supplier.categoryName'),
      cellMode: 'nowrap',
    },
    {
      prop: 'regionName',
      label: $t('global.supplier.regionName'),
      cellMode: 'nowrap',
    },
    {
      prop: 'supplierName',
      label: $t('global.supplier.supplierName'),
      cellMode: 'wrap',
    },
    {
      prop: 'contactName',
      label: $t('global.supplier.contactName'),
      cellMode: 'nowrap',
    },
    {
      prop: 'phone',
      label: $t('global.supplier.phone'),
      cellMode: 'nowrap',
      width: '140px',
    },
    {
      prop: 'address',
      label: $t('global.supplier.address'),
      cellMode: 'wrap',
    },
    {
      prop: 'remark',
      label: $t('global.supplier.remark'),
      cellMode: 'wrap',
    },
    {
      prop: 'operation',
      label: $t('global.operation'),
      fixed: 'right',
      operations: [
        {
          type: 'primary',
          label: $t('global.supplier.records'),
          isShow: () => true,
        },
        {
          type: 'primary',
          label: $t('global.btn.edit'),
          isShow: () => true,
        },
        {
          type: 'danger',
          label: $t('global.btn.delete'),
          isShow: () => true,
        },
      ],
    },
  ],
});
const list = reactive<any[]>([]);
const formConfig = reactive({
  list: [
    {
      type: 'input',
      prop: 'supplierName',
      label: $t('global.supplier.supplierName'),
      value: '',
      placeholder: `${$t('global.pleaseEnter')}${$t('global.supplier.supplierName')}`,
    },
    {
      type: 'input',
      prop: 'phone',
      label: $t('global.supplier.phone'),
      value: '',
      placeholder: `${$t('global.pleaseEnter')}${$t('global.supplier.phone')}`,
    },
  ] as Array<Record<string, any>>,
});
const itemVisible = ref(false);
const formTitle = ref('');
const formInfo = ref<Record<string, any>>({});
const editConfig = reactive([
  { label: $t('global.supplier.supplierName'), name: 'supplierName', type: 'input', span: 24 },
  { label: $t('global.supplier.categoryName'), name: 'categoryName', type: 'input', span: 24 },
  { label: $t('global.supplier.regionName'), name: 'regionName', type: 'input', span: 24 },
  { label: $t('global.supplier.contactName'), name: 'contactName', type: 'input', span: 24 },
  { label: $t('global.supplier.phone'), name: 'phone', type: 'input', span: 24 },
  { label: $t('global.supplier.address'), name: 'address', type: 'input', span: 24 },
  { label: $t('global.supplier.remark'), name: 'remark', type: 'textarea', span: 24 },
]);
const editRules = reactive({
  supplierName: [
    {
      required: true,
      message: $t('global.supplier.supplierName') + $t('global.required'),
      trigger: 'blur',
    },
  ],
});

const search = (form: any) => {
  searchParams.value = { ...form };
  pageInfo.pageNum = 1;
  getSupplierList();
};

const reset = () => {
  formConfig.list.forEach((item) => {
    item.value = null;
  });
  searchParams.value = {};
  pageInfo.pageNum = 1;
  getSupplierList();
};

const handleClick = (row: any, label: string) => {
  if (label === $t('global.supplier.records')) {
    openRecords(row);
    return;
  }
  if (label === $t('global.btn.edit')) {
    formTitle.value = $t('global.btn.edit');
    formInfo.value = {
      id: row.id != null ? String(row.id) : '',
      supplierName: row.supplierName || '',
      categoryName: row.categoryName || '',
      regionName: row.regionName || '',
      contactName: row.contactName || '',
      phone: row.phone || '',
      address: row.address || '',
      remark: row.remark || '',
    };
    itemVisible.value = true;
    return;
  }
  if (label === $t('global.btn.delete')) {
    handleDelete(row);
  }
};

const handleCurrentChange = (currentPage: number) => {
  pageInfo.pageNum = currentPage;
  getSupplierList();
};

const handleSizeChange = (pageSize: number) => {
  pageInfo.pageSize = pageSize;
  pageInfo.pageNum = 1;
  getSupplierList();
};

const closeDialog = () => {
  itemVisible.value = false;
};

const confirmDialog = async (title: string, data: any) => {
  const payload = { ...data };
  const storeId = pcStoreId();
  if (storeId) {
    payload.storeId = storeId;
  }
  try {
    const res =
      title === $t('global.btn.add')
        ? await addSupplierApi(payload)
        : await editSupplierApi(payload);
    if (res.code === 200) {
      ElMessage.success($t('global.message.success'));
      getSupplierList();
      itemVisible.value = false;
    } else {
      ElMessage.error(res.msg || $t('global.message.error'));
    }
  } catch (error) {
    console.log(error);
  }
};

const handleAdd = () => {
  if (!pcStoreId()) {
    ElMessage.warning($t('global.supplier.selectStore'));
    return;
  }
  formTitle.value = $t('global.btn.add');
  formInfo.value = {};
  itemVisible.value = true;
};

const handleDelete = (row: any) => {
  ElMessageBox.confirm($t('global.message.confirmDelete'), $t('global.tip'), {
    confirmButtonText: $t('global.btn.confirm'),
    cancelButtonText: $t('global.btn.cancel'),
    type: 'warning',
  })
    .then(async () => {
      const res = await deleteSupplierApi([row.id]);
      if (res.code === 200) {
        ElMessage.success($t('global.message.success'));
        getSupplierList();
      } else {
        ElMessage.error(res.msg || $t('global.message.error'));
      }
    })
    .catch(() => {});
};

const getSupplierList = async () => {
  const storeId = pcStoreId();
  if (!storeId) {
    list.length = 0;
    total.value = 0;
    return;
  }
  try {
    isLoading.value = true;
    const res = await getSupplierListApi({
      ...searchParams.value,
      storeId,
      pageNum: pageInfo.pageNum,
      pageSize: pageInfo.pageSize,
    });
    if (res.code === 200) {
      list.length = 0;
      list.push(...(res.data.list || []));
      total.value = res.data.total || 0;
    } else {
      ElMessage.error($t('global.message.searchError'));
    }
  } catch (error) {
    console.log(error);
  } finally {
    isLoading.value = false;
  }
};

const loadRecords = async () => {
  if (!recordsSupplier.value?.id) {
    return;
  }
  recordsLoading.value = true;
  try {
    const res = await getSupplierInboundListApi({
      supplierId: recordsSupplier.value.id,
      pageNum: recordsPage.pageNum,
      pageSize: recordsPage.pageSize,
    });
    if (res.code === 200) {
      records.value = res.data?.list || [];
      recordsTotal.value = res.data?.total || 0;
    } else {
      ElMessage.error(res.msg || $t('global.message.searchError'));
    }
  } finally {
    recordsLoading.value = false;
  }
};

const loadSupplierPicker = async () => {
  const storeId = pcStoreId();
  if (!storeId) {
    supplierPickerList.value = [];
    supplierPickerTotal.value = 0;
    return;
  }
  supplierPickerLoading.value = true;
  try {
    const res = await getSupplierListApi({
      storeId,
      supplierName: supplierPickerKeyword.value.trim() || undefined,
      pageNum: supplierPickerPage.pageNum,
      pageSize: supplierPickerPage.pageSize,
    });
    if (res.code === 200) {
      supplierPickerList.value = res.data?.list || [];
      supplierPickerTotal.value = res.data?.total || 0;
    } else {
      ElMessage.error(res.msg || $t('global.message.searchError'));
    }
  } finally {
    supplierPickerLoading.value = false;
  }
};

const openArrival = () => {
  if (!pcStoreId()) {
    ElMessage.warning($t('global.supplier.selectStore'));
    return;
  }
  supplierPickerKeyword.value = '';
  supplierPickerPage.pageNum = 1;
  supplierPickerVisible.value = true;
  loadSupplierPicker();
};

const chooseArrivalSupplier = (row: any) => {
  supplierPickerVisible.value = false;
  arrivalInboundId.value = '';
  arrivalSupplier.value = row;
};

const openRecords = (row: any) => {
  recordsSupplier.value = row;
  recordsPage.pageNum = 1;
  recordsVisible.value = true;
  loadRecords();
};

const editRecord = (row: any) => {
  recordsVisible.value = false;
  arrivalInboundId.value = String(row.id);
  arrivalSupplier.value = recordsSupplier.value;
};

const printRecord = async (row: any) => {
  const res = await getSupplierInboundDetailApi({ id: row.id });
  if (res.code !== 200) {
    ElMessage.error(res.msg || $t('global.message.error'));
    return;
  }
  if (!openInboundPrint(res.data || {})) {
    ElMessage.warning($t('global.order.printBlocked'));
  }
};

onMounted(async () => {
  await ensurePcStoreId();
  getSupplierList();
});
</script>

<template>
  <Arrival
    v-if="arrivalSupplier"
    :supplier="arrivalSupplier"
    :inbound-id="arrivalInboundId"
    @close="arrivalSupplier = null; arrivalInboundId = ''"
    @saved="getSupplierList"
  />
  <div v-else v-loading="isLoading" class="pd5">
    <el-card class="filter-card">
      <Filter :form-config="formConfig" @search="search" @reset="reset">
        <template #extra>
          <el-button type="primary" :icon="Box" @click="openArrival">
            {{ $t('global.supplier.arrival') }}
          </el-button>
          <el-button type="success" :icon="Plus" @click="handleAdd">
            {{ $t('global.btn.add') }}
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
    <Edit
      label-width="110px"
      :form-config="editConfig"
      :form-rules="editRules"
      :title="formTitle"
      :form-info="formInfo"
      :visible="itemVisible"
      @close="closeDialog"
      @confirm="confirmDialog"
    />
    <el-dialog
      v-model="supplierPickerVisible"
      :title="$t('global.supplier.selectSupplier')"
      width="760px"
    >
      <div class="picker-bar">
        <el-input
          v-model="supplierPickerKeyword"
          :placeholder="$t('global.supplier.supplierName')"
          clearable
          @keyup.enter="supplierPickerPage.pageNum = 1; loadSupplierPicker()"
        />
        <el-button type="primary" @click="supplierPickerPage.pageNum = 1; loadSupplierPicker()">
          {{ $t('global.btn.search') }}
        </el-button>
      </div>
      <el-table v-loading="supplierPickerLoading" :data="supplierPickerList" border max-height="420">
        <el-table-column prop="supplierName" :label="$t('global.supplier.supplierName')" min-width="160" />
        <el-table-column prop="phone" :label="$t('global.supplier.phone')" width="140" />
        <el-table-column prop="contactName" :label="$t('global.supplier.contactName')" width="120" />
        <el-table-column :label="$t('global.operation')" width="90">
          <template #default="{ row }">
            <el-button link type="primary" @click="chooseArrivalSupplier(row)">
              {{ $t('global.select') }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="records-page">
        <el-pagination
          v-model:current-page="supplierPickerPage.pageNum"
          :page-size="supplierPickerPage.pageSize"
          :total="supplierPickerTotal"
          layout="total, prev, pager, next"
          @current-change="loadSupplierPicker"
        />
      </div>
    </el-dialog>
    <el-dialog
      v-model="recordsVisible"
      :title="`${$t('global.supplier.records')} · ${recordsSupplier?.supplierName || ''}`"
      width="860px"
    >
      <el-table v-loading="recordsLoading" :data="records" border>
        <el-table-column prop="inboundNo" :label="$t('global.supplier.inboundNo')" width="140" />
        <el-table-column :label="$t('global.supplier.inboundTime')" width="180">
          <template #default="{ row }">{{ formatDateTime(row.createdTime) }}</template>
        </el-table-column>
        <el-table-column prop="pieceTotal" :label="$t('global.supplier.pieceTotal')" width="90" />
        <el-table-column prop="qtyTotal" :label="$t('global.supplier.qtyTotal')" width="90" />
        <el-table-column :label="$t('global.supplier.amountTotal')" width="110">
          <template #default="{ row }">{{ Number(row.amountTotal || 0).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column prop="makerName" :label="$t('global.supplier.makerName')" min-width="100" />
        <el-table-column :label="$t('global.operation')" width="140" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="editRecord(row)">
              {{ $t('global.btn.edit') }}
            </el-button>
            <el-button link type="primary" @click="printRecord(row)">
              {{ $t('global.supplier.print') }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="records-page">
        <el-pagination
          v-model:current-page="recordsPage.pageNum"
          :page-size="recordsPage.pageSize"
          :total="recordsTotal"
          layout="total, prev, pager, next"
          @current-change="loadRecords"
        />
      </div>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
@use "#/styles/style.scss" as *;

.picker-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.records-page {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
