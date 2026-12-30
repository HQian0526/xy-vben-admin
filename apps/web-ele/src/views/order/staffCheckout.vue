<script lang="ts" setup>
import { computed, reactive, ref, watch } from 'vue';

import { ElMessage, ElMessageBox } from 'element-plus';

import {
  getMallCheckoutRedeemListApi,
  getProductListApi,
  matchStaffCustomerApi,
  previewStaffCheckoutApi,
  staffCheckoutApi,
  suggestStaffCustomerApi,
} from '#/api';
import { $t } from '#/locales';
import { pcStoreId } from '#/store';

const props = defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  close: [];
  success: [];
}>();

const submitting = ref(false);
const previewing = ref(false);
const matching = ref(false);
const productVisible = ref(false);
const productLoading = ref(false);
const productKeyword = ref('');
const productTotal = ref(0);
const productPage = reactive({ pageNum: 1, pageSize: 10 });
const productRows = ref<any[]>([]);
const redeemVisible = ref(false);
const redeemLoading = ref(false);
const redeemKeyword = ref('');
const redeemTotal = ref(0);
const redeemPage = reactive({ pageNum: 1, pageSize: 10 });
const redeemRows = ref<any[]>([]);
const matchedCustomer = ref<Record<string, any> | null>(null);
let suggestTimer: ReturnType<typeof setTimeout> | null = null;
const matchedRows = ref<any[]>([]);
const matchVisible = ref(false);
const declinedPhone = ref('');
const lastCheckedPhone = ref('');
const selectedItems = ref<Array<Record<string, any>>>([]);
const preview = ref<Record<string, any> | null>(null);

const form = reactive({
  customerName: '',
  contactName: '',
  contact: '',
  address: '',
  remark: '',
  discountAmount: 0,
  paidReceived: false,
});

const payAmountText = computed(() => {
  if (preview.value?.payAmount != null) {
    return Number(preview.value.payAmount).toFixed(2);
  }
  return '--';
});

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      resetForm();
    }
  },
);

function resetForm() {
  matchedCustomer.value = null;
  matchedRows.value = [];
  matchVisible.value = false;
  declinedPhone.value = '';
  lastCheckedPhone.value = '';
  selectedItems.value = [];
  preview.value = null;
  productVisible.value = false;
  redeemVisible.value = false;
  form.customerName = '';
  form.contactName = '';
  form.contact = '';
  form.address = '';
  form.remark = '';
  form.discountAmount = 0;
  form.paidReceived = false;
}

function customerName(row: Record<string, any> | null) {
  if (!row) return '';
  return row.customerName || row.realName || row.contactName || row.phone || '--';
}

function normalizePhone(value: string) {
  return String(value || '').replace(/\D/g, '') || String(value || '').trim();
}

function clearMatchedIfPhoneChanged() {
  const phone = normalizePhone(form.contact);
  if (matchedCustomer.value && normalizePhone(matchedCustomer.value.phone || '') !== phone) {
    matchedCustomer.value = null;
  }
  if (declinedPhone.value && declinedPhone.value !== phone) {
    declinedPhone.value = '';
  }
  if (lastCheckedPhone.value && lastCheckedPhone.value !== phone) {
    lastCheckedPhone.value = '';
  }
}

function buildPayload() {
  if (!String(form.customerName || '').trim() && !String(form.contactName || '').trim()) {
    throw new Error($t('global.order.pleaseEnterCustomerName'));
  }
  if (!String(form.contact || '').trim()) {
    throw new Error($t('global.order.pleaseEnterContact'));
  }
  if (!selectedItems.value.length) {
    throw new Error($t('global.order.pleaseSelectProduct'));
  }
  const badPrice = selectedItems.value.some(
    (item) => !Number.isFinite(Number(item.price)) || Number(item.price) < 0,
  );
  if (badPrice) {
    throw new Error($t('global.order.priceInvalid'));
  }
  const customer = matchedCustomer.value;
  const importedOnly = Number(customer?.importedOnly) === 1;
  return {
    storeId: pcStoreId() || undefined,
    customerUserId: customer && !importedOnly ? String(customer.id) : undefined,
    customerProfileId: customer
      ? customer.profileId
        ? String(customer.profileId)
        : importedOnly
          ? String(customer.id)
          : undefined
      : undefined,
    customerName: String(form.customerName || form.contactName || '').trim(),
    contactName: String(form.contactName || '').trim() || undefined,
    contact: form.contact,
    address: form.address,
    remark: form.remark,
    discountAmount: Number(form.discountAmount) || 0,
    paidReceived: form.paidReceived,
    items: selectedItems.value.map((item) => ({
      productId: String(item.productId),
      quantity: Number(item.quantity) || 1,
      redeemItemId: item.redeemItemId ? String(item.redeemItemId) : undefined,
      price: Number(item.price),
    })),
  };
}

async function refreshPreview() {
  if (!String(form.contact || '').trim() || !selectedItems.value.length) {
    preview.value = null;
    return;
  }
  if (!String(form.customerName || '').trim() && !String(form.contactName || '').trim()) {
    preview.value = null;
    return;
  }
  previewing.value = true;
  try {
    const res = await previewStaffCheckoutApi(buildPayload());
    if (res.code === 200) {
      preview.value = res.data || null;
    } else {
      preview.value = null;
      ElMessage.error(res.message || $t('global.message.error'));
    }
  } catch (error: any) {
    preview.value = null;
    ElMessage.error(error?.message || $t('global.message.error'));
  } finally {
    previewing.value = false;
  }
}

async function loadProducts() {
  productLoading.value = true;
  try {
    const res = await getProductListApi({
      productName: productKeyword.value || undefined,
      productStatus: 1,
      storeId: pcStoreId() || undefined,
      pageNum: productPage.pageNum,
      pageSize: productPage.pageSize,
    });
    if (res.code === 200) {
      productRows.value = (res.data?.list || []).map((row: Record<string, any>) => ({
        ...row,
        pickPrice: Number(row.price || 0),
        pickQty: 1,
      }));
      productTotal.value = res.data?.total || 0;
    }
  } finally {
    productLoading.value = false;
  }
}

function openProductPicker() {
  productKeyword.value = '';
  productPage.pageNum = 1;
  productVisible.value = true;
  loadProducts();
}

function applyMatchedCustomer(row: Record<string, any>) {
  matchedCustomer.value = row;
  declinedPhone.value = '';
  form.customerName = customerName(row) === '--' ? '' : customerName(row);
  form.contactName = row.contactName || '';
  form.contact = row.phone || form.contact;
  form.address = row.customerAddress || row.address || '';
  lastCheckedPhone.value = normalizePhone(form.contact);
  matchVisible.value = false;
  refreshPreview();
}

function clearMatchedIfNameChanged() {
  if (!matchedCustomer.value) {
    return;
  }
  const selected = customerName(matchedCustomer.value);
  if (String(form.customerName || '').trim() !== String(selected || '').trim()) {
    matchedCustomer.value = null;
  }
}

function queryCustomerSuggest(queryString: string, cb: (rows: any[]) => void) {
  const keyword = String(queryString || '').trim();
  if (suggestTimer) {
    clearTimeout(suggestTimer);
  }
  if (!keyword) {
    cb([]);
    return;
  }
  suggestTimer = setTimeout(async () => {
    try {
      const res = await suggestStaffCustomerApi({
        customerName: keyword,
        storeId: pcStoreId() || undefined,
      });
      const list = res.code === 200 ? res.data || [] : [];
      cb(
        list.map((row: Record<string, any>) => ({
          ...row,
          value: customerName(row),
        })),
      );
    } catch {
      cb([]);
    }
  }, 250);
}

function onCustomerSuggestSelect(row: Record<string, any>) {
  applyMatchedCustomer(row);
}

function keepManualCustomer() {
  matchedCustomer.value = null;
  declinedPhone.value = normalizePhone(form.contact);
  matchVisible.value = false;
  refreshPreview();
}

async function checkPhoneMatch() {
  clearMatchedIfPhoneChanged();
  const phone = String(form.contact || '').trim();
  const phoneKey = normalizePhone(phone);
  if (!phoneKey || phoneKey.length < 7) {
    return;
  }
  if (matchedCustomer.value && normalizePhone(matchedCustomer.value.phone || '') === phoneKey) {
    return;
  }
  if (declinedPhone.value === phoneKey || lastCheckedPhone.value === phoneKey || matching.value) {
    return;
  }
  matching.value = true;
  lastCheckedPhone.value = phoneKey;
  try {
    const res = await matchStaffCustomerApi({
      phone,
      storeId: pcStoreId() || undefined,
    });
    const list = res.code === 200 ? res.data || [] : [];
    if (!list.length) {
      return;
    }
    matchedRows.value = list;
    if (list.length === 1) {
      const row = list[0];
      const detail = [
        customerName(row),
        row.contactName ? `${$t('global.customerList.contactName')}：${row.contactName}` : '',
        row.phone || '',
        row.customerAddress || '',
      ]
        .filter(Boolean)
        .join(' / ');
      try {
        await ElMessageBox.confirm(
          `${$t('global.order.matchedCustomerAsk')} ${detail}`,
          $t('global.order.matchedCustomerTitle'),
          {
            confirmButtonText: $t('global.order.matchedCustomerUse'),
            cancelButtonText: $t('global.order.matchedCustomerManual'),
            type: 'warning',
          },
        );
        applyMatchedCustomer(row);
      } catch {
        keepManualCustomer();
      }
      return;
    }
    matchVisible.value = true;
  } catch {
    lastCheckedPhone.value = '';
  } finally {
    matching.value = false;
  }
}

function resolveCostPrice(row: Record<string, any>) {
  // 与仓库毛利一致：整件用整件成本，单件用单件成本。整件成本未填时不拿单件成本乘换算数量。
  const sellPack =
    Number(row?.sellMode) === 2 ||
    (Number(row?.packQty) > 1 && row?.packPrice != null && Number(row.price) === Number(row.packPrice));
  const raw = sellPack ? row?.packPurchasePrice : row?.latestPurchasePrice;
  const fallback = row?.latestPurchasePrice;
  const value = raw == null || raw === '' ? fallback : raw;
  if (value == null || value === '') {
    return null;
  }
  const cost = Number(value);
  return Number.isFinite(cost) ? cost : null;
}

function costPriceText(row: Record<string, any>) {
  const cost = row?.costPrice == null || row.costPrice === ''
    ? resolveCostPrice(row)
    : Number(row.costPrice);
  if (cost == null || !Number.isFinite(Number(cost))) {
    return '--';
  }
  return Number(cost).toFixed(2);
}

function lineProfitText(row: Record<string, any>) {
  if (row?.costPrice == null || row.costPrice === '') {
    return '--';
  }
  const price = Number(row.price);
  const cost = Number(row.costPrice);
  const qty = Number(row.quantity || 0);
  if (!Number.isFinite(price) || !Number.isFinite(cost) || !Number.isFinite(qty)) {
    return '--';
  }
  return ((price - cost) * qty).toFixed(2);
}

function lineProfitRateText(row: Record<string, any>) {
  if (row?.costPrice == null || row.costPrice === '') {
    return '--';
  }
  const price = Number(row.price);
  const cost = Number(row.costPrice);
  if (!Number.isFinite(price) || !Number.isFinite(cost) || price === 0) {
    return '--';
  }
  return `${(((price - cost) / price) * 100).toFixed(2)}%`;
}

function readPickQty(row: Record<string, any>) {
  const qty = Number(row.pickQty);
  if (!Number.isFinite(qty) || qty < 1) {
    ElMessage.warning($t('global.order.quantityInvalid'));
    return null;
  }
  return Math.floor(qty);
}

function readPickPrice(row: Record<string, any>) {
  const price = Number(row.pickPrice);
  if (!Number.isFinite(price) || price < 0) {
    ElMessage.warning($t('global.order.priceInvalid'));
    return null;
  }
  return Number(price.toFixed(2));
}

function addProduct(row: Record<string, any>) {
  const quantity = readPickQty(row);
  const price = readPickPrice(row);
  if (quantity == null || price == null) {
    return;
  }
  const exist = selectedItems.value.find(
    (item) => !item.redeemItemId && String(item.productId) === String(row.productId),
  );
  if (exist) {
    exist.quantity = Number(exist.quantity || 0) + quantity;
    exist.price = price;
  } else {
    selectedItems.value.push({
      productId: row.productId,
      productName: row.productName,
      price,
      quantity,
      costPrice: resolveCostPrice(row),
    });
  }
  refreshPreview();
}

function openRedeemPicker() {
  redeemKeyword.value = '';
  redeemPage.pageNum = 1;
  redeemVisible.value = true;
  loadRedeemItems();
}

async function loadRedeemItems() {
  redeemLoading.value = true;
  try {
    const res = await getMallCheckoutRedeemListApi({
      productName: redeemKeyword.value || undefined,
      storeId: pcStoreId() || undefined,
      pageNum: redeemPage.pageNum,
      pageSize: redeemPage.pageSize,
    });
    if (res.code === 200) {
      redeemRows.value = (res.data?.list || []).map((row: Record<string, any>) => ({
        ...row,
        pickPrice: 0,
        pickQty: 1,
      }));
      redeemTotal.value = res.data?.total || 0;
    }
  } finally {
    redeemLoading.value = false;
  }
}

function addRedeem(row: Record<string, any>) {
  const quantity = readPickQty(row);
  const price = readPickPrice(row);
  if (quantity == null || price == null) {
    return;
  }
  const limit = Number(row.limitPerUser || 0);
  const exist = selectedItems.value.find((item) => String(item.redeemItemId) === String(row.id));
  if (exist) {
    const next = Number(exist.quantity || 0) + quantity;
    if (limit > 0 && next > limit) {
      ElMessage.warning($t('global.order.redeemLimitExceeded'));
      return;
    }
    exist.quantity = next;
    exist.price = price;
  } else {
    if (limit > 0 && quantity > limit) {
      ElMessage.warning($t('global.order.redeemLimitExceeded'));
      return;
    }
    selectedItems.value.push({
      productId: row.productId,
      redeemItemId: row.id,
      productName: row.productName,
      price,
      quantity,
      limitPerUser: limit,
    });
  }
  refreshPreview();
}

function onPriceChange(row: Record<string, any>) {
  const price = Number(row.price);
  if (!Number.isFinite(price) || price < 0) {
    row.price = 0;
    ElMessage.warning($t('global.order.priceInvalid'));
  } else {
    row.price = Number(price.toFixed(2));
  }
  refreshPreview();
}

function onQuantityChange(row: Record<string, any>) {
  const limit = Number(row.limitPerUser || 0);
  if (row.redeemItemId && limit > 0 && Number(row.quantity) > limit) {
    row.quantity = limit;
    ElMessage.warning($t('global.order.redeemLimitExceeded'));
  }
  refreshPreview();
}

function removeProduct(index: number) {
  selectedItems.value.splice(index, 1);
  refreshPreview();
}

async function submit() {
  try {
    const payload = buildPayload();
    submitting.value = true;
    const res = await staffCheckoutApi(payload);
    if (res.code === 200) {
      ElMessage.success($t('global.order.staffCheckoutSuccess'));
      emit('success');
      emit('close');
    } else {
      ElMessage.error(res.message || $t('global.message.error'));
    }
  } catch (error: any) {
    ElMessage.error(error?.message || $t('global.message.error'));
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div v-if="visible" class="staff-checkout">
    <el-card class="staff-card xy-scroll">
      <div class="page-head">
        <div class="page-title">{{ $t('global.order.staffCheckout') }}</div>
        <el-button @click="emit('close')">{{ $t('global.btn.back') }}</el-button>
      </div>

      <div class="section section-first">
        <div class="section-head">
          <div class="section-title">
            <span class="section-bar"></span>
            {{ $t('global.order.customerSection') }}
          </div>
          <span v-if="matchedCustomer" class="customer-summary">
            {{ $t('global.order.matchedCustomerUse') }}：{{ customerName(matchedCustomer) }}
          </span>
        </div>
        <el-form label-width="88px" class="staff-form">
          <el-form-item :label="$t('global.customerList.customerName')">
            <el-autocomplete
              v-model="form.customerName"
              :fetch-suggestions="queryCustomerSuggest"
              :placeholder="$t('global.pleaseEnter') + $t('global.customerList.customerName')"
              :trigger-on-focus="false"
              clearable
              class="customer-suggest"
              value-key="value"
              @select="onCustomerSuggestSelect"
              @input="clearMatchedIfNameChanged"
              @blur="refreshPreview"
            >
              <template #default="{ item }">
                <div class="customer-suggest-item">
                  <span>{{ customerName(item) }}</span>
                  <span v-if="item.contactName">{{ item.contactName }}</span>
                  <span v-if="item.phone">{{ item.phone }}</span>
                </div>
              </template>
            </el-autocomplete>
          </el-form-item>
          <el-form-item :label="$t('global.customerList.contactName')">
            <el-input
              v-model="form.contactName"
              :placeholder="$t('global.pleaseEnter') + $t('global.customerList.contactName')"
            />
          </el-form-item>
          <el-form-item :label="$t('global.order.contact')">
            <el-input
              v-model="form.contact"
              :placeholder="$t('global.pleaseEnter') + $t('global.order.contact')"
              @blur="checkPhoneMatch"
            />
          </el-form-item>
          <el-form-item :label="$t('global.order.address')">
            <el-input v-model="form.address" :placeholder="$t('global.pleaseEnter') + $t('global.order.address')" />
          </el-form-item>
          <el-form-item :label="$t('global.order.remark')" class="is-last">
            <el-input v-model="form.remark" :placeholder="$t('global.pleaseEnter') + $t('global.order.remark')" />
          </el-form-item>
        </el-form>
      </div>

      <div class="section">
        <div class="section-head">
          <div class="section-title">
            <span class="section-bar"></span>
            {{ $t('global.order.productSection') }}
          </div>
          <div class="section-actions">
            <el-button @click="openRedeemPicker">{{ $t('global.order.addRedeem') }}</el-button>
            <el-button type="primary" @click="openProductPicker">{{ $t('global.order.addProduct') }}</el-button>
          </div>
        </div>
        <el-table :data="selectedItems" border>
          <el-table-column :label="$t('global.order.productName')" min-width="120">
            <template #default="{ row }">
              <span>{{ row.productName }}</span>
              <el-tag v-if="row.redeemItemId" size="small" type="success" class="redeem-tag">
                {{ $t('global.order.redeemTag') }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column :label="$t('global.order.costPrice')" width="100">
            <template #default="{ row }">{{ costPriceText(row) }}</template>
          </el-table-column>
          <el-table-column :label="$t('global.order.profit')" width="100">
            <template #default="{ row }">{{ lineProfitText(row) }}</template>
          </el-table-column>
          <el-table-column :label="$t('global.order.profitRate')" width="100">
            <template #default="{ row }">{{ lineProfitRateText(row) }}</template>
          </el-table-column>
          <el-table-column :label="$t('global.order.sellingPrice')" width="150">
            <template #default="{ row }">
              <el-input-number
                v-model="row.price"
                :min="0"
                :precision="2"
                :step="0.1"
                controls-position="right"
                class="qty-input"
                @change="onPriceChange(row)"
              />
            </template>
          </el-table-column>
          <el-table-column :label="$t('global.order.quantity')" width="150">
            <template #default="{ row }">
              <el-input-number
                v-model="row.quantity"
                :min="1"
                :max="row.redeemItemId && Number(row.limitPerUser) > 0 ? Number(row.limitPerUser) : undefined"
                controls-position="right"
                class="qty-input"
                @change="onQuantityChange(row)"
              />
            </template>
          </el-table-column>
          <el-table-column :label="$t('global.operation')" width="88" fixed="right">
            <template #default="{ $index }">
              <el-button type="danger" link @click="removeProduct($index)">
                {{ $t('global.btn.delete') }}
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div class="section section-last">
        <div class="section-head">
          <div class="section-title">
            <span class="section-bar"></span>
            {{ $t('global.order.settleSection') }}
          </div>
        </div>
        <el-form label-width="96px" class="staff-form">
          <el-form-item :label="$t('global.order.discountAmount')">
            <el-input-number
              v-model="form.discountAmount"
              :min="0"
              :precision="2"
              :step="1"
              controls-position="right"
              class="discount-input"
              @change="refreshPreview"
            />
          </el-form-item>
          <el-form-item :label="$t('global.order.paidReceivedAsk')">
            <el-radio-group v-model="form.paidReceived" class="paid-radio" @change="refreshPreview">
              <el-radio :value="false">{{ $t('global.order.paidReceivedNo') }}</el-radio>
              <el-radio :value="true">{{ $t('global.order.paidReceivedYes') }}</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item :label="$t('global.order.payAmount')" class="is-last">
            <span v-loading="previewing" class="pay-amount">¥ {{ payAmountText }}</span>
          </el-form-item>
        </el-form>
        <div class="submit-row">
          <el-button type="primary" :loading="submitting" @click="submit">
            {{ $t('global.order.submitStaffCheckout') }}
          </el-button>
        </div>
      </div>
    </el-card>

    <el-dialog
      v-model="matchVisible"
      :title="$t('global.order.matchedCustomerTitle')"
      width="760px"
      append-to-body
    >
      <div class="match-tip">{{ $t('global.order.matchedCustomerPick') }}</div>
      <el-table :data="matchedRows" border>
        <el-table-column :label="$t('global.customerList.customerName')" min-width="140">
          <template #default="{ row }">{{ customerName(row) }}</template>
        </el-table-column>
        <el-table-column prop="contactName" :label="$t('global.customerList.contactName')" width="120" />
        <el-table-column prop="phone" :label="$t('global.order.contact')" width="140" />
        <el-table-column :label="$t('global.order.address')" min-width="180">
          <template #default="{ row }">{{ row.customerAddress || '--' }}</template>
        </el-table-column>
        <el-table-column :label="$t('global.operation')" width="120" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="applyMatchedCustomer(row)">
              {{ $t('global.order.matchedCustomerUse') }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button @click="keepManualCustomer">{{ $t('global.order.matchedCustomerManual') }}</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="productVisible"
      :title="$t('global.order.selectProduct')"
      width="980px"
      append-to-body
    >
      <div class="picker-search">
        <el-input
          v-model="productKeyword"
          :placeholder="$t('global.pleaseEnter') + $t('global.order.productName')"
          clearable
          @keyup.enter="productPage.pageNum = 1; loadProducts()"
        />
        <el-button type="primary" @click="productPage.pageNum = 1; loadProducts()">
          {{ $t('global.btn.search') }}
        </el-button>
      </div>
      <el-table v-loading="productLoading" :data="productRows" border>
        <el-table-column prop="productName" :label="$t('global.order.productName')" min-width="140" />
        <el-table-column :label="$t('global.order.costPrice')" width="100">
          <template #default="{ row }">{{ costPriceText(row) }}</template>
        </el-table-column>
        <el-table-column prop="productNum" :label="$t('global.order.stock')" width="90" />
        <el-table-column :label="$t('global.order.sellingPrice')" width="170">
          <template #default="{ row }">
            <el-input-number
              v-model="row.pickPrice"
              :min="0"
              :precision="2"
              :step="0.1"
              controls-position="right"
              class="picker-input"
            />
          </template>
        </el-table-column>
        <el-table-column :label="$t('global.order.quantity')" width="160">
          <template #default="{ row }">
            <el-input-number
              v-model="row.pickQty"
              :min="1"
              :precision="0"
              controls-position="right"
              class="picker-input"
            />
          </template>
        </el-table-column>
        <el-table-column :label="$t('global.operation')" width="90">
          <template #default="{ row }">
            <el-button type="primary" link @click="addProduct(row)">{{ $t('global.btn.add') }}</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="picker-page">
        <el-pagination
          background
          layout="prev, pager, next"
          :current-page="productPage.pageNum"
          :page-size="productPage.pageSize"
          :total="productTotal"
          @current-change="(page: number) => { productPage.pageNum = page; loadProducts(); }"
        />
      </div>
    </el-dialog>

    <el-dialog
      v-model="redeemVisible"
      :title="$t('global.order.selectRedeem')"
      width="980px"
      append-to-body
    >
      <div class="picker-search">
        <el-input
          v-model="redeemKeyword"
          :placeholder="$t('global.pleaseEnter') + $t('global.order.productName')"
          clearable
          @keyup.enter="redeemPage.pageNum = 1; loadRedeemItems()"
        />
        <el-button type="primary" @click="redeemPage.pageNum = 1; loadRedeemItems()">
          {{ $t('global.btn.search') }}
        </el-button>
      </div>
      <el-table v-loading="redeemLoading" :data="redeemRows" border>
        <el-table-column prop="productName" :label="$t('global.order.productName')" min-width="160" />
        <el-table-column :label="$t('global.order.redeemRule')" min-width="150">
          <template #default="{ row }">
            {{ row.costQty }}{{ row.costName || '瓶盖' }}兑{{ row.rewardQty || 1 }}件
          </template>
        </el-table-column>
        <el-table-column prop="limitPerUser" :label="$t('global.order.redeemLimit')" width="90" />
        <el-table-column :label="$t('global.order.sellingPrice')" width="170">
          <template #default="{ row }">
            <el-input-number
              v-model="row.pickPrice"
              :min="0"
              :precision="2"
              :step="0.1"
              controls-position="right"
              class="picker-input"
            />
          </template>
        </el-table-column>
        <el-table-column :label="$t('global.order.quantity')" width="160">
          <template #default="{ row }">
            <el-input-number
              v-model="row.pickQty"
              :min="1"
              :max="Number(row.limitPerUser) > 0 ? Number(row.limitPerUser) : undefined"
              :precision="0"
              controls-position="right"
              class="picker-input"
            />
          </template>
        </el-table-column>
        <el-table-column :label="$t('global.operation')" width="90">
          <template #default="{ row }">
            <el-button type="primary" link @click="addRedeem(row)">{{ $t('global.btn.add') }}</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="picker-page">
        <el-pagination
          background
          layout="prev, pager, next"
          :current-page="redeemPage.pageNum"
          :page-size="redeemPage.pageSize"
          :total="redeemTotal"
          @current-change="(page: number) => { redeemPage.pageNum = page; loadRedeemItems(); }"
        />
      </div>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.staff-checkout {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.staff-card {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;

  :deep(.el-card__body) {
    flex: 1;
    min-height: 0;
    overflow-x: hidden;
    overflow-y: auto;
    padding: 20px 20px 24px !important;
  }
}

.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 32px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.page-title {
  font-size: 16px;
  font-weight: 600;
  line-height: 32px;
  color: var(--el-text-color-primary);
}

.section {
  padding-top: 16px;
  margin-top: 16px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.section-first {
  margin-top: 16px;
  padding-top: 0;
  border-top: none;
}

.section-last {
  padding-bottom: 0;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 40px;
  margin-bottom: 16px;
  padding: 4px 12px;
  gap: 12px;
  background: #f5f7fa;
  border-radius: 4px;
}

.section-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.redeem-tag {
  margin-left: 8px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  line-height: 32px;
  color: var(--el-text-color-primary);
}

.section-bar {
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: var(--el-color-primary);
}

.customer-summary {
  color: var(--el-text-color-regular);
  line-height: 32px;
}

.customer-suggest {
  width: 100%;
}

.customer-suggest-item {
  display: flex;
  gap: 12px;
  line-height: 22px;
}

.staff-form {
  width: 560px;
  max-width: 100%;

  :deep(.el-form-item) {
    margin-bottom: 16px;
  }

  :deep(.el-form-item.is-last) {
    margin-bottom: 0;
  }

  :deep(.el-form-item__label) {
    height: 32px;
    line-height: 32px;
  }

  :deep(.el-input),
  :deep(.el-autocomplete),
  :deep(.el-input-number) {
    width: 100%;
  }
}

.qty-input,
.discount-input {
  width: 140px !important;
}

.picker-input {
  width: 100% !important;
}

.pay-amount {
  display: inline-flex;
  align-items: center;
  height: 32px;
  color: var(--el-color-danger);
  font-size: 16px;
  font-weight: 600;
  line-height: 32px;
}

.paid-radio {
  display: flex;
  align-items: center;
  min-height: 32px;
  gap: 12px;
}

.submit-row {
  margin-top: 20px;
  padding-left: 96px;
}

.match-tip {
  margin-bottom: 12px;
  color: var(--el-text-color-regular);
  line-height: 22px;
}

.picker-search {
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
}

.picker-page {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
