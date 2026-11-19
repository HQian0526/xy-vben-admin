<script lang="ts" setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { ElMessage } from 'element-plus';

import { $t } from '#/locales';

type SuggestItem = {
  name: string;
  address: string;
  district?: string;
  location: { lat: number; lng: number } | null;
};

const props = defineProps<{
  address: string;
  longitude: number | null;
  latitude: number | null;
}>();

const emit = defineEmits<{
  'update:address': [value: string];
  'update:longitude': [value: number | null];
  'update:latitude': [value: number | null];
}>();

const MAP_KEY = String(import.meta.env.VITE_AMAP_KEY || '').trim();
const MAP_SECURITY = String(import.meta.env.VITE_AMAP_SECURITY || '').trim();
const DEFAULT_CENTER = { lng: 113.264435, lat: 23.129163 };

const mapHost = ref<HTMLElement | null>(null);
const searching = ref(false);

let map: any = null;
let marker: any = null;
let autoComplete: any = null;
let geocoder: any = null;
let suggestTimer: ReturnType<typeof setTimeout> | null = null;

function hasPoint(lng: number | null, lat: number | null) {
  return Number.isFinite(lng) && Number.isFinite(lat);
}

function readLngLat(location: any): { lat: number; lng: number } | null {
  if (!location || location === '[]' || location === '') {
    return null;
  }
  if (typeof location === 'string' && location.includes(',')) {
    const [lngText, latText] = location.split(',');
    const lng = Number(lngText);
    const lat = Number(latText);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  }
  const lng =
    typeof location.getLng === 'function'
      ? Number(location.getLng())
      : Number(location.lng);
  const lat =
    typeof location.getLat === 'function'
      ? Number(location.getLat())
      : Number(location.lat);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  return { lat, lng };
}

function applyPoint(lat: number, lng: number, zoom = 17) {
  emit('update:latitude', lat);
  emit('update:longitude', lng);
  syncMap(lat, lng, true, zoom);
}

function loadAmap() {
  if (!MAP_KEY) {
    return Promise.reject(new Error('missing key'));
  }
  const w = window as any;
  if (w.AMap) {
    return Promise.resolve(w.AMap);
  }
  if (w.__xyAmapLoader) {
    return w.__xyAmapLoader;
  }
  if (MAP_SECURITY) {
    w._AMapSecurityConfig = { securityJsCode: MAP_SECURITY };
  }
  w.__xyAmapLoader = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(MAP_KEY)}&plugin=AMap.AutoComplete,AMap.Geocoder,AMap.PlaceSearch`;
    script.async = true;
    script.onload = () => {
      if (w.AMap) {
        resolve(w.AMap);
      } else {
        reject(new Error('AMap missing'));
      }
    };
    script.onerror = () => reject(new Error('amap script failed'));
    document.head.appendChild(script);
  });
  return w.__xyAmapLoader;
}

async function ensurePlugins() {
  const AMap = await loadAmap();
  if (!autoComplete) {
    autoComplete = new AMap.AutoComplete({ city: '全国' });
  }
  if (!geocoder) {
    geocoder = new AMap.Geocoder({ city: '全国' });
  }
  return AMap;
}

function querySuggestions(query: string, cb: (list: SuggestItem[]) => void) {
  const keyword = String(query || '').trim();
  if (suggestTimer) {
    clearTimeout(suggestTimer);
  }
  if (keyword.length < 2) {
    cb([]);
    return;
  }
  suggestTimer = setTimeout(async () => {
    try {
      await ensurePlugins();
      autoComplete.search(keyword, (status: string, result: any) => {
        if (status !== 'complete' || !Array.isArray(result?.tips)) {
          cb([]);
          return;
        }
        const list: SuggestItem[] = result.tips
          .map((tip: any) => ({
            name: String(tip.name || '').trim(),
            address: String(tip.address || tip.district || '').trim(),
            district: String(tip.district || '').trim(),
            location: readLngLat(tip.location),
          }))
          .filter((item: SuggestItem) => item.name);
        cb(list);
      });
    } catch {
      cb([]);
    }
  }, 400);
}

function formatAddress(item: SuggestItem) {
  const parts = [item.district, item.address, item.name].filter(Boolean);
  const unique = [...new Set(parts)];
  return unique.join('') || item.name;
}

async function handleSelect(item: SuggestItem) {
  emit('update:address', formatAddress(item));
  if (item.location) {
    applyPoint(item.location.lat, item.location.lng);
    return;
  }
  await locateByKeyword(item.name);
}

async function locateByKeyword(keyword: string) {
  await ensurePlugins();
  return new Promise<boolean>((resolve) => {
    geocoder.getLocation(keyword, (status: string, result: any) => {
      const loc = result?.geocodes?.[0]?.location;
      const point = readLngLat(loc);
      if (status === 'complete' && point) {
        applyPoint(point.lat, point.lng);
        resolve(true);
        return;
      }
      resolve(false);
    });
  });
}

async function handleSearch() {
  const address = String(props.address || '').trim();
  if (!address) {
    ElMessage.warning($t('global.storeIntro.locationPlaceholder'));
    return;
  }
  searching.value = true;
  try {
    const ok = await locateByKeyword(address);
    if (ok) {
      ElMessage.success($t('global.storeIntro.locationLocated'));
      return;
    }
    ElMessage.error($t('global.storeIntro.locationNeedPoint'));
  } finally {
    searching.value = false;
  }
}

function handleClear() {
  emit('update:address', '');
  emit('update:latitude', null);
  emit('update:longitude', null);
  syncMap(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng, false, 12);
}

function syncMap(lat: number, lng: number, withMarker: boolean, zoom?: number) {
  const AMap = (window as any).AMap;
  if (!map || !AMap) {
    return;
  }
  const position = [lng, lat];
  map.setCenter(position);
  if (zoom) {
    map.setZoom(zoom);
  }
  if (!withMarker) {
    marker?.setMap(null);
    marker = null;
    return;
  }
  if (!marker) {
    marker = new AMap.Marker({
      map,
      position,
      draggable: true,
    });
    marker.on('dragend', (evt: any) => {
      const lnglat = evt?.lnglat || marker.getPosition();
      const point = readLngLat(lnglat);
      if (point) {
        emit('update:latitude', point.lat);
        emit('update:longitude', point.lng);
      }
    });
  } else {
    marker.setPosition(position);
  }
}

async function initMap() {
  if (!MAP_KEY || !mapHost.value) {
    return;
  }
  const AMap = await ensurePlugins();
  await nextTick();
  if (!mapHost.value || map) {
    return;
  }
  const lat = hasPoint(props.longitude, props.latitude)
    ? Number(props.latitude)
    : DEFAULT_CENTER.lat;
  const lng = hasPoint(props.longitude, props.latitude)
    ? Number(props.longitude)
    : DEFAULT_CENTER.lng;
  map = new AMap.Map(mapHost.value, {
    zoom: hasPoint(props.longitude, props.latitude) ? 16 : 12,
    center: [lng, lat],
    viewMode: '2D',
  });
  map.on('click', (evt: any) => {
    const point = readLngLat(evt?.lnglat);
    if (!point) {
      return;
    }
    applyPoint(point.lat, point.lng, map.getZoom());
  });
  if (hasPoint(props.longitude, props.latitude)) {
    syncMap(lat, lng, true);
  }
}

watch(
  () => [props.latitude, props.longitude],
  ([lat, lng]) => {
    if (hasPoint(lng as number | null, lat as number | null)) {
      syncMap(Number(lat), Number(lng), true);
      return;
    }
    syncMap(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng, false);
  },
);

onMounted(() => {
  initMap().catch(() => {
    ElMessage.error($t('global.storeIntro.locationMapMissing'));
  });
});

onBeforeUnmount(() => {
  if (suggestTimer) {
    clearTimeout(suggestTimer);
  }
  try {
    marker?.setMap(null);
    map?.destroy?.();
  } catch {
    // ignore
  }
  marker = null;
  map = null;
  autoComplete = null;
  geocoder = null;
});
</script>

<template>
  <div class="location-picker">
    <div class="location-search">
      <el-autocomplete
        :model-value="address"
        class="location-input"
        value-key="name"
        clearable
        :trigger-on-focus="false"
        :fetch-suggestions="querySuggestions"
        :placeholder="$t('global.storeIntro.locationPlaceholder')"
        @update:model-value="emit('update:address', $event)"
        @select="handleSelect"
        @keyup.enter="handleSearch"
      >
        <template #default="{ item }">
          <div class="suggest-item">
            <span class="suggest-title">{{ item.name }}</span>
            <span v-if="item.address || item.district" class="suggest-sub">
              {{ item.district }}{{ item.address }}
            </span>
          </div>
        </template>
      </el-autocomplete>
      <el-button type="primary" :loading="searching" @click="handleSearch">
        {{ $t('global.storeIntro.locationSearch') }}
      </el-button>
      <el-button @click="handleClear">
        {{ $t('global.storeIntro.locationClear') }}
      </el-button>
    </div>
    <div v-if="MAP_KEY" ref="mapHost" class="location-map"></div>
    <el-alert
      v-else
      :title="$t('global.storeIntro.locationMapMissing')"
      type="warning"
      :closable="false"
    />
    <div class="location-hint">{{ $t('global.storeIntro.locationHint') }}</div>
  </div>
</template>

<style lang="scss" scoped>
.location-picker {
  width: 100%;
}

.location-search {
  display: flex;
  gap: 8px;
  width: 100%;
}

.location-input {
  flex: 1;
  min-width: 0;
}

.location-map {
  width: 100%;
  height: 320px;
  margin-top: 10px;
  overflow: hidden;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}

.location-hint {
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--el-text-color-secondary);
}

.suggest-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 4px 0;
}

.suggest-title {
  color: var(--el-text-color-primary);
}

.suggest-sub {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
