<!-- 按门店维护供应商，支持导入和下载模板 -->
<script lang="ts" setup>
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue';

import { Download, Plus, Upload } from '@element-plus/icons-vue';
import { ElLoading, ElMessage, ElMessageBox } from 'element-plus';

import {
  addSupplierApi,
  deleteSupplierApi,
  downloadSupplierImportTemplateApi,
  editSupplierApi,
  getSupplierListApi,
  importSuppliersApi,
} from '#/api';
import Edit from '#/components/edit/index.vue';
import Filter from '#/components/filter/index.vue';
import Table from '#/components/table/index.vue';
import { $t } from '#/locales';
import { ensurePcStoreId, pcStoreId } from '#/store';

const isLoading = ref(false);
const importing = ref(false);
const importInputRef = ref<HTMLInputElement>();
const importResultVisible = ref(false);
const importResult = reactive({
  successCount: 0,
  failCount: 0,
  failures: [] as Array<Record<string, any>>,
});
let importLoading: ReturnType<typeof ElLoading.service> | null = null;
const total = ref(0);
const pageInfo = reactive({
  pageNum: 1,
  pageSize: 10,
});
const searchParams = ref<Record<string, any>>({});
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

const closeImportLoading = () => {
  importLoading?.close();
  importLoading = null;
};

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

const saveBlob = async (blob: Blob, filename: string) => {
  if (blob.type && blob.type.includes('json')) {
    const text = await blob.text();
    try {
      const json = JSON.parse(text);
      ElMessage.error(json.msg || $t('global.message.error'));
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
    const blob = await downloadSupplierImportTemplateApi();
    await saveBlob(blob instanceof Blob ? blob : new Blob([blob]), '供应商导入模板.xlsx');
  } catch (error) {
    console.log(error);
  }
};

const openImport = () => {
  if (!pcStoreId()) {
    ElMessage.warning($t('global.supplier.selectStore'));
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
      $t('global.supplier.importConfirm', { name: file.name }),
      $t('global.supplier.importTitle'),
      { type: 'warning', confirmButtonText: '开始导入', cancelButtonText: '取消' },
    );
  } catch {
    return;
  }
  importing.value = true;
  importLoading = ElLoading.service({
    lock: true,
    fullscreen: true,
    text: $t('global.supplier.importing'),
    background: 'rgba(0, 0, 0, 0.45)',
  });
  try {
    const payload: { file: File; storeId?: string } = { file };
    const storeId = pcStoreId();
    if (storeId) payload.storeId = String(storeId);
    const res = await importSuppliersApi(payload);
    if (res.code === 200) {
      const data = res.data || {};
      importResult.successCount = Number(data.successCount || 0);
      importResult.failCount = Number(data.failCount || 0);
      importResult.failures = data.failures || [];
      getSupplierList();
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

onMounted(async () => {
  await ensurePcStoreId();
  getSupplierList();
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
            {{ $t('global.supplier.downloadTemplate') }}
          </el-button>
          <el-button type="primary" :icon="Upload" :loading="importing" @click="openImport">
            {{ $t('global.btn.import') }}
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
      <p>成功 {{ importResult.successCount }} 条，失败 {{ importResult.failCount }} 条</p>
      <el-table :data="importResult.failures" max-height="420" border>
        <el-table-column prop="rowNum" label="行号" width="80" />
        <el-table-column prop="supplierName" label="供应商名称" min-width="140" />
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
</style>
