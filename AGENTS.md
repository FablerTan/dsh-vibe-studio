# AGENTS.md — dsh-vibe-studio 开发纪律

> 供 AI 代理与人类开发者共用：**在本插件里动手前先读本文件**。
> 本文件只放**本插件自己的入口与硬性纪律**（各目录用途、文档在哪、改完怎么验收）；
> 仓库级规则见上级 [`../../AGENTS.md`](../../AGENTS.md)，功能 / 用法 / 版本历史见 [`README.md`](./README.md)。
>
> 本插件是：DSH 的 **vibe coding 工作台**插件（host + client 双半身；首个能力是项目初始化面板）。
> **当前版本 / 能力状态 / 版本历史**：见 [README.md](./README.md)（版本历史）与
> [docs/roadmap.md](./docs/roadmap.md)（需求状态）；硬约束与决策见 [docs/mainline.md](./docs/mainline.md)。
> 一句话现状：host 半身（projects / tasks / sketches 三个能力的 canonical 路由 + 旧 alias、模板 / 计划 / 零覆盖执行
> （内容冲突需显式授权覆盖，R-31） / git / hook 引擎、`Config`）与 client 半身（左栏「工作台」「任务」「UI/UX」三个入口：主页看板 / 创建 / 纳管 /
> 项目工作台 / 功能图 / 设置页 / 任务看板 / 界面示意图编辑器（左栏「UI/UX」，v0.37.0） / 「插件」页配置卡片 / 按项目 MCP 分配（R-34））均已落地，分别由 `scripts/probe-host.mjs` /
> `scripts/probe-client.mjs` 覆盖，client 源码在 `src/client/**` 由 `scripts/build-client.mjs` 拼装成 `lib/client.js`。
> 项目技能 [`.agents/skills/`](./.agents/skills/vibe-studio-plan/SKILL.md)（8 个：计划模式（含「加工具 / 新能力」的模式级 vs 功能级落位判断 D38）+ 开发循环三件套 + 内容资产技能 `project-status` / `project-modules` / `project-sketch` / `project-diagnose` 的项目内副本）继续有效。

## 0. 各目录 / 文件用途（快速地图）

| 路径 | 用途 | 规则 / 当前状态 |
|---|---|---|
| `src/` | **全部手写源码的唯一位置** | 源码不放在 `src/` 以外；不生成产物 |
| `src/index.js` | host 组合根：`export const name` + `apply(ctx)` + `Config`（`projectParent` v0.10.0；`autoDispatch` / `maxRunningSessions` v0.17.0） | 只做装配，不堆业务逻辑；配置 schema 只在入口声明，读取走 `normalizeConfig` 的实时 getter；teardown 逐个 `capability.dispose?.()` |
| `src/client/` | client 半身（v0.15.0 起按能力纵切；v0.16.0 起 kernel 含共享层；v0.26.0 起设置页含 MCP 区块；v0.29.0 起含界面示意图）：`kernel/`（身份常量 · HTTP 信封 / 错误提示注册表（v0.39.0）· 页面注册表 · 能力注册表 `capabilities`（含面板归属 `panel`）· 样式注入与基础块 `theme` · 通用组件 `ui`）+ `capabilities/projects/`（`constants` · `model`（含 v0.19.0 `project-status` 展示口径）· `viewmodel` · `view`（v0.19.0 `workspace-panel`：`WorkspacePanel` 单页 + v0.19.2 `WorkspaceSettingsPanel` 设置页 + v0.23.1 `modules-panel`：功能图页 + v0.26.0 `mcp-section`：MCP 区块）· `pages` 注册：home / create / adopt / workspace / modules / settings）+ `capabilities/tasks/`（`constants` · `model` · `viewmodel` · `view` 看板 / 卡片 / 抽屉 / 筛选 / 派单条 · `pages` 注册任务页）+ `capabilities/sketches/`（v0.29.0 起；v0.32.0 起元素模型 = 原语 + 变体，v0.33.0 起第 12 个原语 `screen` 画面插槽：`constants` · `model` **原语注册表** `sketch-elements` / 契约 / 投影（含插槽解析与预览切换纯函数）/ 历史 / 编辑 / 差异 / HTTP · `viewmodel`（`use-sketch-editor` 编辑会话 + v0.39.0 `use-sketch-panel` 面板记忆 / 自动打开） · `view` 画布 / 调色板 / 画面栏 / 检查器 / 页壳 / 帮助弹窗 · `pages` 注册 sketches 二级页）+ `app.js` 组合根（工作台 / 任务 / UI/UX 三块座位的注册 · 面板外壳 · 能力过滤 · 渲染分派 / `openSession` 注入；v0.39.0 起探针导出面在 `app-probe.js` · v0.37.0 起 `sketches` 是模式级：`view` 含「项目 · 草图」两级选中器、`viewmodel` 含切换确认与未保存草稿缓存） | 能力之间零 import、只经 kernel；Model 不碰 React、不 import 上层（structure.md §3）；**新增文件必须登记到 `scripts/build-client.mjs` 的 `SOURCES`**，产物 `lib/client.js` 随源码提交 |
| `src/host/` | v0.15.0 起按能力纵切；v0.16.0 起第二个能力 `tasks`；v0.26.0 起 projects 带按项目 MCP 收窄；v0.29.0 起第三个能力 `sketches`：`kernel/`（capability 注册表 · operations 注册表 · routes 挂载 · jobs 命名空间 · job-table / log-buffer · store（`pathOf` + `domainPathOf`）· config · paths · http（信封 / 通用错误码 + 能力自述码表）· errors · session（会话桥：create + prompt + list + 事件订阅，v0.17.0 起由 R-11 交接泛化））+ `capabilities/projects/`（`index.js` 描述符（canonical 路由 + 旧 URL alias）· `controller/`（handlers · operations · session-handover（薄封装，投递走 kernel 会话桥）· agent-mcp（v0.26.0：`agent/created` 按 cwd 收窄 MCP 工具可见性））· `model/`（manifest · discover · recent-store · template · template-variables · skills · handover · plan · apply · git · status（v0.19.0 状态库只读）· todos（v0.19.0；v0.27.0 起只做任务投影）· modules（v0.23.0 项目功能台账 + 只读覆盖率）· mcp（v0.26.0：项目 MCP 白名单读写 + 全局 MCP 行脱敏 + 过滤计划）））+ `capabilities/tasks/`（`index.js` 9 条 canonical 路由 + 调度器装配 · `controller/`（handlers · operations · dispatcher · tracker）· `model/`（task · task-brief · task-store · activity））+ `capabilities/sketches/`（v0.29.0：`index.js` 3 条 canonical 路由 · `controller/`（handlers · operations）· `model/sketch.js` 项目内 `.vibe-studio/sketch/**` 原子写 / digest / 上限 / 符号链接拒绝，host 只存不解释文档语义（**唯一与 client 共享的事实是信封常量 `SKETCH_FORMAT`，必须与 client 契约同值——两侧漂移 = 保存全 400，client 探针有同值断言，v0.32.1 曾因此修补）**） | 业务逻辑只落能力目录；kernel 只放跨能力机制、不 import 能力；入口只做装配（[`docs/structure.md`](./docs/structure.md) §3） |
| `src/assets/` | 内容资产：`templates/dsh-plugin/` + `templates/obsidian-plugin/`（v0.8.0，均带 `template.json` 元数据）+ `skills/<skill-id>/` 与 `catalog.json`（v0.9.0；v0.19.0 起含内置 `project-status`：维护 `.vibe-studio/status.json`；v0.23.0 起含 `project-modules`：维护 `.vibe-studio/modules.json`；v0.30.0 起含 `project-sketch`：维护 `.vibe-studio/sketch/*.json`（ui-sketch 界面示意图）并教 AI 与用户协作；v0.38.0 起含 `project-diagnose`：只读诊断结构 / 源码与文档一致性 / 功能耦合，耦合偏高时出解耦提案（**仅 `dsh-plugin` 模板**；Obsidian 项目的同类审阅用 vendor 的 `project-review`）——前三个技能都适用两个模板） | **非代码**：只放模板与技能文本；随插件分发（`files` 已含 `src/assets/**`）；校验逻辑在引擎，不写在这里（INV-1） |
| `lib/` | **构建产物** | `client.js` 由 `scripts/build-client.mjs` 从 `src/client/**` 零依赖拼装（v0.6.0 起）；**不手写**，产物随源码提交 |
| `vibe-studio.json` | 项目锚点（本仓**自己**作为演示项目被插件管理，v0.23.2 起） | 「被管理项目」的唯一判定（INV-10）；改它等于改本仓在插件里的身份 |
| `.vibe-studio/` | 项目内数据：`status.json`（AI 判断）+ `modules.json`（功能台账）+ `mcp.json`（MCP 分配，v0.26.0 起）+ `sketch/<kebab>.json`（界面示意图，v0.29.0 起） | **可写两处**：`mcp.json`（用户在设置页点保存，D39）与 `sketch/**`（用户在示意图编辑器点保存，D40 / INV-5 例外）；`status.json` / `modules.json` **插件只读**；本仓的 `modules.json` 由 `node scripts/build-modules.mjs --emit-project` 派生，别手改（事实源 `docs/modules/index.json`）；本仓的 `sketch/vibe-studio-workbench.json` 是演示草图（左栏「UI/UX」入口打开 → 选中器切换） |
| `docs/` | 长期文档，一文档一主题（kebab-case） | 索引见 [`docs/README.md`](./docs/README.md)；新增文档必须在索引登记（界面示意图格式见 [`docs/sketches.md`](./docs/sketches.md)） |
| `docs/mainline.md` | **主线与硬约束**：当前状态 / 目标 / INV / 推进顺序 / 决策登记 / 走偏红线 / 验收 | 新需求先对照；改约束先改它并记日期与理由 |
| `docs/roadmap.md` | **需求账本**：当前状态 / 需求池 / 非目标 / 维护规则 | **需求状态只在这里写**；开工时按顺序登记 `R-<n>` |
| `docs/changes/` | **变更提案**：README（索引 / 状态机）+ `template.md` + `NNNN-*.md` | 改运行行为前先写提案（≥ 2 条路径），用户选路后再实施 |
| `docs/structure.md` | 结构约束的单一来源：目录 / 分层 / 产物边界 / 迁移路线 | 改布局先改它，再改代码 |
| `docs/modules/` | **功能台账**：`index.json`（`schema: 1`：`whenToUse` / `role` / `constraints` / `owns` / `detail`）+ `retrieval.json`（检索质量用例）+ 高频条目详解 md | 落功能前先查这里（复用优先，D31 / 提案 0025）；`owns` 覆盖由 `scripts/build-modules.mjs --check` 承重 |
| `docs/product-vision.md` | 产品愿景（初步设想，可删减）：四页结构 / 执行模型 / 数据锚点 / 术语 | 讨论范围、排阶段前 |
| `docs/capability-architecture.md` | 多能力架构规划：能力纵切 / 内核契约 / 拆分阈值 / 迁移阶段（规划稿） | 新增能力、拆包、定接口前；P0 提案获批后先回写 `docs/structure.md` 再改代码 |
| `.agents/skills/` | **项目技能（8 个）**：`vibe-studio-plan`（计划模式：只讨论 / 调研 / 写文档，不写实现；**加工具 / 新能力先按 §7 判模式级 vs 功能级**，D38）+ 开发循环三件套 `vibe-studio-modules`（复用 → 升级 → 新建）/ `vibe-studio-ship`（断言 → 闸门 → 提交 → 交付）/ `vibe-studio-docs`（事实归属与退役）+ 内容资产技能 `project-status` / `project-modules` / `project-sketch` / `project-diagnose` 的项目内副本（由初始化按所选技能补入，**事实源仍是 `src/assets/skills/`，改资产要同步这几份**） | 触发语 / 硬边界见各自 `SKILL.md`；技能只放工作约定，不承载实现；设计取舍与分工见 [`docs/dev-loop-skills.md`](./docs/dev-loop-skills.md)（D31）；技能数量守 `dev-loop-skills.md` §3 P3（≤ 4 个工作技能） |
| `scripts/` | 自检 / 工具脚本 | `check-docs.mjs`（文档闸门九件事：配对 / 索引 / 链接 / 版本 / 头部流水棘轮 / 提案状态 / 能力精确配对 / 易变计数 / 豁免留痕）+ `build-modules.mjs`（功能台账校验：文件全覆盖 + 三条不变量 + 详解棘轮）+ `eval-modules.mjs`（台账检索自测：hit@1 基线棘轮）+ `build-client.mjs`（拼装 client）+ `probe-host.mjs` + `probe-client.mjs`（断言条数以探针输出为准，文档不复述）；新增 client 源文件必须同步 `build-client.mjs` 的清单 |
| `package.json` | 包元数据与装配面 | `main` 指向 `src/`、`exports["./client"]` 指向 `lib/client.js`；`dsh.bundle.patch` + `dsh.client`；`peerDependencies` 声明宿主提供的 `@deepseek-ai/schemastery`（配置 schema，D21）；`scripts.check` 是闸门 |
| `pnpm-workspace.yaml` | pnpm 安装行为开关（v0.10.0） | 只写 `autoInstallPeers: false` / `verifyDepsBeforeRun: false`：插件目录**不安装**依赖，配置 schema 由 profile 解析到宿主副本、探针走仓库根共享依赖农场 |
| `cordis.patch.yml` | bundle patch：把插件行插入 profile roster | 注释里登记配置项：`projectParent`（v0.4.0 起支持；v0.10.0 起可在「插件」页配置卡片编辑，写回 profile 的 config） |
| `.gitignore` | 忽略依赖与产物 | `node_modules/` `dist/` `.pnpm-store/` `*.log` `.DS_Store` |
| `README.md` | 总览 / 用法 / 激活 / 结构 / 文档索引 / 版本历史 | 行为与版本变化必须同变更更新 |
| `AGENTS.md` | 本文件：入口与硬性纪律 | 结构 / 验收方式变化时同变更更新 |

**尚未建立、出现时在本表登记**：`openspec/`（正式规格 / openspec 工作流副本）、
`locale/{en,zh}.json`、`icon.svg`、`tests/`、`vite.config.ts`、`tsconfig.json`。

## 1. 文档在哪、各写什么（文档优先：先读后写）

| 用途 | 位置 | 何时看 |
|---|---|---|
| 本插件总览 / 用法 / 激活 / 结构 / 版本历史 | [`README.md`](./README.md) | 任何任务第一步 |
| 当前状态 / 目标 / 硬约束（INV）/ 推进顺序 / 决策 / 红线 / 验收 | [`docs/mainline.md`](./docs/mainline.md) | 立项、选型、评审前 |
| 有哪些能力要做、到哪一步 | [`docs/roadmap.md`](./docs/roadmap.md) | 接需求、排顺序时 |
| 改运行行为的提案流程与模板 | [`docs/changes/`](./docs/changes/README.md) | 动手改功能 / BUG 前 |
| 目录布局 / 分层与依赖方向 / 迁移路线 | [`docs/structure.md`](./docs/structure.md) | 新增文件、拆目录、接构建链前 |
| 多能力架构规划 / 拆分阈值 / 迁移阶段 | [`docs/capability-architecture.md`](./docs/capability-architecture.md) | 新增能力、拆包、定接口前 |
| 计划模式（只讨论 / 调研 / 写文档） | [`.agents/skills/vibe-studio-plan/SKILL.md`](./.agents/skills/vibe-studio-plan/SKILL.md) | 需求讨论、方案对比、写提案前；**加工具 / 新能力先判模式级 vs 功能级**（D38） |
| 开发循环（复用判断 / 收尾 / 文档归属） | [`docs/dev-loop-skills.md`](./docs/dev-loop-skills.md) + [`.agents/skills/`](./.agents/skills/vibe-studio-modules/SKILL.md) | 落功能前（modules）、提交前（ship / docs） |
| 功能台账：有什么可复用的 / 能不能升级 / 用它的红线 | [`docs/modules/index.json`](./docs/modules/index.json) | 落功能前先查（复用优先，D31） |
| 机制细节 / 设计取舍 / 已知问题 | `docs/`（一文档一主题，kebab-case） | 读写机制、改行为前 |
| 入口与硬性纪律 | 本文件 | 动手前 |
| 仓库纪律 / 范围约束 / 提交纪律 / 链接加载 | 上级 [`../../AGENTS.md`](../../AGENTS.md) | 跨插件协作、装入 profile 前 |
| 渲染树 / UI 选座 / 工程形态 | 上级 [`../../docs/`](../../docs/) | 选 slot、搭骨架时 |
| 正式需求规格（SHALL 语义） | `openspec/specs/`（**尚未初始化**） | v1 需求成型后按仓库技能补 openspec，不手抄 |

- 探索顺序固定为 **文档 → 规格 → 源码**；文档与代码冲突时以代码 / 单一实现源为准，并**顺手修正腐化文档**。
- 新增文档时在 [`docs/README.md`](./docs/README.md) 与根 `README.md` 的「文档索引」各登记一行（路径 + 一句话描述），
  **不在插件根目录放散文件**；`pnpm check` 会校验索引覆盖与相对链接不悬空。

## 2. 硬性纪律

1. **结构**：`src/` 是唯一手写源码位置，`lib/` 只放构建产物（当前只有 `lib/client.js`，由脚本生成）；新代码按
   [`docs/structure.md`](./docs/structure.md) §3 落层，**不要继续堆进入口文件**；
   文件名 kebab-case（入口 `index.js` / `client.js` 例外）。模板与技能这类**内容资产**放
   `src/assets/`，不写成 JS（D12）。改布局时**先改 `docs/structure.md`**。
2. **文档同步**：改了行为 / 交互 / 工具 schema / 版本号 / 装配面 → 在**同一次变更**里同步
   `README.md`（版本历史）与 `docs/` 对应文档（含 `docs/roadmap.md` 状态），不留「先写代码、文档后补」的债。
3. **提交前跑 `pnpm check`**：闸门 = `node --check src/index.js` + `node scripts/build-client.mjs`
   + `node --check lib/client.js` + `node scripts/probe-host.mjs` + `node scripts/probe-client.mjs`
   + `node scripts/check-docs.mjs` + `node scripts/build-modules.mjs --check`。
   probe-host 覆盖 host 数据面与引擎（路由 / 计划 / 执行 / 幂等 / 取消 / 日志 / 路径安全 / 降级）、
   内容冲突与覆盖授权（只读比对 / 冲突事实 / `overwrite` 白名单 / `PLAN_STALE` 护栏 / 符号链接不写穿 / 覆盖幂等）、
   任务派单（并发上限 / 同项目互斥 / 暂停 / 失败退避 / `turn/end` 回流 / 重启对账）与项目工作台读面
   （状态库只读解析 / 坏文件降级 / 待办任务投影（只收 kind task / backlog 排序与上限 / hidden / 条目带 revision）与缺任务读面降级（待办为空） / 功能台账只读解析与覆盖率扫描：通配匹配、台账 `exclude`、跳过依赖与产物目录、不跟随符号链接、上限截断）
   以及按项目 MCP 分配（`mcp.json` 读写 / 全局行脱敏 / 未知 serverName 拒写 / 符号链接不写穿 / 过滤计划 / `agent/created` 收窄与资源守卫 / 缺 loader 降级）；
   probe-client 覆盖 client 注册契约（main.key = panellist.id）/ 信封解析与错误码 / 空态判定 / 缺服务降级，
   并用假 React + 极简 hook 运行器渲染面板，断言卡片 / 空态 / 错误态 / 最近项目标记与完成提示，
   以及创建子页 / 纳管子页 / 项目工作台全流程（工作台含点卡进工作台单页、状态库三态、待办清单与「＋ 新建待办」、待办行内「编辑 / 转就绪」（只提交变化字段 / 二次确认后 move / 409 已刷新 / 缺注入不出按钮）
   （新建待办 backlog 落库 / 重拉 / 失败保留表单 / 超出上限提示）、技能补齐预填、设置页「补齐差异」（刷新 / 返回 / 转纳管 / 无项目提示且不发请求）、plan=null 与读取失败降级、
   纳管内容冲突（「内容不一致（K）」区块、逐项勾选与全选、不可覆盖项禁用、apply 带 `overwrite` 白名单、完成态覆盖数、设置页只读标记）、
   功能图页（分栏 / 能力分组 / role 排序 / 被依赖计数 / 点卡详情 / 底部固定详情卡在滚动层外且可收起 / 未覆盖清单 / 可能过期 / 未初始化 / 坏台账 / 返回）、
   设置页「MCP」区块（未配置 / 已配置 / 全部屏蔽 / 旧 host 无法用 / 空清单 / 坏文件提示 / 勾选与保存 / 恢复不限制 / stale 提示），以及任务看板（工作台 / 任务双面板座位 / 单能力隐藏导航 / 5 列看板 / 列内新建 / 移动 / 409 冲突 / 软删除恢复 / 详情抽屉 / 读失败重试），
   以及派单展示与交互（派单条 / 暂停 / 已派单 / 交给 DSH / 会话打开 / 5s 轮询与 `document.hidden`），
   以及示意图独立入口（v0.37.0 / R-51：三对座位与 order / 能力 panel 归属 / 面板装配的默认最近项目与「记住上次草图」 /
   打开切换器即重读清单 / 下拉换项目 / 未保存切换就地确认 / 跨面板草稿恢复 / 换项目清会话 / 工作台无旧入口），
   以及 macOS 桌面端窗口顶带避让（v0.37.1 / R-52：`.vibe-shell` 按宿主 `--dsh-frame-top-clearance` 让出窗口顶带、带 0px fallback、不写死像素）；check-docs 校验九件事：
   **文档↔源码配对**（改了源码 / 装配面却没同步 README 或 `docs/` 即失败）、**索引覆盖**
   （`docs/*.md` 必须登记在 `docs/README.md` 索引里）、**相对链接不悬空**（索引与顶层文档里的
   `*.md` 链接目标必须存在）、**版本一致**（package.json 版本必须出现在 README）、
   **头部流水棘轮**（mainline / structure / roadmap 的版本 / 日期流水型 `>` 行 ≤ 5 行，且只许持平或下降——
   版本历史只写在 `README.md`「版本历史」一处）、**提案状态一致**（每个提案都登记在
   `docs/changes/README.md`，且 frontmatter 的 `status` 与索引行一致）、**能力精确配对**
   （改了 `src/{host,client}/capabilities/<能力>/**` → 台账里该能力的条目必须同变更变化，至少 bump
   `updatedIn`）、**易变计数禁令**（断言条数 / 台账条数只属于脚本输出，只有 README「版本历史」可写历史数字）、
   **`--allow` 留痕**（豁免必须 `--allow=<理由>`；「只改源码没同步文档」的提交必须在 message 里带
   `allow=<理由>`，回溯审计）；
   `build-modules.mjs --check` 校验**功能台账**：`src/**/*.js`（排除 `src/assets/**`）每个文件
   恰好被一条单元覆盖（漏登记即红）、`entry` 必须在 `owns` 内、`constraints` 只能引用 mainline 里
   真实存在的 `INV-n` / `Dn`、`level: full` 必须带 `exports` + `keywords≥2` + `updatedIn`、`detail` 的 md 必须存在且条数不低于基线；
   `scripts/eval-modules.mjs` 是**台账检索质量**自测：`retrieval.json` 用例的 hit@1 / hit@3 低于基线即红。
   任一环红 = 未完成，修到全绿再提交。
   确属纯代码微调要豁免配对，用 `node scripts/check-docs.mjs --allow=<理由>`，并在 commit message 带一行
   `allow=<理由>`——豁免要留痕，回溯审计会查（没有记号的「只改源码没同步文档」提交 = 红）。
4. **零外部依赖 / 永不 crash boot**：`lib/` 必须自包含；host 只用 `node:` 内置模块
   （唯一例外：配置 schema 用宿主自带的 `@deepseek-ai/schemastery`，在 `peerDependencies` 声明、
   由 profile 解析到宿主副本，**不打包、不安装第三方依赖**；取不到时降级为无 `Config`，见 mainline D21 / 提案 0009）；
   `apply(ctx)` 取不到服务 / slot 时**静默返回**，绝不抛错。
5. **提交纪律**：Conventional Commits、中文 subject（`<主题>: <一句话描述>`）；
   每完成一个操作就在**本插件自己的 git 仓**提交（`git add -A && git commit`），不要攒大提交。
6. **不自行 kill / 重启 DSH**：装配 / 依赖加载类改动在交付说明标注「需要用户重启该 profile 的 GUI」。
7. **范围**：上级仓库当前只做文档梳理与空骨架；实现功能前先落文档 / 规格，或由用户显式解除约束。
8. **产物与源码分离**：`lib/` 里的文件由 `scripts/` 生成（v0.6.0 起为 `build-client.mjs`），不从 `lib/` 反向手写；
   产物随源码一起提交（插件通过 `link:` 从仓库目录加载）。
9. **先提案后代码**：会改变运行行为的改动（功能 / BUG / 优化）先在
   [`docs/roadmap.md`](./docs/roadmap.md) 登记 `R-<n>`，再按
   [`docs/changes/template.md`](./docs/changes/template.md) 写提案（含 ≥ 2 条实现路径对比）→
   用户选路（提案 `approved`）→ 再按提案执行；「顺手一起做」视为违规。
   只改文档 / 注释 / 格式，或用户当轮已明确指定具体项，不在此列。
10. **View 样式统一走 DSH 设计令牌**：v0.16.0 起样式注入器与基础块在 `src/client/kernel/theme.js`，
    各能力只 `registerStyleBlock('<id>', css)` 注册自己的片段（projects / tasks 各一块，单 `<style data-dsh-vibe-studio-style>` 标签）；
    类名统一 `vibe-*`，颜色 / 圆角 / 字体消费宿主 `--dsw-*` / `--dsh-*` 变量并带 fallback；
    **不写死颜色值与内联主题色**，不引第三方 CSS / 图标包 / UI 组件包（INV-4 / mainline D22 / D27）。

## 3. 自检 / 验收（改完跑一遍）

```bash
pnpm check                        # 拼装产物 + 语法 + host / client 探针 + 文档配对 / 索引 / 链接 / 版本一致
node scripts/build-client.mjs     # 只拼装 client（src/client/** → lib/client.js，零第三方依赖）
node scripts/build-modules.mjs --check   # 功能台账：src/**/*.js 是否全部有归属（漏登记即红）
node scripts/build-modules.mjs --emit-project   # 派生本仓的 .vibe-studio/modules.json（演示台账，唯一写盘路径）
node scripts/eval-modules.mjs            # 台账检索自测：hit@1 / hit@3 低于基线即红（--verbose 看每条 top3）
node scripts/probe-host.mjs       # 只跑 host 探针（假 ctx / 假 webServer / 假 subprocess，零联网）
node scripts/probe-client.mjs     # 只跑 client 探针（假 ModuleLoader / 假 React + hook 运行器，不装真实 React、零联网）
node --check src/index.js && node --check lib/client.js
node -e "import('./src/index.js').then(m => console.log(m.name))"   # 应输出 dsh-vibe-studio
git status --short                # 确认没有把源码写进 lib/、没有未同步文档
```

> host 探针会验证配置 schema（`Config`），解析 `@deepseek-ai/schemastery` 依赖仓库根
> `node_modules/` 的共享副本（PROFILES.md §2）；插件目录本身不安装依赖（`pnpm-workspace.yaml`）。

结构抽查（目录建起来后才有输出；有输出即违反 §3 依赖方向，需修）：

```bash
node scripts/build-client.mjs --check                      # 产物与源码必须一致（不一致即忘记重新拼装）
grep -rn "react" src/client/capabilities/*/model/ 2>/dev/null            # 应为空：Model 不碰 React
grep -rnE "from '.*(view|viewmodel)" src/client/capabilities/*/model/ 2>/dev/null   # 应为空：Model 不依赖上层
```

## 4. 参考

- 仓库纪律与范围：[`../../AGENTS.md`](../../AGENTS.md)
- 文档入口 / 索引：[`docs/README.md`](./docs/README.md)
- 主线与硬约束：[`docs/mainline.md`](./docs/mainline.md)
- 需求账本：[`docs/roadmap.md`](./docs/roadmap.md)
- 提案流程与模板：[`docs/changes/README.md`](./docs/changes/README.md)、[`docs/changes/template.md`](./docs/changes/template.md)
- 本插件结构约束：[`docs/structure.md`](./docs/structure.md)
- 计划模式技能：[`.agents/skills/vibe-studio-plan/SKILL.md`](./.agents/skills/vibe-studio-plan/SKILL.md)
- 分层 / 构建链活样例：`self-made/dsh-image-studio/`（MVVM + MVC）、
  `self-made/dsh-live-preview/`（Vite + wrap-client）、`self-made/dsh-web-client/`（工程形态基线）
- 渲染树 / 选座：`../../docs/dsh-ui-render-tree.md`
