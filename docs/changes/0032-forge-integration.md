---
status: draft
created: 2026-11-06
approved:
scope: src/host/capabilities/projects/model, src/client/capabilities/projects, docs/
requires: R-32
issue: 让 dsh-vibe-studio 接入宿主实验性 forge 套装（变更请求状态 / Git worktree），把 PR 事实纳入项目工作台与任务；本轮只出提案与调研，不实施
---

# 0032 forge 套装接入（变更请求状态 / worktree）

> 关联需求：[R-32](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 调研底稿：[forge-integration.md](../forge-integration.md)（套装功能 / 本机现状 / 三条路径的落点与证据）

## 1. 背景与问题

**现状**：DSH 有一套装 `@deepseek-ai/dsh-experimental-forge-bundle`（插件页名「变更请求与工作树」），
提供 `ctx.forge`（变更请求 provider 注册表 + 共享轮询）、`ctx.forgeSession`（变更请求 ↔ Session 绑定）、
`ctx.forgePanel`（面板宿主 Remote）、`ctx.worktrees`（Git 检出服务）。
它当前**已在 desktop profile 启用**（`forge` / `forge-github` / `forge-session` / `forge-worktree` / `forge-panel` 五行 active）。

**问题**：这套事实只活在**宿主会话 UI**里——右侧栏面板、标题栏按钮、新会话的「工作树」勾选；
本插件（工作台 / 任务看板）对此**零感知**：

1. 工作台看不到被管理项目的分支与 PR 状态，用户必须在「某个会话」里才看得到，且面板只覆盖该会话碰过的变更请求；
2. 任务与变更请求没有关联，任务卡上无法回答「这个任务产出的 PR 现在什么状态」；
3. 所有派单会话共用同一个检出（`cwd = 任务 projectPath`），并行任务会互相踩工作区。

**证据**：套装装配 `packages/experimental/forge-bundle/cordis.patch.yml:1-17`；服务契约见本机
`cordis_inspect_query`（host Service）；本插件派单 cwd `src/host/capabilities/tasks/controller/operations.js:394`；
约束 `docs/mainline.md:65-76`（INV-5 例外）与决策 D28。

**为什么现在只写提案不实施**：用户 2026-11-06 明确「暂时还不做，先写提案，后面看情况再做」。
本提案的作用是把取舍与代价固定在案，等真要动时不必从零调研。

## 2. 目标与非目标

**目标**（按路径逐级递增，最终取决于 §4 选路）：

- A 段：项目工作台能只读看到被管理项目的分支与打开中的变更请求 / 检查状态；
- C 段：任务卡能显示它关联的变更请求（只读，不建第二份 PR 台账）；
- B 段：任务派单时把会话放进独立 Git worktree（`.agents/worktrees/`），并行任务互不踩工作区。

**非目标**：

- 不自建 PR / 检查 / 合并的判定逻辑（INV-1：口径只在宿主 provider）；
- 不实现「在插件里合并 / 标记可评审 / 提交评审」等写动作（这些由宿主面板负责，插件不复制）；
- 不新增变更请求的存储（不建台账、不做缓存文件；INV-10 同理）；
- 不把 `client-ui-forge` 加进 `dsh.client.inject`，也不对 forge 包声明包依赖（见 §7 风险）；
- 不改动宿主任何文件；不要求宿主升级。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 规则单一实现源 | 是（有风险） | 「什么是打开中的 PR / 检查是否失败 / 能否合并」全部读 `ctx.forge` 的结果，插件只做展示与排序；禁止在 model 里重写状态机 |
| INV-2 双半身单向契约 | 否 | client 仍只经本插件路由；host 只经 `ctx.forge` / `ctx.forgeSession` / `ctx.worktrees` 与 `node:` 内置 |
| INV-3 永不 crash boot | 是 | 三个服务全部按 `optionalService` 软取；缺服务 / `gh` 未登录 / 非 GitHub 项目 → 空态，不影响既有功能 |
| INV-4 零外部运行时依赖 | 否 | 不新增依赖；不 import forge 任何包（只经 ctx 服务） |
| INV-5 副作用只在用户点击后 | **B 段触发** | A / C 段纯只读；B 段会在用户仓库里建分支 + 目录，**必须扩写 INV-5 例外**（见 §4.3） |
| INV-6 长任务不阻塞 | 是（B 段） | 建 worktree 是外部命令，需走 job + 逐行日志或带超时的同步操作，不阻塞面板 |
| INV-7 面板与工具共用 operation 层 | 是 | 若后续有 agent 工具读变更请求状态，必须复用同一 operation；本提案不新增工具 |
| INV-8 文档与代码同变更 | 是 | 实施时同变更更新 README 版本历史 / 本文 / `forge-integration.md` / AGENTS 验收段 |
| INV-9 先提案后代码 | 是 | 本提案即产物；选路并置 `approved` 前不动 `src/` |
| INV-10 项目事实唯一锚点 | 是 | 变更请求状态是**派生读面**，不进入「是否被管理」判定、不落盘 |
| 红线 R-B / R-C（不引依赖、host 只用内置） | 无 | 只消费 `ctx` 服务 |
| 红线 R-D（不后台静默写用户目录） | **B 段触及** | 自动派单若建 worktree 即写用户仓库；需经用户显式开启并可在文档 / 界面说明 |
| 红线 R-I（不跳提案） | 无 | 本提案 |
| 红线 R-J（不自行 kill / 重启 DSH） | 无 | 宿主侧无需改动 |

## 4. 实现路径调研（≥ 2 条，请选路；可叠加，不是互斥的四选一）

三条路径是**接入深度**，不是同一个目标的不同写法。可选组合：`A`、`A + C`、`A + C + B`。

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A 只读状态**（推荐先做） | 组合根加 `forgeOf = () => optionalService(ctx,'forge')`；projects 新增薄适配 `model/forge.js`（收敛超时 / 异常）；用既有 `model/git.js:37-78` 的 runner 读 `remote -v` 与 HEAD 分支 → `repositoryFromRemote` → `findByHead` / `fetchChecks`；结果作为 `GET /projects/item` 的增量只读字段；client 加子页（照功能图页先例 `projects/pages.js:54-61`） | host：1 适配器 + 1 个读面字段；client：1 页 + 1 入口按钮 | 低。零写盘、不动调度、不改 INV。主要风险是「没数据」：非 GitHub / 无 remote / `gh` 掉登录要有明确空态；轮询必须挂在宿主共享轮询上，不自起定时器 | **推荐第一批** |
| **C 任务 ↔ 变更请求（只读绑定）** | 用 D27 已预留的 `source` / `externalId` 承载变更请求标识；经 `sessions` 服务把 sessionId 换成 `Session` 对象 → `forgeSession.changeRequests(session)`；任务卡展示状态，读不到就是「未知」 | tasks：任务数据形状 + 读面 + 探针；client：任务卡 / 抽屉小段 | 中。纯只读，但改任务数据形状属改运行行为（探针 + 台账同步）；`forgeSession` 入参是 `Session` 对象而插件只存 sessionId，换不到要降级 | 第二批，可与 A 同批 |
| **B 派单进 worktree** | `ctx.worktrees.create(agent, { from })`；Agent 需经 `sessionController.resolveAgent(sessionId)` 或 `ctx.agents.get(sessionId)` 取得；顺序必须是「建会话 → 建 worktree → 再投递简报」，否则首轮已在项目目录跑起来 | tasks 调度器 + 会话桥 + 任务数据形状（记录 branch / path）+ 探针；mainline 两条约束改写 | **最高**。会写用户仓库（新分支 + 新目录），宿主**不清理** worktree；失败 / 取消需回滚路径；同项目互斥要按检出重算 | **单独立项**（建议先只做「探测 + 手动触发」） |

### 4.1 路径 A 的细节取舍（仍是二选一，实施时再定）

- A1：新增**独立子页**「分支 / 变更请求」，从工作台入口按钮进入（照功能图页先例，不碰 0023 的「工作台无页内 tab」决策）；
- A2：把状态块直接**嵌进工作台主页**（少一次点击，但与 v0.19.1「单页只放项目自己的事实」口径有摩擦）。

推荐 A1：不改既有页面结构决策，且读失败时可以整页降级。

### 4.2 路径 C 的数据形状（草案，实施时再定）

任务侧只加一个只读关联字段（候选：`changeRequests: [{ url, number, title, state }]`），
**不落任务库**、每次读面现算；避免第二份 PR 事实（INV-10）。

### 4.3 路径 B 必须先改的两条约束（否则不许开工）

1. `docs/mainline.md:65-76` 的 **INV-5 例外**原文：「该授权**不涉及用户项目目录**：派单不写盘、不跑脚手架、**不创建目录**」。
   自动建 worktree 直接违反，需扩写为「可创建 Git worktree，但不得修改工作区文件内容，且必须可由用户关闭 / 回滚」。
2. **D28** 把派单语义钉死为 `cwd = 任务 projectPath`、目录必须已存在、不 mkdir；需新增一条决策说明 worktree 模式下的 cwd 来源与回退。

> 这两条是**改约束**，不是改实现；按纪律要先改 mainline（记日期与理由）再写实施代码。

## 5. 改动清单（按路径，未选路前不执行）

| 路径 | 文件 | 改动 |
|---|---|---|
| A | `src/index.js` | 组合根加 `forgeOf` 懒取器并注入 projects（照 `sessionControllerOf` 的既有写法） |
| A | `src/host/capabilities/projects/model/forge.js`（新增） | 薄适配：仓库识别 + 变更请求查询 + 超时 / 异常收敛 |
| A | `src/host/capabilities/projects/controller/operations.js` 等 | `GET /projects/item` 增量只读字段（不新增路由，D16 / D20 / D24 / D30 口径） |
| A | `src/client/capabilities/projects/**` | 子页 + 入口按钮 + 空态 / 错误态；样式走 D22 令牌 |
| A | `scripts/build-client.mjs`、`docs/modules/index.json` | 新 client 文件登记 SOURCES 与台账 |
| C | `src/host/capabilities/tasks/**` | 任务读面附带变更请求关联（只读现算） |
| C | `src/client/capabilities/tasks/**` | 任务卡 / 抽屉展示关联与状态 |
| B | `src/host/kernel/session.js`、`tasks/controller/**` | 派单时先建 worktree 再投递；失败回退；任务记录 branch / path |
| B | `docs/mainline.md` | 扩写 INV-5 例外 + 新增决策（§4.3） |

## 6. 行为变化

- A：工作台多一个只读子页；无变更请求 / 非 GitHub / `gh` 未登录时显示空态与原因。既有页面与路由集合不变。
- C：任务卡 / 抽屉多一段只读关联信息；任务库 JSON 形状不变（关联现算）。
- B：派单会话的工作目录变为 `.agents/worktrees/<分支>`（仅在开关打开时）；项目检出本身不被修改。
  未开启开关时与现状逐字一致。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 把 `client-ui-forge` 加进 `dsh.client.inject` | 客户端模块图缺包会**大声失败**（不是降级），可能导致面板全挂 | 明确禁止；只用 `peerDependencies` optional + 软取（照 schemastery 先例） |
| 自起轮询定时器 | 与宿主共享轮询重复、`gh` 配额翻倍 | 只用 `ctx.forge.watch` / `latest`；不自建 interval |
| 在插件里重写 PR 状态判定 | 与宿主口径漂移（INV-1 / R-K） | 只透传宿主快照字段；插件只做排序与展示 |
| B 段：worktree 堆积 | 用户仓库里残留分支与目录（宿主不清理） | 提供「列出 / 回收本插件创建的 worktree」；默认关闭开关 |
| B 段：投递顺序错 | 首轮在项目目录跑、产出落在错误位置 | 严格「建会话 → 建 worktree → 投递」，失败即回退为普通派单 |

**整体回滚**：A / C 是纯增量读面与展示，删字段与页面即可；B 需保留开关，关掉即回到现状。

## 8. 验证（实施时执行）

**自动化**：

- `pnpm check` 全绿（含 `check-docs` / 台账 / 两个探针）；
- `scripts/probe-host.mjs` 补：缺 `forge` 服务 → 读面字段为 null 且不报错；有 `forge` 时字段形状正确；
  非 Git 目录 / 无 remote / 查询失败 → 空态而非异常；
- `scripts/probe-client.mjs` 补：子页三态（有数据 / 空态 / 读失败）、入口按钮、返回工作台；
- B 段另补：worktree 创建失败 → 回退普通派单且任务状态不变；开关关闭 → 行为与现状一致。

**实机**（需要用户执行，插件不自行重启 GUI）：

1. 确认该 profile 已启用「变更请求与工作树」，`gh auth status` 已登录；
2. 选一个**有 GitHub remote** 的被管理项目（本仓库 2026-11-15 复核已有 `origin`，但仍以被管理项目为准），打开工作台 → 子页，
   预期看到当前分支与打开中的 PR；断网 / 退出 `gh` 登录后重进，预期是空态 + 原因；
3. C 段：给任务关联一次会话并产出 PR 后，任务卡显示该 PR 状态；无法解析时显示「未知」；
4. B 段：打开开关派一个任务，预期项目根出现 `.agents/worktrees/dsh-*`，主检出 `git status` 干净；
   关掉开关再派，预期回到 `.`。

**验收标准**：上述每条都能给出可判定的结果（有数据 / 空态 / 回退），且缺服务时既有功能零变化。

## 9. 需要你拍板

- [ ] 选哪条路径：`A` / `A + C` / `A + C + B`（推荐先 `A`，B 单独立项）
- [ ] A 段形态：独立子页（推荐）还是嵌进工作台主页（§4.1）
- [ ] B 段是否接受「派单会在用户仓库里建分支与目录」；若接受，是否同时提供 worktree 回收入口
- [ ] C 段是否等「任务真的以 PR 收尾」再启用，还是先做字段
- [ ] 是否需要我先补一条 mainline 决策（forge 只读接入的口径），还是等实施时一并改

## 10. 实施记录

（未开工。选路并置 `approved` 后在此登记实际改动、验证结果与偏差。）

> 备注：用户 2026-11-06 明确「暂时还不做」，本提案保持 `draft`，不开工。
