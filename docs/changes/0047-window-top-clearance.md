---
status: done
created: 2026-11-11
approved: 2026-11-11  # 用户实机反馈「在dsh左侧栏收起时插件面板会和dsh原生按钮重叠，修复一下这个bug」；当轮指定项（AGENTS §2.9 豁免），直接取路径 A
scope: src/client/kernel/theme.js, src/client/app.js, scripts/probe-client.mjs
requires: R-52
issue: macOS 桌面端（hiddenInset 标题栏）左栏收起后主面板铺到窗口左上角，插件面板标题行从 y=0 开始，压住红绿灯与 shell.leading 的「重新打开 / 新建会话」原生按钮
---

# 0047 macOS 桌面端窗口顶带避让（面板顶部不再压原生按钮）

> 关联需求：[R-52](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 关联提案：[0046](0046-sketch-panel-seat.md)（UI/UX 独立左栏入口，问题在它实机验收时暴露）、[0044](0044-sketch-topbar-consolidation.md)（顶栏收敛，标题行所在位置）

## 1. 背景与问题

**现象。** 用户在 DSH 桌面端（macOS）把左栏收起后反馈：**「插件面板会和 dsh 原生按钮重叠」**。
截图（2026-11-11）里，UI/UX 面板顶栏的标题行「Vibe Studio（本插件仓库）· UI/UX 工作台 · 示意图编辑器改版」
与 macOS 红绿灯（红 / 黄 / 绿）同处一条带：黄、绿灯压住标题文字；标题文字又压住 `shell.leading` 座里的
「新建会话」圆形按钮（截图里标题「UI/UX 工作台 · 示意图…」正好从该按钮上穿过）。

**根因（宿主契约，不是插件某一行 CSS 写错）。**

- DSH 桌面窗口用 `titleBarStyle: 'hiddenInset'`（`trafficLightPosition: { x: 16, y: 18 }`，`vibrancy: 'sidebar'`），
  网页内容从窗口顶部开始绘制，红绿灯是 macOS 画在网页之上的；DSH 用一条**窗口顶带**约定给内容让位。
- 框架在根元素发布 `--dsh-frame-top-clearance`：`html[data-platform='darwin']` 下固定 **48px**（全屏也不收回）。
  DSH 自己的**入口型主面板**都按它做顶部内边距——插件管理器 `.pageHead` / `.detailTop` 是
  `padding-top: calc(var(--plugin-page-top-inset) + var(--dsh-frame-top-clearance, 0px))`，注释写明
  「keeps the head below the window's top strip in both sidebar states so it never jumps」。
- 左栏在 macOS 上是**整列隐藏**而不是保留 56px 轨道（框架 CSS 原话：the darwin closed sidebar has no rail，
  主列直达窗口左缘）；此时框架额外挂 `shell.leading` 座（`top: 11px; left: 88px`，ui-sidebar 的重新打开 +
  New Session 两个 28px 控件），并发布 `--dsh-frame-leading-clearance: 160px`（全屏 84px）。
  内容抵达左上角的主面板才需要按它做行内让位（会话标题行就是这么做的）。
- 本插件三个入口（工作台 / 任务 / UI/UX）都注册在 `main` 槽、根是 `.vibe-shell`；此前 **没有任何顶部让位**：
  `.vibe-root` 顶部内边距是 0，页头 `.vibe-head` 只有 28px，示意图顶栏 `.vibe-sk-topbar` 是 `padding: 8px 0 10px`。
  于是标题行落在 y≈10–30，正好在窗口顶带里 → 与红绿灯 / leading 座按钮重叠。

**影响范围。** macOS 桌面端三个入口都受影响（工作台 / 任务的标题行、UI/UX 的顶栏都是同一位置）；
侧栏展开时红绿灯在侧栏列上方、主面板从侧栏右边开始，看起来「不重叠」，所以问题只在**收起侧栏**时暴露；
Web 端与 Windows（caption 行由框架 `.frame` 的 padding 让位）没有这个问题。

**已装版本的契约核对。** 用户运行的 DSH 桌面 app（`@deepseek-ai/dsh-desktop` 0.2.2-rc.1）里能直接搜到
`html[data-platform=darwin]{--dsh-frame-top-clearance:48px}`、`[data-platform=darwin] .frame[data-sidebar-collapsed]{--dsh-frame-leading-clearance:160px}`
与插件管理器 `pageHead` 的用法（在 `app.asar` 的 web client 产物中逐字比对），说明修好插件侧即可生效，**不需要动宿主**。

## 2. 目标与非目标

**目标**

1. macOS 桌面端（`html[data-platform='darwin']`）三个入口的主面板内容整体下移 DSH 发布的窗口顶带，
   标题行 / 顶栏不再与红绿灯、leading 座原生按钮重叠（侧栏展开与收起、全屏都不跳）。
2. 只消费宿主变量（`--dsh-frame-top-clearance`），**不写死 48px**；宿主改值时跟随。
3. Web / Windows / 探针行为不变（变量不存在 → fallback 0）。
4. 一处改动覆盖三个入口，不逐页改标题行。

**非目标**

- 不改 DSH 宿主（不新增插件专用让位 / 不请求框架包一层）。
- 不用 `--dsh-frame-leading-clearance` 做行内让位（内容离开左上角后不需要；这是会话式标题行的做法，
  见路径 B / 候选）。
- 不把窗口顶带做成 `data-window-drag` 拖拽区（侧栏收起时窗口拖动可另立候选；本轮只修重叠）。
- 不动契约 / host 路由 / 存储 / 草图格式。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 否 | 不新增业务逻辑；只是基础样式块一条规则 |
| INV-2 双半身单向契约 | 否 | 纯 client 样式，不发请求 |
| INV-3 永不 crash boot | 否 | 纯 CSS；变量缺失时 fallback 0px，样式注入失败也不影响功能 |
| INV-4 / D22 零依赖 + 令牌 | 是（正向） | 只用宿主发布的 CSS 变量与 `--dsw-*` 体系，不写死颜色 / 尺寸、不引第三方 CSS |
| INV-5 写盘纪律 | 否 | 不写盘 |
| INV-8 文档与代码同变更 | 是 | README 版本历史 + 本提案 + roadmap + 台账同变更 |
| INV-9 先提案后代码 | 是（豁免） | 用户当轮明确指定「修复一下这个bug」（AGENTS §2.9 豁免项）；仍登记 `R-52` 并以本提案作实施记录（同 R-42 / R-44 口径） |
| 红线 R-A ~ R-J | 无 | — |

## 4. 实现路径（≥ 2 条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（采用）** | 三个入口共用的 `.vibe-shell` 在 `html[data-platform='darwin']` 下加 `box-sizing: border-box; padding-top: var(--dsh-frame-top-clearance, 0px)`；内容整体下移一条顶带 | `src/client/kernel/theme.js` 基础样式块 1 条规则（+ `app.js` 暴露样式块给探针） | 与 DSH 入口页（插件管理器）口径一致、一处覆盖三个入口、不量 DOM；代价是 darwin 上顶部固定让出 48px（面板可用高度略减），顶带本身**不可拖拽**（非目标） | ✅ 简单、稳、与宿主约定一致 |
| B | 只给标题行 / 顶栏做行内让位：`padding-inline-start: max(0px, calc(var(--dsh-frame-leading-clearance, 0px) - <已有内边距>))`（会话 `.titleRow` 做法），顶栏同时标 `data-window-drag` 成为拖拽行 | 三个入口的页头 / 顶栏 + 下拉菜单的 no-drag 校验 | 不占垂直空间、保留窗口拖拽；但只在「收起且内容在左上角」时缩进（展开 / 收起会横跳），顶栏内部布局要重排，拖拽行与内联菜单 / 弹层叠放风险高，且我们是入口页不是会话页 | ❌ 风险与收益不匹配 |
| C | 改 DSH 宿主：框架给所有插件主面板自动让位 | 不在本仓库 | 用户安装的是正式构建（0.2.2-rc.1），插件不能要求用户换宿主；也违背插件自包含 | ❌ 超范围 |

> 用户当轮指定的是「修复这个bug」而非选路；按 AGENTS §2.9 当轮指定项豁免，直接取推荐路径 A，不再等选路。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/kernel/theme.js` | `BASE_STYLES` 新增 `html[data-platform='darwin'] .vibe-shell { box-sizing: border-box; padding-top: var(--dsh-frame-top-clearance, 0px); }`，注释写清窗口顶带 / 变量来源 / 只对桌面端生效 |
| `src/client/app.js` | `__internals` 暴露 `BASE_STYLES`（探针据此断言规则；运行行为零变化） |
| `scripts/probe-client.mjs` | 新增 §8.6：规则存在且是 darwin 限定、`padding-top` 取变量带 0px fallback、`box-sizing: border-box`、不写死像素、`PanelShell` 根确为 `.vibe-shell` |
| `lib/client.js` | 由 `scripts/build-client.mjs` 重新拼装（产物随源码提交） |

## 6. 行为变化

- macOS 桌面端：三个入口的面板内容下移 48px（窗口顶带），标题行 / 顶栏不再被红绿灯与「重新打开 / 新建会话」按钮压住；
  侧栏展开 → 收起的切换不跳动（两种状态同一内边距）。
- Windows / Web：零变化（Windows 的 caption 行由框架让位，Web 没有窗口 chrome）。
- host / 契约 / 路由 / 存储：零变化。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 顶带占掉 48px 可用高度 | UI/UX 编辑器画布略矮、工作台首屏内容下移 | 删掉该规则即回到旧布局（视觉回退，无数据影响） |
| 宿主将来不发布该变量 | fallback 0px → 退回旧行为（仍会重叠，但不会报错 / 白屏） | 跟随宿主契约升级；探针会提醒变量名变化 |
| 顶带不可拖拽窗口 | 侧栏收起时窗口顶部空白区不能拖窗（原本也不能拖） | 如需，另立候选给顶带加 `data-window-drag` 空条（见 §9） |

## 8. 验证

**自动化**

- `node scripts/build-client.mjs` → 产物更新（`lib/client.js`）。
- `node scripts/probe-client.mjs` → 新增 §8.6 断言通过（条数以脚本输出为准）。
- `pnpm check` 全绿（host 探针不变、文档闸门 / 台账 / 检索自测均通过）。

**手动（需重启该 profile 的 GUI，client 产物变化）**

1. macOS 桌面端打开插件 → 左栏收起：UI/UX 面板标题行与顶栏落在红绿灯 /「重新打开 / 新建会话」按钮**下方**，无重叠。
2. 左栏展开再收起：标题行垂直位置不跳；工作台、任务两个入口同样不重叠。
3. 窗口全屏（红绿灯隐藏）：内容仍在顶带下方，leading 按钮不压内容。
4. Web GUI：面板顶部没有多出 48px 空白（行为与改动前一致）；Windows 桌面端顶部由 caption 行让位，无双重留白。

**验收标准**：侧栏收起时，三个入口的顶部标题行与任何原生按钮无几何重叠；侧栏展开 / 收起切换无垂直跳动。

## 9. 需要你拍板

- [x] 实现路径：用户当轮指定「修复这个bug」→ 按推荐路径 A 实施（AGENTS §2.9 豁免，不再等选路）。
- [ ] 候选（不占号）：是否把窗口顶带做成可拖拽区（`data-window-drag` 空条），让侧栏收起时也能从面板顶部拖窗。
- [ ] 候选（不占号）：窄窗口 / 抽屉形态下是否改用 `--dsh-frame-leading-clearance` 的会话式行内让位。

## 10. 实施记录

- **实际改动**：
  - `src/client/kernel/theme.js`：基础样式块加 darwin 限定的 `.vibe-shell` 顶带规则（注释含来源与不做写死值的理由）。
  - `src/client/app.js`：`__internals` 增 `BASE_STYLES`（只给探针，运行行为不变）。
  - `scripts/probe-client.mjs`：新增 §8.6 四类断言 + `PanelShell` 外壳类名断言。
  - 重新拼装 `lib/client.js`。
- **验证**：`pnpm check` 全绿；client 探针新增断言通过（条数以脚本输出为准）；host 探针零改动。
- **偏差**：无（路径 A、改动面与 §5 一致）。
- **遗留**：§9 两条候选（顶带拖拽、窄窗口行内让位）未做，按非目标保留。
- **实机**：需重启该 profile 的 GUI（client 产物变化）；重启后按 §8 手动步骤验收。
