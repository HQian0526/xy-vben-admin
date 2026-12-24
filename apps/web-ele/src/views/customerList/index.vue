<!-- eslint-disable vue/no-unused-refs -->
<!-- eslint-disable unicorn/prefer-spread -->
<!-- eslint-disable no-console -->
<script lang="ts" setup>
import { computed, onMounted, reactive, ref } from 'vue';

import { useUserStore } from '@vben/stores';
import { ElMessage, ElMessageBox } from 'element-plus';

import {
  addStoreBlacklistApi,
  assistStoreMemberRechargeApi,
  getCustomerListApi,
  updateStoreMemberStatusApi,
  verifyStoreMemberDebitApi,
} from '#/api';
import Edit from '#/components/edit/index.vue';
import Filter from '#/components/filter/index.vue';
import Table from '#/components/table/index.vue';
import { $t } from '#/locales';
import { ensurePcStoreId, pcStoreId } from '#/store';

const userStore = useUserStore();
const isAdmin = computed(
  () => Number(userStore.userInfo?.identityType) === 3,
);

const isLoading = ref(false);
const total = ref(10);
const pageInfo = reactive({
  pageNum: 1,
  pageSize: 10,
});
const searchParams = ref<Record<string, any>>({});
const tableConfig = reactive({
  list: [
    {
      prop: 'realName',
      label: $t('global.customerList.realName'),
    },
    {
      prop: 'phone',
      label: $t('global.customerList.phone'),
    },
    {
      prop: 'sex',
      label: $t('global.user.sex'),
      filter: (value: any) => {
        if (value === 0 || value === '0') return $t('global.user.woman');
        if (value === 1 || value === '1') return $t('global.user.man');
        return $t('global.user.sexUnset');
      },
    },
    {
      prop: 'storeName',
      label: $t('global.customerList.storeName'),
    },
    {
      prop: 'isMember',
      type: 'tag',
      label: $t('global.customerList.memberStatus'),
      width: '110px',
      tagType: (row: any) => (Number(row.isMember) === 1 ? 'success' : 'info'),
      filter: (value: any) =>
        Number(value) === 1
          ? $t('global.customerList.memberUser')
          : $t('global.customerList.basicUser'),
    },
    {
      prop: 'memberBalance',
      label: $t('global.customerList.memberBalance'),
      filter: (value: any) => {
        const n = Number(value);
        return Number.isFinite(n) ? n.toFixed(2) : '0.00';
      },
    },
    {
      prop: 'email',
      label: $t('global.user.email'),
    },
    {
      prop: 'createdTime',
      label: $t('global.user.createTime'),
      filter: (value: any) => {
        return value ? String(value).slice(0, 10) : '';
      },
    },
    {
      prop: 'operation',
      label: $t('global.operation'),
      fixed: 'right',
      width: '280px',
      operations: [
        {
          type: 'primary',
          label: $t('global.btn.edit'),
          isShow: () => true,
        },
        {
          type: 'success',
          label: $t('global.customerList.recharge'),
          isShow: () => true,
        },
        {
          type: 'warning',
          label: $t('global.customerList.verify'),
          isShow: () => true,
        },
        {
          type: 'danger',
          label: $t('global.btn.blacklist'),
          isShow: () => true,
        },
      ],
    },
  ],
});
const list = reactive([]);
const itemVisible = ref(false);
const formTitle = ref($t('global.btn.edit'));
const formInfo = ref<Record<string, any>>({});
const editConfig = reactive([
  {
    label: $t('global.customerList.memberStatus'),
    name: 'isMember',
    type: 'select',
    span: 24,
    options: [
      { label: $t('global.customerList.basicUser'), value: 0 },
      { label: $t('global.customerList.memberUser'), value: 1 },
    ],
  },
]);
const editRules = reactive({
  isMember: [
    {
      required: true,
      type: 'number',
      message: $t('global.pleaseSelect') + $t('global.customerList.memberStatus'),
      trigger: 'change',
    },
  ],
});

const formConfig = reactive({
  list: [
    {
      type: 'input',
      prop: 'phone',
      label: $t('global.customerList.phone'),
      value: '',
      placeholder: `${$t('global.pleaseEnter')}${$t('global.customerList.phone')}`,
    },
  ],
});

const search = (form: any) => {
  searchParams.value = { ...form };
  pageInfo.pageNum = 1;
  getCustomerList();
};

const reset = () => {
  formConfig.list.forEach((item) => {
    item.value = null;
  });
  searchParams.value = {};
  pageInfo.pageNum = 1;
  getCustomerList();
};

const handleClick = (row: any, label: string) => {
  switch (label) {
    case $t('global.btn.edit'): {
      handleEdit(row);
      break;
    }
    case $t('global.customerList.recharge'): {
      openRecharge(row);
      break;
    }
    case $t('global.customerList.verify'): {
      openVerify(row);
      break;
    }
    case $t('global.btn.blacklist'): {
      handleBlacklist(row);
      break;
    }
    // No default
  }
};

//* *************帮顾客储值 **************
const rechargeVisible = ref(false);
const rechargeSaving = ref(false);
const rechargeRow = ref<null | Record<string, any>>(null);
const rechargeForm = reactive({
  amount: '',
  remark: '',
});

const openRecharge = (row: any) => {
  const phone = String(row?.phone || '').trim();
  if (!row?.id && !phone) {
    ElMessage.warning($t('global.customerList.customerRequired'));
    return;
  }
  rechargeRow.value = row;
  rechargeForm.amount = '';
  rechargeForm.remark = '';
  rechargeVisible.value = true;
};

const confirmRecharge = async () => {
  const row = rechargeRow.value;
  if (!row) return;
  const amount = Number(rechargeForm.amount);
  if (!Number.isFinite(amount) || amount < 0.01) {
    ElMessage.warning($t('global.customerList.amountRequired'));
    return;
  }
  try {
    await ElMessageBox.confirm(
      $t('global.customerList.confirmRecharge').replace(
        '{amount}',
        amount.toFixed(2),
      ),
      $t('global.tip'),
      { type: 'warning' },
    );
  } catch {
    return;
  }
  const payload: Record<string, any> = { amount };
  if (row.id !== null && row.id !== undefined && row.id !== '') {
    payload.userId = String(row.id);
  } else if (row.phone) {
    payload.phone = row.phone;
  }
  const remark = rechargeForm.remark.trim();
  if (remark) payload.remark = remark;
  if (
    isAdmin.value &&
    row.bindStoreId !== null &&
    row.bindStoreId !== undefined &&
    row.bindStoreId !== ''
  ) {
    payload.storeId = String(row.bindStoreId);
  }
  try {
    rechargeSaving.value = true;
    const res = await assistStoreMemberRechargeApi(payload);
    if (res.code === 200) {
      ElMessage.success($t('global.customerList.rechargeSuccess'));
      rechargeVisible.value = false;
      getCustomerList();
    } else {
      ElMessage.error(res.msg || res.message || $t('global.message.error'));
    }
  } catch {
    // 错误已由请求拦截器提示
  } finally {
    rechargeSaving.value = false;
  }
};

//* *************会员核验（扣减储值） **************
const verifyVisible = ref(false);
const verifySaving = ref(false);
const verifyRow = ref<null | Record<string, any>>(null);
const verifyForm = reactive({
  amount: '',
  remark: '',
});

const openVerify = (row: any) => {
  const phone = String(row?.phone || '').trim();
  if (!phone) {
    ElMessage.warning($t('global.customerList.phoneRequired'));
    return;
  }
  verifyRow.value = row;
  verifyForm.amount = '';
  verifyForm.remark = '';
  verifyVisible.value = true;
};

const confirmVerify = async () => {
  const row = verifyRow.value;
  if (!row) return;
  const amount = Number(verifyForm.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    ElMessage.warning($t('global.customerList.amountRequired'));
    return;
  }
  try {
    await ElMessageBox.confirm(
      $t('global.customerList.confirmVerify').replace(
        '{amount}',
        amount.toFixed(2),
      ),
      $t('global.tip'),
      { type: 'warning' },
    );
  } catch {
    return;
  }
  const payload: Record<string, any> = {
    phone: row.phone,
    amount,
  };
  const remark = verifyForm.remark.trim();
  if (remark) payload.remark = remark;
  if (
    isAdmin.value &&
    row.bindStoreId !== null &&
    row.bindStoreId !== undefined &&
    row.bindStoreId !== ''
  ) {
    payload.storeId = String(row.bindStoreId);
  }
  try {
    verifySaving.value = true;
    const res = await verifyStoreMemberDebitApi(payload);
    if (res.code === 200) {
      ElMessage.success($t('global.customerList.verifySuccess'));
      verifyVisible.value = false;
      getCustomerList();
    } else {
      ElMessage.error(res.msg || res.message || $t('global.message.error'));
    }
  } catch {
    // 错误已由请求拦截器提示
  } finally {
    verifySaving.value = false;
  }
};

const handleEdit = (row: any) => {
  formTitle.value = $t('global.btn.edit');
  formInfo.value = {
    userId: row.id != null ? String(row.id) : '',
    storeId: row.bindStoreId != null ? String(row.bindStoreId) : '',
    isMember: Number(row.isMember) === 1 ? 1 : 0,
  };
  itemVisible.value = true;
};

const closeDialog = () => {
  itemVisible.value = false;
};

const confirmDialog = async (_title: string, data: any) => {
  const payload: Record<string, any> = {
    userId: data.userId,
    isMember: Number(data.isMember) === 1 ? 1 : 0,
  };
  if (isAdmin.value && data.storeId) {
    payload.storeId = data.storeId;
  }
  if (payload.isMember === 0) {
    try {
      await ElMessageBox.confirm(
        $t('global.customerList.confirmDemoteChain'),
        $t('global.tip'),
        { type: 'warning' },
      );
    } catch {
      return;
    }
  }
  try {
    const res = await updateStoreMemberStatusApi(payload);
    if (res.code === 200) {
      ElMessage({
        type: 'success',
        message: $t('global.message.success'),
      });
      itemVisible.value = false;
      getCustomerList();
    } else {
      ElMessage({
        type: 'error',
        message: res.msg || res.message || $t('global.message.error'),
      });
    }
  } catch {}
};

const handleCurrentChange = (currentPage: number) => {
  pageInfo.pageNum = currentPage;
  getCustomerList();
};

const handleSizeChange = (pageSize: number) => {
  pageInfo.pageSize = pageSize;
  getCustomerList();
};

const handleBlacklist = (row: any) => {
  try {
    ElMessageBox.confirm(
      $t('global.message.confirmBlacklist'),
      $t('global.tip'),
      {
        confirmButtonText: $t('global.btn.confirm'),
        cancelButtonText: $t('global.btn.cancel'),
        type: 'warning',
      },
    ).then(async () => {
      const payload: Record<string, any> = {
        userId: row.id != null ? String(row.id) : undefined,
      };
      if (row.phone) {
        payload.phone = row.phone;
      }
      if (isAdmin.value && row.bindStoreId != null && row.bindStoreId !== '') {
        payload.storeId = String(row.bindStoreId);
      }
      const res = await addStoreBlacklistApi(payload);
      if (res.code === 200) {
        ElMessage({
          type: 'success',
          message: $t('global.message.success'),
        });
        getCustomerList();
      } else {
        ElMessage({
          type: 'error',
          message: res.msg || $t('global.message.error'),
        });
      }
    });
  } catch (error) {
    console.log(error);
  }
};

const getCustomerList = async () => {
  const obj: Record<string, any> = {
    ...searchParams.value,
    pageNum: pageInfo.pageNum,
    pageSize: pageInfo.pageSize,
  };
  const storeId = pcStoreId();
  if (storeId) {
    obj.bindStoreId = storeId;
  }
  try {
    isLoading.value = true;
    const res = await getCustomerListApi(obj);
    if (res.code === 200) {
      list.length = 0;
      list.push(...(res.data.list || []));
      total.value = res.data.total;
      isLoading.value = false;
    } else {
      isLoading.value = false;
      ElMessage({
        type: 'error',
        message: $t('global.message.searchError'),
      });
    }
  } catch (error) {
    isLoading.value = false;
    console.log(error);
  }
};

onMounted(async () => {
  await ensurePcStoreId();
  getCustomerList();
});
</script>

<template>
  <div v-loading="isLoading" class="pd5">
    <el-card>
      <Filter :form-config="formConfig" @search="search" @reset="reset" />
    </el-card>
    <el-card class="table-box mgt5">
      <Table
        :table-config="tableConfig"
        :list="list"
        :total="total"
        @handle-click="handleClick"
        @handle-current-change="handleCurrentChange"
        @handle-size-change="handleSizeChange"
      />
    </el-card>
    <Edit
      :form-config="editConfig"
      :form-rules="editRules"
      :title="formTitle"
      :form-info="formInfo"
      :visible="itemVisible"
      @close="closeDialog"
      @confirm="confirmDialog"
    />

    <!-- 帮顾客储值 -->
    <el-dialog
      v-model="rechargeVisible"
      :title="$t('global.customerList.recharge')"
      width="480px"
      :append-to-body="true"
      :close-on-click-modal="false"
    >
      <el-form label-width="90px">
        <el-form-item :label="$t('global.customerList.realName')">
          <span>{{ rechargeRow?.realName || '—' }}</span>
        </el-form-item>
        <el-form-item :label="$t('global.customerList.phone')">
          <span>{{ rechargeRow?.phone || '—' }}</span>
        </el-form-item>
        <el-form-item :label="$t('global.customerList.memberBalance')">
          <span>¥{{ Number(rechargeRow?.memberBalance || 0).toFixed(2) }}</span>
        </el-form-item>
        <el-form-item
          :label="$t('global.customerList.rechargeAmount')"
          required
        >
          <el-input
            v-model="rechargeForm.amount"
            :placeholder="$t('global.customerList.amountPlaceholder')"
            clearable
          >
            <template #append>{{ $t('global.customerList.yuan') }}</template>
          </el-input>
        </el-form-item>
        <el-form-item :label="$t('global.customerList.remark')">
          <el-input
            v-model="rechargeForm.remark"
            type="textarea"
            :rows="2"
            maxlength="200"
            show-word-limit
            :placeholder="$t('global.customerList.remarkPlaceholder')"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="rechargeVisible = false">
          {{ $t('global.btn.cancel') }}
        </el-button>
        <el-button
          type="primary"
          :loading="rechargeSaving"
          @click="confirmRecharge"
        >
          {{ $t('global.btn.confirm') }}
        </el-button>
      </template>
    </el-dialog>

    <!-- 会员核验（扣减储值） -->
    <el-dialog
      v-model="verifyVisible"
      :title="$t('global.customerList.verify')"
      width="480px"
      :append-to-body="true"
      :close-on-click-modal="false"
    >
      <el-form label-width="90px">
        <el-form-item :label="$t('global.customerList.phone')">
          <span>{{ verifyRow?.phone || '—' }}</span>
        </el-form-item>
        <el-form-item :label="$t('global.customerList.memberBalance')">
          <span>¥{{ Number(verifyRow?.memberBalance || 0).toFixed(2) }}</span>
        </el-form-item>
        <el-form-item :label="$t('global.customerList.verifyAmount')" required>
          <el-input
            v-model="verifyForm.amount"
            :placeholder="$t('global.customerList.amountPlaceholder')"
            clearable
          >
            <template #append>{{ $t('global.customerList.yuan') }}</template>
          </el-input>
        </el-form-item>
        <el-form-item :label="$t('global.customerList.remark')">
          <el-input
            v-model="verifyForm.remark"
            type="textarea"
            :rows="2"
            maxlength="200"
            show-word-limit
            :placeholder="$t('global.customerList.remarkPlaceholder')"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="verifyVisible = false">
          {{ $t('global.btn.cancel') }}
        </el-button>
        <el-button
          type="primary"
          :loading="verifySaving"
          @click="confirmVerify"
        >
          {{ $t('global.btn.confirm') }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
@use "#/styles/style.scss" as *;
</style>
