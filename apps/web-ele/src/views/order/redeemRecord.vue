<script lang="ts" setup>
import { computed, onMounted, reactive, ref } from 'vue';

import { ElMessage } from 'element-plus';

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
const auditVisible = ref(false);
const auditSubmitting = ref(false);
const auditRow = ref<Record<string, any>>({});
const auditForm = reactive({
  quantity: 1,
  rejectReason: '',
});

const statusMap: Record<number, string> = {
  0: $t('global.redeemRecord.pending'),
  1: $t('global.redeemRecord.confirmed'),
  2: $t('global.redeemRecord.rejected'),
};

function ruleText(row: any) {
  const costName = row?.costName || '瓶盖';
  return `${row?.costQty ?? '-'}个${costName}兑${row?.rewardQty ?? 1}件`;
}

function calcCostTotal(row: any, quantity: number) {
  const qty = Math.max(1, Number(quantity) || 1);
  const costQty = Number(row?.costQty || 0);
  const rewardQty = Number(row?.rewardQty || 1) || 1;
  return Math.floor((costQty * qty) / rewardQty);
}

const auditCostTotalText = computed(() => {
  const costName = auditRow.value?.costName || '瓶盖';
  return `${calcCostTotal(auditRow.value, auditForm.quantity)}个${costName}`;
});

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
    {
      prop: 'quantity',
      label: $t('global.order.quantity'),
      width: '80px',
      cellMode: 'nowrap',
    },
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
      width: '100px',
      operations: [
        {
          type: 'primary',
          label: $t('global.redeemRecord.audit'),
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
  if (label === $t('global.redeemRecord.audit')) {
    openAudit(row);
  }
};

const openAudit = (row: any) => {
  auditRow.value = { ...row };
  auditForm.quantity = Math.max(1, Number(row?.quantity) || 1);
  auditForm.rejectReason = '';
  auditVisible.value = true;
};

const closeAudit = () => {
  auditVisible.value = false;
  auditSubmitting.value = false;
};

const handleConfirm = async () => {
  const quantity = Number(auditForm.quantity);
  if (!Number.isInteger(quantity) || quantity <= 0) {
    ElMessage.warning($t('global.redeemRecord.quantityInvalid'));
    return;
  }
  auditSubmitting.value = true;
  try {
    const res = await confirmMallRedeemApplyApi({
      id: auditRow.value.id,
      quantity,
    });
    if (res.code === 200) {
      ElMessage.success($t('global.redeemRecord.confirmSuccess'));
      closeAudit();
      getList();
    } else {
      ElMessage.error(res.msg || $t('global.message.error'));
    }
  } catch (error) {
    console.log(error);
  } finally {
    auditSubmitting.value = false;
  }
};

const handleReject = async () => {
  const reason = String(auditForm.rejectReason || '').trim();
  if (!reason) {
    ElMessage.warning($t('global.redeemRecord.rejectRequired'));
    return;
  }
  auditSubmitting.value = true;
  try {
    const res = await rejectMallRedeemApplyApi({
      id: auditRow.value.id,
      rejectReason: reason,
    });
    if (res.code === 200) {
      ElMessage.success($t('global.redeemRecord.rejectSuccess'));
      closeAudit();
      getList();
    } else {
      ElMessage.error(res.msg || $t('global.message.error'));
    }
  } catch (error) {
    console.log(error);
  } finally {
    auditSubmitting.value = false;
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
    <el-dialog
      v-model="auditVisible"
      :title="$t('global.redeemRecord.audit')"
      width="520px"
      :append-to-body="true"
      :close-on-click-modal="false"
      @close="closeAudit"
    >
      <el-form label-width="120px">
        <el-form-item :label="$t('global.redeem.product')">
          {{ auditRow.productName || '--' }}
        </el-form-item>
        <el-form-item :label="$t('global.redeem.ruleText')">
          {{ ruleText(auditRow) }}
        </el-form-item>
        <el-form-item :label="$t('global.redeemRecord.applyQuantity')">
          {{ auditRow.quantity ?? '--' }}
        </el-form-item>
        <el-form-item :label="$t('global.redeemRecord.finalQuantity')">
          <el-input-number
            v-model="auditForm.quantity"
            :min="1"
            :step="1"
            :precision="0"
            controls-position="right"
          />
        </el-form-item>
        <el-form-item :label="$t('global.redeemRecord.costTotal')">
          {{ auditCostTotalText }}
        </el-form-item>
        <el-form-item :label="$t('global.redeemRecord.rejectReason')">
          <el-input
            v-model="auditForm.rejectReason"
            type="textarea"
            :rows="3"
            maxlength="255"
            show-word-limit
            :placeholder="$t('global.redeemRecord.rejectPlaceholder')"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="closeAudit">
          {{ $t('global.btn.cancel') }}
        </el-button>
        <el-button
          type="warning"
          :loading="auditSubmitting"
          @click="handleReject"
        >
          {{ $t('global.redeemRecord.reject') }}
        </el-button>
        <el-button
          type="primary"
          :loading="auditSubmitting"
          @click="handleConfirm"
        >
          {{ $t('global.redeemRecord.confirmRedeem') }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.offline-tip {
  margin-top: 8px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
</style>
