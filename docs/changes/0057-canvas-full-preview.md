---
status: done              # draft | approved | done | rejected
created: 2026-11-13
approved: 2026-11-13      # 用户经 ask_user_question 选定 P1+P2（默认档位）
scope: src/client/capabilities/sketches/{view,viewmodel}, src/client/capabilities/sketches/seats.js, src/client/app-probe.js, scripts/probe-client.mjs, docs
requires: R-61
issue: 右栏画布只能按栏宽看到页面一角：需要「一眼看全整版」（缩放 / 整页）与「快速放大」（一键浮窗）
---

# 0057 画布预览的整页缩放与一键浮窗

> 关联需求：[R-61](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 上一轮：[0056](0056-rightbar-ui-canvas.md)（画布进右栏 tab）· 数据面：[0055](0055-html-ui-canvas.md)（HTML 真源 + 旁注）

## 1. 背景与问题

v0.45.0 把 UI/UX 画布搬进宿主右栏 tab 后，「预览撑满预览舱」已修（v0.45.1），但实机反馈
**「不是很顺手，想直接看到完整的渲染态」**：

- 停靠右栏典型宽度 360~500px，而页面（`.vibe-studio/sketch/<page>.html`）是按 1280+ 桌面版心写的：
  在栏宽下看到的是**被压窄 / 触发窄断点**的布局，且纵向只有约 55%（~400px）——判断整版构图、留白、
  对齐时要不停滚动，也看不出「这一版整体长什么样」。
- 现状能做的三招都有代价：把 tab 拖出右栏变浮窗（宿主 dockkit 原生，`ui-dockkit/src/components/DockSurface.tsx:251`）
  要手动拖、每次重来；右栏全屏（`pane.fullscreen.toggle`，`ui-sidebar-right/src/client/shell/SidebarRight.tsx:273`）
  只是变宽、高度不变；用浏览器直接打开 HTML 文件能看到完整渲染，但离开了标注上下文。
- 画布自身缺一个「**换个比例看**」的维度：预览宽度与页面设计宽度被绑死了。

影响范围：只在 client 的 `sketches/view`（预览渲染与顶栏控件）与 `seats.js`（浮窗接线）；数据面、
host 路由、旁注格式零改动。

## 2. 目标与非目标

- **目标**
  1. **P1 整页缩放**：预览可选宽度档「自适应 / 1280 / 1440」——按档位宽度渲染页面（让页面走桌面断点）
     再等比缩放到画布宽度；另有**「整页」开关**：把页面完整高度也缩到预览舱内（一眼看全，不滚）。
  2. **P2 一键浮窗 / 回右栏**：画布顶栏加一个按钮，点了把当前 tab 浮成大窗（约 84% 视口、居中），
     浮窗里再点「回右栏」归位；省掉每次手拖标签。
- **非目标**
  - 不改 host：不加路由、不改 digest / 上限 / 符号链接口径；
  - 不做「新标签页直出原始 HTML」（需要 host 新增只读 `text/html` 路由，安全性待验证，留作后续候选）；
  - 不做设备模拟 / 交互式脚本执行（后者是二期「允许脚本的 opaque iframe」）；
  - 缩放档与整页开关**不落盘**（不进旁注、不进项目文件），只存 GUI 会话内存；
  - 不改预览里的选中 / 高亮 / 占位语义——缩放只影响渲染比例，不影响标注数据。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 不新增校验 / 推导；缩放只是渲染比例 |
| INV-2 双半身单向契约 | 否 | 只用既有 `ctx.sidebarRight` 服务与既有读路由；host 零改动 |
| INV-3 永不 crash boot | 否 | 浮窗 / 缩放全部 try/catch + 能力探测；缺 `sidebarRight` 时按钮不出现，画布照常 |
| INV-4 零外部运行时依赖 | 否 | 只用 `ResizeObserver` / `getBoundingClientRect`（浏览器内置），零依赖 |
| INV-5 副作用只在用户点击后 | 否 | 浮窗 / 回右栏是纯界面布局动作（宿主 dockkit 记录，不写项目文件）；缩放只改内存 |
| INV-6 长任务不阻塞 | 否 | 无异步任务 |
| INV-7 面板与工具共用 operation 层 | 否 | 不碰 operation 层 |
| INV-8 文档与代码同变更 | 是 | 同变更更新 `docs/sketches.md` / README 版本历史 / 本提案 §10 / roadmap |
| INV-9 先提案后代码 | 是 | 本提案即为其产物（用户已选路） |
| 红线 R-A ~ R-J | 无 | 不碰写盘、不碰 host、不新增依赖、不抢键位 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐，已选）** | **P1**：`ui-preview.js` 里把 iframe 放进 `transform: scale()` 的舞台，宽度按档位设成 1280/1440，`ResizeObserver` 量预览舱，`contentDocument.documentElement.scrollHeight` 量页面高度（整页档用）；**P2**：`seats.js` 把 `ctx.sidebarRight.float(tabId, rect)` / `dock(paneId)` 注给画布，顶栏按 `useTabInfo().panel.isFloating` 切「浮窗 / 回右栏」 | client 3~4 个文件 + 探针 | 缩放后文字变小、点选精度下降（提示词仍在下方面板写）；浮窗位置只给默认值，用户可再拖 | **采用**：零 host 改动、零新路由、与 D47「伴随视图」定位一致 |
| B | 新标签页直出：host 加一条只读路由返回 `text/html`（`CSP: sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:`），顶栏「在新标签页打开」 | host kernel + 能力描述符 + client 按钮 | 第一次让 host 返回 HTML，需先验证 `webServer.register` 的 handler 能否自定义 content-type 与 CSP 头（`src/host/kernel/routes.js:66`）；顶栏离开画布上下文、失去标注交互 | 不采用（留作后续候选）：收益是 devtools / 设备模拟，但代价是 host 读面 + 安全评估 |
| C | 零代码：只把这三种现成做法写进 `docs/sketches.md`（拖标签出栏浮窗 / 右栏全屏 / 浏览器直接开文件） | 仅文档 | 零风险 | 不够：每次手拖、仍要滚动，不能「一眼看全」 |

> 用户在 2026-11-13 选择 **A（P1+P2）**，档位按默认：自适应 / 1280 / 1440 + 「整页」开关。
> 因此本条已记录选路结果，不再等待二次确认。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/view/ui-preview.js` | 预览舞台：宽度档位（自适应 / 1280 / 1440）+ 整页缩放；`ResizeObserver` 量预览舱、`contentDocument` 量页面高度；缩放 ≤1 时 `transform: scale()`（=1 时不加 transform，避免文字栅格化差异） |
| `src/client/capabilities/sketches/view/ui-canvas.js` | 预览舱内的比例控件（`data-vibe-ui-zoom` / `data-vibe-ui-fit-page`）；顶栏「浮窗 / 回右栏」按钮（`data-vibe-ui-float` / `data-vibe-ui-dock`） |
| `src/client/capabilities/sketches/view/theme.js` | 预览舞台 / 比例控件 / 浮窗按钮样式（`vibe-ui-zoom*`、`vibe-ui-preview-toolbar`） |
| `src/client/capabilities/sketches/viewmodel/use-ui-canvas.js` | `uiCanvasMemory.zoom`（模块级内存，跨 tab 记住上次档位）+ `uiZoomOf` 归一化 |
| `src/client/capabilities/sketches/seats.js` | 把 `ctx.sidebarRight` 的 `float(tabId, rect)` / `dock(paneId)` 以回调形式注入画布（视图不认识 ctx）；缺服务时不传、按钮不出现 |
| `src/client/capabilities/sketches/constants.js` | `UI_TEXT.zoom` / `UI_TEXT.float` / `UI_TEXT.dock` 文案与 `data-*` 常量 |
| `src/client/app-probe.js` · `scripts/probe-client.mjs` | 探针导出面 + 断言：档位归一化、舞台尺寸换算（纯函数）、浮窗 / 回右栏接线与降级 |
| 文档 | 本提案 §10、`docs/sketches.md`（比例与浮窗用法）、README 版本历史 / changelog / roadmap / 台账 |

## 6. 行为变化

- 画布页态：预览舱右上角多一个比例控件——「自适应 / 1280 / 1440」+「整页」开关；选中默认「自适应」，
  与 v0.45.1 的行为完全一致（不加 transform）。
- 顶栏多一个按钮：未浮动时「浮窗」（把 tab 浮成 ~84% 视口的浮窗），已浮动时「回右栏」。
- 缩放与浮窗**不写任何文件**（不碰 `.annotations.json`、不碰页面 HTML、不碰 `mcp.json`）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 缩放档下点选精度下降（元素小） | 选中仍可用，提示词在面板写；用户可切回「自适应」 | 切回自适应 / 「整页」关掉 |
| `ResizeObserver` / `contentDocument` 在某些宿主沙箱不可用 | 整页高度量不到 → 退回「自适应」行为（不崩） | 已做能力探测 + 兜底 |
| 浮窗默认 rect 在极小窗口下越界 | 宿主 dockkit 会夹取（`legalFloatRect`） | 手动拖回；或点「回右栏」 |
| 宿主 API 漂移（`float` / `dock` 改名） | 按钮点了没反应 | try/catch + 能力探测；不影响标注 |

## 8. 验证

- **自动化**：`pnpm check` 全绿——client 探针覆盖 ①档位归一化（非法值 → 自适应）②舞台尺寸换算
  ③浮窗 / 回右栏按钮的出现条件与回调参数 ④缺 `sidebarRight` 时不渲染按钮且有 `useTabInfo` 但无 dock 回调时的降级；
  台账 / 文档闸门照旧。
- **手动**（重启该 profile 的 GUI）：
  1. 打开右栏 UI/UX → 预览右上角切「1280」→ 页面按桌面版心渲染后整体缩小，点元素仍能选中；
  2. 开「整页」→ 整页高度缩进预览舱（无需滚动）；关掉回到滚动模式；
  3. 点顶栏「浮窗」→ tab 浮成 ~84% 视口的窗口，容器查询自动切「上预览 + 下两列」；点「回右栏」归位；
  4. 保存仍只写 `.annotations.json`（页面 HTML 与其它文件不变）。
- **验收标准**：1280 档下页面按 1280 版心渲染（断点行为正确）且预览舱内一屏可见整版（整页开时）；
  浮窗切换后标注、选中、保存功能不变；`pnpm check` 全绿；工作树只含本次改动。

## 9. 需要你拍板

- [x] 选哪条实现路径 → **A（P1+P2）**（2026-11-13）
- [x] 档位与默认值 → **自适应 / 1280 / 1440 + 「整页」开关**；默认自适应、整页关（= 现状行为）

## 10. 实施记录

### 10.1 实际改动

| 文件 | 改动 |
|---|---|
| `view/ui-preview.js` | 预览舞台：`ResizeObserver` 量预览舱、`contentDocument` 量整页高度（容差 8px 压 `100vh` 抖动）；按 `uiPreviewLayoutOf` 设舞台尺寸 + `transform: scale()`（比例 1 时不加）；新增比例控件 `UiZoomToolbar` |
| `viewmodel/use-ui-canvas.js` | `uiCanvasMemory.zoom` + `uiZoomOf`（只认 `UI_ZOOM_WIDTH_LIST` 里的档位）+ `useUiCanvasZoom` + **纯函数** `uiPreviewLayoutOf`（舞台换算，探针直测） |
| `view/ui-canvas.js` | 接 `useUiCanvasZoom`；`uiTabInfoOf` 包一层宿主 `useTabInfo`（hook 调用次数不随渲染变化）；顶栏按浮窗态渲染「浮窗 / 回右栏」 |
| `view/theme.js` | `vibe-ui-zoom-center` / `-stage` / `-toolbar` / `-btn` 样式；iframe 改为填满舞台（尺寸由换算决定，不再靠 stretch） |
| `seats.js` | `uiFloatRectOf`（≈84% / 82% 视口居中）+ 把宿主 `float(tabId, rect)` / `dock(paneId)` 包成回调注入画布；宿主缺方法时两个回调都是 `undefined`（按钮不出现） |
| `constants.js` | `UI_ZOOM_WIDTH_LIST`（档位单一来源）+ `UI_TEXT.zoom` / `float` / `dock` 文案 |
| `app-probe.js` · `scripts/probe-client.mjs` | 导出面；§2 补浮窗接线与矩形断言（无视口尺寸时传 `undefined` 交宿主默认），§27.11 改按新尺寸链断言，§27.12 补档位归一化 / 舞台换算 / 控件回调 / 顶栏按钮出现条件 |

### 10.2 验证

- `pnpm check` 全绿（host 探针 / client 探针 / 产物一致 / 文档闸门 / 台账全覆盖 / 检索基线；**条数以脚本输出为准**）。
- **headless Chromium 复刻同一份样式与 DOM**（478×900 窗口、模拟 1280 档）：预览舱 484×369，缩放舞台 `getBoundingClientRect` 460×506
  （`1280 × 0.359`），页面内的 `@media (min-width: 1000px)` 规则生效——**窄栏里看到的是 1280 版心**；比例控件浮在右上角不挡点选。
- 实机待用户复核（需重启该 profile 的 GUI）：切 1280 / 1440、「整页」开关、浮窗与回右栏、保存仍只写 `.annotations.json`。

### 10.3 与提案的偏差

1. 比例控件放在**预览右上角浮层**而不是顶栏：顶栏在窄栏已两行（项目 / 页面 / 刷新 / 检查更新 / 重新载入 / 浮窗 / 保存），
   再塞三档 + 整页会挤成第三行；浮层更接近设计工具的用法，且不挡页面点选（只有控件自己收点击）。
2. 整页高度测量加了 8px 容差并在选中 / 占位变化后补测：避免 `100vh` 页面在「整页 ↔ 高度回写」之间来回。
3. 浮窗矩形由 seats 算（84% / 82% 视口居中）；拿不到 `window` 尺寸时传 `undefined`，交给宿主默认矩形。

### 10.4 遗留

- 「新标签页直出原始 HTML」（提案 B 路径）未做：需要在 host 加只读 `text/html` 路由并先验证 `webServer.register` 的
  handler 能否自定义 content-type / CSP 头，留作后续候选。
- 缩放档只记在 GUI 内存（跨 tab 保留）；没写进项目文件——若以后要多窗口共享档位，再考虑落 `mcp.json` 之外的新位置（需提案）。
- 实机观感（缩小后文字可读性、浮窗默认尺寸在一屏 / 多屏下是否合适）待用户确认后再调默认值。
