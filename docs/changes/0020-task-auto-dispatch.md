---
status: done
created: 2026-11-05
approved: 2026-11-05
scope: src/host/kernel, src/host/capabilities/{projects,tasks}, src/client/capabilities/tasks, src/client/app.js, src/index.js, scripts, docs
requires: R-26
issue: 任务看板缺少「就绪任务自动交给 DSH 会话实现、结束后回流待复核」的调度能力
---

# 0020 任务自动派单与复核回流（R-26）

> 关联需求：[R-26](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 前置提案：[0013](0013-session-handover.md)（会话交接）· [0016](0016-capability-kernel-p0.md)（内核接缝）· [0017](0017-task-board-p1.md)（任务看板）· [0019](0019-task-drag-and-drop.md)（拖拽改状态）

## 0. 结论摘要

- **路径 A**：host 侧调度器（`api-session/status` + `session/event` 事件为主，30s 轮询对账兜底），配一个手动「立即派单」入口。用户 2026-11-05「按你默认的来」已选路。
- **队列 = 「就绪」列**：把任务拖进「就绪」即视为纳入派单队列；「待办」是未整理池，不自动派发。
- **并发上限 = 3**（`maxRunningSessions`，1..10，默认 3），只统计**本插件派单**且仍在运行的会话；同一项目同时最多 1 个。
- **派单** = `kernel/session.js` 建会话（cwd = 任务 `projectPath`）+ 投递结构化简报 → 任务转「进行中」、`sessionIds` 追加、活动留痕。
- **完成回流** = 该会话首个 `turn/end`（或 `api-session/status` 转 false，或对账补偿）→ 任务自动转「待复核」；`reason.kind` 记进活动；「已完成」仍由人工确认。
- **零数据迁移**（复用 `sessionIds`，`schema` 仍 1）；tasks 路由 7 → 9（`handoff` / `dispatch`），插件总路由 17 → 19；版本 **v0.17.0**。

## 1. 背景与问题

v0.16.2 的任务看板已经能建 / 改 / 拖 / 软删 / 恢复，但「谁来做」仍然全靠人：卡片只是待办清单，没有任何把任务真正推进给 DSH 的通道。

同类能力已有单向先例：R-11 会话交接（[0013](0013-session-handover.md)）在项目初始化**结束后**创建会话并把结果交给人；本提案要的是反方向——**把活交出去**，而且要能连续、有上限地交。

2026-11-05 用户口述需求（原文）：「我的想法是插件监测就绪、进行中的内容，如果正在进行的会话数量没有超过设定值（默认为3）插件就会将待办事项交给一个新会话来实现，同时将任务转为进行中，执行完毕之后任务会转到待复核，由用户手动确认是否完成」。

缺口拆开是四件事：

1. **调度**：谁在什么条件下派单、派哪一张、并发怎么算；
2. **投递**：会话建在哪里、首条消息说什么、失败怎么退；
3. **回写**：怎么知道「跑完了」，以及跑完之后任务落在哪一列；
4. **可见性**：看板要能看见「派单中 N/M」、暂停、以及每张卡对应的会话。

## 2. 目标与非目标

**目标**

1. 任务进入「就绪」后，在并发上限内自动创建 DSH 会话、投递任务简报，任务转「进行中」并记录 `sessionIds`。
2. 并发上限可配置（默认 3），同一项目同时最多 1 个派单会话；可全局暂停 / 继续。
3. 会话首个轮次结束后，任务自动转「待复核」，活动时间线记录结束原因（completed / error / aborted / …）。
4. 提供手动「立即派单」：用户可以对任意未删除任务点一下派单，不受队列状态组限制（仍受并发上限约束）。
5. 看板可见：页头派单计数与暂停按钮、卡片「已派单」标记、抽屉里当前会话与「打开会话」。
6. 缺服务 / 异常一律降级：没有会话服务时任务留在「就绪」、界面说明原因，绝不 crash boot。

**非目标（本期明确不做）**

- 不做 agent 工具反向更新任务（会话自己改状态 / 留言）→ 另开 `R-27`；
- 不做会话终止 / 超时强杀（DSH 未向插件暴露终止接口，本期按「只标注已运行时长」处理）；
- 不做队列持久化（派单队列就是「就绪」列，本身已在任务库里）；
- 不做多项目共享额度 / 按标签分组并发；
- 不做自定义列、不做跨 profile 调度；
- 不把派单放进 job 表（D27：任务 CRUD 是同步短写；长任务在 DSH 会话里，不在插件进程里）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（受控） | 任务简报只在 `tasks/model/task-brief.js` 一份；派单状态推进只在 `tasks/model/task.js` 一份；client 只展示、不拼文案、不重写校验 |
| INV-2 双半身单向契约 | 是 | client 只走 canonical 路由（`/tasks/operations/handoff`、`/tasks/operations/dispatch`）与注入的 `uiWorkspace.openSession`；host 只用 `node:` 内置与 `ctx` 服务 |
| INV-3 永不 crash boot | 是 | 调度器 tick / 事件回调 / 对账全部捕获异常只 warn；缺 `sessionController` 不派单、不留脏状态 |
| INV-4 零外部运行时依赖 | 否 | 不新增依赖；`setInterval` / `fs.stat` 都是 `node:` 内置 |
| INV-5 副作用只在用户点击后 | **是（修订）** | 自动派单 / 自动回流是持续授权，需要给 INV-5 加例外条款（见 §3.1，同时写回 mainline） |
| INV-6 长任务不阻塞 | 是（受控） | 任务 CRUD 仍同步短写、不进 job 表；调度器 tick 串行有界（每轮最多派到一个候选或达到上限即停），不保留日志缓冲 |
| INV-7 面板与工具共用 operation 层 | 是 | 派单只有一个 operation；自动调度器调用同一份操作实现，未来 agent 工具可直接复用（INV-7） |
| INV-8 文档与代码同变更 | 是 | README 版本历史 / AGENTS / structure / mainline / roadmap / changes 索引 / capability-architecture 同一次变更同步 |
| INV-9 先提案后代码 | 是 | 本提案即产物；用户已选路 |
| INV-10 项目清单只有一个锚点 | 否 | 任务不写项目 manifest；`projectPath` 只是引用，不构成第二份清单；派单不改任何项目文件 |
| R-A 面板复制脚手架规则 | 否 | 派单不涉及脚手架校验 |
| R-B client 跑子进程 / 读写文件 | 否 | client 只发 HTTP、只调 `uiWorkspace` |
| R-C 引入运行时依赖 | 否 | 同 INV-4 |
| R-D 后台静默写用户目录 | **是（受控）** | 自动派单会**自动**推进任务库状态；但限定为插件自有数据（`<DSH_HOME>/storages/dsh-vibe-studio/tasks/`），不写用户项目目录、不创建目录；见 §3.1 |
| R-E 业务逻辑堆进入口 | 否 | 调度器在 `capabilities/tasks/controller/dispatcher.js`；组合根只装配 |
| R-F 长任务同步等待 / 日志无上限 | 是（受控） | 派单 operation 的最长等待 = 会话桥超时（15s）；tick 串行、不累计日志 |
| R-G 面板与工具两套校验 | 否 | 派单校验只在 operation 层 |
| R-H 只跑 node --check | 否 | 仍跑完整 `pnpm check` |
| R-I 跳过提案做大重构 | 否 | 本提案即前置 |
| R-J 自行 kill / 重启 DSH | 否 | 交付说明标注「需要用户重启该 profile 的 GUI」 |
| R-K 文档里再写一份模板 / 校验 | 否 | 简报文案引用任务事实，不复制仓库纪律正文 |

### 3.1 INV-5 修订（2026-11-05，用户「按你默认的来」拍板）

在 mainline §2 的 INV-5 追加例外条款（同一次变更写入）：

> **INV-5 例外：任务看板的自动派单与自动复核回流**。「就绪」列即派单队列：用户把任务拖进该列、
> 或在「插件」页开启自动派单，即视为对**插件自有任务库**的持续授权；调度器可自行创建 DSH 会话、
> 投递任务简报，并在轮次结束后推进 / 回填任务状态。该授权**不涉及用户项目目录**：派单不写盘、
> 不跑脚手架、不创建目录；项目内的任何写盘仍需用户确认。关闭开关或暂停派单后，新任务不再自动派发。

理由：没有这条，「自动派单」与「自动转待复核」从字面上就违反 INV-5；写清边界比绕开它更安全。

## 4. 实现路径调研（≥ 2 条，已按用户选择落 A）

### 4.0 调研事实（DSH 侧证据，先落提案，实施时不再猜 API）

路径相对 DSH 实现仓（本机 checkout `/Users/fabler/dsh/deepseek-harness`，0.2.2-alpha.2；安装版以实机为准，缺失时走轮询兜底）。

| 事实 | 证据 |
|---|---|
| host 服务 `ctx.sessionController` 拥有 `create` / `prompt` / `list` | `docs/subsystems/session.zh.md:834`、`:869`、`:942`；`packages/api/session-controller/src/index.ts:303`、`:278` |
| `list()` 返回 `{ items }`，每项含 `sessionId` / **`running`** / `cwd` / `agentAvailable` / `updatedAt` | `packages/api/session-controller/src/types.ts:151-164`、`:249-251` |
| 会话运行状态事件 `api-session/status(sessionId, running)` 由 host 发出，插件可 `ctx.on` 订阅 | `packages/api/session-controller/src/index.ts:234-236`；`docs/subsystems/session.zh.md:1274-1290` |
| 轮次结束事件：`ctx.on('session/event', (session, event) => …)`，`event.type === 'turn/end'`，带 `{ turn, reason }` | `packages/core/session/src/index.ts:76`；`types.ts:303` |
| 结束原因 `reason.kind` = `completed / aborted / blocked / error / max-tokens / interrupted / forked` | `packages/core/session/src/types.ts:206-235` |
| `create` 会 `mkdir(cwd, { recursive: true })`：派单前必须自己确认目录存在，否则会凭空造目录 | `packages/api/session-controller/src/agent.ts:447-451`（0013 §4.0 已登记） |
| 未提供会话终止 API（未取证到插件可用接口）→ 本期不做强杀 | 待实机确认，作为已知限制写进 README |

### 4.1 路径 A：host 调度器（推荐，已选）

```
   任务写操作完成（create/update/move/restore） ─┐ 防抖 500ms
   30s 对账定时器 ──────────────────────────────┼──> dispatcher.tick()（串行、防重入）
   启动后 3s 首次 tick ─────────────────────────┘
                                                 |
              running = 本插件派单且未结算的会话数（事件维护 + list() 对账）
                                                 |
              running >= maxRunningSessions(默认 3) → 本轮结束
                                                 |
              取「就绪」列未删除任务：priority 降序 → createdAt 升序
              跳过：项目为空 / 项目已有在跑派单会话 / 退避未到期
                                                 |
              operation.handoff → kernel/session.js createAndPrompt({ cwd, text })
                    |                                     |
                    |                                     +-- 失败：活动 dispatch_failed + 退避，任务留在「就绪」
                    v
              写库：statusGroup=in_progress + sessionIds 追加 + 活动 dispatch（revision+1）
```

```
   完成回流（三通道，先到先处理，settled 标记去重）

   A. session/event  turn/end（reason.kind）      ─┐
   B. api-session/status(sessionId, false)        ─┼──> 命中 tracked 会话
   C. 30s 对账：list() 中已不在 running            ─┘
                                                     |
                 任务仍是「进行中」且未结算
                                                     v
              写库：statusGroup=review + 活动 completed（to=reason.kind，revision+1）
                                                     |
                                    用户人工确认 → 拖到「已完成」/ 拖回「就绪」重跑
```

- **改哪里**：新增 `kernel/session.js`（从 projects 的 `session-handover.js` 泛化）、`tasks/controller/dispatcher.js`、`tasks/model/task-brief.js`；tasks 增加 2 条 operation 路由；client 增加派单展示 / 暂停 / 轮询。
- **代价与风险**：host 多一个常驻调度器与两个事件监听（dispose 必须干净）；自动派单会消耗 token，靠上限 / 开关 / 暂停 / 退避控制；判定「完成」依赖 DSH 事件，需轮询兜底。
- **结论**：推荐。面板关闭也能派单与回流；未来 agent 工具可复用同一 operation（INV-7）。

### 4.2 路径 B：client 轮询 + 面板发起（不推荐）

- 做法：client 每 5s 拉任务与 `sessionController` 状态（经 host 读面），在面板里判断并发、发起派单。
- 代价：面板关掉 / 刷新即停，交接与回流全部失效；失败兜底弱；两套判定；违反 INV-7 精神。
- 结论：不推荐，仅在「host 拿不到事件」时作为降级预案（本期不做，缺事件直接退化为 30s 轮询，仍在 host 侧）。

### 4.3 路径 C：只做手动派单（不推荐，但作为实施第一步）

- 做法：只加「立即派单」按钮，不建调度器。
- 代价：就是用户明确不要的半自动版本；但它是 A 的子集，实施时先落它再叠调度器，回滚粒度最小。
- 结论：作为实施顺序的第 1 步（v0.17.0 内部阶段 P1），最终交付仍是 A。

## 5. 契约与改动清单（按路径 A）

### 5.1 调度规则（单一实现源：`tasks/controller/dispatcher.js`）

1. **队列**：`statusGroup === 'ready'` 且未删除；排序 `priority` 降序 → `createdAt` 升序（先来的先派）。
2. **并发计数**：只数「本插件派单且未结算」的会话（内存 `tracked: Map<sessionId, record>`，启动时用 `list()` 重建）；用户自己开的会话不占额度。
3. **同项目互斥**：同一 `projectPath`（规范化后比较）同时最多 1 个在跑派单会话。
4. **派单**：目录必须存在（`fs.stat` 且是目录；**不 mkdir**）→ `createAndPrompt` → 成功才写任务；写前重新读库校验 `revision`，冲突则放弃（下一 tick 再试）。
5. **完成**：tracked 会话的**首个** `turn/end` 命中「任务仍是进行中」→ 转 `review`；`reason.kind !== 'completed'` 照样转，但活动 `to` 记原因（用户决定是否拖回就绪重跑）。
6. **不判完成**：`session/disposed`、`api-session/removed`、对账时任务已离开「进行中」→ 只清 tracking + 留活动，不猜完成。
7. **暂停**：进程内 `paused` 开关（不写库）；暂停后不再派新单，但**继续**跟踪已有会话的完成回流。
8. **退避**：派单失败后该任务 30s → 60s → 120s → 300s（上限 5 分钟）不再尝试；成功后清除。
9. **可测试性**：时钟、`setInterval` 调度器、`sessionController` 全部可注入；探针用假服务 + 手动 `tick()`。

### 5.2 HTTP 契约（canonical，tasks 7 → 9 条）

| operation | 方法 + 路径 | 请求 | 响应 `value` |
|---|---|---|---|
| `handoff` | `POST /dsh-vibe-studio/tasks/operations/handoff` | `{ id, revision }` | `{ task, session: { delivered, sessionId?, code?, message? } }` |
| `dispatch` | `POST /dsh-vibe-studio/tasks/operations/dispatch` | `{ paused: boolean }` | `{ dispatch: { enabled, paused, running, limit } }` |

- `list` 响应增量字段（只加不改）：`dispatch: { enabled, paused, running, limit }`，看板页头直接消费。
- `handoff` 错误信封（都不改任务）：`TASK_PROJECT_REQUIRED`(400，任务未关联项目)、`TASK_PROJECT_UNAVAILABLE`(409，目录不存在 / 不是目录)、`TASK_REVISION_CONFLICT`(409)、`TASK_ALREADY_RUNNING`(409，该任务已有在跑会话)、`NOT_FOUND`(404)、`SESSION_UNAVAILABLE`(503)、`SESSION_CREATE_FAILED`(502)。
- **prompt 投递失败返回 200**：`{ task（原样）, session: { delivered: false, sessionId, code: SESSION_PROMPT_FAILED | SESSION_TIMEOUT, message } }`——会话已建但简报没投递，任务一字不改，面板用 `sessionId` 给「打开会话」兜底（实施后按这条落地，见 §10）。
- 目录存在性：`handoff` 前用 `node:fs/promises` 的 `stat` 确认；自动派单同样走这条校验。
- 所有写操作仍要求 `revision`（INV-7 / 0017 §5.3 一致）；内部调度器从最新快照取 revision 后调用同一 operation。

### 5.3 会话桥（`kernel/session.js`，R-21 预留的接缝）

```js
createSessionBridge({ ctx, sessionControllerOf, timeoutMs = 15000 })
  -> { available(), createAndPrompt({ cwd, text }), listSessions(signal),
       onStatus(cb), onTurnEnd(cb), onDisposed(cb) }   // 后三者返回 dispose
```

- `createAndPrompt` 收敛 `SESSION_UNAVAILABLE` / `SESSION_CREATE_FAILED` / `SESSION_PROMPT_FAILED` / `SESSION_TIMEOUT`，与现有 `session-handover.js` 的结果形状对齐（逐步迁移，projects 行为零变化）。
- projects 的 `session-handover.js` 退化为薄封装：文案仍由 `projects/model/handover.js` 生成，投递改走 bridge；`deliver()` 返回字段不变（`delivered / sessionId / outcome / target / code / message`）。
- bridge 对事件的订阅只在 `available()` 且宿主真的发出事件时工作；事件缺失不报错，调度器退化为 30s 轮询对账。

### 5.4 配置（D21 原生表单，volatile、保存即生效）

| 键 | 类型 / 默认 | 说明 |
|---|---|---|
| `projectParent` | string | 既有，不变 |
| `autoDispatch` | boolean，默认 `true` | 关掉后不再自动派单（手动按钮仍可用）；重启后跟随配置 |
| `maxRunningSessions` | natural 1..10，默认 `3` | 本插件派单会话的并发上限 |

- 同项目并发固定为 1（内部常量，不做成配置，避免设置页过早膨胀）。
- `normalizeConfig` 增加实时 getter；调度器每次 tick 重新读取（配置页保存后无需重启，与 D21 一致）。

### 5.5 任务简报（`tasks/model/task-brief.js`，纯函数）

结构固定、内容全部来自任务事实：

```
你被自动派单执行一个任务。
任务：<title>（id: <id>，优先级 <priority>，标签 <labels>）
项目：<displayName 或 projectPath>（路径：<projectPath>）

## 任务正文
<body 全文，空则写「（未填写正文；信息不足时先提问再动手）」>

## 工作约定
- 先读该目录的 AGENTS.md / README / 现有代码，再给计划；计划里写明要改的文件与验证方式。
- 按该仓库纪律判断是否需要先写提案；需要提案时先落文档，不要直接大改。
- 不要越过该目录改动其他项目；不要执行 git push / 安装全局依赖这类不可逆操作。
- 完成后用一段话总结：改了什么、验证了什么、还剩什么；需要人类决定的地方直接说明并停下。
```

- 只用任务事实 + 固定约束，不复制仓库纪律正文（R-K）；长度上限 8 KiB（超长 `body` 截断并标注）。

### 5.6 文件清单

| 文件 | 改动 |
|---|---|
| `src/host/kernel/session.js` | **新增**：会话桥（create + prompt + 超时收敛 / list / status·turn·dispose 订阅），projects 交接与 tasks 调度共用 |
| `src/host/kernel/config.js` | `Config` 增加 `autoDispatch` / `maxRunningSessions`（volatile）；`normalizeConfig` 增实时 getter |
| `src/host/kernel/http.js` | `STATUS_BY_CODE` 增加 `TASK_PROJECT_REQUIRED` / `TASK_PROJECT_UNAVAILABLE` / `TASK_ALREADY_RUNNING` / `SESSION_UNAVAILABLE` / `SESSION_CREATE_FAILED` / `SESSION_PROMPT_FAILED` / `SESSION_TIMEOUT` |
| `src/host/capabilities/projects/controller/session-handover.js` | 改为薄封装，投递走 `kernel/session.js`；返回形状与降级语义不变 |
| `src/host/capabilities/tasks/index.js` | 路由 7 → 9；注入 `ctx` / `sessionControllerOf` / `config` / `now` / 调度器；`dispose` 时停 tick、退订事件 |
| `src/host/capabilities/tasks/controller/handlers.js` | 新增 `handoff` / `dispatch` 两个 handler |
| `src/host/capabilities/tasks/controller/operations.js` | 新增 `handoff` / `dispatch`；`list` 返回 `dispatch` 元信息；目录存在性校验 |
| `src/host/capabilities/tasks/controller/dispatcher.js` | **新增**：调度状态机（队列 / 并发 / 同项目互斥 / 退避 / 暂停 / 对账 / 事件 / 可注入时钟与调度器） |
| `src/host/capabilities/tasks/model/task.js` | 新增 `applyTaskDispatch` / `applyTaskReview`（revision 与活动语义单一实现） |
| `src/host/capabilities/tasks/model/task-brief.js` | **新增**：任务简报纯函数 |
| `src/host/capabilities/tasks/model/activity.js` | `ACTIVITY_VERBS` 增加 `dispatch` / `dispatch_failed` / `completed`；活动文案 helper（client 复用同一套渲染，不新增规则） |
| `src/index.js` | 组合根装配会话桥与 tasks 依赖（仍只装配，不承载调度逻辑） |
| `src/client/capabilities/tasks/constants.js` | 新增 `handoff` / `dispatch` 路径与派单文案 |
| `src/client/capabilities/tasks/model/task-api.js` | 新增 `handoffTask` / `setDispatchPaused`；`list` 解析 `dispatch` 元信息 |
| `src/client/capabilities/tasks/viewmodel/use-tasks.js` | 派单动作 + 暂停动作 + 5s 轮询（间隔可注入；页面隐藏时跳过） |
| `src/client/capabilities/tasks/view/task-board-panel.js` | 页头派单条（运行 N/上限 + 暂停/继续）、抽屉派单按钮、轮询接线 |
| `src/client/capabilities/tasks/view/task-detail.js` | 「会话」小节（最近会话 + 打开会话）、派单按钮与禁用原因 |
| `src/client/capabilities/tasks/view/task-card.js` | 「已派单」标记（`sessionIds` 非空且进行中） |
| `src/client/capabilities/tasks/view/theme.js` | 派单条 / 标记 / 会话行样式（仍只用 `--dsw-*` 令牌） |
| `src/client/app.js` | 把 `openSession` 注入任务面板（复用既有 `uiWorkspace` 适配） |
| `scripts/probe-host.mjs` | 新增调度器 / 派单 / 回流 / 对账 / 退避用例（假 `sessionController` + 假事件 + 手动 tick） |
| `scripts/probe-client.mjs` | 新增派单 UI / 暂停 / 轮询 / 409 提示用例 |
| `README.md` / `AGENTS.md` / `docs/structure.md` / `docs/mainline.md` / `docs/roadmap.md` / `docs/changes/README.md` / `docs/capability-architecture.md` | 行为、版本、结构、决策、索引同步 |

### 5.7 UI（路径 A 的界面取舍）

- **页头**：右侧固定一条「派单 2/3 · 暂停 / 继续」，数据来自 `list.dispatch`；暂停是运行时开关，重启后跟随配置。
- **卡片**：不变布局，仅在标题行加小标记「已派单」；不新增按钮，避免误触。
- **抽屉**：底部新增「会话」小节——最近一个 `sessionId` + 「打开会话」按钮（缺 `uiWorkspace` 时禁用并说明）；「交给 DSH」主按钮，未关联项目时禁用并显示原因。
- **轮询**：看板挂载期间 5s 拉一次列表（quiet 模式，不闪屏；页面 `document.hidden` 时跳过），这样自动流转能被看见。
- **设置卡片**：新增自动派单开关与并发上限数字输入（D21 表单，保存即生效）。
- **无障碍**：派单按钮 / 暂停按钮都是原生 button，带 `aria-pressed`；会话毫秒级状态不播报。

### 5.8 数据与兼容

- **Task 形状零变化**：不新增字段，只是开始使用预留的 `sessionIds`；`schema` 仍 1，无迁移。
- **派单状态派生**：`statusGroup === 'in_progress'` + `sessionIds` 末条 = 当前会话；「是否在跑」以会话服务为准，不落库。
- **活动记录**：`verb` 扩为 `dispatch / dispatch_failed / completed`，`field` / `from` / `to` 复用现有形状（`to` 存 sessionId 或结束原因）。
- **回滚兼容**：回滚到 v0.16.x 后，任务文件里多出的 `sessionIds` 与活动动词按现状读取（旧代码 `update` 不改该字段、活动只读展示），无需数据修复。

## 6. 行为变化

- 新：任务在「就绪」列且并发未满 → 自动创建会话并把任务移到「进行中」；结束后自动到「待复核」。
- 新：看板页头出现派单计数与暂停；卡片出现「已派单」；抽屉出现会话入口与派单按钮。
- 新：插件页配置卡片多两个字段（自动派单、并发上限）。
- 不变：任务 CRUD 语义 / revision / 软删除 / 活动时间线 / 路由前缀 / job 表（仍只有 projects）。
- 不变：项目初始化与会话交接（R-11）行为——只把投递适配器搬到 kernel，结果与降级一致。

## 7. 风险与回滚

| 风险 | 影响 | 回滚 / 缓解 |
|---|---|---|
| 自动派单烧 token | 成本失控 | 默认上限 3、只认就绪列、暂停按钮、配置关掉；失败退避避免重复尝试 |
| 同项目两个 agent 互相踩 | 文件冲突 | 同项目并发固定 1；任务需显式关联项目路径 |
| agent 中途提问被当成「完成」 | 任务提前到待复核 | 活动记 `reason.kind`；用户可拖回「就绪」重跑；二期（R-27）再区分「需要人类回答」 |
| 重启丢内存跟踪 | 漏回流 / 多派单 | 启动 `list()` 对账重建；对账发现会话已结束补回写；任务已离开进行中则不猜 |
| 事件 API 版本差异 / 未发出 | 回流延迟 | 30s `list()` 轮询对账兜底，事件只是加速通道 |
| 缺 `sessionController` | 无法派单 | 任务留「就绪」+ 活动 `dispatch_failed` + 界面说明；不影响 CRUD |
| 调度器异常 | 后台反复报错 | tick / 事件 / 对账全部 try-catch 只 warn；`dispose` 清理定时器与订阅 |
| 项目目录被删 | 派单写错位置 | `stat` 校验失败 → `TASK_PROJECT_UNAVAILABLE`，不 mkdir |
| 无会话终止能力 | 跑飞的会话只能等 | 不做强杀；看板标注已运行时长，交给用户处理 |
| 看板轮询开销 | 每 5s 一次本地文件读 | 读接口零写入、文件小；必要时改 10s（配置不做，代码常量） |

回滚方式：关配置 + 暂停；需要彻底回退时 revert 对应提交（P1 / P2 分开提交），数据无需修复。

## 8. 验证

### 8.1 自动化

`pnpm check`（语法 + 拼装 + host 探针 + client 探针 + 文档闸门）全绿；实际 host 探针 73 → **88** 项、client 探针 124 → **138** 项（README / AGENTS / mainline 已同步最终数字）。

### 8.2 host 探针新增用例（`scripts/probe-host.mjs`，temp `DSH_HOME`）

1. 未关联项目 `handoff` → 400 `TASK_PROJECT_REQUIRED`；
2. 项目目录不存在 → 409 `TASK_PROJECT_UNAVAILABLE`，且不创建目录；
3. 缺 `sessionController` → 503 `SESSION_UNAVAILABLE`，任务不变；
4. `create` 抛错 → 502 `SESSION_CREATE_FAILED`，任务不变；
5. `prompt` 抛错 → 200 + `session.delivered=false` + `sessionId`（`SESSION_PROMPT_FAILED`），任务不变；
6. 成功派单 → 任务转 `in_progress`、`sessionIds` 追加、`revision + 1`、活动 `dispatch`；
7. 已有在跑会话时再 `handoff` → 409 `TASK_ALREADY_RUNNING`；
8. 并发上限：4 个就绪任务、上限 3 → 只派 3 个，第 4 个等待；
9. 完成回流：注入 `turn/end(completed)` → 任务转 `review` + 活动 `completed`；重复事件不重复写；
10. `turn/end(error)` → 同样转 `review`，活动 `to` 记 `error`；
11. `session/disposed` → 不判完成、任务仍 `in_progress`、活动留痕；
12. 暂停后 tick 不再派新单，但已有会话的完成仍回流；
13. 对账补偿：伪造「进行中 + sessionIds」且 `list()` 里该会话不 running → 转 `review`；
14. 同一项目两个就绪任务 → 只派 1 个；
15. `list` 响应含 `dispatch: { enabled, paused, running, limit }`；
16. 人工把「待复核」拖回「进行中」后，对账不按旧会话弹回（只认最新活动为 `dispatch` 的进行中任务）。

### 8.3 client 探针新增用例（假 React + 假 fetch）

1. 卡片「已派单」标记（`sessionIds` 非空且 `in_progress`）；
2. 抽屉会话小节显示会话 id + 「打开会话」调用注入的 `openSession`；
3. 点击「交给 DSH」发出 `handoff`（路径 / body 形状 / 带 revision）；
4. 409 `TASK_ALREADY_RUNNING` 显示提示且不重拉整页；
5. 任务未关联项目时按钮禁用 + 说明；
6. 页头显示 `running/limit` 与暂停状态；
7. 点击暂停调用 `dispatch` 并更新页头；
8. 注入短间隔后轮询会重新拉列表（quiet 模式不闪屏）；
9. `document.hidden` 时跳过轮询（探针用假 document）；
10. 缺 `uiWorkspace` 时「打开会话」降级为复制 id / 禁用说明。

### 8.4 实机验收（用户重启该 profile 的 GUI 后执行）

1. 打开「插件」页，确认本 bundle 配置卡片出现「自动派单」（默认开）与「并发上限」（默认 3）；
2. 建 4 个任务，前 3 个关联**不同**项目目录、第 4 个另建；全部拖进「就绪」；
3. 看板页头出现「派单 3/3」；3 张卡自动变「进行中」，活动时间线出现 `dispatch`（含 sessionId）；
4. 左栏会话列表出现 3 个新会话，`cwd` 是对应项目目录；打开其中一个确认首条消息是任务简报；
5. 等一个会话跑完：5 秒内对应卡片自动到「待复核」，活动记 `completed`（或实际 `reason.kind`）；
6. 第 4 张卡随即被派单（页头回到 3/3）；
7. 点「暂停」后再拖入新任务 → 不再派单；点「继续」恢复；
8. 在「插件」页关掉自动派单并重启 GUI → 新任务不再自动派发，刷新页面计数归零；
9. curl 检查：`GET /dsh-vibe-studio/tasks` 含 `dispatch`；`POST /tasks/operations/handoff` 的 400 / 404 / 409 / 502 / 503 错误码与提案一致；
10. 手动拖一张「待复核」卡到「已完成」，确认无额外写操作、活动不再新增。

## 9. 需要你拍板（2026-11-05 已拍板）

用户 2026-11-05「按你默认的来」→ 选路径 A，并确认下表默认值：

| 项 | 采用值 |
|---|---|
| 派单队列 | 「就绪」列（「待办」不自动派发） |
| 并发计数范围 | 只数本插件派单的会话 |
| INV-5 | 加「任务库自动化」例外条款（记 D28） |
| 完成判定 | 首个 `turn/end` 即转待复核；`error` / `aborted` 也转，活动记原因 |
| 自动派单默认 | 开（只对「就绪」生效） |
| 同项目并发 | 固定 1（不做成配置） |
| 版本与提交 | v0.17.0；内核 / host 调度 / client UI 分三次提交 |

## 10. 实施记录

**实施结果**：2026-11-05 用户「开始实施」→ 按路径 A + §9 默认值落地 **v0.17.0**，与原提案的偏差与遗留如下。

**host**

- `kernel/session.js`：会话桥（`available` / `createAndPrompt`（create + prompt + 超时 / 错误收敛）/ `listSessions`）+
  独立的 `subscribeSessionEvents({ ctx, onStatus, onTurnEnd, onDisposed })`；projects 的 `session-handover.js` 退化为
  「交接文案 + 结果形状」薄封装，R-11 行为与降级语义不变。
- `kernel/config.js`：`Config` 增 `autoDispatch`（默认 true）/ `maxRunningSessions`（1..10，默认 3），volatile 实时读；
  `normalizeConfig` 增对应 getter。`kernel/http.js` 增 7 个派单错误码。
- `tasks/controller/dispatcher.js`：就绪队列（priority 降序 → createdAt 升序）、并发上限、同项目互斥、失败退避
  （30s→60s→120s→300s，上限 5min）、暂停、写操作后 500ms 防抖 kick、30s 定时对账、事件回流；tick 串行防重入，
  定时器 `unref`，dispose 清定时器 + 退订。
- `tasks/controller/tracker.js`：派单跟踪表（sessionId → taskId / projectPath / startedAt / sawRunning），纯内存、
  重启靠 `list()` 对账重建。
- `tasks/controller/operations.js`：`handoff`（目录存在性校验、不 mkdir、成功才写库、失败不改任务）、`dispatch`（暂停 / 继续）、
  内部 `reviewFromSession` / `recordDispatchFailure`；`list` 增 `dispatch` 元信息；create / update / move / delete / restore
  成功后 `notify()` 触发派单补位。
- `tasks/model/task.js`：`applyTaskDispatch`（追加 `sessionIds`、置进行中、revision+1）/ `applyTaskReview`（只对
  「未删除 + 进行中」生效）/ `normalizeMaxRunningSessions`；`model/task-brief.js`（简报纯函数，正文 8 KiB 截断）；
  `model/activity.js` 动词扩到 8 个。
- `tasks/index.js` 路由 7 → 9（`handoff` / `dispatch`），能力 `version: 2`，返回 `dispose()`；`src/index.js` 组合根
  注入 `ctx` / `config` / `sessionControllerOf` / `warn`，teardown 逐个 `capability.dispose?.()`。

**client**

- 常量 / API：`TASKS_PATHS` 增 `handoff` / `dispatch`；`handoffTask` / `setDispatchPaused`；list 解析 `dispatch`。
- Model：`normalizeDispatch`（缺省安全回落）、`normalizeHandoffSession`、`latestSessionIdOf`、`taskDispatchedOf`；
  活动动词文案补 3 个。
- ViewModel：`dispatch` 状态、`handoff(task)`、`setPaused(paused)`、5s 轮询（`pollIntervalMs` 可注入、quiet 重拉、
  `document.hidden` 跳过、卸载清理、防重入）。
- View：页头派单条（`data-vibe-dispatch` + 暂停 `data-vibe-dispatch-toggle`）、卡片「已派单」、抽屉「交给 DSH」与
  「会话」小节 / 打开会话、投递失败兜底块；样式仍走 `registerStyleBlock` + `--dsw-*` 令牌。
- `app.js` 把既有 `uiWorkspace.openSession` 适配注入 `pageProps.tasks`；projects 侧零变化。

**与提案的偏差（已按实现更新 §5.2 / §8）**

1. `prompt` 投递失败改为 **200 + `session.delivered=false` + `sessionId`**（原写 502）；会话已建但简报没投递属于
   「可打开但未开工」，任务不变、面板给兜底按钮，比错误信封更可用。
2. 事件订阅做成独立函数 `subscribeSessionEvents`，不挂在会话桥对象上（bridge 只管服务调用，订阅只依赖 `ctx`）。
3. 新增 `controller/tracker.js`（提案文件清单未列）：跟踪表同时被 operations 与 dispatcher 使用，独立文件避免循环依赖。
4. `reviewFromSession` / `recordDispatchFailure` 是内部 operation，不暴露 HTTP 路由（路由仍 9 条）。
5. 同项目并发固定 1（内部常量，未做成配置）；暂停是进程内状态，重启跟随 `autoDispatch`。
6. `api-session/status(false)` 有 2s 宽限（等 `turn/end` 先到，便于活动记到真实 `reason.kind`）。

**已知限制**

- 会话创建成功、但写库时 revision 已被别的窗口改动 → 返回 409 并留下一个未登记的会话（窗口极小，未做补偿）；
- DSH 未向插件暴露会话终止接口，跑飞的会话只能由用户处理（看板不提供强杀）；
- 重启后对账依赖 30s tick 或下一次任务写操作触发；内存里的失败退避重启即清空；
- 同一任务重复派单被 `TASK_ALREADY_RUNNING` 挡住，但会话被关闭后额度释放、任务仍在进行中，需要用户手动拖回
  「就绪」重派（不自动重试，避免烧 token）。

**验证**

- `pnpm check` 全绿：host 探针 73 → **88**（新增第 15 节 15 条：并发上限 / 同项目互斥 / 暂停 / 补位 / 完成回流 /
  `session/disposed` / 四类前置失败 / 简报投递失败 / 上限 1 / 重启对账），client 探针 124 → **138**（新增第 24 节 14 条）；
- 零数据迁移：仍是 `schema 1`，只开始使用预留的 `sessionIds`；
- 实机验收：待用户重启该 profile 的 GUI 后按 §8.4 执行（本轮不能代做）。

**遗留（另开需求）**

- `R-27`：注册 agent 工具让会话反向更新任务（状态 / 进展留言 / 结果摘要），替代「首个 `turn/end` 即完成」的粗判定；
- 会话「在等人类回答」与「已完成」的区分（需要观察 assistant 结束时的交互状态）；
- 自定义列 / 外部来源连接器仍按 R-23 起排期。