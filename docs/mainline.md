# 主线与硬约束 — dsh-vibe-studio

> 这份文档是本插件的**主线与硬约束**：新需求、方案选型、代码评审都先对照这里。
> 状态与待办在 [roadmap.md](roadmap.md)，项目结构在 [structure.md](structure.md)，
> 提案在 [changes/](changes/README.md)。三者与本文冲突时，以本文的硬约束为准；
> 要改硬约束，必须先改本文并写明理由与日期。
>
> 版本基线：v0.20.0（2026-11-05，开发循环第二步：功能台账 `docs/modules/index.json` + `scripts/build-modules.mjs --check` + 文档闸门级 1 头部流水棘轮，见 [提案 0025](changes/0025-module-ledger-and-doc-gates.md)；此前 v0.19.2 R-28 修正 2：补齐差异移入面板左下角「设置」打开的设置页，工作台主页不再展示差异；v0.19.1 R-28 修正：工作台去掉页内 tab —— 工作台只有一个主页（项目状态 / 插件事实 / 待办清单同屏），差异改由「查看差异」按钮进 `workspace-diff` 只读子页，host / 契约零改动；v0.19.0 R-28 项目工作台：项目详情升级为工作台（单页）· 项目内 `.vibe-studio/status.json` 状态库（AI 维护、插件只读）+ 内容资产技能 `project-status` · `GET /projects/item` 增量返回 `status` / `statusError` / `todos` / `todosError`（不新增路由）· 待办由 host 一处聚合（任务待复核 / 就绪 + 差异 + 未决决策），任务读面经组合根注入 `readTasks`；v0.18.0 R-27 任务独立左栏入口：`sidebar.panellist` 两个入口 + 两个 `main` 面板，能力注册表加 `panel` 字段，工作台只保留项目内容；v0.17.0 R-26 任务自动派单与复核回流：kernel 会话桥 + tasks 调度器 / 派单跟踪 / 任务简报 + 配置 autoDispatch / maxRunningSessions）· **状态：地基可用，主页看板 + 创建子页 + 纳管子页 + 项目详情子页 + 会话交接 + 最近项目显示 + 多模板（DSH / Obsidian）+ skills 选择 / 复制 + projectParent 配置入口 + DSH 风格 UI + 主页标题 / 副标题文案 + 入口合并 / 设置占位 + 任务看板 + 任务自动派单与复核回流均已落地**
> 2026-11-04：产品愿景确立（三页结构 + 执行模型 B），INV-1 重述为「单一实现源 = 本插件」，
> 新增 INV-10 与 D11–D14；同日按提案 0002 落地数据面与引擎
> （自动化 27 项断言 + 实机闭环验收通过，提案 0002 置 done）；随后按用户当轮指定直接实施
> 主页看板（R-8 / v0.5.0，26 项 client 断言，路径记录见提案 0003）；再接创建子页
> （R-9 / v0.6.0，client 拆为 `src/client/**` + 零依赖拼装 `lib/client.js`，43 项 client 断言，见提案 0004）；
> 再接纳管子页（R-10 / v0.7.0，`projects.candidates` + `GET /project` 只读预览 + `apply kind=adopt`，
> 57 项 client 断言，见提案 0005）；再补最近项目回退发现（R-15 / v0.7.1，创建 / 纳管落本机缓存、
> `projects` 合并并标 `recent`，主页给完成提示与「最近」标记，61 项 client 断言，见提案 0006）。
> 2026-11-04 用户指定「参考 DSH 的 UI，把插件前端改成 DSH 风格一致」→ 按豁免项实施 R-17 / v0.11.0
> （纯样式变更：DSH 设计令牌 + 插件私有样式表，见 D22 与提案 0010）。
> 同日用户指定「更改这个标题，显示为 Vibe Studio」→ 按豁免项实施 R-18 / v0.11.1
> （纯文案：主页页头「项目看板」→「Vibe Studio」，左栏入口仍「工作台」，见提案 0011）；
> 随后指定「把下面的 DSH 插件 / Obsidian 插件项目 这些字改成 vibe coding 项目」→ 按豁免项实施
> R-19 / v0.11.2（纯文案：主页副标题改为 vibe coding 项目，见提案 0012）。
> 2026-11-05 用户「按你默认的执行吧」→ 按 [提案 0013](changes/0013-session-handover.md) 路径 A + 默认值
> 实施 `R-11` / v0.12.0 会话交接（执行结束建绑定项目目录的会话 + 结构化交接；失败带阶段 / stderr / 日志尾；
> 客户端自动跳转，缺服务降级不改判任务；见 D23）。
> 2026-11-05 用户指定「接着做项目详情页吧」→ 按豁免项实施 `R-12` / v0.13.0 项目详情子页
> （主页卡片可点 → 元信息 + 只读补齐差异预览；复用 `GET /project`，**host 零改动、路由仍 5 条、详情页不写盘**，
> 写盘仍只在纳管子页的确认补齐；见 D24 与 [提案 0014](changes/0014-project-detail-page.md)）。
> 2026-11-05 用户指定「将 新建项目、纳管已有项目 两个按钮合并为一个 新建项目按钮，然后在左下角加一个设置按钮
> （暂时只是占位，不添加内容）」→ 按豁免项实施 `R-20` / v0.14.0：主页 / 空态只留「新建项目」，
> 创建 / 纳管子页页头模式切换互达；工作台面板内容区左下角加「设置」占位（点击不打开内容，
> **host 零改动**；见 D25 与 [提案 0015](changes/0015-merged-entry-and-settings-placeholder.md)）。
> 细节见 [product-vision.md](product-vision.md)。

## 1. 当前状态与目标

目前状态：v0.1.0 只有 bundle 装配面 + host / client 空入口，v0.2.0 落地结构约束，
v0.2.1 补齐文档体系，v0.3.0 更名 `dsh-vibe-studio` 并把定位扩为「vibe coding 工作台」（初始化是首个
能力），v0.3.1 新增计划模式技能 `.agents/skills/vibe-studio-plan/`（只讨论 / 调研 / 写文档，不写实现），
v0.4.0 落地 host 数据面（5 条路由）与脚手架引擎（模板 / 计划 / 执行 / git / hook）——
**自动化 24 项断言 + 实机闭环验收均通过**（提案 0002 置 done）；v0.5.0 落地主页看板
（左栏入口 + 卡片看板 + 空态 / 错误态 + 新建与纳管按钮，`scripts/probe-client.mjs` 26 项断言）——
**L1「能看见」达成**；v0.6.0 落地创建子页（填表 → 计划预览 → 执行日志 / 取消，client 拆为
`src/client/**` + 零依赖拼装 `lib/client.js`，43 项 client 断言）——**L2 的创建闭环达成**；
v0.7.0 落地纳管子页（候选目录 → 差异预览 → 零覆盖补齐，57 项 client 断言 / 27 项 host 断言）——
**L2 的纳管闭环达成**；v0.7.1 补最近项目回退发现（创建 / 纳管成功后项目落本机缓存并显示在主页，
没配扫描目录也可见，61 项 client 断言 / 31 项 host 断言）——**"创建了却看不见"的缺口补上**
（代码层面；创建 / 纳管的实机验收待用户重启该 profile 的 GUI 后走提案 0005 §8 与 0006 §8）。
2026-11-04 用户指定「新增 Obsidian 插件模板（参考 `obsidian-plugin/skills/plugin-scaffold`）+
创建 / 纳管时选择 skills」→ 拆成 `R-3` / `R-4` 两份提案：[0007](changes/0007-multi-template-engine.md)
（模板元数据 + Obsidian 模板，v0.8.0 已实施）、[0008](changes/0008-skills-catalog.md)（skills 选择 / 复制，
v0.9.0 已实施；纳管合并策略按 B 加强版，见 D19）。同日用户指定「添加一个配置项目父目录
（`config.projectParent`）的入口，入口放在插件启用页面」→ 按豁免项实施 `R-16` / v0.10.0
（[提案 0009](changes/0009-project-parent-entry.md)，路径 A：DSH 原生设置表单，见 D21）；
v0.11.0 面板 UI 全量改为 DSH 风格（样式集中到 `view/theme.js` 注入的令牌样式表，纯样式变更、
零新增依赖，见 D22 / [提案 0010](changes/0010-dsh-ui-style.md)）；v0.11.1 主页页标题改为「Vibe Studio」
（R-18，纯文案，左栏入口仍「工作台」，见 [提案 0011](changes/0011-vibe-studio-title.md)）；
v0.11.2 主页副标题改为「vibe coding 项目」（R-19，纯文案，页头不再把能力窄化为两类模板，
见 [提案 0012](changes/0012-subtitle-vibe-coding.md)）；v0.12.0 落地会话交接（R-11）：执行结束
由 host 建绑定目标目录的会话并投递结构化交接（失败带阶段 + stderr + 日志尾），client 自动跳转、
缺服务降级且不改判任务（[提案 0013](changes/0013-session-handover.md)，见 D23）；
v0.13.0 落地项目详情子页（R-12）：点主页项目卡查看 manifest 元信息与**只读**补齐差异预览，
复用既有 `GET /project`、host 零改动、详情页不写盘（[提案 0014](changes/0014-project-detail-page.md)，见 D24）；
v0.14.0 把主页「新建项目 / 纳管已有项目」两个入口合并为一个「新建项目」，纳管改走创建子页页头的
模式切换，并在工作台面板内容区左下角加「设置」占位按钮（点击不打开内容、不占左栏座位，host 零改动，
[提案 0015](changes/0015-merged-entry-and-settings-placeholder.md)，见 D25）。v0.15.0 按 [提案 0016](changes/0016-capability-kernel-p0.md) 的路径 B 落地 R-21 内核接缝（`kernel` + `capabilities` 纵切、canonical 路由 + 旧 URL alias、operation 注册表、带前缀 jobId，见 D26）。v0.16.0 按 [提案 0017](changes/0017-task-board-p1.md) 的路径 A + A1 落地 R-22 任务看板 P1
（第二个能力 `tasks`、本地 JSON 分域存储、壳内能力导航、活动审计 / 软删除，见 D27）；v0.16.2 按 [0019](changes/0019-task-drag-and-drop.md)
把任务卡状态下拉改为原生 HTML5 拖拽（纯 client，不改数据契约）。v0.18.0 按 [提案 0021](changes/0021-task-panel-sidebar.md)
把任务页搬到左栏独立入口：工作台 / 任务双面板（见 D29）。v0.19.0 按 [提案 0022](changes/0022-project-workspace.md)
把项目详情升级为**项目工作台**：页内三 tab（概览 = AI 状态库 + 插件事实 / 待办 = host 聚合清单 / 差异 = 只读补齐预览），
状态库是项目内 `.vibe-studio/status.json`（由技能 `project-status` 维护、插件只读），读面在既有
`GET /projects/item` 上增量返回，任务读面经组合根注入（见 D30）。v0.19.1 按 [提案 0023](changes/0023-workspace-single-page.md)
把工作台的页内 tab 去掉：工作台**只有一个主页**（状态 / 事实两栏 + 待办直接显示 + 差异摘要与按钮），
差异改为按钮进入的只读子页 `workspace-diff`（复用同一份 detail，切页不重复请求）。v0.19.2 按 [提案 0024](changes/0024-settings-page-diff.md)
把补齐差异移入「设置」按钮打开的 `settings` 设置页（主页不再展示差异；无选中项目时给提示、不发请求）。
产品愿景（[product-vision.md](product-vision.md)）：工作台 = 主页项目看板 + 创建子页 +
纳管子页 + 项目工作台；任务看板是独立左栏入口（v0.18.0 起）。

目标：把「项目落地」这类工程动作从命令行搬进 GUI——在主页看见被管理的项目，
点按钮新建或纳管（把已有项目接进来），执行前能看计划与文件树，执行后逐行看日志，
并交接给一个独立 DSH 会话继续开发。目标版本 **v1.0.0 = 主页 + 创建闭环 + 纳管闭环完成**。

三档目标（同一件事的三层，不是三个阶段）：

- **L1 能看见**：入口 + 主页项目卡片看板可见，项目清单可读；缺 host 服务时静默降级，
  不白屏、不 crash boot。
- **L2 能跑通闭环**：创建子页（填表 → 计划预览 → 执行日志）与纳管子页（差异预览 → 补齐）
  全流程在面板内完成，输出逐行可见、可取消、失败原因可读。**v1.0.0 以这一档为准**
  （v0.6.0 创建闭环 + v0.7.0 纳管闭环均已落地，待实机验收后确认版本号）。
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
1. **数据面 + 引擎内核** ✅（v0.4.0，自动化 24 项断言 + 实机闭环验收通过）：项目锚点（`vibe-studio.json`）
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
| D20 | **纳管预览参数化**：`GET /project` 增加只读查询参数 `template` / `skills` / `mergeManifest`，让「预览的摘要」与「apply 的摘要」用同一份输入（避免 PLAN_STALE）；路由集合仍 5 条，不新增预览端点 | 2026-11-04，R-4 技能预览需要（提案 0008）；理由：预览与执行必须是同一份计划 |
| D21 | **配置入口 = DSH 原生设置表单**：`config.projectParent` 的入口放在「插件」页（`plugins.bundle.config`，key = bundle 包名）；host 导出 `Config`（`projectParent: z.string().volatile()`）并声明「自带配置页面」（`settings.configure({auto:false})`），client 经 `ctx.configForms` 读写——保存写回当前 profile 的 Cordis patch，volatile 由 Loader 就地提交，**无需重启 GUI**。不新增插件私有配置文件 / 路由，不产生第二配置来源；`@deepseek-ai/schemastery` 是宿主提供库（peerDependencies，不打包，INV-4 例外）。 | 2026-11-04，R-16（[提案 0009](changes/0009-project-parent-entry.md)）；理由：用户指定入口位置，且只有原生表单既在插件页、又只写 profile 的 `config.projectParent` |
| D22 | **UI 样式 = DSH 设计令牌 + 插件私有样式表**：视图样式集中到 `src/client/view/theme.js`，幂等注入一张 `<style data-dsh-vibe-studio-style>`（`document` 缺失 / 注入失败静默跳过）；类名统一 `vibe-*`，颜色 / 圆角 / 字体消费宿主 `--dsw-alias-*` / `--dsw-radius-*` / `--dsh-font-family-code-default` 等变量并带深色 fallback，跟随宿主浅色 / 深色主题；**不引第三方 CSS / 图标包 / UI 组件包，也不 import 宿主私有组件**（零依赖、无版本耦合，INV-2 / INV-4）。 | 2026-11-04，R-17（[提案 0010](changes/0010-dsh-ui-style.md)）；理由：与宿主视觉一致且随主题切换，样式单点集中、可回滚，同时不引入宿主私有组件依赖 |
| D23 | **会话交接 = host 收尾创建 + client 跳转**：`apply` 任务收尾由 host 用 `ctx.sessionController.create({ cwd: 目标目录 })` 建会话并 `prompt` 结构化交接（成功：项目 / 模板 / skills / 统计 / git / manifest / 警告；失败：阶段 + 错误 + 原始 stderr + 日志尾），结果以只读 `handover` 字段进 `state`；client 成功后调 `ctx.uiWorkspace.openSession` 自动跳转（缺服务显示兜底）。交接失败只降级，**不改判任务终态**；`plan` / 取消不交接。 | 2026-11-05，R-11（[提案 0013](changes/0013-session-handover.md)）；理由：D11 的「程序收尾」必须由 host 完成，面板关闭时也要能交接，失败兜底才站得住 |
| D24 | **项目详情页 = 复用只读读面 + 页面内只读**：详情子页只消费既有 `GET /project?path=`（manifest + adopt 差异计划），**不新增路由、不改 host 数据面、不在详情页写盘**；入口是主页项目卡（面板内页面切换，左栏仍一个入口）；写盘仍只发生在纳管子页的「确认补齐」。结构 / 流程可视化与「最近一次检查结果」后置（后者需要 check 能力）。 | 2026-11-05，R-12（[提案 0014](changes/0014-project-detail-page.md)）；理由：复用同一份计划口径避免两套差异实现（INV-1），并保持「路由集合 5 条」的既有取舍（D16 / D20） |
| D25 | **入口合并 + 面板左下角设置占位**：主页页头 / 空态只保留一个「新建项目」按钮，纳管能力改由创建子页 / 纳管子页页头的 `PageSwitch` 分段控件互达（两套向导本体不变，切换即重置对应向导）；「设置」按钮由组合根外壳 `StudioFrame`（`.vibe-shell` 撑满 main 列、`position: relative`）绝对定位在**工作台面板内容区左下角**，是滚动层之外的兄弟节点，四个子页常驻、不随内容滚动；**本版纯占位**：点击不打开内容、不读写配置、不新增路由，也不占任何宿主座位。 | 2026-11-05，R-20（[提案 0015](changes/0015-merged-entry-and-settings-placeholder.md)）；理由：两个入口共用同一引擎，平级按钮让用户先判断「新建还是纳管」；设置位置由用户截图圈定（面板内容区左下角，不是应用左栏底部） |
| D26 | **多能力纵切（kernel + capabilities，R-21 路径 B）**：host 侧 `kernel/`（能力 / operation 注册表、路由挂载、任务命名空间、存储路径、配置聚合、资产根、信封、错误）+ `capabilities/projects`；client 侧 `kernel/`（身份常量 / 信封 / 页面注册表）+ `capabilities/projects`（model / viewmodel / view / pages）。canonical 路由 `/dsh-vibe-studio/projects/...`（6 个 operation），**旧 5 条插件级 URL 作 alias 长期保留**；`jobId = <capability>:<action>-<uuid>`；按默认不做存储分域迁移 / 配置嵌套 / events·session 空模块（提案 §4.2.5）。 | 2026-11-05，R-21（[提案 0016](changes/0016-capability-kernel-p0.md)）；理由：R-22 起每加一个能力不再动路由表 / job 表 / 组合根 if/else，旧 URL 保兼容 |
| D27 | **任务数据归属工作台本机库，状态组与列解耦（R-22）**：任务 CRUD 落 `<DSH_HOME>/storages/dsh-vibe-studio/tasks/tasks.v1.json`（schema 1，**不可重建**，与本机缓存不同），不写项目 manifest；状态组 `backlog / ready / in_progress / review / done / cancelled` 是语义，默认 5 列只是视图（不建 `BoardView`、不存 `columnId`）；删除为软删可恢复；任务 CRUD 是同步短写，**不进 job 表**（D7 只约束脚手架写盘 job）；外部来源只预留 `source + externalId` 唯一键（R-23 启用）。 | 2026-11-05，R-22（[提案 0017](changes/0017-task-board-p1.md)）；理由：先定 Task 契约，R-23 / R-24 只加字段、不改形状 |
| D28 | **任务自动派单 = host 调度器（R-26）**：「就绪」列即队列，`maxRunningSessions`（默认 3）为并发上限、只数本插件派单的会话；同项目同时最多 1 个；派单 = `kernel/session.js` 建会话（cwd = 任务 `projectPath`，目录必须已存在、不 mkdir）+ 投递任务简报，成功才把任务转「进行中」并追加 `sessionIds`；完成 = 该会话首个 `turn/end`（`api-session/status` 兜底、30s `list()` 对账），自动转「待复核」并记 `reason.kind`，「已完成」仍由人工确认；失败一律不改任务、按 30s→5min 退避；自动派单默认开启但只作用于「就绪」，可全局暂停。 | 2026-11-05，R-26（[提案 0020](changes/0020-task-auto-dispatch.md)），用户「按你默认的来」拍板；理由：用户要的是「有上限地连续把活交给 DSH」，host 侧才能面板关闭也生效，且复用 R-11 会话能力 |
| D29 | **任务独立左栏入口（R-27）**：工作台 / 任务各注册一对 `sidebar.panellist` + `main` 座位（id / key 同名）；工作台只保留项目页面并移除壳内能力导航，任务看板成为独立面板；能力注册表加 `panel` 字段，单能力面板不渲染导航；`TasksPanel` 在装配层取 `useDashboard` 的项目清单，能力间仍零 import；host / 路由 / 存储零改动。 | 2026-11-05，R-27（[提案 0021](changes/0021-task-panel-sidebar.md)）；理由：用户要求任务页进左栏、工作台只留项目内容；`sidebar.panellist` 是 list 座、`main` 新 key 为纯增量，不替换任何 shipped 座位 |
| D30 | **项目工作台 = 项目内状态库（AI 维护、插件只读）+ host 聚合读面**：`.vibe-studio/status.json`（schema 1：stage / health / summary / focus / next / risks / decisions）由内容资产技能 `project-status` 整份重写，插件**永不写**；读面在既有 `GET /projects/item` 上增量返回 `status` / `statusError` / `todos` / `todosError`（**不新增路由**）；待办口径只在 host `model/todos.js` 一处（任务待复核 / 就绪 + 差异 write>0 + 未决决策，固定排序），任务读面由**组合根**注入 `readTasks`（projects 不 import tasks 目录）；状态库不参与「是否被管理」判定、不复制 manifest 字段（INV-10）。 | 2026-11-05，R-28（[提案 0022](changes/0022-project-workspace.md)）；理由：状态是项目自己的事实（随项目走、可进 git、团队可见），插件只读避免第二份写入口；读面加字段沿用 D16 / D20 / D24 取舍；单一聚合让面板与将来的工具共用一份口径（INV-1） |
| D31 | **开发循环 = 4 个技能 + 功能台账 + 事实归属**：`vibe-studio-plan`（提案）/ `vibe-studio-modules`（复用 → 升级 → 新建，台账 `schema: 1`，`files[]` 由脚本派生、禁手写）/ `vibe-studio-ship`（断言 → 闸门 → 提交 → 交付）/ `vibe-studio-docs`（每个事实只在一处、同变更删旧说法）；**技能只写步骤不复述规则**（复述 = 第二份实现源，同 R-K）；台账本体与闸门升级（头部行数上限 / 能力精确配对 / `build-modules --check`）留第二步提案；项目内台账 + 工作台渲染登记 `R-29` | 2026-11-05，用户「按你建议来」（[dev-loop-skills.md](dev-loop-skills.md)）；理由：现有闸门只证明"碰了文档"、不证明"写对了"，且文档只增不删已累积 268 KB、同一版本事实重复 4 处；**已实施 v0.20.0**（[提案 0025](changes/0025-module-ledger-and-doc-gates.md)：段一 = 台账 + 派生校验，段二级 1 = 头部流水棘轮；段二级 2 暂缓） |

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
  纳管对既有文件零覆盖。
- **面板**：主页 / 创建 / 纳管 / 详情四页可走完；缺 host / 缺 slot 时静默降级不白屏；
  切语言文案即时更新；执行前必须出现计划与文件树。
  当前主页看板（R-8）、创建子页（R-9）、纳管子页（R-10）与项目详情子页（R-12）的注册契约
  （`main` key = `sidebar.panellist` id）、信封解析 / 错误码、空态判定、计划 / 任务 Model、
  创建与纳管全流程（含预览零写请求、apply 带摘要、计划不可用 / 计划过期的失败态 / 「插件」页配置卡片）、
  项目工作台（点卡进工作台、三 tab、状态库三态、待办清单与计数、技能补齐预填、差异预览、刷新 / 转纳管、
  plan=null 与读取失败的降级）与缺服务降级，
  以及 v0.18.0 起的左栏「工作台 / 任务」两个入口与任务面板独立（单能力面板隐藏导航、任务面板不带设置占位）
  由 `scripts/probe-client.mjs` 断言（146 项，含假 React 渲染），纳入 `pnpm check`；host 侧 canonical / alias 双入口与 operation 注册表、任务能力与派单调度、
  项目工作台读面（状态库只读解析 / 坏文件降级 / 待办聚合与缺任务读面降级）由 `scripts/probe-host.mjs`（96 项）覆盖；
  client 源码分层与产物一致性由 `scripts/build-client.mjs`（含 `--check`）保证。
- **任务看板**：9 条 canonical 任务路由可 curl 跑通；建 / 改 / 移动 / 软删 / 恢复与 `revision` 冲突（409）有稳定错误码；活动审计有上限；
  重启 GUI 后任务仍在；读接口零写入（坏文件只在下次写入前备份）；任务不写项目 manifest（INV-10）。
  由 `scripts/probe-host.mjs` / `scripts/probe-client.mjs` 断言覆盖；实机步骤见提案 0017 §8.4。
- **项目工作台（R-28 / v0.19.0，v0.19.1 起单页，v0.19.2 起差异进设置页）**：点项目卡进工作台，**没有页内 tab**——
  状态 / 事实两栏、待办清单直接显示；补齐差异在面板左下角「设置」打开的设置页里（主页不展示）；状态库来自项目内 `.vibe-studio/status.json`
  （缺失 = 未初始化、损坏 = 只给 `statusError`，都不影响 manifest 事实与待办）；
  待办由 host 一处聚合（任务待复核 / 就绪 + 差异 + 未决决策，固定排序），缺 tasks 读面时只降级任务项；
  设置页里的差异是只读的（刷新 / 返回工作台 / 转纳管，切页不重复请求）；工作台不写盘（写盘仍只在纳管子页确认后发生）。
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
