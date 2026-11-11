# 变更提案（改代码前必须写）

本目录存放**会改变运行行为的改动**的提案。硬规则见 [AGENTS.md](../../AGENTS.md) §2 第 9 条：

> 会改变运行行为的改动：先在 [docs/roadmap.md](../roadmap.md)「需求池」登记 `R-<n>`，
> 再在这里写提案（含 ≥ 2 条实现路径对比）→ 用户选路并确认（`status: approved`）→
> 再严格按提案执行。

每个需求同时对应 roadmap 的 `R-<n>` 和本目录的 `NNNN`，两处互相引用；**选路前不要改代码**。
写提案前先对照 [mainline.md](../mainline.md) 的硬约束（INV）与走偏红线自检，
并在提案 §3「约束自检」里写明满足 / 触及了哪条。

## 当前状态

当前 **v0.38.0：项目诊断技能（R-53，v0.38.0）、界面示意图技能（R-38，v0.30.0）、界面示意图（R-37，v0.29.0）、补齐差异移入设置页（R-28 修正 2）、工作台去掉页内 tab（R-28 修正）、项目工作台（R-28）、任务独立左栏入口（R-27）、主页看板（R-8）、创建子页（R-9）、纳管子页（R-10）、最近项目回退发现（R-15）、
多模板与 Obsidian 模板（R-3）、skills 选择 / 复制（R-4）、projectParent 配置入口（R-16）、
面板 UI 统一为 DSH 风格（R-17）、主页标题改为 Vibe Studio（R-18）、主页副标题改为 vibe coding 项目（R-19）、
会话交接（R-11）、项目详情子页（R-12）、入口合并与面板左下角设置占位（R-20）、多能力内核接缝（R-21）、任务看板 P1（R-22）、任务看板布局修正（v0.16.1）、任务卡拖拽改状态（v0.16.2）与任务自动派单 / 复核回流（R-26）、按项目分配 MCP（R-34）、待办改为任务投影（R-35，v0.27.0）、待办行内动作（R-36，v0.28.0）、界面示意图独立左栏入口「UI/UX」与面板级文件选中器（R-51，v0.37.0）、macOS 桌面端窗口顶带避让（R-52，v0.37.1）均已落地**；
agent 工具（R-13）与 locale / 错误分级（R-14）尚未开工。第一份提案 [0001](0001-host-endpoints-and-job-runner.md)
（host 四端点契约 + 任务运行器，对应 `R-1`）内容已写好，但用户 2026-11-04 决定**暂时不做**
（`rejected`，文件保留）；同日调研发现其进程层 API 与现状不符，数据面设计已由
[0002](0002-project-anchor-and-scaffold-engine.md) 取代，0001 只作历史记录。
2026-11-11 计划模式（界面示意图编辑器改版讨论）：用户画了一份新的工作台界面草图（`.vibe-studio/sketch/sketch-1.json`：三栏结构 + 左栏三页签 + 右栏 hint 主入口 + 单一尺寸控件），认可结构、只指出渲染溢出（已按宽度档位修正）。据此登记 `R-46` / `R-47` / `R-48` 并写 [0041](0041-inspector-hint-first.md) / [0042](0042-merge-size-and-fill.md) / [0043](0043-sketch-left-tabs.md)（均 `draft` 待选路），另登记 `R-49`（顶栏收敛）为未立项候选；本轮只写文档，未动 `src/`。随后用户「做顶栏收敛」→ 按当轮指定项直接实施，[0044](0044-sketch-topbar-consolidation.md) 作为提案 + 实施记录（v0.35.0）。 同日实机反馈示意图画布出现横向滚动条 → 登记 `R-50` 并写 [0045](0045-sketch-canvas-fit.md)（用户选路径 A：整体等比缩放），实施为 v0.36.0。
同日用户要求在 GUI 里把「UI/UX 工作台」（示意图编辑器）改成 DSH 左栏独立入口，并让顶栏选中器直接换项目 / 换草图 → 登记 `R-51` 并写 [0046](0046-sketch-panel-seat.md)（用户选路径 B「项目独立记忆」+ 入口叫「UI/UX」并移除工作台旧按钮 + 未保存二次确认与跨面板草稿恢复 + 同步更新设计草图），先只写文档与设计草图；随后用户「开始实现」→ 按提案实施为 **v0.37.0**（第三对座位 + `SketchesPanel` + 两级选中器 + 草稿缓存 + 探针），`pnpm check` 全绿。
同日实机反馈「在 dsh 左侧栏收起时插件面板会和 dsh 原生按钮重叠」→ 登记 `R-52` 并写 [0047](0047-window-top-clearance.md)（当轮指定项豁免，直接取路径 A：`html[data-platform='darwin']` 下 `.vibe-shell` 用 `--dsh-frame-top-clearance` 让出窗口顶带 + `border-box`），实施为 **v0.37.1**（探针补样式断言），`pnpm check` 全绿。

产品愿景确立（2026-11-04 用户口述，见 [product-vision.md](../product-vision.md)）后，
首个切片 [0002](0002-project-anchor-and-scaffold-engine.md)（项目锚点 + 脚手架引擎 + 数据面，
对应 `R-2` / `R-5` / `R-6` / `R-7`）当日选路 **A** 并实施为 v0.4.0：
自动化验收（`scripts/probe-host.mjs` 24 项断言）与**实机闭环验收**（重启 desktop profile GUI 后
`projects` 200、`plan` 零写入、`apply` 落 7 文件 + git init + hook、纳管幂等、错误码稳定）均通过。
工程底座（v0.1.0 ~ v0.3.1）按纪律直接落地，未开提案；更名与愿景文档由用户当轮明确指定，
属 [AGENTS.md](../../AGENTS.md) §2 第 9 条的豁免项，不占 `R-<n>`。
2026-11-04 用户当轮指定「继续做主页看板」→ 按同一豁免项直接实施 R-8 为 v0.5.0，
路径取舍（手写单文件 vs 现在接 Vite 构建链）与验证记录补在
[0003](0003-home-dashboard.md)；`scripts/probe-client.mjs` 26 项断言纳入 `pnpm check`。
同日用户指定「接着做 R9」→ 按同一豁免项实施 R-9 创建子页为 v0.6.0：
路径对比（单文件继续堆 / 拆分 + 零依赖拼装 / Vite + TSX）与实施记录在
[0004](0004-create-page.md)；client 拆为 `src/client/**`，由 `scripts/build-client.mjs`
拼装成 `lib/client.js`，探针扩到 43 项断言。
同日用户再指定「接着做 R10」→ 按同一豁免项实施 R-10 纳管子页为 v0.7.0：
路径对比（仅手填路径 / 读面加 `candidates` + 复用详情预览 / 新增候选与预览路由）与实施记录在
[0005](0005-adopt-page.md)；`GET /projects` 响应新增 `candidates`（路由集合仍 5 条，D16），
client 新增纳管 Model / ViewModel / View 与共用 `job-tracker`，host 探针 27 项、client 探针 57 项断言。
同日用户指定「给创建的项目显示在工作台主页里面」→ 按同一豁免项实施 R-15 最近项目回退发现为 v0.7.1：
路径对比（主页手填扫描目录 / host 最近项目缓存 + 读面合并 / client localStorage 补卡）与实施记录在
[0006](0006-recent-projects.md)；新增 `~/.dsh/storages/dsh-vibe-studio/recent.json` 本机缓存（D17），
主页给完成提示与「最近」标记，host 探针 31 项、client 探针 61 项断言。
2026-11-04 用户指定「新增 Obsidian 插件模板（参考 obsidian-plugin/skills/plugin-scaffold）+
创建 / 纳管时选择 skills」→ 拆成两份提案：[0007](0007-multi-template-engine.md)（`R-3`）已实施为
**v0.8.0**；[0008](0008-skills-catalog.md)（`R-4`）已实施为 **v0.9.0**（host 44 / client 73 项断言；
纳管合并策略按用户选定的 **B 加强版**：默认不改 manifest，显式勾选后才合并）。
2026-11-04 用户指定「添加一个配置项目父目录（config.projectParent）的入口，入口放在插件启用页面」→
登记 `R-16` 并写 [0009](0009-project-parent-entry.md)，按 AGENTS.md §2 第 9 条豁免项直接实施 **v0.10.0**：
host 导出 `Config`（`projectParent` volatile，保存后 Loader 就地提交）、client 在「插件」页
`plugins.bundle.config` 注册配置卡片（经 `ctx.configForms` 读写 profile 的 `config.projectParent`；
host 48 / client 78 项断言）。
2026-11-04 用户指定「参考 DSH 的 UI，把插件前端改成 DSH 风格一致」→ 登记 `R-17` 并写
[0010](0010-dsh-ui-style.md)，按 AGENTS.md §2 第 9 条豁免项直接实施 **v0.11.0**：主题从内联样式对象改为
**DSH 设计令牌 + 插件私有样式表**（注入 `<style data-dsh-vibe-studio-style>`，类名统一 `vibe-*`，
颜色 / 圆角 / 字体跟随宿主 `--dsw-*` / `--dsh-*` 变量并带深色 fallback）；纯样式变更、零新增依赖，
host 48 / client 78 项断言不变。
2026-11-04 用户把主页页头圈出来指定「更改这个标题，显示为 Vibe Studio」→ 登记 `R-18` 并写
[0011](0011-vibe-studio-title.md)，按 AGENTS.md §2 第 9 条豁免项直接实施 **v0.11.1**：
主页 `h2.vibe-title` 文案「项目看板」→「Vibe Studio」（左栏入口仍「工作台」、创建 / 纳管子页标题不变）；
纯文案变更，client 78 项断言不变（标题断言改为按 `.vibe-title` 精确断言）。
2026-11-04 用户指定「把下面的 DSH 插件 / Obsidian 插件项目 这些字改成 vibe coding 项目」→ 登记 `R-19` 并写
[0012](0012-subtitle-vibe-coding.md)，按 AGENTS.md §2 第 9 条豁免项直接实施 **v0.11.2**：
主页副标题改为「看见、创建、纳管由 Vibe Studio 管理的 vibe coding 项目。」（模板清单 / 卡片 / 子页文案不变）；
纯文案变更，host 48 / client 78 项断言不变。

2026-11-05 用户指定「你开始提案吧」→ 写 [0013](0013-session-handover.md)（`R-11` 会话交接，路径 A/B/C 对比 +
DSH 会话服务 API 证据）；同日用户「按你默认的执行吧」→ 选路径 A + §9 默认值，**实施为 v0.12.0**：
执行结束由 host 建绑定项目目录的独立会话并投递结构化交接（失败带失败阶段 + 原始 stderr + 日志尾），
client 成功后自动跳转、失败给按钮、缺服务降级（不改判任务）；host 54 / client 82 项断言，`pnpm check` 全绿。
2026-11-05 用户指定「将 新建项目、纳管已有项目 两个按钮合并为一个 新建项目按钮，然后在左下角加一个设置按钮
（暂时只是占位，不添加内容）」→ 登记 `R-20` 并写 [0015](0015-merged-entry-and-settings-placeholder.md)，
按 AGENTS.md §2 第 9 条豁免项直接实施 **v0.14.0**：主页 / 空态只留「新建项目」，纳管改走创建子页页头的
「新建项目 | 纳管已有项目」模式切换；工作台面板内容区左下角新增「设置」占位按钮
（齿轮 + 文字、四个子页常驻，点击不打开任何内容、不占左栏座位）；host 零改动，client 90 → 94 项断言。

2026-11-05 用户「写R21提案吧」→ 按 INV-9 写 [0016](0016-capability-kernel-p0.md)（`R-21` 多能力内核接缝 P0）：
路径 A（先薄内核 + 机械搬迁，A1~A6 六步）/ B（一次性上完整能力契约）/ C（只声明不搬目录）对比。
同日用户「直接B，其他的按默认」→ **选路径 B 并置 approved**：canonical 路由 `/dsh-vibe-studio/projects/...`
+ operation 注册表（替代 `action/kind` 联合）+ 带能力前缀 `jobId`，**旧 5 条 URL 作长期 alias**；
按默认值收窄三处（存储分域迁移 / 配置嵌套 section / events·session 空模块均不做，见提案 §4.2.5）。
**实施需用户明确退出计划模式后开工**；同日按路径 B 实施为 **v0.15.0**（host 61 / client 96 项断言，`pnpm check` 全绿；实机待用户重启 GUI 后按提案 §8 验收）。

2026-11-05 用户「写任务看板提案」→ 按 INV-9 写 [0017](0017-task-board-p1.md)（`R-22` 任务看板 P1）：路径 A（最小看板闭环）/
B（含拖拽与自定义列）/ C（只读聚合）/ D（宿主 `ctx.storageDomain` 存储）对比；按讨论默认值收敛为
6 状态组 / 5 默认列 / 本地 JSON 分域文件 / 壳内能力导航 / 软删除 + 活动审计，并明确 P1 不含拖拽、自定义列、外部来源与右栏 tab。
**已实施为 v0.16.0**（host 61 → 73 / client 96 → 122 项断言，`pnpm check` 全绿；实机待用户重启 GUI 后按提案 §8.4 验收）。

2026-11-05 用户用截图指定「将任务看板（红框）拉长到蓝框位置」→ 按 AGENTS.md §2 第 9 条豁免项写
[0018](0018-task-board-fill-height.md)（`R-22` 布局修正）并直接实施 **v0.16.1**：任务页改为 flex 高度链，看板拉满面板
可用高度、列等高、列内独立滚动；纯布局变更，host 零改动、projects 四页零改动；client 探针 122 → 123 项。

2026-11-05 用户截图指定「去掉任务卡上的状态下拉框，改成直接拖动修改状态」→ 按豁免项写
[0019](0019-task-drag-and-drop.md)（`R-22` 交互修正）并直接实施 **v0.16.2**：卡片去掉下拉、整卡原生 HTML5 拖拽，
列作为放置目标并高亮，drop 复用既有 `move`（带 revision / 409 重拉）；抽屉里的「状态」下拉保留为键盘入口；
纯 client 交互变更，host / 存储 / 路由零改动；client 探针 123 → 124 项。

2026-11-05 用户讨论「后续如何把任务转交给 DSH 实现」，提出自动派单设想：插件监测「就绪 / 进行中」，
正在运行的会话数未超过设定值（默认 3）时自动把就绪任务交给新会话、任务转「进行中」，执行完毕转「待复核」
由人工确认。→ 登记 `R-26` 并写 [0020](0020-task-auto-dispatch.md)（路径 A：host 调度器，
`api-session/status` + `session/event` 事件为主、30s `list()` 对账兜底；`kernel/session.js` 由 R-11 交接泛化）；
用户「按你默认的来」→ 选路径 A + §9 默认值（就绪队列 / 只数插件会话 / INV-5 加例外并记 D28 /
首个 `turn/end` 即转待复核 / 自动派单默认开）；用户「开始实施」→ **已实施为 v0.17.0**（host：kernel 会话桥 +
调度器 / 跟踪表 / 任务简报 / handoff·dispatch / 配置两项；client：派单条 / 暂停 / 已派单 / 交给 DSH / 会话小节 / 5s 轮询；
host 73 → 88 / client 124 → 138 项断言，`pnpm check` 全绿；实机待重启 GUI 后按提案 §8.4 验收）。

2026-11-05 用户讨论项目工作台时指定「把任务页面搬到左侧边栏，工作台只保留项目相关内容」→ 登记 `R-27` 并写
[0021](0021-task-panel-sidebar.md)（路径 A：左栏两个 `sidebar.panellist` 入口 + 两个 `main` 面板，工作台移除壳内能力导航；
路径 B「能力即入口」/ C「不拆面板」对比）；用户「按默认」→ 选路径 A + §9 默认值（左栏「工作台 / 任务」、
order 30 / 31、设置只在工作台、单能力隐藏导航），随后「开始实施」→ **已实施为 v0.18.0**：
client 双面板座位（`vibe-studio` / `vibe-studio-tasks`）+ `PanelShell` / `TasksPanel` + 能力注册表 `panel` 归属 +
任务入口图标；任务看板内容 / 请求 / 存储不变；host / 路由 / 存储零改动；client 探针 138 → **139** 项，
`pnpm check` 全绿；实机待重启 GUI 后按提案 §8 验收。

2026-11-05 用户「你写R28提案吧」→ 按 INV-9 写 [0022](0022-project-workspace.md)（R-28 项目工作台）：
详情页升级为工作台（页内三 tab：概览 / 待办 / 差异）+ 项目内 AI 状态库 .vibe-studio/status.json（schema 1，插件只读）
+ 内容资产技能 project-status + 扩展 GET /projects/item 读面（status / statusError / todos / todosError，不新增路由）
+ host 统一待办聚合（任务就绪 / 待复核 + 差异 + 未决决策）。路径 A（推荐）/ B（新路由 + 客户端聚合）/
C（状态库放本机存储）/ D（只升级视觉）对比；用户随后「开工」→ 选路径 A + §9 默认值，
**已实施为 v0.19.0**：host `model/status.js` / `model/todos.js` + `GET /projects/item` 增量字段（不新增路由）、
组合根注入 `readTasks`、内置技能 `project-status`、client `WorkspacePanel`（三 tab）/ 页面 id `workspace` /
纳管 `prefill` / 创建页默认勾选；host 探针 88 → **96**、client 探针 139 → **145**，`pnpm check` 全绿；
实机待重启 GUI 后按提案 §8 验收。

2026-11-05 用户截图指定「工作台不要用 tab 分，只有一个主页，然后其他的内容由按钮点击跳转，待办直接显示在主页」→
按 AGENTS.md §2 第 9 条豁免项写 [0023](0023-workspace-single-page.md)（路径 A：单页 + 差异子页；
路径 B 折叠展开 / C 差异内联对比）并直接实施 **v0.19.1**：`WorkspacePanel` 去掉 `WORKSPACE_TABS` / `WorkspaceTabs`，
改为单页（状态 / 事实两栏 → 待办直接显示 → 差异摘要 + 「查看差异」按钮）；新增 `WorkspaceDiffPanel` 与页面 id
`workspace-diff`（返回工作台 / 刷新 / 转纳管，复用同一份 detail、切页不重复请求）；`theme.js` 删 tab 样式；
host / 契约 / 存储零改动，host 探针 96 项不变、client 探针 145 项（断言重排），`pnpm check` 全绿；
实机待重启 GUI 后按提案 §8 验收。

2026-11-05 用户截图指定「将补齐差异这个模块移到设置按钮点开的页面里面，不要在外面展示」→ 按豁免项写
[0024](0024-settings-page-diff.md)（路径 A：设置页承载差异 / B：设置页 + 更多设置表单 / C：折叠展开）并直接实施 **v0.19.2**：
面板左下角「设置」按钮从 v0.14.0 的占位变成真入口（`PanelSettingsButton` 接 `onClick`，缺省空实现 → `settings` 设置页）；
工作台主页删掉「补齐差异」区块与摘要；`WorkspaceDiffPanel` → `WorkspaceSettingsPanel`（无选中项目时提示、有项目时只读差异 +
「去纳管子页补齐」，可刷新 / 返回工作台）；两页共用同一份 detail，切页不重复请求；host / 契约零改动，
host 探针 96 项不变、client 探针 146 项，`pnpm check` 全绿；实机待重启 GUI 后按提案 §8 验收。

2026-11-05 开发循环第二步（工程底座，不占 `R` 号）：讨论结论落 [dev-loop-skills.md](../dev-loop-skills.md)（`D31`）并完成只读回放后，
写 [0025](0025-module-ledger-and-doc-gates.md)；用户「按你默认来，退出计划模式」→ 选段一 **C + C′**、段二 **B 级 1**，
**实施为 v0.20.0**（功能台账 27 条 + `build-modules --check` 全覆盖 + 头部流水棘轮；偏差与遗留见提案 §10；级 2 暂缓）。

2026-11-06 用户报告「纳入已有的 Obsidian 插件项目」在纳管子页失败（截图：`纳管失败` +`计划已过期` + `(暂无日志)`）→
登记 `R-30` 并写 [0030](0030-adopt-preview-display-name.md)（路径 A 预览与执行同口径 / B apply 忽略显示名称 / C 摘要不覆盖 manifest 对比），
用户「按A修复吧」→ **选路径 A 并实施 v0.23.8**：定位到预览 `GET /projects/item` 不带 `displayName`、`apply` 带，
导致目标目录没有 manifest 时两次计划摘要必然不同（填了显示名称就 100% `PLAN_STALE`，且发生在起任务前的同步预检，所以日志区是空的）。
修法：只读预览补 `displayName` 查询参数（D20 口径补漏），client `fetchProjectDetail` / 纳管 `runScan` 透传表单值，
预览与执行入参逐项对齐；摘要算法与 `PLAN_STALE` 护栏不动。探针补「同参数可直接 apply」「预览不带而执行带仍 `PLAN_STALE`」。
2026-11-06 用户问「导入项目时会校验内容吗？放一个空的 / 内容不同的同名文件会被覆盖吗」→ 答案是不会：
计划只判「存在」不读内容、执行端零覆盖（`plan.js` 的 `exists` + `apply.js` 的 `wx`）。由此提出新需求
「给出冲突提示，然后询问用户是否覆盖已有文件」→ 登记 `R-31` 并写 [0031](0031-conflict-overwrite.md)
（路径 A 预览逐项勾选 + apply 白名单 / B 勾选进计划重算 / C 全量覆盖开关 / D 冲突即阻断 对比）；用户「A，其余按默认」→ **选路径 A + 默认值，已实施 v0.24.0**：
计划把同名文件拆成「内容一致 / 内容不一致（冲突）/ 非普通文件（不可覆盖）」，冲突在预览里单独成区、可逐项勾选，
默认零覆盖不变，摘要纳入冲突文件的现有内容哈希（预览后文件被改仍 `PLAN_STALE`）；apply 的白名单必须命中
当前冲突集且写前复核现有哈希，符号链接 / 目录永不覆盖；host 120 / client 169 项断言，`pnpm check` 全绿；
实机待重启 GUI 后按提案 §8 验收。
2026-11-06 用户问「@deepseek-ai/dsh-experimental-forge-bundle 是做什么的、想接进这个项目」→ 只读调研
（套装功能 / 本机 profile 已启用 / 三条接入深度）落 [forge-integration.md](../forge-integration.md)；
用户「暂时还不做，先写提案」→ 登记 `R-32` 并写 [0032](0032-forge-integration.md)
（A 只读状态 / A + C 任务↔变更请求 / A + C + B 派单进 worktree 三档，B 需先改 INV-5 例外与 D28），
**保持 `draft`，不开工**。

2026-11-06 用户「为插件添加一个 mcp 管理的功能，方便为不同的项目配置不同的 mcp」→ 计划模式只读调研
（DSH 的 MCP 配置 / 作用域机制 + GUI 现有 MCP 管理面）后登记 `R-34` 并写 [0034](0034-mcp-management.md)：
路径 A（分配式：全局 MCP 行不变 + 项目内 `.vibe-studio/mcp.json` 白名单 + 会话级 `tools.restrict`/`guard` 过滤，
**用户选定**）/ B（会话级动态挂载 `mcp-client`，真隔离但要破 INV-4）/ C（profile 级管理台，全局一次一套）对比；
用户 2026-11-06「按推荐来」→ 选路径 A + §9 四项推荐默认值并置 `approved`，随后 **实施为 v0.26.0**：
项目内 `.vibe-studio/mcp.json` 白名单 + 工作台设置页「MCP」区块 + `agent/created` 时 `tools.restrict`/`guard` 收窄、
`GET /projects/item` 增量 `mcp` + 写路由 `POST /projects/operations/mcp`；host 137 / client 184 项断言，`pnpm check` 全绿；
实机待重启该 profile 的 GUI 后按提案 §8 验收。

2026-11-11 首次实跑诊断技能 `project-diagnose`（v0.38.0 落地后）：只读扫描 + 逐条复核，总评**解耦热点（4 分）**
（M3 kernel 词表 2 + M4 组合根 2），依赖方向 0 违规；复现 8 处文档腐化（`README.md` ×4、`docs/README.md` ×1、
`structure.md` ×2、`dev-loop-skills.md` ×1，按用户口径「腐化另记」本轮只登记不修）。产出
[0049](0049-project-audit.md)（体检报告，`done`，纯文档）并登记 `R-54` + [0050](0050-decoupling.md)
（解耦提案，`draft`，待用户选路）。

## 命名与索引

文件名 `NNNN-<kebab-slug>.md`，四位编号递增，不复用、不删除（被否也保留，状态改 `rejected`）。
新建提案后在本表补一行，并同步 [roadmap.md](../roadmap.md) 对应 `R-<n>` 的状态。

| 编号 | 提案 | 状态 |
|---|---|---|
| [0001](0001-host-endpoints-and-job-runner.md) | host 四端点契约 + 任务运行器（`R-1`） | rejected（⏸ 暂缓：用户 2026-11-04「暂时不做」，内容保留；数据面由 0002 取代，进程层事实见其 §11 修订） |
| [0002](0002-project-anchor-and-scaffold-engine.md) | 项目锚点 + 脚手架引擎 + 数据面（`R-2` / `R-5` / `R-6` / `R-7`） | **done**（2026-11-04 选路径 A 并实施 v0.4.0；自动化 24 项断言 + 实机闭环验收均通过） |
| [0003](0003-home-dashboard.md) | 主页看板（`R-8`） | **done**（2026-11-04 用户当轮指定，选路径 A 实施 v0.5.0；client 探针 26 项 + `pnpm check` 全绿；实机步骤见提案 §8） |
| [0004](0004-create-page.md) | 创建子页（`R-9`） | **done**（2026-11-04 用户当轮指定，选路径 B：`src/client/**` 分层 + 零依赖拼装 `lib/client.js`；client 探针 43 项 + `pnpm check` 全绿；实机步骤见提案 §8） |
| [0005](0005-adopt-page.md) | 纳管子页（`R-10`） | **done**（2026-11-04 用户当轮指定，选路径 B：`projects.candidates` 候选扫描 + 复用 `GET /project` 只读预览 + `apply kind=adopt`；host 27 项 / client 57 项 + `pnpm check` 全绿；实机步骤见提案 §8） |
| [0006](0006-recent-projects.md) | 最近项目回退发现（`R-15`） | **done**（2026-11-04 用户当轮指定，选路径 B：host 最近项目缓存 + `projects` 合并并标 `recent`；主页完成提示 + 「最近」标记；host 31 项 / client 61 项 + `pnpm check` 全绿；实机步骤见提案 §8） |
| [0007](0007-multi-template-engine.md) | 多模板引擎与 Obsidian 插件模板（`R-3`） | **done**（2026-11-04 用户选路径 A + 默认值并实施 v0.8.0：`template.json` 元数据 + 通用派生变量 + 创建 / 纳管模板选择；host 35 / client 65 项断言；实机步骤见提案 §8） |
| [0008](0008-skills-catalog.md) | skills catalog 与创建 / 纳管接入（`R-4`） | **done**（2026-11-04 用户选路径 A + 默认值并实施 v0.9.0：技能资产 + catalog + 零覆盖复制 / 相对链接；纳管 B 加强版；host 44 / client 73 项断言；实机步骤见提案 §8） |
| [0009](0009-project-parent-entry.md) | projectParent 配置入口（「插件」页，`R-16`） | **done**（2026-11-04 用户指定入口位置、按豁免项直接实施 v0.10.0：host `Config` volatile schema + client `plugins.bundle.config` 卡片，写 profile 的 `config.projectParent`；host 48 / client 78 项断言；实机步骤见提案 §8） |
| [0010](0010-dsh-ui-style.md) | 面板 UI 统一为 DSH 风格（`R-17`） | **done**（2026-11-04 用户指定「参考 DSH UI 改前端风格」、按豁免项直接实施 v0.11.0：DSH 设计令牌 + 插件私有样式表 + `vibe-*` 类名；纯样式变更、零新增依赖，host 48 / client 78 项断言不变；实机走查步骤与样式预览见提案 §8 / §10） |
| [0011](0011-vibe-studio-title.md) | 主页页标题改为 Vibe Studio（`R-18`） | **done**（2026-11-04 用户指定「更改这个标题，显示为 Vibe Studio」、按豁免项直接实施 v0.11.1：主页 `h2.vibe-title` 文案「项目看板」→「Vibe Studio」，左栏入口仍「工作台」；纯文案变更，host 48 / client 78 项断言不变（标题改精确断言）；实机看主页页头即见） |
| [0012](0012-subtitle-vibe-coding.md) | 主页副标题改为 vibe coding 项目（`R-19`） | **done**（2026-11-04 用户指定「把下面的 DSH 插件 / Obsidian 插件项目 这些字改成 vibe coding 项目」、按豁免项直接实施 v0.11.2：主页 `p.vibe-subtitle` 文案改为「…由 Vibe Studio 管理的 vibe coding 项目。」；模板下拉 / 卡片 / 子页文案不变；纯文案变更，host 48 / client 78 项断言不变） |
| [0013](0013-session-handover.md) | 会话交接（执行结束创建独立会话 + 结构化交接 / 客户端跳转，`R-11`） | **done**（2026-11-05 用户「按你默认的执行吧」，选路径 A + §9 默认值并实施 v0.12.0：host 收尾创建 + 投递结构化交接（失败带阶段 / stderr / 日志尾）、client 自动跳转、缺服务降级不改判任务；host 54 / client 82 项断言；实机步骤见提案 §8） |
| [0014](0014-project-detail-page.md) | 项目详情子页（元信息 + 只读补齐差异预览，`R-12`） | **done**（2026-11-05 用户指定「接着做项目详情页吧」，按豁免项选路径 A 并实施 v0.13.0：主页卡片可点 → 详情子页只读展示 manifest 元信息 + 复用 `GET /project` 的 adopt 差异预览；host 零改动、路由仍 5 条、详情页不写盘（写盘仍在纳管子页确认补齐）；client 82 → 90 项 / host 54 项断言；实机步骤见提案 §8） |
| [0015](0015-merged-entry-and-settings-placeholder.md) | 入口合并（新建项目 / 纳管已有项目）+ 面板左下角设置占位（`R-20`） | **done**（2026-11-05 用户指定「合并两个按钮 + 左下角加设置占位」并用截图圈定位置，按豁免项选路径 A 并实施 v0.14.0：主页 / 空态只留「新建项目」，创建 / 纳管子页页头模式切换互达；工作台面板内容区左下角加「设置」占位按钮（`StudioFrame` 外壳 + 绝对定位，点击不打开内容、不占左栏座位）；host 零改动，client 90 → 94 项断言；实机步骤见提案 §8） |
| [0016](0016-capability-kernel-p0.md) | 多能力内核接缝与能力纵切（`R-21` / P0） | **done**（2026-11-05 实施 v0.15.0：用户选路径 **B** + 其余按默认：一次性落 kernel + canonical 命名空间 + operation 注册表 + 带前缀 jobId，旧 5 条 URL 长期 alias；按默认不做存储迁移 / 配置嵌套 / events·session 空模块；版本 0.15.0；host 61 / client 96 项断言，`pnpm check` 全绿） |
| [0017](0017-task-board-p1.md) | 任务看板 P1（第一个新能力，`R-22`） | **done**（2026-11-05 用户「开始实施」，选路径 A + A1 + 默认值并实施 v0.16.0：host `capabilities/tasks`（7 条 canonical 路由 / 本地 JSON 分域存储 / 活动审计 / 软删除 / revision 冲突）+ kernel `domainPathOf` / 路径校验 / 错误码；client 任务看板（5 默认列 / 抽屉 / 软删）+ 壳内「项目 / 任务」导航 + kernel `capabilities` / `theme` / `ui` 共享层；host 61 → 73 / client 96 → 122 项断言，`pnpm check` 全绿；实机待重启 GUI 后按提案 §8.4 验收） |
| [0018](0018-task-board-fill-height.md) | 任务看板拉满可用高度（`R-22` 布局修正，v0.16.1） | **done**（2026-11-05 用户截图指定「把看板拉长到蓝框位置」，按豁免项选路径 A 直接实施 v0.16.1：任务页 flex 高度链、列等高、`vibe-board-col-body` 列内独立滚动；纯布局变更，host / projects 零改动；client 探针 122 → 123 项，`pnpm check` 全绿；实机待重启 GUI 后看效果） |
| [0019](0019-task-drag-and-drop.md) | 任务卡拖拽改状态（`R-22` 交互修正，v0.16.2） | **done**（2026-11-05 用户截图指定「去掉状态下拉框、改成直接拖动修改状态」，按豁免项选路径 A 直接实施 v0.16.2：整卡原生 HTML5 拖拽、列放置高亮、drop 复用既有 move（revision / 409 重拉），抽屉状态下拉保留；纯 client 交互变更，host / 存储 / 路由零改动；client 探针 123 → 124 项，`pnpm check` 全绿；实机待重启 GUI 后验证手感） |
| [0020](0020-task-auto-dispatch.md) | 任务自动派单与复核回流（`R-26`） | **done**（2026-11-05 用户「按你默认的来」选路径 A + 默认值后「开始实施」，实施 v0.17.0：kernel `session.js` 会话桥 + tasks 调度器（就绪队列 / 并发上限默认 3 / 同项目互斥 / 失败退避 / 暂停 / 30s 对账 / `turn/end` 回流）/ 跟踪表 / 任务简报 / `handoff`·`dispatch` 两条 canonical 路由 / 配置 `autoDispatch`·`maxRunningSessions`；client 派单条 / 暂停 / 已派单 / 交给 DSH / 会话小节 / 5s 轮询；零数据迁移；host 73 → 88 / client 124 → 138 项断言，`pnpm check` 全绿；实机待重启 GUI 后按提案 §8.4 验收） |
| [0021](0021-task-panel-sidebar.md) | 任务独立左栏入口（`R-27`） | **done**（2026-11-05 用户「按默认」选路径 A + 默认值后「开始实施」，实施 v0.18.0：左栏「工作台 / 任务」两个 `sidebar.panellist` 入口 + 两个 `main` 面板，任务页独立成面板、工作台只留项目页面；`TasksPanel` / `PanelShell` / 能力 `panel` 归属 / 单能力隐藏导航 / 任务入口图标；host / 路由 / 存储零改动；client 探针 138 → 139，`pnpm check` 全绿；实机待重启 GUI 后按提案 §8 验收） |
| [0022](0022-project-workspace.md) | 项目工作台：概览 / 待办 / 差异 + AI 状态库与 `project-status` 技能（`R-28`） | **done**（2026-11-05 用户「你写R28提案吧」→ 写提案（路径 A / B / C / D 对比），随后「开工」→ 选路径 A + §9 默认值并实施 v0.19.0：host `model/status.js`（状态库只读）+ `model/todos.js`（待办单一聚合）+ `GET /projects/item` 增量字段（不新增路由）+ 组合根注入 `readTasks`；assets 内置技能 `project-status`；client `WorkspacePanel` 三 tab / 页面 id `workspace` / 纳管 `prefill` / 创建页默认勾选；host 探针 88 → 96、client 139 → 145，`pnpm check` 全绿；实机待重启 GUI 后按提案 §8 验收） |
| [0023](0023-workspace-single-page.md) | 工作台去掉页内 tab：单页 + 差异子页（`R-28` 修正，v0.19.1） | **done**（2026-11-05 用户截图指定「不要 tab、只有一个主页、待办直接显示、其它内容按钮跳转」，按豁免项写提案（路径 A / B / C 对比）并直接实施 v0.19.1：`WorkspacePanel` 改单页（状态 / 事实 / 待办同屏）+ `WorkspaceDiffPanel` 差异子页（页面 id `workspace-diff`，复用同一份 detail、切页不重复请求）；删 tab 样式；host / 契约 / 存储零改动；host 探针 96 项不变、client 探针 145 项（断言重排），`pnpm check` 全绿；实机待重启 GUI 后按提案 §8 验收） |
| [0024](0024-settings-page-diff.md) | 补齐差异移入设置页：设置按钮打开设置页（`R-28` 修正 2，v0.19.2） | **done**（2026-11-05 用户截图指定「补齐差异移到设置按钮点开的页面，不要在外面展示」，按豁免项写提案（路径 A / B / C 对比）并直接实施 v0.19.2：`PanelSettingsButton` 接 `onClick` → `settings` 设置页；主页删除补齐差异模块；`WorkspaceDiffPanel` → `WorkspaceSettingsPanel`（无项目提示 / 只读差异 + 去纳管 / 刷新 / 返回工作台，切页不重复请求）；host / 契约 / 存储零改动；host 探针 96 项不变、client 探针 146 项，`pnpm check` 全绿；实机待重启 GUI 后按提案 §8 验收） |

| [0027](0027-doc-gate-level-3.md) | 文档闸门级 3：豁免留痕 / 台账检索自测 / 详解覆盖棘轮（工程底座，不占 `R` 号） | **done**（2026-11-05 用户「接着做级3」指定本项，选路径 A 实施 **v0.22.0**：`--allow` 改为必须带理由 + 提交回溯审计（source-only 提交须留 `allow=<理由>`）；新增零依赖 `scripts/eval-modules.mjs` + `docs/modules/retrieval.json` 24 条用例，检索 hit@1 **24/24**（基线棘轮）；`detail` 文件存在性 + 条数棘轮；host / client / 路由 / 存储零改动，**无需重启 GUI**） |
| [0028](0028-project-module-graph.md) | 项目功能图：项目内台账 `.vibe-studio/modules.json` + 工作台渲染（`R-29` / B 阶段） | **done**（2026-11-05 用户「开始实现吧」；路径 Q1 = B 只读算覆盖率、Q2 / Q3 = A / A。v0.23.0 段一：只读解析 + 覆盖率扫描 + `GET /projects/item` 增量字段 + 技能 `project-modules`（host 96 → 104）；v0.23.1 段二：功能图页 `modules` + 工作台入口 + 三态降级（client 146 → 156）；实机待重启 GUI 后按 §8 验收） |
| [0029](0029-project-skill-install-state.md) | 项目工作台的技能安装判定：按项目落点里的副本判断「装没装」（`R-28` 修正，v0.23.7） | **done**（2026-11-05 用户截图指出「技能已经安装了」但工作台仍报缺失 → 按推荐路径 A 直接修复（豁免）：host `model/skills.js` 新增 `detectInstalledSkills`，`GET /projects/item` 增量返回 `skillsState`（不新增路由），client 只在确实没有副本时提示补齐、扫描失败 / 未纳管按「未知」不提示；manifest 声明与副本分开看，演示项目的 `vibe-studio.json` 同步声明；host 105 → 106 / client 160 → 161 断言，`pnpm check` 全绿；实机待重启 GUI 后验收） |
| [0026](0026-doc-gate-level-2.md) | 文档闸门级 2 + 头部流水迁移（工程底座，不占 `R` 号） | **done**（2026-11-05 用户「你按顺序开始吧」指定本项，选路径 A 实施 **v0.21.0**：check-docs 新增提案状态一致 / 能力精确配对 / 易变计数禁令三检查（五件事 → 八件事）、`HEADER_FLOW_BUDGET` 四份统一到目标 5、AGENTS 头部 26 行诵读退役；build-modules 新增 `entry` 归属 / `constraints` 可解析 / `full` 完备性三条不变量；流水迁移净 -205 行；host / client / 路由 / 存储零改动，**无需重启 GUI**） |
| [0025](0025-module-ledger-and-doc-gates.md) | 功能台账与文档闸门收紧（开发循环第二步，工程底座不占 `R` 号） | **done**（2026-11-05 用户「按你默认来」选段一 C + C′、段二 B 级 1，实施 **v0.20.0**：台账 27 条单元（8 full / 19 stub）+ `build-modules.mjs --check` 文件全覆盖 + 头部流水棘轮（偏差：上限改基线棘轮）；host / client / 路由 / 存储零改动，`pnpm check` 全绿，级 2 暂缓） |

| [0030](0030-adopt-preview-display-name.md) | 纳管预览带上显示名称：修复填了「显示名称」必 `PLAN_STALE`（`R-30`，v0.23.8） | **done**（2026-11-06 用户「按A修复吧」→ 路径 A：`GET /projects/item` 增加只读查询参数 `displayName`，client 预览带上表单值，预览与 apply 入参逐项对齐；摘要算法 / `PLAN_STALE` 护栏 / 路由集合（仍 5 条）不变；探针补同口径回归；`pnpm check` 全绿；实机待重启 GUI 后按提案 §8 验收） |
| [0031](0031-conflict-overwrite.md) | 内容冲突提示与覆盖授权（`R-31`） | **done**（2026-11-06 用户「A，其余按默认」→ 路径 A + 默认值，实施 **v0.24.0**：host 只读比对 / `conflict` 事实 / `overwrite` 白名单 / 摘要护栏 / 符号链接不写穿；client「内容不一致（K）」逐项勾选 + 设置页只读标记；默认行为不变；host 120 / client 169 项断言，`pnpm check` 全绿；实机待重启 GUI 后按提案 §8 验收） |
| [0032](0032-forge-integration.md) | forge 套装接入（变更请求状态 / worktree，`R-32`） | **draft**（2026-11-06 用户「暂时还不做，先写提案」→ 三条接入深度 A 只读状态 / A+C 任务↔变更请求 / A+C+B 派单进 worktree 待选路；本轮只出提案，未动 `src/`） |
| [0033](0033-todo-quick-add.md) | 工作台「新建待办」快捷录入（绑定当前项目，`R-33`） | **done**（2026-11-06 用户选「A」→ 路径 A + 默认值，实施 **v0.25.0**：待办块「＋ 新建待办」行内录标题 → 组合根注入 `onCreateTodo` 复用 tasks create 建 backlog 任务（当前项目路径 + clientToken）→ 成功重拉；host 聚合增补 backlog 排序 / `counts.todo` / 上限 20 条 + `hidden`；不写项目目录、不新增路由、backlog 不进派单队列；host 121 / client 170 项断言，`pnpm check` 全绿；实机需重启该 profile 的 GUI（host 读面改了）） |
| [0034](0034-mcp-management.md) | 按项目分配 MCP：项目白名单 + 会话级工具可见性过滤（`R-34`） | **done**（2026-11-06 用户「为插件添加一个 mcp 管理的功能，方便为不同的项目配置不同的 mcp」→ 计划模式调研后选路径 A：项目内 `.vibe-studio/mcp.json` 白名单 + 工作台设置页 + `agent/created` 时 `tools.restrict`/`guard` 收窄 MCP 工具；路径 B 会话级动态挂载（需 INV-4 例外）/ C profile 级管理台 对比；用户「按推荐来」→ §9 四项默认值确认并实施 **v0.26.0**；host 137 / client 184 项断言，`pnpm check` 全绿；实机待重启 GUI 后验收） |
| [0035](0035-todo-task-projection.md) | 工作台「待办」改为任务投影（单一事实源 = 任务库，`R-35`） | **done**（2026-11-06 用户原话「工作台的待办是任务工具的延伸，而不是并列」→ 计划模式给出 A / B / C 三条路径，用户拍板 A + 三项：①决策 / 差异不进待办 ②加副标题 ③保留 review / ready；实施 **v0.27.0**：host `buildProjectTodos({ taskList })` 只产任务、`counts` 收窄为 todo / review / ready、`todosOf(target)` 不再吃 status / plan；client `normalizeProjectTodos` 只认 `kind:'task'`（旧 host 多给的 decision / diff 丢弃）、空态与 badge 改「本项目任务」口径、新增 `.vibe-ws-block-sub` 副标题；host 137 / client 184 项断言，`pnpm check` 全绿；实机需重启该 profile 的 GUI（host 读面形状收窄）） |
| [0036](0036-workspace-task-actions.md) | 工作台待办行内动作：改任务内容 + 转就绪（`R-36`） | **done**（2026-11-06 用户「A，按推荐来」→ 路径 A + §6 六项默认值：待办条目增量 `revision` + 组合根注入 readTodo / saveTodo / moveTodo；行内编辑标题 / 正文（只提交变化字段）+ 转就绪二次确认后走 tasks move；409 统一「已刷新且草稿不合并」；实施 **v0.28.0**，host 138 / client 190 项断言，`pnpm check` 全绿；实机需重启该 profile 的 GUI） |
| [0037](0037-ui-sketch-editor.md) | 界面示意图（ui-sketch 编辑器 + 只读渲染，`R-37`） | **done**（2026-11-10 用户「A」→ 路径 A 两段式：A1 抽 `sketch-core` + standalone 编辑器验手感（不碰 `src/`，验收后删除）；用户「其余按默认」批准 INV-5 新例外 + D40 与 §9 八项默认值；随后「可以，暂时没什么问题，先按当前的方案开工」→ A2 落 **v0.29.0**：`sketches` capability（host 3 条 canonical 路由 + 项目内 `.vibe-studio/sketch/**` 原子写 / digest / 上限；client 契约 + 投影 + 编辑 + 差异 + 编辑会话 + 画布 / 调色板 / 画面栏 / 检查器 / 页壳）、D38 功能级工作台二级页、拖动期间屏蔽文字选中；host 151 / client 204 项断言，`pnpm check` 全绿；格式文档见 [sketches.md](../sketches.md)） |
| [0038](0038-project-sketch-skill.md) | 界面示意图技能 `project-sketch`（内容资产，`R-38`） | **done**（2026-11-10 用户「A」+「按默认」→ 路径 A + 五项默认值；资产 `src/assets/skills/project-sketch/`（`SKILL.md` + `references/format.md`）+ catalog 一行 + 本仓同源副本 + host 探针 2 条断言；实施 **v0.30.0**，零 host / client 代码改动，`pnpm check` 全绿；实机无需重启（刷新页面即可）） |
| [0039](0039-sketch-element-model.md) | 界面示意图元素模型重构：原语 + 变体 + 语义标签 + 布局意图（`R-40`） | **done**（2026-11-10 用户「A」+「按默认，开工」→ 路径 A + §9 五项默认值，实施 **v0.32.0**：新增 `model/sketch-elements.js` 注册表（11 原语 / 变体 / 24 个语义标签 / 6 个常用组合），`ui-sketch/v2` 硬切（v1 文档报旧格式、演示草图一次性迁移），调色板 51 chip → 11 原语 + 组合，检查器按原语给字段，布局补 `align/gap/justify/fill`（fill = 元素占满、spacer / justify:between = Spacer），帮助弹窗由注册表派生；host 零改动；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**；**v0.32.1 修补**：host 信封 `format` 未随契约升 v2 导致保存全 400，已改 host 常量 + 补跨半身同值断言与「v1 写面 400」用例） |
| [0040](0040-screen-slot-element.md) | 界面示意图画面插槽：`screen` 原语 + `switch` 动作（元素内嵌另一屏、由其他组件切换，`R-41`） | **done**（2026-11-11 用户「我还想添加一个组件，用来显示其他的画面，可以通过其他组件切换显示的画面」→ 计划模式给出 A / B / C 三条路径，用户「就A1吧」= 路径 A + A1 范围（只读内嵌、最多 2 层、预览可切换、内嵌内容不可交互），「按默认，开工」确认 §9 七项默认值；实施 **v0.33.0**：第 12 个原语 `screen`（outlet / tabs / card）+ `do:"switch"`（`target` 画面 + `into` 插槽）、渲染内嵌只读子树（成环 / 第 2 层 / 悬空 / 未选一律占位卡）、预览切换走纯函数 `applySketchSlotSwitch`、检查器 screen/into 下拉、图层树标目标屏、压缩树 `screen=` 与 `switch(…, into=…)`；host 零改动；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**） |

| [0041](0041-inspector-hint-first.md) | 检查器以 hint 为主入口 + 可折叠分组（`R-46`） | **done**（v0.34.2：hint 主入口 + 「复制这条给 AI」+ 五个默认折叠分组；字段与契约零改动）（2026-11-11 计划模式：用户画了新的工作台界面草图并认可结构 → 按右栏批注登记；三条路径 A 重排 + 折叠 / B 两段式弹窗 / C 只挪 hint 待选路；字段与契约零改动） |
| [0042](0042-merge-size-and-fill.md) | 尺寸与弹性合并为单值 `layout.sizing`，格式升 `ui-sketch/v3`（`R-47`） | **done**（v0.34.1：`layout.sizing` 单值八档 + `ui-sketch/v3` 硬切 + 两份草图迁移；host 只改信封常量）（2026-11-11 计划模式：用户批注「size 和 fill 改成一个元素只选一个」→ 四条路径 A v3 单字段 / B v2 内兼容 / C 只改 UI / D 不做待选路；含旧→新映射表、两份草图迁移口径与 v0.32.1 常量同变更教训） |
| [0043](0043-sketch-left-tabs.md) | 示意图左栏改为「画面 / 元素树 / 组件库」三页签（`R-48`） | **done**（v0.34.0：三页签 + 条件渲染 + 计数徽标；`leftTab` 进编辑会话；契约 / host 零改动）（2026-11-11 计划模式：用户批注「三个并行用 tab 栏切换」→ 三条路径 A 条件渲染 / B CSS 显隐 / C 竖向图标栏待选路；契约与 host 零改动） |> 索引只登记提案，不登记 [模板](template.md)。
| [0044](0044-sketch-topbar-consolidation.md) | 示意图顶栏收敛：草图切换下拉 + 复制位置 + 「⋯」收纳（`R-49`） | **done**（v0.35.0：切换器 + 复制 / 保存 / 预览 toggle / ⋯；「← 清单」收进下拉、编辑-预览分段合并；契约 / host 零改动）（2026-11-11 用户「做顶栏收敛」直接按路径 A 实施；切换器枚举本项目草图 + 新建 + 回清单，复制内容为 `.vibe-studio/sketch/<id>.json` 绝对路径；菜单态进编辑会话、Esc 与点外面收起） |
| [0045](0045-sketch-canvas-fit.md) | 示意图画布按可用宽度整体缩放（`R-50`） | **done**（v0.36.0：`sketchCanvasFit` + 世界层 `zoom` + 实测系数换算；宽了保持 1:1）（2026-11-11 实机反馈「画布底部有横向滚动条」→ 三条路径 A 整体缩放 / B 只修最小宽度 / C 两栏折叠，用户选 A；含 popover 定位与插入线的视觉→布局换算口径） |
| [0046](0046-sketch-panel-seat.md) | 示意图独立左栏入口「UI/UX」+ 面板级文件选中器（`R-51`） | **done**（v0.37.0：第三对 `sidebar.panellist` / `main` 座位；`sketches` 能力升模式级；`app.js` 新增 `SketchesPanel`（模块级项目记忆 + 自动打开上次草图）；顶栏 / 清单页头共用两级选中器（项目 / 本项目草图，打开即重读清单）；未保存切换就地确认 + 跨面板草稿缓存恢复；移除工作台旧按钮；契约 / host / 路由零改动）（2026-11-11 计划模式：用户在 GUI 里批注「入口改独立左栏 + 选中器直接换草图」→ 三条路径 A 共享当前项目 / **B 项目独立记忆（用户选）** / C 不拆座位；同轮拍板入口叫「UI/UX」、未保存二次确认 + 跨面板恢复、同步更新设计草图 `sketch-1.json`；随后用户「开始实现」→ 按路径 B 落地） |
| [0047](0047-window-top-clearance.md) | macOS 桌面端窗口顶带避让：插件主面板顶部不再压红绿灯 / 原生按钮（`R-52`） | **done**（v0.37.1：`.vibe-shell` 在 `html[data-platform='darwin']` 下 `box-sizing: border-box` + `padding-top: var(--dsh-frame-top-clearance, 0px)`；Web / Windows 不变；探针补变量 / 不写死像素 / 外壳类名断言）（2026-11-11 实机反馈「左栏收起时插件面板会和 dsh 原生按钮重叠」→ 三条路径 A 外壳统一顶带内边距 / B 只给顶栏做 leading 避让 + 拖拽行 / C 改宿主；用户当轮指定修 BUG、按 AGENTS §2.9 豁免，直接取 A；DSH 契约 `--dsh-frame-top-clearance` 48px、全屏不收回，`--dsh-frame-leading-clearance` 只在内容抵达左上角时才需要，本方案让内容离开该角） |
| [0048](0048-project-diagnose-skill.md) | 项目诊断技能 `project-diagnose`（内容资产，挂 `dsh-plugin`）：结构 / 源码与文档一致性 / 功能耦合三维体检，耦合偏高时产出解耦提案（`R-53`） | **done**（v0.38.0：`SKILL.md` + `references/checks.md` + `references/report-template.md` + 零依赖只读扫描器 `scripts/diagnose.mjs`；catalog 一行 + 本仓同源副本 + host 探针 2 组断言；计分总评 M1/M2 各 3 分、M3 每条 1、M4 2 分，≥ 3 分强制解耦提案，`file-layer` / 文档不一致 / 涟漪半径不计分；首跑校准：依赖方向 0 违规、复现 5 类文档腐化、耦合 4 分（kernel 词表 2 + 组合根 2）；`pnpm check` 全绿；**实机无需重启**）（2026-11-11 计划模式：三路只读审计 → 用户选路径 A「内容资产技能 + 本仓副本」+ 只带只读扫描器补闸门盲区 + 腐化另记；同日「开始实现吧」） |
| [0049](0049-project-audit.md) | 首次实跑项目诊断：结构 / 源码与文档一致性 / 功能耦合分级报告（`R-53`） | **done**（2026-11-11 体检：总评**解耦热点 4 分**（M3 kernel 词表 2 + M4 组合根 2）；依赖方向 0 违规；复现 8 处文档腐化（另记未修）；既有闸门全绿；纯文档、零源码改动） |
| [0050](0050-decoupling.md) | 解耦两个热点：kernel 词表外置 + 组合根业务下沉（`R-54`） | **done**（v0.39.0：A3 先行安全网「能力错误码 → 状态 / 用户提示」两探针钉死；A1 host `kernel/http.js` 只留通用码 + 能力 `registerErrorStatus` 自述（projects / tasks 码表回各自 `index.js`），client `kernel/api.js` 同理（`registerErrorHints` + 能力 `constants.js`）+ 跨半身同值断言；B1 `sketches` 面板记忆 / 自动打开下沉 `viewmodel/use-sketch-panel.js`、`__internals` 外移 `app-probe.js`（`app.js` 869 → 497 行）；行为零变化，`diagnose.mjs` 复跑 0 分，`pnpm check` 全绿；**实机需重启该 profile 的 GUI**）（2026-11-12 用户「按你推荐的来」= 路径 A1 + B1 + A3 先行） |

## 状态机

```
draft（待批准） ──► approved（已批准，执行中） ──► done（已实施并验证）
       │
       └──► rejected（用户否掉，附理由）
```

- 状态写在提案 frontmatter 的 `status`，并在本表同步。
- 批准后开工前填 `approved` 日期；实施完补「实施记录」并改 `done`。
- 批准后选定路径若实质变化：追加「变更记录」、退回 `draft` 重新确认。
- 暂缓的需求留在 roadmap 标 `⏸`，提案状态改 `rejected`（附「暂缓理由」），不删除文件。

## 不需要提案的改动

- 只改文档 / 注释 / 格式；
- 用户当轮已明确指定要改的具体项（视为已批准；属于用户需求的，仍在 roadmap 留行并补提案记录）；
- 单纯重建产物（当前无构建链；接入后按「不改源码的产物重建」豁免）。

## 写作要求

- 说清楚「改哪个文件、改什么行为、怎么验证、失败怎么退」；
- 实现路径必须 ≥ 2 条，给对比并标明推荐 / 不推荐的理由；
- §3 必须做**约束自检**（对照 mainline INV-1 ~ INV-9 与红线 R-A ~ R-J）；
- 验证写**可判定的验收标准**（命令 + 预期输出 / 实机步骤 + 预期现象），不写「应该没问题」；
- 不确定的点单独列进「需要你拍板」，不要混在正文里；
- 涉及界面变化时附上选座结论（slot / 入口位置），并链接上级 `docs/dsh-ui-render-tree.md` 的依据。
