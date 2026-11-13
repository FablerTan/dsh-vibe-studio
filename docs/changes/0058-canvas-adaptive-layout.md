---
status: done
created: 2026-11-14
approved: 2026-11-14
scope: src/client/capabilities/sketches/{view,viewmodel}, scripts/probe-client.mjs
requires: R-62
issue: 竖状页面在右栏被横状摆法挤成一条窄预览（浮窗也救不了），改为按页面自身比例自动选摆放
---

# 0058 画布摆放跟随页面比例（竖状 A/B 态 · 横状维持现状 · 去浮窗按钮）

> 关联需求：[R-62](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 前序提案：[0057](0057-canvas-full-preview.md)（档位缩放 / 整页 / 浮窗，本提案撤回其浮窗按钮）、
> [0056](0056-rightbar-ui-canvas.md)（画布进右栏 tab）、[0055](0055-html-ui-canvas.md)（HTML 真源 + 旁注，本提案不改其契约）
>
> 讨论材料（同变更已提交）：活体原型 [`mockups/canvas-adaptive.html`](mockups/canvas-adaptive.html)（含
> `shots/a-side.png` / `b-focus.png` / `b-sheet.png` / `c-stack.png`）、设计稿
> [`.vibe-studio/sketch/canvas-layout-adaptive.html`](../../.vibe-studio/sketch/canvas-layout-adaptive.html)。

## 1. 背景与问题

右栏画布的摆放自 v0.45.0 起只有一种结构：**上预览（55% 高）+ 下两列（元素树 / 标注）**，
窄栏再退化成单列分段。这套结构是给「横状页面」（版心接近屏幕比例，如 `vibe-studio-workbench.html`
固有 1280×900，比例 0.70）设计的。

用户实测的是 `rightbar-ui.html`——一份**竖状**设计稿：`max-width:404px` 的居中版心，固有外框
**444×706，比例 1.59**。放进 478px 宽的右栏后：

- 预览舱只分到约 340px 高，页面 706 高 → 一屏只能看到开头约 1/4，必须不停上下滚；
- 元素树 / 标注在下方，滚预览时看不到上下文，改标注要来回滚；
- v0.46.0 的补救（`R-61`：自适应 / 1280 / 1440 档位 + 整页）只是把整页缩进**那个 340px 高的舱**里 →
  缩到约 30%，字看不清；**浮窗**把窗口放大，但「预览只占 55% 高」这个关系没变，问题照旧。

结论：**病根不在预览控件的尺寸，而在摆放方向**。竖状页面需要的是一条**竖长**的预览区，
横状页面需要的是一条**横宽**的。同一个"上/下"切法不可能同时满足两者。

## 2. 目标与非目标

**目标**

1. 判据从**页面自身的固有比例**来（不是窗口宽度、也不是 `tabInfo.sidebar.fullscreen`）：
   把页面按 1280px 宽渲染，量正文内容的固有外框 → 得出竖状 / 横状。
2. 竖状 + 右栏够宽（≥ 660）→ **A 态**：预览占左、按固有宽整页缩进；右侧列常驻
   元素树 / 标注 / 组件库（压一行 chip）/ 选中卡，**不分段、都不用点标签切**。
3. 竖状 + 右栏窄（< 660）→ **B 态**：整栏只放预览（一屏看全），其余收成右下三个悬浮球
   （元素 / 标注带角标 / 组件），点球或点页面元素从底部拉起抽屉（把手 + ✕ + Esc）。
4. 横状 → **C 态**：完全维持 v0.46.0 现状，一行不改。
5. A/B 态预览自动「按固有宽渲染 + 整页缩进」，**档位控件只在 C 态出现**。
6. **去掉 v0.46.0 的「浮窗 / 回右栏」按钮**（连同 `sidebarRight.float/dock` 的按钮接线）；
   宿主自己的"把 tab 拖出右栏变浮窗"能力不受影响，只是不再由我们出按钮。

**非目标**

- 不改 `ui-html/v1` 格式（不加页面自述 viewport，见 §4 路径 B，留二期）。
- 不做手工「竖 / 横」开关（路径 C，仅作为量不出来时的降级结果，不给开关）。
- 不改 host、不改数据面、不改旁注格式、不新增源文件、不引入依赖。
- 不做抽屉拖拽手势、不做预览内 hover 高亮、不做 A 态右列可拖拽（都可另开）。
- 不改页面清单态 / 空态的布局。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 无校验 / 推导逻辑复制；三个阈值常量只在 `sketches/constants.js` 一份，探针引用同值 |
| INV-2 双半身单向契约 | 否 | 只读 iframe `contentDocument` 做测量，不新增路由、不新增 host 服务；host 零改动 |
| INV-3 永不 crash boot | 是 | 量不到（`contentDocument` 不可读 / body 无子元素 / 无 `ResizeObserver`）→ 静默退回 C 态；`onAspect` 回调包 try/catch，绝不打断标注主流程 |
| INV-4 零外部运行时依赖 | 否 | 零新增依赖；`lib/client.js` 仍由 `build-client.mjs` 拼装自包含 |
| INV-5 副作用只在用户点击后 | 否 | 测量纯只读（不写盘、不请求）；写盘仍只有用户点「保存」写 `.annotations.json`，`.html` 永不写 |
| INV-6 长任务不阻塞 | 否 | 无长任务；测量是一次同步 reflow + 读高度，只在 iframe load 后跑一次 |
| INV-7 面板与工具共用 operation 层 | 否 | 无 host operation / 工具改动 |
| INV-8 文档与代码同变更 | 是 | 同变更更新 `README`（版本历史）、[sketches.md](../sketches.md)（布局段）、[roadmap.md](../roadmap.md)（R-62 → 已完成）、[roadmap-archive.md](../roadmap-archive.md)（滚动窗口搬最老一条）、`changelog.md`、台账 `updatedIn`、本提案 §10 |
| INV-9 先提案后代码 | 是 | 本提案即其产物；选路前不动运行代码 |
| 红线 R-A ~ R-K | 无 | 不涉及复制规则（R-A）/ 子进程与文件写（R-B）/ 依赖（R-C）/ 静默写盘（R-D）/ 堆入口（R-E）/ 长任务（R-F）/ 双套校验（R-G）/ 跳闸门（R-H）/ 跳提案（R-I）/ 自行重启（R-J）；**R-J 会在交付说明标注"需重启该 profile 的 GUI"** |

## 4. 实现路径调研（≥ 2 条，选路交用户）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）量出来驱动** | `view/ui-preview.js` 在 iframe load 后算固有外框（`body` 子元素外框 ∪ + body padding，视口固定 1280）→ `props.onAspect({width,height})` 冒泡 → `view/ui-canvas.js` 用 `useState` 存 → `data-vibe-ui-layout="side/focus/stack"`；`viewmodel/use-ui-canvas.js` 提供纯函数 `uiAspectOf` / `uiCanvasLayoutOf`；`view/theme.js` 按属性选择器摆放（复用现有 `.vibe-ui-*` 类，单一 DOM） | 3 个 view 文件 + 1 viewmodel 纯函数 + `constants.js`；host 零改 | 需处理"固有尺寸随内容变化"：只在 load 与手动「重新载入」时重算，不跟档位变；`max-width` 居中页量得准（正是本次场景），`body` 无子元素 / 全屏 bleed 页量不准 → 兜底 C | **推荐**：判据最先满足用户"自动、不用手点"，改动面最小，且与 v0.46.0 已有的 `uiPreviewLayoutOf` 同一套思路 |
| B 页面自述 viewport | 在 `ui-html/v1` 加可选 `data-vs-viewport="404x620"`（或 `<meta>`），client 读它决定摆放，不做测量 | 格式规范 + `src/assets/skills/project-ui` 技能文本 + `.agents/skills/` 副本 + 所有既有页面补属性 + 老页面仍要回退测量 | 改动面反而更大；真源分散到每个页面文件；老页面没属性照样得测量 → A 的代码也省不掉 | 不推荐（**可作二期兜底**：A 对某页量不准时让它自述） |
| C 手工开关 | 头栏加「竖 / 横」小开关 + 内存记忆（`uiCanvasMemory`），零测量 | 1 个 view + 1 常量 | 实现最省；但用户要的是"自动"，每次打开新页面还要人手点，且点错比不点更糟 | 不推荐（仅作为 A 量不出来时的隐式降级，不出开关） |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/constants.js` | 新增 `UI_LAYOUT = { ratio: 1.25, intrinsicWidth: 720, sideRail: 660 }`（三处阈值的唯一来源）与 `UI_TEXT.balls{tree,annotations,palette}`、`UI_TEXT.sheetClose` |
| `src/client/capabilities/sketches/viewmodel/use-ui-canvas.js` | 新增纯函数 `uiAspectOf({width,height})` → `'portrait' \| 'landscape'`（非法输入 → `'landscape'`）与 `uiCanvasLayoutOf({aspect, containerWidth})` → `'side' \| 'focus' \| 'stack'`；不动 `uiPreviewLayoutOf` / zoom 记忆 |
| `src/client/capabilities/sketches/view/ui-preview.js` | 新增可导出纯函数 `uiIntrinsicBoxOf(doc)`（`body` 子元素外框 ∪ + padding；排除 `script/style/link/meta`；空 → `null`）；load 后算一次并 `props.onAspect(box)`（值变化才回调）；A/B 态下渲染宽度取固有宽、`whole=true`（复用现有 zoom-stage 缩放链） |
| `src/client/capabilities/sketches/view/ui-canvas.js` | 根节点加 `data-vibe-ui-layout`；`useState` 存 aspect 并传 `onAspect`；DOM 增加 `<div class="vibe-ui-balls">`（3 球）与 `below` 首行 `vibe-ui-sheet-head`（把手 + ✕ + 标题）；`data-sheet-open` 状态与 `openSheet/closeSheet`；**删除顶栏浮窗 / 回右栏按钮与 `uiTabInfoOf`** |
| `src/client/capabilities/sketches/view/theme.js` | 新增 `[data-vibe-ui-layout='side']` / `[data-vibe-ui-layout='focus']` 样式块（只改摆放：`stage` 横排 / `below` 变右列或底部抽屉、A 态三段常驻不显示分段、B 态球与 `sheet-head` 显示）+ `.vibe-ui-balls` / `.vibe-ui-ball` / `.vibe-ui-dot` / `.vibe-ui-sheet-head` 样式；删除只服务于浮窗按钮的 `.vibe-ui-seat-action-label`（若 grep 确认无其他使用）|
| `src/client/capabilities/sketches/seats.js` | 删除 `floatTab` / `dockPane` / 其 `uiFloatRectOf` 与两处 try/catch 接线（R-61 遗留，随按钮一起去掉） |
| `src/client/app-probe.js` | 导出面加 `uiIntrinsicBoxOf`、`uiAspectOf`、`uiCanvasLayoutOf` |
| `scripts/probe-client.mjs` | 新增「画布摆放」一节：固有框测量（含 `max-width` 居中页 / 全宽页 / 空 body）、比例归一化、三态选择（含阈值边界与容器切换）、球与抽屉的出现条件、`sheet-head` 只在 focus 态、保存回调不变；删除 §2 假 `sidebarRight` 里 `float` / `dock` 与 §27.12 浮窗按钮断言 |
| `README.md` · `docs/sketches.md` · `docs/roadmap.md` · `docs/roadmap-archive.md` · `docs/changelog.md` · `docs/modules/index.json` · `.vibe-studio/modules.json` · `package.json` | 版本历史 / 布局说明段 / R-62 状态与滚动窗口 / 台账 `updatedIn` / 版本号 |

## 6. 行为变化

**用户可见**

- 打开竖状页面（固有比例 ≥ 1.25 且固有宽 ≤ 720）时，画布不再把预览挤进上方 55%，
  而是按右栏宽度自动切 A / B 态：宽栏**预览左 + 面板右**（树、标注、组件、选中卡同时可见）；
  窄栏**整栏预览**（一屏看全）+ 右下三球 + 底部抽屉。
- 横状页面（工作台等）行为与 v0.46.0 完全一致，包括档位控件。
- 顶栏**不再有**「浮窗 / 回右栏」按钮。
- 保存语义、旁注格式、元素树、组件库、页面清单、空态一律不变；`.html` 仍永不写。

**工具 / 契约可见**：无（无 host 路由、无工具 schema 变化）。

**判据边界**（写清以便验收）：`比例 ≥ 1.25` 且 `固有宽 ≤ 720` 才算竖状；`右栏内宽 ≥ 660` 走 A，
否则走 B；量不到固有尺寸 → C。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 竖 / 横判错（页面对固有宽不敏感 / `body` 无子元素） | 页面被塞进错误摆放，观感反而更差 | 兜底退回 C（测量为空 → C）；用户可点「重新载入」重测；阈值是 `constants.js` 三个常量，一处可调 |
| 固有尺寸在"页面内容变化"后变旧 | 摆放固定在首次测量结果 | 只在 load / 手动重新载入时重算，属已知取舍；写进 §9 待拍板 |
| 删浮窗按钮被视为功能回退 | 少数用户习惯用按钮浮窗 | 用户明确要求去掉；宿主自身"拖 tab 出栏"仍是原能力，不影响浮窗本身 |
| 抽屉遮挡页面内容 | 看局部时挡视线 | `✕` / `Esc` / 再点同一球收起；点空白不自动弹（仅选中元素时弹，见 §9） |
| A 态右列固定 360px 在极宽右栏里偏空 | 观感 | 样式里是 `min(44%, 360px)`，改一个数即可 |

纯 client 改动、无数据迁移、无 host 契约变化 → 回滚 = `git revert` 单个提交。

## 8. 验证

**自动化**（`pnpm check` 全绿，条数以脚本输出为准，本提案不写死数字）

- `node scripts/probe-client.mjs`：新增「画布摆放」一节，覆盖
  ① `uiIntrinsicBoxOf`：`max-width` 居中页取内容框（不是视口宽）/ 全宽页取视口宽 / 空 body 返回 `null`；
  ② `uiAspectOf`：比例阈值两侧 + 非法输入兜底；
  ③ `uiCanvasLayoutOf`：竖状 + 宽栏 → `side`、竖状 + 窄栏 → `focus`、横状 → `stack`、无数据 → `stack`；
  ④ 渲染：`data-vibe-ui-layout` 落值、A 态不渲染分段且三块常驻、B 态渲染三球与 `sheet-head`、
   `data-sheet-open` 切换、**顶栏无浮窗按钮**；⑤ 保存路径与请求体与 v0.46.0 同值。
- `node scripts/probe-host.mjs` / `check-docs.mjs` / `build-modules.mjs --check` / `eval-modules.mjs`：应与改动前同级（host 无改动）。

**手动验收**（需用户重启该 profile 的 GUI，R-J）

1. 右栏「UI/UX」选 `rightbar-ui.html`（竖状，固有 444×706）：
   - 右栏约 478px 宽 → 应进 **B 态**：整页一屏可见、无上下滚；右下三球；
   - 点「标注」球 → 底部抽屉拉起，含分段 / 标注列表 / 选中卡；`✕` 与 `Esc` 可收起；
   - 点页面里的元素 → 自动拉抽屉且选中该元素（跨 iframe 选中仍生效）；
   - 把右栏拖宽跨过 660 → 应切 **A 态**：预览在左整页可见，右侧列树 / 标注 / 组件 / 选中卡同时可见。
2. 选 `vibe-studio-workbench.html`（横状）→ 应与 v0.46.0 完全一致，档位控件在、无球、无抽屉。
3. 顶栏确认**没有**浮窗按钮。
4. 写一条标注并保存 → `git status` 里只有 `.annotations.json` 变化，`.vibe-studio/sketch/*.html` 的 mtime 不变。

**验收标准**（可判定，不写"应该没问题"）

- 三种 `data-vibe-ui-layout` 值都能在真实 GUI 里复现（竖状窄 / 竖状宽 / 横状）；
- 竖状页面在窄右栏下缩放后的舞台高度 ≤ 预览舱高度（一屏看全，无纵向滚动）；
- 顶栏不存在浮窗 / 回右栏按钮节点；
- 上述手动第 4 条 `git status` 结果符合预期。

## 9. 需要你拍板

- [ ] **选哪条实现路径**（推荐 A = 量出来驱动；B = 页面自述 viewport；C = 手工开关）
- [ ] 阈值默认值：比例 ≥ **1.25**、固有宽 ≤ **720**、右栏 ≥ **660**（原型里可现场改，觉得哪个不顺就说数）
- [ ] A 态右侧列：`min(44%, 360px)` 固定，还是可拖 / 可折叠？树与标注各占 42%、组件库压一行 chip 是否可接受
- [ ] B 态悬浮球：3 个（元素 / 标注 / 组件）够吗？要不要加「页面清单」球、要不要在角落常驻「已选中 #id」小条
- [ ] 抽屉：高 `66%`（上限 560）、**选中元素自动弹出**、点空白不弹 —— 是否保留自动弹
- [ ] 固有尺寸的重算时机：只在 load / 手动重新载入（推荐），还是也跟随「刷新 / 保存」重算
- [ ] 档位控件只在 C 态出现（A/B 自动整页）—— 确认

## 10. 实施记录

**2026-11-14 实施完成（v0.47.0）。** 用户批准默认路径 **A** + §9 全部默认值：阈值 1.25 / 720 / 660、
A 态右列 `min(44%, 360px)`、B 态三个球、抽屉 66%（上限 560）且选中元素自动弹、固有尺寸只在载入 /
手动重新载入时重算、档位控件只在 C 态。

### 10.1 实际改动

| 文件 | 改动 |
|---|---|
| `sketches/constants.js` | 新增 `UI_LAYOUT`（probeViewport 1280 / ratio 1.25 / intrinsicWidth 720 / sideRail 660）、`UI_CANVAS_PADDING_X`、`UI_BALL_LIST`、`UI_TEXT.balls / ballTitles / sheetTitle / sheetClose`；删 `UI_TEXT.float / floatTitle / dock / dockTitle` |
| `viewmodel/use-ui-canvas.js` | 新增纯函数 `uiAspectOf`（固有框 → 竖 / 横）、`uiCanvasLayoutOf`（竖横 + 右栏内宽 → side / focus / stack）；`uiPreviewLayoutOf` 增 `fitWidth`（竖状：按固有宽渲染 + 恒整页） |
| `view/ui-preview.js` | 新增 `uiIntrinsicBoxOf(doc)`（正文内容外框并集 + body padding）+ 隐藏量测帧 + `onMeasure` 上报；`layout !== 'stack'` 时不画档位控件 |
| `view/ui-canvas.js` | 根节点落 `data-vibe-ui-layout` / `data-vibe-ui-aspect` / `data-sheet-open`；画布宽度 ResizeObserver；`onMeasure` 与 `selectElement` 包装（focus 态选中即拉抽屉）；球与抽屉把手行 DOM；Esc 收起；**删 `uiTabInfoOf` 与浮窗 / 回右栏按钮** |
| `view/theme.js` | 宽栏容器查询**整体限定在 `[data-vibe-ui-layout='stack']`**；新增 A / B 两态摆放、悬浮球、抽屉把手、量测帧样式；`.vibe-ui-canvas` 加 `position: relative` |
| `seats.js` | 删 `floatTab` / `dockPane` / `uiFloatRectOf` 及其接线；body 座位不再透传 `useTabInfo` |
| `app-probe.js` · `scripts/probe-client.mjs` | 导出 `uiIntrinsicBoxOf` / `uiAspectOf` / `uiCanvasLayoutOf` / `UI_LAYOUT` / `UI_BALL_LIST` / `UI_CANVAS_PADDING_X`；§2 座位断言改为「不再透传」，§27.11 补三态样式断言，§27.12 换掉浮窗按钮断言并补 `fitWidth`，新增 §27.13「画布摆放」 |
| 文档 / 台账 | README 版本历史 + 画布小节、`sketches.md` 布局与手势、roadmap（R-62 → 已完成、窗口搬 R-56）、roadmap-archive、changelog（+v0.47.0，迁入 v0.40.0）、台账 `updatedIn`、`package.json` 版本与描述 |

### 10.2 与提案的偏差

1. **固有尺寸用隐藏量测帧量，不在可见 iframe 里量**。可见 iframe 的宽度本身由摆放决定（竖状按固有宽渲染），直接量就是循环。实装挂一个固定 1280 宽的隐藏 iframe（`position: fixed` 到视口外：不进布局、不进滚动区、不接事件），在它里面量。
2. **量两次**：先在 1280 视口量固有外框，再把量测帧摆到「固有宽 × 固有高」量一次真实页高。只量一次的话，iframe 自身 900px 高度会成为 `scrollHeight` 的下限，短页面被撑出空白、整页缩放偏小。
3. **A 态右列的树 / 标注用 `flex: 1 1 0` 平分剩余高度**（提案写的是各 42%）。按 42% 实测四块（树 / 标注 / 组件 / 选中卡）叠加会把选中卡挤出可视区；改成平分剩余 + 各块内部滚动。
4. **抽屉 `z-index` 高于悬浮球，且抽屉拉开时球隐去**（提案未写）。球是「收起态」的入口，浮在抽屉上既挡内容又无意义；收起用 ✕ / Esc。
5. 提案 §5 说删 `.vibe-ui-seat-action-label` —— **保留**：它是会话头部「UI/UX」入口的文案类，不是浮窗按钮专用。

### 10.3 验证

- `pnpm check` 全绿（host / client 探针、文档配对与索引、台账与检索基线；条数以脚本输出为准）。
- 用 `theme.js` 里**真实样式表** + 与 View 同构的 DOM 在 headless Chromium 复刻三态：A（900 宽）、B（478 宽，收起 / 展开）、C（478 宽，与 v0.46.0 一致），截图见 [`mockups/shots/impl-*.png`](mockups/shots/)。
- 实机验收需用户重启该 profile 的 GUI 后按 §8 手动步骤执行（本轮未代跑 GUI）。

### 10.4 遗留

- 实机待验收：固有尺寸在真实 iframe 里的量测精度（尤其 `100vh` / 视口相关断点的页面）、A 态右列 360px 在超宽右栏下的观感、抽屉动画与 `color-mix` 在各主题（含浅色）下的表现。
- 固有尺寸只在页面载入 / 手动「重新载入」时重算；AI 改页后要点重新载入（按 §9 拍板，未跟随「刷新 / 保存」）。
- 每次页面载入多一次隐藏 iframe 解析（页面有 512KB 上限兜底），未做复用 / 缓存。

