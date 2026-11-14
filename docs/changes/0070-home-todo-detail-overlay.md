---
status: done             # draft | approved | done | rejected
created: 2026-11-15
approved: 2026-11-15       # 用户选路径 A + 入口「三组行可点、移除待复核查看」+ --detail 640 档 + 不画页面稿；§9 七项按建议默认值全接受
scope: src/client/capabilities/tasks, src/client/capabilities/projects, src/client/app.js, scripts/build-client.mjs, scripts/probe-client.mjs, docs/modules
requires: R-74
issue: 主页待办行不可点，只有一列分组快动作按钮；「查看」打开的是主页自带的简化编辑器（仅标题 / 正文），优先级 / 标签 / 项目 / 活动时间线 / 删除恢复 / 交给 DSH 全都没入口，而看板右侧抽屉里这些字段早就有了
---

# 0070 点主页待办 → 弹层里的任务详情（复用看板右侧抽屉，主页不再自带第二份编辑器）

> 关联需求：[R-74](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 行为先查：[review.md](../../src/assets/skills/project-ui/references/review.md) · 视觉判据：[design.md](../../src/assets/skills/project-ui/references/design.md)
> 前序：[0066](0066-workbench-aggregate-home.md)（工作台合成单页，待办块成型）· [0067](0067-task-board-dialog.md)（看板以弹层回归，
> 右侧抽屉 = `TaskDetail`）· [0035](0035-todo-task-projection.md)（待办 = 任务库投影）· [0036](0036-workspace-task-actions.md)（待办行内动作）

## 1. 背景与问题

**用户原话**：「为主页的待办实现添加一个点击动作，点击待办时弹出该待办的详细编辑面板。用弹层实现，复用待办面板的右侧详情面板。」

**现状**（同一份任务库，三种密度，字段能力却差一大截）：

| 面 | 位置 | 现状 |
|---|---|---|
| 主页待办行 | [`workbench-panel.js:31-46`](../../src/client/capabilities/projects/view/workbench-panel.js) | `<li>` **没有任何点击动作**，只有一列分组快动作按钮（待办 → 转就绪 / 待复核 → 查看 / 就绪 → 派单） |
| 「查看」的落点 | [`workbench-panel.js:163-224`](../../src/client/capabilities/projects/view/workbench-panel.js) | 主页自带的简化编辑器 `WorkbenchTaskDialog`：**只有标题 + 正文**（＋ 转就绪 / 保存），其余字段全无 |
| 完整详情 | [`task-detail.js:12-173`](../../src/client/capabilities/tasks/view/task-detail.js) | 173 行的 `TaskDetail`：标题 / 正文 / 优先级 / 状态 / 标签 / 项目 / 交给 DSH / 保存 / 删除 / 恢复 / 会话 / 活动时间线 |
| 谁在用完整详情 | [`task-board-panel.js:234-253`](../../src/client/capabilities/tasks/view/task-board-panel.js) | **只有看板**：以 `position: absolute` 的右侧抽屉叠在五列上（[`tasks/view/theme.js:266-283`](../../src/client/capabilities/tasks/view/theme.js)） |
| 弹层机制 | [`app.js:87-99`](../../src/client/app.js) · [`app.js:304-312`](../../src/client/app.js) | `OverlayDialog` 四档尺寸（缺省 880 / `narrow` 560 / `page` 960 / `board` 1280×86vh）+ `data-vibe-overlay` 钩子；看板走 `OVERLAY_TASKS` |
| 接线纪律 | [`projects/pages.js:9-11`](../../src/client/capabilities/projects/pages.js) | 文件头注释写死：`pageProps` 新增字段必须在这里显式传，**漏传不会报错，只会让按钮点了没反应**（v0.23.4 的 `onModules` 就是这么漏的） |
| 双轮询规避 | [`app.js:107-110`](../../src/client/app.js) | 看板弹层打开时主页 5s 轮询暂停（同一任务库不双拉）——新弹层若也读任务库，必须并入同一判断 |

**为什么现在做**：主页是日常入口，用户看一条待办想「改优先级 / 补标签 / 看它上次派给谁」时，主页那条路只给得出标题和正文，
只能再点「任务管理」→ 在 1280 宽的看板里找到那张卡 → 开抽屉；而抽屉本体（`TaskDetail`）是现成的、纯受控的展示组件，
缺的只是一个能给它喂 `useTasks` 的弹层宿主 + 主页行的点击接线。**越晚做，主页那份「第二编辑器」越会被当成真正的事实源去加字段。**

## 2. 目标与非目标

**目标**

1. **行可点**：主页待办块三组（待办 / 待复核 / 就绪）的行，点标题区即打开「任务详情」弹层；
   行内快动作（转就绪 / 派单）保持原样可用，且不会连带打开弹层。
2. **复用一个组件**：弹层里的详情**就是**看板右侧抽屉 `TaskDetail`，字段 / 校验 / 活动时间线 / 交给 DSH / 删除恢复
   一份实现，不新增第二份编辑器（INV-1）。
3. **弹层承载**：新增一个 `OverlayDialog` 尺寸档（`--detail`），与看板 / 项目详情同一套弹层壳；
   **不占左栏座位**（D38 功能级工具进所属面板的弹层）。
4. **主页编辑器退役**：`WorkbenchTaskDialog` 与它的 `editor` 状态 / 保存 / 转就绪回调一起删掉，
   「查看」这个只存在于主页的语义随行点击消失。
5. **零契约变化**：不加路由、不改信封 / 错误码 / 数据形状 / `revision` 并发口径 / 派单调度（D7 / D26 不动）。
6. **不双拉**：弹层打开时主页 5s 轮询暂停（与看板同一口径），关闭后恢复并刷新一次主页。

**非目标**

- 不改看板本身（五列 / 拖拽 / 列筛选 / 抽屉交互 / 派单条）。
- 不给**项目详情弹层**里的待办块接同一入口（`workspace-panel.js` 仍用自己的页内编辑）；统一入口另立需求。
- 不改任务库数据模型、自动派单调度、简报内容、并发上限（D7 / D26）。
- 不改字号 / 间距档位：视觉归位属于 `R-67`（[0064](0064-vibe-studio-ui-redraw.md)），本提案只沿用现有令牌类名，
  避免两处同时改同一批样式文件。
- 不恢复左栏「任务」入口，不新增页面（页面表仍只有 `home`）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | **是（正是本提案的目的）** | 详情字段 / 表单校验 / 活动时间线仍只在 `TaskDetail` + `tasks/model/task.js`；主页那份简化编辑器**删除**，不搬家。状态组合法性、派单规则仍在 host |
| INV-2 双半身单向契约 | 否 | 纯 client 装配改动；写动作仍走既有 canonical 路由（`/tasks/operations/*`），不新增 host 面，client 不碰文件 / 进程 |
| INV-3 永不 crash boot | 是（沿用既有降级） | 缺 `projects` / `openSession` 时弹层照样渲染（项目下拉与「打开会话」退化）；读失败走既有 `ErrorBox` + 重试 |
| INV-4 零外部运行时依赖 | 否 | 无新依赖；`lib/client.js` 仍由 `build-client.mjs` 拼装 |
| INV-5 副作用只在用户点击后 | 是（沿用 D20 例外口径） | 弹层打开只读（`GET /tasks/item`）；写操作全部由点击触发；关闭即停轮询 |
| INV-6 长任务不阻塞 | 否 | 任务 CRUD 是同步短写，不进 job 表（D7） |
| INV-7 面板与工具共用 operation 层 | 是（复用） | 复用既有 `operations`；本提案不新增 operation，也不接 agent 工具（R-13 仍在排） |
| INV-8 文档与代码同变更 | 是 | README 版本历史 / roadmap（R-74 → ✅）/ 本提案实施记录 / structure §2 目录树 / D56 / 台账单元 |
| INV-9 先提案后代码 | 是 | 本提案即产物；`approved` 前不动 `src/` |
| INV-10 项目锚点 | 否 | 项目下拉复用主页已有读面（`workbench.state.data.projects`） |
| 红线 R-A ~ R-K | 无 | 不复制校验、不在 client 跑子进程、不加依赖、不只跑 `node --check` |

**决策**：本提案落地时追加 **D56**——「主页待办的『详情』= 复用看板抽屉组件的弹层（同源不同容器）」，
并明确主页不再自带第二份任务编辑器；D53 / D54 的其余结论不变。

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）新 overlay kind + 复用 `TaskDetail`** | `tasks/constants.js` 加 `OVERLAY_TASK`；新增 `tasks/view/task-detail-panel.js` 作弹层宿主（内部 `useTasks` + 挂载即 `openTask(seed)` + 用 `taskDraftOf` 初始化草稿，渲染现成 `TaskDetail`）；`app.js` 加 `OVERLAY_TASK` 分支（`OverlayDialog size: 'detail'`）与 `openTaskDetail(todo)`；`workbench-panel.js` 行标题区改按钮（`data-vibe-wb-open-task`）并退役本地编辑器；`projects/view/theme.js` 加行布局 + `--detail` 尺寸档；`tasks/view/theme.js` 把抽屉的 absolute 复位 | 新增 1 个文件（约 110–140 行）+ 6 处接线 + 2 处样式；主页净减约 90 行（退役简化编辑器） | 抽屉的 `absolute / right / min(420px,100%)` 假设要在弹层里复位（约 6 行 CSS）；草稿与「详情到达」的时序要防轮询覆盖用户输入 | **推荐**：与用户原话「复用待办面板的右侧详情面板」字面一致；字段能力一步到位；只多一个薄宿主，不产生第二份编辑器 |
| B 复用看板弹层 + 自动开抽屉 | `TaskBoardPanel` 增 `initialTaskId` prop，挂载 effect 里 `openTask({id, revision})`；主页行点击 → `openTasks(todo)`（`app.js:304-312` 那条既有分支） | 看板 +约 15 行、`app.js` 传递 taskId、主页行可点；**零新文件、零新样式** | 点一条待办看到的是 1280 宽五列看板 + 抽屉：语义从「编辑这条待办」变成「打开任务管理并定位」；「任务管理」按钮与行点击落到同一弹层，只差抽屉开没开；窄屏更重 | 备选：实现最省，但视觉与语义都不满足「轻量详情面板」；A 的样式方案被否时兜底 |
| C 主页内联把现有编辑器扩成完整字段 | 在 `WorkbenchTaskDialog` 里照抄 `TaskDetail` 的字段 / 活动时间线 / handoff，接 `onReadTodo / onSaveTodo` | `workbench-panel.js` 内约 +150 行 UI + 一份新验证口径 | **违背 INV-1**：详情字段与校验出现第二份实现，探针要锁两套；tasks 的业务视图长进 projects 能力里，零 import 纪律被绕开 | 不推荐（除非用户明确要求主页自绘一份） |
| D 把弹层做成宿主右栏 tab / 新座位 | 借 `sketches` 的右栏座位机制承载任务详情 | 跨能力借座位 + 关闭粒度 / 会话绑定 | 与本需求量级完全不匹配；D38 已定「功能级工具进弹层，不占座位」 | 不推荐（不细评） |

> 选路记录（2026-11-15）：用户选 **A**（新 overlay kind + 复用 `TaskDetail`）；入口 = **三组行标题区可点 + 移除待复核「查看」按钮**；
> 弹层尺寸 = **新增 `--detail`（`min(640px, 100%) × min(86vh, 100%)`）**；页面稿 = **本轮不画**（交互规格以 §6 ASCII 为准，
> 视觉归位留给 `R-67` / [0064](0064-vibe-studio-ui-redraw.md)）；§9 其余两项（保存后不关、删除后留弹层）按推荐默认值接受。

## 5. 改动清单（按路径 A）

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/tasks/constants.js` | 新增 `OVERLAY_TASK = 'task-detail'`（与 `OVERLAY_TASKS` 并列；探针与 `data-vibe-overlay` 都认它） |
| `src/client/capabilities/tasks/view/task-detail-panel.js`（新增） | 弹层宿主：`useTasks`（5s 轮询 + 409 自动重拉同看板口径）+ 挂载即 `openTask({ id, revision, statusGroup, title })`（详情回来后由 `taskDraftOf` 初始化草稿，**只在 `detail.id` 变化时同步**，轮询不覆盖输入）+ 把 `TaskDetail` 的 `onChange / onSave / onMove / onDelete / onRestore / onHandoff / onClose` 接到 `useTasks`，`projects` / `openSession` 由组合根注入；关闭即 `closeTask()` |
| `src/client/capabilities/tasks/view/task-detail.js` | 字段与布局**不改**；如需给弹层加宿主钩子，只新增可选 `data-vibe-task-detail`（不动现有 `data-vibe-task-drawer`，看板探针靠它） |
| `src/client/app.js` | 新增 `taskDetail` 状态（`taskId` / `revision` / `statusGroup`）+ `openTaskDetail(todo)` + `OVERLAY_TASK` 分支（`OverlayDialog { kind, label: '任务详情', size: 'detail' }`）；弹层关闭时 `reload()` 主页（标题 / 计数同步）；主页轮询隐藏条件并入 `overlay === OVERLAY_TASKS \|\| overlay === OVERLAY_TASK` |
| `src/client/capabilities/projects/view/workbench-panel.js` | 行标题区由 `<span>` 改成按钮（整行可点，`data-vibe-wb-open-task` + `data-vibe-wb-task`），快动作按钮作为兄弟节点并列（不嵌套交互元素）；「待复核」组的「查看」按钮移除（行点击取代）；退役 `WorkbenchTaskDialog`、`editor` state、`saveEditor`、`moveEditorReady`、`runTodoAction` 里 `review` 分支的读单条逻辑 |
| `src/client/capabilities/projects/pages.js` | 显式传 `onOpenTaskDetail`（漏传 = 点了没反应，见文件头注释 v0.23.4 的坑） |
| `src/client/capabilities/projects/view/theme.js` | 行按钮化布局（`.vibe-wb-row--todo`：标题区 `flex: 1 1 auto`、动作按钮 `flex: none`）+ 新尺寸档 `.vibe-overlay-card--detail { display:flex; flex-direction:column; width: min(640px, 100%); height: min(86vh, 100%); max-height: 100%; overflow: hidden; }` |
| `src/client/capabilities/tasks/view/theme.js` | 弹层内抽屉复位：`.vibe-overlay-card--detail .vibe-task-drawer { position: static; width: 100%; padding: 0; border-left: 0; box-shadow: none; background: transparent; }`（看板那条 `--board` 规则不动） |
| `scripts/build-client.mjs` | `SOURCES` 的 tasks 段在 `task-detail.js` 之后、`task-board-panel.js` 之前补 `capabilities/tasks/view/task-detail-panel.js`（拼装顺序 = 依赖方向） |
| `scripts/probe-client.mjs` | ① 改写既有用例：主页「查看 → 主页弹层」改为「行点击 → `data-vibe-overlay="task-detail"` + `size=detail`」；② 新增：行内快动作不打开弹层；弹层字段齐全（优先级 / 标签 / 项目 / 活动时间线）；改标题 → `POST /tasks/operations/update`；状态下拉 → `move`；「交给 DSH」→ `handoff`；删除 → `delete` + 抽屉切「已删除」+ 恢复 → `restore`；`Esc` / 点遮罩关闭后主页可用；弹层打开时主页轮询跳过 |
| `scripts/probe-host.mjs` | 不改（数据面未动）；仅做回归确认 |
| `docs/modules/index.json` + `.vibe-studio/modules.json` | 新增 1 条单元 `tasks-detail-overlay`（own `task-detail-panel.js`）；`tasks-board-detail` 的 guard 从「只被看板用」改为「看板 + 弹层共用」；`projects-client-views` / `client-composition-root` 的 `updatedIn` 提到新版本 |
| `docs/structure.md` §2 | client tasks 树补 `view/task-detail-panel.js`（弹层宿主），并注明它与 `task-detail.js` 的分工（宿主 vs 展示） |
| `docs/decisions.md` | 追加 **D56**：主页待办详情复用看板抽屉组件的弹层，主页不再自带第二份编辑器 |
| `README.md` / `docs/changelog.md` | 版本历史 → v0.58.0（顶部横幅同步） |
| `docs/roadmap.md` | R-74 → ✅ v0.58.0（§3 行移入 §2 窗口 / 最老一行移档）· 本提案 → `done` |

## 6. 行为变化

**现状**

```
待办块
+---------------------------------------------------------------+
| 待办 (3)                          [任务管理] [＋ 新建任务]     |
| 待办 3                                                         |
| * 修 A 面板        demo                       [转就绪]        |  <- 行不可点
| * 复核会话跳转     demo                       [查看]          |  -> 主页自带小弹层
| * 派单 B           demo                       [派单]          |     只有标题 / 正文
+---------------------------------------------------------------+
```

**改后**

```
| * 修 A 面板        demo   [转就绪]        <- 点标题区 / 空白处
                    |
                    v
        +------------------------------------------------------+
        | 任务详情                                     [关闭]  |
        | 标题   [ 修 A 面板                              ]    |
        | 正文   [ ...                                     ]    |
        | 优先级 [中 v]   状态 [待办 v]                         |
        | 标签   [ ui, bug ]    项目 [ demo v ]                 |
        | [交给 DSH]                                            |
        | [保存修改] [删除]                                     |
        | 会话：sess-1  [打开会话]                              |
        | 活动时间线：创建 · 2026-11-15 …                       |
        +------------------------------------------------------+
```

- 三组行（待办 / 待复核 / 就绪）标题区可点 → 打开「任务详情」弹层；行内快动作仍只做本组动作，不打开弹层。
- 「待复核」的「查看」按钮消失（行点击就是详情）。
- 主页自带的简化编辑器退役；「任务管理」按钮与完整看板不变。
- 弹层打开时主页 5s 轮询暂停；关闭时刷新一次主页（行标题 / 计数同步）。
- 数据形状、路由、错误码、`revision` 并发口径：**零变化**。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 抽屉是 `position: absolute; right: 0; width: min(420px,100%)`，在弹层卡片里会跑出边界 | 详情被裁 / 贴在视口右侧 | 只改 CSS 复位（§5 那条 `--detail` 规则）；探针断言抽屉在弹层卡片内部 |
| 详情到达（`loading: false`）时重设草稿，覆盖用户正在输入的内容 | 打字被打断 | 只在 `detail.id` 变化或首次到达时同步草稿；轮询只更新任务列表不碰草稿 |
| 行按钮化改变行高 / 换行 | 待办块视觉跳动 | 标题区沿用 `.vibe-wb-row` 的内边距与 13/20 行高，动作按钮 `flex: none` 不换行；实机验收窄屏（<1024） |
| 弹层与看板同时开（同一任务库两个 `useTasks`） | 双轮询 | 两者共用一个 `overlay` 状态，互斥；主页轮询在两种弹层打开时都跳过 |
| 删除 / 恢复后 `revision` 变了 | 后续保存 409 | 既有 `TASK_REVISION_CONFLICT` 自动重拉口径不变（`use-tasks.js:100-123`），弹层里也会看到「已被修改，已刷新」 |
| 台账漏登记 / 构建清单漏行 | `build-modules --check` / `build-client --check` 红 | 新增单元与 `SOURCES` 行同一次提交，先跑两个 `--check` |
| 整体回滚 | — | 本提案改动彼此独立（新文件 / 接线 / 样式 / 探针），可按同一提交 revert；数据面零改动，无迁移 |

## 8. 验证

**自动化**

- `pnpm check` 全绿（`lib/client.js` 随源码更新并提交）。
- client 探针：
  - 主页三组行存在 `data-vibe-wb-open-task`；点击首行 → 渲染 `data-vibe-overlay="task-detail"` 且 `data-vibe-overlay-size="detail"`；
  - 弹层内出现 `data-vibe-task-drawer`、`data-vibe-task-field="priority" / "labels" / "project"`、`data-vibe-activity`；
  - 行内「转就绪」「派单」按钮点击**不**产生弹层；
  - 改标题 → `POST /tasks/operations/update` 且 patch 只含变化字段；
  - 状态下拉 → `POST /tasks/operations/move`；「交给 DSH」→ `POST /tasks/operations/handoff`；
  - 删除 → `POST /tasks/operations/delete` 且抽屉转「已删除」，点「恢复」→ `POST /tasks/operations/restore`；
  - `Esc` / 点遮罩关闭 → 弹层消失、主页仍在（`data-vibe-workbench` 存在）；
  - 弹层打开期间主页轮询被跳过（假 interval 触发一次，`/workbench` 请求数不增）。
- host 探针无变化全绿（数据面未动）。

**实机**（装 profile，**需重启该 profile 的 GUI**——只改了 client 与产物，也要重启才吃到新 `lib/client.js`）

1. 主页 → 点一条待办标题 → 弹层出现，字段与看板抽屉一致；
2. 改标题 / 优先级 / 标签 → 「保存修改」→ 关弹层 → 主页该行标题与计数同步更新；
3. 点「转就绪」快动作 → 待办移到就绪组，**弹层不打开**；
4. 就绪行「派单」→ 分发成功后在弹层里能看到会话与活动时间线（打开同一条待办验证）；
5. 弹层内删除 → 切「任务详情（已删除）」+ 恢复可用；点「恢复」→ 主页该行回来；
6. 窄屏（<1024）弹层自适应、字段不横向溢出。

**文档闸门**：`node scripts/check-docs.mjs` 全绿（提案索引 / 状态一致 / 链接不悬空 / 版本横幅）。

## 9. 需要你拍板

- [x] **实现路径**：**A**（新增 `OVERLAY_TASK` 弹层 + 复用 `TaskDetail`）。
- [x] **入口范围**：三组行（待办 / 待复核 / 就绪）标题区可点；行内快动作保留且不触发弹层；**移除待复核「查看」按钮**。
- [x] **弹层尺寸档**：新增 `--detail` = `min(640px, 100%) × min(86vh, 100%)`。
- [x] **折叠区行（进行中 / 已完成 / 已取消）**：本轮不做（用户原话只提「待办」）。
- [x] **页面稿**：本轮不画，交互规格以 §6 ASCII 定稿（避免与 `R-67` / 0064 的重画撞车）。
- [x] **保存后的弹层**：不关闭，留在弹层看活动时间线 / 会话；关弹层时主页刷新一次。
- [x] **弹层内删除后**：留在弹层显示「任务详情（已删除）+ 恢复」（与看板抽屉一致）。

## 10. 实施记录

**已按路径 A 落地（v0.58.0）。**

- **新增**：`src/client/capabilities/tasks/view/task-detail-panel.js`（弹层宿主：`useTasks` + 挂载即 `openTask(seed)` +
  `taskDraftOf` 初始化草稿 + 渲染现成 `TaskDetail`）；`tasks/constants.js` 增 `OVERLAY_TASK = 'task-detail'`；
  `scripts/build-client.mjs` 的 `SOURCES` 在 `task-board-panel.js` 之后补一行。
- **组合根**：`app.js` 增 `taskDetail` 状态 / `openTaskDetail(todo)` / `OVERLAY_TASK` 分派（`size: 'detail'`）；
  `closeOverlay` 在关掉详情弹层时 `reload()` 主页；`taskOverlayRef` 把看板与详情两个弹层一起纳入主页轮询让路；
  `app-probe` 契约面加 `OVERLAY_TASK` / `TaskDetailPanel`。
- **主页**：`workbench-panel.js` 待办行标题区改按钮（`data-vibe-wb-open-task`）+ 快动作并列；待复核组 `action` 置空
  （「查看」按钮消失）；`WorkbenchTaskDialog`、`editor` state、`saveEditor`、`moveEditorReady`、`runTodoAction` 的
  `review` 分支、`values` 里对 `onReadTodo` / `onSaveTodo` 的依赖全部删除；`projects/pages.js` 改传 `onOpenTaskDetail`。
- **样式**：`projects/view/theme.js` 增 `.vibe-wb-row--todo` / `.vibe-wb-row-main`（hover / active / focus-visible，
  reduced-motion 分支带上）与 `.vibe-overlay-card--detail`；`tasks/view/theme.js` 增弹层内抽屉复位规则。
- **探针**：主页「查看 → 主页弹层」用例改写为「点行 → `kind=task-detail` + `size=detail` + 复用 `data-vibe-task-drawer`」，
  并断言待复核组不再有第二个入口；新增「11.6 主页待办 → 任务详情弹层」一节（快动作不开弹层 / 保存只提交 `patch.title`
  且不关弹层 / 状态下拉 move / 交给 DSH + 打开会话 / 删除切「已删除」再恢复 / 弹层期间主页轮询让路、关掉即恢复）。
  host 探针零改动（数据面没动）。
- **台账 / 文档**：新增 `tasks-detail-overlay` 单元，`tasks-board-detail`（guard 改为「看板 + 弹层共用」）、
  `projects-client-views`、`client-composition-root` 的 `updatedIn` 提到 0.58.0；`structure.md` §2 补 `task-detail-panel`；
  决策 **D56**；README 横幅 + 版本历史（最老一条 v0.51.0 移入 `changelog.md`）；roadmap R-74 → ✅、R-68 移档。
- **与提案的偏差**：①提案写「`task-detail.js` 字段与布局不改」——实施时发现 `TaskDetail` 的 `aside` 自带 `role="dialog"`，
  嵌进 `OverlayDialog`（卡片本身已是 `aria-modal` 的 dialog）会变成两层对话框，于是加了一个**可选** `role` prop
  （默认仍是 `dialog`，弹层里传 `form`）；字段、布局、`data-vibe-task-drawer` 钩子一个没动。
  ②「弹层打开时主页轮询暂停」的断言改成读代理层的 `workbenchFetchCalls` 计数——`fetchForProbe` 自己回答
  `WORKBENCH_URL`，各节自己的桩看不到这条请求（原计划的写法会恒等于 0）。
- **v0.58.1 修复（发布后实机事故）**：点待办后整块工作台面板变空白、刷新才回来——`taskDraftOf` 对
  「只有待办投影四字段的种子任务」调 `labels.join` 抛异常，宿主 slot 错误边界把面板渲染成空 div。
  修法：①种子先 `normalizeTask` 再交给 `openTask`（`detail.task` 永远完整）；②`taskDraftOf` 防御式取值；
  ③草稿两步同步（种子先画标题，详情回来且用户没改过再换完整值）。探针补两条回归（慢网首帧 + 种子草稿）。
  教训记在这里：**探针的假 fetch 太快，掩盖了「首帧只有种子」这一真实时序**——涉及异步到达的本地状态，
  断言里必须显式造出「数据还没回来」的那一帧。
- **遗留**：无功能遗留。实机验收需**重启该 profile 的 GUI**（只改了 client 与产物）：点待办行开弹层 → 改标题 / 优先级 /
  标签 → 保存 → 关弹层看主页同步；点「转就绪」快动作不弹层；删除后弹层里恢复；窄屏下弹层自适应。
