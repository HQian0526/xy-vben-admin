<script lang="ts" setup>
import { onMounted, reactive, ref } from 'vue';

import { ElMessage } from 'element-plus';

import { getNewcomerApi, saveNewcomerApi } from '#/api';
import { ensurePcStoreId, pcStoreId } from '#/store';

const loading = ref(false);
const form = reactive({
  storeId: '',
  enabled: 0,
  couponName: '新人福利',
  discountAmount: 0,
  totalCount: undefined as number | undefined,
  validDays: 30,
  issuedCount: 0,
});

async function loadConfig() {
  form.storeId = pcStoreId();
  if (!form.storeId) return;
  loading.value = true;
  try {
    const res = await getNewcomerApi({ storeId: form.storeId });
    if (res.code !== 200) {
      ElMessage.error(res.msg || res.message || '加载失败');
      return;
    }
    const data = res.data || {};
    form.storeId = data.storeId ? String(data.storeId) : form.storeId;
    form.enabled = Number(data.enabled) === 1 ? 1 : 0;
    form.couponName = data.couponName || '新人福利';
    form.discountAmount = Number(data.discountAmount || 0);
    form.totalCount = data.totalCount == null ? undefined : Number(data.totalCount);
    form.validDays = data.validDays == null ? 30 : Number(data.validDays);
    form.issuedCount = Number(data.issuedCount || 0);
  } finally {
    loading.value = false;
  }
}

async function save() {
  loading.value = true;
  try {
    const res = await saveNewcomerApi({
      storeId: form.storeId || undefined,
      enabled: form.enabled,
      couponName: form.couponName,
      discountAmount: form.discountAmount,
      totalCount: form.totalCount ?? null,
      validDays: form.validDays,
    });
    if (res.code === 200) {
      ElMessage.success('已保存');
      await loadConfig();
      return;
    }
    ElMessage.error(res.msg || res.message || '保存失败');
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  await ensurePcStoreId();
  await loadConfig();
});
</script>

<template>
  <div v-loading="loading" class="pd5 form-page">
    <el-card class="form-page-card xy-scroll">
      <el-form label-width="140px" style="max-width: 640px">
        <el-form-item label="新人福利">
          <el-switch v-model="form.enabled" :active-value="1" :inactive-value="0" />
        </el-form-item>
        <el-form-item label="券名称" required>
          <el-input v-model="form.couponName" maxlength="64" />
        </el-form-item>
        <el-form-item label="优惠金额" required>
          <el-input-number v-model="form.discountAmount" :min="0" :max="10000" :precision="2" />
          <span class="hint">元，无门槛</span>
        </el-form-item>
        <el-form-item label="发放总量">
          <el-input-number v-model="form.totalCount" :min="1" :max="999999" />
          <span class="hint">留空表示不限。已发放 {{ form.issuedCount }} 张</span>
        </el-form-item>
        <el-form-item label="领取后有效天数">
          <el-input-number v-model="form.validDays" :min="0" :max="3650" />
          <span class="hint">0 表示永久</span>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="save">保存</el-button>
        </el-form-item>
      </el-form>
      <p class="tip">
        顾客扫码或搜索进入本店后会看到福利弹窗。授权手机号后，本店没有支付成功订单的顾客才会收到这张券。已下过单或领过的会提示仅限首次。
      </p>
    </el-card>
  </div>
</template>

<style scoped>
.form-page {
  min-height: 0;
}

.form-page-card {
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;
  min-height: 0;
  overflow: hidden;
}

.form-page-card :deep(.el-card__body) {
  flex: 1;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
}

.hint {
  margin-left: 8px;
  color: #909399;
}
.tip {
  margin: 0;
  color: #606266;
  line-height: 1.6;
}
</style>
