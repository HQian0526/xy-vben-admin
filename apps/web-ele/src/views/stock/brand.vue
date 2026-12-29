<!-- 品牌馆：左侧商品分类，右侧维护该分类下的品牌 -->
<script lang="ts" setup>
import { onMounted, reactive, ref } from 'vue';

import { Plus } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';

import {
  addStoreBrandApi,
  deleteStoreBrandApi,
  getCatagoryListApi,
  getStoreBrandApi,
  updateStoreBrandApi,
} from '#/api';
import Filter from '#/components/filter/index.vue';
import Table from '#/components/table/index.vue';
import Tree from '#/components/tree/index.vue';
import { $t } from '#/locales';
import { ensurePcStoreId, pcStoreId } from '#/store';

const isLoading = ref(false);
const treeKey = ref(0);
const treeData = ref<Array<Record<string, any>>>([]);
const selectedCatagoryId = ref<any>(null);
const selectedCatagoryName = ref('');
const treePage = ref(1);
const treeHasMore = ref(false);
const total = ref(0);
const pageInfo = reactive({
  pageNum: 1,
  pageSize: 10,
});
const searchParams = ref<Record<string, any>>({});
const list = ref<any[]>([]);
const formConfig = reactive({
  list: [
    {
      type: 'input',
      prop: 'brandName',
      label: $t('global.stockBrand.brandName'),
      value: '',
      placeholder: $t('global.pleaseEnter') + $t('global.stockBrand.brandName'),
    },
  ] as Array<Record<string, any>>,
});
const tableConfig = reactive({
  list: [
    {
      prop: 'brandName',
      label: $t('global.stockBrand.brandName'),
      minWidth: '160px',
      cellMode: 'nowrap',
    },
    {
      prop: 'catagoryName',
      label: $t('global.product.catagory'),
      minWidth: '140px',
      cellMode: 'nowrap',
    },
    {
      prop: 'goodsCount',
      label: $t('global.stockBrand.goodsCount'),
      minWidth: '110px',
      cellMode: 'nowrap',
    },
    {
      prop: 'sortNum',
      label: $t('global.stockBrand.sortNum'),
      minWidth: '90px',
      cellMode: 'nowrap',
    },
  ],
  opera: {
    label: $t('global.operation'),
    width: '160px',
    list: [
      { label: $t('global.btn.edit'), type: 'primary' },
      { label: $t('global.btn.delete'), type: 'danger' },
    ],
  },
});
const editVisible = ref(false);
const editSaving = ref(false);
const editForm = reactive({
  id: '',
  brandName: '',
  sortNum: 0,
});

const loadCategoryTree = async (append = false) => {
  const storeId = pcStoreId();
  if (!storeId) {
    treeData.value = [];
    return;
  }
  const pageNum = append ? treePage.value + 1 : 1;
  const res = await getCatagoryListApi({
    storeId,
    pageNum,
    pageSize: 50,
  });
  const rows = res?.data?.list || [];
  const mapped = rows.map((item: any) => ({
    id: item.catagoryId,
    label: item.catagoryName,
  }));
  treeData.value = append ? treeData.value.concat(mapped) : mapped;
  treePage.value = pageNum;
  treeHasMore.value = pageNum < Number(res?.data?.pages || 1);
};

const getList = async () => {
  const storeId = pcStoreId();
  if (!storeId || !selectedCatagoryId.value) {
    list.value = [];
    total.value = 0;
    return;
  }
  isLoading.value = true;
  try {
    const res = await getStoreBrandApi({
      storeId,
      catagoryId: selectedCatagoryId.value,
      brandName: searchParams.value.brandName || undefined,
      pageNum: pageInfo.pageNum,
      pageSize: pageInfo.pageSize,
    });
    if (res.code === 200) {
      list.value = res.data?.list || [];
      total.value = Number(res.data?.total || 0);
    } else {
      ElMessage.error(res.msg || $t('global.message.searchError'));
    }
  } catch (error) {
    console.log(error);
  } finally {
    isLoading.value = false;
  }
};

const handleTreeSelected = (currentData: any) => {
  selectedCatagoryId.value = currentData?.id ?? null;
  selectedCatagoryName.value = currentData?.label || '';
  pageInfo.pageNum = 1;
  getList();
};

const search = (form: any) => {
  searchParams.value = { ...form };
  pageInfo.pageNum = 1;
  getList();
};

const reset = () => {
  formConfig.list.forEach((item) => {
    item.value = '';
  });
  searchParams.value = {};
  pageInfo.pageNum = 1;
  getList();
};

const openAdd = () => {
  if (!selectedCatagoryId.value) {
    ElMessage.warning($t('global.stockBrand.selectCategory'));
    return;
  }
  editForm.id = '';
  editForm.brandName = '';
  editForm.sortNum = 0;
  editVisible.value = true;
};

const handleClick = (row: any, label: string) => {
  if (label === $t('global.btn.edit')) {
    editForm.id = String(row.id || '');
    editForm.brandName = row.brandName || '';
    editForm.sortNum = Number(row.sortNum || 0);
    editVisible.value = true;
    return;
  }
  if (label === $t('global.btn.delete')) {
    handleDelete(row);
  }
};

const saveBrand = async () => {
  const brandName = String(editForm.brandName || '').trim();
  if (!brandName) {
    ElMessage.warning($t('global.pleaseEnter') + $t('global.stockBrand.brandName'));
    return;
  }
  editSaving.value = true;
  try {
    const payload = {
      id: editForm.id || undefined,
      storeId: pcStoreId(),
      catagoryId: selectedCatagoryId.value,
      brandName,
      sortNum: Number(editForm.sortNum || 0),
    };
    const res = editForm.id
      ? await updateStoreBrandApi(payload)
      : await addStoreBrandApi(payload);
    if (res.code === 200) {
      ElMessage.success($t('global.message.success'));
      editVisible.value = false;
      getList();
    } else {
      ElMessage.error(res.msg || $t('global.message.error'));
    }
  } catch (error) {
    console.log(error);
  } finally {
    editSaving.value = false;
  }
};

const handleDelete = (row: any) => {
  if (Number(row.goodsCount || 0) > 0) {
    ElMessage.warning($t('global.stockBrand.deleteNeedClear'));
    return;
  }
  ElMessageBox.confirm(
    $t('global.stockBrand.deleteConfirm'),
    $t('global.tip'),
    {
      confirmButtonText: $t('global.btn.confirm'),
      cancelButtonText: $t('global.btn.cancel'),
      type: 'warning',
    },
  ).then(async () => {
    const res = await deleteStoreBrandApi({ id: row.id });
    if (res.code === 200) {
      ElMessage.success($t('global.message.success'));
      getList();
    } else {
      ElMessage.error(res.msg || $t('global.message.error'));
    }
  });
};

onMounted(async () => {
  await ensurePcStoreId();
  await loadCategoryTree();
  if (treeData.value[0]) {
    handleTreeSelected(treeData.value[0]);
  }
});
</script>

<template>
  <div v-loading="isLoading" class="brand-page pd5">
    <el-card class="tree-card xy-scroll">
      <div class="tree-title">{{ $t('global.product.catagory') }}</div>
      <Tree
        :key="treeKey"
        :tree-data="treeData"
        :show-checkbox="false"
        @selected="handleTreeSelected"
      />
      <el-button
        v-if="treeHasMore"
        class="tree-more"
        text
        type="primary"
        @click="loadCategoryTree(true)"
      >
        {{ $t('global.salesReport.loadMore') }}
      </el-button>
    </el-card>
    <div class="right-content">
      <el-card>
        <Filter :form-config="formConfig" @search="search" @reset="reset">
          <template #extra>
            <el-button type="success" :icon="Plus" @click="openAdd">
              {{ $t('global.btn.add') }}
            </el-button>
          </template>
        </Filter>
      </el-card>
      <el-card class="table-box mgt5">
        <div class="brand-head">
          {{ selectedCatagoryName || $t('global.stockBrand.selectCategory') }}
        </div>
        <Table
          :table-config="tableConfig"
          :list="list"
          :total="total"
          @handle-click="handleClick"
          @handle-current-change="(page: number) => { pageInfo.pageNum = page; getList(); }"
          @handle-size-change="(size: number) => { pageInfo.pageSize = size; pageInfo.pageNum = 1; getList(); }"
        />
      </el-card>
    </div>

    <el-dialog
      v-model="editVisible"
      :title="editForm.id ? $t('global.btn.edit') : $t('global.btn.add')"
      width="480px"
      :close-on-click-modal="false"
    >
      <el-form label-width="90px">
        <el-form-item :label="$t('global.product.catagory')">
          <el-input :model-value="selectedCatagoryName" disabled />
        </el-form-item>
        <el-form-item :label="$t('global.stockBrand.brandName')" required>
          <el-input
            v-model="editForm.brandName"
            maxlength="64"
            :placeholder="$t('global.pleaseEnter') + $t('global.stockBrand.brandName')"
          />
        </el-form-item>
        <el-form-item :label="$t('global.stockBrand.sortNum')">
          <el-input-number v-model="editForm.sortNum" :min="0" :max="9999" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">{{ $t('global.btn.cancel') }}</el-button>
        <el-button type="primary" :loading="editSaving" @click="saveBrand">
          {{ $t('global.btn.save') }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
@use "#/styles/style.scss" as *;

.brand-page {
  flex-direction: row;
  gap: 10px;
}

.tree-card {
  flex-shrink: 0;
  width: 200px;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
}

.tree-title {
  margin-bottom: 10px;
  font-weight: 600;
}

.tree-more {
  margin-top: 8px;
}

.right-content {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.table-box {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.brand-head {
  margin-bottom: 10px;
  font-weight: 600;
}
</style>
