<script lang="ts" setup>
import { onMounted, reactive, ref } from 'vue';

import { Plus } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';

import {
  addMallSeckillApi,
  deleteMallSeckillApi,
  editMallSeckillApi,
  getMallSeckillListApi,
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

const tableConfig = reactive({
  list: [
    // { prop: 'storeName', label: $t('global.seckill.storeName') },
    {
      prop: 'productImg',
      label: $t('global.seckill.productImg'),
      type: 'image',
      width: '90px',
    },
    { prop: 'productName', label: $t('global.seckill.product') },
    { prop: 'price', label: $t('global.seckill.price'), width: '90px' },
    { prop: 'seckillPrice', label: $t('global.seckill.seckillPrice'), width: '100px' },
    { prop: 'seckillStock', label: $t('global.seckill.seckillStock'), width: '100px' },
    { prop: 'remainStock', label: $t('global.seckill.remainStock'), width: '100px' },
    { prop: 'soldNum', label: $t('global.seckill.soldNum'), width: '80px' },
    { prop: 'limitPerUser', label: $t('global.seckill.limitPerUser'), width: '100px' },
    {
      prop: 'startTime',
      label: $t('global.seckill.startTime'),
      width: '170px',
      filter: (value: any) => (value ? String(value).slice(0, 19) : $t('global.seckill.noLimit')),
    },
    {
      prop: 'endTime',
      label: $t('global.seckill.endTime'),
      width: '170px',
      filter: (value: any) => (value ? String(value).slice(0, 19) : $t('global.seckill.noLimit')),
    },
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
      label: $t('global.seckill.product'),
      value: '',
      placeholder: `${$t('global.pleaseEnter')}${$t('global.seckill.product')}`,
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
  seckillPrice: undefined as number | undefined,
  seckillStock: undefined as number | undefined,
  limitPerUser: 1,
  startTime: '' as string,
  endTime: '' as string,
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
  form.seckillPrice = undefined;
  form.seckillStock = undefined;
  form.limitPerUser = 1;
  form.startTime = '';
  form.endTime = '';
  form.price = undefined;
  form.productNum = undefined;
  form.soldNum = 0;
}

const handleAdd = async () => {
  editingId.value = '';
  dialogTitle.value = $t('global.seckill.addProduct');
  resetForm();
  await Promise.all([loadProducts(), loadZoneIds()]);
  dialogVisible.value = true;
};

const openEdit = async (row: any) => {
  editingId.value = String(row.id);
  dialogTitle.value = $t('global.btn.edit');
  form.storeId = row.storeId == null ? '' : String(row.storeId);
  form.productId = row.productId == null ? '' : String(row.productId);
  form.seckillPrice = Number(row.seckillPrice);
  form.seckillStock = Number(row.seckillStock);
  form.limitPerUser = Number(row.limitPerUser || 1);
  form.startTime = row.startTime ? String(row.startTime).slice(0, 19) : '';
  form.endTime = row.endTime ? String(row.endTime).slice(0, 19) : '';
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
    showErrorMessage($t('global.pleaseSelect') + $t('global.seckill.storeName'));
    return;
  }
  if (!form.productId || form.seckillPrice == null || form.seckillStock == null) {
    showErrorMessage($t('global.message.editTableItemIsNull'));
    return;
  }
  saving.value = true;
  try {
    const payload: Record<string, any> = {
      productId: form.productId,
      seckillPrice: form.seckillPrice,
      seckillStock: form.seckillStock,
      limitPerUser: form.limitPerUser || 1,
      startTime: form.startTime || null,
      endTime: form.endTime || null,
    };
    if (form.storeId) payload.storeId = String(form.storeId);
    if (editingId.value) payload.id = editingId.value;
    const api = editingId.value ? editMallSeckillApi : addMallSeckillApi;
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
  ElMessageBox.confirm($t('global.seckill.removeConfirm'), $t('global.tip'), {
    confirmButtonText: $t('global.btn.confirm'),
    cancelButtonText: $t('global.btn.cancel'),
    type: 'warning',
  }).then(async () => {
    const res = await deleteMallSeckillApi([row.id]);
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
  const res = await getMallSeckillListApi({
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
    const res = await getMallSeckillListApi(obj);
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
              {{ $t('global.seckill.addProduct') }}
            </el-button>
          </div>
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

    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="560px"
      append-to-body
      :close-on-click-modal="false"
    >
      <el-form label-width="110px">
        <el-form-item :label="$t('global.seckill.product')" required>
          <el-select
            v-model="form.productId"
            filterable
            :disabled="!!editingId"
            :placeholder="$t('global.seckill.product')"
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
        <el-form-item :label="$t('global.seckill.price')">
          <span>{{ form.price ?? '-' }} {{ $t('global.seckill.yuan') }}</span>
          <span v-if="form.productNum != null" class="stock-tip">
            {{ $t('global.seckill.productStock') }} {{ form.productNum }}
          </span>
        </el-form-item>
        <el-form-item :label="$t('global.seckill.seckillPrice')" required>
          <el-input-number
            v-model="form.seckillPrice"
            :min="0.01"
            :precision="2"
            controls-position="right"
          />
        </el-form-item>
        <el-form-item :label="$t('global.seckill.seckillStock')" required>
          <el-input-number
            v-model="form.seckillStock"
            :min="Math.max(1, form.soldNum || 1)"
            :precision="0"
            controls-position="right"
          />
        </el-form-item>
        <el-form-item :label="$t('global.seckill.startTime')">
          <el-date-picker
            v-model="form.startTime"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            format="YYYY-MM-DD HH:mm:ss"
            clearable
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item :label="$t('global.seckill.endTime')">
          <el-date-picker
            v-model="form.endTime"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            format="YYYY-MM-DD HH:mm:ss"
            clearable
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item :label="$t('global.seckill.limitPerUser')" required>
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
</style>
