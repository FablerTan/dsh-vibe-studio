# dsh-vibe-studio

DSH 的 **vibe coding 工作台**插件（自制，独立 git 仓；host + client 双半身）：在 GUI 里
**看见、创建、纳管** DSH 插件与 Obsidian 插件项目，把「新项目落地」从命令行搬进图形界面。
**项目初始化是它落地的第一个能力**，后续辅助能力在同一工作台里扩展。

> **当前版本 v0.39.0**（**R-54 解耦两个耦合热点**：kernel 错误码词表交还能力自述（A1）+ 组合根业务下沉（B1）——行为零变化，诊断复跑 0 分；[提案 0050](docs/changes/0050-decoupling.md)）。v0.38.0（**项目诊断技能 `project-diagnose`**：只读诊断结构 / 源码与文档一致性 / 功能耦合，耦合偏高时产出解耦提案——纯内容资产，host / client 运行代码零改动）。v0.37.1（macOS 桌面端**窗口顶带避让**：DSH 桌面 preload 在根元素设 `data-platform='darwin'` 并发布 `--dsh-frame-top-clearance`（48px），插件三个入口共用的 `.vibe-shell` 照它整体下移——左栏收起时标题行不再被红绿灯 / 「重新打开 / 新建会话」原生按钮压住；Web 与 Windows 行为不变）。v0.37.0（界面示意图编辑器搬成**独立左栏入口「UI/UX」** + 面板级「项目 · 草图」两级选中器，打开即重读清单、未保存切换确认与跨面板草稿恢复）。v0.36.1（修掉示意图里**那条横向滚动条**：根因是元素角标向右溢出撑进了滚动区，画面内容层与画布现在都只纵向滚动、角标贴右不再外溢）。v0.36.0（示意图画布**按可用宽度整体缩放**：窗口永远按设计宽度（xl 1100 / panel 340 / modal …）排版，画布比它窄时整体等比缩小、宽了保持 1:1——不再被压扁出横向滚动条，拖拽 / 尺寸吸附按实测缩放系数换算）。v0.35.0（界面示意图编辑器**顶栏收敛**：左上「项目 · 草图」切换器直接换本项目其他草图、不必退回清单，右侧只留 复制位置 / 保存 / 预览 / ⋯ 四个动作，撤销 / 重做 / 检查更新 / 导出 JSON / 复制压缩树 / 帮助收进「⋯」——顶栏不再折行挤画布）。v0.34.2（界面示意图右栏检查器**以 hint 为主入口**：hint 提到第一屏（4 行 + 「复制这条给 AI」），尺寸紧随，其余字段收进默认折叠的五个分组；一列二十多个控件不再同屏。）。v0.34.1（界面示意图文档格式升 **`ui-sketch/v3`**：元素的 `layout.size` 与 `layout.fill` 合并为**单值 `layout.sizing`**（`auto / xs / sm / md / lg / grow / stretch / fill`）——一个元素只选一个，两字段的冲突从结构上消失；仓内两份草图已按映射迁移，右栏两个下拉并成一个。）。v0.34.0（界面示意图编辑器左栏改为 **画面 / 元素树 / 组件库三个页签**：同一时刻只显示一组内容、页签带计数徽标，新建画面后自动回到画面页签；不再把三段纵向堆在一起互相挤压。）。v0.33.4（修复界面示意图 **`layout.size` 固定宽度压过 `fill` 交叉轴占满**：纵向容器里选了「两个方向都占满」但左右仍不满——现在交叉轴 fill 优先，宽度交给 stretch，右栏 size 档位同时灰掉并说明。v0.33.3 把右栏 **`layout.fill`（弹性 / 占满空位）文案按父容器方向写清楚**：父容器是纵向排列就显示「占满纵向（主轴）」、横向排列显示「占满横向（主轴）」，层叠（zstack）子元素与 root 直接说明此属性不生效及替代做法；选项值与契约不变。v0.33.2 让弹性空白（`spacer`）横向 / 纵向都占满剩余空间：容器的子层填满容器 wrapper，纵向容器里的 spacer 不再只挤出一行、能把相邻内容真正推开；横向表现不变。v0.33.1 把操作提示改为底部浮动 toast：保存结果 / 拖动结果 / 校验原因不再以整行横幅插在顶部，不挤压画布与三栏，`pointer-events:none` 不挡拖拽；仍是 2.6s 自动消失。v0.33.0 新增第 12 个原语「画面插槽」`screen` + `switch` 动作：一块区域只读内嵌另一屏、由页签 / 导航项切换显示哪一屏，最多两层；v0.32.1 修补界面示意图「保存失败」：host 写面信封还把 `format` 锁在 `ui-sketch/v1`，v2 文档一律被拒；现两侧同值 v2，探针加跨半身一致性断言。v0.32.0 的模型重构本身不变：`ui-sketch/v2` 把 51 个 role 收敛为 **11 个原语 + 变体 + 可选语义标签**，调色板 / 检查器 / 帮助按原语组织；布局补 `justify / align / gap / fill`（Spacer 与 `frame(maxWidth:.infinity)` 两种「占满空位」）；组件定义改为描述符注册表，加组件 = 一条描述符；**v1 文档不再兼容**）。逐版本变化见[版本历史](#版本历史)，
> 能力与需求状态以 [`docs/roadmap.md`](./docs/roadmap.md) 为准，主线与硬约束见 [`docs/mainline.md`](./docs/mainline.md)。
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

**为什么叫 studio**：工作台是容器，初始化只是其中一项能力，后续能力在同一插件里扩展（**模式级**工具可各占左栏入口、**功能级**工具进所属面板的二级页，见 [mainline D38](docs/mainline.md)），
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

## 技能（计划模式）

本项目技能在 [`.agents/skills/vibe-studio-plan/SKILL.md`](./.agents/skills/vibe-studio-plan/SKILL.md)，
触发语：「进入计划模式 / 先讨论不要写代码 / 只调研写文档 / 先出方案再动手」；
**要加新工具 / 新面板 / 左栏入口时也会进入**（先跑 §7 的落位判断）。

进入后只做三件事：**讨论**（问题拆解、方案对比、ASCII 图）、**调研**（文档 → 源码只读）、
**写文档**（README / `docs/` / 提案 / roadmap 登记）。**不写实现、不改 `src/` 与装配面**；
需要动代码时先落提案、等用户选路 approved。**加新工具 / 新能力**时按该技能 §7 的三问走：
模式级还是功能级（只有模式级占左栏座位）、开新 capability 还是升现有能力、契约先行 UI 后置（D38）。
若当前 profile 启用了宿主级
`@deepseek-ai/dsh-plan-mode`，`/plan` 可叠加使用，二者不冲突。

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
│   │   │   └── sketches/ # 界面示意图能力（v0.29.0；v0.37.0 起模式级）：constants · model（契约 / 投影 / 历史 / 编辑 / 差异 / HTTP）· viewmodel（use-sketch-editor 编辑会话 + v0.39.0 use-sketch-panel 面板记忆 / 自动打开）· view（画布 / 调色板 / 画面栏 / 检查器 / 两级选中器 / 页壳）· pages（注册 sketches 页 + 能力）
│   │   ├── app-probe.js  # v0.39.0：探针导出面（测试面，与装配分离）
│   │   └── app.js        # 组合根：座位注册（工作台 / 任务 / UI/UX 三个面板）+ 面板外壳 + 能力导航（单能力时隐藏）+ 页面注册表渲染 + 契约导出
│   └── assets/           # 内容资产（非代码）：templates/<template-id>/（DSH / Obsidian 模板 + template.json）· skills/（可复制技能 + catalog.json；v0.19.0 起含内置 project-status、v0.23.0 起含 project-modules、v0.30.0 起含 project-sketch（界面示意图技能）、v0.38.0 起含 project-diagnose（项目诊断技能：只读体检结构 / 文档一致性 / 耦合））
├── lib/                  # 构建产物：client.js（由 src/client/** 拼装，随源码提交；不手写）
├── docs/                 # 长期文档：索引 + 主线 + 路线图 + 结构 + 提案（见 docs/README.md）
│   ├── README.md         # 文档索引 + 维护约定
│   ├── mainline.md       # 主线与硬约束（当前状态 / INV / 推进顺序 / 决策 / 红线）
│   ├── roadmap.md        # 需求账本（当前状态 / 需求池 / 非目标）
│   ├── structure.md      # 结构约束单一来源（目录 / 分层 / 产物边界 / 迁移）
│   ├── sketches.md       # 界面示意图格式（ui-sketch/v3：原语 / 变体 / 语义标签 / 布局意图 / 动作）
│   ├── dev-loop-skills.md # 开发循环技能体系（4 个技能边界 + 台账 schema + 闸门清单）
│   ├── modules/          # 功能台账：index.json（schema 1）+ 高频条目详解（v0.20.0）
│   ├── product-vision.md # 产品愿景（初步设想）：四页结构 / 执行模型 / 数据锚点
│   ├── capability-architecture.md # 多能力架构规划：能力纵切 / 内核契约 / 拆分阈值 / 迁移阶段
│   ├── forge-integration.md # forge 套装接入调研：是什么 / 本机现状 / 三条接入路径对比（2026-11-06）
│   ├── project-diagnose.md # 项目诊断技能设计：结构 / 文档一致性 / 耦合三维检查与阈值（设计稿，R-53）
│   └── changes/          # 变更提案：README（索引 / 状态机）+ template.md + NNNN-*.md
├── .agents/skills/       # 项目技能（v0.3.1 起；v0.39.0 起 8 个）
│   ├── vibe-studio-plan/ # 计划模式：只讨论 / 调研 / 写文档，不写实现（含模式级 vs 功能级落位判断）
│   ├── vibe-studio-modules/·ship/·docs/  # 开发循环三件套：复用 → 升级 → 新建 / 收尾 / 文档归属
│   └── project-status/·modules/·sketch/·diagnose/  # 内容资产技能的本仓副本（事实源在 src/assets/skills/）
├── scripts/              # check-docs.mjs（文档闸门）+ build-modules.mjs（台账校验）+ build-client.mjs（拼装 client）+ 两个探针
├── AGENTS.md             # 各目录用途、文档位置、开发纪律、验收命令
├── README.md
└── .gitignore
```

尚未落地：任务看板 P2 候选（自定义列 / 外部来源连接器 / agent 工具回写，R-23 起）、后续能力（R-23 ~ R-25，规划见 [`docs/capability-architecture.md`](./docs/capability-architecture.md)）、项目详情页的结构 / 流程可视化（R-12 候选）、
Vite + TSX 构建链（当前零依赖拼接即可；需要 JSX / TS 时再接，路径见
[`docs/structure.md`](./docs/structure.md) §7）、`openspec/`、`locale/{en,zh}.json`、`icon.svg`、`tests/`。

## 文档索引

| 文档 | 内容 |
| --- | --- |
| [`docs/README.md`](./docs/README.md) | **文档索引 + 维护约定**：动代码前先读哪里、新增文档怎么登记 |
| [`docs/mainline.md`](./docs/mainline.md) | **主线与硬约束**：当前状态 / 目标 / INV / 推进顺序 / 走偏红线 / 决策登记 / 验收门槛 |
| [`docs/roadmap.md`](./docs/roadmap.md) | 需求账本：当前状态、需求池（未开工）、候选、非目标 |
| [`docs/changes/`](./docs/changes/README.md) | 变更提案流程：改运行行为前先写（≥ 2 条路径对比）+ 模板 + 状态机 |
| [`docs/structure.md`](./docs/structure.md) | 目录布局、分层与依赖方向（MVVM / MVC）、产物边界、迁移路线、自检 |
| [`docs/sketches.md`](./docs/sketches.md) | **界面示意图（ui-sketch/v3）**：给 AI 的前端意图文档（六型画面 / 12 个原语与变体（含画面插槽 `screen`）/ 24 个语义标签 / 布局意图 / 动作 / 数据 / 状态 / 风格锚点）、存放与保存、编辑器手势与错误码 |
| [`docs/product-vision.md`](./docs/product-vision.md) | 产品愿景（初步设想）：主页 / 创建 / 纳管 / 详情四页、执行模型、数据锚点、术语与限制 |
| [`docs/capability-architecture.md`](./docs/capability-architecture.md) | 多能力架构规划：能力纵切 / 内核契约 / 拆分阈值 / 迁移阶段（第一个新能力 = 任务看板） |
| [`docs/forge-integration.md`](./docs/forge-integration.md) | **forge 套装接入调研（调研稿）**：`@deepseek-ai/dsh-experimental-forge-bundle` 的功能 / 本机现状 / 三条接入路径（只读状态、派单进 worktree、任务↔变更请求绑定）的落点与代价对比 |
| [`docs/dev-loop-skills.md`](./docs/dev-loop-skills.md) | **开发循环技能体系（设计定稿）**：4 个技能的边界与分工、功能台账 `schema: 1`、事实归属与退役、闸门升级清单（`D31` / `R-29`） |
| [`docs/project-diagnose.md`](./docs/project-diagnose.md) | **项目诊断技能（`project-diagnose`，内容资产，v0.38.0 / `R-53`）**：结构 / 源码与文档一致性 / 功能耦合三维检查、计分阈值、与既有闸门及 `project-review` 的分工；设计稿 + 本仓校准记录（提案 [0048](./docs/changes/0048-project-diagnose-skill.md)） |
| [`docs/modules/`](./docs/modules/index.json) | **功能台账**（`schema: 1`，插件自用；项目侧的台账是 `.vibe-studio/modules.json`，见技能 `project-modules`）：落功能前先查「有没有现成的、能不能升级、用它的红线是什么」；条数以 `node scripts/build-modules.mjs --check` 输出为准 |
| [`.agents/skills/vibe-studio-plan/SKILL.md`](./.agents/skills/vibe-studio-plan/SKILL.md) | 计划模式技能：只讨论 / 调研 / 写文档，不写实现 |
| [`.agents/skills/vibe-studio-modules/SKILL.md`](./.agents/skills/vibe-studio-modules/SKILL.md) · [`ship`](./.agents/skills/vibe-studio-ship/SKILL.md) · [`docs`](./.agents/skills/vibe-studio-docs/SKILL.md) | 开发循环三技能：复用 → 升级 → 新建（含台账）/ 断言 → 闸门 → 提交 → 交付 / 事实归属与退役 |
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
  不新开工作技能（守 `dev-loop-skills.md` §3 P3「≤ 4」与 mainline D38），与 vendor 的 `project-review`（Obsidian）按模板分工、互不 import。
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

- **v0.36.1**（2026-11-11）：**修掉示意图里那条横向滚动条（`R-50` 补丁）**。v0.36.0 的缩放生效后（尺寸比例已经正常）
  滚动条还在，复盘发现它从来不是「窗口被压扁」：横向滚动只可能出现在画面内容层与画布两处，而按设计宽度排版内容本来排得下，
  多出来的是**装饰层**——元素角标 `position: absolute; left: 0; white-space: nowrap` 挂在元素左上角向右展开，
  最右侧元素 / 较窄元素的角标会越过画面右边线，撑进滚动容器的可滚动区域（`opacity: 0` 也算）。
  ①角标改贴右边缘（`right: 0` + `max-width: 100%` + 省略号），不再向右外溢，也不会被右边界切一半；
  ②画面内容层 `.vibe-sk-screen-body` 与画布 `.vibe-sk-canvas` 都改成 `overflow: hidden auto`（只纵向滚动）；
  ③探针补三条样式回归断言；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**。

- **v0.36.0**（2026-11-11）：**示意图画布按可用宽度整体缩放（`R-50`）**。
  用户实机反馈「这里为什么会有滑动条」：编辑器三栏（左 244 / 中自适应 / 右 316）把画布挤窄后，示意图窗口被
  `width: min(1100px, 100%)` 压到画布宽度，而窗口里的左右两栏是固定档位（`sizing: md` = 240px），内容排布超出窗口宽度，
  画面内容层 `.vibe-sk-screen-body` 就冒出一条横向滚动条（截图里中间「画布」比左右两栏还窄，就是被压扁的证据）。
  ①新纯函数 `sketchCanvasFit(canvasWidth, screenWidth)`：需要宽度 = 设计宽度 + 左右内边距（24×2），
  画布窄于它时 `scale = 画布宽 / 需要宽度`，够宽则 1:1（**不放大**）；popover / 未声明档位 / 没量到画布宽度 / 非法入参一律不缩放。
  ②视图量画布宽度（首帧 + `ResizeObserver`），`scale < 1` 时给世界层 `width = 需要宽度` + `zoom = scale` 并标 `data-vibe-sk-fit`：
  内容按设计宽度排版后整体缩小，视觉宽度正好等于画布宽度，横向滚动条消失；纵向高度也跟着缩，不留空白。
  ③缩放后所有「实测矩形 → 写回样式」的地方先除实测系数（`rect.width / offsetWidth`，`zoom` / `transform` 都成立）：
  preview 浮层定位、拖拽插入线、世界宽度夹取三处。
  ④契约 / host / 路由 / 草图格式**零改动**；client 探针补 `sketchCanvasFit` 四组边界与「未量到宽度时世界层不缩放」；
  `pnpm check` 全绿；**实机需重启该 profile 的 GUI**。

- **v0.35.0**（2026-11-11）：**示意图编辑器顶栏收敛：草图切换器 + 四个高频动作 + 「⋯」收纳（`R-49`）**。
  用户话：「做顶栏收敛」。此前顶栏一行平铺九个控件（`← 清单` + 标题 + 编辑/预览分段 + 撤销 / 重做 / 检查更新 /
  保存 / 导出 JSON / 复制压缩树 / 帮助），窗口一窄就折成两三行把画布往下挤；换草稿只能退回清单页再点进去。
  ①左侧改为「项目 · 草图」切换器（`项目名 · 标题`，副行 `格式 · N 屏 · 已保存/未保存`），点开直接换本项目其他草图
  （当前那份标「当前」）、＋新建、全部示意图（回清单）——原「← 清单」收进这里（[提案 0044](docs/changes/0044-sketch-topbar-consolidation.md)）。
  ②右侧只留四个动作：**复制**（把 `.vibe-studio/sketch/<id>.json` 绝对路径写进剪贴板，贴进会话 AI 就能直接打开这份图）/
  **保存**（主按钮）/ **预览**（原来的编辑-预览分段合并成单个 toggle，预览态文案变「退出预览」）/ **⋯**。
  ③「⋯」收 撤销 / 重做 / 检查更新 / 导出 JSON / 复制压缩树 / 组件帮助，禁用态仍跟 `canUndo` / `canRedo` / `busy` 走。
  ④下拉开启态 `topMenu` 放进编辑会话（与 `leftTab` 同一条先例），`Esc` 与「点外面」都收起；点菜单项先收菜单再执行。
  ⑤契约 / host / 路由 / 文档格式**零改动**，只动 client 视图与会话；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**。

- **v0.34.2**（2026-11-11）：**检查器以 hint 为主入口 + 可折叠分组（`R-46`）**。
  用户实机反馈右栏「参考 Godot 的属性栏，不过更加简单一点，现在这个太复杂了」，并指出「hint 这个栏做主要位置，
  作为和 AI 交流的主入口」——而此前 hint 只是一个 2 行高的小字段，被夹在 label 与外观之间，一屏平铺二十多个控件。
  ①选中元素后，右栏第一块就是 hint：标题 + 4 行输入 + 「这段话会随压缩树一起给 AI」+ **「复制这条给 AI」**
  （复制 `画面/元素 · 文案 · hint` 一行，格式由 `sketchElementBrief` 一处实现；剪贴板不可用时退化为提示）。
  ②尺寸 / 弹性紧随其后；其余字段收进五个**默认收起**的分组（内容 / 布局（仅容器）/ 数据（仅数据块）/ 状态 / 动作），
  用原生 `<details>`：标题常驻 + 字段数徽标，浏览器自带展开状态与键盘可达性，不需要额外状态。
  ③字段集合、校验、契约、数据形状**零变化**（只是重新编排）；顺序操作（上移 / 下移 / 删除）常驻不折叠。
  ④主题补 `.vibe-sk-hint-block*` 与 `.vibe-sk-fold*`；client 探针补「hint 是第一个可编辑字段 / 复制按钮 / 简报格式 /
  折叠组默认收起且字段仍挂在组里 / 容器多一组布局」断言；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**。

- **v0.34.1**（2026-11-11）：**尺寸与弹性合并为单值 `layout.sizing`，格式升 `ui-sketch/v3`（`R-47`）**。
  用户批注「layout.size 和 layout.fill 可以改成一个元素只选一个应用，这样就不用处理两者的冲突了」——
  三次补丁（R-43 纵向占位、R-44 文案、R-45 交叉轴优先）都围着同一处语义打转，根因是两个字段可以同时写完互相打架。
  ①新字段 `layout.sizing` 八档：`auto`（按内容，旧 `size:fit` 与缺省）/ `xs|sm|md|lg`（固定宽度档位，旧 `size` 前四档）/
  `grow`（沿父容器主轴占满，旧 `fill:main`）/ `stretch`（沿交叉轴，旧 `fill:cross`）/ `fill`（两轴，旧 `fill:both`）；
  一个元素只写一个值，投影层不再需要「谁优先」，R-45 的分支随之删除。
  ②契约：`SKETCH_FORMAT` 升 `ui-sketch/v3`（**host 信封常量同变更**，v0.32.1 的「只升一侧 = 保存全 400」已有跨半身同值断言兜底）；
  旧 v2 的 `layout.size` / `layout.fill` 两个键直接报错并指向新字段；`root` 禁 `sizing`；`zstack` 子元素沿轴占满给 warning（不生效）；
  压缩树布局段收敛为 `sizing=…`。
  ③数据迁移：仓内两份草图（工作台演示草图与 `sketch-1`）按映射一次性迁移——`sketch-1` 里唯一同时含两字段的元素按 R-45 现行口径取 `fill`。
  v2 文档不再兼容（与 v1 → v2 的硬切口径一致），映射表写进 `docs/sketches.md` §2.4 与 `project-sketch` 技能。
  ④右栏两个下拉合并为一个「尺寸 / 弹性（一个元素只选一个）」，选项文案仍按父容器方向命名（vstack 纵向 / hstack 横向），
  root 禁用、zstack 子元素说明不生效；拖右边缘吸附照旧落档位值。
  ⑤`docs/sketches.md` / `project-sketch` 技能（含本仓副本）/ 探针同变更；`pnpm check` 全绿；
  **实机需重启该 profile 的 GUI**（client 产物与 host 常量变化）。

- **v0.34.0**（2026-11-11）：**界面示意图左栏改为「画面 / 元素树 / 组件库」三页签（`R-48`）**。
  用户画的改版草图里，左栏原本是「画面列表 + 元素树 + 组件库」三段纵向堆叠，每段都被挤到只剩几行。
  ①`sketch-screens.js` 拆成 `SketchScreenList`（画面 + 新建）与 `SketchLayerTree`（元素树）两个页签内容，
  `SketchPanel` 新增页签条 + 内容区，**条件渲染**同一时刻只渲染一组（不做 CSS 显隐：隐藏面板会让拖拽测量读到 0 尺寸）。
  ②页签状态存在编辑会话（`use-sketch-editor` 的 `leftTab`），同一份草图的编辑过程里记住，换草图 / 重开回到「画面」；
  「＋ 新画面」建完后自动切回画面页签；从组件库插入元素后停留在组件库；点画布元素不自动切页签（靠计数徽标提示）。
  ③页签带计数徽标（画面屏数 / 元素数）；主题新增 `.vibe-sk-tabs*` 与 `.vibe-sk-tabbody`（页签条固定高、内容区独立滚动），
  沿用 DSH 令牌、零新增依赖。④契约 / 文档格式 / host 零改动；client 探针补三页签与条件渲染断言；`pnpm check` 全绿；
  **实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.33.4**（2026-11-11）：**修复 `layout.size` 压过 `fill` 交叉轴占满（`R-45`）**。
  用户实机反馈「这是为啥，为何选中的这个左右没有占满」——截图为垂直根容器里的一个 `hstack`，
  `layout.size = lg` + `layout.fill = both`，画布上却只有固定宽度、没有横向铺满。
  ①根因：`size` 的投影只写 `width`（固定宽度），而「交叉轴占满」靠 `align-self: stretch`；父容器是纵向排列时
  交叉轴就是横向，已有 `width` 的元素不会被 stretch 拉长——于是 `fill=both` 的「两个方向」实际只生效了纵向。
  ②修法（[projection.js](src/client/capabilities/sketches/model/projection.js)）：元素在纵向父容器里 `fill: cross / both`
  时不再写 `size` 的 `width`，宽度交给 stretch；横向父容器里交叉轴是纵向，`size` 仍是主轴基准宽度，行为不变。
  ③配套（[sketch-inspector.js](src/client/capabilities/sketches/view/sketch-inspector.js)）：同一冲突组合下 size 下拉
  灰掉并提示「宽度交给 fill，固定宽度档位不再生效」，避免再对着两个属性猜。
  ④契约 / 文档格式 / host 零改动（同一份 JSON 在旧编辑器里只是不撑满，不会报错）；client 探针补投影优先级 4 条
  与检查器降级断言；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.33.3**（2026-11-11）：**`layout.fill`（弹性 / 占满空位）文案按父容器方向说清楚（`R-44`）**。
  用户问「其他元素是不是也可以加上一个弹性属性，让它自动占满空白位置」→ 说明该属性早已存在（`layout.fill`，
  `none / main / cross / both`，v0.33.2 后纵向也真正生效），并按用户选的 A 路径**只改说明**：
  ①右栏「layout.fill」下拉的选项改为按父容器方向命名：父容器是 `vstack` → `占满纵向（主轴）` / `占满横向（交叉轴）`，
  `hstack` → `占满横向（主轴）` / `占满纵向（交叉轴）`，另有「不占（按内容大小）」「两个方向都占满」；
  选项值仍是 model 的 `SKETCH_FILLS` 四档（词表只有一份，契约 / 文档格式零改动）。
  ②提示行同步改写成「main = 沿父容器纵向 / 横向撑满剩余空间…只改布局占位，元素视觉大小不变（要透明空白用
  spacer / justify:between）」，把「布局占位 ≠ 视觉拉伸」和 spacer 的分工讲明白。
  ③降级说明：`zstack` 子元素提示「fill 不生效，用 zstack 的 layout.justify / align」；root 的 fill 下拉禁用，
  提示「root 本来就占满画面，画布档位去改画面 size」。
  ④client 探针补「vstack / hstack 两种父容器下 fill 选项文案 + 提示行」断言；`pnpm check` 全绿；
  **实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.33.2**（2026-11-11）：**弹性空白（`spacer`）补齐纵向占位（`R-43`）**。
  用户实机反馈「当前的弹性空白只有左右占位，没有上下占位，我想要上下占位」→ 用户当轮明确指定具体项，
  按 [AGENTS.md](AGENTS.md) §2 第 9 条豁免未走提案（登记 `R-43`）。
  ①根因：`spacer` 的 flex 投影本来就是 `flex: 1 1 auto`（两轴都能长），但容器 wrapper 是普通 block、
  子层 `.vibe-sk-kids` 高度只由内容决定——容器被父级拉伸（画面根 / `fill: main`）时，多出来的高度留在 kids 外面，
  于是**只有横向**（kids 是块级、宽度自动铺满）的 spacer 能长，纵向长不大。
  ②修法（纯样式块，契约 / 投影 / host 零改动）：容器 wrapper 改为纵向 flex（`.vibe-sk-el--container`），
  子层 `.vibe-sk-el--container > .vibe-sk-kids { flex: 1 1 auto; min-height: 0 }` 填满容器；
  spacer 的虚线占位块（`.vibe-sk-face-spacer`）两个方向都填满，纵向空白才看得见。
  ③插槽内嵌画面（`.vibe-sk-slot-body > .vibe-sk-el`）同样填满，内嵌屏幕里的 spacer 行为与画面根一致。
  ④client 探针新增「弹性空白」断言组（投影 `flex: 1 1 auto` + `min-height: 0`、容器 / 子层 / 虚线块 / 插槽四组样式、
  `.vibe-sk-el--container > .vibe-sk-kids` 有对应 DOM）；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.33.1**（2026-11-11）：**界面示意图操作提示改为底部浮动 toast（不挤压画布，`R-42`）**。
  用户实机反馈「把这个消息通知改成弹出式的，现在每次弹出消息都会挤压我在操作的地方，导致很不顺手」→
  用户当轮明确指定具体项，按 [AGENTS.md](AGENTS.md) §2 第 9 条豁免未走提案（登记 `R-42`）。
  ①保存结果 / 拖动与插入结果 / 校验原因等 2.6s 瞬态提示从「顶部横幅区的一行」改为**编辑器底部居中的浮动 toast**：
  `position: absolute` + `pointer-events: none`（不参与三栏排版、不拦截拖拽与点击）、淡入 140ms、
  `prefers-reduced-motion` 下不动画。
  ②需要停留的反馈（保存错误 / 保存冲突 / AI 外部更新 / 坏文件）仍在原横幅区，不改成 toast。
  ③契约不变：提示仍是 `data-vibe-sk-notice` 节点（探针可断言）、文案与 2.6s 自动消失时长不变；host 零改动。
  ④client 探针补「toast 直接挂在编辑器根 / class 与 aria-live / 绝对定位 / pointer-events:none」断言；
  `pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.33.0**（2026-11-11）：**界面示意图画面插槽：元素内嵌另一屏 + 由其他组件切换（`R-41` / [提案 0040](docs/changes/0040-screen-slot-element.md) / [契约文档](docs/sketches.md)）**。
  用户原话「我还想添加一个组件，用来显示其他的画面，可以通过其他组件切换显示的画面」→ 计划模式给出 A / B / C 三条路径，用户「就A1吧」= 路径 A + A1 范围（只读内嵌、最多 2 层、预览可切换、内嵌内容不可交互），并「按默认，开工」确认 §9 七项默认值。
  ①新增第 12 个原语 `screen`（中文名「画面插槽」，变体 `outlet` / `tabs` / `card`）：元素字段 `screen` 指向另一屏，画布把它的 `root` **只读内嵌**渲染（不带窗栏、忽略子画面 `size`、内嵌元素没 path / 角标 / 拖拽柄）。
  ②动作新增 `do: "switch"`（`target` = 要显示的屏，`into` = 同画面里的插槽元素）：任何带该动作的组件点击后只换插槽内容，窗口与层栈都不变；预览里的切换只活在内存（`previewSlots`），从不落盘。
  ③契约：插槽只认 `window` / `panel` / `page`，悬空引用 / 浮层目标 / `switch` 缺 `into` / `into` 不是插槽都报稳定错误；未选画面只警告；插槽引用并入可达集（不再误报孤立），`stats` 单列 `slots`；压缩树加 `screen="…"` 与 `switch(…, into=…)`。
  ④降级：未选画面 / 悬空 / 不支持的画面 / 引用成环 / 第 2 层 → 一律画占位卡 + 问题面板提示，绝不递归爆栈（INV-3）；`data-vibe-sk-slot-state` 让探针可断言。
  ⑤调色板多 1 个 chip + 「应用外壳」组合；检查器多了 `screen` 下拉，动作编辑器 `do=switch` 时多 `into` 下拉；图层树行尾标「→ 画面 id」；帮助弹窗由注册表自动多一行。
  ⑥文档格式仍 `ui-sketch/v2`（新增原语 / 动作值不升 v3；旧编辑器读到 `screen` 元素按未知原语占位、读到 `switch` 会报 `do` 不合法）；host 零改动。
  ⑦client 探针 207 → 214 项断言；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.32.1**（2026-11-11）：**修复界面示意图「保存失败」（`R-40` 收尾缺陷）**。
  用户实机反馈「一直显示保存失败，我创建新的也是这样」，报错原文「草图 format 必须是 ui-sketch/v1。」
  ①根因：v0.32.0 把 client 契约升到 `ui-sketch/v2`，但 host 写面信封 `serializeSavableDocument` 仍写死
  `SKETCH_FORMAT = 'ui-sketch/v1'`，于是**每一次保存**都会被 host 以 400 `SKETCH_INVALID` 拒掉（新建草图同样中招）；
  client 探针用假 HTTP、host 探针用 v1 夹具，两侧各自绿、没人断言「两个 format 常量相等」。
  ②修：host `src/host/capabilities/sketches/model/sketch.js` 的 `SKETCH_FORMAT` 升 `ui-sketch/v2`（只改常量与注释，存储 / 校验流程零变化）。
  ③防回归：host 探针夹具改 v2，并把「旧 `ui-sketch/v1` 文档写面 → 400 `SKETCH_INVALID`」钉成用例；
  client 探针直接 import host 常量断言 `HOST_SKETCH_FORMAT === internals.SKETCH_FORMAT`（漂移即红）。
  ④host 探针 153 项、client 探针 207 项断言均通过；**实机需重启该 profile 的 GUI**。

- **v0.32.0**（2026-11-10）：**界面示意图元素模型重构：原语 + 变体 + 布局意图（`R-40` / [提案 0039](docs/changes/0039-sketch-element-model.md) / [契约文档](docs/sketches.md)）**。
  用户原话「重新优化一下示意图图功能的编辑功能……现在的组件太多太繁杂了」「要不做成可拓展的形式吧」「参考 SwiftUI 做一个 HStack、VStack」→ 计划模式调研后用户选路径 A，并追加「直接升级，旧版本不做兼容」。
  ①契约升 `ui-sketch/v2`：元素 = `type`（11 原语：hstack / vstack / zstack / spacer / text / icon / image / control / data / block / divider）+ `variant` + 可选 `role`（24 个语义标签）；数据形状用 `variant`（不再有 `data.kind`）；布局改为 `size / fill / gap / justify / align / wrap`（不再有 `flow` / `place`）；v1 文档打开直接报「旧格式不再支持」，仓库演示草图一次性迁移为 v2。
  ②调色板 51 个 chip → 11 个原语 + 6 个常用组合；检查器按原语只显示相关字段（Text 不出现 data），容器才出现 gap / justify / align / wrap；识别辅助 = 图层树中文类型名 + 画布 hover / 选中角标（type/variant + 语义标签）+ hint；帮助弹窗由注册表派生（原语与变体 + 语义标签两张表）。
  ③新增 `model/sketch-elements.js` 作为原语 / 变体 / 标签 / 默认文案 / 常用组合的唯一来源：新增组件 = 加一条描述符 + 一个视觉脸，契约 / 调色板 / 检查器 / 帮助自动派生（INV-1）。
  ④布局语义落地：`fill: main/cross/both` 对应元素自己请求占满（等价 SwiftUI `frame(maxWidth:.infinity)`），容器 `justify: between` / 显式 `spacer` 对应 Spacer；`zstack` 用 grid 同格叠放；尺寸档位收敛为 xs…lg / fit。
  ⑤client 探针 206 → 207 项断言（v2 契约 / 未知 type 降级 / 布局投影 / 插入组合 / 帮助派生）；host 零改动；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.31.0**（2026-11-10）：**界面示意图组件帮助（`R-39`）**。
  用户原话「在示意图页面的右上角加上一个帮助按钮，点击后弹出一个窗口显示一个帮助页面，写上各个组件的中文名和用处」。
  ①清单 / 编辑器顶栏 / 降级提示三处右上角都加「帮助」按钮，点开 `SketchHelpDialog`：遮罩 + 可滚动表格，
  按 7 组列出 51 个受控 role 的英文 role、中文名与一句用处；点「关闭」/ 遮罩 / Esc 都能关。
  ②展示文案只新增在 `view/sketch-help.js`（role 词表仍在 `model/sketch-contract.js` 一处，INV-1；探针断言
  51 个 role 全覆盖）；7 组中文名从调色板移到 `constants.js` 的 `SKETCH_GROUP_LABELS`，组件库与帮助页共用。
  ③样式走 sketches 样式块 `vibe-sk-help-*` + 宿主令牌（D22 / INV-4），零 host 改动、无新路由。
  client 204 → 206 项断言，host 153 项不变；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）。
- **v0.30.0**（2026-11-10）：**界面示意图技能（`R-38` / [提案 0038](docs/changes/0038-project-sketch-skill.md)）**。
  用户原话「感觉需要为这个功能添加一个 skills，用于给 agent 介绍 json 内容和如何与用户协作」→ 复用内容资产通道
  （`src/assets/skills/` + `catalog.json`，与 `project-status` / `project-modules` 同族）：新增 `project-sketch`
  （`SKILL.md` ≤ 100 行讲「何时用 / 协作回路 / 硬规则 / 最小样例」+ `references/format.md` 讲完整 `ui-sketch/v1` 契约），
  创建 / 纳管时按勾选复制进项目；本仓 `.agents/skills/project-sketch/` 加同源副本。零 host / client 代码改动，
  host 探针补「技能目录含 project-sketch」与「复制计划含 SKILL.md + references/format.md」断言；`pnpm check` 全绿。
  **实机无需重启**：技能目录由 host 每次请求实时读取，刷新页面即可（新项目勾选后自动落副本；已有项目走纳管子页「补齐技能」）。
- **v0.29.0**（2026-11-10）：**界面示意图（`R-37` / [提案 0037](docs/changes/0037-ui-sketch-editor.md) / [契约文档](docs/sketches.md)）**。
  用户原话「做一个『界面示意图』工具，目的是给 AI 一份比截图更准确的前端样式参考——输出结构化 UI 描述（JSON）+ 只读渲染视图；
  数据是主体，不生成 CSS / 前端代码」→ 计划模式做 A1 一次性验证原型（`docs/prototypes/ui-sketch/`：契约内核 + 校验器 + 只读渲染器 +
  standalone 编辑器，用户验过拖拽手感后按 §9.8 删除）→ 用户「A」+「其余按默认」后落 A2。
  ①新增第三个能力 `sketches`：host 3 条 canonical 路由（清单 / 单份 / 保存），项目内 `.vibe-studio/sketch/<kebab>.json`
  原子写（临时文件 + rename）、`lstat` 拒绝符号链接、sha256 `digest`、512 KB / 50 份 / 500 元素上限、坏 JSON 给 `invalid`
  不整页失败、读面零写入、`baseDigest` 过期 409 `SKETCH_STALE`；host 只存不解释文档语义。
  ②`ui-sketch/v1` 契约（校验 / 压缩树 / 默认元素）只在 `model/sketch-contract.js` 一份（INV-1），三处收紧：root 不带 `layout.size`、
  `state` 必须 `applyTo` 且元素声明对应 `states.<state>`、`data.sample` 键必须命中 `fields`；布局投影只在 `model/projection.js`
  出现像素（`SIZE_TIERS`），文档里永远没有坐标。
  ③client 编辑器 = **打开 AI 产出的 JSON 改**：意图受限画布（拖拽重排 / 换容器 / 组件库插入 / 右边缘尺寸档位吸附）、六型画面预览
  （`open / navigate / close / replace` + 弹层锚定 + Esc）、检查器（label / hint / role / emphasis / data / states / actions / 布局）、
  元素树、撤销栈（快照，60 步）、问题面板（行内标红不阻断保存）、**拖动期间屏蔽文字选中**。
  ④AI 闭环：导出 JSON + 复制压缩树；`检查更新` 按 digest 发现磁盘变化 → 只读差异（画面 / 元素新增·修改·删除）→
  重新载入 / 保留本地 / 用我的覆盖。
  ⑤入口是 D38 **功能级**：项目工作台「界面示意图 · N 份」→ 二级页（`panel: 'vibe-studio'`，不占左栏座位；能力 id 与 host 同名）。
  host 138 → 151 项断言、client 190 → 204 项断言，`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（新能力 + client 产物变化）。

- **v0.28.0**（2026-11-06）：**工作台待办行内动作：改任务内容 + 转就绪（`R-36` / [提案 0036](docs/changes/0036-workspace-task-actions.md)）**。
  用户原话「我想在工作台的任务栏可以对任务内容进行修改，添加一个手动按钮将任务转成就绪」；计划模式给出 A / B / C / D 四条路径后，
  用户回「A，按推荐来」。①待办行加「**编辑**」：就地改标题 / 正文——点开时才按 `taskId` 读单条任务拿正文与 revision，
  保存只提交变化字段（无改动 / 空标题不发请求）；②待办行加「**转就绪**」：二次确认（明示「就绪列会被自动派单给 DSH」）后走
  tasks 既有 `move`（**不是** handoff：交给调度器按并发上限 / 同项目互斥 / 暂停排队，成功提示同时列出「没开跑」的常见原因）；
  ③冲突（409 `TASK_REVISION_CONFLICT` / `STORE_STALE`）统一「该任务已被修改，已刷新」+ 重拉，草稿不合并；
  ④host 只给待办条目增量 `revision`（读面增量，不新增路由 / 存储；正文不投影），三个写回调由组合根注入
  （`readTodo` / `saveTodo` / `moveTodo`，能力之间零 import，与 R-33 同一纪律）。host 138 / client 190 项断言，
  `pnpm check` 全绿；**实机需重启该 profile 的 GUI**（host 读面增量）。
- **v0.27.0**（2026-11-06）：**工作台「待办」改为任务投影（`R-35` / [提案 0035](docs/changes/0035-todo-task-projection.md)）**。
  用户原话「工作台待办有多个事实源吗？我的想法是工作台的待办是任务工具的延伸，而不是并列」；拍板三项：①状态库未决决策与
  补齐差异**不再进待办**（决策回「项目状态 → 决策」行、差异回设置页，各有原位）；②待办块加副标题交代事实源；③保留
  backlog / 待复核 / 就绪三组。host `model/todos.js` 只留任务投影（`buildProjectTodos({ taskList })`，`counts` 从 5 键收窄为
  `todo` / `review` / `ready`，删 `planWriteCountOf` / `decisionItemsOf`），`todosOf(target)` 不再吃 status / plan，
  `GET /projects/item` 的 `todos` 形状随之收窄（**不新增路由**）；client `normalizeProjectTodos` 只认 `kind: 'task'`（旧 host
  多给的 decision / diff 条目直接丢弃）、空态与 badge title 改为「本项目任务」口径，theme 新增 `.vibe-ws-block-sub` 副标题样式。
  缺 tasks 读面 / 读失败时待办为空（不再拿决策 / 差异兜底），状态块与设置页照常。host 137 / client 184 项断言，
  `pnpm check` 全绿；**实机需重启该 profile 的 GUI**（host 读面形状变了）。
- **v0.26.0**（2026-11-06）：**按项目分配 MCP（会话级工具可见性过滤，`R-34` / [提案 0034](docs/changes/0034-mcp-management.md)）**。
  工作台「设置」页新增「MCP（本项目）」区块：列出宿主 profile 里的全局 MCP 行（脱敏只给 serverName / transport / 目标），
  勾选本项目允许的 server → 保存到项目内 `.vibe-studio/mcp.json`（schema 1，只存 serverName 白名单，不含连接参数与密钥）。
  会话侧：`agent/created` 时按 `cwd` 找到被管理项目（锚点 `vibe-studio.json`），用 `ctx.tools.restrict({ deny })` 把不在白名单里的
  `mcp__*` 工具从该 agent 的可见性里摘掉，并用 `ctx.tools.guard()` 按 `server` 参数限制 `mcp-resources` 三个工具；缺文件 = 不限制
  （零行为变化），`enabled: []` = 全部屏蔽，改动对之后新建的会话生效（进行中的会话保持创建时的快照）。host 新增 `model/mcp.js` /
  `controller/agent-mcp.js` 与写路由 `POST /projects/operations/mcp`，`GET /projects/item` 增量返回 `mcp`（不新增读路由）；
  零新增依赖、不写 profile、不接管连接（全局 MCP 仍全部连上，只收窄模型可见工具）。host 137 / client 184 项断言，`pnpm check` 全绿；
  **实机需重启该 profile 的 GUI**（host 加了 `agent/created` 监听与写路由）。
- **v0.25.2**（2026-11-06）：**左栏入口图标去掉选中加粗**（用户反馈「优化一下这个侧边栏 logo 的选中样式，当前选中的时候 logo 会加粗，把这个加粗去掉，和 dsh 其他的图标保持一致」）。
  左栏「工作台」「任务」两个入口的自绘图标原先按宿主传入的 `active` 把 `stroke-width` 从 1.3 提到 1.7——选中时反而比宿主自己的
  左栏图标（`dsw-icon-*-outline-regular`，16 viewBox / stroke 1）粗一档；现固定 `stroke-width: 1`（与宿主同 viewBox、同笔触），
  选中态只由宿主改颜色；`active` 仍随宿主传入（`data-active` 保留，便于调试与断言），但不再参与笔触计算。
  纯 client 样式变更：host / 路由 / 数据面零改动，client 探针补「选中 / 未选中笔触一致」断言。**刷新页面即可**。
- **v0.25.1**（2026-11-06）：**待办条目边框加深一档**（用户反馈「待办样式太淡了，看的不是很明显，边框颜色加深一点点」）。
  `.vibe-ws-todo` 边框由 `--dsw-alias-border-l1`（深色 fallback `#ffffff0f`）改为 `--dsw-alias-border-l2`（`#ffffff24`），
  浅色 / 深色主题都跟宿主变量走；纯样式变更，功能 / 契约 / 数据形状不变。**刷新页面即可**。
- **v0.25.0**（2026-11-06）：**工作台「＋ 新建待办」快捷录入（绑定当前项目）**（[0033](docs/changes/0033-todo-quick-add.md)，R-33 / 路径 A + 默认值）。
  用户「给这个待办卡片添加一个按钮，用来创建新待办，自动绑定当前项目」。
  ①待办块头新增「＋ 新建待办」：就地录标题（回车 / 保存）→ 经组合根注入的 `onCreateTodo` 建一张 **backlog 任务**
  （复用 tasks 能力 create：`statusGroup:'backlog'` + `projectPath = 当前项目绝对路径` + `clientToken` 幂等）→ 成功后重拉详情、
  新待办立刻出现；②host 待办聚合增补 backlog 来源（`kind:'task'` / `statusGroup:'backlog'`），排序 backlog → 待复核 → 就绪 →
  决策 → 差异，`counts.todo` 为增量字段；backlog 只展示前 20 条（`hidden` 交代剩余，视图提示去任务面板）；
  ③新建待办**不会自动派给 DSH**（backlog 不进派单队列，D28 不变）；写的是本机任务库（D27），不写项目目录、不新增路由 / 存储；
  ④探针：host 聚合（backlog 进清单 / 上限 / 软删与完成态过滤）+ client（按钮 / 空标题不发请求 / POST 形状 / 成功重拉 /
  失败保留表单 / 超出上限提示）。**实机需重启该 profile 的 GUI**（host 待办聚合口径改了；只刷新页面会拿到旧读面）。
- **v0.24.1**（2026-11-06）：**工作台布局修订：待办移到右栏、插件事实收进设置页**（用户指定，纯 client View 排版，
  host / 路由 / 数据面零改动）。用户原话：「把红框的待办放到蓝框位置，然后原本蓝框位置的内容收到设置页面里面去」。
  ①工作台主页上排两栏改为左「项目状态（AI 维护）」+ 右「待办」——待办不再是下方整宽区块，与状态同排直接可见；
  ②原右栏「插件事实」（manifest 元信息：项目 id / 显示名称 / 模板 / 绝对路径 / 状态 / 创建时间 / 技能 / git /
  manifest 版本）整块移入「设置」页，放在「补齐差异」上方；③待办内容 / 排序 / 来源徽标不变（仍由 host
  `model/todos.js` 一处聚合）；设置页仍是全局入口（没选中项目时给提示、不发详情请求），只读口径 / 缺字段「—」/
  未纳管提示不变；④探针同步调整：主页不再断言插件事实、设置页断言事实。**刷新页面即可**。
- **v0.24.0**（2026-11-06）：**纳管内容冲突提示与覆盖授权**（[0031](docs/changes/0031-conflict-overwrite.md)，R-31 / D35）。
  此前计划只判「存在」不读内容：同名但内容不同（含空文件）一律显示「跳过」，用户看不到冲突、也没有覆盖入口。
  ①`plan` 对同名且已存在的文件做只读比对——`lstat` 判类型，普通文件（≤1 MiB）读内容算 sha256，
  符号链接 / 目录标 `writable:false` 永不覆盖；事实拆成「内容一致（skip）/ 内容不一致（conflict）/ 非普通文件」；
  ②纳管预览新增「内容不一致（K）」区块：逐项勾选、默认不勾、不可覆盖项禁用，「确认补齐」文案随选择变化；
  设置页只读差异同步标出冲突数量与去处；③`apply` 新增可选 `overwrite: string[]` 白名单——服务端校验必须命中
  当前冲突集（否则 400 `INVALID_INPUT`），写前再核对现有内容哈希，对不上即跳过并警告（不覆盖用户没见过的内容）；
  ④摘要纳入冲突文件现有内容哈希（预览后文件被改，哪怕改成同大小，仍 `PLAN_STALE`）；⑤默认零覆盖与既有行为
  逐字一致（不传 `overwrite` = 现状），完成态与交接文案只在真的覆盖过时显示「（其中覆盖 K 个）」。
  host 120 项 / client 169 项断言，`pnpm check` 全绿。
- **v0.23.8**（2026-11-06）：**修复：纳管页填了「显示名称」就必然执行失败（`PLAN_STALE`）**（[0030](docs/changes/0030-adopt-preview-display-name.md)，R-30）。
  用户截图：对已有的 Obsidian 插件项目点「确认补齐」→「纳管失败：目标目录或模板已变化，计划已过期」，日志区 `(暂无日志)`。
  根因是预览与执行的入参本来就不一样：预览 `GET /projects/item` 只带 `path / template / skills / mergeManifest`，
  `apply` 还带 `displayName`；目标目录没有 `vibe-studio.json` 时显示名称会进模板渲染与 manifest 内容哈希 → 计入计划摘要，
  于是预览摘要（显示名称 = 目录名）与执行重算的摘要（= 用户填的名字）必然不同，**填了就 100% `PLAN_STALE`**；
  校验发生在起任务前的同步预检里，所以没有任务、日志区也是空的。不填显示名称则一切正常——这也是探针一直没抓到的原因。
  ①`GET /projects/item` 增加只读查询参数 `displayName`（D20「预览与执行同一份输入」的口径补漏，路由仍 5 条）；
  ②client `fetchProjectDetail` 与纳管 `runScan` 透传表单值，预览与执行入参逐项对齐；
  ③预览里的「显示名称」终于等于用户填的内容；④摘要算法与 `PLAN_STALE` 护栏**不动**（目录 / 模板真的变了仍会拦）。
  探针补「同参数可直接 apply」与「预览不带而执行带仍 409」。**实机需重启该 profile 的 GUI**（host 改了读面）。

- **v0.23.7**（2026-11-05）：**修复：工作台把「manifest 未声明」误报成「技能没安装」**（[0029](docs/changes/0029-project-skill-install-state.md)，R-28 修正）。
  用户截图指出：项目里 `.agents/skills/project-status` 明明已经装好、状态库也一直由它维护，
  工作台却提示「项目里还没有 project-status 技能（内容资产），状态库暂时没人维护」，还给了无用的「补齐技能」入口。
  根因是 v0.19.0 用 `manifest.skills` 的**声明**反推**安装**——副本可以手工补齐（本仓演示项目就是），两者不是一回事。
  ①host `model/skills.js` 新增 `detectInstalledSkills`：按模板 `skills.dir` 落点里的 `SKILL.md` 发现已安装副本
  （目录不存在 = 没装、读失败给 error、上限 100）；②`GET /projects/item` **增量返回** `skillsState: { dir, installed, error }`
  （不新增路由，沿用 D16 / D20 / D24 / D30）；③client **只认 host 的扫描结论**：确实没有副本才提示，
  扫描失败 / 未纳管 / 旧 host 缺字段一律按「未知」不提示（宁可少提示，也不误报）；
  ④演示项目的 `vibe-studio.json` 声明与副本对齐（`skills: ["project-modules","project-status"]`）。
  host 105 → **106** / client 160 → **161** 断言。**实机需重启该 profile 的 GUI**（host 改了读面）。
- **v0.23.6**（2026-11-05）：**功能图页视觉修订：详情卡固定底部可收起 + 设置入口只留看板页**（用户指定，不改数据面）。
  ①功能图页改成 `vibe-mod-shell` 的上下两段：上段 `.vibe-root` 仍是唯一滚动层（v0.23.5 约束不变），
  下段 `.vibe-mod-dock` 是**滚动层之外的兄弟节点**——看板上下滚动时，选中单元的详情
  （降级边界 / 硬约束 / 依赖 / 导出 / 别名）固定停在面板底部；②详情卡右上角加**收起 / 展开**按钮
  （`chevron-down` / `chevron-up`，收起后只留一行标题；展开后详情区自身超过 30vh 再滚），
  只影响展示、不重新请求；③工作台面板的「设置」入口改为**只在看板页显示**：`StudioFrame` 把
  `settings: page === PAGE_HOME` 传给 `PanelShell`，创建 / 纳管 / 项目工作台 / 功能图 / 设置页都不再出现；
  ④探针补结构断言：底部详情卡在滚动层之外、收起 / 展开、设置入口随页面出现 / 消失。
  client 159 → **160** 断言。**刷新页面即可**。
- **v0.23.5**（2026-11-05）：**修复：功能图页不能上下滚，下方卡片看不到**（[0028](docs/changes/0028-project-module-graph.md) 实施缺陷，第三个装配点）。
  其他五页的根都是 `div.vibe-root > div.vibe-page`，`vibe-root` 才是 `overflow: hidden auto` +
  `flex: 1 1 auto; min-height: 0` 的**滚动层**（面板外壳自己不滚）；功能图页只返回了 `div.vibe-page`，
  内容一超高就被外壳裁掉 —— 既没有滚动条，下面的分组 / 选中详情 / 未登记清单也永远露不出来。
  ①补上 `.vibe-root` 外壳（顺带补 `.vibe-body` 间距，与工作台同构）；②探针补**根节点结构**断言：
  `renderPage(PAGE_MODULES)` / `(PAGE_WORKSPACE)` 的首个节点的 className 必须含 `vibe-root`；
  ③台账 `projects-client-views` 的 guard 加写「页面根必须是滚动容器」。client 158 → **159** 断言。**刷新页面即可**。
- **v0.23.4**（2026-11-05）：**修复：工作台的「功能图」按钮点了没反应**（[0028](docs/changes/0028-project-module-graph.md) 实施缺陷，与 v0.23.3 同源）。
  `modules` 数据已经能拿到了、按钮也渲染出来了，但 `pages.js`（page id → 渲染的映射层）**没把 `onModules`
  中转给 `WorkspacePanel`** —— `onClick` 是 `undefined`，点下去静默无反应。
  ①`pages.js` 补上中转，并在文件头写死**接线纪律**：组合根 `pageProps` 新增的字段必须在这一层显式传下去；
  ②探针补**页面注册表路径**的断言（`renderPage(PAGE_WORKSPACE)` → 点入口 → 断言切页、
  `renderPage(PAGE_MODULES)` → 点返回 → 断言回工作台），此前都是直接渲染组件，正好绕开这一层；
  ③台账 `projects-client-pages` 补 `updatedIn` 与这条 guard。client 157 → **158** 断言。**刷新页面即可**。
- **v0.23.3**（2026-11-05）：**修复：工作台「功能图」入口永远显示「未登记」**（[0028](docs/changes/0028-project-module-graph.md) 实施缺陷）。
  client Model 的详情归一化是**字段白名单**：v0.23.1 加了 `modules` / `modulesError` 读面，却没在
  `normalizeProjectDetail` 里把它们挑出来——host 明明返回了 33 条单元，视图永远拿到 `null`。
  ①新增 `normalizeProjectModules`（白名单 + 类型兜底：`units` 非数组按未登记、空数组按空台账）；
  ②`normalizeProjectDetail` 带出这两个字段；③补**回归断言**：从 host 原始载荷走一遍
  `normalizeProjectDetail → WorkspacePanel`，断言入口转 ready（原来只喂 detail 夹具，正好绕过这条链路）。
  只改 client 产物：**刷新页面即可**，host 无需重启。client 156 → **157** 断言。
  顺带把 `--emit-project` 的 `updatedAt` 从 committer 时间改成 **author 时间**（`%aI`）：
  `git commit --amend` 会刷新 committer 时间，否则派生物每次 amend 后又脏一次、永远追不平。
- **v0.23.2**（2026-11-05）：**功能台账的 exclude 契约 + 本仓纳为演示项目**（[0028](docs/changes/0028-project-module-graph.md) 段后补）。
  ①项目台账新增**可选 `exclude`**（与 `owns` 同一套写法）：声明「不算功能代码」的路径（内容资产 / 生成物 / vendored 代码），
  既不进覆盖率分母也不进未登记清单——否则模板里的 `.mjs/.ts` 会把覆盖率压得像 bug；
  ②扫描跳过目录补 `lib`（构建产物，与 dist / build 同类）；
  ③`build-modules.mjs` 新增 `--emit-project`（唯一写盘路径，默认仍只读）：把插件台账**投影**成
  `.vibe-studio/modules.json`，`updatedAt` / `revision` 取 git 保证同一源码派生逐字节一致；
  ④**本仓自己纳为演示项目**：根目录加 `vibe-studio.json` + `.vibe-studio/{status,modules}.json`，
  工作台与功能图页有了一个真实（且非玩具）的样例：**33 个单元 / 89 个代码文件 / 覆盖率 93%**，
  未登记的 6 个正好是 `scripts/*.mjs`（门禁脚本，故意不排除，留作「未登记文件」的真实样例）。
  host 104 → **105** 断言。**实机需重启该 profile 的 GUI**。
- **v0.23.1**（2026-11-05）：**项目功能图 · 段二（渲染）**（[0028](docs/changes/0028-project-module-graph.md)，
  `R-29` 后半，至此 `R-29` 完成）。工作台主页新增「功能图 · N 个单元 · 覆盖率 X%」入口 → 二级页 `modules`：
  按 **side（host → client）→ capability** 分栏分组、组内按 `role` 排序（entry / service 在前，ui 在后）；
  单元卡显示 `whenToUse` + 徽标（角色 / stub）+ **被依赖 N**（不画连线，提案 Q2 = A）；点卡看降级边界 /
  硬约束 / 依赖 / 导出。顶部统计条（单元 / 依赖 / stub）+ **覆盖率** + 新鲜度（超 14 天标「可能过期」，
  与状态库同口径）；页尾列**未覆盖文件**与台账小问题（`dependsOn` 悬空等）。
  三态齐全：未初始化（教跑技能 `project-modules`，不报错）/ 坏文件（只给 `modulesError` + 修法）/
  正常；读取失败与工作台共用同一套错误态。`kernel/ui.js` 新增 `graph` 图标。client 探针 146 → **156** 断言；
  **实机需重启该 profile 的 GUI** 才能看到功能图页。
- **v0.23.0**（2026-11-05）：**项目功能图 · 段一（数据面 + 内容资产技能）**（[0028](docs/changes/0028-project-module-graph.md)，
  `R-29` 前半）。项目内新增 `.vibe-studio/modules.json`（`schema: 1`：功能单元 / `whenToUse` / 依赖 / `owns`），
  由技能 **`project-modules`** 维护、**插件只读**（D30 同模式，两个模板都适用）；`GET /projects/item`
  **增量返回** `modules` / `modulesError`（不新增路由），沿用同一条降级语义——缺文件 = 未初始化（不是错误）、
  坏文件 / 不支持的 schema 只给人话错误、单条单元非法只跳过那条、`dependsOn` 悬空只提示。
  **只读覆盖率**（提案 Q1 = B）：host 扫项目目录里的代码文件，按 `owns`（`dir/**` / `dir/*.js` / 精确路径）
  与 `entry` 匹配，回「多少文件还没归到功能单元」——扫描不跟随符号链接、跳过依赖 / 产物目录、
  上限 3000 文件 / 深度 10（超限 `truncated` 降级）、未覆盖清单最多 30 条，且**覆盖率不参与任何判定**。
  台账不参与「是否被管理」（锚点仍是 `vibe-studio.json`）。host 探针 96 → **104** 断言；
  台账 33 条单元 / 81 文件。段二（功能图页面）待做；**实机需重启该 profile 的 GUI 后 curl 验新字段**。
- **v0.22.0**（2026-11-05）：**文档闸门级 3**（[0027](docs/changes/0027-doc-gate-level-3.md)，
  工程底座、不占 `R` 号、**零运行行为变更、无需重启 GUI**）。把三处「只能靠自觉」变成数字：
  ①**豁免留痕**——`--allow` 必须带理由（`--allow=<理由>`），且「只改源码没同步文档」的提交必须在
  commit message 里带 `allow=<理由>`（回溯审计，自举基线，不用硬编码 sha）；
  ②**台账检索自测**——新增零依赖 `scripts/eval-modules.mjs` + `docs/modules/retrieval.json`（24 条用例，
  query 写成"一句真实的活"），按 `whenToUse` / `keywords` / `exports` / `id` 加权 + 角色权重排序，
  输出 hit@1 / hit@3，**低于基线即红（棘轮）**；实测 hit@1 **24/24**，过程中还揪出两处 `whenToUse`
  措辞缺口（`store-paths` 没写"数据目录"、`tasks-client-views` 没写"派单进度条 / 暂停按钮"）；
  ③**详解覆盖棘轮**——`detail` 指向的 md 必须存在，条数不得低于基线（当前 3）。
- **v0.21.0**（2026-11-05）：**文档闸门级 2 + 头部流水迁移**（[0026](docs/changes/0026-doc-gate-level-2.md)，
  工程底座、不占 `R` 号、**零运行行为变更、无需重启 GUI**）。`pnpm check` 从「七环 / 五检」升到**八件事**：
  ①**提案状态一致**（每个提案必须登记在 `docs/changes/README.md`，且 frontmatter 的 `status` 与索引行一致）；
  ②**能力精确配对**（改了 `src/{host,client}/capabilities/<能力>/**` → 台账里该能力的条目必须同变更变化，
  至少 bump `updatedIn`，堵住"碰一下 README 就绿"）；③**易变计数禁令**（断言条数 / 台账条数只属于脚本输出，
  只有 README「版本历史」可写历史数字）；+ 台账侧三条不变量（`entry` 必须在 `owns` 内、`constraints`
  只能引用 mainline 里真实存在的 `INV-n` / `Dn`、`level: full` 必须带 `exports` + `keywords≥2` + `updatedIn`）。
  **头部流水一次性迁移**：`AGENTS.md` 26 → 0 行、`mainline.md` 14 → 1、`structure.md` 21 → 1、`roadmap.md` 38 → 3
  （净 **-205 行**），四份预算统一下调到目标 5 行——版本历史此后只写在本文「版本历史」一处。
- **v0.20.0**（2026-11-05）：**开发循环第二步：功能台账与文档闸门级 1**（[0025](docs/changes/0025-module-ledger-and-doc-gates.md)，
  工程底座、不占 `R` 号、**零运行行为变更**）。新增 `docs/modules/index.json`（`schema: 1`，27 条功能单元：
  `whenToUse` 写成"什么时候用"、`role` 排序、`constraints` 红线、`owns` 归属）+ 4 条 full 详解
  （`session-bridge` / `page-registry` / `task-store` 等高频条目）+ `scripts/build-modules.mjs`：
  **`src/**/*.js` 每个文件必须恰好被一条单元覆盖，漏登记即 `pnpm check` 变红**（承重，非装饰），
  `--json` 供渲染 / 工具消费；闸门级 1 新增**头部版本流水棘轮**（mainline / structure / roadmap 只许持平或下降，
  目标 5 行，版本历史统一进本文「版本历史」）。级 2（能力精确配对 / 断言计数单一化）按提案 §4.2 暂缓。
  配套：开发循环三技能（`vibe-studio-modules` / `ship` / `docs`）+ 设计定稿 [`docs/dev-loop-skills.md`](docs/dev-loop-skills.md)（`D31`）。
  host / client / 路由 / 存储零改动，**无需重启 GUI**；`pnpm check` 全绿（host 96 / client 146 项断言不变）。
- **v0.19.2**（2026-11-05）：**补齐差异移入设置页（R-28 修正 2）**——用户截图指定「将补齐差异这个模块移到设置按钮
  点开的页面里面，不要在外面展示」→ 写 [0024](docs/changes/0024-settings-page-diff.md)（路径 A / B / C 对比）并按 A 实施。
  client：面板左下角「设置」按钮从 v0.14.0 的占位变成真入口（`PanelSettingsButton` 接 `onClick`，缺省空实现），
  点击切到 `settings` 设置页；主页删掉「补齐差异」区块与 `diffSummaryTextOf`，`WorkspaceDiffPanel` →
  `WorkspaceSettingsPanel`（标题「设置」：无项目时提示「先在项目卡打开项目」且不发请求；有项目时显示最近选中项目的
  只读补齐差异 + 「去纳管子页补齐」，可刷新 / 返回工作台）；两页共用同一份 detail，切页不重复请求。
  host / 路由 / 状态库 / 待办口径 / 任务契约零改动；host 探针 **96** 项不变、client 探针 **146** 项，`pnpm check` 全绿。
  **实机需用户重启该 profile 的 GUI 后按提案 §8 验收。**
- **v0.19.1**（2026-11-05）：**工作台去掉页内 tab（R-28 修正）**——用户截图指定「工作台不要用这个 tab 分，
  只有一个主页，然后其他的内容由按钮点击跳转，待办直接显示在主页」→ 写 [0023](docs/changes/0023-workspace-single-page.md)
  （路径 A / B / C 对比）并按路径 A 实施。
  client：`workspace-panel.js` 去掉 `WORKSPACE_TABS` / `WorkspaceTabs`，`WorkspacePanel` 改为单页
  （状态 / 事实两栏 → 待办直接铺开 → 差异摘要 + 「查看差异」按钮）；新增 `WorkspaceDiffPanel` 作为
  `workspace-diff` 子页（返回工作台 / 刷新 / 去纳管子页补齐）；两页共用同一个 `useProjectDetail`，
  切页不重复请求；`theme.js` 删 tab 样式、加区块标题 / 差异摘要样式；`app.js` 加 `goWorkspaceDiff` / `backToWorkspace`。
  host / 路由 / 状态库 / 待办口径 / 任务契约零改动；host 探针 **96** 项不变、client 探针 **145** 项（断言重排），
  `pnpm check` 全绿。**实机需用户重启该 profile 的 GUI 后按提案 §8 验收。**
- **v0.19.0**（2026-11-05）：**项目工作台（R-28）**——用户讨论「由 AI 维护一个数据库、插件读取显示 + 统一待办清单 + 差异收进子页」→
  写 [0022](docs/changes/0022-project-workspace.md)（路径 A / B / C / D 对比），用户「开工」后按路径 A + §9 默认值实施。
  host：新增 `model/status.js`（只读解析项目内 `.vibe-studio/status.json`，逐字段归一化，坏文件只给 `statusError`）与
  `model/todos.js`（待办单一聚合：任务待复核 / 就绪 + 差异 + 未决决策，固定排序）；`GET /projects/item` 增量返回
  `status` / `statusError` / `todos` / `todosError`（**不新增路由**，projects 仍 6 + alias 4）；任务读面由组合根注入
  `readTasks`（projects 不 import tasks 目录），缺 / 读失败时只降级任务项。
  assets：新增内置技能 `project-status`（状态库契约 + 写入纪律，两个模板都适用）。
  client：页面 id `detail` → `workspace`，`DetailPanel` → `WorkspacePanel`（页内三 tab + 状态块 + 待办清单 + 差异区），
  `model/project-status.js` 只做展示口径（健康度徽标 / 相对时间 / 新鲜度 / 待办文案），纳管向导新增 `prefill`，
  创建页默认勾选 `project-status`（技能目录里有时才预选）。
  `scripts/probe-host.mjs` 88 → **96** 项、`scripts/probe-client.mjs` 139 → **145** 项，`pnpm check` 全绿。
  **实机需用户重启该 profile 的 GUI 后按提案 §8 验收。**
- **v0.18.0**（2026-11-05）：**任务独立左栏入口（R-27）**——用户讨论项目工作台时指定「把任务页面搬到左侧边栏，工作台只保留项目相关内容」→
  写 [0021](docs/changes/0021-task-panel-sidebar.md)（路径 A / B / C 对比），用户「按默认」后实施。
  client 新增第二对座位：左栏 `sidebar.panellist` 入口 `vibe-studio-tasks` + 同名 `main` 面板，工作台保留 `vibe-studio`；
  `TasksPanel` 作为独立装配根（项目清单经 `useDashboard` 读 `GET /projects`、`openSession` 复用 uiWorkspace 适配），
  任务看板内容 / 请求 / 存储零改动。能力注册表新增 `panel` 字段与 `capabilitiesForPanel`，`CapabilityNav` 在单能力面板隐藏；
  抽出 `PanelShell`（工作台带设置占位、任务面板不带）；新增任务入口图标。host / 路由 / 存储 / 派单零改动。
  `scripts/probe-client.mjs` 138 → **139** 项（双面板座位 / 能力过滤 / 任务面板独立与设置隔离），`pnpm check` 全绿。
  **实机需用户重启该 profile 的 GUI 后按提案 §8 验收。**
- **v0.17.0**（2026-11-05）：**任务自动派单与复核回流（R-26）**——用户讨论「插件监测就绪 / 进行中的内容，
  运行中的会话数未超设定值（默认 3）就把任务交给新会话、执行完转待复核由人确认」→ 写
  [0020](docs/changes/0020-task-auto-dispatch.md)（路径 A：host 调度器），用户「按你默认的来」后实施。
  host 新增 `kernel/session.js`（会话桥：create + prompt + list + 会话事件订阅；R-11 交接改为薄封装）与
  `tasks/controller/dispatcher.js`（就绪队列 / 并发上限 / 同项目互斥 / 失败退避 / 暂停 / 30s 对账 / 事件回流）、
  `tasks/controller/tracker.js`、`tasks/model/task-brief.js` 与 `applyTaskDispatch` / `applyTaskReview`；
  tasks 路由 7 → **9**（`handoff` / `dispatch`），`list` 增量 `dispatch` 元信息；新增 7 个错误码；
  `Config` 增 `autoDispatch`（默认开）/ `maxRunningSessions`（1..10，默认 3，volatile 即时生效）。
  完成判定 = 该会话首个 `turn/end`（`api-session/status` 兜底 + `list()` 对账补偿），任务自动转「待复核」并记
  `reason.kind`；「已完成」仍由人工确认；INV-5 增「任务库自动化」例外（D28）。client 增页头派单条 / 暂停 /
  「已派单」标记 / 抽屉派单与会话小节 / 5s 轮询（`document.hidden` 跳过）/ 派单错误码提示。
  **零数据迁移**（复用预留的 `sessionIds`，`schema` 仍 1）。`scripts/probe-host.mjs` 73 → **88** 项、
  `scripts/probe-client.mjs` 124 → **138** 项，`pnpm check` 全绿。**实机需用户重启该 profile 的 GUI 后按提案 §8.4 验收。**
- **v0.16.2**（2026-11-05）：**任务卡拖拽改状态（R-22 交互修正）**——用户截图指定「去掉红框的下拉框，改成直接通过拖动实现修改状态」，
  按 [0019](docs/changes/0019-task-drag-and-drop.md) 路径 A 实施：卡片去掉 `vibe-task-move` 状态下拉、整卡 `draggable`，
  列作为放置目标（dragover / drop 高亮），板级持 `draggingId` / `dragOverColumn`，drop 复用既有 `move`（带 revision，409 自动重拉）；
  抽屉里的「状态」下拉保留为键盘 / 无障碍入口。纯 client 交互变更，host / 存储 / 路由 / 数据结构零改动。
  `scripts/probe-client.mjs` 123 → **124** 项（拖拽事件模拟覆盖 move / 409 / 写失败），`pnpm check` 全绿。
  **实机需用户重启该 profile 的 GUI 后验证拖拽手感与高亮。**
- **v0.16.1**（2026-11-05）：**任务看板拉满可用高度（R-22 布局修正）**——用户截图指定「把看板（红框）拉长到蓝框」，
  按 [0018](docs/changes/0018-task-board-fill-height.md) 路径 A 实施：任务页改为 flex 高度链（`vibe-root` → `vibe-page` →
  `vibe-body` → `vibe-board`），列等高拉伸、列内新增 `vibe-board-col-body` 独立滚动，看板下缘贴近面板内容区底部
  （设置按钮上方）；纯布局变更，host 零改动、projects 四页零改动。`scripts/probe-client.mjs` 122 → **123** 项
  （列内容区 / 布局锚点），`pnpm check` 全绿。**实机需用户重启该 profile 的 GUI 后看效果。**
- **v0.16.0**（2026-11-05）：**任务看板 P1（R-22，第一个新能力）**——用户「开始实施」，按 [0017](docs/changes/0017-task-board-p1.md)
  路径 A + A1 + §9 默认值实施。host 新增 `src/host/capabilities/tasks/**`（Task / Activity 领域模型、本地 JSON 分域存储
  `<DSH_HOME>/storages/dsh-vibe-studio/tasks/tasks.v1.json`（原子写 / 坏文件备份 / mtime 并发防护 / 写链串行）、
  7 条 canonical 路由（list / item / create / update / move / delete / restore，无 alias）、活动审计上限 2000、软删除 + 恢复、
  revision 冲突 409）；`kernel/store.js` 增 `domainPathOf`、`kernel/paths.js` 收编绝对路径校验、`kernel/http.js` 增
  `TASK_REVISION_CONFLICT` / `STORE_STALE` / `STORE_UNAVAILABLE`；任务 CRUD 是同步短写、**不进 job 表**（D27）。
  client 新增 `capabilities/tasks/**`（看板 / 列 / 卡片 / 列内草稿 / 筛选 / 详情抽屉）与 kernel 共享层
  `capabilities.js`（能力导航）/ `theme.js`（单标签样式注入 + 基础块）/ `ui.js`（通用组件上移），工作台壳顶新增
  「项目 / 任务」能力导航；projects 四页行为 / 数据形状 / 路由不变。`scripts/probe-host.mjs` 61 → **73** 项、
  `scripts/probe-client.mjs` 96 → **122** 项，`pnpm check` 全绿。**实机验收需用户重启该 profile 的 GUI 后按提案 §8.4 走一遍。**
- **v0.15.0**（2026-11-05）：**R-21 内核接缝（路径 B）**——用户选定路径 B 后按 [0016](docs/changes/0016-capability-kernel-p0.md) 实施：
  目录改为 **kernel + capabilities 纵切**（host：`src/host/kernel/**` + `src/host/capabilities/projects/**`；
  client：`src/client/kernel/**` + `src/client/capabilities/projects/**`，页面走 kernel 页面注册表，组合根不再有 if/else 链）；
  新增 **canonical 路由** `/dsh-vibe-studio/projects/...`（`/projects`、`/projects/item`、`/projects/operations/plan|apply`、
  `/projects/jobs`、`/projects/jobs/cancel`），**旧 5 条插件级 URL 作 alias 长期保留**；operation 注册表替代 `action/kind` 联合，
  `jobId` 带能力前缀（`projects:plan-<uuid>`）；按默认不做存储分域 / 配置嵌套 / events·session 空模块（提案 §4.2.5）。
  **行为零变化**：面板 UI / 数据形状 / 配置 / 存储路径不变。`scripts/probe-host.mjs` 54 → **61** 项（canonical / alias parity、
  operation 注册表、jobId 前缀），`scripts/probe-client.mjs` 94 → **96** 项（页面注册表），`pnpm check` 全绿。
  **实机验收需用户重启该 profile 的 GUI 后按提案 §8 走一遍。**
- **v0.14.0**（2026-11-05）：**入口合并 + 面板左下角设置占位（R-20）**——用户指定「将 新建项目、纳管已有项目
  两个按钮合并为一个 新建项目按钮，然后在左下角加一个设置按钮（暂时只是占位，不添加内容）」，
  并用截图圈定「左下角」= **工作台面板内容区左下角**；按 AGENTS.md §2 第 9 条豁免项直接实施，提案见
  [0015](docs/changes/0015-merged-entry-and-settings-placeholder.md)。主页页头与空态都只保留一个
  **新建项目**按钮；创建子页 / 纳管子页页头新增**模式切换**（「新建项目 | 纳管已有项目」），
  纳管能力仍一键可达（切页即重置对应向导，两套向导本体不变）。组合根新增 `StudioFrame` 外壳
  （`.vibe-shell` 撑满 main 列），把**设置**占位按钮绝对定位在面板内容区左下角：齿轮 + 「设置」、
  四个子页常驻、不随内容滚动，**点击不打开任何内容**（不读写配置、不新增路由、不占宿主座位）。
  **host 零改动**（路由仍 5 条、数据形状不变）；client 新增 `PageSwitch` / `PanelSettingsButton` /
  `StudioFrame` 与 `.vibe-switch*` / `.vibe-settings-*` 样式（全部走 DSH 设计令牌），
  `app.js` 改为四页统一套外壳并互传 `onAdopt` / `onCreate`；
  `scripts/probe-client.mjs` 90 → **94** 项（主页按钮清单 / 面板左下角占位 / 子页保留占位 / 模式切换来回），
  host 54 项不变，`pnpm check` 全绿。**实机验收需用户重启该 profile 的 GUI 后按提案 §8 走一遍。**
- **v0.13.0**（2026-11-05）：**项目详情子页（R-12）**——主页项目卡改为可点（鼠标 / Enter / 空格）→
  面板内「项目详情」子页：manifest 元信息（id / 显示名 / 模板 / 绝对路径 / 状态 / 创建时间 / 技能 / git 与 hook / schema）+
  **只读**补齐差异预览（复用 `GET /project?path=` 的 adopt 计划：补齐 / 跳过统计、文件树、manifest 与 git 动作、
  计划摘要、警告）；「刷新」重新只读拉取，「去纳管子页补齐」只预填路径并切页，「返回看板」回主页。
  **host 零改动**（路由仍 5 条、`GET /project` 形状不变、详情页不写盘，写盘仍在纳管子页确认补齐）。
  新增 client `model/project-detail.js`（详情归一化从 `adopt-form.js` 迁出并扩展 manifest 字段）、
  `viewmodel/use-project-detail.js`、`view/detail-panel.js`；`ProjectCard` 整卡可点；`app.js` 加 `PAGE_DETAIL` 分支。
  读取失败给错误态 + 重试；plan 不可用（目录在扫描目录之外等）时展示 host warning、元信息仍可读。
  `scripts/probe-client.mjs` 82 → **90** 项（第 21 节），host 54 项不变，`pnpm check` 全绿。
  提案 [0014](docs/changes/0014-project-detail-page.md)；**实机验收需用户重启该 profile 的 GUI 后按提案 §8 走一遍。**
- **v0.12.0**（2026-11-05）：**会话交接（R-11）**——执行结束后由 host 建绑定项目目录的独立 DSH 会话并投递
  结构化交接，客户端成功后自动跳转（提案 [0013](docs/changes/0013-session-handover.md)，路径 A + §9 默认值）。
  host 侧：新增 `src/host/model/handover.js`（成功 / 失败交接文案，纯函数）与
  `src/host/controller/session-handover.js`（`ctx.sessionController.create({ cwd })` + `prompt`，15s 超时，
  异常 / 缺服务一律降级为 `handover.delivered=false`，**不改判任务终态**）；`operations.run` 在 apply 成功 / 失败
  收尾各投递一次，`job-table` 的 `state` 增加只读 `handover` 字段，`applyPlan` 收集 git 原始 stderr 诊断。
  client 侧：新增 `src/client/model/handover.js`，两个向导在终态自动调 `ctx.uiWorkspace.openSession`
  （只跳一次），完成 / 失败态显示交接提示与「打开交接会话」按钮；`dsh.client.inject` 增
  `@deepseek-ai/dsh-client-ui-workspace`。`plan` / 取消不交接；缺 `uiWorkspace` 时显示兜底文案。
  `scripts/probe-host.mjs` 54 项（+6）、`scripts/probe-client.mjs` 82 项（+4）断言，`pnpm check` 全绿。
  **实机验收需用户重启该 profile 的 GUI 后按提案 0013 §8 走一遍。**
- **v0.11.2**（2026-11-04）：**主页副标题改为 vibe coding 项目**（R-19；用户指定「把下面的 DSH 插件 /
  Obsidian 插件项目 这些字改成 vibe coding 项目」，按 AGENTS.md §2 第 9 条豁免项直接实施，提案见
  [docs/changes/0012](docs/changes/0012-subtitle-vibe-coding.md)）。`src/client/view/dashboard-panel.js` 的
  `p.vibe-subtitle` 改为「看见、创建、纳管由 Vibe Studio 管理的 **vibe coding 项目**。」——页头不再把工作台
  能力窄化成两类模板（模板清单 / 下拉、卡片、空态、创建 / 纳管子页文案均不变，能力事实以模板下拉为准）。
  纯文案变更：host 48 / client 78 项断言不变（副标题不是断言对象），`pnpm check` 全绿。
  **实机看主页副标题即见（需重启该 profile 的 GUI）。**
- **v0.11.1**（2026-11-04）：**主页页标题改为 Vibe Studio**（R-18；用户把主页页头圈出来指定「更改这个标题，
  显示为 Vibe Studio」，按 AGENTS.md §2 第 9 条豁免项直接实施，提案见
  [docs/changes/0011](docs/changes/0011-vibe-studio-title.md)）。`src/client/view/dashboard-panel.js` 的
  `h2.vibe-title` 文案由「项目看板」改为「Vibe Studio」，与产品名 / 副标题（"由 Vibe Studio 管理"）一致；
  **左栏入口仍「工作台」**，创建子页「新建项目」/ 纳管子页「纳管已有项目」标题、按钮、卡片、路由与数据形状均不变。
  纯文案变更：`scripts/probe-client.mjs` 新增 `titleOf`，把 3 处标题断言从"渲染文本包含"改为按 `.vibe-title`
  **精确断言**（避免副标题里也含 "Vibe Studio" 造成假通过），断言总数仍 78 项、host 48 项不变；
  `pnpm check` 全绿。**实机看主页页头即见（需重启该 profile 的 GUI）。**
- **v0.11.0**（2026-11-04）：**面板 UI 统一为 DSH 风格**（R-17；用户指定「参考 DSH 的 UI，把插件前端改成
  DSH 风格一致」，按 AGENTS.md §2 第 9 条豁免项直接实施，提案见
  [docs/changes/0010](docs/changes/0010-dsh-ui-style.md)）。纯样式变更：`src/client/view/theme.js`
  从内联样式对象改为**插件私有样式表 + DSH 设计令牌**——注入一张 `<style data-dsh-vibe-studio-style>`
  （幂等、document 缺失时静默跳过、失败不影响功能），类名统一 `vibe-*`；颜色 / 圆角 / 字体全部消费宿主
  `--dsw-alias-*` / `--dsw-radius-*` / `--dsh-font-family-code-default` 等变量并带深色 fallback，
  跟随宿主浅色 / 深色主题自动切换。6 个 view 文件（`theme.js` / `components.js` / `dashboard-panel.js` /
  `create-panel.js` / `adopt-panel.js` / `settings-card.js`）全部改用类名，`app.js` 仅去掉已删除的
  `styles` 导出；规格对齐 DSH「插件」页（页标题 20/28、副标题 13/20、内容最大宽 960、页顶 28px；卡片圆角 20 +
  `settings-card-fill`；按钮 / 输入框高 32 / 圆角 12，主按钮白底反色、次按钮 0.5px 描边 + hover；徽标高 18 /
  字号 10 胶囊；步骤指示改分段控件；文件树 / 日志用 `markdown-code-block` 底；空态 / 错误 / 警告沿用 DSH
  状态色 `color-mix` 叠色）。不引第三方 CSS / 图标包 / UI 组件包（INV-4 零依赖），功能、契约、路由、数据形状
  与探针断言数（host 48 / client 78）全部不变；`pnpm check` 全绿。
- **v0.10.0**（2026-11-04）：**projectParent 配置入口**（R-16；用户指定「添加一个配置项目父目录
  （config.projectParent）的入口，入口放在插件启用页面」，按 AGENTS.md §2 第 9 条豁免项直接实施，
  提案见 [docs/changes/0009](docs/changes/0009-project-parent-entry.md)）。host 入口
  `src/index.js` 导出 `Config`（`projectParent: z.string().volatile()`，`createRequire` 软取宿主自带的
  `@deepseek-ai/schemastery`、取不到则降级为无 `Config`），并在可选 `settings` 服务里声明
  `configure({auto:false})`（本插件自带配置页面）；`normalizeConfig` 改为每次读最新值的 getter，
  所以保存后**下一次 `/projects` 就按新目录扫描**、无需重启 GUI。client 新增
  `model/settings-form.js`（取值 / 绝对路径校验 / set 与 unset 写操作）与
  `view/settings-card.js`（加载 / 不可用 / 就绪三态；保存 / 清除 / 反馈），由 `app.js` 在
  `plugins.bundle.config` 注册（key = bundle 包名 `dsh-vibe-studio`，`whileServed` 只在宿主暴露
  命名空间时出现），经 `ctx.configForms` 读写 profile 的 `config.projectParent`（写盘与重载由
  DSH 设置服务 / 配置编辑器负责，不新增私有配置文件与路由）；主页空态 / 创建 / 纳管的
  「没配目录」提示改为指向该入口。`@deepseek-ai/schemastery` 以 `peerDependencies` 声明（宿主提供、
  不打包，INV-4 例外 / D21）。host 探针 48 项、client 探针 78 项断言；
  **实机验收待用户重启该 profile 的 GUI 后按提案 0009 §8 走一遍**。
- **v0.9.0**（2026-11-04）：**skills 选择与复制**（R-4；用户指定「创建 / 纳管时能加 skills」并选定路径 A +
  纳管 **B 加强版**，提案见 [docs/changes/0008](docs/changes/0008-skills-catalog.md)）。新增内容资产
  `src/assets/skills/`（vendor 4 个 Obsidian 技能，排除 `data/cache` / `node_modules`）+ `catalog.json`
  （名称 / 说明从 `SKILL.md` frontmatter 读）；新增 `src/host/model/skills.js`（目录解析 / frontmatter /
  文件展开），`plan` 把所选技能展开成文件计划并生成 `.dsh/skills/<id> -> ../../skills/<id>` 相对链接
  （模板声明；DSH 模板落 `.agents/skills/`），摘要覆盖技能文件与链接；`apply` 零覆盖复制、建链失败降级；
  `GET /projects` 新增只读 `skills`，`GET /project` 支持 `template` / `skills` / `mergeManifest` 查询参数
  （预览与执行同一摘要口径）。纳管已有 manifest 默认 `skip`（只补目录 + 警告），勾选「同时合并 manifest.skills」
  才标 `update` 合并（D19）。创建 / 纳管子页新增**技能多选**，纳管预览新增合并开关。host 探针 44 项、
  client 探针 73 项断言；**实机验收待用户重启该 profile 的 GUI 后按提案 0008 §8 走一遍**。
- **v0.8.0**（2026-11-04）：**多模板（DSH 插件 / Obsidian 插件）**（R-3；用户指定新增模板并选定路径 A + 默认值，
  提案见 [docs/changes/0007](docs/changes/0007-multi-template-engine.md)）。模板目录新增 `template.json` 元数据
  （label / description / 变量默认值 / skills 落点；引擎读取但**不安装**进项目，D18），引擎新增通用派生变量
  （className / version / minAppVersion / author / description / isDesktopOnly / 年份 / 日期 / main.js 段落），
  `plan` 多输出 `templateLabel`；新增 **obsidian-plugin** 模板（从 `obsidian-plugin/skills/plugin-scaffold` 移植：
  manifest / tsconfig / esbuild / eslint / 提交检查 / 技能接入脚本 / docs 骨架，机械改名为 `<token>` 与
  `_gitignore` / `AGENTS.md.tpl`）。`GET /projects` 新增只读 `templates` 字段（路由集合仍 5 条，D16 风格）；
  创建子页与纳管子页新增**模板下拉**。host 探针 35 项、client 探针 65 项断言；**实机验收待用户重启该 profile 的
  GUI 后按提案 0007 §8 走一遍**。
- **v0.7.1**（2026-11-04）：**创建 / 纳管的项目显示在工作台主页**（R-15；用户当轮指定，按 AGENTS.md §2 第 9 条
  豁免项直接实施，路径记录见 [docs/changes/0006](docs/changes/0006-recent-projects.md)）。新增 host 侧
  **最近项目缓存**（`~/.dsh/storages/dsh-vibe-studio/recent.json`，`DSH_HOME` 优先；本机缓存、不入库、可重建）：
  `apply` 成功后记录目标目录，`GET /projects` 合并缓存并以 `recent: true` 标注——**没配 `config.projectParent`
  或项目不在扫描目录下时，主页也能看见刚创建 / 纳管的项目**；每条仍要求读到合法 `vibe-studio.json` 才进清单
  （INV-10），manifest 缺失即从缓存清掉；同一项目与扫描结果去重。client 侧：主页卡片加「最近」标记、元信息行
  说明"下面是最近创建 / 纳管的项目"、创建 / 纳管完成回到主页时给完成提示；未配目录的空态补一句「纳管」引导。
  host 探针 31 项、client 探针 61 项断言。
- **v0.7.0**（2026-11-04）：**纳管子页落地**（R-10；用户当轮指定「接着做 R10」，按 AGENTS.md §2 第 9 条豁免项直接实施，
  路径记录见 [docs/changes/0005](docs/changes/0005-adopt-page.md)）。`GET /dsh-vibe-studio/projects` 的响应新增
  **`candidates`**（扫描目录里没有 `vibe-studio.json` 的既有目录，只作纳管选择列表，不构成第二份清单，INV-10）；
  面板「纳管已有项目」进入纳管子页：候选目录点选或手填绝对路径 → **差异预览**（只读 `GET /project?path=`：
  归属 / 模板 / 将写入与跳过的文件树 / manifest / git / 计划摘要）→ **确认补齐**（`apply` + `kind:"adopt"`，
  带同一份摘要与 `createdAt`）→ 逐行日志 + 取消 → 完成态；已有文件一律零覆盖，仅补缺失项与 manifest（INV-5）。
  预览阶段零写请求；目录名非法 / 模板缺失导致的「无法生成计划」与 `PLAN_STALE` 都有明确失败态。
  重构：创建 / 纳管共用的任务轮询抽到 `viewmodel/job-tracker.js`（两页不再各写一套）；client 探针 57 项、
  host 探针 27 项。纳管后的会话交接仍是 R-11；实机验收待用户重启该 profile 的 GUI 后按提案 §8 走一遍。
- **v0.6.0**（2026-11-04）：**创建子页落地**（R-9；用户当轮指定「接着做 R9」，按 AGENTS.md §2 第 9 条豁免项直接实施，路径记录见
  [docs/changes/0004](docs/changes/0004-create-page.md)）。面板内新增「新建项目」子页：填表（项目名称 / 显示名称 / 目标位置 /
  是否启用 git）→ **计划预览**（目标目录、模板、将写入与跳过的文件树、manifest、git 动作、计划摘要）→
  **确认执行**（带 `planDigest` + `createdAt`，`PLAN_STALE` 时回到填表）→ 逐行日志 + 取消 → 完成态；失败态原样展示 host 文案
  并按 code 给下一步提示。表单只提示必填项，格式 / 路径 / 目录占用一律由引擎判定（INV-1）；只有用户点击才发写请求（INV-5）；
  任务走 `jobId` 轮询与 400 行滚动日志（INV-6）。**结构迁移**：`src/client.js` 单文件拆为 `src/client/{model,viewmodel,view}/**`
  + `src/client/app.js`，由 `scripts/build-client.mjs` 零依赖拼装成 `lib/client.js`（`exports.client` 改指产物，产物随源码提交），
  `scripts/probe-client.mjs` 扩到 43 项断言（含创建全流程与取消）。纳管子页仍是 R-10。
- **v0.5.0**（2026-11-04）：**主页看板落地**（R-8；用户当轮指定「继续做主页看板」，按 AGENTS.md §2 第 9 条豁免项直接实施，提案记录见
  [docs/changes/0003](docs/changes/0003-home-dashboard.md)）。client 半身（`src/client.js`，仍是手写单文件过渡态）注册两处座位：
  左栏 `sidebar.panellist` 的「工作台」入口（id `vibe-studio`，label 用 thunk）与 `main` 的同名 key 面板；
  面板含项目卡片（显示名 / 模板与 id / 绝对路径 / 状态徽标）、「没配扫描目录」与「还没有被管理的项目」两种空态、
  读取失败的降级错误态与「重试」、「刷新」，以及**新建项目 / 纳管已有项目**两个入口按钮（向导本体在 R-9 / R-10，
  当前点击给出说明）。数据只经 `GET /dsh-vibe-studio/projects` 只读获取（INV-2 / INV-5）；缺 `slots` 服务静默降级、
  异常只记 warn（INV-3）。新增 `scripts/probe-client.mjs`（26 项断言，含假 React 渲染）纳入 `pnpm check`。
- **v0.4.0**（2026-11-04）：host 数据面与脚手架引擎落地（提案 0002，路径 A）。5 条 exact 路由
  `projects` / `project` / `run`（`plan` / `apply`）/ `state` / `cancel`；内存任务表（单并发、
  逐行日志上界、取消、终态）；统一错误信封；项目锚点 `vibe-studio.json` 与发现；
  模板渲染（占位符 + 下划线隐藏文件映射）+ 计划摘要比对 + 零覆盖执行 + 幂等；
  git init 与提交前 hook 经 `ctx.subprocess`，缺服务降级；随插件分发 `dsh-plugin` 模板；
  `scripts/probe-host.mjs`（24 项断言）纳入 `pnpm check`。**仍无面板 UI**；
  **实机闭环验收通过**（重启 desktop profile GUI 后：`projects` 200、`plan` 零写入、
  `apply` 落 7 文件 + `git init` + hook、纳管零覆盖且幂等、错误码稳定）。实机首测曾修复
  Cordis 可选服务查找导致路由未注册的问题（`ctx.get` 默认 strict / Proxy 属性访问抛错被 fiber 吞掉），
  并补了 2 条回归用例。
- **v0.3.1**（2026-11-04）：新增项目技能
  [`.agents/skills/vibe-studio-plan/`](./.agents/skills/vibe-studio-plan/SKILL.md)「计划模式」——
  只做讨论、调研与文档产出（README / docs / 提案 / roadmap 登记），不写实现代码、不改装配面；
  同步 `AGENTS.md` 目录地图与 `docs/` 索引 / 结构与版本基线。仍无功能实现。
- **v0.3.0**（2026-11-04）：更名 `dsh-project-init` → `dsh-vibe-studio`——目录 / 包名 / 插件 id /
  路由前缀（`/dsh-vibe-studio/...`）/ 文档全部对齐；定位从「项目初始化面板」扩展为「vibe coding
  工作台」，项目初始化成为首个能力（能力标识保留：面板 `project-init`、工具 `project_init`）。
  无功能实现。
- **v0.2.1**（2026-11-04）：文档体系落地——新增 [`docs/README.md`](./docs/README.md)（索引 + 维护约定）、
  [`docs/mainline.md`](./docs/mainline.md)（主线 / INV / 推进顺序 / 决策 / 红线）、
  [`docs/roadmap.md`](./docs/roadmap.md)（需求账本：未开工，暂不占号）、
  [`docs/changes/`](./docs/changes/README.md)（提案索引 / 状态机 / 模板）；
  `scripts/check-docs.mjs` 增加索引覆盖与相对链接校验；无功能实现。
- **v0.2.0**（2026-11-04）：结构约束落地——手写源码迁入 `src/`，`lib/` 改为构建产物预留目录，
  新增 `docs/structure.md`、`AGENTS.md`、`scripts/check-docs.mjs` 与 `pnpm check` 闸门；
  无功能实现。
- **v0.1.0**（2026-11-04）：初始化空骨架——bundle 元数据、host / client 空入口。
  无功能实现。
