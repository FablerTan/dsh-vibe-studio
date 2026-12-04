# 项目文档

本目录存放**需要长期维护、会随实现变化**的说明；根目录 [README.md](../README.md) 只保留插件介绍、
用法 / 激活与版本历史，细节都在这里。

**动代码前先看这里**：先对照 [mainline.md](mainline.md) 的主线与硬约束（INV），
新需求登记到 [roadmap.md](roadmap.md)，会改运行行为的改动先在 [changes/](changes/README.md)
写提案（含 ≥ 2 条实现路径对比），用户选路后再实施。

| 文档 | 内容 |
|---|---|
| [mainline.md](mainline.md) | **主线与硬约束（活文档）**：当前状态与目标、不变量（INV）、推进顺序、走偏红线、验收门槛；§4 只指向决策表；新需求先对照这里 |
| [decisions.md](decisions.md) | **决策登记（档案，D1…）**：一条一行 = 结论 + 理由 + 日期；**按编号 grep 一条**，别整份读；旧文档里的「mainline D38」就是这里 |
| [changelog.md](changelog.md) | **版本索引（生成）**：每条版本记录在 [`changelog/`](changelog/) 下一个文件（`vX.Y.Z-*.md`，只追加）；README 只留最近十条 |
| [roadmap.md](roadmap.md) | **需求账本（活文档）**：当前阶段、最近六项已完成（滚动窗口）、未开工、非目标与维护规则；**只写「到哪一步」**，细节在提案与版本历史 |
| [roadmap-archive.md](roadmap-archive.md) | **需求存档（历史快照）**：已交付 `R-<n>` 的编号 / 名称 / 落地版本 / 提案链接，一行一条；**平时不必读**，查老需求时才翻 |
| [changes/](changes/README.md) | **变更提案**：改运行行为前先写（含 ≥ 2 条实现路径对比），用户选路后再执行；含模板与编号索引 |
| [structure.md](structure.md) | 项目结构：目录职责、分层与单向依赖（MVVM / MVC）、产物边界、迁移路线（**架构口径的唯一来源**） |
| [sketches.md](sketches.md) | **界面页面（ui-html/v1 + 旁注）**：AI 写的单文件 HTML 规范（`data-vs-id` / 不执行脚本 / 内联样式 / CSP 加固）、旁注（提示词 / 占位 / 悬空 / 两个 digest 的冲突口径）、宿主右栏「UI/UX」画布的座位与手势（项目跟随会话 `cwd`、容器查询两态）、错误码与旧 `ui-sketch/v3` 迁移口径；以它 + 提案 0055 / 0056（v0.44.0 / v0.45.0）为准；随项目分发的 `project-ui` 技能把同一份契约与协作回路讲给项目内 AI |
| [ui-artifact-model.md](ui-artifact-model.md) | **UI 页面稿的对象模型（调研稿，2026-11-25）**：为什么弹窗 / 状态视图 / 聚焦视图会混在一起；Figma / Penpot / Storybook / Framer 如何分离屏幕、变体、覆盖层、流程与查看方式；屏幕 / 变体 / 覆盖层 / 机制稿 + 落地状态 + 查看方式的五轴模型与三条落地路径（清单扩展 / 命名约定 / 单文件多场景） |
| [product-vision.md](product-vision.md) | **产品愿景（初步设想，可删减）**：四页结构（主页 / 创建 / 纳管 / 详情）、执行模型、数据锚点、术语与限制 |
| [capability-architecture.md](capability-architecture.md) | **多能力架构规划**：能力纵切 / 内核契约 / 拆分阈值 / 迁移阶段（规划稿；第一个新能力 = 任务看板，落地前按 INV-9 写提案） |
| [forge-integration.md](forge-integration.md) | **forge 套装接入调研（2026-11-06，调研稿）**：`@deepseek-ai/dsh-experimental-forge-bundle` 是什么、本机现状、三条接入路径（只读状态 / 派单进 worktree / 任务↔变更请求绑定）的落点与代价对比；只出方案，不登记需求 |
| [worktree-parallel-editing.md](worktree-parallel-editing.md) | **工作树并行编辑与合并调研（2026-11-15，调研稿）**：DSH 工作树只建不合并、本插件派单互斥与任务数据现状、隔离 / 合并门的路径对比与待决问题；只出方案，不登记需求 |
| [parallel-branch-workflow.md](parallel-branch-workflow.md) | **分支任务并行下的工作循环调研（2026-11-16，调研稿）**：改代码的提交平均要动 4 份以上共享账本、四类冲突（文本 / 撞号 / 派生件 / 闸门口径）、分片 + 生成 + 合并点编号的路径对比；只出方案，不登记需求（提案 [0077](changes/0077-parallel-branch-workflow.md) 待选路） |
| [remote-protocol.md](remote-protocol.md) | **局域网只读协议（`/remote/v1`，实施契约）**：配对 / Bearer token / 白名单透传 / 错误码 / 限流与来源校验、开关与设备库的存储口径、版本策略与 iOS 侧映射；是插件 `remote` 能力与 iOS 仓之间的唯一协议事实源（[提案 0083](changes/0083-remote-mobile-gateway.md)） |
| [xcode-dev-loop.md](xcode-dev-loop.md) | **Xcode / SwiftUI 开发循环调研（2026-11-16，调研稿）**：本机 Xcode 工具链实测、`xcodebuild` / `simctl` / `xcresulttool` / `swift-format` 的 agent 回路与沙箱边界、Xcode MCP / MobileBuildMCP / Prefire 的取舍、SwiftUI 截图 + AX 热点进 UI/UX 画布的路径对比与代价；v0.76.0 起 `xcode-app` 模板已按路径 A 落地（[0084](changes/0084-xcode-app-template.md)），v0.77.0 起构建 / 测试 / 截图 / AX 快照由 `xcode-dev-loop` 承担（[0085](changes/0085-xcode-dev-loop-skills.md)） |
| [skills-library.md](skills-library.md) | **技能库（中央库 / 版本 / 软链接 / agent 回写）**：`<contentRoot>/skills/` 整目录布局与 `catalog.json`、版本快照 schema 与 50 MB 保留策略、项目四态与相对软链接（含平台降级 copy）、库 / 项目 / agent 三组 operations 与 canonical 路由、`vibe_skill_*` 三重门控（`agentSkillWrite` 默认开 + 被管理项目 + 已链接技能）与 `reason` ≥ 8 字符、`references/pitfalls.md` 约定、恢复只放页面、错误码与上限（[R-107](roadmap.md) / [0105](changes/0105-skills-library.md) / D93） |
| [dev-loop-skills.md](dev-loop-skills.md) | **开发循环技能体系（设计定稿）**：4 个技能的分工边界、功能台账 `schema: 1`、事实归属与退役、闸门升级清单；A 阶段已落地，B 阶段 = `R-29`；v0.43.0 起四件套已通用化为内容资产；v0.77.0 起 plan/ship/docs 随 `dsh-plugin` 与 `xcode-app` 分发，modules 仅 dsh |
| [project-diagnose.md](project-diagnose.md) | **项目诊断技能（`project-diagnose`，内容资产，v0.38.0 / `R-53`）**：结构 / 源码与文档一致性 / 功能耦合三维检查与计分阈值、与既有闸门及 `project-review` 的分工、本仓校准记录 |
| [modules/](modules/index.json) | **功能台账**（`schema: 1`）：`whenToUse` / `role` / `constraints` / `owns`；落功能前先查（`D31`），条数与 `owns` 覆盖由 `scripts/build-modules.mjs --check` 承重；检索质量由 `scripts/eval-modules.mjs` + `retrieval.json` 守住 |
| [../AGENTS.md](../AGENTS.md) | 入口与硬性纪律：各目录用途、文档在哪、验收命令（动手前必读） |
| [../scripts/next-id.mjs](../scripts/next-id.mjs) · [integrate.mjs](../scripts/integrate.mjs) | **分支工作流工具**：编号分配（扫主仓 + 所有本地分支）· 合并点集成（撞号顺延 / 分配版本 / 重生成索引）；用法见 [changes/README.md](changes/README.md)「并行分支 / 工作树模式」 |
| [project-settings.md](project-settings.md) | **项目设置弹层（项目详情 → 设置）**：四个 Tab（插件事实 / MCP / 技能 / 补齐差异）的入口、默认落点、状态归属、ARIA 与写盘边界；改设置弹层前读 |
| [config-sessions.md](config-sessions.md) | **配置会话**：工作台「配置会话」按钮、`<contentRoot>/session.json` 字段与默认值、专属技能落点、错误码，以及资源层 / 实现层分离的口径 |
| [content-sync.md](content-sync.md) | **资源根跨设备同步（WebDAV）**：远端配置（凭据 0600、只回 hasSecret）、路由、三方判定表、执行与快照规则、`.history` 只增不删、错误码与已知限制（[R-115](roadmap.md) / [0114](changes/0114-content-root-webdav-sync.md)） |
| [plugin-config.md](plugin-config.md) | **安装后的配置 / 上手 / 排错帮助**：七个配置键怎么填、怎么组合、配完怎么用、没生效先查哪里。 |
| [client-theme.md](client-theme.md) | **客户端主题层**：三层令牌模型、`--vibe-*` 契约、主题注册表接口、新增主题步骤、iframe / SVG 取值方式、构建期闸门与验收（[R-116](roadmap.md) / [0115](changes/0115-client-theme-layer.md) / D102） |

> 结构图：当前以 [structure.md](structure.md) §2 的目录树与 §3 的依赖方向为准，**不另维护图形文件**；
> 需要给外部读者画分层图时再补 `architecture.canvas`，并在同一次变更里与 structure.md 对齐。

## 维护约定

- **先看主线**：新需求 / 方案选型先对照 [mainline.md](mainline.md) 的硬约束（INV）与走偏红线，
  再走登记 / 提案流程；冲突时以 mainline 为准，要改约束先改 mainline 并写理由与日期。
- **需求先登记、路径先选**：任何会改变运行行为的改动（功能 / BUG / 优化）先在
  [roadmap.md](roadmap.md) 登记 `R-<n>`（编号连续、不删号），再在 [changes/](changes/README.md)
  按模板写提案，把 ≥ 2 条实现路径给用户选，选定后才改代码。只改文档 / 注释 / 格式不用提案。
- **活文档 vs 存档**：`roadmap.md` 只留「现在与最近」（滚动窗口），已完成的老行搬进
  [roadmap-archive.md](roadmap-archive.md)；版本流水只进根 README「版本历史」。
  三处都别写第四份——`pnpm check` 的体量棘轮与易变计数禁令就是为这件事兜底的。
- **索引先行**：新增文档必须登记到上面的表；`pnpm check`（`scripts/check-docs.mjs`）会校验
  **索引覆盖所有 `docs/*.md`**，以及索引 / 顶层文档里的相对链接不悬空。
- **文档跟着行为走**：命令 / 工具 schema、路由、设置项默认值、目录结构、构建步骤变化 →
  同步本目录对应文件、[structure.md](structure.md)、根 [README.md](../README.md) 与 [AGENTS.md](../AGENTS.md)。
- **状态只在一处维护**：需求状态只写 [roadmap.md](roadmap.md)；提案状态只写在提案 frontmatter
  与 [changes/README.md](changes/README.md) 索引表。
- **调研先出结论、成文再落文档**：按 [../src/assets/skills/research/SKILL.md](../src/assets/skills/research/SKILL.md)
  进入调研时只读、只输出结论与方案；要成文时用 [../src/assets/skills/vibe-studio-proposal/SKILL.md](../src/assets/skills/vibe-studio-proposal/SKILL.md)，实现前必须有 approved 提案（mainline INV-9）。
- **链接用相对路径**：GitHub 与本地编辑器都能直接点开；跨仓库引用写清 `../../<plugin>/` 前缀。
- **不写会过期的细节**：优先写职责、约定与判断依据；具体行号与实现以源码为准，文档只留稳定结论。

## 文档地图（谁读、什么时候读）

| 场景 | 先读 |
|---|---|
| 第一次接手 / 决定「往哪写代码」 | [structure.md](structure.md) → [mainline.md](mainline.md) |
| 要加功能 / 改交互 | [mainline.md](mainline.md) §2（INV）+ §3（推进顺序）→ [roadmap.md](roadmap.md)，查已定结论用 [decisions.md](decisions.md) |
| 想知道插件最终长什么样 | [product-vision.md](product-vision.md)（初步设想）→ [roadmap.md](roadmap.md) 看落到哪一步 |
| 想知道后续能力怎么规划、什么时候拆包 | [capability-architecture.md](capability-architecture.md) → [roadmap.md](roadmap.md) |
| 要改运行行为（功能 / BUG / 优化） | [roadmap.md](roadmap.md) 登记 → [changes/template.md](changes/template.md) 写提案 |
| 要落一个功能（先判断能不能复用） | [modules/index.json](modules/index.json)（先查台账）→ [dev-loop-skills.md](dev-loop-skills.md) §5 → [../src/assets/skills/vibe-studio-modules/SKILL.md](../src/assets/skills/vibe-studio-modules/SKILL.md) → [structure.md](structure.md) §3 落位 |
| 提交前收尾（断言 / 闸门 / 文档归属） | [dev-loop-skills.md](dev-loop-skills.md) §4 / §6 → [../src/assets/skills/vibe-studio-ship/SKILL.md](../src/assets/skills/vibe-studio-ship/SKILL.md)、[../src/assets/skills/vibe-studio-docs/SKILL.md](../src/assets/skills/vibe-studio-docs/SKILL.md) |
| 进入调研（只读、对话出结论与方案） | [../src/assets/skills/research/SKILL.md](../src/assets/skills/research/SKILL.md) |
| 验收 / 提交前 | [AGENTS.md](../AGENTS.md) §3（`pnpm check` 与结构抽查） |
| 查版本变化 | 根 [README.md](../README.md)「版本历史」（最近十条）→ [changelog.md](changelog.md)（完整档案） |
