---
status: draft
created: 2026-11-25
approved:
scope: src/client/capabilities/pet, src/client/app.js, scripts/build-client.mjs, scripts/probe-client.mjs, .vibe-studio/sketch/desk-pet.html, docs
requires: R-103
summary: 在宿主全帧浮层注册一只可拖拽宠物，用姿势 / 徽标 / 气泡表达会话运行状态（待机 · 干活 · 等你 · 完成 · 失败），零 host 改动、零新依赖、不占座位；位置与大小存浏览器本地。
issue: 想知道 DSH 在跑什么、有没有事等我，现在只能主动扫会话列表或标题栏；缺一个始终可见、又不挡操作的状态出口。
---

# 0102 桌面宠物：状态可见的可拖拽浮层

> 并行分支纪律（v0.68.0）：分支只写本提案与分片，不要改 `README` / `package.json` / `roadmap` / 索引 / 台账 index；
> 版本条目写成 `docs/changelog/pending-<slug>.md`，由合并点的 `node scripts/integrate.mjs` 分配版本号。

> 关联需求：[R-103](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 设计真源：[`.vibe-studio/sketch/desk-pet.html`](../../.vibe-studio/sketch/desk-pet.html)（五姿势 + 拖动态 + 菜单弹层，设计说明在同名 `notes.json`）

## 1. 背景与问题

**现象**：想知道「DSH 现在在干什么、有没有事等我」只能主动找——打开工作台主页看「运行中会话」，
或者扫会话列表的标题与状态胶囊。干活时注意力在会话里，这个信息没有出口。

**需求（用户原话）**：「显示一个宠物，可以拖拽位置……后续还会根据 dsh 的运行状态变化动作」。
所以两件事：**能拖的常驻小部件** + **状态 → 动作**的可扩展映射。

**技术前提（已核实）**：

- 宿主有专门的全帧浮层座位 `shell.overlay`（`list` / `scope: root` / `replaceRisk: none`），
  层本身点击穿透、直接子元素自动接收指针事件；种子文档明确把「badge / toast / status pill」这类浮起件指向它
  （`packages/client/ui-layout/src/client/AppFrame.tsx:281,328`、`AppFrame.module.css:363-372`、
  `packages/client/ui-layout/src/client/index.ts:107`；本仓速查见 `docs/dsh-ui-render-tree.md` §2.1 / §3.1 / §4）。
- 该座位的占用者拿到全套全局标准 props，其中 `useSessionStatus` 已经是**现成的运行状态事实源**：
  `running` / `pendingInteraction` / `completionUnread` / `completionFailed`（`packages/client/ui-session-status/src/client/status.ts:19-36`），
  由 `ctx.remote.$on(api-session/status)` 实时喂入；`pendingInteraction.kind` 的实际取值为 `approval`（ui-approval）与 `question` / `plan-review`（ui-user-questions）。
- 因此**不需要改 host**：没有新路由、没有新数据口径、没有轮询。

## 2. 目标与非目标

- 目标：
  1. 宠物常驻全帧浮层，可拖动、松手吸附边缘、位置记住，窗口缩放后不跑出边界。
  2. 五种互斥姿势由宿主标准 props 推导：待机 / 干活中 / 等你处理 / 刚完成 / 失败；
     姿势 + 徽标形状 + `aria-label` 三通道同时表达，不靠颜色单独表意。
  3. 需要人动手的状态（等你 / 完成 / 失败）出一枚气泡，按钮直接跳到对应会话。
  4. 菜单提供「复位位置 / 大小 / 暂时隐藏」；缺 slot、缺标准 props 时静默降级（不注册或退化为静态宠物）。
- 非目标（明确不做）：
  - 不做养成数值、皮肤商店、多宠物、语音；不把宠物做成任务 / 审批的新入口（不代点审批）。
  - 不做跨设备同步：位置 / 大小 / 开关只存浏览器本地，不写项目目录、不写 host 存储。
  - 不改 host 任何路由、任务库、`.vibe-studio/**` 数据；不新增运行时依赖。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 不碰模板 / 校验 / id 推导 |
| INV-2 双半身单向契约 | 是（client 内） | 只用 `slots` 注入 + 座位标准 props，不发新请求、不 import 宿主私有组件 |
| INV-3 永不 crash boot | 是 | 取不到 `slots` / `useSessionStatus` 只 warn 一次并降级，不抛错 |
| INV-4 零外部运行时依赖 | 是 | 内联 SVG + CSS keyframes；不引 Lottie / 图标包 / 图片资源（`lib/client.js` 仍自包含） |
| INV-5 副作用只在用户点击后 | 是（收窄） | 只写浏览器本地偏好（位置 / 大小 / 隐藏），用户拖完 / 点完才写；不落盘项目与 host |
| INV-6 长任务不阻塞 | 否 | 无后台任务 |
| INV-7 面板与工具共用 operation 层 | 否 | 不新增 operation / 工具 |
| INV-8 文档与代码同变更 | 是 | README 版本历史 / roadmap / structure §3 / modules 台账 / 本提案 |
| INV-9 先提案后代码 | 是 | 本提案即产物 |
| 红线 R-A ~ R-L | 无 | R-C（依赖）、R-E（组合根堆业务）、R-L（ASCII 画界面）均已规避 |
| D22 设计令牌（需一次例外） | 是 | 气泡 / 徽标 / 菜单 / 焦点环全部走 `--dsw-*`；**只有宠物本体**用 3 色自有身份色，见 §9 待拍板项 |

## 4. 实现路径调研

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | client 新增 `capabilities/pet/`：`seat.js` 以 `slots.inject(shell.overlay)` + `register({ name: shell.overlay, id: vibe-pet, order: -40 })` 注册；`viewmodel/use-pet.js` 读 `useSessionStatus` / `useSessions` 标准 props 得姿势；`model/` 三个纯函数模块（状态优先级、位置夹取与吸附、本地偏好）；`view/` 内联 SVG 五姿势 + CSS keyframes + 菜单 dialog；`localStorage` 存位置 / 大小 / 开关 | 新增 8 个 client 文件 + `app.js` 一行装配 + `build-client.mjs` SOURCES + `probe-client.mjs` 断言 + 文档 | 中：8 个文件、约 500 行；拖拽要自己实现（pointer 事件 + 夹取）但可拆成纯函数测。风险：浮层条目叠放次序、旧宿主缺标准 props | **推荐**：零 host 改动、零依赖、座位语义完全对口、状态口径复用宿主唯一事实源 |
| B | 不做宠物，改在会话头 `conversation.session.header.utilities`（list/纯增量）加一枚全局状态胶囊 | 2 个文件 | 小 | 不满足需求：不可拖、没有「宠物」形态；且该座位是 `session` scope，空白 hero 不出现 |
| C | host 新增 `/pet/state` 读面（host 聚合 running / pending / error）+ client 5s 轮询；宠物视觉走位图精灵（data URI） | host 路由 + model + 探针 + client 轮询 + 图片资源 | 大：多一套聚合口径（与宿主 `sessionStatus` 双份事实）、轮询放大、图片内联膨胀 | 不推荐：唯一好处是外部客户端可复用；等真要做独立桌面吉祥物时再评估 |

**否决项（一句话）**：`document.body` portal 旁路 slot（丢宿主生命周期 / 主题 / 层级契约）；canvas / Lottie（INV-4）；
位图精灵（client 产物是单文件，图片只能 data URI 内联，体积与维护都差）；把宠物注册进 `main` / `rightbar` / `sidebar` 任何 single 座位（会盖掉宿主 UI）。

## 5. 改动清单（按 A 路径）

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/pet/constants.js` | 座位 id / `order` / 尺寸档 / `localStorage` key / 姿势枚举 |
| `src/client/capabilities/pet/model/pet-state.js` | 纯函数：状态表 → 姿势（优先级 等你 > 失败 > 完成 > 干活 > 待机），未读 / 失败 / 等待的映射 |
| `src/client/capabilities/pet/model/pet-position.js` | 纯函数：边界夹取、吸附最近边、百分比换算、单击 / 拖拽位移阈值 |
| `src/client/capabilities/pet/model/pet-prefs.js` | 本地偏好读写（位置 / 大小 / 隐藏）+ 坏值与无 `document` 兜底 |
| `src/client/capabilities/pet/viewmodel/use-pet.js` | 读标准 props 得姿势；pointer 拖拽状态机；菜单与气泡动作 |
| `src/client/capabilities/pet/view/pet.js` | 内联 SVG 五姿势 + 徽标 + 气泡 + 菜单 `<dialog>` |
| `src/client/capabilities/pet/view/theme.js` | `registerStyleBlock(pet, css)`，气泡 / 徽标 / 菜单 / 焦点环全部消费 `--dsw-*` |
| `src/client/capabilities/pet/seat.js` | `shell.overlay` 注册 + 降级（缺 slots 不注册，缺标准 props 退化为静态待机） |
| `src/client/app.js` | 装配处加一次 `registerPetSeat(ctx)`（抛错只 warn，守 INV-3） |
| `scripts/build-client.mjs` | `SOURCES` 登记 8 个新文件（漏登记构建即红） |
| `scripts/probe-client.mjs` | 新增断言：座位 id / order、五态优先级表、夹取与吸附、位移阈值、缺 slots / 缺 props 降级、样式块注册 |
| `.vibe-studio/sketch/desk-pet.html`（+`notes.json`、`index.json` 状态 `new`） | **本轮已落盘**，设计真源 |
| `docs/**` | README 版本历史、roadmap 状态、structure §3（新增 capability 目录）、`docs/modules/units/*` 台账 |

## 6. 行为变化

- 首次加载后右下角出现宠物（待机），不改变任何既有布局；浮层只占 96×96，其余区域照常点击穿透。
- 会话状态变化时姿势 / 徽标切换；等你 / 完成 / 失败时出气泡，按钮跳到该会话。
- 拖动整只宠物移动、松手吸附边缘；单击打开菜单（复位 / 大小 / 隐藏）。
- 刷新后位置与大小保留；宿主没提供 `slots` 或标准 props 时：不注册 / 退化为静态待机，不报错。
- host 侧零行为变化（无新路由、无新写面）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 浮层条目叠在宿主对话框 / toast 之上 | 挡住设置弹层等操作 | 注册用低 `order`（-40）让宠物压在其它浮层条目下；仍冲突则删 seat 注册 |
| 旧宿主没有 `useSessionStatus` 标准 prop | 拿不到状态 | 运行时检查：缺 props 只渲染静态待机（仍可拖）；再不行直接不注册 |
| 宠物自有配色与 D22 冲突 | 视觉体系出现第二种取色口径 | 只限宠物本体 3 色；气泡 / 徽标 / 菜单全令牌。拍板不同意就整体令牌化（单色宠物） |
| 拖拽把宠物拖出视口 / 被窗口缩放甩出边界 | 找不回来 | 位置按边缘 + 百分比存，渲染时重新夹取；菜单「复位」兜底 |
| 单击与拖拽误判 | 想开菜单却拖走 | 位移阈值 4px，未超阈值按单击处理；菜单另有键盘入口 |
| 探针需要真 DOM 事件 | 测试脆弱 | 拖拽状态机与夹取做成纯函数，探针只测纯函数 + 注册参数 |

## 8. 验证

**自动化**：`pnpm check` 全绿（`build-client` 清单覆盖、client 探针新增断言、文档配对 / 索引 / 体量棘轮）。
探针断言点：注册参数（`name` / `id` / `order`）、五态优先级（含并发组合）、边界夹取与吸附、位移阈值、
本地坏值兜底、缺 `slots` 不注册、缺标准 props 降级、样式块注册。

**实机（需要用户重启该 profile 的 GUI）**：

1. 装入 profile → 重启 GUI → 右下角出现宠物，页面布局不变、其余区域可正常点击。
2. 发一轮会话：跑动时「干活中」；结束出「刚完成」气泡，点按钮跳到该会话。
3. 触发一次审批：切「等你处理」并出气泡；处理完回待机。
4. 制造一次失败轮次：切「失败」并出气泡。
5. 拖到左边缘松手吸附；缩放窗口仍在边界内；刷新后位置保留。
6. 系统开「减弱动效」：动画停止，姿势与徽标仍有差异。
7. 键盘：Tab 能聚焦宠物，Enter 打开菜单，「复位」可回到右下角。

**验收标准**：以上 1-7 可复现；`pnpm check` 绿；host 路由清单无变化。

## 9. 需要你拍板

- [ ] 选哪条实现路径（推荐 **A**）
- [ ] 宠物本体是否允许自有 3 色身份色（默认允许；气泡 / 徽标 / 菜单仍全令牌）
- [ ] 状态口径：聚合全部会话（默认，后台派单也看得见）还是只跟随当前主视图会话
- [ ] 位置 / 大小存浏览器本地（默认）还是跟着 profile 走（跨设备一致，但要多一条 host 写面）
- [ ] 是否要第六态「空闲 N 分钟 → 睡觉」（默认不做，先把五态跑顺）

## 10. 实施记录

（批准后填写：实际改动、验证结果、与提案的偏差、遗留项）
