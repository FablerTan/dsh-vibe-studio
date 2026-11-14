# dsh-vibe-studio

DSH 的 **vibe coding 工作台**插件（自制，独立 git 仓；host + client 双半身）：在 GUI 里
**看见、创建、纳管** DSH 插件与 Obsidian 插件项目，把「新项目落地」从命令行搬进图形界面。
**项目初始化是它落地的第一个能力**，后续辅助能力在同一工作台里扩展。

> **当前版本 v0.50.0**（**计划模式补上三阶段：需求对齐 → 成文**，`R-65` / [提案 0061](docs/changes/0061-plan-mode-phases.md)：
> 以前计划模式只规定「姿态」，对齐顺序全靠临场发挥——后端先聊、前端后补，影响面常常到实施阶段才暴露。
> 现在按规模选走法：UI 变化 / 新路由或 schema / 删改 ≥ 2 个模块走全流程，否则一句话方案直接提案。
> 全流程固定为 **2.1 方案（≥2 路线等选路）→ 2.2 前端（调 `project-ui` 画页 + 用户旁注）→ 2.3 后端（函数 / 路由 /
> 数据形状 + 路线）→ 2.4 影响面（受影响 / 冗余 + 删除 / 保留标注 / 迁移）**，产物直接写进提案 `draft`；
> 4 个确认点没到就停在原地问。**阶段 3** 按项目自带 `docs/changes/template.md` 定稿，技能只给填写口径、
> 可留空规则与扩展位写法。主文件压到 100 行，细则进 `references/alignment.md` + `references/change-brief.md`。
> 承前：技能改由插件按会话 cwd 直发（`R-64`，不再落副本）；画布瞬时提示改浮层 toast（`R-63`）。
> **需要用户重启该 profile 的 GUI**（技能正文变了，新会话才读到新版）。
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
> **v0.45.0 起**另有「**UI/UX**」画布，但它**不在左栏**：界面页面（AI 写的单文件 HTML）在宿主**右栏 tab** 里
> 打开，与当前会话同屏——项目默认跟随会话工作目录，摆放按页面自身比例自动选（竖状预览优先，横状才用「上预览 + 下两列」）
> （D47 座位口径，[提案 0056](docs/changes/0056-rightbar-ui-canvas.md)；v0.37.0 ~ v0.44.0 曾占左栏第三对座位，v0.45.0 退役）。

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
- **界面页面（UI/UX）**（v0.44.0 / `R-59` / [提案 0055](docs/changes/0055-html-ui-canvas.md)；契约见 [docs/sketches.md](docs/sketches.md)）：
  宿主**右栏「UI/UX」tab**（v0.45.0 / `R-60` 起；v0.37.0 ~ v0.44.0 曾占左栏，已退役；D38 模式级）。**数据真源 = 单文件 HTML**：项目内
  `.vibe-studio/sketch/<kebab>.html`（AI / 用户写，按 `ui-html/v1`：内联样式、语义标签、每个可标注元素带
  `data-vs-id`、不写 `<script>`），插件用**只读 iframe** 直出真实渲染并解析出 DOM 元素树——**不再有插件自绘的示意图**。
  用户选中元素写提示词、从 8 个占位模板拖入「这里要加什么」，插件只写同名 `<kebab>.annotations.json`
  （`ui-html-annotations/v1`；INV-5 收窄例外，两个 `baseDigest` 挡页面 / 旁注并发修改，409 `SKETCH_STALE` /
  `SKETCH_ANNOTATIONS_STALE` 不自动覆盖）。「检查更新」给 HTML 行级差异；悬空标注保留原提示词并显式标出。
  旧 `ui-sketch/v3` 的两份演示 JSON 留在项目里，**不读不删**。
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

界面页面能力（v0.44.0 / `R-59`，canonical，无 alias；读面只读、写面只在用户点保存时写旁注）：

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| GET | `/dsh-vibe-studio/sketches?projectPath=` | 页面清单（只读；id / title / updatedAt / htmlDigest / 旁注计数，不返回 HTML 全文） |
| GET | `/dsh-vibe-studio/sketches/item?projectPath=&id=` | 单页 HTML + 旁注（只读；坏旁注只给 `annotationsError`，不整页失败） |
| POST | `/dsh-vibe-studio/sketches/operations/annotations/save` | 保存旁注（`{ projectPath, id, annotations, baseHtmlDigest, baseAnnotationsDigest }`；过期 409） |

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
  技能自 v0.49.0 起由插件直发，项目里残留的旧副本只提示「不会再更新、可删除」（并给去纳管子页的清点入口）。
- **插件事实与补齐差异都在「设置」页**（v0.24.1 起插件事实也从主页移入）：回**看板页**点左下角的「**设置**」进入设置页——
  上方是**只读插件事实**（manifest 的 id / 显示名 / 模板 / 绝对路径 / 状态 / 创建时间 / 技能 / git 与 hook），
  下方是**只读补齐差异**（复用 `GET /projects/item` 的 adopt 计划：统计 / 文件树 / manifest 与 git 动作 / 计划摘要 / 警告）
  + 「去纳管子页补齐」（只预填路径，真正补齐仍要先看预览再确认）；设置页可「刷新」「返回工作台」。
  设置页是全局入口：还没打开过项目时给「先在项目卡打开项目」的提示（不发详情请求）。

工作台**不写盘**：「刷新」重新只读拉取；主页与设置页复用同一份数据，切页不重复请求。
读取失败给错误与「重试」；plan 不可用时设置页的差异区给 host 的 warning 与常见原因。

**右栏「UI/UX」画布**（v0.45.0 / R-60 / [提案 0056](docs/changes/0056-rightbar-ui-canvas.md)；v0.37.0 ~ v0.44.0 曾占左栏第三对座位，已退役）：宿主右栏 tab，与会话同屏。
- **摆放跟随页面比例**（v0.47.0 / `R-62` / [提案 0058](docs/changes/0058-canvas-adaptive-layout.md)）：把页面按 1280px 宽渲染，量**正文内容固有外框** → 比例 = 高/宽；`比例 ≥ 1.25 且固有宽 ≤ 720` 判为**竖状**，否则**横状**。
  - 竖状 + 右栏内宽 ≥ 660 → **A 态**：预览占左、按固有宽整页缩进；右侧列常驻「元素树 / 标注 / 组件库（压一行 chip）/ 选中元素卡」，不分段、不用点标签切。
  - 竖状 + 右栏窄（< 660）→ **B 态**：整栏只放预览（一屏看全、无纵向滚动）；元素树 / 标注 / 组件收成右下三个悬浮球（标注球带条数角标），点球或点页面元素从底部拉起抽屉（高 66%、上限 560，把手 + ✕ + Esc 收起；点空白不弹）。
  - 横状 → **C 态**：与 v0.46.0 完全一致（窄栏单列分段 / 宽栏「上预览 + 下两列」），预览档位控件（自适应 / 1280 / 1440 / 整页）**只在横状出现**。
- **顶栏不再有「浮窗 / 回右栏」按钮**（v0.46.0 的补救退役，连同座位里 `sidebarRight.float/dock` 的接线；宿主自己的「把 tab 拖出右栏变浮窗」不受影响）。
- 项目默认跟随当前会话 `cwd`（顶栏可手选被纳管项目），每个项目记上次打开的页面；点元素即选中，写提示词或拖入占位。
- **写盘只有一条路**：用户点「保存」→ 只写 `<kebab>.annotations.json`；页面 HTML 永不写。AI 改完页面后「检查更新」看差异、显式「重新载入」应用。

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

开发循环四件套已通用化为内容资产（[`src/assets/skills/`](./src/assets/skills/catalog.json)，仅挂 `dsh-plugin` 模板）。
**v0.49.0 起由插件直接发放**：本插件注册一个 skill provider，按会话 cwd 决定发哪些（cwd 里有 `vibe-studio.json` 才提供），
正文每次按需重读——改技能只改上面那个事实源，项目与本仓都不再落副本：

- [`vibe-studio-plan`](./src/assets/skills/vibe-studio-plan/SKILL.md)：计划模式（v0.50.0 起含三阶段：需求对齐 → 成文），只讨论 / 调研 / 写文档，不写实现；
- [`vibe-studio-modules`](./src/assets/skills/vibe-studio-modules/SKILL.md)：复用 → 升级 → 新建 + 台账；
- [`vibe-studio-ship`](./src/assets/skills/vibe-studio-ship/SKILL.md)：断言 → 闸门 → 提交 → 交付；
- [`vibe-studio-docs`](./src/assets/skills/vibe-studio-docs/SKILL.md)：事实归属与退役。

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
├── .vibe-studio/         # 项目内数据（v0.23.0 起）：status.json（AI 判断，project-status）+ modules.json（功能台账，project-modules；本仓由 build-modules --emit-project 派生，插件只读）+ mcp.json（MCP 分配，v0.26.0；可写，D39）+ sketch/<kebab>.html（页面真源，v0.44.0；只读）+ sketch/<kebab>.annotations.json（旁注，v0.44.0；可写，D46 / INV-5 例外）
├── src/                  # 全部手写源码（唯一源码位置）
│   ├── index.js          # host 组合根：export name + apply(ctx)，只做装配
│   ├── host/
│   │   ├── kernel/       # 跨能力契约：capability / operations 注册表 · routes（canonical + alias）· jobs（jobId 命名空间）· job-table · log-buffer · store（pathOf / domainPathOf）· config · paths · http · errors · session（会话桥，v0.17.0）· skills-provider（v0.49.0 技能直发：cwd 门控 / rank 150 / invalidate）
│   │   └── capabilities/
│   │       ├── projects/ # 项目能力：index.js（描述符）+ controller（handlers / operations / session-handover / agent-mcp（v0.26.0 会话级 MCP 收窄））+ model（manifest / discover / recent-store / template / template-variables / skills / handover / plan / apply / git / status（v0.19.0 状态库只读）/ todos（v0.27.0 任务投影；v0.28.0 条目带 revision）/ modules（v0.23.0 功能台账 + 只读覆盖率）/ mcp（v0.26.0 项目 MCP 分配：白名单 + 全局行脱敏 + 过滤计划））
│   │       ├── tasks/    # 任务能力（v0.16.0；v0.17.0 起含派单）：index.js（9 条 canonical 路由）+ controller（handlers / operations / dispatcher / tracker）+ model（task / task-brief / task-store / activity）
│   │       └── sketches/ # 界面示意图能力（v0.29.0 / R-37）：index.js（3 条 canonical 路由）+ controller（handlers / operations）+ model（sketch：项目内 `.vibe-studio/sketch/**` 原子写 / digest / 上限 / 符号链接拒绝；host 只存不解释文档语义）
│   ├── client/           # client 半身（v0.15.0 起按能力纵切；v0.16.0 起 kernel 含共享层；v0.18.0 起工作台 / 任务双面板；v0.37.0 起加 UI/UX 第三面板）
│   │   ├── kernel/       # 身份常量 · 信封 / 请求 · 页面注册表 · 能力导航（capabilities）· 样式注入 / 基础块（theme）· 通用组件（ui）
│   │   ├── capabilities/
│   │   │   ├── projects/ # 项目能力：constants · model · viewmodel · view（含 v0.23.1 modules-panel 功能图、v0.26.0 mcp-section MCP 区块）· pages（注册：home / create / adopt / workspace / modules / settings）
│   │   │   ├── tasks/    # 任务能力（v0.16.0）：constants · model · viewmodel · view（看板 / 卡片 / 抽屉 / 筛选）· pages
│   │   │   └── sketches/ # 界面页面能力（v0.29.0 起；v0.44.0 起 HTML 真源；v0.45.0 起进宿主右栏 tab）：constants · model（ui-html 规范 / 旁注 / 元素树 / 行级差异 / HTTP）· viewmodel（use-ui-panel 页面会话 + use-ui-canvas 会话 cwd → 项目 + 上次页面）· view（ui-canvas · ui-preview · ui-tree · ui-inspector · ui-palette · theme）· seats（两阶段注册 tab 类型 + body + 会话头部入口）
│   │   ├── app-probe.js  # v0.39.0：探针导出面（测试面，与装配分离）
│   │   └── app.js        # 组合根：座位注册（工作台 / 任务 / UI/UX 三个面板）+ 面板外壳 + 能力导航（单能力时隐藏）+ 页面注册表渲染 + 契约导出
│   └── assets/           # 内容资产（非代码）：templates/<template-id>/（DSH / Obsidian 模板 + template.json）· skills/（可复制技能 + catalog.json；v0.19.0 起含内置 project-status、v0.23.0 起含 project-modules、v0.44.0 起含 project-ui（界面页面技能）、v0.38.0 起含 project-diagnose（项目诊断技能）、v0.43.0 起含开发循环四件套（plan / modules / ship / docs））
├── lib/                  # 构建产物：client.js（由 src/client/** 拼装，随源码提交；不手写）
├── docs/                 # 长期文档：索引 + 主线 + 路线图 + 结构 + 提案（见 docs/README.md）
│   ├── README.md         # 文档索引 + 维护约定
│   ├── mainline.md       # 主线与硬约束（活文档：当前状态 / INV / 推进顺序 / 红线 / 验收；§4 指向决策表）
│   ├── decisions.md      # 决策登记（档案：D1… 一条一行 = 结论 + 理由 + 日期，按编号查）
│   ├── changelog.md      # 完整版本历史（档案：README 只留最近十条，其余在这里）
│   ├── roadmap.md        # 需求账本（活文档：当前阶段 / 最近六项滚动窗口 / 未开工 / 非目标）
│   ├── roadmap-archive.md # 需求存档（历史快照：已交付 R-<n> 一行一条，平时不必读）
│   ├── structure.md      # 结构约束单一来源（目录 / 分层 / 产物边界 / 迁移）
│   ├── sketches.md       # 界面页面格式（ui-html/v1 + 旁注：规范 / 元素树 / 面板交互 / 协作回路）
│   ├── dev-loop-skills.md # 开发循环技能体系（4 个技能边界 + 台账 schema + 闸门清单）
│   ├── modules/          # 功能台账：index.json（schema 1）+ 高频条目详解（v0.20.0）
│   ├── product-vision.md # 产品愿景（初步设想）：四页结构 / 执行模型 / 数据锚点
│   ├── capability-architecture.md # 多能力架构规划：能力纵切 / 内核契约 / 拆分阈值 / 迁移阶段
│   ├── forge-integration.md # forge 套装接入调研：是什么 / 本机现状 / 三条接入路径对比（2026-11-06）
│   ├── project-diagnose.md # 项目诊断技能设计：结构 / 文档一致性 / 耦合三维检查与阈值（设计稿，R-53）
│   └── changes/          # 变更提案：README（索引 / 状态机）+ template.md + NNNN-*.md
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
| [`docs/changelog.md`](./docs/changelog.md) | **完整版本历史（档案）**：README 只留最近十条，更早的都在这里 |
| [`docs/roadmap.md`](./docs/roadmap.md) | **需求账本（活文档）**：当前阶段、最近六项已完成（滚动窗口）、未开工、候选、非目标与维护规则 |
| [`docs/roadmap-archive.md`](./docs/roadmap-archive.md) | **需求存档（历史快照）**：已交付 `R-<n>` 一行一条（名称 / 落地版本 / 提案链接），查老需求时才翻 |
| [`docs/changes/`](./docs/changes/README.md) | 变更提案流程：改运行行为前先写（≥ 2 条路径对比）+ 模板 + 状态机 |
| [`docs/structure.md`](./docs/structure.md) | 目录布局、分层与依赖方向（MVVM / MVC）、产物边界、迁移路线、自检 |
| [`docs/sketches.md`](./docs/sketches.md) | **界面页面（ui-html/v1 + ui-html-annotations/v1）**：AI 写的单文件 HTML 页面规范（`data-vs-id` / 不执行脚本 / 内联样式 / CSP 加固）、旁注（提示词 / 占位 / 悬空 / 冲突）、面板交互、错误码与旧 `ui-sketch/v3` 迁移口径 |
| [`docs/product-vision.md`](./docs/product-vision.md) | 产品愿景（初步设想）：主页 / 创建 / 纳管 / 详情四页、执行模型、数据锚点、术语与限制 |
| [`docs/capability-architecture.md`](./docs/capability-architecture.md) | 多能力架构规划：能力纵切 / 内核契约 / 拆分阈值 / 迁移阶段（第一个新能力 = 任务看板） |
| [`docs/forge-integration.md`](./docs/forge-integration.md) | **forge 套装接入调研（调研稿）**：`@deepseek-ai/dsh-experimental-forge-bundle` 的功能 / 本机现状 / 三条接入路径（只读状态、派单进 worktree、任务↔变更请求绑定）的落点与代价对比 |
| [`docs/dev-loop-skills.md`](./docs/dev-loop-skills.md) | **开发循环技能体系（设计定稿）**：4 个技能的边界与分工、功能台账 `schema: 1`、事实归属与退役、闸门升级清单（`D31` / `R-29`） |
| [`docs/project-diagnose.md`](./docs/project-diagnose.md) | **项目诊断技能（`project-diagnose`，内容资产，v0.38.0 / `R-53`）**：结构 / 源码与文档一致性 / 功能耦合三维检查、计分阈值、与既有闸门及 `project-review` 的分工；设计稿 + 本仓校准记录（提案 [0048](./docs/changes/0048-project-diagnose-skill.md)） |
| [`docs/modules/`](./docs/modules/index.json) | **功能台账**（`schema: 1`，插件自用；项目侧的台账是 `.vibe-studio/modules.json`，见技能 `project-modules`）：落功能前先查「有没有现成的、能不能升级、用它的红线是什么」；条数以 `node scripts/build-modules.mjs --check` 输出为准 |
| [`src/assets/skills/vibe-studio-plan/SKILL.md`](./src/assets/skills/vibe-studio-plan/SKILL.md) | 计划模式技能（内容资产，随 `dsh-plugin` 模板分发；v0.49.0 起由插件直发；v0.50.0 起含三阶段 + `references/`）：只讨论 / 调研 / 写文档，不写实现 |
| [`src/assets/skills/vibe-studio-modules/SKILL.md`](./src/assets/skills/vibe-studio-modules/SKILL.md) · [`ship`](./src/assets/skills/vibe-studio-ship/SKILL.md) · [`docs`](./src/assets/skills/vibe-studio-docs/SKILL.md) | 开发循环三技能（同上）：复用 → 升级 → 新建（含台账）/ 断言 → 闸门 → 提交 → 交付 / 事实归属与退役 |
| [`src/assets/skills/project-ui/`](./src/assets/skills/project-ui/SKILL.md) | **界面页面技能（`project-ui`，v0.44.0 起）**：随项目分发，给项目内 AI 讲 `ui-html/v1` 规范与旁注协作回路（读 `status=open` 的标注改页面、保持 `data-vs-id` 稳定、改完标 done，细则 `references/format.md`） |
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

- **v0.50.0**（2026-11-14）：**计划模式补上三阶段：需求对齐 → 成文（`R-65` / [提案 0061](docs/changes/0061-plan-mode-phases.md)）**——用户点出「计划模式只有姿态没有流程」：需求对齐顺序随会话漂移，影响面常到实施才暴露。
  ①规模判定：UI 变化 / 新路由或 schema / 删改 ≥ 2 个模块 → 全流程；否则「一句话方案 + 直接写提案」，并写一句为什么算小改。
  ②阶段 2（产物**直接写进提案 `draft`**）：2.1 方案（≥ 2 路线 + 推荐，等用户选路）→ 2.2 前端（调 `project-ui` 画 / 改页面，用户在画布写旁注）→ 2.3 后端（函数 / 路由 / 数据形状 + 路线）→ 2.4 影响面（受影响 / 冗余 + 处置：删除 / 保留标注 / 迁移，绑定执行者与时机）。每个小阶段「产物已落盘 + 用户明确确认」才前进。
  ③阶段 3 成文：按项目自带 `docs/changes/template.md` 定稿；技能只给「每节必须回答什么 / 可留空规则 / 扩展位写法 / 无模板兜底骨架」，不再造第三份模板（INV-1 / R-K）。
  ④落地：主文件 126 → **100 行**（`P2` 的历史例外收回），细则拆进 `references/alignment.md` 与 `references/change-brief.md`，由插件直发、按需加载。
  ⑤host 探针新增断言（主文件 ≤ 100 行 / 指路两个 references / 文件随包分发）；无运行代码改动，**实机需重启该 profile 的 GUI**（新会话才读到新版技能）。

- **v0.49.0**（2026-11-14）：**技能改由插件直接发放（`R-64` / [提案 0060](docs/changes/0060-skills-via-provider.md)）**——技能还要继续改，复制进项目的副本却永不更新（零覆盖 + 冲突逐项授权），存量项目一直停在旧版本。
  ①机制：新增 `src/host/kernel/skills-provider.js`，在 `apply()` 里 `ctx.inject(['skills'])` 注册 provider；`list({cwd})` 从 cwd 向上找 `vibe-studio.json`，按 manifest 的模板映射 `catalog.json` 决定发放哪些技能，正文由 `get()` 每次重读；`resourceBase` 指向插件包内技能目录（`references/` 与 `scripts/` 照旧可用）。
  ②优先级：候选 rank 150，低于宿主文件系统 provider 的 project-agents 根（200）——项目里残留的旧副本不会把旧内容顶回来；`invalidate()` 由 `node:fs.watch` 去抖触发，改技能文本不必重启。
  ③落盘：`dsh-plugin` 模板的 `template.json` 增加 `skills.mode = "provider"`，计划只写 manifest 声明、不再写 `.agents/skills/` 副本；Obsidian 模板仍是「真实目录 + `.dsh/skills` 链接」（`mode` 默认 `copy`）。
  ④读面：`skillsState` 增量 `mode` / `leftovers`——provider 模式下 `installed` = 会被发放的技能，项目里的旧副本只作「不会再更新、可删除」提示。
  ⑤退役：本仓 `.agents/skills/` 删除，`check-docs` 的「技能副本逐字节一致」闸门一并下线；技能唯一的家是 `src/assets/skills/`。
  ⑥零新依赖（frontmatter 自解析）；缺 `skills` 服务 / 资产缺失 / 解析失败只 warn 不抛（INV-3）；host 探针新增「技能直发」一节（cwd 门控 / rank / 正文重读 / 缺服务降级）。**实机需重启该 profile 的 GUI**。

- **v0.48.0**（2026-11-14）：**画布的瞬时提示改成浮层 toast（`R-63` / [提案 0059](docs/changes/0059-canvas-toast.md)）**——用户实机反馈：提示一出现，预览 / 球 / 抽屉 / 按钮全都往下跳，「操作的时候各个按钮位置一直在变化」。
  ①根因：`.vibe-ui-canvas` 是列向 flex，瞬时消息横幅（`.vibe-ui-banners`）与「有未保存的标注」行都是**流内元素**，增删一次就改一次 stage 高度；v0.47.0 起竖状还按整页缩，高度一变缩放比也变。
  ②做法：瞬时消息改成画布内**浮层 toast**（`.vibe-ui-toast-layer` 绝对定位、不占流、默认点穿，只有 ✕ 接收点击；挂在预览舱里、顶部居中——不盖顶栏按钮也不撑高；成功 4s / 失败 8s 后 1s 淡出，`message.seq` 变一次就重挂计时器）；视觉对齐宿主自己的 toast（`--dsw-alias-toast-*` 令牌），**不引第三方 / 不 import 宿主组件包**。
  ③「未保存」不再占一行：改挂「保存」按钮（`data-vibe-ui-dirty` + 黄点 + `title`），写提示词时布局零位移。
  ④待应用版本 / 差异 / 旁注错误 / 页面结构问题 / 悬空 / 页面问题这批**状态类**横幅仍是流内横幅（需要一直可读、带操作按钮）。
  ⑤host 零改动、无新源文件、无新依赖；探针新增 §27.14（浮层结构 / 计时与重启 / 未保存黄点 / 样式同源）。**实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.47.0**（2026-11-14）：**画布摆放跟随页面自身比例（`R-62` / [提案 0058](docs/changes/0058-canvas-adaptive-layout.md)）**——v0.46.0 的浮窗只是把窗口放大，「上预览 + 下两列」对竖状页面依旧只露出一角，改为按页面自身比例自动选摆放。
  ①判据：把页面按 1280px 宽渲染，量**正文内容固有外框**（body 子元素外框 ∪ + body padding）→ 比例 = 高/宽；`比例 ≥ 1.25 且固有宽 ≤ 720` 判为**竖状**，否则横状。
  ②竖状 + 右栏内宽 ≥ 660 → **A 态**：预览占左、按固有宽整页缩进；右侧列常驻「元素树 / 标注 / 组件库（压一行 chip）/ 选中元素卡」，不分段、不用点标签切。
  ③竖状 + 右栏窄（< 660）→ **B 态**：整栏只放预览（一屏看全、无纵向滚动），元素树 / 标注 / 组件收成右下三个悬浮球（标注球带条数角标），点球或点页面元素从底部拉起抽屉（高 66%、上限 560，把手 + ✕ + Esc 收起；点空白不弹）。
  ④横状 → **C 态**：与 v0.46.0 完全一致；预览档位控件（自适应 / 1280 / 1440 / 整页）**只在横状出现**。
  ⑤**去掉** v0.46.0 的「浮窗 / 回右栏」按钮（连同座位里 `sidebarRight.float/dock` 的接线）；宿主自己的「把 tab 拖出右栏变浮窗」不受影响。
  ⑥实现：用隐藏的测量用 iframe（1280 宽）量固有尺寸；判据是纯函数 `uiAspectOf` / `uiCanvasLayoutOf`，摆放靠根节点 `data-vibe-ui-layout` 属性 + CSS，**同一份 DOM 三种摆放**；host 零改动、无新源文件、无新依赖；保存语义不变（仍只写 `.annotations.json`，`.html` 永不写）。
  **实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.46.0**（2026-11-14）：**画布预览的整页缩放 + 一键浮窗（`R-61` / [提案 0057](docs/changes/0057-canvas-full-preview.md)）**——用户「感觉不是很顺手，想直接看到完整的渲染态」。
  ①比例：预览按「自适应 / 1280 / 1440」档位宽度布局 iframe（页面因此走桌面断点），用 `transform: scale()` 等比缩进预览舱；
  缩放比例为 1 时不加 transform（文字不发虚）。②整页：量 `contentDocument` 的整页高度，把整页缩进预览框（不滚动，一眼看全）。
  ③浮窗：顶栏「浮窗」调宿主 `sidebarRight.float(tabId, rect≈84% 视口)`、「回右栏」调 `dock(paneId)`；宿主没这两个方法就不画按钮。
  数据面零改动（缩放 / 浮窗都不写文件）；换算逻辑是纯函数 `uiPreviewLayoutOf`，探针直测。**实机需重启该 profile 的 GUI**。

- **v0.45.1**（2026-11-13）：**修右栏 UI/UX 画布的预览不撑满（用户实机反馈「中间一段空白」）**。
  两处 client 侧根因：①`view/ui-canvas.js` 同一文件里留了**两份** `UiCanvas*`（旧三栏版 + 新画布版），classic script 同作用域后一份静默覆盖前一份，跑起来的是旧版；
  ②旧版用 `vibe-ui-stage-panes` / `vibe-ui-stage-side` 两个样式表没有的类名，且预览舱不是 flex 容器 → iframe 退回 300×150，预览舱剩一大片空白。
  修法：合成一份 DOM（预览舱 + 分段 / `pane[tree|annotations|palette]` / 选中卡），宽窄两态只由容器查询改 grid 区摆放；预览舱 / 预览框改 flex、iframe 用 cross-axis stretch 撑满。
  闸门补两类断言（原 `node --check` 与探针都看不见）：`build-client.mjs` **顶层声明判重**、client 探针 §27.11 **布局自洽 + 视图类名必须有样式规则**。
  host / 数据面 / 座位注册零改动；**实机需重启该 profile 的 GUI**。

- **v0.45.0**（2026-11-13）：**UI/UX 搬进宿主右栏 tab：与会话同屏的伴随画布（`R-60` / [提案 0056](docs/changes/0056-rightbar-ui-canvas.md)）**——第三对左栏座位退役，host 零改动。
  ①座位：两阶段注册（`sidebarRightTabs.register({ id: dsh-vibe-studio-ui, kind: vibe-ui, keepMounted })` + `sidebar.right.pane.tab` 以类型 id 为 key 的 body），会话头部动作条加一键入口；缺 `sidebarRight` / `sidebarRightTabs` / `sessions` 任一服务就整套不注册（不半注册、不抛）。
  ②绑定：项目默认跟随当前会话 `cwd`（会话没有 cwd → 空态；目录未纳管 → 另一种空态），顶栏可手选被纳管项目；每个项目记住上次打开的页面。
  ③布局：容器查询按**画布自身宽度**切换——`< 560px` 单列（预览 → 分段「元素 / 标注 / 组件」→ 选中元素卡），`>= 560px` 上预览通栏 + 下两列（左元素树｜右选中元素卡 + 分段内容）；**不看 `fullscreen`**（宿主那个标志只看视口 <768）。
  ④数据面零改动：仍是三条 host 路由 + `ui-html/v1` / 旁注 + 两个 baseDigest；保存只写 `.annotations.json`（D46 不变）；client 能力描述符随之退场（不再占页面 / 座位）。
  ⑤装配面变了：**需要用户重启该 profile 的 GUI**（client 产物变化）。

- **v0.44.0**（2026-11-13）：**界面示意图反转：HTML 真源 + 元素树标注（`R-59` / [提案 0055](docs/changes/0055-html-ui-canvas.md)）**——`sketches` 能力数据形态整体替换，旧 `ui-sketch/v3` JSON 不读不删。
  ①真源 = `.vibe-studio/sketch/<kebab>.html`（`ui-html/v1`：单文件 / 内联样式 / `data-vs-id` / 不执行脚本）；插件只读，用只读 iframe（`sandbox="allow-same-origin"` + 最严 CSP）直出真实渲染并解析 DOM 元素树。
  ②写面收窄：用户点保存只写 `<kebab>.annotations.json`（`ui-html-annotations/v1`：提示词 / 占位 / 状态），两个 baseDigest 挡页面与旁注并发修改；页面 HTML 永不写。
  ③面板：清单 ↔ 单页三栏（元素树 / iframe / 检查器 + 8 个占位模板），「检查更新」给行级差异、悬空标注显式提示；旧画布 / 契约 / 投影 / 历史 / 差异模块整体退役。
  ④内容资产：`project-sketch` → `project-ui`（讲 ui-html/v1 与旁注协作）；host / client 探针按新数据面重写。
  ⑤装配面与运行逻辑都变了：**需要用户重启该 profile 的 GUI**。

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

  ①`dsh-plugin/AGENTS.md.tpl` 重写：删掉 `openspec/specs/`；目录表补 `vibe-studio.json`（项目锚点，删了会掉出插件管理）、
  `.agents/skills/`（技能落点）、`.vibe-studio/`（技能维护的数据）；硬纪律补「文档与代码同变更」「先提案后改码」「不自行 kill / 重启 DSH」，验收写清 `pnpm check` 的实际覆盖（默认只查入口）。
  ②`dsh-plugin/README.md` 结构列表同步补三项；Obsidian 模板统一技能口径为「真实目录 + `.dsh/skills` 相对链接」：
  改 `README.md` §技能、`docs/architecture.md`、`scripts/link-skills.mjs` / `scripts/check.mjs` 的提示、`_gitignore` 注释，退役 `plugin-scaffold` 与软链接叙事。
  ③仓库文档退役 openspec 表述（`AGENTS.md` / `docs/structure.md` / `docs/roadmap.md` 非目标 / `docs/product-vision.md` / README 未落地清单）。
  ④闸门：host 探针加 2 条内容断言（**157 → 159**），锁住「AGENTS 不出现 openspec，且写明锚点 / 技能落点 / 数据目录」与「Obsidian 模板无 `--copy-skills` / 软链接安装 / plugin-scaffold 残留」；client 探针 221 不变。
  ⑤模板变化只对**新建**项目生效，已建项目需在纳管子页显式覆盖；**实机无需重启**（模板按请求实时读取，刷新页面即可）。


---

📚 更早的版本（v0.41.0 及以前）见 [`docs/changelog.md`](./docs/changelog.md)。
