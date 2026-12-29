<script lang="ts" setup>
import { onMounted, reactive, ref } from 'vue';

import { ElMessage, ElMessageBox } from 'element-plus';

import {
  confirmMallRedeemApplyApi,
  getMallRedeemApplyListApi,
  rejectMallRedeemApplyApi,
} from '#/api';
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
const list = reactive<any[]>([]);

const statusMap: Record<number, string> = {
  0: $t('global.redeemRecord.pending'),
  1: $t('global.redeemRecord.confirmed'),
  2: $t('global.redeemRecord.rejected'),
};

function ruleText(row: any) {
  const costName = row?.costName || '瓶盖';
  return `${row?.costQty ?? '-'}个${costName}兑${row?.rewardQty ?? 1}件`;
}

const tableConfig = reactive({
  list: [
    { prop: 'applyNo', label: $t('global.redeemRecord.applyNo'), width: '200px' },
    { prop: 'contact', label: $t('global.order.contact'), width: '120px' },
    {
      prop: 'productImg',
      label: $t('global.redeem.productImg'),
      type: 'image',
      width: '90px',
    },
    { prop: 'productName', label: $t('global.redeem.product') },
    { prop: 'ruleText', label: $t('global.redeem.ruleText'), width: '160px' },
    { prop: 'quantity', label: $t('global.order.quantity'), width: '80px' },
    {
      prop: 'costTotalText',
      label: $t('global.redeemRecord.costTotal'),
      width: '110px',
    },
    {
      prop: 'status',
      label: $t('global.redeemRecord.status'),
      width: '100px',
      filter: (value: any) => statusMap[Number(value)] ?? value,
    },
    {
      prop: 'rejectReason',
      label: $t('global.redeemRecord.rejectReason'),
      minWidth: '160px',
      cellMode: 'wrap',
      filter: (value: any) => value || '--',
    },
    { prop: 'createdTime', label: $t('global.createdTime'), width: '170px' },
    {
      prop: 'orderNo',
      label: $t('global.order.orderNo'),
      width: '200px',
      filter: (value: any) => value || '--',
    },
    {
      prop: 'operation',
      label: $t('global.operation'),
      fixed: 'right',
      width: '220px',
      operations: [
        {
          type: 'success',
          label: $t('global.redeemRecord.confirm'),
          isShow: (item: any) => Number(item.status) === 0,
        },
        {
          type: 'warning',
          label: $t('global.redeemRecord.reject'),
          isShow: (item: any) => Number(item.status) === 0,
        },
      ],
    },
  ],
});

const formConfig = reactive({
  list: [
    {
      type: 'input',
      prop: 'contact',
      label: $t('global.order.contact'),
      value: '',
      placeholder: `${$t('global.pleaseEnter')}${$t('global.order.contact')}`,
    },
    {
      type: 'input',
      prop: 'productName',
      label: $t('global.redeem.product'),
      value: '',
      placeholder: `${$t('global.pleaseEnter')}${$t('global.redeem.product')}`,
    },
    {
      type: 'select',
      prop: 'status',
      label: $t('global.redeemRecord.status'),
      value: '',
      placeholder: `${$t('global.pleaseSelect')}${$t('global.redeemRecord.status')}`,
      options: [
        { label: $t('global.redeemRecord.pending'), value: '0' },
        { label: $t('global.redeemRecord.confirmed'), value: '1' },
        { label: $t('global.redeemRecord.rejected'), value: '2' },
      ],
    },
  ] as Array<Record<string, any>>,
});

const search = (data: any) => {
  searchParams.value = { ...data };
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
  pageInfo.pageNum = 1;
  getList();
};

const handleClick = (row: any, label: string) => {
  if (label === $t('global.redeemRecord.confirm')) {
    handleConfirm(row);
  }
  if (label === $t('global.redeemRecord.reject')) {
    handleReject(row);
  }
};

const handleConfirm = async (row: any) => {
  try {
    await ElMessageBox.confirm(
      $t('global.redeemRecord.confirmTip'),
      $t('global.tip'),
      { type: 'warning' },
    );
  } catch {
    return;
  }
  try {
    const res = await confirmMallRedeemApplyApi({ id: row.id });
    if (res.code === 200) {
      ElMessage.success($t('global.redeemRecord.confirmSuccess'));
      getList();
    } else {
      ElMessage.error(res.msg || $t('global.message.error'));
    }
  } catch (error) {
    console.log(error);
  }
};

const handleReject = async (row: any) => {
  let reason = '';
  try {
    const result = await ElMessageBox.prompt(
      $t('global.redeemRecord.rejectTip'),
      $t('global.redeemRecord.reject'),
      {
        confirmButtonText: $t('global.btn.confirm'),
        cancelButtonText: $t('global.btn.cancel'),
        inputPlaceholder: $t('global.redeemRecord.rejectPlaceholder'),
        inputPattern: /\S+/,
        inputErrorMessage: $t('global.redeemRecord.rejectRequired'),
        type: 'warning',
      },
    );
    reason = String(result.value || '').trim();
  } catch {
    return;
  }
  if (!reason) {
    ElMessage.warning($t('global.redeemRecord.rejectRequired'));
    return;
  }
  try {
    const res = await rejectMallRedeemApplyApi({
      id: row.id,
      rejectReason: reason,
    });
    if (res.code === 200) {
      ElMessage.success($t('global.redeemRecord.rejectSuccess'));
      getList();
    } else {
      ElMessage.error(res.msg || $t('global.message.error'));
    }
  } catch (error) {
    console.log(error);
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
  } else {
    delete obj.storeId;
  }
  if (obj.status === '' || obj.status == null) {
    delete obj.status;
  }
  try {
    isLoading.value = true;
    const res = await getMallRedeemApplyListApi(obj);
    if (res.code === 200) {
      list.length = 0;
      list.push(
        ...(res.data.list || []).map((row: any) => ({
          ...row,
          ruleText: ruleText(row),
          costTotalText: `${row?.costTotal ?? 0}个${row?.costName || '瓶盖'}`,
        })),
      );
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
  getList();
});
</script>

<template>
  <div v-loading="isLoading" class="pd5">
    <el-card>
      <Filter :form-config="formConfig" @search="search" @reset="reset" />
      <div class="offline-tip">{{ $t('global.redeemRecord.tip') }}</div>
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
</template>

<style scoped>
.offline-tip {
  margin-top: 8px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
</style>
