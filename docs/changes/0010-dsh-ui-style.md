---
status: done             # 用户当轮明确指定「参考 DSH 的 UI，把插件前端改成 DSH 风格一致」，按 AGENTS.md §2 第 9 条豁免项直接实施
created: 2026-11-04
approved: 2026-11-04     # 路径 A（DSH 设计令牌 + 插件私有样式表 + className）
scope: src/client/view, src/client/app.js, package.json, docs
requires: R-17           # 面板 UI 统一为 DSH 风格（docs/roadmap.md）
issue: 面板 UI 与宿主 DSH 风格割裂（内联样式值写死、无 hover / focus-visible、深色主题色硬编码、与「插件」页观感不一致）
---

# 0010 面板 UI 统一为 DSH 风格（R-17）

> 关联需求：[R-17](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 相关提案：[0003](0003-home-dashboard.md)（主页看板首次落地内联样式）、[0004](0004-create-page.md)（MVVM 拆分后
> `view/theme.js` 成形）、[0009](0009-project-parent-entry.md)（「插件」页配置卡片，本轮风格对齐的参照页）。

## 1. 背景与问题

v0.10.0 之前，client 半身的所有视图都把样式写成**内联 style 对象**：`view/theme.js` 定义 `styles` /
`buttonStyle`（组合根还曾把它们挂到探针 `__internals`）供各面板拼装，颜色值（半透明灰、
`rgba(127,127,127,0.07)` 底、蓝 / 绿 / 黄 / 红状态色等）直接写在 JS 里。带来四个问题：

1. **表达不了伪类状态**：内联 style 没有 `:hover` / `:focus-visible` / `:disabled` / `@media`，
   按钮悬停无反馈、键盘焦点不可见、禁用态只能靠改文案。
2. **主题不跟随**：颜色是写死的半透明灰 / 状态色，不消费宿主设计令牌，宿主浅色 / 深色主题切换时
   面板色板与宿主不一致（观感割裂），也无法复用宿主的状态色语义。
3. **规格与宿主不一致**：宿主「插件」页（设置卡片）有一套明确规格——标题 20/28、副标题 13/20、
   卡片圆角 20 + `settings-card-fill`、按钮高 32 / 圆角 12、输入框高 32 / 圆角 12、徽标高 18 / 字号 10；
   内联样式版本逐项对不上，视觉上能看出是「另一个 UI」。
4. **样式散落在 6 个文件里**：改一处视觉规格要逐文件找内联对象，重复且容易漂移。

2026-11-04 用户指定「参考 DSH 的 UI，把插件前端改成 DSH 风格一致」。
本轮**只改外观**，不动任何功能、路由、数据形状与座位（见 §6）；版本记为 **v0.11.0**。

宿主侧依据：DSH GUI 的「插件」页 / 设置卡片即这套规格，样式通过 `--dsw-alias-*` / `--dsw-radius-*` /
`--dsh-font-family-code-default` 等 CSS 变量下发；面板与宿主同处一个文档树，直接消费这些变量即可
跟随浅色 / 深色主题（无需 shadow DOM，座位与渲染树口径不变）。

## 2. 目标与非目标

**目标**

1. `src/client/view/theme.js` 从「内联样式对象」改为**插件私有样式表**：注入一张
   `<style data-dsh-vibe-studio-style>`，幂等（重复执行不重复插入）、`document` 缺失时静默跳过、
   注入失败不影响功能（INV-3）；
2. 类名统一 `vibe-*` 前缀；颜色 / 圆角 / 字体全部消费宿主 CSS 变量（`--dsw-alias-*` / `--dsw-radius-*` /
   `--dsh-font-family-code-default` 等），每个 `var()` 带中性 fallback（取深色主题值），
   宿主浅色 / 深色主题自动切换；
3. 规格对齐 DSH「插件」页：页标题 20/28、副标题 13/20、内容最大宽 960、页顶 28px；卡片圆角 20 +
   `settings-card-fill` / `settings-card-stroke`；按钮高 32 / 圆角 12（主按钮白底反色、次按钮 0.5px 描边 +
   hover）；输入框高 32 / 圆角 12 / `bg-layer-1` 底；徽标高 18 / 字号 10 胶囊；步骤指示改**分段控件**
   （深色轨道 + 亮色选中）；文件树 / 日志用 `markdown-code-block` 底；空态 / 错误 / 警告沿用 DSH 状态色
   （`color-mix` 叠色）；
4. **纯样式变更**：功能、契约、路由、数据形状、探针断言数（host 48 / client 78）全部不变；
   不引第三方 CSS / 图标包 / UI 组件包（INV-4；下拉箭头等用内联 SVG data URI）。

**非目标**

- 不改任何功能 / 交互流程 / 文案 / 座位 / 路由 / 数据形状（改到即视为越界，另开需求）；
- 不 import 宿主的 UI 组件包或私有组件（版本耦合 + 双实例风险，见 §4 路径 C）；
- 不做主题切换开关（跟随宿主主题即可）、不做 locale / 无障碍专项（R-14 / 候选）；
- 不重写视图结构：`components.js` / 各 panel 的组件层级与 `data-vibe-*` 属性保持原样，只把
  `style` 换成 `className`。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 样式不含任何脚手架 / 校验 / 推导规则；计划与预览仍只来自引擎。 |
| INV-2 双半身单向契约 | 是（守住） | 样式表是本插件私有的字符串 + `vibe-*` 类名，只作用于本插件子树；client 仍只 `require("react")`，不 import 宿主 UI 包；host 与路由零改动。 |
| INV-3 永不 crash boot | 是 | `injectStyles()` 在 `document` 缺失、`querySelector` / `createElement` / `appendChild` 不可用时静默返回 false，整体 try/catch；注入失败只是少一层样式，组件仍有语义与默认排版，座位注册与功能不受影响。 |
| INV-4 零外部运行时依赖 | 是（守住） | 零新增依赖：样式表随 `lib/client.js` 自包含；不引第三方 CSS / 图标包 / UI 组件包，下拉箭头用内联 SVG data URI；`package.json` 依赖面不变。 |
| INV-5 副作用只在用户点击后 | 否 | 样式无副作用，不触发任何写盘或网络请求。 |
| INV-6 长任务不阻塞 | 否 | 不涉任务与轮询，注入是一次同步 DOM 操作。 |
| INV-7 面板与工具共用 operation 层 | 否 | 不触 operation 层、不新增校验或结果文案。 |
| INV-8 文档与代码同变更 | 是 | README（状态横幅 / 结构 / 版本历史）、`docs/{roadmap,mainline,structure,changes}`、AGENTS.md、`package.json` 版本同变更。 |
| INV-9 先提案后代码 | 是 | 本提案即其产物；用户当轮明确指定「参考 DSH UI 统一风格」，按 AGENTS.md §2 第 9 条豁免项直接实施。 |
| INV-10 项目清单单一锚点 | 否（守住） | 只改外观，项目清单判定仍只看 `vibe-studio.json`。 |
| 红线 R-A ~ R-K | 无 | 未复制规则（R-A）/ client 仍不读写文件（R-B）/ 未打包宿主包（R-C）/ 无静默写盘（R-D）/ 样式只在 view 层、组合根只去掉已删除的 `styles` 导出（R-E）/ 不涉长任务（R-F）/ 无两套校验或文案（R-G）/ 跑完整 `pnpm check`（R-H）/ 未换 UI 框架与通信模型，只换样式载体（R-I）/ 不重启 DSH（R-J）/ 文档不复述模板规则（R-K）。 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A：**DSH 设计令牌 + 插件私有样式表 + className**（推荐，已实施） | `view/theme.js` 注入 `<style>`（幂等、`vibe-*` 类名、`var(--dsw-* / --dsh-*)` + 深色 fallback）+ `buttonClass()`；6 个 view 文件把内联 `style` 换成 `className` | theme.js 重写 + 6 个 view 文件改类名 + app.js 去掉 `styles` 导出 | 需要维护一份类名清单；宿主缺少某变量时靠 fallback，观感会略降级 | **推荐**：唯一能同时做到「跟随宿主主题 / 有 hover·focus·disabled 等伪类状态 / 零依赖」的路径；样式集中一处，后续改规格只改 theme.js |
| B：仅把内联样式值换成令牌 | 保留 `styles` 对象，只把颜色 / 圆角值改成 `var()` | 只改 theme.js 的取值 | 改动最小、几乎无风险 | 不选：内联 style 表达不了 `:hover` / `:focus-visible` / `:disabled` / `@media`，按钮仍无反馈、焦点仍不可见；样式继续堆在 JS 里 |
| C：引宿主 UI 组件包 / 第三方 CSS | import 宿主 `dsh-client-ui-*` 的组件或引入 CSS 框架 | 新增依赖 + `dsh.client.inject` / 装配面变化 | 与宿主版本强耦合、双实例风险、违反零依赖与宿主体积 | 不选：直接违反 INV-2 / INV-4；「风格一致」不需要引入组件库 |

> 选路说明：用户只要求「风格一致」，没有要求换实现载体。A 保持纯样式、零依赖、单点可回滚；
> B 满足不了交互态与主题跟随；C 触碰硬约束。
> **回退点**：`git revert` 本轮样式相关提交（theme.js / 6 个 view 文件 / app.js）即可回到 v0.10.0 的
> 内联样式实现；功能、契约与数据形状不依赖样式，回滚无数据影响。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/view/theme.js` | 由内联 `styles` 对象改为 `STYLES` 样式表 + `injectStyles()`（幂等；缺 `document` 静默跳过）+ `buttonClass(variant)`；类名统一 `vibe-*`；颜色 / 圆角 / 字体全部消费宿主 `--dsw-*` / `--dsh-*` 变量并带深色 fallback |
| `src/client/view/components.js` | 徽标 / 按钮 / 图标等改用 `vibe-*` 类名与 `buttonClass()`；不写颜色值 |
| `src/client/view/dashboard-panel.js` | 主页看板改用 `vibe-*` 类名（页骨架 / 卡片 / 空态 / 错误态） |
| `src/client/view/create-panel.js` | 创建子页改用 `vibe-*` 类名（表单 / 步骤分段控件 / 计划 / 文件树 / 日志） |
| `src/client/view/adopt-panel.js` | 纳管子页改用 `vibe-*` 类名（候选卡片 / 差异预览 / 日志） |
| `src/client/view/settings-card.js` | 「插件」页配置卡片改用 `vibe-*` 类名（输入框 / 按钮 / 反馈） |
| `src/client/app.js` | 只去掉对已删除的 `styles` 导出的引用（无行为变化） |
| `lib/client.js` | 重新拼装（`scripts/build-client.mjs` 生成，随源码提交） |
| `package.json` / `README.md` / `AGENTS.md` / `docs/**` | 版本 0.11.0、状态横幅、结构说明、版本历史、需求 R-17、决策 D22、版本基线、本提案 |

## 6. 行为变化

- **用户可见**：面板外观与宿主 DSH 一致（字号 / 行高 / 圆角 / 间距 / 颜色）；按钮有 hover / active /
  focus-visible / disabled 态；输入框有 focus 边框；宿主切浅色 / 深色主题时面板跟随；
- **无功能变化**：字段、流程、文案、座位、路由、数据形状、错误码全部不变；`data-vibe-*` 探针属性保留，
  host 48 / client 78 项断言不变；
- 版本：**v0.11.0**。

## 7. 风险与回滚

| 风险 | 影响 | 回滚 / 缓解方式 |
|---|---|---|
| 宿主版本较旧、缺少某些 `--dsw-*` 变量 | 对应颜色 / 圆角退回 fallback（深色取值），浅色主题下个别对比度可能不足 | 每个 `var()` 都带 fallback；补查变量名后替换；不影响功能 |
| 样式表注入失败（无 `document` / 被 CSP 拦截 / HMR 重复执行） | 少一层样式，组件退回默认排版；功能与座位正常 | `injectStyles()` 整体 try/catch + 幂等去重；失败静默返回 false |
| `vibe-*` 类名与宿主或其他插件冲突 | 样式串色 | 前缀 + 只作用于本插件子树；必要时改更具体前缀 |
| 视觉回归未被自动化覆盖 | 改坏样式不会让探针失败 | 实机截图走查（§8）；样式不进断言，避免用样式断言掩盖行为回归 |
| 内联样式改类名时漏改 / 多改导致外观错乱 | 局部排版异常 | 按 `vibe-*` 类名清单逐文件比对；实机截图验收；`git revert` 即回退 |

**回滚**：`git revert` 样式相关提交即可回到旧内联样式；无数据迁移、无契约变化。

## 8. 验证

自动化（实施后必须全绿）：

```bash
pnpm check                              # 语法 + 拼装 + host 48 / client 78 项探针 + 文档闸门
node scripts/build-client.mjs --check   # 产物与源码一致
```

- 断言数必须仍是 **host 48 / client 78**：本轮是纯样式变更，若断言数变化即说明误改了行为 / 契约；
- `package.json` 的依赖面不变（无 `dependencies`，`peerDependencies` 仍只有宿主提供的 schemastery）；
- `lib/client.js` 仍自包含、只有一处 `require("react")`。

实机（需要用户**刷新或重启该 profile 的 GUI**，本机不自行重启，红线 R-J）：

1. 左栏「工作台」：页标题 20/28、副标题 13/20、内容最大宽 960、页顶 28px；
2. 项目卡片圆角 20、`settings-card-fill` 底色 + 0.5px 描边；状态徽标高 18 / 字号 10 胶囊；
3. 按钮高 32 / 圆角 12：主按钮白底反色，次按钮 0.5px 描边 + hover 变色，Tab 键有 focus-visible 描边；
4. 创建 / 纳管子页：输入框高 32 / 圆角 12 / layer-1 底；步骤条为分段控件（深色轨道 + 亮色选中）；
   文件树 / 日志为 `markdown-code-block` 深色代码块底；空态 / 错误 / 警告是 DSH 状态色；
5. 切宿主**浅色主题**：面板文字 / 卡片 / 描边 / 状态色跟随，无写死深色块；
6. 左栏「插件」→ `dsh-vibe-studio` 配置卡片与上述规格一致；
7. 截图归档（本轮验收附实机截图）。

验收标准：以上现象逐项可判定；`pnpm check` 退出码 0；断言数 48 / 78 不变；无新增依赖。

## 9. 需要你拍板

- [x] 风格目标：用户已指定「参考 DSH 的 UI，把插件前端改成 DSH 风格一致」；
- [x] 实现路径：按 A 实施（私有样式表 + 设计令牌；B / C 不满足要求）；
- [x] 浅色主题已在样式预览中走查（headless Chromium + 宿主浅色令牌）；实机待刷新 GUI 后复核；
- [ ] 后续是否把「样式走查」固定进实机验收清单（当前主要靠截图）？

## 10. 实施记录

- 实施日期：2026-11-04（v0.11.0）。
- 实际改动：见 §5，全部落地——`theme.js` 改为注入式 DSH 令牌样式表，6 个 view 文件改用 `vibe-*` 类名，
  `app.js` 只去掉已删除的 `styles` 导出；功能 / 契约 / 数据形状零变化。
- 验证：`pnpm check` 全绿（host 48 / client 78 项断言数不变）；`node scripts/build-client.mjs --check` 与源码一致。
- 样式预览：用宿主「插件」页的设计令牌值 + 本轮实际组件结构，在 headless Chromium 里渲染深色 / 浅色两套页面核对
  （标题 / 卡片 / 按钮 / 表单 / 徽标 / 分段步骤 / 文件树 / 日志 / 提示与错误态）；`injectStyles()` 在真实 DSH 页面里
  重复执行只保留 1 个 `<style data-dsh-vibe-studio-style>`（幂等验证），测试后已移除注入节点。
- 实机：面板在 GUI 内的最终观感需用户刷新（或重启）该 profile 的 GUI 后按 §8 复核并补截图（本机不自行重启，红线 R-J）。
- 与提案的偏差：无。
- 遗留：实机人工走查 + 实机截图归档。
