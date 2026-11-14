---
status: done              # draft | approved | done | rejected
created: 2026-11-14
approved: 2026-11-14      # 用户选定路径 A
scope: src/client/capabilities/sketches, src/client/app-probe.js, scripts/probe-client.mjs
requires: R-69            # 对应 docs/roadmap.md 的需求编号
issue: 画布的「悬空 / 页面结构问题 / 旁注错误 / 页面问题」状态横幅在文档流内：一出现就把预览与下方面板推下去，竖状摆放还会连带整页重缩放；加载中空 html 又让它每次刷新都误报，于是元素上下弹动
---

# 0065 画布状态提示移入面板（不再推动预览）+ 加载中不误报

> 关联需求：[R-69](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 判据来源：[review.md](../../src/assets/skills/project-ui/references/review.md)（瞬时信息不得改变几何位置）、
> [pitfalls.md](../../src/assets/skills/project-ui/references/pitfalls.md)（P-1 提示进文档流）
> 前序：[0059](0059-canvas-toast.md)（瞬时消息改浮层）、[0055](0055-html-ui-canvas.md)（画布与旁注）

## 1. 背景与问题

**现象**（用户实机，v0.52.0，画布打开一页）：页面更新后出现
「1 条标注的目标元素已不在页面里（悬空）：原提示词保留，可重挂或删除。」，这条横幅一出现，
预览与下方面板整体下移一截；把标注删掉 / 重新载入后横幅收掉，又跳回去。

**根因 1（几何源）**：`.vibe-ui-canvas` 是 `flex-direction: column` 的流式布局，顺序是
`head → .vibe-ui-banners → .vibe-ui-stage`。横幅是流内元素，`stage` 的 `flex: 1 1 auto` 随之被压缩；
而竖状摆放（`side` / `focus`）的预览比例按 `min(舱宽/页宽, 舱高/页高)` 算
（[`uiPreviewLayoutOf`](../../src/client/capabilities/sketches/viewmodel/use-ui-canvas.js)），
**舱高变了比例就变**——不只是整体下移，而是整页重新缩放，所以看起来「上下弹动」。

**根因 2（假告警放大器）**：`useUiPanel` 里 `html` 只在 `status === 'ready'` 时取
（[`html`](../../src/client/capabilities/sketches/viewmodel/use-ui-panel.js)），但重新载入 / 切页时
`item.page` 其实还留着上一版。于是每次重读都会：预览 iframe 先重载成空白页；
悬空判定拿空 html 算 → 所有标注瞬间全「悬空」；页面问题拿空 html 算 → 「页面文件是空的」。
两三条横幅先弹出再收掉，一次刷新跳两次。

**前序口径的边界**：0059 把瞬时消息移出文档流时，明确把状态类横幅留在流内（「可读性优先于零位移」）。
本次实机证明常驻状态横幅同样是几何源，那条边界需要修订。

## 2. 目标与非目标

**目标**

1. 状态提示（旁注错误 / 页面结构问题 / 悬空 / 页面问题）移进 `.vibe-ui-stage-below`：
   宽栏在右列顶部、窄栏在下半顶部、`focus` 态在底部抽屉里；预览舱高度与提示条数**无关**。
2. `focus` 态抽屉默认收起时，警告落到「标注」悬浮球与「标注」分段上（`data-warn` + 警告色；球上另加「!」角标，
   状态不靠颜色单打，「有悬空标注」也进 `aria-label`）；打开抽屉即见完整文案。
3. 加载中保留上一版 `html`（新纯函数 `uiPageHtmlOf`）：预览不闪白，悬空 / 页面问题不误报；
   页面为 `null`（读失败）时不判悬空与页面问题。
4. 「待应用版本 / 差异」仍留在顶部流内：它们是用户点「检查更新 / 看差异」主动拉起的评审面板，
   不是自发冒出的状态，出现时用户本来就在看它。
5. 探针补断言：提示节点在面板内（不在 `stage` 之前）、加载中不误报、球与分段的警告态。

**非目标**

- 不动 toast、三种摆放判据、预览量测与缩放换算、待应用 / 差异的形态。
- 不做提示的收起 / 展开 / 通知中心 / 历史列表。
- 不新增提示（悬空条目的「重挂」交互仍靠选中元素重写提示词，不在本轮）。
- 不引外部依赖，不改 host、不改旁注 / 页面格式。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 纯呈现层，不碰模板 / 校验 / id 推导 |
| INV-2 双半身单向契约 | 否 | 只改 client；不发新请求、不 import host |
| INV-3 永不 crash boot | 是（保持） | 缺 DOM / 缺字段一律安全降级 |
| INV-4 零外部运行时依赖 | 是（保持） | 只加自有 CSS 与既有类名 |
| INV-5 副作用只在用户点击后 | 否 | 无写盘变化 |
| INV-6 长任务不阻塞 | 否 | 不涉及 job |
| INV-7 面板与工具共用 operation 层 | 否 | 不改参数 / 信封 |
| INV-8 文档与代码同变更 | 是 | README 版本历史、roadmap、本提案实施记录、台账 |
| INV-9 先提案后代码 | 是 | 本提案即其产物 |
| 红线 R-A ~ R-J | 无 | 不复制规则、不引依赖、不自行重启 |

**D22 / D50 自检**：样式仍集中在 `theme.js` 的 `SKETCHES_STYLES`；类名仍 `vibe-*` / `vibe-ui-*`；
颜色仍消费宿主 `--dsw-*` 并带 fallback，不写死新色值。

## 4. 实现路径（≥ 2 条）

| 路径 | 做法 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（已选）移入面板** | 新组件 `UiCanvasNotices` 挂在 `stage-below` 顶部（宽栏右列 / 窄栏下半 / 抽屉）；球与分段加警告态；另修加载期误报 | `ui-canvas.js` + `theme.js` + `use-ui-panel.js` + `ui-html.js` + 探针 | 中；`focus` 态提示默认在抽屉里，要靠球上的警告态提示 | **用户 2026-11-14 选定** |
| B 预览角浮层徽标 | 预览左上角浮一颗 warn 徽标，点开卡片看全文与操作 | 新增浮层组件 + 交互 + 样式 | 始终可见，但常驻盖住页面一角，且提示要一次点击才读全 | 备选 |
| C 只修假告警 | 只保留上一版 html / 页面为 null 不判定，真实悬空横幅仍在流内 | 只动 `use-ui-panel.js` | 最小改动，但处于悬空期间预览一直被压低，处理完再跳一次 | 备选（未选） |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/model/ui-html.js` | 新增纯函数 `uiPageHtmlOf(item)`：有 `page` 就返回其 html（不看 status），用于加载中续渲染 |
| `src/client/capabilities/sketches/viewmodel/use-ui-panel.js` | `html` 改用 `uiPageHtmlOf`；`page` 为 `null` 时 `problems` / `dangling` 一律空（读失败不给假告警） |
| `src/client/capabilities/sketches/view/ui-canvas.js` | 拆出 `UiCanvasNotices`（旁注错误 / 页面结构问题 / 悬空 / 页面问题）挂进 `stage-below`；`UiCanvasBanners` 只留待应用 / 差异；分段与悬浮球加 `data-warn` |
| `src/client/capabilities/sketches/view/theme.js` | `.vibe-ui-notices`（面板内、限高滚动：flex 用 `min(240px, 40%)`，宽栏 grid 的 auto 行里百分比基准不可靠，固定 160px；宽栏 `grid-area: notices`）；球 / 分段的警告态颜色 |
| `src/client/app-probe.js` | `__internals` 补 `UiCanvasNotices` / `uiPageHtmlOf` |
| `scripts/probe-client.mjs` | 新断言：提示在面板内且不在预览前 / 加载中不误报 / 球与分段警告态 / `uiPageHtmlOf` 语义 |
| `docs/modules/index.json` | 三个受影响单元的 `updatedIn` / `exports` 同步 |

## 6. 行为变化

- **可见**：状态提示出现在预览**下方**的面板里（宽栏右列顶部 / 窄栏下半顶部 / `focus` 抽屉），
  预览与整页缩放不再因提示出现 / 收掉而移动；`focus` 态收起抽屉时「标注」球与分段变警告色。
- **修好**：「重新载入 / 切页」不再把预览刷成空白页，也不再瞬间把所有标注判成悬空。
- **不变**：路由、请求、错误信封、页面切换、`data-vibe-*` 探针定位属性、待应用 / 差异横幅位置与文案。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 宽栏右列本来就窄，提示 + 差异挤占面板 | 元素树 / 标注可视高度变短 | 提示区限高内部滚动；实机走查后必要时调 `max-height` |
| `focus` 态提示不进视线 | 用户看不到悬空原因 | 球 + 分段警告色；打开「标注」抽屉即见 |
| 加载中继续显示上一版页面 | 切页瞬间短暂看到旧页 | 比空白闪屏更稳；`data-vibe-ui-view` 仍是页态，到位后即替换 |
| 回滚 | 单文件恢复 | `git revert` 本次提交即可（无数据 / 格式变化） |

## 8. 验证

**自动化**

```bash
pnpm check                                  # 全绿（含新增断言）
node scripts/build-client.mjs --check       # 产物与源码一致
node scripts/probe-client.mjs               # 新增一节断言
```

**实机**（需用户重启该 profile 的 GUI）

1. 打开一页，造一条悬空标注（删掉目标元素的 `data-vs-id` 后重新载入）：
   提示出现在面板里，**预览一像素都不动**。
2. 点「重新载入」：预览不白闪，悬空数不会瞬间变成「全部标注」。
3. `focus` 态收起抽屉：标注球与分段是警告色；打开抽屉看到提示全文。
4. 宽栏（`stack`）与 `side` 态各看一眼：提示在右列顶部，元素树 / 标注仍可滚动。
5. 「检查更新 → 看差异」：待应用横幅与差异仍在顶部，行为不变。

**验收标准**：1–5 通过 + `pnpm check` 全绿。

## 9. 需要你拍板

- [x] **实现路径**：A 移入面板（2026-11-14 选定）。
- [x] **待应用 / 差异是否也搬**：不搬（用户主动拉起的评审面板，留在顶部）。

## 10. 实施记录

- **落地**（v0.53.0，2026-11-14）：新增 `uiPageHtmlOf`（加载中续用上一版 `page`）；`useUiPanel` 的
  `problems` / `dangling` 在没有 `page`（读失败）时一律空；`UiCanvasNotices` 挂进 `stage-below`
  （`UiCanvasBanners` 只剩待应用 / 差异）；球与分段加 `data-warn`，球上再加「!」角标并把原因写进
  `aria-label`（状态不靠颜色单打）；`.vibe-ui-notices` 限高内滚 + 宽栏 `grid-area: notices`；
  `__internals` 补两个导出。
- **验证**：`pnpm check` 全绿；client 探针 215 项（新增 1 节：容器与四条状态 / 位置在 panel / 球与分段警告态 /
  加载中不误报 / 样式）。加载中修复做了**回退验证**：把 `html` 改回 `status === 'ready'` 后，探针立刻红在
  「加载中不把有效标注误判成悬空」。
- **偏差**：无。`UiCanvasNotices` 与 `UiCanvasBanners` 仍共用 `.vibe-ui-banner` 视觉，只换容器与位置，
  避免同时出现两套提示样式。
- **遗留**：`focus` 态提示在抽屉里（靠球 / 分段警告色兜底可见性）；待应用 / 差异仍在顶部，
  若实机觉得打扰再另立提案。
