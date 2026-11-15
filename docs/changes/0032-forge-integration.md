---
status: approved
created: 2026-11-06
approved: 2026-11-15
scope: src/index.js, src/host/kernel/session.js, src/host/kernel/config.js, src/host/capabilities/tasks, src/client/capabilities/tasks, src/client/capabilities/projects, scripts/, docs/
requires: R-32
issue: 让 dsh-vibe-studio 接入宿主 Git worktree：派单时一个任务一个检出、同项目多会话并行、任务详情手动合并；2026-11-15 用户选定 B 段并批准实施（合并到源检出当前分支、提供回收按钮）
---

# 0032 forge 套装接入（B 段：派单进 worktree + 手动合并）

> 关联需求：[R-32](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 调研底稿：[forge-integration.md](../forge-integration.md)、[worktree-parallel-editing.md](../worktree-parallel-editing.md)

## 0. 选路记录（2026-11-15）

| 题 | 用户结论 |
|---|---|
| 做到哪一步 | **B**：派单隔离 + 手动合并；C（自动合并）/ D（PR）本次不做 |
| 自动合并如何保证无冲突 | **不做自动合并**。预检不能 100% 保证；B 只在用户点击后合并，冲突即 `--abort` |
| 冲突处理 | 停在「待复核 / 冲突」；**人工点击**「开复核会话」才创建会话，不自动开 |
| 提交责任 | 任务会话完成前**自行提交**；插件不代提交，合并门拒绝脏工作树 |
| 并发 | 全局 `maxRunningSessions` = **8**；同项目 `maxRunningPerProject` = **3** |
| 工作树开关 | **默认关**；必须先启用 DSH 自带工作树（`ctx.worktrees` 可用），否则开关灰置 + host 拒绝启用 |
| 合并目标 | **源检出当前分支**（2026-11-15 用户拍板）；专用集成分支仍留作后续选项 |
| 回收 | **提供手动回收按钮**（2026-11-15 用户拍板）：合并后由用户点击，只回收本插件创建、已合并、干净、无运行会话的工作树 / 分支 |
| 需求归属 | 并入本提案（R-32）的 B 段，不新开 `R-77` |

> 2026-11-06 用户曾明确「暂时还不做，先写提案」；本提案保留 A / C 段作为后续可选，但**本次只实施 B**。

## 1. 背景与问题

**现状**：DSH 有工作树能力 `ctx.worktrees`（`create` / `restore` / `cleanupOf`）与模型工具 `create_worktree`，
已在 desktop profile 启用（`include:worktree` / `include:tool-worktree`）。它只负责「从本地提交建新分支 + 检出、
把会话切进去、归档时按策略清理」，**不提供合并、删除分支或服务级清单**。
forge 套装的 `ctx.forge.merge` 合并的是 GitHub PR，不是本地分支（证据见调研底稿 §1）。

**问题**：

1. 本插件所有派单会话共用同一个检出（`cwd = 任务 projectPath`），同项目同时只允许 1 个派单会话；
   并行任务会互相踩工作区，任务看板无法「同一项目多会话并行」。
2. 任务只记 `sessionIds`，没有分支 / 检出字段，也没有「这个任务的改动在哪、合并没有」的事实。
3. 即使会话被放进 worktree，宿主也没有「把分支合回源检出」的能力；合并必须由本插件新增手动操作。

**证据**：派单 cwd `src/host/capabilities/tasks/controller/operations.js:394`；同项目互斥
`src/host/capabilities/tasks/controller/dispatcher.js:172`；工作树服务契约
`packages/experimental/worktree/src/index.ts:164`；工具只创建
`packages/experimental/tool-worktree/README.zh.md:86`；约束 `docs/mainline.md:81-86`（INV-5 例外）与 D28。

## 2. 目标与非目标

**目标（B 段）**：

- 派单时先建会话、取 Agent、`ctx.worktrees.create(agent, { from: 'HEAD' })`、再把任务简报投递到该会话；
  **建树失败不投递**，任务状态不变。
- 任务记录 `worktree: { path, branch, baseCommit, repositoryRoot }` 与合并状态；任务详情显示分支 / 路径。
- 同项目最多 3 个派单会话、全局最多 8 个；每个任务一个工作树，互不覆盖。
- 任务会话结束照旧转「待复核」；合并由用户在任务详情**手动点击**：
  前置检查 → 只读冲突预检 → `git merge --no-ff` → 成功记 `mergeCommit` / `mergedAt`；
  冲突则 `--abort`，任务留「待复核」+ `mergeStatus = conflict`，列出冲突文件。
- 冲突态提供「开复核会话」按钮：**用户点击后**才在源检出（`cwd = projectPath`）创建会话并投递冲突简报；
  不自动开、不自动解冲突。
- 任务会话完成前自行提交到自己的 worktree 分支；合并门拒绝脏工作树。插件**不代提交**。

**非目标**：

- **不做自动合并 / 自动解冲突**；预检通过也不等于永远无冲突（见 §4.6）。
- 不做远端 push / PR / 变更请求状态（A / C 段、D 路径本次不做）。
- 不新增工作树实现：创建 / 恢复只经 `ctx.worktrees`，不自己跑 `git worktree add`（INV-1）。
- 不自动清理工作树 / 分支；宿主归档清理照旧，插件**只提供用户点击的「回收工作树 / 分支」**。
- 不把 `client-ui-forge` 加进 `dsh.client.inject`，不对 forge 包声明包依赖。
- 不改宿主文件、不要求宿主升级。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 规则单一实现源 | 是（有风险） | 工作树只经 `ctx.worktrees`；合并是 `git` 操作，不重写 forge / PR 状态机；分支 / 路径是任务执行事实，不做第二份「项目锚点」 |
| INV-2 双半身单向契约 | 否 | client 仍只经本插件路由；host 只经 `ctx.worktrees` / `ctx.sessionController` / `ctx.subprocess` 与 `node:` 内置 |
| INV-3 永不 crash boot | 是 | `worktrees` / `sessionController` / `subprocess` 全部按可选服务软取；缺服务 → 退回普通派单或按钮不可用 |
| INV-4 零外部运行时依赖 | 否 | 不新增依赖；不 import worktree / forge 包 |
| INV-5 副作用只在用户点击后 | **是** | 派单建 worktree 是后台写用户仓库（需显式开关）；合并与「开复核会话」都只在用户点击后发生；扩写 INV-5 例外（§4.7） |
| INV-6 长任务不阻塞 | 是 | 建树 / 合并走 job + 日志或带超时的异步操作，不阻塞面板 |
| INV-7 面板与工具共用 operation 层 | 是 | 合并检查 / 执行只在 tasks operation，面板只调用它 |
| INV-8 文档与代码同变更 | 是 | 同期更新 README / mainline / decisions / roadmap / 本文 / 调研底稿 |
| INV-9 先提案后代码 | 是 | 本提案即产物；置 `approved` 前不动 `src/` |
| INV-10 项目事实唯一锚点 | 是 | 工作树 / 合并状态只是任务执行事实，不进入「是否被管理」判定 |
| 红线 R-D（不后台静默写用户目录） | **是** | 自动派单建 worktree 必须由用户显式开启；合并必须点击，不静默 |
| 红线 R-I（不跳提案） | 无 | 本提案 |
| 红线 R-J（不自行 kill / 重启 DSH） | 无 | 宿主侧无需改动 |

## 4. 已选路径 B 的细节

### 4.1 派单时序（必须是「建树在首轮之前」）

```text
controller.create({ cwd: projectPath })      // 只建会话，不启动首轮
  -> resolveAgent(sessionId)                 // 拿 Agent（worktrees.create 的入参）
  -> worktrees.create(agent, { from: 'HEAD' })
  -> 校验返回 path / 写入任务 worktree 事实
  -> controller.prompt({ sessionId, ... })   // 首轮开始，已在 worktree 里
```

- `createSession` 只创建 Agent 并 announce，首轮由 `prompt` 启动（`packages/api/session-controller/src/agent.ts:229-232`、`:436-450`）。
- `worktrees.create` 失败：**不投递**，任务保持原状态；已建空会话留给用户打开 / 归档。
- 投递失败但工作树已建：任务不变，记录失败；工作树保留供重试，说明里写清。
- 开关关闭 / 缺 `worktrees` / 缺 Agent：退回现状（`cwd = projectPath`），不半启用。

### 4.2 任务数据

只加执行事实，不加第二个项目锚点：

```js
worktree: { path, branch, baseCommit, repositoryRoot } | null
mergeStatus: 'none' | 'pending' | 'conflict' | 'merged'
mergeCommit: string | null
mergedAt: string | null
```

- 任务库 JSON 形状变化 → 探针 / 活动记录 / client 归一同步；旧任务缺字段按 `null` / `none`。
- 不把工作树路径写进 `projectPath`；`worktree` 只描述「这次任务在哪跑」。

### 4.3 并发与配置

- 现有 `maxRunningSessions` 默认 3、上限 10；改为 **默认 8**（仍 1..10）。
- 新增 `maxRunningPerProject`：**默认 3**（1..10）；`dispatcher.js` 用 `tracker` 按项目计数，
  不再用「同项目有任意一个就拒绝」。
- 开关关闭时：`cwd = projectPath`、同项目仍按旧口径（建议保留原互斥），行为与现状逐字一致。
- **前置检测（2026-11-15 用户要求）**：只有 `ctx.worktrees` 可用时开关才可开。配置卡片里工作树段显示
  「DSH 工作树服务：未检测到」+「去插件页启用」；开关灰置。host 侧在派单时再校验一次（防手改配置或
  服务中途消失）；缺服务时**拒绝派单并提示**（fail-closed，不退回共享源检出；配置卡保存本身由宿主设置服务
  写入，插件只能在派单时拒绝）。
- 8 个并发会话的资源压力要写进配置说明；用户可下调。

### 4.4 提交责任：会话提交 vs 插件代提交

| 维度 | 任务会话自行提交（**选这个**） | 插件合并前代提交（**不选**） |
|---|---|---|
| 提交者 / 作者 | 会话 / Agent，提交信息可带任务 id | 插件，作者是宿主进程 |
| 内容边界 | 会话按任务范围 `git add` / `commit` | 插件只能 `git add -A` / `-u`，容易带进无关文件、生成物、敏感文件 |
| 时机 | 任务完成前，工作树留下可合并提交 | 任务结束后、合并前，晚一步才发现问题 |
| 可追溯 | 提交历史与任务一一对应 | 提交与任务的关系靠插件补记 |
| 风险 | 会话可能忘记 / 提交噪声 → 合并门拒绝并给原因 | 静默写入 + 不可控内容，违反 INV-5 / R-D 的风险更高 |

**结论**：任务简报明确要求「完成前提交到本工作树分支」；合并门前置检查 `git status` 必须干净，
脏则拒绝并提示「回到会话提交 / 或手动处理」，**不自动 `git add -A`**。若以后要降低摩擦，
可加「列出文件 + 用户确认」的**手动**代提交按钮，仍不是自动。

### 4.5 手动合并语义（B 段）

1. 前置：任务不在运行、工作树 `git status` 干净、源检出不脏、源检出当前分支是预期基线、无进行中的
   merge / rebase；任一不满足 → 不合并，给可读原因。
2. 预检：只读冲突检测（`git merge-tree` 或 `git merge --no-commit` 后立即 `--abort`），
   把「会不会冲突」先告诉用户；不先写再回滚。
3. 执行：**用户点击**后 `git merge --no-ff <branch>`；成功记 `mergeCommit` / `mergedAt`，
   任务可转「已完成」，仍由人确认（D28 口径）。默认目标是**源检出当前分支**（干净且是预期基线）；
   「专用集成分支」是后续选项（见 §9），B 段不实现。
4. 冲突：`git merge --abort`，任务留「待复核」+ `mergeStatus = conflict`，列出冲突文件；
   **不自动开复核会话**。
5. 复核：任务详情的「开复核会话」按钮（仅冲突态可用）由用户点击后，才用
   `cwd = projectPath` 创建会话并投递「分支 / 目标 / 冲突文件 / 要求解决并提交」的简报；
   该会话在源检出里完成合并与提交，仍由人验收。
6. 清理：B 段**不自动清理**工作树 / 分支；任务详情显示路径 / 分支，并在合并成功后提供「回收工作树 / 分支」按钮。
   点击后才执行 `git worktree remove <path>` + `git branch -d <branch>`：只处理本插件创建、已合并、干净、
   没有运行中会话的检出；不合并、不回滚，也不碰用户自己的工作树。回收后任务保留事实与 `worktreeRemovedAt`。

### 4.6 为什么不做自动合并（回答「怎么保证无冲突」）

**不能提前保证。** 冲突是「目标分支 HEAD × 任务分支 HEAD」这一对提交的属性，只能在真实合并时最终判定：

- `git merge-tree` 预检能发现绝大多数内容冲突，但过滤器 / CRLF / 文件模式 / 子模块 / 二进制等
  仍可能在实际合并时不同；预检通过后目标分支若被别的会话推进，结果也会变。
- 因此「自动合并」只能做到：**预检 + 记录目标 HEAD SHA + 单项目合并锁 + 实际合并失败即 `--abort`**，
  保证「不会把冲突提交进去」，不能保证「永远不需要人」。
- 本次选 B：合并必须用户点击；冲突即停，人工触发复核。C 段若以后要做，先按上述护栏补提案，
  并单独批准「自动写源检出」的授权。

### 4.7 必须先改的约束（开工前）

1. `docs/mainline.md:81-86` 的 **INV-5 例外**：扩写「自动派单可为任务创建 Git worktree（新分支 + 目录），
   但不得修改源检出工作区文件；合并与开复核会话必须由用户显式点击」。
2. **D28**：派单语义从「`cwd = 任务 projectPath`、同项目 1 个」改为「worktree 模式下 `cwd = 工作树`、
   全局 8 / 同项目 3；开关关闭时退回原口径」，并补「任务会话自行提交」。
3. `docs/roadmap.md:81` 的**非目标**「不做多任务并行 / 任务队列」需要收窄为「不做自动合并 / 自动解冲突」，
   并把「多任务并行」从非目标移出（改为 B 段能力）。
4. 新增 / 更新决策：worktree 模式与 cwd 来源、合并门前置条件、冲突复核由人触发。

### 4.8 A / C / D 的处理

- **A 只读状态**（分支 / PR 进工作台）与 **C 任务↔变更请求绑定**仍保留为后续可选，不在本次实施。
- **D PR 流程**依赖远端 / `gh`，只适合有 PR 流程的项目，不作为通用解。
- 本提案不再把 A 当「第一步」；用户 2026-11-15 已选 B。

## 5. 改动清单（批准后执行）

| 层 | 文件 | 改动 |
|---|---|---|
| 装配 | `src/index.js` | 组合根加 `worktreesOf` / `agentsOf` / `subprocessOf` 可选懒取器，注入 tasks；不新增业务逻辑 |
| 配置 | `src/host/kernel/config.js` | `maxRunningSessions` 默认 8；新增 `maxRunningPerProject` 默认 3；`normalizeConfig` 实时 getter |
| 会话桥 | `src/host/kernel/session.js` | `createAndPrompt` 增加「建会话后、投递前」的钩子（或拆成 `create` / `prompt` 两步）；失败不投递 |
| 派单 | `src/host/capabilities/tasks/controller/operations.js` | `handoff` 可选 worktree 流程；失败不改任务、留空会话、稳定错误码 |
| 并发 | `src/host/capabilities/tasks/controller/dispatcher.js`、`tracker.js` | 全局 8 + 同项目 3；tracker 增加按项目计数；开关关闭退回原口径 |
| 数据 | `src/host/capabilities/tasks/model/task.js`、`task-brief.js` | `worktree` / `mergeStatus` / `mergeCommit` / `mergedAt`；简报要求完成前提交 |
| 合并 | 新 `src/host/capabilities/tasks/controller/worktree.js` + `operations` + 路由 | 工作树 adapter、前置检查、只读预检、`git merge --no-ff`、冲突 `--abort`、合并 / 复核 / 回收；复用 operation 层 |
| git | 新 `src/host/kernel/git.js` | 项目初始化与任务合并共用 subprocess 适配（INV-1）；projects 的 git 文件改为 re-export |
| client | `src/client/capabilities/tasks/view/task-detail.js` 等 | 分支 / 路径、合并按钮、冲突态、开复核会话按钮；样式走 D22 令牌 |
| client 配置 | `src/client/capabilities/projects/view/settings-card.js`、`src/client/app.js`（或新增 `worktree-settings` 组件） | 插件配置卡新增「工作树」段：前置状态 / 灰置开关 / 并发上限；宿主服务不可用时不可开启 |
| 设计稿 | `.vibe-studio/sketch/vibe-studio-worktree-task.html`、`--conflict.html`、`-settings.html` | 已出三份稿（正常 / 冲突 / 配置前置），等用户旁注；只读 HTML，插件不写 |
| 探针 | `scripts/probe-host.mjs`、`scripts/probe-client.mjs` | 假 `worktrees` / `agents` / `subprocess`：建树失败不投递、开关关闭退回、全局 / 项目并发、脏工作树拒绝、冲突回滚、复核会话仅在点击后创建 |
| 闸门 | `scripts/build-client.mjs`、`docs/modules/index.json` | 新 client 文件登记 SOURCES 与台账 |
| 文档 | `README.md`、`docs/mainline.md`、`docs/decisions.md`、`docs/roadmap.md`、本文、调研底稿、`AGENTS.md` | INV-5 例外、D28、非目标、版本历史、验收说明 |

## 6. 行为变化

- 开关**关闭**：与现状逐字一致（`cwd = projectPath`，同项目 1 个，无合并按钮）。
- 开关**打开**：派单会话进入 `.agents/worktrees/<branch>`；同项目最多 3、全局 8；任务详情显示分支 / 路径；
  任务结束后由用户点击合并；冲突停「待复核」，用户点击后才开复核会话。
- 源检出只在用户点击合并 / 开复核会话时被写；派单本身只新增分支 + 工作树目录，不改源检出工作区文件。
- A / C / D 的行为本次不出现。

## 7. 风险与回滚

| 风险 | 影响 | 回滚 / 缓解 |
|---|---|---|
| 建 worktree 写用户仓库 | 新分支 + 新目录；宿主不清理 | 开关默认关（建议）；失败不投递；文档写明；后续提供手动回收 |
| 源检出脏 / 工作树未提交 | 合并前置失败，任务卡住 | 合并门拒绝并给原因；简报要求完成前提交；不自动代提交 |
| 合并冲突 | 源检出可能留下 merge 状态 | 只读预检 + `--abort`；任务标 `conflict`；人工复核 |
| 目标分支被推进 | 预检结果过期 | 记录目标 SHA；合并前重读；不一致就重预检 / 拒绝 |
| 并发合并 | 两个合并同时写源检出 | 单项目合并锁 / job 串行；同一时刻只允许一个 merge |
| 8 个并发会话 | CPU / 内存 / 模型配额压力 | 全局 / 项目上限可配置；文档提示 |
| 工作树目录被主检出看到 | 未跟踪目录污染 `git status` | 合并前置要求干净；不自动改 `.gitignore`；文档写明 |
| 归档清理与任务引用 | 工作树被宿主清理，路径失效 | 任务记录保留 `repositoryRoot` / `baseCommit`，可用 `worktrees.restore` 重建；或合并前不归档 |
| 把 `client-ui-forge` 加进依赖 | 客户端模块图缺包大声失败 | 明确禁止；只软取 `ctx` |
| 自起轮询 / 自写 worktree | 与宿主重复（INV-1） | 只用 `ctx.worktrees`；不自己 `git worktree add` |

**整体回滚**：开关关闭即回到现状；合并 / 复核是独立 operation，撤路由与按钮即停；已建工作树 / 分支保留，
由用户手动处理，不自动删除。

## 8. 验证（实施时执行）

**自动化**：

- `pnpm check` 全绿（含 `check-docs` / 台账 / 两个探针）。
- host 探针：假 `worktrees.create` 成功 / 抛错 / 超时；断言「失败不投递」「任务字段正确」
  「开关关闭时 cwd 仍为 projectPath」「全局 8 / 同项目 3」「脏工作树拒绝合并」「冲突 `--abort` 且任务不变」
  「复核会话只在点击后创建」「缺服务降级」「缺 `worktrees` 时开关不可启用、派单退回普通模式」。
- client 探针：任务详情分支 / 路径、合并按钮三态、冲突态、开复核会话按钮、空态 / 错误态；
  配置卡前置状态与灰置开关；不引第三方 UI。
- 文档闸门：`check-docs` 通过；新 client 文件登记 SOURCES 与台账。

**实机验收（临时 git 仓库，不碰本仓）**：

1. 打开配置卡：未启用 DSH 工作树时开关灰置、显示「去插件页启用」；启用 DSH 工作树后开关可用；
2. 打开开关，派两个任务改不同文件，预期两个 `.agents/worktrees/dsh-*`，同项目 2 个会话并行；
3. 两个任务完成并各自提交，依次点合并，预期成功、源检出出现两个 merge commit / 或 fast-forward；
4. 两个任务改同一行，第二个合并预检报冲突，点合并后 `--abort`，任务留「待复核 / 冲突」，
   点「开复核会话」才创建会话；
5. 工作树未提交 / 源检出脏 / 任务仍在跑 → 合并被拒绝且原因可读；
6. 关掉开关再派，预期回到 `.`，同项目互斥与现状一致；
7. 全局 8 / 同项目 3：第 4 个同项目任务留「就绪」，跨项目第 9 个也留「就绪」。

**验收标准**：上述每条可判定；缺服务 / 开关关闭时既有功能零变化；合并冲突不污染源检出。

## 9. 拍板结果（2026-11-15）

- [x] 合并目标：**源检出当前分支**；专用集成分支留作后续选项。
- [x] 回收：**要手动回收按钮**；只在用户点击后执行，安全门见 §4.5 第 6 条。
- [x] 批准本提案（`approved`）并开始实施。

> 已拍板：默认关；必须先启用 DSH 工作树；冲突停在待复核；复核会话由人工点击创建；任务会话自行提交；
> 全局 8 / 同项目 3；合并到源检出当前分支；手动回收；并入本提案。UI 设计稿见
> `.vibe-studio/sketch/vibe-studio-worktree-*.html`。

## 10. 实施记录（2026-11-15，v0.63.0）

- 已实施 B 段：`worktreeMode` / `maxRunningPerSession` 配置、派单建树（失败不投递）、任务 `worktree` 与
  `mergeStatus` 事实、同项目 3 / 全局 8、预检 / 合并 / 冲突回滚 / 复核会话 / 手动回收、任务详情工作树区、
  配置卡前置（服务不可用时开关灰置）。
- 合并目标按用户拍板固定为「源检出当前分支」；专用集成分支未实现。
- 验证：`pnpm check` 全绿；host 探针新增工作树派单 / 合并 / 冲突 / 建树失败 / 回收断言；
  client 探针新增工作树详情、预检 / 复核、配置卡四项写入断言。
- 偏差：预检能在写源检出前发现冲突时，不执行 `git merge`，因此没有 `--abort`；真实合并失败路径仍有
  `--abort` 兜底。两者都保证「不提交冲突」。工作树模式已开但服务不可用时采取 **fail-closed**（拒绝派单，
  不退回普通派单），避免在用户不知情时把多个会话放回同一源检出。
- UI 设计稿（`.vibe-studio/sketch/vibe-studio-worktree-*.html`）按用户「现在的 UI 可以」保留；回收按钮在
  合并成功态出现在任务详情。
- v0.65.1 补两处（D64）：复核会话按任务 `reviewSessionId` 只建一次，创建后按钮变「打开复核会话」；
  复核会话结束 / 对账时只按 `git merge-base --is-ancestor` 事实回写，合入才 `merged` + 已完成，
  工作台待办随之更新。未合入仍保持「待复核 / conflict」。
