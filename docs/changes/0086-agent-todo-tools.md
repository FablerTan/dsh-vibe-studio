---
status: done
created: 2026-11-16
approved: 2026-11-16
scope: src/index.js, src/host/kernel/**, src/host/capabilities/projects/**, src/host/capabilities/tasks/**, scripts/probe-host.mjs, docs
requires: R-88
summary: 给 AI 一套发布待办的工具（vibe_todo_publish / vibe_todo_list）：按 vibe-studio.json 的 related 把子任务发到关联项目，默认进就绪队列复用自动派单
issue: 跨项目改动时 AI 只能靠人手工在两个会话间搬运任务；插件已有任务库与派单，却没有 AI 可调用的发布入口，也没有「项目 A 关联项目 B」这个事实
---

# 0086 AI 发布待办：关联项目 + `vibe_todo_publish` / `vibe_todo_list`（R-88）

> 关联需求：[R-88](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 任务能力：[0017](0017-task-board-p1.md) / [0020](0020-task-auto-dispatch.md) · 会话桥：[0013](0013-session-handover.md) ·
> 用户原话：「我想让插件为 ai 提供一套工具，用于发布待办……我让你做远程功能的时候如果遇到需要两边同时修改代码的情况时，
> ai 可以通过发布待办的形式，将任务拆解转交给对应项目的会话执行」。
> 本轮已选：**A（关联写进 `vibe-studio.json`）＋ 默认进「就绪」队列复用自动派单 ＋ 两个工具（发布 / 查询）**。

## 1. 背景与问题

- 插件已有完整的任务库与派单链路：`tasks/controller/operations.js:261` 建任务（`clientToken` 幂等）、
  `:434` 派单（建会话 + 投递简报）、`tasks/controller/dispatcher.js:180` 就绪队列自动补位、
  `src/host/kernel/session.js:155` 建会话并投递。但**没有 agent 工具入口**：现有代码只有
  `ctx.tools.restrict` / `guard`（`projects/controller/agent-mcp.js:90`、`:123`），
  规划中的 `project_init` 仍是 `R-13` 未立项。
- **「关联项目」目前不存在**：`vibe-studio.json` 只有 id / displayName / template / skills / git / createdAt
  （`projects/model/manifest.js:41` 的未知字段原样保留），任务只有 `projectPath`（任务关联项目），
  没有「项目 A ↔ 项目 B」的声明。因此 AI 即使能看到任务库，也无法知道「这个子任务该交给谁」。
- 真实场景：做远程功能（`R-25` 局域网 / 手机网关，提案 [0083](0083-remote-mobile-gateway.md)）时，
  插件仓（本仓）与 DSH 宿主仓（`/Users/fabler/dsh/deepseek-harness`）经常要同时改。当前只能人看完一个会话，
  再手工到另一个项目里建会话、复述需求；任务拆解与交接都没有落点。
- 直接给 AI 一个「任意路径建任务并派单」的工具会破坏现有边界：任务库是插件自有数据（D27），
  派单要受并发上限 / 同项目互斥 / 暂停 / 工作树模式约束（D28 / D61）；**项目目录不许被工具写入**（INV-5）。
  所以入口必须收窄成「只在已声明关联的项目之间、只写任务库、只进就绪队列」。

## 2. 目标与非目标

**目标**

- G1：`vibe-studio.json` 增加可选的 `related` 声明（项目 A 的关联项目清单），插件只读、容错解析；
  `GET /projects/item` 增量返回解析结果（不新增读路由，D16 / D20 / D24 / D30）。
- G2：注册 `vibe_todo_publish`：在当前会话 cwd 所属的被管理项目里，向一个**已声明关联**的目标项目发布待办，
  写入本机任务库，默认 `statusGroup: 'ready'`，由现有自动派单开目标项目的会话。
- G3：注册 `vibe_todo_list`：回查本项目发布过的待办与派单状态（只读、条目有界）。
- G4：任务记录带结构化 `origin`（来源项目 / 会话 / 工具），派单简报里明确告诉接收方「这是跨项目转交」。
- G5：工具只在被管理项目的会话里可见（`ctx.tools.register(definition, { when })`，
  `@deepseek-ai/dsh-tools/README.md:69`）；非项目会话、缺 `tools` / `workingDirectory` 服务时静默降级（INV-3）。

**非目标**

- 不做「关联项目」的编辑 UI / 写路径：本版只读 manifest，用户或 AI 直接改 `vibe-studio.json`；
  设置页展示可后置（避免新增 INV-5 写盘例外）。
- 不做 AI 直接建会话 / 绕过队列：本版只写「就绪」，派单仍由现有调度器按开关、暂停、并发上限、工作树模式执行。
- 不做接收方回执 / 结果回传工具（`vibe_todo_report` 等）：任务完成仍走现有「待复核 → 人确认」；
  发布方用 `vibe_todo_list` 回查。
- 不做自己项目发布（`target = self`）：AI 在自己的项目里建待办已有看板与人在环，不为它开一条自动派单路径。
- 不做客户端 UI 改动（来源徽标 / 关联项目区块）：本版工具可见性与数据面先行；需要时另立提案。
- 不改任务状态机、不改派单调度、不改工作树 / 合并逻辑。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 关联解析只在 `projects/model/related.js` 一份；任务字段 / 校验 / 简报仍在 `tasks/model/**`；工具只把参数交给 operation 层，不重写规则 |
| INV-2 双半身单向契约 | 否 | 工具是 host 半身；client 零改动；读面走既有 `GET /projects/item` 增量字段 |
| INV-3 永不 crash boot | 是（需守住） | 缺 `tools` / `workingDirectory` / 任务能力时工具不注册或 `when` 返回 false；`related` 坏条目只降级为一个 issue，不让 item 读失败；`when` 条件抛错按 false 处理 |
| INV-4 零外部运行时依赖 | 否 | 只用 `node:` 与宿主服务；不加依赖 |
| INV-5 副作用只在用户点击后 | **是（需新增例外）** | AI 调用工具会写本机任务库（不是项目目录）。建议新增「R-88 例外」：`related` 声明即授权 AI 向该关联项目发布待办；只写插件自有任务库；`ready` 与用户拖入就绪同权，派单沿用 R-26 既有授权与并发 / 暂停约束；项目目录仍然零写入 |
| INV-6 长任务不阻塞 | 否 | 工具是短同步写；派单仍由调度器异步执行，不新增 job |
| INV-7 面板与工具共用 operation 层 | 是（满足） | 工具调用 `tasks` 既有 create / list 与同一份 model；派单仍走调度器，不另写一套 |
| INV-8 文档与代码同变更 | 是 | README / mainline（批准后）/ AGENTS / structure / roadmap / 台账同变更更新 |
| INV-9 先提案后代码 | 是 | 本提案即产物；批准前不改源码 |
| 红线 R-A | 无 | 工具不复制任务校验 / 状态机 |
| 红线 R-B | 无 | 工具在 host；client 不跑子进程 / 不读写文件 |
| 红线 R-C | 无 | 不引依赖、不打包宿主包 |
| 红线 R-D | **触及（收窄后放行）** | 工具可在无点击时写任务库；靠「仅限已声明关联项目 + 只写本机任务库 + 不写项目目录 + 派单仍受暂停 / 并发约束」收窄，并在批准后写入 INV-5 例外 |
| 红线 R-E | 无 | 工具定义落 `tasks/controller/agent-tool.js`，组合根只装配 |
| 红线 R-F | 无 | 不新增同步长任务 |
| 红线 R-G | 无 | 面板与工具共用 create / list / 简报；不写第二套文案 |
| 红线 R-H | 无 | 实现时跑 `pnpm check` |
| 红线 R-I | 无 | 不换通信模型 / 数据形状以外的大重构；组合根拆分是必要装配调整，见 §5 |
| 红线 R-J | 无 | 装配类改动由用户重启 GUI 生效，代理不 kill / 重启 DSH |
| 红线 R-K | 无 | 文档只写用法，不复制校验规则 |

## 4. 实现路径调研

### 4.1 关联项目放在哪（已选 A）

| 路径 | 做法 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（已选）** | `vibe-studio.json` 增加可选 `related: [{ path, id?, label? }]`；路径相对项目根或绝对；插件只读解析 | `projects/model/related.js`（新）+ `GET /projects/item` 增量 + 文档 | 无写盘例外；随仓库走、可进 git；手改 manifest，目录搬家后相对路径会失效（读时容错） | **推荐**：关联是项目自己的事实，与状态库 / 台账同一哲学（D30） |
| B | 项目内 `.vibe-studio/links.json` + 设置页编辑 | 新存储 + 新写路由 + INV-5 例外 + client 区块 | 可在 GUI 维护；多一条写盘路径与一套 UI，关联不随仓库走 | 不推荐：成本明显高于收益 |
| C | 不声明，任何被管理项目都可作为目标 | 仅工具 + 目标清单读面 | 零新数据；但 AI 可把待办发到任意被管理项目，路由与授权最弱 | 不推荐：与「转交给对应项目」的意图不符 |

**已选 A 的数据形状**

```json
{
  "schema": 1,
  "id": "dsh-vibe-studio",
  "related": [
    { "path": "../../../deepseek-harness", "id": "deepseek-harness", "label": "DSH 宿主" }
  ]
}
```

- `path` 必填、非空；`id` / `label` 可选。解析后必须指向一个**有合法 manifest 的目录**才算健康目标；
  不存在 / 无 manifest / manifest 坏 / `id` 对不上，都只记一条 issue，不影响 item 读面。
- 按解析后的路径去重，保留声明顺序；`path` 指向自己时忽略并记 issue。
- **关联声明是路由事实，不是安全边界**：会话本来就能改项目文件；它约束的是「工具默认把待办发给谁」，
  防止 AI 在没有声明时乱投。真正的写盘边界仍是「只写任务库、不写项目目录」。

### 4.2 发布后执行到哪（已选就绪队列）

| 路径 | 做法 | 代价与风险 | 结论 |
|---|---|---|---|
| **A（已选）** | 工具建任务并置 `ready`；现有调度器在防抖窗口内开目标项目会话 | 不新增会话创建路径；沿用并发上限、同项目互斥、暂停、工作树模式；自动派单关闭时任务留在就绪等人处理 | **推荐**：复用 D28 / D61 的既有授权，副作用最小 |
| B | 只入 `backlog`，等人或看板转就绪 | 最保守；但「转交给会话」要多一步，用户原意落空 | 不推荐为默认 |
| C | 工具直接调 `handoff` 建会话 | 立即执行；但绕过暂停 / 自动派单开关，需要更强的副作用授权与限流 | 不推荐本版；若以后要，另立提案 |

### 4.3 工具面（已选两个）

| 路径 | 做法 | 代价与风险 | 结论 |
|---|---|---|---|
| **A（已选）** | `vibe_todo_publish` + `vibe_todo_list` | schema 直白、每个工具一件事；查询用于回查派单与完成 | **推荐** |
| B | 单工具 `action: publish / list` | 工具数少，但动作参数与条件校验更绕，模型易写错 | 不推荐 |
| C | 再加回执 / 更新状态工具 | 接收方回写会碰任务状态机与派单回写，超出本需求 | 二期 |

## 5. 设计

### 5.1 工具契约

**`vibe_todo_publish`**

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `target` | string | 否 | 关联项目的 manifest id；不填且只有一个健康关联项目时自动选它，多个则报错并列出可选 id |
| `title` | string | 是 | ≤200 字符；一句话说明要做什么 |
| `body` | string | 是 | ≤16 KiB；写清背景、要改什么、验收标准、约束（会进目标会话简报） |
| `priority` | enum | 否 | `none / low / medium / high / urgent`，默认 `medium` |
| `labels` | string[] | 否 | ≤20 个，每个 ≤32 字符 |
| `dedupeKey` | string | 否 | ≤80 字符；同一来源项目 + 目标项目 + key 重复调用返回同一张任务 |

返回值：`{ taskId, created, target: { id, displayName, path }, statusGroup: 'ready', queued, dispatch: { enabled, paused, running, limit }, note }`。
`queued` 表示「已进就绪，且自动派单开、未暂停」；真正开跑后由 `vibe_todo_list` 回查 `sessionId`。

**`vibe_todo_list`**

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `target` | string | 否 | 只看某个关联项目；不填则看本项目发布到所有关联项目的待办 |
| `status` | enum | 否 | 状态组过滤 |
| `limit` | integer | 否 | 1..20，默认 10 |

只返回 `origin.kind === 'agent'` 且 `origin.sourceProjectId` = 当前项目的任务；
条目含 `taskId / title / statusGroup / targetProjectId / targetProjectPath / sessionId / updatedAt`；
另带 `dispatch` 摘要（开关 / 暂停 / 在跑数 / 上限），便于模型解释「为什么还没开跑」。

### 5.2 来源与幂等

- 任务新增可选字段 `origin`：
  ```json
  { "kind": "agent", "sourceProjectId": "dsh-vibe-studio", "sourceProjectPath": "/abs/A",
    "sourceSessionId": "…", "tool": "vibe_todo_publish" }
  ```
  旧任务为 `null`；`withTaskFacts` 统一归一化；`update` patch 不允许改 `origin`。
- 幂等复用既有外部来源键（`operations.js:271`）：`source: "agent"`，
  `externalId: "todo:<sourceProjectId>:<targetProjectId>:<dedupeKey>"`；无 `dedupeKey` 时用随机 uuid，
  即不去重。长度超限给稳定错误，不截断。
- 简报（`tasks/model/task-brief.js`）在 `origin` 存在时追加「## 来源」：
  说明由哪个项目 / 会话发布、这是跨项目转交、只改本项目；不复制对方仓库规则（R-K）。

### 5.3 调用链

```
exec.agent → cwd（workingDirectory，退回 session.header.cwd）
  → 向上找最近的 vibe-studio.json（最多 8 层，INV-10 锚点）
  → 读本项目 related，解析目标项目 manifest
  → target 校验（必须健康且在 related 里；不支持 self）
  → tasks.operations.create({ title, body, priority, labels,
        statusGroup: 'ready', projectPath: target.path,
        source: 'agent', externalId, origin })
  → create 内 notify() 触发调度器补位（现有链路）
  → 返回 task + dispatch 摘要
```

- **可见性**：`ctx.tools.register(def, { when })`；`when` 取 agent cwd → 是否为被管理项目（带 10s 缓存）；
  非项目会话看不到工具，`when` 异常按 false。
- **缺服务**：无 `tools` 不注册；无 `workingDirectory` 时退回 header cwd，仍拿不到就 `when` false。
- **目标解析**：只认 manifest id（可加 `label` 展示）；错误信息列出可用关联项目与 `related` 写法，
  便于 AI 反馈给用户去补声明。

### 5.4 组合根拆分（必要装配调整）

目前 tasks / projects / sketches 能力都在 `ctx.inject(['webServer'], …)` 里创建
（`src/index.js:149`、`:163`、`:182`），工具不应依赖 webServer。调整：

1. 在 `ctx.effect` 里先建能力（root ctx 与可选服务），用晚绑定闭包保持 tasks ↔ projects 的单向注入；
2. `ctx.inject(['tools'], …)` 注册工具（缺服务静默）；
3. `ctx.inject(['webServer'], …)` 只做 `mountRoutes`。

行为差异：无 webServer 的部署也会启动派单调度器（此前不会）。这是「工具不依赖 GUI」的代价；
若认为不可接受，可退回「工具挂在 webServer 里」的简化路径（明确写进实施记录）。

## 6. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/projects/model/related.js` | 新：`related` 归一化、路径解析、向上找项目根、目标 manifest 读取与 issue 收敛（纯读） |
| `src/host/capabilities/projects/controller/operations.js` | `item` 增量返回 `related` / `relatedError`（不新增路由） |
| `src/host/capabilities/tasks/model/task.js` | `origin` 字段归一化 / 创建时接受 / `withTaskFacts` 补 null；`update` 不接受 |
| `src/host/capabilities/tasks/model/todo-publish.js` | 新：工具入参归一化与校验、`externalId` 拼装、错误码文案（纯函数） |
| `src/host/capabilities/tasks/controller/agent-tool.js` | 新：两份 `ToolDefinition`（name / description / parameters / output / execute / `when`）、cwd 与目标解析、调用 operations |
| `src/host/kernel/session.js` | 抽 `agentCwdOf(agent, workingDirectoryOf)` 供 agent-mcp 与工具共用（INV-1） |
| `src/host/capabilities/projects/controller/agent-mcp.js` | 改用 `agentCwdOf`，行为不变 |
| `src/host/capabilities/tasks/index.js` | 工具定义由组合根装配（或由能力导出 `createTodoTools`）；错误码表补 `TODO_*`（工具错误，非路由必需） |
| `src/host/capabilities/tasks/controller/operations.js` | 不改：工具复用既有 `create` / `list`（同一 operation 层，INV-7），不新增 HTTP 路由 |
| `src/index.js` | 组合根拆分（§5.4）；注册 / 释放工具的 disposer；能力构建移出 webServer inject |
| `scripts/probe-host.mjs` | 新增：related 解析 / item 增量 / 工具注册与 `when` / 发布成功与幂等 / 非关联拒绝 / list 过滤 / 简报来源 / 项目目录零写入 / 无 webServer 时工具仍可注册 |
| `docs/modules/units/*.json` + `index.json` | 新增 `project-related` / `tasks-agent-tool` / `todo-publish` 单元；更新 `host-composition-root` / `tasks-controller` / `session-bridge` |
| `docs/mainline.md` | **批准后**：§2 新增「R-88 例外」；§3 / 验收同步 |
| `docs/decisions.md` | **批准后**：追加 `D75`（关联声明 + 工具发布 + 就绪队列，以及为什么不做连接器 / 回执） |
| `docs/roadmap.md` / `docs/changes/README.md` | 本提案已登记；实施后回填状态 |
| `README.md` / `AGENTS.md` / `docs/structure.md` | 版本历史、目录地图 / 文件用途、工具与 `related` 说明 |
| `vibe-studio.json` | 本轮**不改**：DSH 宿主仓还没有 `vibe-studio.json`（未纳管）；先纳管目标项目再声明 `related`（见 §10） |

**不改**：`src/client/**`、`lib/client.js`、任务 HTTP 路由、派单调度器主体。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 组合根拆分让路由构造时序变化 | 极端情况下路由静默为零 | host 探针加「无 webServer / 有 webServer」两态断言；出错先回退拆分，工具暂时挂 webServer 或暂不注册 |
| `related` 相对路径在目录搬家后失效 | 目标解析失败 | 读面只记 issue 不崩；工具错误提示补声明；支持绝对路径 |
| AI 重复发布 / 刷任务 | 任务库噪声 | `dedupeKey` + `externalId` 幂等；`vibe_todo_list` 回查；人在看板可删 |
| AI 发布进就绪导致自动开跑、消耗模型调用 | 成本 / 并发 | 沿用 `autoDispatch` 开关、暂停、并发上限、同项目互斥；`vibe_todo_publish` 返回 `dispatch` 摘要；用户可改 `backlog` 或暂停 |
| 工具名与其他插件冲突 | 注册失败 | 统一 `vibe_` 前缀；注册失败只 warn，不影响 boot |
| `when` 每步读 manifest | 每步一次小 I/O | 控制器内 10s cwd 缓存；缓存不参与业务判定 |
| 把项目目录写坏 | 破坏用户仓库 | 工具只调任务库 operation；探针断言「项目目录前后快照一致」 |
| 用户在 profile 里没重启 GUI | 新工具不可见 | 交付说明标注「需要用户重启该 profile 的 GUI」 |

回滚：本提案的全部改动集中在一次提交，`git revert` 即回到现状；任务库里已发布的待办是数据不是代码，
回滚后可继续在看板处理（`origin` 字段对旧客户端是未知字段，不影响）。

## 8. 验证

**自动化**

- `pnpm check` 全绿（语法 + client 产物 + host / client 探针 + 文档闸门 + 台账）。
- `scripts/probe-host.mjs` 新增断言：
  - `related` 归一化：相对 / 绝对路径、id 匹配、缺 manifest、坏 manifest、指向自己、重复路径；
  - `GET /projects/item` 带 `related` / `relatedError`，且 bad entry 不让 item 失败；
  - 注册面：假 `tools` 服务捕获 `register(def, options)`；`when` 对「项目根 / 子目录 / 非项目目录 / 坏 manifest」分别返回预期；
  - `vibe_todo_publish`：目标唯一自动选、多目标缺 target 报错、非关联项目拒绝、成功任务字段（`statusGroup=ready`、`source=agent`、`origin`、`projectPath`）；
  - 幂等：同 `dedupeKey` 两次只建一张；不同来源项目同 key 各建一张；
  - `vibe_todo_list`：只回本项目的 agent 来源任务；target / status / limit 过滤；派单摘要字段；
  - 简报：`origin` 存在时含「## 来源」且含对方项目 id / 路径；
  - 零写入：调用前后项目目录快照一致；
  - 组合根：无 `webServer` 时工具仍注册；无 `tools` 时不抛。

**实机**

1. 在本仓 `vibe-studio.json` 的 `related` 写入 DSH 宿主仓（相对或绝对路径），重启 profile GUI。
2. 在本仓开一个会话，让 AI 发布一条待办到 DSH 宿主仓；预期返回 taskId，工作台待办出现，几秒内目标项目出现派单会话。
3. 打开目标会话，检查首条简报含「来源：dsh-vibe-studio / 会话 id」与「只改本项目」。
4. 暂停自动派单后再发布，预期任务停在就绪、`vibe_todo_list` 的 `dispatch.paused = true`，恢复后开跑。
5. 把 `related` 指向不存在的目录，预期工具报 `TODO_*` 可读错误、item 读面仍正常。

**验收标准**：工具在非项目会话不可见；关联项目内的发布都能落到目标任务库并进就绪；项目目录字节级无变化；
缺服务 / 坏声明时 boot 与读面不失败。

## 9. 需要你拍板

- [x] 关联项目存放：**A（`vibe-studio.json` 的 `related`）**
- [x] 发布后执行：**A（默认进就绪队列，复用自动派单）**
- [x] 工具集合：**A（`vibe_todo_publish` + `vibe_todo_list`）**
- [x] 工具名就用 `vibe_todo_publish` / `vibe_todo_list`（全局唯一，带 `vibe_` 前缀）
- [x] 「来源」作为任务的一等字段 `origin`（替代方案塞进 `labels` / 正文，不采用）
- [x] 接受 §5.4 的组合根拆分（工具不依赖 webServer）
- [x] 本仓 `vibe-studio.json` 的关联指向 `/Users/fabler/dsh/deepseek-harness`（相对路径 `../../../deepseek-harness`；实施时目标仓尚未纳管，故本轮未写入）
- [x] **批准本提案**（2026-11-16 用户「执行」）

## 10. 实施记录

**实施（v0.78.0，2026-11-16）**：按路径 A 落地，实际改动与 §5 / §6 一致（新增
`projects/model/related.js`、`tasks/model/todo-publish.js`、`tasks/controller/agent-tool.js`；`inspectProject` 带出 `raw`；
任务模型 / 简报加 `origin`；`kernel/session.js` 抽 `agentCwdOf` 供 MCP 过滤与工具共用；组合根把能力构建移出
webServer inject，工具经 `ctx.inject(['tools'])` 注册；`GET /projects/item` 增量 `related` / `relatedError`）。

**验证**：`pnpm check` 全绿（host 探针新增第 21 节，覆盖 related 解析 / item 增量 / 工具注册与 `when` / 发布与幂等 /
目标校验 / 列表过滤 / 简报来源 / 项目目录零写入 / 无 webServer 仍注册 / 无 tools 不抛；client 探针无改动）。

**与提案的偏差**：本仓 `vibe-studio.json` 未写入 `related`——目标 DSH 宿主仓当前没有 `vibe-studio.json`（未被纳管），
写入只会得到一条不可用关联。用户先用「纳管已有项目」接入目标仓，再在 manifest 里加 `related` 即可。

**遗留**：接收方回执 / 更新状态工具、关联项目编辑 UI、客户端来源徽标都不在本版（见 §2 非目标）。
