import { ElMessageBox } from 'element-plus';

import { $t } from '#/locales';

const CHECK_MS = 60_000;
let currentVersion = '';
let checking = false;
let prompting = false;
let timer: null | ReturnType<typeof setInterval> = null;

function versionUrl() {
  const base = import.meta.env.BASE_URL || '/';
  return `${base}version.json?_t=${Date.now()}`;
}

async function fetchVersion() {
  const res = await fetch(versionUrl(), {
    cache: 'no-store',
    headers: {
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
    },
  });
  if (!res.ok) {
    return '';
  }
  const data = await res.json();
  return String(data?.version || '').trim();
}

function stripRefreshQuery() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('_v')) {
    return;
  }
  url.searchParams.delete('_v');
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

async function forceRefresh() {
  try {
    await fetch(`${window.location.pathname}?_v=${Date.now()}`, {
      cache: 'reload',
      headers: {
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
      },
    });
  } catch {
    // 强制拉新页面失败时仍继续刷新
  }
  const url = new URL(window.location.href);
  url.searchParams.set('_v', String(Date.now()));
  window.location.replace(url.toString());
}

async function promptRefresh() {
  if (prompting) {
    return;
  }
  prompting = true;
  try {
    await ElMessageBox.alert(
      $t('global.version.updated'),
      $t('global.tip'),
      {
        confirmButtonText: $t('global.btn.confirm'),
        showClose: false,
        closeOnClickModal: false,
        closeOnPressEscape: false,
        type: 'warning',
      },
    );
  } catch {
    // 弹窗被拦截时仍强制刷新，避免继续用旧页面
  }
  await forceRefresh();
}

async function checkVersion() {
  if (checking || prompting) {
    return;
  }
  checking = true;
  try {
    const version = await fetchVersion();
    if (!version) {
      return;
    }
    if (!currentVersion) {
      currentVersion = version;
      return;
    }
    if (version !== currentVersion) {
      await promptRefresh();
    }
  } catch {
    // 版本文件暂时读不到时下次再查
  } finally {
    checking = false;
  }
}

function onVisible() {
  if (!document.hidden) {
    void checkVersion();
  }
}

export function startVersionCheck() {
  stripRefreshQuery();
  void checkVersion();
  if (timer) {
    clearInterval(timer);
  }
  timer = setInterval(() => {
    void checkVersion();
  }, CHECK_MS);
  document.addEventListener('visibilitychange', onVisible);
}
