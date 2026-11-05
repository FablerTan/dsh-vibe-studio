---
status: done            # draft | approved | done | rejected
created: 2026-11-05
approved: 2026-11-05    # 用户「开始实施」，选路径 A + A1 + §9 默认值
scope: src/host/capabilities/tasks, src/host/kernel, src/index.js, src/client/kernel, src/client/capabilities/tasks, src/client/capabilities/projects/view, scripts/*.mjs, docs/*
requires: R-22
issue: 工作台只有「项目」能力，任务无处记录与推进；R-22 要落地第一个新能力「任务看板」，需先定领域模型 / 存储 / API / 看板 UI / 活动审计的实现路径。
---

# 0017 任务看板 P1（第一个新能力，R-22）

> 关联需求：[R-22](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 能力规划：[capability-architecture.md](../capability-architecture.md) §5.2 · 选座依据：[dsh-ui-render-tree.md](../../../../docs/dsh-ui-render-tree.md)

## 0. 结论摘要

在工作台壳内新增**第二个能力页「任务」**：单机单用户的任务看板（6 个状态组 / 默认 5 列 / 按钮移动 /
页内抽屉详情 / 活动审计），数据落**本机 JSON 分域文件**，不写项目 manifest、不占新宿主座位、不引第三方依赖。
本提案推荐**路径 A**（最小看板闭环）；用户 2026-11-05「开始实施」选定 **A + A1 + §9 默认值**，已实施为 **v0.16.0**（实施记录见 §10）。

选座结论（对照上级渲染树）：**不新增宿主座位**。左栏仍只有一个「工作台」入口（`sidebar.panellist`，id `vibe-studio`），
主区仍是同一个 `main` 面板；「项目 / 任务」是面板壳内的能力导航，视角切换不改变座位注册，
设置占位仍固定在面板内容区左下角（D25）。

~~~text
+------------------------------------------------------------+
| [项目] [任务]                         <- 壳内能力导航（新增） |
+------------------------------------------------------------+
| 任务页： [搜索] [项目 v] [优先级 v] [刷新]                    |
| +--------+ +--------+ +----------+ +--------+ +--------+     |
| | 待办   | | 就绪   | | 进行中   | | 待复核 | | 已完成 |     |
| | [卡片] | | [卡片] | | [卡片]   | | [卡片] | | [卡片] |     |
| | + 新建 | | + 新建 | | + 新建   | | + 新建 | | + 新建 |     |
| +--------+ +--------+ +----------+ +--------+ +--------+     |
|                                              [齿轮 设置]      |
+------------------------------------------------------------+
~~~

## 1. 背景与问题

**现状**：v0.15.0 已把仓骨架改成 kernel + capabilities 纵切，但**只有一个能力 projects**
（`src/index.js:100-163` 的组合根只注册 projects；`src/host/capabilities/projects/index.js:27-46`）。
工作台四页（主页 / 创建 / 纳管 / 详情）都在解决「项目怎么落地」，**没有任何地方承载「项目接下来做什么」**——
任务散落在会话、聊天记录和记忆里，刷新即丢。

**需求已登记但未立项**：`R-22`（[roadmap.md:144](../roadmap.md)）写明首版要 Task 领域模型（状态组与列解耦）/
外部来源 upsert 字段 / 活动审计 / 看板 UI / 任务详情 / 与项目·会话·素材 id 关联；
[capability-architecture.md:200-224](../capability-architecture.md) §5.2 给了种子模型与 7 状态机。
本提案把它收敛成**可实施的 P1**。

**现有接缝决定了实现方式**（证据，均已在讨论中核对）：

| 事实 | 证据 | 对提案的影响 |
|---|---|---|
| 能力描述符只认 id / label / version / requires / enabled / routes / aliases | `src/host/kernel/capability.js:17-41` | 不扩描述符字段；依赖在组合根显式注入 |
| 路由与 operation 注册表天然支持多能力 | `src/host/kernel/routes.js:24-53`、`operations.js:50-53` | tasks 只需注册 7 条 canonical operation |
| job 表是**全局单并发**，job runner 绑死 projects | `kernel/job-table.js:33-35`、`src/index.js:106` | 任务 CRUD 是同步短写，**不进 job 表**（见 §3 INV-6） |
| 本机存储只有扁平的 `recent.json`，分域留给 R-22 | `kernel/store.js:5-7`、`recent-store.js:67-77` | 新增 `domainPathOf`；`recent.json` 路径不动、无需迁移 |
| client 页面注册表存在，但壳按 projects 硬编码 hook / props | `client/kernel/pages.js:19-25`、`client/app.js:36-120` | 新增能力导航注册表；任务页自持 hook，壳不膨胀 |
| 样式与通用组件都在 projects 能力内 | `projects/view/theme.js`（669 行，按注释分节）、`view/components.js`（460 行） | 需先抽 kernel 共享层，否则 tasks 无法在「零 import」下复用 |
| 探针有硬断言 | `probe-host.mjs:165`（routes 10 条）、`probe-client.mjs:2083`（pageIds 4 个） | 实施时必须同步更新断言与计数 |

**不做的后果**：R-23（外部监测 → 提案）、R-24（素材）都会各自再发明一套「任务长什么样」，
状态语义与外部来源字段必然漂移。P1 先定 Task 契约，后续能力只增字段、不改形状。

## 2. 目标与非目标

**目标（P1 闭环）**

1. 工作台壳内可切换「项目 / 任务」，任务页可看板浏览。
2. 任务可建、改、移动（状态组）、软删除 / 恢复；刷新页面与重启 GUI 后数据仍在。
3. 6 个状态组语义与「列」解耦：列只是默认视图，任务只存 `statusGroup`；`cancelled` 与已删除默认不显示。
4. 活动审计：每次变更留一条 Activity，详情页展示最近时间线；上限 2000 条。
5. 关联字段就位：`projectPath` 可绑被管理项目（下拉来自既有 `GET /projects` 清单）；
   `source` / `externalId` / `sessionIds` / `assetIds` 预留但 P1 不启用。
6. canonical API：`/dsh-vibe-studio/tasks/...` 7 个 operation，错误码稳定，读接口零写入。
7. 空态 / 加载 / 错误 / 冲突（revision 不匹配）都有可读反馈，不白屏。
8. 自动化：host / client 探针均扩断言，`pnpm check` 全绿；文档同变更。

**非目标（明确不做，防止范围膨胀）**

- **不做拖拽**（原生 HTML5 DnD 无法在假 React 探针里验证；P1 用下拉 / 按钮移动，拖拽另开提案）。
- **不做自定义列 / BoardView 实体 / 手工排序 position**（列是视图，等真需要时再加 `views.v1.json`，任务行不迁移）。
- **不做外部来源连接器 / upsert 逻辑**（R-23；P1 只留 `source` + `externalId` 字段与唯一键规则）。
- **不做右栏 `sidebar.right.pane.tab` 任务详情**（P1 用页内抽屉；右栏 tab 引入第二个宿主座位，后置）。
- **不写项目 manifest / 不写项目内文件**（INV-10；任务只落本机库）。
- 不做多人实时协同、富文本 / Markdown 渲染、跨设备同步、附件上传、任务模板。
- 不接宿主 `ctx.storageDomain`（见路径 D；P1 保持零依赖 JSON 文件）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 否 | 字段校验、状态枚举、排序、幂等、revision 规则只在 host `capabilities/tasks/model` 一份；client 只做必填提示与呈现，不重写规则 |
| INV-2 双半身单向契约 | 否 | client 只经 kernel `requestEnvelope` + canonical 路由；host 只用 `node:` 内置（`node:fs/promises` / `node:path` / `node:crypto`），不互相 import |
| INV-3 永不 crash boot | 否 | 缺 `webServer` 时不注册；存储异常收敛为 `STORE_UNAVAILABLE` / `STORE_STALE` 错误信封；能力注册失败只 warn |
| INV-4 零外部运行时依赖 | 否 | 存储是 JSON + `node:fs/promises`；UI 是 `React.createElement` + DSH 设计令牌，无第三方包 |
| INV-5 副作用只在用户点击后 | 否 | `list` / `item` 只读（坏文件也**不重命名**，只在下次写入前备份）；`create/update/move/delete/restore` 只由用户动作触发；删除是软删可恢复 |
| INV-6 长任务不阻塞 | 是（说明） | 任务 CRUD 是**同步短写**，不进 job 表、不产生日志流，因此不占「同一时刻一个写入任务」（D7 约束的是脚手架写盘 job）；job runner 仍只归 projects |
| INV-7 面板与工具共用 operation 层 | 是（预留） | 任务 operation 已按 `tasks.<id>` 注册，未来 agent 工具直接复用；P1 不提供工具 |
| INV-8 文档与代码同变更 | 是 | 见 §5.4 的 docs / README / AGENTS / structure / mainline / capability-architecture 同步清单 |
| INV-9 先提案后代码 | 是 | 本提案即产物；draft 期间不动 `src/` |
| INV-10 项目清单唯一锚点 | 否 | 任务数据是工作台本机库（不可重建但独立于 manifest）；项目判定仍只看 `vibe-studio.json`，任务不写项目 |
| R-A 面板复制脚手架规则 | 无 | 任务规则只在 host model；client 不实现第二份校验 |
| R-B client 跑子进程 / 读写文件 | 无 | client 只发 HTTP；文件读写全在 host |
| R-C 引入运行时依赖 | 无 | 无新增依赖、不打包宿主包 |
| R-D 后台静默写用户目录 | 无 | 只有用户点击触发写；读接口不写（坏文件隔离延迟到下次写） |
| R-E 业务逻辑堆进组合根 | 无 | `src/index.js` 只增加一份能力装配；页面渲染走 kernel 注册表 |
| R-F 长任务同步等待 / 日志无上限 | 无 | 无长任务；活动审计有 2000 条上限 |
| R-G 面板与工具两套校验 / 文案 | 无 | 同一 operation 层；client 只按错误码给下一步提示 |
| R-H 只跑 `node --check` 就提交 | 无 | 验收必须 `pnpm check` 全绿 |
| R-I 跳过提案做大重构 | 无 | 本提案含共享层抽取（kernel theme / ui / capabilities），单独列在 §4 / §5.4 |
| R-J 自行 kill / 重启 DSH | 无 | 实机验收由用户重启该 profile 的 GUI 后执行 |
| R-K 文档再写一份规则 | 无 | 文档只写契约与验收，不复制枚举 / 校验实现 |

## 4. 实现路径（≥ 2 条，先问用户选哪条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | 最小看板闭环：JSON 分域单文件 + 6 状态 + 5 默认列 + 下拉 / 按钮移动 + 页内抽屉详情 + 活动同文件 + 软删除；同时抽 kernel 共享层（`kernel/theme.js`、`kernel/ui.js`、`kernel/capabilities.js`） | host 新增 `capabilities/tasks`（3 model + 2 controller + index）；client 新增 `capabilities/tasks`（model / viewmodel / 6 view / pages / constants）；kernel 3 个新文件 + 3 处小改；projects view 机械迁移 | 中等；共享层迁移有旧页面样式回退风险（类名 / 样式块保持逐字迁移 + 四页实机走查兜底） | **推荐**：P1 能交付完整闭环，且后续 watch/assets 直接复用共享层 |
| B | 完整看板：A + 原生 HTML5 拖拽 + 自定义列 / `BoardView` 实体 + 手工排序 `position` | 在 A 上再加 `views.v1.json`、拖拽交互、列配置 UI | 大；DnD 与自定义列无法被当前假 React 探针覆盖，只能手工验收；P1 交付周期翻倍 | 不推荐（P2 再评估） |
| C | 只读聚合：任务从项目 / 会话扫描出来展示，不落库、不 CRUD | 只读路由 + 列表 UI | 小；但不满足「记录与推进任务」的核心诉求，等于没做 R-22 | 不推荐（否掉） |
| D | 同 A，但存储改用宿主 `ctx.storageDomain`（分域 KV，json / sqlite 后端） | host 引入 `@deepseek-ai/dsh-storage-domain` 声明与 zod schema；探针造假领域服务 | 中；与零依赖 / 单文件 classic script 冲突，宿主服务不可用时还要降级到 JSON，形成两套路径 | 不推荐（留作任务量超过 JSON 整文件重写瓶颈时的升级路径） |

**共享层子选项**（路径 A 内）：

- **A1（推荐）**：抽 `client/kernel/theme.js`（样式注入器 + 基础样式块）与 `client/kernel/ui.js`
  （Badge / Icon / PanelIcon / EmptyState / Field / Select / NoticeBar / WarningBar / ErrorBox / Toggle / PanelSettingsButton）。
  projects 的 view 文件引用同名全局函数，**不改变调用点**（拼接式构建，函数上移到 kernel 后仍可见）。
- **A2**：tasks 自带一套小组件与样式块，完全不碰 projects。风险最小，代价是两套视觉实现，等第三个能力再抽。

> 按 [changes/README.md](README.md) 的流程：这一段写完应停下来问用户选哪条。用户已用「按默认写提案」确认按 **A + A1** 收敛；
> 若改选 B / D / A2，请在本提案 §9 勾选并说明，退回 draft 重新确认。

### 4.1 路径 A 的关键设计决定

1. **列 = 视图，状态组 = 语义**：任务只存 `statusGroup`；默认 5 列是状态组的有序映射，`cancelled` 与已删除走筛选。
   不建 `BoardView` 实体、不存 `columnId`（避免两份真值）。
2. **任务数据归属工作台本机库**：`<DSH_HOME>/storages/dsh-vibe-studio/tasks/tasks.v1.json`；不写项目 manifest，
   不改变 INV-10 的项目判定。任务数据**不可重建**（与 `recent.json` 不同），所以读写错误必须显式、不能静默吞。
3. **项目关联只存路径**：`projectPath` 是绝对路径字符串，不嵌套项目对象；下拉选项由组合根把既有 `GET /projects`
   的清单作为 prop 传给任务页（**tasks 不 import projects 代码**）。
4. **外部来源字段预留**：`source` 默认 `local`；`source + externalId` 唯一键规则写进 model 校验，R-23 直接 upsert。
5. **CRUD 不进 job 表**：同步 handler，进程内写链串行化；见 §5.3。

## 5. 改动清单与契约

### 5.1 数据模型

**Task**

| 字段 | 类型 / 约束 | 说明 |
|---|---|---|
| `id` | `t_<uuid-v4>`，服务端生成 | 客户端不传；正则 `^t_[0-9a-f-]{36}$` |
| `title` | 字符串，trim 后 1..200 | 必填 |
| `body` | 字符串，UTF-8 ≤ 65536 字节 | 纯文本，P1 不做 Markdown 渲染 |
| `statusGroup` | `backlog / ready / in_progress / review / done / cancelled` | 默认 `backlog`；语义字段，列只是视图 |
| `priority` | `none / low / medium / high / urgent` | 默认 `none`；排序降序 |
| `labels` | `string[]`，去重、≤ 20 个、单个 1..32 | 默认 `[]` |
| `projectPath` | 绝对路径或 `null` | 存 `resolve()` 后的路径；不校验存在性（项目可能临时不可读） |
| `source` | 字符串，默认 `local` | R-23 预留；非 `local` 时与 `externalId` 组成唯一键 |
| `externalId` / `externalUrl` | 字符串或 `null` | P1 不启用；`source !== 'local'` 时 `externalId` 必填 |
| `sessionIds` / `assetIds` | `string[]` | 预留，P1 不写不展示 |
| `clientToken` | 字符串 ≤ 100 或 `null` | 创建幂等键；同一 token 的未删除任务已存在时返回既有任务 |
| `revision` | 整数，从 1 起，每次变更 +1 | 乐观并发；写请求必须带当前值 |
| `deletedAt` | ISO 时间或 `null` | 软删除标记；默认不出现在 list |
| `createdAt` / `updatedAt` | ISO 时间 | 服务端生成，不接受客户端注入 |

**Activity**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | `a_<uuid-v4>` | |
| `taskId` | 字符串 | 外键（同文件内） |
| `verb` | `create / update / move / delete / restore` | |
| `field` / `from` / `to` | 字符串或省略 | `update` 记字段名与新旧值摘要；`move` 记状态组 |
| `at` | ISO 时间 | |
| `revision` | 整数 | 该次变更后的任务 revision |
| `actor` | `local` | 预留（工具 / 外部来源后区分） |

**枚举与顺序（两侧对齐方式）**：合法状态组 / 优先级的**判定**在 host model；列的显示顺序与中文文案在
client `capabilities/tasks/constants.js`（呈现层，未来走 locale，D4）。host 不需要知道列标题。

### 5.2 存储

- 路径：`<DSH_HOME 或 ~/.dsh>/storages/dsh-vibe-studio/tasks/tasks.v1.json`（与 `recent.json` 同根，新增分域目录）。
- 文件形状：

~~~json
{
  "schema": 1,
  "tasks": [],
  "activity": []
}
~~~

- **原子写**：`mkdir -p` → 写 `*.tmp` → `rename`（与 `recent-store.js:67-77` 同套路）。
- **读**：按「缓存 + 文件 mtime / size 变化才重读」；读接口**零写入**。
- **坏文件**：JSON 解析失败或 `schema` 不认识 → 读返回空库 + `warning`（不重命名、不阻塞其他功能）；
  下一次写操作前把坏文件备份为 `tasks.v1.json.corrupt-<ISO>`，再写新库。探针断言「读不重命名、写才备份」。
- **并发**：进程内一条写链串行化「读 → 改 → 写」；写前比对加载时记录的 `mtimeMs` / `size`，变了就重读并**重放一次**变更
  （revision 校验随之重新判定）；仍变化则返回 `STORE_STALE`（409）。跨进程（两个 profile 同时开 GUI 指向同一 `DSH_HOME`）
  仍可能「最后写赢」，作为已知限制写进 README / 提案 §7。
- **保留**：`activity` 保留最近 2000 条（超出丢弃最旧）；任务不设硬上限，任务数 ≳ 2000 时整文件重写会变慢，
  到那时再按路径 D 升级（另开提案）。
- **迁移**：新文件，无旧路径读取兼容问题；`recent.json` 保持原路径原形状。

### 5.3 HTTP 契约（canonical，无旧 alias）

| operation | 方法 + 路径 | 请求 | 响应 `value` |
|---|---|---|---|
| `list` | `GET /dsh-vibe-studio/tasks` | 查询参数 `since`（ISO，可选）、`includeDeleted=1`、`project`（绝对路径，可选） | `{ tasks, updatedAt, warning? }` |
| `item` | `GET /dsh-vibe-studio/tasks/item?id=` | `id` | `{ task, activity }`（最近 10 条） |
| `create` | `POST /dsh-vibe-studio/tasks/operations/create` | `{ title, body?, statusGroup?, priority?, labels?, projectPath?, clientToken? }` | `{ task, created }`（`created=false` 表示幂等命中） |
| `update` | `POST /dsh-vibe-studio/tasks/operations/update` | `{ id, revision, patch: { title?, body?, priority?, labels?, projectPath? } }` | `{ task }` |
| `move` | `POST /dsh-vibe-studio/tasks/operations/move` | `{ id, revision, statusGroup }` | `{ task }` |
| `delete` | `POST /dsh-vibe-studio/tasks/operations/delete` | `{ id, revision }` | `{ id, deletedAt }` |
| `restore` | `POST /dsh-vibe-studio/tasks/operations/restore` | `{ id, revision }` | `{ task }` |

- 统一信封不变（`{ ok:true, value }` / `{ ok:false, error:{ code, message } }`）；请求体上限 64 KiB。
- 同步预检（形状 / 枚举 / 路径）失败 → 400，任务不存在 → 404，revision 不匹配 → 409；不引入任务级 job。
- 新增错误码（`kernel/http.js` 的 `STATUS_BY_CODE`）：`TASK_REVISION_CONFLICT`(409)、`STORE_STALE`(409)、
  `STORE_UNAVAILABLE`(503)。其余复用 `INVALID_INPUT` / `NOT_FOUND` / `METHOD_NOT_ALLOWED`。
- 写语义：所有写操作先校验 revision（`move` 的 `statusGroup` 与当前相同也算成功但**不**递增 revision、不记活动）；
  `delete` 已删除、`restore` 未删除时幂等返回当前任务，不报错。
- 排序：`list` 返回按 `priority` 降序 → `updatedAt` 降序；client 再按列分组。

### 5.4 文件清单

| 文件 | 改动 |
|---|---|
| `src/index.js` | 组合根改成能力列表装配：projects + tasks，共享 `jobs` / `storage` / `config` / `sessionControllerOf`；仍只做装配 |
| `src/host/kernel/store.js` | 新增 `domainPathOf(capabilityId, ...parts)`（`recent.json` 路径不变） |
| `src/host/kernel/paths.js` | 新增通用绝对路径校验（`assertAbsolutePath` / `normalizeAbsolutePath`），projects 的 `discover.js` 改为复用同一实现 |
| `src/host/kernel/http.js` | `STATUS_BY_CODE` 增加 3 个任务错误码 |
| `src/host/capabilities/tasks/index.js` | 新增：能力描述符（id `tasks` / label「任务」/ version 1 / requires `webServer` / 7 条 canonical routes / 无 alias） |
| `src/host/capabilities/tasks/controller/operations.js` | 新增：参数校验、revision 判定、错误码、调用 model |
| `src/host/capabilities/tasks/controller/handlers.js` | 新增：HTTP 读写 / 查询参数 / 信封 |
| `src/host/capabilities/tasks/model/task.js` | 新增：实体归一化、枚举、字段校验、id 生成、排序、revision 递增 |
| `src/host/capabilities/tasks/model/task-store.js` | 新增：加载 / 原子保存 / 坏文件备份 / mtime 并发防护 / 写链 |
| `src/host/capabilities/tasks/model/activity.js` | 新增：追加活动、2000 条上限、按 task 取最近 N 条 |
| `src/client/kernel/capabilities.js` | 新增：能力导航注册表（id / label / order / pages / home）；壳按它渲染「项目 / 任务」 |
| `src/client/kernel/theme.js` | 新增：样式注入器（保持 `data-dsh-vibe-studio-style` 单标签）+ **基础样式块**（页面骨架 / 按钮 / 表单 / 徽标 / 提示条·空态·错误态 / 行内代码 / 滚动条 / 外壳与导航） |
| `src/client/kernel/ui.js` | 新增：通用组件上移（Badge / Icon / PanelIcon / EmptyState / Field / Select / NoticeBar / WarningBar / ErrorBox / Toggle / PanelSettingsButton）；函数名不变，projects 调用点不改 |
| `src/client/capabilities/projects/view/theme.js` | 修改：只保留项目专属样式块，改调 `registerStyleBlock('projects', CSS)` |
| `src/client/capabilities/projects/view/components.js` | 修改：通用组件移出，保留项目专属（ProjectCard / CandidateList / TemplateSelect / SkillPicker / PlanFileRows / LogPanel / HandoverNotice / Stepper / PageSwitch + 辅助函数） |
| `src/client/capabilities/projects/pages.js` | 修改：注册 projects 能力导航元数据（`{ id:'projects', label:'项目', order:10, home:'home', pages:[...] }`） |
| `src/client/capabilities/tasks/constants.js` | 新增：页面 id `tasks`、canonical 路径、5 个默认列的 id / 文案 / 顺序、优先级文案 |
| `src/client/capabilities/tasks/model/task.js` | 新增：归一化、按列分组、筛选 / 搜索 / 排序、表单草稿与必填提示（只提示，不重写 host 规则） |
| `src/client/capabilities/tasks/model/task-api.js` | 新增：list / item / create / update / move / delete / restore（走 kernel `requestEnvelope`） |
| `src/client/capabilities/tasks/viewmodel/use-tasks.js` | 新增：加载 / 刷新 / 动作 / loading / error / 409 后重拉 / 本地替换 |
| `src/client/capabilities/tasks/view/theme.js` | 新增：看板样式块（`.vibe-board-*` / `.vibe-task-*`），`registerStyleBlock('tasks', CSS)` |
| `src/client/capabilities/tasks/view/*.js` | 新增：`task-board-panel` / `task-column` / `task-card` / `task-composer` / `task-filters` / `task-detail`（抽屉） |
| `src/client/capabilities/tasks/pages.js` | 新增：注册 `tasks` 页 + tasks 能力导航元数据（`order:20`） |
| `src/client/app.js` | 修改：壳渲染能力导航（`listCapabilities`）；`StudioFrame` 接 `page / capabilities / onSelectCapability`；把既有 projects 清单作为 prop 传给任务页；任务页 hook 自持，**不**在壳里加 tasks hook |
| `scripts/build-client.mjs` | 修改：`SOURCES` 按依赖顺序登记 kernel 新文件与 tasks 全部文件 |
| `scripts/probe-host.mjs` | 修改：路由数 10 → 17；新增 tasks 断言（见 §8） |
| `scripts/probe-client.mjs` | 修改：`pageIds` 4 → 5；导航 / 看板 / 动作 / 冲突 / 降级断言 |
| `docs/structure.md` | 修改：新增 `capabilities/tasks` 与 client kernel 三个新文件；写清「共享 UI 基础件放 kernel/ui.js，能力之间仍零 import」 |
| `docs/mainline.md` | 修改：新增 **D27** 决策（任务数据归属本机库、状态组与列解耦、软删除、CRUD 不进 job 表）；验收门槛补任务面板 / 接口 |
| `docs/capability-architecture.md` | 修改：§5.2 按落地更新（已实现 / 预留字段），§6 P1 标 done、补验收结果 |
| `docs/roadmap.md` | 修改：`R-22` 标 ✅（v0.16.0，提案 0017），不删旧行 |
| `docs/changes/README.md` | 修改：0017 状态改 done，补实施记录 |
| `README.md` | 修改：用法（任务页 / 导航 / 本地数据文件）、结构树、版本历史 v0.16.0；任务数据多进程限制说明 |
| `AGENTS.md` | 修改：目录地图 + 探针断言数 + 新能力接入说明 |
| `package.json` | 修改：version 0.16.0；description 补任务看板 |

### 5.5 界面与交互（路径 A）

- **导航**：面板壳顶部 `vibe-capnav` 区块，按钮「项目 / 任务」；当前页属于哪个能力就高亮哪个（`aria-current`）。
  点「任务」进入 `tasks` 页；点「项目」回 `home`。导航来自 `kernel/capabilities.js`，加能力不再改壳的 if/else。
- **看板**：5 列（待办 / 就绪 / 进行中 / 待复核 / 已完成），列宽 176px，容器横向滚动；`cancelled` 与已删除
  默认不显示，由筛选「显示已取消 / 已删除」打开（P1 至少提供「显示已取消」）。
- **卡片**：标题 + 优先级点 + 标签（最多 2 个 + `+n`）+ 项目短名；卡片右下角原生 `select` 直接改状态组；
  点击卡片主体打开右侧抽屉。列头「+ 新建」在列内置草稿卡片（标题回车即存）。
- **抽屉**：标题 / 正文（`textarea`，`white-space: pre-wrap` 展示）/ 优先级 / 标签 / 项目（下拉，来自 projects 清单）/
  状态组 / 活动时间线（最近 10 条）/ 删除（软删）与恢复；关闭按钮。
- **筛选栏**：搜索框（标题 / 正文 / 标签子串，client 过滤）、项目下拉、优先级下拉、刷新按钮。
- **状态**：加载「加载中…」；空列「暂无任务」；读失败错误条 +「重试」；写失败错误条按 `errorHintOf` 给下一步；
  409 冲突 → 自动重拉 + 提示「该任务已被修改，已刷新」。
- **无障碍**：全部交互用原生 `button` / `select` / `input`；抽屉打开后焦点回退；列与卡片有可读 `aria-label`。
- **数据流**：`useTasks` 挂载时 `list`；动作成功用返回值替换本地任务（不整表重拉）；409 / 网络失败重拉；
  无轮询（单机单用户，刷新 / 切页 / 动作后即为最新）。

## 6. 行为变化

- **实施顺序**：先改 `docs/structure.md` 记录新布局（能力纵切 / 共享 UI 层），再动代码（布局单一来源）。
- **用户可见**：工作台面板顶部多一条「项目 / 任务」导航；新增任务看板页；本地多一个数据文件
  `<DSH_HOME>/storages/dsh-vibe-studio/tasks/tasks.v1.json`；项目四页行为 / 文案 / 数据形状**不变**。
- **接口可见**：新增 7 条 canonical 路由；projects 的 6 条 canonical + 4 条 alias 行为与形状**不变**；
  `GET /projects` 响应不变（任务页所需的项目清单由组合根复用同一路由，不新增字段）。
- **工具可见**：P1 不新增 agent 工具（`project_init` 保持未开工，R-13）。
- **性能**：任务 CRUD 为毫秒级；整文件重写在任务数 ≳ 2000 时变慢（见 §5.2 保留说明）。
- **默认值**：新能力注册即启用，无配置项；仍需用户重启该 profile 的 GUI 使新代码生效。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 多进程同时写同一 `DSH_HOME` 的任务库 | 后写覆盖前写（mtime 防护只能查到「加载后变化」，窗口极窄） | 返回 `STORE_STALE` 提示重试；文档标注已知限制；需要时另开提案加文件锁 |
| 共享层迁移导致项目四页样式回退 | 视觉错位，不影响功能 | 样式块逐字迁移；实机走查四页；回滚 = 还原 theme / ui 迁移（单次 commit） |
| 任务数增长后整文件重写变慢 | 面板操作延迟 | 活动上限 2000；任务数超限时按路径 D / per-record 存储另开提案 |
| 坏文件处理策略（读不写、写才备份） | 读时展示空库，用户可能以为丢数据 | 列表 warning 明确提示备份时机与路径；备份文件保留，可手工恢复 |
| 导航新增改变工作台首屏 | 用户找不到项目页 | 「项目」仍是默认页；四个旧页路径 / 标题不变；实机走查 |
| 探针断言计数变化导致 `pnpm check` 红 | 不能提交 | 实施时同步更新 `routes.length` / `pageIds` 断言，并回填本提案 §10 |
| 与 R-23 的外部来源字段口径不一致 | 后续返工 | P1 先落 `source + externalId` 唯一键规则；R-23 提案只允许**加**字段，不改 Task 形状 |

**回滚步骤**：从 `src/index.js` 去掉 tasks 能力注册 → 路由消失、导航消失（client 侧去掉 tasks 页面注册与
`kernel/capabilities.js` 中的 tasks 条目）→ 数据文件可保留（不影响 projects）或手删
`<DSH_HOME>/storages/dsh-vibe-studio/tasks/`。整个能力以独立目录 + 两处注册点隔离，回滚不触碰 projects 的数据与路由。

## 8. 验证

### 8.1 自动化

~~~bash
node scripts/build-client.mjs --check   # 产物与源码一致（新增文件漏登记会直接报错）
pnpm check                              # 语法 + 拼装 + host / client 探针 + 文档配对 / 索引 / 链接 / 版本
~~~

预期：`pnpm check` 全绿；`probe-host` 断言数 61 → **≥ 73**（至少新增 12 条，路由总数断言改 17）；
`probe-client` 96 → **≥ 106**（至少新增 10 条，`pageIds` 断言改 5 个）；`check-docs` 无配对 / 索引 / 链接 / 版本错误。
实际数字在 §10 回填。

### 8.2 host 探针新增用例（`scripts/probe-host.mjs`，temp `DSH_HOME`）

1. 路由表：canonical tasks 7 条存在、旧 projects alias 仍 4 条、总数 17。
2. 建任务：最小入参 → 200、`revision=1`、`statusGroup=backlog`、活动 1 条。
3. 非法入参：空 title / 超长 title / 非法 statusGroup / 非法 priority / 超长 labels → 400 `INVALID_INPUT`。
4. `clientToken` 幂等：同 token 再建 → 返回同一 id、`created=false`、无第二条任务。
5. `move`：revision+1、活动记录 from/to；同状态组 move 幂等（不递增 revision）。
6. `update`：patch 只改传入字段；旧 revision 再写 → 409 `TASK_REVISION_CONFLICT`。
7. `delete` / `restore`：软删后 list 默认不含、`includeDeleted=1` 含；restore 后回来；重复操作幂等。
8. 持久化：同一 `DSH_HOME` 重新 `apply()` 后 list 仍返回任务（新 store 实例读文件）。
9. 坏文件：写坏 JSON → list 空 + warning 且文件仍在原处；下一次 create 后坏文件备份为 `.corrupt-*`。
10. `projectPath`：相对路径 → 400；绝对路径入库并归一化。
11. 读接口零写入：连续 list / item 前后文件 mtime 不变。
12. 缺 `webServer`：boot 不崩、无路由；tasks 能力注册失败不影响 projects 的路由与行为。

### 8.3 client 探针新增用例（假 React + 假 fetch）

1. `pageIds()` 返回五个 id：`adopt` / `create` / `detail` / `home` / `tasks`；默认页仍 `home`。
2. 能力导航渲染：两个按钮「项目 / 任务」，当前页高亮；点「任务」→ 渲染任务页；点「项目」→ 回主页。
3. 看板渲染：给 5 个状态各一条任务 → 5 列、卡片按列分组、`cancelled` 默认不出现。
4. 空态 / 加载 / 读失败 + 重试。
5. 新建：列头「+ 新建」→ 草稿卡片 → 提交调 `create`（断言 URL / body / clientToken）。
6. 移动：卡片状态下拉调 `move`，带正确 `revision`；返回新任务后本地卡片换列。
7. 冲突：`move` 返回 409 `TASK_REVISION_CONFLICT` → 自动重拉 `list` + 提示文案。
8. 删除 / 恢复：调对应接口，卡片从默认视图消失 / 回来。
9. 抽屉：点卡片 → 详情（标题 / 正文 / 活动 / 项目）；关闭后回看板。
10. 错误码文案：`STORE_STALE` / `STORE_UNAVAILABLE` 走 `errorHintOf`，不白屏。
11. model 纯函数：分组 / 搜索 / 优先级排序 / 必填提示。

### 8.4 实机验收（用户重启该 profile 的 GUI 后执行）

1. 左栏「工作台」→ 面板顶部出现「项目 / 任务」→ 默认仍是项目页（四页行为与改前一致）。
2. 切到「任务」→ 5 列空态；新建 3 条任务（不同列）→ 卡片出现。
3. 改标题 / 正文 / 优先级 / 标签 / 项目 → 刷新页面仍在；重启 GUI 后仍在。
4. 卡片下拉移动 → 换列；详情抽屉里再移动 → 同步。
5. 删除 → 卡片消失；筛选「显示已取消 / 已删除」逻辑符合 §5.5（按实现）。
6. 打开两个 GUI 窗口，先后改同一任务 → 后手出现冲突提示并自动刷新。
7. 停 host 服务时看板显示错误与重试，不白屏。
8. 项目四页（主页 / 创建 / 纳管 / 详情）样式与交互无回退（共享层迁移走查）。

**验收标准（可判定）**：`pnpm check` 全绿；上述 host / client 用例全部通过；实机第 1–8 步现象符合描述；
`<DSH_HOME>/storages/dsh-vibe-studio/tasks/tasks.v1.json` 在重启后保留数据；项目四页与 10 条旧路由行为不变。

## 9. 需要你拍板

> 2026-11-05 用户「开始实施」→ **选定路径 A + A1 + 下列默认值全部按默认**，实施目标 v0.16.0。

- [ ] **选哪条实现路径**：默认 **A**（最小看板闭环）；B / C / D 需说明理由。
- [ ] **共享层**：默认 **A1**（抽 `client/kernel/theme.js` + `ui.js`，projects 调用点不变）；
      若想缩小 P1 风险可改 **A2**（tasks 自带组件 / 样式，不碰 projects）。
- [ ] **状态集**：默认 **6 个**（不含 `triage`，R-23 外部来源再评估）；若按架构稿保留 7 个请说明。
- [ ] **其余默认值确认**：本地 JSON 分域文件、软删除 + 恢复、无拖拽、页内抽屉、壳内能力导航、活动上限 2000。

## 10. 实施记录

**2026-11-05 实施（v0.16.0）**：用户「开始实施」，选路径 A + A1 + §9 默认值。

- **host**：新增 `src/host/capabilities/tasks/**`（index + 2 controller + 3 model）；`kernel/store.js` 增 `domainPathOf`，
  `kernel/paths.js` 收编 `assertAbsolutePath` / `normalizeAbsolutePath`（projects 三处调用改导入），
  `kernel/http.js` 增 3 个错误码；`src/index.js` 改为能力列表装配（projects + tasks，路由 10 → 17）。
  任务库 `<DSH_HOME>/storages/dsh-vibe-studio/tasks/tasks.v1.json`；坏文件备份名把 ISO 的 `:` / `.` 换成 `-`（跨平台安全）。
- **client**：新增 `src/client/kernel/{capabilities,theme,ui}.js`（能力导航 / 单标签样式注入 + 基础块 / 通用组件上移）；
  projects 的 theme / components 收窄并注册样式块；新增 `src/client/capabilities/tasks/**`（看板 / 列 / 卡片 / 草稿 / 筛选 / 抽屉）；
  `app.js` 壳顶「项目 / 任务」导航，任务页 hook 自持；`projects` 清单由组合根作为 prop 传入（tasks 不 import projects 代码）。
- **验证**：`node scripts/probe-host.mjs` 61 → **73** 项（路由 17；12 条任务用例）；`node scripts/probe-client.mjs` 96 → **122** 项
  （`pageIds` 5；能力导航 / 看板 / 创建 / 移动 / 409 / 删除恢复 / 抽屉 / 错误态）；`node scripts/build-client.mjs --check` 通过；
  `pnpm check` 全绿（含 check-docs）。
- **与提案的偏差**：① `projects/model/plan.js` 也改了 import（提案只提 discover.js，不改为断链）；
  ② `STORE_STALE` 的并发重放分支已实现，但探针无法确定性制造并发窗口、未被断言覆盖；
  ③ `item` 的 activity 返回最新在前（提案未定序）；
  ④ `delete` 响应无 revision，client 本地 +1 后 GET `item` 同步（host 若补 revision，client 优先采用）；
  ⑤ 抽屉关闭后的焦点回填留作实机走查项。
- **遗留 / 实机**：需用户重启该 profile 的 GUI 后按 §8.4 走一遍；拖拽 / 自定义列 / 外部来源连接器不在本版（R-23 起）。
- **后续（2026-11-05）**：v0.16.2 已按用户要求补上原生 HTML5 拖拽并移除卡片状态下拉（[0019](0019-task-drag-and-drop.md)）；
  自定义列 / 外部来源连接器仍后置。
