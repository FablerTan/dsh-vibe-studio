# dsh-vibe-studio

DSH 的 **vibe coding 工作台**插件（自制，独立 git 仓；host + client 双半身）：在 GUI 里
**看见、创建、纳管** DSH 插件与 Obsidian 插件项目，把「新项目落地」从命令行搬进图形界面。
**项目初始化是它落地的第一个能力**，后续辅助能力在同一工作台里扩展。

> **当前版本 v0.64.1**（**派单 / 交接建的会话进项目目录分组**：建会话时按项目目录加入宿主 Workspace，左栏不再落「未分组」· 版本历史见下）：
> v0.60.0 起 UI/UX tab 的落点是**项目主页**——顶栏的项目 / 页面两个下拉退役，项目只由当前会话的工作目录决定，
> 打开 tab 就是「项目名 + 页面 / 待处理计数 + 全部前端设计页面卡片」，点卡片进页态、页态「← 主页」回来；
> 主页卡片可**删除**页面（`<id>.html` + 同名旁注，`htmlDigest` 乐观并发校验 + 就地二次确认，INV-5 第二个收窄例外）。
> v0.61.0 只动样式：每个模块一块「卡面底 + 外框 + 圆角」，块间 8px 缝露出宿主底色，「界面分了几块」一眼可见；
> 宽栏内容格保底 72px、窄栏单列保底 96px，下面板超一屏时自己滚（不再把某块挤成空框 / 裁掉选中卡底部）。
> v0.61.1 只改「发送给会话」的提示词文本：默认落点仍是这一页的 HTML，但标注写着「实现到正式代码」时去改正式代码。
> v0.61.2 补一处：已完成（`done`）的标注不再算悬空——用户标完成后删掉那个元素是常规操作，不该再让 AI「先问用户」。
> v0.62.0 创建待办改走弹层（画布标注 `a-6`）；v0.62.1 待办行回到一行，面板窄于 900px 自动上下堆叠（按页面自身宽度，不按窗口）。
> v0.63.0 任务派单可开「工作树模式」：每个任务独立分支 / 目录，任务详情手动合并、冲突停待复核；合并成功后可回收工作树 / 分支。
> v0.64.0 标注输入里打 `/` 弹本项目技能、打 `@` 弹同级其他页面（`↑↓` 选、`Enter` 插入、`Esc` 关），插入的是纯文本
> `/技能id` / `@页面id`；技能清单随 `GET /sketches/item` 增量返回（`skills` / `skillsError`，不新增路由）。
> v0.64.1 修派单会话归属：建会话时按项目目录加入宿主 Workspace，派单 / 复核 / 交接出来的会话直接进左栏对应项目目录，不再落「未分组」。
> **需要重启该 profile 的 GUI**（client 与产物变了）。

## 这个插件要做什么（规划）

**定位：项目管理 + 初始化工作台。** 左栏唯一的「工作台」入口打开**跨项目单页**（v0.54.0 / `R-70`）：
右栏是**待办**（任务库跨项目投影，按 待办 / 待复核 / 就绪 分组，进行中 / 已完成折叠成一行），
左栏是**正在运行的会话**（cwd 属于被管理项目的 running 会话，点行直接跳会话）与**全部项目**；
待办块头的**任务管理**打开完整看板弹层（v0.55.0 / `R-71`）。
页头一个主操作——**新建项目**：弹层里创建新项目或纳管已有目录（默认零覆盖补齐；同名不同内容在预览里标成冲突，
逐项勾选后才覆盖）。项目详情弹层动作区另有**设置**入口（项目级插件事实 / 补齐差异 / MCP）。

> **v0.54.0 起**「任务」不再是独立的左栏入口：任务看板并入工作台主页的待办块（分组列表 + 行内动作 + 任务弹层）；
> **v0.55.0 起**完整看板（五列 / 拖拽 / 筛选 / 详情抽屉 / 派单条）以「任务管理」弹层回归，主页待办块仍是摘要。
> 任务数据面不变（仍落本机 `tasks.v1.json`）。**创建 / 纳管 / 项目详情 / 功能图 / 设置** 也从「子页」改成叠在主页上的**弹层**，
> 左栏与页内都不再有页面切换。
> **v0.45.0 起**另有「**UI/UX**」画布，但它**不在左栏**：界面页面（AI 写的单文件 HTML）在宿主**右栏 tab** 里
> 打开，与当前会话同屏——项目默认跟随会话工作目录，摆放按页面自身比例自动选（竖状预览优先，横状才用「上预览 + 下两列」）
> （D47 座位口径，[提案 0056](docs/changes/0056-rightbar-ui-canvas.md)；v0.37.0 ~ v0.44.0 曾占左栏第三对座位，v0.45.0 退役）。

- **新建 / 纳管弹层**：填基础信息（项目名 / 显示名 / 目标位置）→ 选模板与 skills → 是否启用 git（默认是）
  → **计划预览** → 执行并逐行看日志；弹层里一键切到「纳管已有」（扫描既有项目 → 差异预览 → 非破坏补齐）。
- **项目详情弹层**（v0.54.0 起由「项目工作台子页」改成弹层，点「全部项目」的一行打开）：
  左「项目状态（AI 维护的状态库）」+ 右「此项目待办（任务投影）」；**插件事实（manifest）与补齐差异**
  在「设置」弹层里（事实在上、只读差异在下）。状态库是项目内 `.vibe-studio/status.json`，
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
  用户选中元素写提示词（v0.64.0 起输入 `/` 检索本项目技能、`@` 检索同级其他页面，选中插入纯文本记号 / `R-77`）、
  从 8 个占位模板拖入「这里要加什么」，插件只写同名 `<kebab>.annotations.json`
  （`ui-html-annotations/v1`；INV-5 收窄例外，两个 `baseDigest` 挡页面 / 旁注并发修改，409 `SKETCH_STALE` /
  `SKETCH_ANNOTATIONS_STALE` 不自动覆盖）。「检查更新」给 HTML 行级差异；悬空标注保留原提示词并显式标出。
  顶栏**发送给会话**（v0.56.0 / `R-72`）把页面绝对位置 + 待处理标注发到中栏会话，AI 据此改页面；
  有未保存草稿时先保存再发（按钮变「保存并发送」，页面 HTML 永不写）。
  **聚焦**（v0.57.0 / `R-73` / [提案 0069](docs/changes/0069-canvas-focus-mode.md)）：选中一块后只渲染它并按元素外框缩放
  （「铺满」上限 2× / 「1:1」），聚焦条常驻预览舱顶部；双击元素树行 = 选中 + 聚焦；选中范围外的元素 / 切页 /
  重新载入会自动退出。页面 HTML、旁注、保存与发送请求体都不变。
  旧 `ui-sketch/v3` 的两份演示 JSON 留在项目里，**不读不删**。
- **任务库**（v0.16.0 起是独立看板；v0.54.0 / `R-70` 起并入工作台主页；v0.55.0 / `R-71` 起看板以弹层回归）：数据面不变
  （`tasks.v1.json`，不写项目 manifest；状态组 / `revision` 乐观并发 / 自动派单与复核回流都在 host），
  呈现分两层：主页右栏的分组清单 + 行内动作（转就绪 / 派单）是**摘要**——v0.58.0 / `R-74` 起**点行标题区**
  直接打开**单条详情弹层**（`--detail` 尺寸档，复用看板那份 `TaskDetail`：优先级 / 标签 / 项目 / 保存 / 删除恢复 /
  交给 DSH / 会话 / 活动时间线），主页不再自带第二份编辑器；块头「任务管理」打开**完整看板弹层**
  （五列 · 拖拽换列 · 筛选 · 详情抽屉 · 派单条），不占左栏座位。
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

**「设置」入口在项目详情动作区**（v0.59.0 / `R-75` / [提案 0071](docs/changes/0071-settings-entry-into-project-detail.md)）：
与「功能图 · N」同排的齿轮按钮，点开就是设置弹层。原「工作台看板页内容区左下角『设置』」浮动按钮（v0.14.0 占位 →
v0.19.2 起真入口，v0.23.6 起只在看板页）**已退役**：外壳不再挂滚动层之外的按钮，入口跟着项目走。

**v0.18.0 起左栏多个入口**（v0.37.0 起三个）：**工作台**（项目相关：看板 / 创建 / 纳管 / 项目工作台 / 功能图）、**任务**（任务看板）与 **UI/UX**（界面示意图编辑器）。每个入口各自对应一个独立 `main` 面板；工作台面板内不出现「项目 / 任务 / 示意图」能力导航（单能力面板自动隐藏）。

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
- **插件事实与补齐差异都在「设置」弹层**（v0.24.1 起插件事实也从主页移入；v0.59.0 起入口在项目详情动作区）：
  点动作区「**设置**」——上方是**只读插件事实**（manifest 的 id / 显示名 / 模板 / 绝对路径 / 状态 / 创建时间 / 技能 / git 与 hook），
  中间是**本项目 MCP 分配**（R-34 / D39），下方是**只读补齐差异**（复用 `GET /projects/item` 的 adopt 计划：统计 / 文件树 /
  manifest 与 git 动作 / 计划摘要 / 警告）+ 「去纳管子页补齐」（只预填路径，真正补齐仍要先看预览再确认）；
  可「刷新」，✕ 与「返回项目详情」都回项目详情（不再是全局入口：没打开项目就没有这个弹层）。

工作台**不写盘**：「刷新」重新只读拉取；项目详情与设置弹层复用同一份数据，切页不重复请求。
读取失败给错误与「重试」；plan 不可用时设置弹层的差异区给 host 的 warning 与常见原因。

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

host 路由同样可直接调用（projects canonical 7 条 + 旧 alias 4 条；tasks canonical 14 条）：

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
│   │       ├── tasks/    # 任务能力（v0.16.0；v0.17.0 起含派单）：index.js（14 条 canonical 路由）+ controller（handlers / operations / dispatcher / tracker / worktree）+ model（task / task-brief / task-store / activity）
│   │       └── sketches/ # 界面示意图能力（v0.29.0 / R-37）：index.js（4 条 canonical 路由）+ controller（handlers / operations；v0.64.0 起 item 增量带项目可引用技能）+ model（sketch：项目内 `.vibe-studio/sketch/**` 原子写 / digest / 上限 / 符号链接拒绝；host 只存不解释文档语义）
│   ├── client/           # client 半身（v0.15.0 起按能力纵切；v0.16.0 起 kernel 含共享层；v0.18.0 起工作台 / 任务双面板；v0.37.0 起加 UI/UX 第三面板）
│   │   ├── kernel/       # 身份常量 · 信封 / 请求 · 页面注册表 · 能力导航（capabilities）· 样式注入 / 基础块（theme）· 通用组件（ui）
│   │   ├── capabilities/
│   │   │   ├── projects/ # 项目能力：constants · model · viewmodel · view（含 v0.23.1 modules-panel 功能图、v0.26.0 mcp-section MCP 区块）· pages（注册：home / create / adopt / workspace / modules / settings）
│   │   │   ├── tasks/    # 任务能力（v0.16.0）：constants · model · viewmodel · view（看板 / 卡片 / 抽屉 / 筛选）· pages
│   │   │   └── sketches/ # 界面页面能力（v0.29.0 起；v0.44.0 起 HTML 真源；v0.45.0 起进宿主右栏 tab）：constants · model（ui-html 规范 / 旁注 / 元素树 / 行级差异 / HTTP / mention 输入检索）· viewmodel（use-ui-panel 页面会话 + use-ui-canvas 会话 cwd → 项目 + 上次页面）· view（ui-canvas · ui-preview · ui-tree · ui-inspector · ui-palette · theme）· seats（两阶段注册 tab 类型 + body + 会话头部入口）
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
| [`docs/worktree-parallel-editing.md`](./docs/worktree-parallel-editing.md) | **工作树并行编辑与合并调研（调研稿）**：多个会话能否同时编辑一个项目、工作树隔离与合并门的路径对比、必须改的约束与待决问题 |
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

- **v0.64.1**（2026-11-16）：**修派单 / 交接会话落「未分组」：建会话时按项目目录加入宿主 Workspace**——用户「当前由待办派发的会话不会显示在对应的项目目录里面，而是显示在未分组里面」。
  ①根因：宿主左栏分组只认 `workspace.sessionIds`，而 `sessionController.create({ cwd })` 只建会话、不入任何 Workspace；工作树只改运行时 cwd（`header.cwd` 不变），所以派单会话要等宿主重启按 header.cwd bootstrap 才归组。
  ②修法（`src/host/kernel/session.js` 单点）：建会话前按 `cwd` realpath 找同路径 Workspace，找到就 `create({ workspaceId })`（创建即入组）；没有记录时按同一目录 idempotent 建一个。`workspaceRegistry` 是可选服务，缺服务 / 任何一步失败退回 `create({ cwd })`，派单与交接不因归属失败（INV-3）；组合根新增 `workspaceRegistryOf` 注入 tasks / projects。
  ③探针：host 15 节断言「已有 Workspace 只带 workspaceId / 缺时按目录建记录 / 会话 cwd 仍是项目目录」与「缺注册表退回 cwd」降级用例。**host 改动，需要重载 / 重启该 profile 的 GUI**。
- **v0.64.0**（2026-11-15）：**标注输入里的 `/` 技能检索与 `@` 页面检索（`R-77` / [提案 0073](docs/changes/0073-annotation-mentions.md)，路径 A）**——用户「可以通过 / 触发 skills 检索，通过下拉菜单选取对应项目的 skills」「可以通过 @ 触发页面检索，检索同级的其他页面」。
  ①输入：选中元素卡的提示词与占位旁注的提示词都接同一套检索——`/` 或 `@` 左侧是**行首、空白或中文正文**时触发（`a/b`、`user@host`、`https://x` 这类路径 / 邮箱 / URL 不弹），打完空格即退出；下拉带 `↑↓` / `Enter`（或 `Tab`）/ `Esc`，鼠标点也行。
  ②写回：选中候选把「触发符 … 光标」替换成**纯文本** `/技能id` 或 `@页面id`（+ 一个空格），光标落在记号之后；旁注契约 `ui-html-annotations/v1` 不变，仍是普通文本（D62）。
  ③数据面（不新增路由，D16 / D20 / D30 口径）：projects 能力新增 `operations.projectSkills`（provider 模式 = 模板 + catalog 推导、copy 模式 = 项目落点副本；元数据优先取插件 catalog，只有项目里才有的 id 回落到落点 `SKILL.md`），组合根注入 sketches（与 `readTasks` 同口径），`GET /sketches/item` 增量返回 `skills` / `skillsError`（描述符 version 4）；页面清单直接用已发的 `GET /sketches` 的 `pages` 并排除当前页。
  ④界面：下拉画在输入框之后的**文档流**里（画布下半区是滚动容器，绝对定位会被裁边），限高 176px 自滚；样式走 `.vibe-ui-mention*` + `--dsw-*` 令牌与 fallback。
  ⑤降级：缺技能读面 / 读失败只让 `/` 为空并给 `skillsError`，页面照常可读；未纳管目录不猜模板 → 技能清单为空（INV-10 同口径）。
  ⑥探针 / 文档：host 新增「item 增量返回按模板过滤的技能 + 未纳管为空」；client 新增 27.18 节（触发判据 / 候选排序与排除当前页 / 写回光标 / 视图 listbox 与键盘 / VM 全链路）；提案 0073、决策 D62、roadmap R-77、`sketches.md`、功能台账同步，`project-ui` 技能补一句「记号的语义」。**需要重启该 profile 的 GUI**（client 与产物变了）。
- **v0.63.0**（2026-11-15）：**任务工作树并行编辑 + 手动合并（`R-32` / [提案 0032](docs/changes/0032-forge-integration.md)，路径 B 已批准）**——用户「合并到源检出当前分支」「回收按钮要」「现在的 UI 可以」。
  ①配置：`worktreeMode` 默认关；开启前必须检测到宿主 `ctx.worktrees` 与 `ctx.subprocess`，否则配置卡开关灰置、host 保存 / 派单拒绝；`maxRunningSessions` 默认 8，新增 `maxRunningPerProject` 默认 3。
  ②派单：建会话 → `resolveAgent` → `ctx.worktrees.create` → 投递简报；建树失败不投递、任务不变。任务记 `worktree` 与 `mergeStatus` / `mergeCommit` / `mergedAt` / `mergeConflictFiles` / `worktreeRemovedAt`，简报要求任务会话完成前自行提交。
  ③合并：只读预检（`git merge-tree`）+ 目标 SHA 复核 + 单项目锁；用户点击后 `git merge --no-ff` 到源检出当前分支，冲突 `--abort` 并停「待复核 / conflict」；复核会话只在用户点击后创建。合并成功后可点「回收工作树 / 分支」（`git worktree remove` + `git branch -d`，只处理本插件创建、已合并、干净、无运行会话的检出）。
  ④UI：任务详情工作树区（分支 / 路径 / 基线 / 冲突文件 / 合并状态 / 合并 / 预检 / 开复核 / 回收）；配置卡新增派单与工作树段。
  ⑤探针 / 文档：host 新增工作树派单、合并、冲突、建树失败、回收断言；client 新增工作树详情、预检 / 复核、配置卡四项写入断言；提案 0032 `approved`，决策 D61。**需要重启该 profile 的 GUI**（client 与产物变了）。
- **v0.62.1**（2026-11-15）：**工作台待办行回到一行：待办列 440 + 标题 / 项目名 / 按钮并排，窄面板按容器宽度堆叠**——用户「每一个待办都只显示一行，不要第二行……稍微加宽待办的模块长度……待办标题、项目名称、按钮三个模块显示在一行；如果标题内容太长了就只显示前段内容，后面用...表示」。
  ①根因（无头 Chromium 按真样式复现）：`.vibe-wb-row` 与 `.vibe-wb-row-main` 两层都是 `flex-wrap: wrap`，固定 400px 的待办列里按钮被挤到第二行、项目名也被挤到第二行——同一个列表里能同时看到两种折法（用户截图两种都在）。
  ②修法（`projects/view/theme.js`）：两层都 `flex-wrap: nowrap`；快动作按钮 `flex: 0 0 auto`（宽度不够让文字去省略）；项目名 `flex: 0 1 auto` + `min-width: 0` + 省略号；待办列 400 → 440。
  ③顺带修掉同面板的旧 bug：断点原来用 `@media`，量的是**窗口**而不是插件面板——面板被拖窄时窗口没变，两栏永远不堆叠，左栏被压到几十像素（截图里左栏被裁就是这个）。改成 `.vibe-page.vibe-wb { container-type: inline-size }` + `@container (max-width: 900px)`：面板 ≤900 时待办吃满一列、正在运行 / 全部项目排在下面。
  ④同源收尾：瞬时提示（`position: fixed`）挪到页容器外——尺寸容器带 `contain: layout`，会把 fixed 改成相对页卡定位（提示会落到底部而不是视口底部）。稿子 `vibe-studio-workbench.html` / `--todos.html` 同步单行与 440。
  ⑤探针：client 新增第 30 节（两层不折行 / 按钮不收缩 / 项目名省略 / 440 + `@container` 堆叠 / 提示条在容器外），对改前源码会红、改后绿。
  ⑥对照截图（headless Chromium + 真样式 + 同构 DOM）：[修前 596](docs/changes/mockups/shots/wb-todo-before-596.png) · [修后 596 堆叠](docs/changes/mockups/shots/wb-todo-after-596.png) · [修后 1000 两栏](docs/changes/mockups/shots/wb-todo-after-1000.png)。**需要重启该 profile 的 GUI**（client 与产物变了）。
- **v0.62.0**（2026-11-15）：**「＋ 新建任务」改成弹层创建：复用任务详情页的新建模式（画布标注 `a-6`）**——用户「修改创建待办的逻辑，点击直接弹出原本任务详情的页面，直接用弹层进行待办创建，而不是当前这样嵌入式的」。
  ①页面稿：`btn-new-task` 改成「打开任务详情弹层（新建模式）」（`data-vs-nav`），新增 `vibe-studio-workbench--task-create.html`（640 宽详情档：标题 / 正文 / 优先级 + 状态 / 标签 / 项目 + 创建任务 / 取消），待办模块示例页同一句提示。
  ②client：`TaskDetailPanel` 多一个 `mode: 'create'`（不读单条、草稿从 `emptyTaskDraft` 起步、空标题先拦），`TaskDetail` 多一个新建态（标题「新建任务」、状态改草稿、隐藏派单 / 会话 / 活动时间线、主按钮「创建任务」+「取消」）——字段与校验仍是同一份（INV-1），写请求仍是同一个 `useTasks().create`（幂等 token / 409 自动重拉不新开口径）。
  ③组合根：新增 `OVERLAY_TASK_CREATE = 'task-create'` 与 `openNewTask`（`OverlayDialog size: 'detail'`），建成功关弹层 + 重拉主页 + 「已加入待办：…」确认；主页 `WorkbenchComposer`（就地输入行）、它的草稿状态与 `.vibe-wb-composer*` 样式一并退役，主页不再持有任务草稿。
  ④探针：新增「11.7 主页「＋ 新建任务」= 弹层新建模式」（字段齐全 / 无派单会话活动 / 取消不写盘 / 空标题只提示 / 标题 + 优先级 + 标签 + 项目一次提交 / 关弹层 + 确认）。**需要重启该 profile 的 GUI**（client 与产物变了）。
- **v0.61.2**（2026-11-15）：**已完成（`done`）的标注不再算「悬空」**——用户「如果标注内容是已完成的状态，说明这个标注可能就是用户直接要求删除导致的悬空，所以要排除掉已完成的标注内容」。
  ①根因：悬空判定 `uiDanglingItems`（`sketches/model/ui-html.js`）对**所有**条目比对 `data-vs-id`，而「先标完成、再删元素」是常规动作——于是删完留下一条 `done` 的目标已消失，画布横幅与「发送给会话」都报「2 条标注的目标元素已不在页面里（a-4 / a-5）：先问用户，不要猜」，让 AI 去问一条早就做完的标注。
  ②修法：判定只对 `open` 条目生效（`done` 直接跳过），横幅 / 球上的警告态 / 检查器「悬空」徽标 / 消息里的悬空清单一起变干净；`session-message.js` 再把 `danglingIds` 与本次 `open` 条目求交集（防线二，防调用方传错），消息格式仍只有这一份实现。
  ③探针：client 27.4 加「done 目标消失不算悬空 / 同页 open 照判 done 跳过」两条；27.7 把一条 done 条目的 id 塞进 `danglingIds`，断言消息只报 open 的那条、不出现 done 的 id。**需要重启该 profile 的 GUI**（client 与产物变了）。
- **v0.61.1**（2026-11-15）：**「发送给会话」的提示词不再把「只改这一页的 HTML」写成硬边界**——用户「不要强调只修改 html，有时我会在元素上写『将这个内容实现到正式代码中』这类话」。
  ①消息（`sketches/model/session-message.js`）：开场由「按标注修改并优化这个页面」改成「……标注本身就是需求，按标注写的做」；要求 1 由「只改这一页的 HTML」改成「标注优先，默认落点是这一页的 HTML」，新增要求 2「某条标注若要求把这个内容实现到正式代码 / 真正接上功能，就按标注去改项目的正式代码，页面作为设计真源可同步更新——别把『只改页面』当成硬边界」，要求 3 改成「其余部分保持与页面现有结构与视觉一致」，收尾按「每条标注落在了哪里（页面 / 正式代码）」汇报；页面绝对位置、open 清单、悬空提示、不动旁注文件这四件事不变。
  ②技能同口径：`project-ui` 的 description 从「只做前端页面」改成「默认只做前端页面……标注明确要求实现到正式代码时按标注接」，§4 第 3 条加「标注优先」——否则会话里收到的技能说明会和这条消息互相打架。
  ③探针：client 27.7 增四条断言（消息不再出现「只改这一页的 HTML」/ 开场「标注本身就是需求」/ 要求里出现「实现到正式代码」/「别把『只改页面』当成硬边界」），对着改前文本会红、改后绿。**需要重启该 profile 的 GUI**（client 与产物变了）。
- **v0.61.0**（2026-11-15）：**画布分块：顶栏 / 预览 / 元素树 / 检查器各一块卡面（画布标注 `a-1`）**——用户「这个模块和其他模块的分界线不明显，在边缘加上外框线，使整体能一眼看出界面分了几块，其他几个统计的模块也是同理」。
  ①实现：设计稿 `rightbar-ui--wide.html` 那套卡面落进 `sketches/view/theme.js` 的样式块——三枚角色令牌 `--vibe-ui-card-bg`（`bg-layer-1`）/ `--vibe-ui-card-line`（`border-l3`）/ `--vibe-ui-card-radius`（`radius-md`），顶栏、预览舱、下方面板各块（元素树 / 分段内容 / 选中卡）各一条 0.5px 外框 + 圆角 + 卡面底；块间 8px 缝露出宿主底色。DOM / 数据面 / 路由零改动（同一份 DOM 三种摆放共用这套面）。
  ②顺带收口两个边界：宽栏右列内容格 `minmax(72px, 1fr)`、窄栏单列 pane 保底 96px，下面板 `overflow: hidden auto`——以前内容一多就把标注压成一条空框、或把选中卡底部裁掉（无头 Chromium 按真样式量过宽 / 窄 / side / focus 四种摆放）。
  ③探针：client 27.17 四条样式断言（令牌带 fallback / 三组外框规则 / 宽窄保底高度 / 下面板自滚），对着改前样式会红、改后绿（已实测）。**需要重启该 profile 的 GUI**（client 与产物变了）。
- **v0.60.1**（2026-11-15）：**修复主页列表「页面多起来后卡片被压扁、名称下半截被裁」**——用户「在页面数量超过12个的时候，主页列表的名称下半部分会被切掉一截」。
  ①根因（无头 Chromium 按真样式复现）：`.vibe-ui-card` 是 `.vibe-ui-home-list`（`flex` 列 + `overflow: hidden auto`）里的 flex 项，默认 `flex: 0 1 auto` 可收缩；卡片自身又有 `overflow: hidden`，flex 自动最小高度因此退化成 0 —— 内容一超一屏，浏览器**不滚列表**，改把每张卡等比压扁（20 张时 49.75px → 21.88px，标题高度 0、判为 clipped；8 张时 `scrollHeight == clientHeight`，列表压根不滚）。
  ②修法只有一行属性：`.vibe-ui-card` 加 `flex: 0 0 auto`，卡片钉住自然高度、溢出交给列表自己的 `overflow-y: auto` 滚动；DOM 结构 / 数据面 / 路由零改动。
  ③探针：client 27.9 加三条样式表断言（主页列表是 flex 列容器 / 列表自己滚动 / `.vibe-ui-card` 不收缩），对修前样式会红、修后绿（已实测）。**需要重启该 profile 的 GUI**（client 与产物变了）。
- **v0.60.0**（2026-11-15）：**UI/UX 项目主页：项目只跟会话 cwd、全部页面升为落点、主页删除页面（`R-76` / [提案 0072](docs/changes/0072-ui-ux-project-home.md)，路径 A）**——用户「仓库选择取消，直接根据当前会话的地址显示对应的项目仓库的内容……把全部页面改造成 UI/UX 页面的主页面……在主页面添加删除功能」。
  ①落点：右栏 tab 打开即**项目主页**（新增 `sketches/view/ui-home.js`：项目名 + `N 个页面 · M 条待处理` + 刷新 / 新建页面 + 全部页面卡片）；点卡片进页态，页态顶栏改 `UiPageHead`（`← 主页` + 页面标题 + 刷新 / 检查更新 / 重新载入 / 发送 / 保存）——**项目 / 页面两个下拉退役**。
  ②项目解析收窄：`useUiCanvasProject` → `useUiCanvasCwd`（只读会话 `cwd`），`GET /projects` 读面、`managed` 未纳管拦截、`manualProject` 手选、`useUiCanvasPageMemory` 上次页记忆、座位上的 `fetchProjects` 注入一起退役（与 projects 能力彻底解耦）。
  ③删除（INV-5 第二个收窄例外，D58）：host 新增 `POST /sketches/operations/pages/delete`（`descriptor.version` 2→3），`model.deletePage` 只删 `.vibe-studio/sketch/<id>.html` + 同名旁注，带清单里的 `htmlDigest`（磁盘变了 409 `SKETCH_STALE`），不递归、不跟随符号链接；client 是**两步**——第一次点「删除」把卡片就地展开成确认条（`askDelete` / `confirmingId`，不发请求），第二次才 `deletePage`，成功后重读清单。确认态住在 ViewModel，主页 View 零 hooks。
  ④探针：client 27.9 重写为主页（项目头 / 卡片进页 / 两步删除 / 空态加载错误态 / 无下拉 / 无保存按钮），27.10 加「← 主页返回 + 删除走 POST 并刷新清单」，并断言不再读 `/projects`、未纳管不再拦截；host 第 1 / 19 节路由数 24→25、新增删除用例（409 / 400 / 404 / 旁注一并删 / 不动同目录其它文件 / 符号链接拒绝）。`lib/client.js` 重新拼装，台账与结构文档同步。**需要重启该 profile 的 GUI**。
