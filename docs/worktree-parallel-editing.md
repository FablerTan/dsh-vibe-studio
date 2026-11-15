# 工作树并行编辑与合并调研 — dsh-vibe-studio

> 状态：**调研稿**（2026-11-15，计划模式产出）。本文回答「能不能让同一个项目同时由多个 DSH 会话编辑，
> 最后把代码合并回来」；只做事实核对与方案对比，**不登记需求、不写实现**。
> **选路记录（2026-11-15）**：用户选 **B（派单隔离 + 手动合并）**，并入 [R-32 / 提案 0032](changes/0032-forge-integration.md)；
> 本文路径 C / D 保留为后续候选，不在本次范围。
> 事实来源：DSH 源码检出 `packages/experimental/worktree` / `tool-worktree` / `forge`、本机 desktop profile
> 的实时服务与插件表（只读）、本插件源码（只读）。相关前作：[forge-integration.md](forge-integration.md)
> §3 路径 B（只讲到「派单进 worktree」，没有讲合并）与 [提案 0032](changes/0032-forge-integration.md)。

## 0. 一句话结论

**能隔离，不能自动合并。** DSH 的工作树能力只做三件事：从本地提交建新分支 + 新检出目录、把调用会话切进去、
归档时按策略清理干净且无人引用的检出；它**不提供合并、不提供删除分支、也没有通用的 `git merge` 工具**。
所以「同一项目多会话并行编辑」可以用「一个任务一个 worktree」做到，但「合并代码」必须由本插件新增一个
**合并门**（或交给用户 / PR 流程），而且冲突不能自动消除。

## 1. DSH 现有工作树能力（事实基线）

### 1.1 服务：`ctx.worktrees`

| 事实 | 证据 |
|---|---|
| `create(agent, { name?, from? })`：解析本地提交 → 建新分支 + 检出目录 → `workingDirectory.set` 切目录 | `packages/experimental/worktree/README.zh.md:35`、`packages/experimental/worktree/src/index.ts:164`、`:287` |
| 默认目录 `<源检出根>/.agents/worktrees/<name>`，默认分支名 `dsh-<uuid8>-<4hex>` | 同 README `:35`；配置 `directory` 默认 `.agents/worktrees`（`src/index.ts:94`） |
| `from` 默认 `HEAD`；**只从本地提交建**，不 fetch 远端、不复制暂存 / 未暂存 / 未跟踪 / 被忽略文件 | `worktree/README.zh.md:35`、`docs/subsystems/worktrees.zh.md:9` |
| 另有 `restore(agent, record)` 重新检出已删除目录；`cleanupOf(session, revision)` 只读归档清理状态 | `worktree/README.zh.md:35`、`docs/subsystems/worktrees.zh.md:148`、`:221` |
| **没有 `merge` / `remove` / 服务级列清单 API** | `worktree/src/index.ts` 的公开方法只有 `create` / `restore` / `cleanupOf`（`:164` / `:197` / `:221`）；会话投影里另有创建记录，但不是可查询的服务 API |
| 归档清理的前提：该会话不再被未归档会话引用、检出干净、目标在配置池内；**分支及其提交一律保留** | `worktree/README.zh.md`「归档清理」段 |
| 第一个参数是 **`Agent`**，不是 sessionId | `worktree/src/index.ts:164`；`docs/subsystems/worktrees.zh.md:130` |

### 1.2 模型工具：`create_worktree`

- 只有创建：`create_worktree({ name?, from? })`，成功后改变**调用会话**的当前工作目录；
  「检查、合并、移除检出目录或删除分支不属于此工具」（`packages/experimental/tool-worktree/README.zh.md:86`）。
- 因此模型可以让会话「开一个工作树并进去干活」，但没有任何「把分支并回去」的模型工具。

### 1.3 本机启用状态

- 本机 desktop profile 已启用 `include:worktree`（`@deepseek-ai/dsh-experimental-worktree`）与
  `include:tool-worktree`（`@deepseek-ai/dsh-experimental-tool-worktree`），另有 `forge` / `forge-github` /
  `forge-session` / `forge-panel`（`plugin_manager list_plugins` 实测，2026-11-15）。
- 宿主服务目录能看到 `worktrees`，签名为 `create` / `restore` / `cleanupOf`
  （`cordis_inspect_query` host `Service.listService` 实测）。本插件按可选服务软取即可，缺服务时降级。

### 1.4 「合并」在宿主侧只有一条路：forge 的变更请求合并

- `ctx.forge.merge(ref, request, signal)` 合并的是**代码托管平台上的变更请求（PR / MR）**，
  不是本地分支（`packages/experimental/forge/src/index.ts:231`、`forge/src/types.ts:61-71`）。
- 它要求：仓库有 provider（本机 bundle 只带 GitHub）、有远端、本机 `gh` 已登录；本仓 2026-11-15 复核时已有
  `origin`，但通用解不能假设每个被管理项目都有远端。
- 宿主**没有**「把本地分支 A merge 进当前检出」的通用工具；这条只能由插件自己跑 `git`（经 `ctx.subprocess`）
  或交给用户。

## 2. 本插件现状与冲突点

| 现状 | 证据 | 对「并行 + 合并」的含义 |
|---|---|---|
| 派单会话 `cwd = 任务 projectPath` | `src/host/capabilities/tasks/controller/operations.js:394`；`docs/decisions.md` D28 | 所有派单会话共用同一份检出，并行会互相踩文件 |
| 同项目同时最多 1 个派单会话；全局 `maxRunningSessions` 默认 3 | `dispatcher.js:172`（`tracker.byProject`）；D28 | 要并行必须改这条互斥，改成「按 worktree / 按任务」 |
| 任务只记 `sessionIds`，没有分支 / 检出字段 | `src/host/capabilities/tasks/model/task.js`（`sessionIds` / `source` 等） | 合并需要新增任务执行事实（分支、路径、baseCommit） |
| 工作台「会话属于项目」按 cwd 前缀判定 | `src/host/capabilities/projects/model/workbench.js:45-65`、`:145-149` | `worktree` 在项目根之下，**仍会归到该项目**，不会从工作台消失 |
| 任务完成只按会话 `turn/end` 转「待复核」 | `dispatcher.js` / D28 | 工作树里的提交或未提交改动都不影响完成判定；合并要另设门 |
| 自动派单的授权**不涉及用户项目目录**：不写盘、不创建目录 | `docs/mainline.md:81-86`（INV-5 例外） | 自动建 worktree 要写用户仓库（新分支 + 新目录），必须扩写例外 |
| 非目标写着「不做多任务并行 / 任务队列」 | `docs/roadmap.md:81` | 与「同项目多会话」直接冲突，需要用户先改口径 |
| R-32 / 0032 的 B 段已提出「派单进 worktree」 | `docs/roadmap.md:61`、`docs/changes/0032-forge-integration.md` §4 | 但 B 段只到「隔离」，**没有合并段**；本文补的是合并与并发口径 |
| DSH 允许用户手动开多个会话，同一 cwd 不做隔离 | 宿主会话模型；本插件 tracker 只数自己派出的会话（`tracker.js` 头注释） | 手动多会话现在就能并行，但会互相覆盖；worktree 是唯一现成的隔离件 |

> 结论：**宿主层「多会话 + 工作树」可行；插件层「自动同项目并行」尚未开放；「合并」两边都没有现成件。**

## 3. 目标拆解：三个问题不要混在一起

```text
项目检出（源 worktree，分支 main）
  |
  +-- 派单 A --> .agents/worktrees/task-A（分支 dsh-A，从 main 的某个本地提交建）
  +-- 派单 B --> .agents/worktrees/task-B（分支 dsh-B，同样从本地提交建）
  |
  +-- 合并门：A、B 的提交如何回到 main？
        - 干净合并 -> git merge / PR merge
        - 冲突     -> 停下，交人 / 交一个复核会话
```

1. **隔离**：每个会话一个检出，互不覆盖。宿主 `ctx.worktrees.create` 已具备。
2. **调度**：同一项目允许多个任务会话同时跑，每个任务绑定自己的检出。插件要改互斥与任务数据。
3. **合并**：把分支提交带回源检出（或集成分支 / PR）。**没有宿主件**，必须新增插件操作。

## 4. 方案对比（≥ 2 条；可叠加，不是互斥四选一）

| 路径 | 做法 | 改动面 | 代价 / 风险 | 结论 |
|---|---|---|---|---|
| **A 纯手动** | 用户 / 会话自己调 `create_worktree` 干活，结束后自己 `git merge` | 零插件改动 | 不能自动并行派单；合并全靠人；模型是否记得开工作树不可控 | 只适合当前试验，不解决任务看板 |
| **B 派单隔离 + 手动合并** | 派单时先建 worktree 再投递简报；任务记 `branch` / `path` / `baseCommit`；工作台 / 任务卡显示分支；**合并按钮由用户点击**，插件做只读预检后执行 `git merge` | `kernel/session.js` + `tasks` 调度 / 数据形状 / 合并 operation + client 展示 / 按钮 + 探针；mainline INV-5 例外 + D28 + 配置上限 | 中。写用户仓库（新分支 + 目录），合并时写源检出；失败 / 冲突要回滚；宿主不清理，需插件管 | **本次已选；手动、不自动** |
| **C B + 自动合并（半自动）** | 在 B 之上：预检无冲突且目标 HEAD 未变时自动 `git merge`；不满足则退回手动 | B 的全部 + 自动触发与并发锁 | 高。自动合并需要额外的静默写授权；**预检不能 100% 保证**，只能「冲突即 abort」，不能自动解冲突 | 后续候选；本次不选 |
| **D C + PR 流程** | 每个工作树分支 push 到远端，开 PR，用 forge 面板 / `ctx.forge.merge` 合并 | C + 远端 / `gh` 依赖；R-32 的 A / C 段 | 高且依赖 GitHub；本仓虽有 `origin`，通用解不能假设远端存在；只适合有 PR 流程的项目 | 可选，不是通用解 |

**不推荐的做法**：多个会话直接共用同一检出 + 文件分区 / 口头约定。DSH 没有跨会话文件锁，
两个会话同时写同一文件时后写覆盖先写，`git status` 也分辨不出谁改的；「最后合并」时没有可合并的独立提交。

### 4.1 为什么先 B、后 C

- B 已经覆盖「隔离 + 手动合并 + 冲突停待复核」，失败可以退回现状（`cwd = projectPath`），可回滚；
  它只要求用户点击一次，不引入静默写源检出。
- C 的自动合并要额外的静默写授权；而且预检只能降低冲突概率，**不能保证**（见 §4.2 末尾），
  先跑 B 拿到脏工作区 / 未提交 / 冲突比例的真实数据，再决定是否值得开 C。

### 4.2 B 段手动合并的语义（已选；C 若开再做自动）

1. 前置：任务会话已结束（`turn/end` / 对账完成）、工作树 `git status` 干净、源检出不脏、源检出当前分支
   是预期基线；任一不满足 → 不合并，给明确原因。
2. 预检：只读冲突检测（如 `git merge-tree` 或 `git merge --no-commit` 后立即 `--abort`），把「会不会冲突」
   先告诉用户；不要先写再回滚。
3. 执行：**用户点击**后 `git merge --no-ff <branch>`；成功记 `mergeCommit` / `mergedAt`，任务可转「已完成」，
   **仍由人确认**（沿用 D28「完成人工确认」）。
4. 冲突：`git merge --abort`，任务留在「待复核」并标 `mergeStatus = conflict`，列出冲突文件；
   **不自动开复核会话**——任务详情给一个「开复核会话」按钮，用户点击后才在源检出（`cwd = projectPath`）
   创建会话并投递冲突简报，由该会话 / 人解冲突。复核会话**只建一次**（v0.65.1 / D64）：会话 id 记进
   `reviewSessionId`，之后按钮换成「打开复核会话」，host 对重复请求回既有会话而不是再建一个。
5. 复核完成（v0.65.1 / D64）：复核会话 `turn/end` / `session/disposed` / 30s 对账时，用只读
   `git merge-base --is-ancestor <任务分支> <源检出 HEAD>` 校验是否真的合入；合入才写
   `mergeStatus = merged` + `mergeCommit` / `mergedAt`，并把仍停在「待复核」的任务转「已完成」，
   工作台待办随之移出。未合入保持冲突态，不猜完成、不写源检出。
6. 清理：合并成功后是否 `git worktree remove` + 删分支，必须单独拍板；B 段默认**不自动清理**，
   只在任务详情显示路径 / 分支；宿主归档清理照旧。

> **自动合并为什么不能保证无冲突**：冲突是「目标分支 HEAD × 任务分支 HEAD」这一对提交的属性，
> 只能在真实合并时最终判定。预检（`git merge-tree`）能发现绝大多数内容冲突，但过滤器 / CRLF / 子模块 /
> 文件模式等仍可能在实际合并时出问题；预检通过后目标分支若被别的会话推进，结果也会变。
> 所以 C 的「自动」只能是：**预检 + 记录目标 SHA + 单项目合并锁 + 实际合并失败即 `--abort`**，
> 保证「不会把冲突提交进去」，不能保证「永远不需要人」。

## 5. 若实施 B：要改的文件与验证方式（计划，不是实现）

### 5.1 文件级落点

| 层 | 文件 | 改动 |
|---|---|---|
| 装配 | `src/index.js` | 组合根加 `worktreesOf` / `agentsOf` 可选懒取器，注入 tasks（照 `sessionControllerOf` 写法） |
| 会话桥 | `src/host/kernel/session.js` | `createAndPrompt` 增加「建会话后、投递前」的钩子（或在 tasks 侧先 `create` → `prepare` → `prompt`）；失败时**不投递** |
| 派单 | `src/host/capabilities/tasks/controller/operations.js` | `handoff` 改为可选 worktree 流程：建会话 → 取 Agent → `worktrees.create` → 校验 cwd → 投递；失败不改任务、留空会话并给出稳定错误码 |
| 并发 | `src/host/capabilities/tasks/controller/dispatcher.js`、`tracker.js` | 同项目互斥改成「全局 `maxRunningSessions`（默认 8）+ 每项目 `maxRunningPerProject`（默认 3）」；tracker 增加按项目计数；开关关闭时逐字保持现状 |
| 配置 | `src/host/kernel/config.js`、`src/index.js` | `Config` 增加 `maxRunningPerProject`（1..10，默认 3）；`maxRunningSessions` 默认 3 → 8（仍 1..10）；插件页表单同步 |
| 数据 | `src/host/capabilities/tasks/model/task.js` | 任务新增只读执行事实（如 `worktree: { path, branch, baseCommit, repositoryRoot }`）与合并状态；校验 / 版本兼容 / 活动记录同源 |
| 合并 | 新 `tasks` operation + `controller`（如 `merge.js`）+ 路由 | **仅手动**：前置检查、只读预检、`git merge`、冲突回滚、冲突态；**不自动合并、不自动开复核会话**；复用现有 operation 层（INV-7） |
| client | `src/client/capabilities/tasks/view/task-detail.js` 等 | 分支 / 工作树字段、合并按钮、冲突态、`开复核会话` / 创建后 `打开复核会话`；样式只走 DSH 令牌（D22） |
| 探针 | `scripts/probe-host.mjs` / `scripts/probe-client.mjs` | 假 `worktrees` / 假 `agents` / 假 `subprocess`：成功、创建失败不投递、脏工作树拒绝合并、冲突回滚、开关关闭退回现状 |
| 闸门 | `scripts/build-client.mjs`、`docs/modules/index.json` | 新 client 文件登记 SOURCES 与台账；跑 `pnpm check` |
| 文档 | `docs/mainline.md`、`docs/decisions.md`、`docs/roadmap.md`、`README.md`、本文 / 0032 | INV-5 例外扩写、D28 补 worktree cwd 口径、需求状态与版本历史 |

### 5.2 关键时序（B 段）

```text
controller.create({ cwd: projectPath })      // 只建会话，不启动首轮
  -> resolveAgent(sessionId)                 // 拿到 Agent（worktrees.create 的入参）
  -> worktrees.create(agent, { from: 'HEAD' })
  -> workingDirectory.set 已在服务内完成
  -> controller.prompt({ sessionId, ... })   // 首轮开始，已在 worktree 里
```

- 建会话**不会**自动开跑：`createSession` 只创建 Agent 并 announce（`packages/api/session-controller/src/agent.ts:229-232`、
  `:436-450`），首轮由 `prompt` 启动。所以「先建会话 → 再建 worktree → 再投递」是可行的。
- 若 `worktrees.create` 失败：**不投递**，任务保持不变；已建的空会话可留给用户打开 / 归档。
- 若投递失败但 worktree 已建：任务不变，记录失败；工作树可保留（分支 / 目录）供重试，需在说明里写清。

### 5.3 验证方式

1. **静态 / 文档闸门**：`node scripts/check-docs.mjs`；改代码后 `pnpm check` 全绿。
2. **host 探针（零联网）**：假 `worktrees.create` 成功 / 抛错 / 超时；断言「失败不投递」「任务字段正确」
   「开关关闭时 cwd 仍为 projectPath」「同项目并发按新口径」「合并冲突回滚且任务不变」。
3. **client 探针**：任务详情显示分支 / 工作树；合并按钮的状态（可合并 / 有冲突 / 前置不满足）；
   空态与错误态；不引第三方 UI。
4. **实机验收（临时 git 仓库，不碰本仓）**：
   - 两个任务改不同文件 → 两个 worktree 并行完成 → 依次合并成功；
   - 两个任务改同一行 → 第二个合并报冲突、`--abort` 后源检出无残留；
   - 源检出脏 / 任务会话未结束 / 工作树未提交 → 合并被拒绝且原因可读；
   - 关闭开关 → 与现状逐字一致。
5. **清理**：确认合并后 / 归档后宿主与插件各自删了什么、留了什么；不能误删用户工作树。

## 6. 风险与边界（实施前必须回答）

| 风险 | 说明 | 建议默认 |
|---|---|---|
| 源检出脏 | worktree 从**本地提交**建；未提交 / 未跟踪文件不会复制过去，任务会话看不到当前改动 | 派单前检测并提示「先提交」；不自动提交用户文件 |
| 工作树未提交 | 会话结束时可能只有工作区改动；没有提交就没有可合并的分支 | 任务简报要求「完成前提交」；合并门前置检查 `git status` 干净，否则标「待提交」 |
| 冲突 | 两个分支改同一处，`git merge` 必冲突；自动解冲突不可靠 | 只做冲突预检 + 回滚；冲突交人 / 复核会话，不自动 rebase |
| 写用户仓库 | 自动建 worktree 会新增分支 + 目录；合并会改源检出 | 默认关闭；用户显式开启 + 合并必须点击；扩写 INV-5 例外 |
| 宿主不清理 | 离开 / 失败都保留分支与目录；归档清理只处理干净且无人引用的检出 | 插件提供「本插件创建的」列表 / 回收；校验分支前缀，不碰用户工作树 |
| `.agents` 已存在 | 宿主只在**自己创建父目录**时写 `.gitignore`；已有 `.agents` 时主检出可能看到未跟踪的工作树目录 | 合并前置要求干净；文档写明；不自动改用户 `.gitignore` |
| 沙箱策略 | `worktrees.create` 用**调用 Agent 的写权限**；派单会话若只读 / 受限，建树失败 | 建树失败即不投递；任务留就绪并报可读错误 |
| 工作树里的项目元数据 | `.vibe-studio` 的 `status.json` / `modules.json` / `mcp.json` / 旁注若未提交，不会出现在工作树；技能发放仍会从 worktree 向上找到项目根 manifest（`skills-provider.js` 最多上溯 8 层），但会话直接读这些文件会读不到 | 任务说明里写清；需要时由会话在 worktree 内重新生成，不要假设主检出状态 |
| 会话 cwd / UI | 会话 header cwd 仍是项目根；本插件 `listSessions` 只拿会话摘要的 `cwd`（通常仍是项目根），所以工作台按前缀仍能归项目；若宿主把它更新为 worktree 路径，也仍在项目根之下 | 任务卡显示分支 / 路径；不要按 cwd 精确相等归项目 |
| 并发上限 | 同项目多任务会一起吃全局上限；8 个并发会话的 CPU / 内存 / 模型配额压力都不小 | 已定全局 8、同项目 3；保留配置项，用户可下调 |
| 合并顺序 | 后合并的分支基于旧 HEAD，可能需要先合并基线再解冲突 | 顺序合并、冲突即停；不做自动 rebase / 强推 |
| 远端 / PR | 本地合并不产生 PR；forge 合并要求 GitHub + `gh` | 本地合并为主；PR 作为可选路径 D |

## 7. 已拍板（2026-11-15）与剩余

| 题 | 结论 |
|---|---|
| 做到哪一步 | **B**：隔离 + 手动合并；C（自动合并）/ D（PR）本次不做 |
| 自动合并怎么保证无冲突 | **不自动合并**；预检不能 100% 保证，B 只在用户点击后合并，冲突即 `--abort`（详见 §4.2） |
| 冲突处理 | 停在「待复核 / 冲突」；**人工点击**「开复核会话」才创建会话，不自动开；会话**只建一次**，之后按钮变「打开复核会话」（v0.65.1 / D64） |
| 提交责任 | 任务会话完成前**自行提交**；插件不代提交，合并门拒绝脏工作树 |
| 并发 | 全局 8、同项目 3 |
| 需求归属 | 并入 [R-32 / 提案 0032](changes/0032-forge-integration.md) 的 B 段 |

**剩余待拍板**：合并目标（源检出当前分支 / 专用集成分支）、清理责任（保留 / 回收）、批准开工。
已拍板前置：开关默认关，且**必须先启用 DSH 自带工作树**；缺服务时灰置开关并由 host 拒绝启用。

## 8. 证据索引

- 工作树服务：`packages/experimental/worktree/src/index.ts:94`（目录默认值）、`:164`（create）、`:197`（restore）、
  `:221`（cleanupOf）、`:253`（`from` 默认 HEAD）、`:287`（切换目录）；`worktree/README.zh.md:35`（语义与限制）。
- 模型工具：`packages/experimental/tool-worktree/README.zh.md:86`（只负责创建）。
- 合并：`packages/experimental/forge/src/index.ts:231`（PR merge）、`forge/src/types.ts:61-71`（mergeability / method）。
- 本机启用：`plugin_manager list_plugins`（`include:worktree` / `include:tool-worktree`）、
  `cordis_inspect_query` host `Service.listService`（`worktrees` 服务目录）。
- 本插件派单：`src/host/capabilities/tasks/controller/operations.js:394`、
  `src/host/capabilities/tasks/controller/dispatcher.js:172`、`src/host/kernel/session.js:67`、
  `src/host/capabilities/tasks/model/task.js`。
- 工作台归属：`src/host/capabilities/projects/model/workbench.js:45-65`、`:145-149`。
- 约束：`docs/mainline.md:81-89`（INV-5 例外 / INV-6）、`docs/decisions.md` D7 / D28、
  `docs/roadmap.md:61`（R-32）、`:81`（非目标）。
- 既有方案：`docs/forge-integration.md` §3 路径 B、`docs/changes/0032-forge-integration.md` §4 / §4.3。
