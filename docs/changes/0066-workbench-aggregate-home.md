---
status: done              # draft | approved | done | rejected
created: 2026-11-14
approved: 2026-11-14      # 用户选定路径 A（四问：A / A / A / 不做）
scope: src/client/capabilities/projects, src/client/capabilities/tasks, src/client/app.js, src/client/kernel, src/host/capabilities/projects, src/host/kernel/session.js, scripts/probe-host.mjs, scripts/probe-client.mjs, .vibe-studio/sketch
requires: R-70           # 对应 docs/roadmap.md 的需求编号
issue: 工作台按项目分页（看板 → 项目工作台 → 功能图 / 设置）与左栏「任务」入口，把同一批信息拆成多个入口；用户要的是跨项目一屏：待办 + 正在运行的会话（点击跳会话），其余子页收成弹层
---

# 0066 工作台合成单页：跨项目待办 + 运行中会话（去掉项目子页）

> 关联需求：[R-70](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 设计真源（先于代码落盘）：[`vibe-studio-workbench.html`](../../.vibe-studio/sketch/vibe-studio-workbench.html)（主页）·
> [`vibe-studio-workbench--new.html`](../../.vibe-studio/sketch/vibe-studio-workbench--new.html)（新建弹层）·
> [`vibe-studio-workbench--project.html`](../../.vibe-studio/sketch/vibe-studio-workbench--project.html)（项目详情弹层）
> 视觉判据：[design.md](../../src/assets/skills/project-ui/references/design.md) · 行为先查：[review.md](../../src/assets/skills/project-ui/references/review.md)
> 前序：[0014](0014-project-detail-page.md)（项目详情）· [0022](0022-project-workspace.md)（项目工作台）· [0035](0035-todo-task-projection.md)（待办 = 任务投影）

## 1. 背景与问题

**用户标注**（`.vibe-studio/sketch/vibe-studio-workbench.annotations.json`，已按标注改稿）：

- `a-1`：「全面重做这个页面……工作台不再区分项目，显示所有信息：待办事项 + 正在运行的项目会话（点击跳会话）；
  原本的子页面去掉，全部显示在这个主页。」
- 后续两轮：「界面比例固定 16:9 左右」「待办放右侧、左侧放其他内容」→ 现状稿 = 1280×720 两栏；
  创建 / 纳管合成一个「新建」弹层，项目详情做成弹层。

**现状结构**（可直接复核）：

| 面 | 位置 | 现状 |
|---|---|---|
| 左栏入口 | [`app.js`](../../src/client/app.js) | 两块座位：工作台（`PANEL_KEY`）与任务（`TASKS_PANEL_KEY`）各一个入口 |
| 工作台页面表 | [`projects/pages.js`](../../src/client/capabilities/projects/pages.js) | `home` / `create` / `adopt` / `workspace` / `modules` / `settings` 六页，靠切页跳转 |
| 任务页 | [`tasks/pages.js`](../../src/client/capabilities/tasks/pages.js) | 独立 main 面板（五列看板 + 拖拽 + 筛选 + 详情抽屉） |
| 待办口径 | [`projects/controller/operations.js`](../../src/host/capabilities/projects/controller/operations.js) | `todosOf()` **按单个项目**读任务库投影（`buildProjectTodos`），只在项目详情里出现 |
| 运行中会话 | [`kernel/session.js`](../../src/host/kernel/session.js) | `listSessions()` 只归一 `sessionId / running / cwd`，**只给任务调度对账用，没有对外面** |
| 跳会话 | [`app.js`](../../src/client/app.js) | `openSession` 已由组合根从宿主服务注入（创建向导在用） |

**为什么现在做**：R-67（重画插件自身界面）的页面稿已经按新信息架构落盘，代码侧仍是旧结构；
再往后画设置 / 功能图稿会继续对着一个要拆掉的页面框架画，返工成本只会更大。

## 2. 目标与非目标

**目标**

1. **单页**：工作台只剩一个主页（设计视图 1280×720）。左栏 = 正在运行的会话 + 全部项目；右栏 = 跨项目待办
   （待办 / 待复核 / 就绪 分组，进行中 / 已完成折叠成一行摘要）。
2. **去项目维度**：不再有「点项目 → 项目工作台」的页面跳转；项目详情、新建（含纳管）、设置、任务详情都走弹层。
3. **运行中会话**：被管理项目路径下的 running 会话，按最近活动倒序；点行 → `openSession(sessionId)`。
4. **主页取代任务面板**：去掉左栏「任务」入口，看板以分组列表 + 行内动作（转就绪 / 查看 / 派单）+「新建任务」收进主页。
5. **口径不变**：待办仍是任务库投影（R-35 口径），只是从「按项目」改成「跨项目聚合」，每行带项目名。
6. **零行为回归**：创建 / 纳管 / 项目详情 / 应用计划 / 任务写操作的既有契约（路由、信封、错误码、`revision` 并发）不动。

**非目标**

- 不做会话详情 / 历史 / 中断：只列 `running`，点行交给宿主会话界面。
- 本轮不画也不做「设置」「功能图」弹层稿（`--project` 稿里只留入口按钮）；它们各自另立小提案。
- 不动任务库数据模型、不动自动派单调度、不动 sketches 画布与旁注协议。
- 不保留五列看板的拖拽、列筛选、拖拽高亮（是否降级见 §9 待决）。
- 不引入新依赖，不新增 capability。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | **是（新增一处口径）** | 「会话 cwd → 项目归属」「跨项目待办聚合」只在 host `operations` / 新纯函数 model 一处实现；client 只渲染，不重算归属与排序 |
| INV-2 双半身单向契约 | 否 | 新读面走 canonical 路由 `<ROUTE_BASE>/projects/workbench`；client 只经 `requestEnvelope` 与注入的 `openSession`，不碰文件 / 进程 |
| INV-3 永不 crash boot | 是（需显式降级） | 会话服务缺失 → `sessions: []` + `sessionsError`；任务读面缺失 → `todosError`（沿用现有 `todosOf` 口径）；两处失败都不影响项目清单 |
| INV-4 零外部运行时依赖 | 否 | 只用 `node:` 内置与现有 kernel 机制 |
| INV-5 副作用只在用户点击后 | 否（读面只读） | 「刷新 / 轮询」只读；跳会话是用户点击；弹层里的写操作仍要确认后落盘 |
| INV-6 长任务不阻塞 | 否 | 读面是短查询；不新建 job |
| INV-7 面板与工具共用 operation 层 | 是（新 operation 先只给面板） | `workbench` 作为 projects 的 operation 注册；agent 工具暂不接（能力工具已有 `R-13` 在排） |
| INV-8 文档与代码同变更 | 是 | 同变更更新 README 版本历史、roadmap（R-70 → ✅）、本提案实施记录、`docs/sketches.md`（页面清单） |
| INV-9 先提案后代码 | 是 | 本提案即产物；选路并 `approved` 前不动 `src/` |
| INV-10 项目锚点 | 否 | 仍然只认 `vibe-studio.json`；聚合清单复用现有 `projects()` |
| 红线 R-A ~ R-K | 无 | 不复制校验 / 不在 client 跑子进程 / 不加依赖 / 不只跑 `node --check` |

## 4. 实现路径调研（≥ 2 条，先问用户选哪条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）host 聚合** | projects 能力加 `workbench` 读面（`operations.workbench()`：复用 `projects()` 清单 + `readTasks({})` 全量 + `createSessionBridge().listSessions()` 过滤 cwd 归属）；client 新 `WorkbenchPanel` 只渲染 | host 1 个 operation + 1 个 model 纯函数 + client 1 视图 / 1 viewmodel + 页面表 / 座位调整 + 探针 | 每次刷新要拉全量任务与会话清单（5s 轮询可接受，超过上限给 hidden）；会话行标题宿主不返回（见 §9） | **推荐**：口径单一、host 探针可覆盖、与 `todosOf()` 同源 |
| B client 聚合 | client 注入 `sessions` 服务（`sessions.list.getSnapshot()` 已有先例：`sketches/viewmodel/use-ui-canvas.js`）过滤 running，再逐项目读待办 | 只改 client（app.js 注入 + 新视图 + 循环请求） | 口径散在 client、host 探针覆盖不到；N 个项目 = N 次读面；与 INV-1 精神相悖 | 不推荐（仅在 A 的 host 读面无法落地时兜底） |
| C 新 workbench 能力 | 新建 `capabilities/workbench`（聚合 projects / tasks / sessions），projects 保留管理页 | 新能力纵切 + 座位 + 路由 + 探针；与现有 projects 读写面重复 | 两套入口 / 术语，触发 capability 拆分阈值；收益与 A 相同 | 不推荐（过度设计） |

> 写完这段**停下来等选路**：默认推荐 A，选 B / C 请说明理由。

## 5. 改动清单（按路径 A）

| 文件 | 改动 |
|---|---|
| `src/host/kernel/session.js` | `listSessions()` 归一化补 `updatedAt`（缺失给 `''`，不改变既有调用方语义） |
| `src/host/capabilities/projects/controller/operations.js` | 新增 `workbench()`：项目清单 + 跨项目待办 + 运行中会话（全部经注入的 `readTasks` / 会话桥） |
| `src/host/capabilities/projects/model/workbench.js`（新） | 纯函数：cwd → 项目归属（等于根或 `根/` 前缀）、待办按状态分组与条数上限、会话排序 / 上限；不读文件 |
| `src/host/capabilities/projects/index.js` | 注册 `{ id: 'workbench', method: 'GET', path: '/workbench' }` |
| `src/host/capabilities/projects/controller/handlers.js` | `workbench` handler（信封与错误码沿用现有约定） |
| `src/client/capabilities/projects/view/workbench-panel.js`（新） | 主页两栏视图：待办（分组 + 折叠 + 行内动作）、运行中（整行按钮）、全部项目（整行按钮） |
| `src/client/capabilities/projects/viewmodel/use-workbench.js`（新） | 读面拉取 / 刷新 / 5s 可见性轮询 / 错误与空态；弹层开关状态 |
| `src/client/capabilities/projects/model/workbench.js`（新） | 读面归一（缺字段降级）、展示名与相对时间（`updatedAt` → 「X 分钟前」） |
| `src/client/capabilities/projects/pages.js` | 页面表收缩为 `home` 一页；`PAGE_CREATE / ADOPT / WORKSPACE / MODULES / SETTINGS` 改由弹层状态承载 |
| `src/client/app.js` | 新增弹层状态（`new` / `project` / `settings` / `modules` / `task`）与弹层壳渲染；移除 `TASKS_PANEL_KEY` 座位注册；任务动作沿用既有注入（`createTodo` / `readTodo` / `saveTodo`） |
| `src/client/capabilities/tasks/pages.js` | 去页面与座位注册；`use-tasks` / 组件保留给弹层与主页待办复用（经组合根接线，能力之间仍零 import） |
| `.vibe-studio/sketch/*` | 已落盘（主页 + 新建弹层 + 项目详情弹层），本提案不改稿；设置 / 功能图弹层稿另立 |
| `scripts/probe-host.mjs` | 新读面形状 / 会话 cwd 归属 / 上限 / 缺服务降级 |
| `scripts/probe-client.mjs` | 主页两栏渲染 / 点会话调 `openSession` / 弹层开关与焦点 / 任务入口已移除 / 空态与错误态 |

## 6. 行为变化

- 左栏少一个入口（「任务」并入工作台）；工作台不再按项目切页，项目行点开是弹层。
- 主页首屏 = 跨项目待办 + 正在运行的会话（含项目名与相对时间）。
- 新建 / 纳管从两个子页变成一个弹层（切换只需一次点击）。
- 五列看板的拖拽、列筛选、拖拽高亮不再出现（除非 §9 选择收进「任务」弹层）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 会话行拿不到标题（kernel 归一后只有 `sessionId / running / cwd`，本提案只补 `updatedAt`） | 行文案退化（目录名 / 短 id），观感低于设计稿 | 按 §9 选退化口径；不改数据契约即可回退文案 |
| 全量任务 + 会话清单过重 | 首屏慢、轮询压力 | 读面加条数上限与 `hidden` 计数；轮询间隔可配 |
| 弹层化改动面大（五个页面变弹层） | 回归点多，易漏接线（`pageProps` 漏传 = 按钮没反应） | 按页面逐步迁：先主页 + 新建 + 项目详情，设置 / 功能图后置 |
| 任务看板能力被删 → 用户少了拖拽 / 筛选 | 交互回退 | §9 选「收进任务弹层」可保留；否则整提案 revert |
| cwd 归属判定（子目录会话）口径 | 会话可能不显示或误归项目 | 只认「等于项目根」与「根 + 分隔符前缀」；探针覆盖两种 |

## 8. 验证

- `pnpm check` 全绿（client / host 探针、文档闸门、台账）。
- host 探针：读面缺会话服务 / 缺任务读面时的降级字段；子目录 cwd 归属；条数上限与排序。
- client 探针：主页 DOM（待办分组 / 运行中 / 全部项目）；点会话行调用注入的 `openSession`；弹层打开后焦点落弹层、关闭还原；
  左栏不再注册任务面板；空态 / 读失败文案。
- 实机（装 profile、**需重启该 profile 的 GUI**）：打开工作台 → 点会话跳转 → 点项目开详情弹层 → 新建弹层走「生成计划 → 预览」；
  窄屏（<1024）折单列；关动效后仍可读。

## 9. 需要你拍板

- [x] 选哪条实现路径：**A**（host 聚合读面）。
- [x] **任务面板去掉后，五列看板的交互**：**A**（只留主页分组列表 + 行内动作 + 任务弹层；拖拽 / 筛选下线）。
- [x] **会话行显示什么**：**A**（项目名 + cwd 目录名 +「X 分钟前」，宿主不返回标题不硬造）。
- [x] 设置 / 功能图弹层：**不做新稿**（本轮不做新设计；实现上保留为最小弹层壳，避免 MCP / 功能图入口断掉）。

## 10. 实施记录

**已按路径 A 落地（v0.54.0）**。

- host：`GET /projects/workbench`（`projects/index.js` 路由 → `handlers.workbench` → `operations.workbench`）；
  聚合口径在 `projects/model/workbench.js`（`projectOfCwd` / `buildWorkbench`，待办每组上限 30、会话 50 + `hidden` 计数）；
  `kernel/session.js` 的 `listSessions()` 归一化补 `updatedAt`。缺会话服务 / 任务读面 → 空清单 + `todosError` / `sessionsError`，不 crash。
- client：新增 `model/workbench.js`（读面归一 + 相对时间 + 目录名）、`viewmodel/use-workbench.js`（加载 / 刷新 / 5s 可见性轮询）、
  `view/workbench-panel.js`（两栏 + 折叠组 + 行内动作 + 就地新建 + 任务弹层）；`pages.js` 收缩为只注册 `home`；
  `app.js` 用弹层状态承载创建 / 纳管 / 项目详情 / 功能图 / 设置（`OverlayDialog`，点遮罩或 Esc 关闭），移除任务面板座位与看板视图。
- 偏差：设置 / 功能图**没有新设计稿**（按 §9 第 4 条），但为了不让 MCP 分配与功能图入口断掉，用同一个弹层壳**直接复用现有面板组件**；
  看板交互（拖拽换列 / 列筛选 / 详情抽屉里的派单进度条）随独立看板下线，任务库数据面与自动派单调度不变。
- 验证：`pnpm check` 全绿；host 探针新增「工作台主页读面」一节（清单 / 待办聚合 / 会话归属与排序 / 缺服务降级）；
  client 探针重写主页渲染与弹层流程，退役看板用例。实机需重启该 profile 的 GUI（host + client 都变了）。
