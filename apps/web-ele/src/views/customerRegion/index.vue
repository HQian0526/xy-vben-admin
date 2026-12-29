<!-- 按门店维护顾客区域 -->
<script lang="ts" setup>
import { onMounted, reactive, ref } from 'vue';

import { Plus } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';

import {
  addCustomerRegionApi,
  deleteCustomerRegionApi,
  editCustomerRegionApi,
  getCustomerRegionListApi,
} from '#/api';
import Edit from '#/components/edit/index.vue';
import Filter from '#/components/filter/index.vue';
import Table from '#/components/table/index.vue';
import { $t } from '#/locales';
import { ensurePcStoreId, pcStoreId } from '#/store';

const isLoading = ref(false);
const total = ref(0);
const pageInfo = reactive({
  pageNum: 1,
  pageSize: 10,
});
const searchParams = ref<Record<string, any>>({});
const tableConfig = reactive({
  list: [
    {
      prop: 'regionName',
      label: $t('global.customerRegion.regionName'),
      type: 'input',
      minWidth: '180px',
    },
    {
      prop: 'orderNum',
      label: $t('global.customerRegion.orderNum'),
      type: 'number',
    },
    {
      prop: 'createdTime',
      label: $t('global.createdTime'),
      filter: (value: any) => {
        return value ? String(value).slice(0, 10) : '';
      },
    },
    {
      prop: 'operation',
      label: $t('global.operation'),
      fixed: 'right',
      width: '200px',
      operations: [
        {
          type: 'primary',
          label: $t('global.btn.save'),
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
      prop: 'regionName',
      label: $t('global.customerRegion.regionName'),
      value: '',
      placeholder: `${$t('global.pleaseEnter')}${$t('global.customerRegion.regionName')}`,
    },
  ] as Array<Record<string, any>>,
});
const itemVisible = ref(false);
const formTitle = ref('');
const formInfo = ref({});
const editConfig = reactive([
  {
    label: $t('global.customerRegion.regionName'),
    name: 'regionName',
    type: 'input',
    span: 24,
  },
  {
    label: $t('global.customerRegion.orderNum'),
    name: 'orderNum',
    type: 'number',
    span: 24,
  },
]);
const editRules = reactive({
  regionName: [
    {
      required: true,
      message: $t('global.customerRegion.regionName') + $t('global.required'),
      trigger: 'blur',
    },
  ],
});

const resolveStoreId = () => pcStoreId();

const search = (form: any) => {
  searchParams.value = { ...form };
  pageInfo.pageNum = 1;
  getRegionList();
};

const reset = () => {
  formConfig.list.forEach((item) => {
    item.value = null;
  });
  searchParams.value = {};
  pageInfo.pageNum = 1;
  getRegionList();
};

const handleClick = (row: any, label: string) => {
  switch (label) {
    case $t('global.btn.delete'): {
      handleDelete(row);
      break;
    }
    case $t('global.btn.save'): {
      if (!String(row.regionName || '').trim()) {
        ElMessage.warning(
          `${$t('global.pleaseEnter')}${$t('global.customerRegion.regionName')}`,
        );
        break;
      }
      row.regionName = String(row.regionName).trim();
      handleSave(row);
      break;
    }
    // No default
  }
};

const handleSave = async (row: any) => {
  try {
    const res = await editCustomerRegionApi({ ...row });
    if (res.code === 200) {
      ElMessage.success($t('global.message.success'));
      getRegionList();
    } else {
      ElMessage.error(res.msg || $t('global.message.error'));
    }
  } catch (error) {
    console.log(error);
  }
};

const handleCurrentChange = (currentPage: number) => {
  pageInfo.pageNum = currentPage;
  getRegionList();
};

const handleSizeChange = (pageSize: number) => {
  pageInfo.pageSize = pageSize;
  getRegionList();
};

const closeDialog = () => {
  itemVisible.value = false;
};

const confirmDialog = async (title: string, data: any) => {
  const payload = { ...data };
  const storeId = resolveStoreId();
  if (storeId) {
    payload.storeId = storeId;
  }
  try {
    const res =
      title === $t('global.btn.add')
        ? await addCustomerRegionApi(payload)
        : await editCustomerRegionApi(payload);
    if (res.code === 200) {
      ElMessage.success($t('global.message.success'));
      getRegionList();
      itemVisible.value = false;
    } else {
      ElMessage.error(res.msg || res.message || $t('global.message.error'));
    }
  } catch {}
};

const handleAdd = () => {
  if (!resolveStoreId()) {
    ElMessage.warning($t('global.customerRegion.selectStore'));
    return;
  }
  formTitle.value = $t('global.btn.add');
  formInfo.value = { orderNum: 1 };
  itemVisible.value = true;
};

const handleDelete = (row: any) => {
  ElMessageBox.confirm($t('global.message.confirmDelete'), $t('global.tip'), {
    confirmButtonText: $t('global.btn.confirm'),
    cancelButtonText: $t('global.btn.cancel'),
    type: 'warning',
  })
    .then(async () => {
      const res = await deleteCustomerRegionApi([row.id]);
      if (res.code === 200) {
        ElMessage.success($t('global.message.success'));
        getRegionList();
      } else {
        ElMessage.error(res.msg || $t('global.message.error'));
      }
    })
    .catch(() => {});
};

const getRegionList = async () => {
  const storeId = resolveStoreId();
  if (!storeId) {
    list.length = 0;
    total.value = 0;
    return;
  }
  try {
    isLoading.value = true;
    const res = await getCustomerRegionListApi({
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

onMounted(async () => {
  await ensurePcStoreId();
  getRegionList();
});
</script>

<template>
  <div v-loading="isLoading" class="pd5">
    <el-card>
      <Filter :form-config="formConfig" @search="search" @reset="reset">
        <template #extra>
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
      label-width="100px"
      :form-config="editConfig"
      :form-rules="editRules"
      :title="formTitle"
      :form-info="formInfo"
      :visible="itemVisible"
      @close="closeDialog"
      @confirm="confirmDialog"
    />
  </div>
</template>

<style lang="scss" scoped>
@use "#/styles/style.scss" as *;
</style>
