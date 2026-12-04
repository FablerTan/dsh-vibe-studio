# 需求存档（历史快照）

> 本文件是**历史快照**，不是活文档：只回答「某个已交付需求的编号 / 名称 / 落地版本 / 对应提案是哪份」。
> 需求**状态**只在 [roadmap.md](roadmap.md)（活跃窗口）与这里（存档区）维护，别处不写。
> **平时不必读它**——只在「查某个老 `R-<n>` 当初怎么落地的」时来查一行，然后点它链的提案看细节。
>
> 读法：`R-<n>` → 落地版本 → 提案号（提案里有路径对比、用户原话与选路记录）。
> 落地路径、断言条数、实机验收步骤**只在提案 + [README 版本历史](../README.md#版本历史)**，本表不复述。

## 不占 `R` 号的工程底座

这些版本是纪律 / 工具链本身，没有需求编号，只记在 [README 版本历史](../README.md#版本历史)：
v0.1.0 骨架 · v0.2.0 结构约束 · v0.2.1 文档体系 · v0.3.0 更名 · v0.3.1 计划模式技能 ·
v0.20.0 / v0.21.0 / v0.22.0 文档闸门三级 · v0.40.0 文档结构重整（[提案 0051](changes/0051-doc-structure.md)）。

## 已交付需求（R-1 ~ R-102，滚动窗口滑出的行追加到这里）

| 编号 | 需求 | 落地（版本 · 提案） |
|---|---|---|
| R-110 | 技能能力脱离「被管理项目」：落点放宽到任意目录（manifest 可选、默认 `.agents/skills`、cwd 上溯），四态 / 工具 / 回写提示词段按落点判定 | v0.104.0 · [0108](changes/0108-skill-target-any-dir.md) |
| R-1 | host 四端点 + 任务运行器（旧数据面） | ⏸ 暂缓 · [0001](changes/0001-host-endpoints-and-job-runner.md) `rejected`（数据面由 0002 取代） |
| R-2 | 内容资产：DSH 插件模板 | v0.4.0 · [0002](changes/0002-project-anchor-and-scaffold-engine.md) |
| R-3 | 内容资产：Obsidian 插件模板 + 模板元数据 | v0.8.0 · [0007](changes/0007-multi-template-engine.md) |
| R-4 | 内容资产：skills catalog（创建 / 纳管多选） | v0.9.0 · [0008](changes/0008-skills-catalog.md) |
| R-5 | 项目锚点与发现（`vibe-studio.json` 扫描与判定） | v0.4.0 · [0002](changes/0002-project-anchor-and-scaffold-engine.md) |
| R-6 | 脚手架引擎（渲染 / 计划 / 零覆盖 apply / 幂等 / git / hook） | v0.4.0 · [0002](changes/0002-project-anchor-and-scaffold-engine.md) |
| R-7 | 数据面（jobs + 端点：发现 / 计划 / 执行 / 状态 / 取消） | v0.4.0 · [0002](changes/0002-project-anchor-and-scaffold-engine.md) |
| R-8 | 主页看板 + 两个入口 | v0.5.0 · [0003](changes/0003-home-dashboard.md) |
| R-9 | 创建子页（填表 → 计划预览 → 执行日志） | v0.6.0 · [0004](changes/0004-create-page.md) |
| R-10 | 纳管子页（扫描 → 差异预览 → 非破坏补齐） | v0.7.0 · [0005](changes/0005-adopt-page.md) |
| R-11 | 会话交接（独立会话 + 结构化交接 + 客户端跳转） | v0.12.0 · [0013](changes/0013-session-handover.md) |
| R-12 | 项目详情子页（元信息 + 只读差异预览） | v0.13.0 · [0014](changes/0014-project-detail-page.md) |
| R-15 | 最近项目回退发现（本机缓存 + `recent` 标记） | v0.7.1 · [0006](changes/0006-recent-projects.md) |
| R-16 | `projectParent` 配置入口（「插件」页配置卡片） | v0.10.0 · [0009](changes/0009-project-parent-entry.md) |
| R-17 | 面板 UI 统一为 DSH 风格（设计令牌 + 私有样式表） | v0.11.0 · [0010](changes/0010-dsh-ui-style.md) |
| R-18 | 主页页标题改为 Vibe Studio | v0.11.1 · [0011](changes/0011-vibe-studio-title.md) |
| R-19 | 主页副标题改为 vibe coding 项目 | v0.11.2 · [0012](changes/0012-subtitle-vibe-coding.md) |
| R-20 | 入口合并 + 面板左下角设置占位 | v0.14.0 · [0015](changes/0015-merged-entry-and-settings-placeholder.md) |
| R-21 | 内核接缝（capability kernel，P0） | v0.15.0 · [0016](changes/0016-capability-kernel-p0.md) |
| R-22 | 任务看板（第一个新能力） | v0.16.0 · [0017](changes/0017-task-board-p1.md)；布局修正 [0018](changes/0018-task-board-fill-height.md) / 拖拽改状态 [0019](changes/0019-task-drag-and-drop.md) |
| R-26 | 任务自动派单与复核回流 | v0.17.0 · [0020](changes/0020-task-auto-dispatch.md) |
| R-27 | 任务独立左栏入口 | v0.18.0 · [0021](changes/0021-task-panel-sidebar.md) |
| R-28 | 项目工作台（概览 / 待办 / 差异 + 状态库） | v0.19.0 · [0022](changes/0022-project-workspace.md)；单页 [0023](changes/0023-workspace-single-page.md) / 设置页 [0024](changes/0024-settings-page-diff.md) / 技能安装判定 [0029](changes/0029-project-skill-install-state.md) |
| R-29 | 项目功能台账（B 阶段：项目内台账 + 功能图） | v0.23.0 / v0.23.1 · [0028](changes/0028-project-module-graph.md) |
| R-30 | 纳管预览与执行同口径（显示名称） | v0.23.8 · [0030](changes/0030-adopt-preview-display-name.md) |
| R-31 | 内容冲突提示与覆盖授权 | v0.24.0 · [0031](changes/0031-conflict-overwrite.md) |
| R-32 | forge 套装接入 B 段：worktree 派单 + 手动合并 + 回收（冲突停待复核，合并后才回写任务库） | v0.63.0 · [0032](changes/0032-forge-integration.md) |
| R-33 | 待办快捷录入（绑定当前项目） | v0.25.0 · [0033](changes/0033-todo-quick-add.md) |
| R-34 | 按项目分配 MCP（会话级可见性过滤） | v0.26.0 · [0034](changes/0034-mcp-management.md) |
| R-35 | 工作台待办改为任务投影（单一事实源） | v0.27.0 · [0035](changes/0035-todo-task-projection.md) |
| R-36 | 待办行内动作（改内容 + 转就绪） | v0.28.0 · [0036](changes/0036-workspace-task-actions.md) |
| R-37 | 界面示意图（`sketches` 能力 + 编辑器） | v0.29.0 · [0037](changes/0037-ui-sketch-editor.md) |
| R-38 | 界面示意图技能 `project-sketch`（内容资产） | v0.30.0 · [0038](changes/0038-project-sketch-skill.md) |
| R-39 | 界面示意图组件帮助（帮助弹窗） | v0.31.0 · 无提案（用户当轮指定项，AGENTS §2.9 豁免） |
| R-40 | 元素模型重构（原语 + 变体 + 布局意图，`ui-sketch/v2`） | v0.32.0 / v0.32.1 · [0039](changes/0039-sketch-element-model.md) |
| R-41 | 画面插槽（第 12 个原语 `screen` + `switch` 动作） | v0.33.0 · [0040](changes/0040-screen-slot-element.md) |
| R-42 | 示意图操作提示改为浮动 toast | v0.33.1 · 无提案（用户当轮指定项，豁免） |
| R-43 | 弹性空白补齐纵向占位 | v0.33.2 · 无提案（用户当轮指定项，豁免） |
| R-44 | 弹性文案按父容器方向说清楚 | v0.33.3 · 无提案（用户当轮指定项，豁免） |
| R-45 | `size` 与 `fill` 交叉轴冲突（fill 优先） | v0.33.4 · 无提案（现有语义缺陷，同 v0.32.1 口径） |
| R-46 | 检查器以 hint 为主入口 | v0.34.2 · [0041](changes/0041-inspector-hint-first.md) |
| R-47 | 尺寸与弹性合并为 `layout.sizing`（`ui-sketch/v3`） | v0.34.1 · [0042](changes/0042-merge-size-and-fill.md) |
| R-48 | 示意图左栏改为三页签 | v0.34.0 · [0043](changes/0043-sketch-left-tabs.md) |
| R-49 | 示意图顶栏收敛（草图切换 / 复制位置 / 更多） | v0.35.0 · [0044](changes/0044-sketch-topbar-consolidation.md) |
| R-50 | 示意图画布按可用宽度缩放（zoom-to-fit） | v0.36.0 · [0045](changes/0045-sketch-canvas-fit.md) |
| R-51 | 示意图独立左栏入口「UI/UX」+ 面板级文件选中器 | v0.37.0 · [0046](changes/0046-sketch-panel-seat.md) |
| R-52 | macOS 桌面端窗口顶带避让（主面板顶部不压原生按钮） | v0.37.1 · [0047](changes/0047-window-top-clearance.md) |

| R-54 | 解耦两个热点（kernel 词表外置 + 组合根业务下沉） | v0.39.0 · [0050](changes/0050-decoupling.md) |
| R-55 | 文档结构重整：需求池移档 + 混合文件瘦身 + 文档体量棘轮 | v0.40.0 · [0051](changes/0051-doc-structure.md) |
| R-53 | 项目诊断技能 `project-diagnose`（只读体检 + 计分总评） | v0.38.0 · [0048](changes/0048-project-diagnose-skill.md) |
| R-56 | 档案外移：版本历史 → `docs/changelog.md`、决策表 → `docs/decisions.md` | v0.41.0 · [0052](changes/0052-archive-split.md) |
| R-57 | `sketches` 的 View 按职责拆分（结构迁移批次 3） | v0.42.0 · [0053](changes/0053-sketches-view-split.md) |
| R-59 | 界面示意图反转：HTML 真源 + 元素树标注 | v0.44.0 · [0055](changes/0055-html-ui-canvas.md) |
| R-60 | UI/UX 画布进宿主右栏 tab（退役左栏第三对座位） | v0.45.0 · [0056](changes/0056-rightbar-ui-canvas.md) |
| R-61 | 画布预览整页缩放（自适应 / 1280 / 1440 + 整页）+ 一键浮窗 | v0.46.0 · [0057](changes/0057-canvas-full-preview.md) |
| R-62 | 画布摆放跟随页面比例（竖状 A/B 态 · 横状维持现状 · 去浮窗按钮） | v0.47.0 · [0058](changes/0058-canvas-adaptive-layout.md) |
| R-58 | 新建 dsh 插件项目的文档骨架与提交闸门 | v0.42.2 · [0054](changes/0054-dsh-template-docs-and-check.md) |
| R-63 | 画布瞬时提示改浮层 toast（不占文档流） | v0.48.0 · [0059](changes/0059-canvas-toast.md) |
| R-64 | 技能改由插件直接发放（不再复制进项目） | v0.49.0 · [0060](changes/0060-skills-via-provider.md) |
| R-65 | 计划模式三阶段（需求对齐 → 成文） | v0.50.0 · [0061](changes/0061-plan-mode-phases.md) |
| R-66 | `project-ui` 视觉基线（HIG → 八原则 / 角色表 / 硬指标） | v0.51.0 · [0062](changes/0062-project-ui-design-baseline.md) |
| R-68 | 交互细节评审 + 事故坑库（`project-ui` 第二层） | v0.52.0 · [0063](changes/0063-ui-review-and-pitfalls.md) |

| R-69 | 画布状态提示移入面板（不再推动预览）+ 加载中不误报 | v0.53.0 · [0065](changes/0065-canvas-notices-in-panel.md) |

| R-70 | 工作台合成单页：跨项目待办 + 运行中会话，子页收成弹层 | v0.54.0 | [0066](changes/0066-workbench-aggregate-home.md) |
| R-71 | 原本的任务管理以弹层回归（五列看板 + 拖拽 + 筛选 + 详情抽屉 + 派单条） | v0.55.0 | [0067](changes/0067-task-board-dialog.md) |
| R-72 | UI/UX 标注一键发送到当前会话（页面位置 + 标注摘要 + 让 AI 按标注改页面） | v0.56.0 | [0068](changes/0068-annotation-send-to-session.md) |
| R-73 | 画布聚焦：选中父元素后预览只渲染它（镜头裁切 + 自适应缩放） | v0.57.1 · [0069](changes/0069-canvas-focus-mode.md) |
| R-74 | 点主页待办 → 弹层里的单条任务详情（复用看板右侧抽屉） | v0.58.0（v0.58.1 修慢网首帧崩溃）· [0070](changes/0070-home-todo-detail-overlay.md) |
| R-76 | UI/UX 项目主页：项目只跟会话 cwd、全部页面升为落点、主页删除页面 | v0.60.0（v0.60.1 修主页卡片压扁）· [0072](changes/0072-ui-ux-project-home.md) |
| R-75 | 面板左下角「设置」浮动按钮退役，入口搬进项目详情动作区 | v0.59.0 · [0071](changes/0071-settings-entry-into-project-detail.md) |
| R-77 | 标注输入里的 `/` 技能检索与 `@` 页面检索（下拉选取本项目技能 / 同级其他页面） | v0.64.0 · [0073](changes/0073-annotation-mentions.md) |
| R-78 | 标注检索菜单改悬浮层：贴触发符号弹出（v0.65.2 起默认朝上） | v0.65.0（v0.65.2 默认朝上）· [0074](changes/0074-mention-popover.md) |
| R-79 | 检索交互抽成 kernel 模块，任务详情正文接入 `/` 技能检索（`@` 暂不接） | v0.66.0 · [0075](changes/0075-mention-reuse-task-body.md) |

> 编号连续、不删号：R-13 / R-14 / R-23 / R-24 / R-25 / R-67 仍未开工，不在这里，见
> [roadmap.md](roadmap.md) §3。更早的逐版本叙事（用户原话、选路、偏差）在各提案正文与
> [README 版本历史](../README.md#版本历史) 里。
| R-80 | 工作台运行中会话行：显示会话名 + 官方状态点 + 时间线进度条（无时间线不显示） | v0.67.0 · [0076](changes/0076-workbench-session-row.md) |
| R-82 | `/` 检索触发边界对齐 DSH 官方 composer；任务正文下拉贴 `/` 弹出、预选可见 | ✅ v0.69.0 · [0079](changes/0079-mention-trigger-anchor.md) |
| R-81 | 插件侧接入分支工作流：工作树简报补分支纪律 + 合并成功后自动集成 | ✅ v0.70.0 · [0078](changes/0078-plugin-merge-integration.md) |
| R-83 | 合并 + 集成成功后自动提交集成产物（默认开、插件页可关） | ✅ v0.71.0 · [0080](changes/0080-merge-integrate-commit.md) |
| R-84 | 任务详情「合并」改两段式：第一次只合并，成功后按钮变「跳转会话」，第二次才开会话（v0.72.0 直接实施，未单独出提案） | v0.72.0 |
| R-85 | 画布项目跟随会话「实际工作目录」（工作树派单不再停在源检出）+ 工作台项目卡拖到待办区打开新建任务（同一需求号下两个提案） | v0.74.0 · [0081](changes/0081-ui-canvas-worktree-session.md) / v0.75.0 · [0082](changes/0082-project-drag-to-todo.md) |
| R-86 | 新增 Xcode App 模板（`xcode-app`）+ 通用 `project-*` 技能映射；Xcode 先建项目，插件「纳管」接入工作流 | ✅ v0.76.0 · [0084](changes/0084-xcode-app-template.md) |
| R-87 | Xcode 开发循环技能：通用化 plan / ship / docs + `docs/` 骨架 + 新增 `xcode-dev-loop` | ✅ v0.77.0 · [0085](changes/0085-xcode-dev-loop-skills.md) |
| R-88 | AI 发布待办：按 `related` 把子任务发到关联项目（`vibe_todo_publish` / `vibe_todo_list`） | ✅ v0.78.0 · [0086](changes/0086-agent-todo-tools.md) |
| R-89 | 提交前钩子按 linked worktree 改跑 `check:branch`；钩子正文进 `dsh-plugin` 模板资产 + `hooks:install`；文档闸门按 `git-common-dir` 推上级仓根 | ✅ v0.80.0 · [0088](changes/0088-pre-commit-hook-branch-aware.md) |
| R-90 | 计划模式按主题拆分：plan 只留姿态 / 门禁 / 读法，新增 `vibe-studio-proposal` 承接对齐与成文；P3 放宽到「≤ 5 + 主从」 | ✅ v0.81.0 · [0089](changes/0089-plan-skill-split.md) |
| R-91 | 技能按项目管理：插件只供基础库，副本复制进项目（`.agents/skills`）、面板管理、版本标记 | ✅ v0.82.0 · [0090](changes/0090-project-skill-copies.md) |
| R-92 | UI/UX 页面目录按入口分级：主页渲染「入口 → 子页」树（`sketch/index.json` 声明 parents，插件只读） | ✅ v0.83.0 · [0091](changes/0091-ui-page-hierarchy.md) |
| R-93 | UI/UX 页面状态分类与筛选：已对齐 / 待实现 / 待新增 / 草稿 / 已失效 | ✅ v0.84.0 · [0092](changes/0092-ui-page-status.md) |
| R-94 | UI/UX 画布内跨页跳转：页态头「▶ 交互」进入交互预览，点 `data-vs-nav` 换页（访问栈 + 草稿保护；标注语义不变） | ✅ v0.86.0 · [0093](changes/0093-ui-canvas-nav-preview.md) |
| R-95 | UI/UX 画布四态摆放：声明比例 + 按右栏宽 / 形状分 S/T/S2/P，档位退役 + 自由尺寸 + P 态三 tab | ✅ v0.87.0 · [0094](changes/0094-ui-canvas-ratio-layout.md) |
| R-96 | UI/UX 自适应页：读数改「自适应」+ 手动改排版（仅自适应页、只记内存）+ 双击浮出只在 P 态 | ✅ v0.89.0 · [0095](changes/0095-ui-canvas-adaptive-layout.md) |
| R-97 | UI/UX 交互态就地化：进入交互只切预览里页面的点击语义，页态头 / 排版 / 尺寸 / 元素树与标注一律不动 | ✅ v0.90.0 · [0096](changes/0096-ui-canvas-interactive-inline.md) |
| R-98 | UI/UX 全屏沉浸工作区 + 双运行时：页面铺满（视口 = 舱）、元素树 / 标注变工具、演示态真跑页面脚本 | ✅ v0.91.0 · [0097](changes/0097-ui-canvas-immersive-workspace.md) |
| R-99 | 设计说明外置：每页 `<id>.notes.json` + 画布只读「说明」面板（页面 HTML 只留界面） | ✅ v0.92.0 · [0098](changes/0098-ui-notes-json.md) |
| R-100 | UI 页面稿单文件多场景：一屏一文件、变体条件区域 + 原生 `<dialog>` 覆盖层 + 画布场景栏 | ✅ v0.93.0 · [0099](changes/0099-ui-single-file-scenes.md) |
| R-101 | UI/UX 页面像素尺寸：每页 `<id>.size.json` + 页态头尺寸浮层（声明页只填高、自适应页填宽高，拖角退役） | ✅ v0.94.0 · [0100](changes/0100-ui-page-size-sidecar.md) |
| R-102 | UI 页面稿 `data-vs-id` 采集只认真实标签：剥注释与 `style` / `script` 内容，修 CSS 属性选择器误报 + 悬空判定 | ✅ v0.95.0 · [0101](changes/0101-ui-html-id-scan.md) |
| R-104 | 内容资源根：模板 / 技能 = 包内种子 + `<DSH_HOME>/vibe-studio/` 用户层（读时合并、同 id 用户根赢，`assetsRoot` 可改位置） | ✅ v0.97.0 · [0103](changes/0103-content-asset-root.md) |
| R-106 | 工作台「配置会话」：一条按钮，在本插件配置目录（R-104 资源根）按 `session.json` 开会话并投递提示词 | ✅ v0.98.0 · [0104](changes/0104-config-sessions.md) |
| R-107 | 技能库管理模块：中央库整目录读写 + 项目软链接 + 插件内接口 + agent 全量回写（原因必填）+ 版本快照 / 恢复；M2 存量副本批量迁移与设置页模式入口 | ✅ v0.99.0 / v0.100.0 · [0105](changes/0105-skills-library.md) |
| R-108 | 技能回写闸门：常驻提示词段 + 回合收尾 steer（后续 v0.102.0 换提交钩子、v0.103.0 回到纯提示词） | ✅ v0.101.0 · [0106](changes/0106-skill-writeback-gate.md) |
| R-109 | 技能回写校验改挂提交钩子：宿主落待回写标记（`edit` / `write` / `apply_patch`）+ `pre-commit` 硬拦 + `post-commit` 清标记，撤掉回合收尾 steering（v0.103.0 已撤销，改回纯提示词） | ✅ v0.102.0 · [0107](changes/0107-skill-writeback-git-hook.md) |
| R-111 | 技能回写回到纯提示词：撤掉提交钩子校验与待回写标记（含 post-commit），只保留系统提示词段 | ✅ v0.103.0 · [0109](changes/0109-prompt-only-skill-writeback.md) |
| R-112 | 技能 agent 工具回执裁到 `output.schema` 声明内（`project` 去掉 `managed` / `dir`），探针按 schema 校验工具输出 | ✅ v0.104.1 · [0110](changes/0110-skill-tool-output-schema.md) |
