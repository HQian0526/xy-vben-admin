<script lang="ts" setup>
import { computed, defineEmits, defineProps, reactive } from 'vue';

import {
  ElButton,
  ElImage,
  ElInput,
  ElOption,
  ElPagination,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag,
} from 'element-plus';

import { formatDateTime, looksLikeDateTime, resolveFileUrl } from '#/utils';

import CellClamp from './CellClamp.vue';
import { resolveCellMode, resolveMinWidth } from './columnLayout';

const props = defineProps({
  tableConfig: {
    type: Object,
    default: () => ({
      list: [],
    }),
  },
  list: {
    type: Array,
    default: () => [],
  },
  total: {
    type: Number,
    default: 20,
  },
  isTree: {
    type: Boolean,
    default: false,
  },
  pagination: {
    type: Boolean,
    default: true,
  },
  // 列表页无分页时也要占满卡片并内部滚动；弹窗里的小表保持随内容增高
  fill: {
    default: undefined,
  },
});

const emit = defineEmits<{
  // 点击操作按钮
  (e: 'handleClick', obj: Record<string, any>, label: string): void;
  // 页码改变
  (e: 'handleCurrentChange', currentPage: number): void;
  // 页码大小改变
  (e: 'handleSizeChange', pageSize: number): void;
}>();

const page = reactive({
  currentPage: 1,
  pageSize: 10,
});

const shouldFill = computed(
  () => props.fill ?? props.pagination !== false,
);

// ElPagination 要求 total 必须是 number，否则会直接不渲染
const paginationTotal = computed(() => {
  const n = Number(props.total);
  return Number.isFinite(n) ? n : 0;
});

const splitImagePaths = (url?: null | string) =>
  String(url || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

// 拼接图片完整地址（相对路径拼全局文件前缀）。多图时列表展示第一张。
const getImageUrl = (url: string) => {
  return resolveFileUrl(splitImagePaths(url)[0] || '');
};

const getImagePreviewList = (url: string) =>
  splitImagePaths(url).map((item) => resolveFileUrl(item));

const isTimeProp = (prop?: string) => {
  const name = String(prop || '');
  return name === 'time' || /(?:Time|Date)$/.test(name);
};

const cellModeOf = (item: Record<string, any>) => resolveCellMode(item);

const minWidthOf = (item: Record<string, any>) =>
  resolveMinWidth(item, cellModeOf(item));

const formatCellText = (item: Record<string, any>, row: Record<string, any>) => {
  const raw = item.filter
    ? item.filter(row?.[item.prop], row)
    : row?.[item.prop];
  if (raw == null || raw === '') {
    return raw;
  }
  const text = String(raw);
  if (text === '--') {
    return text;
  }
  if (isTimeProp(item.prop) || looksLikeDateTime(text) || text.includes('T')) {
    const withTime = text.length > 10;
    return formatDateTime(text, withTime) || text;
  }
  return raw;
};

// 点击操作按钮
const handleClick = (row: any, label: string) => {
  emit('handleClick', row, label);
};

const OPERATION_GAP = 6;

const isOperationVisible = (op: Record<string, any>, row?: Record<string, any>) => {
  if (typeof op?.isShow === 'function') {
    try {
      return Boolean(op.isShow(row || {}));
    } catch {
      return true;
    }
  }
  if (op?.show === false) {
    return false;
  }
  return true;
};

const buttonsWidth = (operations: Array<Record<string, any>>) => {
  const width = operations.reduce((sum: number, op: Record<string, any>) => {
    const label = String(op?.label || '');
    return sum + Math.max(label.length, 2) * 14 + 32;
  }, 0);
  const gaps = Math.max(operations.length - 1, 0) * OPERATION_GAP;
  return Math.max(width + gaps + 28, 88);
};

const operationColumnWidth = (item: Record<string, any>) => {
  const operations = Array.isArray(item.operations) ? item.operations : [];
  const rows = Array.isArray(props.list) ? props.list : [];
  if (rows.length === 0) {
    return `${buttonsWidth(operations.filter((op) => isOperationVisible(op)))}px`;
  }
  let maxWidth = 88;
  rows.forEach((row: Record<string, any>) => {
    const visible = operations.filter((op) => isOperationVisible(op, row));
    maxWidth = Math.max(maxWidth, buttonsWidth(visible));
  });
  return `${maxWidth}px`;
};

// 页码改变
const handleCurrentChange = (currentPage: number) => {
  page.currentPage = currentPage;
  emit('handleCurrentChange', currentPage);
};

// 页码大小改变
const handleSizeChange = (pageSize: number) => {
  page.pageSize = pageSize;
  emit('handleSizeChange', pageSize);
};
</script>

<template>
  <div
    class="table-container"
    :class="{ 'is-fill': shouldFill, 'is-tree': props.isTree }"
  >
    <div class="table-body">
      <ElTable
        :data="props.list"
        :stripe="props.stripe ? props.stripe : false"
        :row-key="props.isTree ? 'id' : undefined"
        :height="shouldFill ? '100%' : undefined"
        style="width: 100%"
      >
      <template
        v-for="(item, index) in props.tableConfig.list"
        :key="item.prop"
      >
        <!-- 索引列 -->
        <ElTableColumn
          v-if="item.prop === 'index'"
          :label="item.label ? item.label : ''"
          type="index"
          width="50"
        />
        <!-- 彩色标签列 -->
        <ElTableColumn
          v-else-if="item.type === 'tag'"
          :prop="item.prop"
          :label="item.label"
          :width="item.width"
          :min-width="minWidthOf(item)"
          :sortable="item.sortable ? item.sortable : false"
          class-name="cell-mode-nowrap"
        >
          <template #default="scope">
            <ElTag
              :type="
                item.tagType ? item.tagType(scope.row) : 'info'
              "
              size="small"
            >
              {{ formatCellText(item, scope.row) }}
            </ElTag>
          </template>
        </ElTableColumn>
        <!-- 字典/过滤器赋值列 如1男 2女 -->
        <ElTableColumn
          v-else-if="item.filter"
          :prop="item.prop"
          :label="item.label"
          :width="item.width"
          :min-width="minWidthOf(item)"
          :sortable="item.sortable ? item.sortable : false"
          :class-name="`cell-mode-${cellModeOf(item)}`"
        >
          <template #default="scope">
            <CellClamp :text="formatCellText(item, scope.row)" :mode="cellModeOf(item)" />
          </template>
        </ElTableColumn>
        <!-- 表格内input框编辑列 -->
        <ElTableColumn
          v-else-if="item.type && item.type === 'input'"
          :prop="item.prop"
          :label="item.label"
          :width="item.width"
          :min-width="minWidthOf(item)"
          :sortable="item.sortable ? item.sortable : false"
        >
          <template #default="scope">
            <ElInput
              v-model="scope.row[item.prop]"
              :placeholder="$t('global.pleaseEnter')"
            />
          </template>
        </ElTableColumn>
        <!-- 表格内select下拉框编辑列 -->
        <ElTableColumn
          v-else-if="item.type && item.type === 'select'"
          :prop="item.prop"
          :label="item.label"
          :width="item.width"
          :min-width="minWidthOf(item)"
          :sortable="item.sortable ? item.sortable : false"
        >
          <template #default="scope">
            <ElSelect
              v-model="scope.row[item.prop]"
              :placeholder="$t('global.pleaseSelect')"
              style="width: 100%"
            >
              <ElOption
                v-for="(itemSelect, indexSelect) in item.options"
                :label="itemSelect.label"
                :value="Number(itemSelect.value)"
                :key="indexSelect"
              />
            </ElSelect>
          </template>
        </ElTableColumn>
        <!-- 表格内数字输入框编辑列 -->
        <ElTableColumn
          v-else-if="item.type && item.type === 'number'"
          :prop="item.prop"
          :label="item.label"
          :width="item.width"
          :min-width="minWidthOf(item)"
          :sortable="item.sortable ? item.sortable : false"
        >
          <template #default="scope">
            <el-input-number
              v-model="scope.row[item.prop]"
              :min="item.min ? item.min : 0"
              :max="item.max ? item.max : 999999"
            />
          </template>
        </ElTableColumn>
        <!-- 图片列：单元格内居中展示 -->
        <ElTableColumn
          v-else-if="item.type && item.type === 'image'"
          :prop="item.prop"
          :label="item.label"
          :width="item.width || '100px'"
          :sortable="item.sortable ? item.sortable : false"
          align="center"
        >
          <template #default="scope">
            <div class="table-img-cell">
              <ElImage
                v-if="scope.row[item.prop]"
                :src="getImageUrl(scope.row[item.prop])"
                :preview-src-list="getImagePreviewList(scope.row[item.prop])"
                fit="cover"
                style="width: 50px; height: 50px"
              />
            </div>
          </template>
        </ElTableColumn>
        <!-- 操作列 -->
        <ElTableColumn
          v-else-if="item.prop === 'operation'"
          :fixed="item.fixed || 'right'"
          :label="item.label"
          :width="item.width || operationColumnWidth(item)"
          :min-width="item.minWidth || operationColumnWidth(item)"
          :sortable="item.sortable ? item.sortable : false"
        >
          <template #default="scope">
            <div class="table-ops">
              <template v-for="(op, ind) in item.operations" :key="ind">
                <ElButton
                  :style="{
                    display: op.isShow && !op.isShow(scope.row) ? 'none' : '',
                  }"
                  :type="op.type !== 'text' ? op.type : 'primary'"
                  :link="op.type === 'text' ? true : false"
                  @click="handleClick(scope.row, op.label)"
                >
                  {{ op.label }}
                </ElButton>
              </template>
            </div>
          </template>
        </ElTableColumn>
        <!-- 正常列 -->
        <ElTableColumn
          v-else
          :prop="item.prop"
          :label="item.label"
          :width="item.width"
          :min-width="minWidthOf(item)"
          :sortable="item.sortable ? item.sortable : false"
          :class-name="`cell-mode-${cellModeOf(item)}`"
        >
          <template #default="scope">
            <CellClamp :text="formatCellText(item, scope.row)" :mode="cellModeOf(item)" />
          </template>
        </ElTableColumn>
      </template>
      </ElTable>
    </div>
    <!-- 分页：单独占位，避免被表格 height:100% 挤出卡片 -->
    <div
      v-if="props.pagination !== false"
      class="table-pagination"
    >
      <ElPagination
        v-model:current-page="page.currentPage"
        v-model:page-size="page.pageSize"
        :page-sizes="[10, 20, 30, 40, 50]"
        background
        layout="total, sizes, prev, pager, next, jumper"
        :total="paginationTotal"
        @size-change="handleSizeChange"
        @current-change="handleCurrentChange"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.table-container {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.table-container.is-fill {
  height: 100%;
  overflow: hidden;
}

.table-body {
  min-height: 0;
}

.table-container.is-fill .table-body {
  flex: 1;
  overflow: hidden;
}

.table-pagination {
  display: flex;
  flex-shrink: 0;
  justify-content: flex-end;
  margin-top: 10px;
}

.table-ops {
  display: inline-flex;
  flex-wrap: nowrap;
  gap: 6px;
  align-items: center;
  white-space: nowrap;
}

.table-ops :deep(.el-button + .el-button) {
  margin-left: 0;
}

.table-img-cell {
  display: flex;
  align-items: center;
  justify-content: center;
}

.table-container.is-tree :deep(.el-table .cell) {
  display: flex;
  align-items: center;
}

.table-container.is-tree :deep(.el-table__indent),
.table-container.is-tree :deep(.el-table__placeholder),
.table-container.is-tree :deep(.el-table__expand-icon) {
  flex-shrink: 0;
}

.table-container.is-tree :deep(.cell-clamp) {
  flex: 1;
  width: auto;
  min-width: 0;
}

.table-container :deep(.cell-mode-nowrap .cell),
.table-container :deep(.cell-mode-full .cell) {
  overflow: visible;
  text-overflow: clip;
}

.table-container :deep(.cell-mode-nowrap .cell) {
  white-space: nowrap;
}
</style>
