---
status: draft            # draft | approved | done | rejected
created: 2026-11-14
approved:                # 用户批准后填写（日期）
scope: .vibe-studio/sketch, src/client/kernel, src/client/capabilities/projects, scripts/probe-client.mjs
requires: R-67
issue: 工作台 6 页的视觉与交互细节偏离 hci-design 视觉基线（字号与间距不成档、五态与动效降级缺失、瞬时提示进文档流），且没有页面稿作为视觉单一源；按「先稿后码」自举重画，并补上可机械判定的档位断言
---

# 0064 工作台 6 页自举重画（对齐 `hci-design` 视觉基线与坑库）

> 关联需求：[R-67](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 视觉判据：[visual-baseline.md](../../src/assets/skills/hci-design/references/visual-baseline.md)（D50 角色表 + 硬指标）、
> [review.md](../../src/assets/skills/hci-design/references/review.md)（行为与状态先查）、
> [pitfalls.md](../../src/assets/skills/hci-design/references/pitfalls.md)（P-1 / P-2）

## 1. 背景与问题

`R-67` 的立项原话是「用升级后的 `project-ui` 重画插件自身界面」（自举）：先画 `sketch/*.html` → 画布标注 →
按标注改 `theme.js` 与页面组件。前置条件已就绪——`R-66`（D50）把视觉决策收敛成**不含色值的角色表 + 十条硬指标**，
`R-68`（D51）补上评审程序与事故坑库；本需求一直卡在「待提案」。

**现状与证据**（命令均可复核，数值只作判断依据，不作为闸门判据）：

| 现象 | 复核命令 | 结果 |
|---|---|---|
| 字号不成档 | `grep -rhoE 'font-size: [0-9.]+px' src/client \| sort \| uniq -c` | 出现 9 / 10 / 10.5 / 11 / 11.5 / 12 / 12.5 / 13 / 14 / 15 / 20 |
| 间距不成档 | `grep -rhoE '(padding\|margin\|gap)[a-z-]*: [^;]+' src/client` | 大量 2 / 3 / 5 / 6 / 7 / 10 / 14 / 18 / 28 / 30 / 40 / 56 |
| 五态缺失 | `grep -rc ':active' src/client` | `projects` / `tasks` 主题块为 0 |
| 动效降级缺失 | `grep -rn 'prefers-reduced-motion' src/client` | 仅 `sketches` 一处 |
| 瞬时提示进文档流 | 看板 / MCP 区块 / 任务看板 / 待办块 | `NoticeBar` 直接插在内容列里（P-1） |
| 视觉没有单一源 | `ls .vibe-studio/sketch/` | 只有看板 1 份，且画了代码里并不存在的搜索框 / 筛选 chip |

**三个结构性缺口**

1. **没有页面稿**：改视觉只能人读约 2.3k 行 CSS，改完无处复核；D50 说的「角色名是交接面」在插件自身界面上还没落地。
2. **没有机械断言**：档位漂移（12 vs 11、10 vs 11）没有任何闸门能发现，`probe-client` 只断言 DOM 结构与交互。
3. **共用基础块**：`kernel/theme.js` 的基础块被三个能力共用，字号归位必然带上任务面板与画布（见 §7 涟漪半径）。

**看板稿上的 2 条 open 标注**（`vibe-studio-workbench.annotations.json`）在现状里**已被满足**：
页头已有「刷新」与「新建项目」两个按钮，后者进创建子页（`dashboard-panel.js:26-39`）。
本轮更新该稿时**不新增搜索 / 筛选**（见 §2 非目标），这 2 条标注按「已满足」在画布上关闭。

## 2. 目标与非目标

**目标**

1. **6 份页面稿**：看板 / 创建 / 纳管 / 项目工作台 / 功能图 / 设置各一份 `ui-html/v1` 页面，`data-vs-id` 稳定、
   角色令牌只用 `visual-baseline.md` §1 的名字；作为本轮与以后改版的视觉单一源。
2. **实现侧归位**：`kernel/theme.js` 立角色令牌层（`--vibe-*` → 宿主 `--dsw-*` + fallback），
   字号只用 **11 / 13 / 15 / 20**、间距只用 **4 / 8 / 12 / 16 / 24 / 32**、圆角 **8 / 12**、动效 **160ms**。
3. **交互细节**：交互控件写全 hover / active / focus-visible / disabled；`prefers-reduced-motion` 分支；
   P-1 瞬时提示改浮层（复用 R-63 在画布里的形态，抽到 kernel）；P-2 选中态不用几何变化。
4. **机械断言**：`probe-client` 新增「档位断言」——注入的样式表里字号 / 间距只出现允许值、关键交互类有五态与焦点环、
   基础块含动效降级分支；漂移即红。
5. **零行为回归**：路由、数据形状、错误信封、`data-vibe-*` 探针定位属性、页面切换全部不变。

**非目标**

- **不做**看板稿里画过但代码没有的**搜索 / 筛选 / 刷新工具条**：那是功能增量，需另立 `R` 号（候选）。
- **不动**任务看板与右栏 UI/UX 画布的**私有块**（`.vibe-task-*` / `.vibe-ui-*`）：它们有各自的紧凑尺度，
  归位留给各自重画（候选 `R` 号）。
- **不跟随**宿主用户字号设置（`--dsh-content-font-size`，10–22）：档位会变成不可枚举，硬指标无法机械断言；
  记候选，本轮明确用固定四档。
- **不引入** UI 框架 / 图标包 / 第三方 CSS，不改 host、不改 `INV-4` 的零依赖口径。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 纯呈现层，不碰模板 / 校验 / id 推导 |
| INV-2 双半身单向契约 | 否 | 只改 client 的样式与组件；不发新请求、不 import host |
| INV-3 永不 crash boot | 是（保持） | 样式注入失败仍静默跳过；浮层组件缺 document 时不注册 |
| INV-4 零外部运行时依赖 | 是（保持） | 新增的只有自有 CSS 与 `vibe-*` 变量；不引第三方 |
| INV-5 副作用只在用户点击后 | 否 | 本轮无新增写盘，浮层只呈现已有文案 |
| INV-6 长任务不阻塞 | 否 | 不涉及 job |
| INV-7 面板与工具共用 operation 层 | 否 | 不改参数 / 校验 / 信封 |
| INV-8 文档与代码同变更 | 是 | 同变更更新 README 版本历史、roadmap、本提案实施记录；页面稿随项目进 git |
| INV-9 先提案后代码 | 是 | 本提案即其产物 |
| 红线 R-A ~ R-J | 无 | 不复制规则、不引依赖、不自行重启 DSH |

**D22 / D50 自检**：样式仍集中在 `theme.js` → 一个 `<style data-dsh-vibe-studio-style>` 标签；
类名仍 `vibe-*`；颜色仍消费 `--dsw-*` 并带 fallback；角色名与 `visual-baseline.md` §1 一致，**不新造角色**。

## 4. 实现路径（≥ 2 条，已选 A）

| 路径 | 做法 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（已选）分两批** | 批 1 = 看板 + 创建 + 项目工作台（稿件 → 标注 → 改码验收）；批 2 = 纳管 + 功能图 + 设置 | 两批各动一次 `projects` 主题块与对应组件 | 两次标注 / 验收；好处：主路径先见效，批 1 的标注结论能带进批 2 | **用户 2026-11-14 选定** |
| B 一次成型 | 6 页稿一次画完 → 一次标注 → 统一改码 | 同 A，但集中在一轮 | 标注疲劳；令牌层一次到位、无中间态 | 备选 |
| C 只画 4 页 | 看板 / 创建 / 工作台 / 设置画稿，纳管与功能图只做硬指标修复 | 少两份稿 | 最快；两个低频子页视觉仍旧 | 备选 |

**横向口径（随路径一起定）**

- **字号档位：甲案（11 / 13 / 15 / 20）**，与 `visual-baseline.md` §2 硬指标同源，可机械断言。
  代价：现有 12px（面板里用得最多的一档）整体降为 11px，密度变紧，需实机核对可读性（§9 复查项）。
- 间距 **4 / 8 / 12 / 16 / 24 / 32**，圆角 **8 / 12**，动效 **160ms**，点击区桌面 **≥ 32×32**。

## 5. 改动清单

### 5.1 页面稿（6 份，`.vibe-studio/sketch/`）

| 页面 id | 覆盖 | 本轮动作 |
|---|---|---|
| `vibe-studio-workbench` | 主页看板 | 更新：换成角色令牌名、对齐现有实现（含页头刷新 / 新建），保持 `data-vs-id` |
| `vibe-studio-create` | 创建子页（填表 / 计划预览 / 执行日志） | 新建 |
| `vibe-studio-project` | 项目工作台（状态 + 待办 + 设置入口） | 新建 |
| `vibe-studio-adopt` | 纳管子页（差异预览 / 逐项覆盖） | 新建（批 2） |
| `vibe-studio-modules` | 功能图（覆盖率 / 分组卡片 / 底部详情） | 新建（批 2） |
| `vibe-studio-settings` | 设置页（插件事实 / 差异 / MCP） | 新建（批 2） |

空态 / 执行中 / 失败态按 `project-ui` 规则各写独立小页（`--empty` / `--running` / `--error`），不塞状态机。

> **页面稿只画插件内容区**：宿主左栏导航、窗口外壳、右栏都由框架提供，不属于插件（旧看板稿画了左栏
> 「工作台 / 任务 / UI/UX」三项——`UI/UX` 自 v0.45.0 已搬去右栏，D47，稿里的入口是错的）。
> 因此旧稿的 `app` / `side` / `nav-*` 常量被移除，`head` / `btn-new` / 卡片元素等稳定 id 保留。

### 5.2 代码（分两批）

> 令牌层由 [0115](0115-client-theme-layer.md)（R-116）承接；本提案的令牌相关改动只做**消费与视觉归位**，
> 避免两套 `--vibe-*` 实现。

| 批次 | 文件 | 改动 |
|---|---|---|
| 批 1 | `src/client/kernel/theme.js` | 消费 0115（R-116）交付的 `--vibe-*` 令牌层（映射 `--dsw-*` + fallback），**本提案不自建令牌层**；基础块字号 / 间距 / 圆角 / 动效归位；补五态、焦点环、`prefers-reduced-motion` |
| 批 1 | `src/client/kernel/ui.js` | 新增 `Toast`（`role="status"`，定位于内容区顶部，不占文档流）与 `.vibe-toast-layer`；`NoticeBar` 保留给**状态类**横幅 |
| 批 1 | `src/client/capabilities/projects/view/theme.js` | 看板 / 创建 / 工作台三段归位；P-2 选中态改背景色 / `inset box-shadow` |
| 批 1 | `dashboard-panel.js` / `create-panel.js` / `workspace-panel.js` | 瞬时提示改 `Toast`（看板 homeNotice、待办 notice / error）；其余横幅保持 |
| 批 2 | 同上主题块与 `adopt-panel.js` / `modules-panel.js` / `settings-card.js` / `mcp-section.js` | MCP 保存提示改 `Toast`；纳管 / 功能图 / 设置三段归位 |
| 两批 | `src/client/app-probe.js` | 导出样式块读取面（`styleBlockOf(id)`）供探针断言 |

### 5.3 机械断言（`scripts/probe-client.mjs` 新增一节）

1. `kernel` 与 `projects` 样式块里 `font-size` 的取值 ⊆ {11, 13, 15, 20}。
2. 同两块里 `padding` / `margin` / `gap` 的 px 取值 ⊆ {0, 4, 8, 12, 16, 24, 32}（含负值只允许 `-4` / `-8`）。
3. 交互控件类（`.vibe-btn*` / `.vibe-input` / `.vibe-select` / `.vibe-card` / `.vibe-step` / `.vibe-switch-item`）
   都有 `:hover`、`:active`、`:focus-visible`、`:disabled` 对应规则。
4. `kernel` 基础块含 `@media (prefers-reduced-motion: reduce)` 分支。
5. 渲染断言：看板的瞬时提示挂在 `.vibe-toast-layer`（shell 的直接子节点）而**不在** `.vibe-body` 内。

### 5.4 文档

`README.md` 版本历史 + 本提案 §10 + `docs/roadmap.md`（R-67 状态）+ `docs/changes/README.md` 索引；
`docs/structure.md` 与 `AGENTS.md` 无需改（目录 / 闸门命令不变）。

## 6. 行为变化

- **可见**：字号 / 间距 / 圆角统一到档位；按钮与可点区域出现 hover / active / 焦点环；动效可被系统「减弱动态效果」关掉。
- **位置**：看板 homeNotice、待办 notice/error、MCP 保存提示改**浮层**，不再挤动下方内容（P-1）。
- **不变**：路由、请求、错误信封、页面切换、`data-vibe-*` 定位属性、探针既有断言。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 视觉回归无自动化兜底 | 布局可能挤 / 换行 | 逐页实机走查（§8），单批 `git revert` |
| 12px → 11px 密度变紧 | 可读性下降 | 实机若不可接受，按 §9 复查项改回 12 并同步 `visual-baseline.md` 例外（走新提案） |
| **涟漪半径：kernel 共用类** | 任务面板 / 画布的基础元素（按钮 / 输入 / 提示）会跟着变 | 共享类归位无法只改一半；其余私有块不动，实机顺带看一眼任务面板 |
| 页面稿 `data-vs-id` 漂移 | 画布标注悬空 | 改稿时保持既有 id；新增元素才加新 id |
| 浮层遮挡内容 | 短时遮挡约 40px | 浮层挂在内容区顶部、4s 自动消失；必要时调 `top` |
| 样式块断言误伤 | 探针红 | 断言只覆盖 `kernel` + `projects` 两块，白名单集中在探针一处 |

## 8. 验证

**自动化**

```bash
pnpm check                                  # 全绿（含新增档位断言）
node scripts/build-client.mjs --check       # 产物与源码一致
node scripts/probe-client.mjs               # 新增一节断言通过，既有断言不变
```

**实机**（需用户重启该 profile 的 GUI）

1. 看板：空态 / 有项目 / 刷新失败（stale）三态各看一眼；字号与按钮间距成档，没有 9 / 10 / 12.5 这类尺寸。
2. 创建：填表 → 计划预览 → 执行 → 完成；成功提示以浮层出现，**下方按钮与日志位置不动**（P-1 自检：把提示文案临时加长，再触发一次）。
3. 项目工作台：状态块 / 待办块（新建 / 编辑 / 转就绪）、设置入口；选中态切换时除颜色外无像素位移（P-2 自检）。
4. 键盘：Tab 走一遍看板与创建工作台，焦点环处处可见。
5. 系统开启「减弱动态效果」后，浮层与过渡不再动。
6. 窄 / 宽两档窗口下不出现横向滚动。
7. 任务面板顺带看一眼：按钮 / 输入 / 提示仍是同一套外观（无错位）。

**验收标准**：以上 1–7 全部通过 + `pnpm check` 全绿 + 6 份页面稿在画布中可打开且无 `BAD_ID` / `DUPLICATE_ID` / `HAS_SCRIPT`。

## 9. 需要你拍板

- [ ] **A / B / C 路径**：已选 A（2026-11-14）。
- [ ] **字号口径**：已选甲案（11 / 13 / 15 / 20）。
- [ ] **P-1 浮层范围**：只改 projects（推荐）还是连任务看板的 notice 一起改？
- [ ] **搜索 / 筛选**：看板稿里画过但代码没有——本轮不做（推荐，另立 `R` 号）；还是本轮顺带补？
- [ ] **11px 密度**：实机看过若不可接受，是否允许把 12px 保留为「caption 例外」并同步改 `visual-baseline.md`？

## 10. 实施记录

（批准后填写：实际改动、验证结果、与提案的偏差、遗留项）
