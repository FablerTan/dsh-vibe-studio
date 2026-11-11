---
status: done
created: 2026-11-11
approved: 2026-11-11  # 用户「A 画布按可用宽度整体缩放（推荐）」
scope: src/client/capabilities/sketches/model/projection.js, src/client/capabilities/sketches/view/sketch-canvas.js, src/client/capabilities/sketches/view/theme.js, scripts/probe-client.mjs
requires: R-50
issue: 示意图窗口宽度是 min(1100px, 100%)，画布被三栏挤窄后窗口被压到 <1100，里面的左右栏仍是固定档位，内容比窗口宽 → 画面内容层出现横向滚动条
---

# 0045 示意图画布按可用宽度整体缩放（zoom-to-fit）

> 关联需求：[R-50](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 契约文档：[sketches.md](../sketches.md) · 设计草图：[`.vibe-studio/sketch/sketch-1.json`](../../.vibe-studio/sketch/sketch-1.json)
> 前序提案：[0037](0037-ui-sketch-editor.md)（编辑器三栏）、[0043](0043-sketch-left-tabs.md)（左栏三页签）、[0044](0044-sketch-topbar-consolidation.md)（顶栏收敛）

## 1. 背景与问题

**现象。** 用户在编辑器里看到示意图窗口底部有一条横向滚动条。截图（2026-11-11）里：窗口把画布宽度占满，
中间「画布」占位块反而比左右两栏都窄，窗口内容层底部有一条横向滚动条。

**现状（证据）。**

- 画面宽度写死为**设计宽度**：`style.width = 'min(<档位>px, 100%)'`（[sketch-canvas.js:511-512](../../src/client/capabilities/sketches/view/sketch-canvas.js#L511-L512)），
  `window` 的 `xl` = 1100px（[projection.js:20-26](../../src/client/capabilities/sketches/model/projection.js#L20-L26)）。
- 编辑器三栏 `244px minmax(0,1fr) 316px`（[theme.js:373-379](../../src/client/capabilities/sketches/view/theme.js#L373-L379)），
  面板不宽时中间画布只剩几百像素。
- 窗口里的左右两栏是**固定档位** `sizing: md` = 240px（`sketchSelfSizeStyle` 给 `width + flex: 0 0 auto`）。
- 画面内容层是唯一可能横向滚的地方：`.vibe-sk-screen-body { overflow: auto }`（[theme.js:740-747](../../src/client/capabilities/sketches/view/theme.js#L740-L747)）。
- 于是：画布 < 1100 → 窗口被压到画布宽 → 里面按 1100 排的固定档位 + 间隙/内边距超出 → 横向滚动条。
  另外 `role: sidebar` 的 `padding: 8px` 不吃 `box-sizing`，实际占位比档位宽，进一步加剧。

**目标用户。** 用 GUI 改示意图的用户：希望「示意图按它设计时的宽度排版，画布不够宽就整体缩小」，而不是把内容压扁或让它滚。

**D38 落位。** 编辑器内部渲染（功能级）：`sketches` 能力内、不占左栏座位、不新增路由、host / 契约零改动。

## 2. 目标与非目标

**目标**

1. 示意图永远按**设计宽度**排版（`xs/sm/md/lg/xl` / `panel 340` / `modal …`），不因画布窄而压扁。
2. 画布比设计宽度窄时，整体**等比缩小**到刚好放得下（zoom-to-fit）；画布足够宽时保持 1:1 不缩放。
3. 横向滚动条消失：窗口视觉宽度 = 画布宽度。
4. 缩放后拖拽 / 尺寸吸附 / 插槽定位仍然正确（用「视觉 → 布局」系数换算，不写死 1:1 假设）。

**非目标**

- 不提供手动缩放控件（+/- 或百分比）——本轮只做自动适配。
- 不改草图格式、不改档位语义、不改 host。
- 不做左右两栏折叠（另一条候选）。

## 3. 约束自检

| 约束 | 本轮如何满足 |
|---|---|
| INV-3（降级不 crash） | 拿不到画布宽度 / 没有 ResizeObserver → 缩放系数按 1 处理（老宿主与探针行为不变） |
| INV-4 / D22（样式走令牌） | 只新增一个 `data-` 属性与缩放内联样式，不写死颜色 |
| INV-5（写盘纪律） | 缩放是纯渲染，不产生任何写盘 |
| D38（功能级） | 编辑器内部渲染调整，不新增能力 / 座位 / 路由 |
| INV-9（先提案后代码） | 本条即提案；用户当轮选了 §4 的路径 A |

## 4. 实现路径

### 路径 A：整块画布等比缩放（采纳）

- 量出画布可用宽度 `W`，由纯函数算 `scale = min(1, W / (设计宽 + 2×24))`；
- 世界层给 `width: (设计宽 + 48)px` + `zoom: scale`：内容按设计宽度排版，缩放后视觉宽度正好等于画布宽度；
- 一切「量到的矩形 → 写回样式」的地方除以实测缩放系数（`rect.width / offsetWidth`），对浏览器是 `zoom` 还是 `transform` 都成立。
- 优点：比例保真、无横向滚动、纵向布局高度也跟着缩放（不会留空白）；纯渲染改动。
- 缺点：`zoom` 是 Chromium / WebKit 支持的属性（Electron 里没问题）；元素视觉变小，做拖拽时要靠系数换算。

### 路径 B：只硬化最小宽度（不缩放）

- 让两栏内容真正能压缩（槽内 340px 画面跟随栏宽、输入面 `min-width` 收窄）。
- 优点：改动最小；缺点：示意图被压扁、比例失真，只是把滚动条换成「变形的图」，不采纳。

### 路径 C：左右两栏可折叠

- 给画布腾出约 550px；窄面板下画布仍可能不到 1100，仍会压扁，且改动最大。另记候选。

**选路**：A（用户 2026-11-11 选择「A 画布按可用宽度整体缩放（推荐）」）。

## 5. 细则

| 场景 | 行为 |
|---|---|
| 画布宽 ≥ 设计宽 + 48 | `scale = 1`，与改动前逐像素一致（不加 `zoom`、不加固定宽度） |
| 画布宽 < 设计宽 + 48 | 世界层 `width = 设计宽 + 48`，`zoom = 画布宽 / (设计宽 + 48)`，`data-vibe-sk-fit="true"` |
| 画面是 `popover` / 未声明档位（宽度 0） | 不缩放（本来就按内容自适应） |
| 拿不到画布宽度（探针 / 旧宿主） | `scale = 1`，行为不变 |
| 预览层栈 | 以**底层画面**的设计宽度算缩放；浮层在同一条缩放坐标系里 |
| 拖拽 / 尺寸吸附 / 插入线 / 插槽定位 / 尺寸手柄拖动预览 | 先按实测系数换算到布局坐标再写样式（吸附比例不变） |

## 6. 契约 / 数据面影响

- `ui-sketch` 文档格式、host 路由、`.vibe-studio/sketch/**` 读写口径**零变化**。
- 新增纯函数 `sketchCanvasFit`（model 层，无 DOM），供视图与探针共用。

## 7. 受影响文件

- `model/projection.js`：`SKETCH_CANVAS_PAD` + `sketchCanvasFit(canvasWidth, screenWidth)`。
- `view/sketch-canvas.js`：量画布宽度（ResizeObserver / 首帧）+ 世界层缩放样式 + 三处「矩形 → 样式」换算。
- `view/theme.js`：`.vibe-sk-canvas[data-vibe-sk-fit="true"] { overflow-x: hidden }` 兜底（视觉上已装得下）。
- `scripts/probe-client.mjs`：`sketchCanvasFit` 的档位 / 边界断言 + 未量到宽度时行为不变。
- 文档：`docs/sketches.md`（编辑器手势表补「画布缩放」一行）、`README.md`（版本历史）、`docs/roadmap.md`（R-50）。

## 8. 验证

**自动化（`pnpm check` 全绿为通过）**

1. `sketchCanvasFit(750, 1100)` → 需要 1148、`scale ≈ 0.653`；`(1600, 1100)` → `scale = 1`；
   `(750, 0)`（popover / 未声明档位）→ `scale = 1`；`(0, 1100)`（没量到）→ `scale = 1`；
   非法入参（负数 / 字符串 / 缺参）→ 一律 `scale = 1` 不抛。
2. 编辑器渲染：没量到画布宽度时世界层**没有** `zoom` / 固定宽度（与改动前一致，探针的假 React 正好覆盖这条降级路径）。
3. 其余断言全绿（拖拽、检查器、插槽、预览不变）。

**手动（需重启该 profile 的 GUI）**

1. 打开 `sketch-1`：画布不够宽时窗口整体缩小、**底部不再有横向滚动条**；把面板拉宽到足够时恢复 1:1。
2. 缩放状态下拖动元素 / 拖右边缘改档位 / 预览里点页签切插槽：位置与落点都对得上。
3. 窄面板下纵向仍可滚动到窗口底部（缩放后高度也跟着缩）。

**验收标准**：以上手动 1~3 通过；`pnpm check` 全绿；host 探针断言数不变。

## 9. 需要你拍板

- [x] **实现路径**：A（整体等比缩放）
- [x] **缩放上限**：`scale ≤ 1`（画布宽了也不放大）
- [x] **手动缩放控件**：本轮不做
- [x] **版本号**：v0.36.0

## 10. 实施记录

2026-11-11 实施 **v0.36.0**（路径 A）：

- **纯函数** `model/projection.js`：`SKETCH_CANVAS_PAD = 24` + `sketchCanvasFit(canvasWidth, screenWidth)`；
  返回 `{ designWidth, neededWidth, scale }`，非法 / 未量到 / 无档位一律 `scale = 1`。
- **视图** `view/sketch-canvas.js`：`canvasWidth` 状态（首帧 + `ResizeObserver`，缺观察器时按 0 = 不缩放）；
  世界层在 `scale < 1` 时加 `width: neededWidth px` + `zoom: scale` + `data-vibe-sk-fit="true"`；
  新增 `sketchLayoutScaleOf(node, rect)`（`rect.width / offsetWidth`，对 `zoom` / `transform` 都成立），
  用在 popover 定位 / 世界宽度夹取、拖拽插入线、尺寸手柄拖动预览三处换算（吸附仍按视觉比例算，落库口径不变）。
- **样式** `view/theme.js`：`.vibe-sk-canvas[data-vibe-sk-fit="true"] { overflow-x: hidden }`（视觉上已装得下，只做兜底）。
- **探针**：`sketchCanvasFit` 四组边界（窄 / 宽 / 无档位 / 未量到）+ 非法入参；「未量到宽度时世界层不带缩放」断言。
- **与提案的偏差**：无。
- **遗留**：手动缩放（百分比 / ±）未做。

### v0.36.1 补丁：横向滚动条真正的根因

实机重启后**仍有**横向滚动条（尺寸比例已正确 → 说明缩放本身生效了）。复盘结论：这条滚动条不是「窗口被压扁」造成的，
而是**画面内容层的横向溢出**——横向滚动只可能出现在 `.vibe-sk-screen-body`（画面内容层）与 `.vibe-sk-canvas`（画布）两处，
而按设计宽度排版后内容本身排得下，多出来的是**装饰层**：元素角标是 `position: absolute; left: 0; white-space: nowrap`，
挂在元素左上角向右展开，最右侧元素 / 较窄元素的角标会越过画面右边线，撑进滚动容器的可滚动区域（`opacity: 0` 也照样算）。

三处修正：

1. 角标改成**贴右边缘**（`right: 0` + `max-width: 100%` + `text-overflow: ellipsis`）：不再向右扩出滚动区，也不会被右边界切一半。
2. `.vibe-sk-screen-body` 改 `overflow: hidden auto`：画面内容层只纵向滚动。画面按自己的设计宽度排版，横向溢出只可能是装饰层，
   不应该变成滚动条。
3. `.vibe-sk-canvas` 同样改 `overflow: hidden auto`：世界层要么按画布宽度缩放、要么 1:1 铺满，本来就不需要横向滚。

探针补三条样式回归断言（画面内容层 / 画布只纵向滚动；角标贴右且不超宽）。

