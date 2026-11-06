---
status: done
created: 2026-11-06
approved: 2026-11-06
scope: src/host/capabilities/projects/model/todos.js, src/client/capabilities/projects, src/client/app.js, scripts/probe-host.mjs, scripts/probe-client.mjs, docs/
requires: R-33
issue: 工作台「待办」块加「新建待办」按钮，点开就地记一条待办并自动绑定当前项目——待办存哪里、清单口径怎么扩，需要先定路径
---

# 0033 工作台「新建待办」快捷录入（绑定当前项目）

> 关联需求：[R-33](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 用户原话（2026-11-06，v0.24.1 布局验收后）：「我还想给这个待办卡片添加一个按钮，用来创建新待办，自动绑定当前项目」。

## 1. 背景与问题

**现状：待办只是三类事实的聚合读面，没有「用户自己记的待办」这个来源。**

- 待办口径只在 host 一处：`buildProjectTodos`（`src/host/capabilities/projects/model/todos.js:63`）把
  **任务（只收 review / ready）**（`:25-42`，过滤在 `:35`）、**状态库未决决策**（`:45`）与**补齐差异**
  （`write > 0`）拼成固定顺序清单，`counts` 也是这四类（`:72`）。
- 读面经组合根注入 `readTasks`（`src/index.js:155`）→ `operations.list({ project })`（`todosOf`：
  `src/host/capabilities/projects/controller/operations.js:96-110`，`list` 本身支持按项目过滤：
  `src/host/capabilities/tasks/controller/operations.js:164-187`）。
- client 侧待办块是**纯展示**（`WorkspaceTodos`，`src/client/capabilities/projects/view/workspace-panel.js:179-203`），
  徽标 / 文案按 `kind` 三分支（`src/client/capabilities/projects/model/project-status.js:114-124`）；
  页面 props 由组合根装配（`src/client/app.js:171-190`），经 `pages.js` 显式中转（`onModules` 曾漏传，v0.23.4）。

**问题**：用户看着待办块想补一条自己的事，当前只能——

1. 切到左栏「任务」面板 → 在 5 列看板的「待办（backlog）」列新建一张卡；或者
2. 什么都不做（因为工作台没有入口）。

而且即使建在 backlog，**工作台待办里也看不到它**：聚合只收 review / ready。于是两个面板都叫「待办」，
含义却对不上：任务面板的「待办」列是用户自己记的事，工作台的「待办」块是「需要你处理的三类事实」。

**任务能力其实已经具备复用条件**（见 §4 路径 A）：

- `statusGroup` 枚举含 `backlog`，且任务面板该列的中文就叫「待办」（`src/client/capabilities/tasks/constants.js:53-70`）；
- create 支持 `projectPath`（绝对路径，host 归一化：`src/host/capabilities/tasks/model/task.js:209-218`）与
  `clientToken` 幂等（`create`：`src/host/capabilities/tasks/controller/operations.js:197-208`）；
- **自动派单只挑 ready**（`src/host/capabilities/tasks/controller/dispatcher.js:160-172`）——建在 backlog 的
  待办不会被立刻派给 DSH；
- 任务库是本机库（`<DSH_HOME>/storages/.../tasks.v1.json`，D27），**不写用户项目目录**，与 INV-5 的
  「项目目录写盘须预览 + 确认」不冲突。

## 2. 目标与非目标

**目标**（以路径 A 为基线）：

- 待办块头部出现「**+ 新建待办**」按钮；点击后**就地**展开一行输入（标题），回车或点确认即提交；
- 新待办自动带上 `projectPath = 当前项目绝对路径`（不需要用户再选项目）；
- 提交成功后**就地刷新**工作台详情，新待办立刻出现在同一块清单里；
- 新待办**不会**自动派给 DSH（它落在 backlog；要派单仍由用户拖到「就绪」或点「交给 DSH」）；
- 只有用户点击才写（INV-5），写入仍是本机任务库（D27），不新增存储、不写项目目录。

**非目标**：

- 不做截止日期 / 优先级 / 标签 / 子任务（后续可另开 `R-`）；
- 不在项目目录里新建第二份待办台账（路径 C 的否决理由见 §4）；
- 不在工作台里做完整任务编辑器（正文 / 状态 / 删除仍回任务面板）；
- 不改任务面板的交互与自动派单规则（D28 不动）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 标题必填 / 长度只由 host `createTaskRecord` 校验；client 只判「有没有填」 |
| INV-2 双半身单向契约 | 是 | client 只经既有 canonical 路由 `POST /tasks/operations/create`，零新增路由 / 字段协议 |
| INV-3 永不 crash boot | 是 | 提交失败只提示 host 文案，不白屏；缺 tasks 读面时待办照旧降级（现状） |
| INV-4 零外部运行时依赖 | 否 | 不新增依赖，`lib/` 仍自包含 |
| INV-5 副作用只在用户点击后 | 是 | 仅点击「确认」后写；写本机任务库、不写项目目录；无后台写入 |
| INV-6 长任务不阻塞 | 否 | 任务 CRUD 是同步短写（D27），不进 job 表 |
| INV-7 面板与工具共用 operation 层 | 是 | 复用 tasks 的 create operation，不新增第二套创建逻辑 |
| INV-8 文档与代码同变更 | 是 | README / roadmap / mainline（D30 口径）/ 台账同变更更新 |
| INV-9 先提案后代码 | 是 | 本提案即其产物 |
| 红线 R-A ~ R-H | 无 | 不复制脚手架规则、不新增依赖、不在后台写盘、不阻塞、不堆入口 |

另：**D30 的待办口径会变**（新增 backlog 来源），实施时同变更更新 D30 并注明日期与理由；
**D27 的任务库归属 / 状态组不变**，backlog 本来就在枚举里，本提案只是把它接进聚合读面。

## 4. 实现路径调研（先选路，选前不动代码）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | 「＋ 新建待办」→ 组合根注入 `onCreateTodo` → `createTask({ title, statusGroup:'backlog', projectPath: detail.path, clientToken })`（复用 `tasks/model/task-api.js:47`）→ 成功 `detail.reload()`；host `todos.js` 增加 backlog 桶（`kind:'task'`, `statusGroup:'backlog'`），排序 **backlog → review → ready → decision → diff**，`counts` 增量 `todo` | host 1 文件（~20 行）+ client 4 文件（composer UI / 页面中转 / 组合根实现 / 徽标文案）+ 两个探针 | 中。清单会随 backlog 增多（建议上限 20 + 「其余 N 条在任务面板」提示）。**语义最顺：新建待办 = 任务看板「待办」列的一张卡，单一台账（D27），且 backlog 不会被自动派单** | ✅ 推荐 |
| B | 按钮直接建 **ready** 任务，零 host 改动（聚合已收 ready） | client 1-2 文件 | 低代码量，但**默认开启的自动派单会立刻为它建会话并开跑**（D28 / `dispatcher.js:160-172`）——「记一条待办」变成「让 AI 马上做」；要绕开就得改派单或默认值，反而更大 | ❌ 不推荐 |
| C | 项目内 `.vibe-studio/todos.json`（人维护、插件写），host 新增读写路由 + 聚合合并 | host 新存储 / 新路由 / 写盘授权 + client 读写 + 文档 | 最大。需要给 INV-5 新增「插件写项目目录」例外，并解释「第二份待办台账」与 D27 的取舍冲突（并发 / 覆盖 / 预览口径都要另立规则）。收益是待办随项目走、可进 git、团队可见 | ⏸ 除非你明确要「待办进 git」 |
| D | 只做快捷入口：按钮跳到任务面板「待办」列并预填项目 | client 1 文件 | 最小，但用户仍要换面板操作，且新建的 backlog 卡在工作台待办里**看不到**（要 A 的聚合扩展才闭环）——只解决一半 | ⏸ 可作为 A 的退化版 |

> 三条路径的本机现状证据：任务 create 契约（`src/host/capabilities/tasks/controller/operations.js:197-220`）、
> backlog 列名（`src/client/capabilities/tasks/constants.js:53`）、自动派单过滤（`dispatcher.js:168`）。

## 5. 改动清单（以路径 A 为准）

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/projects/model/todos.js` | 新增 backlog 桶 + 固定排序（最前）+ `counts.todo`；可选 `maxTodos`（默认 20）截断，超出不静默丢：返回 `hidden` 计数供 UI 说明 |
| `src/client/capabilities/projects/view/workspace-panel.js` | 待办块头加「＋ 新建待办」按钮；就地 composer（`useState`：输入 / 提交中 / 错误）；空标题不发请求；成功后 `detail.reload()` |
| `src/client/capabilities/projects/pages.js` | 把组合根的 `onCreateTodo` 中转给 `WorkspacePanel`（接线纪律：漏传 = 按钮点了没反应） |
| `src/client/app.js` | 组合根实现 `onCreateTodo`：调 tasks 的 `createTask`（能力之间仍零 import，只经组合根）；`clientToken` 每次提交现生成 |
| `src/client/capabilities/projects/model/project-status.js` | `todoMetaOf` 增加 backlog 分支：徽标「待办」/ 去处提示「在「任务」面板继续编辑或派单」 |
| `src/client/capabilities/projects/view/theme.js` | composer 行 / 按钮样式（复用 `vibe-*` + DSH 令牌，不写死颜色） |
| `scripts/probe-host.mjs` | 第 16 节：backlog 进待办且排最前、done / cancelled / 已删不进、缺任务读面照旧降级、上限截断 |
| `scripts/probe-client.mjs` | 第 21 节：按钮存在 → 点击出现输入 → 空标题不发请求 → 提交发 POST create（body 含 title / statusGroup / projectPath / clientToken）→ 成功后重拉并出现 → 失败显示文案；页面注册表路径可点（v0.23.4 教训） |
| `README.md` / `docs/mainline.md`（D30 + 验收）/ `docs/roadmap.md` / `docs/modules/index.json` | 行为、口径、台账（`workspace-read` / `projects-client-views` / `projects-client-pages` / `projects-workspace` / `client-composition-root`） |

## 6. 行为变化

- **用户可见**：待办块多一个「＋ 新建待办」按钮；新建的待办以「待办」徽标出现在清单最前，带「在「任务」面板继续编辑或派单」提示；
  任务面板「待办」列同时出现同一张卡（两个入口同一份数据，不建第二份台账）。
- **口径变化**：`GET /projects/item` 的 `todos.items` 多一种 `kind:'task'` + `statusGroup:'backlog'` 条目，
  `todos.counts` 增加 `todo`；`items` 排序变为 backlog → review → ready → decision → diff（**与旧顺序的 review / ready / decision / diff 相对次序不变**，只是前面多一组）。
- **兼容性**：字段是增量，旧 client 忽略 `counts.todo` 不受影响；不新增路由、不改任务创建契约、不改 D28 派单规则。
- **不写项目目录**：任务库仍在本机 `<DSH_HOME>/storages/...`（D27）；项目内 `.vibe-studio/` 仍只有 AI 维护的两份文件（D30 / D34）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 待办清单被 backlog 撑长 | 工作台右栏变长；注意力被稀释 | 上限 20（A 默认）+「其余 N 条在任务面板」提示；host 侧 `maxTodos` 可调 |
| 组合根 / pages 漏接 | 按钮点了没反应（v0.23.4 同型事故） | 探针从**页面注册表路径**渲染并真点按钮、断言发出 POST |
| 用户误以为建待办=派活 | 语义误解 | 徽标「待办」+ 提示「在任务面板派单」；不自动派单（backlog 不被 dispatcher 选中） |
| 两个面板数据不同步 | 工作台刷新后一致；任务面板切页重新拉取 | 说明「刷新即最新」；不引入第二份缓存 |
| 多端并发写任务库 | D27 既有 revision / clientToken 机制覆盖；本功能只做 create | 复用既有契约，不新增写路径 |

回滚：host 端把 backlog 桶去掉即恢复旧清单；client 端去掉按钮 / composer 即恢复展示态；两处都不涉及存储迁移。

## 8. 验证

**自动化**（`pnpm check`）：

- host 第 16 节：backlog 任务进 `todos.items`（`kind:'task'`、`statusGroup:'backlog'`，排在最前）；
  done / cancelled / 软删任务不进；`counts.todo` 正确；缺 `readTasks` 时仍只降级任务项；
  上限截断时 `hidden > 0`。
- client 第 21 节：待办块有「＋ 新建待办」；点击出现输入框；空标题只提示、不发请求；
  提交发 `POST /tasks/operations/create`，body 含 `title` / `statusGroup:'backlog'` / `projectPath` / `clientToken`；
  成功后重新拉取详情并出现新条目；host 400 / 503 时显示 host 文案且不白屏；
  从页面注册表渲染也能点到（`onCreateTodo` 中转没漏）。

**手动**（重启该 profile 的 GUI 后）：

1. 工作台 → 待办块 → 点「＋ 新建待办」→ 输入「补一版 README」→ 回车；
2. 右栏清单最前出现「待办 · 补一版 README」，提示指向任务面板；
3. 左栏「任务」→「待办」列看到同一张卡；拖到「就绪」后才会进入派单队列（验证「新建 ≠ 派活」）；
4. 回到工作台刷新 → 该卡从 backlog 组消失、以「就绪」出现在待办里。

**验收标准**（可判定）：三条手动步骤全部符合；探针全绿；`git status` 无未同步文档。

## 9. 需要你拍板（已拍板）

- [x] **选哪条路径**：2026-11-06 用户选 **A**（复用任务 backlog + 待办聚合增补 backlog）
- [x] 新待办在清单里的位置：**最前**（按提案默认）
- [x] 徽标文案：复用任务面板列名「**待办**」（按提案默认）
- [x] 是否要上限：**20 条** + 「其余 N 条在任务面板」提示（按提案默认）
- [x] 录入范围：**只标题、回车即存**（按提案默认）

## 10. 实施记录

**实际改动**（2026-11-06，v0.25.0）：

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/projects/model/todos.js` | `taskItemsOf` 增 backlog 桶；`buildProjectTodos` 增 `backlogLimit`（默认 20，非法值回落）、`counts.todo`、`hidden`；排序 backlog → review → ready → decision → diff |
| `src/client/capabilities/projects/view/workspace-panel.js` | 待办块头「＋ 新建待办」+ 行内 composer（`useState` 四态；空标题只提示；成功后 `reload`）；超出上限时「还有 N 条待办没展示」提示 |
| `src/client/capabilities/projects/model/project-status.js` | `normalizeProjectTodos` 带出 `counts.todo` / `hidden`；`todoMetaOf` 增 backlog 分支（徽标「待办」/ 去处提示「在「任务」面板继续编辑或派单」） |
| `src/client/capabilities/projects/pages.js` | `onCreateTodo` 中转（接线纪律） |
| `src/client/app.js` | 组合根实现 `onCreateTodo`：调 tasks `createTask`（`statusGroup:'backlog'` + `projectPath` + `clientToken`），能力之间仍零 import |
| `src/client/capabilities/projects/view/theme.js` | composer / 按钮组 / 超出提示样式（`vibe-*` + DSH 令牌） |
| `scripts/probe-host.mjs` | 第 16 节：backlog 进待办且排最前；上限只截断展示（`counts.todo` 真实数 + `hidden`）；软删 / 完成 / 取消不进 |
| `scripts/probe-client.mjs` | 第 21 节：模型归一化（backlog 徽标 / `counts.todo` / `hidden`）；「＋ 新建待办」→ 空标题不发请求 → 回车 POST create（title / backlog / 当前项目 / clientToken）→ 成功重拉并收起 → 失败保留表单并显示 host 文案 → 超出上限提示 |
| `README.md` / `docs/mainline.md`（D30 + 验收）/ `docs/roadmap.md` / `docs/changes/README.md` / `docs/modules/index.json` | 行为、口径、需求状态、台账 |

**验证**：`pnpm check` 全绿（host 121 / client 170 项断言；文档 / 台账闸门通过）。**与提案的偏差**：无（范围、默认值、排序均按 §4 路径 A 与 §9 默认值）。
**遗留**：实机验收待**重启该 profile 的 GUI** 后按 §8 手动步骤走查（新建 → 任务面板同卡 → 拖到就绪才会进派单队列）。host 的待办聚合读面变了，只刷新页面会拿到旧口径（新建的 backlog 不会出现在工作台清单里）。
