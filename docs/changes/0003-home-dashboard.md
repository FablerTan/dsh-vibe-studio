---
status: done            # 用户当轮指定「继续做主页看板」→ 视为已批准并直接实施，实施记录见 §10
created: 2026-11-04
approved: 2026-11-04
scope: src/client.js, scripts/probe-client.mjs, README.md, docs/*
requires: R-8           # 主页看板 + 两个入口（docs/roadmap.md）
issue: 主页看板（左栏入口 + 项目卡片列表 + 空态 + 新建/纳管入口按钮）在 GUI 里不可见，R-8 无法验收
---

# 0003 主页看板（R-8）

> 关联需求：[R-8](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 选座依据：上级渲染树 [`dsh-ui-render-tree.md`](../../../../docs/dsh-ui-render-tree.md)；
> 另按当前宿主（DSH 0.2.1-rc.5 的 client-ui-renderer / client-ui-sidebar / client-ui-layout）核对过
> `main`(keyed) 与 `sidebar.panellist`(list) 的注册协议仍然成立。

## 1. 背景与问题

v0.4.0 只有 host 数据面（`projects` / `project` / `run` / `state` / `cancel`）与脚手架引擎，
client 半身是空壳：GUI 里既看不到「工作台」入口，也看不到被管理的项目。产品愿景（[product-vision.md](../product-vision.md) §2.1）
的第一页就是主页看板，roadmap 的 R-8 因此卡在「未立项」，L1「能看见」不成立。

本提案落地 R-8 的最小闭环：**左栏入口 + 主面板 + 项目卡片 / 空态 / 错误态 + 新建与纳管两个入口按钮**。
创建子页（R-9）与纳管子页（R-10）不在本提案内——两个按钮只作为入口存在，向导本体由后续切片接。

## 2. 目标与非目标

**目标**

- `sidebar.panellist`（list）注册「工作台」入口图标，id = `vibe-studio`，label 用 thunk（D4）。
- `main`（keyed）注册同名 key 的面板：项目卡片（显示名 / 模板与 id / 绝对路径 / 状态徽标）。
- 空态两种引导：没配扫描目录（`config.projectParent`）/ 还没有被管理的项目。
- 读取失败给可读错误 + 提示 + 「重试」；已有数据时刷新失败保留旧结果（stale 提示）。
- 「刷新」只读；**新建项目 / 纳管已有项目**两个按钮存在并说明向导未上线（不伪造写盘入口）。
- 缺 `slots` 服务 / 注册抛错 / fetch 失败一律降级，不白屏、不抛未捕获异常（INV-3）。

**非目标**

- 创建子页、纳管子页、项目详情子页、会话交接、agent 工具（R-9 ~ R-13）。
- 列表状态枚举扩展（「有差异 / 检查失败」）——本切片只用 host 现有的 `ready` / `invalid`。
- locale 双语、错误分级（R-14）；本轮文案为中文常量 + label thunk，切语言留到 R-14。
- 不接 Vite / JSX 构建链、不建 `src/client/**` 分层目录（见 §4 路径 B 的触发条件）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 面板只展示 host `projects` 的结论；不复制 id / 模板 / manifest 校验。 |
| INV-2 双半身单向契约 | 否 | client 只 `fetch` `GET /dsh-vibe-studio/projects`（同源相对路径）+ 读注入的 `slots` 服务；不读写文件、不跑进程、不 import 宿主包。 |
| INV-3 永不 crash boot | 是（满足） | 取不到 `slots` 静默 warn 后返回；注册 / 装配异常内部兜住；fetch 失败进错误态。 |
| INV-4 零外部运行时依赖 | 否 | 未新增依赖；只 `require('react')`（宿主静态模块表提供），未打包任何宿主包。 |
| INV-5 副作用只在用户点击后 | 是（满足） | 本轮只有只读请求；两个入口按钮不写盘（向导未上线），点击只给说明。 |
| INV-6 长任务不阻塞 | 否 | 本切片无长任务；刷新请求可 Abort。 |
| INV-7 面板与工具共用 operation 层 | 不适用 | 面板只调读面路由；工具 `project_init` 仍后置（R-13）。 |
| INV-8 文档与代码同变更 | 是（满足） | README（状态 / 用法 / 结构 / 版本历史）、roadmap（R-8 ✅）、mainline（基线 / 推进顺序 / 验收）、structure（client.js 过渡态与拆分触发条件）、AGENTS（地图 / 闸门）、本提案同变更。 |
| INV-9 先提案后代码 | 是（豁免） | 用户当轮明确指定「继续做主页看板」= R-8 具体项，属 AGENTS.md §2 第 9 条豁免；本文件作为提案记录，路径取舍见 §4。 |
| 红线 R-A ~ R-K | 无 | 未复制校验（R-A）/ 未在 client 读写文件或跑进程（R-B）/ 未引入依赖（R-C）/ 未静默写盘（R-D）/ 入口仍是注册 + 装配，逻辑在本文件内按 Model→VM→View 分段（R-E 的过渡态允许项，见 structure.md §3）/ 无长任务（R-F）/ 面板与工具没有两套校验（R-G）/ 跑的是完整 `pnpm check`（R-H）/ 结构变更按既有迁移路线（R-I，本切片未接构建链）/ 未重启 DSH（R-J）/ 未在文档里写第二份模板规则（R-K）。 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（采用）** 手写 classic-script 单文件 | `src/client.js` 内按 Model（纯函数：信封解析 / 归一化 / 空态判定）→ ViewModel（`useDashboard`）→ View（`PanelIcon` / `ProjectCard` / `EmptyState` / `DashboardPanel`）→ 装配（`apply` 注册两处座位）分段；React 用 `require('react')` + `createElement`，不写 JSX。 | 1 个源文件 + 1 个探针；不改 `exports` / `files` / 构建链。 | 需要手写 `createElement`（比 JSX 冗长）；单文件会随页面变多而变大。收益：零依赖、零构建步骤、当前 profile 链路不变，`node --check` + 探针即可回归。 | **采用**：R-8 只有一页，structure.md §3 明示单文件过渡态允许；把构建链留到真正需要时（见路径 B）。 |
| B 现在接 Vite + TSX + MVVM 目录 | 依 structure.md §7 第 3 步：`src/client.tsx` + `src/client/{model,viewmodel,view}`，新增 `vite.config.ts` / `tsconfig.json` / `scripts/wrap-client.mjs`，产物 `lib/client.js`，改 `exports` / `files` / `check-docs` 的 GENERATED。 | 装配面 + 构建链 + 产物 + 闸门全部变化（红线 R-I 的「接构建链」）。 | 需要装 devDeps（vite / react / ts / typescript / plugin-react），产物入库、检查链变长；对一个卡片页是过度工程。 | 暂不采用：等到 R-9 创建子页（表单 + 计划预览 + 日志）或 R-10 纳管（差异预览）把页面数推到 2+ 时，另行提案一次性迁移；本切片已在 structure.md §7 写下触发条件。 |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client.js` | 空壳 → 主页看板：Model 纯函数（`normalizeProjects` / `emptyKindOf` / `fetchProjects` / `stateMeta`）、VM hook `useDashboard`、View 组件、`apply` 注册 `main`(key=`vibe-studio`) 与 `sidebar.panellist`(id=`vibe-studio`)。 |
| `scripts/probe-client.mjs` | 新增：假 `ModuleLoader` / 假 React / 假 slots，26 项断言覆盖注册契约、信封解析、错误码、空态、降级、探针开关不污染运行时。 |
| `package.json` | 版本 0.5.0；description 更新；`check` 追加 `node scripts/probe-client.mjs`。 |
| `cordis.patch.yml` | 注释里的当前状态与 client 座位说明更新（不改装配面本身）。 |
| `README.md` | 状态横幅 / 用法（左栏入口与看板）/ 结构 / 待落地 / 开发命令 / 版本历史 v0.5.0。 |
| `docs/roadmap.md` | R-8 ✅（v0.5.0）；当前状态与重排说明更新。 |
| `docs/mainline.md` | 版本基线 v0.5.0；§1 状态、§3 推进顺序第 2 项、§6 验收门槛补 client 探针。 |
| `docs/structure.md` | 基线 v0.5.0；§2 目录树 client.js 说明；§7 新增 2.1 小节（过渡态与拆分 / 接链触发条件）；§8 自检补 client 探针。 |
| `AGENTS.md` | 状态横幅、目录地图（client.js / client/ / scripts/）、闸门与自检命令。 |
| `docs/changes/README.md`、本文件 | 提案索引与记录。 |

## 6. 行为变化

- GUI 左栏出现「工作台」入口；点击进入主页看板（中列由 keyed `main` 分发，不改 shipped 的 `conversation` key）。
- 有项目时显示卡片（显示名 / 模板与 id / 绝对路径 / 状态）；无项目时显示两种空态之一；读取失败显示错误 + 重试。
- 「刷新」重新只读扫描；两个入口按钮展示说明提示（**不写盘**）。
- host 路由 / 引擎行为无变化。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 宿主 slot 协议再变（`main` / `sidebar.panellist` 的 kind 或注册字段） | 入口或面板不出现（不 crash） | 删 `src/client.js` 的两段注册即可回到 v0.4.0 空壳；探针的注册契约断言会先失败。 |
| `require('react')` 的 CJS 交错方式与打包插件不同 | 组件初始化失败 | 组件是纯函数；探针已用假 React 验证导出与注册面；真机验证按 §8 手动步骤。 |
| `projects` 返回值未来加字段 / 改形状 | 卡片少显示或整板失败 | `normalizeProjects` 防御式跳过坏条目；host 契约有 24 项探针保护。 |
| 卡片数量很大时布局变慢 | 长列表渲染压力 | 目前按 auto-fill 网格渲染；超过阈值再引入虚拟滚动（另开需求）。 |

## 8. 验证

**自动化**（当前工作区实测全绿）：

```bash
pnpm check                    # 语法 + host 探针 24 项 + client 探针 26 项 + 文档闸门
node scripts/probe-client.mjs # 单独跑 client 探针
```

client 探针覆盖（可判定）：

- 模块注册：`window.__ModuleLoader__.load` 的 id = `dsh-vibe-studio`，导出 `name` / `inject:['slots']` / `apply`；
- 座位契约：`main.key` 与 `sidebar.panellist.id` 相等、`order` 是数字、`label` 是返回非空字符串的 thunk、两处组件都是函数；
- 降级：缺 `slots` / 非对象 ctx / register 抛错 / Proxy 服务访问抛错都不外抛；
- 数据契约：成功信封归一化（坏条目跳过、未知状态原样显示）、失败信封带 code、网络失败 `NETWORK`、坏 JSON `INVALID_RESPONSE`；
- 空态：没配目录 = `no-parent`、目录可读无项目 = `no-projects`、有项目 = 空；
- 探针开关不污染运行时（子进程验证无 `__internals`）。

**实机**（需用户重启该 profile 的 GUI；agent 不自行 kill / 重启）：

1. 桌面端重启加载本插件的 profile（当前是 `desktop`）；
2. 左栏出现「工作台」入口 → 点击，中列出现「项目看板」；
3. 未配 `config.projectParent` 时：显示「还没配置项目目录」空态；配置后重启 → 卡片列表；
4. 配一个带 `vibe-studio.json` 的项目 → 卡片显示显示名 / 模板 / 绝对路径 / 「就绪」；
5. 把插件 host 半身停掉（或删路由）→ 点「刷新」→ 出现「读不到项目清单」+「重试」，页面不白；
6. 两个入口按钮 → 出现「向导尚未上线」说明，且不产生任何写盘。

## 9. 需要你拍板

- [x] 路径：用户当轮指定「继续做主页看板」→ 采用路径 A；若要现在接 Vite 构建链，另开提案。
- [x] 面板 id：`vibe-studio`（product-vision §7 的建议默认值 / D10 待定项）。
- [ ] 入口文案「工作台」是否合适（备选：Vibe Studio / 项目）；改文案只需改 `panelLabel()`。

## 10. 实施记录

- 2026-11-04：按用户当轮指定实施路径 A，落地 v0.5.0。
- 改动：`src/client.js`（主页看板 + 两处座位注册）、`scripts/probe-client.mjs`（26 项断言，含假 React 渲染）、`package.json
  （0.5.0 + check 追加 client 探针）、`cordis.patch.yml` 注释、README / roadmap / mainline / structure / AGENTS / 本文件。
- 验证：`pnpm check` 全绿（host 24 项 + client 26 项 + 文档闸门）。
- **实机验收（2026-11-04，重启 desktop profile 的 GUI 后）**：左栏出现「工作台」入口与自绘图标，
  点击进入后中列渲染「项目看板」——说明 `sidebar.panellist` 与 `main` 两处座位在真实宿主里注册成功；
  未配 `config.projectParent` 时按 §8 第 3 步显示「还没配置项目目录」空态 + 两个入口按钮 + host 警告，
  **读取成功**（若是路由不通会落到错误态），刷新按钮可用。卡片列表与错误态仍需配好父目录 / 停 host 半身后复验。
- 与提案偏差：无。
- 遗留：创建子页（R-9）、纳管子页（R-10）、详情子页（R-12）、locale 双语（R-14）；页面数到 2+ 时另开提案接
  Vite + MVVM 目录（structure.md §7 第 3 步）。小修：未配父目录时「meta 行 + host 警告条 + 空态」三处重复提示，
  可在 R-9 一起收敛为「空态只保留一处引导」。
