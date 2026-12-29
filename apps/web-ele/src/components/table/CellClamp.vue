<script lang="ts" setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { ElTooltip } from 'element-plus';

const props = withDefaults(
  defineProps<{
    text: unknown;
    mode?: 'full' | 'nowrap' | 'wrap';
  }>(),
  {
    mode: 'wrap',
  },
);

const el = ref<HTMLElement>();
const overflow = ref(false);
let observer: ResizeObserver | undefined;

const display = computed(() => {
  const value = props.text;
  if (value === null || value === undefined || value === '') return '';
  return String(value);
});

function measure() {
  const node = el.value;
  if (!node || !display.value || props.mode !== 'wrap') {
    overflow.value = false;
    return;
  }
  const clone = node.cloneNode(true) as HTMLElement;
  clone.style.position = 'fixed';
  clone.style.left = '-9999px';
  clone.style.top = '0';
  clone.style.visibility = 'hidden';
  clone.style.pointerEvents = 'none';
  clone.style.width = `${node.clientWidth}px`;
  clone.style.height = 'auto';
  clone.style.maxHeight = 'none';
  clone.style.display = 'block';
  clone.style.webkitLineClamp = 'unset';
  document.body.append(clone);
  overflow.value = clone.offsetHeight > node.clientHeight + 1;
  clone.remove();
}

onMounted(() => {
  nextTick(measure);
  if (el.value && typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => measure());
    observer.observe(el.value);
  }
});

watch([display, () => props.mode], () => nextTick(measure));

onBeforeUnmount(() => {
  observer?.disconnect();
});
</script>

<template>
  <ElTooltip
    :content="display"
    :disabled="!overflow"
    placement="top"
    :show-after="200"
    popper-class="table-cell-tooltip"
  >
    <div
      ref="el"
      class="cell-clamp"
      :class="{
        'is-nowrap': mode === 'nowrap',
        'is-full': mode === 'full',
      }"
    >
      {{ display }}
    </div>
  </ElTooltip>
</template>

<style scoped>
.cell-clamp {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  width: 100%;
  line-height: 22px;
  max-height: 44px;
  word-break: break-all;
  white-space: normal;
}

.cell-clamp.is-nowrap {
  display: block;
  overflow: visible;
  -webkit-line-clamp: unset;
  line-clamp: unset;
  max-height: none;
  word-break: keep-all;
  white-space: nowrap;
}

.cell-clamp.is-full {
  display: block;
  overflow: visible;
  -webkit-line-clamp: unset;
  line-clamp: unset;
  max-height: none;
  word-break: break-all;
  white-space: normal;
}
</style>

<style>
.table-cell-tooltip.el-popper {
  max-width: 420px;
}

.table-cell-tooltip .el-tooltip__content {
  white-space: normal;
  word-break: break-all;
  line-height: 1.5;
}
</style>
