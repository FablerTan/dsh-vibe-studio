# 路线图（需求账本）

> 当前版本 0.20.0（以 `package.json` 为准）· 最后更新 2026-11-05 ·
> **状态：地基可用、主页看板 + 创建子页 + 纳管子页 + 项目工作台（R-28：概览 / 待办 / 差异 + AI 状态库 + `project-status` 技能 + host 聚合待办）+ 会话交接 + 最近项目回退发现 + 多模板 / skills + 配置入口 + DSH 风格 UI + 主页标题 / 副标题文案 + 入口合并 / 面板左下角设置占位 + R-21 内核接缝 + R-22 任务看板 + R-26 任务自动派单与复核回流 + R-27 任务独立左栏入口均已落地**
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
  见 [提案 0025](changes/0025-module-ledger-and-doc-gates.md)；级 2 暂缓。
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
| R-28 项目工作台 | 项目详情升级为工作台：概览（AI 状态库 + 插件事实）/ 待办（任务 + 差异 + 决策）/ 差异子页；状态库 `.vibe-studio/status.json` + `project-status` 技能；任务看板不在该面板 | R-27 / R-12 / R-26 | ✅ 已完成（v0.19.0；[提案 0022](changes/0022-project-workspace.md) 路径 A + 默认值；v0.19.1 按 [0023](changes/0023-workspace-single-page.md) 改为单页 + 差异子页（去掉页内 tab）、v0.19.2 按 [0024](changes/0024-settings-page-diff.md) 把差异移入设置页；host 88 → 96 / client 139 → 145 项断言；实机待重启 GUI 后按提案 §8 验收） |
| R-29 项目功能台账（B 阶段） | 把功能台账做成**随项目走的内容资产**：项目内 `.vibe-studio/modules.json`（`schema: 1`）+ 技能 `project-modules` 维护、**插件只读**；工作台新增页面渲染项目功能图；沿用 D30 的「AI 维护 / 插件只读」与 D16 / D20 / D24 的「读面增量、不新增路由」 | R-21 / R-28 | 未立项（待提案；A 阶段「本仓库自用」已落地，见 [dev-loop-skills.md](dev-loop-skills.md) §9） |

> 状态取值：未立项 → 待调研 → 等你选路 → 执行中 → ✅ 已完成 / ⏸ 暂缓。
> 开工时：先在此表登记 `R-<n>`（编号连续、不删旧行），再写提案并让用户选路（mainline INV-9）。
> 2026-11-05 起 `R-21 ~ R-28` 已登记；阶段划分与拆分阈值见 [capability-architecture.md](capability-architecture.md) §6，
> 其中 `R-21` 是 `R-22 ~ R-26` 的前置（提案 [0016](changes/0016-capability-kernel-p0.md) done，v0.15.0），
> `R-22` 是第一个新能力（[0017](changes/0017-task-board-p1.md) done，v0.16.0）；
> `R-26` 提案 [0020](changes/0020-task-auto-dispatch.md) 已实施为 **v0.17.0**（用户 2026-11-05 选路径 A + 默认值）。
> 2026-11-05 用户指定「把任务页面搬到左侧边栏，工作台只保留项目相关内容」→ 登记 `R-27` 并写
> [提案 0021](changes/0021-task-panel-sidebar.md)（路径 A：左栏双入口 + 双 `main` 面板、工作台移除壳内能力导航；
> 路径 B「能力即入口」/ C「不拆面板」对比）；用户「按默认」→ 选路径 A + 默认值，随后「开始实施」→
> **v0.18.0 已实施**（client：两对 `main` + `sidebar.panellist` 座位、`PanelShell` / `TasksPanel`、能力注册表 `panel`
> 与单能力隐藏导航、任务入口图标；host / 路由 / 存储零改动；client 探针 138 → 139 项，`pnpm check` 全绿）。
> `R-28` 项目工作台已实施为 **v0.19.0**（[0022](changes/0022-project-workspace.md) 路径 A + §9 默认值）：详情页升级为工作台
> （页内三 tab 概览 / 待办 / 差异）+ 项目内 AI 状态库 `.vibe-studio/status.json`（插件只读）+ 技能 `project-status` +
> 扩展 `GET /projects/item` 读面（`status` / `statusError` / `todos` / `todosError`，不新增路由）+ host 统一待办聚合；
> host 探针 88 → 96 / client 探针 139 → 145，`pnpm check` 全绿；实机待重启 GUI 后按提案 §8 验收。
> 同日用户截图指定「工作台不要用 tab 分，只有一个主页，其它内容按钮跳转，待办直接显示」→ 写
> [提案 0023](changes/0023-workspace-single-page.md) 并按路径 A 实施 **v0.19.1**：工作台单页（状态 / 事实 / 待办同屏）
> + `workspace-diff` 只读子页；host / 契约零改动，探针计数不变（断言重排）。
> 2026-11-04 产品愿景确立后重排了需求池（三页结构 + 内容资产前置）：`R-1` 暂缓保留，
> 新能力自 `R-2` 起编号；首个切片（R-2 / R-5 / R-6 / R-7）已按
> [提案 0002](changes/0002-project-anchor-and-scaffold-engine.md) 路径 A 实施（v0.4.0），
> 自动化 24 项断言 + **实机闭环验收均通过**（提案置 `done`）；`R-3` / `R-4` 仍是内容欠账。
> 2026-11-04 用户当轮指定「继续做主页看板」→ 按 [AGENTS.md](../AGENTS.md) §2 第 9 条豁免项直接实施
> `R-8`（v0.5.0），路径取舍与验证记在 [提案 0003](changes/0003-home-dashboard.md)；
> 同日用户指定「接着做 R9」→ 按同一豁免项实施 `R-9` 创建子页（v0.6.0），
> 路径取舍（单文件继续堆 vs 拆分 + 零依赖拼装 vs Vite）与验证记在 [提案 0004](changes/0004-create-page.md)；
> 同日用户再指定「接着做 R10」→ 按同一豁免项实施 `R-10` 纳管子页（v0.7.0），
> 路径取舍（仅手填路径 vs 读面加 `candidates` + 复用详情预览 vs 新增候选 / 预览路由）与验证记在
> [提案 0005](changes/0005-adopt-page.md)；
> 同日用户指定「给创建的项目显示在工作台主页里面」→ 按同一豁免项实施 `R-15` 最近项目回退发现（v0.7.1），
> 路径取舍（主页手填扫描目录 vs host 最近项目缓存 + 读面合并 vs client localStorage 补卡）与验证记在
> [提案 0006](changes/0006-recent-projects.md)。2026-11-04 用户指定「新增模板（参考
> obsidian-plugin/skills/plugin-scaffold）+ 创建 / 纳管时选择 skills」→ 已登记 `R-3` / `R-4` 并写提案
> [0007](changes/0007-multi-template-engine.md)（v0.8.0 已实施）/ [0008](changes/0008-skills-catalog.md)
> （v0.9.0 已实施；纳管合并策略用户已选「B 加强版」）；2026-11-04 用户指定「添加一个配置项目父目录
> （config.projectParent）的入口，入口放在插件启用页面」→ 按同一豁免项登记 `R-16` 并实施 v0.10.0
> （[提案 0009](changes/0009-project-parent-entry.md)，路径 A：DSH 原生设置表单）；`R-11` 会话交接
> （`R-12` 详情子页候选后置）顺延。
> 2026-11-04 用户指定「参考 DSH 的 UI，把插件前端改成 DSH 风格一致」→ 按同一豁免项登记 `R-17` 并实施
> v0.11.0（[提案 0010](changes/0010-dsh-ui-style.md)，路径 A：DSH 设计令牌 + 插件私有样式表；纯样式变更）；
> 同日用户指定「更改这个标题，显示为 Vibe Studio」→ 按同一豁免项登记 `R-18` 并实施 v0.11.1
> （[提案 0011](changes/0011-vibe-studio-title.md)，路径 A：只改主页 h2 文案，左栏入口不改名）；
> 随后指定「把下面的 DSH 插件 / Obsidian 插件项目 这些字改成 vibe coding 项目」→ 按同一豁免项登记 `R-19`
> 并实施 v0.11.2（[提案 0012](changes/0012-subtitle-vibe-coding.md)，路径 A：只改主页副标题）。
> 2026-11-05 用户指定「你开始提案吧」→ 按 INV-9 写 [0013](changes/0013-session-handover.md)（`R-11` 会话交接，
> 路径 A/B/C 对比 + DSH 会话服务 API 证据）；同日用户「按你默认的执行吧」→ 选路径 A + §9 默认值，
> 实施为 **v0.12.0**（host 54 / client 82 项断言，`pnpm check` 全绿；实机待用户重启 GUI 后验收）。
> 2026-11-05 用户指定「接着做项目详情页吧」→ 按同一豁免项实施 `R-12` 项目详情子页为 **v0.13.0**
> （[提案 0014](changes/0014-project-detail-page.md) 路径 A：复用 `GET /project` 只读详情 + 差异预览，
> 不新增路由、详情页不写盘；client 探针 82 → 90 项，host 54 项不变；实机待用户重启 GUI 后按提案 §8 验收）。
> 2026-11-05 用户指定「将 新建项目、纳管已有项目 两个按钮合并为一个 新建项目按钮，然后在左下角加一个设置按钮
> （暂时只是占位，不添加内容）」→ 按同一豁免项登记 `R-20` 并实施 **v0.14.0**（[提案 0015](changes/0015-merged-entry-and-settings-placeholder.md)
> 路径 A：创建 / 纳管子页页头模式切换 + 面板内容区左下角设置占位；host 零改动，client 探针 90 → 94 项；
> 实机待用户重启 GUI 后按提案 §8 验收）。
> 2026-11-05 用户「开始实施」→ 按 [0017](changes/0017-task-board-p1.md) 路径 A + A1 + 默认值实施 `R-22` 任务看板 P1 为
> **v0.16.0**（第二个能力 `tasks`：7 条 canonical 路由 / 本地 JSON 分域存储 / 活动审计 / 软删除；client 任务看板 +
> 壳内「项目 / 任务」导航 + kernel 共享层；host 探针 61 → 73、client 96 → 122，`pnpm check` 全绿；
> 实机待用户重启 GUI 后按提案 §8.4 验收）。
> 2026-11-05 用户截图指定「将任务看板（红框）拉长到蓝框位置」→ 按豁免项实施 **v0.16.1** 布局修正
> （[0018](changes/0018-task-board-fill-height.md) 路径 A：flex 高度链 + 列内独立滚动；client 探针 122 → 123；
> 实机待用户重启 GUI 后看效果）。
> 2026-11-05 用户截图指定「去掉任务卡上的状态下拉框，改成直接拖动修改状态」→ 按豁免项实施 **v0.16.2**
> （[0019](changes/0019-task-drag-and-drop.md) 路径 A：整卡原生 HTML5 拖拽 + 列放置高亮，drop 复用既有 move；
> client 探针 123 → 124；实机待用户重启 GUI 后验证拖拽手感）。
> 2026-11-05 用户讨论「任务转交给 DSH 实现」→ 提出自动派单设想（监测就绪 / 进行中、并发默认 3、
> 执行完转待复核）→ 登记 `R-26` 并写 [0020](changes/0020-task-auto-dispatch.md)（路径 A：host 调度器，
> `api-session/status` + `session/event` 事件为主、30s 轮询对账兜底，`kernel/session.js` 由 R-11 交接泛化）；
> 用户「按你默认的来」→ 选路径 A + 默认值（就绪队列 / 只数插件会话 / INV-5 加例外 / 首个 turn/end 转待复核 /
> 自动派单默认开）；随后用户「开始实施」→ **v0.17.0 已实施**（host：kernel 会话桥 + 调度器 / 派单跟踪 /
> 任务简报 / handoff·dispatch 两条 operation / 配置两项；client：派单条 / 暂停 / 已派单 / 交给 DSH / 会话小节 /
> 5s 轮询；host 73 → 88 / client 124 → 138 项断言，`pnpm check` 全绿；实机待重启 GUI 后按提案 §8.4 验收）。
> 2026-11-05 用户指定「任务页面搬到左边栏、工作台只保留项目相关内容」→ 写 [0021](changes/0021-task-panel-sidebar.md)
> （路径 A：左栏两个入口 + 两个 `main` 面板）；用户「按默认」→ 选路径 A + 默认值，随后「开始实施」→
> **v0.18.0 已实施**（client 双面板座位 / `TasksPanel` / `PanelShell` / 能力 `panel` 归属 / 单能力隐藏导航 /
> 任务入口图标；host / 路由 / 存储零改动；client 探针 138 → 139，`pnpm check` 全绿；实机待重启 GUI 后按提案 §8 验收）。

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
