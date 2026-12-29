<!-- eslint-disable vue/no-unused-refs -->
<!-- eslint-disable unicorn/prefer-spread -->
<!-- eslint-disable no-console -->
<script lang="ts" setup>
import { computed, onActivated, onDeactivated, onMounted, onUnmounted, reactive, ref } from 'vue';

import { Plus } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';

import {
  getMallOrderDetailApi,
  getMallOrderListApi,
  refundMallOrderApi,
  getMallOrderPrintDataApi,
  reprintMallOrderApi,
} from '#/api';
import StaffCheckout from './staffCheckout.vue';
import CellClamp from '#/components/table/CellClamp.vue';
import Filter from '#/components/filter/index.vue';
import Table from '#/components/table/index.vue';
import { openOrderPrint } from './printOrder';
import {
  registerOrderPageRefresh,
  unregisterOrderPageRefresh,
} from '#/layouts/use-order-alert';
import { $t } from '#/locales';
import { ensurePcStoreId, pcStoreId } from '#/store';
import { resolveFileUrl } from '#/utils';

const isLoading = ref(false);
const staffCheckoutVisible = ref(false);
//* *************table相关变量**************
const total = ref(10);
const pageInfo = reactive({
  pageNum: 1,
  pageSize: 10,
});
const searchParams = ref<Record<string, any>>({}); // 缓存查询条件，供分页复用

const payStatusMap: Record<number, string> = {
  0: $t('global.order.pendingPay'),
  1: $t('global.order.paid'),
  2: $t('global.order.closed'),
  3: $t('global.order.refunding'),
  4: $t('global.order.partialRefund'),
  5: $t('global.order.fullRefund'),
};

function hasRedeemItem(row: any) {
  return (row?.items || []).some((item: any) => item?.redeemItemId);
}

function isPureRedeemOrder(row: any) {
  if (String(row?.discountDesc || '') === '兑奖兑换') {
    return true;
  }
  const items = row?.items || [];
  if (items.length) {
    return items.every((item: any) => item?.redeemItemId);
  }
  return String(row?.remark || '').startsWith('兑奖');
}

function payStatusText(row: any) {
  if (isPureRedeemOrder(row) && Number(row?.payStatus) === 1) {
    return $t('global.order.payRedeemed');
  }
  if (Number(row?.payStatus) === 0 && Number(row?.codFlag) === 1) {
    return hasRedeemItem(row) ? '货到付款待支付 · 含兑奖' : '货到付款待支付';
  }
  const text = payStatusMap[Number(row?.payStatus)] ?? row?.payStatus;
  if (hasRedeemItem(row) && !isPureRedeemOrder(row)) {
    return `${text} · ${$t('global.order.hasRedeem')}`;
  }
  return text;
}

function payStatusTagType(row: any) {
  if (isPureRedeemOrder(row) && Number(row?.payStatus) === 1) {
    return 'warning';
  }
  if (hasRedeemItem(row)) {
    return 'warning';
  }
  const status = Number(row?.payStatus);
  if (status === 1) {
    return 'success';
  }
  if (status === 0 || status === 3 || status === 4) {
    return 'warning';
  }
  if (status === 2 || status === 5) {
    return 'info';
  }
  return 'info';
}

// 表格配置
const tableConfig = reactive({
  list: [
    {
      prop: 'orderNo',
      label: $t('global.order.orderNo'),
      width: '200px',
    },
    // {
    //   prop: 'storeName',
    //   label: $t('global.order.storeName'),
    // },
    {
      prop: 'contact',
      label: $t('global.order.contact'),
      width: '128px',
      cellMode: 'nowrap',
    },
    {
      prop: 'customerName',
      label: $t('global.order.customerName'),
      minWidth: '100px',
      filter: (value: any) => {
        return value || '--';
      },
    },
    {
      prop: 'salesmanName',
      label: $t('global.order.salesmanName'),
      minWidth: '100px',
      filter: (value: any) => {
        return value || '--';
      },
    },
    {
      prop: 'orderSource',
      type: 'tag',
      label: $t('global.order.orderSource'),
      width: '120px',
      tagType: (row: any) => (Number(row.orderSource) === 2 ? 'warning' : 'success'),
      filter: (_value: any, row: any) =>
        Number(row?.orderSource) === 2
          ? $t('global.order.sourceStaff')
          : $t('global.order.sourceMiniapp'),
    },
    {
      prop: 'payAmount',
      label: $t('global.order.payAmount'),
      width: '100px',
    },
    {
      prop: 'discountAmount',
      label: $t('global.order.discountAmount'),
      width: '100px',
      filter: (value: any) => {
        return value == null || value === '' ? '0' : value;
      },
    },
    {
      prop: 'payStatus',
      type: 'tag',
      label: $t('global.order.payStatus'),
      width: '160px',
      tagType: (row: any) => payStatusTagType(row),
      filter: (_value: any, row: any) => payStatusText(row),
    },
    {
      prop: 'paidTime',
      label: $t('global.order.paidTime'),
      width: '176px',
      filter: (value: any) => {
        return value || '--';
      },
    },
    {
      prop: 'refundAmount',
      label: $t('global.order.refundAmount'),
      width: '110px',
      filter: (value: any) => {
        return value == null || value === '' ? '0' : value;
      },
    },
    {
      prop: 'address',
      label: $t('global.order.address'),
    },
    {
      prop: 'createdTime',
      label: $t('global.order.orderTime'),
      width: '176px',
    },
    {
      prop: 'operation',
      label: $t('global.operation'),
      fixed: 'right',
      width: '260px',
      operations: [
        {
          type: 'primary',
          label: $t('global.btn.detail'),
          isShow: () => true,
        },
        {
          type: 'success',
          label: $t('global.btn.printOrder'),
          isShow: (item: any) =>
            Number(item.payStatus) === 1 ||
            Number(item.payStatus) === 3 ||
            Number(item.payStatus) === 4 ||
            (Number(item.payStatus) === 0 && Number(item.codFlag) === 1),
        },
        {
          type: 'danger',
          label: $t('global.btn.refund'),
          // 已支付、部分退款可继续退
          isShow: (item: any) =>
            Number(item.payStatus) === 1 || Number(item.payStatus) === 4,
        },
      ],
    },
  ],
});
// 表格数据
const list = reactive([]);

//* *************filter相关变量**************
const formConfig = reactive({
  list: [
    {
      type: 'input',
      prop: 'orderNo',
      label: $t('global.order.orderNo'),
      value: '',
      placeholder: $t('global.pleaseEnter') + $t('global.order.orderNo'),
    },
    {
      type: 'select',
      prop: 'orderSource',
      label: $t('global.order.orderSource'),
      value: '',
      placeholder: `${$t('global.pleaseSelect')}${$t('global.order.orderSource')}`,
      options: [
        { label: $t('global.order.sourceMiniapp'), value: '1' },
        { label: $t('global.order.sourceStaff'), value: '2' },
      ],
    },
    {
      type: 'select',
      prop: 'payStatus',
      label: $t('global.order.payStatus'),
      value: '',
      placeholder: `${$t('global.pleaseSelect')}${$t('global.order.payStatus')}`,
      options: [
        { label: $t('global.order.pendingPay'), value: '0' },
        { label: $t('global.order.paid'), value: '1' },
        { label: $t('global.order.closed'), value: '2' },
        { label: $t('global.order.refunding'), value: '3' },
        { label: $t('global.order.partialRefund'), value: '4' },
        { label: $t('global.order.fullRefund'), value: '5' },
      ],
    },
    {
      type: 'date',
      prop: 'startDate',
      label: $t('global.order.orderDate'),
      value: '',
      valueFormat: 'YYYY-MM-DD',
      placeholder: $t('global.pleaseSelect') + $t('global.order.orderDate'),
    },
  ] as Array<Record<string, any>>,
});

//* *************订单详情**************
const productVisible = ref(false);
const productLoading = ref(false);
const productList = ref<any[]>([]);
const productOrderNo = ref('');
const productDiscountDesc = ref('');
const detailCodFlag = ref(0);
const detailPayQrUrl = ref('');

//* *************退款相关**************
const refundVisible = ref(false);
const refundSubmitting = ref(false);
const currentOrder = ref<Record<string, any>>({});
const refundForm = reactive({
  refundMode: 1,
  refundAmount: undefined as number | undefined,
  reason: '',
});
const refundItems = ref<any[]>([]);

const remainRefundAmount = computed(() => {
  const payFen = Number(currentOrder.value?.payAmountFen);
  const refundedFen = Number(currentOrder.value?.refundAmountFen) || 0;
  if (Number.isFinite(payFen) && payFen > 0) {
    return Number(((payFen - refundedFen) / 100).toFixed(2));
  }
  const pay = Number(currentOrder.value?.payAmount) || 0;
  const refunded = Number(currentOrder.value?.refundAmount) || 0;
  return Number(Math.max(0, pay - refunded).toFixed(2));
});

const selectedReturnItems = computed(() =>
  refundItems.value
    .filter((item) => item.checked && Number(item.returnQty) > 0)
    .map((item) => ({
      orderItemId: item.id,
      quantity: Number(item.returnQty),
    })),
);

function selectAllReturn() {
  refundItems.value.forEach((item) => {
    const remain = Number(item.remainReturnQty) || 0;
    item.checked = remain > 0;
    item.returnQty = remain;
  });
}

const search = (form: any) => {
  console.log('form', form);
  searchParams.value = { ...form };
  pageInfo.pageNum = 1;
  getOrderList();
};

const reset = (form: any) => {
  console.log('form', form);
  formConfig.list.forEach((item) => {
    item.value = null;
  });
  searchParams.value = {};
  pageInfo.pageNum = 1;
  getOrderList();
};

// 点击操作列按钮
const handleClick = (row: any, label: string) => {
  console.log('row', row);
  console.log('label', label);
  switch (label) {
    case $t('global.btn.detail'): {
      handleViewDetail(row);
      break;
    }
    case $t('global.btn.printOrder'): {
      handleReprint(row);
      break;
    }
    case $t('global.btn.refund'): {
      handleOpenRefund(row);
      break;
    }
    // No default
  }
};

// 表格分页
const handleCurrentChange = (currentPage: number) => {
  console.log('currentPage', currentPage);
  pageInfo.pageNum = currentPage;
  getOrderList();
};

// 表格分页大小
const handleSizeChange = (pageSize: number) => {
  console.log('pageSize', pageSize);
  pageInfo.pageSize = pageSize;
  getOrderList();
};

// 获取订单列表
const getOrderList = async () => {
  const obj: Record<string, any> = {
    ...searchParams.value,
    pageNum: pageInfo.pageNum,
    pageSize: pageInfo.pageSize,
  };
  if (obj.orderSource === '' || obj.orderSource == null) {
    delete obj.orderSource;
  }
  if (obj.payStatus === '' || obj.payStatus == null) {
    delete obj.payStatus;
  }
  const storeId = pcStoreId();
  if (storeId) {
    obj.storeId = storeId;
  } else {
    delete obj.storeId;
  }
  try {
    isLoading.value = true;
    const res = await getMallOrderListApi(obj);
    if (res.code === 200) {
      // 正确的方式：先清空数组再添加新数据
      list.length = 0; // 清空数组但保持响应性
      list.push(...(res.data.list || [])); // 添加新数据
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

// 打开订单详情。货到付款单会带上顾客扫码支付的小程序码
const handleViewDetail = async (row: any) => {
  productOrderNo.value = row.orderNo || '';
  productDiscountDesc.value = row.discountDesc || '';
  detailCodFlag.value = Number(row.codFlag) === 1 ? 1 : 0;
  detailPayQrUrl.value = String(row.payQrUrl || '').trim();
  productVisible.value = true;
  productList.value = Array.isArray(row.items) ? row.items : [];
  if (!row.orderNo) return;
  productLoading.value = true;
  try {
    const res = await getMallOrderDetailApi(row.orderNo);
    if (res.code === 200) {
      const order = res.data?.order || res.data || {};
      productList.value = order.items || res.data?.items || productList.value;
      if (order.discountDesc || res.data?.discountDesc) {
        productDiscountDesc.value = order.discountDesc || res.data.discountDesc;
      }
      detailCodFlag.value = Number(order.codFlag) === 1 ? 1 : 0;
      detailPayQrUrl.value = String(order.payQrUrl || '').trim();
    } else {
      ElMessage({
        type: 'error',
        message: res.msg || $t('global.message.error'),
      });
    }
  } catch (error) {
    console.log(error);
  } finally {
    productLoading.value = false;
  }
};

const closeProductDialog = () => {
  productVisible.value = false;
  productList.value = [];
  productOrderNo.value = '';
  productDiscountDesc.value = '';
  detailCodFlag.value = 0;
  detailPayQrUrl.value = '';
};

function canSystemRefund(row: any) {
  const source = Number(row?.orderSource) === 2 ? 2 : 1;
  const channel = Number(row?.payChannel);
  const miniappPaid = channel === 1 || channel === 2 || channel === 4;
  return source === 1 && miniappPaid;
}

// 打开退款弹窗
const handleOpenRefund = async (row: any) => {
  if (!canSystemRefund(row)) {
    ElMessage({
      type: 'warning',
      message: $t('global.order.refundNotMiniapp'),
    });
    return;
  }
  currentOrder.value = { ...row };
  refundForm.refundMode = 1;
  refundForm.reason = '';
  refundItems.value = [];
  refundVisible.value = true;
  refundForm.refundAmount = remainRefundAmount.value;
  if (!row?.orderNo) return;
  try {
    const res = await getMallOrderDetailApi(row.orderNo);
    if (res.code === 200) {
      const order = res.data?.order || res.data || {};
      currentOrder.value = { ...currentOrder.value, ...order };
      refundForm.refundAmount = remainRefundAmount.value;
      refundItems.value = (order.items || []).map((item: any) => ({
        ...item,
        checked: false,
        returnQty: Number(item.remainReturnQty) || 0,
      }));
    }
  } catch (error) {
    console.log(error);
  }
};

const handleReprint = async (row: any) => {
  const orderNo = row?.orderNo;
  if (!orderNo) {
    return;
  }
  try {
    const res = await getMallOrderPrintDataApi(orderNo);
    if (res.code !== 200) {
      ElMessage.error(res.msg || $t('global.message.error'));
      return;
    }
    if (res.data?.cloudPrinterBound) {
      const printed = await reprintMallOrderApi(orderNo);
      if (printed.code === 200) {
        ElMessage.success(printed.data || $t('global.message.success'));
      } else {
        ElMessage.error(printed.msg || $t('global.message.error'));
      }
      return;
    }
    const opened = openOrderPrint(res.data || {});
    if (!opened) {
      ElMessage.error($t('global.order.printBlocked'));
    }
  } catch (error) {
    console.log(error);
  }
};

const closeRefundDialog = () => {
  refundVisible.value = false;
  currentOrder.value = {};
  refundForm.refundMode = 1;
  refundForm.refundAmount = undefined;
  refundForm.reason = '';
  refundItems.value = [];
};

// 确认退款
const confirmRefund = async () => {
  if (refundSubmitting.value) return;
  const orderNo = currentOrder.value?.orderNo;
  if (!orderNo) return;

  const amount = Number(refundForm.refundAmount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > remainRefundAmount.value) {
    ElMessage({
      type: 'warning',
      message: $t('global.order.refundAmountInvalid'),
    });
    return;
  }
  if (refundForm.refundMode === 2 && selectedReturnItems.value.length === 0) {
    ElMessage({
      type: 'warning',
      message: $t('global.order.pleaseSelectReturnGoods'),
    });
    return;
  }

  refundSubmitting.value = true;
  try {
    const payload: Record<string, any> = {
      orderNo,
      fullRefund: amount >= remainRefundAmount.value,
      refundMode: refundForm.refundMode,
      refundAmount: amount,
      reason: refundForm.reason || undefined,
      restoreStock: refundForm.refundMode === 2,
    };
    if (refundForm.refundMode === 2) {
      payload.returnItems = selectedReturnItems.value;
    }
    const res = await refundMallOrderApi(payload);
    if (res.code === 200) {
      ElMessage({
        type: 'success',
        message: $t('global.message.success'),
      });
      closeRefundDialog();
      getOrderList();
    } else {
      ElMessage({
        type: 'error',
        message: res.msg || $t('global.message.error'),
      });
    }
  } catch (error) {
    console.log(error);
  } finally {
    refundSubmitting.value = false;
  }
};

const refreshOrderPageOnAlert = () => {
  pageInfo.pageNum = 1;
  getOrderList();
};

onMounted(async () => {
  await ensurePcStoreId();
  getOrderList();
  registerOrderPageRefresh(refreshOrderPageOnAlert);
});

onActivated(() => {
  registerOrderPageRefresh(refreshOrderPageOnAlert);
});
onDeactivated(() => {
  unregisterOrderPageRefresh(refreshOrderPageOnAlert);
});
onUnmounted(() => {
  unregisterOrderPageRefresh(refreshOrderPageOnAlert);
});
</script>

<template>
  <div v-loading="isLoading" class="order-page pd5">
    <StaffCheckout
      :visible="staffCheckoutVisible"
      @close="staffCheckoutVisible = false"
      @success="getOrderList"
    />
    <template v-if="!staffCheckoutVisible">
    <el-card class="filter-card">
      <!-- 头部搜索框 -->
      <Filter :form-config="formConfig" @search="search" @reset="reset">
        <template #extra>
          <el-button type="primary" :icon="Plus" @click="staffCheckoutVisible = true">
            {{ $t('global.order.staffCheckout') }}
          </el-button>
        </template>
      </Filter>
    </el-card>
    <el-card class="table-box mgt5">
      <!-- 表格 -->
      <Table
        :table-config="tableConfig"
        :list="list"
        :total="total"
        @handle-click="handleClick"
        @handle-current-change="handleCurrentChange"
        @handle-size-change="handleSizeChange"
      />
    </el-card>
    </template>

    <!-- 订单详情弹窗 -->
    <el-dialog
      v-model="productVisible"
      :title="$t('global.btn.detail')"
      width="720px"
      :append-to-body="true"
      :close-on-click-modal="false"
      @close="closeProductDialog"
    >
      <div v-if="productOrderNo" class="product-order-no">
        {{ $t('global.order.orderNo') }}：{{ productOrderNo }}
      </div>
      <div v-if="productDiscountDesc" class="product-order-no">
        {{ $t('global.order.discountDesc') }}：{{ productDiscountDesc }}
      </div>
      <div v-if="detailCodFlag === 1" class="cod-pay-qr">
        <div class="cod-pay-qr-title">{{ $t('global.order.codPayQr') }}</div>
        <el-image
          v-if="detailPayQrUrl"
          :src="resolveFileUrl(detailPayQrUrl)"
          :preview-src-list="[resolveFileUrl(detailPayQrUrl)]"
          fit="contain"
          class="cod-pay-qr-img"
        />
        <div v-else class="cod-pay-qr-empty">{{ $t('global.order.codPayQrMissing') }}</div>
      </div>
      <el-table
        v-loading="productLoading"
        :data="productList"
        border
        style="width: 100%"
      >
        <el-table-column
          :label="$t('global.order.productImg')"
          width="90"
          align="center"
        >
          <template #default="{ row }">
            <el-image
              v-if="row.productImg"
              :src="resolveFileUrl(String(row.productImg).split(',')[0].trim())"
              :preview-src-list="String(row.productImg).split(',').map((item) => resolveFileUrl(item.trim())).filter(Boolean)"
              fit="cover"
              style="width: 50px; height: 50px"
            />
            <span v-else>--</span>
          </template>
        </el-table-column>
        <el-table-column
          prop="productName"
          :label="$t('global.order.productName')"
          min-width="160"
        >
          <template #default="{ row }">
            <CellClamp :text="row.redeemItemId ? `【兑奖】${row.productName || ''}` : row.productName" />
          </template>
        </el-table-column>
        <el-table-column
          prop="price"
          :label="$t('global.order.price')"
          width="100"
        />
        <el-table-column
          prop="quantity"
          :label="$t('global.order.quantity')"
          width="80"
        />
        <el-table-column
          prop="amount"
          :label="$t('global.order.amount')"
          width="100"
        />
      </el-table>
    </el-dialog>

    <!-- 退款弹窗 -->
    <el-dialog
      v-model="refundVisible"
      :title="$t('global.btn.refund')"
      width="760px"
      :append-to-body="true"
      :close-on-click-modal="false"
      @close="closeRefundDialog"
    >
      <el-form label-width="100px">
        <el-form-item :label="$t('global.order.orderNo')">
          <span>{{ currentOrder.orderNo }}</span>
        </el-form-item>
        <el-form-item :label="$t('global.order.payAmount')">
          <span>{{ currentOrder.payAmount }}</span>
        </el-form-item>
        <el-form-item :label="$t('global.order.remainRefund')">
          <span class="remain-amount">{{ remainRefundAmount }}</span>
        </el-form-item>
        <el-form-item :label="$t('global.order.refundType')">
          <el-radio-group v-model="refundForm.refundMode">
            <el-radio :value="1">
              {{ $t('global.order.refundOnly') }}
            </el-radio>
            <el-radio :value="2">
              {{ $t('global.order.returnRefund') }}
            </el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="$t('global.order.refundMoney')">
          <el-input-number
            v-model="refundForm.refundAmount"
            :min="0.01"
            :max="remainRefundAmount"
            :precision="2"
            :step="0.01"
            controls-position="right"
            style="width: 200px"
          />
        </el-form-item>
        <el-form-item v-if="refundForm.refundMode === 2" :label="$t('global.order.returnGoods')">
          <div class="return-goods">
            <el-button link type="primary" @click="selectAllReturn">
              {{ $t('global.order.selectAllReturn') }}
            </el-button>
            <el-table :data="refundItems" size="small" border>
              <el-table-column width="48">
                <template #default="{ row }">
                  <el-checkbox v-model="row.checked" :disabled="Number(row.remainReturnQty) <= 0" />
                </template>
              </el-table-column>
              <el-table-column :label="$t('global.order.productName')">
                <template #default="{ row }">
                  {{ row.redeemItemId ? `【兑奖】${row.productName || ''}` : row.productName }}
                </template>
              </el-table-column>
              <el-table-column prop="spec" :label="$t('global.salesReport.spec')" width="90" />
              <el-table-column prop="quantity" :label="$t('global.order.quantity')" width="70" />
              <el-table-column prop="remainReturnQty" :label="$t('global.order.remainReturnQty')" width="90" />
              <el-table-column :label="$t('global.order.returnQty')" width="140">
                <template #default="{ row }">
                  <el-input-number
                    v-model="row.returnQty"
                    :min="1"
                    :max="Number(row.remainReturnQty) || 1"
                    :disabled="!row.checked || Number(row.remainReturnQty) <= 0"
                    controls-position="right"
                    style="width: 110px"
                  />
                </template>
              </el-table-column>
            </el-table>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.order.refundReason')">
          <el-input
            v-model="refundForm.reason"
            type="textarea"
            :rows="2"
            :placeholder="$t('global.pleaseEnter') + $t('global.order.refundReason')"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="closeRefundDialog">
          {{ $t('global.btn.cancel') }}
        </el-button>
        <el-button
          type="danger"
          :loading="refundSubmitting"
          @click="confirmRefund"
        >
          {{ $t('global.order.confirmRefund') }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
@use "#/styles/style.scss" as *;

.order-page {
  min-height: 0;
}

.return-goods {
  width: 100%;
}

.filter-card {
  flex-shrink: 0;
}

.table-box {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;

  :deep(.el-card__body) {
    display: flex;
    flex: 1;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    overflow: hidden;
    box-sizing: border-box;
  }
}

.product-order-no {
  margin-bottom: 12px;
  color: var(--el-text-color-regular);
}

.cod-pay-qr {
  margin-bottom: 16px;
}

.cod-pay-qr-title {
  margin-bottom: 8px;
  color: var(--el-text-color-regular);
}

.cod-pay-qr-img {
  width: 160px;
  height: 160px;
}

.cod-pay-qr-empty {
  color: var(--el-text-color-secondary);
}

.remain-amount {
  color: var(--el-color-danger);
  font-weight: 600;
}
</style>
