---
status: rejected       # draft | approved | done | rejected（rejected = 用户 2026-11-04 暂缓，内容保留）
created: 2026-11-04
approved:              # 用户批准后填写（日期）
scope: src/index.js, src/host/controller, src/host/model, scripts/probe-host.mjs
requires: R-1
issue: 面板与工具都缺 host 数据面——4 个端点、jobId 任务、逐行日志、取消全部为零，L2 闭环无数据可接
---

# 0001 host 四端点契约 + 任务运行器（数据面）

> 关联需求：[R-1](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
>
> 本提案只做 **host 数据面**（L1 / L2 的地基）：4 条 HTTP 端点 + 任务运行器 + operation 层。
> 不做 UI（R-2 另立提案）、不注册 `project_init` 工具（R-3 另立提案）、不实现脚手架本身（非目标）。

## 1. 背景与问题

当前 v0.3.0 是空骨架：[`src/index.js`](../../src/index.js) 的 `apply()` 注册零路由 / 零工具，
[`src/client.js`](../../src/client.js) 零座位。mainline §3 第 1 步要求**先做 host 契约 + 任务运行器**，
否则面板没有数据可接、动作无处触发。

逐项缺口（对应 L2「能跑通闭环」）：

1. **没有 `catalog`**：面板不知道有哪些技能 / 模板、默认父目录是什么。
2. **没有 `run` / `state` / `cancel`**：`dry-run` / `create` / `check` 无处执行；
   没有 jobId 就没有轮询、没有逐行日志、没有取消（INV-5 / INV-6 的落点）。
3. **没有错误信封与降级口径**：非法入参、脚手架失败、缺服务三种情况没有稳定 `code`（INV-3）。
4. **没有并发与内存边界**：长任务（≥ 200 行输出）没有上限策略，取消也停不下子进程（红线 R-F）。

外部脚手架脚本（[`cordis.patch.yml`](../../cordis.patch.yml) 里规划的 `scaffoldScript`）**目前并不存在**。
本提案只定义「插件怎么调用它、怎么呈现结果」，用 fixture 假脚本验收；脚本本身由外部提供（README 非目标：
不实现脚手架本身）。这条依赖在 §9 需要你拍板。

## 2. 目标与非目标

**目标**

- 4 条端点按 D2 落地：`GET /dsh-vibe-studio/catalog`、`POST /run`、`GET /state?job=`、`POST /cancel`，
  全部返回统一信封，非法入参有稳定 `code`。
- 任务运行器：`jobId` + 子进程 + 逐行日志（有界）+ 取消 + 单任务并发保护 + 可取终态。
- `catalog` / `dry-run` / `check` **零写入**；`create` 只在用户点击后被调用，且只写目标项目目录。
- 缺 `webServer` / `shell` 时 `apply()` 静默不注册（不 crash boot），面板走降级。
- 所有能力收口到**同一个 operation 层**，参数形状 / 校验 / 结果信封只有一份（INV-7），
  R-3 的 `project_init` 工具直接复用，不另写一套。

**非目标**

- 不实现 / 不修改外部脚手架脚本，不复制字段校验、id 推导、ASCII 描述、版本一致性规则（INV-1）。
- 不做面板入口与四步骨架（R-2）。
- 不做 `project_init` 工具注册（R-3）——本提案只保证 operation 层可被它调用。
- 不做 SSE / WebSocket 推送（D2 已定 4 端点 + 轮询）。
- 不做任务队列、多并发、任务持久化、日志落盘（D7）。
- 不改 `package.json` 装配面（`main` / `exports` / `dsh.client.inject` 不变）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 是 | 本提案只**调用**脚手架并原样呈现 `stderr` / 行日志；插件的「校验」只到 JSON 形状与必填字段（不判 id 合法性、不比对版本）。字段级提示文案标注「来自脚手架」，不在 ViewModel 重写规则。 |
| INV-2 双半身单向契约 | 是 | 4 条路由只挂在 host；client 之后只经 `fetch` 取数据，不 import host、不碰 `node:`。本提案不新增 client 代码。 |
| INV-3 永不 crash boot | 是 | `apply()` 用 `ctx.inject` 门控：缺 `webServer` 不注册路由、缺 `shell` 不注册 `run/state/cancel`；handler 内异常一律转错误信封，不抛未捕获 Promise。 |
| INV-4 零外部运行时依赖 | 否 | 只用 `node:` 内置 + 宿主服务（`ctx.shell`），不新增依赖。 |
| INV-5 副作用只在用户点击后 | 是 | `catalog` / `dry-run` / `check` 只读；`create` 必须显式 `POST /run { action: 'create' }`；取消立即 `kill()` 且不再写盘，已写文件逐行留在日志里交给用户。 |
| INV-6 长任务不阻塞 | 是 | `shell.start()` 子进程 + `jobId` + 轮询；日志环形缓冲（行数 / 字节双上限）；同一时刻只允许一个任务；终态 `done` / `failed` / `cancelled` 必可取。 |
| INV-7 面板与工具共用 operation 层 | 是 | `operations.js` 是唯一入口：端点与未来的 `project_init` 都调 `catalog()` / `runJob()` / `jobState()` / `cancelJob()`。 |
| INV-8 文档与代码同变更 | 是 | 实施时同变更更新 README（版本历史 / 用法）、roadmap（R-1 状态）、structure.md（`src/host/**` 落位）、AGENTS.md（若验收命令变化）。 |
| INV-9 先提案后代码 | 是 | 本提案即产物；批准前不动 `src/`。 |
| 红线 R-A ~ R-J | 无（R-F 相关） | 不复制脚手架规则（R-A）、不在 client 跑子进程（R-B）、不引依赖 / 打包宿主包（R-C）、不静默写盘（R-D）、不堆进入口（R-E）、**不自研长任务同步等待 / 无上限日志（R-F）**、不维护两套校验（R-G）、不跳过 `pnpm check`（R-H）、不跳过提案（R-I）、不自行重启 DSH（R-J：实机验证由你重启 profile GUI）。 |

## 4. 实现路径调研（≥ 2 条，先问用户选哪条）

### 路径 A（推荐）：`ctx.webServer` + `ctx.shell` + 插件自建 job 表

- **路由**：`ctx.inject(['webServer'], ...)` 注册 `GET /catalog`；`ctx.inject(['webServer', 'shell'], ...)`
  注册 `run` / `state` / `cancel`。路由形状与同类插件一致：`{ kind: 'exact', path, handler(req, res) }`，
  同路径按 `req.method` 分派（`webServer` 的 `(kind, path)` 必须唯一，重复注册会 throw）。
- **子进程**：`ctx.shell.start({ command, workdir, env })` 拿到 `ShellProcess`——
  `readOutput()` 增量读（不会重复交付，容量不足时标 `lossy`）、`kill()` 终止进程组。
  插件自己把输出切成行、编号、入环形缓冲。
- **任务表**：`src/host/model/job-table.js` 内存 `Map<jobId, Job>`；
  `Job = { id, kind, status, startedAt, finishedAt, exitCode, error, lines, nextSeq }`；
  状态机 `queued → running → done | failed | cancelled`。
- **单并发**：`run` 时若有运行中任务 → `409 JOB_BUSY`（D7 的下界；是否所有 `kind` 一律独占见 §9）。
- **取消**：`cancel` → 置 `cancelled` → `ShellProcess.kill()` → 已产出日志保留，终态可取。
- **改动面**：新增 `src/host/controller/{http.js,routes.js,operations.js}`、
  `src/host/model/{scaffold.js,job-table.js,log-buffer.js}`、`scripts/probe-host.mjs`（假 ctx 自检）；
  `src/index.js` 只做装配。
- **代价**：约 600~800 行（含注释），主要是行切分 / 缓冲上界 / 状态去向 / 错误码映射。
- **风险**：自建 job 表与宿主 `ctx.jobs` 并存；将来若要把面板任务暴露给模型需迁移（可接受，见路径 B）。
- **为什么推荐**：不复制宿主的进程层（跨平台终止、环境清理都复用 `ctx.shell`），
  又不把面板任务塞进 `ctx.jobs` 的 owner / 可见性语义里；依赖服务最少，降级口径最简单。

### 路径 B：接入宿主 `ctx.jobs` 注册表

- 用 `ctx.jobs.attachController('dsh-vibe-studio')` + `start(spec)`：jobId、`kill`、`wait`、
  owner 隔离、服务销毁时等待生产方全部由宿主负责；日志经 `read(id, caller)` 游标读。
- **好处**：生命周期语义不用自己写；宿主 teardown 会等生产方停稳。
- **代价 / 风险**：
  - `ctx.jobs` 的访问按 owner（`SessionId`）隔离，而面板是**无会话**的全局面板——`caller` 传什么、
    无 owner 任务如何被 `get/read` 取到，需要额外设计与验证，否则 `/state` 可能取不到自己的任务；
  - 面板任务会进入 `onJobsChanged` / `onJobDone` 的可见集合，可能被 `dsh-tool-jobs` 一类消费方看到，
    形成「面板任务出现在模型上下文」的副作用；
  - `JobStart.run()` 的回调形状与 `ShellProcess.readOutput()` 增量读取之间仍要做适配。
- **结论**：不推荐（除非确认 `caller` 口径与可见性都可控）。

### 路径 C：完全自研 `node:child_process.spawn`

- `apply()` 只要求 `webServer`，进程全部自己 spawn / 自己杀。
- **好处**：缺 `shell` 服务也能跑，实现最直接。
- **代价 / 风险**：进程组终止（POSIX `detached` + `-pid` 信号、Windows `taskkill /T`）、
  环境清理（`DSH_*` 与凭据形字段）、SIGTERM→宽限期→SIGKILL 的停稳阶梯都要自己写——
  这些正是 `dsh-subprocess` / `ctx.shell` 已收敛的跨平台细节；在插件里再维护一份是长期漂移源。
  与 INV-4 不冲突（仍只用 `node:`），但撞红线 R-F 的精神。
- **结论**：不推荐。

| 维度 | A（推荐） | B | C |
|---|---|---|---|
| 依赖服务 | `webServer` + `shell` | `webServer` + `jobs` + `shell` | `webServer` |
| jobId / 取消 / 清理 | 自建（约 150 行） | 宿主负责 | 自建 |
| 进程终止 / 环境清理 | 复用 `ctx.shell` | 复用 `ctx.shell` | 自己实现 |
| 无会话面板适配 | 天然支持 | 需设计 `caller` / 可见性 | 天然支持 |
| 是否进模型可见任务列表 | 否 | **是（风险）** | 否 |
| 实现量 / 风险 | 中 / 低 | 中 / 中高 | 大 / 中高 |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/index.js` | 组合根：`ctx.effect` + 两个 `ctx.inject` 门控，注册 4 条路由 / 释放 disposer；不写业务 |
| `src/host/controller/http.js` | 统一信封 `{ ok:true, value }` / `{ ok:false, error:{ code, message } }`、请求体读取（带上限）、`method` 分派、状态码映射 |
| `src/host/controller/routes.js` | 4 条 `exact` 路由的 handler：只做入参校验 + 调用 operation 层 + 写响应 |
| `src/host/controller/operations.js` | operation 层：`catalog()` / `runJob(action, input)` / `jobState(jobId)` / `cancelJob(jobId)`；R-3 工具直接复用 |
| `src/host/model/scaffold.js` | 按配置组装脚手架命令（`nodePath` / `scaffoldScript` / `projectParent`），解析 `catalog` JSON、执行动作、把 stdout/stderr 交回运行器 |
| `src/host/model/job-table.js` | 内存任务表：创建 / 查询 / 置终态 / 单并发判定 / dispose 时清理 |
| `src/host/model/log-buffer.js` | 环形缓冲：行号单调、行数与字节双上限、增量取（`since` 游标） |
| `scripts/probe-host.mjs` | 假 `ctx` / 假 `webServer` / 假 `shell` 的自检脚本（零第三方依赖，纳入 `pnpm check`） |
| `package.json` | `check` 追加 `node scripts/probe-host.mjs`（不改装配面） |
| `README.md` / `docs/roadmap.md` / `docs/structure.md` / `AGENTS.md` | 同变更同步：契约表去「规划中」、R-1 状态、`src/host/**` 落位与自检命令 |

## 6. 行为变化（契约）

### 6.1 端点

| 方法 | 路径 | 入参 | 成功响应 | 主要错误码 |
|---|---|---|---|---|
| GET | `/dsh-vibe-studio/catalog` | 无 | `{ ok:true, value:{ configured, skills, templates, defaults } }` | `SCAFFOLD_NOT_CONFIGURED`（503，带空目录）、`INTERNAL`（500） |
| POST | `/dsh-vibe-studio/run` | JSON `{ action, input }` | `{ ok:true, value:{ jobId } }`（202） | `INVALID_INPUT`（400）、`JOB_BUSY`（409）、`SCAFFOLD_NOT_CONFIGURED`（503） |
| GET | `/dsh-vibe-studio/state?job=<id>` | query `job`、可选 `since`（行号游标） | `{ ok:true, value:{ jobId, kind, status, lines:[{ n, stream, text }], exitCode?, error? } }` | `INVALID_INPUT`（400）、`JOB_NOT_FOUND`（404） |
| POST | `/dsh-vibe-studio/cancel` | JSON `{ jobId }` | `{ ok:true, value:{ jobId, status:'cancelled' } }` | `INVALID_INPUT`（400）、`JOB_NOT_FOUND`（404） |

- 路径前缀 = 插件名（D2 / D10）；`kind` 固定 `exact`。
- `run` 的 `action` 取值：`'dry-run' | 'create' | 'check'`；具体字段形状由脚手架契约决定，
  插件只校验「必须是对象 / 必填字段存在」，**不校验 id 合法性**（INV-1）。
- `state` 的 `since` 缺省返回最近一段（受上限截断时附 `truncated:true` 与 `firstN`）。

### 6.2 统一信封与状态码

`{ ok:true, value }` / `{ ok:false, error:{ code, message, detail? } }`；`message` 面向用户、可自纠、
**不回显宿主文件系统路径**。`code` 稳定枚举：`INVALID_INPUT` / `BODY_TOO_LARGE` / `JOB_BUSY` /
`JOB_NOT_FOUND` / `SCAFFOLD_NOT_CONFIGURED` / `SERVICE_UNAVAILABLE` / `INTERNAL`。
响应一律 `cache-control: no-store`。

### 6.3 脚手架调用契约（外部脚本侧，需你确认）

- 调用：`<nodePath> <scaffoldScript> <action>`，一次调用 = 一个动作，**stdin 送一份 JSON**（一次性写入后关闭，
  不是长连接 IPC——D8 的「不引入 IPC 协议」仍成立），stdout / stderr 按文本行原样进日志。
- 退出码 0 → `done`；非 0 → `failed` + 原样 `stderr`（D8）。
- `catalog` 走独立调用：`<nodePath> <scaffoldScript> catalog`，stdout 必须是 JSON（技能 / 模板 / 默认值）；
  解析失败 → `SCAFFOLD_NOT_CONFIGURED` + 原始输出进日志，不猜。
- 若你更倾向「全用命令行 flag、不写 stdin」，实现前改这一节即可（不影响端点契约）。

### 6.4 任务状态机 / 日志 / 并发

`queued → running → done | failed | cancelled`；终态不可再变（重复 `cancel` 幂等返回当前态）。
日志：行号从 1 单调递增，保留最近 **2000 行或 256 KiB**（先到为准，超出丢最旧并标 `truncated`）；
`state` 支持 `since` 增量取。同一时刻只允许一个任务（`JOB_BUSY`），任务结束（终态）即释放；
插件 dispose 时 kill 所有运行中任务并清空任务表。

### 6.5 配置（`cordis.patch.yml` → `config`）

| 键 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `scaffoldScript` | string（绝对路径） | 无 | 外部脚手架脚本；缺失 → `run` 面 503、`catalog` 返回空目录 + `configured:false` |
| `projectParent` | string（绝对路径） | 无 | 新项目父目录的默认值，仅作为 catalog `defaults` 透传给面板 |
| `nodePath` | string（绝对路径） | 无 | 执行脚手架用的 node；缺省用当前进程 `process.execPath`（桌面 App 从 Dock 启动时 PATH 可能没有 nvm 的 node） |

### 6.6 降级矩阵

| 缺失 / 异常 | 行为 |
|---|---|
| 缺 `webServer` | 不注册任何路由，`apply()` 静默返回（INV-3） |
| 缺 `shell` | `catalog` 仍注册（只读、不跑子进程）；`run/state/cancel` 不注册，面板按 404 显示「host 未就绪」 |
| 缺 `scaffoldScript` | `catalog` → `{ configured:false }`；`run` → 503 `SCAFFOLD_NOT_CONFIGURED` |
| 脚手架非 0 退出 | 任务 `failed` + 原样 `stderr` 行；HTTP 层仍 200 / 202（失败是任务状态，不是请求失败） |
| handler 内部异常 | 500 `INTERNAL`，不抛未捕获 Promise，不打断宿主 |

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 自建 job 表与宿主 `ctx.jobs` 语义不一致，未来迁移成本 | 面板任务无法直接进 `jobs` 工具 | 保持 operation 层边界；迁移时只换 `job-table` 实现 |
| `ShellProcess.readOutput()` 的 `lossy` / 分片边界导致行切分错位 | 日志显示错行 | 缓冲层保留半行、在下一片拼接；`probe-host` 覆盖分片用例 |
| 脚手架脚本尚未存在，契约可能不匹配真实脚本 | 实施后返工脚手架调用层 | 用 fixture 假脚本先验收；真实脚本接入前只改 `scaffold.js` 一个文件 |
| 取消后子进程仍有已排队输出 / 文件半写 | 用户看到半成品 | 取消 = 先 kill 再置终态；日志保留并明确标注 cancelled；文件由用户处理（INV-5 已约定） |
| 新增 `probe-host.mjs` 使 `pnpm check` 依赖假 ctx 形状 | 宿主 API 微调时自检失效 | 自检只断言本插件行为，不 mock 宿主内部实现 |

回滚：本提案是新增文件 + `src/index.js` 装配；`git revert` 该提交即回到空骨架，无数据 / 迁移问题。

## 8. 验证

**自动化**

```bash
pnpm check                       # 语法 + probe-host + 文档配对 / 索引 / 链接 / 版本
node -e "import('./src/index.js').then(m => console.log(m.name))"   # dsh-vibe-studio
```

`scripts/probe-host.mjs` 的断言（假 ctx / 假 `webServer` / 假 `shell`，零第三方依赖）：

1. 4 条路由注册、路径前缀正确、`(kind, path)` 无重复；
2. 缺 `webServer` → 不抛、零注册；缺 `shell` → 只注册 `catalog`；
3. `catalog` 未配置脚本 → `configured:false` + 200；
4. `run` 非法 action / 非对象入参 → `INVALID_INPUT`；运行中再 run → `JOB_BUSY`；
5. 逐行产出 250 行后 `state` 行号单调、`since` 增量不重复；超过 2000 行标 `truncated`；
6. `cancel` 后 `kill()` 被调用、状态 `cancelled`、终态不可再变；重复 cancel 幂等；
7. 脚手架退出码非 0 → `failed` + stderr 行保留。

**实机**（需要你重启该 profile 的 GUI，红线 R-J：我不自行 kill / 重启 DSH）

```bash
dsh plugin --profile <name> add link:/Users/fabler/dsh/dsh-plugin/self-made/dsh-vibe-studio
# 重启该 profile 的 GUI 后：
curl -s http://127.0.0.1:<port>/dsh-vibe-studio/catalog
curl -s -X POST http://127.0.0.1:<port>/dsh-vibe-studio/run -d '{"action":"dry-run","input":{}}'
curl -s "http://127.0.0.1:<port>/dsh-vibe-studio/state?job=<id>"
curl -s -X POST http://127.0.0.1:<port>/dsh-vibe-studio/cancel -d '{"jobId":"<id>"}'
```

**验收标准（可判定）**

- 4 端点 curl 均返回统一信封；非法入参 `code` 稳定；取消后子进程确实退出（`ps` 无残留）；
- 缺服务 / 缺配置两种降级路径都返回预期信封且 `apply` 不抛；
- `catalog` / `dry-run` / `check` 前后目标目录无新文件（`ls` / `git status` 对比）；
- `pnpm check` 全绿；README / roadmap / structure / AGENTS.md 与实现一致。

## 9. 需要你拍板

- [ ] **选哪条实现路径**：A（`webServer` + `shell` + 自建 job 表，推荐）/ B（接入 `ctx.jobs`）/ C（自研 `node:child_process`）。
- [ ] **脚手架脚本从哪来**：① 由外部仓 / 你提供真实脚本（先给我路径与 `--help` 输出）；
      ② 先用 fixture 假脚本把数据面做完、真实脚本后接（推荐，不阻塞 R-1）。
- [ ] **并发口径**：所有 `action` 一律独占（同一时刻只允许 1 个任务，推荐，最简单且满足 D7）；
      还是只限制 `create`，`dry-run` / `check` 允许并发。
- [ ] **`catalog` 数据来源**：由脚手架 `catalog` 子命令提供（推荐，INV-1 单一实现源）；
      还是插件读技能目录自行拼装（会让插件复制规则，不建议）。
- [ ] **脚手架入参传递**：stdin 一次性 JSON（推荐）还是命令行 flag（见 §6.3）。

## 10. 实施记录

- **2026-11-04 暂缓**：用户对 §9 的选路与脚手架来源均答复「暂时不做 / 先不实现内容」，
  故未实施、`src/` 未动。本提案按 [changes/README](../changes/README.md) 的约定标 `rejected`（附暂缓理由）并保留文件；
  [roadmap](../roadmap.md) 的 R-1 标 ⏸ 暂缓。恢复方式：把 frontmatter 改回 `draft`、重新选路后再执行。
- 实施时在此补：实际改动、验证结果、与提案的偏差、遗留项。

## 11. 事实修订（2026-11-04，暂缓期间调研）

> 本提案保留为历史记录，不改原结论；下列事实与 0001 原文冲突，恢复实现时**以本段为准**。

1. **外部脚手架脚本不存在**：仓库技能 `.agents/skills/dsh-plugin-project-init.zip` 是 prompt 型
   `SKILL.md` + 模板，没有 CLI / `catalog` / `--dry-run` / JSON 契约 → §6.3 的 `scaffoldScript`
   配置项无对象可指。模板与技能资产改由插件自带（D12），规则实现源 = 插件（INV-1 已重述）。
2. **进程层 API 写错**：§4 路径 A 的 `ctx.shell.start()` / `ShellProcess.readOutput()` 不存在；
   `ctx.shell` 是沙箱 bash 档，不适合跑外部脚本。通用进程服务是 `ctx.subprocess.spawn`，
   spec = `{ argv, cwd(必填), stdio:{stdout:{maxBytes},stderr:{maxBytes}}, graceMs, signal? }`，
   结果在 `handle.done` + `handle.collected.stdout.readFrom(n)`（兄弟插件真机实测用法：
   `self-made/dsh-all-in-one/dsh-all-in-one-eventkit/lib/jxa.js:88-104`）。
3. **数据面设计已被取代**：端点集合、job 与 `plan/apply` 语义以
   [0002](0002-project-anchor-and-scaffold-engine.md) 为准；本提案不再实施。

