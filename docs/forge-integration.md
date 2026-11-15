# forge 套装接入调研 — dsh-vibe-studio

> 状态：**调研稿**（2026-11-06，计划模式产出）。本文回答「`@deepseek-ai/dsh-experimental-forge-bundle`
> 是什么、接到本插件代价多大、三条路径怎么选」；结论已转成 [提案 0032](changes/0032-forge-integration.md)
> （`R-32`，2026-11-06 用户「暂时还不做」；2026-11-15 批准 B 段并 v0.63.0 实施）。本文只解释与取证，**不承载需求状态、不写实现**。
> **2026-11-15 更新**：用户已选 **B（派单进 worktree + 手动合并）**，并入提案 0032；本文 §3 / §5 的选路建议是
> 2026-11-06 的历史判断，最新口径见提案 [0032](changes/0032-forge-integration.md) §0 / §10。
> 事实来源：DSH 源码检出 `packages/experimental/**`（只读）+ 本机运行中的 desktop profile 实时服务目录
> （`cordis_inspect_query` host/Service、`plugin_manager list_plugins`）。

## 0. 一句话结论

forge 套装不是「给插件用的能力」，而是**会话级**的「变更请求面板 + 工作树」功能：它把 PR 状态与
「新会话在自己的 Git worktree 里开始」挂到宿主会话 UI 上，**没有给第三方插件的 HTTP 路由、也没有模型工具**。
本插件能接的只有两样东西——`ctx.forge` 的只读查询、`ctx.worktrees` 的 Git 检出——而且必须在服务缺失时静默降级。

## 1. 这个插件是什么

### 1.1 装配：一张 patch 插 6 行，没有自己的运行时逻辑

`packages/experimental/forge-bundle/cordis.patch.yml:1-17` 只有一个 `insert`，行结构是：

| 行 id | 包 | 形态 |
|---|---|---|
| `forge` | `@deepseek-ai/dsh-experimental-forge` | 服务定义（provider 注册表 + 共享轮询） |
| `forge-github` | `@deepseek-ai/dsh-experimental-forge-github` | GitHub provider，依赖宿主 `gh` |
| `forge-session` | `@deepseek-ai/dsh-experimental-forge-session` | 变更请求 ↔ Session 绑定 |
| `optional-forge-panel` | `cordis:group`，`isolate: { worktrees: true }` | 分组，内含下面两行 |
| ├ `forge-worktree` | `@deepseek-ai/dsh-experimental-worktree` | worktree 服务（组内作用域） |
| └ `forge-panel` | `@deepseek-ai/dsh-experimental-client-ui-forge` | 宿主 Remote + Web/Desktop 客户端面板 |

- bundle 属 `OPTIONAL_BUNDLES`，**发布即默认关闭**，从「插件」页「官方」分组一键开启（README 同述）。
- `isolate: { worktrees: true }` 让这套装拥有**独立作用域**的 `worktrees` 服务，因此可与 Git Worktrees 套件
  （`tool-worktree`，非隔离的 `worktree` 行）同时启用而互不覆盖。
- 客户端只有 `client-ui-forge` 一个包，`dsh.client.platform: 'web'`；Desktop 窗口加载同一份 web 前端，两边都会加载。

### 1.2 服务面（本机实测）

| ctx 键 | 关键方法 | 说明 |
|---|---|---|
| `ctx.forge` | `repositoryFromRemote` / `findByHead` / `fetchChecks` / `watch` / `latest` / `diff` / `fileText` / `merge` / `markReady` | provider 注册表；**同一变更请求的监听方共享一个轮询循环** |
| `ctx.forgeSession` | `changeRequests(session)` / `track` / `discoverBranch` / `dismiss` / `watch` | Session 级绑定，范围是「这个会话碰过的 PR」 |
| `ctx.forgePanel` | 17 个 `@Remote` 方法 / 流（`follow` / `branches` / `track` / `requestWorktree` / `localDiff` / `merge` …） | 面板自己的宿主 Remote，**给面板客户端用的，不是插件 API** |
| `ctx.worktrees` | `create(agent, { name?, from? })` / `restore(agent, {...})` | 注意第一个参数是 **`Agent`**，不是 sessionId |

硬依赖（Cordis `inject`，缺服务时整套静默等待、不报错）：`sessions` / `sessionProjections` / `workingDirectory` /
`fs` / `subprocess` / `sandbox` / `sandboxPolicy` / `agents`。

### 1.3 UI 落点：全在宿主会话 UI，不碰第三方面板座位

`client-ui-forge/src/client/mount.ts:227-281` 注册 9 处：右侧栏两个标签页（变更请求面板 + 变更 diff 视图）、
标题栏按钮、新会话「工作树」勾选与基准分支菜单、输入框上方创建 / 失败 / 缺失进度卡、toast、
会话行的分支图标与悬浮卡片。**不占用 `sidebar.panellist`，也不注册 `main` 面板**，与本插件两个左栏入口互不冲突。

### 1.4 数据与持久化

- **变更请求绑定** = Session 日志里的插件记录（`plugin:forge-session/binding` 等），不是 profile 存储；
  fork / 恢复会话会带走绑定。
- **worktree 请求** = Session 日志插件记录（`plugin:client-ui-forge/worktree`），同样随会话走。
- **唯一写 profile 存储的**是面板的会话列表状态（storage-domain `forge_panel_change_requests`，派生数据，可丢）。
- worktree 落在 `<检出根>/.agents/worktrees/<name>`，分支名 `dsh-<uuid8>-<4hex>`；**不做任何清理**，
  离开 / 失败都保留分支与目录。

### 1.5 配置（宿主 schemastery `Config`）

forge 轮询节奏（`activeIntervalMs` 30s / `idleIntervalMs` 120s / `maxBackoffMs` 600s / `fetchTimeoutMs` 30s）、
`forge-github` 的 `ghCommand` 与 `hosts`（默认仅 `github.com`，GHE 要手工加）、worktree 的 `directory` 与
`namePrefix`、面板的 `gitCommand` / `maxDiffBytes` 等 git 读参数。本插件若要读这些值，只能读 profile 里对应行的 config，
**不能自己再定义一份**（INV-1）。

### 1.6 模型体验

**零**：没有工具、没有提示词。模型只能间接感知两件事——worktree 创建后工作目录服务排入的目录通知、
以及面板「创建变更请求」按钮发出的那条用户消息。变更请求状态 / diff / 检查都不进请求。

### 1.7 已知限制（影响接入判断的部分）

- 只有 GitHub 一家 provider，且只服务 `github.com`；宿主必须有 `gh` 且已登录，`GH_TOKEN` 等不透传。
- 仅轮询、无 webhook；最近结果只在进程内存，重启丢失。
- 变更请求发现依赖推送 / `discoverBranch`；shell 识别有限（数字编号需字面量 `--repo`，不认变量展开）。
- worktree 只从本地提交建、不复制未提交改动、不清理；链接 worktree 的项目不可用。
- 模型没有读取已绑定变更请求的工具。

## 2. 本机现状（决定了「接入」的起点）

| 事实 | 证据 |
|---|---|
| 当前 profile（desktop）**已启用**该套装，6 行全部 `active` | `plugin_manager list_plugins`：`forge` / `forge-github` / `forge-session` / `forge-worktree` / `forge-panel` |
| `gh` 已登录（FablerTan，scopes `repo`） | `gh auth status` |
| **2026-11-06 当时本仓库没有 git remote**（2026-11-15 复核：已有 `origin`） | 当日 `git remote -v` 为空 → 当时本仓自己不会有 PR 卡片；现值以 `git remote -v` 为准 |
| 本插件派出的会话 cwd = 任务 `projectPath` | `src/host/capabilities/tasks/controller/operations.js:394` |

### 2.1 因此有一件事已经是「免费」的

forge 面板是**会话级**的：只要会话的目录在 Git 检出里，标题栏按钮与右侧栏面板就对它生效。
本插件派单出来的会话天然满足这个条件——**不需要写一行代码，派出去的任务会话就已经能在 forge 面板里看分支与 PR**。
「接入」要回答的其实是：**要不要把这部分事实拉进本插件自己的界面 / 调度逻辑**。

## 3. 三条接入路径

三条路径彼此独立，可单独做，也可按 A → C → B 叠加。每条都列出落点、触及的约束与回滚方式。

### 路径 A —— 只读：变更请求状态进项目工作台（低风险）

**做什么**：项目工作台（或它的新子页）显示每个被管理项目的当前分支与打开中的变更请求 / 检查状态。

**落点**：
- 组合根照 `sessionControllerOf` 的既有模式加一个懒取器（`src/index.js:52-68` 的 `optionalService`、
  `:114` 的写法），把 `forge` 传给 projects 能力；
- 新薄适配器放 `src/host/capabilities/projects/model/`（照 `kernel/session.js:67-105` 的收敛风格：
  超时 / 异常都变成返回值，不抛）；
- 项目 → 仓库需要两步 git 读（`remote -v`、`symbolic-ref`），走既有 `model/git.js:37-78` 的 runner 即可；
- 读面**不新增路由**：按 D16 / D20 / D24 / D30 的既有取舍，作为 `GET /projects/item` 的增量只读字段；
- client 侧照功能图页先例加子页（`src/client/capabilities/projects/pages.js:54-61` + 工作台入口按钮），
  样式只用 DSH 设计令牌（D22）。

**触及的约束**：INV-1（判定口径只在宿主，插件不重写「什么是打开中的 PR」）、INV-2（只经 `ctx` 服务，不 import forge 包）、
INV-3（缺 `ctx.forge` / 缺 `subprocess` / 非 GitHub 项目 → 空态降级）、INV-4（零依赖）、D22、D24、D30、INV-10
（PR 状态是派生读面，不成为第二份项目事实）。

**代价 / 风险**：改动集中在读面 + 一个页面，**零写盘、零调度语义变化**，回滚 = 撤掉字段与页面即可。
主要风险是「没数据」：非 GitHub 项目、`gh` 掉登录、脏仓库都要有明确空态；轮询成本要交给宿主共享轮询，不要自己起定时器。

### 路径 B —— 派单进隔离 worktree（高风险，建议单独立项）

**做什么**：任务派单时把会话放进 `.agents/worktrees/` 的独立检出，多个任务并行时不互相踩同一份工作区。

**落点与硬障碍**：
- `ctx.worktrees.create(agent, ...)` 第一个参数是 **`Agent`**（`packages/experimental/worktree/src/index.ts:113`），
  而本插件的会话桥只持有 sessionId（`src/host/kernel/session.js:67-105`）；要拿到 Agent 需再引入
  `sessionController.resolveAgent`（返回 `{ agent }` 或错误）或 `ctx.agents.get(sessionId)`，并保证
  **建 worktree 发生在首轮开始之前**，否则第一条消息已经在项目目录里跑了；
- 也可以自己用 `subprocess` 跑 `git worktree add`，但那就成了第二份 worktree 实现，与 INV-1 直接冲突，不建议；
- 复用 forge 的 plugin-record 协议（「消息前钩子」）等于跨包耦合到实验包内部记录格式，稳定性没有承诺，也不建议。

**必须先改的文档约束**：
- `docs/mainline.md:65-76` 的 **INV-5 例外**原文写着「该授权**不涉及用户项目目录**：派单不写盘、不跑脚手架、**不创建目录**」；
  自动建 worktree 恰恰要写用户仓库（新分支 + 新目录），**这条例外必须扩写并说明边界**；
- **D28** 把派单语义钉死为 `cwd = 任务 projectPath`、目录必须已存在、不 mkdir——cwd 语义要改这一条。

**代价 / 风险**：最高。除上述约束变更外，还要处理：worktree 失败 / 取消时的回滚、同项目互斥逻辑按检出重算、
任务数据形状增加 `worktreePath` / `branch`（探针与闸门同步）、宿主**不清理** worktree 导致的仓库堆积与磁盘占用、
消息排序（会话建好 → 检出建好 → 再投递）失败时的用户可见状态。**建议拆成两步**：先只做「探测 + 开关 + 手动触发」，
确认体验后再接自动派单。

> 合并不是工作树能力的一部分：宿主只提供创建 / 恢复 / 归档清理，没有本地分支合并，「合并代码」要另立合并门；
> 同项目多会话并行、合并与冲突处理的具体方案见 [worktree-parallel-editing.md](worktree-parallel-editing.md)。

### 路径 C —— 任务 ↔ 变更请求只读绑定（中风险）

**做什么**：任务卡上显示它关联的变更请求与状态，点开可跳转；插件**不建第二份 PR 台账**。

**落点**：D27 已为任务预留 `source` / `externalId` 唯一键，正是为这类外部来源准备的；绑定事实由宿主
`forgeSession.changeRequests(session)` 给出，插件只做「任务 → 会话 → 变更请求」的只读串联。

**障碍**：`forgeSession` 的入参是 **`Session` 对象**，本插件只存 sessionId，需要经 `sessions` 服务换对象；
换不到就按「未知」处理，不能误报。任务数据形状新增字段属改运行行为，要提案 + 探针，
并且要守住 INV-10（绑定只是任务的来源标注，不是项目事实的第二个锚点）。

**代价 / 风险**：中等，纯只读。价值取决于「任务是否真的以 PR 收尾」——本仓 2026-11-06 当时没有 remote
（2026-11-15 复核已有 `origin`），这条路径的价值仍要在真实有 PR 流程的被管理项目上才体现。

## 4. 对比

| 维度 | A 只读状态 | B 派单进 worktree | C 任务↔CR 绑定 |
|---|---|---|---|
| 用户价值 | 工作台能看见 PR 进度（不切会话） | 并行任务互不踩工作区 | 任务卡直接显示 PR 状态 |
| 改动面 | 1 个读面字段 + 1 个页面 + 1 个适配器 | 调度 / 会话桥 / 任务数据形状 / 探针 | 任务数据形状 + 读面 + 探针 |
| 是否写盘 | 否 | **是**（新分支 + 新目录） | 否 |
| 需要改 mainline | 否 | **是**（INV-5 例外 + D28） | 否 |
| 新服务依赖 | `forge`（可选）、`subprocess`（已有） | `worktrees` + `agents` / `sessionController.resolveAgent` | `forgeSession` + `sessions` |
| 缺服务时 | 空态，功能其余不变 | 退回现状（cwd = projectPath） | 不显示 |
| 可回滚性 | 撤字段 / 撤页面 | 需保留开关与回滚路径 | 撤字段 |
| 建议阶段 | 第一批 | **已选（R-32 提案 0032，2026-11-15）** | 第二批（可并入 A 之后） |

## 5. 建议

1. **先 A**：只读、零写盘、不动任何 INV，做完就能回答「这套 forge 在本机（有 `gh`）到底有没有用」。
2. **再做 C**：等任务真的产出 PR 时再接，成本低。
3. **B 已并入 R-32 提案 0032 并 v0.63.0 实施（2026-11-15 用户选 B / 批准）**；mainline §2 INV-5 例外与 D61 已同步——
   它改变的是「插件会不会往用户仓库里写」，这是本仓最敏感的一条边界。
4. **不要做的事**：把 `client-ui-forge` 加进 `dsh.client.inject`（客户端模块图缺包会大声失败）、
   在 `package.json` 里对 forge 包声明依赖（R-B / R-C / INV-4）、或在插件里另写一套 PR 状态判定（INV-1）。

## 6. 待决问题（需要你拍板）

> 已同步进 [提案 0032](changes/0032-forge-integration.md) §9；两处任选其一回答即可，提案是唯一决策入口。

1. **目标场景**：你想要的「接入」是「在工作台里看见 PR 进度」（→ A），还是「让任务在隔离检出里并行跑」（→ B）？
2. **数据前提**：会被管理的项目是否大多在 GitHub 且有远端？若否，A 的收益会大幅缩水（本仓 2026-11-15 复核已有
   `origin`，但仍要按被管理项目逐个判断）。
3. **是否接受派单写用户仓库**：B 需要把「派单不写盘、不创建目录」这条边界改掉，你接受多大范围？
4. **worktree 清理责任**：宿主不清理任何 worktree，插件要不要提供「列出 / 回收本插件创建的 worktree」？

## 7. 证据索引

- 套装装配与服务：`packages/experimental/forge-bundle/cordis.patch.yml:1-17`、`forge-bundle/README.zh.md`
- 服务契约与实测：本机 `cordis_inspect_query`（host `Service.listService`）；`plugins/experimental/forge/src/index.ts:54`
- 面板挂载点：`packages/experimental/client-ui-forge/src/client/mount.ts:227-281`
- worktree 服务：`packages/experimental/worktree/src/index.ts:113`、`worktree/README.zh.md`
- 会话绑定：`packages/experimental/forge-session/src/projection.ts`（记录类型 / 投影）
- 本插件装配面：`src/index.js:52-68`、`:114`、`:122-128`；`src/host/kernel/session.js:67-105`
- 本插件派单语义：`src/host/capabilities/tasks/controller/operations.js:394`、`docs/mainline.md`（D27 / D28）
- 设计约束：`docs/mainline.md:65-76`（INV-5 例外）、INV-1…INV-4、INV-10；`docs/mainline.md` D22 / D24 / D30
