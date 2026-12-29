# 星萤 PC 管理端约定

本目录是萤小铺后台的实际业务代码。改页面、列表、表单时按下面执行。给助手用的技能在仓库 `skills/xy-admin-conventions/SKILL.md`。

## 语法

- Vue 3 `<script setup lang="ts">`，组件从 Element Plus 按需引入。
- 路径别名用 `#/`，对应 `apps/web-ele/src`。
- 用户可见文案用 `$t('global.模块.字段')`，同步维护 `zh-CN`、`en-US`、`id-ID`。
- 请求放 `src/api`，页面只调具名方法。
- 时间统一 `yyyy-MM-dd` 或 `yyyy-MM-dd HH:mm:ss`，用 `src/utils` 的 `formatDateTime`。
- 图片地址用 `resolveFileUrl`，不要在页面里拼文件域名。

## 页面骨架

列表页固定三块：

1. `src/components/filter`：搜索。字段类型 `input`、`select`、`date`。搜索、重置用组件自带的带 icon 按钮。日期范围拆成两个单独的日期选择，不用联动组件。导出等自定义按钮放 `extra` 插槽，带 icon，间距统一。
2. `src/components/table`：列表。配置在 `tableConfig.list`。
3. `src/components/edit`：新增和编辑弹窗。字段类型 `input`、`textarea`、`select`、`date`。

页面根节点用 `pd5`。搜索放 `el-card.filter-card`，列表放 `el-card.table-box.mgt5`，表格左侧间距和其他列表页保持一致。有维度切换时，tab 放在表格卡片里做成分段切换。合计放在 tab 和列表之间，用指标卡片展示。

`.pd5` 占满内容区且 `overflow: hidden`。列表在 `table-box` 内滚动。表单、详情、开单页内容超出一屏时，卡片设 `flex: 1`、`min-height: 0`、`overflow: hidden`，由 `el-card__body` 做 `overflow-y: auto`。店铺介绍、合同详情已按这个写法。弹窗超出时由 `el-dialog__body` 滚动。

页面内滚动条和编辑弹窗一致：滚动容器加全局类 `xy-scroll`。细滚动条，滑块宽高 `6px`、圆角 `999px`，浅色滑块 `rgb(0 0 0 / 18%)`，悬停 `rgb(0 0 0 / 28%)`，轨道透明，不显示两端按钮。深色模式滑块 `rgb(255 255 255 / 22%)`，悬停 `rgb(255 255 255 / 34%)`。

操作按钮放在列配置的 `operations`，用 `isShow(row)` 控制显示，点击交给页面的 `handleClick`。

## 列表列宽

表格内容超出容器时左右滚动。操作列固定在右侧。

| 字段 | 换行 | 配置 |
| --- | --- | --- |
| 地址、备注、说明 | 最多两行，超出悬浮全文 | `cellMode: 'wrap'`，`minWidth` 约 `180px` |
| 手机号、联系方式、时间、金额、数量、状态 | 不换行 | `cellMode: 'nowrap'`，宽度按内容写死 |
| 雪花编号、单号 | 单行完整显示，不换行 | `cellMode: 'nowrap'`，`width` 至少 `200px` |

未写 `cellMode` 时，共用表格按字段名推断。不要把列宽设成 `auto` 去挤满一屏。

电话列用 `width: '128px'`。只显示日期的时间列用 `width: '120px'`，带时分秒的用 `width: '176px'`。

## 组件

- 表格、搜索、弹窗优先复用现有组件，不在页面里再封一层。
- 状态用 `type: 'tag'`，颜色由 `tagType(row)` 返回。
- 图片列 `type: 'image'`，多图只展示第一张，点击可预览全部。
- 字典值在列 `filter` 里转成中文，不改接口字段。
