import { getStoreListApi } from '#/api';
import { ensurePcStoreId, pcStoreId } from '#/store';

function flagOn(value: any, fallback: boolean) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }
  return Number(value) === 1;
}

/** 当前门店是否接入储值：需同时开启支付和储值。 */
export async function loadStoreRechargeEnabled() {
  await ensurePcStoreId();
  const storeId = pcStoreId();
  if (!storeId) {
    return false;
  }
  try {
    const res = await getStoreListApi({
      storeId,
      pageNum: 1,
      pageSize: 1,
    });
    if (res.code !== 200) {
      return false;
    }
    const store = (res.data?.list || [])[0];
    if (!store) {
      return false;
    }
    return flagOn(store.enablePay, true) && flagOn(store.enableRecharge, true);
  } catch {
    return false;
  }
}

export const RECHARGE_MENU_NAMES = ['StoreMemberVerify', 'StoreVerifyLog'];
export const RECHARGE_MENU_PATHS = ['/store-member', '/verify-log'];

export function filterRechargeMenus(menus: any[]): any[] {
  return (menus || [])
    .map((item) => {
      const children = item?.children ? filterRechargeMenus(item.children) : item?.children;
      return children === item?.children ? item : { ...item, children };
    })
    .filter((item) => {
      const name = String(item?.name || '');
      const path = String(item?.path || '');
      return !RECHARGE_MENU_NAMES.includes(name) && !RECHARGE_MENU_PATHS.includes(path);
    });
}
