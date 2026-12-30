<!-- eslint-disable no-console -->
<script lang="ts" setup>
import { computed, onMounted, reactive, ref } from 'vue';

import { useAccessStore } from '@vben/stores';
import { ElMessage } from 'element-plus';
import type { UploadProps } from 'element-plus';

import { getStoreListApi, updateStoreIntroApi } from '#/api';
import { $t } from '#/locales';
import { ensurePcStoreId, pcStoreId } from '#/store';
import { resolveFileUrl, toRelativeFilePath } from '#/utils';

import StoreLocationPicker from './StoreLocationPicker.vue';

const PHONE_REG = /^[0-9+\-]{5,20}$/;
const BANNER_LIMIT = 3;

const accessStore = useAccessStore();

const loading = ref(false);
const saving = ref(false);
const loaded = ref(false);
const avatarList = ref<any[]>([]);
const bannerList = ref<any[]>([]);

const form = reactive({
  id: '',
  storeId: '',
  storeName: '',
  avatar: '',
  address: '',
  longitude: null as number | null,
  latitude: null as number | null,
  intro: '',
  introBanners: '',
  contactPhone: '',
  activityNotice: '',
  showHours: 1,
  showActivity: 1,
  showContact: 1,
  showOtherBusiness: 1,
  showLocation: 1,
  showBanner: 1,
});

const uploadHeaders = computed(() => ({
  Authorization: accessStore.accessToken
    ? `Bearer ${accessStore.accessToken}`
    : '',
}));

const canSave = computed(
  () => loaded.value && !!String(form.storeName || '').trim(),
);

function flagValue(value: any) {
  if (value === undefined || value === null || value === '') {
    return 1;
  }
  return Number(value) === 1 ? 1 : 0;
}

function toCoord(value: unknown): number | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function bannerListOf(value: any) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, BANNER_LIMIT)
    .map((path) => {
      const relativePath = toRelativeFilePath(path);
      return {
        name: relativePath.split('/').pop(),
        url: resolveFileUrl(relativePath),
        path: relativePath,
        status: 'success',
      };
    });
}

function bannerValueOf(list: any[]) {
  return (list || [])
    .map((item) => toRelativeFilePath(item?.path || item?.url || ''))
    .filter(Boolean)
    .slice(0, BANNER_LIMIT)
    .join(',');
}

function resetForm() {
  form.id = '';
  form.storeName = '';
  form.avatar = '';
  form.address = '';
  form.longitude = null;
  form.latitude = null;
  form.intro = '';
  form.introBanners = '';
  form.contactPhone = '';
  form.activityNotice = '';
  form.showHours = 1;
  form.showActivity = 1;
  form.showContact = 1;
  form.showOtherBusiness = 1;
  form.showLocation = 1;
  form.showBanner = 1;
  avatarList.value = [];
  bannerList.value = [];
  loaded.value = false;
}

function applyStore(store: any) {
  form.id = store?.id != null ? String(store.id) : '';
  form.storeId = store?.storeId != null ? String(store.storeId) : form.storeId;
  form.storeName = store?.storeName || '';
  form.avatar = toRelativeFilePath(store?.avatar || '');
  form.address = store?.address || '';
  form.longitude = toCoord(store?.longitude);
  form.latitude = toCoord(store?.latitude);
  form.intro = store?.intro || '';
  form.introBanners = store?.introBanners || '';
  form.contactPhone = store?.contactPhone || '';
  form.activityNotice = store?.activityNotice || '';
  form.showHours = flagValue(store?.showHours);
  form.showActivity = flagValue(store?.showActivity);
  form.showContact = flagValue(store?.showContact);
  form.showOtherBusiness = flagValue(store?.showOtherBusiness);
  form.showLocation = flagValue(store?.showLocation);
  form.showBanner = flagValue(store?.showBanner);
  avatarList.value = form.avatar
    ? [
        {
          name: form.avatar.split('/').pop(),
          url: resolveFileUrl(form.avatar),
          path: form.avatar,
          status: 'success',
        },
      ]
    : [];
  bannerList.value = bannerListOf(form.introBanners);
  loaded.value = true;
}

const loadStore = async (params: Record<string, any>) => {
  loading.value = true;
  try {
    const res = await getStoreListApi({
      ...params,
      deleted: 0,
      pageNum: 1,
      pageSize: 1,
    });
    if (res.code === 200) {
      const row = (res.data?.list || [])[0];
      if (row) {
        applyStore(row);
      } else {
        resetForm();
        ElMessage.warning($t('global.storeIntro.noStore'));
      }
    } else {
      resetForm();
      ElMessage.error(res.msg || $t('global.message.searchError'));
    }
  } catch (error) {
    console.log(error);
    resetForm();
  } finally {
    loading.value = false;
  }
};

const handleSave = async () => {
  const storeName = String(form.storeName || '').trim();
  if (!storeName) {
    ElMessage.warning(
      $t('global.pleaseEnter') + $t('global.storeIntro.name'),
    );
    return;
  }
  const phone = String(form.contactPhone || '')
    .replaceAll(/\s+/g, '')
    .trim();
  if (phone && !PHONE_REG.test(phone)) {
    ElMessage.warning($t('global.storeIntro.phoneInvalid'));
    return;
  }
  const introBanners = bannerValueOf(bannerList.value);
  if (introBanners.split(',').filter(Boolean).length > BANNER_LIMIT) {
    ElMessage.warning($t('global.storeIntro.bannerLimit'));
    return;
  }
  saving.value = true;
  try {
    const payload: Record<string, any> = {
      storeName,
      avatar: form.avatar || '',
      address: String(form.address || '').trim(),
      longitude: form.longitude,
      latitude: form.latitude,
      intro: String(form.intro || '').trim(),
      introBanners,
      contactPhone: phone,
      activityNotice: String(form.activityNotice || '').trim(),
      showHours: form.showHours,
      showActivity: form.showActivity,
      showContact: form.showContact,
      showOtherBusiness: form.showOtherBusiness,
      showLocation: form.showLocation,
      showBanner: form.showBanner,
    };
    if (form.storeId) {
      payload.storeId = form.storeId;
    }
    const res = await updateStoreIntroApi(payload);
    if (res.code === 200) {
      ElMessage.success($t('global.message.saveSuccess'));
      if (res.data) {
        applyStore(res.data);
      }
    } else {
      ElMessage.error(res.msg || $t('global.message.error'));
    }
  } catch (error) {
    console.log(error);
  } finally {
    saving.value = false;
  }
};

const beforeUploadImg: UploadProps['beforeUpload'] = (file) => {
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

const handleSuccessImg: UploadProps['onSuccess'] = (response: any, file) => {
  if (response?.code === 200 && response.data) {
    const path = toRelativeFilePath(response.data);
    form.avatar = path;
    file.path = path;
    file.url = resolveFileUrl(path);
    ElMessage.success($t('global.file.uploadSuccess'));
    return;
  }
  avatarList.value = [];
  form.avatar = '';
  ElMessage.error(response?.msg || $t('global.file.uploadError'));
};

const handleRemoveImg = () => {
  form.avatar = '';
  avatarList.value = [];
};

const handleSuccessBanner: UploadProps['onSuccess'] = (response: any, file) => {
  if (response?.code === 200 && response.data) {
    const path = toRelativeFilePath(response.data);
    file.path = path;
    file.url = resolveFileUrl(path);
    form.introBanners = bannerValueOf(bannerList.value);
    ElMessage.success($t('global.file.uploadSuccess'));
    return;
  }
  bannerList.value = bannerList.value.filter((item) => item.uid !== file.uid);
  form.introBanners = bannerValueOf(bannerList.value);
  ElMessage.error(response?.msg || $t('global.file.uploadError'));
};

const handleRemoveBanner = () => {
  form.introBanners = bannerValueOf(bannerList.value);
};

const handleExceedBanner = () => {
  ElMessage.warning($t('global.storeIntro.bannerLimit'));
};

onMounted(async () => {
  await ensurePcStoreId();
  const storeId = pcStoreId();
  if (storeId) {
    form.storeId = storeId;
    await loadStore({ storeId });
    return;
  }
  ElMessage.error($t('global.storeIntro.noStore'));
});
</script>

<template>
  <div v-loading="loading" class="pd5 intro-page">
    <el-card class="intro-card xy-scroll">
      <div class="intro-hero">
        <div class="intro-hero-main">
          <div class="intro-hero-title">{{ $t('global.storeIntro.title') }}</div>
          <div class="intro-hero-sub">
            {{ form.storeName || $t('global.storeIntro.noStore') }}
          </div>
          <div class="intro-hero-tip">{{ $t('global.storeIntro.tip') }}</div>
        </div>
        <el-button
          type="primary"
          :loading="saving"
          :disabled="!canSave"
          @click="handleSave"
        >
          {{ $t('global.btn.save') }}
        </el-button>
      </div>
      <el-form v-if="loaded" label-position="top" class="intro-form" @submit.prevent>
        <div class="intro-grid">
          <section class="intro-panel">
            <div class="intro-panel-title">{{ $t('global.storeIntro.sectionBasic') }}</div>
            <div class="basic-row">
              <el-form-item :label="$t('global.storeIntro.avatar')">
                <el-upload
                  v-model:file-list="avatarList"
                  class="avatar-uploader"
                  :class="{ hide: avatarList.length >= 1 }"
                  action="/api/file/upload"
                  :headers="uploadHeaders"
                  list-type="picture-card"
                  :limit="1"
                  accept=".jpg,.jpeg,.png,.gif,.webp"
                  :before-upload="beforeUploadImg"
                  :on-success="handleSuccessImg"
                  :on-remove="handleRemoveImg"
                >
                  <span class="upload-plus">+</span>
                </el-upload>
              </el-form-item>
              <div class="basic-fields">
                <el-form-item :label="$t('global.storeIntro.name')" required>
                  <el-input
                    v-model="form.storeName"
                    maxlength="64"
                    show-word-limit
                    :placeholder="
                      $t('global.pleaseEnter') + $t('global.storeIntro.name')
                    "
                  />
                </el-form-item>
                <el-form-item :label="$t('global.storeIntro.contactPhone')">
                  <el-input
                    v-model="form.contactPhone"
                    maxlength="20"
                    :placeholder="$t('global.storeIntro.contactPhonePlaceholder')"
                  />
                </el-form-item>
                <el-form-item :label="$t('global.storeIntro.banner')">
                  <el-upload
                    v-model:file-list="bannerList"
                    class="banner-uploader"
                    :class="{ hide: bannerList.length >= BANNER_LIMIT }"
                    action="/api/file/upload"
                    :headers="uploadHeaders"
                    list-type="picture-card"
                    :limit="BANNER_LIMIT"
                    accept=".jpg,.jpeg,.png,.gif,.webp"
                    :before-upload="beforeUploadImg"
                    :on-success="handleSuccessBanner"
                    :on-remove="handleRemoveBanner"
                    :on-exceed="handleExceedBanner"
                  >
                    <span class="upload-plus">+</span>
                  </el-upload>
                  <div class="banner-tip">{{ $t('global.storeIntro.bannerTip') }}</div>
                </el-form-item>
              </div>
            </div>
          </section>

          <section class="intro-panel">
            <div class="intro-panel-title">{{ $t('global.storeIntro.sectionContent') }}</div>
            <el-form-item :label="$t('global.storeIntro.intro')">
              <el-input
                v-model="form.intro"
                type="textarea"
                :rows="3"
                maxlength="500"
                show-word-limit
                :placeholder="$t('global.storeIntro.introPlaceholder')"
              />
            </el-form-item>
            <el-form-item :label="$t('global.storeIntro.activityNotice')">
              <el-input
                v-model="form.activityNotice"
                type="textarea"
                :rows="2"
                maxlength="200"
                show-word-limit
                :placeholder="$t('global.storeIntro.activityNoticePlaceholder')"
              />
            </el-form-item>
          </section>
        </div>

        <section class="intro-panel">
          <div class="intro-panel-title">{{ $t('global.storeIntro.sectionLocation') }}</div>
          <StoreLocationPicker
            v-model:address="form.address"
            v-model:longitude="form.longitude"
            v-model:latitude="form.latitude"
          />
        </section>

        <section class="intro-panel">
          <div class="intro-panel-title">{{ $t('global.storeIntro.sectionDisplay') }}</div>
          <div class="switch-grid">
            <div class="switch-item">
              <span>{{ $t('global.storeIntro.showBanner') }}</span>
              <el-switch
                v-model="form.showBanner"
                :active-value="1"
                :inactive-value="0"
              />
            </div>
            <div class="switch-item">
              <span>{{ $t('global.storeIntro.showHours') }}</span>
              <el-switch
                v-model="form.showHours"
                :active-value="1"
                :inactive-value="0"
              />
            </div>
            <div class="switch-item">
              <span>{{ $t('global.storeIntro.showActivity') }}</span>
              <el-switch
                v-model="form.showActivity"
                :active-value="1"
                :inactive-value="0"
              />
            </div>
            <div class="switch-item">
              <span>{{ $t('global.storeIntro.showContact') }}</span>
              <el-switch
                v-model="form.showContact"
                :active-value="1"
                :inactive-value="0"
              />
            </div>
            <div class="switch-item">
              <span>{{ $t('global.storeIntro.showOtherBusiness') }}</span>
              <el-switch
                v-model="form.showOtherBusiness"
                :active-value="1"
                :inactive-value="0"
              />
            </div>
            <div class="switch-item">
              <span>{{ $t('global.storeIntro.showLocation') }}</span>
              <el-switch
                v-model="form.showLocation"
                :active-value="1"
                :inactive-value="0"
              />
            </div>
          </div>
        </section>
      </el-form>
    </el-card>
  </div>
</template>

<style lang="scss" scoped>
@use "#/styles/style.scss" as *;

.intro-page {
  min-height: 0;
}

.intro-card {
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;
  min-height: 0;
  overflow: hidden;

  :deep(.el-card__body) {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow-x: hidden;
    overflow-y: auto;
    padding: 12px !important;
  }
}

.intro-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
  padding: 10px 14px;
  border-radius: 10px;
  background: linear-gradient(135deg, #eef8f6 0%, #f7fbff 100%);
}

.intro-hero-main {
  min-width: 0;
}

.intro-hero-title {
  font-size: 16px;
  font-weight: 600;
  color: #1f2a37;
}

.intro-hero-sub {
  margin-top: 2px;
  color: #5b6b7c;
}

.intro-hero-tip {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.4;
  color: #6b7c8a;
}

.intro-form {
  width: 100%;

  :deep(.el-form-item) {
    margin-bottom: 10px;
  }

  :deep(.el-form-item__label) {
    margin-bottom: 4px;
    line-height: 20px;
  }
}

.intro-grid {
  display: grid;
  grid-template-columns: minmax(280px, 0.9fr) minmax(320px, 1.1fr);
  gap: 10px;
  margin-bottom: 10px;
}

.intro-panel {
  margin-bottom: 10px;
  padding: 12px 14px 4px;
  border: 1px solid #e6eef2;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 1px 2px rgb(15 23 42 / 4%);
}

.intro-grid .intro-panel {
  margin-bottom: 0;
}

.intro-panel-title {
  margin-bottom: 8px;
  padding-left: 8px;
  border-left: 3px solid var(--el-color-primary);
  font-size: 14px;
  font-weight: 600;
  color: #1f2a37;
}

.basic-row {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.basic-fields {
  flex: 1;
  min-width: 0;
}

.banner-uploader {
  :deep(.el-upload--picture-card),
  :deep(.el-upload-list--picture-card .el-upload-list__item) {
    width: 120px;
    height: 72px;
  }
}

.banner-tip {
  margin: 6px 0 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.switch-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
  width: 100%;
  margin-bottom: 8px;
}

.switch-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid #dce8ee;
  border-radius: 8px;
  background: #f7fbfc;
}

@media (max-width: 1280px) {
  .switch-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 1100px) {
  .intro-grid,
  .switch-grid {
    grid-template-columns: 1fr;
  }

  .basic-row {
    flex-direction: column;
  }
}

.upload-plus {
  font-size: 24px;
  color: var(--el-text-color-placeholder);
}

.avatar-uploader.hide,
.banner-uploader.hide {
  :deep(.el-upload--picture-card) {
    display: none;
  }
}

.avatar-uploader {
  :deep(.el-upload--picture-card),
  :deep(.el-upload-list--picture-card .el-upload-list__item) {
    width: 88px;
    height: 88px;
  }
}

:deep(.location-map) {
  height: 260px;
}
</style>
