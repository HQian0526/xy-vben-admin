import { computed, ref } from 'vue';

import { useUserStore } from '@vben/stores';

import { defineStore } from 'pinia';

import { getSwitchableStoresApi, switchStoreApi } from '#/api/core/user';

export interface CurrentStoreOption {
  expired?: boolean;
  storeId: string;
  storeName: string;
}

export const useCurrentStore = defineStore('current-store', () => {
  const stores = ref<CurrentStoreOption[]>([]);
  const ready = ref(false);
  const loading = ref(false);
  const loadedUserId = ref('');
  let initPromise: null | Promise<string> = null;

  const currentStoreId = computed(() => {
    const last = useUserStore().userInfo?.lastStoreId;
    return last == null || String(last).trim() === '' ? '' : String(last);
  });

  const currentStore = computed(() =>
    stores.value.find((item) => item.storeId === currentStoreId.value),
  );

  const currentStoreName = computed(
    () => currentStore.value?.storeName || '未选择店铺',
  );

  const canSwitch = computed(() => stores.value.length > 1);

  function currentUserId() {
    const id = useUserStore().userInfo?.id;
    return id == null || String(id).trim() === '' ? '' : String(id);
  }

  function identityType() {
    return Number(useUserStore().userInfo?.identityType);
  }

  function mapStores(list: any[]): CurrentStoreOption[] {
    return (list || [])
      .filter((item) => item?.storeId != null && String(item.storeId).trim() !== '')
      .map((item) => ({
        expired: Boolean(item.expired),
        storeId: String(item.storeId),
        storeName: item.storeName || String(item.storeId),
      }));
  }

  function reset() {
    stores.value = [];
    ready.value = false;
    loading.value = false;
    loadedUserId.value = '';
    initPromise = null;
  }

  async function loadStores() {
    const identity = identityType();
    if (identity !== 2 && identity !== 3) {
      stores.value = [];
      return;
    }
    const res = await getSwitchableStoresApi();
    stores.value = res.code === 200 ? mapStores(res.data || []) : [];
  }

  async function persist(storeId: string) {
    const userStore = useUserStore();
    const res = await switchStoreApi({ lastStoreId: storeId });
    if (res.code === 200 && res.data) {
      userStore.setUserInfo({
        ...userStore.userInfo,
        ...res.data,
        lastStoreId: String(storeId),
      });
      return;
    }
    if (userStore.userInfo) {
      userStore.setUserInfo({
        ...userStore.userInfo,
        lastStoreId: storeId,
      });
    }
  }

  async function init() {
    const userId = currentUserId();
    const ids = stores.value.map((item) => item.storeId);
    if (
      ready.value &&
      loadedUserId.value === userId &&
      currentStoreId.value &&
      ids.includes(currentStoreId.value)
    ) {
      return currentStoreId.value;
    }
    if (initPromise) {
      return initPromise;
    }
    initPromise = (async () => {
      loading.value = true;
      try {
        await loadStores();
        const nextIds = stores.value.map((item) => item.storeId);
        let next = currentStoreId.value;
        if (!next || !nextIds.includes(next)) {
          next = nextIds[0] || '';
        }
        if (next && next !== currentStoreId.value) {
          await persist(next);
        }
        loadedUserId.value = userId;
        ready.value = true;
        return next;
      } finally {
        loading.value = false;
        initPromise = null;
      }
    })();
    return initPromise;
  }

  async function switchTo(storeId: string) {
    const next = String(storeId || '').trim();
    if (!next || next === currentStoreId.value) {
      return currentStoreId.value;
    }
    if (!stores.value.some((item) => item.storeId === next)) {
      throw new Error('无权切换到该店铺');
    }
    await persist(next);
    return next;
  }

  return {
    canSwitch,
    currentStore,
    currentStoreId,
    currentStoreName,
    init,
    loading,
    ready,
    reset,
    stores,
    switchTo,
  };
});

export async function ensurePcStoreId() {
  return useCurrentStore().init();
}

export function pcStoreId() {
  return useCurrentStore().currentStoreId;
}
