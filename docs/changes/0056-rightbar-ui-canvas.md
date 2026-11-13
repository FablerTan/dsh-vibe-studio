---
status: done
created: 2026-11-13
approved: 2026-11-13     # 用户「批准实施（提案 0056 / v0.45.0）」
scope: src/client/capabilities/sketches, src/client/app.js, src/client/kernel, scripts, docs
requires: R-60
issue: UI/UX 工具占着「左栏按钮 + 中栏面板」一对座位，和「边聊边看正在对齐的前端画面」的工作流相反；把工具搬进右栏 tab，让预览与会话同屏
---

# 0056 UI/UX 工具迁入右栏 tab：与 agent 对齐时的伴随画布

> 关联需求：[R-60](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 能力架构：[capability-architecture.md](../capability-architecture.md) · 现行契约：[sketches.md](../sketches.md) ·
> 座位依据：上级 [`docs/dsh-ui-render-tree.md`](../../../docs/dsh-ui-render-tree.md) §2.2 / §2.3

> 用户原话（2026-11-13）：「既然已经修改了显示逻辑，那么中栏和左栏按钮已经没必要了，我的想法是直接在右侧栏新增一个工具，
> 用于显示和渲染正在和agent对齐需求的前端画面。我们现在就用这个工具来对齐一下右侧栏的前端。」
>
> 同日选路：**路径 A（右栏 tab 类型 + 退役座位）**，布局 **L1（单列堆叠）**；项目默认跟随当前会话 `cwd`。
> 设计稿 `.vibe-studio/sketch/rightbar-ui.html` 先用现有 UI/UX 面板对齐动作与布局，对齐后再批准实施。

## 1. 背景与问题

- v0.44.0（`R-59` / [0055](0055-html-ui-canvas.md)）已把界面示意图反转为「HTML 真源 + 只读 iframe + 元素树 + 旁注」。
  数据面向量正确了，**呈现位置没跟着改**：工具仍占「左栏 `sidebar.panellist` 入口 + 中栏 `main` 面板」一对座位
  （`src/client/app.js:443-447`、`src/client/app.js:281-298`）。
- 但真实工作流是**边聊边对齐**：用户在会话里跟 agent 说需求，眼睛要盯着「正在改的那一页」。占着中栏 = 一开面板就看不见会话，
  只能来回切；而元素树 / 旁注的意义就是「看着页面说话」。
- 宿主右栏（`rightbar` 一族）正好是「与会话同屏的伴随列」，且 `sidebar.right.pane.tab` 是 **keyed/session、risk=none**：
  新增 tab 类型是**纯增量注册**，不替换任何宿主 UI（`../../../docs/dsh-ui-render-tree.md` §2.2 表格第 3 行、§2.3 座位表）。
- 左栏按钮与中栏面板因此成为**冗余入口**（用户原话「已经没必要了」）：同一个工作流不需要两个家。

## 2. 目标与非目标

**目标**

1. 新增右栏 tab 类型（`id: dsh-vibe-studio-ui`，`kind: vibe-ui`），body = 页面选择 + 只读 iframe 预览 + 元素树 + 检查器 + 组件库；
2. **退役** UI/UX 那一对座位（左栏入口 + `main` 面板），右栏 tab 成为唯一入口；
3. 项目**默认跟随当前会话的 `cwd`**（`sessions.list` 快照里带 `cwd`），不需要再选项目；未纳管时给空态 + 手选兜底；
4. 布局**按容器宽度自适应**（不按 `fullscreen` 标志判，理由见 §4.2）：
   `< 560px` 单列堆叠；`≥ 560px`（含全屏）**上方预览通栏 + 下方两列**（左「元素树」｜右「检查器 / 标注 / 组件」分段）；
5. 数据面**零改动**：页面清单 / 单页 / 旁注保存三条 host 路由与 `ui-html/v1`、`ui-html-annotations/v1` 契约原样复用。

**非目标**

- 不改 host：不加路由、不改 digest / 上限 / 符号链接拒绝口径；
- 不做交互式预览（允许脚本的 opaque iframe）——已是 roadmap 二期候选，与本提案正交；
- 不做多 tab 并行（`multiple: false`：每个 pane 一个 UI/UX tab，页面用下拉切换）；多 tab 对比留作后续；
- 不改旁注格式、不引入新的组件库词表；
- 不做「agent 自动帮你弹 tab」（host → client 主动开卡）——v1 入口只有用户点。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 复用 `sketches` 既有 model（`ui-html.js` / `ui-api.js`）与 host 校验，不新增第二份规范实现；tab 只是新的渲染宿主 |
| INV-2 双半身单向契约 | 是 | client 只经 `/dsh-vibe-studio/sketches/...` 三条路由取数 / 写旁注；host 不动，边界不变 |
| INV-3 永不 crash boot | 是 | `sidebarRight` / `sidebarRightTabs` / `sessions` 一律 `ctx.inject` + 缺服务只 `warn` 不注册（同 `configForms` 现有写法）；`slots.inject` 等不到座位声明就自然不注册 |
| INV-4 零外部运行时依赖 | 否 | 不新增 `dsh.client.inject` 模块、不 `require` 新宿主包；guide 卡暂不给图标（宿主画占位），见 §4.6 |
| INV-5 副作用只在用户点击后 | 是 | 开 tab / 切页只读；唯一写盘仍是用户点「保存」写 `.annotations.json`（D46 例外，口径不变） |
| INV-6 长任务不阻塞 | 否 | 无长任务；读页面仍是短请求 |
| INV-7 面板与工具共用 operation 层 | 否 | operation 层不动（本提案没有工具面变化） |
| INV-8 文档与代码同变更 | 是 | 见 §5：`sketches.md` / `structure.md` / `capability-architecture.md` / `AGENTS.md` / `README` / `roadmap` / `decisions`（新增 D47）同变更更新 |
| INV-9 先提案后代码 | 是 | 本提案即为其产物 |
| 红线 | 仅 R-I | 换座位归属属于「大改动」，所以先提案；不改框架、不接构建链、不改数据形状 |

## 4. 实现路径（≥ 2 条，已选 A）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐，已选）** | 新增右栏 tab 类型，body 复用 `use-ui-panel`；退役 `SketchesPanel` + 左栏入口 | `client/capabilities/sketches/**`、`app.js`、`pages.js`、探针、台账、4 份文档 | 右栏窄，布局要重排；右栏服务缺失时工具整体不可用（web profile 必带，风险已记 §7） | ✅ 用户已选 |
| B | 只加右栏 tab，**保留**原座位（双入口） | A 的改动 + 不动座位 | 改动小、可回退；但同一页两处同时打开会互撞 `baseHtmlDigest`，旁注保存 409 概率翻倍——与「只有一个家」的意图相反 | 不推荐 |
| C | 不新增 tab 类型：复用宿主 `documentpreview` 的 html tab 只读预览 + 会话头部按钮，编辑仍回中栏 | 只加一个按钮 + 一次 `openResource` | 最小改动；但拿不到元素树 / 旁注 / 组件库，等于回到「看静态图」，无法「对齐需求」 | 不推荐 |

### 4.1 路径 A 的注册与打开（两阶段，照宿主既有类型写）

```
ctx.inject(['sidebarRight','sidebarRightTabs','sessions'], (scope) => {
  // 阶段 1：声明 tab 类型 + guide 卡（空面板引导页里的入口）
  scope.sidebarRightTabs.register({
    id: 'dsh-vibe-studio-ui', kind: 'vibe-ui',
    multiple: false,            // 每个 pane 一个；页面用页内下拉切
    keepMounted: true,          // 切 tab / 切会话不丢未保存提示词
    title: () => 'UI/UX',
    guide: [{ id: 'open', order: 40, title: () => 'UI/UX 页面',
              description: () => '显示并标注正在和 agent 对齐的 HTML 页面' }],
  })
  // 阶段 2：body（key = 类型的 id）
  scope.slots.inject('sidebar.right.pane.tab', () => scope.slots.register(
    { name: 'sidebar.right.pane.tab', key: 'dsh-vibe-studio-ui' }, UiCanvasBody))
  // 可选：tab chip 实时标题（当前页面名），不注册就用开卡时捕获的 title
  scope.slots.inject('sidebar.right.pane.tab.title', () => scope.slots.register(
    { name: 'sidebar.right.pane.tab.title', key: 'dsh-vibe-studio-ui' }, UiCanvasTitle))
})
```

- body 拿 `sessionId` + `useTabInfo()`（tabId / `navigation.params` / `actions` / `visible`）；
- 开卡：guide 卡由宿主代开；会话头部一键入口用 `commandTarget(element)` 取 target 后 `openTabFromTarget('vibe-ui', target)`；
- 关闭 / 刷新走 `tab.actions`（`bindCommands({ refresh })` 与面板既有「刷新清单」同一份动作）。

### 4.2 布局 L1-R（按容器宽度自适应：窄单列 / 宽两列）

判据是 **tab body 自身的宽度**，不是 `tabInfo.sidebar.fullscreen`：

- 宿主 `autoFullscreen = viewportWidth < 768`（`ui-sidebar-right/src/client/shell/SidebarRight.tsx:398`）——
  它看的是**整个窗口**，与右栏停靠时的实际宽度无关；窗口很宽时右栏仍可能只有 360px，窗口 `<768` 时右栏反而是全屏宽。
- 停靠右栏的口径是最小 **300px**（且要留 400px 中栏，`ui-layout/src/client/index.ts:147`），可拖宽、可分栏；
  典型停靠 360~480px，展开 / 全屏 600px 以上。
- 所以取 `560px` 为界：两列时每列 ≥ 270px 才装得下树与检查器。

```
窄（< 560px，单列）                       宽（>= 560px：上预览通栏 + 下两列）
+--------------------------------+       +--------------------------------------------------+
| [页面 ▾] ↑  [保存 2] [同步]    |       | [页面 ▾] ↑  [保存 2] [同步]                     |
+--------------------------------+       +--------------------------------------------------+
|                                |       |             iframe 预览（通栏，≈55% 高）          |
|   iframe 预览（点选 = 选中）    |       |      点选元素 = 选中 · 悬停描边 · 与树联动         |
|                                |       +---------------------+----------------------------+
+--------------------------------+       | 元素树               | 检查器 | 标注 2 | 组件     |
| 元素 | 标注 2 | 组件  ← 分段   |       | ▾ app                | 选中: btn-new (button)     |
+--------------------------------+       |  ▾ header            | [提示词................]   |
| ▾ app                          |       |   • btn-new ← 选中   | [加入旁注] [标记完成]       |
|  ▾ header                      |       |  ▾ toolbar           |                            |
|    • btn-new  ← 选中           |       |  ▾ main              | 组件库（切到「组件」时）     |
| ▾ main                         |       |                      | [卡片][列表][表格][表单]…   |
+--------------------------------+       +---------------------+----------------------------+
| 选中: btn-new (button)         |        左列固定「元素树」；右列用分段在
| [提示词.................] [加入] |        「检查器 / 标注 / 组件」之间切（窄栏时这套分段
+--------------------------------+        管全部内容，宽栏时只管右列）
```

- 实现：View 根节点 `container-type: inline-size`，`@container (min-width: 560px)` 切成
  `grid-template-rows: minmax(0,55%) 1fr` + 下方 `grid-template-columns: 40% 1fr`；
  **纯 CSS，零 JS、零重渲染**（不做 ResizeObserver hook：那是 View 的排版决策，不该进 ViewModel）。
- 窄栏：单列是「预览 → 分段（元素 / 标注 / 组件）→ 内容 → 选中卡」；宽栏：预览通栏，下方左树右检查器。
- 两态共用同一份状态与子组件（`selectedId` / `items` / `draft`），只是网格与分段归属不同；
  选中元素始终三处同源：预览高亮 + 树定位 + 检查器内容。
- 预览高度不写死：`min-height: 0` + `flex`/`grid` 分数，右栏拖动时自然伸缩。

### 4.3 项目绑定与状态复用### 4.3 项目绑定与状态复用

| 关注点 | 做法 |
|---|---|
| 项目 | `sessions.list.getSnapshot().byId[sessionId]?.cwd` → 与 `GET /projects` 清单比对；命中即绑定，未纳管 → 空态（提示「该目录未纳管」+ 手动选项目兜底） |
| 页面 | tab 内下拉（`ui.list.pages`），记忆写到 tab 级 `navigation.params`（`{ pageId }`），重开卡回到上次页面 |
| 状态 | `useUiPanel({ projectPath })` 原样复用（清单 / 单页 / 草稿 / dirty / diff / saving）；新增 `use-ui-canvas` 只负责「会话 → 项目」绑定与 tab 生命周期 |
| 记忆 | 原 `use-sketch-panel.js`（项目记忆 / 自动打开）退役，改为 tab 内页面记忆 |

### 4.4 入口与发现

1. **右栏 guide 卡**（首次打开右栏时可见）——宿主既有引导页，零成本；
2. **会话头部一键入口**：注册 `conversation.session.header.actions`（list 座位，risk=none）一个按钮，点它开 tab；
3. 不注册快捷键（避免与宿主 `browser.new` / `terminal.new` 抢键位）；留作后续。
4. 左栏与中栏**不再出现** UI/UX 相关入口。

### 4.5 降级

- `sidebarRight` / `sidebarRightTabs` 缺失 → 只 `warn`，不注册任何东西（工具不出现，面板也不出现）：
  这是「整套搬走」的直接后果，风险与回退见 §7；
- `sessions` 缺失 → 退化为「项目下拉」手选（不阻塞）；
- iframe 同源访问失败 → 与 v0.44.0 同一现象（元素树空 + 提示），不是新风险。

### 4.6 图标（明确不做）

guide 卡与头部按钮都**不引宿主图标包**：guide 不传 `icon`（宿主画占位方块），头部按钮用纯文字/内联 SVG path。
若要和宿主视觉完全一致，需要把 `@deepseek-ai/dsh-client-ui-primitives` 加进 `dsh.client.inject`——v1 不做，记为遗留项。

## 5. 改动清单（实施时核对）

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/view/ui-canvas.js`（新） | 右栏 tab body：项目绑定 → 页面选择 → 预览 / 树 / 检查器 / 组件库（复用既有子组件） |
| `src/client/capabilities/sketches/viewmodel/use-ui-canvas.js`（新） | 会话 `cwd` → 项目；tab 生命周期；页面记忆 |
| `src/client/capabilities/sketches/pages.js` | 从「注册 sketches 页」改为「注册右栏 tab 类型 + body + 头部按钮」（或拆 `seats.js`） |
| `src/client/capabilities/sketches/view/ui-panel.js` | 拆出窄栏布局；`UiPageList` 的对象从「面板清单页」改为 tab 内下拉 / 空态 |
| `src/client/capabilities/sketches/view/theme.js` | 两种宽度的网格 + `@container` 查询（`vibe-ui-canvas-*`），沿用 DSH 令牌 |
| `src/client/capabilities/sketches/viewmodel/use-sketch-panel.js` | 退役（项目记忆 / 自动打开不再需要） |
| `src/client/app.js` | 删 `SketchesPanel` 与第三对座位注册，`registerPanel` 收窄为两对 |
| `src/client/app-probe.js` | 导出面换成 tab 注册函数 + body |
| `scripts/build-client.mjs` | `SOURCES` 增删（`ui-canvas` / `use-ui-canvas` 入，`use-sketch-panel` 出） |
| `scripts/probe-client.mjs` | 新增：tab 类型注册参数、body 渲染、`cwd → 项目` 绑定、缺服务降级、头部按钮开卡；删原座位断言 |
| `scripts/probe-host.mjs` | 不动（host 零改动）；若有断言引用「三对座位」的 client 侧说法需同步 |
| `docs/modules/index.json` | `sketches` 条目 `owns` / `updatedIn` 随文件增删更新 |
| `docs/sketches.md` | 交互从「面板」改成「右栏 tab」+ 项目绑定口径 |
| `docs/structure.md` / `AGENTS.md` / `README.md` | 座位描述「三块面板」→「两块 + 右栏 tab」；目录图改 |
| `docs/capability-architecture.md` | 座位契约：模式级工具也可以右栏 tab 承载（伴随视图） |
| `docs/decisions.md` | 新增 D47（见 §9） |
| `docs/roadmap.md` / `docs/roadmap-archive.md` | `R-60` 状态推进与归档 |
| `package.json` | 版本 `0.45.0`（行为变化） |

## 6. 行为变化

- **左栏少一个按钮**（「UI/UX」），**中栏不再有该面板**；工具出现在右栏 tab 里，与会话同屏；
- 项目不再手选（默认跟随当前会话目录），页面用页内下拉切换；
- 「保存」仍然只写 `sketch/<kebab>.annotations.json`，页面 HTML 仍永不写（D46 不变）；
- host 行为**无变化**（路由、错误码、上限、digest 全部原样）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚 |
|---|---|---|
| profile 用 patch 关掉了 `ui-sidebar-right` | 工具彻底不可见（左栏座位已退役） | `git revert` 该次提交并重建 `lib/client.js`；不保留运行时开关（状态更简单） |
| 右栏窄，元素树 + 检查器挤 | 操作效率下降 | 布局是纯样式，改 CSS / 阈值即可；`>=560px` 自动两列，拖宽右栏即生效 |
| 右栏 tab 的 iframe 同源访问行为与中栏不同 | 元素树空、无法选中 | 属 v0.44.0 既有机制（未换实现）；实机验收第 2 步专测 |
| 退役座位影响现有用户习惯 | 找不到入口 | guide 卡 + 会话头部按钮双入口；README / 交付说明写清「右栏」 |
| 台架 / 探针覆盖不到右栏 | 回归无感 | 本提案把「注册参数 / 降级 / 绑定」写成 client 探针断言（假 slots + 假服务） |

## 8. 验证

**自动化**：`pnpm check` 全绿（拼装产物一致 / 两个探针 / 文档闸门 / 台账 / 检索基线）。

**实机（需用户重启该 profile 的 GUI）**：

1. 打开会话 → 右栏展开 → guide 里出现「UI/UX 页面」卡 → 点开；
2. 默认项目 = 当前会话目录（`vibe-studio-workbench`），页面下拉能列出 `.vibe-studio/sketch/*.html`；
3. 预览里点元素 → 树高亮 → 检查器可写提示词 → 「保存」只改旁注（`git status` 只出现 `.annotations.json`）；
4. 组件库拖入 → 生成占位条目 → 保存后条目落盘；
5. 页面被外部改过 → 「同步」给差异 + 保存 409；
6. 把右栏拖宽 / 拖窄：跨过 560px 时布局在「单列 ↔ 上预览 + 下两列」之间切换，无闪烁、无重载；
7. 左栏确认**没有**「UI/UX」按钮，中栏确认没有该面板；
8. 切 tab / 切会话回来，未保存草稿仍在（`keepMounted`）。

**验收标准**：以上 8 步全部符合预期，且 `pnpm check` 退出码 0；`.vibe-studio/sketch/*.html` 的 git 状态始终未变。

## 9. 需要你拍板（已全部落定，2026-11-13）

- [x] 实现路径：**A**
- [x] 布局：**L1-R 按容器宽度自适应**（`<560px` 单列 / `>=560px` 上预览通栏 + 下两列，界 560px）
- [x] 项目绑定：**跟随当前会话 `cwd`** + 顶栏手选
- [x] 会话头部一键入口：**要**（文字 + 小图标按钮）
- [x] 版本号 `0.45.0`
- [x] 决策 **D47**（伴随视图进右栏，不占左栏座位）

## 10. 实施记录

### 10.1 实际改动

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/seats.js`（新，替代 `pages.js`） | `registerUiCanvas(ctx, { fetchProjects })`：`ctx.inject(['slots','sidebarRight','sidebarRightTabs','sessions'])` → `sidebarRightTabs.register({ id: 'dsh-vibe-studio-ui', kind: 'vibe-ui', multiple: false, keepMounted: true, title, guide })` + `sidebar.right.pane.tab` body + `conversation.session.header.actions` 入口；三个宿主服务齐才注册（不半注册） |
| `src/client/capabilities/sketches/view/ui-canvas.js`（新，替代 `ui-panel.js`） | 画布页壳：顶栏（项目 / 页面 / 刷新 / 检查更新 / 重新载入 / 保存）+ 横幅 + 清单态三空态 + 页态（上预览、下分段 / 树 / 侧栏）+ 无 DOM 预览降级 |
| `src/client/capabilities/sketches/viewmodel/use-ui-canvas.js`（新，替代 `use-sketch-panel.js`） | `uiSessionCwdOf`（读 `sessions.list` 快照的 `cwd`）、`uiProjectKnownOf`（清单为空时不当「未纳管」）、`useUiCanvasProject`、`useUiCanvasPageMemory` |
| `src/client/capabilities/sketches/view/ui-inspector.js` | `UiInspector` 拆成 `UiSelectionEditor` + `UiAnnotationList`（画布按宽度摆放）；`UiPalette` 不变 |
| `src/client/capabilities/sketches/constants.js` | 新增 `UI_CANVAS_TAB_ID/KIND/SLOT`、`UI_SESSION_ACTION_SLOT/ID` 与 `UI_TEXT.guide/segments/emptyUnmanaged`；能力描述符常量退役（`SKETCHES_CAPABILITY_ID` 保留给路由前缀） |
| `src/client/capabilities/sketches/view/theme.js` | 画布网格 + 分段 / 树舱 / 侧栏样式 + **`@container (min-width:560px)`** 两列切换；删掉面板头与三栏旧样式 |
| `src/client/app.js` | 删 `SketchesPanel` 与第三对座位；`apply()` 调 `registerUiCanvas(ctx, { fetchProjects })`（跨能力读面经组合根接线，同 D30 `readTasks` 口径） |
| `src/client/kernel/constants.js` · `kernel/ui.js` | 删 `SKETCHES_PANEL_KEY/ORDER/sketchesPanelLabel`；`SketchesPanelIcon` 改作会话头部按钮图标 |
| `src/client/app-probe.js` · `scripts/build-client.mjs` | 探针导出面与拼装清单随文件增删同步 |
| `scripts/probe-client.mjs` | §2 改为「两块面板 + 右栏 tab 三处身份 + body 接线 + 头部开卡 + 两种降级」；§22.5 / §23 去掉 sketches 页与能力；§27 按新视图重写（选中元素编辑器 / 标注列表 / 清单三空态 / 画布装配：cwd → 项目、点卡片进页、记住上次页面、段切换、无 cwd 与未纳管） |

### 10.2 验证

- `pnpm check` 全绿：host 探针、client 探针、产物 `lib/client.js` 与源码一致、文档闸门、台账全覆盖、台账检索基线（**条数以脚本输出为准**）。
- 两份设计稿（`.vibe-studio/sketch/rightbar-ui.html` 窄态 / `rightbar-ui--wide.html` 宽态）按 `ui-html/v1` 校验：`uiPageProblemList` 为空、`data-vs-id` 全页唯一。
- **实机 8 步待用户执行**（需重启该 profile 的 GUI）：见 §8。

### 10.3 与提案的偏差

1. 存储目录保持 `.vibe-studio/sketch/`（未改成 `.vibe-studio/ui/`）——与旧 `ui-sketch/v3` JSON 靠扩展名共存，也不扩大 INV-5 的路径口径。
2. 顶栏手选项目**不做持久化**：只在当前 tab 挂载期内有效，重挂回到会话 `cwd`（避免第二份「当前项目」事实）。
3. 未注册 `sidebar.right.pane.tab.title`：chip 用开卡时捕获的「UI/UX」，活标题（当前页面名）留作后续。
4. guide 卡不给图标（宿主画占位方块）；要与宿主视觉完全一致需把 `@deepseek-ai/dsh-client-ui-primitives` 加进 `dsh.client.inject`，v1 未做。
5. 宽栏下「元素」分段隐藏（左列常驻树）；`data-segment='tree'` 时宽栏右列默认显示「标注」。

### 10.5 交付后修正（v0.45.1）

用户实机反馈：右栏画布「中间有一段空白，渲染栏没有拉伸下来」。根因两处，都在 client：

1. `view/ui-canvas.js` 同一文件里留了**两份** `UiCanvas*` 定义（旧的「三栏面板」版 + 新的「画布」版）。
   classic script 拼进同一个 factory 作用域，**后一份静默覆盖前一份**——运行时生效的是旧版，而 `node --check`
   与两个探针都看不见（产物语法合法、结构断言也过）。
2. 旧版用 `vibe-ui-stage-panes` / `vibe-ui-stage-side` 两个**样式表里不存在**的类名，且 `.vibe-ui-stage-preview`
   不是 flex 容器 → 里面的 `.vibe-ui-preview` 高度塌回内容、iframe 退回 300×150 默认尺寸，预览舱里剩一大片空白。

修法（同一份 DOM，宽窄只靠容器查询改网格，不再有第二份定义）：

- `stage` → 预览舱（`display:flex`）+ 下方 `segments` / `pane[tree]` / `pane[annotations]` / `pane[palette]` / `selection-card`；
  宽栏用 `grid-template-areas` 把树固定到左列、右列分「分段 / 内容 / 选中卡」三段；
- `.vibe-ui-preview` 也改 flex 容器，iframe 靠 cross-axis stretch 撑满（不再写 `height:100%`）；
- 顺带补 `.vibe-ui-seat-action-label` 样式、删掉没有使用者的 `.vibe-ui-inspector`。

闸门补两类断言，正是这次漏掉的两类：

- `scripts/build-client.mjs`：**顶层声明判重**（所有源码拼进同一作用域，重名 = 静默覆盖 → 直接红）；
- `scripts/probe-client.mjs` §27.11：**布局自洽**——预览舱 / 预览框是 flex、iframe 靠 stretch 撑满、分段舱恰好三个、
  视图里出现的每个 `vibe-ui-*` 类名在本能力样式块里都有规则（类名漂移 = 静默丢样式）。

v0.45.1 未改 host、未改数据面、未改座位注册；实机验收同 §8（重启该 profile 的 GUI 后按 8 步走）。

### 10.4 遗留

- 实机验收：右栏 iframe 同源读 DOM、`commandTarget` 在会话头部按钮上的返回值、560px 断点在真实右栏宽度下的观感、跨文档拖放。
- agent 侧不主动开卡（host → client 主动开 tab 未做）。
