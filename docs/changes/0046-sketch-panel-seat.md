---
status: done            # draft | approved | done | rejected
created: 2026-11-11
approved: 2026-11-11     # 用户选路径 B + 三项默认值（入口「UI/UX」并移除工作台旧按钮 / 未保存二次确认 + 跨面板恢复 / 同步更新设计草图）
scope: src/client/kernel, src/client/app.js, src/client/capabilities/{projects,sketches}/**, scripts/probe-client.mjs, .vibe-studio/sketch/sketch-1.json, docs
requires: R-51
issue: 界面示意图编辑器藏在「工作台 → 项目工作台 → 界面示意图」两级入口后面，切草稿还要先退回清单页；用户要求把它搬成 DSH 左栏独立入口（「UI/UX」），并让顶栏选中器直接换项目 / 换草图。
---

# 0046 示意图独立左栏入口（UI/UX）+ 面板级文件选中器

> 关联需求：[R-51](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 契约文档：[sketches.md](../sketches.md) · 设计草图：[`.vibe-studio/sketch/sketch-1.json`](../../.vibe-studio/sketch/sketch-1.json)（`dsh-sidebar` 入口屏 + `main-window` 顶栏 + `sketch-menu` 下拉）
> 前序提案：[0021](0021-task-panel-sidebar.md)（任务独立左栏入口，本次的座位先例）、[0037](0037-ui-sketch-editor.md)（示意图能力）、[0044](0044-sketch-topbar-consolidation.md)（顶栏切换器）

## 1. 背景与问题

**现象。** 界面示意图编辑器（用户口中的「UI/UX 工作台」）目前是「工作台」面板里的二级页：
先进左栏「工作台」→ 主页看板点某个项目 → 项目工作台 → 再点「界面示意图 · N 份」才进清单，再点一行才进编辑器。
同一项目里换一份草图，还要从顶栏切换器或「回清单」再走一遍。用户 2026-11-11 在 GUI 里打开这份设计草图并批注：

> 主窗口 · 当前项目 · 当前示意图：点开下拉能直接换其他草图，不必退回清单页再进一次

同时要求：**把入口改成 DSH 左栏的独立入口**（与「工作台」「任务」并列），并把设计草图一起更新。

**现状证据。**

- 能力归属是**功能级**：`sketches/pages.js` 的 `panel: PANEL_KEY`（[pages.js:20-27](../../src/client/capabilities/sketches/pages.js#L20-L27)），D38 / D40 明文「工作台二级页、不占左栏座位」（[mainline.md:176-177](../mainline.md#L176-L177)）。
- 项目上下文靠工作台递进来：`useSketchEditor({ projectPath: detailPath })`（[app.js:107-109](../../src/client/app.js#L107-L109)），入口按钮在项目工作台（[workspace-panel.js:620-627](../../src/client/capabilities/projects/view/workspace-panel.js#L620-L627)）。
- 顶栏切换器**已经存在**（v0.35.0 / R-49）：下拉列「本项目」草图 + 新建 + 回清单（[sketch-panel.js:210-251](../../src/client/capabilities/sketches/view/sketch-panel.js#L210-L251)），标签 `项目名 · 草图标题`（[sketch-panel.js:288-326](../../src/client/capabilities/sketches/view/sketch-panel.js#L288-L326)）。**它没有解决的两件事**：① 清单只在进页面时读一次，AI 刚写的草图要回清单刷新才看得见；② 面板一旦独立，就没有「当前项目」可用，选中器必须自己承担选项目。
- 布局事实：`main` 只渲染当前激活 key，切面板组件会重挂（[提案 0021](0021-task-panel-sidebar.md) §4.1）。**独立成面板后，切去「任务」再回来，未保存的编辑会话会丢**——这是本次必须一并处理的交互。

**影响范围。** 只动 client 装配面与 `sketches` 能力的 View / ViewModel；host 路由、`ui-sketch/v3` 契约、`.vibe-studio/sketch/**` 读写口径零改动。

## 2. 目标与非目标

**目标**

1. 新增第三对座位：左栏 `sidebar.panellist` 入口 **「UI/UX」**（order 32）+ 同名 `main` 面板 key；`sketches` 能力 `panel` 改为该 key，升为**模式级**（D38：有自己的数据与工作流）。
2. 面板自带项目上下文：记住上次用的项目（GUI 会话内内存；首次缺省取「最近项目 / 列表第一个」），下拉里能直接换项目。
3. 顶栏选中器成为**唯一的文件入口**：打开下拉即重读该项目的草图清单（AI 刚写的文件立刻可见），下拉 = 项目区 + 本项目草图区 + 新建 / 全部示意图。
4. 未保存保护：切换草图 / 项目 / （面板卸载）前，若存在未保存修改，先就地二次确认；确认放弃后不再本次恢复。
5. 跨面板恢复：切去「任务 / 工作台」再回来，**未保存草稿原样恢复**（撤销栈重置并提示），不必重找文件。
6. 移除「项目工作台 → 界面示意图 · N 份」旧入口（面板之间没有跳转服务，留着是死入口），工作台回到只读项目内容。
7. 设计草图 `sketch-1.json` 同步：新增 `dsh-sidebar` 入口屏（工作台 / 任务 / UI/UX），`sketch-menu` 下拉补「项目」区。

**非目标**

- 不做跨项目「草图总库」页（仍是「一次一个项目 + 选中器换项目」）。
- 不做浏览器持久化（localStorage / IndexedDB）：项目与上次草图只记在 GUI 会话内存里，刷新页面回到默认项目；候选另记。
- 不做草图删除 / 重命名 / 移动；不改 `ui-sketch/v3` 契约；不新增 host 路由。
- 不做 `⋯` 菜单的键盘导航；不改画布 / 检查器 / 三页签 / 预览行为。
- 不做面板间互相跳转（不依赖宿主未公开的面板切换服务）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 不新增任何校验 / 推导；契约仍只在 `sketch-contract.js` 一份，选中器只调既有 `openSketch` / `reloadList` |
| INV-2 双半身单向契约 | 否 | client 只经既有 canonical 路由（`/projects`、`/sketches` 读面、`/sketches/operations/save` 写面）；host 零改动 |
| INV-3 永不 crash boot | 是 | 第三对座位单独 try/catch，失败只 warn、不影响前两个面板；缺 `sketches` 会话 / 缺项目清单时给空态，不白屏；内存缓存读写全部容错 |
| INV-4 零外部运行时依赖 | 否 | 无新依赖；新图标是内联 SVG（`currentColor`）；`lib/client.js` 仍自包含 |
| INV-5 副作用只在用户点击后 | 是 | 换项目 / 换草图只走读面；草稿只进内存、不落盘；仍只有点「保存」写 `.vibe-studio/sketch/**` |
| INV-6 长任务不阻塞 | 否 | 无 job；清单与单文件都是短请求 |
| INV-7 面板与工具共用 operation 层 | 否 | 不涉及 host operation / 工具 |
| INV-8 文档与代码同变更 | 是 | 实施时同步 README（版本历史 / 用法）、AGENTS、mainline D40、structure、capability-architecture、product-vision、roadmap、changes 索引、探针 |
| INV-9 先提案后代码 | 是 | 本提案即其产物；已选路（B），待用户说「开始实现」 |
| D38 模式级 vs 功能级 | 是 | 由功能级升模式级：示意图有自己的数据（项目内 `.vibe-studio/sketch/*.json`）与工作流（清单 / 编辑 / 预览 / 保存），符合「模式级可各占一个左栏入口」；只是改 `panel` 字段 + 新增一对座位，组件不重写 |
| D40 界面示意图数据口径 | 是（仅归属） | 数据位置 / 格式 / 写盘例外全部不变，只把「功能级、不占座位」改成「模式级、独立左栏入口」；实施时改 D40 并记日期与理由 |
| D22 设计令牌 / INV-4 样式 | 是 | 新样式消费 `--dsw-*` / `--dsh-*` 并带 fallback，类名 `vibe-sk-*`，不写死颜色 |
| 红线 R-A ~ R-K | 无 | 不复制脚手架规则（R-A）、不在 client 读写文件（R-B）、不引依赖（R-C）、不后台写盘（R-D）、不堆入口（R-E，装配仍在 `app.js`）、不做大重构（R-I） |

## 4. 实现路径调研

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A | 新座位 + **与工作台共享**「当前项目」（工作台打开项目即写入共享值，草图面板默认跟随它，面板内也能换） | client 装配面 + kernel 一个会话级共享值 + 选中器 | 中；两处对「当前项目」的理解要长期保持一致，工作台每次点项目都会改草图面板的落点 | 未采用（用户担心联动带来的隐式跳变：在项目工作台点开 A 项目，会顺带把 UI/UX 面板切到 A） |
| **B（采用）** | 新座位 + **项目独立记忆**：`sketches` 面板自己在装配层记 `{ projectPath, lastSketch }`（模块级内存，切面板不丢；首次缺省 = `recent` 项目 / 列表第一个）；顶栏选中器两级：项目区 + 本项目草图区；打开下拉重读清单；未保存二次确认 + 卸载前缓存草稿 | client 装配面 + `sketches` View / ViewModel + 探针 + 设计草图 + 文档 | 中；面板与工作台各记一份「上次看的项目」（用户已确认接受）；`use-sketch-editor` 需要一组会话缓存 / 恢复逻辑 | **采用**（2026-11-11 用户选定） |
| C | 只加强现有切换器，不新增座位（仍是工作台二级页） | 仅 `sketches` View | 小；不满足诉求 1 | 不采用（仅作对照） |

> 选路记录：2026-11-11 计划模式，用户选 **B**；同一轮拍板：入口叫「UI/UX」并移除工作台旧按钮、未保存二次确认 + 跨面板恢复、同步更新设计草图。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/kernel/constants.js` | 增 `SKETCHES_PANEL_KEY = 'vibe-studio-ux'`、`SKETCHES_PANEL_ORDER = 32`、`sketchesPanelLabel()` → `'UI/UX'` |
| `src/client/kernel/ui.js` | 增 `SketchesPanelIcon`（画框 / 三方块笔触，内联 SVG，`currentColor`，与 `PanelIcon` / `TasksPanelIcon` 同尺寸口径） |
| `src/client/capabilities/sketches/pages.js` | `panel: SKETCHES_PANEL_KEY`（升模式级）；页面 props 增 `projects` / `onSelectProject`，删 `onBack`（不再回工作台） |
| `src/client/app.js` | 新 `SketchesPanel`（装配层）：`useDashboard()` 取项目清单 → 自持 `{ projectPath, lastSketch }` 模块级内存 → `useSketchEditor({ projectPath })` → `renderPage(PAGE_SKETCHES, …)`；`registerPanel` 注册第三对座位（单独 try/catch）；`StudioPanel` 删 `useSketchEditor` / `goSketches` / `onSketches` / `sketchesCount` / `sketchesProjectName` / `PAGE_SKETCHES` 相关接线 |
| `src/client/capabilities/projects/view/workspace-panel.js` | 删「界面示意图 · N 份」按钮与 `onSketches` / `sketchesCount` props（工作台只留功能图） |
| `src/client/capabilities/sketches/viewmodel/use-sketch-editor.js` | ① 清单 `reloadList` 供「打开下拉」时调用；② 未保存切换：新增 `pendingSwitch`（`{kind:'sketch'|'project', id}`）+ `requestSwitch` / `confirmSwitch` / `cancelSwitch`；③ 会话缓存：模块级 `SKETCH_SESSION_CACHE`（按项目路径存 `{doc, screenId, selection, mode, leftTab, item, dirty}`），卸载时写入、初始化时命中则恢复（撤销栈重置 + 提示）；④ `closeSketch` 清缓存 |
| `src/client/capabilities/sketches/view/sketch-panel.js` | ① 顶栏选中器：标签 `项目名 · 草图标题`（缺省 `选择项目`）；② 下拉两区：`项目`（当前项目 ✓ + 其他项目一行一个）/ `本项目 · 示意图`（当前 ✓ + 其他）/ 动作（＋ 新建 / 全部示意图（回清单））；③ 打开下拉即 `reloadList()`；④ 未保存时的就地确认块（`切换` / `取消`）；⑤ 清单视图头部也复用同一选中器（无文档时同样能换项目 / 换草图）；⑥ 无项目时给「选一个项目」列表（来自 `projects`） |
| `src/client/capabilities/sketches/view/theme.js` | 选中器 / 下拉分区标题 / 项目行 / 确认块样式（消费宿主人令牌，带 fallback）；清单页项目选择列表样式 |
| `scripts/probe-client.mjs` | 座位断言扩到三对（key/id 相等、order 30/31/32、label 工作台/任务/UI/UX）；能力 `panel` 数组断言；`SketchesPanel` 全流程（无项目空态 / 选项目 / 清单 / 记住上次草图 / 自动打开 / 打开下拉即重读 / 换草图 / 换项目 / 脏草稿确认块 / 取消不切 / 确认后切换 / 卸载再挂载恢复草稿）；工作台不再出 `data-vibe-open-sketches` |
| `.vibe-studio/sketch/sketch-1.json` | 新增 `dsh-sidebar` 入口屏（`entry` 改指它；UI/UX 行 → `open` `main-window`）；`sketch-menu` 补「项目」区与「全部示意图（回清单）」；`sketch-switcher` hint 按用户批注更新 |
| `docs/*` + `README.md` + `AGENTS.md` | 见 §5.1 |

### 5.1 文档同步（同一变更）

- `README.md`：版本历史 v0.37.0 + 用法（左栏三个入口 / 选中器怎么用）。
- `AGENTS.md`：左栏入口由「两个」改「三个」；`app.js` 描述（两块面板 → 三块）。
- `docs/mainline.md`：改 **D40** 归属（功能级 → 模式级，独立左栏入口），记日期与理由；头部状态行按棘轮只降不升。
- `docs/structure.md`：§2 目录树（`app.js` 三块面板 / `sketches/view` 增选中器）与 §3 装配描述。
- `docs/capability-architecture.md`：§3.7 前的座位口径与 §5 能力表（sketches 的 `panel`）。
- `docs/product-vision.md`：§2.1 入口说明（三个左栏入口）。
- `docs/sketches.md`：入口位置与「面板级文件选中器」一节。
- `docs/roadmap.md`：R-51 状态改为 ✅（实施后）。

## 6. 行为变化

**用户可见**

- 左栏出现第三个入口「UI/UX」，点开直接是界面示意图（不用先选项目）；第一次打开若没记忆，落到最近项目 / 列表第一个。
- 顶栏 `项目 · 草图 ▾`：打开即刷新清单；下拉上半是项目（点一行换项目）、下半是本项目草图（点一行换草图）、底部新建 / 回清单。
- 未保存时切换会给一句确认；切去「任务」再回来，草稿还在（含当前屏 / 选中 / 预览态，撤销栈重置）。
- 项目工作台里不再有「界面示意图」按钮；工作台只留功能图。

**不变**

- `ui-sketch/v3` 文档、`.vibe-studio/sketch/**` 位置、`baseDigest` 冲突护栏、保存才写盘（INV-5 例外）。
- host 3 条 canonical 路由、探针断言数、所有读写口径。
- 画布 / 检查器 / 三页签 / 预览 / 帮助 / 导入的行为。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 第三对座位注册失败（旧宿主） | 左栏少一个入口 | 单独 try/catch 只 warn；前两个面板照常（INV-3），用户重启 GUI 可恢复 |
| 面板重挂导致草稿丢失（缓存失效 / 内存清理） | 用户改了一半的意图丢失 | 缓存同时给可见提示；切换前二次确认是兜底；最坏从磁盘重开（点「检查更新 / 重新载入」） |
| 换项目时清单 / 单文件 404（项目被移走） | 选中器空态 | 既有错误态 + 「重试」按钮，不白屏 |
| 工作台旧入口被外部习惯依赖 | 用户找不到入口 | 左栏入口常驻；文档 / README 同步更新；需要时可加回按钮（但无法跨面板跳转） |
| 设计草图改动让 `entry` 变成入口屏 | 打开草图先看到左栏示意图 | 在检查器里把 `entry` 改回 `main-window` 即可；本提案在 README 记一句 |

## 8. 验证

**自动化（`pnpm check` 全绿为通过）**

1. `scripts/probe-client.mjs`：
   - 座位：三对 `main` / `sidebar.panellist` 的 key 与 id 一一相等；order 30/31/32；label 工作台 / 任务 / UI/UX；图标组件各自正确；
   - 能力注册：`listCapabilities()` 的 `panel` 为 `[vibe-studio, vibe-studio-tasks, vibe-studio-ux]`；`capabilitiesForPanel('vibe-studio')` 只剩 `projects`；`capabilitiesForPanel('vibe-studio-ux')` 只有 `sketches`；
   - `SketchesPanel`：无项目 → 项目选择空态（不发草图请求）；选项目 → 读清单并在有记忆时自动打开上次那份；打开下拉 → 触发重读清单；换草图 → `openSketch(id)`；换项目 → 新项目清单 + 记住；脏草稿 → 出确认块、点取消不切、点确认才切；卸载再挂载（同项目）→ 草稿恢复且提示撤销栈已重置；
   - 工作台：项目工作台不再渲染 `data-vibe-open-sketches`。
2. `scripts/probe-host.mjs`：预期零变化（路由 / 契约 / 存储不动）。
3. `node scripts/build-client.mjs --check` + `check-docs` + `build-modules --check` + `eval-modules` 全绿。

**手动（需重启该 profile 的 GUI：client 产物变化）**

1. 左栏出现「工作台 / 任务 / UI/UX」三个入口；点 UI/UX 直接进示意图（不再经过项目工作台）。
2. 点顶栏 `项目 · 草图 ▾`：能看到项目区与草图区；点另一份草图直接换过去，不用回清单。
3. 让 AI 在项目里新写一份 `.vibe-studio/sketch/xxx.json` → 打开下拉即可见（不用回清单点刷新）。
4. 改一点内容不保存 → 切去「任务」→ 切回 UI/UX：草稿还在，提示「已恢复未保存的草稿（撤销栈已重置）」；再试「换草图」→ 出现确认块。
5. 项目工作台下确认「界面示意图」按钮已消失；功能图按钮照常。
6. 设计草图：打开 `sketch-1` → 先看到「DSH 左栏」屏，点 UI/UX → 进主窗口屏；下拉屏能看到「项目 / 本项目草图 / 回清单」三段。

**验收标准**：以上 1~6 通过；`pnpm check` 全绿；host 探针断言数不变；保存 / 冲突 / 预览行为与改动前一致。

## 9. 需要你拍板

- [x] **实现路径**：B（新座位 + 项目独立记忆）
- [x] **入口文案与旧入口**：「UI/UX」；移除项目工作台里的「界面示意图 · N 份」按钮
- [x] **未保存草稿**：切换前二次确认 + 跨面板恢复编辑会话（不写盘）
- [x] **设计草图**：同步更新 `sketch-1.json`（新增 `dsh-sidebar` 入口屏 + `sketch-menu` 项目区）
- [x] 开始实施（2026-11-11 用户「开始实现」）
- [x] **版本号**：v0.37.0

## 10. 实施记录

2026-11-11 实施 **v0.37.0**（路径 B + 三项默认值）：

- **座位与能力归属**：`kernel/constants.js` 加 `SKETCHES_PANEL_KEY = 'vibe-studio-ux'` / `SKETCHES_PANEL_ORDER = 32` /
  `sketchesPanelLabel()` → 「UI/UX」；`kernel/ui.js` 加 `SketchesPanelIcon`（画框 + 图元笔触，`currentColor`）；
  `sketches/pages.js` 的 `panel` 改指新 key（D38 功能级 → 模式级）；`app.js` 的 `registerPanel` 注册第三对座位（逐对 try/catch）。
- **面板装配**：`app.js` 新增模块级 `sketchPanelMemory = { projectPath, lastSketch }` 与 `SketchesPanel`——
  复用 `useDashboard()` 取项目清单、`useSketchEditor({ projectPath })` 取编辑会话；首次落到「最近」项目 / 清单第一个，
  清单 ready 后自动打开 `lastSketch`（每个项目每次挂载只尝试一次，主动回清单不被打断）；`onSelectProject` 切项目。
  `StudioPanel` 删掉 `useSketchEditor` / `goSketches` / `onSketches` / `sketchesCount` / `sketchesProjectName` 接线，
  项目工作台的「界面示意图 · N 份」按钮移除（测试断言工作台不再出现该按钮）。
- **两级选中器**：`sketch-panel.js` 抽出 `sketchSwitcherVNode`（顶栏与清单页头共用）+ `sketchSwitcherMenuVNode`
  （上半「项目」、下半「本项目 · 示意图」、底部新建 / 回清单）；点开即 `reloadList()`；清单页在未选项目时给项目列表
  （`data-vibe-sk-project`）与「刷新项目清单」。
- **未保存保护**：`use-sketch-editor` 加 `pendingSwitch` / `requestSwitch` / `clearPendingSwitch` / `discardDraft`，
  切换前有改动就出就地确认块（取消 / 仍然切换）；新增模块级未保存草稿缓存（按 `项目 + 草稿 id`），
  卸载时暂存、`openDocument` 命中时恢复并标脏（撤销栈重置 + 提示），保存成功 / 明确放弃即清掉；
  换项目时清上一项目的文档与会话（独立 `projectSwitchRef` 检测，避免 render 期写 ref 导致 effect 看不到变化）。
  `sketch-canvas.js` 的 `SKETCH_EDITOR_ACTIONS` / `sketchSafeEditor` 同步新动作与 `pendingSwitch` 归一化。
- **样式**：`theme.js` 加确认块、项目选择列表、下拉分区标题 / 项目行样式（全部消费 `--dsw-*` 令牌并带 fallback）。
- **文档**：README（版本历史 / 用法 / 结构 / 入口说明）、AGENTS、mainline D40（功能级 → 模式级，记日期与理由）、
  structure、capability-architecture、product-vision、sketches.md（入口与选中器）、roadmap R-51、changes 索引；
  设计草图 `sketch-1.json` 已在上一轮同步（`dsh-sidebar` 入口屏 + 两级下拉）。
- **探针**：座位断言扩到三对（key/id 相等、order 30/31/32、label、图标）、能力 `panel` 数组、
  `SketchesPanel` 装配（默认最近项目 / 记住上次草图 / 打开切换器重读清单 / 下拉换项目）、
  `useSketchEditor` 的切换确认 / 草稿恢复 / 换项目清会话、工作台无 `data-vibe-open-sketches`；
  台账 `ui-components` / `client-api` / `client-composition-root` / `projects-client-views` /
  `sketches-client-pages` / `sketch-editor-session` / `sketch-editor-views` bump `updatedIn`。
- **偏差**：无。已实现路径 B（项目独立记忆，不与工作台联动）。
- **遗留（记候选，不占号）**：项目与上次草图只记在 GUI 会话内存（刷新页面回默认项目）；
  撤销栈不跨面板恢复（恢复草稿后重置）；`⋯` 菜单未加键盘方向键导航。
