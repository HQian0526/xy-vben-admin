import type { MenuRecordRaw } from '@vben-core/typings';

import { onUnmounted, watch } from 'vue';

import { useAccessStore, useUserStore } from '@vben/stores';

import { getCatalogApplyCountApi } from '#/api';
import { ensurePcStoreId, pcStoreId, useCurrentStore } from '#/store';

const POLL_MS = 30_000;
const PARENT_NAME = '客资管理';
const CHILD_NAME = '待审核顾客';
const CHILD_PATH = '/customer-apply';

let pollTimer: null | ReturnType<typeof setInterval> = null;
let started = false;

function badgeText(count: number) {
  return count > 99 ? '99+' : String(count);
}

function isApplyChild(menu: MenuRecordRaw) {
  return menu.path === CHILD_PATH || menu.name === CHILD_NAME;
}

function isApplyParent(menu: MenuRecordRaw) {
  if (menu.name === PARENT_NAME) return true;
  return (menu.children || []).some((child) => isApplyChild(child));
}

function patchMenus(menus: MenuRecordRaw[], count: number): MenuRecordRaw[] {
  return (menus || []).map((item) => {
    const children = item.children ? patchMenus(item.children, count) : item.children;
    const hit = isApplyParent(item) || isApplyChild(item);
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

export async function refreshCatalogApplyBadge() {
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
    const res = await getCatalogApplyCountApi(storeId ? { storeId } : {});
    const count = res?.code === 200 ? Number(res.data?.count || 0) : 0;
    accessStore.setAccessMenus(patchMenus(accessStore.accessMenus, count > 0 ? count : 0));
  } catch {
    // 菜单提示失败不影响正常使用
  }
}

export function useCatalogApplyBadge() {
  const accessStore = useAccessStore();
  const currentStore = useCurrentStore();

  function start() {
    if (started) return;
    started = true;
    refreshCatalogApplyBadge();
    pollTimer = setInterval(() => {
      refreshCatalogApplyBadge();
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
        refreshCatalogApplyBadge();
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
        refreshCatalogApplyBadge();
      }
    },
  );

  onUnmounted(() => {
    stop();
  });
}
