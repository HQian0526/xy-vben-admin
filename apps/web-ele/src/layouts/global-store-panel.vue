<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';

import { usePreferences } from '@vben/preferences';
import { useUserStore } from '@vben/stores';

import { ElButton, ElDialog, ElInput, ElMessage } from 'element-plus';

import { $t } from '#/locales';
import { useCurrentStore } from '#/store';

const userStore = useUserStore();
const currentStore = useCurrentStore();
const { sidebarCollapsed } = usePreferences();

const dialogVisible = ref(false);
const keyword = ref('');
const selectedId = ref('');
const switching = ref(false);

const showPanel = computed(() => {
  const identity = Number(userStore.userInfo?.identityType);
  return identity === 2 || identity === 3;
});

const filteredStores = computed(() => {
  const q = keyword.value.trim();
  if (!q) {
    return currentStore.stores;
  }
  return currentStore.stores.filter((item) => item.storeName.includes(q));
});

const shortName = computed(() => {
  const name = currentStore.currentStoreName || '店';
  return name.slice(0, 1);
});

onMounted(() => {
  if (showPanel.value) {
    void currentStore.init();
  }
});

function openDialog() {
  if (!currentStore.canSwitch) {
    return;
  }
  selectedId.value = currentStore.currentStoreId;
  keyword.value = '';
  dialogVisible.value = true;
}

async function confirmSwitch() {
  if (!selectedId.value || selectedId.value === currentStore.currentStoreId) {
    dialogVisible.value = false;
    return;
  }
  switching.value = true;
  try {
    await currentStore.switchTo(selectedId.value);
    ElMessage.success($t('global.store.switchSuccess'));
    window.location.reload();
  } catch {
    switching.value = false;
  }
}
</script>

<template>
  <div v-if="showPanel" class="global-store-panel" :class="{ collapsed: sidebarCollapsed }">
    <button
      class="store-card"
      :class="{ switchable: currentStore.canSwitch }"
      type="button"
      :title="currentStore.currentStoreName"
      @click="openDialog"
    >
      <span class="store-badge">{{ shortName }}</span>
      <span v-if="!sidebarCollapsed" class="store-meta">
        <span class="store-label">{{ $t('global.store.currentStore') }}</span>
        <span class="store-name">{{ currentStore.currentStoreName }}</span>
        <span v-if="currentStore.currentStore?.expired" class="store-expired">
          {{ $t('global.store.expiredTag') }}
        </span>
      </span>
    </button>
    <ElButton
      v-if="!sidebarCollapsed && currentStore.canSwitch"
      class="switch-btn"
      size="small"
      type="primary"
      @click="openDialog"
    >
      {{ $t('global.store.switchStore') }}
    </ElButton>
  </div>

  <ElDialog
    v-model="dialogVisible"
    :title="$t('global.store.switchStore')"
    width="420px"
    append-to-body
  >
    <ElInput
      v-model="keyword"
      clearable
      :placeholder="$t('global.store.searchStore')"
    />
    <div class="store-list">
      <button
        v-for="item in filteredStores"
        :key="item.storeId"
        class="store-option"
        :class="{ active: item.storeId === selectedId }"
        type="button"
        @click="selectedId = item.storeId"
      >
        <span>{{ item.storeName }}</span>
        <span v-if="item.expired" class="store-expired">
          {{ $t('global.store.expiredTag') }}
        </span>
      </button>
      <p v-if="filteredStores.length === 0" class="empty-tip">
        {{ $t('global.store.noStore') }}
      </p>
    </div>
    <template #footer>
      <ElButton @click="dialogVisible = false">{{ $t('global.btn.cancel') }}</ElButton>
      <ElButton type="primary" :loading="switching" @click="confirmSwitch">
        {{ $t('global.btn.confirm') }}
      </ElButton>
    </template>
  </ElDialog>
</template>

<style scoped>
.global-store-panel {
  margin: 8px 10px 10px;
  padding: 10px;
  border: 1px solid hsl(var(--primary) / 28%);
  border-radius: 10px;
  background: linear-gradient(
    180deg,
    hsl(var(--primary) / 10%) 0%,
    hsl(var(--primary) / 18%) 100%
  );
  box-shadow: 0 2px 8px hsl(var(--primary) / 12%);
}

.global-store-panel.collapsed {
  margin: 8px 6px;
  padding: 6px;
}

.store-card {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 8px;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: default;
}

.store-card.switchable {
  cursor: pointer;
}

.store-badge {
  display: inline-flex;
  width: 32px;
  height: 32px;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: hsl(var(--primary));
  color: hsl(var(--primary-foreground));
  font-size: 14px;
  font-weight: 700;
}

.store-meta {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
}

.store-label {
  color: hsl(var(--primary));
  font-size: 12px;
  line-height: 16px;
}

.store-name {
  overflow: hidden;
  color: hsl(var(--foreground));
  font-size: 14px;
  font-weight: 700;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.store-expired {
  color: hsl(var(--destructive));
  font-size: 12px;
}

.switch-btn {
  width: 100%;
  margin-top: 8px;
}

.store-list {
  display: flex;
  max-height: 320px;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
  overflow: auto;
}

.store-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  background: hsl(var(--accent));
  color: hsl(var(--foreground));
  cursor: pointer;
}

.store-option.active {
  border-color: hsl(var(--primary));
  background: hsl(var(--primary) / 14%);
  font-weight: 700;
}

.empty-tip {
  margin: 16px 0 0;
  color: #909399;
  text-align: center;
}
</style>
