import type { MenuRecordRaw } from '@vben-core/typings';

import { onUnmounted, watch } from 'vue';

import { useAccessStore, useUserStore } from '@vben/stores';

import { getStockAlertCountApi } from '#/api';
import { ensurePcStoreId, pcStoreId, useCurrentStore } from '#/store';

const POLL_MS = 30_000;
const PARENT_NAME = '库存管理';
const CHILD_NAME = '库存告警';
const CHILD_PATH = '/stockAlert';

let pollTimer: null | ReturnType<typeof setInterval> = null;
let started = false;

function badgeText(count: number) {
  return count > 99 ? '99+' : String(count);
}

function isAlertChild(menu: MenuRecordRaw) {
  return menu.path === CHILD_PATH || menu.name === CHILD_NAME;
}

function isAlertParent(menu: MenuRecordRaw) {
  if (menu.name === PARENT_NAME) return true;
  return (menu.children || []).some((child) => isAlertChild(child));
}

function patchMenus(menus: MenuRecordRaw[], count: number): MenuRecordRaw[] {
  return (menus || []).map((item) => {
    const children = item.children ? patchMenus(item.children, count) : item.children;
    const hit = isAlertParent(item) || isAlertChild(item);
    if (!hit) {
      return children === item.children ? item : { ...item, children };
    }
    if (count > 0) {
      return {
        ...item,
        children,
        badge: badgeText(count),
        badgeType: 'normal',
        badgeVariants: 'destructive',
      };
    }
    return {
      ...item,
      children,
      badge: undefined,
      badgeType: undefined,
      badgeVariants: undefined,
    };
  });
}

export async function refreshStockAlertBadge() {
  const accessStore = useAccessStore();
  const userStore = useUserStore();
  if (!accessStore.accessToken || !accessStore.accessMenus?.length) {
    return;
  }
  const identity = Number(userStore.userInfo?.identityType);
  if (identity !== 2 && identity !== 3) {
    accessStore.setAccessMenus(patchMenus(accessStore.accessMenus, 0));
    return;
  }
  try {
    await ensurePcStoreId();
    const storeId = pcStoreId();
    const res = await getStockAlertCountApi(storeId ? { storeId } : {});
    const count = res?.code === 200 ? Number(res.data?.count || 0) : 0;
    accessStore.setAccessMenus(patchMenus(accessStore.accessMenus, count > 0 ? count : 0));
  } catch {
    // 菜单提示失败不影响正常使用
  }
}

export function useStockAlertBadge() {
  const accessStore = useAccessStore();
  const currentStore = useCurrentStore();

  function start() {
    if (started) return;
    started = true;
    refreshStockAlertBadge();
    pollTimer = setInterval(() => {
      refreshStockAlertBadge();
    }, POLL_MS);
  }

  function stop() {
    started = false;
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  watch(
    () => accessStore.isAccessChecked,
    (checked) => {
      if (checked) {
        start();
        refreshStockAlertBadge();
      } else {
        stop();
      }
    },
    { immediate: true },
  );

  watch(
    () => currentStore.currentStoreId,
    () => {
      if (accessStore.isAccessChecked) {
        refreshStockAlertBadge();
      }
    },
  );

  onUnmounted(() => {
    stop();
  });
}
