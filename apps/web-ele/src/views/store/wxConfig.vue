<!-- eslint-disable vue/no-unused-refs -->
<!-- eslint-disable no-console -->
<script lang="ts" setup>
import { computed, onMounted, reactive, ref } from 'vue';

import { useAccessStore, useUserStore } from '@vben/stores';
import { QuestionFilled } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { UploadProps } from 'element-plus';

import {
  activateStoreSqbApi,
  getStoreWxConfigApi,
  getStoreWxConfigListApi,
  getStorePrinterApi,
  saveStoreMiniappUiApi,
  saveStoreWxConfigApi,
} from '#/api';
import Table from '#/components/table/index.vue';
import { $t } from '#/locales';
import { ensurePcStoreId, pcStoreId } from '#/store';
import { resolveFileUrl, toRelativeFilePath } from '#/utils';

const userStore = useUserStore();
const accessStore = useAccessStore();
const isAdmin = computed(() => Number(userStore.userInfo?.identityType) === 3);
const uploadHeaders = computed(() => ({
  Authorization: accessStore.accessToken
    ? `Bearer ${accessStore.accessToken}`
    : '',
}));
const shareImageList = ref<any[]>([]);

const isLoading = ref(false);
const saving = ref(false);
const activating = ref(false);
const allRows = ref<any[]>([]);
const list = reactive<any[]>([]);
const dialogVisible = ref(false);
const uiDialogVisible = ref(false);
const uiSaving = ref(false);
const uiTab = ref('basic');
const form = reactive({
  storeId: '',
  storeName: '',
  enabled: 1,
  appId: '',
  appSecret: '',
  mchId: '',
  apiV3Key: '',
  merchantSerialNumber: '',
  privateKey: '',
  publicKey: '',
  publicKeyId: '',
  notifyUrl: '',
  refundNotifyUrl: '',
  payProvider: 'platform',
  sqbVendorSn: '',
  sqbVendorKey: '',
  sqbAppId: '',
  sqbActivateCode: '',
  sqbDeviceId: '',
  sqbTerminalSn: '',
  sqbTerminalKey: '',
  sqbNotifyPublicKey: '',
  sqbPluginVersion: '',
  sqbWxAppId: '',
  sqbOperator: '',
  sqbHalfAppId: '',
  sqbHalfAppKey: '',
  sqbHalfAppCode: '',
  sqbHalfMerchantId: '',
  sqbHalfMerchantUserId: '',
  sqbHalfRole: '',
  sqbHalfMerchantSn: '',
  sqbHalfMallSn: '',
  sqbHalfSignature: '',
  sqbHalfMallName: '',
  sqbHalfNotifyPublicKey: '',
  hasAppSecret: false,
  hasApiV3Key: false,
  hasPrivateKey: false,
  hasPublicKey: false,
  miniappReady: false,
  payReady: false,
  platformFallback: true,
});
const sqbActivated = computed(
  () => !!form.sqbTerminalSn.trim() && !!form.sqbTerminalKey.trim(),
);
const isSqbProvider = computed(
  () => form.payProvider === 'sqb' || form.payProvider === 'sqb_mini',
);
const uiForm = reactive({
  storeId: '',
  storeName: '',
  miniappType: 1,
  showStock: 1,
  showAddress: 1,
  showQuantity: 1,
  showCart: 1,
  enablePay: 1,
  enableRecharge: 1,
  enableCod: 0,
  enablePoints: 0,
  enableCatalogGuard: 0,
  orderBtnText: '立即购买',
  homeTabText: '逛店',
  listBtnText: '预定',
  showSaleNum: 1,
  showDeliveryFee: 1,
  themeCode: 'teal',
  shareTitle: '',
  shareImage: '',
  orderPrintType: 1,
  autoPrintOrder: 0,
  tabItems: [
    { key: 'mall', text: '逛店', on: 1, required: true },
    { key: 'intro', text: '本店介绍', on: 1, required: false },
    { key: 'order', text: '订单', on: 1, required: false },
    { key: 'mine', text: '我的', on: 1, required: true },
    { key: 'cart', text: '购物车', on: 0, required: false },
  ],
});

const THEME_OPTIONS = [
  { code: 'teal', name: '青柠', hint: '通用、茶饮、生鲜', color: '#00a896' },
  { code: 'orange', name: '暖橙', hint: '美业、烘焙、轻食', color: '#e67e22' },
  { code: 'apricot', name: '暖橘', hint: '宠物、烘焙、轻食', color: '#e07a3d' },
  { code: 'red', name: '朱红', hint: '餐饮、零售', color: '#c94c4c' },
  { code: 'blue', name: '晴空', hint: '社区、预约、服务', color: '#2f7dd1' },
  { code: 'coffee', name: '岩茶', hint: '咖啡、中式、轻奢', color: '#7a5c4a' },
];
const CUSTOM_THEME_FALLBACK = '#00a896';

function parseHexColor(raw: string) {
  const value = String(raw || '').trim().toLowerCase();
  if (/^#?[0-9a-f]{3}$/.test(value)) {
    const hex = value.replace('#', '');
    return `#${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`;
  }
  if (/^#?[0-9a-f]{6}$/.test(value)) {
    return `#${value.replace('#', '')}`;
  }
  if (/^#?[0-9a-f]{8}$/.test(value)) {
    return `#${value.replace('#', '').slice(0, 6)}`;
  }
  return '';
}

function normalizeThemeCode(code: string) {
  const key = String(code || '').trim().toLowerCase();
  if (THEME_OPTIONS.some((item) => item.code === key)) {
    return key;
  }
  return parseHexColor(key) || 'teal';
}

function isCustomThemeCode(code: string) {
  return Boolean(parseHexColor(code));
}

const customHexDraft = ref(CUSTOM_THEME_FALLBACK);
const themeIsCustom = computed(() => isCustomThemeCode(uiForm.themeCode));
const customSwatch = computed(
  () => parseHexColor(uiForm.themeCode) || parseHexColor(customHexDraft.value) || CUSTOM_THEME_FALLBACK,
);

function selectPresetTheme(code: string) {
  uiForm.themeCode = code;
}

function selectCustomTheme() {
  const hex =
    parseHexColor(uiForm.themeCode) ||
    parseHexColor(customHexDraft.value) ||
    CUSTOM_THEME_FALLBACK;
  customHexDraft.value = hex;
  uiForm.themeCode = hex;
}

function applyCustomHex(value: string) {
  const hex = parseHexColor(value);
  if (!hex) {
    return;
  }
  customHexDraft.value = hex;
  uiForm.themeCode = hex;
}

function mallUiPreset() {
  return {
    miniappType: 1,
    showStock: 1,
    showAddress: 1,
    showQuantity: 1,
    showCart: 1,
    showSaleNum: 1,
    showDeliveryFee: 1,
    orderBtnText: '立即购买',
    homeTabText: '逛店',
    listBtnText: '预定',
  };
}

function bookingUiPreset() {
  return {
    miniappType: 2,
    showStock: 0,
    showAddress: 0,
    showQuantity: 0,
    showCart: 0,
    showSaleNum: 0,
    showDeliveryFee: 0,
    orderBtnText: '立即预约',
    homeTabText: '预约',
    listBtnText: '预定',
  };
}

const TAB_CATALOG = [
  { key: 'featured', text: '首页', on: 0, required: false },
  { key: 'mall', text: '逛店', on: 1, required: true },
  { key: 'intro', text: '本店介绍', on: 1, required: false },
  { key: 'order', text: '订单', on: 1, required: false },
  { key: 'mine', text: '我的', on: 1, required: true },
  { key: 'cart', text: '购物车', on: 0, required: false },
];
const TAB_BAR_MAX = 5;

function defaultTabItems(homeText: string) {
  const home = String(homeText || '逛店').trim().slice(0, 4) || '逛店';
  return TAB_CATALOG.map((item) => ({
    ...item,
    text: item.key === 'mall' ? home : item.text,
  }));
}

function parseTabItems(raw: unknown, homeText: string) {
  let parsed: any[] | null = null;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  } else if (Array.isArray(raw)) {
    parsed = raw;
  }
  if (!parsed?.length) {
    return defaultTabItems(homeText);
  }
  const baseByKey = new Map(TAB_CATALOG.map((item) => [item.key, item]));
  const used = new Set<string>();
  const rows: Array<{ key: string; text: string; on: number; required: boolean }> = [];
  parsed.forEach((item) => {
    const key = String(item?.key || '');
    const base = baseByKey.get(key);
    if (!base || used.has(key)) return;
    used.add(key);
    const fallback = key === 'mall' ? homeText || base.text : base.text;
    const text = String(item?.text || fallback).trim().slice(0, 4) || fallback;
    rows.push({
      key,
      text,
      on: base.required || Number(item?.on) === 1 ? 1 : 0,
      required: base.required,
    });
  });
  TAB_CATALOG.forEach((base) => {
    if (used.has(base.key)) return;
    const fallback = base.key === 'mall' ? String(homeText || base.text).trim().slice(0, 4) || base.text : base.text;
    const row = {
      key: base.key,
      text: fallback,
      on: base.required ? 1 : 0,
      required: base.required,
    };
    if (base.key === 'featured') rows.unshift(row);
    else rows.push(row);
  });
  let enabled = rows.filter((item) => item.on === 1).length;
  for (let i = rows.length - 1; i >= 0 && enabled > TAB_BAR_MAX; i -= 1) {
    const row = rows[i];
    if (!row || row.required || row.on !== 1) continue;
    row.on = 0;
    enabled -= 1;
  }
  return rows;
}

const tableConfig = reactive({
  list: [
    // {
    //   prop: 'storeName',
    //   label: $t('global.wxConfig.storeName'),
    //   minWidth: '140px',
    // },
    {
      prop: 'appId',
      label: $t('global.wxConfig.appId'),
      minWidth: '160px',
    },
    {
      prop: 'mchId',
      label: $t('global.wxConfig.mchId'),
      minWidth: '140px',
    },
    {
      prop: 'modeLabel',
      label: $t('global.wxConfig.mode'),
      width: '120px',
    },
    {
      prop: 'miniappLabel',
      label: $t('global.wxConfig.miniapp'),
      width: '110px',
    },
    {
      prop: 'payLabel',
      label: $t('global.wxConfig.pay'),
      width: '180px',
    },
    {
      prop: 'operation',
      label: $t('global.operation'),
      fixed: 'right',
          width: '300px',
      operations: [
        {
          type: 'primary',
          label: $t('global.wxConfig.payConfig'),
          isShow: () => true,
        },
        {
          type: 'success',
          label: $t('global.wxConfig.miniappUi'),
          isShow: () => true,
        },
      ],
    },
  ],
});

function mapRow(item: any) {
  const platform = item.platformFallback !== false && !item.payReady;
  return {
    ...item,
    modeLabel: platform
      ? $t('global.wxConfig.platform')
      : $t('global.wxConfig.buyout'),
    miniappLabel: item.miniappReady
      ? $t('global.wxConfig.ready')
      : $t('global.wxConfig.notReady'),
    payLabel:
      item.payProvider === 'sqb' || item.payProvider === 'sqb_mini' || item.payProvider === 'sqb_half'
        ? Number(item.enabled) === 1
          ? item.payProvider === 'sqb_half'
            ? $t('global.wxConfig.payProviderSqbHalf')
            : item.payProvider === 'sqb_mini'
              ? $t('global.wxConfig.payProviderSqbMini')
              : $t('global.wxConfig.payProviderSqb')
          : item.payProvider === 'sqb_half'
            ? $t('global.wxConfig.payProviderSqbHalfDisabled')
            : item.payProvider === 'sqb_mini'
              ? $t('global.wxConfig.payProviderSqbMiniDisabled')
              : $t('global.wxConfig.payProviderSqbDisabled')
        : item.payProvider === 'wechat'
          ? item.payReady
            ? $t('global.wxConfig.ready')
            : $t('global.wxConfig.notReady')
          : $t('global.wxConfig.payProviderPlatform'),
  };
}

function applyFilter() {
  const id = pcStoreId();
  const rows = allRows.value.filter((item) => {
    if (!id) {
      return true;
    }
    return String(item.storeId) === id;
  });
  list.splice(0, list.length, ...rows);
}

const getList = async () => {
  if (!isAdmin.value) {
    allRows.value = [];
    list.splice(0, list.length);
    return;
  }
  isLoading.value = true;
  try {
    const res = await getStoreWxConfigListApi();
    if (res.code === 200) {
      allRows.value = (res.data || []).map((item: any) => mapRow(item));
      applyFilter();
    } else {
      ElMessage.error(res.msg || $t('global.message.searchError'));
    }
  } catch (error) {
    console.log(error);
  } finally {
    isLoading.value = false;
  }
};

function fillForm(detail: any) {
  form.storeId = detail.storeId == null ? '' : String(detail.storeId);
  form.storeName = detail.storeName || '';
  const configured =
    detail.payProvider === 'wechat' ||
    detail.payProvider === 'sqb' ||
    detail.payProvider === 'sqb_mini' ||
    detail.payProvider === 'sqb_half';
  form.enabled = Number(detail.enabled) === 1 ? 1 : configured ? 0 : 1;
  form.appId = detail.appId || '';
  form.appSecret = detail.appSecret || '';
  form.mchId = detail.mchId || '';
  form.apiV3Key = detail.apiV3Key || '';
  form.merchantSerialNumber = detail.merchantSerialNumber || '';
  form.privateKey = detail.privateKey || '';
  form.publicKey = detail.publicKey || '';
  form.publicKeyId = detail.publicKeyId || '';
  form.notifyUrl = detail.notifyUrl || '';
  form.refundNotifyUrl = detail.refundNotifyUrl || '';
  form.payProvider =
    detail.payProvider === 'wechat' ||
    detail.payProvider === 'sqb' ||
    detail.payProvider === 'sqb_mini' ||
    detail.payProvider === 'sqb_half'
      ? detail.payProvider
      : 'platform';
  form.sqbVendorSn = detail.sqbVendorSn || '';
  form.sqbVendorKey = detail.sqbVendorKey || '';
  form.sqbAppId = detail.sqbAppId || '';
  form.sqbActivateCode = detail.sqbActivateCode || '';
  form.sqbDeviceId = detail.sqbDeviceId || '';
  form.sqbTerminalSn = detail.sqbTerminalSn || '';
  form.sqbTerminalKey = detail.sqbTerminalKey || '';
  form.sqbNotifyPublicKey = detail.sqbNotifyPublicKey || '';
  form.sqbPluginVersion = detail.sqbPluginVersion || '';
  form.sqbWxAppId = detail.sqbWxAppId || '';
  form.sqbOperator = detail.sqbOperator || '';
  form.sqbHalfAppId = detail.sqbHalfAppId || '';
  form.sqbHalfAppKey = detail.sqbHalfAppKey || '';
  form.sqbHalfAppCode = detail.sqbHalfAppCode || '';
  form.sqbHalfMerchantId = detail.sqbHalfMerchantId || '';
  form.sqbHalfMerchantUserId = detail.sqbHalfMerchantUserId || '';
  form.sqbHalfRole = detail.sqbHalfRole || '';
  form.sqbHalfMerchantSn = detail.sqbHalfMerchantSn || '';
  form.sqbHalfMallSn = detail.sqbHalfMallSn || '';
  form.sqbHalfSignature = detail.sqbHalfSignature || '';
  form.sqbHalfMallName = detail.sqbHalfMallName || '';
  form.sqbHalfNotifyPublicKey = detail.sqbHalfNotifyPublicKey || '';
  form.hasAppSecret = !!detail.hasAppSecret;
  form.hasApiV3Key = !!detail.hasApiV3Key;
  form.hasPrivateKey = !!detail.hasPrivateKey;
  form.hasPublicKey = !!detail.hasPublicKey;
  form.miniappReady = !!detail.miniappReady;
  form.payReady = !!detail.payReady;
  form.platformFallback = detail.platformFallback !== false;
}

function fillUiForm(detail: any) {
  const type = Number(detail.miniappType) === 2 ? 2 : 1;
  const preset = type === 2 ? bookingUiPreset() : mallUiPreset();
  uiForm.storeId = detail.storeId == null ? '' : String(detail.storeId);
  uiForm.storeName = detail.storeName || '';
  uiForm.miniappType = type;
  uiForm.showStock = detail.showStock == null ? preset.showStock : Number(detail.showStock) === 1 ? 1 : 0;
  uiForm.showAddress = detail.showAddress == null ? preset.showAddress : Number(detail.showAddress) === 1 ? 1 : 0;
  uiForm.showQuantity = detail.showQuantity == null ? preset.showQuantity : Number(detail.showQuantity) === 1 ? 1 : 0;
  uiForm.showCart = detail.showCart == null ? preset.showCart : Number(detail.showCart) === 1 ? 1 : 0;
  uiForm.showSaleNum = detail.showSaleNum == null ? preset.showSaleNum : Number(detail.showSaleNum) === 1 ? 1 : 0;
  uiForm.showDeliveryFee = detail.showDeliveryFee == null ? preset.showDeliveryFee : Number(detail.showDeliveryFee) === 1 ? 1 : 0;
  uiForm.enablePay = detail.enablePay == null ? 1 : Number(detail.enablePay) === 1 ? 1 : 0;
  // 未接入支付时储值无意义，按关闭展示
  const payOn = Number(uiForm.enablePay) === 1;
  let rechargeSaved = 1;
  if (
    detail.enableRecharge !== null &&
    detail.enableRecharge !== undefined &&
    Number(detail.enableRecharge) !== 1
  ) {
    rechargeSaved = 0;
  }
  uiForm.enableRecharge = payOn ? rechargeSaved : 0;
  uiForm.enableCod = payOn && Number(detail.enableCod) === 1 ? 1 : 0;
  uiForm.enablePoints = Number(detail.enablePoints) === 1 ? 1 : 0;
  uiForm.enableCatalogGuard = Number(detail.enableCatalogGuard) === 1 ? 1 : 0;
  uiForm.orderBtnText = String(detail.orderBtnText || preset.orderBtnText).trim() || preset.orderBtnText;
  uiForm.homeTabText = String(detail.homeTabText || preset.homeTabText).trim() || preset.homeTabText;
  uiForm.tabItems = parseTabItems(detail.tabBarConfig, uiForm.homeTabText);
  const mallTab = uiForm.tabItems.find((item) => item.key === 'mall');
  if (mallTab?.text) {
    uiForm.homeTabText = mallTab.text;
  }
  uiForm.listBtnText = String(detail.listBtnText || preset.listBtnText).trim() || preset.listBtnText;
  uiForm.themeCode = normalizeThemeCode(String(detail.themeCode || 'teal'));
  if (isCustomThemeCode(uiForm.themeCode)) {
    customHexDraft.value = uiForm.themeCode;
  }
  uiForm.shareTitle = String(detail.shareTitle || '').trim();
  uiForm.shareImage = String(detail.shareImage || '').trim();
  shareImageList.value = uiForm.shareImage
    ? [{ name: 'share-poster', url: resolveFileUrl(uiForm.shareImage) }]
    : [];
  uiForm.orderPrintType = Number(detail.orderPrintType) === 2 ? 2 : 1;
  uiForm.autoPrintOrder = Number(detail.autoPrintOrder) === 1 ? 1 : 0;
}

const beforeShareUpload: UploadProps['beforeUpload'] = (file) => {
  const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(file.name);
  const isLt20M = file.size / 1024 / 1024 < 20;
  if (!isImage) {
    ElMessage.error($t('global.file.onlyImage'));
    return false;
  }
  if (!isLt20M) {
    ElMessage.error($t('global.file.limitSize'));
    return false;
  }
  return true;
};

const handleShareUploadSuccess: UploadProps['onSuccess'] = (response: any, file) => {
  if (response?.code === 200 && response.data) {
    const path = toRelativeFilePath(response.data);
    uiForm.shareImage = path;
    file.url = resolveFileUrl(path);
    ElMessage.success($t('global.file.uploadSuccess'));
    return;
  }
  shareImageList.value = [];
  uiForm.shareImage = '';
  ElMessage.error(response?.msg || $t('global.file.uploadError'));
};

const handleShareUploadRemove = () => {
  uiForm.shareImage = '';
  shareImageList.value = [];
};

async function onAutoPrintChange(value: string | number | boolean) {
  if (Number(value) !== 1) {
    return;
  }
  try {
    const res = await getStorePrinterApi(uiForm.storeId);
    const printerSn = String(res?.data?.printerSn || '').trim();
    if (res.code !== 200 || !printerSn) {
      uiForm.autoPrintOrder = 0;
      ElMessage.warning($t('global.wxConfig.printerMissing'));
    }
  } catch (error) {
    console.log(error);
    uiForm.autoPrintOrder = 0;
    ElMessage.warning($t('global.wxConfig.printerMissing'));
  }
}

/**
 * 关闭支付时储值没有意义，联动关闭。
 * 若原本开着储值，同样要提醒会员余额将不可用。
 */
const onEnablePayChange = async (value: any) => {
  if (Number(value) === 1) {
    return;
  }
  const rechargeWasOn = Number(uiForm.enableRecharge) === 1;
  uiForm.enableRecharge = 0;
  uiForm.enableCod = 0;
  if (!rechargeWasOn) {
    return;
  }
  try {
    await ElMessageBox.confirm(
      $t('global.wxConfig.confirmDisableRecharge'),
      $t('global.tip'),
      {
        type: 'warning',
        confirmButtonText: $t('global.btn.confirm'),
        cancelButtonText: $t('global.btn.cancel'),
      },
    );
  } catch {
    // 用户取消：支付与储值一并恢复
    uiForm.enablePay = 1;
    uiForm.enableRecharge = 1;
  }
};

/**
 * 关闭储值前二次确认：提醒关闭后所有储值会员的余额将无法使用。
 * 取消时把开关恢复为开启。
 */
const onEnableRechargeChange = async (value: any) => {
  if (Number(value) === 1) {
    return;
  }
  try {
    await ElMessageBox.confirm(
      $t('global.wxConfig.confirmDisableRecharge'),
      $t('global.tip'),
      {
        type: 'warning',
        confirmButtonText: $t('global.btn.confirm'),
        cancelButtonText: $t('global.btn.cancel'),
      },
    );
  } catch {
    // 用户取消：恢复开关
    uiForm.enableRecharge = 1;
  }
};

const onMiniappTypeChange = (value: number) => {
  const preset = Number(value) === 2 ? bookingUiPreset() : mallUiPreset();
  Object.assign(uiForm, preset, {
    storeId: uiForm.storeId,
    storeName: uiForm.storeName,
    enablePay: uiForm.enablePay,
    listBtnText: uiForm.listBtnText || preset.listBtnText,
    themeCode: uiForm.themeCode,
    tabItems: uiForm.tabItems,
  });
  const mallTab = uiForm.tabItems.find((item) => item.key === 'mall');
  if (mallTab) {
    mallTab.text = preset.homeTabText;
  }
};

const onTabCheck = (item: { key: string; on: number; required: boolean }, checked: boolean) => {
  if (item.required) return;
  if (checked) {
    const enabled = uiForm.tabItems.filter((row) => row.on === 1).length;
    if (enabled >= TAB_BAR_MAX) {
      ElMessage.warning($t('global.wxConfig.tabBarLimit'));
      return;
    }
    item.on = 1;
    return;
  }
  item.on = 0;
};

const moveTab = (index: number, delta: number) => {
  const next = index + delta;
  if (next < 0 || next >= uiForm.tabItems.length) return;
  const rows = uiForm.tabItems;
  const current = rows[index];
  if (!current) return;
  rows.splice(index, 1);
  rows.splice(next, 0, current);
};

const openEdit = async (row: any) => {
  try {
    const res = await getStoreWxConfigApi(row.storeId);
    if (res.code !== 200) {
      ElMessage.error(res.msg || $t('global.message.searchError'));
      return;
    }
    fillForm(res.data || row);
    dialogVisible.value = true;
  } catch (error) {
    console.log(error);
  }
};

const openUi = async (row: any) => {
  try {
    const res = await getStoreWxConfigApi(row.storeId);
    if (res.code !== 200) {
      ElMessage.error(res.msg || $t('global.message.searchError'));
      return;
    }
    fillUiForm(res.data || row);
    uiTab.value = 'basic';
    uiDialogVisible.value = true;
  } catch (error) {
    console.log(error);
  }
};

const handleClick = (row: any, label: string) => {
  if (label === $t('global.wxConfig.payConfig')) {
    openEdit(row);
    return;
  }
  if (label === $t('global.wxConfig.miniappUi')) {
    openUi(row);
  }
};

const confirmUiDialog = async () => {
  if (!uiForm.storeId) {
    ElMessage.error(
      $t('global.pleaseSelect') + $t('global.wxConfig.storeName'),
    );
    return;
  }
  if (uiForm.miniappType !== 1 && uiForm.miniappType !== 2) {
    ElMessage.error($t('global.wxConfig.typeRequired'));
    return;
  }
  const orderBtnText = String(uiForm.orderBtnText || '').trim();
  if (!orderBtnText) {
    ElMessage.error(
      $t('global.pleaseEnter') + $t('global.wxConfig.orderBtnText'),
    );
    return;
  }
  const tabItems = uiForm.tabItems.map((item) => ({
    key: item.key,
    text: String(item.text || '').trim().slice(0, 4),
    on: item.required || item.on === 1 ? 1 : 0,
  }));
  if (tabItems.some((item) => !item.text)) {
    ElMessage.error($t('global.wxConfig.tabBarNameRequired'));
    return;
  }
  const enabledCount = tabItems.filter((item) => item.on === 1).length;
  if (enabledCount > TAB_BAR_MAX) {
    ElMessage.warning($t('global.wxConfig.tabBarLimit'));
    return;
  }
  const homeTabText = tabItems.find((item) => item.key === 'mall')?.text || '';
  if (!homeTabText) {
    ElMessage.error($t('global.wxConfig.tabBarNameRequired'));
    return;
  }
  const listBtnText = String(uiForm.listBtnText || '').trim();
  if (!listBtnText) {
    ElMessage.error(
      $t('global.pleaseEnter') + $t('global.wxConfig.listBtnText'),
    );
    return;
  }
  if (themeIsCustom.value) {
    const hex = parseHexColor(customHexDraft.value);
    if (!hex) {
      ElMessage.error($t('global.wxConfig.invalidThemeColor'));
      return;
    }
    uiForm.themeCode = hex;
  }
  uiSaving.value = true;
  try {
    const res = await saveStoreMiniappUiApi({
      storeId: uiForm.storeId,
      miniappType: Number(uiForm.miniappType),
      showStock: Number(uiForm.showStock),
      showAddress: Number(uiForm.showAddress),
      showQuantity: Number(uiForm.showQuantity),
      showCart: Number(uiForm.showCart),
      showSaleNum: Number(uiForm.showSaleNum),
      showDeliveryFee: Number(uiForm.showDeliveryFee),
      enablePay: Number(uiForm.enablePay),
      enableRecharge: Number(uiForm.enablePay) === 1 ? Number(uiForm.enableRecharge) : 0,
      enableCod: Number(uiForm.enablePay) === 1 ? Number(uiForm.enableCod) : 0,
      enablePoints: Number(uiForm.enablePoints) === 1 ? 1 : 0,
      enableCatalogGuard: Number(uiForm.enableCatalogGuard) === 1 ? 1 : 0,
      orderBtnText,
      homeTabText,
      tabBarConfig: JSON.stringify(tabItems),
      listBtnText,
      themeCode: normalizeThemeCode(uiForm.themeCode),
      shareTitle: String(uiForm.shareTitle || '').trim().slice(0, 32),
      shareImage: String(uiForm.shareImage || '').trim(),
      orderPrintType: Number(uiForm.orderPrintType) === 2 ? 2 : 1,
      autoPrintOrder: Number(uiForm.autoPrintOrder) === 1 ? 1 : 0,
    });
    if (res.code === 200) {
      ElMessage.success($t('global.message.success'));
      uiDialogVisible.value = false;
      await getList();
    } else {
      ElMessage.error(res.msg || $t('global.message.error'));
    }
  } catch (error) {
    console.log(error);
  } finally {
    uiSaving.value = false;
  }
};

const activateSqb = async () => {
  if (!form.storeId) {
    ElMessage.error($t('global.pleaseSelect') + $t('global.wxConfig.storeName'));
    return;
  }
  if (sqbActivated.value) {
    return;
  }
  if (
    !form.sqbVendorSn.trim() ||
    !form.sqbVendorKey.trim() ||
    !form.sqbAppId.trim() ||
    !form.sqbActivateCode.trim()
  ) {
    ElMessage.error($t('global.wxConfig.sqbActivateNeed'));
    return;
  }
  form.enabled = 1;
  activating.value = true;
  try {
    const res = await activateStoreSqbApi({
      storeId: form.storeId,
      enabled: 1,
      payProvider: form.payProvider === 'sqb_mini' ? 'sqb_mini' : 'sqb',
      sqbVendorSn: form.sqbVendorSn.trim(),
      sqbVendorKey: form.sqbVendorKey.trim(),
      sqbAppId: form.sqbAppId.trim(),
      sqbActivateCode: form.sqbActivateCode.trim(),
      sqbDeviceId: form.sqbDeviceId.trim(),
      sqbNotifyPublicKey: form.sqbNotifyPublicKey,
      sqbPluginVersion: form.sqbPluginVersion.trim(),
      sqbWxAppId: form.sqbWxAppId.trim(),
      sqbOperator: form.sqbOperator.trim(),
    });
    if (res.code === 200) {
      fillForm(res.data || {});
      ElMessage.success($t('global.wxConfig.sqbActivateSuccess'));
      await getList();
    } else {
      ElMessage.error(res.msg || $t('global.message.error'));
    }
  } catch (error) {
    console.log(error);
  } finally {
    activating.value = false;
  }
};

const onPayProviderChange = (provider: string | number | boolean | undefined) => {
  if (
    provider === 'wechat' ||
    provider === 'sqb' ||
    provider === 'sqb_mini' ||
    provider === 'sqb_half'
  ) {
    form.enabled = 1;
  }
  if (provider === 'sqb_mini' && !form.sqbWxAppId.trim()) {
    form.sqbWxAppId = 'wxc3259a872d7605fd';
  }
};

const confirmDialog = async () => {
  if (!form.storeId) {
    ElMessage.error(
      $t('global.pleaseSelect') + $t('global.wxConfig.storeName'),
    );
    return;
  }
  saving.value = true;
  try {
    const payProvider =
      form.payProvider === 'wechat' ||
      form.payProvider === 'sqb' ||
      form.payProvider === 'sqb_mini' ||
      form.payProvider === 'sqb_half'
        ? form.payProvider
        : 'platform';
    const wechat = payProvider === 'wechat';
    const sqb = payProvider === 'sqb' || payProvider === 'sqb_mini';
    const half = payProvider === 'sqb_half';
    const res = await saveStoreWxConfigApi({
      storeId: form.storeId,
      enabled: Number(form.enabled),
      payProvider,
      appId: wechat ? form.appId.trim() : '',
      appSecret: wechat ? form.appSecret : '',
      mchId: wechat ? form.mchId.trim() : '',
      apiV3Key: wechat ? form.apiV3Key : '',
      merchantSerialNumber: wechat ? form.merchantSerialNumber.trim() : '',
      privateKey: wechat ? form.privateKey : '',
      publicKey: wechat ? form.publicKey : '',
      publicKeyId: wechat ? form.publicKeyId.trim() : '',
      notifyUrl: wechat ? form.notifyUrl.trim() : '',
      refundNotifyUrl: wechat ? form.refundNotifyUrl.trim() : '',
      sqbVendorSn: sqb ? form.sqbVendorSn.trim() : '',
      sqbVendorKey: sqb ? form.sqbVendorKey : '',
      sqbAppId: sqb ? form.sqbAppId.trim() : '',
      sqbActivateCode: sqb ? form.sqbActivateCode : '',
      sqbDeviceId: sqb ? form.sqbDeviceId.trim() : '',
      sqbTerminalSn: sqb ? form.sqbTerminalSn.trim() : '',
      sqbTerminalKey: sqb ? form.sqbTerminalKey : '',
      sqbNotifyPublicKey: sqb ? form.sqbNotifyPublicKey : '',
      sqbPluginVersion: sqb ? form.sqbPluginVersion.trim() : '',
      sqbWxAppId: sqb ? form.sqbWxAppId.trim() : '',
      sqbOperator: sqb ? form.sqbOperator.trim() : '',
      sqbHalfAppId: half ? form.sqbHalfAppId.trim() : '',
      sqbHalfAppKey: half ? form.sqbHalfAppKey.trim() : '',
      sqbHalfAppCode: half ? form.sqbHalfAppCode.trim() : '',
      sqbHalfMerchantId: half ? form.sqbHalfMerchantId.trim() : '',
      sqbHalfMerchantUserId: half ? form.sqbHalfMerchantUserId.trim() : '',
      sqbHalfRole: half ? form.sqbHalfRole.trim() : '',
      sqbHalfMerchantSn: half ? form.sqbHalfMerchantSn.trim() : '',
      sqbHalfMallSn: half ? form.sqbHalfMallSn.trim() : '',
      sqbHalfSignature: half ? form.sqbHalfSignature.trim() : '',
      sqbHalfMallName: half ? form.sqbHalfMallName.trim() : '',
      sqbHalfNotifyPublicKey: half ? form.sqbHalfNotifyPublicKey.trim() : '',
    });
    if (res.code === 200) {
      ElMessage.success($t('global.message.success'));
      dialogVisible.value = false;
      await getList();
    } else {
      ElMessage.error(res.msg || $t('global.message.error'));
    }
  } catch (error) {
    console.log(error);
  } finally {
    saving.value = false;
  }
};

onMounted(async () => {
  await ensurePcStoreId();
  getList();
});
</script>

<template>
  <div v-loading="isLoading" class="pd5">
    <el-alert v-if="!isAdmin" type="warning" :closable="false" show-icon class="mb-3"
      :title="$t('global.wxConfig.adminOnly')" />
    <el-alert type="info" :closable="false" show-icon class="mb-3" :title="$t('global.wxConfig.tip')" />
    <el-card class="table-box mgt5">
      <Table :table-config="tableConfig" :list="list" :total="list.length" :pagination="false" :fill="true"
        @handle-click="handleClick" />
    </el-card>

    <el-dialog v-model="dialogVisible" :title="$t('global.wxConfig.dialogTitle')" width="800px" append-to-body
      :close-on-click-modal="false">
      <el-form label-width="160px">
        <el-form-item :label="$t('global.wxConfig.storeName')">
          <span>{{ form.storeName }}</span>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.enabled')">
          <el-switch v-model="form.enabled" :active-value="1" :inactive-value="0" />
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.payProvider')">
          <el-radio-group v-model="form.payProvider" class="pay-provider-group" @change="onPayProviderChange">
            <el-radio :value="'platform'">{{ $t('global.wxConfig.payProviderPlatform') }}</el-radio>
            <el-radio :value="'wechat'">{{ $t('global.wxConfig.payProviderWechat') }}</el-radio>
            <el-radio :value="'sqb'">{{ $t('global.wxConfig.payProviderSqb') }}</el-radio>
            <el-radio :value="'sqb_mini'">{{ $t('global.wxConfig.payProviderSqbMini') }}</el-radio>
            <el-radio :value="'sqb_half'">{{ $t('global.wxConfig.payProviderSqbHalf') }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-alert
          v-if="form.payProvider === 'platform'"
          type="info"
          :closable="false"
          show-icon
          class="mb-3"
          :title="$t('global.wxConfig.platformReserved')"
        />
        <template v-else-if="isSqbProvider">
        <el-alert
          type="info"
          :closable="false"
          show-icon
          class="mb-3"
          :title="form.payProvider === 'sqb_mini' ? $t('global.wxConfig.sqbMiniTip') : $t('global.wxConfig.sqbTip')"
        />
        <el-form-item :label="$t('global.wxConfig.sqbVendorSn')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbVendorSn" maxlength="64" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbVendorSn')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbVendorKey')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbVendorKey" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbVendorKey')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbAppId')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbAppId" maxlength="64" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbAppId')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbActivateCode')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbActivateCode">
              <template #append>
                <el-button
                  :disabled="sqbActivated"
                  :loading="activating"
                  @click="activateSqb"
                >
                  {{ $t('global.wxConfig.sqbActivate') }}
                </el-button>
              </template>
            </el-input>
            <el-tooltip :content="$t('global.wxConfig.helpSqbActivateCode')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbDeviceId')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbDeviceId" maxlength="64" :placeholder="$t('global.wxConfig.sqbDevicePlaceholder')" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbDeviceId')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbTerminalSn')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbTerminalSn" maxlength="64" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbTerminalSn')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbTerminalKey')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbTerminalKey" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbTerminalKey')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbNotifyPublicKey')">
          <div class="field-with-tip field-with-tip--top">
            <el-input v-model="form.sqbNotifyPublicKey" type="textarea" :rows="4" :placeholder="$t('global.wxConfig.pemPlaceholder')" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbNotifyPublicKey')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item v-if="form.payProvider === 'sqb'" :label="$t('global.wxConfig.sqbPluginVersion')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbPluginVersion" maxlength="32" placeholder="1.4.0" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbPluginVersion')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item v-if="form.payProvider === 'sqb_mini'" :label="$t('global.wxConfig.sqbWxAppId')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbWxAppId" maxlength="64" placeholder="wxc3259a872d7605fd" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbWxAppId')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item v-if="form.payProvider === 'sqb_mini'" :label="$t('global.wxConfig.sqbOperator')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbOperator" maxlength="32" :placeholder="$t('global.wxConfig.sqbOperatorPlaceholder')" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbOperator')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        </template>
        <template v-else-if="form.payProvider === 'sqb_half'">
        <el-alert
          type="info"
          :closable="false"
          show-icon
          class="mb-3"
          :title="$t('global.wxConfig.sqbHalfTip')"
        />
        <el-form-item :label="$t('global.wxConfig.sqbHalfAppId')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbHalfAppId" maxlength="64" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbHalfAppId')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbHalfAppKey')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbHalfAppKey" maxlength="256" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbHalfAppKey')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbHalfAppCode')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbHalfAppCode" maxlength="64" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbHalfAppCode')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbHalfMerchantId')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbHalfMerchantId" maxlength="64" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbHalfMerchantId')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbHalfMerchantUserId')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbHalfMerchantUserId" maxlength="64" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbHalfMerchantUserId')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbHalfRole')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbHalfRole" maxlength="32" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbHalfRole')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbHalfMerchantSn')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbHalfMerchantSn" maxlength="64" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbHalfMerchantSn')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbHalfMallSn')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbHalfMallSn" maxlength="64" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbHalfMallSn')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbHalfSignature')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbHalfSignature" maxlength="512" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbHalfSignature')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbHalfMallName')">
          <div class="field-with-tip">
            <el-input v-model="form.sqbHalfMallName" maxlength="128" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbHalfMallName')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.sqbHalfNotifyPublicKey')">
          <div class="field-with-tip field-with-tip--top">
            <el-input v-model="form.sqbHalfNotifyPublicKey" type="textarea" :rows="4" :placeholder="$t('global.wxConfig.pemPlaceholder')" />
            <el-tooltip :content="$t('global.wxConfig.helpSqbHalfNotifyPublicKey')" placement="top">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        </template>
        <template v-else-if="form.payProvider === 'wechat'">
        <el-form-item :label="$t('global.wxConfig.appId')">
          <div class="field-with-tip">
            <el-input v-model="form.appId" maxlength="64" />
            <el-tooltip :content="$t('global.wxConfig.helpAppId')" placement="top">
              <el-icon class="field-tip-icon">
                <QuestionFilled />
              </el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.appSecret')">
          <div class="field-with-tip">
            <el-input v-model="form.appSecret" />
            <el-tooltip :content="$t('global.wxConfig.helpAppSecret')" placement="top">
              <el-icon class="field-tip-icon">
                <QuestionFilled />
              </el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.mchId')">
          <div class="field-with-tip">
            <el-input v-model="form.mchId" maxlength="32" />
            <el-tooltip :content="$t('global.wxConfig.helpMchId')" placement="top">
              <el-icon class="field-tip-icon">
                <QuestionFilled />
              </el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.apiV3Key')">
          <div class="field-with-tip">
            <el-input v-model="form.apiV3Key" />
            <el-tooltip :content="$t('global.wxConfig.helpApiV3Key')" placement="top">
              <el-icon class="field-tip-icon">
                <QuestionFilled />
              </el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.merchantSerialNumber')">
          <div class="field-with-tip">
            <el-input v-model="form.merchantSerialNumber" maxlength="128" />
            <el-tooltip :content="$t('global.wxConfig.helpMerchantSerialNumber')" placement="top">
              <el-icon class="field-tip-icon">
                <QuestionFilled />
              </el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.publicKeyId')">
          <div class="field-with-tip">
            <el-input v-model="form.publicKeyId" maxlength="128" />
            <el-tooltip :content="$t('global.wxConfig.helpPublicKeyId')" placement="top">
              <el-icon class="field-tip-icon">
                <QuestionFilled />
              </el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.privateKey')">
          <div class="field-with-tip field-with-tip--top">
            <el-input v-model="form.privateKey" type="textarea" :rows="4" :placeholder="$t('global.wxConfig.pemPlaceholder')" />
            <el-tooltip :content="$t('global.wxConfig.helpPrivateKey')" placement="top">
              <el-icon class="field-tip-icon">
                <QuestionFilled />
              </el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.publicKey')">
          <div class="field-with-tip field-with-tip--top">
            <el-input v-model="form.publicKey" type="textarea" :rows="4" :placeholder="$t('global.wxConfig.pemPlaceholder')" />
            <el-tooltip :content="$t('global.wxConfig.helpPublicKey')" placement="top">
              <el-icon class="field-tip-icon">
                <QuestionFilled />
              </el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <!-- 支付/退款回调由系统按平台地址+店铺ID生成，先不在页面暴露 -->
        <!--
        <el-form-item :label="$t('global.wxConfig.notifyUrl')">
          <div class="field-with-tip">
            <el-input
              v-model="form.notifyUrl"
              :placeholder="$t('global.wxConfig.notifyPlaceholder')"
            />
            <el-tooltip
              :content="$t('global.wxConfig.helpNotifyUrl')"
              placement="top"
            >
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.refundNotifyUrl')">
          <div class="field-with-tip">
            <el-input
              v-model="form.refundNotifyUrl"
              :placeholder="$t('global.wxConfig.notifyPlaceholder')"
            />
            <el-tooltip
              :content="$t('global.wxConfig.helpRefundNotifyUrl')"
              placement="top"
            >
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        -->
        </template>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">{{
          $t('global.btn.cancel')
          }}</el-button>
        <el-button type="primary" :loading="saving" @click="confirmDialog">
          {{ $t('global.btn.save') }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="uiDialogVisible" :title="$t('global.wxConfig.uiDialogTitle')" width="760px" append-to-body
      :close-on-click-modal="false">
      <el-tabs v-model="uiTab">
        <el-tab-pane :label="$t('global.wxConfig.tabBasic')" name="basic">
      <el-form label-width="160px">
        <el-form-item :label="$t('global.wxConfig.storeName')">
          <div class="field-with-tip">
            <span>{{ uiForm.storeName }}</span>
            <el-tooltip :content="$t('global.wxConfig.helpStoreName')" placement="top" popper-class="wx-config-ui-help">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.themeCode')">
          <div class="field-with-tip field-with-tip--top">
            <div class="theme-picker">
              <div class="theme-grid">
                <button
                  v-for="item in THEME_OPTIONS"
                  :key="item.code"
                  type="button"
                  class="theme-card"
                  :class="{ 'theme-card--active': uiForm.themeCode === item.code }"
                  @click="selectPresetTheme(item.code)"
                >
                  <span class="theme-swatch" :style="{ background: item.color }"></span>
                  <span class="theme-meta">
                    <span class="theme-name">{{ item.name }}</span>
                    <span class="theme-hint">{{ item.hint }}</span>
                  </span>
                </button>
                <button
                  type="button"
                  class="theme-card"
                  :class="{ 'theme-card--active': themeIsCustom }"
                  @click="selectCustomTheme"
                >
                  <span class="theme-swatch" :style="{ background: customSwatch }"></span>
                  <span class="theme-meta">
                    <span class="theme-name">{{ $t('global.wxConfig.customTheme') }}</span>
                    <span class="theme-hint">{{ $t('global.wxConfig.customThemeHint') }}</span>
                  </span>
                </button>
              </div>
              <div v-if="themeIsCustom" class="theme-custom">
                <el-color-picker
                  :model-value="customSwatch"
                  color-format="hex"
                  @update:model-value="applyCustomHex"
                />
                <el-input
                  v-model="customHexDraft"
                  maxlength="7"
                  placeholder="#00A896"
                  @change="applyCustomHex"
                />
              </div>
            </div>
            <el-tooltip :content="$t('global.wxConfig.helpThemeCode')" placement="top" popper-class="wx-config-ui-help">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
      </el-form>
        </el-tab-pane>
        <el-tab-pane :label="$t('global.wxConfig.tabMarketing')" name="marketing">
      <el-form label-width="160px">
        <el-form-item :label="$t('global.wxConfig.miniappType')" required>
          <div class="field-with-tip">
            <el-radio-group v-model="uiForm.miniappType" @change="onMiniappTypeChange">
              <el-radio :value="1">{{ $t('global.wxConfig.mallType') }}</el-radio>
              <el-radio :value="2">{{ $t('global.wxConfig.bookingType') }}</el-radio>
            </el-radio-group>
            <el-tooltip :content="$t('global.wxConfig.helpMiniappType')" placement="top" popper-class="wx-config-ui-help">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.showStock')">
          <div class="field-with-tip">
            <el-switch v-model="uiForm.showStock" :active-value="1" :inactive-value="0" />
            <el-tooltip :content="$t('global.wxConfig.helpShowStock')" placement="top" popper-class="wx-config-ui-help">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.showAddress')">
          <div class="field-with-tip">
            <el-switch v-model="uiForm.showAddress" :active-value="1" :inactive-value="0" />
            <el-tooltip :content="$t('global.wxConfig.helpShowAddress')" placement="top" popper-class="wx-config-ui-help">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.showDeliveryFee')">
          <div class="field-with-tip">
            <el-switch v-model="uiForm.showDeliveryFee" :active-value="1" :inactive-value="0" />
            <el-tooltip :content="$t('global.wxConfig.helpShowDeliveryFee')" placement="top" popper-class="wx-config-ui-help">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.showQuantity')">
          <div class="field-with-tip">
            <el-switch v-model="uiForm.showQuantity" :active-value="1" :inactive-value="0" />
            <el-tooltip :content="$t('global.wxConfig.helpShowQuantity')" placement="top" popper-class="wx-config-ui-help">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.showCart')">
          <div class="field-with-tip">
            <el-switch v-model="uiForm.showCart" :active-value="1" :inactive-value="0" />
            <el-tooltip :content="$t('global.wxConfig.helpShowCart')" placement="top" popper-class="wx-config-ui-help">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.showSaleNum')">
          <div class="field-with-tip">
            <el-switch v-model="uiForm.showSaleNum" :active-value="1" :inactive-value="0" />
            <el-tooltip :content="$t('global.wxConfig.helpShowSaleNum')" placement="top" popper-class="wx-config-ui-help">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.enablePay')">
          <div class="field-with-tip">
            <el-switch
              v-model="uiForm.enablePay"
              :active-value="1"
              :inactive-value="0"
              @change="onEnablePayChange"
            />
            <el-tooltip
              :content="$t('global.wxConfig.helpEnablePay')"
              placement="top"
              popper-class="wx-config-ui-help"
            >
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.enableCod')">
          <div class="field-with-tip">
            <el-switch
              v-model="uiForm.enableCod"
              :active-value="1"
              :inactive-value="0"
              :disabled="Number(uiForm.enablePay) !== 1"
            />
            <el-tooltip
              :content="$t('global.wxConfig.helpEnableCod')"
              placement="top"
              popper-class="wx-config-ui-help"
            >
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.enableCatalogGuard')">
          <div class="field-with-tip">
            <el-switch
              v-model="uiForm.enableCatalogGuard"
              :active-value="1"
              :inactive-value="0"
            />
            <el-tooltip
              :content="$t('global.wxConfig.helpEnableCatalogGuard')"
              placement="top"
              popper-class="wx-config-ui-help"
            >
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.enablePoints')">
          <div class="field-with-tip">
            <el-switch
              v-model="uiForm.enablePoints"
              :active-value="1"
              :inactive-value="0"
            />
            <el-tooltip
              :content="$t('global.wxConfig.helpEnablePoints')"
              placement="top"
              popper-class="wx-config-ui-help"
            >
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.enableRecharge')">
          <div class="field-with-tip">
            <el-switch
              v-model="uiForm.enableRecharge"
              :active-value="1"
              :inactive-value="0"
              :disabled="Number(uiForm.enablePay) !== 1"
              @change="onEnableRechargeChange"
            />
            <el-tooltip
              :content="$t('global.wxConfig.helpEnableRecharge')"
              placement="top"
              popper-class="wx-config-ui-help"
            >
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.orderBtnText')" required>
          <div class="field-with-tip">
            <el-input v-model="uiForm.orderBtnText" maxlength="16"
              :placeholder="$t('global.wxConfig.orderBtnPlaceholder')" />
            <el-tooltip :content="$t('global.wxConfig.helpOrderBtnText')" placement="top" popper-class="wx-config-ui-help">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.tabBar')">
          <div class="tab-bar-editor">
            <div class="tab-bar-hint">{{ $t('global.wxConfig.helpTabBar') }}</div>
            <div v-for="(item, index) in uiForm.tabItems" :key="item.key" class="tab-bar-row">
              <el-checkbox
                :model-value="item.on === 1"
                :disabled="item.required"
                @change="(checked) => onTabCheck(item, Boolean(checked))"
              />
              <el-input v-model="item.text" maxlength="4" />
              <el-button link type="primary" :disabled="index === 0" @click="moveTab(index, -1)">
                {{ $t('global.wxConfig.moveUp') }}
              </el-button>
              <el-button
                link
                type="primary"
                :disabled="index === uiForm.tabItems.length - 1"
                @click="moveTab(index, 1)"
              >
                {{ $t('global.wxConfig.moveDown') }}
              </el-button>
            </div>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.listBtnText')" required>
          <div class="field-with-tip">
            <el-input v-model="uiForm.listBtnText" maxlength="6"
              :placeholder="$t('global.wxConfig.listBtnPlaceholder')" />
            <el-tooltip :content="$t('global.wxConfig.helpListBtnText')" placement="top" popper-class="wx-config-ui-help">
              <el-icon class="field-tip-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
      </el-form>
        </el-tab-pane>
        <el-tab-pane :label="$t('global.wxConfig.tabOrder')" name="order">
      <el-form label-width="160px">
        <el-form-item :label="$t('global.wxConfig.orderPrintType')">
          <el-radio-group v-model="uiForm.orderPrintType">
            <el-radio :value="1">{{ $t('global.wxConfig.printTicket') }}</el-radio>
            <el-radio :value="2">{{ $t('global.wxConfig.printSalesSlip') }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.autoPrintOrder')">
          <el-switch
            v-model="uiForm.autoPrintOrder"
            :active-value="1"
            :inactive-value="0"
            @change="onAutoPrintChange"
          />
        </el-form-item>
      </el-form>
        </el-tab-pane>
        <el-tab-pane :label="$t('global.wxConfig.tabShare')" name="share">
      <el-form label-width="160px">
        <el-form-item :label="$t('global.wxConfig.shareImage')">
          <div class="share-upload-wrap">
            <el-upload
              v-model:file-list="shareImageList"
              class="share-uploader"
              :class="{ hide: shareImageList.length >= 1 }"
              action="/api/file/upload"
              :headers="uploadHeaders"
              list-type="picture-card"
              :limit="1"
              accept=".jpg,.jpeg,.png,.gif,.webp"
              :before-upload="beforeShareUpload"
              :on-success="handleShareUploadSuccess"
              :on-remove="handleShareUploadRemove"
            >
              <span class="upload-plus">+</span>
            </el-upload>
            <div class="share-upload-tip">{{ $t('global.wxConfig.shareImageTip') }}</div>
          </div>
        </el-form-item>
        <el-form-item :label="$t('global.wxConfig.shareTitle')">
          <el-input
            v-model="uiForm.shareTitle"
            maxlength="32"
            show-word-limit
            :placeholder="$t('global.wxConfig.shareTitlePlaceholder')"
          />
        </el-form-item>
      </el-form>
        </el-tab-pane>
      </el-tabs>
      <template #footer>
        <el-button @click="uiDialogVisible = false">{{
          $t('global.btn.cancel')
          }}</el-button>
        <el-button type="primary" :loading="uiSaving" @click="confirmUiDialog">
          {{ $t('global.btn.save') }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
@use '#/styles/style.scss' as *;

.filter-card {
  flex-shrink: 0;
}

.pay-provider-group {
  display: flex;
  flex-wrap: wrap;
  row-gap: 8px;
}

.field-with-tip {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
}

.field-with-tip--top {
  align-items: flex-start;
}

.field-with-tip .el-input,
.field-with-tip .el-textarea {
  flex: 1;
}

.field-tip-icon {
  font-size: 16px;
  color: var(--el-text-color-secondary);
  cursor: pointer;
  outline: none;
}
.field-tip-icon:hover {
  color: var(--el-color-primary);
}

.tab-bar-editor {
  flex: 1;
  min-width: 0;
}

.tab-bar-hint {
  margin-bottom: 8px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--el-text-color-secondary);
}

.tab-bar-row {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}

.tab-bar-row .el-input {
  flex: 1;
}

.share-upload-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.share-upload-tip {
  font-size: 12px;
  line-height: 1.5;
  color: var(--el-text-color-secondary);
}

.share-uploader.hide :deep(.el-upload--picture-card) {
  display: none;
}

.upload-plus {
  font-size: 22px;
  line-height: 1;
  color: var(--el-text-color-secondary);
}

.theme-picker {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.theme-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.theme-card {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 8px 10px;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
  background: var(--el-fill-color-blank);
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
}

.theme-card--active {
  border-color: var(--el-color-primary);
  box-shadow: 0 0 0 1px var(--el-color-primary) inset;
}

.theme-swatch {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: 50%;
}

.theme-meta {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.theme-name {
  font-size: 13px;
  line-height: 1.3;
  color: var(--el-text-color-primary);
}

.theme-hint {
  font-size: 12px;
  line-height: 1.3;
  color: var(--el-text-color-secondary);
}

.theme-custom {
  display: flex;
  flex: 1;
  gap: 8px;
  align-items: center;
  width: 100%;
  margin-top: 8px;
}

.theme-custom .el-input {
  max-width: 160px;
}
</style>

<style lang="scss">
.wx-config-ui-help {
  max-width: 360px;
  line-height: 1.5;
}
</style>
