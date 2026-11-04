---
status: done           # draft | approved | done | rejected（2026-11-04 实施并实机验收通过）
created: 2026-11-04
approved: 2026-11-04   # 用户「按你推荐的来」→ 路径 A + §9 全部建议默认值
scope: src/host/**, src/assets/templates/dsh-plugin/, scripts/probe-host.mjs, package.json
requires: R-5, R-6, R-7
issue: 主页 / 创建 / 纳管都需要「项目锚点 + 计划 + 执行」三件套，当前为零；0001 的数据面建立在两个已失效的假设上
---

# 0002 项目锚点 + 脚手架引擎 + 数据面（首个切片）

> 关联需求：[R-5 / R-6 / R-7](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) ·
> 结构基线：[structure.md](../structure.md) · 产品愿景：[product-vision.md](../product-vision.md)
>
> 本提案只做**无 UI 的地基**：项目锚点与发现、脚手架引擎（`dry-run` / `apply`）、
> host 数据面（job + 端点）。不做主页 / 创建子页 / 纳管子页（R-8 ~ R-10 另立提案）、
> 不做会话交接（R-11）、不做 Obsidian 模板与 skills 全量（R-3 / R-4）。

## 1. 背景与问题

产品愿景（2026-11-04）把插件定为三页结构：主页看板、创建子页、详情子页 + 纳管子页。
三页都依赖同一套地基，而地基现在是零（`src/index.js:20` 的 `apply()` 空、`src/client.js:11` 空壳）。

**0001 的两个前提已不成立**（详见其 §11 修订）：

1. **外部脚手架脚本不存在**：仓库技能是 `.agents/skills/dsh-plugin-project-init.zip` 里的
   `SKILL.md`（prompt 型）+ 模板，没有 CLI、没有 `catalog` / `--dry-run`、没有 JSON 契约。
   0001 §6.3 的 `scaffoldScript` 无对象可指。
2. **进程层 API 写错**：0001 用的 `ctx.shell` 是沙箱 bash 档（`self-made/dsh-all-in-one/docs/bridge-eventkit-channel.md:181`
   明确"不要用它"），通用进程服务是 `ctx.subprocess.spawn`，形状为
   `{ argv, cwd(必填), stdio:{stdout:{maxBytes},stderr:{maxBytes}}, graceMs, signal? }`（有真机实测的兄弟插件：
   `self-made/dsh-all-in-one/dsh-all-in-one-eventkit/lib/jxa.js:88-104`）。

**缺三样**：项目模型（谁是"被管理的项目"）、引擎（模板渲染 / skills 复制 / git / hook）、
数据面（计划 / 执行 / 进度 / 取消）。没有这三样，任何 UI 都只能画假数据。

## 2. 目标与非目标

**目标**

- **项目锚点**：`vibe-studio.json`（项目内、随项目入库，D13）读写；发现 = 扫描配置父目录 +
  读 manifest；状态 = 未就绪 / 有差异 / 就绪（检查失败后置）。
- **引擎**：`plan`（只读，产出"将写哪些路径 / 将复制哪些 skills / 将执行哪些 git 动作 / 哪些跳过"）
  与 `apply`（逐个执行 + 进度 + 取消）；**零覆盖**（纳管对既有文件一律跳过并报告）；
  重复 `apply` 幂等。
- **数据面**：内存 job 表（`jobId` + 逐行日志环形缓冲 + 取消 + 终态）、统一错误信封、
  5 条 exact 路由（见 §6.1），非法入参有稳定 `code`。
- **降级**：缺 `webServer` → 不注册路由、`apply()` 静默返回；缺 `subprocess` → git 步骤跳过并标注
  `degraded`（不失败）；缺模板资产 → 该模板不可用，其余照常。
- **单一实现源**：模板与 skills 资产在 `src/assets/`，校验与渲染只有引擎一份（INV-1 变更后）。

**非目标**

- 不做任何 UI（R-8 ~ R-10）；不注册 `project_init` 工具（R-13）。
- 不做会话交接（R-11）；本提案不碰 `sessionController`。
- 不做 Obsidian 模板与 skills catalog 全量（R-3 / R-4），只带**最小 DSH 插件模板**用于验收。
- 不做 `openspec init` 调用（外部 CLI 依赖，留到 R-9 创建子页时按需接，缺失降级）。
- 不做任务持久化 / 队列 / 多并发（D7）；不做日志落盘。
- 不改 `package.json` 装配面（`main` / `exports` / `dsh.client.inject` 不变）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是 | 模板、占位符规则、manifest 形状、skills 清单都只在插件内实现；路由与操作层只调用引擎。仓库技能只做入口说明（其瘦身见 roadmap 候选，不在本提案）。
| INV-2 双半身单向契约 | 是 | 本提案只动 host；client 之后只经路由取数据，不 import host、不碰 `node:`。
| INV-3 永不 crash boot | 是 | `apply()` 用 `ctx.inject` 门控；handler 异常转错误信封；缺 `subprocess` 降级不失败。
| INV-4 零外部运行时依赖 | 否 | 只用 `node:` 内置 + 宿主 `subprocess`；不新增依赖。
| INV-5 副作用只在用户点击后 | 是 | `plan` / `projects` / `project` 只读零写入；`apply` 必须显式 `POST /run {action:'apply'}`，且计划必须已返回给用户；取消后立即停止后续文件操作。
| INV-6 长任务不阻塞 | 是 | 内存 job 表 + 异步逐步执行（进程内，不阻塞事件循环）；日志环形缓冲（2000 行 / 256 KiB）；单任务并发（`JOB_BUSY`）。
| INV-7 面板与工具共用 operation 层 | 是 | `operations.js` 是唯一入口；未来的 `project_init` 工具与面板都调它。
| INV-8 文档与代码同变更 | 是 | 实施时同变更更新 README / roadmap / mainline（D2 修订）/ structure / AGENTS；`pnpm check` 全绿。
| INV-9 先提案后代码 | 是 | 本提案即产物。
| INV-10 项目清单一个锚点 | 是 | manifest 是唯一判定；扫描结果 / 最近打开是本机缓存、可重建、不入库。
| 红线 R-A ~ R-K | 无 | 不复制规则（R-A）、不在 client 写盘（R-B）、不引依赖 / 不打包宿主包（R-C）、不静默写盘（R-D）、不堆入口（R-E）、长任务不同步等待（R-F）、面板与工具不两套（R-G）、不跳过 `pnpm check`（R-H）、不跳提案（R-I）、不自行重启 DSH（R-J：实机验证由你重启 profile GUI）、不在文档 / 技能里写第二份模板（R-K）。

## 4. 实现路径调研（≥ 2 条，先问用户选哪条）

### 路径 A（推荐）：引擎作为 host Model 层纯模块，数据面用进程内 job 表

- 引擎：`src/host/model/{manifest,discover,template,plan,apply,git}.js`，纯函数 + `node:fs/promises`，
  可被探针直接 import 断言（不需要起 HTTP、不需要起子进程）。
- 数据面：`src/host/controller/{http,routes,operations}.js` + `src/host/model/job-table.js`；
  job 是**进程内异步任务**（不是子进程）：启动后逐步 await 文件操作，每步写一行日志；
  取消 = `AbortController`，引擎在每次写盘前检查 `signal.aborted`。
- `git` 经 `ctx.subprocess.spawn`（`git init -b main`、`git rev-parse --git-dir`），
  缺 `subprocess` → git 步骤跳过并把 `degraded` 写进 job 结果。
- **代价**：约 700~900 行（含注释与探针）；主要成本在路径安全、零覆盖、幂等与日志上界。
- **风险**：进程内任务与"宿主 job 注册表"语义分离（与 0001 路径 B 同样的取舍，但这里没有会话可见性诉求，风险更低）。

### 路径 B：引擎做成独立 CLI（`scripts/scaffold.mjs`），插件经 `subprocess.spawn` 调用

- 人工 / agent / 插件共用一条命令；插件只负责拼参数与解析 stdout 的 NDJSON 进度。
- **好处**：引擎可脱离 DSH 单独跑（调试、外部仓复用）；进程隔离，坏模板不会拖垮宿主。
- **代价 / 风险**：计划预览要经进程边界（stdout 协议、错误码映射、输出上限）；
  两条入口（CLI 与 operation 层）容易长成两套校验；资产仍在插件内，CLI 也要读同一份路径，
  隔离收益有限。约 900~1100 行。

### 路径 C：引擎放 client 半身

- 排除：红线 R-B（client 不跑子进程 / 不读写文件）；且无法做 host 侧 job 与本地缓存。

| 维度 | A（推荐） | B |
|---|---|---|
| 依赖服务 | `webServer` +（可选）`subprocess` | `webServer` + `subprocess` |
| 可单测性 | 高（纯模块直接 import） | 中（要起进程） |
| 计划 / 进度协议 | 内存对象，零序列化 | stdout NDJSON，多一层契约 |
| 复用面 | 面板 / 工具 / 探针 | 面板 / 工具 / 人工 / 外部仓 |
| 实现量 / 风险 | 中 / 低 | 大 / 中 |

> **2026-11-04 用户选定路径 A**（host Model 模块 + 进程内 job 表），§9 其余默认值一并确认；已按 A 实施，
> 实施记录见 §10（实机验证待用户重启 profile GUI）。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/index.js` | 组合根：`ctx.effect` + `ctx.inject(['webServer'])` 门控；注入 `subprocess` 时启用 git 步骤；不写业务 |
| `src/host/controller/http.js` | 信封 `{ ok:true, value }` / `{ ok:false, error:{ code, message } }`、body 上限、method 分派、状态码映射 |
| `src/host/controller/routes.js` | 5 条 exact 路由 handler：入参校验 → 调 operation → 写响应 |
| `src/host/controller/operations.js` | `projects()` / `project(path)` / `run(action, kind, input)` / `jobState(id, since)` / `cancel(id)` |
| `src/host/model/manifest.js` | `vibe-studio.json` 形状校验（只判形状 / 必填 / schema 版本，不判模板规则）、读写、未知字段保留 |
| `src/host/model/discover.js` | 扫描配置父目录、识别 manifest、状态判定、本机缓存（profile 数据目录、可重建） |
| `src/host/model/template.js` | 加载模板、`<name>` 占位符渲染、路径安全（拒绝 `..` / 绝对路径 / 符号链接逃逸） |
| `src/host/model/plan.js` | 生成计划：将写文件、将复制 skills、git 动作、跳过项（零覆盖）、冲突清单 |
| `src/host/model/apply.js` | 执行计划：逐项写 / 复制；`AbortSignal` 检查；幂等；返回结构化结果 |
| `src/host/model/git.js` | `git init -b main`、`git rev-parse --git-dir` 检测、hook 写入（`.git/hooks/pre-commit`，已存在则跳过并报告，D14）；缺 `subprocess` 降级 |
| `src/host/model/job-table.js` | 内存任务表：`queued → running → done \| failed \| cancelled`、单并发、dispose 清理 |
| `src/host/model/log-buffer.js` | 环形缓冲：行号单调、行数 / 字节双上限、`since` 增量取 |
| `src/assets/templates/dsh-plugin/**` | 最小 DSH 插件模板（从 `dsh-web-client` 抽取；不含 skills，占位符见 §6.3） |
| `scripts/probe-host.mjs` | 假 ctx / 假 webServer / 假 subprocess + 临时目录自检（零第三方依赖） |
| `package.json` | `check` 追加 `node scripts/probe-host.mjs`（不改装配面） |
| `README.md` / `docs/roadmap.md` / `docs/mainline.md` / `docs/structure.md` / `AGENTS.md` | 同变更同步：契约表、R-5~R-7 状态、D2 端点修订、`src/assets/` 与探针命令 |

## 6. 行为变化（契约）

### 6.1 端点

| 方法 | 路径 | 入参 | 成功响应 | 主要错误码 |
|---|---|---|---|---|
| GET | `/dsh-vibe-studio/projects` | 无 | `{ ok:true, value:{ parent, projects:[{ id, path, displayName, template, state }] } }` | `INTERNAL` |
| GET | `/dsh-vibe-studio/project?path=<abs>` | 绝对路径 | `{ ok:true, value:{ project, missing:[...], plan } }`（只读差异） | `INVALID_INPUT`、`NOT_A_PROJECT`（404） |
| POST | `/dsh-vibe-studio/run` | `{ action:'plan' \| 'apply', kind:'create' \| 'adopt', input }` | `{ ok:true, value:{ jobId } }`（202） | `INVALID_INPUT`、`JOB_BUSY`、`TEMPLATE_NOT_FOUND`、`TARGET_EXISTS` / `NOT_A_PROJECT`（adopt） |
| GET | `/dsh-vibe-studio/state?job=<id>&since=<n>` | query | `{ ok:true, value:{ jobId, status, lines:[{ n, text }], result?, error?, degraded? } }` | `INVALID_INPUT`、`JOB_NOT_FOUND` |
| POST | `/dsh-vibe-studio/cancel` | `{ jobId }` | `{ ok:true, value:{ jobId, status:'cancelled' } }` | `INVALID_INPUT`、`JOB_NOT_FOUND` |

- `plan` 也走 job：扫描 / 读模板是 I/O，走同一套日志与取消，UI 只需一条轮询代码路径。
- 路径前缀 = 插件名；`kind` 固定 `exact`。**端点集合与 D2 原文不同 → 本提案附带修订 D2**（读面由
  `catalog` 改为 `projects` / `project`，动作面由 `dry-run/create/check` 改为 `plan/apply` + 未来 `check`）。
- **实施期收敛（2026-11-04）**：入参形状与计划都在请求内同步预检，非法入参 / `TARGET_EXISTS` /
  `TEMPLATE_NOT_FOUND` / `PLAN_STALE` 直接返回稳定状态码，**不再以任务失败表达**；
  `apply` 必须带 `planDigest` 与 `createdAt`（计划里的渲染变量），服务端用同一 `createdAt`
  重算计划并比对摘要，保证"用户看到的计划 = 真正执行的动作"。

### 6.2 统一信封与状态码

`{ ok:true, value }` / `{ ok:false, error:{ code, message, detail? } }`；`code` 稳定枚举：
`INVALID_INPUT` / `BODY_TOO_LARGE` / `JOB_BUSY` / `JOB_NOT_FOUND` / `TEMPLATE_NOT_FOUND` /
`TARGET_EXISTS` / `NOT_A_PROJECT` / `SERVICE_UNAVAILABLE` / `INTERNAL`。
`message` 面向用户、可自纠，不回显宿主文件系统结构之外的敏感信息。响应一律 `cache-control: no-store`。

### 6.3 manifest 与模板占位符

`vibe-studio.json`（建议名，§9 待确认）：

```json
{
  "schema": 1,
  "id": "my-plugin",
  "displayName": "我的插件",
  "template": "dsh-plugin",
  "skills": [],
  "git": { "enabled": true, "hooks": ["pre-commit"] },
  "createdAt": "2026-11-04T09:00:00+08:00"
}
```

模板占位符（引擎替换，模板里不写逻辑）：`<id>`、`<displayName>`、`<createdAt>`。
模板目录内 `_` 前缀文件按需要改名（如 `_gitignore` → `.gitignore`），规则写在引擎而不是模板里。

### 6.4 计划 / 执行 / 幂等

- 计划 = `{ files:[{ path, action:'write'|'skip', reason }], skills:[...], git:{init,hook}, warnings:[] }`。
- `apply` 严格按计划执行；目标已存在且内容不同 → `skip`（零覆盖，D14 同精神）；
  目标已存在且内容相同 → `skip` + `unchanged`（幂等）。
- 保持"纳管零覆盖"与"创建前必须先出计划"两条硬规则（INV-5）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 路径逃逸（`../` / 绝对路径 / 符号链接）导致写错位置 | 写坏用户目录 | 引擎单点校验 + 限制在配置父目录下；探针覆盖逃逸用例 |
| 覆盖用户已有 `.git/hooks/pre-commit` | 破坏用户既有闸门 | 检测到已存在 → `skip` + 计划里标"跳过（已存在）"；不备份不覆盖 |
| 进程内 job 在宿主热重载时丢失 | UI 轮询 404 | `JOB_NOT_FOUND` 有稳定文案；任务终止即视为取消 |
| 模板与仓库技能内容漂移 | 两套说法 | 本提案不改技能；技能瘦身列 roadmap 候选，漂移期以插件为准（INV-1） |
| git 不可用 / 无权限 | 创建出的项目没有仓库 | 降级：跳过 git 步骤，`degraded:true` 进 job 结果与日志 |

回滚：本提案全为新增文件 + 入口装配；`git revert` 即回到空骨架；无数据迁移。
创建出来的项目目录由用户处置（与 INV-5 一致）。

## 8. 验证

**自动化**

```bash
pnpm check                       # 语法 + probe-host + 文档配对 / 索引 / 链接 / 版本
node -e "import('./src/index.js').then(m => console.log(m.name))"   # dsh-vibe-studio
```

`scripts/probe-host.mjs` 断言（假 ctx / 假 webServer / 假 subprocess + 临时目录，零第三方依赖）：

1. 5 条路由注册、前缀正确、`(kind, path)` 无重复；缺 `webServer` → 零注册不抛。
2. `plan(create)` 对空目录产出文件清单；`plan` 前后目标目录零变化。
3. `apply` 后文件与模板渲染一致；再跑一次 `apply` → 全部 `unchanged`（幂等）。
4. `adopt` 对既有文件一律 `skip`，零覆盖；`missing` 只列真正缺的项。
5. 非法入参（非对象 / 未知 action / 缺 kind / 相对路径）→ `INVALID_INPUT`，稳定 `code`。
6. 运行中再 `run` → `JOB_BUSY`；`state` 行号单调、`since` 不重复。
7. `cancel` 后不再写新文件、状态 `cancelled`、终态不可变；重复 `cancel` 幂等。
8. 缺 `subprocess` → git 步骤跳过且 `degraded:true`，任务仍 `done`。
9. 路径逃逸用例（`../`、绝对路径、符号链接）→ 拒绝并进 `warnings`，不写盘。
10. 日志超 2000 行 → `truncated:true`，内存不随行数增长。

**实机**（需要你重启该 profile 的 GUI，红线 R-J）

```bash
curl -s http://127.0.0.1:<port>/dsh-vibe-studio/projects
curl -s -X POST http://127.0.0.1:<port>/dsh-vibe-studio/run -d '{"action":"plan","kind":"create","input":{"id":"demo","displayName":"演示","parent":"/tmp/vs-demo"}}'
curl -s "http://127.0.0.1:<port>/dsh-vibe-studio/state?job=<id>"
```

**验收标准（可判定）**

- 5 条端点返回统一信封；非法入参 `code` 稳定；
- `plan` 前后 `ls -R` / `git status` 无变化；`apply` 幂等；`adopt` 零覆盖；
- 取消后无新增文件、`ps` 无残留子进程；
- 缺 `subprocess` 时任务仍能 `done` 并标 `degraded`；
- `pnpm check` 全绿；README / roadmap / mainline / structure / AGENTS 与实现一致。

## 9. 需要你拍板

- [x] **选哪条实现路径**：**A**（host Model 模块 + 进程内 job）——2026-11-04 用户选定。
- [x] **manifest 文件名**：**`vibe-studio.json`**（避开 Obsidian 自己的 `manifest.json`）。
- [x] **写入范围**：**限制**——给了 `config.projectParent` 时 `input.parent` 必须落在它之内；
  两者都没给 → `INVALID_INPUT`，不猜落点。
- [x] **hook 已存在时的策略**：**跳过并报告**（零覆盖，不备份不覆盖）。
- [x] **本切片是否包含最小 DSH 模板**：**包含**（`src/assets/templates/dsh-plugin/`）。

## 10. 实施记录

**2026-11-04 实施（路径 A，v0.4.0）**

实际改动（全部为新增文件 + `src/index.js` 装配）：

| 文件 | 说明 |
|---|---|
| `src/index.js` | 组合根：`ctx.effect` + `ctx.inject(['webServer'])` 门控；`subprocess` 作为可选依赖注入；disposer 幂等 |
| `src/host/controller/http.js` | 信封、错误码→状态码、带上限请求体与 JSON 解析 |
| `src/host/controller/routes.js` | 5 条 exact 路由，按 `req.method` 分派 |
| `src/host/controller/operations.js` | operation 层：同步预检 → 计划 → 摘要比对 → 起任务 |
| `src/host/model/log-buffer.js` | 行号单调、行/字节双上限、`since` 增量、`truncated` |
| `src/host/model/job-table.js` | 内存任务表：单并发、终态不可变、取消幂等、dispose 清理 |
| `src/host/model/manifest.js` | `vibe-studio.json` 形状校验 / 读写；未知字段保留；独占写入 |
| `src/host/model/discover.js` | 扫描父目录、识别 manifest、`isWithin` 边界判定、详情只读 |
| `src/host/model/template.js` | 模板列举 / 加载、`_x` → `.x` 映射、占位符渲染、路径安全 |
| `src/host/model/plan.js` | create / adopt 计划、内容哈希、计划摘要（`digest`） |
| `src/host/model/apply.js` | 按计划落盘：独占写入、EEXIST 跳过、AbortSignal、幂等 |
| `src/host/model/git.js` | `ctx.subprocess.spawn` 跑 git、`.git/hooks/pre-commit` 写入（0o755） |
| `src/host/model/errors.js` | 带稳定 `code` 的领域错误（提案外的 1 个小文件，避免每个模型重复 3 行） |
| `src/assets/templates/dsh-plugin/**` | 最小 DSH 插件模板（package.json / cordis.patch.yml / README / AGENTS / _gitignore / src/index.js） |
| `scripts/probe-host.mjs` | 假 ctx / 假 webServer / 假 subprocess，24 项断言，纳入 `pnpm check` |

与提案的偏差（均已写进契约 / 文档）：

1. **校验时机**：非法入参、`TARGET_EXISTS`、`TEMPLATE_NOT_FOUND`、`PLAN_STALE` 改为请求内同步失败
   （400 / 409 / 503），任务只承载长动作；不再用 `failed` 任务表达入参错误。
2. **摘要协议**：`apply` 需要 `planDigest` + `createdAt`。原因是 `createdAt` 参与模板渲染，
   服务端必须用同一变量值重算才能复现摘要（否则每次重算都 `PLAN_STALE`）。
3. **计划缓存**：未做（不需要了——同请求内重算 + `createdAt` 复用已够）；`R-5` 的磁盘缓存也未做，
   本期只做进程内扫描（可重建、不入库）。
4. **skills**：本期不复制（`skills: []`），等 R-4 有 catalog 后接入。
5. **status 映射**：`TEMPLATE_NOT_FOUND` → 503、`NOT_FOUND` → 404（提案 §6 未列的部分已补进 README 契约）。

验证结果：`node scripts/probe-host.mjs` 24 项断言全过；`pnpm check` 等价命令
（`node --check` ×2 + probe + check-docs）全绿。**实机未验**——装进 profile 并重启 GUI 后，
按 §8 的 curl 序列由用户验证。

**2026-11-04 实机首测与修复（v0.4.0 内）**：装进 `desktop` profile 并重启 GUI 后，
`/dsh-vibe-studio/projects` 仍是 404。排查路径：用应用自带 app.asar 里的
`loadProfileDirectory` + `composeEntries` 确认 **bundle 行已正确插入**（无 skipped bundle）；
再用 `ELECTRON_RUN_AS_NODE=1` 跑真实 `@deepseek-ai/cordis` 复现加载，发现插件模块可解析、可导入，
但 `apply()` 的 `ctx.inject(['webServer'], cb)` 回调整体没跑完：真实 Cordis 的
`ctx.get(name)` 默认 **strict = true**（服务未 provide 即抛），读未 provide 的服务**属性**也会抛；
异常被 fiber 吞掉，外部只看到「路由静默为零」。
修复：`src/index.js` 新增 `optionalService()`（属性访问与 `get(name, false)` 双兜住），
`inject` 回调整体 try/catch 并记 warn；探针补 2 条回归用例（严格 get / Proxy 属性抛错时仍须注册 5 条路由），
断言 22 → 24。教训：**假 ctx 与真实 Cordis 的差异要当契约测**，装配路径必须有真实运行时回归。

**2026-11-04 实机验收（通过，提案置 done）**：重启 desktop profile GUI 后
`GET /dsh-vibe-studio/projects` → 200 信封（未配父目录时 `parent:null` + 一条可读警告）；
完整闭环在临时父目录跑通：

- `plan(create)` → `done`，目标目录**未被创建**（只读，INV-5 成立）；`digest` 与 `createdAt` 可取。
- `apply(create, planDigest+createdAt)` → `done`，`changed: 7`（6 个模板文件 + manifest），
  逐行日志可读；`git init -b main` 成功、`.git/hooks/pre-commit` 写入（755）。
- 生成项目：`package.json` 占位符已渲染、`vibe-studio.json` 形状正确、`git status` 显示 7 个待提交文件。
- `plan(adopt)` 同一项目 → 全部 `skip`（零覆盖与幂等成立）；`GET /project` → `managed:true`、待写 0。
- 错误路径：缺 `planDigest` → 400 `INVALID_INPUT`；不存在路径 → 404 `NOT_FOUND`；
  相对父目录 → 400 `INVALID_INPUT`。

遗留项：Obsidian 模板（R-3）、skills catalog（R-4）、面板 UI（R-8 ~ R-12）。
