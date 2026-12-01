# dsh-vibe-studio

DSH 的 **vibe coding 工作台**插件（自制，独立 git 仓；host + client 双半身）：在 GUI 里
**看见、创建、纳管** DSH 插件、Obsidian 插件与 Xcode App 项目，把「新项目落地」从命令行搬进图形界面。
**项目初始化是它落地的第一个能力**，后续辅助能力在同一工作台里扩展。

> **当前版本 v0.107.2**（修「推送卡住、一直显示（还没有执行日志）」——集合根没人建导致逐项 409，同时客户端把 {n,text} 日志行全丢、轮询首轮空日志后停摆；现在先建集合根 / 建不了就一次说清，日志与失败原因都看得见）
> 版本历史见下（README 只留最近十条）；以下是仍然生效的近期改动：
> v0.77.0 给 `xcode-app` 补 `docs/README.md` / `docs/roadmap.md` / `docs/changes/template.md`；`vibe-studio-plan` / `ship` / `docs` 挂 `xcode-app`；
> 新增 `xcode-dev-loop`（scheme 发现 / build / test + xcresult 摘要 / simctl 截图 / XCUITest AX → 透明热点 HTML）；`vibe-studio-modules` 仍只挂 dsh。
> v0.76.0 新增 `xcode-app` 模板与 `project-status` / `project-modules` / `project-ui` / `hci-design` 的模板映射；
> Xcode 根目录先用 kebab-case（如 `my-app`），纳管时选「Xcode App」；`.vibe-studio/` 由技能 / 画布首次写入时创建。
> v0.60.0 起 UI/UX tab 的落点是**项目主页**——顶栏的项目 / 页面两个下拉退役，项目只由当前会话的工作目录决定，
> 打开 tab 就是「项目名 + 页面 / 待处理计数 + 全部前端设计页面卡片」，点卡片进页态、页态「← 主页」回来；
> 主页卡片可**删除**页面（`<id>.html` + 同名旁注，`htmlDigest` 乐观并发校验 + 就地二次确认，INV-5 第二个收窄例外）。
> v0.62.0 创建待办改走弹层（画布标注 `a-6`）；v0.62.1 待办行回到一行，面板窄于 900px 自动上下堆叠（按页面自身宽度，不按窗口）。
> v0.63.0 任务派单可开「工作树模式」：每个任务独立分支 / 目录，任务详情手动合并、冲突停待复核；合并成功后可回收工作树 / 分支。
> v0.64.0 标注输入里打 `/` 弹本项目技能、打 `@` 弹同级其他页面（`↑↓` 选、`Enter` 插入、`Esc` 关），插入的是纯文本
> `/技能id` / `@页面id`；技能清单随 `GET /sketches/item` 增量返回（`skills` / `skillsError`，不新增路由）。
> v0.64.1 修派单会话归属：建会话时按项目目录加入宿主 Workspace，派单 / 复核 / 交接出来的会话直接进左栏对应项目目录，不再落「未分组」。
> v0.70.0 工作树任务带分支纪律（编号由脚本分配、只写自己的分片），合并成功后插件在源检出自动跑 `integrate`；
> v0.71.0 再补一步：集成通过闸门后**自动提交**这条集成提交（插件页「变更请求与工作树」有开关），源检出保持干净、能连着合并下一个任务。
> v0.72.0 任务详情的「合并」改成两段式：第一次点只合并，成功后同一位置的按钮变**「跳转会话」**，第二次点才打开这条任务的会话（合并那一下不再自动跳走）。
> v0.73.0 项目详情弹层去掉待办栏（用户「暂时不需要」），状态块单列占满；宿主读面仍返回 `todos`。
> **v0.71.0 / v0.72.0 / v0.78.0 / v0.79.0 / v0.79.1 / v0.94.0 / v0.104.1 / v0.104.2 改了 host 或 client，需要重启该 profile 的 GUI**；**v0.68.0 只动仓库工具链与文档、v0.96.0 只动模板内容资产，不需要重启**。

## 这个插件要做什么（规划）

**定位：项目管理 + 初始化工作台。** 左栏唯一的「工作台」入口打开**跨项目单页**（v0.54.0 / `R-70`）：
右栏是**待办**（任务库跨项目投影，按 待办 / 待复核 / 就绪 分组，进行中 / 已完成折叠成一行），
左栏是**正在运行的会话**（cwd 属于被管理项目的 running 会话，显示会话名 + 官方状态点 + 时间线进度条，点行直接跳会话）与**全部项目**；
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
- **配置会话**（v0.98.0 / `R-106` / [提案 0104](docs/changes/0104-config-sessions.md)）：动作区一个「配置会话」按钮——
  读本插件**配置目录**里的 `session.json`，在该目录开一条 DSH 会话并投递提示词（目录与提示词都是资源层内容，
  插件代码里不出现具体资源名）。专属技能就放在该目录 `.agents/skills/`，宿主自动发给会话；没配置时按钮不出现。
  这就是「资源层（模板 / 技能 / 提示词）与实现层（`src/`）分离」的入口，详见 [`docs/config-sessions.md`](./docs/config-sessions.md)。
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
  主页按 `.vibe-studio/sketch/index.json`（`ui-html-index/v1`）的 `parents` 分级（v0.83.0 / `R-92` / [提案 0091](docs/changes/0091-ui-page-hierarchy.md)）：
  入口页下挂子页 / 状态页，子页缩进 + 可折叠，页态显示父级面包屑；未登记 / 坏目录退回平铺。
  **页面状态**（v0.84.0 / `R-93` / [提案 0092](docs/changes/0092-ui-page-status.md)）：同一份 `index.json` 可声明
  `statuses`（已对齐 / 待实现 / 待新增 / 草稿 / 已失效）；主页卡片标题旁显示徽标，点状态 chip 切平铺视图，
  已失效默认不进主树。状态只描述单页，插件只读，不碰页面 HTML / 旁注 / 两个 digest。
  **画布内跨页跳转**（v0.86.0 / `R-94` / [提案 0093](docs/changes/0093-ui-canvas-nav-preview.md) / D82）：页态头「▶ 交互」进入交互预览——
  预览铺满，只剩交互条（返回上一页 / 面包屑 / 宽度档 1280 · 1440 + 缩放读数 / 退出）；点页面里写了 `data-vs-nav` 的元素
  就打开目标页，目标不在清单里标红不跳。访问栈只在内存、不记忆；有未保存旁注时先提示保存（不自动写盘）。
  标注模式的点击语义不变，只多树行 `↗ 目标标题` 与选中卡「跳转目标 · 打开该页」。
  用户选中元素写提示词（v0.64.0 起输入 `/` 检索本项目技能、`@` 检索同级其他页面，选中插入纯文本记号 / `R-77`；v0.65.0 起菜单是贴符号的悬浮层，v0.65.2 起默认朝上弹；v0.66.0 起任务详情正文也能用同一份 `/` 技能检索）、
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
- **AI 发布待办（v0.78.0 / `R-88` / [提案 0086](docs/changes/0086-agent-todo-tools.md)）**：在本项目会话里，AI 可用
  `vibe_todo_publish` 把子任务发布到**已声明的关联项目**（`vibe-studio.json` 的 `related`），任务落目标项目「就绪」列，
  由现有自动派单开目标项目会话并投递带「来源」段的简报；`vibe_todo_list` 按来源项目回查发布过的待办与 `sessionId`。
  目标必须已被插件管理；工具只写本机任务库（`origin` 记录来源 / `source=agent` / `dedupeKey` 幂等），**不写项目目录**；
  工具只在被管理项目会话里可见。关联声明是路由事实，不是安全边界。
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
| GET | `/dsh-vibe-studio/sketches?projectPath=` | 页面清单（只读；id / title / updatedAt / htmlDigest / 旁注计数 + 目录 `parents` / `indexError`，不返回 HTML 全文） |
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
- **技能基础库** `skills` = `src/assets/skills/` 下的可复制技能（id / 名称 / 说明 / 版本 / 默认适用模板，v0.9.0 起）：
  名称 / 版本来自各 `SKILL.md` frontmatter，`catalog.json` 只声明清单与默认模板（D19 / D78）。
- **技能安装**：`plan` 把所选技能展开成文件计划（排除 `data/cache` / `node_modules`），三个模板统一复制进
  `.agents/skills/<id>/`（v0.82.0 起不再建 `.dsh/skills` 链接）；文件默认零覆盖（技能与模板文件同一套冲突判定）。
  创建后由项目详情「设置 → 技能」做安装 / 更新 / 重置 / 删除 / 标记定制。
- **纳管合并（B 加强版）**：目标已有 `vibe-studio.json` 时计划默认 `manifest: skip`；只有勾选
  「同时合并 manifest.skills」才标 `update` 并合并 skills（摘要覆盖）。
- `state` 的终态响应含 **`handover`**（v0.12.0 / R-11，增量字段）：`{ delivered, sessionId, target, outcome }`；
  未交接时是 `{ delivered:false, code, message }`（`SESSION_UNAVAILABLE` / `SESSION_CREATE_FAILED` /
  `SESSION_PROMPT_FAILED` / `SESSION_TIMEOUT`）。旧客户端忽略该字段即可。
- 主要错误码：`INVALID_INPUT`(400) · `JOB_BUSY`(409) · `TARGET_EXISTS`(409) ·
  `PLAN_STALE`(409) · `JOB_NOT_FOUND`(404) · `NOT_FOUND`(404) · `TEMPLATE_NOT_FOUND`(503) ·
  `INTERNAL`(500)；任务能力另有 `TASK_REVISION_CONFLICT`(409) · `STORE_STALE`(409) · `STORE_UNAVAILABLE`(503)。
- 缺 `subprocess` 服务时 git 步骤降级（任务仍 `done`，结果标 `degraded`），不影响文件落盘。

agent 工具（v0.78.0 / `R-88`，host 侧 `ctx.tools.register`，按会话 cwd 只对被管理项目可见）：

| 工具 | 作用 |
| --- | --- |
| `vibe_todo_publish` | 向关联项目发布待办：只写本机任务库，默认 `ready`；`dedupeKey` 幂等；目标必须来自 `related` |
| `vibe_todo_list` | 回查本项目通过工具发布过的待办（标题 / 状态 / 目标项目 / 会话 id），只读 |

`project_init`（R-13）仍是规划项，复用同一 operation 层。界面文案预留走 client locale
服务（`label` 用 thunk，切语言不用重注册）。

## 用法

装进 profile 并重启该 profile 的 GUI 后，点**左栏「工作台」入口**（`sidebar.panellist`，id `vibe-studio`）
进入主页看板（页标题「Vibe Studio」）：项目卡片列出显示名 / 模板与 id / 绝对路径 / 状态（就绪 · 需修复）；无项目时给
「没配扫描目录」或「还没有被管理的项目」两种引导；读取失败给错误说明与「重试」，不白屏。
主页右上角有**刷新 / 手机访问 / 新建项目**三个按钮（v0.14.0 起「纳管已有项目」并入新建项目入口，见下）。

**手机访问（`R-25` / v0.79.0 / [提案 0083](docs/changes/0083-remote-mobile-gateway.md)）**：点「手机访问」开弹层，
可开关一个**只读**局域网网关（默认端口 `47800`，不改 DSH 自己的 `127.0.0.1` 绑定）、看 App 里要填的地址
（`http://<局域网IP>:47800`）、生成 6 位一次性配对码（120 秒 / 最多 5 次）、查看并撤销已配对设备。
默认关闭；打开后局域网上的 `/remote/v1/*` 需要 Bearer 设备令牌（服务端只存 `sha256`），
只放行工作台 / 项目 / 任务 / 页面这几条读路由，写路由一律 404/403。网关从宿主
`ctx.webServer.getOrigin()` 取回环上游地址（v0.79.1 修：此前读不存在的 `.origin`，真机上读接口恒 502）。协议契约见
[`docs/remote-protocol.md`](docs/remote-protocol.md)；iOS 客户端在独立仓 `Xcode-Vibe-Studio`（走同一份协议）。

**「设置」入口在项目详情动作区**（v0.59.0 / `R-75` / [提案 0071](docs/changes/0071-settings-entry-into-project-detail.md)）：
与「功能图 · N」同排的齿轮按钮，点开就是设置弹层。原「工作台看板页内容区左下角『设置』」浮动按钮（v0.14.0 占位 →
v0.19.2 起真入口，v0.23.6 起只在看板页）**已退役**：外壳不再挂滚动层之外的按钮，入口跟着项目走。

**「技能」页**（v0.99.0 / `R-107` / [提案 0105](docs/changes/0105-skills-library.md)）：工作台壳内导航「项目 / 技能」切过去（不新增左栏座位）。
左侧是中央库 ∪ 种子的技能清单，右侧四页签——**文件**（整目录树 / 文本内联编辑 / 二进制上传下载 / 新建文件与目录 / 重命名文件 / **重命名技能** / 删除；`SKILL.md` 不可删除或改名）、
**项目**（这个技能在各项目里是 `linked` / `copy` / `missing` / `broken`，安装 / 移除 / 副本↔链接转换）、
**归属**（勾选适用模板，只写 `catalog.json`）、**版本**（每次写入的时间 / 操作者 / 原因 / 文件变化 / diff，可一键恢复；恢复本身也生成新版本）。
agent 在被管理项目会话里也可通过 `vibe_skill_write` 回写已链接技能（`reason` 必填 ≥ 8 字符），由「插件」页 `agentSkillWrite` 总开关控制（默认开）。
**v0.100.0 起存量副本可批量迁移**：设置页显示发放模式，点「批量转为链接」先出计划（含平台探测），有定制的副本要再确认一次且先备份。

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
  技能副本在 `.agents/skills/`（v0.82.0 起），缺 `project-status` 时给「去设置 → 技能安装」入口；旧 `.dsh/skills` 链接只提示清理。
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
- 项目只跟当前会话的实际工作目录，没有项目 / 页面下拉；重开 tab 回项目主页。主页按 `sketch/index.json` 的 `parents`
  渲染「入口 → 子页」树（v0.83.0 / `R-92` / [提案 0091](docs/changes/0091-ui-page-hierarchy.md)），按 `statuses` 显示
  状态徽标 / 筛选（v0.84.0 / `R-93` / [提案 0092](docs/changes/0092-ui-page-status.md)）；点元素即选中，写提示词或拖入占位。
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

**AI 发布待办（v0.78.0 / R-88）**：项目要在自己的 `vibe-studio.json` 里声明关联项目：

```json
"related": [{ "path": "../other-project", "id": "other-project", "label": "对方项目" }]
```

`path` 相对项目根或绝对；目标目录必须有合法的 `vibe-studio.json`（先在「纳管已有项目」里接进来），否则该条只显示为不可用。
声明后，在本项目会话里让 AI 发布待办即可：任务落目标项目「就绪」，自动派单开目标会话；用 `vibe_todo_list` 回查。
**工具不写项目目录**；关联声明是路由事实，不是权限边界。

**配置项目父目录**：左栏「插件」→ 打开 `dsh-vibe-studio` → 本 bundle 页面里的
**「项目父目录（config.projectParent）」**卡片填绝对路径 → **保存**（写回当前 profile 的
Cordis patch，volatile 就地生效，**不用重启 GUI**）；「清除配置」把该字段从 profile 配置里
`unset`。入口就是 DSH 的插件启用页（`plugins.bundle.config`，key = bundle 包名；
host 侧为 `Config` schema，见提案 0009 / D21）。

主页右上角**新建项目**进入创建子页（R-9 / R-4；页头提供「新建项目 / 纳管已有项目」模式切换，v0.14.0）：
**选模板**（默认 DSH 插件；可选 Obsidian 插件，生成其构建配置与 docs 骨架；**纳管 Xcode 工程**时选 Xcode App，根目录先用 kebab-case，生成 AGENTS / README / .gitignore / docs 骨架与项目锚点，不写 JS 插件骨架）→ **选技能**（可选；按模板过滤，勾选后复制进项目）→ 填项目名称 / 显示名称（配了 `config.projectParent` 时目标位置按「父目录 + 项目名称」预览，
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

## 技能（设计 / 计划模式 / 开发循环）

界面设计与评审用 [`hci-design`](./src/assets/skills/hci-design/SKILL.md)（`dsh-plugin` / `obsidian-plugin` / `xcode-app` 三个模板都挂）：把 Apple HIG
提炼成「五问定场景 → 八原则取舍 → 五条硬门槛 → 三步评审」，细节在 `references/`（原则 / 视觉 /
交互模式 / 组件 / 可及 / 视觉基线 / 坑库 / 评审）。它与 `project-ui` 分工：`hci-design` 管「为什么这样设计、
该用哪种模式、怎么评审」，`project-ui` **只**管 UI/UX 工具契约（`ui-html/v1` 格式、`data-vs-id`、旁注、画布问题码）。

开发循环四件套已通用化为内容资产（[`src/assets/skills/`](./src/assets/skills/catalog.json)）；`plan` / `ship` / `docs` 挂 `dsh-plugin` 与 `xcode-app`，`modules` 仅挂 `dsh-plugin`。
**v0.82.0 起技能复制进项目**（`.agents/skills/`，项目副本即发放事实，D78）；**v0.99.0 起加中央库**：
`<DSH_HOME>/vibe-studio/skills/<id>/` 是整目录正文（可编辑，种子在 `src/assets/skills/` 兜底），项目优先用**相对软链接**指向它，
改一次所有链接项目下一次会话生效；存量副本可在「技能」页逐个转换，或在项目「设置 → 技能」批量转（v0.100.0，先计划 + 先备份，D94）。机制见 [`docs/skills-library.md`](./docs/skills-library.md)。技能本身：

**「同步」页**（v0.107.0 / `R-115` / [提案 0114](docs/changes/0114-content-root-webdav-sync.md)）：壳内导航第三项。
页头「设置」里填 NAS 的 WebDAV 集合地址 + 应用密码（v0.107.1 起可改项都收进这个弹窗，页面只留一行状态事实）；
「重新读取差异」后按冲突 / 推送 / 拉取 / 删除分组；
勾选后点「推送 / 拉取」，冲突逐项选一侧，拉取前整树快照，`.history` 只增不删。机制见 [`docs/content-sync.md`](./docs/content-sync.md)。

- [`vibe-studio-plan`](./src/assets/skills/vibe-studio-plan/SKILL.md)：计划模式（v0.50.0 起含三阶段：需求对齐 → 成文），只讨论 / 调研 / 写文档，不写实现；
- [`vibe-studio-modules`](./src/assets/skills/vibe-studio-modules/SKILL.md)：复用 → 升级 → 新建 + 台账；
- [`vibe-studio-ship`](./src/assets/skills/vibe-studio-ship/SKILL.md)：断言 → 闸门 → 提交 → 交付；
- [`vibe-studio-docs`](./src/assets/skills/vibe-studio-docs/SKILL.md)：事实归属与退役。

进入计划模式后只做四件事：**讨论**（问题拆解、方案对比、非界面 ASCII 图）、**调研**（文档 → 源码只读）、
**写文档**（README / `docs/` / 提案 / roadmap 登记）、**画页面稿**（前端界面直落 `.vibe-studio/sketch/*.html`，
不再用 ASCII 线框）。**不写实现、不改 `src/` 与装配面**；
需要动代码时先落提案、等用户选路 approved。**加新工具 / 新能力**时按该技能 §7 的三问走：
独立工作流还是功能子页、开新 capability 还是升现有能力、契约先行 UI 后置（项目若有对应决策，按其口径）。
若当前 profile 启用了宿主级 `@deepseek-ai/dsh-plan-mode`，`/plan` 可叠加使用，二者不冲突。

## 结构

```
dsh-vibe-studio/
├── package.json          # name + main（src/）+ exports.client（lib/client.js）+ dsh.bundle.patch + dsh.client
├── cordis.patch.yml      # bundle patch：把插件行插入 profile roster
├── vibe-studio.json      # 项目锚点（v0.23.2 起）：本仓自己也被插件管理（演示项目，见 README「演示项目」）
├── .vibe-studio/         # 项目内数据（v0.23.0 起）：status.json（AI 判断，project-status）+ modules.json（功能台账，project-modules；本仓由 build-modules --emit-project 派生，插件只读）+ mcp.json（MCP 分配，v0.26.0；可写，D39）+ sketch/index.json（目录 + 页面状态清单，v0.84.0；AI 写、插件只读）+ sketch/<kebab>.html（页面真源，v0.44.0；只读）+ sketch/<kebab>.annotations.json（旁注，v0.44.0；可写，D46 / INV-5 例外）
├── src/                  # 全部手写源码（唯一源码位置）
│   ├── index.js          # host 组合根：export name + apply(ctx)，只做装配
│   ├── host/
│   │   ├── kernel/       # 跨能力契约：capability / operations 注册表 · routes（canonical + alias）· jobs · job-table · log-buffer · store · config · paths · skill-files（技能文本 / 摘要 / 遍历，v0.99.0）· http · errors · session（会话桥）
│   │   └── capabilities/
│   │       ├── projects/ # 项目能力：index.js（描述符）+ controller（handlers / operations / session-handover / agent-mcp（v0.26.0 会话级 MCP 收窄））+ model（manifest / discover / recent-store / template / template-variables / skills / handover / plan / apply / git / status（v0.19.0 状态库只读）/ todos（v0.27.0 任务投影；v0.28.0 条目带 revision）/ modules（v0.23.0 功能台账 + 只读覆盖率）/ mcp（v0.26.0 项目 MCP 分配：白名单 + 全局行脱敏 + 过滤计划））
│   │       ├── tasks/    # 任务能力（v0.16.0；v0.17.0 起含派单；v0.78.0 起含 AI 发布待办工具）：index.js（canonical 路由）+ controller（handlers / operations / dispatcher / tracker / worktree / agent-tool）+ model（task / task-brief / task-store / activity / todo-publish）
│   │       ├── sketches/ # 界面示意图能力（v0.29.0 / R-37）：index.js + controller + model（项目内 `.vibe-studio/sketch/**` 原子写 / digest / 上限 / 符号链接拒绝）
│   │       ├── skills/   # 技能库（v0.99.0 / R-107）：index.js（读 6 + 写 12 条路由）+ controller（handlers / operations：库 / 项目 / agent 三作用域）+ model（library 整目录读写 · versions 快照/diff/50MB · project-links 四态与批量迁移 · agent-tools vibe_skill_*）
│   │       └── sync/     # 资源根跨设备同步（v0.107.0 / R-115）：index.js（8 条路由）+ controller（handlers / operations）+ model（webdav / local-tree / plan / apply / baseline / remote-config）
│   ├── client/           # client 半身（v0.15.0 起按能力纵切；v0.16.0 起 kernel 含共享层；v0.18.0 起工作台 / 任务双面板；v0.37.0 起加 UI/UX 第三面板）
│   │   ├── kernel/       # 身份常量 · 信封 / 请求 · 页面注册表 · 能力导航（capabilities）· 样式注入 / 基础块（theme）· 通用组件（ui）
│   │   ├── capabilities/
│   │   │   ├── projects/ # 项目能力：constants · model · viewmodel · view（含 v0.23.1 modules-panel 功能图、v0.26.0 mcp-section MCP 区块）· pages（注册：home / create / adopt / workspace / modules / settings）
│   │   │   ├── tasks/    # 任务能力（v0.16.0）：constants · model · viewmodel · view（看板 / 卡片 / 抽屉 / 筛选）· pages
│   │   │   ├── sketches/ # 界面页面能力（v0.29.0 起；v0.44.0 起 HTML 真源；v0.45.0 起进宿主右栏 tab）：constants · model · viewmodel · view · seats（两阶段注册 tab 类型 + body + 会话头部入口）
│   │   │   ├── skills/   # 技能页（v0.99.0 / R-107）：constants · model（skill-api / skill-view）· viewmodel（use-skills）· view（skills-page / skill-files 含重命名技能 / skill-versions / skill-projects / theme）· pages（panel = 工作台）
│   │   │   └── sync/     # 同步页（v0.107.0 / R-115）：constants · model（sync-api / sync-view）· viewmodel（use-sync）· view（sync-page / theme）· pages（panel = 工作台）
│   │   ├── app-probe.js  # v0.39.0：探针导出面（测试面，与装配分离）
│   │   └── app.js        # 组合根：座位注册（工作台 / 任务 / UI/UX 三个面板）+ 面板外壳 + 能力导航（单能力时隐藏）+ 页面注册表渲染 + 契约导出
│   └── assets/           # 内容资产（非代码）：templates/<template-id>/（DSH 插件 / Obsidian 插件 / Xcode App 模板 + template.json）· skills/（可复制技能 + catalog.json；v0.19.0 起含内置 project-status、v0.23.0 起含 project-modules、v0.44.0 起含 project-ui（界面页面技能）、v0.38.0 起含 project-diagnose（项目诊断技能）、v0.43.0 起含开发循环五件套（plan / proposal / modules / ship / docs）、2026-11-16 起含 hci-design（人机交互设计与评审）与 xcode-dev-loop（Xcode 构建 / 测试 / 截图 / AX 快照））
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
│   ├── dev-loop-skills.md # 开发循环技能体系（5 个技能边界 + 台账 schema + 闸门清单）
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
| [`docs/ui-artifact-model.md`](./docs/ui-artifact-model.md) | **UI 页面稿的对象模型（调研稿）**：弹窗 / 状态 / 聚焦视图为什么混在一起；Figma / Penpot / Storybook 的屏幕 / 变体 / 覆盖层 / 查看方式分离法；五轴模型与三条落地路径对比 |
| [`docs/config-sessions.md`](./docs/config-sessions.md) | **配置会话**：工作台「配置会话」按钮 → 资源根 `session.json` → 在配置目录开会话并投递提示词（资源层与实现层分离） |
| [`docs/content-sync.md`](./docs/content-sync.md) | **资源根跨设备同步（WebDAV）**：远端配置 / 路由 / 三方判定表 / 执行与快照 / `.history` 只增不删 / 错误码与已知限制（v0.107.0 / `R-115`） |
| [`docs/project-settings.md`](./docs/project-settings.md) | **项目设置弹层**：项目详情 → 设置的四个 Tab、默认落点与状态归属、ARIA 与写盘边界 |
| [`docs/product-vision.md`](./docs/product-vision.md) | 产品愿景（初步设想）：主页 / 创建 / 纳管 / 详情四页、执行模型、数据锚点、术语与限制 |
| [`docs/capability-architecture.md`](./docs/capability-architecture.md) | 多能力架构规划：能力纵切 / 内核契约 / 拆分阈值 / 迁移阶段（第一个新能力 = 任务看板） |
| [`docs/forge-integration.md`](./docs/forge-integration.md) | **forge 套装接入调研（调研稿）**：`@deepseek-ai/dsh-experimental-forge-bundle` 的功能 / 本机现状 / 三条接入路径（只读状态、派单进 worktree、任务↔变更请求绑定）的落点与代价对比 |
| [`docs/worktree-parallel-editing.md`](./docs/worktree-parallel-editing.md) | **工作树并行编辑与合并调研（调研稿）**：多个会话能否同时编辑一个项目、工作树隔离与合并门的路径对比、必须改的约束与待决问题 |
| [`docs/parallel-branch-workflow.md`](./docs/parallel-branch-workflow.md) | **分支任务并行下的工作循环调研（调研稿）**：单主仓库纪律与分支派单的冲突面（账本 / 编号 / 派生件 / 闸门）、分片 + 生成 + 合并点编号的路径对比与待决问题 |
| [`docs/xcode-dev-loop.md`](./docs/xcode-dev-loop.md) | **Xcode / SwiftUI 开发循环调研（调研稿）**：agent 如何跑 `xcodebuild` / `simctl` / `xcresulttool` 与沙箱边界、MCP（Xcode `mcpbridge` / MobileBuildMCP / Prefire）取舍、SwiftUI 截图 + AX 热点进 UI/UX 画布的路径与代价；v0.76.0 起 `xcode-app` 模板已落地；v0.77.0 起构建 / 测试 / 截图 / AX 快照由 `xcode-dev-loop` 承担（[0085](docs/changes/0085-xcode-dev-loop-skills.md)） |
| [`docs/skills-library.md`](./docs/skills-library.md) | 技能库机制：中央库布局 / 版本 schema 与保留 / 项目四态与软链接 / operations 与路由 / agent 回写门控 / 恢复 / 错误码 |
| [`docs/dev-loop-skills.md`](./docs/dev-loop-skills.md) | **开发循环技能体系（设计定稿）**：5 个技能的边界与分工、功能台账 `schema: 1`、事实归属与退役、闸门升级清单（`D31` / `R-29`） |
| [`docs/project-diagnose.md`](./docs/project-diagnose.md) | **项目诊断技能（`project-diagnose`，内容资产，v0.38.0 / `R-53`）**：结构 / 源码与文档一致性 / 功能耦合三维检查、计分阈值、与既有闸门及 `project-review` 的分工；设计稿 + 本仓校准记录（提案 [0048](./docs/changes/0048-project-diagnose-skill.md)） |
| [`docs/modules/`](./docs/modules/index.json) | **功能台账**（`schema: 1`，插件自用；项目侧的台账是 `.vibe-studio/modules.json`，见技能 `project-modules`）：落功能前先查「有没有现成的、能不能升级、用它的红线是什么」；条数以 `node scripts/build-modules.mjs --check` 输出为准 |
| [`src/assets/skills/vibe-studio-plan/SKILL.md`](./src/assets/skills/vibe-studio-plan/SKILL.md) | 计划模式技能（内容资产；v0.82.0 起复制进项目 `.agents/skills`；v0.50.0 起含三阶段 + `references/`）：只讨论 / 调研 / 写文档，不写实现 |
| [`src/assets/skills/vibe-studio-modules/SKILL.md`](./src/assets/skills/vibe-studio-modules/SKILL.md) · [`ship`](./src/assets/skills/vibe-studio-ship/SKILL.md) · [`docs`](./src/assets/skills/vibe-studio-docs/SKILL.md) | 开发循环三技能（同上）：复用 → 升级 → 新建（含台账）/ 断言 → 闸门 → 提交 → 交付 / 事实归属与退役 |
| [`src/assets/skills/project-ui/`](./src/assets/skills/project-ui/SKILL.md) | **界面页面技能（`project-ui`，v0.44.0 起）**：随项目分发，只给项目内 AI 讲 UI/UX 工具的契约（`ui-html/v1`、`data-vs-id`、旁注协作、画布问题码、上限；细则 `references/format.md`）；设计与评审交给 `hci-design` |
| [`src/assets/skills/hci-design/`](./src/assets/skills/hci-design/SKILL.md) | **人机交互设计技能（`hci-design`，内容资产）**：把 Apple HIG 提炼成可执行的界面设计与评审判断（五问 / 八原则 / 五条硬门槛 / 三步评审），细则八份 `references/`（含视觉基线、坑库）；与 `project-ui` 按「设计判断 vs 工具契约」分工，三个模板都挂 |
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

- **v0.107.2**（2026-12-01）：修「推送卡住、一直显示（还没有执行日志）」——集合根没人建导致逐项 409，同时客户端把 {n,text} 日志行全丢、轮询首轮空日志后停摆；现在先建集合根 / 建不了就一次说清，日志与失败原因都看得见
- **v0.107.1**（2026-12-02）：修「同步」页不能上下滚动（页根补 `.vibe-root` 滚动层）+ 远端地址 / 账号 / 密码 / 测试 / 清空收进页头「设置」弹窗，页面只留一行状态事实
- **v0.107.0**（2026-12-01）：资源根跨设备同步（WebDAV）：整个 `<contentRoot>` 与 NAS 双向对齐——手动看差异 → 推送 / 拉取，冲突逐项选，`.history` 只增不删；新能力 `sync`（页面 + 8 条路由）与配置键 `syncEnabled`
- **v0.106.0**（2026-12-01）：存量 **7 个大文件按职责拆分**（纯搬运，行为不变；清单见 [changelog](docs/changelog.md)），并按文件补跨半身枚举同值断言
- **v0.105.0**（2026-12-01）：文档闸门补两条**活文档事实**检查（`R-114` / 提案 0113 / D100）：mainline 的「版本基线」与 roadmap 的「当前版本」必须等于 `package.json`（取不到该行也报错）；活文档的 `capabilities/{...}` 枚举必须等于 `src/{host,client}/capabilities/` 且两半身相等（历史枚举加 `<!-- gate:skip-live-facts -->`）。两条不接受 `--allow` 豁免
- **v0.104.2**（2026-12-01）：踩坑记录默认日期改用**本地时区**（`R-113` / 提案 0111）：`vibe_skill_record` 不传 `date` 时原来取 UTC 日期（`toISOString`），东八区 00:00–08:00 写记录会标成前一天；`today()` 改成本机年月日拼串，探针断言默认日期 = 本地当天且实现不回退到 UTC
- **v0.104.1**（2026-12-01）：修技能 agent 工具回执（`R-112` / 提案 0110 / D99）：v0.104.0 给项目对象加了 `managed` / `dir` 却没同步 `output.schema`，宿主按 `additionalProperties: false` 校验后抛 `INVALID_TOOL_OUTPUT`——写入已落盘、回执却报失败；四个工具返回前统一裁到声明字段（`project` 恒为 `path / id / name / template`），探针新增零依赖 schema 校验，回执漂移即红
- **v0.104.0**（2026-11-30）：技能能力脱离「被管理项目」（`R-110` / 提案 0108 / D98）：技能落点 = **任意目录**——有 `vibe-studio.json` 走模板 `skills.dir`，没有就用 `<落点根>/.agents/skills`；传入路径可以是子目录（向上找 manifest，最多 32 层、遇 git 根停）；四态 / 链接 / 转换 / 迁移 / agent 工具 / 回写提示词段都按落点判定，技能页「项目」tab 新增「任意目录」区块（查路径 → 四态 → 安装 / 移除 / 转换）；agent 工具收紧为「落点里至少一个 `linked` 技能」（只有 copy 不再出现工具）；新增 `skillTargetAnyDir` 开关（默认开，关掉回到只认被管理项目）与错误码 `SKILL_TARGET_NOT_FOUND`；INV-10（纳管判定）不变，任意目录只是技能落点
- **v0.103.0**（2026-11-30）：技能回写回到**纯提示词**（`R-111` / 提案 0109 / D97）：撤掉 v0.102.0 的待回写标记、`tool/call` 订阅与模板 `pre-commit` 里的技能校验块，`post-commit` 整个退役（`install-hooks.sh` 只同步 `pre-commit`）；`plan` / `apply` / 交接的 `postHook` 字段移除；只保留系统提示词段（收尾自检口径，去掉 `--no-verify` 表述），`agentSkillGuard` 收窄为只控提示词；`git commit` 不再被回写拦截
- **v0.102.0**（2026-11-30）：技能回写校验改挂**提交钩子**（`R-109` / 提案 0107 / D96）：会话里用 `edit` / `write` / `apply_patch` 改过项目文件却没回写技能时，宿主在 `<git-common-dir>/vibe-studio-skill-writeback` 落标记，模板 `pre-commit` 拒绝提交并给两条出路（先 `vibe_skill_record` / `git commit --no-verify` 并说明），新增 `post-commit` 提交落地后清标记；`bash` 不记（只读命令不误伤）；撤掉回合收尾 steering 与 `steerSession`，`agentSkillGuard` 关掉即不注入、不落标记