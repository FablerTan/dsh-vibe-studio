---
status: draft
created: 2026-11-25
approved:
scope: src/host/capabilities/projects（阶段投影 + 工具）, src/host/kernel, scripts/probe-host.mjs, .vibe-studio/sketch/desk-pet*.html, docs；宠物插件为独立包（本仓只定契约）
requires: R-103
summary: 宠物拆成独立插件（只读会话标准数据），本项目只把「开发循环阶段」发布成一条会话投影（调研 / 规划 / 执行 / 测试 / 文档同步）；两插件零 import、零自定义通道，缺任一方都优雅降级。
issue: 用户在对话时想一眼看出当前处在开发循环的哪一步，但阶段是本项目的业务概念，宠物是通用件——两者需要一个既解耦、又不靠进程内直连的契约。
---

# 0102 桌面宠物：独立插件 + 阶段投影契约

> **2026-11-25 修订（v2）**：第一版把宠物做进本插件。用户提出「做成独立宠物插件，本项目只把状态传过去」，
> 并要求阶段可见（调研 / 规划 / 执行 / 测试 / 文档同步）。本版据此改为**双插件 + 会话投影契约**，
> 单插件方案降为对比路径 D。

> 关联需求：[R-103](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 设计真源：[`.vibe-studio/sketch/desk-pet.html`](../../.vibe-studio/sketch/desk-pet.html)（基态五姿势 + 拖拽 + 菜单）·
> [`desk-pet--stage.html`](../../.vibe-studio/sketch/desk-pet--stage.html)（五个阶段的道具与工牌），说明在同名 `notes.json`。

## 1. 背景与问题

**需求**：宠物常驻、可拖拽；**同时要一眼看出当前处在开发循环的哪一步**——调研、规划、执行、测试、文档同步。
用户明确希望宠物是**独立插件**，本插件把状态「传过去」。

**为什么这不是「加个参数」而是架构选择**：宠物是通用件（任何项目、任何 Harness 都可能想要），
阶段是本插件的业务概念。两者一旦互相 import 或互相调用内部服务，就会形成一条没有版本、没有事实源、
刷新即丢的隐式耦合。宿主对这种情况有明确口径：

- **会话日志是唯一事实源**，插件内存只是派生缓存；客户端要的派生值应由 **host 投影（`wire.view`）** 算好再下发，
  客户端不自己折事件（`dsh-doc` → `references/practices.md`「基础原则 1」「UI 第 38 条」）。
- **任何已注册、未声明 `summary: false` 的客户端可见投影，都会随会话列表行一起下发给每个客户端**
  （`packages/api/session-controller/src/list.ts:279` 用 `ctx.sessionProjections.summaryKeys()` 取键集），
  客户端从标准 props 的 `useSessions(...)` 里就能读到——**这就是现成的跨插件通道，不需要自定义协议**。
- 宿主同时禁止 `require` 另一个 Client 包（`references/practices.md` UI 第 35 条），所以「互相 import」这条路本来就断了。

于是契约可以压到极小：**一条会话语义上的「阶段」投影**，加一份五阶段的词汇表。

## 2. 目标与非目标

- 目标：
  1. 宠物插件**独立可安装**：只依赖会话标准数据（`useSessionStatus` / `useSessions`）就能显示基态（待机 / 干活 / 等你 / 完成 / 失败）；
     没有本插件也能正常运行，只是没有阶段。
  2. 本插件**只发布阶段**：一条 summary 投影 `vibeStudioStage`，值随会话日志走（刷新 / 重放 / 分叉都还在），不写任何项目文件。
  3. 两插件**零 import、零自定义通道、零轮询**：宠物读标准 props，本插件写投影，互不知道对方实现。
  4. 阶段与基态分维度：阶段换「道具 + 工牌文字」，基态换「表情 + 动作 + 徽标」，两者叠加不打架（见 `desk-pet--stage.html`）。
  5. 任一方缺失都优雅降级：没本插件 → 无阶段；没投影 API（旧宿主）→ 本插件不发布、不报错；没宠物 → 阶段不影响任何东西。
- 非目标：
  - 不让宠物理解本插件的业务（技能名、提案、台账）：映射只在发布端做。
  - 不做「宠物代操作」（不能替你点审批 / 不能派单）。
  - 不做养成、皮肤商店、多宠物；不做跨设备阶段同步（投影天然跨设备，但不额外造同步面）。
  - 本仓不实现宠物：宠物的代码、探针、发布属于它自己的包与仓。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 不碰模板 / 校验 |
| INV-2 双半身单向契约 | 是（新增一条跨插件面） | 本插件 host 只经 `ctx` 注册投影与工具；client 只经标准 props；**不与宠物插件互相 import** |
| INV-3 永不 crash boot | 是 | 取不到 `sessionProjections` 就跳过发布（只 warn 一次）；投影 `apply` 纯函数、异常不外抛 |
| INV-4 零外部运行时依赖 | 是 | `viewSchema` 用本仓手写的 `{ parse }`（不引 zod）；宠物侧只用 React 与内联 SVG |
| INV-5 副作用只在用户点击后 | 是（须写明） | 阶段来自**会话日志里的工具调用**，不写项目目录、不写 host 存储；投影是内存派生值 |
| INV-6 长任务不阻塞 | 否 | 无后台任务 |
| INV-7 面板与工具共用 operation 层 | 是（工具与投影同一份词表） | 阶段 id / 文案只在 `projects/model/stage.js` 一处定义，工具与投影共用 |
| INV-8 文档与代码同变更 | 是 | README 版本历史 / roadmap / structure（新增投影说明）/ modules 台账 |
| INV-9 先提案后代码 | 是 | 本提案即产物 |
| 红线 R-A ~ R-L | 无 | R-C（依赖）、R-E（组合根堆业务）、R-L（ASCII 画界面）均规避 |
| D22 设计令牌 | 是（有豁免） | 宠物是**作品（artwork）**，允许自带配色；容器 / 菜单 / 工牌文字仍用宿主令牌（`references/ui-plugin.md`：「artwork may use its own colors」） |

## 4. 实现路径调研

| 路径 | 做法 | 传递机制 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | 双插件 + **会话投影契约**：本插件 host 注册 `vibeStudioStage`（summary、`wire.view` 输出 `{ v, id, label, tone, since }`，值由 `vibe_stage` 工具调用 + 技能调用推断折出）；宠物插件读 `useSessions(...)` 行上的 `projectionValues` + `useSessionStatus` | 会话列表行自带（宿主既有机制） | 中：本插件多一个投影单元 + 一个工具；宠物多一个「读投影 + 选会话」的小模块。风险：第三方投影的 `viewSchema` 运行时校验是否接受纯 JS `{ parse }`（需实测；不接受就退 C） | **推荐**：阶段与日志同寿、零自定义通道、宠物不认业务、缺一方都降级 |
| B | 双插件 + **client 服务推送**：宠物 client 用 `ctx.provide(...)` 暴露 `announce`，本插件 client 拿到阶段后调用 | 同一页面内的 Cordis client 服务 | 小（两端各几十行）；但**刷新即丢**、跨设备不同步、契约无版本、阶段事实源变成「谁最后喊」 | 只在「瞬时情绪 / 打字机效果」这类非持久态上作为 A 的补充，不作阶段通道 |
| C | 双插件 + **host 服务 + 宠物自有读面**：本插件 host 暴露阶段服务；宠物 host 注入它，自己开一条路由（或 SSE）给自己的 client | 两个 host 之间的 Cordis 服务 + 宠物自己的 HTTP | 大：两条 host 面 + 轮询/推送；口径从「日志」挪到「内存」 | 兜底方案：若 A 的投影校验在第三方包上走不通，或将来要把宠物搬到移动端 / 桌面壳 |
| D | **单插件**（本提案 v1）：宠物做进本插件，直接读本插件自己的状态 | 进程内 | 最小（约 8 个文件）；但宠物不可复用、阶段与宠物同寿、以后拆出去要重写一遍 | 若你只想「先看见效果」，选 D；想留出通用性就选 A |

**否决项（一句话）**：宠物直连本插件 HTTP 路由（多一跳 + 轮询，且把业务塞进通用件）；两插件互相 `require`（宿主明令禁止）；
`document.body` 直挂 DOM（丢宿主生命周期 / 主题 / 层级）；把阶段写成项目文件（违反 INV-5，且宠物要读盘）。

### 4.1 阶段词汇表（发布端唯一来源）

| id | 工牌文案 | 道具 | 触发（工具 / 技能） |
|---|---|---|---|
| `research` | 调研 | 放大镜 | `vibe_stage research`；`skill(vibe-studio-plan)`、`skill(project-diagnose)` |
| `plan` | 规划 | 夹板清单 | `vibe_stage plan`；`skill(vibe-studio-proposal)` |
| `build` | 执行 | 键盘 | `vibe_stage build`（改 `src/**` 前显式声明） |
| `verify` | 测试 | 试管 | `vibe_stage verify`；`test_run` / 闸门命令（`pnpm check`）之后 |
| `docs` | 文档同步 | 翻开的书 | `vibe_stage docs`；`skill(vibe-studio-docs)`、`skill(vibe-studio-ship)` |

- **显式工具优先**：`vibe_stage` 是权威声明（进会话日志、可回放）；技能推断只作兜底（模型没显式声明时也能看出大概）。
- 无阶段 = 空值（宠物不显示工牌）；不推断「收尾 / 提交」为第六态，先并进 `verify` / `docs`。

## 5. 改动清单

### 5.1 本仓（vibe-studio 侧：只发布阶段）

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/projects/model/stage.js` | 阶段词表（id / 文案 / 道具名）+ 归一化 + `vibe_stage` 参数校验（唯一实现源，INV-7） |
| `src/host/capabilities/projects/model/stage-projection.js` | 注册 `vibeStudioStage` 投影（stateVersion 1，fold `tool/call` 与 `tool/result`，`wire.view` + 手写 `parse`） |
| `src/host/capabilities/projects/controller/agent-tools.js`（或现有工具装配处） | 注册 agent 工具 `vibe_stage`（声明当前阶段） |
| `src/host/capabilities/projects/index.js` | 装配投影 + 工具（取不到 `sessionProjections` 只跳过） |
| `scripts/probe-host.mjs` | 断言：词表归一化、`apply` 对 stage 工具调用 / 技能调用的折叠、未知阶段回退、缺服务不注册 |
| `.vibe-studio/sketch/desk-pet.html` · `desk-pet--stage.html` | **本轮已落盘**（基态 + 阶段设计真源） |
| `docs/**` | README 版本历史、roadmap、structure（投影一节）、modules 台账 |

### 5.2 宠物插件（独立包，本仓只给契约）

建议包名 `dsh-desk-pet`，目录 `self-made/dsh-desk-pet/`，自带 AGENTS / roadmap / 提案 / 探针；最小形态 = 宿主半身空 `apply()` + client 半身：

| 文件（宠物仓） | 职责 |
|---|---|
| `package.json` | bundle patch + `dsh.client`（`platform: web`、`immediately: true` 便于首帧就位） |
| `client.js`（或 `src/client/**` 拼装产物） | 注册到 `shell.overlay`（id `desk-pet`、低 order 压在对话框下）；基态读 `useSessionStatus`；阶段读 `useSessions` 的 `projectionValues`；拖拽 / 吸附 / 本地偏好；道具 + 工牌 + 菜单 |
| `docs/**` | 它自己的契约说明：读哪些投影键、`StageWire` 形状、降级行为 |

## 6. 行为变化

- 装两个插件后：右下角出现宠物；跑会话时按基态换姿势；阶段推进时换道具与工牌。
- 只装宠物插件：照常显示基态，无工牌。只装本插件：**用户完全看不到任何变化**（没有宠物、没有 UI 变化，只有一条投影与一个工具）。
- 刷新 / 重放 / 分叉会话：阶段跟着日志回来，不需要重新声明。
- 本插件 host 侧：新增一个投影键（出现在会话列表行的 `projectionValues` 里，体积几十字节）与一个 agent 工具。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 第三方包注册投影时 `viewSchema` 要求真实 zod 实例 | 方案 A 走不通 | 改用方案 C（host 服务 + 宠物自有读面）；提案 §4 已写明判定点 |
| 阶段推断不准（技能没按顺序叫） | 工牌显示的不是真实阶段 | 显式工具优先；推断只兜底；需要时补「手动纠正」入口 |
| 投影键成为事实上的跨插件契约 | 改形状会打断宠物 | 值里带 `v: 1`；只增字段不删；宠物对未知 `tone` 显示通用徽章 |
| 列表行数据膨胀 | 每个会话多几十字节 | 只存 4 个短字段 + 时间戳；不存自由文本 |
| 两个插件版本错配 | 宠物读不到新字段 | 宠物只认自己支持的 `v`，其余降级为无工牌 |
| 浮层叠放（宠物盖住对话框） | 挡住宿主弹层 | 注册用低 `order`；宠物菜单可隐藏 |

## 8. 验证

**自动化（本仓）**：`pnpm check` 全绿；`probe-host.mjs` 新增断言（词表归一化、折阶段、技能兜底、未知阶段、缺 `sessionProjections` 不注册）。
**自动化（宠物仓）**：它自己的 client 探针断言（座位 id / order、基态优先级、阶段读取与降级、拖拽纯函数、本地偏好坏值）。

**实机（需要重启该 profile 的 GUI；两个插件都要装）**：

1. 只装宠物插件：宠物出现、随会话基态换姿势、无工牌。
2. 再装本插件并重启：让 AI 进入规划阶段（或显式声明 `plan`）→ 工牌变「规划」、手上出现夹板。
3. 依次走 调研 → 规划 → 执行 → 测试 → 文档同步：工牌与道具逐个切换，不需要开任何面板。
4. 刷新页面：阶段仍在（来自会话日志），位置与大小也仍在（本地偏好）。
5. 卸载本插件（或停用它）：宠物退回只显示基态，不报错、不出现空工牌。
6. 系统开「减弱动效」：动画停止，道具与工牌仍可辨。

**验收标准**：1-6 可复现；本仓 `pnpm check` 绿；宠物仓闸门绿；两插件互不 import（`grep` 无跨包引用）。

## 9. 需要你拍板

- [ ] 选哪条路径（推荐 **A**；只想先看效果选 D）
- [ ] 阶段词表是否就按五个（调研 / 规划 / 执行 / 测试 / 文档同步），要不要单独的「收尾 / 提交」
- [ ] 阶段推进由谁声明：只靠 `vibe_stage` 工具（准确、需要模型记得调，可在技能里写死）还是「工具 + 技能推断」双轨（默认）
- [ ] 宠物插件放哪：本仓 `self-made/dsh-desk-pet/`（独立包 + 独立 git 仓）还是并进别的仓
- [ ] 宠物本体是否保留自有暖黄与阶段色（默认保留；容器 / 文字仍走宿主令牌）

## 10. 实施记录

（批准后填写：实际改动、验证结果、与提案的偏差、遗留项）
