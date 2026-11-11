# 主线与硬约束 — dsh-vibe-studio

> 这份文档是本插件的**主线与硬约束**：新需求、方案选型、代码评审都先对照这里。
> 状态与待办在 [roadmap.md](roadmap.md)，项目结构在 [structure.md](structure.md)，
> 提案在 [changes/](changes/README.md)。三者与本文冲突时，以本文的硬约束为准；
> 要改硬约束，必须先改本文并写明理由与日期。
>
> 版本基线：v0.40.0（逐版本变化见 [README 版本历史](../README.md#版本历史)；当前需求状态见 [roadmap.md](roadmap.md)）。
> 走过的路（每次的用户原话、选路与偏差）记在各提案正文里，本文只保留**仍然生效的硬约束与决策**（§2 / §4）。

## 1. 当前状态与目标

**当前状态**：v1 三项闭环（主页看板 / 创建 / 纳管）与项目工作台、任务看板、界面示意图三个模式级入口均已落地；
工程形态是 host / client 双半身、按能力纵切（`kernel` + `capabilities/{projects,tasks,sketches}`，
见 [structure.md](structure.md)）。**逐版本变化见 [README 版本历史](../README.md#版本历史)，
需求状态见 [roadmap.md](roadmap.md)（已完成的老需求在 [roadmap-archive.md](roadmap-archive.md)）**——
本文不复述这两者。

产品愿景（[product-vision.md](product-vision.md)）：工作台 = 主页项目看板 + 创建子页 +
纳管子页 + 项目工作台；任务看板是独立左栏入口。

目标：把「项目落地」这类工程动作从命令行搬进 GUI——在主页看见被管理的项目，
点按钮新建或纳管（把已有项目接进来），执行前能看计划与文件树，执行后逐行看日志，
并交接给一个独立 DSH 会话继续开发。目标版本 **v1.0.0 = 主页 + 创建闭环 + 纳管闭环完成**。

三档目标（同一件事的三层，不是三个阶段）：

- **L1 能看见**：入口 + 主页项目卡片看板可见，项目清单可读；缺 host 服务时静默降级，
  不白屏、不 crash boot。
- **L2 能跑通闭环**：创建子页（填表 → 计划预览 → 执行日志）与纳管子页（差异预览 → 补齐）
  全流程在面板内完成，输出逐行可见、可取消、失败原因可读。**v1.0.0 以这一档为准**
  （创建闭环与纳管闭环的代码均已落地，待实机验收后确认版本号）。
- **L3 能替代命令行**：agent 工具 `project_init` 与面板共用同一 operation 层，同一输入给同一结论；
  会话交接、locale 双语、错误分级、重跑与卸载回退齐备（v1.x 增量）。

## 2. 硬约束（INV，必须满足）

**INV-1 脚手架规则只有一个实现源 = 本插件。**
模板内容、字段校验、id 推导、ASCII 描述、版本一致性判定、skills 清单，全部由插件内的
引擎与资产（`src/assets/` + `src/host/model/`）实现；面板、`project_init` 工具、交接会话
都调同一个 operation 层，**不各写一套**。仓库级技能 `.agents/skills/dsh-plugin-project-init`
只保留「入口说明 / 流程讲解」，不复述模板与校验规则；两边冲突以插件实现为准。

- 正确：面板展示引擎 `dry-run` 的结论；技能文档只链到插件。
- 反例：在仓库技能里再写一份模板文件清单，或在 ViewModel 里重写一遍 id 校验。
- 变更记录：2026-11-04 由「外部脚手架脚本」重述为「本插件」（用户选定资产随插件，D12）；
  仓库技能降为入口说明属上级仓变更，登记在 [roadmap.md](roadmap.md) 候选。

**INV-2 双半身单向契约。**
client 只经 `dsh.client.inject` 注入的 runtime / locale / ui-slots 服务 + host 的 HTTP 路由通信；
host 只经 `ctx` 服务与 `node:` 内置模块；两半身**不互相 import**、不把宿主包打进产物（避免双实例）。

- 正确：client 通过路由取项目清单 / 计划 / 起任务 / 轮询状态；`package.json` 的 `dsh.client.inject` 声明依赖。
- 反例：在 client 里直接 `import 'node:child_process'` 或读写文件，绕开 host 契约。

**INV-3 永不 crash boot。**
`apply(ctx)` 取不到服务 / slot 时**静默返回**；路由与工具异常走统一错误信封
（`{ ok: false, error: { code, message, detail? } }`），不抛未捕获 Promise、不让一次脚手架失败打断宿主启动。

**INV-4 零外部运行时依赖。**
host 只用 `node:` 内置模块；`lib/` 必须自包含；确需新增依赖先写提案说明理由与替代方案。
唯一例外（2026-11-04，D21 / 提案 0009）：配置 schema 用**宿主自带的** `@deepseek-ai/schemastery`，
在 `package.json` 的 `peerDependencies` 声明、由 profile 模块解析指向宿主副本，**不打包进产物、
不安装第三方依赖**；取不到时插件降级为「无 Config」。

**INV-5 副作用只在用户点击后发生。**
项目清单 / 详情 / `plan` / 检查只读；`apply`（创建或补齐）必须发生在用户明确确认计划之后，
且确认前必须展示将写入的路径清单与文件树；取消 = 立刻停止后续写盘（git 等外部命令经
`ctx.subprocess` 终止），已写入的文件逐行列进日志交给用户处理。
**覆盖同名文件同样是写盘**：默认零覆盖不变，只有用户在预览里逐项勾选、再点确认后才覆盖（R-31 / D35）。
**R-34 例外（2026-11-06，D39）**：用户在工作台设置页点「保存」时，插件可写项目内 `.vibe-studio/mcp.json`
（MCP 白名单，schema 1）；**R-37 例外（2026-11-10，D40）**：用户在示意图编辑器点「保存」时，插件可写
项目内 `.vibe-studio/sketch/<kebab>.json`（ui-sketch 文档）。两处都**只**在用户显式点击保存时写；
其余项目内文件（含 `status.json` / `modules.json`）仍只读（D30 / D34）。

**INV-5 例外（2026-11-05，R-26 / [提案 0020](changes/0020-task-auto-dispatch.md)）：任务看板的自动派单与自动复核回流。**
「就绪」列即派单队列：用户把任务拖进该列、或在「插件」页开启自动派单，即视为对**插件自有任务库**
的持续授权；调度器可自行创建 DSH 会话、投递任务简报，并在轮次结束后推进 / 回填任务状态。
该授权**不涉及用户项目目录**：派单不写盘、不跑脚手架、不创建目录；项目内的任何写盘仍需用户确认。
关闭开关或暂停派单后，新任务不再自动派发。

**INV-6 长任务不阻塞。**
写盘任务走异步 job + `jobId` 轮询（进程内异步；git 等外部命令经 `ctx.subprocess`），日志逐行产出；
轮询有界（内存里只保留最近 N 行 + 行号上限），同一时刻只允许一个写入任务；
任务结束必须能取到终态（`done` / `failed` / `cancelled`）。

**INV-7 面板与工具共用 operation 层。**
同一份参数形状、同一份校验、同一份结果信封；面板只负责呈现与动作触发，工具只负责把参数交给
operation 层。禁止维护两套校验或两套「成功 / 失败」文案。

**INV-8 文档与代码同变更。**
行为 / 交互 / 工具 schema / 路由 / 设置项 / 版本号 / 装配面变化 → 同一次变更里同步
[README.md](../README.md)（版本历史）+ `docs/` 对应文档 + [AGENTS.md](../AGENTS.md)，
`pnpm check` 全绿才提交。

**INV-9 先提案后代码，一个能力一份提案。**
会改变运行行为的改动（功能 / BUG / 优化）先去 [roadmap.md](roadmap.md) 登记 `R-<n>`，
再按 [changes/](changes/README.md) 写提案（≥ 2 条路径对比）→ 用户选路 → 实施；
「顺手一起做」视为违规。只改文档 / 注释 / 格式，或用户当轮已明确指定具体项，不在此列。

**INV-10 项目清单只有一个锚点。**
项目内 `vibe-studio.json`（随项目入库）是「被管理项目」的唯一判定依据；本机缓存
（最近打开 / 扫描结果 / 检查缓存）落 profile 数据目录、不入库、可重建。两处状态冲突时
以 manifest 为准，禁止把"哪些项目被管理"同一事实维护两份。

## 3. 推进顺序

不做阶段划分，只按依赖顺序推进；**前一档验收通过再做下一档**：

0. **内容资产**：DSH 插件模板 ✅（v0.4.0）；Obsidian 插件模板（`R-3`）✅ v0.8.0（模板元数据 + 通用变量）；
   skills catalog（`R-4`）✅ v0.9.0（技能资产 + catalog + 复制 / 链接 + 纳管 B 加强版）。
1. **数据面 + 引擎内核** ✅（v0.4.0，自动化 + 实机闭环验收通过）：项目锚点（`vibe-studio.json`）
   与发现、模板渲染 / skills 复制（本期 skills 为空）/ git / hook 的 plan 与 apply、
   `jobId` 逐行日志、取消、错误信封。
2. **主页 + 创建子页**：入口 / 卡片看板 / 空态（L1）✅ v0.5.0 → 填表 → 计划预览 → 执行日志 / 取消
   （创建闭环，L2）✅ v0.6.0；主页显示最近创建 / 纳管的项目（R-15）✅ v0.7.1；纳管闭环见第 3 条。
3. **纳管 + 会话交接**：差异预览与非破坏补齐 ✅ v0.7.0（候选目录来自 `projects.candidates`，
   预览复用 `GET /project` 的 adopt 计划，执行走 `apply kind=adopt`）；执行结束创建独立会话并投递
   结构化交接（R-11）✅ v0.12.0（[提案 0013](changes/0013-session-handover.md)：host 收尾建会话 +
   投递结构化交接，client 自动跳转；缺服务降级不改判任务）。
4. **agent 工具 + 打磨**：`project_init`（与面板共用 operation 层）、locale 双语、错误分级、
   禁用 / 卸载零残留（L3）；项目详情页元信息 ✅ v0.13.0（R-12，复用只读 `GET /project`，见 D24）；
   结构可视化、最近一次检查结果与状态记忆属于候选，不占号。
5. **后续能力（v1 之后）**：任务看板 ✅ v0.16.0（R-22，[提案 0017](changes/0017-task-board-p1.md)，见 D27）；
   任务自动派单与复核回流（R-26）✅ v0.17.0（[提案 0020](changes/0020-task-auto-dispatch.md) 路径 A；见 D28）；
   项目工作台（R-28）✅ v0.19.0（[提案 0022](changes/0022-project-workspace.md) 路径 A；见 D30）；
    按项目分配 MCP（R-34）✅ v0.26.0（[提案 0034](changes/0034-mcp-management.md) 路径 A；见 D39）；
   待办改为任务投影（R-35）✅ v0.27.0（[提案 0035](changes/0035-todo-task-projection.md) 路径 A；见 D30 修订）；
   工作台待办行内动作：改任务内容 + 转就绪（R-36）✅ v0.28.0（[提案 0036](changes/0036-workspace-task-actions.md) 路径 A；见 D30 增量）；
   诊断 → 解耦（R-53 首跑 → R-54）✅ v0.39.0（[提案 0050](changes/0050-decoupling.md) 路径 A1 + B1 + A3 先行断言：kernel 词表外置、组合根业务下沉，行为零变化，诊断复跑 0 分）；
   外部监测 → 提案（R-23）、素材库与图片加工（R-24）、局域网 / 手机网关（R-25）待提案。

完成定义（每个能力都适用）：功能可用 + 缺服务可降级 + 自动化与实机验收通过 +
文档（README / roadmap / mainline 决策 / structure）同步。

## 4. 已拍板决策（决策登记）

| 编号 | 决策 | 日期 / 来源 |
|---|---|---|
| D1 | **不复制脚手架规则**：校验、id 推导、ASCII 描述、版本一致性只有一份实现（现为插件内的引擎与资产；2026-11-04 随 D12 由「外部脚手架脚本」改为「本插件」） | 2026-11-04 插件 README「原则」；同日按 INV-1 重述 |
| D2 | host 契约 = **读 / 起任务 / 轮询 / 取消** 四类端点，以 `jobId` 轮询（前缀 = 插件名）：读面 `GET /projects` + `GET /project?path=`；动作面 `POST /run {action:'plan'\|'apply'}` + `GET /state?job=` + `POST /cancel` | 2026-11-04 README「规划中的 host 契约」；同日按提案 0002 修订（`catalog` → `projects`/`project`，`dry-run/create` → `plan/apply`；理由：主页要列项目、创建与纳管共用一套计划执行） |
| D3 | agent 工具为 `project_init`（`action: plan \| apply \| check`；项目清单走读面），与面板**共用同一个 operation 层**（INV-7） | 2026-11-04 README「agent 工具规划」；同日按提案 0002 修订动作集 |
| D4 | 界面文案走 client locale 服务，`label` 用 thunk，切语言不用重新注册 slot | 2026-11-04 README「界面文案」 |
| D5 | 交互形态：左栏入口 + **主页项目卡片看板** + 创建子页 / 纳管子页 + 项目详情子页；原「四步看板」降为创建子页内的信息分组 | 2026-11-04 用户口述产品愿景；同日由「四步看板」调整为三页结构（理由：工作台定位，见 [product-vision.md](product-vision.md)） |
| D6 | 零外部运行时依赖：host 只用 `node:` 内置；client 不打包宿主包，只经 `inject` 取服务 | 2026-11-04 AGENTS.md 第 4 条 |
| D7 | 一次只允许一个写入任务；取消 = 停止后续写盘（git 等外部命令经 `ctx.subprocess` 终止）；日志只在内存（有行数上限），不落盘 | 本文（2026-11-04） |
| D8 | 外部命令（`git` / `openspec` 等）经 **`ctx.subprocess.spawn`**；输出按文本行原样进日志，不引入 IPC 协议；退出码非 0 → 该步骤失败 + 原样 `stderr` | 本文（2026-11-04）；2026-11-04 按实测把 `ctx.shell` 更正为 `ctx.subprocess` |
| D9 | 文档单一来源：需求状态只在 [roadmap.md](roadmap.md)，提案状态只在 changes 索引 + frontmatter；冲突以本文硬约束为准 | 本文（2026-11-04） |
| D10 | 更名 `dsh-project-init` → `dsh-vibe-studio`：定位为 vibe coding 工作台，项目初始化是首个能力；插件名 = 目录名 = 包名 = 路由前缀；工具名 `project_init` 保持不动；面板座位 id 是否随主页语义改名为 `vibe-studio` 待提案定（建议改） | 2026-11-04 用户指定；2026-11-04 补注面板 id 待定 |
| D11 | 执行模型 **B：程序打底 + 会话收尾**——确定性步骤全由宿主程序完成并产出结构化结果；结束后创建绑定新项目目录的独立 DSH 会话并投递交接；失败打包「失败阶段 + 原始 stderr」交给会话兜底，不采用「会话主导写盘」 | 2026-11-04 用户选定 |
| D12 | 模板与 skills **资产随插件自包含**（`src/assets/`）；仓库级技能降为入口说明，不再复述模板内容 → INV-1 重述为「单一实现源 = 本插件」 | 2026-11-04 用户选定 |
| D13 | 项目锚点 = 项目内 `vibe-studio.json`，**随项目入库**；本机缓存（最近打开 / 扫描结果 / 检查缓存）落 profile 数据目录、不入库、可重建 | 2026-11-04 用户选定（manifest 入库） |
| D14 | 提交前检查**直接写 `.git/hooks/pre-commit`**（不入库）；manifest 声明 hook，纳管 / 打开项目时检测缺失并提示重装 | 2026-11-04 用户选定 |
| D15 | client 半身采用 **MVVM 分层源码 + 零依赖拼装**：源码在 `src/client/{model,viewmodel,view}` + `app.js`，由 `scripts/build-client.mjs` 拼成单个 classic script `lib/client.js`（`exports["./client"]` 指向产物）；**不接 Vite**（无 JSX / TS 需求时不引入依赖树），需要时再换构建链，产物路径不变 | 2026-11-04，R-9 创建子页触发结构拆分（提案 0004） |
| D16 | 纳管的**候选来源与预览通道**：候选目录 = `GET /projects` 响应新增的 `candidates`（扫描目录里没有 manifest 的既有目录，只作选择列表、不构成第二份清单，INV-10）；差异预览走既有 **`GET /project?path=`** 的 adopt 计划（只读），执行仍走 `POST /run {action:'apply', kind:'adopt'}`。**路由集合保持 5 条**（不新增候选 / 预览端点） | 2026-11-04，R-10 纳管子页（提案 0005）；理由：读面加字段是增量、面板无需新增契约面，避免为"列候选"再开一条路由 |
| D17 | 主页发现 = 扫描 `config.projectParent` + **最近创建 / 纳管项目缓存**：`apply` 成功后把目标目录写进 `~/.dsh/storages/dsh-vibe-studio/recent.json`（`DSH_HOME` 优先；本机缓存、不入库、可重建，D13 / 仓库插件数据惯例）；`GET /projects` 合并缓存并以 `recent: true` 标注。缓存只是**发现入口**：每条仍要读到合法 manifest 才进清单，读不到即清理，与扫描结果按路径去重（INV-10 不变） | 2026-11-04，R-15「让创建的项目显示在主页」（提案 0006）；理由：没配扫描目录时创建只写了目标目录、主页无处发现，形成"建完看不见"的缺口 |
| D18 | **模板元数据驱动多模板**：每个模板目录带 `template.json`（label / description / 变量默认值 / skills 落点），引擎读取但**不安装**进项目；模板差异不进引擎分支，通用变量（className / version / minAppVersion / author / description / isDesktopOnly / 年份 / 日期）由引擎派生。 | 2026-11-04，`R-3` 新增 Obsidian 模板（[提案 0007](changes/0007-multi-template-engine.md)，v0.8.0 已实施） |
| D19 | **skills 安装与纳管合并（B 加强版）**：技能资产随插件（`src/assets/skills/**` + `catalog.json`），按模板声明落点复制（排除 `data/cache`；Obsidian 另外建 `.dsh/skills` 相对链接），文件零覆盖；纳管**已有 manifest** 的项目默认不动 manifest，仅在用户显式勾选时合并 `skills`（计划标 `update`，摘要覆盖）。 | 2026-11-04，用户选定 B 加强版（[提案 0008](changes/0008-skills-catalog.md)，v0.9.0 已实施） |
| D20 | **纳管预览参数化**：`GET /project` 增加只读查询参数 `template` / `skills` / `mergeManifest` / `displayName`，让「预览的摘要」与「apply 的摘要」用同一份输入（避免 PLAN_STALE）；路由集合仍 5 条，不新增预览端点 | 2026-11-04，R-4 技能预览需要（提案 0008）；2026-11-06 按 R-30 补漏 `displayName`（提案 0030：apply 一直带它，漏传会让「没有 manifest 的目录 + 填了显示名称」必 PLAN_STALE）；理由：预览与执行必须是同一份计划 |
| D21 | **配置入口 = DSH 原生设置表单**：`config.projectParent` 的入口放在「插件」页（`plugins.bundle.config`，key = bundle 包名）；host 导出 `Config`（`projectParent: z.string().volatile()`）并声明「自带配置页面」（`settings.configure({auto:false})`），client 经 `ctx.configForms` 读写——保存写回当前 profile 的 Cordis patch，volatile 由 Loader 就地提交，**无需重启 GUI**。不新增插件私有配置文件 / 路由，不产生第二配置来源；`@deepseek-ai/schemastery` 是宿主提供库（peerDependencies，不打包，INV-4 例外）。 | 2026-11-04，R-16（[提案 0009](changes/0009-project-parent-entry.md)）；理由：用户指定入口位置，且只有原生表单既在插件页、又只写 profile 的 `config.projectParent` |
| D22 | **UI 样式 = DSH 设计令牌 + 插件私有样式表**：视图样式集中到 `src/client/view/theme.js`，幂等注入一张 `<style data-dsh-vibe-studio-style>`（`document` 缺失 / 注入失败静默跳过）；类名统一 `vibe-*`，颜色 / 圆角 / 字体消费宿主 `--dsw-alias-*` / `--dsw-radius-*` / `--dsh-font-family-code-default` 等变量并带深色 fallback，跟随宿主浅色 / 深色主题；**不引第三方 CSS / 图标包 / UI 组件包，也不 import 宿主私有组件**（零依赖、无版本耦合，INV-2 / INV-4）。 | 2026-11-04，R-17（[提案 0010](changes/0010-dsh-ui-style.md)）；理由：与宿主视觉一致且随主题切换，样式单点集中、可回滚，同时不引入宿主私有组件依赖 |
| D23 | **会话交接 = host 收尾创建 + client 跳转**：`apply` 任务收尾由 host 用 `ctx.sessionController.create({ cwd: 目标目录 })` 建会话并 `prompt` 结构化交接（成功：项目 / 模板 / skills / 统计 / git / manifest / 警告；失败：阶段 + 错误 + 原始 stderr + 日志尾），结果以只读 `handover` 字段进 `state`；client 成功后调 `ctx.uiWorkspace.openSession` 自动跳转（缺服务显示兜底）。交接失败只降级，**不改判任务终态**；`plan` / 取消不交接。 | 2026-11-05，R-11（[提案 0013](changes/0013-session-handover.md)）；理由：D11 的「程序收尾」必须由 host 完成，面板关闭时也要能交接，失败兜底才站得住 |
| D24 | **项目详情页 = 复用只读读面 + 页面内只读**：详情子页只消费既有 `GET /project?path=`（manifest + adopt 差异计划），**不新增路由、不改 host 数据面、不在详情页写盘**；入口是主页项目卡（面板内页面切换，左栏仍一个入口）；写盘仍只发生在纳管子页的「确认补齐」。结构 / 流程可视化与「最近一次检查结果」后置（后者需要 check 能力）。 | 2026-11-05，R-12（[提案 0014](changes/0014-project-detail-page.md)）；理由：复用同一份计划口径避免两套差异实现（INV-1），并保持「路由集合 5 条」的既有取舍（D16 / D20） |
| D25 | **入口合并 + 面板左下角设置占位**：主页页头 / 空态只保留一个「新建项目」按钮，纳管能力改由创建子页 / 纳管子页页头的 `PageSwitch` 分段控件互达（两套向导本体不变，切换即重置对应向导）；「设置」按钮由组合根外壳 `StudioFrame`（`.vibe-shell` 撑满 main 列、`position: relative`）绝对定位在**工作台面板内容区左下角**，是滚动层之外的兄弟节点，四个子页常驻、不随内容滚动；**本版纯占位**：点击不打开内容、不读写配置、不新增路由，也不占任何宿主座位。 | 2026-11-05，R-20（[提案 0015](changes/0015-merged-entry-and-settings-placeholder.md)）；理由：两个入口共用同一引擎，平级按钮让用户先判断「新建还是纳管」；设置位置由用户截图圈定（面板内容区左下角，不是应用左栏底部） |
| D26 | **多能力纵切（kernel + capabilities，R-21 路径 B）**：host 侧 `kernel/`（能力 / operation 注册表、路由挂载、任务命名空间、存储路径、配置聚合、资产根、信封、错误）+ `capabilities/projects`；client 侧 `kernel/`（身份常量 / 信封 / 页面注册表）+ `capabilities/projects`（model / viewmodel / view / pages）。canonical 路由 `/dsh-vibe-studio/projects/...`（6 个 operation），**旧 5 条插件级 URL 作 alias 长期保留**；`jobId = <capability>:<action>-<uuid>`；按默认不做存储分域迁移 / 配置嵌套 / events·session 空模块（提案 §4.2.5）。 | 2026-11-05，R-21（[提案 0016](changes/0016-capability-kernel-p0.md)）；理由：R-22 起每加一个能力不再动路由表 / job 表 / 组合根 if/else，旧 URL 保兼容 |
| D27 | **任务数据归属工作台本机库，状态组与列解耦（R-22）**：任务 CRUD 落 `<DSH_HOME>/storages/dsh-vibe-studio/tasks/tasks.v1.json`（schema 1，**不可重建**，与本机缓存不同），不写项目 manifest；状态组 `backlog / ready / in_progress / review / done / cancelled` 是语义，默认 5 列只是视图（不建 `BoardView`、不存 `columnId`）；删除为软删可恢复；任务 CRUD 是同步短写，**不进 job 表**（D7 只约束脚手架写盘 job）；外部来源只预留 `source + externalId` 唯一键（R-23 启用）。 | 2026-11-05，R-22（[提案 0017](changes/0017-task-board-p1.md)）；理由：先定 Task 契约，R-23 / R-24 只加字段、不改形状 |
| D28 | **任务自动派单 = host 调度器（R-26）**：「就绪」列即队列，`maxRunningSessions`（默认 3）为并发上限、只数本插件派单的会话；同项目同时最多 1 个；派单 = `kernel/session.js` 建会话（cwd = 任务 `projectPath`，目录必须已存在、不 mkdir）+ 投递任务简报，成功才把任务转「进行中」并追加 `sessionIds`；完成 = 该会话首个 `turn/end`（`api-session/status` 兜底、30s `list()` 对账），自动转「待复核」并记 `reason.kind`，「已完成」仍由人工确认；失败一律不改任务、按 30s→5min 退避；自动派单默认开启但只作用于「就绪」，可全局暂停。 | 2026-11-05，R-26（[提案 0020](changes/0020-task-auto-dispatch.md)），用户「按你默认的来」拍板；理由：用户要的是「有上限地连续把活交给 DSH」，host 侧才能面板关闭也生效，且复用 R-11 会话能力 |
| D29 | **任务独立左栏入口（R-27）**：工作台 / 任务各注册一对 `sidebar.panellist` + `main` 座位（id / key 同名）；工作台只保留项目页面并移除壳内能力导航，任务看板成为独立面板；能力注册表加 `panel` 字段，单能力面板不渲染导航；`TasksPanel` 在装配层取 `useDashboard` 的项目清单，能力间仍零 import；host / 路由 / 存储零改动。 | 2026-11-05，R-27（[提案 0021](changes/0021-task-panel-sidebar.md)）；理由：用户要求任务页进左栏、工作台只留项目内容；`sidebar.panellist` 是 list 座、`main` 新 key 为纯增量，不替换任何 shipped 座位 |
| D30 | **项目工作台 = 项目内状态库（AI 维护、插件只读）+ host 聚合读面**：`.vibe-studio/status.json`（schema 1：stage / health / summary / focus / next / risks / decisions）由内容资产技能 `project-status` 整份重写，插件**永不写**；读面在既有 `GET /projects/item` 上增量返回 `status` / `statusError` / `todos` / `todosError`（**不新增路由**）；待办口径只在 host `model/todos.js` 一处（**v0.27.0 起 = 纯任务投影**：只收任务库 backlog / 待复核 / 就绪，固定排序；backlog 只展示前 20 条、`hidden` 交代剩余；未决决策与补齐差异不进待办，各在状态块 / 设置页原位展示），任务读面由**组合根**注入 `readTasks`（projects 不 import tasks 目录）；状态库不参与「是否被管理」判定、不复制 manifest 字段（INV-10）。 | 2026-11-05，R-28（[提案 0022](changes/0022-project-workspace.md)）；理由：状态是项目自己的事实（随项目走、可进 git、团队可见），插件只读避免第二份写入口；读面加字段沿用 D16 / D20 / D24 取舍；单一聚合让面板与将来的工具共用一份口径（INV-1）；**v0.25.0 按 R-33 补 backlog 来源**（[提案 0033](changes/0033-todo-quick-add.md) 路径 A）：工作台「＋ 新建待办」复用 tasks create 建一张绑定当前项目的 backlog 任务（写本机任务库 D27，不写项目目录；backlog 不进派单队列，D28 不变）；**v0.27.0 按 R-35 收敛为任务投影**（[提案 0035](changes/0035-todo-task-projection.md) 路径 A）：用户「工作台的待办是任务工具的延伸，而不是并列」，决策 / 差异退场回原位、待办块加副标题交代事实源、`counts` 收窄为 todo / review / ready；**v0.28.0 按 R-36 给待办条目增量 `revision`**（[提案 0036](changes/0036-workspace-task-actions.md) 路径 A）：工作台行内编辑 / 转就绪带 revision 做乐观并发，正文不投影（编辑时按 taskId 取单条任务），写操作仍走 tasks 既有 update / move（D16 读面增量、不新增路由） |
| D31 | **开发循环 = 4 个技能 + 功能台账 + 事实归属**：`vibe-studio-plan`（提案）/ `vibe-studio-modules`（复用 → 升级 → 新建，台账 `schema: 1`，`files[]` 由脚本派生、禁手写）/ `vibe-studio-ship`（断言 → 闸门 → 提交 → 交付）/ `vibe-studio-docs`（每个事实只在一处、同变更删旧说法）；**技能只写步骤不复述规则**（复述 = 第二份实现源，同 R-K）；台账本体与闸门升级（头部行数上限 / 能力精确配对 / `build-modules --check`）留第二步提案；项目内台账 + 工作台渲染登记 `R-29` | 2026-11-05，用户「按你建议来」（[dev-loop-skills.md](dev-loop-skills.md)）；理由：现有闸门只证明"碰了文档"、不证明"写对了"，且文档只增不删已累积 268 KB、同一版本事实重复 4 处；**已实施 v0.20.0**（[提案 0025](changes/0025-module-ledger-and-doc-gates.md)：段一 = 台账 + 派生校验，段二级 1 = 头部流水棘轮；段二级 2 暂缓） |
| D32 | **文档闸门的八件事 + 版本历史唯一归属**：配对（任一 docs）、索引覆盖、链接、版本一致、头部流水棘轮（AGENTS / mainline / structure / roadmap 各 ≤ 5 行）、提案状态一致（frontmatter ↔ 索引行）、**能力精确配对**（改 `src/{host,client}/capabilities/<能力>/**` → 台账该能力条目必须同变更变化）、**易变计数禁令**（断言条数 / 台账条数只属于脚本输出）。**带版本号 / 日期的记录是当时的快照，不参与退役** | 2026-11-05，按开发循环三技能审计后定（[提案 0026](changes/0026-doc-gate-level-2.md) / v0.21.0）；理由：级 1 的「碰任一 docs 即通过」与「只锁流水不迁移」被实测证明挡漏不挡错 |
| D33 | **豁免要留痕、检索要有基线、详解要有棘轮**：`--allow` 必须带理由（`--allow=<为什么>`)；凡「只改源码没同步文档」的提交，message 必须含 `allow=<理由>`（回溯审计）；台账检索质量以`docs/modules/retrieval.json` 用例的 hit@1 / hit@3 为基线，**只许上升**；`detail`（详解 md）条数同样只许上升 | 2026-11-05，[提案 0027](changes/0027-doc-gate-level-3.md) / v0.22.0；理由：级 2 之后仍有三处只能靠自觉——豁免没人查、`whenToUse` 好坏没人测、详解删了没人发现 |
| D34 | **项目功能台账 = 内容资产 + 只读覆盖率**：项目内 `.vibe-studio/modules.json`（`schema: 1`）由技能 `project-modules` 维护、插件只读（D30 同模式）；读面在 `GET /projects/item` 增量返回 `modules` / `modulesError`（D16 口径，不新增路由）；插件的**覆盖率扫描**只读、有上限、不跟随符号链接，且**不参与任何判定** | 2026-11-05，[提案 0028](changes/0028-project-module-graph.md) / v0.23.0（R-29）；理由：项目侧没有派生脚本可用（把脚本塞进项目违反 D12 / INV-1），覆盖率只能在插件侧只读算 |
| D35 | **内容冲突与覆盖授权**：计划对「同名且已存在」的文件做只读内容比对，把事实拆成「内容一致（skip）/ 内容不一致（conflict）/ 非普通文件（不可覆盖）」；**默认仍零覆盖**，只有用户在预览里逐项勾选、apply 带 `overwrite: string[]` 白名单时才覆盖；服务端校验白名单必须命中当前冲突集（`INVALID_INPUT`），写前再核对一次现有内容哈希；摘要纳入冲突文件的现有内容哈希（预览后文件被改仍 `PLAN_STALE`）。符号链接 / 目录永不覆盖；manifest 仍走 `mergeManifest`（D19），不参与冲突比对；不新增路由、预览参数口径不变（D16 / D20） | 2026-11-06，用户「A，其余按默认」（[提案 0031](changes/0031-conflict-overwrite.md) / R-31 / v0.24.0）；理由：既满足「冲突提示 + 询问是否覆盖」，又不放松零覆盖默认与摘要护栏 |
| D36 | **技能安装判定 = 项目落点里的副本，不是 manifest 声明**：工作台判断「项目里有没有 project-status 技能」时，由 host 按模板 `skills.dir` 只读扫描项目落点（有 `SKILL.md` 的子目录即安装），`GET /projects/item` 增量返回 `skillsState: { dir, installed, error }`；`manifest.skills` 只作声明、不参与安装判定；扫描缺失 / 失败 / 未纳管按「未知」不提示（宁可少提示，也不误报）。 | 2026-11-05，用户截图指出「副本已装但工作台报缺失」（[提案 0029](changes/0029-project-skill-install-state.md)）；理由：副本可由纳管子页复制、也可能被手工补齐，声明与文件是两件事，用声明反推安装会对老项目误报 |
| D37 | **设置入口只在看板页 + 功能图详情卡固定底部**：v0.23.6 按用户指定调整两处布局——工作台「设置」入口只保留在看板页（`StudioFrame` 传 `settings: page === PAGE_HOME`，创建 / 纳管 / 项目工作台 / 功能图 / 设置页都不显示，把左下角让给内容）；功能图页根改为 `.vibe-mod-shell` = 滚动层 `.vibe-root` + 底部固定详情卡 `.vibe-mod-dock`（滚动层之外的兄弟节点，上下滚动时不动），卡片右上角可收起 / 展开，v0.23.5 的「内容必须在滚动层」约束不变 | 2026-11-05，用户指定；理由：子页左下角设置入口与内容抢位置；功能图卡片多、详情要边滚边看（**编号更正**：原误记为与 D35 相同的编号，2026-11-06 重编为 D37） |
| D39 | **项目 MCP 分配 = 全局行 + 项目白名单 + 会话级可见性收窄**：MCP 行仍只在 profile（`@deepseek-ai/dsh-mcp-client`，一条一台，全局连接不变）；项目内 `.vibe-studio/mcp.json`（schema 1）只存 serverName 白名单，是插件**唯一可写**的项目内文件（用户点击保存才写，INV-5 新例外）；`agent/created` 时按 cwd（锚点 `vibe-studio.json`）用 `ctx.tools.restrict({ deny })` 收窄 `mcp__*` 工具、`ctx.tools.guard()` 限制 `mcp-resources` 的 `server` 参数；缺文件 = 不限制、`enabled: []` = 全屏蔽；读面 `GET /projects/item` 增量 `mcp`（不新增读路由）+ 写路由 `POST /projects/operations/mcp`；不做项目独立连接（那要 import 宿主 mcp-client，破 INV-4，另立提案）。 | 2026-11-06，R-34（[提案 0034](changes/0034-mcp-management.md)），用户「按推荐来」；理由：DSH 没有 per-workspace 配置层，「按项目」只能插件实现；可见性收窄零依赖、不动 profile 与连接，是真隔离里成本最低的一档 |
| D40 | **界面示意图 = 项目内 ui-sketch 文档（用户编辑、插件按点击保存写）**：数据落 `<项目>/.vibe-studio/sketch/<kebab>.json`（`ui-sketch/v3`；v0.32.0 / R-40 起元素 = 原语 + 变体 + 可选语义标签，**v0.34.1 / R-47 起布局收敛为单值 `sizing`（auto / xs~lg / grow / stretch / fill）+ `gap/justify/align`，旧 v1 / v2 都不再兼容**；v0.33.0 / R-41 起第 12 个原语 `screen` 可只读内嵌另一屏，`switch` 动作由别的组件切换它，最多两层），与 status / modules 同层但**可写**（INV-5 R-37 例外，只在用户点击保存时写，原子写 + 拒绝符号链接 + 上限）；能力 = **模式级**（**2026-11-11 / R-51 / [提案 0046](changes/0046-sketch-panel-seat.md) 起**：左栏独立入口「UI/UX」，`panel: 'vibe-studio-ux'`，第三对 `sidebar.panellist` / `main` 座位，D38 允许；此前是工作台二级页 / 功能级，因用户要求「入口改成独立的 dsh 左栏入口」而升模式级——有自己的数据与工作流，符合 D38 模式级判据）；面板自记「当前项目 + 上次草图」（GUI 会话内存，不落浏览器存储），顶栏「项目 · 草图」两级选中器（打开下拉即重读清单）+ 未保存切换二次确认 + 跨面板草稿恢复；契约（受控词表 / 校验 / 压缩树 / 布局投影）在 `sketches` 能力里一份（INV-1），编辑器、只读视图、导出、探针共用；读走新能力 canonical 路由（2 读 + 1 写，D38「必要时 canonical 路由」），`GET /projects/item` 只增量摘要（不塞全文）；保存带 `baseDigest`，过期 409 `SKETCH_STALE`（对齐 PLAN_STALE / TASK_REVISION_CONFLICT）；像素 / 坐标不进数据，只进渲染层。 | 2026-11-10，R-37（[提案 0037](changes/0037-ui-sketch-editor.md)），用户「A」+「其余按默认」；理由：草图是项目自己的意图资产（随项目走、可进 git），AI 直接读写同一份文件是最短的桥；「意图受限画布」保证导出的 JSON 不退化成像素快照，AI 复现只依赖意图 |
| D38 | **工具扩展顺序 = 先散后统，且只对模式级开左栏座位**：新工具一律先落成一个 capability（host 读面增量 / 必要时 canonical 路由 + client 页面 + `panel` 归属），**UI 归属后置**——模式级工具（有自己的数据与工作流：工作台 / 任务 / 素材库）可先各占一个 `sidebar.panellist` 入口并列；功能级工具（待办 / 功能图 / forge 状态 / 检查结果这类服务于某个模式内的）从一开始就进所属面板的二级页或设置页，不占座位。统合时只改能力描述符的 `panel` 字段（`capabilitiesForPanel()` 按 `panel` 过滤、`CapabilityNav` 在面板拥有 >1 能力时自动渲染导航），组件零重写；**统合判据** = 两个工具共享同一份数据，或一个工作流里需要来回跳 >2 次。**契约不后置**：读面增量不新增路由（D16 / D20 / D24 / D30）、数据只落自己的 domain（D27 / D30）、同一事实只有一个聚合口径（INV-1）。 | 2026-11-06，用户「先加需要在 vibe coding 时使用的工具，并列的放上去，等工具完善了再想办法统合做统一管理面板」（计划模式讨论，本轮只落文档不占 `R` 号）；理由：入口 / 布局已按使用体验返工 7 次（v0.14.0 → v0.24.1，含 v0.16.0 壳内能力导航 → v0.18.0 拆成独立左栏的回头路），工具未定型前先造统一面板会再造一个要被改掉的抽象；而 kernel + `panel` 字段让「后统合」只是改归属，成本最低。落位步骤固化于 [`.agents/skills/vibe-studio-plan`](../.agents/skills/vibe-studio-plan/SKILL.md) §7（不新开技能，守 `dev-loop-skills.md` §3 P3「工作技能 ≤ 4」） |
| D41 | **项目诊断 = 内容资产技能 + 只读扫描器（只补闸门盲区）+ 计分总评**：诊断技能 `project-diagnose` 作为**内容资产**（`src/assets/skills/` + catalog，仅 `dsh-plugin`）与本仓副本分发，**不新开工作技能**（守 P3 ≤ 4 / D38）；扫描器零依赖只读，只覆盖既有闸门看不到的四类（依赖方向 / 契约双写 / 组合根 / 涟漪半径）与文档事实对账，`pnpm check`、`build-modules --check`、`build-client --check` **只引用输出、不重写**（INV-1 / R-K）；总评按 M1 跨能力 import、M2 kernel → 能力各 3 分，M3 无断言契约双写每条 1 分（上限 3），M4 组合根体量 + 改动频次 2 分计分，**≥ 3 分强制出解耦提案**，1–2 分只出报告；体量（`file-layer`）/ 文档不一致 / 涟漪半径**不计分**（分别进拆分批次 / 单点修正 / 记录，避免把政策耦合误判成设计缺陷）；与 vendor 的 `project-review`（Obsidian）按模板分工、互不 import | 2026-11-11，R-53（[提案 0048](changes/0048-project-diagnose-skill.md) / v0.38.0）；理由：耦合判定要可判定（分数 + 阈值）而不是印象，且必须先分清「仓库纪律要求的同改」与「改 A 被迫动 B 的设计耦合」 |
| D42 | **错误码 / 文案词表外置 = 能力自述 + kernel 通用兜底 + 跨半身同值断言**：host `kernel/http.js` 只保留跨能力机制自己产生的码（信封 / 请求体 / job / 会话桥），能力在装配时用 `registerErrorStatus` 注册自己的「码 → 状态码」；client `kernel/api.js` 同理（`registerErrorHints`，码表写在能力 `constants.js`）。探针断言「能力码不得出现在 kernel 通用表 + client 提示码集与 host 状态码集对齐」（v0.32.1 格式常量漂移的教训）。**组合根只做装配**：能力会话内状态下沉到所属能力 ViewModel，`__internals` 探针导出块（测试面）不留在 `app.js` | 2026-11-12，R-54（[提案 0050](changes/0050-decoupling.md)）路径 A1 + B1；理由：诊断 0049 的两个热点——加能力不再改 kernel、组合根不再被测试面撑大（app.js 869 → 497 行），且用同值断言守跨半身漂移 |

| D43 | **活文档 vs 历史快照 + 活文档体量棘轮**：`docs/roadmap.md` 只留「当前阶段 + 最近六项已完成（滚动窗口）+ 未开工」，已完成的老行搬进 `docs/roadmap-archive.md`（历史快照，一行一条，平时不读）；`docs/changes/README.md` 只做提案索引（实施叙事只在提案正文与 README「版本历史」）；`AGENTS.md` 目录地图不写版本流水、不复述探针清单。`check-docs` 加两条棘轮：**活文档字节预算**（只许持平或下降）与**内容资产技能副本逐字节一致**；易变计数禁令扩到两份账本与提案索引 | 2026-11-12，R-55（[提案 0051](changes/0051-doc-structure.md)）路径 B；理由：三份高频文档各自混装四种生命周期内容（逐版本流水 / 需求池 / 提案叙事 / 活规则），每次整份读，且各自都在违反「只写现在」的既有规则；滚动窗口 + 棘轮把「长回来」变成闸门失败而不是自觉 |

## 5. 走偏红线（做了就要退回）

- **R-A 面板复制脚手架规则**：id / ASCII / 版本校验各写一套。正确：只展示引擎结论（INV-1）。
- **R-B 在 client 里跑子进程、读写文件**：绕开 host 契约，破坏双半身边界与打包模型（INV-2）。
- **R-C 引入运行时依赖或打包宿主包**：出现双实例、版本错配与加载失败（INV-4）。
- **R-D 后台静默写用户目录**：非用户点击触发、无计划预览就落盘（INV-5）。
- **R-E 把业务逻辑继续堆进入口文件**：`src/index.js` / `src/client/app.js` 只做装配
  （落位四问见 [structure.md](structure.md) §3）。
- **R-F 长任务同步等待 / 日志无上限**：UI 假死、内存增长、取消失灵（INV-6）。
- **R-G 面板与工具两套校验 / 两套文案**：同一输入两种结论（INV-7）。
- **R-H 只跑 `node --check` 就提交**：跳过 `pnpm check` 的文档配对 / 索引 / 链接校验（INV-8）。
- **R-I 跳过提案做「大重构」**：换通信模型、换 UI 框架、接构建链、改数据形状——一律先提案（INV-9）。
- **R-J 自行 kill / 重启 DSH 进程做验证**：装配类改动在交付说明里标注「需要用户重启该 profile 的 GUI」。
- **R-K 在仓库技能 / 文档里再写一份模板或校验规则**：两套实现源必然漂移（INV-1 变更后尤其）；
  技能与文档只做入口说明与链接。

## 6. 验收门槛

每个新能力至少满足对应档位，并写进提案「验证」一节：

- **契约**：canonical 端点（`/projects`、`/projects/item`、`/projects/operations/{plan,apply}`、`/projects/jobs`、`/projects/jobs/cancel`）可 curl 跑通；旧 5 条插件级 URL（`/project` / `/run` / `/state` / `/cancel`）作为长期 alias 仍可用；错误信封字段齐全；
  非法入参有稳定 `code`；取消后不再产生新文件；`pnpm check` 含 `scripts/probe-host.mjs` 断言。
- **数据锚点**：只有带 `vibe-studio.json` 的项目出现在清单；删掉本机缓存后重建，结论不变（INV-10）。
  未纳管目录只出现在 `candidates`（不混进项目清单），纳管成功后自动从候选移到清单——两处都不落第二份名单。
  最近项目缓存（D17）同理：删掉 `~/.dsh/storages/dsh-vibe-studio/recent.json` 后清单只剩扫描结果，
  但**不影响任何项目的管理状态**；manifest 被删的项目会自动从缓存清理。
- **引擎**：`dry-run` 零写入（前后目录快照 / `git status` 对比）；apply 幂等（重复执行不产生额外变更）；
  纳管默认对既有文件零覆盖；内容冲突（同名但内容不同）仅在预览里逐项勾选后才覆盖（R-31 / D35）。
- **面板**：主页 / 创建 / 纳管 / 项目工作台 / 功能图 / 设置各页可走完；缺 host / 缺 slot 时静默降级不白屏；
  切语言文案即时更新；执行前必须出现计划与文件树。
  当前主页看板（R-8）、创建子页（R-9）、纳管子页（R-10）与项目工作台（原详情子页，R-12）的注册契约
  （`main` key = `sidebar.panellist` id）、信封解析 / 错误码、空态判定、计划 / 任务 Model、
  创建与纳管全流程（含预览零写请求、apply 带摘要、计划不可用 / 计划过期的失败态 / 「插件」页配置卡片）、
  项目工作台（点卡进工作台、左状态 / 右待办两栏、状态库三态、待办只画任务投影（副标题 + 只出 kind task）、待办块「＋ 新建待办」→
  POST tasks create（backlog / 当前项目 / clientToken）→ 重拉、超出上限提示、技能补齐预填、
  设置页插件事实与只读差异预览、刷新 / 转纳管、plan=null 与读取失败的降级）与缺服务降级，
  以及 v0.18.0 起左栏「工作台 / 任务」两个入口与任务面板独立（单能力面板隐藏导航、任务面板不带设置占位）、v0.37.0 起第三个入口「UI/UX」（示意图独立面板，R-51）
  由 `scripts/probe-client.mjs` 断言（含假 React 渲染），纳入 `pnpm check`；host 侧 canonical / alias 双入口与 operation 注册表、任务能力与派单调度、
  项目工作台读面（状态库只读解析 / 坏文件降级 / 待办任务投影（backlog 排序与上限 / hidden / 只收 kind task）与缺任务读面降级）由 `scripts/probe-host.mjs` 覆盖；
  client 源码分层与产物一致性由 `scripts/build-client.mjs`（含 `--check`）保证。
- **任务看板**：9 条 canonical 任务路由可 curl 跑通；建 / 改 / 移动 / 软删 / 恢复与 `revision` 冲突（409）有稳定错误码；活动审计有上限；
  重启 GUI 后任务仍在；读接口零写入（坏文件只在下次写入前备份）；任务不写项目 manifest（INV-10）。
  由 `scripts/probe-host.mjs` / `scripts/probe-client.mjs` 断言覆盖；实机步骤见提案 0017 §8.4。
- **项目工作台（R-28 / v0.19.0，v0.19.1 起单页，v0.19.2 起差异进设置页，v0.24.1 起布局调整，v0.27.0 起待办 = 任务投影，v0.28.0 起行内可编辑 / 转就绪）**：点项目卡进工作台，**没有页内 tab**——
  上排两栏：左「项目状态（AI 维护）」+ 右「待办」（任务面板的只读投影，与状态同排直接可见；决策与差异各在原位，v0.27.0）；
  **插件事实与补齐差异都在面板左下角「设置」打开的设置页里**（v0.24.1 起插件事实从主页右栏整块移入，排在差异上方；主页只留状态与待办）；
  设置页是全局入口，没打开过项目时给提示且不发详情请求；状态库来自项目内 `.vibe-studio/status.json`
  （缺失 = 未初始化、损坏 = 只给 `statusError`，都不影响待办与设置页内容）；
  待办是任务面板的只读投影（只收 backlog / 待复核 / 就绪，固定排序；backlog 只展示前 20 条并给「还有 N 条」提示；决策 / 差异不进待办），
  待办块「＋ 新建待办」建的是一张绑定当前项目的 backlog 任务（不会自动派单）；v0.28.0 起待办行可「编辑」标题 / 正文、
  「转就绪」二次确认后走 tasks move（条目带 revision，409 提示「已刷新」且草稿不合并），缺 tasks 读面时待办为空（状态块与设置页照常）；
  设置页里的差异是只读的（刷新 / 返回工作台 / 转纳管，切页不重复请求）；工作台**不写项目目录**——只写本机任务库
  （「＋ 新建待办」/「编辑」/「转就绪」都要用户点击后才写），写项目文件仍只在纳管子页确认后发生。
  由 host 探针第 16 节与 client 探针第 21 节断言覆盖；实机步骤见提案 0022 §8、0023 §8 与 0024 §8。
- **任务派单（R-26 / v0.17.0）**：就绪列 + 并发上限（默认 3）下自动派生会话；同项目同时只 1 个；
  完成按首个 `turn/end`（`api-session/status` / 30s 对账兜底）自动转「待复核」，活动记 `reason.kind`；
  派单失败不改任务、按 30s→5min 退避；暂停 / 继续与 `autoDispatch` 开关生效；重启后 `list()` 对账
  不误判完成、不重复派单；缺 `sessionController` 时任务留就绪并提示。由 host 探针 15 节与 client 探针
  第 24 节断言覆盖；实机步骤见提案 0020 §8.4。
- **一致性**：面板与 `project_init` 工具对同一输入给同一结论（同一 operation 层，INV-7）。
- **会话交接**：执行结束能创建绑定项目目录的会话并投递结构化交接；失败时交接含失败阶段与原始 stderr。
- **副作用**：`catalog` / 发现 / `dry-run` / `check` 零写入；创建只写目标项目目录；禁用 / 卸载后无残留。
- **性能**：日志轮询在长任务（≥ 200 行输出）下不卡 UI；内存不随行数线性增长。
- **文档**：`pnpm check` 全绿；README 版本历史 + docs 对应文档 + AGENTS.md 同变更。
- **实机**：装入 profile 并**由用户重启该 profile 的 GUI** 后验证；不在本机猜测宿主行为。

## 7. 变更流程

1. 在 [roadmap.md](roadmap.md) 登记 `R-<n>`（编号在真正开工时分配，见 roadmap「需求池」）；
2. 在 [changes/](changes/README.md) 按 [模板](changes/template.md) 写提案（≥ 2 条路径、含验证与回滚）；
3. 对照本文第 2 节 INV 与第 5 节红线自检，在提案 §3「约束自检」写明满足 / 触及了哪条；
4. 用户选路 → 提案 `approved` → 实施；实施中路径实质变化 → 追加「变更记录」并退回 draft；
5. 自动化 + 实机验收 → 提案 `done`，回填 roadmap 状态；
6. 若产生新的取舍 / 决策，更新本文第 4 节决策登记，并同步 [structure.md](structure.md) / README。

## 8. 维护规则

- 新增 / 修改硬约束或红线时，改本文并记日期与理由；
- 本文只写「约束与决策」，不写实现细节（实现看源码 / [structure.md](structure.md) / 提案）；
- 目标与推进顺序与 [roadmap.md](roadmap.md) 的需求池保持一致；
- 项目开工后，已完成的结论不再回头改；需要调整另开新需求 + 提案。
