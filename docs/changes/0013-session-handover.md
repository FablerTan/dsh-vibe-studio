---
status: done               # 2026-11-05 实施为 v0.12.0（路径 A + §9 默认值）
created: 2026-11-05
approved: 2026-11-05
scope: src/index.js, src/host/{controller,model}, src/client/{model,viewmodel,view}, scripts, package.json, lib/client.js, docs
requires: R-11
issue: 创建 / 纳管执行结束后只停在完成态——没有绑定新项目目录的会话，也没有结构化交接；失败时用户只能自己读日志复述
---

# 0013 会话交接（执行结束后创建独立会话并投递结构化交接 / R-11）

> 关联需求：[R-11](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 相关文档：[product-vision.md](../product-vision.md) §3（执行模型 B）、README「这个插件要做什么」
> 相关提案：[0002](0002-project-anchor-and-scaffold-engine.md)（引擎 + 数据面）、[0004](0004-create-page.md)（创建子页）、
> [0005](0005-adopt-page.md)（纳管子页）、[0006](0006-recent-projects.md)（本机缓存 / 收尾惯例）

## 1. 背景与问题

**现状（代码）**：apply 任务收尾只返回 { changed, skipped, warnings, degraded, git } 与计划
（src/host/model/apply.js 末行、src/host/controller/operations.js:176-198）；面板停在完成 / 失败态，
用户要自己去开会话、切到新项目目录、再复述「刚建了什么、装了什么、哪里降级了」。
全仓 src/** 检索 session 无任何引用。

**规划（文档）**：D11 已定执行模型 **B：程序打底 + 会话收尾**——
确定性步骤全由宿主程序完成，结束后创建**绑定新项目目录的独立 DSH 会话**并投递交接；失败时同样开会话，
携带失败阶段与原始 stderr 交给会话兜底（[mainline.md:160](../mainline.md)）；
[product-vision.md:85-96](../product-vision.md) 展开为「程序负责确定性部分 / 会话负责不确定性部分」，
并在术语表里定义「交接会话」；[mainline.md:208](../mainline.md) 的验收口径写死：
**执行结束能创建绑定项目目录的会话并投递结构化交接；失败时交接含失败阶段与原始 stderr**。
需求编号 [R-11](../roadmap.md)（依赖 R-9，已完成）；本提案把它从「未立项」推进到「等你选路」。

**缺口**：
1. 创建 / 纳管闭环到「完成」就断了，没有交接，用户拿不到一条能直接接着干的项目消息；
2. 失败态只有面板上的一行错误，没有能承载「阶段 + stderr + 上下文」的实体；
3. v1 的 L3「能替代命令行」缺这一环（[mainline.md:64-65](../mainline.md)）。

本轮按 [AGENTS.md](../../AGENTS.md) §2.9 / INV-9 只写提案：**不改代码、不选路、不实施**。

## 2. 目标与非目标

**目标**

1. **成功交接**：apply 任务 done 后，host 在收尾阶段用 ctx.sessionController.create({ cwd: 目标目录 })
   创建一个绑定该项目目录的独立会话，再 prompt 一条**结构化交接**（项目 id / 显示名 / 绝对路径 / 模板 /
   skills / 写入与跳过数 / 降级与警告 / 下一步建议），并把 sessionId 写进任务状态；
2. **失败交接**：apply 任务 failed 时同样创建会话，交接内容含**失败阶段**、错误码 / 消息、
   **原始 stderr（有则带）** 与日志尾部（有界），任务状态仍为 failed，不因交接失败改判；
3. **客户端跳转**：成功后在完成态自动打开该会话（ctx.uiWorkspace.openSession(sessionId)，与左栏选中
   会话是同一个动作）；失败时停留在面板，给「打开交接会话」按钮（用户需要先看到失败）；
4. **降级不阻断**：缺 sessionController（host）/ 缺 uiWorkspace（client）/ 会话创建或 prompt 抛错
   → 任务照常 done / failed，状态里带 handover.delivered=false + 稳定 code，面板显示「未交接 + 原因」（INV-3）；
5. **唯一且幂等**：一个任务最多交接一次；action=plan 不交接；cancelled 不交接；重复轮询不重复建会话 / 不重复发消息。

**非目标**

- 不做 agent 工具 project_init（R-13）、项目详情子页（R-12）、locale / 错误分级（R-14）；
- **不改 HTTP 路由集合**（仍 5 条，D2）；不新增插件私有配置文件（会话是宿主数据，D13 的「本机缓存」不涉及）；
- **不让会话代为写盘**（D11 明确不做：不可判定、不可测试，也守不住「执行前必须出现计划与文件树」）；
- 不做会话自动命名 / 自动选模型 / 自动提交 PR / 自动跑项目检查（后者属 R-13 的 check 动作）；
- 不做「交接失败后重试」按钮（本期只展示原因；重试 = 再执行一次 apply，会产生新会话）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 交接只**搬运**引擎已产出的计划 / 结果（路径、写入统计、skills、git 状态），不新增字段校验、id 推导或模板规则；交接文案只在 host model/handover.js 一处生成，面板不重写一份。 |
| INV-2 双半身单向契约 | 是（守住） | host 经 ctx.sessionController（宿主服务，不 import 宿主包）；client 经注入的 ctx.uiWorkspace；两者都不跨半身 import，dsh.client.inject 只**声明依赖**，不打包。 |
| INV-3 永不 crash boot | 是 | 会话服务是**可选**服务：取不到 → 不交接、任务照常收尾；create / prompt 的异常在交接适配器里收敛成 { delivered:false, code, message }，绝不向 job 体抛（否则会把成功任务误判成失败）。 |
| INV-4 零外部运行时依赖 | 否 | 零新增依赖；ctx.sessionController / ctx.uiWorkspace 都是宿主自带服务，lib/ 仍自包含。 |
| INV-5 副作用只在用户点击后 | 是（守住） | 建会话 + 发 prompt 只发生在用户已确认计划、apply 真正执行后的收尾；plan 只读、不建会话；取消不建会话。交接消息**要求会话先汇报再动手**（见 §6），避免自动跑偏。 |
| INV-6 长任务不阻塞 | 是（守住） | 交接在 job 体内异步完成，仍走 jobId + 轮询；建会话 / prompt 有超时（建议 15s），超时只降级不挂死任务；日志上限不变。 |
| INV-7 面板与工具共用 operation 层 | 是（守住） | 交接挂在 operation 层的 run 之后统一发生；未来 project_init 工具走同一个 run，自动获得同一份交接，面板不另写一套。 |
| INV-8 文档与代码同变更 | 是 | 实施时同变更更新 README（用法 / 版本历史）、docs/{roadmap,mainline,structure,changes}、AGENTS.md、package.json（inject / 版本）。 |
| INV-9 先提案后代码 | 是 | 本提案即其产物；用户选路前不动 src/。 |
| INV-10 项目清单单一锚点 | 否（守住） | 会话不是「被管理项目」的来源；项目清单仍只看 vibe-studio.json，本机缓存不入库。 |
| 红线 R-A ~ R-K | 无（R-F / R-I / R-J 需说明） | R-F：交接不引入长等待（有超时）；R-I：未换通信模型（仍 5 条路由 + 注入服务）；R-J：不自行重启 DSH，实机验收由用户重启该 profile 的 GUI 后走 §8。其余：未复制规则（R-A）、client 不读写文件（R-B）、未打包宿主包（R-C）、无静默写盘（R-D）、新逻辑落 model / controller 而非入口（R-E）、只有一份交接（R-G）、跑完整 pnpm check（R-H）、文档只写流程（R-K）。 |

## 4. 实现路径调研（≥ 2 条）

### 4.0 调研事实（DSH 侧证据，先落在提案里，避免实施时再猜 API）

以下路径相对 **DSH 实现仓**（本机 checkout，0.2.2-alpha.2）；安装版 GUI 以实机为准，
服务缺失一律按 §2 目标 4 降级。

| 事实 | 证据 |
|---|---|
| host 服务为 ctx.sessionController（SessionController），拥有 create / prompt | docs/subsystems/session.zh.md:834、:869、:942 |
| 创建请求 { workspaceId?, cwd?, sessionId?, agentPreset? }；cwd = 不指定 Workspace 时该会话独占的目录 | packages/api/session-controller/src/types.ts:265-274 |
| 建会话会 mkdir(cwd, { recursive: true })（目录不存在会被创建——失败兜底时注意这是副作用） | packages/api/session-controller/src/agent.ts:447-451 |
| 提示词请求 { requestId, sessionId, mode: 'queue' 或 'steer', content: [{ type: 'text', text }], clientTimeZone? } | packages/api/session-controller/src/types.ts:320-329、:77 |
| client 侧也有 ctx.sessions.create({ cwd }) 与会话面 prompt(content, mode) | packages/api/session-controller/src/client/contract/sessions.ts:88-93、.../sessions/session.ts:261-266 |
| **客户端跳转** = ctx.uiWorkspace.openSession(target)（切主视图并持有会话引用） | packages/client/ui-workspace/src/client/navigation.ts:45、:293-295 |
| 客户端半身依赖声明 = package.json 的 dsh.client.inject（包名，不打包） | 本插件 package.json:27-31；宿主 packages/client/ui-workspace/package.json 的 dsh.client |
| 现有任务收尾点 = operations.run 的 job 体 + job-table 状态机 / state() 信封 | 本插件 src/host/controller/operations.js:176-198、src/host/model/job-table.js:56-77、:91-109 |
| 执行结果形状 { changed, skipped, warnings, degraded, git: { available, initialized, hookWritten } } | 本插件 src/host/model/apply.js:179 |

**两条待实机确认**（写进 §8，不臆造）：
1. 安装版 DSH 是否已提供 ctx.uiWorkspace（缺则客户端只显示兜底文案 + 会话 id）；
2. 只带 cwd（不注册 Workspace）的会话在左栏如何分组（预期落在未分组 / Ungrouped；若不能接受，见 §9 的「注册 Workspace」选项，本期默认不做）。

### 4.1 路径 A：host 收尾创建 + 客户端跳转（推荐）

    用户确认计划 → POST /run {action:'apply'}
                        │
                        v
                 job(running) ── 逐行日志（不变）
                        │
                 applyPlan 成功 / 失败
                        │
            +-----------+----------------------------+
            |                                        |
       sessionController.create({ cwd: plan.target })（失败也走）
            |                                        |
       prompt(结构化交接, mode:'queue')      prompt(失败交接：阶段 + stderr + 日志尾)
            |                                        |
            +-----------+----------------------------+
                        v
       job 终态：state.handover = { delivered, sessionId, target, outcome, code? }
                        │
                 client 轮询到终态
                        │
            成功：自动 ctx.uiWorkspace.openSession(sessionId)
            失败：停留面板，「打开交接会话」按钮

- **改哪里**：src/index.js 懒取 sessionController → 传给 createOperations；
  新增 src/host/controller/session-handover.js（适配 create + prompt + 超时 + 错误收敛）与
  src/host/model/handover.js（纯函数：结构化交接字段 + 文本）；operations.run 的成功 / 失败收尾各调一次；
  job-table 的 state() 增 handover 字段；client 增加 model/handover.js 归一 + 两个向导的终态跳转。
- **改动面**：host 2 个新文件 + 3 个文件小改；client 1 个新 model + 3 个文件小改；两个探针 + 文档。
- **代价与风险**：host 半身多一个可选服务依赖；prompt 会**立即触发一次模型调用**（token 成本），
  所以交接消息必须约束「先汇报再动手」；会话创建失败要降级而不是让任务失败。
- **结论**：推荐。它就是 D11 / mainline §6 的字面实现；任务在后端收尾，面板关了也能交接；
  未来 project_init 工具走同一 run 即自动获得交接（INV-7）。

### 4.2 路径 B：客户端收尾创建（host 只回交接载荷）

- **做法**：host 只在 job 结果里返回结构化字段（项目 / 模板 / skills / 结果 / 错误）；
  client 在轮询到终态后调 ctx.sessions.create({ cwd }) → 会话面 prompt(content, 'queue') →
  ctx.uiWorkspace.openSession(id)。
- **改动面**：host 只加字段（几乎不动）；client 需要新增会话创建 / prompt / 导航三段逻辑与两套失败处理。
- **代价与风险**：面板没开 / 用户在任务跑到一半切走、刷新页面（jobId 只存在内存）时**不会交接**，
  失败兜底直接失效；交接语义被拆到 UI 侧，未来 agent 工具无法复用（违反 INV-7 的精神）；
  客户端要拼交接文案，容易与 host 侧的「唯一一份事实」漂移。
- **结论**：不推荐；只作为「宿主没有 sessionController」时的降级备选（本期不做，缺服务就显示原因）。

### 4.3 路径 C：只跳转 + 草稿（不预创建、不自动发）

- **做法**：执行完成后只给「打开项目会话」：ctx.uiWorkspace.startSession(workspaceId, { prompt })
  或打开空白会话并把交接文本预填进输入框，用户自己点发送。
- **改动面**：只有 client；host 完全不动。
- **代价与风险**：不满足 [mainline.md:208](../mainline.md) 的验收（「执行结束**能创建**绑定项目目录的会话并**投递**交接」）；
  需要目标目录已注册为 Workspace，否则 startSession 无处可开；失败兜底无从谈起（失败时给草稿反而更糟）。
- **结论**：不推荐；它的「不自动跑模型」诉求可以并进路径 A 的 §9 选项（预填草稿而非自动发送）。

| 路径 | 推送时机 | 面板关闭 / 刷新后仍交接 | 失败兜底 | 与 D11 / mainline §6 一致 | 结论 |
|---|---|---|---|---|---|
| A host 收尾 + client 跳转 | 任务收尾 | 是 | 是 | 是 | **推荐** |
| B client 收尾 | 轮到终态且面板在 | 否 | 否 | 部分 | 不推荐 |
| C 只跳转 + 草稿 | 用户点击 | 否 | 否 | 否 | 不推荐 |

> 选路说明：推荐 A 的唯一理由是「交接是程序收尾的一部分」——这正是 D11 与 mainline §6 的定义；
> B / C 都把交接变成了 UI 的附带动作，面板不在就没有交接，失败兜底尤其站不住。
> **回退点**：删掉 host 的交接适配器调用与两个新文件、client 的跳转与展示，回到「执行完停在完成态」；
> 会话是宿主持久数据，删代码不会删已创建的会话（与 D13「本机缓存不涉入库」一致）。

## 5. 改动清单（按路径 A；选 B / C 时以 §4 的改动面为准）

| 文件 | 改动 |
|---|---|
| src/index.js | 用懒 getter 取可选 sessionController（避免与 webServer 抢就绪时机、缺服务不影响路由注册），作为 handover 依赖传给 createOperations |
| src/host/controller/session-handover.js | **新增**：适配器 deliver({ kind, plan, outcome?, error?, logTail, signal }) → create + prompt（mode:'queue'、requestId = randomUUID()、超时 15s）→ { delivered, sessionId, target, outcome, code?, message? }；异常 / 超时全部收敛，**不向 job 体抛** |
| src/host/model/handover.js | **新增**：纯函数。成功交接（项目 id / 显示名 / 绝对路径 / 模板 / skills / 写入·跳过统计 / 降级与警告 / 下一步建议 + 「先汇报再动手」约束）；失败交接（阶段、错误码 / 消息、stderr、日志尾 ≤ 40 行）；只读结构，不碰 ctx / 文件系统 |
| src/host/controller/operations.js | run 的 apply 分支：applyPlan 成功 → 交接；失败 → 失败交接后**原样 rethrow**；把交接结果交给 job 表；plan / cancelled 不交接 |
| src/host/model/job-table.js | 成功 / 失败都允许携带 handover（失败从 error 上取，避免误判任务状态）；state() 信封增加 handover（增量字段，旧客户端忽略） |
| src/host/model/apply.js | git 步骤失败时把**原始 stderr** 收进 outcome.diagnostics[]（供失败交接；现在只记首行进 warnings） |
| src/client/model/handover.js | **新增**：normalizeHandover(record)（防御式，缺字段 / 旧 host 一律 null）+ handoverLabelOf(...) 文案（纯函数） |
| src/client/model/job.js | normalizeJob 归一 handover 字段 |
| src/client/viewmodel/use-create-wizard.js / use-adopt-wizard.js | onDone（apply）：若 handover.delivered → 暴露给面板并**只触发一次**自动跳转；onFailure：保留失败快照供面板显示按钮；reset / backToForm 清掉交接态 |
| src/client/view/create-panel.js / adopt-panel.js | 完成态追加「已交接：会话 <id>」一行；失败态追加「打开交接会话」按钮；缺 openSession 时显示「会话已创建，请在左栏打开」兜底文案 |
| src/client/app.js | ctx.inject(['uiWorkspace']) + optionalService 取 openSession，透传给两个向导；取不到则降级（不注册空动作） |
| package.json | dsh.client.inject 增 @deepseek-ai/dsh-client-ui-workspace；版本 **0.12.0**（实施时） |
| scripts/build-client.mjs | SOURCES 登记新增的 src/client/model/handover.js |
| scripts/probe-host.mjs | 假 sessionController：成功交接 / 失败交接 / 缺服务降级 / plan 不交接 / 取消不交接 / 交接抛错不改判（约 +6 项断言） |
| scripts/probe-client.mjs | normalizeHandover；成功终态自动 openSession 恰好一次；失败不自动跳、按钮可打开；缺 uiWorkspace 降级；无 handover 的旧信封不崩（约 +6 项断言） |
| lib/client.js | 由 node scripts/build-client.mjs 重新拼装（产物随源码提交） |
| README.md / docs/** / AGENTS.md | 用法、版本历史（v0.12.0）、路线状态、结构图、验收说明同变更更新 |

> 路由、vibe-studio.json、本机缓存、任务状态机（除新增只读字段）都不变。

## 6. 行为变化

- **成功（create / adopt 的 apply done）**：任务状态里出现
  handover: { delivered: true, sessionId, target, outcome: 'done' }；面板完成态显示「已交接」，
  并**自动打开**该会话（可在 §9 改成只给按钮）。新会话的 cwd = 目标项目目录，首条消息形如：

        你已接手项目「<显示名>」（id: <project-id>，路径: <绝对路径>）。
        初始化已完成：模板 <template>，skills <列表>，写入 <n> 个文件 / 跳过 <m> 个，
        git：<已初始化 | 跳过>，提交前 hook：<已写入 | 跳过>；警告：<逐条>。
        请先确认项目现状（读 vibe-studio.json / AGENTS.md / README），
        用一两句话汇报你看到的项目状态与建议的下一步；在我确认前不要做大规模改动。

- **失败（apply failed）**：任务仍 failed；状态里 handover: { delivered: true, sessionId, outcome: 'failed' }；
  面板失败态显示「已交接给会话 <id>」+「打开交接会话」按钮（不自动跳）；会话首条消息含
  **失败阶段**（apply）、错误码 / 消息、原始 stderr（有则带）、日志尾（≤ 40 行），并要求会话先定位原因、给出修复建议、未确认前不改盘。
- **取消**：不交接，面板表现与现在一致。
- **plan**：不交接（只读）。
- **缺服务 / 交接失败**：任务终态不变，handover.delivered = false + 稳定 code
  （如 SESSION_UNAVAILABLE / SESSION_CREATE_FAILED / SESSION_PROMPT_FAILED / SESSION_TIMEOUT），
  日志里一行 warn；面板显示「未交接：<原因>」，其余功能不受影响。
- **重复执行 apply**：每次执行各自交接一个新会话（一期就这么简单；去重 / 复用留作候选）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 宿主版本差异（sessionController / uiWorkspace 不存在或签名不同） | 交接或跳转不可用 | 一律按可选服务降级：任务照常收尾，面板显示原因；不影响任何现有能力 |
| prompt 立即触发一次模型调用，用户还没看到消息就开始跑 | token 消耗 / 跑偏 | 交接消息内置「先汇报再动手」约束；如需更保守，§9 可改为预填草稿不自动发送 |
| create({ cwd }) 会 mkdir(cwd)（目录不存在时也会建） | 失败发生在落盘前时可能留下空目录 | 失败交接只在 applyPlan 已开始（目录必已存在）后触发；落盘前失败仍是同步 400，不进任务；若仍出现空目录，属失败现场的一部分，日志会指出目标路径 |
| 只带 cwd 的会话不在既有 Workspace 分组里 | 左栏可能显示在「未分组」 | 一期接受；后续可评估「把项目目录注册为 Workspace」（§9） |
| 自动跳转抢走用户正在看的日志 | 观感 / 误操作 | 失败不自动跳；成功自动跳可一键改回（§9 选项），或后续加「留在这里」 |
| 交接文本未来与引擎能力漂移 | 消息里出现不存在的步骤 | 交接字段只从**计划 / 结果**读取（不重新推导），且只在 model/handover.js 一处生成 |
| 会话创建 / prompt 变慢拖长任务收尾 | 轮询终态延后 | 15s 超时 + 降级；job 状态不受影响 |

**回滚**：删除 session-handover.js / handover.js 与调用点、client 的归一 / 跳转 / 展示、package.json 的 inject，
恢复 job-table 的旧 state() 形状即可；已创建的会话属于宿主数据，不需要、也不应该被插件删除。

## 8. 验证

**自动化（实施后必须全绿）**

    pnpm check                               # 语法 + 拼装 + host / client 探针 + 文档闸门（断言数会随 §5 增加）
    node scripts/build-client.mjs --check    # 产物与源码一致

- **host 探针**（假 sessionController，不联网）：
  1. apply 成功 → create 收到 { cwd: <目标目录> }；prompt 收到 mode:'queue'、requestId 为 UUID、
     content[0].type==='text' 且文本含项目 id / 绝对路径 / 模板 / skills / 写入·跳过统计；
  2. apply 成功 → state.handover = { delivered:true, sessionId, outcome:'done', target }；
  3. apply 失败（写入抛错）→ 任务仍 failed，handover.outcome==='failed'，文本含阶段 / 错误码 / 消息 / 日志尾，
     git 失败场景含原始 stderr；
  4. 缺 sessionController → 任务 done 不变，handover.delivered===false 且 code==='SESSION_UNAVAILABLE'，有 warn；
  5. action:'plan' → 不调用 create / prompt；
  6. 取消任务 → 不交接；
  7. create 抛错 → 任务终态与原结果不变，handover.delivered===false（SESSION_CREATE_FAILED）。
- **client 探针**（假 uiWorkspace）：normalizeHandover 各字段 / 旧信封容错；done 终态自动 openSession(id) 恰好一次；
  failed 终态不自动跳、点按钮才 openSession；缺 uiWorkspace 显示兜底文案且不抛；reset 后不残留交接态。

**实机（需要用户重启该 profile 的 GUI，本机不自行重启，红线 R-J）**

1. 重启后创建工作台项目 → 确认执行 → 成功后：面板显示「已交接」，**自动切到新会话**；
2. 新会话首条消息含项目 id / 绝对路径 / 模板 / skills / 写入与跳过统计 / 警告，且有「先汇报再动手」约束；
   新会话的工作目录 = 目标项目目录；
3. 制造一次失败（如把目标目录设成只读再执行）→ 面板失败态有「打开交接会话」，点开后消息含失败阶段 +
   错误 + stderr / 日志尾；
4. 临时让宿主不提供会话服务（或换旧 profile）→ 执行仍完成，面板显示「未交接：会话服务不可用」，其余功能正常；
5. 取消一次执行 → 不出现新会话；
6. 左栏确认交接会话的分组 / 位置符合预期（若在「未分组」，记录到 §10 遗留项）。

**验收标准（可判定）**

- state?job= 的响应里，成功 / 失败都有 handover，成功时 delivered===true 且 sessionId 可打开；
- 交接消息包含 §6 列出的字段（逐条核对），失败消息含阶段与 stderr（有原始 stderr 的场景）；
- 缺服务、交接抛错、超时三种降级下，任务终态与 changed / skipped / warnings 与不交接时**完全一致**；
- plan、取消两类任务**不产生任何会话**；
- pnpm check 全绿（含新增断言）。

## 9. 需要你拍板

- [x] **选哪条路径**（默认 **A**：host 收尾创建 + 客户端跳转；B / C 的理由见 §4）；
- [x] 成功后**自动跳转**（默认）还是只给「打开交接会话」按钮（不抢当前视图）；
- [x] 交接消息**自动发送**（默认，符合 D11「投递」）还是预填到输入框由用户点发送（省一次模型调用）；
- [x] 失败时是否也创建交接会话（默认**是**，失败兜底是 D11 的一部分）；
- [x] 是否给交接会话写标题「<显示名> · 初始化」（默认**不写**，留到 R-14 / 后续）；
- [x] 是否把目标目录**注册为 DSH Workspace**（让会话出现在工作区分组里；默认**不注册**，一期用 cwd，后续另开需求）。

## 10. 实施记录

- 实施日期：2026-11-05（v0.12.0），用户「按你默认的执行吧」→ 路径 A + §9 默认值（自动跳转 / 自动发送 /
  失败也交接 / 不写会话标题 / 不注册 Workspace）。
- 实际改动：见 §5，全部落地。
  - host：`src/host/model/handover.js`（新增，成功 / 失败交接文案）、
    `src/host/controller/session-handover.js`（新增，create + prompt + 15s 超时 + 降级）、
    `operations.js`（apply 成功 / 失败各投递一次；取消不交接；交接挂在 error 上）、
    `job-table.js`（state 增只读 handover，失败从 error 搬入）、
    `apply.js`（git 诊断进 outcome.diagnostics）、`index.js`（懒取 sessionController）。
  - client：`src/client/model/handover.js`（新增，归一 / 文案 / 打开判定）、`model/job.js`（归一 handover）、
    两个向导（终态自动跳转一次 + openHandover）、`components.js`（HandoverNotice）、
    两个子页（完成 / 失败态提示与按钮）、`app.js`（uiWorkspace 可选绑定 + openSessionNow）。
  - 装配面：`package.json`（版本 0.12.0、dsh.client.inject 增 @deepseek-ai/dsh-client-ui-workspace）、
    `scripts/build-client.mjs`（SOURCES 登记 model/handover.js）、`lib/client.js` 重新拼装。
  - 探针：`scripts/probe-host.mjs` 54 项（+6：plan 不交接 / 成功交接 / 缺服务 / 创建抛错 / 失败兜底 / 取消）、
    `scripts/probe-client.mjs` 82 项（+4：交接 Model / 自动跳转一次 / 失败按钮 / 缺 uiWorkspace 兜底）。
- 验证结果：`pnpm check» 全绿；`lib/client.js» 与源码一致（--check 通过）。
- 与提案的偏差：无。applyPlan 的失败诊断按 §5 落地为 outcome.diagnostics（git 原始 stderr / 退出码）；
  因 applyPlan 中 git 步骤在最后且失败即降级，失败交接通常靠「阶段 + 错误 + 日志尾」，有 diag 时一并带上。
- 遗留：**实机验收待用户重启该 profile 的 GUI 后按 §8 走一遍**（重点看：成功自动跳转、失败按钮、
  缺服务降级、会话在左栏的分组位置）。
