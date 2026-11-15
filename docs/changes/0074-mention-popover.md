---
status: done           # draft | approved | done | rejected
created: 2026-11-16
approved: 2026-11-16   # 用户当轮明确指定这一项（「现在的 / 和 @ 触发的内容会挤进原内容里，我的想法是悬浮下拉菜单在输入符号的位置」），按 0068 / 0073 先例视为已批准
scope: src/client/capabilities/sketches, scripts, docs
requires: R-78
issue: 检索菜单排在文档流里，一弹就把输入框下面的内容顶下去，也不贴着触发符号
---

# 0074 标注检索菜单改悬浮层（贴触发符号）

> 关联需求：[R-78](../roadmap.md) · 前置：[0073](0073-annotation-mentions.md)（检索本身） · 约束基线：[mainline.md](../mainline.md)

## 1. 背景与问题

v0.64.0（[0073](0073-annotation-mentions.md)）把 `/` 技能、`@` 页面检索落地时，菜单是**排在输入框之后的文档流**元素。
当时的理由是「画布下半区是滚动容器（`.vibe-ui-stage-below` 有 `overflow: auto`），浮层会被裁在容器边缘」，
所以选了「不进流就被裁」里更安全的一边——但那一版留下了两个可见问题，用户 2026-11-16 原话：

> 只是渲染优化，现在的 / 和 @ 触发的内容会挤进原内容里，我的想法是悬浮下拉菜单在输入符号的位置

1. **顶内容**：菜单出现在输入框正下方、占真实高度，输入框下面的按钮行被推走，`本页标注` 列表整体下移一行多；
2. **不跟符号**：菜单左上角固定在输入框左侧，而用户正在输入的位置可能在第二行、右侧，视线要来回跳。

## 2. 目标与非目标

- **目标**
  - 菜单**不进文档流**：弹出 / 收起不再改变输入框及其下方内容的布局；
  - 菜单贴着**触发符号所在行**出现（光标位置，不一定是输入框左上角）；**默认朝上**（v0.65.2：输入框住在画布下半区，上方空间更大），上方不够时翻到光标下方，横向夹在画布内；
  - 滚动下半区时收起菜单（锚点立刻失效，宁可不显示也别飘在别的行旁边）；
  - 两处输入框（选中元素卡 / 占位旁注）继续共用同一份候选与插入逻辑（INV-1），键盘与写回行为不变。
- **非目标**
  - 不改候选来源、排序、触发判据（仍全在 `model/mention.js`）；
  - 不改旁注契约与「发送给会话」的文本；
  - 不做「悬停预览技能正文」「按项目缓存技能清单」——那是另一件事，等单独提。
  - 不引第三方 UI / 定位库（INV-4）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是 | 位置算式只在 `model/mention-anchor.js`；光标量测只在 `view/ui-mention.js`；两处输入框共用 `UiMentionLayer`，不再各排一份菜单 |
| INV-2 双半身单向契约 | 否 | 纯 client 渲染改动，host 与路由零变化 |
| INV-3 永不 crash boot | 是 | 量测失败 / 没有 DOM（探针、老浏览器）→ 锚点 `null`，浮层退回画布左上，检索与写回不受影响；没有检索态时组件返回 `null` |
| INV-4 零外部运行时依赖 | 是 | 只用 `getComputedStyle` + 镜像 div 量测，不引库；样式继续走 `vibe-*` + `--dsw-*` 令牌 |
| INV-5 副作用只在用户点击后 | 是 | 量测只读 DOM，不写任何文件；菜单仍是草稿态 UI |
| INV-7 面板与工具共用 operation 层 | 否 | 不涉及 operation |
| INV-8 文档与代码同变更 | 是 | 同变更更新 roadmap / 决策（D63 修订 D62 的定位口径）/ sketches.md / changelog / README / 台账 |
| INV-9 先提案后代码 | 是 | 本提案即其产物（用户当轮明确指定这一项，按 0068 先例视为已批准） |

## 4. 实现路径对比

### 路径 A：画布根绝对定位 + 光标量测（选中）

把菜单**挂到 `.vibe-ui-canvas` 根**（它本来就是 `position: relative`，且不在滚动容器里），
用绝对定位落在由输入框量出来的坐标上：

- 量测（`view/ui-mention.js` 的 `uiMentionAnchorOf`）：镜像 div 复刻 textarea 的字体 / 宽度 / 换行规则，
  重排「光标前文本 + 零宽标记」，读标记的 `offsetLeft / offsetTop`，加输入框相对画布的偏移与边框内边距，
  减输入框自己的滚动量 → 光标在画布坐标系里的位置；
- 夹取（`model/mention-anchor.js` 的 `uiMentionPlacementOf`，纯函数）：宽度按画布可用宽度收；
  优先贴光标下方，下方放不下判据高度且上方更宽裕时翻上去；`max-height` 取剩余空间，列表在里面自己滚；
- 锚点经 ViewModel（`mentionAnchor`）带到画布根，菜单只有一个实例；画布根的 `onScrollCapture` 收起菜单。

优点：完全掌控裁切与坐标系（画布根没有 `overflow`），不依赖宿主的 `contain / transform`；量测与算式都能被探针直接测。
缺点：需要自己量光标（镜像 div 每帧建一次），滚动后要靠收起菜单兜底。

### 路径 B：视口 `position: fixed` 浮层

直接量 `getBoundingClientRect()`，用视口坐标 `fixed` 定位。

优点：代码最少，不用换算画布坐标。
缺点：宿主的宿主容器上有 `container-type: inline-size`（`.vibe-ui-canvas`、`.vibe-page.vibe-wb`）与 `contain: layout`，
它们都会让 `fixed` 的包含块变成那个元素而不是视口，坐标会整体偏；v0.62.1 已经把 toast 为此挪出页容器，
再来一次等于把同一坑踩第二遍。**否决**。

### 路径 C：`ReactDOM.createPortal` 到 `document.body`

结构上最干净（真正脱离所有祖先裁切）。

缺点：插件只从宿主拿 `react`，没有 `react-dom` 的保证；为一次浮层引入/假设 `react-dom` 违反 INV-4 的零依赖口径，
且宿主的 portal 根节点不在本插件的契约里。**否决**。

**选路：A。** 与现有 toast「挪出会被裁的容器 + 父级定位」的结论同源，也把「贴符号」这件事落在可测的纯函数里。

## 5. 落地要点

1. `model/mention-anchor.js`（新）：`uiMentionPlacementOf` 只吃数字（光标点、行高、画布尺寸），
   出 `{ left, top, width, maxHeight, placement }`；宽度 / 间距 / 高度上限常量也在这里。
2. `view/ui-mention.js`（新）：`UiMentionMenu`（从 `ui-inspector.js` 搬来，内容不变）、
   `uiMentionAnchorOf`（镜像量测，失败返回 `null`）、`UiMentionLayer`（画布根上的绝对定位壳）。
3. `view/ui-inspector.js`：两处输入框不再渲染菜单，输入时把 `uiMentionAnchorOf(event.target, 光标)` 作为第 5 个参数报给 VM；
   键盘处理（`↑↓ / Enter / Tab / Esc`）保持不变。
4. `viewmodel/use-ui-panel.js`：新增 `mentionAnchor` 态，随 `mentionInput` 写入，关菜单 / 插入 / 换页 / 换元素时一起清掉。
5. `view/ui-canvas.js`：根节点渲染 `UiMentionLayer`；`.vibe-ui-stage-below` 的 `onScrollCapture` 收起菜单。
6. `view/theme.js`：`.vibe-ui-mention-layer` 绝对定位 + 层级；`.vibe-ui-mention` 不再留流内外边距，
   高度上限继承自浮层，列表在菜单内滚动；加一层 `--dsw-shadow-lv3` 让浮层与页面分开。

## 6. 验证

- client 探针新增：坐标算式（贴下行 / 靠右夹取 / 下方放不下翻上 / 窄画布）/ 浮层结构（绝对定位、层级、无流内外边距）/
  两处编辑器的输入都带第 5 个锚点参数 / VM 锚点写入与清理 / 浮层空态与降级说明；
- 全闸门 `pnpm check` 在源检出深度下全绿（文档链接这次不再有工作树假阳）；
- 无头浏览器按真样式渲染输入框 + 浮层，确认贴符号、不被裁、限高滚动正常。

## 7. 验收口径

- 输入 `/` 或 `@`：菜单出现在光标那一行的**上方**（上方空间不够时出现在下方），底边贴着光标行、**输入框下面的内容不动**；
- 继续输入 / `↑↓` / `Enter` / `Esc` / 点候选：行为与 v0.64.0 一致，插入的仍是纯文本记号；
- 滚动右侧下半区：菜单收起（不飘在别的行旁边）；
- 没有 DOM 量测能力的环境：浮层退回画布左上，检索与写回仍可用。
