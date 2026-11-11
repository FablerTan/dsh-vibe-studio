---
status: done
created: 2026-11-11
approved: 2026-11-11  # 用户「按推荐实施吧」= 路径 A + 全部建议默认值
scope: src/client/capabilities/sketches/view, src/client/capabilities/sketches/viewmodel, scripts/probe-client.mjs
requires: R-48
issue: 编辑器左栏「画面 / 元素树 / 组件库」三段纵向堆叠，每段都被压缩得只剩几行；改成一条页签 + 一块内容区，同一时刻只显示一组
---

# 0043 示意图左栏改为「画面 / 元素树 / 组件库」三页签

> 关联需求：[R-48](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 契约文档：[sketches.md](../sketches.md) · 设计草图：[`.vibe-studio/sketch/sketch-1.json`](../../.vibe-studio/sketch/sketch-1.json)（左栏三页签 + 插槽）
> 前序提案：[0037](0037-ui-sketch-editor.md)（编辑器三栏）、[0040](0040-screen-slot-element.md)（画面插槽 / `switch`）

## 1. 背景与问题

**现象。** 编辑器左栏（244px，窄屏 210px）里纵向堆了三段：画面列表 + 「＋ 新画面」、元素树、组件库（12 个原语 + 7 个常用组合，
`flex-wrap` 多行）。三段都常驻，结果每段都只有几行可视高度，元素一多就各自内部滚动。

**现状（证据）。**

- **三段平铺**：左栏 `aside` 依次渲染「画面（N）」+「＋ 新画面」（[sketch-screens.js:107-119](../../src/client/capabilities/sketches/view/sketch-screens.js#L107-L119)）、
  「元素树」（[:120-126](../../src/client/capabilities/sketches/view/sketch-screens.js#L120-L126)）、
  「组件库（拖进画布）」+ 说明（[sketch-panel.js:461-465](../../src/client/capabilities/sketches/view/sketch-panel.js#L461-L465)）。
- **没有页签 / 折叠机制**：没有任何 tab、collapse、accordion 相关代码；左栏只有整体滚动
  （[theme.js:316-329](../../src/client/capabilities/sketches/view/theme.js#L316-L329)）。
- **宽度是固定像素**：主网格 `244px minmax(0,1fr) 316px`（[sketch-panel.js:458](../../src/client/capabilities/sketches/view/sketch-panel.js#L458) /
  [theme.js:309-315](../../src/client/capabilities/sketches/view/theme.js#L309-L315)）、窄屏 210/1fr/272、≤860 三栏变单列
  （[theme.js:1347-1354](../../src/client/capabilities/sketches/view/theme.js#L1347-L1354)）。
- **组件库是 drag 源**：chip 通过 `onPointerDown` 写共享 `dragRef`，画布 window 级指针事件接管后 `insertNode`
  （[sketch-palette.js:54-107](../../src/client/capabilities/sketches/view/sketch-palette.js#L54-L107)、
  [sketch-canvas.js:926-956](../../src/client/capabilities/sketches/view/sketch-canvas.js#L926-L956)）——
  所以「隐藏但仍存在的面板」会带来拖拽测量问题。
- **用户原话**（草图左栏批注）：「左侧栏我想左侧画面、元素树、组件库三个并行用 tab 栏切换的形式」。

**目标用户。** 用 GUI 改草图的用户：希望左栏同一时刻只关心一件事，别让三段互相挤压。

**D38 落位。** 编辑器内部布局调整：`sketches` 能力内、功能级、不占左栏座位、不新增路由、host 与契约零改动。

## 2. 目标与非目标

**目标。**

1. 左栏变成「**页签条（画面 / 元素树 / 组件库）+ 一块内容区**」，同一时刻只渲染一组内容。
2. 页签显示计数徽标（画面屏数、元素树元素数），默认选中「画面」。
3. 切换行为：点页签立即切换（不打断画布选中）；从组件库插入元素后**停留在组件库**；
   点「＋ 新画面」建完后**回到画面页签**；点画布上的元素**不自动切页签**（不抢焦点，靠徽标提示）。
4. 页签状态记在编辑会话内（同一份草图的编辑过程里记住），换草图 / 关闭重开回到默认「画面」。
5. 窄屏（≤860）不退回三段堆叠：页签结构在单列下同样成立，内容区给 `min-height`。

**非目标。**

- 不改三栏宽度、不加「折叠整栏」——画布被 chrome 挤压的问题另记候选（见 §9）。
- 不改组件库分组、原语 / 变体、常用组合内容。
- 不改画面列表 / 元素树的行内容与交互（选中、★ 入口标记、行尾插槽提示）。
- 不改画布、检查器、保存 / 冲突 / 差异、host 与契约。
- 不做页签顺序自定义、不做键盘快捷键（可作为后续候选）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 否 | 页签只做分组呈现；原语词表 / 画面数据仍在 model，不复制 |
| INV-2 双半身单向契约 | 否 | 纯 client view；不新增路由 |
| INV-3 永不 crash boot | 是 | 页签状态缺省安全；未知页签回落「画面」，不白屏 |
| INV-4 零外部运行时依赖 | 否 | 无新依赖 |
| INV-5 副作用只在用户点击后 | 否 | 切页签不写盘 |
| INV-6 长任务不阻塞 | 否 | 同步渲染 |
| INV-7 面板与工具共用 operation 层 | 否 | 不涉及 host operation |
| INV-8 文档与代码同变更 | 是 | `docs/sketches.md` §4、README 版本历史、roadmap、台账同变更 |
| INV-9 先提案后代码 | 是 | 本提案即产物 |
| 红线 R-A ~ R-K | 无 | 不碰脚手架规则、不装依赖 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | 左栏改为 `.vibe-sk-tabs` + `.vibe-sk-tabbody`；把现有 `sketch-screens.js` 拆成 `SketchScreenList`（画面 + 新建）与 `SketchLayerTree`（元素树）两个导出，组件库保留 `SketchPalette`；`SketchPanel` 持 `leftTab` state 条件渲染；`use-sketch-editor` 里「新建画面后切回画面页签」通过回调 | `sketch-panel.js`（左栏结构）+ `sketch-screens.js`（拆两段）+ `theme.js`（页签样式）+ 探针 | 低。条件渲染下隐藏面板不占 DOM，拖拽测量不受影响；风险是内部状态（元素树搜索词）切走会重置 | **选它**：唯一不碰拖拽测量的方案，与草图一致 |
| B | 三段常驻 DOM，用 CSS `display: none` 切换页签（保留各自滚动位置 / 搜索词） | `sketch-panel.js` + `theme.js` + 探针 | 低代码量，但要处理「隐藏面板里 chip 拖拽 / 画布 drop 命中测量读到 0 尺寸」的边界，且无障碍树里仍有一堆不可见控件 | 不选：状态保留的收益小于拖拽风险 |
| C | 竖向图标活动栏（VS Code 风）：左侧 36~44px 图标条 + 内容区，最省横向宽度 | 新增活动栏组件 + 样式 + 探针 | 中。画布能多出 ~200px，但偏离已确认的草图（页签条在内容区上方）、图标需自绘 SVG | 不选（可作为「画布太窄」的后续候选） |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/view/sketch-panel.js` | 左栏结构：`<div class="vibe-sk-tabs">`（三个 button，`data-vibe-sk-left-tab`、`aria-selected`、计数徽标）+ `<div class="vibe-sk-tabbody">`（按 `leftTab` 渲染 `SketchScreenList` / `SketchLayerTree` / `SketchPalette`）；`leftTab` 用局部 state，默认 `screens`；新建画面成功后 `setLeftTab('screens')` |
| `src/client/capabilities/sketches/view/sketch-screens.js` | 拆成两个导出：`SketchScreenList`（画面小标题 + 新建 + 列表）与 `SketchLayerTree`（元素树 + 行）；原「画面 + 元素树 + 组件库」三段顺序由页签决定；行渲染逻辑不变 |
| `src/client/capabilities/sketches/view/sketch-palette.js` | 外壳微调：作为页签内容时去掉重复的「组件库（拖进画布）」标题（标题由页签承担），保留分组与说明；拖拽逻辑零改动 |
| `src/client/capabilities/sketches/view/theme.js` | 新增页签样式（`.vibe-sk-tabs` / `.vibe-sk-tab` / `[data-active="true"]` / 计数徽标）与 `.vibe-sk-tabbody`（`min-height`、独立滚动）；窄屏断点内保持单列可用；沿用 DSH 令牌 |
| `scripts/probe-client.mjs` | 断言：三页签存在且默认选中「画面」；点击切换后只渲染对应内容（其余两组不在 DOM）；计数徽标数字与数据一致；新建画面后回到画面页签；元素树 / 组件库内容与改动前逐项一致；拖拽插入仍生效 |
| `docs/sketches.md` | §4 编辑器手势表补一行「左栏：三页签切换（画面 / 元素树 / 组件库），同一时刻只显示一组」 |
| `docs/roadmap.md` / `README.md`（版本历史）/ `docs/modules/index.json`（`sketch-editor-*` bump `updatedIn`） | 同变更登记与版本行 |
| host / 契约 / 存储 | **零改动** |

## 6. 行为变化

- 左栏同一时刻只显示一组：默认「画面」；想看层级树或组件库要点页签。
- 页签带计数徽标（画面屏数 / 元素数），一眼知道另一组里有多少内容，降低「藏在页签后」的迷失感。
- 新建画面 → 自动回到「画面」页签；从组件库插入 → 停留在「组件库」。
- 元素树搜索词在切走再切回时重置（条件渲染的代价，可接受；若要保留需把 state 提升到面板，作为可选项）。
- 画布、检查器、保存 / 冲突 / 差异、host 与文档格式均不变。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 用户找不到被隐藏的两组 | 以为功能丢失 | 计数徽标 + 默认页签 + 首次进入给一次 toast 说明；拖拽仍可直接从组件库页签开始 |
| 元素树搜索词 / 滚动位置切走即丢 | 小体验损失 | 可把搜索词提升到 `SketchPanel` state；本提案默认不做 |
| 探针大量依赖「三段同时存在」的断言 | 断言重排成本 | 先补「按页签 data 属性 + 内容存在性」的断言再改结构；断言数只增不减 |
| 窄屏 210px 下三个页签文字挤压 | 视觉拥挤 | 页签等宽三列 + 文字 11px；必要时图标 + 短名（画面 / 树 / 库） |
| 回滚 | — | 单提交可逆：恢复左栏三段顺序渲染、删除页签样式即可；无数据迁移 |

## 8. 验证

**自动化（`pnpm check` 全绿为通过）**

1. `scripts/probe-client.mjs` 至少覆盖：
   - 三页签渲染、默认 `画面` 选中、`aria-selected` 正确；
   - 点「元素树」→ 画面列表与组件库**不在 DOM**，元素树行数与数据一致；点「组件库」→ 12 原语 + 组合齐全；
   - 计数徽标（画面 N / 元素 N）与文档一致；
   - 新建画面后 `leftTab === 'screens'`；
   - 组件库 chip 拖拽 / 单击插入仍产生正确编辑（回归）；
   - 未打开文档 / 预览态下左栏仍可用或按原口径禁用。
2. `scripts/probe-host.mjs`：预期零变化。
3. `check-docs` / `build-modules --check` / `eval-modules` / `build-client --check` 全绿。

**手动（需重启该 profile 的 GUI）**

1. 打开演示草图 → 左栏默认「画面」，三页签带计数；点「元素树」「组件库」来回切，内容正确。
2. 在「组件库」拖一个「卡片」进画布 → 插入成功且仍停在组件库。
3. 在「画面」点「＋ 新画面」→ 建完自动回到画面页签并选中新屏。
4. 窗口缩到 ≤860px → 页签仍可用，内容区有最小高度，不出现三段挤压。

**验收标准**：以上 1~4 通过；`pnpm check` 全绿；host 探针断言数不变；元素树 / 组件库内容与改动前逐项一致。

## 9. 需要你拍板

- [x] **实现路径**：A（条件渲染）
- [x] **默认页签**：画面
- [x] **点画布元素是否自动切到元素树**：不自动（靠徽标）
- [x] **元素树搜索词切页签是否保留**：不保留
- [x] **页签显示计数徽标**：显示
- [x] **画布宽度问题**：本提案不做折叠（另记候选，不占号）
- [x] **版本号**：v0.34.0

## 10. 实施记录

2026-11-11 实施 **v0.34.0**（路径 A + §9 六项默认值）：

- **左侧内容拆分** `view/sketch-screens.js`：新增 `sketchLeftRailData()`（画面 / 元素树共用的取数）；
  `SketchScreenRail` 拆成 `SketchScreenList`（画面小标题 + 「＋ 新画面」+ 列表）与 `SketchLayerTree`（元素树 + 行）。
- **页签壳** `view/sketch-panel.js`：新增 `sketchLeftRailVNode(editor, dragRef)` —— 页签条（`data-vibe-sk-left-tab`、
  `role=tab`、`aria-selected`、计数徽标 `data-vibe-sk-tab-count`）+ `.vibe-sk-tabbody` 条件渲染当前页签内容；
  组件库页签保留原说明行（拖放只落容器 + 顺序意图）。
- **页签状态** `viewmodel/use-sketch-editor.js` + `constants.js`：`SKETCH_LEFT_TABS`（screens / tree / library）+
  `leftTab` 会话状态与 `setLeftTab`；`addScreen` 成功后切回「画面」；`sketch-canvas.js` 的 `SKETCH_EDITOR_ACTIONS`
  与 `sketchSafeEditor` 归一化（未知值回落「画面」，缺 action 补 noop）。
- **样式** `view/theme.js`：`.vibe-sk-tabwrap` / `.vibe-sk-tabs` / `.vibe-sk-tab`（选中态）/ `.vibe-sk-tab-count` /
  `.vibe-sk-tabbody`；页签条固定高、内容区独立滚动；沿用 DSH 令牌。
- **探针**：原「三栏同屏」断言改为三页签 + 条件渲染断言（默认画面、点页签发 `setLeftTab`、library / tree 两组下
  各自只渲染该组；插槽图层树断言改在 `leftTab:'tree'` 下渲染）。断言总数不变（单向替换 + 新增组）。
- **与提案的偏差**：页签状态从「SketchPanel 局部 state」改为**编辑会话状态**——探针的假 React `useState` 无状态，
  放会话里才能断言切换；同时满足「同一编辑会话内记住」。
- **遗留**：两栏折叠（画布宽度）未做，按 §9 记为候选。

