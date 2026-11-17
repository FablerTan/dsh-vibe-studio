---
status: rejected
created: 2026-11-17
approved:
scope: src/host/kernel, src/host/capabilities/tasks, src/host/capabilities/projects, src/client/capabilities, scripts, docs
requires: R-89
summary: 任务库下沉到被管理项目的 .vibe-studio/tasks.v1.json，无归属任务落机器级收件库，旧库一次性迁移
issue: 待办锁在本机 storages 目录下，不随项目走（换机器 / 备份 / 归档都带不走）；用户要求改到项目内的插件数据目录
---

# 0087 任务库下沉到项目（每项目一份 tasks.v1.json）

> 并行分支纪律（v0.68.0）：本分支只写本提案与分片，不改 `README` / `package.json` / `roadmap` / 索引 / 台账 index；
> 合并点由 `node scripts/integrate.mjs` 补 `R-89` 行、索引行与版本条目。

> 关联需求：`R-89`（合并点登记） · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 语义前置：[decisions.md D27](../decisions.md)（本提案要反转的决策）· 同类先例：[D40](../decisions.md)（项目内资产随项目走）

## 1. 背景与问题

**现状**：任务（= 工作台「待办」与任务看板的唯一事实源）只有**一份**机器级库：

```
<DSH_HOME>/storages/dsh-vibe-studio/tasks/tasks.v1.json     # schema 1，不可重建（D27）
```

- 路径拼装：[kernel/store.js:13](../../src/host/kernel/store.js#L13)、[kernel/store.js:38](../../src/host/kernel/store.js#L38)
- 文件名与单文件形状：[task-store.js:4](../../src/host/capabilities/tasks/model/task-store.js#L4)、[task-store.js:25](../../src/host/capabilities/tasks/model/task-store.js#L25)
- 单库句柄只在 operation 工厂里创建一次：[operations.js:115](../../src/host/capabilities/tasks/controller/operations.js#L115)

**问题**（用户原话：2026-11-17「我想将储存位置修改，改成项目的插件配置文件夹下」）：

1. 待办是**项目自己的意图资产**，却不跟项目走：换机器、备份项目目录、把项目归档，待办都留在 `~/.dsh` 里，跟着别的东西一起丢。
2. 多个 profile 共用一份库（`DSH_HOME` 相同即共享），跨进程写是已知的「最后写赢」。
3. 与项目内其它资产（`status.json` / `modules.json` / `sketch/`）的归属口径不一致：那些随项目走，任务不随。

**语义判据**：待办描述的是「这个项目还欠什么」，读它的人总是站在某个项目上；把它放进项目目录，比放机器目录更贴近事实。

**已确认的选路**（2026-11-17，用户拍板）：

| 取舍 | 选择 |
|---|---|
| 落点 | 每个被管理项目的 `.vibe-studio/tasks.v1.json` |
| 无项目归属任务 | 保留机器级**收件库** `tasks/unscoped.v1.json` |
| AI 写授权 | 自动派单回写 / AI 发布**允许写**目标项目的 `tasks.v1.json` 这一个文件 |

## 2. 目标与非目标

**目标**

- 任务库改为「一项目一库」：`<项目根>/.vibe-studio/tasks.v1.json`（`schema: 1`，字段形状与现在完全一致，**不加字段**）。
- `projectPath` 为空的任务落收件库 `<DSH_HOME>/storages/dsh-vibe-studio/tasks/unscoped.v1.json`。
- 库路径**只按任务字段 `projectPath`（项目根）** 推导，**不按会话 cwd**（派单会跑在 `.agents/worktrees/<task>` 里，按 cwd 算会写错地方）。
- 读面聚合：工作台跨项目待办（R-70）、派单候选人（R-26）、AI 回查（`vibe_todo_list`）在**读层**合并所有可见库，对外形状不变。
- 单项目坏库 / 缺库 / 不可写一律**按项目隔离降级**，不连累其它项目、不 crash boot。
- 旧库一次性迁移到新位置，旧文件改名留存不删。

**非目标**

- 不改任务字段、状态组、revision、软删除、活动时间线口径（`model/task.js` 零改动）。
- 不改看板 / 工作台的视觉与交互（除迁移提示条）。
- 不做「任务跨项目同步」与「多人共享任务库」；不做 git 合并冲突的自动处理。
- 不动 `recent.json` / `remote/` 的落点。
- 不接管用户仓库的 `.gitignore`（只在文档里建议 `tasks.v1.json` 不入库）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 不涉及模板 / id 推导 / 校验规则 |
| INV-2 双半身单向契约 | 否 | client 仍只经路由；host 新增的「项目清单读面」由组合根注入，tasks 不 import projects |
| INV-3 永不 crash boot | **是** | 多库读：单库坏 / 缺目录 / 无权限 → 该项目空库 + 一条 warning；写：显式错误码（`PROJECT_STORE_UNAVAILABLE`），不静默丢任务 |
| INV-4 零外部运行时依赖 | 否 | 只用 `node:fs/promises` / `node:path` |
| INV-5 副作用只在用户点击后 | **是（需改措辞）** | 项目内可写位置从两处变三处：新增 `.vibe-studio/tasks.v1.json`。**自动派单回写与 AI 发布属既有授权**（R-26 例外 / R-88），但现行文字明写「该授权不涉及用户项目目录」，必须改写为「只限 `tasks.v1.json` 这一个文件，不建目录、不动 `status.json` / `modules.json` / `sketch/**`」。迁移动作**做成用户点击触发**，见 §9 |
| INV-5 红线 R-D（后台静默写用户目录） | **是** | 迁移若自动执行即为静默写用户项目目录；本提案默认「用户点击才迁移」，把「首次启动自动迁移」作为需要你拍板的替代项 |
| INV-6 长任务不阻塞 | 否 | 迁移是一次性短写（读旧库 + 逐项目写小文件），不进 job 表，与现有任务 CRUD 同口径 |
| INV-7 面板与工具共用 operation 层 | 是（保持） | 迁移、聚合读、发布都只经 operations；面板与工具不各写一套 |
| INV-8 文档与代码同变更 | **是** | 见 §5 文档行：`mainline`（INV-5）、`decisions`（新决策）、`structure` + `AGENTS`（可写位置表）、`README` / `roadmap`（合并点） |
| INV-9 先提案后代码 | 是 | 本提案即为其产物 |
| INV-10 项目清单只有一个锚点 | 否（需写明） | `.vibe-studio/tasks.v1.json` **不是**纳管锚点：清单仍只认 `vibe-studio.json`；库不存在 ≠ 项目未纳管 |

## 4. 实现路径调研

### 落点三选（用户已选 A）

| 路径 | 做法 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A 每项目一库（推荐，已选）** | `<项目根>/.vibe-studio/tasks.v1.json` + 收件库 | 存储层、任务操作、聚合读、派单、发布、探针、5 份文档 | 反转 D27；新增 INV-5 可写位置；跨文件搬移与多库聚合是新增复杂度 | **采纳** |
| B profile 级目录 | `~/.dsh/profiles/<profile>/dsh-vibe-studio/tasks/…` | 只换 `base` | 语义上不随项目走，没解决 §1 的问题 | 不采纳 |
| C Config 可配根 | 给 kernel 加 `tasksRoot` 配置 | 配置 + 存储层 | 仍是全局一份；一个 profile 一个值 | 不采纳（留作未来「自定义根」的接口） |

### A 内部的三处实施分歧（需要你在 §9 拍板）

| 分歧 | 选项 | 推荐 |
|---|---|---|
| 迁移时机 | ① 用户点击（工作台提示条 / 插件页按钮）② 升级后首次启动自动搬 | ①：合规 INV-5，失败可见可重试 |
| 无项目归属任务 | ① 收件库 `unscoped.v1.json`（已选）② 禁止（`projectPath` 变必填） | ① |
| 换项目（`update` 改 `projectPath`） | ① 两阶段搬移：写新库 → 删旧库，失败留「待搬」标记可重试 ② 禁止改 `projectPath` | ① |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/kernel/store.js` | 新增项目数据路径 helper：`projectDataPathOf(projectRoot, ...parts)` → `<projectRoot>/.vibe-studio/<parts>`；`domainPathOf` 继续服务收件库 / `recent.json` / `remote` |
| `src/host/capabilities/tasks/model/task-store.js` | 单文件 store 保持不动；新增「库集合」：`createTaskStores({ storage, limit })` → `forProject(projectPath \| null)` 返回该路径对应的 `createTaskStore`（带 LRU 上限与 stamp 缓存），`pathsOf(projectPaths)` 供聚合读 |
| `src/host/capabilities/tasks/model/task-safety.js`（新，可选） | 写项目文件前的安全校验：目标目录存在、非符号链接、文件非符号链接（对齐 sketch 写的既有做法） |
| `src/host/capabilities/tasks/controller/operations.js` | 每个操作先解析 `projectPath` 再取库；`list` 改为「注入的项目清单 × 各库」聚合；`update` 改 `projectPath` 走两阶段搬移；新增 `migrateStore` operation |
| `src/host/capabilities/tasks/index.js` | 新增 operation `POST /operations/migrate-store`（用户点击触发）；错误码补 `PROJECT_STORE_UNAVAILABLE` / `PROJECT_MISSING` / `PROJECT_STORE_CONFLICT` |
| `src/host/capabilities/tasks/controller/agent-tool.js` | `vibe_todo_publish` 写目标项目库；目标未纳管 → 收件库 + 回执里说明；`vibe_todo_list` 走聚合读 |
| `src/host/capabilities/tasks/controller/dispatcher.js` | 只做核对：`operations.list({})` 聚合后候选人仍要求 `projectPath` 非空（无归属任务不派单） |
| `src/host/capabilities/projects/controller/operations.js` | 工作台读面增量字段 `storeMigration`（旧库是否存在 / 待迁移条数），供提示条 |
| `src/index.js` | 给 tasks 注入项目清单读面（`listProjects`，复用 projects 的读 operation）；装配迁移 operation |
| `src/client/capabilities/projects/view/workbench-panel.js` + `view/theme.js` | 工作台顶部迁移提示条（「本机还有旧待办，点此迁移到各项目」+ 结果回执），复用 `vibe-*` 令牌样式 |
| `src/client/capabilities/tasks/view/*` | 空态 / 错误态文案补「该项目任务库不可写」一支（只加分支，不改布局） |
| `scripts/probe-host.mjs` | 新增断言：多库聚合、收件库、单库坏 / 缺 / 不可写隔离、换项目搬移、迁移幂等、发布写目标库、派单不选无归属任务 |
| `scripts/probe-client.mjs` | 新增断言：迁移提示条渲染 / 点击回调 / 回执 |
| `docs/mainline.md` | INV-5 措辞改为「三处可写」，并新增 R-89 例外条目（自动派单 / AI 发布只写 `tasks.v1.json`） |
| `docs/decisions.md` | 追加一条决策（待实现时用 `scripts/next-id.mjs --kind decision` 取号）：任务库按项目分域，反转 D27 |
| `docs/structure.md` + `AGENTS.md` | `.vibe-studio/` 行从「可写两处」改为「可写三处」，写明文件名与只读边界 |
| `docs/modules/units/*` | 与 `kernel/store`、`tasks`、`projects`、`client/projects` 单元同步（`build-modules --check` 承重） |
| `README.md` / `docs/roadmap.md` / `docs/changes/README.md` | **合并点**由 `node scripts/integrate.mjs` 补（分支不写账本） |

### 数据形状（不变 + 新路径）

```text
<项目根>/.vibe-studio/tasks.v1.json          # schema 1: { schema, tasks: [], activity: [] }
~/.dsh/storages/dsh-vibe-studio/tasks/unscoped.v1.json      # 同一形状，projectPath 为 null
~/.dsh/storages/dsh-vibe-studio/tasks/tasks.v1.migrated-<ISO>.json   # 迁移后的旧库（只留档）
```

## 6. 行为变化

- **用户可见**：待办随项目目录走；项目目录备份 / 归档 / 换机器即带走待办。升级后首次打开工作台会看到一条迁移提示（在用户点击前，旧待办照常显示在旧位置读取结果里，不消失）。
- **工具可见**：`vibe_todo_publish` 把任务写进**目标项目**的库；目标未纳管时落收件库并在回执里说明。工具入参 / 出参形状不变。
- **语义变化**：同一台机器上两个 profile 不再共享同一份任务库（各自写各自项目的文件时仍有跨进程「最后写赢」风险，范围从「所有项目」缩小到「同一项目」）。
- **不变**：任务字段、状态组、活动时间线、看板与工作台布局、任务 id 形状。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 写用户项目目录（红线 R-D） | 用户没预期插件改自己仓库文件 | 只写 `.vibe-studio/tasks.v1.json` 一个文件；写前 `mkdir -p` 仅限已纳管项目；文档明确「建议不入库」；关闭方式 = 见下「回滚」 |
| 用户仓库把 `tasks.v1.json` 提交进 git | 任务正文进历史、并行分支合并冲突 | 文档给 `.gitignore` 建议；不改用户 `.gitignore`；冲突表现为普通 JSON 冲突，按「后写赢」人工处理 |
| 换项目搬移非原子 | 任务短暂两处存在或丢失 | 两阶段 + 待搬标记；失败可从标记重试，搬移期间任务只读 |
| 跨项目聚合读变慢（5s 轮询 × N 项目） | 面板卡顿 / IO 抖动 | 库集合带 stamp 缓存 + LRU；未变化的库不重读；单库 stamp 比对沿用现有 `mtimeMs/size` 口径 |
| 迁移在项目目录只读 / 无权限时失败 | 部分待办搬不过去 | 迁移逐项目独立、可重试、回执里逐项列失败原因；旧库保留不删 |
| 回滚（整体） | — | 新版本仍**读**旧库（迁移前）并在旧库存在时以它为准；回退版本后把 `tasks.v1.migrated-*` 改回 `tasks.v1.json` 即可恢复，项目内文件可由用户直接删除 |

## 8. 验证

**自动化**（命令 + 预期）

```bash
pnpm check                        # 全绿：语法 / 产物 / host 探针 / client 探针 / 文档 / 台账
node scripts/probe-host.mjs       # 新增多库 / 收件库 / 降级 / 搬移 / 迁移 / 发布断言全部通过
node scripts/check-docs.mjs --branch   # 分支态：本提案分片完整，索引行留给合并点
node scripts/build-modules.mjs --check # 台账单元覆盖不被打破
```

**实机**（装进 profile、重启 GUI 后）

1. 打开工作台 → 看到迁移提示条；点击 → 出现逐项目回执；旧库更名为 `tasks.v1.migrated-*`。
2. 在某个项目里新建一条待办 → 该项目目录出现 `.vibe-studio/tasks.v1.json`，`~/.dsh` 侧不再新增条目。
3. 不选项目新建待办 → 落收件库，工作台仍可见并标「未归属」。
4. 把该项目目录改名 / 移走 → 工作台该项目卡片报错、其它项目待办照常，不白屏。
5. 把某项目的 `tasks.v1.json` 写成坏 JSON → 只有该项目待办为空 + 提示，其它项目正常；下一次写入前备份为 `.corrupt-*`。
6. 派单一条「就绪」任务 → 回写落该项目库；无归属任务不进派单候选人。

**验收标准**（可判定）

- 任一项目的任务数据只存在于该项目目录（外加收件库），`~/.dsh/storages/dsh-vibe-studio/tasks/` 下不再出现新的活动库文件；
- 只读 / 损坏 / 缺失三种降级各有独立断言，且都不导致面板白屏或 boot 失败；
- 迁移可重复执行且幂等（第二次执行为空操作）；
- 聚合读的对外 JSON 形状与改造前逐字段一致（除新增 `storeMigration`）。

## 9. 拍板记录（已否决）

用户先选 **A（每项目一库）+ A2（保留收件库）+ B1（AI 只许写 tasks.v1.json）+ 迁移时机 ②（升级后首次启动自动搬）**，
实现与探针一度全绿；随后用户撤回：

> 2026-11-17：「算了，还是按原来的存储方案吧」

**结论：本提案不落地，D27 保持原样**（任务库仍是机器级单库 `<DSH_HOME>/storages/dsh-vibe-studio/tasks/tasks.v1.json`），
`R-89` 不登记、INV-5 不加例外、`AGENTS` / `structure` / `mainline` 的「可写两处」口径不变。

否决时已确认过的取舍（下次再提时不必重问）：

- 无项目归属任务：保留机器级收件库（`tasks/unscoped.v1.json`）。
- AI 写授权：允许写目标项目的 `tasks.v1.json` 一个文件，不建其它文件。
- 迁移时机：升级后首次启动自动搬（需放宽 INV-5，属静默写用户项目目录）。
- 不入库建议：只在文档里提示 `tasks.v1.json` 不提交，插件不改用户 `.gitignore`。

## 10. 试点记录（已回滚，留作成本参考）

2026-11-17 曾按 A / A2 / B1 / ② 完整实现并验证，随后整批回滚（工作区已恢复干净）：

- 新增 `tasks/model/store-migration.js`；改 `kernel/store.js`（`projectDataPathOf`）、`task-store.js`（库集合 + 收件库）、
  `tasks/controller/operations.js`（按 `projectPath` 解析库、聚合读、换项目两阶段搬移、迁移 operation）、
  `projects/controller/operations.js`（`projectPaths` / `isManagedProject` / `todosWarning`）、`src/index.js`（装配 + 自动迁移）、
  client 工作台（`todosWarning` 提示条）。
- 探针：host 新增一整节（项目库 / 收件库 / 换项目搬移 / 单库坏隔离 / 迁移幂等 / boot 自动迁移）并改写坏文件与
  「发布写盘边界」断言；client 探针不变。
- 观感结论：**改动面比预估大**——它同时改写存储层、任务操作、跨项目聚合读、派单候选、AI 发布、client 读面与 6 份文档，
  且把「D27 单库」换成「N 个库 + 收件库 + 迁移」后，坏库隔离、换库搬移、跨 profile 并发、项目被移除纳管后的可见性
  都要各自有断言与降级说明。若日后重启此需求，建议直接复用本节清单，从「先只改落点、聚合读照旧」的小步走起。
