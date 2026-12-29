---
name: xy-admin-conventions
description: >-
  星萤 PC 管理端（xy-vben-admin / apps/web-ele）的语法规范、列表列宽、按钮间距、页面 padding、分页性能和组件约定。
  在修改商户列表、订单、商品、销售报表等后台页面、共用 Table/Filter/Edit，或用户提到列宽、换行、横向滚动、上下滚动、滚动条、页面过长、操作列固定、按钮间距、日期筛选、tab、合计、分页、卡顿时使用。
---

# 星萤 PC 管理端规范

业务代码在 `apps/web-ele`。详细说明见 [README.md](../../apps/web-ele/README.md)。仓库根目录 `.cursor` 里的页面结构规则仍然有效。

## 页面结构

- `template` 放在 vue 文件最上方。
- `script` 使用 `lang="ts" setup`，按 Vue 3.2 写法。
- 新页面按已有列表页开发，不另起一套结构。
- 需要说明意图的地方写注释。

## 列表

- 页面用 `#/components/table/index.vue`。弹窗里已有的小表可以继续用 `el-table`。
- 表格允许左右滚动。操作列固定在右侧，不要取消 `fixed="right"`。
- 地址、备注、说明可以换行，最多两行，超出用悬浮提示。`cellMode: 'wrap'`。
- 手机号、联系方式、时间、金额、数量、状态不换行。`cellMode: 'nowrap'`，并给够宽度。
- 雪花编号、单号单行完整显示，不换行。`cellMode: 'nowrap'`，`width` 至少 `200px`。
- 列配置不要写 `width: 'auto'`。

## 页面骨架

- 列表页顺序：`Filter` 搜索、`Table` 列表、`Edit` 弹窗。
- 页面根节点用 `pd5`。搜索放 `el-card.filter-card`，列表放 `el-card.table-box.mgt5`。表格不要直接贴在页面上，左侧间距和其他列表页保持一致。
- `.pd5` 占满内容区高度，并且 `overflow: hidden`。页面内容超出一屏时，必须在页面内部留出上下滚动，不能指望外层布局滚动。
- 列表页把剩余高度交给 `table-box`，表格在卡片内滚动，分页留在卡片底部。
- 表单、详情、开单这类会长过一屏的页面，按店铺介绍 `views/store/intro.vue`、合同详情 `views/contract/detail.vue` 的写法：页面和卡片都设 `flex: 1`、`min-height: 0`、`overflow: hidden`，滚动放在 `el-card__body` 上，使用 `overflow-y: auto`。不要只给外层加 `overflow: auto`，高度没锁住时内容会被 `.pd5` 裁掉。
- 弹窗内容超出时，沿用全局样式，由 `el-dialog__body` 上下滚动。
- 页面内滚动条必须和编辑弹窗一致，不要用浏览器默认滚动条。滚动容器加上全局类 `xy-scroll`，样式在 `src/styles/style.scss`。具体样式：`scrollbar-width: thin`；滑块宽高 `6px`，圆角 `999px`；浅色滑块 `rgb(0 0 0 / 18%)`，悬停 `rgb(0 0 0 / 28%)`；轨道透明；隐藏两端按钮。深色模式滑块 `rgb(255 255 255 / 22%)`，悬停 `rgb(255 255 255 / 34%)`。
- 头部查询用 `Filter`。搜索、重置用组件自带的带 icon 按钮，不要另写一套无图标按钮。
- 日期范围不要用 `daterange` 联动组件。列表头部开始、结束日期统一展示成「下单时间：日期框 至 日期框」，两个独立日期选择，中间用「至」。日期框宽度刚好放下 `yyyy-MM-dd`，不要拉太长。有一定年纪的客户不太会用联动组件。全系统列表头部的日期筛选都按这个宽度和展示方式处理。
- 导出、添加等自定义按钮放在 `Filter` 的 `extra` 插槽里，必须带 icon，间距由组件统一成 `12px`。
- 有维度切换时，tab 放在表格卡片里，做成和页面一致的分段切换，不要直接用默认下划线 tab。
- 合计放在 tab 和列表之间，用指标卡片展示，不要做成底部一条灰底文字。
- 文案走 `$t('global.*')`，中文写在 `src/locales/langs/zh-CN/global.json`，并补 `en-US`、`id-ID`。
- 接口放 `#/api`。
- 时间用 `formatDateTime`，图片用 `resolveFileUrl`。

## 性能

- 列表和弹窗待选表都走服务端分页，默认每页 10 条。
- 不要用 `pageSize: 999`、`9999` 一次拉全量再前端渲染。上千条仓库/商品会把页面卡死。
- 弹窗翻页、搜索后只请求并渲染当前页；已选项单独保存。
- 更完整的约定见 skill `xy-performance`。

## 改列表时

1. 同类字段先改共用表格 `columnLayout.ts`，再改单页配置。
2. 改完直接交付。以后不需要你执行浏览器操作去验证和查看，直接修改即可。
