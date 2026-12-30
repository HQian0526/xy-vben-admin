<!-- eslint-disable vue/no-unused-refs -->
<!-- eslint-disable unicorn/prefer-spread -->
<!-- eslint-disable no-console -->
<script lang="ts" setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';

import { Download, Plus, Upload } from '@element-plus/icons-vue';
import { useUserStore } from '@vben/stores';
import { ElLoading, ElMessage, ElMessageBox } from 'element-plus';

import {
  addCustomerApi,
  addStoreBlacklistApi,
  assistStoreMemberRechargeApi,
  downloadCustomerImportTemplateApi,
  getCustomerListApi,
  getStoreStaffListApi,
  importCustomersApi,
  listCustomerRegionApi,
  matchCustomerPhoneApi,
  updateCustomerProfileApi,
  updateStoreMemberStatusApi,
  verifyStoreMemberDebitApi,
} from '#/api';
import Edit from '#/components/edit/index.vue';
import Filter from '#/components/filter/index.vue';
import Table from '#/components/table/index.vue';
import { $t } from '#/locales';
import { ensurePcStoreId, pcStoreId } from '#/store';
import { loadStoreRechargeEnabled } from '#/utils/storeRecharge';

const userStore = useUserStore();
const isAdmin = computed(
  () => Number(userStore.userInfo?.identityType) === 3,
);
const rechargeEnabled = ref(false);

const isLoading = ref(false);
const total = ref(10);
const pageInfo = reactive({
  pageNum: 1,
  pageSize: 10,
});
const searchParams = ref<Record<string, any>>({});
const tableColumns = [

    {
      prop: 'realName',
      label: $t('global.customerList.realName'),
    },
    {
      prop: 'contactName',
      label: $t('global.customerList.contactName'),
    },
    {
      prop: 'phone',
      label: $t('global.customerList.phone'),
      cellMode: 'nowrap',
      width: '130px',
    },
    {
      prop: 'regionName',
      label: $t('global.customerList.regionName'),
    },
    {
      prop: 'customerAddress',
      label: $t('global.customerList.customerAddress'),
      cellMode: 'wrap',
      minWidth: '180px',
    },
    {
      prop: 'salesmanName',
      label: $t('global.customerList.salesmanName'),
    },
    {
      prop: 'sex',
      label: $t('global.user.sex'),
      filter: (value: any) => {
        if (value === 0 || value === '0') return $t('global.user.woman');
        if (value === 1 || value === '1') return $t('global.user.man');
        return $t('global.user.sexUnset');
      },
    },
    // {
    //   prop: 'storeName',
    //   label: $t('global.customerList.storeName'),
    // },
    {
      prop: 'isMember',
      type: 'tag',
      label: $t('global.customerList.memberStatus'),
      width: '110px',
      tagType: (row: any) => (Number(row.isMember) === 1 ? 'success' : 'info'),
      filter: (value: any) =>
        Number(value) === 1
          ? $t('global.customerList.memberUser')
          : $t('global.customerList.basicUser'),
    },
    {
      prop: 'memberBalance',
      label: $t('global.customerList.memberBalance'),
      filter: (value: any) => {
        const n = Number(value);
        return Number.isFinite(n) ? n.toFixed(2) : '0.00';
      },
    },
    {
      prop: 'memberPoints',
      type: 'tag',
      label: $t('global.customerList.memberPoints'),
      width: '110px',
      cellMode: 'nowrap',
      tagType: () => 'warning',
      filter: (value: any) => {
        const n = Number(value);
        const points = Number.isFinite(n) ? Math.max(Math.floor(n), 0) : 0;
        return `${points} ${$t('global.customerList.pointsUnit')}`;
      },
    },
    {
      prop: 'email',
      label: $t('global.user.email'),
    },
    {
      prop: 'createdTime',
      label: $t('global.user.createTime'),
      filter: (value: any) => {
        return value ? String(value).slice(0, 10) : '';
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
          isShow: () => true,
        },
        {
          type: 'success',
          label: $t('global.customerList.recharge'),
          isShow: (row: any) =>
            rechargeEnabled.value && Number(row.importedOnly) !== 1,
        },
        {
          type: 'warning',
          label: $t('global.customerList.verify'),
          isShow: (row: any) =>
            rechargeEnabled.value && Number(row.importedOnly) !== 1,
        },
        {
          type: 'danger',
          label: $t('global.btn.blacklist'),
          isShow: (row: any) => Number(row.importedOnly) !== 1,
        },
      ],
    },
];
const tableConfig = computed(() => ({
  list: tableColumns.filter((col) => {
    if (col.prop === 'isMember' || col.prop === 'memberBalance') {
      return rechargeEnabled.value;
    }
    return true;
  }),
}));
const list = reactive([]);
const itemVisible = ref(false);
const formTitle = ref($t('global.btn.edit'));
const formInfo = ref<Record<string, any>>({});
const regionOptions = ref<Array<{ label: string; value: any }>>([]);
const salesmanOptions = ref<Array<{ label: string; value: any }>>([]);
const editConfig = computed(() => {
  const fields: Array<Record<string, any>> = [
    {
      label: $t('global.customerList.customerName'),
      name: 'customerName',
      type: 'input',
      span: 24,
    },
    {
      label: $t('global.customerList.contactName'),
      name: 'contactName',
      type: 'input',
      span: 24,
    },
    {
      label: $t('global.customerList.regionName'),
      name: 'regionId',
      type: 'select',
      span: 24,
      options: regionOptions.value,
    },
    {
      label: $t('global.customerList.customerAddress'),
      name: 'customerAddress',
      type: 'input',
      span: 24,
    },
    {
      label: $t('global.customerList.salesmanName'),
      name: 'salesmanId',
      type: 'select',
      span: 24,
      options: salesmanOptions.value,
    },
  ];
  if (rechargeEnabled.value && Number(formInfo.value?.importedOnly) !== 1) {
    fields.push({
      label: $t('global.customerList.memberStatus'),
      name: 'isMember',
      type: 'select',
      span: 24,
      options: [
        { label: $t('global.customerList.basicUser'), value: 0 },
        { label: $t('global.customerList.memberUser'), value: 1 },
      ],
    });
  }
  return fields;
});
const editRules = reactive({
  isMember: [
    {
      required: true,
      type: 'number',
      message: $t('global.pleaseSelect') + $t('global.customerList.memberStatus'),
      trigger: 'change',
    },
  ],
});

const formConfig = reactive({
  list: [
    {
      type: 'input',
      prop: 'customerName',
      label: $t('global.customerList.customerName'),
      value: '',
      placeholder: `${$t('global.pleaseEnter')}${$t('global.customerList.customerName')}`,
    },
    {
      type: 'input',
      prop: 'contactName',
      label: $t('global.customerList.contactName'),
      value: '',
      placeholder: `${$t('global.pleaseEnter')}${$t('global.customerList.contactName')}`,
    },
    {
      type: 'input',
      prop: 'phone',
      label: $t('global.customerList.phone'),
      value: '',
      placeholder: `${$t('global.pleaseEnter')}${$t('global.customerList.phone')}`,
    },
    {
      type: 'input',
      prop: 'regionName',
      label: $t('global.customerList.regionName'),
      value: '',
      placeholder: `${$t('global.pleaseEnter')}${$t('global.customerList.regionName')}`,
    },
  ],
});

const search = (form: any) => {
  searchParams.value = { ...form };
  pageInfo.pageNum = 1;
  getCustomerList();
};

const reset = () => {
  formConfig.list.forEach((item) => {
    item.value = null;
  });
  searchParams.value = {};
  pageInfo.pageNum = 1;
  getCustomerList();
};

const handleClick = (row: any, label: string) => {
  switch (label) {
    case $t('global.btn.edit'): {
      handleEdit(row);
      break;
    }
    case $t('global.customerList.recharge'): {
      openRecharge(row);
      break;
    }
    case $t('global.customerList.verify'): {
      openVerify(row);
      break;
    }
    case $t('global.btn.blacklist'): {
      handleBlacklist(row);
      break;
    }
    // No default
  }
};

//* *************帮顾客储值 **************
const rechargeVisible = ref(false);
const rechargeSaving = ref(false);
const rechargeRow = ref<null | Record<string, any>>(null);
const rechargeForm = reactive({
  amount: '',
  remark: '',
});

const openRecharge = (row: any) => {
  const phone = String(row?.phone || '').trim();
  if (!row?.id && !phone) {
    ElMessage.warning($t('global.customerList.customerRequired'));
    return;
  }
  rechargeRow.value = row;
  rechargeForm.amount = '';
  rechargeForm.remark = '';
  rechargeVisible.value = true;
};

const confirmRecharge = async () => {
  const row = rechargeRow.value;
  if (!row) return;
  const amount = Number(rechargeForm.amount);
  if (!Number.isFinite(amount) || amount < 0.01) {
    ElMessage.warning($t('global.customerList.amountRequired'));
    return;
  }
  try {
    await ElMessageBox.confirm(
      $t('global.customerList.confirmRecharge').replace(
        '{amount}',
        amount.toFixed(2),
      ),
      $t('global.tip'),
      { type: 'warning' },
    );
  } catch {
    return;
  }
  const payload: Record<string, any> = { amount };
  if (row.id !== null && row.id !== undefined && row.id !== '') {
    payload.userId = String(row.id);
  } else if (row.phone) {
    payload.phone = row.phone;
  }
  const remark = rechargeForm.remark.trim();
  if (remark) payload.remark = remark;
  if (
    isAdmin.value &&
    row.bindStoreId !== null &&
    row.bindStoreId !== undefined &&
    row.bindStoreId !== ''
  ) {
    payload.storeId = String(row.bindStoreId);
  }
  try {
    rechargeSaving.value = true;
    const res = await assistStoreMemberRechargeApi(payload);
    if (res.code === 200) {
      ElMessage.success($t('global.customerList.rechargeSuccess'));
      rechargeVisible.value = false;
      getCustomerList();
    } else {
      ElMessage.error(res.msg || res.message || $t('global.message.error'));
    }
  } catch {
    // 错误已由请求拦截器提示
  } finally {
    rechargeSaving.value = false;
  }
};

//* *************会员核验（扣减储值） **************
const verifyVisible = ref(false);
const verifySaving = ref(false);
const verifyRow = ref<null | Record<string, any>>(null);
const verifyForm = reactive({
  amount: '',
  remark: '',
});

const openVerify = (row: any) => {
  const phone = String(row?.phone || '').trim();
  if (!phone) {
    ElMessage.warning($t('global.customerList.phoneRequired'));
    return;
  }
  verifyRow.value = row;
  verifyForm.amount = '';
  verifyForm.remark = '';
  verifyVisible.value = true;
};

const confirmVerify = async () => {
  const row = verifyRow.value;
  if (!row) return;
  const amount = Number(verifyForm.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    ElMessage.warning($t('global.customerList.amountRequired'));
    return;
  }
  try {
    await ElMessageBox.confirm(
      $t('global.customerList.confirmVerify').replace(
        '{amount}',
        amount.toFixed(2),
      ),
      $t('global.tip'),
      { type: 'warning' },
    );
  } catch {
    return;
  }
  const payload: Record<string, any> = {
    phone: row.phone,
    amount,
  };
  const remark = verifyForm.remark.trim();
  if (remark) payload.remark = remark;
  if (
    isAdmin.value &&
    row.bindStoreId !== null &&
    row.bindStoreId !== undefined &&
    row.bindStoreId !== ''
  ) {
    payload.storeId = String(row.bindStoreId);
  }
  try {
    verifySaving.value = true;
    const res = await verifyStoreMemberDebitApi(payload);
    if (res.code === 200) {
      ElMessage.success($t('global.customerList.verifySuccess'));
      verifyVisible.value = false;
      getCustomerList();
    } else {
      ElMessage.error(res.msg || res.message || $t('global.message.error'));
    }
  } catch {
    // 错误已由请求拦截器提示
  } finally {
    verifySaving.value = false;
  }
};

const handleEdit = (row: any) => {
  formTitle.value = $t('global.btn.edit');
  formInfo.value = {
    userId: Number(row.importedOnly) === 1 ? '' : row.id != null ? String(row.id) : '',
    profileId: row.profileId != null ? String(row.profileId) : '',
    id: Number(row.importedOnly) === 1 && row.profileId != null ? String(row.profileId) : '',
    storeId: row.bindStoreId != null ? String(row.bindStoreId) : '',
    importedOnly: Number(row.importedOnly) === 1 ? 1 : 0,
    customerName: row.customerName || row.realName || '',
    contactName: row.contactName || '',
    regionId: row.regionId != null ? String(row.regionId) : '',
    customerAddress: row.customerAddress || row.address || '',
    salesmanId: row.salesmanId != null ? String(row.salesmanId) : '',
    salesmanName: row.salesmanName || '',
    isMember: Number(row.isMember) === 1 ? 1 : 0,
  };
  itemVisible.value = true;
};

const closeDialog = () => {
  itemVisible.value = false;
};

const confirmDialog = async (_title: string, data: any) => {
  const profilePayload: Record<string, any> = {
    id: data.id || data.profileId || undefined,
    userId: data.userId || undefined,
    customerName: data.customerName,
    contactName: data.contactName,
    customerAddress: data.customerAddress,
    regionId: data.regionId || undefined,
    salesmanId: data.salesmanId || undefined,
    salesmanName: data.salesmanName,
  };
  if (isAdmin.value && data.storeId) {
    profilePayload.storeId = data.storeId;
  } else if (pcStoreId()) {
    profilePayload.storeId = pcStoreId();
  }
  if (
    rechargeEnabled.value &&
    Number(data.importedOnly) !== 1 &&
    Number(data.isMember) === 0
  ) {
    try {
      await ElMessageBox.confirm(
        $t('global.customerList.confirmDemoteChain'),
        $t('global.tip'),
        { type: 'warning' },
      );
    } catch {
      return;
    }
  }
  try {
    const profileRes = await updateCustomerProfileApi(profilePayload);
    if (profileRes.code !== 200) {
      ElMessage.error(profileRes.msg || profileRes.message || $t('global.message.error'));
      return;
    }
    if (rechargeEnabled.value && Number(data.importedOnly) !== 1) {
      const payload: Record<string, any> = {
        userId: data.userId,
        isMember: Number(data.isMember) === 1 ? 1 : 0,
      };
      if (isAdmin.value && data.storeId) {
        payload.storeId = data.storeId;
      }
      const res = await updateStoreMemberStatusApi(payload);
      if (res.code !== 200) {
        ElMessage.error(res.msg || res.message || $t('global.message.error'));
        return;
      }
    }
    ElMessage.success($t('global.message.success'));
    itemVisible.value = false;
    getCustomerList();
  } catch {}
};

const handleCurrentChange = (currentPage: number) => {
  pageInfo.pageNum = currentPage;
  getCustomerList();
};

const handleSizeChange = (pageSize: number) => {
  pageInfo.pageSize = pageSize;
  getCustomerList();
};

const handleBlacklist = (row: any) => {
  try {
    ElMessageBox.confirm(
      $t('global.message.confirmBlacklist'),
      $t('global.tip'),
      {
        confirmButtonText: $t('global.btn.confirm'),
        cancelButtonText: $t('global.btn.cancel'),
        type: 'warning',
      },
    ).then(async () => {
      const payload: Record<string, any> = {
        userId: row.id != null ? String(row.id) : undefined,
      };
      if (row.phone) {
        payload.phone = row.phone;
      }
      if (isAdmin.value && row.bindStoreId != null && row.bindStoreId !== '') {
        payload.storeId = String(row.bindStoreId);
      }
      const res = await addStoreBlacklistApi(payload);
      if (res.code === 200) {
        ElMessage({
          type: 'success',
          message: $t('global.message.success'),
        });
        getCustomerList();
      } else {
        ElMessage({
          type: 'error',
          message: res.msg || $t('global.message.error'),
        });
      }
    });
  } catch (error) {
    console.log(error);
  }
};

const getCustomerList = async () => {
  const obj: Record<string, any> = {
    ...searchParams.value,
    pageNum: pageInfo.pageNum,
    pageSize: pageInfo.pageSize,
  };
  const storeId = pcStoreId();
  if (storeId) {
    obj.bindStoreId = storeId;
  }
  try {
    isLoading.value = true;
    const res = await getCustomerListApi(obj);
    if (res.code === 200) {
      list.length = 0;
      list.push(...(res.data.list || []));
      total.value = res.data.total;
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

const addVisible = ref(false);
const addSaving = ref(false);
const addForm = reactive({
  customerName: '',
  contactName: '',
  phone: '',
  regionId: '',
  customerAddress: '',
  salesmanId: '',
});
const duplicateCustomers = ref<Array<Record<string, any>>>([]);

const resetAddForm = () => {
  addForm.customerName = '';
  addForm.contactName = '';
  addForm.phone = '';
  addForm.regionId = '';
  addForm.customerAddress = '';
  addForm.salesmanId = '';
  duplicateCustomers.value = [];
};

const digitsPhone = (value: string) => String(value || '').replace(/\D/g, '');

const isValidMobile = (value: string) => /^1[3-9]\d{9}$/.test(digitsPhone(value));

const openAdd = async () => {
  if (!pcStoreId()) {
    ElMessage.warning($t('global.customerList.selectStore'));
    return;
  }
  resetAddForm();
  await loadRegionAndStaff();
  addVisible.value = true;
};

const lookupDuplicatePhone = async () => {
  const phone = digitsPhone(addForm.phone);
  if (!isValidMobile(phone)) {
    duplicateCustomers.value = [];
    return [];
  }
  const storeId = pcStoreId();
  const res = await matchCustomerPhoneApi({
    phone,
    storeId: storeId || undefined,
  });
  const rows = res.code === 200 && Array.isArray(res.data) ? res.data : [];
  duplicateCustomers.value = rows;
  return rows;
};

const onAddPhoneBlur = async () => {
  if (!String(addForm.phone || '').trim()) {
    duplicateCustomers.value = [];
    return;
  }
  if (!isValidMobile(addForm.phone)) {
    duplicateCustomers.value = [];
    return;
  }
  try {
    const rows = await lookupDuplicatePhone();
    if (rows.length) {
      ElMessage.warning($t('global.customerList.phoneDuplicate'));
    }
  } catch {
    // 错误已由请求拦截器提示
  }
};

const confirmAdd = async () => {
  const customerName = String(addForm.customerName || '').trim();
  if (!customerName) {
    ElMessage.warning($t('global.customerList.customerNameRequired'));
    return;
  }
  if (!isValidMobile(addForm.phone)) {
    ElMessage.warning($t('global.customerList.phoneInvalid'));
    return;
  }
  try {
    addSaving.value = true;
    const rows = await lookupDuplicatePhone();
    if (rows.length) {
      ElMessage.warning($t('global.customerList.phoneDuplicate'));
      return;
    }
    const payload: Record<string, any> = {
      customerName,
      contactName: String(addForm.contactName || '').trim(),
      phone: digitsPhone(addForm.phone),
      customerAddress: String(addForm.customerAddress || '').trim(),
    };
    if (addForm.regionId) payload.regionId = addForm.regionId;
    if (addForm.salesmanId) payload.salesmanId = addForm.salesmanId;
    const storeId = pcStoreId();
    if (storeId) payload.storeId = storeId;
    const res = await addCustomerApi(payload);
    if (res.code === 200) {
      ElMessage.success($t('global.customerList.addSuccess'));
      addVisible.value = false;
      getCustomerList();
    } else {
      ElMessage.error(res.msg || res.message || $t('global.message.error'));
    }
  } catch {
    try {
      await lookupDuplicatePhone();
    } catch {
      // 重复信息刷新失败时仍保留当前弹窗
    }
  } finally {
    addSaving.value = false;
  }
};

const importInputRef = ref<HTMLInputElement | null>(null);
const importing = ref(false);
let importLoading: ReturnType<typeof ElLoading.service> | null = null;
const importResultVisible = ref(false);
const importResult = reactive({
  successCount: 0,
  failCount: 0,
  failures: [] as Array<{ rowNum: number; customerName: string; phone: string; message: string }>,
});

const closeImportLoading = () => {
  importLoading?.close();
  importLoading = null;
};

const saveBlob = async (blob: Blob, filename: string) => {
  if (blob.type && blob.type.includes('json')) {
    const text = await blob.text();
    try {
      const data = JSON.parse(text);
      ElMessage.error(data.msg || $t('global.message.error'));
    } catch {
      ElMessage.error($t('global.message.error'));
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
    const blob = await downloadCustomerImportTemplateApi();
    await saveBlob(blob instanceof Blob ? blob : new Blob([blob]), '顾客导入模板.xlsx');
  } catch (error) {
    console.log(error);
  }
};

const openImport = () => {
  if (!pcStoreId()) {
    ElMessage.warning($t('global.customerList.selectStore'));
    return;
  }
  importInputRef.value?.click();
};

const onImportFile = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  const name = file.name.toLowerCase();
  if (!name.endsWith('.xlsx') && !name.endsWith('.xls')) {
    ElMessage.warning('请上传xlsx或xls格式的Excel文件');
    return;
  }
  try {
    await ElMessageBox.confirm(
      $t('global.customerList.importConfirm', { name: file.name }),
      $t('global.customerList.importTitle'),
      { type: 'warning', confirmButtonText: '开始导入', cancelButtonText: '取消' },
    );
  } catch {
    return;
  }
  importing.value = true;
  importLoading = ElLoading.service({
    lock: true,
    fullscreen: true,
    text: $t('global.customerList.importing'),
    background: 'rgba(0, 0, 0, 0.45)',
  });
  try {
    const payload: { file: File; storeId?: string } = { file };
    const storeId = pcStoreId();
    if (storeId) payload.storeId = String(storeId);
    const res = await importCustomersApi(payload);
    if (res.code === 200) {
      const data = res.data || {};
      importResult.successCount = Number(data.successCount || 0);
      importResult.failCount = Number(data.failCount || 0);
      importResult.failures = data.failures || [];
      getCustomerList();
      loadRegionAndStaff();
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
      keepValue: true,
    }));
    const staffList = staffRes?.data?.list || [];
    salesmanOptions.value = staffList.map((item: any) => ({
      label: item.realName || item.phone,
      value: String(item.id),
      keepValue: true,
    }));
  } catch (error) {
    console.log(error);
  }
};

onMounted(async () => {
  await ensurePcStoreId();
  rechargeEnabled.value = await loadStoreRechargeEnabled();
  await loadRegionAndStaff();
  getCustomerList();
});

onBeforeUnmount(() => {
  closeImportLoading();
});
</script>

<template>
  <div v-loading="isLoading" class="pd5">
    <el-card class="filter-card">
      <Filter :form-config="formConfig" @search="search" @reset="reset">
        <template #extra>
          <el-button :icon="Download" @click="downloadTemplate">
            {{ $t('global.customerList.downloadTemplate') }}
          </el-button>
          <el-button type="primary" :icon="Upload" :loading="importing" @click="openImport">
            {{ $t('global.btn.import') }}
          </el-button>
          <el-button type="success" :icon="Plus" @click="openAdd">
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
      :form-config="editConfig"
      :form-rules="editRules"
      :title="formTitle"
      :form-info="formInfo"
      :visible="itemVisible"
      @close="closeDialog"
      @confirm="confirmDialog"
    />

    <el-dialog
      v-model="addVisible"
      :title="$t('global.customerList.addCustomer')"
      width="640px"
      :append-to-body="true"
      :close-on-click-modal="false"
    >
      <el-form label-width="90px">
        <el-form-item :label="$t('global.customerList.customerName')" required>
          <el-input v-model="addForm.customerName" maxlength="64" clearable />
        </el-form-item>
        <el-form-item :label="$t('global.customerList.contactName')">
          <el-input v-model="addForm.contactName" maxlength="64" clearable />
        </el-form-item>
        <el-form-item :label="$t('global.customerList.phone')" required>
          <el-input
            v-model="addForm.phone"
            maxlength="20"
            clearable
            @blur="onAddPhoneBlur"
          />
        </el-form-item>
        <el-form-item :label="$t('global.customerList.regionName')">
          <el-select v-model="addForm.regionId" clearable filterable style="width: 100%">
            <el-option
              v-for="item in regionOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('global.customerList.customerAddress')">
          <el-input v-model="addForm.customerAddress" maxlength="200" clearable />
        </el-form-item>
        <el-form-item :label="$t('global.customerList.salesmanName')">
          <el-select v-model="addForm.salesmanId" clearable filterable style="width: 100%">
            <el-option
              v-for="item in salesmanOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <div v-if="duplicateCustomers.length" class="duplicate-box">
        <p class="duplicate-tip">{{ $t('global.customerList.phoneDuplicate') }}</p>
        <el-table :data="duplicateCustomers" border max-height="240">
          <el-table-column
            prop="customerName"
            :label="$t('global.customerList.customerName')"
            min-width="120"
          />
          <el-table-column
            prop="contactName"
            :label="$t('global.customerList.contactName')"
            min-width="100"
          />
          <el-table-column
            prop="phone"
            :label="$t('global.customerList.phone')"
            width="130"
          />
          <el-table-column
            prop="customerAddress"
            :label="$t('global.customerList.customerAddress')"
            min-width="160"
          />
          <el-table-column
            :label="$t('global.customerList.memberStatus')"
            width="100"
          >
            <template #default="{ row }">
              {{
                Number(row.blacklisted) === 1
                  ? $t('global.customerList.blacklisted')
                  : Number(row.importedOnly) === 1
                    ? $t('global.customerList.imported')
                    : $t('global.customerList.registered')
              }}
            </template>
          </el-table-column>
        </el-table>
      </div>
      <template #footer>
        <el-button @click="addVisible = false">
          {{ $t('global.btn.cancel') }}
        </el-button>
        <el-button type="primary" :loading="addSaving" @click="confirmAdd">
          {{ $t('global.btn.confirm') }}
        </el-button>
      </template>
    </el-dialog>

    <!-- 帮顾客储值 -->
    <el-dialog
      v-model="rechargeVisible"
      :title="$t('global.customerList.recharge')"
      width="480px"
      :append-to-body="true"
      :close-on-click-modal="false"
    >
      <el-form label-width="90px">
        <el-form-item :label="$t('global.customerList.realName')">
          <span>{{ rechargeRow?.realName || '—' }}</span>
        </el-form-item>
        <el-form-item :label="$t('global.customerList.phone')">
          <span>{{ rechargeRow?.phone || '—' }}</span>
        </el-form-item>
        <el-form-item :label="$t('global.customerList.memberBalance')">
          <span>¥{{ Number(rechargeRow?.memberBalance || 0).toFixed(2) }}</span>
        </el-form-item>
        <el-form-item
          :label="$t('global.customerList.rechargeAmount')"
          required
        >
          <el-input
            v-model="rechargeForm.amount"
            :placeholder="$t('global.customerList.amountPlaceholder')"
            clearable
          >
            <template #append>{{ $t('global.customerList.yuan') }}</template>
          </el-input>
        </el-form-item>
        <el-form-item :label="$t('global.customerList.remark')">
          <el-input
            v-model="rechargeForm.remark"
            type="textarea"
            :rows="2"
            maxlength="200"
            show-word-limit
            :placeholder="$t('global.customerList.remarkPlaceholder')"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="rechargeVisible = false">
          {{ $t('global.btn.cancel') }}
        </el-button>
        <el-button
          type="primary"
          :loading="rechargeSaving"
          @click="confirmRecharge"
        >
          {{ $t('global.btn.confirm') }}
        </el-button>
      </template>
    </el-dialog>

    <!-- 会员核验（扣减储值） -->
    <el-dialog
      v-model="verifyVisible"
      :title="$t('global.customerList.verify')"
      width="480px"
      :append-to-body="true"
      :close-on-click-modal="false"
    >
      <el-form label-width="90px">
        <el-form-item :label="$t('global.customerList.phone')">
          <span>{{ verifyRow?.phone || '—' }}</span>
        </el-form-item>
        <el-form-item :label="$t('global.customerList.memberBalance')">
          <span>¥{{ Number(verifyRow?.memberBalance || 0).toFixed(2) }}</span>
        </el-form-item>
        <el-form-item :label="$t('global.customerList.verifyAmount')" required>
          <el-input
            v-model="verifyForm.amount"
            :placeholder="$t('global.customerList.amountPlaceholder')"
            clearable
          >
            <template #append>{{ $t('global.customerList.yuan') }}</template>
          </el-input>
        </el-form-item>
        <el-form-item :label="$t('global.customerList.remark')">
          <el-input
            v-model="verifyForm.remark"
            type="textarea"
            :rows="2"
            maxlength="200"
            show-word-limit
            :placeholder="$t('global.customerList.remarkPlaceholder')"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="verifyVisible = false">
          {{ $t('global.btn.cancel') }}
        </el-button>
        <el-button
          type="primary"
          :loading="verifySaving"
          @click="confirmVerify"
        >
          {{ $t('global.btn.confirm') }}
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
      <p>
        成功 {{ importResult.successCount }} 条，失败 {{ importResult.failCount }} 条
      </p>
      <el-table :data="importResult.failures" max-height="420" border>
        <el-table-column prop="rowNum" label="行号" width="80" />
        <el-table-column prop="customerName" label="客户名称" min-width="140" />
        <el-table-column prop="phone" label="联系电话" min-width="130" />
        <el-table-column prop="message" label="失败原因" min-width="220" />
      </el-table>
      <template #footer>
        <el-button type="primary" @click="importResultVisible = false">知道了</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
@use "#/styles/style.scss" as *;

.duplicate-box {
  margin-top: 8px;
}

.duplicate-tip {
  margin: 0 0 8px;
  color: var(--el-color-warning);
}
</style>
