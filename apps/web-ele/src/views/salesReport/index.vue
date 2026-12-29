<script lang="ts" setup>
import { computed, onMounted, reactive, ref } from 'vue';

import { Download } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';

import {
  exportMallSalesReportApi,
  getCatagoryListApi,
  getCustomerListApi,
  getMallSalesReportApi,
  getStoreBrandTreeApi,
  listCustomerRegionApi,
} from '#/api';
import Filter from '#/components/filter/index.vue';
import Table from '#/components/table/index.vue';
import { $t } from '#/locales';
import { ensurePcStoreId, pcStoreId } from '#/store';

function formatDay(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function defaultRange() {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - 29);
  return [formatDay(start), formatDay(end)];
}

const isLoading = ref(false);
const exporting = ref(false);
const dimension = ref('product');
const treeKeyword = ref('');
const selectedNode = ref<Record<string, any>>({ id: 'all' });
const sideTree = ref<Array<Record<string, any>>>([]);
const treePage = ref(1);
const treeHasMore = ref(false);
const regionSource = ref<Array<Record<string, any>>>([]);
const brandCount = ref(0);
let treeSearchTimer: ReturnType<typeof setTimeout> | undefined;
const defaultDates = defaultRange();
const searchParams = ref<Record<string, any>>({
  startDate: defaultDates[0],
  endDate: defaultDates[1],
});
const formConfig = reactive({
  list: [
    {
      type: 'input',
      prop: 'productName',
      label: $t('global.salesReport.productName'),
      value: '',
      placeholder: $t('global.pleaseEnter') + $t('global.salesReport.productName'),
    },
    {
      type: 'dateRange',
      label: $t('global.salesReport.orderTime'),
      startProp: 'startDate',
      endProp: 'endDate',
      startValue: defaultDates[0],
      endValue: defaultDates[1],
      valueFormat: 'YYYY-MM-DD',
      startPlaceholder: $t('global.salesReport.startDate'),
      endPlaceholder: $t('global.salesReport.endDate'),
    },
  ] as Array<Record<string, any>>,
});
const total = ref(0);
const pageInfo = reactive({
  pageNum: 1,
  pageSize: 10,
});
const list = ref<any[]>([]);
const summary = reactive({
  saleQty: 0,
  returnQty: 0,
  netQty: 0,
  returnRate: '0.00%',
  saleAmount: '0.00',
  returnAmount: '0.00',
  netAmount: '0.00',
  avgProfit: '0.00',
  avgProfitRate: '0.00%',
  orderCount: 0,
});

const money = (value: any) => {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(2) : '0.00';
};

const rate = (value: any) => `${money(value)}%`;

const tableConfig = computed(() => {
  const common = [
    { prop: 'saleQty', label: $t('global.salesReport.saleQty'), cellMode: 'nowrap' },
    { prop: 'returnQty', label: $t('global.salesReport.returnQty'), cellMode: 'nowrap' },
    { prop: 'netQty', label: $t('global.salesReport.netQty'), cellMode: 'nowrap' },
    {
      prop: 'returnRate',
      label: $t('global.salesReport.returnRate'),
      cellMode: 'nowrap',
      filter: rate,
    },
    {
      prop: 'saleAmount',
      label: $t('global.salesReport.saleAmount'),
      cellMode: 'nowrap',
      filter: money,
    },
    {
      prop: 'returnAmount',
      label: $t('global.salesReport.returnAmount'),
      cellMode: 'nowrap',
      filter: money,
    },
    {
      prop: 'netAmount',
      label: $t('global.salesReport.netAmount'),
      cellMode: 'nowrap',
      filter: money,
    },
    {
      prop: 'avgProfit',
      label: $t('global.salesReport.avgProfit'),
      cellMode: 'nowrap',
      filter: money,
    },
    {
      prop: 'avgProfitRate',
      label: $t('global.salesReport.avgProfitRate'),
      cellMode: 'nowrap',
      filter: rate,
    },
    { prop: 'orderCount', label: $t('global.salesReport.orderCount'), cellMode: 'nowrap' },
  ];
  const scoped =
    selectedNode.value?.nodeType === 'brand' ||
    (dimension.value !== 'brand' &&
      selectedNode.value?.id &&
      selectedNode.value.id !== 'all');
  if (dimension.value === 'category' && !scoped) {
    return {
      list: [
        { prop: 'catagoryName', label: $t('global.salesReport.category'), cellMode: 'nowrap' },
        { prop: 'productCount', label: $t('global.salesReport.productCount'), cellMode: 'nowrap' },
        ...common,
      ],
    };
  }
  if (dimension.value === 'customer' && !scoped) {
    return {
      list: [
        { prop: 'customerName', label: $t('global.salesReport.customerName'), cellMode: 'nowrap' },
        { prop: 'phone', label: $t('global.salesReport.phone'), cellMode: 'nowrap', width: '128px' },
        ...common,
      ],
    };
  }
  if (dimension.value === 'brand' && !scoped) {
    return {
      list: [
        { prop: 'catagoryName', label: $t('global.salesReport.category'), cellMode: 'nowrap' },
        { prop: 'brandName', label: $t('global.salesReport.brand'), cellMode: 'nowrap' },
        { prop: 'productCount', label: $t('global.salesReport.productCount'), cellMode: 'nowrap' },
        ...common,
      ],
    };
  }
  // 按区域右侧仍按产品汇总，只是数据范围切到当前区域
  return {
    list: [
      { prop: 'productName', label: $t('global.salesReport.productName'), cellMode: 'wrap' },
      { prop: 'spec', label: $t('global.salesReport.spec'), cellMode: 'nowrap' },
      { prop: 'barcode', label: $t('global.salesReport.barcode'), cellMode: 'nowrap', width: '200px' },
      { prop: 'catagoryName', label: $t('global.salesReport.category'), cellMode: 'nowrap' },
      ...common,
    ],
  };
});

function buildParams() {
  const params: Record<string, any> = {
    dimension: dimension.value,
    productName: searchParams.value.productName || undefined,
    startDate: searchParams.value.startDate,
    endDate: searchParams.value.endDate,
  };
  const storeId = pcStoreId();
  if (storeId) {
    params.storeId = storeId;
  }
  const node = selectedNode.value || { id: 'all' };
  if (dimension.value === 'region') {
    if (node.id === 'unassigned') {
      params.unassignedRegion = true;
    } else if (node.id && node.id !== 'all') {
      params.regionId = node.id;
    }
  }
  if (dimension.value === 'category' && node.id && node.id !== 'all') {
    if (node.id === 'uncategorized') {
      params.uncategorizedCategory = true;
    } else {
      params.categoryId = node.id;
    }
  }
  if (dimension.value === 'customer' && node.id && node.id !== 'all') {
    if (Number(node.importedOnly) === 1) {
      params.customerPhone = node.phone || undefined;
    } else {
      params.customerUserId = node.userId || node.id;
    }
  }
  if (dimension.value === 'brand' && node.id && node.id !== 'all') {
    if (node.categoryId) {
      params.categoryId = node.categoryId;
    }
    if (node.nodeType === 'brand') {
      if (node.unbranded) {
        params.unbrandedBrand = true;
      } else {
        params.brandName = node.brandName;
      }
    }
  }
  return params;
}

function search(form?: Record<string, any>) {
  if (form) {
    searchParams.value = { ...form };
  }
  pageInfo.pageNum = 1;
  loadReport();
}

async function loadReport() {
  isLoading.value = true;
  try {
    const res = await getMallSalesReportApi({
      ...buildParams(),
      pageNum: pageInfo.pageNum,
      pageSize: pageInfo.pageSize,
    });
    if (res.code === 200) {
      list.value = res.data?.list || [];
      total.value = Number(res.data?.total || 0);
      const row = res.data?.summary || {};
      summary.saleQty = Number(row.saleQty || 0);
      summary.returnQty = Number(row.returnQty || 0);
      summary.netQty = Number(row.netQty || 0);
      summary.returnRate = rate(row.returnRate);
      summary.saleAmount = money(row.saleAmount);
      summary.returnAmount = money(row.returnAmount);
      summary.netAmount = money(row.netAmount);
      summary.avgProfit = money(row.avgProfit);
      summary.avgProfitRate = rate(row.avgProfitRate);
      summary.orderCount = Number(row.orderCount || 0);
    } else {
      ElMessage.error(res.msg || $t('global.message.searchError'));
    }
  } catch (error) {
    console.log(error);
  } finally {
    isLoading.value = false;
  }
}

function reset() {
  const [startDate, endDate] = defaultRange();
  formConfig.list[0].value = '';
  formConfig.list[1].startValue = startDate;
  formConfig.list[1].endValue = endDate;
  searchParams.value = { startDate, endDate };
  pageInfo.pageNum = 1;
  loadReport();
}

function treeRootLabel() {
  if (dimension.value === 'category') return $t('global.salesReport.allCategories');
  if (dimension.value === 'customer') return $t('global.salesReport.allCustomers');
  if (dimension.value === 'brand') {
    return `${$t('global.salesReport.brandCount')} ${brandCount.value}`;
  }
  return $t('global.salesReport.allRegions');
}

function setSideTree(children: Array<Record<string, any>>) {
  sideTree.value = [
    {
      id: 'all',
      label: treeRootLabel(),
      children,
    },
  ];
}

function filterRegionChildren() {
  const keyword = treeKeyword.value.trim();
  const children = regionSource.value.filter((item) => {
    if (!keyword) return true;
    return String(item.label || '').includes(keyword);
  });
  setSideTree(children);
}

async function loadRegionTree() {
  const storeId = pcStoreId();
  const children: Array<Record<string, any>> = [];
  if (storeId) {
    try {
      const res = await listCustomerRegionApi({ storeId });
      const regions = Array.isArray(res?.data) ? res.data : [];
      regions.forEach((item: any) => {
        children.push({
          id: String(item.id),
          label: item.regionName,
        });
      });
    } catch (error) {
      console.log(error);
    }
  }
  children.push({
    id: 'unassigned',
    label: $t('global.salesReport.unassignedRegion'),
  });
  regionSource.value = children;
  treeHasMore.value = false;
  filterRegionChildren();
}

async function loadCategoryTree(append = false) {
  const storeId = pcStoreId();
  if (!storeId) {
    setSideTree([{ id: 'uncategorized', label: $t('global.salesReport.uncategorized') }]);
    return;
  }
  const pageNum = append ? treePage.value + 1 : 1;
  const res = await getCatagoryListApi({
    storeId,
    catagoryName: treeKeyword.value.trim() || undefined,
    pageNum,
    pageSize: 50,
  });
  const rows = res?.data?.list || [];
  const children = rows.map((item: any) => ({
    id: String(item.catagoryId || item.id),
    label: item.catagoryName,
  }));
  const prev = append
    ? (sideTree.value[0]?.children || []).filter((item: any) => item.id !== 'uncategorized')
    : [];
  const merged = append ? prev.concat(children) : children;
  if (!treeKeyword.value.trim()) {
    merged.push({
      id: 'uncategorized',
      label: $t('global.salesReport.uncategorized'),
    });
  }
  treePage.value = pageNum;
  treeHasMore.value = pageNum < Number(res?.data?.pages || 1);
  setSideTree(merged);
}

async function loadBrandTree() {
  const storeId = pcStoreId();
  brandCount.value = 0;
  if (!storeId) {
    setSideTree([]);
    return;
  }
  const res = await getStoreBrandTreeApi({
    storeId,
    keyword: treeKeyword.value.trim() || undefined,
  });
  const data = res?.data || {};
  brandCount.value = Number(data.brandCount || 0);
  const children = (data.list || []).map((item: any) => ({
    id: `c-${item.catagoryId}`,
    label: item.catagoryName,
    nodeType: 'category',
    categoryId: String(item.catagoryId),
    children: (item.children || []).map((brand: any) => ({
      id: `b-${brand.brandId || brand.brandName}-${item.catagoryId}`,
      label: brand.brandName,
      nodeType: 'brand',
      categoryId: String(item.catagoryId),
      brandName: brand.brandName,
    })),
  }));
  treeHasMore.value = false;
  setSideTree(children);
}

async function loadCustomerTree(append = false) {
  const storeId = pcStoreId();
  if (!storeId) {
    setSideTree([]);
    return;
  }
  const pageNum = append ? treePage.value + 1 : 1;
  const res = await getCustomerListApi({
    bindStoreId: storeId,
    keyword: treeKeyword.value.trim() || undefined,
    pageNum,
    pageSize: 30,
  });
  const rows = res?.data?.list || [];
  const children = rows.map((item: any) => ({
    id: `${Number(item.importedOnly) === 1 ? 'p' : 'u'}-${item.profileId || item.id}`,
    label: item.customerName || item.realName || item.phone || $t('global.salesReport.customerName'),
    userId: Number(item.importedOnly) === 1 ? '' : String(item.id),
    phone: item.phone || '',
    importedOnly: Number(item.importedOnly) === 1 ? 1 : 0,
  }));
  const prev = append ? sideTree.value[0]?.children || [] : [];
  treePage.value = pageNum;
  treeHasMore.value = pageNum < Number(res?.data?.pages || 1);
  setSideTree(append ? prev.concat(children) : children);
}

async function loadSideTree(append = false) {
  try {
    if (dimension.value === 'category') {
      await loadCategoryTree(append);
    } else if (dimension.value === 'customer') {
      await loadCustomerTree(append);
    } else if (dimension.value === 'region') {
      await loadRegionTree();
    } else if (dimension.value === 'brand') {
      await loadBrandTree();
    }
  } catch (error) {
    console.log(error);
  }
}

function scheduleTreeSearch() {
  if (treeSearchTimer) clearTimeout(treeSearchTimer);
  treeSearchTimer = setTimeout(() => {
    if (dimension.value === 'region') {
      filterRegionChildren();
      return;
    }
    loadSideTree();
  }, 300);
}

async function changeDimension(name: string | number) {
  dimension.value = String(name);
  pageInfo.pageNum = 1;
  treeKeyword.value = '';
  selectedNode.value = { id: 'all' };
  treePage.value = 1;
  treeHasMore.value = false;
  sideTree.value = [];
  if (['category', 'customer', 'region', 'brand'].includes(dimension.value)) {
    await loadSideTree();
  }
  loadReport();
}

function handleTreeClick(node: Record<string, any>) {
  selectedNode.value = node || { id: 'all' };
  pageInfo.pageNum = 1;
  loadReport();
}

function handleCurrentChange(page: number) {
  pageInfo.pageNum = page;
  loadReport();
}

function handleSizeChange(size: number) {
  pageInfo.pageSize = size;
  pageInfo.pageNum = 1;
  loadReport();
}

async function saveBlob(blob: Blob, filename: string) {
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
}

async function exportReport(format: string) {
  if (exporting.value) return;
  exporting.value = true;
  try {
    const blob = await exportMallSalesReportApi({
      ...buildParams(),
      format,
    });
    const ext = format === 'pdf' ? 'pdf' : 'xlsx';
    const dimName =
      dimension.value === 'category'
        ? '按品类'
        : dimension.value === 'customer'
          ? '按客户'
          : dimension.value === 'region'
            ? '按区域'
            : dimension.value === 'brand'
              ? '按品牌'
              : '按产品';
    await saveBlob(blob, `销售报表-${dimName}-${formatDay(new Date())}.${ext}`);
  } catch (error) {
    console.log(error);
  } finally {
    exporting.value = false;
  }
}

onMounted(async () => {
  await ensurePcStoreId();
  loadReport();
});
</script>

<template>
  <div v-loading="isLoading" class="sales-report pd5">
    <el-card class="filter-card">
      <Filter :form-config="formConfig" @search="search" @reset="reset">
        <template #extra>
          <el-dropdown @command="exportReport">
            <el-button type="primary" :icon="Download" :loading="exporting">
              {{ $t('global.salesReport.export') }}
            </el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="excel">
                  {{ $t('global.salesReport.exportExcel') }}
                </el-dropdown-item>
                <el-dropdown-item command="pdf">
                  {{ $t('global.salesReport.exportPdf') }}
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </template>
      </Filter>
    </el-card>

    <el-card class="table-box mgt5">
      <div class="dim-tabs">
        <button
          type="button"
          class="dim-tab dim-tab--product"
          :class="{ active: dimension === 'product' }"
          @click="changeDimension('product')"
        >
          {{ $t('global.salesReport.byProduct') }}
        </button>
        <button
          type="button"
          class="dim-tab dim-tab--category"
          :class="{ active: dimension === 'category' }"
          @click="changeDimension('category')"
        >
          {{ $t('global.salesReport.byCategory') }}
        </button>
        <button
          type="button"
          class="dim-tab dim-tab--region"
          :class="{ active: dimension === 'region' }"
          @click="changeDimension('region')"
        >
          {{ $t('global.salesReport.byRegion') }}
        </button>
        <button
          type="button"
          class="dim-tab dim-tab--customer"
          :class="{ active: dimension === 'customer' }"
          @click="changeDimension('customer')"
        >
          {{ $t('global.salesReport.byCustomer') }}
        </button>
        <button
          type="button"
          class="dim-tab dim-tab--brand"
          :class="{ active: dimension === 'brand' }"
          @click="changeDimension('brand')"
        >
          {{ $t('global.salesReport.byBrand') }}
        </button>
      </div>

      <div
        class="report-body"
        :class="{ 'report-body--side': ['category', 'customer', 'region', 'brand'].includes(dimension) }"
      >
        <div v-if="['category', 'customer', 'region', 'brand'].includes(dimension)" class="side-tree xy-scroll">
          <el-input
            v-model="treeKeyword"
            clearable
            :placeholder="$t('global.salesReport.treeSearch')"
            @input="scheduleTreeSearch"
            @clear="scheduleTreeSearch"
          />
          <el-tree
            :data="sideTree"
            node-key="id"
            default-expand-all
            highlight-current
            :current-node-key="selectedNode.id"
            :expand-on-click-node="false"
            @node-click="handleTreeClick"
          />
          <el-button v-if="treeHasMore" class="tree-more" text type="primary" @click="loadSideTree(true)">
            {{ $t('global.salesReport.loadMore') }}
          </el-button>
        </div>
        <div class="report-main">
      <div class="summary-row">
        <div class="summary-card">
          <div class="summary-label">{{ $t('global.salesReport.orderCount') }}</div>
          <div class="summary-value">{{ summary.orderCount }}</div>
        </div>
        <div class="summary-card">
          <div class="summary-label">{{ $t('global.salesReport.saleQty') }}</div>
          <div class="summary-value">{{ summary.saleQty }}</div>
        </div>
        <div class="summary-card">
          <div class="summary-label">{{ $t('global.salesReport.returnQty') }}</div>
          <div class="summary-value summary-value--refund">{{ summary.returnQty }}</div>
        </div>
        <div class="summary-card">
          <div class="summary-label">{{ $t('global.salesReport.netQty') }}</div>
          <div class="summary-value summary-value--net">{{ summary.netQty }}</div>
        </div>
        <div class="summary-card">
          <div class="summary-label">{{ $t('global.salesReport.returnRate') }}</div>
          <div class="summary-value summary-value--refund">{{ summary.returnRate }}</div>
        </div>
        <div class="summary-card">
          <div class="summary-label">{{ $t('global.salesReport.saleAmount') }}</div>
          <div class="summary-value">¥{{ summary.saleAmount }}</div>
        </div>
        <div class="summary-card">
          <div class="summary-label">{{ $t('global.salesReport.returnAmount') }}</div>
          <div class="summary-value summary-value--refund">¥{{ summary.returnAmount }}</div>
        </div>
        <div class="summary-card">
          <div class="summary-label">{{ $t('global.salesReport.netAmount') }}</div>
          <div class="summary-value summary-value--net">¥{{ summary.netAmount }}</div>
        </div>
        <div class="summary-card">
          <div class="summary-label">{{ $t('global.salesReport.avgProfit') }}</div>
          <div class="summary-value">¥{{ summary.avgProfit }}</div>
        </div>
        <div class="summary-card">
          <div class="summary-label">{{ $t('global.salesReport.avgProfitRate') }}</div>
          <div class="summary-value">{{ summary.avgProfitRate }}</div>
        </div>
      </div>

      <Table
        :table-config="tableConfig"
        :list="list"
        :total="total"
        @handle-current-change="handleCurrentChange"
        @handle-size-change="handleSizeChange"
      />
        </div>
      </div>
    </el-card>
  </div>
</template>

<style lang="scss" scoped>
@use "#/styles/style.scss" as *;

.sales-report {
  display: flex;
  flex-direction: column;
  min-height: 100%;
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
    padding-right: 20px !important;
    padding-bottom: 20px !important;
  }
}

.dim-tabs {
  display: inline-flex;
  flex-shrink: 0;
  gap: 6px;
  margin-bottom: 16px;
  padding: 4px;
  background: #eef3f8;
  border-radius: 8px;
}

.dim-tab {
  min-width: 88px;
  padding: 6px 16px;
  font-size: 14px;
  font-weight: 600;
  line-height: 22px;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
}

.dim-tab--product {
  color: #1d6fd8;
  background: #dcecff;
}

.dim-tab--category {
  color: #0f8a6a;
  background: #d8f3ea;
}

.dim-tab--region {
  color: #c56a12;
  background: #ffe8cc;
}

.dim-tab--customer {
  color: #6d4ad6;
  background: #ebe4ff;
}

.dim-tab.active {
  color: #fff;
  box-shadow: 0 1px 3px rgb(15 23 42 / 16%);
}

.dim-tab--product.active {
  background: #1d6fd8;
}

.dim-tab--category.active {
  background: #0f8a6a;
}

.dim-tab--region.active {
  background: #d97706;
}

.dim-tab--customer.active {
  background: #6d4ad6;
}

.dim-tab--brand {
  color: #b45309;
  background: #ffedd5;
}

.dim-tab--brand.active {
  background: #c2410c;
}

.report-body {
  display: flex;
  flex: 1;
  min-height: 0;
}

.report-body--side {
  gap: 16px;
}

.side-tree {
  display: flex;
  flex: 0 0 240px;
  flex-direction: column;
  gap: 8px;
  min-width: 200px;
  min-height: 0;
  padding: 8px;
  overflow: auto;
  background: var(--el-fill-color-blank);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}

.tree-more {
  align-self: flex-start;
}

.report-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.summary-row {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
  flex-shrink: 0;
  margin-bottom: 16px;
}

.summary-card {
  padding: 12px 14px;
  background: var(--el-fill-color-blank);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}

.summary-label {
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.summary-value {
  margin-top: 6px;
  color: var(--el-text-color-primary);
  font-size: 20px;
  font-weight: 700;
}

.summary-value--refund {
  color: var(--el-color-warning);
}

.summary-value--net {
  color: #00a896;
}

@media (max-width: 1280px) {
  .summary-row {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
