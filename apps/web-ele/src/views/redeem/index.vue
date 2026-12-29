<script lang="ts" setup>
import { onMounted, reactive, ref } from 'vue';

import { Plus } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';

import {
  addMallRedeemApi,
  deleteMallRedeemApi,
  editMallRedeemApi,
  getMallRedeemListApi,
  getProductListApi,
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
const productOptions = ref<any[]>([]);
const zoneProductIds = ref<Set<string>>(new Set());

function ruleText(row: any) {
  const costName = row?.costName || '瓶盖';
  const costQty = row?.costQty ?? '-';
  const rewardQty = row?.rewardQty ?? 1;
  return `${costQty}个${costName}兑${rewardQty}件`;
}

const tableConfig = reactive({
  list: [
    // { prop: 'storeName', label: $t('global.redeem.storeName') },
    {
      prop: 'productImg',
      label: $t('global.redeem.productImg'),
      type: 'image',
      width: '90px',
    },
    { prop: 'productName', label: $t('global.redeem.product') },
    { prop: 'price', label: $t('global.redeem.price'), width: '90px' },
    {
      prop: 'ruleType',
      label: $t('global.redeem.ruleType'),
      width: '120px',
      filter: () => $t('global.redeem.ruleQuantity'),
    },
    { prop: 'ruleText', label: $t('global.redeem.ruleText'), width: '160px' },
    { prop: 'soldNum', label: $t('global.redeem.soldNum'), width: '80px' },
    { prop: 'limitPerUser', label: $t('global.redeem.limitPerUser'), width: '100px' },
    {
      prop: 'operation',
      label: $t('global.operation'),
      fixed: 'right',
      width: '160px',
      operations: [
        { type: 'primary', label: $t('global.btn.edit'), isShow: () => true },
        { type: 'danger', label: $t('global.btn.delete'), isShow: () => true },
      ],
    },
  ],
});

const formConfig = reactive({
  list: [
    {
      type: 'input',
      prop: 'productName',
      label: $t('global.redeem.product'),
      value: '',
      placeholder: `${$t('global.pleaseEnter')}${$t('global.redeem.product')}`,
    },
  ] as Array<Record<string, any>>,
});

const dialogVisible = ref(false);
const dialogTitle = ref('');
const saving = ref(false);
const editingId = ref('');
const form = reactive({
  storeId: '' as string,
  productId: '' as string,
  ruleType: 'quantity',
  costName: '瓶盖',
  costQty: 10,
  rewardQty: 1,
  limitPerUser: 1,
  price: undefined as number | undefined,
  productNum: undefined as number | undefined,
  soldNum: 0,
});

function showErrorMessage(message: string) {
  ElMessage({
    type: 'error',
    message,
    duration: 5000,
    showClose: true,
    grouping: true,
  });
}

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
  switch (label) {
    case $t('global.btn.edit'): {
      openEdit(row);
      break;
    }
    case $t('global.btn.delete'): {
      handleDelete(row);
      break;
    }
  }
};

function resetForm() {
  form.storeId = pcStoreId();
  form.productId = '';
  form.ruleType = 'quantity';
  form.costName = '瓶盖';
  form.costQty = 10;
  form.rewardQty = 1;
  form.limitPerUser = 1;
  form.price = undefined;
  form.productNum = undefined;
  form.soldNum = 0;
}

const handleAdd = async () => {
  editingId.value = '';
  dialogTitle.value = $t('global.redeem.addProduct');
  resetForm();
  await Promise.all([loadProducts(), loadZoneIds()]);
  dialogVisible.value = true;
};

const openEdit = async (row: any) => {
  editingId.value = String(row.id);
  dialogTitle.value = $t('global.btn.edit');
  form.storeId = row.storeId == null ? '' : String(row.storeId);
  form.productId = row.productId == null ? '' : String(row.productId);
  form.ruleType = row.ruleType || 'quantity';
  form.costName = row.costName || '瓶盖';
  form.costQty = Number(row.costQty || 1);
  form.rewardQty = Number(row.rewardQty || 1);
  form.limitPerUser = Number(row.limitPerUser || 1);
  form.price = row.price == null ? undefined : Number(row.price);
  form.productNum = row.productNum == null ? undefined : Number(row.productNum);
  form.soldNum = Number(row.soldNum || 0);
  await loadProducts();
  dialogVisible.value = true;
};

function onPickProduct() {
  const hit = productOptions.value.find(
    (row) => String(row.productId) === String(form.productId),
  );
  form.price = hit?.price == null ? undefined : Number(hit.price);
  form.productNum = hit?.productNum == null ? undefined : Number(hit.productNum);
}

function selectableProducts() {
  if (editingId.value) {
    return productOptions.value.filter(
      (row) => String(row.productId) === String(form.productId),
    );
  }
  return productOptions.value.filter(
    (row) => !zoneProductIds.value.has(String(row.productId)),
  );
}

const confirmDialog = async () => {
  if (!editingId.value && !form.storeId) {
    form.storeId = pcStoreId();
  }
  if (!editingId.value && !form.storeId) {
    showErrorMessage($t('global.pleaseSelect') + $t('global.redeem.storeName'));
    return;
  }
  if (!form.productId || !form.costQty || !form.rewardQty) {
    showErrorMessage($t('global.message.editTableItemIsNull'));
    return;
  }
  saving.value = true;
  try {
    const payload: Record<string, any> = {
      productId: form.productId,
      ruleType: form.ruleType || 'quantity',
      costName: form.costName || '瓶盖',
      costQty: form.costQty,
      rewardQty: form.rewardQty,
      limitPerUser: form.limitPerUser || 1,
    };
    if (form.storeId) payload.storeId = String(form.storeId);
    if (editingId.value) payload.id = editingId.value;
    const api = editingId.value ? editMallRedeemApi : addMallRedeemApi;
    const res = await api(payload);
    if (res.code === 200) {
      ElMessage.success($t('global.message.success'));
      dialogVisible.value = false;
      getList();
    } else {
      showErrorMessage(res.msg || $t('global.message.error'));
    }
  } catch (error: any) {
    const msg = error?.response?.data?.msg || error?.msg;
    if (msg) showErrorMessage(msg);
  } finally {
    saving.value = false;
  }
};

const handleDelete = (row: any) => {
  ElMessageBox.confirm($t('global.redeem.removeConfirm'), $t('global.tip'), {
    confirmButtonText: $t('global.btn.confirm'),
    cancelButtonText: $t('global.btn.cancel'),
    type: 'warning',
  }).then(async () => {
    const res = await deleteMallRedeemApi([row.id]);
    if (res.code === 200) {
      ElMessage.success($t('global.message.success'));
      getList();
    } else {
      showErrorMessage(res.msg || $t('global.message.error'));
    }
  });
};

const loadProducts = async () => {
  const storeId = form.storeId || pcStoreId();
  const res = await getProductListApi({
    storeId,
    productStatus: 1,
    pageNum: 1,
    pageSize: 500,
  });
  productOptions.value = res?.data?.list || [];
};

const loadZoneIds = async () => {
  const storeId = form.storeId || pcStoreId();
  const res = await getMallRedeemListApi({
    storeId,
    pageNum: 1,
    pageSize: 500,
  });
  zoneProductIds.value = new Set(
    (res?.data?.list || []).map((item: any) => String(item.productId)),
  );
};

const getList = async () => {
  const obj: Record<string, any> = {
    ...searchParams.value,
    pageNum: pageInfo.pageNum,
    pageSize: pageInfo.pageSize,
  };
  const storeId = pcStoreId();
  if (storeId) obj.storeId = storeId;
  else delete obj.storeId;
  try {
    isLoading.value = true;
    const res = await getMallRedeemListApi(obj);
    if (res.code === 200) {
      list.length = 0;
      list.push(
        ...(res.data.list || []).map((row: any) => ({
          ...row,
          ruleText: ruleText(row),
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
      <Filter :form-config="formConfig" @search="search" @reset="reset">
        <template #extra>
          <div class="button-group">
            <el-button type="success" :icon="Plus" @click="handleAdd">
              {{ $t('global.redeem.addProduct') }}
            </el-button>
          </div>
        </template>
      </Filter>
      <div class="offline-tip">{{ $t('global.redeem.offlineTip') }}</div>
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
      v-model="dialogVisible"
      :title="dialogTitle"
      width="560px"
      append-to-body
      :close-on-click-modal="false"
    >
      <el-form label-width="110px">
        <el-form-item :label="$t('global.redeem.product')" required>
          <el-select
            v-model="form.productId"
            filterable
            :disabled="!!editingId"
            :placeholder="$t('global.redeem.product')"
            style="width: 100%"
            @change="onPickProduct"
          >
            <el-option
              v-for="product in selectableProducts()"
              :key="product.productId"
              :label="product.productName"
              :value="String(product.productId)"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('global.redeem.price')">
          <span>{{ form.price ?? '-' }} {{ $t('global.redeem.yuan') }}</span>
          <span v-if="form.productNum != null" class="stock-tip">
            {{ $t('global.redeem.productStock') }} {{ form.productNum }}
          </span>
        </el-form-item>
        <el-form-item :label="$t('global.redeem.ruleType')">
          <span>{{ $t('global.redeem.ruleQuantity') }}</span>
        </el-form-item>
        <el-form-item :label="$t('global.redeem.costName')" required>
          <el-input v-model="form.costName" maxlength="16" />
        </el-form-item>
        <el-form-item :label="$t('global.redeem.costQty')" required>
          <el-input-number
            v-model="form.costQty"
            :min="1"
            :precision="0"
            controls-position="right"
          />
        </el-form-item>
        <el-form-item :label="$t('global.redeem.rewardQty')" required>
          <el-input-number
            v-model="form.rewardQty"
            :min="1"
            :precision="0"
            controls-position="right"
          />
        </el-form-item>
        <el-form-item :label="$t('global.redeem.limitPerUser')" required>
          <el-input-number
            v-model="form.limitPerUser"
            :min="1"
            :precision="0"
            controls-position="right"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">{{ $t('global.btn.cancel') }}</el-button>
        <el-button type="primary" :loading="saving" @click="confirmDialog">
          {{ $t('global.btn.confirm') }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
@use "#/styles/style.scss" as *;

.button-group {
  display: inline-flex;
  margin-left: 10px;
}

.stock-tip {
  margin-left: 16px;
  color: #909399;
}

.offline-tip {
  margin-top: 8px;
  color: #909399;
  font-size: 13px;
}
</style>
