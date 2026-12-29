<!-- eslint-disable vue/no-unused-refs -->
<!-- eslint-disable unicorn/prefer-spread -->
<!-- eslint-disable no-console -->
<script lang="ts" setup>
import { Refresh, Search } from '@element-plus/icons-vue';
import {
  ElButton,
  ElCheckbox,
  ElCheckboxGroup,
  ElDatePicker,
  ElForm,
  ElFormItem,
  ElInput,
  ElOption,
  ElRadio,
  ElRadioGroup,
  ElSelect
} from 'element-plus';
import { defineEmits, defineProps, onMounted, reactive, ref, watch } from 'vue';

import { $t } from '#/locales';

// 添加表单引用

const props = defineProps({
  formConfig: {
    type: Object,
    default: () => ({
      list: [] as Array<{
        clearable: boolean;
        label: string;
        placeholder: string;
        prop: string;
        type: string;
        value: any;
      }>,
    }),
  },
});
const emit = defineEmits<{
  (e: 'search', obj: Record<string, any>): void;
  (e: 'reset', obj: Record<string, any>): void;
}>();
const form = reactive({});
const formRef = ref();
const search = () => {
  emit('search', form);
};

const reset = async () => {
  props.formConfig.list.forEach((item: any) => {
    syncFormItem(item);
  });
  emit('reset', form);
};

const syncFormItem = (item: any) => {
  if (item.type === 'dateRange') {
    form[item.startProp] = item.startValue ? item.startValue : undefined;
    form[item.endProp] = item.endValue ? item.endValue : undefined;
    return;
  }
  if (item.prop) {
    form[item.prop] = item.value ? item.value : undefined;
  }
};

// 将formConfig中的值同步到form对象
const initFormData = () => {
  props.formConfig.list.forEach((item: any) => {
    syncFormItem(item);
  });
};

// 初始化方法改为在 onMounted 中执行
onMounted(() => {
  initFormData();
});

// 监听formConfig变化（如果父组件可能动态改变formConfig）
watch(() => props.formConfig.list, initFormData, { deep: true });
</script>

<template>
  <ElForm ref="formRef" :inline="true" :model="form" class="demo-form-inline" @submit.prevent>
    <ElFormItem v-for="(item, index) in formConfig.list" :key="index" :label="item.label">
      <!-- input输入框 -->
      <ElInput v-if="item.type === 'input'" v-model="form[item.prop]" :placeholder="item.placeholder"
        :clearable="item.clearable || true" @keyup.enter.native="search" />
      <!-- select下拉框 -->
      <ElSelect v-if="item.type === 'select'" v-model="form[item.prop]" :placeholder="item.placeholder"
        :clearable="item.clearable || true" @change="item.searchOnChange ? search() : undefined">
        <ElOption v-for="(it, ind) in item.options" :key="ind" :label="it.label" :value="it.value" />
      </ElSelect>
      <!-- date-picker日期选择器 -->
      <ElDatePicker
        v-if="item.type === 'date'"
        v-model="form[item.prop]"
        class="filter-date"
        type="date"
        :placeholder="item.placeholder"
        :clearable="item.clearable || true"
        :value-format="item.valueFormat"
        :format="item.format || item.valueFormat"
      />
      <!-- 开始日期 至 结束日期，两个独立选择框 -->
      <div v-if="item.type === 'dateRange'" class="filter-date-range">
        <ElDatePicker
          v-model="form[item.startProp]"
          class="filter-date"
          type="date"
          :placeholder="item.startPlaceholder || item.placeholder"
          :clearable="item.clearable || true"
          :value-format="item.valueFormat || 'YYYY-MM-DD'"
          :format="item.format || item.valueFormat || 'YYYY-MM-DD'"
        />
        <span class="filter-date-sep">{{ item.separator || $t('global.dateTo') }}</span>
        <ElDatePicker
          v-model="form[item.endProp]"
          class="filter-date"
          type="date"
          :placeholder="item.endPlaceholder || item.placeholder"
          :clearable="item.clearable || true"
          :value-format="item.valueFormat || 'YYYY-MM-DD'"
          :format="item.format || item.valueFormat || 'YYYY-MM-DD'"
        />
      </div>
      <!-- checkbox-group多选框 -->
      <ElCheckboxGroup v-if="item.type === 'checkbox'" v-model="form[item.prop]">
        <ElCheckbox v-for="(it, ind) in item.options" :key="ind" :value="it.value" name="type">
          {{ it.value }}
        </ElCheckbox>
      </ElCheckboxGroup>
      <!-- radio-group单选框 -->
      <ElRadioGroup v-if="item.type === 'radio'" v-model="form[item.prop]">
        <ElRadio v-for="(it, ind) in item.options" :key="ind" :value="it.value">
          {{ it.value }}
        </ElRadio>
      </ElRadioGroup>
    </ElFormItem>
    <ElFormItem v-if="formConfig.showBtn ? formConfig.showBtn : true">
      <ElButton type="primary" :icon="Search" @click="search">
        {{ $t('global.btn.search') }}
      </ElButton>
      <ElButton type="primary" :icon="Refresh" @click="reset">
        {{ $t('global.btn.reset') }}
      </ElButton>
      <span v-if="$slots.extra" class="filter-extra">
        <slot name="extra"></slot>
      </span>
    </ElFormItem>
  </ElForm>
</template>

<style>
.demo-form-inline {
  /* height: 32px; */
}

.demo-form-inline .el-input {
  --el-input-width: 160px;
}

.demo-form-inline .el-select {
  --el-select-width: 160px;
}

/* 日期框宽度刚好放下 yyyy-MM-dd */
.demo-form-inline .filter-date.el-date-editor,
.demo-form-inline .el-date-editor.filter-date,
.demo-form-inline .filter-date .el-input__wrapper {
  --el-date-editor-width: 148px;
  width: 148px;
}

.filter-date-range {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.filter-date-sep {
  color: var(--el-text-color-regular);
  line-height: 32px;
}

.filter-extra {
  display: inline-flex;
  align-items: center;
  margin-left: 12px;
}

.filter-extra .button-group {
  margin-left: 0 !important;
}

::v-deep.el-form-item {
  margin-bottom: 0 !important;
}
</style>
