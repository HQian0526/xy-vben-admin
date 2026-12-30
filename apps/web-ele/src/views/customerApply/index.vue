<!-- eslint-disable vue/no-unused-refs -->
<script lang="ts" setup>
import { onMounted, reactive, ref } from 'vue';

import { ElMessage, ElMessageBox } from 'element-plus';

import {
  approveCatalogApplyApi,
  getCatalogApplyListApi,
  getStoreStaffListApi,
  listCustomerRegionApi,
  rejectCatalogApplyApi,
} from '#/api';
import Filter from '#/components/filter/index.vue';
import Table from '#/components/table/index.vue';
import { $t } from '#/locales';
import { refreshCatalogApplyBadge } from '#/layouts/use-catalog-apply-badge';
import { ensurePcStoreId, pcStoreId } from '#/store';
import { formatDateTime } from '#/utils';

const isLoading = ref(false);
const total = ref(0);
const pageInfo = reactive({
  pageNum: 1,
  pageSize: 10,
});
const searchParams = ref<Record<string, any>>({});
const list = reactive<any[]>([]);
const auditVisible = ref(false);
const auditSaving = ref(false);
const regionOptions = ref<Array<{ label: string; value: string }>>([]);
const salesmanOptions = ref<Array<{ label: string; value: string }>>([]);
const auditForm = reactive({
  id: '',
  customerName: '',
  contactName: '',
  phone: '',
  address: '',
  remark: '',
  regionId: '',
  salesmanId: '',
});

const tableConfig = reactive({
  list: [
    {
      prop: 'customerName',
      label: $t('global.customerApply.customerName'),
    },
    {
      prop: 'phone',
      label: $t('global.customerApply.phone'),
      cellMode: 'nowrap',
      width: '140px',
    },
    {
      prop: 'address',
      label: $t('global.customerApply.address'),
      cellMode: 'wrap',
    },
    {
      prop: 'remark',
      label: $t('global.customerApply.remark'),
      cellMode: 'wrap',
    },
    {
      prop: 'createdTime',
      label: $t('global.customerApply.createdTime'),
      cellMode: 'nowrap',
      width: '180px',
      filter: (value: any) => (value ? formatDateTime(value) : ''),
    },
    {
      prop: 'operation',
      label: $t('global.operation'),
      fixed: 'right',
      width: '120px',
      operations: [
        {
          type: 'primary',
          label: $t('global.customerApply.audit'),
          isShow: () => true,
        },
      ],
    },
  ],
});

const formConfig = reactive({
  list: [
    {
      type: 'input',
      prop: 'keyword',
      label: $t('global.customerApply.keyword'),
      value: '',
      placeholder: `${$t('global.pleaseEnter')}${$t('global.customerApply.keyword')}`,
    },
  ] as Array<Record<string, any>>,
});

const search = (form: any) => {
  searchParams.value = { ...form };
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

const handleClick = (row: any, label: string) => {
  if (label === $t('global.customerApply.audit')) {
    openAudit(row);
  }
};

const handleCurrentChange = (currentPage: number) => {
  pageInfo.pageNum = currentPage;
  getList();
};

const handleSizeChange = (pageSize: number) => {
  pageInfo.pageSize = pageSize;
  getList();
};

const loadRegionAndStaff = async () => {
  const storeId = pcStoreId();
  if (!storeId) return;
  try {
    const [regionRes, staffRes] = await Promise.all([
      listCustomerRegionApi({ storeId }),
      getStoreStaffListApi({ storeId, pageNum: 1, pageSize: 100 }),
    ]);
    const regions = regionRes?.data || [];
    regionOptions.value = (Array.isArray(regions) ? regions : []).map((item: any) => ({
      label: item.regionName,
      value: String(item.id),
    }));
    const staffList = staffRes?.data?.list || [];
    salesmanOptions.value = staffList.map((item: any) => ({
      label: item.realName || item.phone,
      value: String(item.id),
    }));
  } catch {
    regionOptions.value = [];
    salesmanOptions.value = [];
  }
};

const openAudit = (row: any) => {
  auditForm.id = row.id != null ? String(row.id) : '';
  auditForm.customerName = row.customerName || '';
  auditForm.contactName = row.contactName || '';
  auditForm.phone = row.phone || '';
  auditForm.address = row.address || '';
  auditForm.remark = row.remark || '';
  auditForm.regionId = row.regionId != null ? String(row.regionId) : '';
  auditForm.salesmanId = row.salesmanId != null ? String(row.salesmanId) : '';
  auditVisible.value = true;
};

const auditPayload = () => ({
  id: auditForm.id,
  customerName: String(auditForm.customerName || '').trim(),
  contactName: String(auditForm.contactName || '').trim(),
  phone: String(auditForm.phone || '').trim(),
  address: String(auditForm.address || '').trim(),
  remark: String(auditForm.remark || '').trim(),
  regionId: auditForm.regionId || null,
  salesmanId: auditForm.salesmanId || null,
});

const confirmApprove = async () => {
  if (!String(auditForm.customerName || '').trim()) {
    ElMessage.warning($t('global.customerApply.nameRequired'));
    return;
  }
  if (!/^1[3-9]\d{9}$/.test(String(auditForm.phone || '').trim())) {
    ElMessage.warning($t('global.customerApply.phoneRequired'));
    return;
  }
  auditSaving.value = true;
  try {
    const res = await approveCatalogApplyApi(auditPayload());
    if (res.code === 200) {
      ElMessage.success($t('global.message.success'));
      auditVisible.value = false;
      await getList();
      refreshCatalogApplyBadge();
    } else {
      ElMessage.error(res.msg || $t('global.message.error'));
    }
  } finally {
    auditSaving.value = false;
  }
};

const confirmReject = async () => {
  try {
    await ElMessageBox.confirm(
      $t('global.customerApply.rejectConfirm'),
      $t('global.tip'),
      { type: 'warning' },
    );
  } catch {
    return;
  }
  auditSaving.value = true;
  try {
    const res = await rejectCatalogApplyApi({ id: auditForm.id });
    if (res.code === 200) {
      ElMessage.success($t('global.message.success'));
      auditVisible.value = false;
      await getList();
      refreshCatalogApplyBadge();
    } else {
      ElMessage.error(res.msg || $t('global.message.error'));
    }
  } finally {
    auditSaving.value = false;
  }
};

const getList = async () => {
  const obj: Record<string, any> = {
    ...searchParams.value,
    pageNum: pageInfo.pageNum,
    pageSize: pageInfo.pageSize,
  };
  const storeId = pcStoreId();
  if (storeId) {
    obj.storeId = storeId;
  }
  try {
    isLoading.value = true;
    const res = await getCatalogApplyListApi(obj);
    if (res.code === 200) {
      list.length = 0;
      list.push(...(res.data.list || []));
      total.value = res.data.total;
    } else {
      ElMessage.error($t('global.message.searchError'));
    }
  } catch {
    ElMessage.error($t('global.message.searchError'));
  } finally {
    isLoading.value = false;
  }
};

onMounted(async () => {
  await ensurePcStoreId();
  await loadRegionAndStaff();
  getList();
});
</script>

<template>
  <div v-loading="isLoading" class="pd5">
    <el-card class="filter-card">
      <Filter :form-config="formConfig" @search="search" @reset="reset" />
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
      v-model="auditVisible"
      :title="$t('global.customerApply.audit')"
      width="560px"
      :append-to-body="true"
      :close-on-click-modal="false"
    >
      <el-form label-width="90px">
        <el-form-item :label="$t('global.customerList.customerName')" required>
          <el-input v-model="auditForm.customerName" maxlength="64" clearable />
        </el-form-item>
        <el-form-item :label="$t('global.customerList.contactName')">
          <el-input v-model="auditForm.contactName" maxlength="64" clearable />
        </el-form-item>
        <el-form-item :label="$t('global.customerApply.phone')" required>
          <el-input v-model="auditForm.phone" maxlength="11" clearable />
        </el-form-item>
        <el-form-item :label="$t('global.customerList.regionName')">
          <el-select v-model="auditForm.regionId" clearable filterable style="width: 100%">
            <el-option
              v-for="item in regionOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('global.customerList.customerAddress')">
          <el-input v-model="auditForm.address" maxlength="200" clearable />
        </el-form-item>
        <el-form-item :label="$t('global.customerList.salesmanName')">
          <el-select v-model="auditForm.salesmanId" clearable filterable style="width: 100%">
            <el-option
              v-for="item in salesmanOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('global.customerApply.remark')">
          <el-input v-model="auditForm.remark" type="textarea" maxlength="255" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="auditVisible = false">{{ $t('global.btn.cancel') }}</el-button>
        <el-button type="danger" :loading="auditSaving" @click="confirmReject">
          {{ $t('global.customerApply.reject') }}
        </el-button>
        <el-button type="primary" :loading="auditSaving" @click="confirmApprove">
          {{ $t('global.customerApply.approve') }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>
