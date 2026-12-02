# 主线与硬约束 — dsh-vibe-studio

> 这份文档是本插件的**主线与硬约束**：新需求、方案选型、代码评审都先对照这里。
> 状态与待办在 [roadmap.md](roadmap.md)，项目结构在 [structure.md](structure.md)，
> 提案在 [changes/](changes/README.md)。三者与本文冲突时，以本文的硬约束为准；
> 要改硬约束，必须先改本文并写明理由与日期。
>
> 版本基线：v0.108.0（逐版本变化见 [README 版本历史](../README.md#版本历史)；当前需求状态见 [roadmap.md](roadmap.md)）。
> 走过的路（每次的用户原话、选路与偏差）记在各提案正文里，本文只保留**仍然生效的硬约束与决策**（§2 / §4）。

## 1. 当前状态与目标

**当前状态**：v0.54.0 起工作台是**跨项目单页**（待办 + 运行中会话 + 全部项目，创建 / 项目详情 / 设置 / 功能图
都是弹层，左栏只剩一个「工作台」入口；任务面板已并入主页，D53）；v0.55.0 起完整任务看板以「任务管理」弹层回归
（不占座位，D54）、宿主右栏的 UI/UX 画布 tab（D47：伴随视图不占左栏座位；v0.56.0 起可一键把标注发给当前会话）均已落地；

工程形态是 host / client 双半身、按能力纵切（`kernel` + `capabilities/{projects,tasks,sketches,remote,skills,sync}`，
见 [structure.md](structure.md)）；v0.107.0 起资源根可经 WebDAV 跨设备同步（`sync` 能力，R-115，见 [content-sync.md](content-sync.md)）；v0.78.0 起新增 AI 发布待办工具（`vibe_todo_publish` / `vibe_todo_list`，R-88 / D75）。**逐版本变化见 [README 版本历史](../README.md#版本历史)，
需求状态见 [roadmap.md](roadmap.md)（已完成的老需求在 [roadmap-archive.md](roadmap-archive.md)）**——
本文不复述这两者。

产品愿景（[product-vision.md](product-vision.md)）：工作台 = 跨项目单页（待办 + 运行中会话 + 全部项目），
创建 / 纳管 / 项目详情 / 设置 / 功能图 / 任务管理都是弹层；任务库是主页待办与看板弹层的共同事实源（R-70 / R-71）。

目标：把「项目落地」这类工程动作从命令行搬进 GUI——在主页看见被管理的项目，
点按钮新建或纳管（把已有项目接进来），执行前能看计划与文件树，执行后逐行看日志，
并交接给一个独立 DSH 会话继续开发。目标版本 **v1.0.0 = 主页 + 创建闭环 + 纳管闭环完成**。

三档目标（同一件事的三层，不是三个阶段）：

- **L1 能看见**：入口 + 主页项目卡片看板可见，项目清单可读；缺 host 服务时静默降级，
  不白屏、不 crash boot。
- **L2 能跑通闭环**：创建子页（填表 → 计划预览 → 执行日志）与纳管子页（差异预览 → 补齐）
  全流程在面板内完成，输出逐行可见、可取消、失败原因可读。**v1.0.0 以这一档为准**
  （创建闭环与纳管闭环的代码均已落地，待实机验收后确认版本号）。
- **L3 能替代命令行**：agent 工具 `project_init` 与面板共用同一 operation 层，同一输入给同一结论；
  会话交接、locale 双语、错误分级、重跑与卸载回退齐备（v1.x 增量）。

## 2. 硬约束（INV，必须满足）

**INV-1 脚手架规则只有一个实现源 = 本插件。**
模板内容、字段校验、id 推导、ASCII 描述、版本一致性判定、skills 清单，全部由插件内的
引擎与资产（`src/assets/` + `src/host/model/`）实现；面板、`project_init` 工具、交接会话
都调同一个 operation 层，**不各写一套**。仓库级技能 `.agents/skills/dsh-plugin-project-init`
只保留「入口说明 / 流程讲解」，不复述模板与校验规则；两边冲突以插件实现为准。

- 正确：面板展示引擎 `dry-run` 的结论；技能文档只链到插件。
- 反例：在仓库技能里再写一份模板文件清单，或在 ViewModel 里重写一遍 id 校验。
- 变更记录：2026-11-04 由「外部脚手架脚本」重述为「本插件」（用户选定资产随插件，D12）；
  仓库技能降为入口说明属上级仓变更，登记在 [roadmap.md](roadmap.md) 候选。

**INV-2 双半身单向契约。**
client 只经 `dsh.client.inject` 注入的 runtime / locale / ui-slots 服务 + host 的 HTTP 路由通信；
host 只经 `ctx` 服务与 `node:` 内置模块；两半身**不互相 import**、不把宿主包打进产物（避免双实例）。

- 正确：client 通过路由取项目清单 / 计划 / 起任务 / 轮询状态；`package.json` 的 `dsh.client.inject` 声明依赖。
- 反例：在 client 里直接 `import 'node:child_process'` 或读写文件，绕开 host 契约。

**INV-3 永不 crash boot。**
`apply(ctx)` 取不到服务 / slot 时**静默返回**；路由与工具异常走统一错误信封
（`{ ok: false, error: { code, message, detail? } }`），不抛未捕获 Promise、不让一次脚手架失败打断宿主启动。

**INV-4 零外部运行时依赖。**
host 只用 `node:` 内置模块；`lib/` 必须自包含；确需新增依赖先写提案说明理由与替代方案。
唯一例外（2026-11-04，D21 / 提案 0009）：配置 schema 用**宿主自带的** `@deepseek-ai/schemastery`，
在 `package.json` 的 `peerDependencies` 声明、由 profile 模块解析指向宿主副本，**不打包进产物、
不安装第三方依赖**；取不到时插件降级为「无 Config」。

**INV-5 副作用只在用户点击后发生。**
项目清单 / 详情 / `plan` / 检查只读；`apply`（创建或补齐）必须发生在用户明确确认计划之后，
且确认前必须展示将写入的路径清单与文件树；取消 = 立刻停止后续写盘（git 等外部命令经
`ctx.subprocess` 终止），已写入的文件逐行列进日志交给用户处理。
**覆盖同名文件同样是写盘**：默认零覆盖不变，只有用户在预览里逐项勾选、再点确认后才覆盖（R-31 / D35）。
**R-34 / R-59 / R-76 / R-101 / R-91 例外**（MCP 白名单 / 旁注 / 删页面 / 页面尺寸 / 项目技能副本；D39 / D46 / D58 / D90 / D78）：
只在用户点击后写对应文件；各自带摘要乐观并发、只动声明落点、不跟随符号链接；页面真源 HTML、`index.json`、`status.json` / `modules.json` 仍只读。
**R-107 例外（2026-11-29，D93 / [提案 0105](changes/0105-skills-library.md)）**：用户在技能页点击时，插件可写用户资源根
`<contentRoot>/skills/`（整目录、`catalog.json`、版本快照与项目备份）；`agentSkillWrite` 默认开启时，会话 cwd 解析出的
**技能落点**（被管理项目，或任意目录的 `.agents/skills`；R-110 / D98 起不再要求 `vibe-studio.json`）里，
可通过 `vibe_skill_write` 写**已链接**技能目录内任意文件（文本 / base64），但**必须带 ≥ 8 字符的 `reason`**与 `baseDigest`，
每次写入生成版本快照（原因 / 文件 / diff），页面可恢复且恢复本身也生成新版本（恢复只放页面）；
**不得写技能目录之外或项目正文，不得删除 / 改名技能根或 `SKILL.md`**。
**R-115 例外（2026-12-02，[提案 0114](changes/0114-content-root-webdav-sync.md)）**：用户点「推送 / 拉取」后，插件可写 `<contentRoot>`（拉取 / 本地删除 = 移进本机快照目录）与 NAS 上的 WebDAV 集合（PUT / MKCOL / DELETE）；
计划阶段只 `PROPFIND`（本地与远端都零写入），执行前重算差异并在 `planDigest` 不符时整批拒绝；冲突必须逐项选「用本地 / 用远端」，不自动合并；
`syncEnabled` 关闭时该能力每个 operation 回 `SYNC_DISABLED`。
**M2（v0.100.0，D94）**：用户在项目「设置 → 技能」点「批量转为链接」时，插件可改写技能落点（删副本 / 建相对软链接 / 修断链）——
先出计划再执行（`apply` 缺省 false），有本项目定制的副本必须二次确认且先备份到 `.history/project-backups/`；
平台不支持符号链接时整批中止，`copy` 仍是可用的兼容模式。

**INV-5 例外（2026-11-05，R-26 / [提案 0020](changes/0020-task-auto-dispatch.md)）：任务看板的自动派单与自动复核回流。**
「就绪」列即派单队列：用户把任务拖进该列、或在「插件」页开启自动派单，即视为对**插件自有任务库**
的持续授权；调度器可自行创建 DSH 会话、投递任务简报，并在轮次结束后推进 / 回填任务状态。
该授权**不涉及用户项目目录**：派单不写盘、不跑脚手架、不创建目录；项目内的任何写盘仍需用户确认。
为让派单会话进入宿主左栏的项目分组，会话桥可为**已存在**的项目目录登记一条宿主 Workspace 记录
（只登记已有目录、不建目录、不写项目文件；缺该服务只丢分组）。关闭开关或暂停派单后，新任务不再自动派发。
**R-32 例外（2026-11-15，D61；v0.65.1 / D64 补复核回写）**：用户显式打开「工作树模式」后，派单可为任务创建 Git 工作树
（新分支 + 目录，只经宿主 `ctx.worktrees`），但**不改源检出工作区文件**；合并、开复核会话、回收工作树
都必须由用户在任务详情点击，冲突一律 `--abort`。复核会话只建一次（`reviewSessionId`），会话结束 / 对账时
插件只按 git 事实校验分支是否已合入源检出；合入才回写**插件任务库**（`merged` + 已完成），不写用户文件。
关闭工作树模式即回到「派单不写盘」的旧口径。
**R-81 例外（2026-11-16，D69 / [提案 0078](changes/0078-plugin-merge-integration.md)）**：工作树模式下用户点「合并」成功后，
插件可在**同一动作**内于源检出工作区跑一次项目自带的 `node scripts/integrate.mjs`（只写索引 / 版本记录 / 台账 / 产物，
**不 `git commit`**；有超时与输出上限）。缺该脚本 / 缺 subprocess / 脚本非零退出都只回执并记任务活动，
**不改变「已合并」的 git 事实**；关闭工作树模式即无此动作。
**R-83 例外（2026-11-16，D70 / [提案 0080](changes/0080-merge-integrate-commit.md)）**：合并后的集成**通过集成态闸门**时，
插件可在同一动作内提交这批集成产物（固定提交说明 `chore(release): 集成 …`，默认开启、插件页可关）；
集成失败不提交。仍不自动合并、不自动解冲突、不替任务会话提交工作树分支。

**R-88 例外（2026-11-16，D75 / [提案 0086](changes/0086-agent-todo-tools.md)）**：项目在 `vibe-studio.json` 声明 `related` 后，
AI 会话可通过 `vibe_todo_publish` 向**关联项目**发布待办：只写**插件自有任务库**（不写任何项目目录、不跑脚手架、不建目录），
默认置「就绪」并由 R-26 的自动派单开目标项目会话（受同一套开关 / 暂停 / 并发上限 / 工作树约束）；
`vibe_todo_list` 只读回查本项目发布过的待办。关联声明是路由事实、不是安全边界；工具只在被管理项目会话里可见，
不支持发布到自己；发布目标必须是被管理项目。

**INV-6 长任务不阻塞。**
写盘任务走异步 job + `jobId` 轮询（进程内异步；git 等外部命令经 `ctx.subprocess`），日志逐行产出；
轮询有界（内存里只保留最近 N 行 + 行号上限），同一时刻只允许一个写入任务；
任务结束必须能取到终态（`done` / `failed` / `cancelled`）。

**INV-7 面板与工具共用 operation 层。**
同一份参数形状、同一份校验、同一份结果信封；面板只负责呈现与动作触发，工具只负责把参数交给
operation 层。禁止维护两套校验或两套「成功 / 失败」文案。

**INV-8 文档与代码同变更。**
行为 / 交互 / 工具 schema / 路由 / 设置项 / 版本号 / 装配面变化 → 同一次变更里同步
[README.md](../README.md)（版本历史）+ `docs/` 对应文档 + [AGENTS.md](../AGENTS.md)，
`pnpm check` 全绿才提交。**并行分支（v0.68.0 / 提案 0077，D68）**：分支只写自己的事实分片
（提案 / `docs/changelog/pending-*` / `docs/modules/units/*`）；索引、版本记录、台账 index 与产物
由合并点的 `node scripts/integrate.mjs` 统一生成（单写者），分支不手改共享账本。

**INV-9 先提案后代码，一个能力一份提案。**
会改变运行行为的改动（功能 / BUG / 优化）先去 [roadmap.md](roadmap.md) 登记 `R-<n>`，
再按 [changes/](changes/README.md) 写提案（≥ 2 条路径对比）→ 用户选路 → 实施；
「顺手一起做」视为违规。只改文档 / 注释 / 格式，或用户当轮已明确指定具体项，不在此列。

**INV-10 项目清单只有一个锚点。**
项目内 `vibe-studio.json`（随项目入库）是「被管理项目」的唯一判定依据；本机缓存
（最近打开 / 扫描结果 / 检查缓存）落 profile 数据目录、不入库、可重建。两处状态冲突时
以 manifest 为准，禁止把"哪些项目被管理"同一事实维护两份。

## 3. 推进顺序

不做阶段划分，只按依赖顺序推进；**前一档验收通过再做下一档**：

0. **内容资产**：DSH 插件模板 ✅（v0.4.0）；Obsidian 插件模板（`R-3`）✅ v0.8.0（模板元数据 + 通用变量）；
   Xcode App 模板（`R-86`）✅ v0.76.0（应用侧骨架 + 通用 project-* 技能映射）；Xcode 开发循环（`R-87`）✅ v0.77.0
   （`docs/` 骨架 + 通用 plan/ship/docs + `xcode-dev-loop`；`modules` 仍只挂 dsh）；
   skills catalog（`R-4`）✅ v0.9.0（技能资产 + catalog + 复制 / 链接 + 纳管 B 加强版）。
1. **数据面 + 引擎内核** ✅（v0.4.0，自动化 + 实机闭环验收通过）：项目锚点（`vibe-studio.json`）
   与发现、模板渲染 / skills 复制（本期 skills 为空）/ git / hook 的 plan 与 apply、
   `jobId` 逐行日志、取消、错误信封。
2. **主页 + 创建子页**：入口 / 卡片看板 / 空态（L1）✅ v0.5.0 → 填表 → 计划预览 → 执行日志 / 取消
   （创建闭环，L2）✅ v0.6.0；主页显示最近创建 / 纳管的项目（R-15）✅ v0.7.1；纳管闭环见第 3 条。
3. **纳管 + 会话交接**：差异预览与非破坏补齐 ✅ v0.7.0（候选目录来自 `projects.candidates`，
   预览复用 `GET /project` 的 adopt 计划，执行走 `apply kind=adopt`）；执行结束创建独立会话并投递
   结构化交接（R-11）✅ v0.12.0（[提案 0013](changes/0013-session-handover.md)：host 收尾建会话 +
   投递结构化交接，client 自动跳转；缺服务降级不改判任务）。
4. **agent 工具 + 打磨**：`project_init`（与面板共用 operation 层）、locale 双语、错误分级、
   禁用 / 卸载零残留（L3）；项目详情页元信息 ✅ v0.13.0（R-12，复用只读 `GET /project`，见 D24）；
   结构可视化、最近一次检查结果与状态记忆属于候选，不占号。
5. **后续能力（v1 之后，早期条目见 [roadmap-archive.md](roadmap-archive.md)）**：
   任务看板 / 自动派单与复核回流 / 项目工作台 / 按项目 MCP / 待办任务投影与行内动作 / 诊断解耦 ✅ v0.16.0 ~ v0.39.0（见 archive 与 D27 / D28 / D30 / D39 / D42）；
   任务工作树并行编辑与手动合并（R-32）✅ v0.63.0（[提案 0032](changes/0032-forge-integration.md) 路径 B；见 D61）；
   AI 发布待办（R-88）✅ v0.78.0（[提案 0086](changes/0086-agent-todo-tools.md) 路径 A；见 D75）；
   局域网只读网关 + 桌面配对（R-25 / 提案 [0083](changes/0083-remote-mobile-gateway.md) 路径 A）✅ v0.79.0（协议 [remote-protocol.md](remote-protocol.md)；见 D76；iOS 客户端在独立仓）；
   资源根跨设备同步（R-115 / 提案 [0114](changes/0114-content-root-webdav-sync.md) 路径 A）✅ v0.107.0（WebDAV 推送 / 拉取 + 冲突逐项选；机制见 [content-sync.md](content-sync.md)）；
   外部监测 → 提案（R-23）、素材库与图片加工（R-24）待提案。

完成定义（每个能力都适用）：功能可用 + 缺服务可降级 + 自动化与实机验收通过 +
文档（README / roadmap / mainline 决策 / structure）同步。

## 4. 已拍板决策（决策登记）

**决策全表在 [decisions.md](decisions.md)**：`Dn` 编号唯一、只追加；旧文档里写的「mainline D38 / D30」即指那张表。

- **查某条决策**：按编号 grep 一行（`grep '^| D38' docs/decisions.md`），别整份读。
- **新增决策**：直接追加到 decisions.md 表末；若它改变了主线，同变更更新本文 §1 的一句话状态。
- **改硬约束**：仍然只能改本文 §2（INV），并写明日期与理由——决策表不放约束，只放「当时为什么这么定」。

## 5. 走偏红线（做了就要退回）

- **R-A 面板复制脚手架规则**：id / ASCII / 版本校验各写一套。正确：只展示引擎结论（INV-1）。
- **R-B 在 client 里跑子进程、读写文件**：绕开 host 契约，破坏双半身边界与打包模型（INV-2）。
- **R-C 引入运行时依赖或打包宿主包**：出现双实例、版本错配与加载失败（INV-4）。
- **R-D 后台静默写用户目录**：非用户点击触发、无计划预览就落盘（INV-5）。
- **R-E 把业务逻辑继续堆进入口文件**：`src/index.js` / `src/client/app.js` 只做装配
  （落位四问见 [structure.md](structure.md) §3）。
- **R-F 长任务同步等待 / 日志无上限**：UI 假死、内存增长、取消失灵（INV-6）。
- **R-G 面板与工具两套校验 / 两套文案**：同一输入两种结论（INV-7）。
- **R-H 只跑 `node --check` 就提交**：跳过 `pnpm check` 的文档配对 / 索引 / 链接校验（INV-8）。
- **R-I 跳过提案做「大重构」**：换通信模型、换 UI 框架、接构建链、改数据形状——一律先提案（INV-9）。
- **R-J 自行 kill / 重启 DSH 进程做验证**：装配类改动在交付说明里标注「需要用户重启该 profile 的 GUI」。
- **R-K 在仓库技能 / 文档里再写一份模板或校验规则**：两套实现源必然漂移（INV-1 变更后尤其）；
  技能与文档只做入口说明与链接。
- **R-L 用 ASCII / 文字线框画前端界面**：页面 / 弹层 / 状态稿必须落成 `.vibe-studio/sketch/*.html`
  （`ui-html/v1`）并在 UI/UX 画布标注；ASCII 只用于非界面的结构 / 流程说明。

## 6. 验收门槛

每个新能力至少满足对应档位，并写进提案「验证」一节：

- **契约**：canonical 端点（`/projects`、`/projects/item`、`/projects/operations/{plan,apply}`、`/projects/jobs`、`/projects/jobs/cancel`）可 curl 跑通；旧 5 条插件级 URL（`/project` / `/run` / `/state` / `/cancel`）作为长期 alias 仍可用；错误信封字段齐全；
  非法入参有稳定 `code`；取消后不再产生新文件；`pnpm check` 含 `scripts/probe-host.mjs` 断言。
- **数据锚点**：只有带 `vibe-studio.json` 的项目出现在清单；删掉本机缓存后重建，结论不变（INV-10）。
  未纳管目录只出现在 `candidates`（不混进项目清单），纳管成功后自动从候选移到清单——两处都不落第二份名单。
  最近项目缓存（D17）同理：删掉 `~/.dsh/storages/dsh-vibe-studio/recent.json` 后清单只剩扫描结果，
  但**不影响任何项目的管理状态**；manifest 被删的项目会自动从缓存清理。
- **引擎**：`dry-run` 零写入（前后目录快照 / `git status` 对比）；apply 幂等（重复执行不产生额外变更）；
  纳管默认对既有文件零覆盖；内容冲突（同名但内容不同）仅在预览里逐项勾选后才覆盖（R-31 / D35）。
- **面板**：主页 / 创建 / 纳管 / 项目工作台 / 功能图 / 设置各页可走完；缺 host / 缺 slot 时静默降级不白屏；
  切语言文案即时更新；执行前必须出现计划与文件树。
  当前主页看板（R-8）、创建子页（R-9）、纳管子页（R-10）与项目工作台（原详情子页，R-12）的注册契约
  （`main` key = `sidebar.panellist` id）、信封解析 / 错误码、空态判定、计划 / 任务 Model、
  创建与纳管全流程（含预览零写请求、apply 带摘要、计划不可用 / 计划过期的失败态 / 「插件」页配置卡片）、
  项目工作台（点卡进项目详情、只剩项目状态块（本次起待办栏按用户要求移除，host 读面仍返回 todos）、状态库三态、技能补齐预填、
  设置页插件事实与只读差异预览、刷新 / 转纳管、plan=null 与读取失败的降级）与缺服务降级，
  以及左栏「工作台 / 任务」两个入口与任务面板独立（单能力面板隐藏导航、任务面板不带设置占位）、
  v0.45.0 起 UI/UX 改为宿主右栏 tab（类型 / body / 会话头部入口三处身份同值、缺服务不半注册、会话 cwd 绑定项目、
  窄 / 宽两态渲染）由 `scripts/probe-client.mjs` 断言（含假 React 渲染），纳入 `pnpm check`；host 侧 canonical / alias 双入口与 operation 注册表、任务能力与派单调度、
  项目工作台读面（状态库只读解析 / 坏文件降级 / 待办任务投影（backlog 排序与上限 / hidden / 只收 kind task）与缺任务读面降级）由 `scripts/probe-host.mjs` 覆盖；
  client 源码分层与产物一致性由 `scripts/build-client.mjs`（含 `--check`）保证。
- **任务看板**：14 条 canonical 任务路由可 curl 跑通；建 / 改 / 移动 / 软删 / 恢复与 `revision` 冲突（409）有稳定错误码；活动审计有上限；
  重启 GUI 后任务仍在；读接口零写入（坏文件只在下次写入前备份）；任务不写项目 manifest（INV-10）。
  由 `scripts/probe-host.mjs` / `scripts/probe-client.mjs` 断言覆盖；实机步骤见提案 0017 §8.4。
- **AI 发布待办（R-88 / v0.78.0）**：`vibe-studio.json` 的 `related` 解析（坏条目只给 issue）、
  `GET /projects/item` 增量 `related` / `relatedError`；`vibe_todo_publish` 只写任务库（`origin` + `source=agent` +
  `externalId` 幂等）并置 `ready`，`vibe_todo_list` 按来源项目回查；工具用 `when` 只对被管理项目会话可见；
  无 webServer 时能力与工具照常装配；项目目录零写入。由 host 探针第 21 节覆盖。
- **项目工作台（R-28 / v0.19.0，v0.19.1 起单页，v0.19.2 起差异进设置页，v0.24.1 起布局调整，待办栏移除）**：点项目卡进项目详情弹层，**没有页内 tab**——
  只剩一个「项目状态（AI 维护）」块，单列占满（v0.24.1 起曾把待办块放在右栏；本次按用户「暂时不需要」移除，
  host 读面仍返回 `todos` / `todosError`，恢复时只补视图）；
  **插件事实与补齐差异都在项目详情动作区「设置」打开的弹层里**（v0.24.1 起插件事实从主页整块移入，排在差异上方）；状态库来自项目内 `.vibe-studio/status.json`
  （缺失 = 未初始化、损坏 = 只给 `statusError`，都不影响设置页内容）；
  设置页里的差异是只读的（刷新 / 返回项目详情 / 转纳管，切页不重复请求）；项目详情**不写项目目录**，
  写项目文件仍只在纳管子页确认后发生（主页跨项目待办仍可移动 / 派单，写的是本机任务库）。
  由 host 探针第 16 节与 client 探针第 21 节断言覆盖；实机步骤见提案 0022 §8、0023 §8 与 0024 §8。
- **任务派单（R-26 / v0.17.0）**：就绪列 + 并发上限（默认 3）下自动派生会话；同项目同时只 1 个；
  完成按首个 `turn/end`（`api-session/status` / 30s 对账兜底）自动转「待复核」，活动记 `reason.kind`；
  派单失败不改任务、按 30s→5min 退避；暂停 / 继续与 `autoDispatch` 开关生效；重启后 `list()` 对账
  不误判完成、不重复派单；缺 `sessionController` 时任务留就绪并提示。由 host 探针 15 节与 client 探针
  第 24 节断言覆盖；实机步骤见提案 0020 §8.4。
- **一致性**：面板与 `project_init` 工具对同一输入给同一结论（同一 operation 层，INV-7）。
- **会话交接**：执行结束能创建绑定项目目录的会话并投递结构化交接；失败时交接含失败阶段与原始 stderr。
- **副作用**：`catalog` / 发现 / `dry-run` / `check` 零写入；创建只写目标项目目录；禁用 / 卸载后无残留。
- **性能**：日志轮询在长任务（≥ 200 行输出）下不卡 UI；内存不随行数线性增长。
- **文档**：`pnpm check` 全绿；README 版本历史 + docs 对应文档 + AGENTS.md 同变更。
- **实机**：装入 profile 并**由用户重启该 profile 的 GUI** 后验证；不在本机猜测宿主行为。

## 7. 变更流程

1. 在 [roadmap.md](roadmap.md) 登记 `R-<n>`（编号在真正开工时分配，见 roadmap「需求池」）；
2. 在 [changes/](changes/README.md) 按 [模板](changes/template.md) 写提案（≥ 2 条路径、含验证与回滚）；
3. 对照本文第 2 节 INV 与第 5 节红线自检，在提案 §3「约束自检」写明满足 / 触及了哪条；
4. 用户选路 → 提案 `approved` → 实施；实施中路径实质变化 → 追加「变更记录」并退回 draft；
5. 自动化 + 实机验收 → 提案 `done`，回填 roadmap 状态；
6. 若产生新的取舍 / 决策，更新本文第 4 节决策登记，并同步 [structure.md](structure.md) / README。

## 8. 维护规则

- 新增 / 修改硬约束或红线时，改本文并记日期与理由；
- 本文只写「约束与决策」，不写实现细节（实现看源码 / [structure.md](structure.md) / 提案）；
- 目标与推进顺序与 [roadmap.md](roadmap.md) 的需求池保持一致；
- 项目开工后，已完成的结论不再回头改；需要调整另开新需求 + 提案。
