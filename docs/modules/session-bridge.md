# session-bridge（host 会话桥）

> 台账条目：`session-bridge` · 入口 `src/host/kernel/session.js` · 约束 [INV-1](../mainline.md) / [INV-3](../mainline.md) / D23 / D28
> 本文件只写**怎么用与坑**；规则以 [mainline.md](../mainline.md) 与源码为准。

## 什么时候用它

需要在 host 侧**建 DSH 会话、投递 prompt、列会话、取会话当前 cwd、订阅会话事件**时。调用方：
执行结束的**交接**（D23，projects 能力）、就绪任务的**派单 + 冲突复核会话**（D28，tasks 能力），以及按项目 cwd 收窄 MCP / AI 发布待办的工具（R-88）。

## 导出

| 导出 | 用途 |
|---|---|
| `createSessionBridge({ sessionControllerOf, workspaceRegistryOf, timeoutMs })` | 懒取会话服务；返回 `available` / `resolveAgent` / `createAndPrompt` / `listSessions` |
| `createAndPrompt({ cwd, text, requestId?, prepare? })` | 在 `cwd` 建会话（并归入对应项目目录分组）后投递一段文本；失败收敛成 `delivered=false` + 稳定 code |
| `listSessions(signal, { enrich })` | 只读列会话摘要；`enrich: true` 时 running 行额外带 `title` / `pendingInput` / `timeline`（工作台用，见下节）；默认只给对账要的四个字段 |
| `agentCwdOf(agent, workingDirectoryOf, signal?)` | 取 agent 的当前工作目录（`workingDirectory.ensure` 优先，退回 `session.header.cwd`）；MCP 过滤与发布待办共用 |
| `subscribeSessionEvents({ ctx, onStatus, onTurnEnd, onDisposed })` | 订阅宿主会话事件（`turn/end` 回流用）；返回幂等 dispose |

## 工作台会话行读面（v0.67.0 / R-80）

`listSessions(signal, { enrich: true })` 给工作台「正在运行」块提供三类展示事实（默认不传 `enrich` 时只有前一条标题，派单对账不付逐会话补读的成本）：

1. `title`：来自 `sessionController.list()` 摘要的 `projections.values.title`
   （`@deepseek-ai/dsh-session-title` 的 `title` 投影，summary 可见）。没有标题给空串，视图退回 cwd 目录名。
2. `pendingInput`：running 会话逐条调 `sessionController.state({ sessionId })` 取 `pendingInput`
   （`approval` / `question` / `other`）。非空 → 工作台显示 warning 琥珀点，否则 ongoing 旋转环。
3. `timeline`：running 会话逐条调 `sessionController.projections({ sessionId })` 取 `values.timeline`
   （`@deepseek-ai/dsh-timeline` 的 wire view）。它声明 `summary:false`，**不在列表摘要里**，只能这样读。

补充读只对 `running === true` 的行发起；旧宿主缺 `state` / `projections` 方法、时间线插件未装、
单会话读失败都只把对应字段收敛为空值（`''` / `[]` / `null`），**不影响清单本身**（INV-3）。
进度解释（active tree、叶子 `done[0]/done[1]`、分组 `timeShare` 加权）在
`projects/model/session-progress.js`，会话桥只负责把原始投影搬过来，不做业务口径。


## 会话归属（v0.64.1）

宿主左栏的「项目目录」分组只看 `ctx.workspaceRegistry` 的 `workspace.sessionIds`；`sessionController.create({ cwd })`
**不会**把会话加进任何 Workspace（要等宿主重启按 header.cwd bootstrap 才补登记），所以派单 / 交接出来的会话
曾经一直停在「未分组」。现在的做法（只在 `createAndPrompt` 一处）：

1. 取 `cwd` 的 `fs.realpath`，在 `ctx.workspaceRegistry.list()` 里找同路径记录；
2. 找到 → `controller.create({ workspaceId })`（宿主创建即 attach，`cwd` 取 `workspace.path`）；
3. 没找到 → `registry.create(canonical)`（按目录 idempotent 建记录，与 DSH 自身 webhook 建会话同款）后同上；
4. `workspaceRegistry` 取不到 / 任何一步失败 → 退回 `create({ cwd })`，只影响分组、不影响派单与交接。

工作树模式不受影响：`worktree` 只改**运行时**工作目录，Session `header.cwd` 仍是项目目录，分组用的是后者。

## 三条红线

1. **缺服务必须降级**：取不到 `ctx.sessionController` 时返回降级结果，调用方**不许抛错**（INV-3）。
   交接失败不改判任务终态；派单失败不改任务、按退避重试。`workspaceRegistry` 同理（归属能力缺失只丢分组）。
2. **不 mkdir**：`cwd` 用任务 / 项目的既有目录；目录不存在就是失败，不要替用户造目录
   （缺席的 Workspace 记录按已有目录**登记**，不是造目录）。
3. **不在这里写盘（项目目录）**：会话桥不写用户项目文件；任务状态推进由调用方（dispatcher / session-handover）负责。

## 常见坑

- 想加"重试"逻辑：重试属于调度器（`dispatch-scheduler`），不是会话桥。
- 想在这里读任务 / 项目数据：会引入 capability 之间的 import，违反能力零 import（D26）。
- 别把 `create({ workspaceId })` 换成「先 create({ cwd }) 再 attach」：attach 又要求 header.cwd 与 workspace.path 完全相等，
  绕一圈还多一次写；带 workspaceId 建会话是宿主给的一次原子路径。
- 实现演进：v0.12.0 由交接引入、v0.17.0 泛化到 kernel 供派单复用、v0.64.1 补会话归属、
  v0.67.0 补工作台会话行的标题 / 状态 / 时间线读面——**再加一个调用方不要再复制一份**。
