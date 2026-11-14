---
status: done               # draft | approved | done | rejected
created: 2026-11-14
approved: 2026-11-14       # 用户确认路径 A + 入口①，§9 剩余四项按建议默认值全接受
scope: src/client/capabilities/tasks, src/client/capabilities/projects, src/client/app.js, src/client/kernel, scripts/build-client.mjs, scripts/probe-client.mjs, docs/modules
requires: R-71             # 对应 docs/roadmap.md 的需求编号
issue: v0.54.0（R-70 / 提案 0066）把独立任务看板并进主页待办块后，拖拽换列 / 列筛选 / 详情抽屉 / 派单条 / 活动时间线全部没了入口；用户要求「原本的任务管理以弹层的形式加回来」
---

# 0067 任务管理以弹层回归（原五列看板复活，不占左栏座位）

> 关联需求：[R-71](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 行为先查：[review.md](../../src/assets/skills/project-ui/references/review.md) · 视觉判据：[design.md](../../src/assets/skills/project-ui/references/design.md)
> 前序：[0066](0066-workbench-aggregate-home.md)（工作台合成单页，看板下线）· [0021](0021-task-panel-sidebar.md)（任务独立左栏入口，本次不再恢复）·
> [0017](0017-task-board-p1.md)（看板 P1）· [0019](0019-task-drag-and-drop.md)（拖拽换列）· [0020](0020-task-auto-dispatch.md)（派单条）· [0035](0035-todo-task-projection.md)（待办 = 任务投影）

## 1. 背景与问题

**用户原话**：「原本的任务管理以弹层的形式加回来」；选路时选了 **A（原样复活五列看板 + 居中弹层）** 与
**入口①（待办块头加「任务管理」按钮，主页待办块保持现状）**。

**这是一次回头路**：v0.54.0 的提交（`7046689`）删掉了整个任务呈现层，但**数据面一行没动**。现状：

| 面 | 位置 | 现状 |
|---|---|---|
| host 数据面 | [`tasks/index.js`](../../src/host/capabilities/tasks/index.js) | 九条 canonical 路由全在（list / item / create / update / move / delete / restore / handoff / dispatch） |
| client Model | [`tasks/model/task.js`](../../src/client/capabilities/tasks/model/task.js) | `normalizeTaskList` / `groupByColumn` / `filterTasks` / `taskFormIssues` / `taskPatchOf` / `taskDraftOf` 全在，**但已无调用方、探针也不再覆盖** |
| client 视图 | `tasks/view/**` + `viewmodel/use-tasks.js` | **已删除**（看板 255 行 · 卡片 66 · 列 66 · 列内新建 38 · 详情抽屉 173 · 筛选 83 · `use-tasks` 312 · 看板样式 417，共约 1410 行） |
| 主页待办块 | [`workbench-panel.js:24-28`](../../src/client/capabilities/projects/view/workbench-panel.js) | 只有三行快动作：`转就绪 / 查看 / 派单` |
| 「查看」弹层 | [`workbench-panel.js:161-223`](../../src/client/capabilities/projects/view/workbench-panel.js) | 只有标题 + 正文 + 转就绪；**优先级 / 标签 / 项目关联 / 活动时间线 / 删除恢复 / 「交给 DSH」都没有入口** |
| 弹层壳 | [`app.js:85-99`](../../src/client/app.js) · [`projects/view/theme.js:770-798`](../../src/client/capabilities/projects/view/theme.js) | `OverlayDialog` + 三档尺寸（默认 880 / `--narrow` 560 / `--page` 960），没有看板档 |
| 决策 | [`decisions.md:66`](../decisions.md) | D53 明写「看板的拖拽 / 列筛选 / 详情抽屉随独立看板下线」——本提案必须由新决策修订它 |

**为什么现在做**：用户把看板当日常管理面（拖列推进 / 派单条控并发 / 抽屉看活动），主页那三行快动作只能看不能说；
且 client Model 现有函数已无调用方、探针零覆盖，继续放着就是「死代码 + 测不到的口径」，越晚复活越容易腐化。

## 2. 目标与非目标

**目标**

1. **完整回归**：五列看板（待办 / 就绪 / 进行中 / 待复核 / 已完成，筛选打开后追加「已取消」第 6 列）、拖拽换列、
   列内新建、筛选栏（搜索 / 项目 / 优先级 / 显示已取消 / 刷新）、详情抽屉（标题 / 正文 / 优先级 / 标签 / 项目 /
   状态组 / 活动时间线 / 删除与恢复 / 「交给 DSH」/ 会话小节）、派单条（`派单 N/M` + 暂停 / 继续）。
2. **只换容器**：从「左栏独立面板」改为「工作台里的居中大弹层」，**不占左栏座位**（D38 功能级工具进所属面板的弹层）。
3. **主页不动**：待办块与快动作（新建 / 转就绪 / 查看 / 派单）保持现状，只在块头加一个「任务管理」按钮开弹层；
   一次性写入口不变。
4. **零契约变化**：不加路由、不改信封 / 错误码 / 数据形状 / `revision` 并发口径；拖拽仍是 `move` 改 `statusGroup`
   （D27：列只是视图，不存 `columnId`）。
5. **消除双轮询**：弹层打开时主页 5s 轮询暂停（同一份任务库被两处同时拉会放大请求），关闭后恢复。

**非目标**

- 不恢复左栏「任务」入口与独立 `main` 面板（`TASKS_PANEL_KEY` 不复活）；不恢复壳内能力导航。
- 不改任务库数据模型 / 自动派单调度 / 简报内容 / 并发上限口径（D7 / D26 不动）。
- 不做任务搜索的全文索引、不做批量操作、不做看板列排序自定义。
- 不改 sketches 画布与旁注协议；不动宿主右栏 tab。
- 不为「设置 / 功能图」补设计稿。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | **是（复用一个口径）** | 复活的是**视图**，分组 / 过滤 / 表单校验仍只在 `tasks/model/task.js`；状态组合法性、派单规则仍在 host。client 不新增第二份判定 |
| INV-2 双半身单向契约 | 否 | 只经既有 canonical 路由 + 注入的 `openSession`；不新增 host 面，client 不碰文件 / 进程 |
| INV-3 永不 crash boot | 是（沿用既有降级） | 缺 `projects` / `openSession` 时看板仍能渲染（项目下拉与「打开会话」退化）；读失败走既有 `ErrorBox` + 重试 |
| INV-4 零外部运行时依赖 | 否 | 只复活既有组件与 CSS；不引依赖，`lib/client.js` 仍由 `build-client.mjs` 拼装 |
| INV-5 副作用只在用户点击后 | 是（沿用 D20 例外） | 看板轮询只读；写操作全部由点击触发；弹层关闭即停轮询 |
| INV-6 长任务不阻塞 | 否 | 任务 CRUD 是同步短写，不进 job 表（D7） |
| INV-7 面板与工具共用 operation 层 | 是（复用） | 复用既有 `operations`；本提案不新增 operation，也不接 agent 工具（R-13 仍在排） |
| INV-8 文档与代码同变更 | 是 | README 版本历史 / roadmap（R-71 → ✅）/ 本提案实施记录 / structure §2 目录树 / D54 / 台账单元 |
| INV-9 先提案后代码 | 是 | 本提案即产物；`approved` 前不动 `src/` |
| INV-10 项目锚点 | 否 | 项目下拉复用既有 `projects()` 读面 |
| 红线 R-A ~ R-K | 无 | 不复制校验、不在 client 跑子进程、不加依赖、不只跑 `node --check` |

**决策修订**：D53 里「看板的拖拽 / 列筛选 / 详情抽屉随独立看板下线」这句作废，新增 **D54** 记录「看板以弹层回归、
不占座位、主页待办块与弹层是同一事实源的两种密度」；D53 其余结论（跨项目单页 / 弹层承载子页）不变。

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐，用户已选）原样复活 + 居中弹层** | 从 `HEAD^`（`7046689^`）取回 8 个文件；`TaskBoardPanel` 挂进 `OverlayDialog`；新增 `--board` 尺寸档；抽屉的绝对定位基准从整页改为弹层卡片 | 8 个恢复文件 + `app.js` 接线 + 弹层尺寸档 + `build-client` 清单 + 看板探针 + 台账单元 | 约 1410 行旧代码复活，需适配 4–6 处布局（见 §5 的「适配」行）；旧探针用例要按新容器重写出入口一段 | **推荐**：与「原本的任务管理」字面一致，交互零退化，`HEAD^` 是唯一事实源，Model 现成 |
| B 轻量「任务管理」弹层 | 弹层内「筛选 + 列表 + 详情」，写操作复用 `task-api` | 新写 300–450 行 + 新视图 + 新探针 | 没有列视图 / 拖拽 / 派单条；等于换了个东西，用户要的「原本的」没回来 | 不推荐（仅在 A 的弹层尺寸方案被否时兜底） |
| C 宿主 `shell.overlay` 全屏浮层 | 看板放进占满面板的浮层（同 sketches 标注入口载体） | 借 kernel overlay 座位 + 关闭粒度 / 焦点管理 | 观感回到「又一个页面」，与 D53 单页 + 弹层信息架构冲突；跨能力借座位需额外理由 | 不推荐（宽度更舒服，代价是架构一致性） |

> 选路记录（2026-11-14）：用户选 **A** + 入口①（待办块头按钮，主页待办块保持现状）。

## 5. 改动清单（按路径 A）

### 5.1 复活（从 `7046689^` 取回，原样为主）

| 文件 | 行数 | 说明 |
|---|---|---|
| `src/client/capabilities/tasks/viewmodel/use-tasks.js` | 312 | 原样：加载 / 刷新 / 动作 / 5s 轮询 / 409 自动重拉；`pollIntervalMs` 与 `isHidden` 仍由调用方注入 |
| `src/client/capabilities/tasks/view/task-board-panel.js` | 255 | 原样为主；见 §5.2 的容器适配 |
| `src/client/capabilities/tasks/view/task-column.js` | 66 | 原样（列 = 拖拽放置目标） |
| `src/client/capabilities/tasks/view/task-card.js` | 66 | 原样（整卡可拖，无状态下拉） |
| `src/client/capabilities/tasks/view/task-composer.js` | 38 | 原样（列内「+ 新建」草稿，回车保存） |
| `src/client/capabilities/tasks/view/task-filters.js` | 83 | 原样（筛选 + 刷新） |
| `src/client/capabilities/tasks/view/task-detail.js` | 173 | 原样（抽屉：字段 / 活动 / 删除恢复 / 交给 DSH / 会话） |
| `src/client/capabilities/tasks/view/theme.js` | 417 | 原样为主 + 见 §5.2；末尾恢复 `registerStyleBlock('tasks', TASKS_STYLES)` |

### 5.2 适配（复活代码与新容器的接缝，共 6 处）

| 位置 | 改动 |
|---|---|
| `app.js` | 新增 `OVERLAY_TASKS = 'tasks'`；`openTasks` 回调；`overlay === OVERLAY_TASKS` 分支渲染 `OverlayDialog { kind: 'tasks', size: 'board' }` ⟶ `TaskBoardPanel`；`pageProps.onOpenTasks` 传给主页；`projects` 取 `workbench.state.data.projects`、`openSession` 用既有注入 |
| `app.js` `OverlayDialog` | `wide: true` 改成 `size: 'narrow' \| 'page' \| 'board'`（三档映射到既有 `--narrow` / `--page` 类名 + 新 `--board`），避免再加一个布尔 |
| `projects/view/workbench-panel.js` | 待办块头「＋ 新建任务」旁加 `任务管理` 按钮（`data-vibe-wb-open-tasks`），只调 `props.onOpenTasks`；其余渲染不动 |
| `projects/view/theme.js` | 新增 `.vibe-overlay-card--board`：`width: min(1280px, 100%)` · `height: min(86vh, 100%)` · `display:flex; flex-direction:column; overflow:hidden`；补 `.vibe-overlay-card--board .vibe-root { padding: 0; min-height: 0; }`（弹层内不要页面级内边距） |
| `tasks/view/theme.js` | 看板列宽 `176px → 216px`（1280 内 5 列 1080 + 间隙 32 不挤）；`.vibe-board` 改为卡片内 `flex: 1 1 auto`；`.vibe-task-drawer` 仍 `position: absolute`，基准改 `.vibe-overlay-card--board`（其 `position: relative` 已有） |
| `tasks/view/task-board-panel.js` | 外层 `<div class="vibe-root" data-vibe-studio-tasks>` 保留（样式选择器仍认它），但页面级页头 `.vibe-page` 的上下内边距在弹层里压平；弹层打开时 `isHidden` 传 `() => false`（弹层可见即视为可见） |

### 5.3 装配 / 测试 / 文档

| 文件 | 改动 |
|---|---|
| `scripts/build-client.mjs` | `SOURCES` 按依赖顺序补 8 行（tasks：constants → model → viewmodel → view/theme → view 组件 → 无 pages） |
| `scripts/probe-client.mjs` | ① 恢复被退役的看板用例（面板渲染 / 5 列分组 / `cancelled` 默认不出现 / 筛选 / 刷新 / 拖拽 drop → `POST /tasks/operations/move` / 列内新建 → `POST create` / 抽屉打开与字段 / 软删与恢复 / 派单条暂停 → `POST dispatch` / 409 自动重拉）；② 恢复 Model 纯函数断言（`groupByColumn` / `filterTasks` / `taskFormIssues` / `taskPatchOf`）；③ 新增「弹层入口」用例：点 `data-vibe-wb-open-tasks` → 出现 `data-vibe-overlay="tasks"`、左栏座位数仍为 1、`Esc` 关闭后再点可重开 |
| `scripts/probe-host.mjs` | 不改（数据面未动）；仅做回归确认 |
| `docs/modules/index.json` + `.vibe-studio/modules.json` | 新增 8 条单元（每文件恰一条，`entry` ∈ `owns`）：`tasks-board-state`（`use-tasks`，现 id 被 `task-api` 占用，需重划）+ `tasks-board-view` / `tasks-board-column` / `tasks-board-card` / `tasks-board-composer` / `tasks-board-detail` / `tasks-board-filters` / `tasks-board-theme` |
| `docs/structure.md` §2 | 第 43 行的 client tasks 树改回「constants · model · viewmodel · view（看板 / 卡片 / 抽屉 / 筛选 / 派单条）」 |
| `docs/decisions.md` | 追加 **D54**：看板以工作台弹层回归，不占左栏座位；与主页待办块同源不同密度；修订 D53 的「下线」句 |
| `README.md` / `docs/changelog.md` | 版本历史 → v0.55.0（顶部横幅同步）；描述从「看板并入主页」改为「看板在弹层里，主页待办块是摘要」 |
| `docs/roadmap.md` | R-71 → ✅ v0.55.0（§2 窗口滑动，最老一行移档）· 本提案 → `done` |

## 6. 行为变化

- 工作台「待办」块头多一个 **任务管理** 按钮 → 打开居中大弹层（建议 1280 × 86vh）：
  ```
  +--------------------------------------------------------------+
  | 任务                                     派单 1/3   [暂停]   |  <- 弹层头
  | 搜索[    ] 项目[全部 v] 优先级[全部 v] [ ]显示已取消  [刷新] |
  +--------------------------------------------------------------+
  | 待办(3) | 就绪(2) | 进行中(1) | 待复核(0) | 已完成(4)        |  <- 5 列，
  | [卡][卡]| [卡]    | [卡]      | 暂无任务  | [卡]            |     拖卡换列
  | + 新建  | + 新建  | + 新建    | + 新建    | + 新建          |
  +--------------------------------------------------------------+
  | 右侧抽屉（点卡片）：标题/正文/优先级/标签/项目/状态/活动时间线/ |
  |                     交给 DSH/会话/删除与恢复                  |
  +--------------------------------------------------------------+
  ```
- 主页待办块与其快动作**不变**；弹层是同一事实源的「高密度管理面」。
- 弹层打开时主页 5s 轮询暂停，关闭恢复（请求量回到单路）。
- 左栏仍只有一个「工作台」入口（座位数不变）；页面表仍只有 `home`。
- 数据形状、路由、错误码、`revision` 并发口径：**零变化**。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 双轮询（主页 `useWorkbench` + 看板 `useTasks` 同时 5s 拉任务库） | 读放大 / 观察到的数据滞后不一致 | 弹层打开时主页轮询暂停（§2 目标 5）；仍不行则看板轮询只在弹层打开时启动 |
| 复活的是刚删的旧代码，可能与新弹层的高度 / 溢出约束打架 | 看板被压扁、抽屉被裁、出现双滚动条 | 只改 CSS（列宽 / flex / 高度），不动逻辑；最坏整份 revert 本提案（提交粒度按「恢复文件」「适配装配」「探针文档」三段） |
| 旧代码里有 `.vibe-root` / `.vibe-page` 页面级假设 | 弹层内出现多余内边距或滚动容器嵌套 | §5.2 已定向覆盖；探针加「弹层内不出现双滚动容器」不现实，改由实机验收 |
| 抽屉 `position: absolute` 基准错位 | 抽屉跑到视口右下而不是卡片内 | 基准改 `.vibe-overlay-card--board`（已 `position: relative`）；探针断言抽屉是卡片的子节点 |
| 看板用例大量恢复，探针条目膨胀 / 退役段与主页段互相干扰 | 探针难维护 | 恢复时按「看板面板」「看板交互」「Model 纯函数」「弹层入口」分四节落，各自独立假 fetch |
| 台账改单元（`task-api` 现在占着 `tasks-board-state` 的位） | `build-modules --check` 红 | 按文件一条重划，先跑 `node scripts/build-modules.mjs --check` 再提交 |

## 8. 验证

- `pnpm check` 全绿（**含 `node scripts/build-client.mjs` 后 `lib/client.js` 随之更新并提交**）。
- client 探针（新增 / 恢复）：
  - 主页待办块头存在 `data-vibe-wb-open-tasks`；点击后渲染 `data-vibe-overlay="tasks"` 且内含 `data-vibe-board="5"`；
  - 左栏座位注册数仍为 1（不复活 `TASKS_PANEL_KEY`）；
  - 拖卡片到「已完成」列 → 只发一次 `POST /tasks/operations/move`，`statusGroup: 'done'`；
  - 列头「+ 新建」→ `POST /tasks/operations/create`；抽屉打开后「交给 DSH」→ `POST /tasks/operations/handoff`；
  - 派单条「暂停」→ `POST /tasks/operations/dispatch`；
  - 409 `TASK_REVISION_CONFLICT` → 自动重拉 list + 「该任务已被修改，已刷新」；
  - `Esc` / 点遮罩关闭弹层，再次点击可重开（状态不残留脏数据）。
- host 探针：`node scripts/probe-host.mjs` 无变化全绿（回归）。
- 实机（装 profile，**需重启该 profile 的 GUI**——只变了 client 与产物，也要重启才吃到新 `lib/client.js`）：
  工作台 → 点「任务管理」→ 拖卡换列 → 筛选到某项目 → 点卡片看活动时间线 → 「交给 DSH」并在弹层里打开会话 →
  暂停派单 → `Esc` 关闭 → 主页待办块数字随之更新；窄屏（<1024）下弹层自适应、看板横向滚动可用。
- 文档闸门：`node scripts/check-docs.mjs` 全绿（提案索引 / 状态一致 / 链接不悬空）。

## 9. 需要你拍板

- [x] 实现路径：**A**（原样复活 + 居中弹层）。
- [x] 入口与主页待办块：**待办块头加「任务管理」按钮，主页待办块保持现状**。
- [x] 看板列宽：**176 → 216px**（2026-11-14 用户接受建议值）。
- [x] 弹层尺寸档：**`min(1280px, 100vw-48px) × min(86vh, 100%)`**（用户接受建议值）。
- [x] 详情区形态：**沿用右侧抽屉**（盖住最右两列；不做左右分栏）。
- [x] 弹层关闭后：**重置看板状态**（筛选 / 抽屉不带脏数据进下一次）。

## 10. 实施记录

**已按路径 A 落地（v0.55.0）**。

- **恢复**：`git checkout 7046689^ -- src/client/capabilities/tasks/view src/client/capabilities/tasks/viewmodel`，
  取回 8 个文件（共 1410 行）并登记进 `scripts/build-client.mjs` 的 `SOURCES`（constants → model → viewmodel →
  view/theme → view 组件 → 看板面板）。
- **适配**：`OverlayDialog` 的布尔 `wide` 改成尺寸档 `size`（缺省 / `narrow` / `page` / 新 `board`，五个既有弹层同步改 `size: 'page'`）；
  `.vibe-overlay-card--board`（`min(1280px, 100%) × min(86vh, 100%)` + 纵向 flex + `overflow: hidden`）；
  看板样式块加弹层宿主规则（`.vibe-root` 去页面内边距、`.vibe-page` 去 960 上限、抽屉贴卡片圆角），列宽 176 → 216px；
  `app.js` 新增 `OVERLAY_TASKS` 分派与 `openTasks`，看板弹层打开时主页轮询暂停（`isHidden` 用 ref 读最新值）。
- **入口**：`workbench-panel.js` 待办块头「任务管理」按钮（`data-vibe-wb-open-tasks`）；
  接线在 `projects/pages.js` 显式传 `onOpenTasks`——这层漏传就是「按钮点了没反应」（该文件头注释里记的 v0.23.4 同款坑）。
- **探针**：client 新增「11.5 任务管理弹层」一节 **13 项断言**（入口 → `kind=tasks` + `size=board` → 5 列 → 遮罩关闭；
  看板直挂：派单条暂停 `dispatch` / 筛选 + 显示已取消 / 整卡拖拽 `move` / 列内新建 `create`（去空白 + `clientToken`）/
  抽屉 + 活动时间线 / 交给 DSH + 打开会话 / 409 自动重拉；`groupByColumn` / `filterTasks` / `taskFormIssues` / `taskPatchOf`
  纯函数；样式块含弹层宿主规则与 216px）。退役的看板用例按新容器口径回归，host 探针零改动（数据面没动）。
- **台账**：新增 8 条 client 单元（`tasks-board-actions` / `-view` / `-column` / `-card` / `-composer` / `-filters` /
  `-detail` / `-theme`），`tasks-board-state` 的 guard 从「看板 hook 已移除」改回「经 `use-tasks` 调用」；
  projects / 组合根 / tasks 常量的既有单元 `updatedIn` 提到 0.55.0。
- **偏差**：提案写的是三段提交（恢复文件 → 适配装配 → 探针台账文档），实际合并为 **恢复 + 适配一次提交**——
  构建清单（`SOURCES`）与产物 `lib/client.js` 必须同一次落盘，否则中间提交过不了 `build-client --check`；
  其余按计划：探针单独一次、台账 / 文档最后一次。
- **遗留**：无功能遗留。实机验收（需重启该 profile 的 GUI）：待办块头「任务管理」→ 拖卡换列 → 筛选 → 抽屉看活动 →
  交给 DSH → 暂停派单 → 遮罩关闭；窄屏下弹层自适应 + 看板横向滚动。
