---
status: done
created: 2026-11-15
approved: 2026-11-15
scope: src/client/capabilities/sketches/{constants.js,model,view,viewmodel} · src/client/app-probe.js · scripts/probe-client.mjs
requires: R-73
issue: 选中一块父元素后，右栏预览仍只能看整页，小元素太小；加「聚焦」让预览只渲染该元素并按外框缩放
---

# 0069 画布聚焦：选中父元素后预览只渲染它

> 关联需求：[R-73](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 契约基线：[sketches.md](../sketches.md)（`ui-html/v1` / 旁注，本提案不改其格式）·
> 前序提案：[0058](0058-canvas-adaptive-layout.md)（三态摆放 / 量测帧 / 舞台缩放链，本提案在其上叠加）、
> [0057](0057-canvas-full-preview.md)（档位与整页缩放）、[0056](0056-rightbar-ui-canvas.md)（画布进右栏 tab）
>
> 讨论材料（同变更）：设计稿 [`.vibe-studio/sketch/canvas-focus.html`](../../.vibe-studio/sketch/canvas-focus.html)
> （F1 未聚焦 → F2 竖状聚焦 → F3 横状聚焦 → F4 不可聚焦的边界态）。
> 计划模式进度：2.1 选路（路径 **A 镜头裁切**）→ 2.2 设计稿确认（7 项取舍）→ 2.3 / 2.4 补齐 → 用户 2026-11-15 批准，
> **已实施（v0.57.0）**，实施记录与偏差见 §10。

## 1. 背景与问题

右栏画布自 v0.47.0 起按页面**固有比例**选摆放（[sketches.md §5](../sketches.md)）：竖状走 A/B 态
（按固有宽渲染 + 整页缩），横状维持 C 态（档位「自适应 / 1280 / 1440」+ 整页开关）。
这套机制解决的是「整页怎么塞进窄栏」，**没有一个机制解决「只看一块」**：

- 右栏常年 360~500px 宽；一个 404px 版心的竖状页整页缩进之后，页面里的**一个卡片 / 一个表单 / 一个工具条**
  被缩到只剩几十像素高，文字不可读；
- 「整页」档（`ui-preview.js` 的 `zoom.page`）方向相反：它把**整页**再缩得更小，用来「一眼看全」，不是放大局部；
- 用户此时的实际动作是**先把某个父元素选中**（元素树里点一行，或页面里点那块），想看这一块到底长什么样、
  再写提示词让 AI 改它。预览与选中之间缺一条「只看选中的这块」的通路。

证据（现状实现）：

- 预览是同源只读 iframe（`sandbox="allow-same-origin"`，不给 `allow-scripts`），
  舞台已经具备 `transform: scale()` 缩放链、`overflow: hidden` 的裁剪容器与像素占位换算
  （`view/ui-preview.js:383-403`、`viewmodel/use-ui-canvas.js:60-85`、`view/theme.js:550-566`）；
- 元素外框本来就要量：隐藏量测帧已在按 1280 视口量页面固有外框（`view/ui-preview.js:263-292`、`uiIntrinsicBoxOf`）；
- 选中元素带**活的 DOM 引用**（`model/ui-html.js:378` 的 `element: node`），量它的 `getBoundingClientRect()` 不需要新通道；
- 运行时改 iframe 内 DOM（选中描边 / 占位虚线框）已有先例且不落盘（`view/ui-preview.js:47-75`）；
- 比例控件只在横状 C 态出现（`view/theme.js:349`），A/B 态由画布自动整页缩 —— 聚焦条要接的正是这块位置。

## 2. 目标与非目标

**目标**

1. 选中任意带 `data-vs-id` 的元素（含叶子）后，可**一键聚焦**：预览舱只渲染该元素（其余内容移出可见区），
   并按该元素外框自适应缩放到预览舱内；放大有上限（`maxScale`），不把小按钮放到满屏。
2. 入口两个：选中卡的「聚焦」按钮；**双击元素树的一行**（快捷方式，等价于「选中 + 聚焦」）。
3. 聚焦是**渲染范围**，不是数据：不改页面 `.html`、不改旁注、不改选中 / 插入占位 / 保存 / 发送给会话的语义与请求体。
4. 聚焦态**可见且有出口**：预览舱顶部一条聚焦条（`← 整页` + `#id <tag>` + 实际尺寸 + 比例「铺满 / 1:1」），
   `Esc` 与「退出聚焦」都能回整页。
5. **自动退出**（可预期，不静默）：选中聚焦范围外的元素、切页、重新载入、页面里该元素消失 → 退出聚焦并给 toast。
6. 聚焦期间**不换渲染宽度**：iframe 按页面**固有宽**渲染（与竖状 A/B 态同口径），保证元素尺寸与真实页面一致。
7. 元素树始终显示全量，**范围外的行淡化**（不折叠、不隐藏），避免"树也变了"的二次困惑。
8. **不记忆**：聚焦只活在内存里，切页 / GUI 重开即清；`uiCanvasMemory` 不加字段。
9. 量不到元素外框（文档不可读 / 元素消失 / 形状漂移）→ 静默退回整页，不打断标注主流程（INV-3）。

**非目标**

- 不做多级「进入容器」（没有面包屑逐层下钻）：一次只聚焦一个元素；聚焦范围内再选中子元素仍可继续标注，
  但不会叠加第二层裁剪。
- 不抽离 DOM、不重建 iframe、不改 `ui-html/v1`（不加自述属性，不要求页面配合）。
- 不做 hover 高亮、不做元素尺寸编辑、不做截图 / 导出、不做聚焦态下的拖拽平移。
- 不改 host、不改路由、不改旁注格式、不新增运行时依赖、不新增源文件。
- 不改页面清单态、空态与三态摆放阈值（`data-vibe-ui-layout` 在聚焦前后同值）。
- 不处理页面里的 `position: fixed` / sticky 层（会随页面一起进裁剪区，属已知取舍，见 §9）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 不涉及模板 / 校验 / id 推导；聚焦阈值只在 `constants.js` 一份（`UI_FOCUS`），探针引用同值 |
| INV-2 双半身单向契约 | 是（只读侧） | 只读 iframe `contentDocument` 做测量与裁剪，不新增路由、不新增 host 服务；host 零改动 |
| INV-3 永不 crash boot | 是 | 量不到外框 / 元素消失 / `ResizeObserver` 缺失 → 静默退回整页并清聚焦；DOM 访问全部包 try/catch |
| INV-4 零外部运行时依赖 | 否 | 零新增依赖；`lib/client.js` 仍由 `build-client.mjs` 拼装自包含 |
| INV-5 副作用只在用户点击后 | 否 | 聚焦零写入、零请求；写盘仍只有用户点「保存」写 `.annotations.json`，`.html` 永不写 |
| INV-6 长任务不阻塞 | 否 | 无长任务；测量是一次同步布局读取，只在载入 / 渲染宽度变化 / 装饰变化 / 预览舱尺寸变化后跑 |
| INV-7 面板与工具共用 operation 层 | 否 | 无 host operation / 工具 schema 改动 |
| INV-8 文档与代码同变更 | 是 | 实现时同变更更新 `README`（版本历史 + 画布小节）、[sketches.md](../sketches.md)（§5 摆放与手势表）、
`docs/roadmap.md`（R-73 → 已完成）、`docs/roadmap-archive.md`（滚动窗口）、`docs/changelog.md`、台账三单元 `updatedIn` |
| INV-9 先提案后代码 | 是 | 本提案即其产物；`approved` 前不动运行代码 |
| 红线 R-A ~ R-K | 无 | 不复制规则（R-A）/ 不写文件（R-B / R-D）/ 不加依赖（R-C）/ 不堆入口（R-E）/ 不阻塞（R-F）/
不双套校验（R-G）/ 跳闸门不在本提案（R-H）/ 未跳提案（R-I）；**R-J 会在交付说明标注「需重启该 profile 的 GUI」** |

## 4. 实现路径调研（≥ 2 条，选路交用户）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）镜头裁切** | iframe 仍把整页按**固有宽**渲染；预览舱里套一个裁剪窗口，把 iframe 用 `translate(-x, -y) scale(s)` 平移到选中元素外框上，只露出这一块。元素外框在**可见帧**里用 `getBoundingClientRect()` 量（载入后 / 渲染宽度变化 / 装饰变化 / 预览舱尺寸变化四处重算） | `view/ui-preview.js`（量 + 舞台）、`viewmodel/use-ui-canvas.js`（纯函数 `uiFocusStageOf`）、`view/ui-canvas.js`（状态 + 聚焦条 + 自动退出）、`view/ui-tree.js`（双击 + 淡化）、`view/ui-inspector.js`（按钮）、`view/theme.js`（样式）、`constants.js`、`model/ui-html.js`（子树投影）；host 零改动 | 需要处理重算时机；`position: fixed` / sticky 层会随页面进裁剪区（视觉噪音，非错误）；元素阴影 / 圆角可能被切边（留 padding）；放大 > 1 倍时比例失真（给「1:1」） | **推荐**（用户 2026-11-15 选定）：零 DOM 变异、像素级保真（看到的就是真实页面被裁出的那块），复用现有缩放链与量测帧 |
| B 运行时隐藏子树 | 往 iframe 里标「祖先链 + 目标子树」以外的节点并隐藏（`display: none`），再按目标外框缩放 | 同 A，多一份标 DOM 的遍历与还原逻辑 | `display: none` 会把兄弟节点从 flex / grid 里摘掉 → 目标被拉宽 / 重排，看到的**不是它在真实页面里的样子**；改用 `visibility: hidden` 保真，又必须再做 A 的裁切换算 → 复杂度同 A，还多一份变异与还原风险 | 不推荐：牺牲真实上下文；只有「想看它单独长什么样」时才值得，属另一条需求 |
| C 抽离子树另建 iframe | 取选中元素 `outerHTML` + 页面 `<head>` 样式拼新文档，按元素宽渲染 | 同 A，多一个 HTML 组装与 `srcdoc` 重载步骤 | `body > .x`、`:nth-child`、继承自 `body` 的字号 / 颜色、`vh` / `vw` 全会漂；标注坐标还对得上 `data-vs-id`，但**评审结论可能不成立**；且倒逼页面为提取而写 | 不推荐（可作二期「单独看一块」的补充，不当聚焦默认行为） |

选路记录：**用户 2026-11-15 选定 A**；§9 的交互取舍同日全部拍板（见 §9 的勾选项）。

## 5. 改动清单

### 5.1 函数 / 状态（2.3）

| 文件 | 新增 / 修改 | 职责与输入输出 |
|---|---|---|
| `constants.js` | 新增 `UI_FOCUS = { padding: 12, maxScale: 2, minScale: 0.2 }`；新增 `UI_TEXT.focus = { enter, exit, back, fit, actual, targetTitle, noId, body, autoExit, lost, treeHint }` | 留白 / 放大上限 / 缩小下限的**唯一来源**；文案集中在此（三态共用）。聚焦条的比例档叫「**铺满** / 1:1」，**不叫「自适应」**——C 态档位控件已有「自适应」，同名会分不清是哪个 |
| `model/ui-html.js` | 新增纯函数 `uiSubtreeIdsOf(rows, vsId)` → `string[]` | 由元素树投影出「聚焦元素自身 + 全部后代」的 `data-vs-id` 集合（按 `parentVsId` 链，缺 id 的行跳过；找不到返回 `[]`）。纯对象运算、不碰 DOM，与 `uiBuildPageTree` 同一个 model 单源 |
| `viewmodel/use-ui-canvas.js` | 新增纯函数 `uiFocusStageOf({ focusBox, paneWidth, paneHeight, mode, padding, maxScale, minScale })` → `{ clipped, mode, scale, width, height, scaledWidth, scaledHeight, offsetX, offsetY }` | `innerW = focusBox.width + 2*padding`；`scale = mode==='actual' ? 1 : clamp(min(paneW/innerW, paneH/innerH), minScale, maxScale)`；`scaledWidth = round(innerW*scale)`；`offsetX = -(focusBox.left - padding) * scale`（`offsetY` 同理）。`focusBox` / 预览舱尺寸非法 → `clipped: false`（调用方退回整页）。既有 `uiPreviewLayoutOf` **一字不改** |
| `view/ui-preview.js` | props 追加 `focus: string` / `focusZoom: 'fit'\|'actual'` / `onFocusLost: Function`；新增 `focusRect` 局部状态与量测 effect；渲染 `.vibe-ui-focus-window` + `.vibe-ui-focus-bar`；`uiApplyPreviewDecorations(doc, selection, items, options)` 增加 `scrollIntoView: boolean` | 聚焦时 iframe 渲染宽度 = 页面固有宽（`metrics.width`，缺则 `UI_LAYOUT.probeViewport`）、高度 = 实测整页高；把 frame 内部滚动归零后量 `目标.getBoundingClientRect()`；量不到或元素消失 → `onFocusLost()`。**聚焦时禁用装饰的 `scrollIntoView`**（滚 frame 会让裁切错位） |
| `view/ui-canvas.js` | 新增状态 `focus: string` / `focusZoom: 'fit'\|'actual'`；动作 `enterFocus(id)` / `exitFocus(reason)` / `setFocusZoom(mode)`；`focusScope = useMemo(() => uiSubtreeIdsOf(rows, focus), [rows, focus])`；根节点落 `data-vibe-ui-focus`（值 = id 或空）/ `data-vibe-ui-focus-zoom`；`Esc` 优先级；自动退出四处 | `enterFocus` 对 `''` / `'body'` 直接忽略（按钮已禁用，双击 body 行同理）；自动退出：① 选中范围外元素 ② 切页 ③ 重新载入 / 页面 HTML 变化 ④ 元素在页面里消失（`onFocusLost`）。前三处给 toast，第四处也给 `lost` 文案 |
| `view/ui-tree.js` | 行加 `data-in-focus`（`'true'` / `'false'`）与 `onDoubleClick` → `onFocus(row.vsId)`；新增可选 prop `focusScope: string[]` | 双击无 id 的行仍走既有 `onMissingId`（提示补 id）。单击时机不变：先选中（触发自动退出旧聚焦）再双击聚焦新目标，所以「双击树里另一块」= 直接切换聚焦，不会卡在旧范围 |
| `view/ui-inspector.js` | 选中卡新增「聚焦 / 退出聚焦」按钮（`data-vibe-ui-focus-enter` / `data-vibe-ui-focus-exit`） | 选中为空、选中 `body`、元素不存在 → 按钮置灰并给 `title` 说明（不隐藏，避免入口忽隐忽现） |
| `view/theme.js` | 新增 `.vibe-ui-focus-window`（`position: absolute; overflow: hidden`）、`.vibe-ui-focus-bar`（浮在预览舱顶部，复用 `--dsw-*` 令牌与档位胶囊形制）、树行淡化 `[data-in-focus='false']`、聚焦时隐藏档位控件 | 只在预览舱内部生效；不改 `data-vibe-ui-layout` 的摆放规则 |
| `app-probe.js` | 导出面加 `uiFocusStageOf` / `uiSubtreeIdsOf` / `UI_FOCUS` | 探针按纯函数独立测边界 |
| `scripts/probe-client.mjs` | 新增「画布聚焦」一节 | 见 §8 |

**对外面**：零变化——无新路由、无工具 schema、无旁注字段、无 `ui-html/v1` 新属性、无 host 改动。
`UiPreview` 的新 props 属 client 内部组件契约（探针覆盖）。

**数据形状**：只有两个内存状态 `focus: string` 与 `focusZoom: 'fit' | 'actual'`；**故意不进 `uiCanvasMemory`**
（§2 目标 8：不记忆），不落盘、不写任何项目文件。

**实现路线（复用 / 加可选参数 / 新建，三选一）**

| 路线 | 结论 |
|---|---|
| 复用 `uiPreviewLayoutOf` | 不行：它的语义是「整页 / 档宽缩进预览舱」，掺进「元素外框裁剪」会让既有横状 / 竖状分支的边界条件互相纠缠，也会让探针失去独立边界点 |
| 给 `uiPreviewLayoutOf` 加可选参数 `focusBox` | 同上，一个函数两种语义，回归面变大；且它被 27.12 / 27.13 若干断言按旧签名测着 |
| **新建独立纯函数 `uiFocusStageOf`（选定）** | 既有函数一字不改；复用的是**舞台 DOM 与 transform 机制**（不是复用函数）。新函数只回答「元素外框 + 预览舱 → 裁剪窗口尺寸 / 缩放 / 平移」，边界（放大上限、缩小下限、非法输入退回整页）可独立断言 |

**不新增源文件**：新逻辑落在既有 8 个文件里（`constants` + 1 个 model 纯投影 + 1 个 viewmodel 纯函数 +
3 个 view + 画布组合根 + 探针面），符合 [structure.md §3](../structure.md) 的分层
（投影进 model、换算进 viewmodel、DOM 只读进 view）。

### 5.2 文档与台账（实现时同变更）

| 文件 | 改动 |
|---|---|
| `README.md` | 「版本历史」加一条（新版本号）+ 画布小节补一句聚焦 |
| `docs/sketches.md` | §5「面板与交互」：摆放段补聚焦（不改摆放）、手势表补三行（聚焦 / 双击树行 / 退出与自动退出） |
| `docs/roadmap.md` · `docs/roadmap-archive.md` | R-73 → 已完成 + 滚动窗口搬最老一条 |
| `docs/changelog.md` | 追加版本条目 |
| `docs/modules/index.json` · `.vibe-studio/modules.json` | `ui-canvas-views` / `ui-canvas-session` / `sketches-constants` 的 `updatedIn`（新增的 model 纯函数归在 `ui-html-spec` 单元内） |
| `package.json` | 版本号 + 描述 |

## 6. 行为变化

**用户可见**

- 选中一个带 `data-vs-id` 的元素后，选中卡出现「聚焦」按钮；**双击元素树里任意一行**等价于「选中该元素 + 聚焦」。
- 聚焦后预览舱只显示这个元素（四周 12px 留白，其余内容移出可见区），按预览舱尺寸缩放：
  默认「铺满」（放大上限 2×、下限 0.2×），可切「1:1」看真实像素。
- 聚焦条常驻预览舱顶部：`← 整页 · #id <tag> 404×132 · [铺满][1:1]`；`Esc` 或「← 整页」回整页；
  聚焦期间 C 态的档位控件被聚焦条接管，**退出后回到原档位**（档位状态没被改）。
- 聚焦期间渲染宽度固定为页面**固有宽**（与竖状 A/B 态同口径），所以元素尺寸与整页时一致，不会因为右栏窄而被 reflow。
- 元素树显示全量，范围外的行淡化；点裁剪区里的元素仍能选中（含聚焦范围内的子元素）；
  写提示词 / 拖占位 / 保存 / 发送给会话的行为与请求体**完全不变**。
- **自动退出**（有 toast，不静默）：选中聚焦范围外的元素、切页、点「重新载入」、页面里该元素消失。
- 不记忆：切页或重开 GUI 回来就是整页，不会莫名停在上次的聚焦里。

**工具 / 契约可见**：无（无 host 路由、无工具 schema、无旁注字段、无 `ui-html/v1` 变更）。

## 7. 影响面与风险

### 7.1 受影响（直接调用方 / 契约对端 / 闸门）

| 受影响面 | 影响 | 处置 | 执行者 · 时机 |
|---|---|---|---|
| `ui-preview.js` 装饰里的 `scrollIntoView` | 聚焦时滚动 frame 会让裁切错位 | 加 `scrollIntoView` 开关，聚焦时禁用 | 本提案 · 实现时 |
| `ui-canvas.js` 的 `Esc` effect | 现在只在抽屉开着时挂；要加聚焦层 | 扩成「抽屉开着先收抽屉 → 否则退聚焦 → 否则不处理」 | 本提案 · 实现时 |
| `ui-tree.js` 行的 props | 新增 `data-in-focus` / `onDoubleClick`，探针若按下标断言 props 全集会红 | 探针改为按键 / 按属性断言（不锁全集） | 本提案 · 实现时 |
| `ui-preview.js` 的三种舞台分支 | 聚焦 > 整页 > 档位，优先级必须写死 | 分支顺序写死 + 注释说明（聚焦期间整页档不参与） | 本提案 · 实现时 |
| 27.12 / 27.13 既有断言（档位换算 / 三态摆放） | 函数签名未变，预期不红 | 跑一遍核对；若有漂移按新行为改断言 | 本提案 · 实现时 |
| `docs/sketches.md` §5 手势表 / 摆放段 · `README` · 台账 | 与新行为不一致 | 同变更同步（见 §5.2） | 本提案 · 实现时 |

### 7.2 变冗余 / 保留标注

| 项 | 处置 | 理由 |
|---|---|---|
| `UI_TEXT.zoom.pageTitle` / `widthTitle` | 保留 | 退出聚焦后 C 态档位控件仍用 |
| `uiCanvasMemory.zoom` | 保留 | 聚焦不改档位，退出后回原档 |
| `uiPreviewLayoutOf` | 保留不动 | 明确**不复用**（§5 路线），避免一个函数两种语义 |
| `ui-tree.js` 的 `onMissingId` | 保留 | 无 id 行仍需「让 AI 补 id」提示；双击同样走它 |
| 新增源文件 | 无 | 全部落在既有文件里 |

### 7.3 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 页面里有 `position: fixed` / `sticky` 的头部、浮层 | 它们会随页面一起进入裁剪区，看起来像悬在元素上 | 已拍板：接受为已知取舍（不为聚焦去改页面 DOM）；二期可做「聚焦时临时把 fixed 改 absolute」 |
| 元素外框在「占位插入 / 页面内部滚动 / AI 改页」后变旧 | 裁剪窗口错位 | 在载入后、渲染宽度变化、装饰变化、预览舱尺寸变化四处重算；量不到即退回整页并清聚焦 |
| 放大 > 1 倍时文字边缘在旧 Chromium 上发虚 | 观感 | 给「1:1」档；上限由 `UI_FOCUS.maxScale` 一个常量收口 |
| 元素阴影 / 圆角超出外框被切边 | 观感 | 裁剪窗口四周留 `UI_FOCUS.padding`（默认 12px） |
| 双击树行与单击选中的时序 | 双击会先触发一次选中 | 语义正确（选中 → 聚焦该元素）；双击另一块时旧聚焦已在选中阶段自动退出，不会叠加 |
| 聚焦期间误判「页面只剩这一块」 | 认知偏差 | 聚焦条常驻 + `Esc` 一键回整页；退出后高亮仍在 |
| 与选中状态互相干扰 | 操作困惑 | 规则写死：聚焦不自动选元素；选中范围外元素即退出聚焦（可预期） |

纯 client 改动、无数据迁移、无 host 契约变化 → 回滚 = `git revert` 单个提交；聚焦状态只在内存，重启即清。

## 8. 验证

**自动化**（`pnpm check` 全绿；条数以脚本输出为准，本文不写死数字）

- `node scripts/probe-client.mjs` 新增「画布聚焦」一节，覆盖：
  1. `uiFocusStageOf`：小元素放大到 `maxScale` 上限 / 大元素缩到舱内 / `mode: 'actual'` 恒 1:1 / 缺字段与非法值 → `clipped: false`；
  2. `uiSubtreeIdsOf`：自身 + 后代、缺 id 行跳过、找不到返回空；
  3. 渲染：未选中时无「聚焦」按钮、选中 `body` 时置灰、聚焦后 `data-vibe-ui-focus` 落值且聚焦条存在、树范围外行 `data-in-focus='false'`；
  4. 交互：双击树行触发聚焦；自动退出三条路径（选中范围外 / 切页 / `onFocusLost`）都清聚焦；
  5. `Esc` 优先级（抽屉开着先收抽屉，否则退聚焦）；
  6. **保存请求体与 v0.56.0 同值**（证明聚焦不改数据面）。
- `node scripts/probe-host.mjs` / `build-modules.mjs --check` / `eval-modules.mjs` / `check-docs.mjs`：应与改动前同级（host 无改动）。

**手动验收**（需用户重启该 profile 的 GUI，R-J）

1. 右栏「UI/UX」选 `rightbar-ui.html`（竖状）→ 元素树里双击一个容器（如 `#rail` / `#card-*`）：
   预览只剩该元素、四周留白、文字可读；聚焦条显示 id / 尺寸；`Esc` 回整页。
2. 切到 `vibe-studio-workbench.html`（横状）→ 聚焦一个工具条：档位控件被聚焦条接管；「1:1」档下元素按真实像素显示。
3. 聚焦期间选中范围外的元素 → 自动退出聚焦并有 toast；再双击树里另一行 → 直接切到新的聚焦。
4. 聚焦期间写一条提示词并保存 → `git status` 只有 `.annotations.json` 变化，`.vibe-studio/sketch/*.html` 的 mtime 不变。

**验收标准**（可判定）

- 聚焦后预览舱可见区域只包含目标元素（+ `padding` 留白），缩放比在 `[minScale, maxScale]` 之间；
- 聚焦前后「保存」「发送给会话」发出的请求体逐字段相同；
- 聚焦状态下三态摆放的 `data-vibe-ui-layout` 值与聚焦前一致，档位状态在退出后复原；
- 双击树行与点「聚焦」得到同一个 `data-vibe-ui-focus` 值；
- `git status` 中不存在 `.vibe-studio/sketch/*.html` 的修改。

## 9. 需要你拍板

- [x] **实现路径**：A 镜头裁切（2026-11-15 选定）
- [x] **触发方式**：选中卡「聚焦」按钮 + **双击树行**作为快捷方式（不另做双击页面元素）
- [x] **退出规则**：选中聚焦范围外的元素时**自动退出**并给 toast
- [x] **缩放默认**：自适应铺满（放大上限 2×）+ 可切「1:1」
- [x] **元素树**：范围外的行**淡化**（不折叠、不隐藏）
- [x] **记忆**：**不记忆**（切页 / 重新载入即退出）
- [x] **渲染宽度**：聚焦时按页面**固有宽**渲染
- [x] **聚焦条位置**：浮在预览舱顶部（复用档位胶囊形制）
- [x] **`position: fixed` 层随裁剪进可见区**：接受为已知取舍，二期再处理
- [x] **批准**：用户 2026-11-15 「开始实现吧」；`status` → `approved` → `done`（v0.57.0）

## 10. 实施记录

**2026-11-15 实施完成（v0.57.0）**，路径 **A 镜头裁切**，§9 九项取舍按批注落地。

### 10.1 实际改动

| 文件 | 改动 |
|---|---|
| `sketches/constants.js` | 新增 `UI_FOCUS = { padding: 12, maxScale: 2, minScale: 0.2 }` 与 `UI_TEXT.focus`（进 / 退 / 整页 / 铺满 / 1:1 / 三种不可用原因 / 自动退出 / 消失 / 树头提示） |
| `sketches/model/ui-html.js` | 新增 `uiSubtreeIdsOf(rows, vsId)`：范围 = 自身 + 后代；优先按活 DOM `contains`，没有 DOM 引用时退化成 `parentVsId` 链（始终含目标自己） |
| `sketches/viewmodel/use-ui-canvas.js` | 新增纯函数 `uiFocusStageOf`（外框 + 预览舱 → 窗口尺寸 / 缩放 / 平移，`clipped:false` 兜底）与 `uiFocusAfterSelect`（选中范围外 → 退出聚焦的规则收口） |
| `sketches/viewmodel/use-ui-panel.js` | 返回值多暴露 `notify`（自动退出提示用，与既有一条消息通道同源） |
| `sketches/view/ui-preview.js` | 新 props `focus` / `focusZoom` / `onExitFocus` / `onFocusZoom` / `onFocusLost`；`UiFocusBar`；聚焦量测 effect（可见帧 + `ResizeObserver` 盯 iframe + 量前把 iframe 内部滚动归零）；聚焦时 iframe 绝对定位到整页坐标、舞台裁切；聚焦期间不画档位控件；装饰不再强制 `scrollIntoView`（聚焦时跳过） |
| `sketches/view/ui-canvas.js` | `focus` / `focusZoom` 状态；`enterFocus`（拒 `''` / `body`）/ `exitFocus` / `setFocusMode`；`focusScope` memo；自动退出三处（选中范围外、切页、HTML 变化）；`onFocusLost`（唯一带 toast 的退出）；`Esc` 优先级 = 抽屉 → 聚焦；根节点落 `data-vibe-ui-focus` / `data-vibe-ui-focus-zoom`；树头「双击聚焦」小字 |
| `sketches/view/ui-tree.js` | 行 `onDoubleClick` → 聚焦（无 id 行仍走「让 AI 补 id」）；`data-in-focus` 淡化属性（无聚焦时不输出） |
| `sketches/view/ui-inspector.js` | 选中卡「聚焦 / 退出聚焦」按钮，不可聚焦时置灰 + `title` 说原因 |
| `sketches/view/theme.js` | 新增聚焦条 / 比例档 / 树头提示 / 树行淡化 / 聚焦按钮样式块（全部消费 `--dsw-*` 令牌） |
| `app-probe.js` · `scripts/probe-client.mjs` | 导出 `uiFocusStageOf` / `uiFocusAfterSelect` / `uiMeasureRect` / `UiFocusBar` / `UI_FOCUS` / `uiSubtreeIdsOf`；新增 §27.16「画布聚焦」一节 |
| 文档 / 台账 | README 横幅 + 画布小节 + 版本历史、`sketches.md` 头部 / §5、roadmap（R-73 → ✅，窗口滑出 R-66）、`roadmap-archive`、`changelog`、`changes/README` 索引与档位、台账 5 条单元 `updatedIn`、`package.json` 0.57.0 |

### 10.2 与提案的偏差

1. **没有新增 `.vibe-ui-focus-window` 容器**：直接复用既有的 `.vibe-ui-zoom-center` / `.vibe-ui-zoom-stage`（舞台本来就是 `overflow: hidden` + `scale`），
   聚焦只是把 iframe 改成 `position: absolute` 并按整页坐标平移。少一层 DOM，也保证切换聚焦时 **iframe 不重载**（提案里的分支写法会重挂 iframe）。
2. **自动退出的提示分级**（提案 §6 写「三条都给 toast」）：选中范围外 / 切页 / 重新载入改成**静默**——双击树里另一块会先触发点击选中，
   再弹「已退出聚焦」会盖在刚聚焦的内容上，属误报；只有「页面里元素消失」保留 toast（用户没动，画面自己跳回去）。
3. **`useUiPanel` 多导出 `notify`**：提案 §5 没写，但自动退出提示必须走既有那条消息通道（不另造第二条 toast 状态）。
4. **规则收口成纯函数**：`uiFocusAfterSelect` 是实施时补的（提案只描述了行为），目的是让「选中范围外 → 退出」进探针，而不是埋在 effect 里。
5. **树头提示**：`UI_TEXT.focus.treeHint`（「双击聚焦」）是提案 §9 之外我按「入口要能被发现」补的一句，`data-vibe-ui-focus-hint` 可断言。

### 10.3 验证

- `pnpm check` 全绿：`node --check` + `build-client` + host / client 探针 + `check-docs` + `build-modules --check` + `eval-modules`。
  client 探针新增「画布聚焦」一节（换算三边界 / 自动退出规则 / 子树投影 / 聚焦条结构与回调 / 双击与淡化 / 不可聚焦三态 / 样式 / 装配默认值）；条数以脚本输出为准。
- 结构抽查：`build-client.mjs --check` 产物与源码一致；`grep -rn "react" src/client/capabilities/*/model/` 为空。
- 实机验收（需用户执行，R-J）：见 §8 手动步骤，重点是「双击树行 → 预览只剩一块 → `Esc` 回整页」与「`1:1` 档按真实像素」。

### 10.4 遗留

- 实机待验收：`position: fixed` / sticky 层进裁剪区的观感、放大 2× 时文字栅格化、极长页面里聚焦靠下元素时的测量稳定性。
- 已知取舍（用户拍板）：`fixed` 层不特殊处理（二期再做「聚焦时临时把 fixed 改 absolute」）。
- 元素树范围外的行只淡化，不折叠；如后续觉得树太长，可另开需求做「只看聚焦子树」开关。


### 10.5 按画布标注收口（v0.57.1，2026-11-15）

用户在 `.vibe-studio/sketch/canvas-focus.html` 的设计稿上留了两条标注，要求把三点做进真机行为：
`f3-focus-bar`「这个会挡住渲染的画面」、`f3-focus-target`「尽量让他居中 / 聚集的尺寸是根据什么决定的，感觉有点问题 /
聚焦之后背景会是白色的，很不美观……我的想法是夜间显示为黑色背景，白天显示白色背景」。

1. **聚焦条进流（不再压画面）**：`.vibe-ui-focus-bar` 由 `position: absolute` 改成预览舱里的**第一行**
   （`flex: 0 0 auto` + `align-self: stretch`），舱改成竖排（`[data-vibe-ui-focusing='true']` → `flex-direction: column`），
   舞台让位到它下面。条子在窄栏会折成两行，所以占高是**量**出来的（舱里 `querySelector` 取条子 + `UI_FOCUS.barGap`），
   `uiFocusStageOf` 的 `paneHeight` 扣掉它——否则「铺满」会按条子下面不存在的空间算，窗口底边被舱口啃掉。
2. **居中 + 尺寸可解释**：舞台 `margin: auto` 在剩余空间里上下左右居中（不是只靠 `align-items: flex-start` 顶对齐）；
   聚焦条新增比例读数 `data-vibe-ui-focus-scale`（`86%` / 撞上限时的 `200%`），算式与夹取范围挂在 `title` 上
   （`UI_TEXT.focus.scaleTitle`：`min(舱宽 ÷ 窗口宽, 舱高 ÷ 窗口高)`、窗口 = 元素 + 两侧 12px、夹在 20%–200%）。
   读数与换算同源（同一个 `focusLayout.scale`，不另算一遍），没量到时不画（不闪一个假的 100%）。
   **夹取范围保留**：撞 200% 说明元素本身很小（「铺满」不该把 12px 图标放到糊），撞 20% 说明它很大（再缩不如看整页）——
   现在用户能在条子上看到自己撞的是哪一头，而不是对着一个不知为何大小的画面猜。
3. **窗户外底色跟主题**：聚焦舱背景 `#fff` → `var(--dsw-alias-bg-base)`（夜间近黑 `rgb(21,21,23)` / 白天白），
   窄栏里小元素居中后不再是一整片刺眼的白；裁剪窗口补半像素描边（`--dsw-alias-border-l2`），白天窗白背白时也能看出「看到这里为止」。
   非聚焦态（整页 / 档位 / 滚动）的底色**不动**——那条标注说的是聚焦之后。

**顺带的取舍**：聚焦条圆角从 `999px` 改成 `--dsw-radius-md`（12px）：单行时仍是胶囊，窄栏折成两行时不会变成一只橄榄球。

**验证**：`pnpm check` 全绿。client 探针 §27.16 同步：常量加 `barGap`、聚焦条比例读数（`0.86 → '86'` + 算式文案 + 没量到不画）、
样式断言从「条子 absolute」翻成「不 absolute + 竖排 + 不滚动 + `bg-base` + `margin: auto` + 有读数样式」。
另用无头 Chromium 按真样式渲染两档（420×560 / 300×520），量到：条子与窗口**零重叠**、窗口在剩余空间里左右上下误差 ≤1px、
窄栏条子折行到 46px 时扣减仍生效、暗色舱底 `rgb(21, 21, 23)` / 亮色 `rgb(255, 255, 255)`。
