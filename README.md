# dsh-vibe-studio

DSH 的 **vibe coding 工作台**插件（自制，独立 git 仓；host + client 双半身）：在 GUI 里
**看见、创建、纳管** DSH 插件与 Obsidian 插件项目，把「新项目落地」从命令行搬进图形界面。
**项目初始化是它落地的第一个能力**，后续辅助能力在同一工作台里扩展。

> **当前版本 v0.43.0**（**开发循环四件套通用化**：`vibe-studio-plan` / `modules` / `ship` / `docs`
> 去掉本项目特指内容，作为内容资产随 `dsh-plugin` 模板分发；本仓 `.agents/skills/` 逐字节同步。
> 只改内容资产 + 文档 + 探针，**运行逻辑零改动、实机无需重启**）。
> **历史版本只写在[版本历史](#版本历史)与 changelog，这面横幅不堆积。**
> 能力与需求状态以 [`docs/roadmap.md`](./docs/roadmap.md) 为准（已完成的老需求在 [`docs/roadmap-archive.md`](./docs/roadmap-archive.md)），主线与硬约束见 [`docs/mainline.md`](./docs/mainline.md)。
> 装配面 / 验收纪律 / 闸门命令见 [`AGENTS.md`](./AGENTS.md) §2.3 与 §3。

## 这个插件要做什么（规划）

**定位：项目管理 + 初始化工作台。** 左栏「工作台」入口进入插件主页：主页用卡片看板列出
「被插件管理的项目」（DSH 插件 / Obsidian 插件），右上角一个按钮——**新建项目**
（v0.14.0 起把「新建项目 / 纳管已有项目」合并成一个入口：进入创建子页后在页头切到「纳管已有项目」，
把已存在但没被管理的项目接进来，默认零覆盖补齐；v0.24.0 起同名但内容不同的文件会在预览里标成冲突，
逐项勾选后才覆盖）。工作台**看板页**内容区左下角另有**设置**入口
（v0.19.2 起打开设置页；v0.23.6 起只在看板页显示，创建 / 纳管 / 项目工作台 / 功能图等子页不再显示）。

> **v0.18.0 起**左栏还有第二个入口「**任务**」，直接打开任务看板（独立 `main` 面板）；工作台面板只保留项目页面，不再有「项目 / 任务」能力导航。
> **v0.37.0 起**还有第三个入口「**UI/UX**」：界面示意图编辑器从「工作台 → 项目工作台 → 界面示意图」二级页搬成独立 `main` 面板
> （D38 由功能级升模式级，[提案 0046](docs/changes/0046-sketch-panel-seat.md)）；项目工作台里的「界面示意图 · N 份」按钮随之移除。

- **创建子页**：填基础信息（项目名 / 显示名 / 目标位置）→ 选模板与 skills → 是否启用 git（默认是）
  → 是否写提交前检查 → **计划预览** → 执行并逐行看日志。
- **纳管子页**：扫描既有项目 → 差异预览 → 非破坏补齐。
- **项目工作台**（v0.19.0 已落地，R-28，[提案 0022](docs/changes/0022-project-workspace.md)；v0.19.1 起去掉页内 tab，
  v0.24.1 起待办进右栏、插件事实移入设置页）：
  点卡片进**单页工作台**——上排两栏：左「项目状态（AI 维护的状态库）」+ 右「**待办（任务投影）**」
  （只反映「任务」面板里本项目的待办 / 待复核 / 就绪，带来源与去处提示，副标题交代事实源；决策在左栏状态块、
  补齐差异在设置页，不在这里重复出现）；
  待办块右上角有「**＋ 新建待办**」：就地记一条、自动绑定当前项目，存成任务面板「待办」列的一张卡（不会自动派给 DSH）；
  **插件事实（manifest）与补齐差异**都在**看板页**左下角「设置」打开的设置页里（事实在上、只读差异在下；
  设置入口只在看板页）。状态库是项目内 `.vibe-studio/status.json`，
  由技能 `project-status` 维护、插件只读。
- **功能图**（v0.23.0 / v0.23.1 已落地，`R-29`，[提案 0028](docs/changes/0028-project-module-graph.md)）：工作台里点「功能图」进二级页，
  **只读**渲染项目内 `.vibe-studio/modules.json`（由技能 `project-modules` 维护）——按 host / client 分栏、
  按能力分组，卡片写「什么时候用 + 被依赖 N」，点开看降级边界 / 硬约束 / 依赖 / 导出；
  选中的单元详情**固定在页面底部**（看板上下滚动时卡片不动），右上角可**收起 / 展开**；
  顶部还有**覆盖率**（有多少代码文件还没归到任何功能单元）与新鲜度提示。没有台账时教你跑哪个技能。
- **MCP 分配**（v0.26.0 / `R-34`，[提案 0034](docs/changes/0034-mcp-management.md)）：工作台「设置」页多一个「MCP（本项目）」区块——
  列出宿主 profile 里已配置的全局 MCP 行（`@deepseek-ai/dsh-mcp-client`，一条连一台 server），勾选本项目会话里可见的 server →
  保存到项目内 `.vibe-studio/mcp.json`（只存 serverName 白名单，不含连接参数与密钥）。之后在该项目里新建的会话只看到勾选的
  `mcp__*` 工具；缺配置 = 不限制（与现状一致），全部取消勾选 = 屏蔽全部 MCP 工具。
- **界面示意图**（v0.29.0 已落地，R-37；[提案 0037](docs/changes/0037-ui-sketch-editor.md)；契约见 [docs/sketches.md](docs/sketches.md)）：
  左栏**独立入口「UI/UX」**（v0.37.0 / R-51 起；此前是工作台二级页，D38 由**功能级**升**模式级**）。数据是主体：项目内
  `.vibe-studio/sketch/<kebab>.json` 存 `ui-sketch/v3` 文档（六型画面 / **12 个原语 + 变体 + 可选语义标签** /
  真实文案 + 一句 hint / 布局意图 / 动作 / 数据示例 / 状态 / 风格锚点），渲染只是其中一种视图。编辑器**打开 AI 产出的 JSON 改**：
  拖拽只产生「换容器 / 重排 / 尺寸档位吸附 / 对齐」意图（不产生任何坐标与像素），可切预览点按钮弹层 / 跳屏；
  导出 JSON 与压缩树贴给 AI，AI 改完文件后按 `digest` 发现变化并给只读差异；保存只在用户点「保存」时写盘
  （INV-5 例外，带 `baseDigest`，过期 409 `SKETCH_STALE`，不自动覆盖）。**不生成 CSS / 前端代码。**
  v0.32.0 起元素模型 = `type`（hstack / vstack / zstack / spacer / text / icon / image / control / data / block / divider）
  + `variant` + 可选 `role`；布局用 `size / fill / gap / justify / align`，调色板 12 个原语（v0.33.0 起加画面插槽 `screen`）+ 常用组合，
  帮助弹窗由注册表派生；**v1 文档不再兼容**。
  v0.33.1 起**操作提示（保存 / 拖动 / 校验原因）改为编辑器底部浮动的 toast**，不占排版、不挡鼠标；
  v0.33.2 起**弹性空白（`spacer`）在横向 / 纵向容器里都占满剩余空间**（容器子层填满容器 wrapper，纵向 spacer 也能把内容推开）。
  v0.33.3 起右栏 **`layout.fill`（弹性 / 占满空位）的下拉按父容器方向命名**（vstack → 纵向 / hstack → 横向；zstack 子元素与 root 会提示不生效，并说清替代做法）。
  v0.33.4 起 **`size` 与 `fill` 冲突时 `fill` 优先**：纵向容器里 `fill: cross / both` 接管宽度（固定宽度档位不再生效，右栏会灰掉并说明）。
  需要停留的保存错误 / 保存冲突 / AI 外部更新 / 坏文件仍在顶部横幅区。
  **v0.37.0 起入口与选中器（R-51）**：面板自己记「当前项目 + 上次打开的那份草图」（只在 GUI 会话内存里，刷新页面回到默认项目），
  首次进入落到最近项目 / 清单第一个；顶栏「**项目 · 草图 ▾**」是两级选中器——上半列项目（点一行换项目）、下半列本项目草图（点一行换草图），
  点开下拉**即重读清单**（AI 刚写的 `.vibe-studio/sketch/*.json` 立刻可见，不用回清单点刷新）；有未保存修改时先就地确认；
  切去「任务 / 工作台」再回来，未保存草稿原样恢复（撤销栈重置并提示）。
- **任务看板**（v0.16.0 已落地，R-22；v0.16.1 看板拉满高度、v0.16.2 卡片拖拽改状态；v0.18.0 起改为**独立左栏入口**）：
  5 默认列 / 整卡拖拽换列 / 页内抽屉 / 筛选 / 软删除与恢复 / 活动审计；任务落本机 `tasks.v1.json`，不写项目 manifest。
- **执行模型（B）**：确定性步骤由宿主程序完成；结束后开一个绑定该项目目录的独立 DSH 会话
  投递交接，失败时携带失败阶段与原始 stderr 交给会话兜底。**v0.12.0 已落地**（R-11）：执行结束后
  host 自动建会话并投递结构化交接，成功后客户端自动跳转到该会话。

完整设想（含术语与限制）见 [`docs/product-vision.md`](./docs/product-vision.md)；主页看板（v0.5.0）、创建子页（v0.6.0）、纳管子页（v0.7.0）、会话交接（v0.12.0）、项目详情子页（v0.13.0，v0.19.0 起升级为项目工作台）、入口合并 / 设置占位（v0.14.0）、内核接缝（v0.15.0）、任务看板（v0.16.0）、任务独立左栏入口（v0.18.0）与项目工作台（v0.19.0）已落地。

> **后续多能力（2026-11-05 规划）**：任务看板（R-22，第一个新能力，**v0.16.0 已落地**）、外部信息监测 → 提案（R-23）、
> 素材库与图片加工（R-24）、局域网 / 手机网关（R-25）的边界与解耦方案见
> [`docs/capability-architecture.md`](./docs/capability-architecture.md)；内核接缝（R-21）已落地，不预防性拆包。

**为什么叫 studio**：工作台是容器，初始化只是其中一项能力，后续能力在同一插件里扩展（**模式级**工具可各占左栏入口、**功能级**工具进所属面板的二级页，见 [decisions.md D38](docs/decisions.md)），
不再改插件名 / 包名 / 路由前缀；agent 工具保持 `project_init`。

原则：**脚手架规则只有一个实现源 = 本插件**——模板、字段校验、id 推导、版本一致性由插件内的
引擎与资产（`src/assets/`）实现；面板、工具与会话都只调这一个 operation 层，文档与仓库技能不再
复述第二份规则（INV-1）。主线与需求账本见 [`docs/mainline.md`](./docs/mainline.md) 与
[`docs/roadmap.md`](./docs/roadmap.md)。

host 契约（v0.4.0 已实现；前缀 = 插件名，见提案 0002）：

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| GET | `/dsh-vibe-studio/projects` | 项目清单 + 未纳管候选目录（只读；`projects` / `candidates`） |
| GET | `/dsh-vibe-studio/project?path=` | 单项目详情与差异（只读） |
| POST | `/dsh-vibe-studio/run` | 起 `plan` / `apply` 任务，返回 `jobId` |
| GET | `/dsh-vibe-studio/state?job=` | 轮询任务状态与逐行日志 |
| POST | `/dsh-vibe-studio/cancel` | 取消当前任务 |

任务能力（v0.16.0 / R-22，只有 canonical，无旧 alias；请求体上限 64 KiB）：

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| GET | `/dsh-vibe-studio/tasks` | 任务清单（只读；`since` / `includeDeleted=1` / `project=`） |
| GET | `/dsh-vibe-studio/tasks/item?id=` | 单任务 + 最近 10 条活动（只读） |
| POST | `/dsh-vibe-studio/tasks/operations/create` | 建任务（可带 `clientToken` 幂等） |
| POST | `/dsh-vibe-studio/tasks/operations/update` | 改任务（带 `revision`） |
| POST | `/dsh-vibe-studio/tasks/operations/move` | 改状态组（带 `revision`） |
| POST | `/dsh-vibe-studio/tasks/operations/delete` | 软删除（带 `revision`） |
| POST | `/dsh-vibe-studio/tasks/operations/restore` | 恢复（带 `revision`） |

界面示意图能力（v0.29.0 / R-37，canonical，无 alias；写面只在用户点保存时调用）：

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| GET | `/dsh-vibe-studio/sketches?projectPath=` | 草图清单（只读；id / title / 画面数 / updatedAt / digest，不返回全文） |
| GET | `/dsh-vibe-studio/sketches/item?projectPath=&id=` | 单份草图（只读；坏 JSON 给 `invalid`，不整页失败） |
| POST | `/dsh-vibe-studio/sketches/operations/save` | 保存（`{ projectPath, id, document, baseDigest }`；过期 409 `SKETCH_STALE`） |

- 统一信封 `{ ok:true, value }` / `{ ok:false, error:{ code, message } }`。
- `plan` 只读、零写入；`apply` 必须带 `planDigest` 与 `createdAt`，服务端重算计划不一致
  即 `PLAN_STALE`（保证"用户看到的计划"就是"真正执行的动作"）。
- **内容冲突（v0.24.0 / R-31 / D35）**：`plan` 对「同名且已存在」的文件做只读内容比对，
  给出 `action: "conflict"`（`writable:false` = 不是普通文件、不可覆盖）；`apply` 可选带
  `overwrite: string[]`（用户在预览里勾选的冲突 `rel`），服务端校验它必须命中当前冲突集、
  写前再核对现有内容哈希，对不上即跳过并警告——默认零覆盖不变，未勾选的冲突一行不写。
- `project?path=` 同时给出该目录的 **adopt 差异计划**（纳管预览，只读）；纳管补齐走 `run` 的
  `kind: "adopt"`，同样要求 `planDigest` + `createdAt`，目标目录里已存在的文件默认零覆盖
  （内容冲突项只有经 `overwrite` 白名单授权才覆盖）。
- **候选目录** `candidates` = 扫描目录里「没有 `vibe-studio.json` 的既有目录」；它只是纳管子页的
  选择列表，不代表"被管理项目"（判定仍只看 manifest，INV-10），纳管成功后自动从候选移到 `projects`。
- **模板清单** `templates` = `src/assets/templates/` 下的模板元数据（id / label / description，v0.8.0 起）：
  模板目录可带 `template.json`（引擎读取、不安装进项目，D18），面板的模板下拉用它；默认 `dsh-plugin`。
- **技能目录** `skills` = `src/assets/skills/` 下的可复制技能（id / 名称 / 说明 / 适用模板，v0.9.0 起）：
  名称与说明来自各 `SKILL.md` frontmatter，`catalog.json` 只声明清单与适用模板（D19）。
- **技能安装**：`plan` 把所选技能展开成文件计划（排除 `data/cache` / `node_modules`）；模板声明了链接的
  （Obsidian）再生成 `.dsh/skills/<id> -> ../../skills/<id>` **相对**链接；文件默认零覆盖
  （技能文件与模板文件同一套冲突判定，冲突项需勾选授权才覆盖）。
- **纳管合并（B 加强版）**：目标已有 `vibe-studio.json` 时计划默认 `manifest: skip`；只有勾选
  「同时合并 manifest.skills」才标 `update` 并合并 skills（摘要覆盖）。
- `state` 的终态响应含 **`handover`**（v0.12.0 / R-11，增量字段）：`{ delivered, sessionId, target, outcome }`；
  未交接时是 `{ delivered:false, code, message }`（`SESSION_UNAVAILABLE` / `SESSION_CREATE_FAILED` /
  `SESSION_PROMPT_FAILED` / `SESSION_TIMEOUT`）。旧客户端忽略该字段即可。
- 主要错误码：`INVALID_INPUT`(400) · `JOB_BUSY`(409) · `TARGET_EXISTS`(409) ·
  `PLAN_STALE`(409) · `JOB_NOT_FOUND`(404) · `NOT_FOUND`(404) · `TEMPLATE_NOT_FOUND`(503) ·
  `INTERNAL`(500)；任务能力另有 `TASK_REVISION_CONFLICT`(409) · `STORE_STALE`(409) · `STORE_UNAVAILABLE`(503)。
- 缺 `subprocess` 服务时 git 步骤降级（任务仍 `done`，结果标 `degraded`），不影响文件落盘。

agent 工具规划为 `project_init`（复用同一 operation 层，R-13）。界面文案预留走 client locale
服务（`label` 用 thunk，切语言不用重注册）。

## 用法

装进 profile 并重启该 profile 的 GUI 后，点**左栏「工作台」入口**（`sidebar.panellist`，id `vibe-studio`）
进入主页看板（页标题「Vibe Studio」）：项目卡片列出显示名 / 模板与 id / 绝对路径 / 状态（就绪 · 需修复）；无项目时给
「没配扫描目录」或「还没有被管理的项目」两种引导；读取失败给错误说明与「重试」，不白屏。
主页右上角只有**刷新 / 新建项目**两个按钮（v0.14.0 起「纳管已有项目」并入新建项目入口，见下）。

**工作台看板页内容区左下角的「设置」按钮**（v0.14.0 占位，v0.19.2 起打开设置页）：
齿轮 + 「设置」，**只在看板页显示**（v0.23.6 起创建 / 纳管 / 项目工作台 / 功能图等子页不再显示，避免和内容抢位置）；
它不随内容滚动。

**v0.18.0 起左栏多个入口**（v0.37.0 起三个）：**工作台**（项目相关：看板 / 创建 / 纳管 / 项目工作台 / 功能图）、**任务**（任务看板）与 **UI/UX**（界面示意图编辑器）。每个入口各自对应一个独立 `main` 面板；工作台面板内不出现「项目 / 任务 / 示意图」能力导航（单能力面板自动隐藏），任务 / UI/UX 面板也不显示工作台的「设置」入口（工作台里也只剩看板页有）。

**点任意项目卡**进入**项目工作台**（R-28 / v0.19.0，v0.19.1 起单页；原项目详情子页 R-12；鼠标点击或键盘 Enter / 空格）：
**只有一个主页**（没有页内 tab），页头显示项目名 / id / 路径 / 状态徽标。

- **上排两栏（v0.24.1 起；待办口径 v0.27.0 起）**：左「**项目状态（AI 维护）**」——读取项目内 `.vibe-studio/status.json`（阶段 / 健康度 /
  摘要 / 当前焦点 / 下一步 / 风险 / 待决决策 / 更新于 + 新鲜度提示）；右「**待办**」——**任务面板的只读投影**：
  自己记的「待办（backlog）」+ 任务「待复核 / 就绪」，固定排序（backlog 最前）、带来源徽标与去处提示（在「任务」面板
  继续编辑 / 验收 / 派单），块头副标题写明「全部来自『任务』面板」；空态有说明。
  未决决策与补齐差异**不进待办**（决策在左栏状态块、差异在设置页，各自原位展示，不复制一份）。
- **待办行内动作（v0.28.0 起）**：每行「**编辑**」就地改标题 / 正文（编辑时才按任务 id 读单条任务拿正文与 revision；
  只提交变化字段，无改动 / 空标题都不发请求）、「**转就绪**」二次确认后把任务推到就绪列（就绪 = 派单队列：自动派单开启时
  约半秒后可能开跑，受并发上限 / 同项目互斥 / 暂停约束）；冲突（409）统一提示「该任务已被修改，已刷新」且草稿不合并。
  优先级 / 标签 / 项目关联仍去「任务」面板的详情抽屉改。
- **新建待办（v0.25.0 起）**：待办块右上角「**＋ 新建待办**」→ 就地录标题（回车或「保存」）→ 自动绑定当前项目、
  存为任务面板「待办」列的一张任务卡（**不会**自动派给 DSH；要派单仍拖到「就绪」或点「交给 DSH」）。写的是本机
  任务库，不写项目目录；backlog 超过 20 条只展示前 20 条，其余提示去任务面板看。
  状态库缺失显示「未初始化」并说明怎么让 DSH 初始化；损坏只显示错误提示（不影响右侧待办与设置页内容）；
  项目里没有 `project-status` 技能副本时给「去纳管子页补齐技能」（路径 + 技能已预选）。
- **插件事实与补齐差异都在「设置」页**（v0.24.1 起插件事实也从主页移入）：回**看板页**点左下角的「**设置**」进入设置页——
  上方是**只读插件事实**（manifest 的 id / 显示名 / 模板 / 绝对路径 / 状态 / 创建时间 / 技能 / git 与 hook），
  下方是**只读补齐差异**（复用 `GET /projects/item` 的 adopt 计划：统计 / 文件树 / manifest 与 git 动作 / 计划摘要 / 警告）
  + 「去纳管子页补齐」（只预填路径，真正补齐仍要先看预览再确认）；设置页可「刷新」「返回工作台」。
  设置页是全局入口：还没打开过项目时给「先在项目卡打开项目」的提示（不发详情请求）。

工作台**不写盘**：「刷新」重新只读拉取；主页与设置页复用同一份数据，切页不重复请求。
读取失败给错误与「重试」；plan 不可用时设置页的差异区给 host 的 warning 与常见原因。

**左栏「UI/UX」入口**（v0.37.0 / R-51，[提案 0046](docs/changes/0046-sketch-panel-seat.md)）：界面示意图编辑器是独立 `main` 面板。
面板自己记「当前项目 + 上次打开的那份草图」（模块级内存，只在 GUI 会话内有效；记住的项目已不在清单里时回落到最近项目）：
- **没记忆时**：落到「最近」项目（与主页卡片同口径），其次清单第一个；一个项目都没有时给「先选一个项目」与「刷新项目清单」。
- **左栏切走再回来**：回到同一项目 / 同一份草图；未保存的草稿会**原样恢复**（撤销栈重置并提示「已恢复未保存的草稿」）。
- **顶栏「项目 · 草图 ▾」是唯一文件入口**：上半「项目」区点一行换项目、下半「本项目 · 示意图」区点一行换草图，
  底部是「＋ 新建示意图」与「全部示意图（回清单）」；**打开下拉即重读清单**，AI 刚写的草图文件立刻可见。
- **未保存保护**：换草图 / 换项目前若编辑器有改动，下拉里先出就地确认块（取消 / 仍然切换），确认后才丢草稿；
  保存成功、明确放弃都会清掉内存里的草稿缓存。
- 清单页页头用同一个选中器：没有打开文档时也能换项目 / 换草图，不用退回工作台。

**左栏「任务」入口**（v0.18.0 / R-27，[提案 0021](docs/changes/0021-task-panel-sidebar.md)）：任务看板是独立 `main` 面板，不再挂在工作台壳内；工作台面板只保留项目页面。任务面板内容：
5 个默认列（待办 / 就绪 / 进行中 / 待复核 / 已完成），列头「+ 新建」建任务（回车即存），**按住卡片拖到其他列**即改状态组（v0.16.2），
点卡片打开**页内抽屉**（标题 / 正文 / 优先级 / 标签 / 项目 / 状态 / 活动时间线 / 删除与恢复）；筛选栏支持搜索、
项目 / 优先级过滤与「刷新」，`已取消` 与已删除默认隐藏。任务数据落本机
`~/.dsh/storages/dsh-vibe-studio/tasks/tasks.v1.json`（**不写项目 manifest**；两个 profile 同时开 GUI 指向同一
`DSH_HOME` 时后写覆盖前写，属已知限制）。写入遇到 `revision` 冲突会提示并自动刷新，不会静默覆盖。
**v0.16.1 起看板拉满面板可用高度**：页头 / 筛选栏固定，列等高拉伸，卡片多时在列内滚动，下缘贴近面板内容区底部。

**v0.17.0 起任务自动派单**（R-26 / [提案 0020](docs/changes/0020-task-auto-dispatch.md)）：「**就绪**」列就是派单队列——
插件在后台监测，正在运行的派单会话数未达上限（默认 **3**，可在「插件」页配置）时，把就绪任务交给一个新 DSH 会话
（cwd = 任务关联的项目目录，首条消息是任务简报：标题 / 正文 / 优先级 / 标签 / 工作约定），任务自动转**进行中**并记录会话；
会话首个轮次结束后任务自动转**待复核**，由你人工确认后拖到「已完成」。同一项目同时只派 1 个会话（防两个 agent 互踩）；
页头显示「派单 N/M」并可**暂停 / 继续**；抽屉里也能对单张任务点「**交给 DSH**」手动派单（立即派，不受就绪列限制）；
「已派单」卡片与抽屉「会话」小节可打开对应会话。派单失败不改任务（活动记 `dispatch_failed`，按 30s→5min 退避重试）；
缺会话服务时任务留在就绪并提示原因。**注意**：自动派单会消耗模型调用，关掉开关或点暂停即可停。

**配置项目父目录**：左栏「插件」→ 打开 `dsh-vibe-studio` → 本 bundle 页面里的
**「项目父目录（config.projectParent）」**卡片填绝对路径 → **保存**（写回当前 profile 的
Cordis patch，volatile 就地生效，**不用重启 GUI**）；「清除配置」把该字段从 profile 配置里
`unset`。入口就是 DSH 的插件启用页（`plugins.bundle.config`，key = bundle 包名；
host 侧为 `Config` schema，见提案 0009 / D21）。

主页右上角**新建项目**进入创建子页（R-9 / R-4；页头提供「新建项目 / 纳管已有项目」模式切换，v0.14.0）：
**选模板**（默认 DSH 插件；可选 Obsidian 插件，生成其构建配置与
docs 骨架）→ **选技能**（可选；按模板过滤，勾选后复制进项目）→ 填项目名称 / 显示名称（配了 `config.projectParent` 时目标位置按「父目录 + 项目名称」预览，
没配则填父目录绝对路径）→ 是否启用 git → **生成计划**（只读，`plan` 任务）→ 看到目标目录、模板、
将写入 / 跳过的文件树、manifest 与 git 动作、计划摘要 → **确认执行**（`apply` 带同一份摘要与 `createdAt`）
→ 逐行日志 + 取消 → 完成态（写入 / 跳过统计）。
格式与路径规则一律由引擎判定，面板只提示必填项（INV-1）。

在创建子页页头**切到「纳管已有项目」**进入纳管子页（R-10 / R-4；v0.14.0 起不再单独占主页按钮，页头可随时切回新建）：
候选目录（host 扫描 `config.projectParent` 得到的
「没有 `vibe-studio.json` 的既有目录」）点选或直接填绝对路径 → 选模板 / 技能（可选）→ **生成差异预览**
（只读 `GET /project?path=&template=&skills=`：目标目录、是否已纳管、模板、将写入 / 跳过的文件树、
技能文件与 `.dsh/skills` 链接、manifest 与 git 动作、计划摘要）→ 若已纳管，可勾选「同时合并
manifest.skills」并**重新生成预览**（计划改标 `update`）→ 内容与模板不一致的同名文件列在
「内容不一致（K）」区块，默认不勾；勾选后点「确认补齐并覆盖 K 个」才会覆盖 → **确认补齐**
（`apply` + `kind: "adopt"`，带同一份摘要与 `createdAt`，未勾选的已有文件零覆盖）→ 逐行日志 + 取消 → 完成态。
没配 `config.projectParent` 时不能扫描候选，直接填绝对路径即可。

创建 / 纳管成功后，项目会记进**最近项目缓存**（`~/.dsh/storages/dsh-vibe-studio/recent.json`，本机缓存、
不入库、可重建），回到主页即可看到卡片（带「最近」标记）与一句完成提示；**即使 profile 里没配
`config.projectParent`、或项目不在扫描目录下，也能看到刚处理过的项目**，重启 GUI 后仍在。
缓存只是"发现入口"，卡片仍要求项目里有合法 `vibe-studio.json`（唯一锚点，INV-10）——
manifest 被删掉的项目会自动从清单与缓存里清掉。想让所有项目长期列在主页，配置
`config.projectParent` 让扫描目录全量扫描即可——在「插件」页的配置卡片里填一次就行
（之前已经建好、又不想重新创建的项目，在创建子页页头切到「纳管已有项目」接一次即进入最近项目）。

创建 / 纳管**执行结束后**（v0.12.0 / R-11）host 会建一个**绑定目标项目目录的独立 DSH 会话**并投递一条
**结构化交接**（项目 id / 绝对路径 / 模板 / skills / 写入与跳过统计 / git 与 hook / manifest / 警告），
要求会话先确认现状再动手；成功后面板**自动跳转到该会话**。执行失败时同样建会话，交接里带**失败阶段 + 错误 +
原始 stderr + 日志尾**，面板停在失败态并给「打开交接会话」按钮。缺会话服务（或客户端缺 `uiWorkspace`）时
任务照常收尾，面板显示「未交接：<原因>」，不影响任何现有功能；`plan` 与取消不交接。

host 路由同样可直接调用（projects canonical 7 条 + 旧 alias 4 条；tasks canonical 9 条）：

```bash
# 只读：项目清单 / 单项目详情（详情含差异计划）
curl -s http://127.0.0.1:<port>/dsh-vibe-studio/projects
curl -s "http://127.0.0.1:<port>/dsh-vibe-studio/project?path=/abs/project"
# 纳管预览可带 template / skills / mergeManifest，保证「预览的摘要」= 「执行的摘要」
curl -s "http://127.0.0.1:<port>/dsh-vibe-studio/project?path=/abs/project&template=obsidian-plugin&skills=obsidian-cli,project-guide"

# 计划（只读）→ 从结果拿 plan.digest 与 plan.variables.createdAt → 执行
curl -s -X POST http://127.0.0.1:<port>/dsh-vibe-studio/run \
  -d '{"action":"plan","kind":"create","input":{"id":"demo","displayName":"演示"}}'
curl -s -X POST http://127.0.0.1:<port>/dsh-vibe-studio/run \
  -d '{"action":"apply","kind":"create","input":{"id":"demo","displayName":"演示","planDigest":"<digest>","createdAt":"<createdAt>"}}'

# 纳管：详情自带 adopt 差异计划（只读）→ 用同一份 digest / createdAt 执行 apply（kind=adopt）
curl -s "http://127.0.0.1:<port>/dsh-vibe-studio/project?path=/abs/existing-project"
curl -s -X POST http://127.0.0.1:<port>/dsh-vibe-studio/run \
  -d '{"action":"apply","kind":"adopt","input":{"path":"/abs/existing-project","planDigest":"<digest>","createdAt":"<createdAt>"}}'

# 状态与取消
curl -s "http://127.0.0.1:<port>/dsh-vibe-studio/state?job=<jobId>"
curl -s -X POST http://127.0.0.1:<port>/dsh-vibe-studio/cancel -d '{"jobId":"<jobId>"}'

# 任务看板（v0.16.0 / v0.17.0）：list 含 dispatch 元信息；handoff 需带当前 revision
curl -s "http://127.0.0.1:<port>/dsh-vibe-studio/tasks"
curl -s -X POST http://127.0.0.1:<port>/dsh-vibe-studio/tasks/operations/handoff -d '{"id":"t_<uuid>","revision":1}'
curl -s -X POST http://127.0.0.1:<port>/dsh-vibe-studio/tasks/operations/dispatch -d '{"paused":true}'

# 项目 MCP 分配（v0.26.0 / R-34）：读面随 item 返回（mcp 字段）；写 = 白名单数组，或 null 恢复「不限制」
curl -s -X POST http://127.0.0.1:<port>/dsh-vibe-studio/projects/operations/mcp \
  -d '{"path":"/abs/project","enabled":["devtools"]}'
```

**父目录**：推荐在左栏「插件」页打开 `dsh-vibe-studio`，在「项目父目录（config.projectParent）」
卡片里填绝对路径 → **保存**（写回当前 profile 的 Cordis patch，volatile 就地生效，**不用重启 GUI**；
「清除配置」回到未配置）。也可以按老办法手改 profile 里本插件行的 `config.projectParent`，
或每次请求用 `input.parent` 显式给出（配了 `projectParent` 时 `input.parent` 必须落在它之内）。
两种都没给时一律 `INVALID_INPUT`——**不猜落点**（INV-5）。

## 激活

```bash
dsh plugin --profile <name> add link:/Users/fabler/dsh/dsh-plugin/self-made/dsh-vibe-studio
# 装完需重启该 profile 的 GUI 才生效

# 验证
ls -la ~/.dsh/profiles/<name>/node_modules/dsh-vibe-studio
cat ~/.dsh/profiles/<name>/package.json     # dependencies + dsh.profile.bundles

# 回滚
dsh plugin --profile <name> remove dsh-vibe-studio
```

## 技能（计划模式与开发循环）

开发循环四件套已通用化为内容资产（[`src/assets/skills/`](./src/assets/skills/catalog.json)，仅挂 `dsh-plugin` 模板），
本仓 [`.agents/skills/`](./.agents/skills/) 是逐字节副本：

- [`vibe-studio-plan`](./.agents/skills/vibe-studio-plan/SKILL.md)：计划模式，只讨论 / 调研 / 写文档，不写实现；
- [`vibe-studio-modules`](./.agents/skills/vibe-studio-modules/SKILL.md)：复用 → 升级 → 新建 + 台账；
- [`vibe-studio-ship`](./.agents/skills/vibe-studio-ship/SKILL.md)：断言 → 闸门 → 提交 → 交付；
- [`vibe-studio-docs`](./.agents/skills/vibe-studio-docs/SKILL.md)：事实归属与退役。

进入计划模式后只做三件事：**讨论**（问题拆解、方案对比、ASCII 图）、**调研**（文档 → 源码只读）、
**写文档**（README / `docs/` / 提案 / roadmap 登记）。**不写实现、不改 `src/` 与装配面**；
需要动代码时先落提案、等用户选路 approved。**加新工具 / 新能力**时按该技能 §7 的三问走：
独立工作流还是功能子页、开新 capability 还是升现有能力、契约先行 UI 后置（项目若有对应决策，按其口径）。
若当前 profile 启用了宿主级 `@deepseek-ai/dsh-plan-mode`，`/plan` 可叠加使用，二者不冲突。

## 结构

```
dsh-vibe-studio/
├── package.json          # name + main（src/）+ exports.client（lib/client.js）+ dsh.bundle.patch + dsh.client
├── cordis.patch.yml      # bundle patch：把插件行插入 profile roster
├── vibe-studio.json      # 项目锚点（v0.23.2 起）：本仓自己也被插件管理（演示项目，见 README「演示项目」）
├── .vibe-studio/         # 项目内数据（v0.23.0 起）：status.json（AI 判断，project-status）+ modules.json（功能台账，project-modules；本仓由 build-modules --emit-project 派生，插件只读）+ mcp.json（MCP 分配，v0.26.0；可写，D39）+ sketch/<kebab>.json（界面示意图，v0.29.0；可写，D40 / INV-5 例外）
├── src/                  # 全部手写源码（唯一源码位置）
│   ├── index.js          # host 组合根：export name + apply(ctx)，只做装配
│   ├── host/
│   │   ├── kernel/       # 跨能力契约：capability / operations 注册表 · routes（canonical + alias）· jobs（jobId 命名空间）· job-table · log-buffer · store（pathOf / domainPathOf）· config · paths · http · errors · session（会话桥：建会话 + 投递 + 事件订阅，v0.17.0）
│   │   └── capabilities/
│   │       ├── projects/ # 项目能力：index.js（描述符）+ controller（handlers / operations / session-handover / agent-mcp（v0.26.0 会话级 MCP 收窄））+ model（manifest / discover / recent-store / template / template-variables / skills / handover / plan / apply / git / status（v0.19.0 状态库只读）/ todos（v0.27.0 任务投影；v0.28.0 条目带 revision）/ modules（v0.23.0 功能台账 + 只读覆盖率）/ mcp（v0.26.0 项目 MCP 分配：白名单 + 全局行脱敏 + 过滤计划））
│   │       ├── tasks/    # 任务能力（v0.16.0；v0.17.0 起含派单）：index.js（9 条 canonical 路由）+ controller（handlers / operations / dispatcher / tracker）+ model（task / task-brief / task-store / activity）
│   │       └── sketches/ # 界面示意图能力（v0.29.0 / R-37）：index.js（3 条 canonical 路由）+ controller（handlers / operations）+ model（sketch：项目内 `.vibe-studio/sketch/**` 原子写 / digest / 上限 / 符号链接拒绝；host 只存不解释文档语义）
│   ├── client/           # client 半身（v0.15.0 起按能力纵切；v0.16.0 起 kernel 含共享层；v0.18.0 起工作台 / 任务双面板；v0.37.0 起加 UI/UX 第三面板）
│   │   ├── kernel/       # 身份常量 · 信封 / 请求 · 页面注册表 · 能力导航（capabilities）· 样式注入 / 基础块（theme）· 通用组件（ui）
│   │   ├── capabilities/
│   │   │   ├── projects/ # 项目能力：constants · model · viewmodel · view（含 v0.23.1 modules-panel 功能图、v0.26.0 mcp-section MCP 区块）· pages（注册：home / create / adopt / workspace / modules / settings）
│   │   │   ├── tasks/    # 任务能力（v0.16.0）：constants · model · viewmodel · view（看板 / 卡片 / 抽屉 / 筛选）· pages
│   │   │   └── sketches/ # 界面示意图能力（v0.29.0；v0.37.0 起模式级）：constants · model（契约 / 投影 / 历史 / 编辑 / 差异 / HTTP）· viewmodel（use-sketch-editor 编辑会话 + use-sketch-panel 面板记忆 / 自动打开）· view（v0.42.0 起按职责拆：sketch-canvas{,-context,-faces,-screens,-drag} · sketch-inspector{,-fields,-element,-screen} · sketch-panel{,-catalog,-topbar,-chrome} · theme + theme/ 五段）· pages（注册 sketches 页 + 能力）
│   │   ├── app-probe.js  # v0.39.0：探针导出面（测试面，与装配分离）
│   │   └── app.js        # 组合根：座位注册（工作台 / 任务 / UI/UX 三个面板）+ 面板外壳 + 能力导航（单能力时隐藏）+ 页面注册表渲染 + 契约导出
│   └── assets/           # 内容资产（非代码）：templates/<template-id>/（DSH / Obsidian 模板 + template.json）· skills/（可复制技能 + catalog.json；v0.19.0 起含内置 project-status、v0.23.0 起含 project-modules、v0.30.0 起含 project-sketch（界面示意图技能）、v0.38.0 起含 project-diagnose（项目诊断技能）、v0.43.0 起含开发循环四件套（plan / modules / ship / docs））
├── lib/                  # 构建产物：client.js（由 src/client/** 拼装，随源码提交；不手写）
├── docs/                 # 长期文档：索引 + 主线 + 路线图 + 结构 + 提案（见 docs/README.md）
│   ├── README.md         # 文档索引 + 维护约定
│   ├── mainline.md       # 主线与硬约束（活文档：当前状态 / INV / 推进顺序 / 红线 / 验收；§4 指向决策表）
│   ├── decisions.md      # 决策登记（档案：D1… 一条一行 = 结论 + 理由 + 日期，按编号查）
│   ├── changelog.md      # 完整版本历史（档案：README 只留最近十条，其余在这里）
│   ├── roadmap.md        # 需求账本（活文档：当前阶段 / 最近六项滚动窗口 / 未开工 / 非目标）
│   ├── roadmap-archive.md # 需求存档（历史快照：已交付 R-<n> 一行一条，平时不必读）
│   ├── structure.md      # 结构约束单一来源（目录 / 分层 / 产物边界 / 迁移）
│   ├── sketches.md       # 界面示意图格式（ui-sketch/v3：原语 / 变体 / 语义标签 / 布局意图 / 动作）
│   ├── dev-loop-skills.md # 开发循环技能体系（4 个技能边界 + 台账 schema + 闸门清单）
│   ├── modules/          # 功能台账：index.json（schema 1）+ 高频条目详解（v0.20.0）
│   ├── product-vision.md # 产品愿景（初步设想）：四页结构 / 执行模型 / 数据锚点
│   ├── capability-architecture.md # 多能力架构规划：能力纵切 / 内核契约 / 拆分阈值 / 迁移阶段
│   ├── forge-integration.md # forge 套装接入调研：是什么 / 本机现状 / 三条接入路径对比（2026-11-06）
│   ├── project-diagnose.md # 项目诊断技能设计：结构 / 文档一致性 / 耦合三维检查与阈值（设计稿，R-53）
│   └── changes/          # 变更提案：README（索引 / 状态机）+ template.md + NNNN-*.md
├── .agents/skills/       # 项目技能（v0.3.1 起；v0.43.0 起全部为内容资产技能的本仓副本）
│   ├── vibe-studio-plan/·modules/·ship/·docs/  # 开发循环四件套：计划 / 复用 / 收尾 / 文档归属
│   └── project-status/·modules/·sketch/·diagnose/  # 内容资产技能的本仓副本（事实源在 src/assets/skills/）
├── scripts/              # check-docs.mjs（文档闸门）+ build-modules.mjs（台账校验）+ build-client.mjs（拼装 client）+ 两个探针
├── AGENTS.md             # 各目录用途、文档位置、开发纪律、验收命令
├── README.md
└── .gitignore
```

尚未落地：任务看板 P2 候选（自定义列 / 外部来源连接器 / agent 工具回写，R-23 起）、后续能力（R-23 ~ R-25，规划见 [`docs/capability-architecture.md`](./docs/capability-architecture.md)）、项目详情页的结构 / 流程可视化（R-12 候选）、
Vite + TSX 构建链（当前零依赖拼接即可；需要 JSX / TS 时再接，路径见
[`docs/structure.md`](./docs/structure.md) §7）、`locale/{en,zh}.json`、`icon.svg`、`tests/`。

## 文档索引

| 文档 | 内容 |
| --- | --- |
| [`docs/README.md`](./docs/README.md) | **文档索引 + 维护约定**：动代码前先读哪里、新增文档怎么登记 |
| [`docs/mainline.md`](./docs/mainline.md) | **主线与硬约束（活文档）**：当前状态 / 目标 / INV / 推进顺序 / 走偏红线 / 验收门槛（§4 只指向决策表） |
| [`docs/decisions.md`](./docs/decisions.md) | **决策登记（档案，`D1`…）**：一条一行 = 结论 + 理由 + 日期；按编号查，别整份读 |
| [`docs/changelog.md`](./docs/changelog.md) | **完整版本历史（档案）**：README 只留最近十条，其余 59 条在这里 |
| [`docs/roadmap.md`](./docs/roadmap.md) | **需求账本（活文档）**：当前阶段、最近六项已完成（滚动窗口）、未开工、候选、非目标与维护规则 |
| [`docs/roadmap-archive.md`](./docs/roadmap-archive.md) | **需求存档（历史快照）**：已交付 `R-<n>` 一行一条（名称 / 落地版本 / 提案链接），查老需求时才翻 |
| [`docs/changes/`](./docs/changes/README.md) | 变更提案流程：改运行行为前先写（≥ 2 条路径对比）+ 模板 + 状态机 |
| [`docs/structure.md`](./docs/structure.md) | 目录布局、分层与依赖方向（MVVM / MVC）、产物边界、迁移路线、自检 |
| [`docs/sketches.md`](./docs/sketches.md) | **界面示意图（ui-sketch/v3）**：给 AI 的前端意图文档（六型画面 / 12 个原语与变体（含画面插槽 `screen`）/ 24 个语义标签 / 布局意图 / 动作 / 数据 / 状态 / 风格锚点）、存放与保存、编辑器手势与错误码 |
| [`docs/product-vision.md`](./docs/product-vision.md) | 产品愿景（初步设想）：主页 / 创建 / 纳管 / 详情四页、执行模型、数据锚点、术语与限制 |
| [`docs/capability-architecture.md`](./docs/capability-architecture.md) | 多能力架构规划：能力纵切 / 内核契约 / 拆分阈值 / 迁移阶段（第一个新能力 = 任务看板） |
| [`docs/forge-integration.md`](./docs/forge-integration.md) | **forge 套装接入调研（调研稿）**：`@deepseek-ai/dsh-experimental-forge-bundle` 的功能 / 本机现状 / 三条接入路径（只读状态、派单进 worktree、任务↔变更请求绑定）的落点与代价对比 |
| [`docs/dev-loop-skills.md`](./docs/dev-loop-skills.md) | **开发循环技能体系（设计定稿）**：4 个技能的边界与分工、功能台账 `schema: 1`、事实归属与退役、闸门升级清单（`D31` / `R-29`） |
| [`docs/project-diagnose.md`](./docs/project-diagnose.md) | **项目诊断技能（`project-diagnose`，内容资产，v0.38.0 / `R-53`）**：结构 / 源码与文档一致性 / 功能耦合三维检查、计分阈值、与既有闸门及 `project-review` 的分工；设计稿 + 本仓校准记录（提案 [0048](./docs/changes/0048-project-diagnose-skill.md)） |
| [`docs/modules/`](./docs/modules/index.json) | **功能台账**（`schema: 1`，插件自用；项目侧的台账是 `.vibe-studio/modules.json`，见技能 `project-modules`）：落功能前先查「有没有现成的、能不能升级、用它的红线是什么」；条数以 `node scripts/build-modules.mjs --check` 输出为准 |
| [`.agents/skills/vibe-studio-plan/SKILL.md`](./.agents/skills/vibe-studio-plan/SKILL.md) | 计划模式技能（内容资产，随 `dsh-plugin` 模板分发）：只讨论 / 调研 / 写文档，不写实现 |
| [`.agents/skills/vibe-studio-modules/SKILL.md`](./.agents/skills/vibe-studio-modules/SKILL.md) · [`ship`](./.agents/skills/vibe-studio-ship/SKILL.md) · [`docs`](./.agents/skills/vibe-studio-docs/SKILL.md) | 开发循环三技能（同上）：复用 → 升级 → 新建（含台账）/ 断言 → 闸门 → 提交 → 交付 / 事实归属与退役 |
| [`src/assets/skills/project-sketch/`](./src/assets/skills/project-sketch/SKILL.md) | **界面示意图技能（`project-sketch`，v0.34.1 起讲 `ui-sketch/v3`）**：随项目分发，给项目内 AI 讲 v3 契约（12 原语 / 变体 / 24 个语义标签，细则 `references/format.md`）与「AI 改文件 / 用户点检查更新看差异」的协作回路 |
| [`AGENTS.md`](./AGENTS.md) | 各目录 / 文件用途地图、文档位置、硬性纪律、验收命令 |
| [`../../AGENTS.md`](../../AGENTS.md) | 仓库级纪律：范围约束、提交纪律、链接加载 |
| [`../../docs/dsh-ui-render-tree.md`](../../docs/dsh-ui-render-tree.md) | 渲染树 / UI 选座速查（面板占座时先读） |

## 开发

```bash
pnpm check                      # 语法 + 拼装产物 + host / client 探针 + 文档配对 / 索引 / 链接 / 版本一致
node scripts/build-client.mjs   # 只拼装 client 产物（src/client/** → lib/client.js，零第三方依赖）
node scripts/probe-host.mjs     # 只跑 host 探针（假 ctx / 假 webServer / 假 subprocess，零联网）
node scripts/probe-client.mjs   # 只跑 client 探针（假 ModuleLoader / 假 React + hook 运行器，零联网）
```

## 版本历史

> **只留最近十条**；更早的完整记录见 [`docs/changelog.md`](./docs/changelog.md)（历史快照，需要时再翻）。
> 逐版本变化只写在这两处——其它文档不复制版本流水。

- **v0.43.0**（2026-11-12）：**开发循环四件套通用化并随 `dsh-plugin` 模板分发（内容资产；用户点名）**——只改内容资产 + 文档 + 探针，运行逻辑零改动、无需重启。
  ①四个技能去掉本项目特指内容：`vibe-studio-plan` / `modules` / `ship` / `docs` 不再硬链 `docs/mainline.md` / `decisions.md` / `changelog.md` / `scripts/probe-*.mjs`，也不再写死 `D38` / `INV-9` / 本插件字段；改为「项目若有更具体规则，以项目文件为准」+ 通用步骤与判断点。
  ②进入技能目录：`src/assets/skills/` 新增四目录并登记 `catalog.json`（仅挂 `dsh-plugin`），本仓 `.agents/skills/` 逐字节同步；`dsh-plugin` 模板 AGENTS / README 把四件套标为推荐组合。
  ③闸门：host 探针加 2 条断言（**162 → 164**）——目录条目 frontmatter / 适用模板 / 正文无本项目特指内容，以及计划复制四个 `SKILL.md`。
  ④已建项目重新纳管并勾选对应技能即可补齐；新建项目在创建页勾选。**实机无需重启**（技能按请求实时读取，刷新页面即可）。

- **v0.42.2**（2026-11-12）：**新建 dsh 插件项目自带文档骨架与真闸门（`R-58` / [提案 0054](./docs/changes/0054-dsh-template-docs-and-check.md)）**——只改内容资产 + 探针，引擎与运行逻辑零改动。
  ①`dsh-plugin` 模板 6 → 12 个文件：补 `docs/README.md`（索引）/ `docs/roadmap.md`（需求账本）/ `docs/changes/{README,template}.md`（提案流程）/
  `docs/structure.md`（目录职责、单向依赖、落位四问），AGENTS 里「先提案后改码」「文档与代码同变更」终于有落点。
  ②新增 `scripts/check.mjs`（零依赖、只用 `node:` 内置）：`src/` 下每个 `.js` 逐个语法检查（不再只查入口）、入口契约（`name` / `apply`，且 `name` 与包名一致）、
  `package.json` 结构（`main` / `exports` / `dsh.bundle.patch` / `files[]` 不悬空）、零外部运行时依赖、`docs/` 索引与死链、`--staged` 暂存集黑名单。
  ③`pnpm check` 指向它（另加 `check:staged`）；`AGENTS.md.tpl` 纪律 6 与 §3 验收从「模板默认只查入口」改成真话，`README.md` 结构与 `template.json` 描述同步。
  ④闸门：host 探针加 3 条断言（**159 → 162**）——计划含这 6 个新路径、apply 落地后**实跑生成项目的 `check.mjs` 必须绿**、再反向把 `docs/roadmap.md` 挪走必须红；client 探针 221 不变。
  ⑤新建项目直接带；已建项目重新纳管即可补齐缺的文件（`plan.js` 对不存在的模板文件记 `write`、已存在的记 `skip`，零覆盖不变）；**实机无需重启**（模板按请求实时读取，刷新页面即可）。

- **v0.42.1**（2026-11-12）：**项目模板事实修正（用户点名：新建项目的 AGENTS 仍是旧的，还带已废弃的 `openspec`）**——只改内容资产与仓库文档，运行逻辑零改动。
  ①`dsh-plugin/AGENTS.md.tpl` 重写：删掉 `openspec/specs/`；目录表补 `vibe-studio.json`（项目锚点，删了会掉出插件管理）、
  `.agents/skills/`（技能落点）、`.vibe-studio/`（技能维护的数据）；硬纪律补「文档与代码同变更」「先提案后改码」「不自行 kill / 重启 DSH」，验收写清 `pnpm check` 的实际覆盖（默认只查入口）。
  ②`dsh-plugin/README.md` 结构列表同步补三项；Obsidian 模板统一技能口径为「真实目录 + `.dsh/skills` 相对链接」：
  改 `README.md` §技能、`docs/architecture.md`、`scripts/link-skills.mjs` / `scripts/check.mjs` 的提示、`_gitignore` 注释，退役 `plugin-scaffold` 与软链接叙事。
  ③仓库文档退役 openspec 表述（`AGENTS.md` / `docs/structure.md` / `docs/roadmap.md` 非目标 / `docs/product-vision.md` / README 未落地清单）。
  ④闸门：host 探针加 2 条内容断言（**157 → 159**），锁住「AGENTS 不出现 openspec，且写明锚点 / 技能落点 / 数据目录」与「Obsidian 模板无 `--copy-skills` / 软链接安装 / plugin-scaffold 残留」；client 探针 221 不变。
  ⑤模板变化只对**新建**项目生效，已建项目需在纳管子页显式覆盖；**实机无需重启**（模板按请求实时读取，刷新页面即可）。

- **v0.42.0**（2026-11-12）：**`sketches` 的 View 按职责拆分（结构迁移批次 3，`R-57` / [提案 0053](./docs/changes/0053-sketches-view-split.md)）**——纯搬运，行为零变化。
  ①`view/theme.js` 1581 → 30 行：样式串拆成 `theme/{shell,editor,canvas,slots,controls}.js` 五段，`join('')` 后**逐字节等于原串**。
  ②`sketch-canvas.js` 1226 → 307：拆出 context（上下文 / 几何 / 选择 / 行数据）、faces（元素内容脸）、screens（窗栏 / 画面外壳 / 弹层）、drag（拖拽与放置）。
  ③`sketch-inspector.js` 954 → 64：拆出 fields（字段控件 + 选项文案 + 折叠分组）、element（元素检查器）、screen（画面与草图检查器）。
  ④`sketch-panel.js` 901 → 200：拆出 catalog（清单 / 导入 / 项目行）、topbar（菜单 / 切换器 / 顶栏 / 横幅）、chrome（工作条 / 问题面板 / 左栏 / 编辑器 vnode）。
  ⑤**验证**：client 探针 **221 → 221**（断言一条没改）；台账 111 → 126 文件全覆盖；`diagnose.mjs` 复跑 0 分，`file-layer` 的 `>800 行 4 → 0`、`>500 行 10 → 7`。
  ⑥**遗留**：`use-sketch-editor.js`（777 行）与 `model/sketch-contract.js`（675 行）不在本批；下一批先诊断再决定要不要拆。
  ⑦**实机需重启该 profile 的 GUI**（`lib/client.js` 变了）。

- **v0.41.0**（2026-11-12）：**档案外移：版本历史 → `docs/changelog.md`、决策表 → `docs/decisions.md`（`R-56` / [提案 0052](./docs/changes/0052-archive-split.md)）**——运行行为零变化，不碰 `src/`、不重启 GUI。
  ①**版本历史**：README 只留最近十条，其余 59 条进新建的 [`docs/changelog.md`](./docs/changelog.md)（只追加档案，按版本号查）；README 130.3KB → 60.7KB（−53%）。
  ②**决策表**：`docs/mainline.md` §4 只留「表在哪 / 怎么查 / 怎么加」的指针，D1…D43 整体进新建的 [`docs/decisions.md`](./docs/decisions.md)（一条一行 = 结论 + 理由 + 日期，编号唯一、只追加）；mainline 50.1KB → 20.9KB（−58%）。
  ③**闸门随结构走**：体量预算改为**只锁活文档**（`APPEND_ONLY_ARCHIVES` 收档 changelog / decisions / roadmap-archive 不设预算）；链接检查覆盖两份档案；`build-modules --check` 的 `constraints` 改为「`INV-n` 查 mainline、`Dn` 查 decisions」（缺该文件时向后兼容）。
  ④**引用改正**：活跃文档里的「mainline Dxx」逐条改成 `decisions.md Dxx`；`dev-loop-skills` §4.1 归属表按新结构重写、§8 补「级 5」；skills（docs / plan / diagnose ×2）读法与归属同步。
  ⑤**验证**：`pnpm check` 全绿；`diagnose.mjs` 复跑 0 分；负向自测（mainline 超预算 / 副本漂移）均按预期报红。
  ⑥**累计效果**：「必读集合」（README / AGENTS / roadmap / changes 索引 / mainline / structure）从 v0.39.0 的 355KB 降到约 145KB（−59%）。

- **v0.40.0**（2026-11-12）：**文档结构重整（`R-55` / [提案 0051](./docs/changes/0051-doc-structure.md)）**——运行行为零变化，不碰 `src/`、不重启 GUI。
  ①**需求池移档**：`docs/roadmap.md` 从 70.0KB 降到 7.0KB，只留「当前阶段 + 最近六项已完成（滚动窗口）+ 未开工 + 非目标 + 维护规则」；
  已交付的 `R-1`…`R-49` 搬进新建的 [`docs/roadmap-archive.md`](./docs/roadmap-archive.md)（历史快照，一行一条：编号 / 名称 / 落地版本 / 提案链接）。
  ②**混合文件瘦身**：`docs/changes/README.md` 51.2KB → 9.9KB（删掉逐提案叙事、索引行只留状态、修 0025~0029 乱序与 0043 粘连行）；
  `AGENTS.md` 26.2KB → 18.5KB（目录地图去掉版本流水、§2.3 归位为「各脚本管什么」+ 指向脚本头部注释）；README 横幅不再堆积历史版本。
  ③**闸门加固**：`check-docs` 新增**活文档体量棘轮**（7 份活文档字节预算，只许持平或下降）与**内容资产技能副本逐字节一致**
  （`src/assets/skills/**` ⇄ `.agents/skills/**`），并把**易变计数禁令**扩到两份账本与提案索引（原先的盲区：roadmap 里躺着几十处「N 项断言」）。
  ④**skills 判据同步**：`vibe-studio-plan` 的「不删旧行」改为「不删号、行随窗口移档」；`vibe-studio-docs` 的事实归属表按「活文档 / 存档」重写、
  「验四件事」改为按脚本清单；`vibe-studio-ship` 闸门说明与新增检查对齐；`project-diagnose` 的读法与 `diagnose.mjs` 的 `roadmapDoneIds()` 改为两份账本都读。
  ⑤**验证**：`pnpm check` 全绿（含两条新闸门），`diagnose.mjs` 复跑 0 分（结构健康）；负向自测：写入易变计数 / 制造副本漂移各一次，闸门均按预期报红。
  ⑥**遗留（Batch 3，未立项）**：README 版本历史外移 `docs/changelog.md`、mainline §4 决策登记外移 `docs/decisions.md`（都要改闸门脚本判据）。

- **v0.39.0**（2026-11-12）：**解耦诊断出的两个耦合热点（`R-54` / [提案 0050](docs/changes/0050-decoupling.md)；诊断报告 [0049](docs/changes/0049-project-audit.md) 首跑 4 分）**——行为零变化，`diagnose.mjs` 复跑 **0 分（结构健康）**。
  ①**A3 先行安全网**：两个探针先钉住「能力错误码 → HTTP 状态 / 用户提示」的稳定行为，解耦前后必须一字不动。
  ②**A1 kernel 词表外置**：host `kernel/http.js` 只留通用码（`INVALID_INPUT` / `JOB_*` / `SESSION_*` / `INTERNAL` …）+ 能力 `registerErrorStatus` 自述（projects / tasks 的码表回到各自 `index.js`）；
  client `kernel/api.js` 同理（通用提示 + 能力 `registerErrorHints` 自述，码表在能力 `constants.js`）；探针新增跨半身同值断言（能力码不得回到 kernel 通用表、client 提示码集与 host 状态码集对齐）。
  ③**B1 组合根业务下沉**：`sketches` 的面板记忆 / 自动打开移到 `viewmodel/use-sketch-panel.js`（`useSketchPanelSelection` / `useSketchPanelAutoOpen`）；
  `__internals` 探针导出块（测试面）外移到 `app-probe.js`，`app.js` 869 → 497 行，回到「只做装配」。
  ④**验证**：`pnpm check` 全绿（双探针 / 产物一致 / 文档闸门 / 台账 + 检索自测）；路由 / 存储 / 信封 / 页面 / 用户文案零变化；诊断 M3 / M4 归零。
  ⑤**实机需重启该 profile 的 GUI**（host kernel 与 client 产物都变了）。

- **v0.38.0**（2026-11-11）：**项目诊断技能 `project-diagnose`（`R-53` / [提案 0048](docs/changes/0048-project-diagnose-skill.md)）**。
  用户要一个「用来诊断项目」的技能：调研结构、源码与文档一致性、功能耦合，耦合过高就写解耦提案、减少牵一发动全身。
  ①**落位 = 内容资产**（`src/assets/skills/project-diagnose/` + catalog 一行，仅挂 `dsh-plugin`）+ 本仓 `.agents/skills/` 同源副本；
  不新开工作技能（守 `dev-loop-skills.md` §3 P3「≤ 4」与 `decisions.md` D38），与 vendor 的 `project-review`（Obsidian）按模板分工、互不 import。
  ②**文件**：`SKILL.md`（≤ 100 行：五步流程 / 出口 / 边界）+ `references/checks.md`（八类检查 + 计分阈值 + 降级表）+ `references/report-template.md`（章节与扫描器同名同序）
  + 零依赖只读扫描器 `scripts/diagnose.mjs`（依赖方向 / 契约双写 / 组合根 / 文件体量 / 文档事实对账 / 涟漪半径六类候选；`doc-gate` 与 `inventory` **只引用**既有闸门输出，不重写检查——INV-1）。
  ③**总评可判定**：M1 跨能力 import、M2 kernel → 能力各 3 分；M3 无断言契约双写每条 1 分（上限 3）；M4 组合根体量 + 改动频次 2 分；
  ≥ 3 分 = 解耦热点 → **必须**出解耦提案（≥ 2 条路径），1–2 分 = 只出报告 + 建议批次；`file-layer` / 文档不一致 / 涟漪半径**不计分**（分别进拆分批次 / 单点修正 / 记录，避免把「政策耦合」误判成设计缺陷）。
  ④**首跑校准（本仓）**：依赖方向 0 违规（跨能力 import 0 / kernel → 能力 0）；复现 5 类文档腐化（格式常量 `ui-sketch/v2` ×4、mainline 版本基线、structure 的 `.vibe-studio/` 可写口径、dev-loop-skills 状态词、README 枚举计数）；
  耦合 4 分 = kernel 词表 2 + 组合根 2（真热点，留给下一轮解耦提案）。catalog + host 探针补 2 组断言；`pnpm check` 全绿。
  ⑤纯内容资产：host / client 运行代码、路由、存储、座位零改动；**实机无需重启**（技能目录按请求实时读取，刷新页面即可）。

- **v0.37.1**（2026-11-11）：**修掉 macOS 桌面端主面板顶部与窗口原生按钮重叠（`R-52` / [提案 0047](docs/changes/0047-window-top-clearance.md)）**。
  用户实机反馈「左栏收起时插件面板会和 dsh 原生按钮重叠」：DSH 桌面 macOS 窗口用 hiddenInset 标题栏（红绿灯画在网页上方），
  左栏收起后主面板铺到窗口左上角，插件面板的标题行从 y=0 开始，正压在红绿灯与 `shell.leading` 座的「重新打开 / 新建会话」按钮上。
  ①DSH 的契约是根元素上的 `--dsh-frame-top-clearance`（macOS 48px，全屏也不收回），入口型主面板都按它做顶部内边距；
  ②本插件三个入口共用 `.vibe-shell`，加 `html[data-platform='darwin']` 限定规则：`box-sizing: border-box` + `padding-top: var(--dsh-frame-top-clearance, 0px)`，
  内容整体下移一条窗口顶带；**不写死 48px**，宿主改值不漂移；
  ③Web / Windows 不生效（没有该变量；Windows 的 caption 行由框架让位），探针里 fallback 为 0；契约 / host / 路由零改动；
  ④client 探针补规则断言（变量 + border-box + 不写死像素 + 外壳类名）；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.37.0**（2026-11-11）：**界面示意图独立左栏入口「UI/UX」+ 面板级文件选中器（`R-51` / [提案 0046](docs/changes/0046-sketch-panel-seat.md)）**。
  用户要求「UI/UX 工作台的入口改成独立的 dsh 左栏入口」，并批注顶栏选中器「点开下拉能直接换其他草图，不必退回清单页再进一次」。
  ①**第三对座位**：`kernel/constants.js` 加 `SKETCHES_PANEL_KEY = 'vibe-studio-ux'` / order 32 / label「UI/UX」，`kernel/ui.js` 加画框图标；
  `sketches` 能力 `panel` 改指新 key（D38 由功能级升模式级），工作台项目工作台里的「界面示意图 · N 份」按钮移除（面板之间无跳转服务，留着是死入口）。
  ②**面板装配** `app.js` 新增 `SketchesPanel`：模块级内存记「当前项目 + 上次草图」（GUI 会话内有效，刷新页面回默认），
  首次落到最近项目 / 清单第一个，清单 ready 后自动打开上次那份。
  ③**两级选中器**：顶栏与清单页头共用 `sketchSwitcherVNode`——下拉上半「项目」、下半「本项目 · 示意图」+ 新建 / 回清单，
  **打开即 `reloadList()`**（AI 刚写的文件立刻可见）。
  ④**未保存保护**：`requestSwitch` / `pendingSwitch` + 就地确认块（取消 / 仍然切换）；`use-sketch-editor` 加未保存草稿内存缓存
  （按项目 + 草图 id，卸载时暂存、打开时恢复并标脏，撤销栈重置；保存 / 明确放弃即清掉）；换项目时清上一项目的会话。
  ⑤契约 / host 路由 / 存储零改动；client 探针补座位三对、能力 panel、面板装配（默认最近项目 / 记住上次草图 / 打开下拉重读清单 / 下拉换项目）、
  切换确认与草稿恢复、工作台无旧入口；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）。

---

📚 更早的版本（v0.37.0 及以前）见 [`docs/changelog.md`](./docs/changelog.md)。
