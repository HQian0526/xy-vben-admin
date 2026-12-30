<script lang="ts" setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';

import { Plus } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';

import {
  getCatagoryListApi,
  getSupplierInboundDetailApi,
  getWarehouseGoodsApi,
  saveSupplierInboundApi,
  updateSupplierInboundApi,
} from '#/api';
import { $t } from '#/locales';
import { pcStoreId } from '#/store';

import { openInboundPrint } from './printInbound';

const props = defineProps<{
  supplier: Record<string, any>;
  inboundId?: string;
}>();

const emit = defineEmits<{
  close: [];
  saved: [];
}>();

const saving = ref(false);
const saved = ref<Record<string, any> | null>(null);
const editingId = ref('');
const editingNo = ref('');
const lines = reactive<any[]>([]);
const pickerVisible = ref(false);
const pickerLoading = ref(false);
const pickerKeyword = ref('');
const pickerList = ref<any[]>([]);
const pickerTotal = ref(0);
const pickerPage = reactive({ pageNum: 1, pageSize: 10 });
const manualVisible = ref(false);
const categoryOptions = ref<any[]>([]);
const manualForm = reactive({
  catagoryId: '',
  goodsName: '',
  barcode: '',
  spec: '',
  pieceCount: 1,
  quantity: 1,
  quantityUnit: '件',
  unitPrice: 0,
  remark: '',
});

const amountOf = (row: any) => {
  const qty = Number(row.quantity || 0);
  const price = Number(row.unitPrice || 0);
  if (!Number.isFinite(qty) || !Number.isFinite(price)) {
    return 0;
  }
  return Math.round(qty * price * 100) / 100;
};

const pieceTotal = computed(() =>
  lines.reduce((sum, row) => sum + Number(row.pieceCount || 0), 0),
);
const qtyTotal = computed(() =>
  lines.reduce((sum, row) => sum + Number(row.quantity || 0), 0),
);
const amountTotal = computed(() =>
  lines.reduce((sum, row) => sum + amountOf(row), 0),
);

const loadCategories = async () => {
  const storeId = pcStoreId();
  if (!storeId) {
    categoryOptions.value = [];
    return;
  }
  const res = await getCatagoryListApi({ storeId });
  const raw = res?.data;
  categoryOptions.value = Array.isArray(raw) ? raw : raw?.list || [];
};

const loadPicker = async () => {
  const storeId = pcStoreId();
  if (!storeId) {
    return;
  }
  pickerLoading.value = true;
  try {
    const res = await getWarehouseGoodsApi({
      storeId,
      goodsName: pickerKeyword.value.trim() || undefined,
      pageNum: pickerPage.pageNum,
      pageSize: pickerPage.pageSize,
    });
    if (res.code === 200) {
      pickerList.value = res.data?.list || [];
      pickerTotal.value = res.data?.total || 0;
    }
  } finally {
    pickerLoading.value = false;
  }
};

const openPicker = () => {
  pickerKeyword.value = '';
  pickerPage.pageNum = 1;
  pickerVisible.value = true;
  loadPicker();
};

const addGoods = (row: any) => {
  if (lines.some((item) => String(item.warehouseGoodsId) === String(row.id))) {
    ElMessage.warning($t('global.supplier.alreadyAdded'));
    return;
  }
  lines.push({
    warehouseGoodsId: String(row.id),
    barcode: row.barcode || '',
    goodsName: row.goodsName || '',
    spec: row.spec || '',
    pieceCount: 1,
    quantity: 1,
    quantityUnit: row.packUnit || '件',
    unitPrice: Number(row.packPurchasePrice || row.latestPurchasePrice || 0),
    remark: '',
  });
};

const openManual = async () => {
  manualForm.catagoryId = '';
  manualForm.goodsName = '';
  manualForm.barcode = '';
  manualForm.spec = '';
  manualForm.pieceCount = 1;
  manualForm.quantity = 1;
  manualForm.quantityUnit = '件';
  manualForm.unitPrice = 0;
  manualForm.remark = '';
  await loadCategories();
  manualVisible.value = true;
};

const confirmManual = () => {
  if (!manualForm.goodsName.trim()) {
    ElMessage.warning($t('global.supplier.needGoodsName'));
    return;
  }
  if (!manualForm.catagoryId) {
    ElMessage.warning($t('global.supplier.needCategory'));
    return;
  }
  if (!(Number(manualForm.quantity) > 0)) {
    ElMessage.warning($t('global.supplier.needQuantity'));
    return;
  }
  lines.push({
    warehouseGoodsId: '',
    catagoryId: manualForm.catagoryId,
    barcode: manualForm.barcode.trim(),
    goodsName: manualForm.goodsName.trim(),
    spec: manualForm.spec.trim(),
    pieceCount: Number(manualForm.pieceCount || 0),
    quantity: Number(manualForm.quantity),
    quantityUnit: manualForm.quantityUnit.trim() || '件',
    unitPrice: Number(manualForm.unitPrice || 0),
    remark: manualForm.remark.trim(),
  });
  manualVisible.value = false;
};

const removeLine = (index: number) => {
  lines.splice(index, 1);
};

const payloadItems = () =>
  lines.map((row) => ({
    warehouseGoodsId: row.warehouseGoodsId || undefined,
    catagoryId: row.catagoryId || undefined,
    barcode: row.barcode,
    goodsName: row.goodsName,
    spec: row.spec,
    pieceCount: Number(row.pieceCount || 0),
    quantity: Number(row.quantity || 0),
    quantityUnit: row.quantityUnit || '件',
    unitPrice: Number(row.unitPrice || 0),
    remark: row.remark,
  }));

const saveInbound = async () => {
  if (saved.value) {
    return;
  }
  if (!lines.length) {
    ElMessage.warning($t('global.supplier.needItems'));
    return;
  }
  saving.value = true;
  try {
    const payload = {
      id: editingId.value || undefined,
      supplierId: props.supplier.id,
      items: payloadItems(),
    };
    const res = editingId.value
      ? await updateSupplierInboundApi(payload)
      : await saveSupplierInboundApi(payload);
    if (res.code !== 200) {
      ElMessage.error(res.msg || $t('global.message.error'));
      return;
    }
    saved.value = res.data || {};
    editingId.value = String(saved.value.id || editingId.value || '');
    editingNo.value = String(saved.value.inboundNo || editingNo.value || '');
    emit('saved');
    ElMessage.success($t('global.supplier.inboundSaved'));
  } finally {
    saving.value = false;
  }
};

const printInbound = () => {
  if (!saved.value) {
    ElMessage.warning($t('global.supplier.saveBeforePrint'));
    return;
  }
  if (!openInboundPrint(saved.value)) {
    ElMessage.warning($t('global.order.printBlocked'));
  }
};

const loadInbound = async () => {
  if (!props.inboundId) {
    return;
  }
  const res = await getSupplierInboundDetailApi({ id: props.inboundId });
  if (res.code !== 200) {
    ElMessage.error(res.msg || $t('global.message.error'));
    return;
  }
  const detail = res.data || {};
  editingId.value = String(detail.id || props.inboundId);
  editingNo.value = String(detail.inboundNo || '');
  lines.splice(0, lines.length);
  (detail.items || []).forEach((item: any) => {
    lines.push({
      warehouseGoodsId: item.warehouseGoodsId ? String(item.warehouseGoodsId) : '',
      barcode: item.barcode || '',
      goodsName: item.goodsName || '',
      spec: item.spec || '',
      pieceCount: Number(item.pieceCount || 0),
      quantity: Number(item.quantity || 0),
      quantityUnit: item.quantityUnit || '件',
      unitPrice: Number(item.unitPrice || 0),
      remark: item.remark || '',
    });
  });
  saved.value = null;
};

watch(
  () => props.supplier?.id,
  () => {
    lines.splice(0, lines.length);
    saved.value = null;
    editingId.value = '';
    editingNo.value = '';
  },
);

onMounted(() => {
  loadCategories();
  loadInbound();
});
</script>

<template>
  <div class="arrival-page pd5">
    <el-card class="arrival-card">
      <div class="arrival-head">
        <div>
          <div class="arrival-title">{{ $t('global.supplier.arrival') }}</div>
          <div class="arrival-sub">
            {{ $t('global.supplier.supplierName') }}：{{ supplier.supplierName }}
           　{{ $t('global.supplier.phone') }}：{{ supplier.phone || '-' }}
            <template v-if="editingId">
              　{{ $t('global.supplier.inboundNo') }}：{{ editingNo }}
            </template>
          </div>
        </div>
        <div class="arrival-actions">
          <el-button type="info" @click="emit('close')">{{ $t('global.btn.back') }}</el-button>
          <el-button type="primary" :icon="Plus" :disabled="!!saved" @click="openPicker">
            {{ $t('global.supplier.pickGoods') }}
          </el-button>
          <el-button type="success" :icon="Plus" :disabled="!!saved" @click="openManual">
            {{ $t('global.supplier.manualInbound') }}
          </el-button>
        </div>
      </div>
      <el-table :data="lines" border class="arrival-table">
        <el-table-column type="index" :label="$t('global.supplier.seq')" width="56" />
        <el-table-column prop="barcode" :label="$t('global.supplier.barcode')" width="140" />
        <el-table-column prop="goodsName" :label="$t('global.supplier.goodsName')" min-width="160" />
        <el-table-column prop="spec" :label="$t('global.supplier.spec')" width="80" />
        <el-table-column :label="$t('global.supplier.pieceCount')" width="160">
          <template #default="{ row }">
            <el-input-number v-model="row.pieceCount" :min="0" :disabled="!!saved" controls-position="right" />
          </template>
        </el-table-column>
        <el-table-column :label="$t('global.supplier.quantity')" width="170">
          <template #default="{ row }">
            <el-input-number v-model="row.quantity" :min="0.01" :precision="2" :disabled="!!saved" controls-position="right" />
          </template>
        </el-table-column>
        <el-table-column :label="$t('global.supplier.unitPrice')" width="170">
          <template #default="{ row }">
            <el-input-number v-model="row.unitPrice" :min="0" :precision="2" :disabled="!!saved" controls-position="right" />
          </template>
        </el-table-column>
        <el-table-column :label="$t('global.supplier.amount')" width="100">
          <template #default="{ row }">{{ amountOf(row).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column :label="$t('global.supplier.remark')" min-width="120">
          <template #default="{ row }">
            <el-input v-model="row.remark" :disabled="!!saved" />
          </template>
        </el-table-column>
        <el-table-column :label="$t('global.operation')" width="80" fixed="right">
          <template #default="{ $index }">
            <el-button link type="danger" :disabled="!!saved" @click="removeLine($index)">
              {{ $t('global.btn.delete') }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="arrival-foot">
        <span>{{ $t('global.supplier.pieceTotal') }}：{{ pieceTotal }}</span>
        <span>{{ $t('global.supplier.qtyTotal') }}：{{ qtyTotal }}</span>
        <span>{{ $t('global.supplier.amountTotal') }}：{{ amountTotal.toFixed(2) }}</span>
        <div class="arrival-foot-actions">
          <el-button type="success" :loading="saving" :disabled="!!saved" @click="saveInbound">
            {{ $t('global.btn.save') }}
          </el-button>
          <el-button type="primary" @click="printInbound">
            {{ $t('global.supplier.printInbound') }}
          </el-button>
        </div>
      </div>
    </el-card>

    <el-dialog v-model="pickerVisible" :title="$t('global.supplier.pickGoods')" width="860px">
      <div class="picker-bar">
        <el-input
          v-model="pickerKeyword"
          :placeholder="$t('global.supplier.goodsName')"
          clearable
          @keyup.enter="pickerPage.pageNum = 1; loadPicker()"
        />
        <el-button type="primary" @click="pickerPage.pageNum = 1; loadPicker()">
          {{ $t('global.btn.search') }}
        </el-button>
      </div>
      <el-table v-loading="pickerLoading" :data="pickerList" border max-height="420">
        <el-table-column prop="goodsName" :label="$t('global.supplier.goodsName')" min-width="160" />
        <el-table-column prop="barcode" :label="$t('global.supplier.barcode')" width="140" />
        <el-table-column prop="spec" :label="$t('global.supplier.spec')" width="80" />
        <el-table-column prop="supplierName" :label="$t('global.supplier.supplierName')" width="120" />
        <el-table-column :label="$t('global.operation')" width="90">
          <template #default="{ row }">
            <el-button link type="primary" @click="addGoods(row)">{{ $t('global.btn.add') }}</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="picker-page">
        <el-pagination
          v-model:current-page="pickerPage.pageNum"
          :page-size="pickerPage.pageSize"
          :total="pickerTotal"
          layout="total, prev, pager, next"
          @current-change="loadPicker"
        />
      </div>
    </el-dialog>

    <el-dialog v-model="manualVisible" :title="$t('global.supplier.manualInbound')" width="520px">
      <el-form label-width="96px">
        <el-form-item :label="$t('global.supplier.category')">
          <el-select v-model="manualForm.catagoryId" filterable style="width: 100%">
            <el-option
              v-for="item in categoryOptions"
              :key="String(item.catagoryId || item.id)"
              :label="item.catagoryName || item.name"
              :value="String(item.catagoryId || item.id)"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('global.supplier.goodsName')">
          <el-input v-model="manualForm.goodsName" />
        </el-form-item>
        <el-form-item :label="$t('global.supplier.barcode')">
          <el-input v-model="manualForm.barcode" />
        </el-form-item>
        <el-form-item :label="$t('global.supplier.spec')">
          <el-input v-model="manualForm.spec" placeholder="1*24" />
        </el-form-item>
        <el-form-item :label="$t('global.supplier.pieceCount')">
          <el-input-number v-model="manualForm.pieceCount" :min="0" />
        </el-form-item>
        <el-form-item :label="$t('global.supplier.quantity')">
          <el-input-number v-model="manualForm.quantity" :min="0.01" :precision="2" />
        </el-form-item>
        <el-form-item :label="$t('global.supplier.unitPrice')">
          <el-input-number v-model="manualForm.unitPrice" :min="0" :precision="2" />
        </el-form-item>
        <el-form-item :label="$t('global.supplier.remark')">
          <el-input v-model="manualForm.remark" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="manualVisible = false">{{ $t('global.btn.cancel') }}</el-button>
        <el-button type="primary" @click="confirmManual">{{ $t('global.btn.confirm') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.arrival-page {
  display: flex;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  padding: 12px;
}
.arrival-card {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}
.arrival-card :deep(.el-card__body) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
}
.arrival-head,
.arrival-foot,
.picker-bar {
  display: flex;
  align-items: center;
  gap: 12px;
}
.arrival-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-right: 8px;
}
.arrival-actions :deep(.el-button + .el-button) {
  margin-left: 0;
}
.arrival-head,
.arrival-foot {
  justify-content: space-between;
  margin-bottom: 12px;
}
.arrival-foot {
  margin-top: 12px;
  margin-bottom: 0;
  padding-right: 8px;
}
.arrival-foot-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}
.arrival-foot-actions :deep(.el-button + .el-button) {
  margin-left: 0;
}
.arrival-title {
  font-size: 16px;
  font-weight: 600;
}
.arrival-sub {
  margin-top: 4px;
  color: #666;
}
.arrival-table :deep(.el-input-number) {
  width: 100%;
}
.picker-bar {
  margin-bottom: 12px;
}
.picker-page {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
