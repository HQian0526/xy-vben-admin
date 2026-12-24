import { getDictByCode } from '#/api';

export const getDict = async (code: string) => {
  try {
    const res = await getDictByCode(code);
    if (res.code === 200) {
      const itemList = JSON.parse(res.data.dictJson);
      return itemList.length > 0
        ? itemList.map((item: any) => ({
            label: item.value,
            value: item.key,
          }))
        : [];
    }
    return [];
  } catch (error) {
    console.error('获取字典失败:', error);
    return [];
  }
};

/** 文件/图片访问前缀（.env 中 VITE_MINIO_URL，如 https://file.gzstarfly.com） */
export const FILE_BASE_URL = String(
  import.meta.env.VITE_MINIO_URL || '',
).replace(/\/$/, '');

/**
 * 相对路径转可访问完整地址（回显用）
 * 已是 http(s) 则原样返回
 */
export function resolveFileUrl(path?: null | string) {
  if (!path) return '';
  const raw = String(path).trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  const normalized = raw.replace(/^\//, '');
  return FILE_BASE_URL ? `${FILE_BASE_URL}/${normalized}` : `/${normalized}`;
}

/**
 * 从完整地址或上传文件对象中取出相对路径（提交接口用）
 */
export function toRelativeFilePath(input: any) {
  if (!input) return '';
  if (typeof input === 'object') {
    if (input.path) return String(input.path).replace(/^\//, '');
    input = input.url || '';
  }
  const raw = String(input).trim();
  if (!raw) return '';
  if (!/^https?:\/\//i.test(raw)) return raw.replace(/^\//, '');
  // 优先去掉配置的访问前缀
  if (FILE_BASE_URL && raw.startsWith(FILE_BASE_URL)) {
    return raw.slice(FILE_BASE_URL.length).replace(/^\//, '');
  }
  // 兜底：去掉任意域名，只保留 path
  return raw.replace(/^https?:\/\/[^/]+\/?/, '');
}

const DATE_TIME_TEXT =
  /^(\d{4}-\d{2}-\d{2})(?:[T\s](\d{2}:\d{2}:\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

function formatShanghai(date: Date, withTime: boolean) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const pick = (type: string) =>
    parts.find((item) => item.type === type)?.value || '';
  const day = `${pick('year')}-${pick('month')}-${pick('day')}`;
  if (!withTime) {
    return day;
  }
  const hour = pick('hour') === '24' ? '00' : pick('hour');
  return `${day} ${hour}:${pick('minute')}:${pick('second')}`;
}

/** 把接口时间转成 yyyy-MM-dd 或 yyyy-MM-dd HH:mm:ss */
export function formatDateTime(value: unknown, withTime = true) {
  if (value == null || value === '') {
    return '';
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : formatShanghai(value, withTime);
  }
  const text = String(value).trim();
  if (!text || text === '--') {
    return text;
  }
  const matched = text.match(DATE_TIME_TEXT);
  if (matched && !text.includes('T') && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(text)) {
    if (!matched[2]) {
      return matched[1];
    }
    return withTime ? `${matched[1]} ${matched[2]}` : matched[1];
  }
  const date = new Date(text.includes('T') ? text : text.replace(/-/g, '/'));
  if (Number.isNaN(date.getTime())) {
    return text;
  }
  return formatShanghai(date, withTime);
}

export function looksLikeDateTime(value: unknown) {
  if (value == null || value === '') {
    return false;
  }
  return DATE_TIME_TEXT.test(String(value).trim());
}

/** 商家当前经营门店：上次切换的店，否则名下第一家 */
export function currentMerchantStoreId(userInfo?: null | Record<string, any>) {
  if (!userInfo) {
    return '';
  }
  const last = userInfo.lastStoreId;
  if (last != null && String(last).trim() !== '') {
    return String(last);
  }
  const owned = userInfo.ownedStores;
  if (Array.isArray(owned)) {
    for (const item of owned) {
      const id = item?.storeId;
      if (id != null && String(id).trim() !== '') {
        return String(id);
      }
    }
  }
  return '';
}

/** PC 当前全局店铺：管理员和商家都读上次切换的店 */
export function currentPcStoreId(userInfo?: null | Record<string, any>) {
  return currentMerchantStoreId(userInfo);
}
