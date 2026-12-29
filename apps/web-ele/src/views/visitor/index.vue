<!-- eslint-disable vue/no-unused-refs -->
<!-- eslint-disable unicorn/prefer-spread -->
<!-- eslint-disable no-console -->
<script lang="ts" setup>
import { onMounted, reactive, ref } from 'vue';

import { ElMessage } from 'element-plus';

import { getVisitorListApi } from '#/api';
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
      prop: 'visitorName',
      label: $t('global.visitor.visitorName'),
    },
    {
      prop: 'phone',
      label: $t('global.visitor.phone'),
    },
    {
      prop: 'remark',
      label: $t('global.visitor.remark'),
      filter: (value: any) => value || '—',
    },
    // {
    //   prop: 'storeName',
    //   label: $t('global.visitor.storeName'),
    //   filter: (value: any) => value || '—',
    // },
    {
      prop: 'createdTime',
      label: $t('global.createdTime'),
      width: '180px',
      filter: (value: any) => (value ? String(value).slice(0, 19) : ''),
    },
  ],
});
const list = reactive([]);

const formConfig = reactive({
  list: [
    {
      type: 'input',
      prop: 'visitorName',
      label: $t('global.visitor.visitorName'),
      value: '',
      placeholder: `${$t('global.pleaseEnter')}${$t('global.visitor.visitorName')}`,
    },
    {
      type: 'input',
      prop: 'phone',
      label: $t('global.visitor.phone'),
      value: '',
      placeholder: `${$t('global.pleaseEnter')}${$t('global.visitor.phone')}`,
    },
    {
      type: 'date',
      prop: 'createdTime',
      label: $t('global.createdTime'),
      value: '',
      valueFormat: 'YYYY-MM-DD',
      placeholder: `${$t('global.pleaseSelect')}${$t('global.createdTime')}`,
    },
  ] as Array<Record<string, any>>,
});

function buildQuery() {
  const obj: Record<string, any> = {
    ...searchParams.value,
    pageNum: pageInfo.pageNum,
    pageSize: pageInfo.pageSize,
  };
  const day = obj.createdTime;
  if (day) {
    obj.createdTimeStart = `${day} 00:00:00`;
    obj.createdTimeEnd = `${day} 23:59:59`;
    delete obj.createdTime;
  }
  const storeId = pcStoreId();
  if (storeId) {
    obj.storeId = storeId;
  } else {
    delete obj.storeId;
  }
  return obj;
}

const search = (form: any) => {
  searchParams.value = { ...form };
  pageInfo.pageNum = 1;
  getVisitorList();
};

const reset = () => {
  formConfig.list.forEach((item) => {
    item.value = null;
  });
  searchParams.value = {};
  pageInfo.pageNum = 1;
  getVisitorList();
};

const handleCurrentChange = (currentPage: number) => {
  pageInfo.pageNum = currentPage;
  getVisitorList();
};

const handleSizeChange = (pageSize: number) => {
  pageInfo.pageSize = pageSize;
  getVisitorList();
};

const getVisitorList = async () => {
  try {
    isLoading.value = true;
    const res = await getVisitorListApi(buildQuery());
    if (res.code === 200) {
      list.length = 0;
      list.push(...(res.data.list || []));
      total.value = res.data.total;
    } else {
      ElMessage({
        type: 'error',
        message: $t('global.message.searchError'),
      });
    }
  } catch (error) {
    console.log(error);
  } finally {
    isLoading.value = false;
  }
};

onMounted(async () => {
  await ensurePcStoreId();
  getVisitorList();
});
</script>

<template>
  <div v-loading="isLoading" class="pd5">
    <el-card>
      <Filter :form-config="formConfig" @search="search" @reset="reset" />
    </el-card>
    <el-card class="table-box mgt5">
      <Table
        :table-config="tableConfig"
        :list="list"
        :total="total"
        @handle-current-change="handleCurrentChange"
        @handle-size-change="handleSizeChange"
      />
    </el-card>
  </div>
</template>

<style lang="scss" scoped>
@use "#/styles/style.scss" as *;
</style>
