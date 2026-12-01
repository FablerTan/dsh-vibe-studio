# 变更提案（改代码前必须写）

本目录存放**会改变运行行为的改动**的提案。硬规则见 [AGENTS.md](../../AGENTS.md) §2 第 9 条：

> 会改变运行行为的改动：先在 [docs/roadmap.md](../roadmap.md) 登记 `R-<n>`，
> 再在这里写提案（含 ≥ 2 条实现路径对比）→ 用户选路并确认（`status: approved`）→
> 再严格按提案执行。

每份提案同时对应 roadmap 的 `R-<n>` 和本目录的 `NNNN`，两处互相引用；**选路前不要改代码**。
写提案前先对照 [mainline.md](../mainline.md) 的硬约束（INV）与走偏红线自检，
并在提案 §3「约束自检」里写明满足 / 触及了哪条。

## 本文件的分工（只做索引）

- **本文件只回答**「有哪些提案、各自什么状态」。**不写实施叙事**：路径取舍、用户原话、断言条数、
  实机验收步骤全部只在提案正文里；某个需求何时落地看 §2 索引行的状态 + [roadmap.md](../roadmap.md)。
- **提案状态只写两处**：提案 frontmatter 的 `status` + 本文件索引行——两处说法不许漂（`check-docs` 会核对）。
- **需求状态只写** [roadmap.md](../roadmap.md)（活跃）与 [roadmap-archive.md](../roadmap-archive.md)（已交付），
  本文件不维护需求状态。

## 当前档位

- 当前版本 **v0.104.2**（见 [README 版本历史](../../README.md#版本历史)；完整流水见 [docs/changelog.md](../changelog.md)）。
- **活跃提案**：[0032](0032-forge-integration.md)（`approved`）、[0064](0064-vibe-studio-ui-redraw.md)（`draft`）、[0082](0082-project-drag-to-todo.md)（`approved`）、[0083](0083-remote-mobile-gateway.md)（`approved`）、[0084](0084-xcode-app-template.md)（`approved`）、[0085](0085-xcode-dev-loop-skills.md)（`approved`）、[0089](0089-plan-skill-split.md)（`approved`）、[0097](0097-ui-canvas-immersive-workspace.md)（`approved`）、[0099](0099-ui-single-file-scenes.md)（`approved`）、[0102](0102-desk-pet.md)（`draft`）、[0103](0103-content-asset-root.md)（`approved`）、[0104](0104-config-sessions.md)（`done`）、[0105](0105-skills-library.md)（`done`）、[0106](0106-skill-writeback-gate.md)（`done`）、[0107](0107-skill-writeback-git-hook.md)（`done`）、[0108](0108-skill-target-any-dir.md)（`approved`）、[0109](0109-prompt-only-skill-writeback.md)（`approved`）、[0110](0110-skill-tool-output-schema.md)（`approved`）、[0111](0111-skill-record-local-date.md)（`approved`）。
- 其余提案均已 `done`；[0001](0001-host-endpoints-and-job-runner.md) 为 `rejected`（用户 2026-11-04 暂缓，
  文件保留作历史记录，数据面设计已由 [0002](0002-project-anchor-and-scaffold-engine.md) 取代）。

## 索引

> 新增提案在表末补一行；**编号递增、不复用、不删除**（被否也保留，状态改 `rejected`）。
> 「工程底座」= 纪律 / 工具链本身的改动，不占 `R` 号。

| 编号 | 提案 | 状态 |
|---|---|---|
| [0001](0001-host-endpoints-and-job-runner.md) | host 四端点契约 + 任务运行器（`R-1`） | **rejected**（⏸ 暂缓，数据面由 0002 取代） |
| [0002](0002-project-anchor-and-scaffold-engine.md) | 项目锚点 + 脚手架引擎 + 数据面（`R-2` / `R-5` / `R-6` / `R-7`） | **done**（v0.4.0） |
| [0003](0003-home-dashboard.md) | 主页看板 + 两个入口（`R-8`） | **done**（v0.5.0） |
| [0004](0004-create-page.md) | 创建子页（`R-9`） | **done**（v0.6.0） |
| [0005](0005-adopt-page.md) | 纳管子页（`R-10`） | **done**（v0.7.0） |
| [0006](0006-recent-projects.md) | 最近项目回退发现（`R-15`） | **done**（v0.7.1） |
| [0007](0007-multi-template-engine.md) | 多模板引擎与 Obsidian 插件模板（`R-3`） | **done**（v0.8.0） |
| [0008](0008-skills-catalog.md) | skills catalog 与创建 / 纳管接入（`R-4`） | **done**（v0.9.0） |
| [0009](0009-project-parent-entry.md) | `projectParent` 配置入口（`R-16`） | **done**（v0.10.0） |
| [0010](0010-dsh-ui-style.md) | 面板 UI 统一为 DSH 风格（`R-17`） | **done**（v0.11.0） |
| [0011](0011-vibe-studio-title.md) | 主页页标题改为 Vibe Studio（`R-18`） | **done**（v0.11.1） |
| [0012](0012-subtitle-vibe-coding.md) | 主页副标题改为 vibe coding 项目（`R-19`） | **done**（v0.11.2） |
| [0013](0013-session-handover.md) | 会话交接（`R-11`） | **done**（v0.12.0） |
| [0014](0014-project-detail-page.md) | 项目详情子页（`R-12`） | **done**（v0.13.0） |
| [0015](0015-merged-entry-and-settings-placeholder.md) | 入口合并 + 面板左下角设置占位（`R-20`） | **done**（v0.14.0） |
| [0016](0016-capability-kernel-p0.md) | 多能力内核接缝与能力纵切（`R-21`） | **done**（v0.15.0） |
| [0017](0017-task-board-p1.md) | 任务看板 P1（`R-22`） | **done**（v0.16.0） |
| [0018](0018-task-board-fill-height.md) | 任务看板拉满可用高度（`R-22` 修正） | **done**（v0.16.1） |
| [0019](0019-task-drag-and-drop.md) | 任务卡拖拽改状态（`R-22` 修正） | **done**（v0.16.2） |
| [0020](0020-task-auto-dispatch.md) | 任务自动派单与复核回流（`R-26`） | **done**（v0.17.0） |
| [0021](0021-task-panel-sidebar.md) | 任务独立左栏入口（`R-27`） | **done**（v0.18.0） |
| [0022](0022-project-workspace.md) | 项目工作台（`R-28`） | **done**（v0.19.0） |
| [0023](0023-workspace-single-page.md) | 工作台去掉页内 tab（`R-28` 修正） | **done**（v0.19.1） |
| [0024](0024-settings-page-diff.md) | 补齐差异移入设置页（`R-28` 修正 2） | **done**（v0.19.2） |
| [0025](0025-module-ledger-and-doc-gates.md) | 功能台账与文档闸门收紧（工程底座） | **done**（v0.20.0） |
| [0026](0026-doc-gate-level-2.md) | 文档闸门级 2 + 头部流水迁移（工程底座） | **done**（v0.21.0） |
| [0027](0027-doc-gate-level-3.md) | 文档闸门级 3：豁免留痕 / 检索自测 / 详解棘轮（工程底座） | **done**（v0.22.0） |
| [0028](0028-project-module-graph.md) | 项目功能图：项目内台账 + 工作台渲染（`R-29`） | **done**（v0.23.0 / v0.23.1） |
| [0029](0029-project-skill-install-state.md) | 技能安装判定按项目落点副本（`R-28` 修正） | **done**（v0.23.7） |
| [0030](0030-adopt-preview-display-name.md) | 纳管预览带上显示名称（`R-30`） | **done**（v0.23.8） |
| [0031](0031-conflict-overwrite.md) | 内容冲突提示与覆盖授权（`R-31`） | **done**（v0.24.0） |
| [0032](0032-forge-integration.md) | forge 套装接入：B 段 = 派单进 worktree + 手动合并 + 回收（`R-32`） | **approved**（2026-11-15 批准；v0.63.0 实施） |
| [0033](0033-todo-quick-add.md) | 工作台「新建待办」快捷录入（`R-33`） | **done**（v0.25.0） |
| [0034](0034-mcp-management.md) | 按项目分配 MCP：白名单 + 会话级可见性过滤（`R-34`） | **done**（v0.26.0） |
| [0035](0035-todo-task-projection.md) | 工作台「待办」改为任务投影（`R-35`） | **done**（v0.27.0） |
| [0036](0036-workspace-task-actions.md) | 待办行内动作：改内容 + 转就绪（`R-36`） | **done**（v0.28.0） |
| [0037](0037-ui-sketch-editor.md) | 界面示意图：编辑器 + 只读渲染（`R-37`） | **done**（v0.29.0） |
| [0038](0038-project-sketch-skill.md) | 界面示意图技能 `project-sketch`（`R-38`） | **done**（v0.30.0） |
| [0039](0039-sketch-element-model.md) | 元素模型重构：原语 + 变体 + 布局意图（`R-40`） | **done**（v0.32.0；v0.32.1 修补信封常量） |
| [0040](0040-screen-slot-element.md) | 画面插槽：`screen` 原语 + `switch` 动作（`R-41`） | **done**（v0.33.0） |
| [0041](0041-inspector-hint-first.md) | 检查器以 hint 为主入口 + 折叠分组（`R-46`） | **done**（v0.34.2） |
| [0042](0042-merge-size-and-fill.md) | 尺寸与弹性合并为 `layout.sizing`（`R-47`） | **done**（v0.34.1） |
| [0043](0043-sketch-left-tabs.md) | 示意图左栏改为三页签（`R-48`） | **done**（v0.34.0） |
| [0044](0044-sketch-topbar-consolidation.md) | 示意图顶栏收敛：切换器 + 复制 / 保存 / 预览 / ⋯（`R-49`） | **done**（v0.35.0） |
| [0045](0045-sketch-canvas-fit.md) | 画布按可用宽度整体缩放（`R-50`） | **done**（v0.36.0；v0.36.1 角标溢出补丁） |
| [0046](0046-sketch-panel-seat.md) | 示意图独立左栏入口「UI/UX」+ 面板级选中器（`R-51`） | **done**（v0.37.0） |
| [0047](0047-window-top-clearance.md) | macOS 桌面端窗口顶带避让（`R-52`） | **done**（v0.37.1） |
| [0048](0048-project-diagnose-skill.md) | 项目诊断技能 `project-diagnose`（`R-53`） | **done**（v0.38.0） |
| [0049](0049-project-audit.md) | 项目诊断报告：首次实跑（`R-53`） | **done**（纯文档，2026-11-11） |
| [0050](0050-decoupling.md) | 解耦两个热点：kernel 词表外置 + 组合根业务下沉（`R-54`） | **done**（v0.39.0） |
| [0051](0051-doc-structure.md) | 文档结构重整：需求池移档 + 混合文件瘦身 + 文档体量棘轮（`R-55`） | **done**（v0.40.0） |
| [0052](0052-archive-split.md) | 档案外移：版本历史 → `docs/changelog.md`、决策表 → `docs/decisions.md`（`R-56`） | **done**（v0.41.0） |
| [0053](0053-sketches-view-split.md) | `sketches` 的 View 按职责拆分（结构迁移批次 3，`R-57`） | **done**（v0.42.0） |
| [0054](0054-dsh-template-docs-and-check.md) | 新建 dsh 插件项目：文档骨架 + 真闸门（`R-58`） | **done**（v0.42.2） |
| [0055](0055-html-ui-canvas.md) | 界面示意图反转：HTML 真源 + 元素树标注（`R-59`） | **done**（v0.44.0） |
| [0056](0056-rightbar-ui-canvas.md) | UI/UX 工具迁入右栏 tab：与会话同屏的伴随画布（`R-60`） | **done**（v0.45.0） |
| [0057](0057-canvas-full-preview.md) | 画布预览的整页缩放 + 一键浮窗（`R-61`） | **done**（v0.46.0） |
| [0058](0058-canvas-adaptive-layout.md) | 画布摆放跟随页面比例（竖状 A/B 态 · 横状不变 · 去浮窗按钮）（`R-62`） | **done**（v0.47.0） |
| [0059](0059-canvas-toast.md) | 画布瞬时提示改浮层 toast（不占文档流）（`R-63`） | **done**（v0.48.0） |
| [0060](0060-skills-via-provider.md) | 技能改由插件直接发放（provider 取代复制进项目）（`R-64`） | **done**（v0.49.0） |
| [0061](0061-plan-mode-phases.md) | 计划模式三阶段：需求对齐（前端 → 后端 → 影响面）→ 成文（`R-65`） | **done**（v0.50.0） |
| [0062](0062-project-ui-design-baseline.md) | `project-ui` 视觉基线：HIG 提炼成原则 / 硬指标 / 角色表（`R-66`） | **done**（v0.51.0，路径 A） |
| [0063](0063-ui-review-and-pitfalls.md) | 交互细节评审 + 事故坑库：行为/状态追问清单 + 可增长的坑条目（`R-68`） | **done**（v0.52.0，路径 B） |
| [0064](0064-vibe-studio-ui-redraw.md) | 工作台 6 页自举重画：页面稿 → 画布标注 → 档位归位（`R-67`） | **draft**（等你选路） |
| [0065](0065-canvas-notices-in-panel.md) | 画布状态提示移入面板（不再推动预览）+ 加载中不误报（`R-69`） | **done**（v0.53.0，路径 A） |
| [0066](0066-workbench-aggregate-home.md) | 工作台合成单页：跨项目待办 + 运行中会话，子页收成弹层（`R-70`） | **done**（v0.54.0，路径 A） |
| [0067](0067-task-board-dialog.md) | 任务管理以弹层回归：原五列看板复活，不占左栏座位（`R-71`） | **done**（v0.55.0，路径 A） |
| [0068](0068-annotation-send-to-session.md) | UI/UX 标注一键发送到当前会话（`R-72`） | **done**（v0.56.0，路径 A） |
| [0069](0069-canvas-focus-mode.md) | 画布聚焦：选中父元素后预览只渲染它（`R-73`） | **done**（v0.57.1，路径 A + 标注收口） |
| [0070](0070-home-todo-detail-overlay.md) | 点主页待办 → 任务详情弹层（复用看板右侧抽屉，主页编辑器退役）（`R-74`） | **done**（v0.58.0，路径 A） |
| [0071](0071-settings-entry-into-project-detail.md) | 面板左下角「设置」浮动按钮退役，入口搬进项目详情动作区（`R-75`） | **done**（v0.59.0，路径 A） |
| [0072](0072-ui-ux-project-home.md) | UI/UX 项目主页：项目只跟会话 cwd、全部页面升为落点、主页删除页面（`R-76`） | **done**（v0.60.0，路径 A） |
| [0073](0073-annotation-mentions.md) | 标注输入里的 `/` 技能检索与 `@` 页面检索（`R-77`） | **done**（v0.64.0，路径 A） |
| [0074](0074-mention-popover.md) | 标注检索菜单改悬浮层：贴触发符号弹出（`R-78`） | **done**（v0.65.0，路径 A；v0.65.2 默认朝上） |
| [0075](0075-mention-reuse-task-body.md) | 检索交互抽成 kernel 模块，任务详情正文接入 `/` 技能检索（`R-79`） | **done**（v0.66.0，路径 A） |
| [0076](0076-workbench-session-row.md) | 工作台运行中会话行：会话名 + 官方状态点 + 时间线进度条（`R-80`） | **done**（v0.67.0，路径 A；用户当轮指定具体项） |
| [0077](0077-parallel-branch-workflow.md) | 分支任务并行下的账本写入冲突治理：分片 + 生成 + 合并点编号（工程底座） | **done**（v0.68.0） |
| [0078](0078-plugin-merge-integration.md) | 插件侧接入分支工作流：工作树简报补纪律 + 合并成功后自动集成（工作区写，不自动提交，`R-81`） | **done**（v0.70.0） |
| [0079](0079-mention-trigger-anchor.md) | `/` 检索触发边界对齐 DSH 官方 composer（行首 / 空白 / 标点后），任务正文下拉改贴 `/` 弹出，预选行高亮可见（R-82） | **done** |
| [0080](0080-merge-integrate-commit.md) | 合并 + 集成成功后自动提交集成产物（默认开、插件页可关；连续合并不再被脏工作区挡住，`R-83`） | **done**（v0.71.0） |
| [0081](0081-ui-canvas-worktree-session.md) | UI/UX 画布的项目改跟会话的**实际工作目录**（workingDirectory 投影），工作树派单会话不再停留在源检出（R-85） | **done** |
| [0082](0082-project-drag-to-todo.md) | 工作台把项目卡拖到待办区即打开新建任务弹层并自动关联该项目；拖动期间待办区变成居中投放区 | **approved** |
| [0083](0083-remote-mobile-gateway.md) | 局域网只读远程网关 + 原生 iOS 工作台（配对 / 设备 token / 窄 API，`R-25`） | **approved**（实施中；协议见 [remote-protocol.md](../remote-protocol.md)） |
| [0084](0084-xcode-app-template.md) | 新增 Xcode App 模板（`xcode-app`）+ `project-status` / `project-modules` / `project-ui` / `hci-design` 映射；Xcode 先建项目，插件「纳管」接入工作流（R-86） | **approved**（v0.76.0） |
| [0085](0085-xcode-dev-loop-skills.md) | 通用化 `vibe-studio-plan` / `ship` / `docs` 并挂 `xcode-app`；补 `docs/` 骨架；新增 `xcode-dev-loop`（构建 / 测试 / 模拟器 / 截图 / AX 快照）；`modules` 不通用化（R-87） | **approved**（v0.77.0） |
| [0086](0086-agent-todo-tools.md) | AI 发布待办：`vibe-studio.json` 的 `related` 关联声明 + `vibe_todo_publish` / `vibe_todo_list`；只写任务库、默认进就绪队列复用自动派单（`R-88`） | **done**（v0.78.0） |
| [0087](0087-project-scoped-task-store.md) | 任务库下沉到被管理项目的 .vibe-studio/tasks.v1.json，无归属任务落机器级收件库，旧库一次性迁移 | **rejected** |
| [0088](0088-pre-commit-hook-branch-aware.md) | 提交前钩子感知 linked worktree 改跑 check:branch，钩子正文落进 dsh-plugin 模板资产；文档闸门按 git-common-dir 推导上级仓根 | **done**（v0.80.0） |
| [0089](0089-plan-skill-split.md) | 把 vibe-studio-plan 拆成「计划模式壳 + 提案流程」两个主题技能，落位判据下沉 references/placement.md，P3 工作技能上限放宽到 5 | **approved** |
| [0090](0090-project-skill-copies.md) | 技能回到「插件复制进项目 + 面板管理」：副本即事实、退役直发 provider、基础技能带版本，项目改动标 `<项目 id>+<基线版本>`（`R-91`） | **done**（v0.82.0） |
| [0091](0091-ui-page-hierarchy.md) | UI/UX 页面目录按入口分级：主页渲染「入口 → 子页」树，`sketch/index.json` 声明 parents、插件只读（`R-92`） | **done**（v0.83.0） |
| [0092](0092-ui-page-status.md) | UI/UX 页面状态分类与筛选：`index.json` 的 `statuses` + 主页徽标 / 状态平铺（`R-93`） | **done**（v0.84.0） |
| [0093](0093-ui-canvas-nav-preview.md) | UI/UX 画布内跨页跳转：`data-vs-nav` 点击跳目标页（交互预览 / 访问栈 / 草稿保护）（`R-94`） | **done**（v0.86.0，路径 A） |
| [0094](0094-ui-canvas-ratio-layout.md) | UI/UX 画布按比例四态摆放（S/T/S2/P），页面声明 `data-vs-ratio`，退役 1280/1440 档位（`R-95`） | **done**（v0.87.0，路径 A） |
| [0095](0095-ui-canvas-adaptive-layout.md) | UI/UX 画布自适应页：比例读数「自适应」+ 手动改排版（内存态）+ 双击浮出只在 P 态（`R-96`） | **done**（v0.89.0，路径 A） |
| [0096](0096-ui-canvas-interactive-inline.md) | UI/UX 交互态就地化：进入交互只切预览的点击语义，排版 / 尺寸 / 面板一律不动（`R-97`） | **done**（v0.90.0，路径 A） |
| [0097](0097-ui-canvas-immersive-workspace.md) | UI/UX 全屏沉浸工作区：页面铺满 + 元素树/标注工具化 + 双运行时（标注禁脚本 / 演示跑脚本） | **approved** |
| [0098](0098-ui-notes-json.md) | 设计说明外置：每页 notes.json + 画布只读「说明」面板（`R-99`） | **done**（v0.92.0） |
| [0099](0099-ui-single-file-scenes.md) | UI 页面稿单文件多场景：一屏一文件，`data-vs-variant` 条件区域 + 原生 `<dialog>` 覆盖层 + 画布场景栏（`R-100`） | **done**（C1 + O1；v0.93.0 实施，3 屏重写、旧页已清除） |
| [0100](0100-ui-page-size-sidecar.md) | UI/UX 页面像素尺寸：每页 `size.json` + 画布尺寸浮层（`R-101`） | **done**（v0.94.0） |
| [0101](0101-ui-html-id-scan.md) | UI 页面稿 `data-vs-id` 采集只认真实标签：CSS 属性选择器 / 注释 / 脚本里的同名串不算声明，修误报 + 悬空判定（`R-102`） | **done**（v0.95.0，路径 A） |
| [0102](0102-desk-pet.md) | 桌面宠物：独立宠物插件 + 本插件发布「开发循环阶段」投影（调研 / 规划 / 执行 / 测试 / 文档同步）（`R-103`） | **draft**（等你选路） |
| [0103](0103-content-asset-root.md) | 内容资源根：模板 / 技能拆成「包内种子 + `<DSH_HOME>/vibe-studio/`」，读时合并、同 id 用户赢，P1 只读无界面变化（`R-104`） | **approved**（v0.97.0） |
| [0104](0104-config-sessions.md) | 工作台「配置会话」：一个按钮，在本插件配置目录（`<DSH_HOME>/vibe-studio/`）按 `session.json` 开会话，插件只做机制（`R-106`） | **done**（v0.98.0，路径 A） |
| [0105](0105-skills-library.md) | 技能库：中央库整目录管理（文件树 / 子目录 / 文本 + 二进制）+ 项目软链接发放 + 插件内 operations + agent `vibe_skill_write` 全量回写（**原因必填**）+ 版本快照 / diff / 恢复；并入 `R-105`（`R-107`） | **done**（v0.99.0，2026-11-29；M1 已交付（v0.99.0）、M2 存量副本迁移已交付（v0.100.0）） |
| [0106](0106-skill-writeback-gate.md) | 技能回写闸门：常驻提示词段（A）+ 回合收尾检查（B，`agent/turn-stopping` 里 steer 一次）（`R-108`） | **done**（v0.101.0） |
| [0107](0107-skill-writeback-git-hook.md) | 技能回写校验改挂提交钩子：宿主落待回写标记 + pre-commit 硬拦 + post-commit 清标记，撤掉回合收尾 steering（`R-109`） | **done**（v0.102.0） |
| [0108](0108-skill-target-any-dir.md) | 技能能力脱离「被管理项目」：技能落点放宽到任意目录（manifest 可选，默认 `.agents/skills`），四态 / 工具 / 回写提示词段对任意目录可用（`R-110`） | **approved**（用户选路径 A） |
| [0109](0109-prompt-only-skill-writeback.md) | 技能回写回到纯提示词：撤掉提交钩子校验与待回写标记（含 post-commit 与 plan / apply / handover 字段），只保留系统提示词段（`R-111`） | **approved**（用户当轮指定路径 A） |
| [0110](0110-skill-tool-output-schema.md) | 技能 agent 工具回执裁到 `output.schema` 声明内（`project` 去掉 `managed` / `dir`）+ 探针按 schema 校验工具输出（`R-112`） | **approved**（用户 2026-12-01 选定路径 A + 补探针） |
| [0111](0111-skill-record-local-date.md) | 踩坑记录默认日期改用本地时区（`today()` 不再用 UTC 的 `toISOString`）+ 探针断言默认日期 = 本地当天（`R-113`） | **approved**（用户 2026-12-01「一起修了吧」） |
| [0112](0112-project-audit-round2.md) | 项目诊断报告：第二轮（结构健康 0 分 + 活文档腐化清单） | **done**（纯文档，2026-12-01） |

> 索引只登记提案，不登记 [模板](template.md)。

## 状态机

```
draft（待批准） ──► approved（已批准，执行中） ──► done（已实施并验证）
       │
       └──► rejected（用户否掉，附理由）
```

- 状态写在提案 frontmatter 的 `status`，并在本表同步。
- 批准后开工前填 `approved` 日期；实施完补「实施记录」并改 `done`。
- 批准后选定路径若实质变化：追加「变更记录」、退回 `draft` 重新确认。
- 暂缓的需求留在 [roadmap.md](../roadmap.md) 标 `⏸`（或已移入存档），提案状态改 `rejected`（附理由），不删文件。

## 并行分支 / 工作树模式（v0.68.0 / 提案 0077）

任务按「一个任务一个 worktree 分支」派单后，**分支只写事实分片，不写共享账本**（索引 / 版本记录 / 台账 index /
产物都由合并点生成）。否则两条改不同代码的分支也会在同一批文件上撞车（编号撞车更贵：要人工「整体顺延」）。

| 角色 | 可以写 | 不要写 |
|---|---|---|
| 分支任务 | 自己的提案 `NNNN-*.md`、topic 文档、`docs/modules/units/<id>.json`、`docs/changelog/pending-<slug>.md` | `README.md` / `package.json` / `docs/roadmap.md` / `docs/changelog.md` / `docs/changes/README.md` / `docs/decisions.md` / `docs/modules/index.json` / `lib/client.js` |
| 合并点（源检出） | 全部账本与产物；由 `node scripts/integrate.mjs` 统一重生成 | —— |

分支开工时：

```bash
node scripts/next-id.mjs --kind proposal     # 扫主仓 + 所有本地分支，拿下一个没人占的号
node scripts/next-id.mjs --kind version      # 版本号同理（版本只在合并点最终定，分支可先不占）
node scripts/check-docs.mjs --branch         # 分支态闸门（索引缺行 / 台账 index 由合并点补）
```

合并成功后（源检出）：

```bash
node scripts/integrate.mjs --check   # 还需要集成吗（撞号 / pending / 索引过期）
node scripts/integrate.mjs           # 顺延撞号、分配版本、重生成索引 / 台账 / 产物、跑集成态闸门
```

- 撞号由 `integrate` 只顺延**入站一侧**（base 的历史不动），文件名与入站文件里的自身引用一起改；
  另一个分支引用 base 里同号提案时不会被误改。
- 版本：分支只写 `docs/changelog/pending-<slug>.md`（frontmatter 带 `summary:`），`integrate` 分配 `vX.Y.Z` 并改名为
  `docs/changelog/vX.Y.Z-<slug>.md`；`docs/changelog.md` 只是版本索引。
- README 顶部横幅的正文也由 `integrate` 换成最新版本的 `summary`（更早版本的要点留在下面），不再手写。
- 生成物（`lib/client.js` / `.vibe-studio/modules.json` / `docs/modules/index.json` / `docs/changelog.md`）在
  `.gitattributes` 里用 `merge=union` 降成可覆盖冲突；**合并后必须跑 `integrate`**（集成态闸门会拦住忘记）。

### 插件替你记这两步（v0.69.0 / R-81）

- **派单就讲纪律**：工作树任务的会话简报在项目根有 `scripts/integrate.mjs` 时自带上面那张表的摘要
  （用 `next-id` 申请号 / 只写事实分片 / 别动共享账本与产物），普通项目不多说一句。
- **合并就收尾**：用户在任务详情点「合并」成功后，插件在源检出跑一次 `node scripts/integrate.mjs`，
  结果写进合并响应与任务活动（`integrate` / `integrate_failed`）；v0.71.0 起集成通过闸门后**连同集成产物一起提交**
  （`chore(release): 集成 …`，默认开、插件页可关），源检出保持干净，可以直接合并下一个任务。
  集成失败不提交、也不影响「已合并」的 git 事实，处理完后再提交。
- **冲突复核也收尾**：复核会话的简报要求「解完冲突并提交后跑一次 `integrate`」。

## 不需要提案的改动

- 只改文档 / 注释 / 格式；
- 用户当轮已明确指定要改的具体项（视为已批准；属于用户需求的，仍在 roadmap 留行并补提案记录）；
- 单纯重建产物（`lib/client.js` 由 `scripts/build-client.mjs` 生成，不改源码的重建不算改动）。

## 写作要求

- 说清楚「改哪个文件、改什么行为、怎么验证、失败怎么退」；
- 实现路径必须 ≥ 2 条，给对比并标明推荐 / 不推荐的理由；
- §3 必须做**约束自检**（对照 mainline INV-1 ~ INV-9 与红线 R-A ~ R-J）；
- 验证写**可判定的验收标准**（命令 + 预期输出 / 实机步骤 + 预期现象），不写「应该没问题」；
- 不确定的点单独列进「需要你拍板」，不要混在正文里；
- 涉及界面变化时附上选座结论（slot / 入口位置），并链接上级 `docs/dsh-ui-render-tree.md` 的依据；
- **不写易变计数**（断言条数 / 台账条数只以脚本输出为准）；细节写进提案正文，**不要回填到本文件的索引行**。
