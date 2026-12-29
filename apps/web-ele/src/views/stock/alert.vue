<!-- 库存告警：设置已上架商品的告警件数，并查看库存下降后触发的记录 -->
<template>
  <div class="pd5 stock-alert-page">
    <section class="alert-hero">
      <div class="hero-copy">
        <h2>{{ $t('global.stockAlert.title') }}</h2>
        <p class="hero-desc">{{ $t('global.stockAlert.desc') }}</p>
      </div>
      <div class="hero-setting">
        <label>{{ $t('global.stockAlert.thresholdLabel') }}</label>
        <el-input-number
          v-model="thresholdQty"
          :min="0"
          :max="99999"
          :step="1"
          controls-position="right"
        />
        <span class="unit">{{ $t('global.stockAlert.unit') }}</span>
        <el-button type="primary" :loading="saving" @click="saveThreshold">
          {{ $t('global.stockAlert.save') }}
        </el-button>
      </div>
    </section>

    <section class="alert-board">
      <div class="board-toolbar">
        <div class="toolbar-stats">
          <span class="stat-chip warn">
            {{ $t('global.stockAlert.pending') }}
            <b>{{ pageInfo.total }}</b>
          </span>
          <span class="stat-chip">
            {{ $t('global.stockAlert.currentThreshold') }}
            <b>{{ savedThreshold }}{{ $t('global.stockAlert.unit') }}</b>
          </span>
          <span class="stat-chip">
            {{ $t('global.stockAlert.rule') }}
            <b>{{ $t('global.stockAlert.ruleValue') }}</b>
          </span>
        </div>
        <div class="toolbar-search">
          <el-input
            v-model="keyword"
            clearable
            :placeholder="$t('global.stockAlert.searchPlaceholder')"
            @keyup.enter="search"
          />
          <el-button type="primary" @click="search">
            {{ $t('global.stockAlert.search') }}
          </el-button>
          <el-button @click="resetSearch">{{ $t('global.stockAlert.reset') }}</el-button>
        </div>
      </div>

      <div v-loading="loading" class="board-body xy-scroll">
        <div v-if="list.length" class="alert-grid">
          <article v-for="item in list" :key="String(item.id)" class="alert-item">
            <div class="item-cover">
              <img v-if="coverUrl(item.productImg)" :src="coverUrl(item.productImg)" alt="" />
              <span v-else>{{ $t('global.stockAlert.noImage') }}</span>
            </div>
            <div class="item-main">
              <h3 :title="item.productName">{{ item.productName }}</h3>
              <p class="item-time">
                {{ $t('global.stockAlert.alertTime') }}
                {{ formatDateTime(item.alertTime) }}
              </p>
            </div>
            <div class="item-meter">
              <div class="meter-track">
                <div
                  class="meter-fill"
                  :style="{ width: meterWidth(item) }"
                ></div>
              </div>
              <div class="meter-text">
                <span>
                  {{ $t('global.stockAlert.currentStock') }}
                  <b>{{ item.stockQty ?? 0 }}</b>
                </span>
                <span>
                  {{ $t('global.stockAlert.threshold') }}
                  {{ item.thresholdQty ?? savedThreshold }}
                </span>
              </div>
            </div>
            <div class="item-stock">
              <em>{{ item.stockQty ?? 0 }}</em>
              <small>{{ $t('global.stockAlert.left') }}</small>
            </div>
            <el-button type="warning" plain @click="goAdjust">
              {{ $t('global.stockAlert.goAdjust') }}
            </el-button>
          </article>
        </div>
        <el-empty
          v-else
          :description="$t('global.stockAlert.empty')"
        />
      </div>

      <div class="board-pager">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :current-page="pageInfo.pageNum"
          :page-size="pageInfo.pageSize"
          :total="pageInfo.total"
          @current-change="handlePageChange"
        />
      </div>
    </section>
  </div>
</template>

<script lang="ts" setup>
import { onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import { ElMessage } from 'element-plus';

import {
  getStockAlertListApi,
  saveStockAlertConfigApi,
} from '#/api';
import { $t } from '#/locales';
import { refreshStockAlertBadge } from '#/layouts/use-stock-alert-badge';
import { ensurePcStoreId, pcStoreId, useCurrentStore } from '#/store';
import { formatDateTime, resolveFileUrl } from '#/utils';

const router = useRouter();
const currentStore = useCurrentStore();
const loading = ref(false);
const saving = ref(false);
const keyword = ref('');
const thresholdQty = ref(0);
const savedThreshold = ref(0);
const list = ref<any[]>([]);
const pageInfo = reactive({
  pageNum: 1,
  pageSize: 10,
  total: 0,
});

function coverUrl(path?: string) {
  const first = String(path || '')
    .split(',')
    .map((item) => item.trim())
    .find(Boolean);
  return first ? resolveFileUrl(first) : '';
}

function meterWidth(item: any) {
  const stock = Math.max(0, Number(item.stockQty || 0));
  const threshold = Math.max(1, Number(item.thresholdQty || savedThreshold.value || 1));
  const ratio = Math.min(100, Math.round((stock / threshold) * 100));
  return `${Math.max(8, ratio)}%`;
}

async function loadList() {
  loading.value = true;
  try {
    await ensurePcStoreId();
    const storeId = pcStoreId();
    const res = await getStockAlertListApi({
      storeId: storeId || undefined,
      productName: keyword.value.trim() || undefined,
      pageNum: pageInfo.pageNum,
      pageSize: pageInfo.pageSize,
    });
    if (res.code === 200) {
      list.value = res.data?.list || [];
      pageInfo.total = Number(res.data?.total || 0);
      if (res.data?.thresholdQty !== undefined && res.data?.thresholdQty !== null) {
        savedThreshold.value = Number(res.data.thresholdQty);
        thresholdQty.value = savedThreshold.value;
      }
    } else {
      ElMessage.error(res.msg || $t('global.message.error'));
    }
  } finally {
    loading.value = false;
  }
}

async function saveThreshold() {
  if (thresholdQty.value === null || thresholdQty.value === undefined) {
    ElMessage.warning($t('global.stockAlert.thresholdRequired'));
    return;
  }
  saving.value = true;
  try {
    await ensurePcStoreId();
    const storeId = pcStoreId();
    const res = await saveStockAlertConfigApi({
      storeId: storeId || undefined,
      thresholdQty: Number(thresholdQty.value),
    });
    if (res.code === 200) {
      savedThreshold.value = Number(res.data?.thresholdQty ?? thresholdQty.value);
      ElMessage.success($t('global.message.success'));
      await loadList();
      refreshStockAlertBadge();
    } else {
      ElMessage.error(res.msg || $t('global.message.error'));
    }
  } finally {
    saving.value = false;
  }
}

function search() {
  pageInfo.pageNum = 1;
  loadList();
}

function resetSearch() {
  keyword.value = '';
  search();
}

function handlePageChange(page: number) {
  pageInfo.pageNum = page;
  loadList();
}

function goAdjust() {
  router.push('/stockInventory');
}

watch(
  () => currentStore.currentStoreId,
  () => {
    pageInfo.pageNum = 1;
    loadList();
  },
);

onMounted(() => {
  loadList();
});
</script>

<style scoped>
.stock-alert-page {
  gap: 8px;
  padding: 8px 10px 10px;
}

.alert-hero {
  display: flex;
  flex-shrink: 0;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  color: #fff;
  background:
    radial-gradient(circle at top right, rgb(255 255 255 / 18%), transparent 36%),
    linear-gradient(135deg, #c2410c 0%, #ea580c 48%, #f59e0b 100%);
  border-radius: 12px;
}

.hero-copy h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
}

.hero-desc {
  max-width: 640px;
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.45;
  opacity: 0.92;
}

.hero-setting {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  align-items: center;
  padding: 8px 10px;
  background: rgb(255 255 255 / 14%);
  border: 1px solid rgb(255 255 255 / 18%);
  border-radius: 10px;
}

.hero-setting label,
.hero-setting .unit {
  font-size: 13px;
  white-space: nowrap;
}

.alert-board {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  background: #fff;
  border: 1px solid #f1e4d8;
  border-radius: 12px;
}

.board-toolbar {
  display: flex;
  flex-shrink: 0;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-bottom: 1px solid #f6ece3;
}

.toolbar-stats,
.toolbar-search {
  display: flex;
  gap: 8px;
  align-items: center;
}

.toolbar-search .el-input {
  width: 220px;
}

.stat-chip {
  display: inline-flex;
  gap: 6px;
  align-items: baseline;
  padding: 4px 10px;
  color: #8a6a55;
  font-size: 12px;
  background: #fffaf6;
  border: 1px solid #f3e6da;
  border-radius: 999px;
}

.stat-chip b {
  color: #3f2a1d;
  font-size: 14px;
}

.stat-chip.warn b {
  color: #dc2626;
}

.board-body {
  flex: 1;
  min-height: 0;
  padding: 8px 12px;
  overflow: auto;
}

.alert-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.alert-item {
  display: grid;
  grid-template-columns: 40px minmax(160px, 1.2fr) minmax(180px, 1fr) 64px auto;
  gap: 12px;
  align-items: center;
  padding: 6px 10px;
  background: linear-gradient(180deg, #fffaf6 0%, #fff 100%);
  border: 1px solid #f3e6da;
  border-radius: 10px;
}

.item-cover {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  overflow: hidden;
  color: #b08968;
  font-size: 11px;
  background: #f8efe6;
  border-radius: 8px;
}

.item-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.item-main h3 {
  margin: 0;
  overflow: hidden;
  color: #3f2a1d;
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-time {
  margin: 2px 0 0;
  color: #9a7b66;
  font-size: 12px;
}

.meter-track {
  height: 6px;
  overflow: hidden;
  background: #f3e6da;
  border-radius: 999px;
}

.meter-fill {
  height: 100%;
  background: linear-gradient(90deg, #ef4444, #f59e0b);
  border-radius: 999px;
}

.meter-text {
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
  color: #8a6a55;
  font-size: 12px;
}

.meter-text b {
  color: #dc2626;
}

.item-stock {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}

.item-stock em {
  color: #dc2626;
  font-size: 20px;
  font-style: normal;
  font-weight: 700;
  line-height: 1;
}

.item-stock small {
  color: #9a7b66;
  font-size: 12px;
}

.board-pager {
  display: flex;
  flex-shrink: 0;
  justify-content: flex-end;
  padding: 6px 12px 8px;
}

@media (max-width: 960px) {
  .alert-hero,
  .board-toolbar,
  .toolbar-stats,
  .toolbar-search {
    flex-direction: column;
    align-items: stretch;
  }

  .alert-item {
    grid-template-columns: 40px minmax(0, 1fr) auto;
  }

  .item-meter {
    grid-column: 2 / -1;
  }
}
</style>
