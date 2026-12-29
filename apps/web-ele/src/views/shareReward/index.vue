<script lang="ts" setup>
import { onMounted, reactive, ref } from 'vue';

import { ElMessage } from 'element-plus';

import { getShareRewardApi, saveShareRewardApi } from '#/api';
import { ensurePcStoreId, pcStoreId } from '#/store';

const loading = ref(false);
const form = reactive({
  storeId: '',
  enabled: 0,
  rewardOnPhone: 0,
  rewardOnOrder: 1,
  couponName: '分享奖励',
  discountAmount: 0,
  dailyLimit: 20,
  validDays: 30,
});

async function loadConfig() {
  form.storeId = pcStoreId();
  if (!form.storeId) return;
  loading.value = true;
  try {
    const res = await getShareRewardApi({ storeId: form.storeId });
    if (res.code !== 200) {
      ElMessage.error(res.msg || res.message || '加载失败');
      return;
    }
    const data = res.data || {};
    form.storeId = data.storeId ? String(data.storeId) : form.storeId;
    form.enabled = Number(data.enabled) === 1 ? 1 : 0;
    form.rewardOnPhone = Number(data.rewardOnPhone) === 1 ? 1 : 0;
    form.rewardOnOrder = Number(data.rewardOnOrder) === 1 ? 1 : 0;
    form.couponName = data.couponName || '分享奖励';
    form.discountAmount = Number(data.discountAmount || 0);
    form.dailyLimit = Number(data.dailyLimit || 20);
    form.validDays = data.validDays == null ? 30 : Number(data.validDays);
  } finally {
    loading.value = false;
  }
}

async function save() {
  loading.value = true;
  try {
    const res = await saveShareRewardApi({ ...form, storeId: form.storeId || undefined });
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
      <el-form label-width="180px" style="max-width: 720px">
        <el-form-item label="分享激励">
          <el-switch v-model="form.enabled" :active-value="1" :inactive-value="0" />
        </el-form-item>
        <el-form-item label="授权手机号后发券">
          <el-switch v-model="form.rewardOnPhone" :active-value="1" :inactive-value="0" />
        </el-form-item>
        <el-form-item label="首单支付后发券">
          <el-switch v-model="form.rewardOnOrder" :active-value="1" :inactive-value="0" />
        </el-form-item>
        <el-form-item label="券名称">
          <el-input v-model="form.couponName" maxlength="64" />
        </el-form-item>
        <el-form-item label="优惠金额">
          <el-input-number v-model="form.discountAmount" :min="0" :max="10000" :precision="2" />
          <span class="hint">元，无门槛，发给分享者</span>
        </el-form-item>
        <el-form-item label="每人每天最多">
          <el-input-number v-model="form.dailyLimit" :min="1" :max="9999" />
          <span class="hint">张</span>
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
        顾客在「我的」里把小程序分享给好友。同一个被邀请手机号只给分享者发一次；两种时机都打开时，也只发一张。自己点自己的分享、点开前已经在本店下过单的，不发。对方打开时如果已经授权过手机号，则只会在首单支付时发放。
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
