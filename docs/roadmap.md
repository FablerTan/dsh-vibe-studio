# 路线图（需求账本）

> 当前版本 0.39.0（以 `package.json` 为准）· 最后更新 2026-11-12 ·
> **状态：地基可用、主页看板 + 创建子页 + 纳管子页 + 项目工作台（R-28：左状态 / 右待办两栏 + 设置页（插件事实 / 只读差异）+ AI 状态库 + `project-status` 技能 + host 聚合待办）+ 会话交接 + 最近项目回退发现 + 多模板 / skills + 配置入口 + DSH 风格 UI + 主页标题 / 副标题文案 + 入口合并 / 面板左下角设置占位 + R-21 内核接缝 + R-22 任务看板 + R-26 任务自动派单与复核回流 + R-27 任务独立左栏入口 + R-35 待办改为任务投影（单一事实源 = 任务库）+ R-36 待办行内动作（改内容 / 转就绪）+ R-37 界面示意图（`sketches` 能力 + 工作台二级页）+ R-38 界面示意图技能（`project-sketch` 内容资产）+ R-39 界面示意图组件帮助（帮助弹窗：51 个组件的中文名 / 用处）+ R-40 界面示意图元素模型重构（ui-sketch/v2：11 个原语 + 变体 + 24 个语义标签 + justify/align/gap/fill 布局意图）+ R-41 界面示意图画面插槽（第 12 个原语 `screen` + `switch` 动作：区域只读内嵌另一屏、由其他组件切换）+ R-42 界面示意图操作提示改为浮动 toast（不挤压画布）+ R-43 弹性空白补齐纵向占位 + R-44 弹性（layout.fill）文案按父容器方向说清楚 + R-45 size 与 fill 交叉轴冲突（fill 优先）、R-46 检查器 hint 主入口、R-47 尺寸与弹性合并为 `layout.sizing`、R-48 左栏三页签、R-49 顶栏收敛、R-50 画布缩放（含 v0.36.1 角标补丁）、R-51 示意图独立左栏入口「UI/UX」与两级选中器、R-52 macOS 桌面端窗口顶带避让均已落地**
> （目标 v1.0.0 = 主页 + 创建闭环 + 纳管闭环，三项代码工作已齐，待实机验收后确认版本号）
> 产品愿景见 [product-vision.md](product-vision.md)：主页项目看板 / 创建子页 / 纳管子页 / 项目工作台（原详情子页）。

主线与硬约束在 [mainline.md](mainline.md)，结构在 [structure.md](structure.md)，
提案在 [changes/](changes/README.md)。本文只回答「准备做哪些能力、到哪一步」，
**需求状态只在这里维护**。

## 当前状态

- **已完成（工程底座，无功能）**：v0.1.0 bundle 装配面 + host / client 空入口；
  v0.2.0 结构约束（`src/` / `lib/` 分离、`docs/structure.md`、`AGENTS.md`、`pnpm check`）；
  v0.2.1 文档体系（本目录）；v0.3.0 更名 `dsh-vibe-studio`（定位扩为 vibe coding 工作台，初始化是首个能力）；
  v0.3.1 计划模式技能（`.agents/skills/vibe-studio-plan/`：只讨论 / 调研 / 写文档，不写实现）；
  2026-11-05 开发循环三技能（`.agents/skills/vibe-studio-{modules,ship,docs}/`：复用判断 / 收尾 / 文档归属，
  设计稿 [dev-loop-skills.md](dev-loop-skills.md)，D31）——工程底座，非需求，不占版本号。
  2026-11-05 **v0.20.0 开发循环第二步**：功能台账 `docs/modules/index.json`（`schema: 1`）+
  `scripts/build-modules.mjs --check`（文件全覆盖承重）+ 文档闸门级 1（头部流水棘轮）——工程底座，
  见 [提案 0025](changes/0025-module-ledger-and-doc-gates.md)。
  2026-11-05 **v0.21.0 开发循环第二步之二级**：文档闸门级 2（提案状态一致 / 能力精确配对 / 易变计数禁令）+ 头部流水迁移（AGENTS / mainline / structure / roadmap 全部降到目标 5 行以内）——工程底座，见 [提案 0026](changes/0026-doc-gate-level-2.md)。
  2026-11-05 **v0.22.0 开发循环第二步之三级**：豁免留痕（`--allow=<理由>` + 提交回溯审计）+ 台账检索自测（`retrieval.json` 用例 / hit@1 基线棘轮）+ 详解 md 覆盖棘轮——工程底座，见 [提案 0027](changes/0027-doc-gate-level-3.md)。
- **v0.4.0 地基（提案 0002，路径 A）**：host 5 条路由（`projects` / `project` / `run` / `state` /
  `cancel`）、项目锚点 `vibe-studio.json` 与发现、模板渲染与计划摘要、零覆盖执行与幂等、
  git init 与提交前 hook（缺 `subprocess` 降级）、DSH 插件模板；`scripts/probe-host.mjs`
  24 项断言纳入 `pnpm check`。**面板 UI 仍为零**。
  **2026-11-04 实机闭环验收通过**（重启 desktop profile GUI 后：`projects` 200、`plan` 零写入、
  `apply` 落 7 文件 + `git init` + hook、纳管幂等、错误码稳定）。
- **v0.5.0 主页看板（R-8）**：client 半身注册左栏 `sidebar.panellist`「工作台」入口与 `main` 同名 key 面板；
  项目卡片（显示名 / 模板与 id / 绝对路径 / 状态）、两种空态（没配扫描目录 / 没有被管理的项目）、
  读取失败的降级错误态 + 重试 + 刷新，以及新建 / 纳管两个入口按钮（向导本体未做，点击给出说明）。
  数据只经 `GET /dsh-vibe-studio/projects` 只读获取；`scripts/probe-client.mjs` 26 项断言纳入 `pnpm check`。
- **v0.6.0 创建子页（R-9）**：面板内「新建项目」进入创建子页——填表（项目名称 / 显示名称 / 目标位置 /
  是否启用 git）→ 生成计划（只读）→ 计划预览（目标目录 / 模板 / 文件树与写入跳过统计 / manifest / git 动作 /
  计划摘要）→ 确认执行（带 `planDigest` + `createdAt`）→ 逐行日志 + 取消 → 完成态；失败态原样展示 host 文案
  并按 code 给下一步提示。表单只判必填项，格式 / 路径 / 目录占用由引擎判定（INV-1）；只有用户点击才发写请求
  （INV-5）；任务走 `jobId` 轮询 + 400 行滚动日志（INV-6）。**结构**：`src/client.js` 拆为 `src/client/**`（MVVM），
  由 `scripts/build-client.mjs` 零依赖拼装成 `lib/client.js`；`scripts/probe-client.mjs` 扩到 43 项断言。
- **v0.7.0 纳管子页（R-10）**：`GET /projects` 的响应新增 **`candidates`**（扫描目录里没有
  `vibe-studio.json` 的既有目录，仅作纳管选择列表，不构成第二份清单，INV-10）；面板「纳管已有项目」
  进入纳管子页——候选目录点选或手填绝对路径 → **差异预览**（只读 `GET /project?path=`：归属 / 模板 /
  将写入与跳过的文件树 / manifest / git / 计划摘要）→ **确认补齐**（`apply` + `kind:"adopt"`，带同一份
  `planDigest` + `createdAt`）→ 逐行日志 + 取消 → 完成态；已有文件一律零覆盖（INV-5），预览阶段零写请求。
  任务轮询抽到 `src/client/viewmodel/job-tracker.js` 供创建 / 纳管共用。`scripts/probe-host.mjs` 27 项、
  `scripts/probe-client.mjs` 57 项断言纳入 `pnpm check`。
- **v0.7.1 最近项目回退发现（R-15）**：创建 / 纳管成功后 host 记一条**最近项目缓存**
  （`~/.dsh/storages/dsh-vibe-studio/recent.json`，`DSH_HOME` 优先；本机缓存、不入库、可重建，D13）；
  `GET /projects` 合并缓存并用 `recent: true` 标注——**没配 `config.projectParent`、或项目不在扫描目录下时，
  主页也能看见刚处理过的项目**，重启 GUI 后仍在；每条仍要求读到合法 `vibe-studio.json` 才进清单（INV-10），
  manifest 缺失即从缓存清理，与扫描结果按路径去重。client 侧：卡片带「最近」标记、元信息行说明、创建 / 纳管
  完成回到主页给完成提示，未配目录的空态补「纳管」引导。host 探针 31 项、client 探针 61 项。
- **v0.8.0 多模板（R-3）**：模板目录新增 `template.json` 元数据（引擎读取、不安装），引擎新增通用派生变量
  （className / version / minAppVersion / author / description / isDesktopOnly / 年份 / 日期 / main.js 段落）；
  新增 `obsidian-plugin` 模板（从 `obsidian-plugin/skills/plugin-scaffold` 移植模板 + docs 骨架）；
  `GET /projects` 增加只读 `templates`（路由仍 5 条）；创建 / 纳管子页加**模板下拉**。
  host 探针 35 项、client 探针 65 项；实机步骤见提案 0007 §8。
- **v0.9.0 skills 选择与复制（R-4）**：新增 `src/assets/skills/`（vendor 4 个 Obsidian 技能，排除 `data/cache`）
  + `catalog.json`（名称 / 说明读 `SKILL.md` frontmatter）+ `src/host/model/skills.js`；计划把技能展开成文件并生成
  `.dsh/skills/<id> -> ../../skills/<id>` 相对链接（DSH 模板落 `.agents/skills/`），摘要覆盖；apply 零覆盖复制、
  建链失败降级；`GET /projects` 增加 `skills`，`GET /project` 支持 `template` / `skills` / `mergeManifest`（D20）。
  纳管已有 manifest 默认 `skip`（B 加强版），勾选「同时合并 manifest.skills」才 `update` 合并。
  host 探针 44 项、client 探针 73 项；实机步骤见提案 0008 §8。
- **v0.10.0 projectParent 配置入口（R-16）**：host 导出 `Config`（`projectParent` volatile，
  `createRequire` 软取宿主 schemastery、取不到降级为无 `Config`）并声明「自带配置页面」；client 在
  「插件」页 `plugins.bundle.config` 注册「项目父目录」卡片，经 `ctx.configForms` 读写 profile 的
  `config.projectParent`（设置服务写 Cordis patch，volatile 就地生效，无需重启 GUI）；
  主页 / 创建 / 纳管的「没配目录」提示改为指向该入口。host 探针 48 项、client 探针 78 项；
  实机步骤见提案 0009 §8。
- **v0.11.0 面板 UI 统一为 DSH 风格（R-17）**：`src/client/view/theme.js` 从内联样式对象改为
  **插件私有样式表 + DSH 设计令牌**——注入一张 `<style data-dsh-vibe-studio-style>`（幂等、
  document 缺失时静默跳过、失败不影响功能），类名统一 `vibe-*`；颜色 / 圆角 / 字体全部消费宿主
  `--dsw-alias-*` / `--dsw-radius-*` / `--dsh-font-family-code-default` 等变量并带深色 fallback，
  跟随宿主浅色 / 深色主题；规格对齐 DSH「插件」页（标题 20/28、内容最大宽 960、卡片圆角 20、
  按钮 / 输入框高 32 / 圆角 12、徽标高 18 / 字号 10、步骤分段控件、文件树 / 日志 markdown-code-block 底、
  状态色 color-mix 叠色）。纯样式变更：功能 / 契约 / 路由 / 数据形状不变，host 48 / client 78 项断言不变，
  零新增依赖（INV-4）；实机走查步骤见提案 0010 §8（样式预览见 §10）。
- **v0.11.1 主页页标题改为 Vibe Studio（R-18）**：主页 `h2.vibe-title` 文案由「项目看板」改为
  **「Vibe Studio」**，与产品名 / 副标题（"由 Vibe Studio 管理"）一致；左栏入口仍「工作台」，
  创建子页「新建项目」/ 纳管子页「纳管已有项目」的标题不变；纯文案变更（无契约 / 路由 / 数据形状变化）。
  `scripts/probe-client.mjs` 把标题断言从"渲染文本包含"改为按 `.vibe-title` **精确断言**，断言总数仍 78 项；
  实机需重启该 profile 的 GUI 后看主页页头。
- **v0.11.2 主页副标题改为 vibe coding 项目（R-19）**：主页 `p.vibe-subtitle` 由「看见、创建、纳管由 Vibe Studio
  管理的 DSH 插件 / Obsidian 插件项目。」改为「看见、创建、纳管由 Vibe Studio 管理的 **vibe coding 项目**。」
  ——页头不再把工作台能力窄化成两类模板；模板清单 / 下拉、卡片、空态与创建 / 纳管子页文案均不变；
  纯文案变更，host 48 / client 78 项断言不变。
- **v0.12.0 会话交接（R-11）**：执行结束（apply 成功 / 失败）由 host 建**绑定目标项目目录的独立会话**并投递
  **结构化交接**：成功含项目 / 模板 / skills / 写入与跳过统计 / git 与 hook / manifest / 警告 + 「先汇报再动手」；
  失败含失败阶段 + 错误 + 原始 stderr（git 诊断）+ 日志尾。任务状态新增只读 `handover`（交付失败只降级、
  **不改判任务终态**）；client 成功后自动跳转（`ctx.uiWorkspace.openSession`，只跳一次），失败停在面板给
  「打开交接会话」；`plan` / 取消不交接；缺会话服务 / `uiWorkspace` 时显示原因不阻断。新增 host
  `model/handover` + `controller/session-handover`、client `model/handover`；host 探针 54 项 / client 82 项。
  提案 [0013](changes/0013-session-handover.md)，实机步骤见提案 §8。
- **v0.13.0 项目详情子页（R-12）**：主页项目卡改为**可点**（鼠标 / Enter / 空格）→ 面板内「项目详情」子页：
  元信息（项目 id / 显示名 / 模板 / 绝对路径 / 状态 / 创建时间 / 技能 / git 与 hook / manifest schema）+
  **只读**补齐差异预览（复用既有 `GET /project?path=` 的 adopt 计划：补齐 / 跳过统计、文件树、manifest 与 git 动作、
  计划摘要、警告）。「刷新」重新只读拉取；「去纳管子页补齐」只预填路径并切页（写盘仍在确认补齐之后，INV-5）；
  读取失败给错误态 + 重试，plan 不可用时展示 host warning 且元信息仍可读。host **零改动**（路由仍 5 条），
  client 新增 `model/project-detail` / `viewmodel/use-project-detail` / `view/detail-panel`；
  host 探针 54 项不变、client 探针 82 → **90** 项。提案 [0014](changes/0014-project-detail-page.md)，
  实机步骤见提案 §8。
- **v0.19.2 补齐差异移入设置页（R-28 修正 2）**：按用户截图「补齐差异移到设置按钮点开的页面、不要在外面展示」，
  面板左下角「设置」从占位变成真入口（打开 `settings` 设置页：项目级只读补齐差异 + 去纳管子页补齐），
  工作台主页删掉差异模块；无选中项目时设置页给提示、不发详情请求；host / 契约 / 存储零改动，
  host 探针 96 项不变、client 探针 146 项；提案 [0024](changes/0024-settings-page-diff.md)，实机步骤见提案 §8。
- **v0.19.1 工作台去掉页内 tab（R-28 修正）**：按用户截图「工作台只有一个主页、其它内容按钮跳转、待办直接显示」
  改写工作台——单页（状态 / 事实两栏 + 待办同屏 + 差异摘要与「查看差异」按钮）+ `workspace-diff` 只读子页
  （返回工作台 / 刷新 / 转纳管，切页不重复请求）；host / 契约 / 存储零改动，host 探针 96 项不变、
  client 探针 145 项（断言重排）；提案 [0023](changes/0023-workspace-single-page.md)，实机步骤见提案 §8。
- **v0.19.0 项目工作台（R-28）**：项目详情页升级为**项目工作台**（页内 概览 / 待办 / 差异 三 tab）；
  概览 = 左「项目状态（AI 维护的状态库 `.vibe-studio/status.json`）」+ 右「插件事实（manifest）」；
  待办 = host 聚合的单一清单（任务待复核 / 就绪 + 差异 + 未决决策，固定排序）；差异 = 只读补齐预览（转入 tab）。
  host 新增 `model/status.js`（只读解析 / 逐字段归一化 / 坏文件只给 `statusError`）与 `model/todos.js`（待办聚合），
  `GET /projects/item` 增量返回 `status` / `statusError` / `todos` / `todosError`（**不新增路由**）；
  任务读面由组合根注入 `readTasks`（能力之间仍零 import）；assets 新增内置技能 `project-status`（两个模板都适用）；
  client 页面 id `detail` → `workspace`、`WorkspacePanel`（三 tab）、`model/project-status.js`（展示口径）、
  纳管向导 `prefill`、创建页默认勾选 `project-status`。host 探针 88 → **96** / client 探针 139 → **145** 项；
  提案 [0022](changes/0022-project-workspace.md)，实机步骤见提案 §8。
- **v0.14.0 入口合并 + 面板左下角设置占位（R-20）**：主页页头与空态都只保留一个**新建项目**按钮
  （去掉平级的「纳管已有项目」）；创建子页 / 纳管子页页头新增 `PageSwitch` 模式切换
  （「新建项目 | 纳管已有项目」），纳管能力仍一键可达，两套向导本体不变；**工作台面板内容区左下角**
  （`.vibe-shell` 外壳 + 绝对定位）新增「设置」按钮（齿轮 + 文字），**纯占位**：
  点击不打开任何内容、不读写配置、不新增路由、不占 DSH 左栏座位；host 零改动（路由仍 5 条），
  client 探针 90 → **94** 项。提案 [0015](changes/0015-merged-entry-and-settings-placeholder.md)，实机步骤见提案 §8。
- **2026-11-04 用户指定「新增 Obsidian 插件模板 + 创建 / 纳管时选择 skills」**：拆成两份提案——
  [0007](changes/0007-multi-template-engine.md)（`R-3`）**已实施 v0.8.0**；
  [0008](changes/0008-skills-catalog.md)（`R-4`）**已实施 v0.9.0**（纳管按 B 加强版默认不改 manifest）。
- **未开始（代码层面）**：agent 工具、locale / 错误分级；项目详情页的结构 / 流程可视化属候选；多能力内核接缝与新增能力见 `R-21 ~ R-25`。
- **R-16（v0.10.0）已实施**：配置入口见 [提案 0009](changes/0009-project-parent-entry.md)，
  实机验收待用户重启该 profile 的 GUI 后按提案 §8 走一遍。
- **R-1 暂缓（2026-11-04 用户：暂时不做、先不实现内容）**：[提案 0001](changes/0001-host-endpoints-and-job-runner.md)
  内容保留、状态 `rejected`（暂缓理由见提案 §10）。同日调研发现其进程层 API 与现状不符
  （应走 `ctx.subprocess.spawn`，不是 `ctx.shell`），且数据面设计已被
  [提案 0002](changes/0002-project-anchor-and-scaffold-engine.md) 取代——0001 只作历史记录保留。
- **2026-11-05 多能力规划**：用户确认先落架构文档（[capability-architecture.md](capability-architecture.md)），
  **第一个新能力定为任务看板**；需求池新增 `R-21 ~ R-25`（均未立项 / 待提案，P0 内核接缝先行）。
- **2026-11-05 R-21 提案**：用户「写R21提案吧」→ 按 INV-9 写 [提案 0016](changes/0016-capability-kernel-p0.md)
  （P0 内核接缝，路径 A / B / C 对比）；用户「直接B，其他的按默认」→ **选路径 B 并置 approved**：
  一次性落 kernel + canonical 路由 + operation 注册表 + 带前缀 jobId，旧 5 条 URL 长期 alias；
  存储迁移 / 配置嵌套 / events·session 按默认不做。**已按路径 B 实施为 v0.15.0**（canonical 6 条 + 旧 alias 4 条、operation 注册表、`jobId = projects:<action>-<uuid>`；host 61 / client 96 项断言，`pnpm check` 全绿；实机待用户重启 GUI 后验收）。

- **2026-11-06 路线确认（D38，先散后统）**：用户「先加需要在 vibe coding 时使用的工具，并列的放上去，等工具完善了再想办法统合做统一管理面板」；
  结论：**UI 聚合后置、契约统一前置**——新工具先落成一个 capability，左栏座位只给**模式级**能力（工作台 / 任务 / 素材库），
  **功能级**能力从一开始就进所属面板的二级页 / 设置页；统合时只改能力描述符的 `panel` 字段（`CapabilityNav` 已支持 >1 能力时自动出导航）。
  工具清单下一轮再定，本轮**不占 `R` 号**、不动 `src/`；判据与理由见 [mainline D38](mainline.md)。

- **2026-11-06 新需求立项（R-34，MCP 管理）**：用户「为插件添加一个 mcp 管理的功能，方便为不同的项目配置不同的 mcp」→
  计划模式只读调研（DSH 的 MCP 机制 / GUI 现有 MCP 面）后选定**路径 A「按项目分配 + 会话级工具可见性过滤」**：
  项目内 `.vibe-studio/mcp.json` 只存 `serverName` 白名单、工作台设置页勾选、`agent/created` 时用
  `ctx.tools.restrict` + `guard` 收窄该会话的 MCP 工具；全局 MCP 行与连接不变、缺文件 = 不限制（零行为变化）、
  零新增依赖。提案 [0034](changes/0034-mcp-management.md) **已实施为 v0.26.0**（host 137 / client 184 项断言，`pnpm check` 全绿；实机待重启该 profile 的 GUI 后按提案 §8 验收）。

- **v0.29.0 界面示意图（R-37）**：新增第三个能力 `sketches`（D38 **功能级**：工作台二级页「界面示意图」）。数据是主体——
  项目内 `.vibe-studio/sketch/<kebab>.json` 存 `ui-sketch/v1` 文档（六型画面 / 51 个受控 role / 真实文案 + 一句 hint / 布局意图 /
  动作 / 数据示例 / 状态 / 风格锚点），渲染只是其中一种视图；编辑器支持打开 AI 产出的 JSON 改（拖拽只落「换容器 / 重排 /
  尺寸档位 / 对齐」意图，不产生坐标与像素）、六型预览、撤销栈、问题面板、导出 JSON + 压缩树；保存只在用户点击时写盘，
  带 `baseDigest`，过期 409 `SKETCH_STALE` 并给只读差异 / 重新载入 / 保留本地。契约只在 `sketch-contract.js` 一份（INV-1），
  A1 一次性原型已删除，格式文档见 [sketches.md](sketches.md)；host 151 / client 204 项断言，`pnpm check` 全绿；
  实机需重启该 profile 的 GUI。

- **v0.32.0 界面示意图元素模型重构（R-40）**：`ui-sketch/v2` 把「组件」从 51 项 role 收敛为
  **11 个布局 / 内容原语 + 变体 + 可选语义标签**（HStack / VStack / ZStack / Spacer / Text / Icon / Image /
  Control / Data / Block / Divider）；布局补 `justify`（主轴）/ `align`（交叉轴）/ `gap` / `fill`
  （`fill: main|cross|both` = 元素自己请求占满，等价 SwiftUI `frame(maxWidth:.infinity)`；容器 `justify:between`
  或显式 `spacer` = Spacer 的两种写法）；调色板 / 检查器 / 帮助弹窗 / 图层树全部按原语组织，组件定义改为
  描述符注册表（新增组件 = 一条描述符 + 一个视觉脸）；**v1 文档不做兼容**（打开即报旧格式，仓库演示草图一次性迁移）。
  host 语义零改动（**信封格式在 v0.32.1 同步升 v2**，见下段）；格式文档见 [sketches.md](sketches.md)，
  提案 [0039](changes/0039-sketch-element-model.md)；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**。

- **v0.32.1 修复界面示意图「保存失败」（R-40 收尾缺陷）**：host 写面信封 `serializeSavableDocument` 的
  `SKETCH_FORMAT` 仍写死 `ui-sketch/v1`，v0.32.0 之后**任何一次保存**（含新建草图）都被 400 `SKETCH_INVALID`
  拒掉。修法：host 常量升 `ui-sketch/v2`；host 探针夹具改 v2 并把「v1 文档写面 → 400」钉成用例；client 探针
  直接 import host 常量断言两侧同值（防再漂移）。存储流程 / 路由 / 错误码零变化。

- **v0.33.1 界面示意图操作提示改为浮动 toast（R-42）**：保存结果 / 拖动插入结果 / 校验原因等 2.6s 瞬态提示
  不再以整行横幅插在编辑器顶部（会把画布往下挤），改为**编辑器底部居中的浮动 toast**（绝对定位 +
  `pointer-events: none`，不参与排版、不挡拖拽）；需要停留的保存错误 / 冲突 / AI 外部更新 / 坏文件横幅保持原位。
  文案与自动消失时长不变，`data-vibe-sk-notice` 探针契约不变，host 零改动。

- **v0.33.2 弹性空白补齐纵向占位（R-43）**：`spacer` 的投影一直是 `flex: 1 1 auto`（两轴都吃剩余空间），
  但容器 wrapper 是普通 block、子层 `.vibe-sk-kids` 高度只由内容决定——容器被拉伸（画面根 / `fill: main`）时，
  多出来的高度留在 kids 外面，所以只有横向占位、纵向长不大。修法纯样式块：容器 wrapper 改纵向 flex +
  `.vibe-sk-el--container > .vibe-sk-kids { flex: 1 1 auto; min-height: 0 }` 填满容器，spacer 虚线块两个方向填满，
  插槽内嵌画面同口径；契约 / 投影 / host 零改动。

- **v0.33.3 弹性（layout.fill）文案按父容器方向说清楚（R-44）**：用户问「其他元素是不是也可以加上弹性属性
  自动占满空白」，确认 `layout.fill` 早已存在、v0.33.2 后纵向也生效；按用户选的 A 路径只改说明——右栏下拉选项
  按父容器方向命名（vstack → 纵向主轴 / 横向交叉轴；hstack 反过来），提示行讲清「只改布局占位、元素视觉大小不变」，
  zstack 子元素与 root 直接说「不生效」及替代做法；选项值 / 契约 / 文档格式零改动。

- **v0.33.4 修复 size 压过 fill 交叉轴占满（R-45）**：纵向容器里 `layout.size` 的固定宽度会挡住
  `fill: cross / both` 的 `align-self: stretch`，用户选了「两个方向都占满」左右仍不满。投影层改为
  「纵向父容器 + fill 占交叉轴时不写 width」（横向父容器不变），检查器在冲突组合下灰掉 size 档位并说明。

## 需求池（未开工，按依赖顺序）

| 能力                             | 说明                                                                                                         | 依赖               | 状态                                                                                                                                                                                                                                                              |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-1 host 四端点 + 任务运行器（数据面，旧）    | `catalog` / `run` / `state` / `cancel` + 错误信封 + `jobId`                                                    | 无                | **⏸ 暂缓**；数据面设计由 R-7 / 提案 0002 取代（0001 保留）                                                                                                                                                                                                                       |
| R-2 内容资产：DSH 插件模板              | 最小骨架（`package.json` / `cordis.patch.yml` / `AGENTS.md` / `README.md` / `.gitignore`），从 `dsh-web-client` 抽取 | 无                | ✅ 已完成（v0.4.0，随插件分发）                                                                                                                                                                                                                                             |
| R-3 内容资产：Obsidian 插件模板         | 模板选择 + Obsidian 社区插件骨架（`manifest.json` / `src/main.ts` / 构建配置 / docs 骨架），并引入模板元数据 `template.json`          | 无                | ✅ 已完成（v0.8.0；路径 A：元数据 + 通用变量；host 35 / client 65 项断言；实机步骤见提案 0007 §8）                                                                                                                                                                                           |
| R-4 内容资产：skills catalog        | 可复制技能目录 + `catalog.json`（id / 名称 / 说明 / 适用模板）；创建 / 纳管多选；纳管按 B 加强版处理 manifest；openspec 一类标「CLI 生成型」不复制      | 无                | ✅ 已完成（v0.9.0；路径 A：资产 + catalog + 复制 / 相对链接；host 44 / client 73 项断言；实机步骤见提案 0008 §8）                                                                                                                                                                             |
| R-5 项目锚点与发现                    | `vibe-studio.json` 识别、扫描、状态判定；本期只做进程内扫描（无磁盘缓存）                                                             | 无                | ✅ 已完成（v0.4.0，实机验收通过）                                                                                                                                                                                                                                            |
| R-6 脚手架引擎                      | 模板渲染 / 计划 / 零覆盖 apply / 幂等 / `git init` / hook / manifest 写入；skills 复制待 R-4 有资产后接入                         | R-2~R-5          | ✅ 已完成（v0.4.0，实机验收通过；skills 为空数组）                                                                                                                                                                                                                                |
| R-7 数据面（jobs + 端点）             | 项目发现 / 计划 / 执行 / 状态 / 取消端点；`jobId` 逐行日志、错误信封                                                               | R-5 / R-6        | ✅ 已完成（v0.4.0，实机验收通过）                                                                                                                                                                                                                                            |
| R-8 主页看板 + 两个入口                | 卡片列表 / 空态 / 新建与纳管按钮                                                                                        | R-7              | ✅ 已完成（v0.5.0；26 项 client 断言；两个按钮的向导本体在 R-9 / R-10）                                                                                                                                                                                                              |
| R-9 创建子页                       | 填表（基础信息 / 模板 / skills / git / hook）→ 计划预览 → 执行日志                                                           | R-6 / R-7        | ✅ 已完成（v0.6.0；模板固定走引擎默认、skills 待 R-4；43 项 client 断言；实机步骤见提案 0004 §8）                                                                                                                                                                                             |
| R-10 纳管子页                      | 扫描既有项目 → 差异预览 → 非破坏补齐（零覆盖）                                                                                 | R-6 / R-9        | ✅ 已完成（v0.7.0；`projects.candidates` + `GET /project` 预览 + `apply kind=adopt`；host 27 / client 57 项断言；实机步骤见提案 0005 §8）                                                                                                                                            |
| R-11 会话交接                      | `sessionController.create` + `prompt` 投递结构化交接 + 客户端跳转                                                      | R-9              | ✅ 已完成（v0.12.0；[提案 0013](changes/0013-session-handover.md) 路径 A + §9 默认值；host 54 / client 82 项断言；实机步骤见提案 §8）                                                                                                                                                     |
| R-12 项目详情子页                    | 元信息 + 只读补齐差异预览；结构 / 流程可视化后置（候选）                                                                            | R-8              | ✅ 已完成（v0.13.0；复用 `GET /project` 只读详情，host 零改动；host 54 / client 90 项断言；实机步骤见提案 0014 §8）                                                                                                                                                                          |
| R-13 agent 工具 `project_init`   | `action: catalog \| plan \| apply \| check`，与面板共用 operation 层                                              | R-10             | 未立项（后置）                                                                                                                                                                                                                                                         |
| R-14 locale 双语 + 错误分级          | 切语言即时刷新；字段级 / 任务级 / 系统性三级错误                                                                                | R-9              | 未立项（后置）                                                                                                                                                                                                                                                         |
| R-15 最近项目回退发现                  | 创建 / 纳管后落本机缓存；`projects` 合并并标 `recent`；主页完成提示 + 「最近」标记                                                     | R-10             | ✅ 已完成（v0.7.1；`~/.dsh/storages/dsh-vibe-studio/recent.json` 可重建；host 31 / client 61 项断言；实机步骤见提案 0006 §8）                                                                                                                                                         |
| R-16 projectParent 配置入口（「插件」页） | 「插件」页 `plugins.bundle.config` 卡片读写 profile 的 `config.projectParent`；host 导出 volatile `Config`，保存立即生效       | R-7              | ✅ 已完成（v0.10.0；`ctx.configForms` + host `Config`；host 48 / client 78 项断言；实机步骤见提案 0009 §8）                                                                                                                                                                        |
| R-17 面板 UI 统一为 DSH 风格          | 样式改为 DSH 设计令牌 + 插件私有样式表（注入 `<style data-dsh-vibe-studio-style>`，`vibe-*` 类名），跟随宿主浅色 / 深色主题，零新增依赖           | R-8 / R-9 / R-10 | ✅ 已完成（v0.11.0，纯样式变更；host 48 / client 78 项断言不变；实机走查见提案 0010 §8）                                                                                                                                                                                                  |
| R-18 主页页标题改为 Vibe Studio       | 主页 `h2.vibe-title` 文案「项目看板」→「Vibe Studio」，与产品名 / 副标题一致；左栏入口仍「工作台」，子页标题不变                                   | R-8              | ✅ 已完成（v0.11.1，纯文案；host 48 / client 78 项断言不变（标题改精确断言）；实机看主页页头即见，见提案 0011 §8）                                                                                                                                                                                     |
| R-19 主页副标题改为 vibe coding 项目    | 主页 `p.vibe-subtitle` 文案「DSH 插件 / Obsidian 插件项目」→「vibe coding 项目」，页头不把能力窄化成两类模板；模板清单 / 子页文案不变               | R-8              | ✅ 已完成（v0.11.2，纯文案；host 48 / client 78 项断言不变；实机看主页副标题即见，见提案 0012 §8）                                                                                                                                                                                             |
| R-20 入口合并 + 面板左下角设置占位          | 主页 / 空态只留「新建项目」；创建 / 纳管子页页头用模式切换互达；工作台面板内容区左下角加「设置」占位按钮（点击不打开内容、不占左栏座位）                                    | R-8 / R-9 / R-10 | ✅ 已完成（v0.14.0；host 零改动 / client 90 → 94 项断言；实机步骤见提案 0015 §8）                                                                                                                                                                                                    |
| R-21 内核接缝（capability kernel）   | 能力注册表 / 路由命名空间 / operation 注册表 / job 命名空间 / 分域存储 / 事件 / 会话桥 / 配置聚合；现有代码机械搬入 `capabilities/projects`，行为零变化  | 无                | ✅ 已完成（v0.15.0；[提案 0016](changes/0016-capability-kernel-p0.md) 路径 B：canonical 路由 + 旧 URL alias + operation 注册表 + 带前缀 jobId；host 61 / client 96 项断言）                                                                                                              |
| R-22 任务看板（第一个新能力）              | Task 领域模型（状态组与列解耦）/ 外部来源 upsert 字段 / 活动审计 / 看板 UI / 任务详情 / 与项目·会话·素材 id 关联                                 | R-21             | ✅ 已完成（v0.16.0；[提案 0017](changes/0017-task-board-p1.md) done，路径 A + A1 + 默认值；host 61 → 73 / client 96 → 124 项断言；v0.16.1 补看板拉满高度布局修正 [0018](changes/0018-task-board-fill-height.md)；v0.16.2 卡片状态下拉改原生拖拽 [0019](changes/0019-task-drag-and-drop.md)；实机待重启 GUI 后验收） |
| R-23 外部监测 → 提案                 | GitHub issues / PR 先行；连接器 / 去重 / 重试 / 投递审计 / 提案与人工确认 / agent 调研                                            | R-22             | 未立项（待提案）                                                                                                                                                                                                                                                        |
| R-24 素材库与图片加工                  | 内容寻址账本 / recipe 缓存 / 后台 job / 加工 seam（client Canvas → host subprocess → 可选 WASM）/ 安全限制                     | R-21             | 未立项（待提案）                                                                                                                                                                                                                                                        |
| R-25 局域网 / 手机网关                | 独立信任域 / 第二 WebServer 或独立网关 / 设备配对 token / 窄 API / 独立薄 UI / Tailscale·LAN TLS 拓扑                            | R-21             | 未立项（待提案；建议独立包 / 独立进程）                                                                                                                                                                                                                                           |
| R-26 任务自动派单与复核回流               | host 调度器（事件 + 轮询双通道）/ 就绪队列 / 并发上限（默认 3）/ 同项目互斥 / 自动转待复核 / 手动派单 / 看板派单条与暂停 / 会话桥提升到 kernel                  | R-22             | ✅ 已完成（v0.17.0；[0020](changes/0020-task-auto-dispatch.md) 路径 A + 默认值；host 73 → 88 / client 124 → 138 项断言；实机待重启 GUI 后按提案 §8.4 验收）                                                                                                                                 |
| R-27 任务独立左栏入口 | 任务页从工作台壳内搬出：左栏两个 `sidebar.panellist` 入口（`vibe-studio` / `vibe-studio-tasks`）+ 两个 `main` 面板；工作台只保留项目页面、移除壳内能力导航；任务看板内容与 host 契约不变 | R-21 / R-22 | ✅ 已完成（v0.18.0；[提案 0021](changes/0021-task-panel-sidebar.md) 路径 A + 默认值；client 138 → 139 项断言；host 88 项不变；实机待重启 GUI 后按提案 §8 验收） |
| R-28 项目工作台 | 项目详情升级为工作台：概览（AI 状态库 + 插件事实）/ 待办（任务 + 差异 + 决策）/ 差异子页；状态库 `.vibe-studio/status.json` + `project-status` 技能；任务看板不在该面板 | R-27 / R-12 / R-26 | ✅ 已完成（v0.19.0；[提案 0022](changes/0022-project-workspace.md) 路径 A + 默认值；v0.19.1 按 [0023](changes/0023-workspace-single-page.md) 改为单页 + 差异子页（去掉页内 tab）、v0.19.2 按 [0024](changes/0024-settings-page-diff.md) 把差异移入设置页；v0.23.7 按 [0029](changes/0029-project-skill-install-state.md) 修技能安装判定（按项目落点副本判断、不再拿 manifest 声明反推）；v0.24.1 布局修订：待办移到右栏与状态同排、插件事实整块移入设置页（不改数据面，刷新页面即可）；host 88 → 96 / client 139 → 145 项断言；实机待重启 GUI 后按提案 §8 验收） |
| R-29 项目功能台账（B 阶段） | 把功能台账做成**随项目走的内容资产**：项目内 `.vibe-studio/modules.json`（`schema: 1`）+ 技能 `project-modules` 维护、**插件只读**；工作台新增页面渲染项目功能图；沿用 D30 的「AI 维护 / 插件只读」与 D16 / D20 / D24 的「读面增量、不新增路由」 | R-21 / R-28 | ✅ 已完成（[提案 0028](changes/0028-project-module-graph.md) done：**v0.23.0 段一** 只读解析 + 覆盖率扫描 + `GET /projects/item` 增量字段 + 技能 `project-modules`（host 96 → 104 断言）；**v0.23.1 段二** 功能图页 `modules` + 工作台入口 + 三态降级（client 146 → 156 断言）；**v0.23.6** 视觉修订：选中详情固定底部可收起、设置入口只留看板页（不改数据面，刷新页面即可）；实机待重启 GUI 后按提案 §8 验收） |
| R-30 纳管预览与执行同口径（显示名称） | 纳管子页填了「显示名称」就必然 `PLAN_STALE`：预览 `GET /projects/item` 不带 `displayName`、`apply` 带，两次计划摘要对不上。给只读预览补 `displayName` 查询参数（D20 口径），client 预览把表单值传下去；不改摘要算法、不放宽护栏、不新增路由 | R-10 / R-4 | ✅ 已完成（v0.23.8；[提案 0030](changes/0030-adopt-preview-display-name.md) 路径 A：host `handlers.js` / `operations.project()` 收 `displayName`，client `fetchProjectDetail` + 纳管 `runScan` 透传；预览与执行入参逐项对齐，预览里的显示名称等于填写值；探针补「同参数可 apply」「预览不带而执行带仍 `PLAN_STALE`」；`pnpm check` 全绿；实机待重启 GUI 后验收） |
| R-31 内容冲突提示与覆盖授权 | 纳管 / 补齐时同名文件不再只判「存在」：只读比对内容，区分「内容一致」「内容不一致（冲突）」「非普通文件（不可覆盖）」；冲突在预览里单独成区、可逐项勾选，确认后只覆盖勾选项；默认零覆盖不变，摘要覆盖冲突事实（预览后文件被改仍 `PLAN_STALE`） | R-10 / R-6 | ✅ 已完成（v0.24.0；[提案 0031](changes/0031-conflict-overwrite.md) done，路径 A + 默认值：host 只读比对 / `conflict` 事实 / `overwrite` 白名单 / 摘要护栏 / 符号链接不写穿，client「内容不一致（K）」逐项勾选 + 设置页只读标记；默认行为不变；host 120 / client 169 项断言，`pnpm check` 全绿；实机待重启 GUI 后按提案 §8 验收） |
| R-32 forge 套装接入（变更请求状态 / worktree） | 把宿主实验性 forge 套装的事实用进本插件：**A 只读**——工作台看被管理项目的分支与打开中的变更请求 / 检查状态（`GET /projects/item` 增量字段，不新增路由）；**C 绑定**——任务卡显示关联变更请求（用 D27 预留的 `source` / `externalId`，不建第二份台账）；**B worktree**——任务派单进 `.agents/worktrees/` 隔离检出（会写用户仓库，须先改 INV-5 例外与 D28） | R-28 / R-22 / R-23 | 等你选路（[提案 0032](changes/0032-forge-integration.md) **draft**，2026-11-06 用户「暂时还不做，先写提案」；调研底稿 [forge-integration.md](forge-integration.md)） |
| R-33 待办快捷录入（新建待办绑定当前项目） | 工作台「待办」块加「＋ 新建待办」按钮：就地录入标题 → 自动带当前项目路径 → 新待办出现在清单里；复用任务能力的 `backlog`（任务面板「待办」列）作单一台账（D27），不新增存储 / 路由；待办聚合口径增补 backlog 来源（D30 增量），新建的待办**不会自动派给 DSH**（backlog 不进派单队列，D28 不变） | R-28 / R-22 | ✅ 已完成（v0.25.0；[提案 0033](changes/0033-todo-quick-add.md) **done**，2026-11-06 用户选路径 A + 默认值：待办块头「＋ 新建待办」→ 行内录标题（回车 / 保存）→ 组合根注入 `onCreateTodo` 复用 tasks create 建 backlog 任务（当前项目路径 + clientToken）→ 重拉详情；host 待办聚合增补 backlog（排最前 / `counts.todo` / 上限 20 条 + `hidden` 提示），软删与完成态不进；不写项目目录、不新增路由，backlog 不进派单队列；host 120 → 121 / client 169 → 170 项断言，`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（host 读面改了）；**v0.25.1 视觉修订**：待办条目边框加深一档（`border-l1` → `border-l2`，纯样式，刷新页面即可）） |
| R-34 按项目分配 MCP（会话级可见性过滤） | 工作台「设置」页给每个项目勾选「本项目会话可见哪些全局 MCP server」；项目内 `.vibe-studio/mcp.json`（schema 1）只存 `serverName` 白名单（不复制连接参数 / 密钥）；`agent/created` 时按 cwd 用 `ctx.tools.restrict` 收窄 `mcp__*` 工具、`guard` 限制 `mcp-resources` 参数；缺文件 = 不限制（现状），`enabled: []` = 全部屏蔽；`GET /projects/item` 增量 `mcp`（不新增读路由）+ 新增 canonical 写路由 `POST /projects/operations/mcp`；不写 profile、零新增依赖 | R-21 / R-28 | ✅ 已完成（v0.26.0；[提案 0034](changes/0034-mcp-management.md) **done**，路径 A + §9 推荐默认值：工作台设置页「MCP」区块 + 项目内 `.vibe-studio/mcp.json` 白名单 + `agent/created` 用 `tools.restrict`/`guard` 收窄；`GET /projects/item` 增量 `mcp` + 写路由 `POST /projects/operations/mcp`；host 137 / client 184 项断言，`pnpm check` 全绿；实机需重启 GUI——host 加了监听与路由） |
| R-35 工作台待办改为任务投影（单一事实源） | 工作台「待办」从「任务库 + 状态库未决决策 + 补齐差异」三源聚合收敛为**任务面板的只读投影**（backlog / 待复核 / 就绪）；未决决策与补齐差异不再进待办（决策留在「项目状态 → 决策」行、差异留在「设置」页，各有原位）；待办块加副标题交代事实源；`todos.counts` 收窄为 todo / review / ready，缺 tasks 读面时待办为空；不新增存储 / 路由 | R-28 / R-33 / R-22 | ✅ 已完成（v0.27.0；[提案 0035](changes/0035-todo-task-projection.md) **approved → done**，2026-11-06 用户「按纯任务投影实现」+ 三项拍板：决策差异不进待办 / 加副标题 / review 与 ready 保留；host `buildProjectTodos({ taskList })` 只产任务、client 只认 `kind:'task'`；host 137 / client 184 项断言，`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（host 读面形状收窄）） |
| R-36 工作台待办行内动作（改任务内容 + 转就绪） | 工作台「待办」每一行可就地改任务内容（首期标题 + 正文，走 tasks 既有 `update`）并手动把任务转成「就绪」（走 tasks 既有 `move`）；组合根注入回调（与 R-33 同一纪律，能力之间零 import）；host 只给待办条目增量 `revision`（不新增路由 / 存储）；「转就绪」如实提示「就绪 = 派单队列」（自动派单开启时约 0.5s 后可能开跑），附二次确认 | R-35 / R-33 / R-22 | ✅ 已完成（v0.28.0；[提案 0036](changes/0036-workspace-task-actions.md) **draft → done**，2026-11-06 用户「A，按推荐来」= 路径 A + 六项默认值：①编辑标题 / 正文 ②转就绪二次确认 ③仅 backlog / review 行给按钮 ④成功提示列出「没开跑」原因 ⑤409 提示已刷新、草稿不合并 ⑥已删任务不给动作；host `todos` 条目增量 `revision`，组合根注入 readTodo / saveTodo / moveTodo；host 138 / client 190 项断言，`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（host 读面增量））
| R-37 界面示意图（ui-sketch 编辑器 + 只读渲染） | 给 AI 一份比截图更准确的界面意图：项目内 `.vibe-studio/sketch/<kebab>.json`（`ui-sketch/v1` 文档）+ 只读示意图渲染 + **意图受限画布**编辑器（打开 AI 产出的 JSON 改：拖拽重排 / 换容器 / 尺寸档位 / 对齐吸附，只写意图不写坐标）；导出 JSON + 压缩树给 AI，AI 改完回吐 JSON 用 digest 发现并查看差异；D38 判**功能级**（工作台二级页「界面示意图」，不占左栏座位）；写盘需 INV-5 新例外（仅 `.vibe-studio/sketch/**`，仅点击保存） | R-21 / R-28 | ✅ 已完成（v0.29.0；[提案 0037](changes/0037-ui-sketch-editor.md) **done**，2026-11-10 用户「A」+「其余按默认」（§9 八项默认值全接受）；A1 一次性原型验过拖拽手感后按 §9.8 删除，A2 落 `sketches` capability：host 3 条 canonical 路由 + 项目内 `.vibe-studio/sketch/**` 原子写 / digest / 上限 / 符号链接拒绝 + `baseDigest` 过期 409 `SKETCH_STALE`；client 契约 / 投影 / 历史 / 编辑 / 差异 / HTTP + `use-sketch-editor` 编辑会话 + 画布 / 调色板 / 画面栏 / 检查器 / 页壳；D38 功能级入口（工作台「界面示意图 · N 份」二级页）；host 151 / client 204 项断言，`pnpm check` 全绿；**实机需重启该 profile 的 GUI**） |
| R-38 界面示意图技能（`project-sketch` 内容资产） | 给被管理项目里的 agent 一份**随项目分发**的技能：找到并读懂 `.vibe-studio/sketch/*.json`（`ui-sketch/v1`），按契约写 / 改（只写意图、role 用受控词表、`id` 稳定、状态画面带 `applyTo`），并走对「用户拖 GUI / AI 改 JSON」的协作回路（AI 改文件 → 用户「检查更新」→ 差异 → 重新载入 / 用我的覆盖；用户正在编辑时先保存）；复用 `src/assets/skills/` + `catalog.json` 内容资产机制（与 `project-status` / `project-modules` 同族），D38 判**功能级**，不新增能力 / 路由 / 工具 | R-37 / R-4 | ✅ 已完成（v0.30.0；[提案 0038](changes/0038-project-sketch-skill.md) **draft → done**，2026-11-10 用户「A」+「按默认」= 路径 A + 五项默认值：id `project-sketch` / 两模板都适用 / 本仓同源副本 / v0.30.0 / 不做 agent 校验工具（留后续候选）；`src/assets/skills/project-sketch/`（`SKILL.md` + `references/format.md`）+ catalog 一行 + 本仓副本 + host 探针；格式样例与真实契约对跑 0 error；零 host / client 代码改动，`pnpm check` 全绿；**实机无需重启**（技能目录每次请求实时读取，刷新页面即可）） |
| R-39 界面示意图组件帮助 | 示意图页面右上角加「帮助」按钮 → 弹窗按 7 组列出 51 个受控组件的中文名与用处（只读展示）；不新增能力 / 路由 / 存储，role 词表仍以 `sketch-contract.js` 为唯一实现源 | R-37 | ✅ 已完成（v0.31.0；用户当轮明确指定具体项，按 AGENTS §2.9 豁免未走提案；新增 `view/sketch-help.js` + 清单 / 编辑器顶栏 / 降级三处入口 + `SKETCH_GROUP_LABELS` 组件库 / 帮助共用；client 204 → 206 项断言，host 153 项不变，`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）） |
| R-40 界面示意图元素模型重构（原语 + 变体 + 布局意图） | 把 51 项 role 的「组件」收敛为 11 个布局 / 内容原语（HStack / VStack / ZStack / Spacer / Text / Icon / Image / Control / Data / Block / Divider）+ 变体 + 语义标签；调色板 / 检查器 / 帮助 / 图层树按原语组织；布局补 `justify` / `align` / `gap` 与 `fill`（Spacer 与 `frame(maxWidth:.infinity)` 两种「占满空位」语义）；组件定义改为描述符注册表（新增组件 = 一条描述符）；ui-sketch 升 `v2`（**旧版本不做兼容**：删 v1 归一化、旧 v1 文件打开报错、仓库演示草图一次性迁移）；host 语义零改动、信封 `format` 于 v0.32.1 同步升 v2 | R-37 / R-39 | ✅ 已完成（v0.32.0；[提案 0039](changes/0039-sketch-element-model.md) **approved → done**，2026-11-10 用户「A」+「按默认，开工」= 路径 A + §9 五项默认值；`ui-sketch/v2` 硬切：11 原语 + 变体 + 24 语义标签 + `size/fill/gap/justify/align`，新增 `model/sketch-elements.js` 注册表（契约 / 调色板 / 检查器 / 帮助 / 常用组合都从它派生），调色板 51 chip → 11 原语 + 6 组合，v1 文档不再兼容；仓库演示草图迁移 v2；client 探针 v2 契约 / 未知 type 降级 / 布局投影 / 插入组合 / 帮助派生；**v0.32.1 修复「保存失败」**：host 信封格式同步升 v2 + 两侧同值断言，host 探针补「v1 写面 400」；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**） |
| R-41 界面示意图画面插槽（元素内嵌另一屏 + 由其他组件切换） | 新增第 12 个原语 `screen`（变体 `outlet` / `tabs` / `card`）：元素字段 `screen` 指向另一屏，画布把子画面的 `root` 只读内嵌渲染（最多 2 层，不带窗栏、忽略子画面 `size`）；动作新增 `do: "switch"` + `into=<插槽元素id>`，点任何带该动作的组件（页签 / 导航项 / 按钮）即在预览里换掉插槽内容；契约补引用边 / 悬空引用 / 环与超深告警，孤立画面判定把插槽引用并入可达集；检查器 + 动作编辑器 + 压缩树 + 帮助 + 技能同步；host 零改动 | R-40 | ✅ 已完成（v0.33.0；[提案 0040](changes/0040-screen-slot-element.md) **approved → done**；2026-11-11 用户「就A1吧」= 路径 A + A1 范围，随后「按默认，开工」确认 §9 七项默认值：`screen` 单值 + `target`/`into`、三变体、只认 window/panel/page、未选画面只警告、插槽引用算可达 + `stats.slots`、「应用外壳」组合、格式仍 v2；实施 registry/契约/投影/画布/主题/检查器/调色板/图层树/会话 + 探针 7 组新断言；host 零改动；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**） |
| R-42 界面示意图操作提示改为浮动 toast | 保存 / 拖动 / 校验等 2.6s 瞬态提示从「顶部横幅区一行」改为**编辑器底部浮动 toast**（绝对定位 + `pointer-events:none`，不参与三栏排版、不拦鼠标）；需要停留的保存错误 / 冲突 / AI 外部更新 / 坏文件横幅保持原位；文案与自动消失时长不变，host 零改动 | R-37 | ✅ 已完成（v0.33.1；用户当轮明确指定具体项，按 AGENTS §2.9 豁免未走提案——用户原话「把这个消息通知改成弹出式的，现在每次弹出消息都会挤压我在操作的地方，导致很不顺手」；只改 `sketches` client View / 样式块，client 探针补 toast 结构 + 样式断言；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）） |
| R-43 弹性空白补齐纵向占位 | 让 `spacer`（弹性空白）在**纵向容器里也占满剩余空间**：容器 wrapper 改纵向 flex、子层 `.vibe-sk-kids` 填满容器，spacer 虚线占位块横向 / 纵向都填满；插槽内嵌画面同口径。契约 / 布局投影 / host 零改动 | R-40 | ✅ 已完成（v0.33.2；用户当轮明确指定具体项，按 AGENTS §2.9 豁免未走提案——用户原话「当前的弹性空白只有左右占位，没有上下占位，我想要上下占位」；根因 = 容器 block wrapper + kids 高度按内容，纵向剩余高度传不进 kids；只改 `sketches` client 样式块，探针补「弹性空白」断言组；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）） |
| R-44 弹性（layout.fill）文案按父容器方向说清楚 | 右栏 `layout.fill` 下拉选项按父容器方向命名（vstack → 占满纵向（主轴）/ 占满横向（交叉轴），hstack 反过来），提示行讲清「只改布局占位、元素视觉大小不变」与 spacer / justify:between 的分工；zstack 子元素提示 fill 不生效（用 justify/align），root 的 fill 下拉禁用并指向画面 size。选项值仍从 `SKETCH_FILLS` 派生，契约 / 文档格式 / host 零改动 | R-40 | ✅ 已完成（v0.33.3；用户当轮选的 A 路径「保持现状，只改说明」，按 AGENTS §2.9 豁免未走提案；只改 `sketches` client 检查器 + 探针；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）） |
| R-45 size 与 fill 交叉轴冲突（fill 优先） | 纵向父容器里 `layout.size` 的固定宽度与 `fill: cross / both`的交叉轴占满打架（width 已定 → stretch 拉不长，用户看到「两个方向都占满」但左右不满）：投影层改为「纵向父容器 + 交叉轴 fill → 不写 width」，横向父容器行为不变；检查器在同一组合下灰掉 size 档位并说明「宽度交给 fill」。契约 / 文档格式 / host 零改动 | R-40 / R-44 | ✅ 已完成（v0.33.4；用户实机反馈「这是为啥，为何选中的这个左右没有占满」→ 作为现有 fill 语义的缺陷直接修（同 v0.32.1 口径）；client 探针补投影优先级与检查器降级断言；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）） |
| R-46 检查器以 hint 为主入口 | 右栏检查器一列平铺二十多个控件、hint 被埋在中间：把 hint 提到第一屏（多行 + 「复制这条给 AI」），尺寸紧随其后，内容 / 布局 / 数据 / 状态 / 动作收进默认折叠的分组；同一时刻只展开需要的那组，字段集合 / 契约 / host 零改动 | R-37 | ✅ 已完成（v0.34.2；[提案 0041](changes/0041-inspector-hint-first.md) **approved → done**，2026-11-11 用户「按推荐实施吧」= 路径 A + 全部建议默认值：全收起 / 五组 / 复制格式 `<画面/元素 · label · hint>` / 4 行；实施 hint 块 + `sketchElementBrief` 单实现源 + 原生 `<details>` 折叠；client 探针补断言；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**） |
| R-47 尺寸与弹性合并为单一属性 | `layout.size` 与 `layout.fill` 合并为单值 `layout.sizing`（auto / xs / sm / md / lg / grow / stretch / fill）：一个元素只选一个，冲突从数据形状上消失；格式升 `ui-sketch/v3`，仓内两份草图一次性迁移，host 只改信封格式常量；文档 / 技能 / 探针同步 | R-40 / R-45 | ✅ 已完成（v0.34.1；[提案 0042](changes/0042-merge-size-and-fill.md) **approved → done**，2026-11-11 用户「按推荐实施吧」= 路径 A + 全部建议默认值：`layout.sizing` 八档、v3 硬切、冲突元素取 `fill`、仓内两份手工迁移、不写一次性脚本；实施注册表 / 契约 / 投影 / 编辑 / 检查器 / 压缩树 / 预设 / host 信封常量 / 探针 + `sketch-1` 与演示草图迁移；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**） |
| R-48 示意图左栏改为三页签 | 左栏「画面 / 元素树 / 组件库」从三段纵向堆叠改为一条页签 + 一块内容区：同一时刻只渲染一组（条件渲染）、页签带计数徽标、新建画面后回到画面页签；画布 / 检查器 / 契约 / host 零改动 | R-37 / R-40 | ✅ 已完成（v0.34.0；[提案 0043](changes/0043-sketch-left-tabs.md) **approved → done**，2026-11-11 用户「按推荐实施吧」= 路径 A + 全部建议默认值：默认「画面」页签 / 点画布元素不自动切页签 / 搜索词不跨页签保留 / 显示计数徽标 / 不做两栏折叠；实施 `SketchScreenList` + `SketchLayerTree` 拆分、`leftTab` 进编辑会话、主题页签样式；client 探针补三页签与条件渲染断言；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**） |
| R-49 示意图顶栏收敛（草图切换 / 复制位置 / 更多） | 顶栏左侧改为「项目 · 草图」下拉（popover 直接切换本项目其他草图），右侧收敛为 复制（复制草图文件位置给 DSH 引用）/ 保存 / 预览 / «⋯»（撤销 · 重做 · 检查更新 · 导出 JSON · 复制压缩树 · 帮助） | R-37 / R-47 | ✅ 已完成（v0.35.0；[提案 0044](changes/0044-sketch-topbar-consolidation.md) **done**，2026-11-11 用户「做顶栏收敛」= 路径 A：切换器 + 复制 / 保存 / 预览 toggle / ⋯；「← 清单」收进下拉、编辑-预览分段合并为单个 toggle、复制内容为绝对路径；菜单态 `topMenu` 进编辑会话；契约 / host / 路由零改动；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**） |
| R-50 示意图画布按可用宽度缩放 | 示意图窗口按设计宽度（xl 1100 / panel 340 / modal …）排版，画布比它窄时整体等比缩小（zoom-to-fit），宽了保持 1:1：不再把窗口压扁出横向滚动条；缩放后拖拽 / 尺寸吸附 / 插槽定位按实测系数换算 | R-37 | ✅ 已完成（v0.36.0；[提案 0045](changes/0045-sketch-canvas-fit.md) **done**，2026-11-11 用户选「A 画布按可用宽度整体缩放」；纯函数 `sketchCanvasFit` + 世界层 `zoom` + 矩形→布局系数换算；契约 / host / 路由零改动；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**；v0.36.1 补丁：横向滚动条根因是角标向右溢出 —— 角标贴右 + 画面内容层 / 画布只纵向滚动） |
| R-51 示意图独立左栏入口（UI/UX）+ 面板级文件选中器 | 界面示意图编辑器从「工作台 → 项目工作台 → 界面示意图」二级页搬成 DSH 左栏独立入口「UI/UX」（第三对 `sidebar.panellist` / `main` 座位，`sketches` 能力由 D38 功能级升模式级）；面板自持项目记忆（GUI 会话内存，缺省最近项目 / 列表第一个），顶栏选中器改为两级（项目 / 本项目草图）、打开下拉即重读清单、未保存切换二次确认、跨面板恢复未保存草稿；移除项目工作台的旧入口；host / 契约 / 路由零改动 | R-37 / R-49 / R-27 | ✅ 已完成（v0.37.0；[提案 0046](changes/0046-sketch-panel-seat.md) **done**，2026-11-11 用户选路径 B「项目独立记忆」+ 三项默认值：入口叫「UI/UX」并移除工作台旧按钮 / 未保存二次确认 + 跨面板恢复 / 同步更新设计草图；`SketchesPanel` 装配层项目记忆与自动打开、两级选中器、草稿缓存与切换确认、工作台旧入口移除；契约 / host / 路由零改动；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）） |
| R-52 桌面端窗口顶带避让（主面板顶部不再压原生按钮） | macOS 桌面端主面板顶部按宿主发布的 `--dsh-frame-top-clearance`（48px，全屏不收回）让出窗口顶带：左栏收起时红绿灯与「重新打开 / 新建会话」原生按钮在这条带里，插件标题行 / 顶栏不再被压住；三个入口共用的 `.vibe-shell` 一处生效，Web / Windows 行为不变，不写死像素、不引入第二套窗口几何变量 | R-51 | ✅ 已完成（v0.37.1；[提案 0047](changes/0047-window-top-clearance.md) **done**，2026-11-11 用户实机反馈「在 dsh 左侧栏收起时插件面板会和 dsh 原生按钮重叠」→ 当轮指定项（AGENTS §2.9 豁免）直接取路径 A：`html[data-platform='darwin']` 下 `.vibe-shell` 加 `box-sizing: border-box` + `padding-top: var(--dsh-frame-top-clearance, 0px)`；`app.js` 暴露 `BASE_STYLES` 供探针；client 探针补变量 / border-box / 不写死像素 / 外壳类名断言；契约 / host / 路由零改动；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）） |
| R-53 项目诊断技能（`project-diagnose` 内容资产） | 给 `dsh-plugin` 项目一份**只读诊断**技能：结构 / 源码与文档一致性 / 功能耦合三维体检，逐条 `pass / fail / n-a` + `path:line` 证据，按阈值给「结构健康 / 耦合偏高」总评；耦合偏高时**必须**产出解耦提案（≥ 2 条路径）。机器取证只补现有闸门盲区（依赖方向 / 契约双写 / 文档事实对账 / 涟漪半径），`pnpm check`、`build-modules --check`、`build-client --check` 只引用输出不重写；与 `project-review`（obsidian-plugin）按模板分工；不新增 host / client 代码与左栏座位，不占工作技能 4 名额（D38） | R-4 / R-29 | ✅ 已完成（v0.38.0；[提案 0048](changes/0048-project-diagnose-skill.md) **done**，路径 A：`src/assets/skills/project-diagnose/`（`SKILL.md` + `references/checks.md` + `references/report-template.md` + `scripts/diagnose.mjs`）+ catalog 一行（仅 `dsh-plugin`）+ 本仓副本 + host 探针 2 组断言；脚本在本仓复现 5 类文档腐化、依赖方向 0 违规、耦合 4 分（kernel 词表 2 + 组合根 2）；`pnpm check` 全绿；**实机无需重启**（纯内容资产，刷新页面即可）） |
| R-54 解耦两个热点（kernel 词表外置 + 组合根业务下沉） | 按诊断报告 [0049](changes/0049-project-audit.md) 的 4 分「解耦热点」做行为零变化的重构：① host / client 两侧 kernel 各持三家能力的错误码与用户文案（新增能力必改 kernel、跨半身无同值断言）→ 词表交回能力自述、kernel 只留通用码与兜底；② `src/client/app.js` 在长业务（`sketches` 的会话内状态 / 自动打开本属能力，另有体量近四成的探针导出块）→ 状态下沉到所属能力、探针导出外移。只解这两个热点、不做全面重构；可分成独立提交 / 独立回滚 | R-53 | ✅ 已完成（v0.39.0；[提案 0050](changes/0050-decoupling.md) **done**，2026-11-12 用户「按你推荐的来」= 路径 A1 + B1 + A3 先行安全网；A3 先钉行为→host 词表外置→client 词表外置 + 跨半身同值断言→sketches 面板记忆下沉→探针导出外移，4 个提交；`app.js` 869 → 497 行；`pnpm check` 全绿；`diagnose.mjs` 复跑 **0 分（结构健康）**；同变更修掉诊断报告的 8 处文档腐化（批次 2）；行为零变化；**实机需重启该 profile 的 GUI**） |

> 状态取值：未立项 → 待调研 → 等你选路 → 执行中 → ✅ 已完成 / ⏸ 暂缓。
> 开工时：先在此表登记 `R-<n>`（编号连续、不删旧行），再写提案并让用户选路（mainline INV-9）。
> **落地路径、用户原话与选路记录只写在对应提案里**；逐版本变化只写在
> [README 版本历史](../README.md#版本历史)——本表只保留「到哪一步」这一列事实。
> 阶段划分与拆分阈值见 [capability-architecture.md](capability-architecture.md) §6。
**候选（不占号，用户提出或闭环完成后再评估）**：项目父目录的目录选择器、
创建完成后「打开目录」、自定义模板目录、
面板状态记忆、项目详情页的结构 / 流程可视化（右栏新 tab 类型）；
**仓库级技能 `.agents/skills/dsh-plugin-project-init` 降为入口说明**（上级仓变更，需用户同意后再做，
对应 INV-1 变更记录）。其他 vibe coding 辅助能力由用户提出后再登记。

## 非目标（v1 明确不做）

- **不做通用脚手架平台**：只覆盖已登记模板——首版 DSH 插件（R-2）、第二批 Obsidian 插件（R-3）；
  不做任意语言 / 框架的项目生成器。
- **不复制脚手架规则**：模板、校验、id 推导、版本一致性只有插件这一份实现（INV-1）；
  仓库技能与文档不得再写第二份（红线 R-K）。
- **不让会话主导写盘**：执行以程序为主，会话只做收尾与失败反馈（D11）。
- **不接管命令行专属能力**：依赖安装、IDE 打开等留给外部工具；`git init` 与提交前 hook
  由引擎负责（D14）。
- **不引入运行时依赖**：host 只用 `node:` 内置；不把宿主包打进产物（INV-4）。
- **不做多任务并行 / 任务队列**：一次只允许一个写入任务（INV-6 / D7）。
- **不做移动端 / 非 web 平台专项**：client 只面向 web GUI。
- **不实现 openspec 流程引擎**：只在创建时可选调用 `openspec init`（外部 CLI，缺失则降级跳过）。
- **不自行 kill / 重启 DSH**：装配类改动由用户重启 profile 的 GUI 生效（红线 R-J）。

> 2026-11-05 规划调整：`R-21 ~ R-25` 属 v1 之后的增量规划，不改变上述 v1 非目标；
> 其中「不做多任务并行」「不做移动端专项」若在 R-22 / R-25 落地时触及，须另开提案调整
> [mainline.md](mainline.md) 与本节口径，不能按「顺手一起做」处理。

## 维护规则

- 状态变化只改本文件；**不要在根 README.md 复制需求清单**。
- 编号连续、不删旧行；已完成项保留在原位并标 ✅。
- 提案编号按 [changes/README.md](changes/README.md) 的 `NNNN` 递增，与 `R-<n>` 互相引用。
- 新需求先对照 mainline 的硬约束（INV）与走偏红线自检，再登记 / 写提案（流程见 mainline §7）。
- 未登记的能力不占编号；登记后必须先有提案且用户选路，才能开始改代码。
- 新工具 / 新能力先按 [mainline D38](mainline.md) 判定**模式级 / 功能级**：模式级才占左栏座位，功能级进所属面板的二级页或设置页；UI 归属可后置，host 读面 / 存储 / 口径必须在落地时按既有决策长好（D16 / D20 / D24 / D27 / D30）。
