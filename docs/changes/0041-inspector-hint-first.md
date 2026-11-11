---
status: done
created: 2026-11-11
approved: 2026-11-11  # 用户「按推荐实施吧」= 路径 A + 全部建议默认值
scope: src/client/capabilities/sketches/view, scripts/probe-client.mjs
requires: R-46
issue: 右栏检查器一列二十多个控件平铺、hint 被埋在中间；把 hint 提到第一屏当「与 AI 沟通的主入口」，其余属性收进默认折叠的分组
---

# 0041 检查器以 hint 为主入口（可折叠分组）

> 关联需求：[R-46](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 契约文档：[sketches.md](../sketches.md) · 设计草图：[`.vibe-studio/sketch/sketch-1.json`](../../.vibe-studio/sketch/sketch-1.json)（右栏）
> 前序提案：[0037](0037-ui-sketch-editor.md)（编辑器）、[0039](0039-sketch-element-model.md)（原语模型）

## 1. 背景与问题

**现象。** 示意图编辑器右栏检查器是一列平铺表单：选中一个叶子元素就有二十多个可交互控件，容器更多；
`hint`（唯一必填、AI 唯一必读的语义字段）被夹在 `label` 与「外观」之间，只有 2 行高。用户实机反馈
「参考 Godot 的属性栏，不过更加简单的一点，现在这个太复杂了」，并明确「hint 这个栏做主要位置，作为和 AI 交流的主入口」。

**现状（证据）。**

- **字段顺序与规模**：选中元素态 = 头部只读信息（role / 原语·变体 / id / 画面 id）→ `id` → `type` → `variant` →
  `role` → `screen` → `label` → **`hint`（textarea rows:2）** → `emphasis` / `selected` → `layout.size` → `layout.fill` →
  `layout.gap` / `justify` → `layout.align` / `wrap` → 数据（4 个控件）→ 状态（4 行 × 2 控件）→ 动作（每条 5 字段 + 删除）→
  上移 / 下移 / 删除元素（[sketch-inspector.js:309-642](../../src/client/capabilities/sketches/view/sketch-inspector.js#L309-L642)）。
  叶子元素约 22 个控件、容器约 26 个，每个已定义动作再加 5 个。
- **没有分层**：只有 `<div class="vibe-sk-sub">` 小标题，没有折叠、没有 tab、没有分页；整栏靠滚动
  （[theme.js:330](../../src/client/capabilities/sketches/view/theme.js#L330)、检查器自身无 `max-height`，
  [theme.js:1223](../../src/client/capabilities/sketches/view/theme.js#L1223)），元素头会跟着内容一起滚走。
- **噪声来源**：`fill` 与 `size` 各挂一段长提示；`role` 24 项、`screen` 候选枚举；状态 4 行常驻（多数元素不用）；
  重排有「画布拖拽」与「检查器 ↑↓」双路径；「新增画面」在左栏与右栏各有一个入口。
- **hint 的现状定位**：元素级「一句人话」，必填（[sketch-contract.js:351](../../src/client/capabilities/sketches/model/sketch-contract.js#L351)），
  无长度 / 格式限制；压缩树每行都带 `hint="…"`（[sketch-contract.js:594](../../src/client/capabilities/sketches/model/sketch-contract.js#L594)）——
  即**它是 AI 侧唯一的强制语义**，但 UI 把它当注释字段排在中间；帮助弹窗的措辞也是「hint 写它在这里干什么」
  （[sketch-help.js:66](../../src/client/capabilities/sketches/view/sketch-help.js#L66)），没有「写给 AI」的定位。
- **与 AI 的真实通道**目前只有整份文档：导入 JSON 弹窗、复制压缩树、保存写文件；没有「只针对这个元素」的出口。

**目标用户。** 用 GUI 改草图的用户（要快、要不迷路）与被管理项目里的 AI（读压缩树，靠 hint 理解意图）。

**D38 落位。** 检查器是 `sketches` 能力内的页面细节：功能级、不占左栏座位、不新增路由、不新增能力、host 零改动。

## 2. 目标与非目标

**目标。**

1. 选中元素后，右栏第一块就是 **hint 主入口**：小标题 + 4 行多行输入 + 一行「这段会随压缩树给 AI」的说明。
2. 紧随其后是**常用字段**：一个「尺寸 / 弹性」下拉（若 [0042](0042-merge-size-and-fill.md) 未先落地，则先保留现有
   `size` + `fill` 两个下拉，位置不变地放在这一块）。
3. 其余字段收进**默认折叠的分组**：内容（`label` / `role` / `emphasis` / `selected`）、布局（`gap` / `justify` / `align` /
   `wrap`）、数据、状态、动作、顺序（上移 / 下移 / 删除）。
4. 新增**「复制这条给 AI」**：把「元素语义路径 + label + hint」拼成一行文本进剪贴板（不联网、不调 AI、不写盘）。
5. **字段集合、校验、契约、数据形状零变化**：它只是同一批字段的重新编排 + 折叠。

**非目标。**

- 不改 `sketch-contract.js` 的必填 / 枚举规范，不新增字段，不限制 hint 长度。
- 不做检查器自定义 / 拖拽排序 / 多选编辑。
- 不做「AI 建议 hint」这类联网或模型调用（只做剪贴板）。
- 不改 host、路由、存储；不改画布手势；不改差异 / 保存语义。
- 不顺手删任何现有字段或入口（右栏「新增画面」与左栏入口重复的问题留给 R-48 评估，不在本提案）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 否 | 字段清单 / 枚举仍只在 `sketch-elements.js` + `sketch-contract.js`；检查器继续派生，不新增第二份词表 |
| INV-2 双半身单向契约 | 否 | 纯 client view 改动；不新增路由、不改入参 |
| INV-3 永不 crash boot | 是 | 折叠状态缺省安全；分组内字段仍走同一 `commit` 通道，校验失败只标红不阻断 |
| INV-4 零外部运行时依赖 | 否 | 无新依赖；剪贴板走现有 `navigator.clipboard` / `downloadText` 兜底 |
| INV-5 副作用只在用户点击后 | 否 | 折叠 / 复制只是阅读与剪贴板操作，不写盘 |
| INV-6 长任务不阻塞 | 否 | 同步纯渲染 |
| INV-7 面板与工具共用 operation 层 | 否 | 不涉及 host operation |
| INV-8 文档与代码同变更 | 是 | 实施时同变更更新 `docs/sketches.md` §4、README 版本历史、roadmap、功能台账 |
| INV-9 先提案后代码 | 是 | 本提案即产物；用户选路后才实现 |
| 红线 R-A ~ R-K | 无 | 不碰脚手架规则、不装依赖、不走子进程 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | 检查器内重排 + 分组折叠：`hint` 提到第一块（rows 2→4）+ 「复制这条给 AI」；`size`/`fill` 紧随；其余包进 5 个 `<details>` 风格分组（组件内 `useState` 记展开态，默认收起）；字段与 `commit` 通道原样复用 | 只改 `view/sketch-inspector.js` + `view/theme.js` + 探针 | 低。风险是「藏起来的字段没人找到」——用分组标题带字段数 + 记住展开态兜住 | **选它**：零契约风险，一次到位解决「同屏 22 个控件」 |
| B | 两段式：主栏只留 hint + 尺寸 + 常用，全字段表单收进「更多属性」弹窗（Figma 式） | 检查器 + 新弹窗组件 + 样式 + 探针 | 中。多一层弹窗；全字段表单要么复用检查器（弹窗里嵌同一组件）要么再写一份（触 INV-1 红线 R-A） | 不选：主栏最干净，但交互成本高、容易出两份表单 |
| C | 只把 hint 挪到顶部（最小改动），不做折叠 | 一处顺序调整（若干行） | 最低。22 个控件仍同屏，用户「太复杂」的问题没解决 | 不选：只治标；留作 A 的降级形态（若分组折叠来不及） |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/view/sketch-inspector.js` | 重排选中元素态：`hint` 区块（标题 + 4 行 + 说明 + 复制按钮）→ 尺寸（`size`/`fill` 或合并后的单一控件）→ 5 个折叠分组（内容 / 布局 / 数据 / 状态 / 动作）→ 顺序操作（上移 / 下移 / 删除，常驻不折叠）；分组用局部 state 记展开态；新增 `copyElementBrief(doc, el)` 拼接 `画面 id / 元素 id · label · hint` 并调剪贴板（失败退化为 toast 提示） |
| `src/client/capabilities/sketches/view/theme.js` | 新增折叠分组样式（`.vibe-sk-group` / `.vibe-sk-group-head`(含 ▸/▾ 与字段数徽标) / `.vibe-sk-group-body`）；hint 输入框高度；复制按钮与说明行；沿用 DSH 令牌，不写死颜色 |
| `scripts/probe-client.mjs` | 断言重排：hint 区块在检查器第一个可编辑字段位；折叠分组默认收起、点开后原字段齐全；复制内容格式固定；`<details>`/aria 可访问性（若用按钮实现则断言 `aria-expanded`） |
| `docs/sketches.md` | §4 编辑器手势表补一行「右栏：hint 主入口 + 折叠分组（字段集合不变）」；§1 说明 hint 是 AI 唯一必读字段 |
| `docs/roadmap.md` / `README.md`（版本历史）/ `docs/modules/index.json`（`sketch-editor-*` bump `updatedIn`） | 同变更登记与版本行 |
| host `src/host/capabilities/sketches/**` | **零改动**（只读存文档，不看语义） |

## 6. 行为变化

- 选中元素后第一眼看到的是 hint 输入框与「复制这条给 AI」，而不是 `id` / `type` 下拉。
- 默认只显示 hint + 尺寸 + 分组标题；点分组标题展开后才出现该组字段（原先全部平铺）。
- 新增「复制这条给 AI」按钮：产出 `画面/元素 · 文案 · hint` 一行文本，贴进会话即可定位到单个元素。
- 文档格式、字段、校验、保存、差异、预览行为**均不变**；不写盘。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 折叠后用户找不到字段 | 误以为功能丢失 | 分组标题常驻 + 显示字段数徽标 + 记住本会话展开态；复制入口外置 |
| 检查器顺序大改导致既有 client 探针断言大面积失败 | 断言重写成本 | 先补「按 data 属性定位」的断言再重排；断言总数只增不减 |
| 复制内容格式不稳定 / 剪贴板不可用 | 用户拿不到文本 | 固定格式并写进探针；剪贴板失败退化为下载文本 + toast 提示（复用现有 `downloadText`） |
| 折叠组件引入无障碍问题 | 键盘用户无法展开 | 用原生 `<button aria-expanded>` / `<details>`，探针断言 |
| 回滚 | — | 单提交可逆：恢复检查器字段顺序 + 删除分组样式即可；无数据迁移 |

## 8. 验证

**自动化（`pnpm check` 全绿为通过）**

1. `scripts/probe-client.mjs` 至少覆盖：hint 区块在检查器首位（含 4 行与说明）+ 「复制这条给 AI」存在且内容格式固定；
   五个分组默认收起、展开后覆盖全部原有字段（逐字段断言，防漏）；分组标题带字段数；
   顺序操作仍常驻；未选中 / 预览 / 无文档三态不受影响。
2. `scripts/probe-host.mjs`：预期零变化。
3. `scripts/check-docs.mjs` / `build-modules.mjs --check` / `eval-modules.mjs`：文档配对与台账（`sketch-editor-*` bump）。
4. `scripts/build-client.mjs --check`：产物与源码一致。

**手动（需重启该 profile 的 GUI）**

1. 打开演示草图 → 选中「保存」按钮：右栏第一块是 hint，能直接改写并保存。
2. 依次点开「内容 / 布局 / 数据 / 状态 / 动作」：字段与改动前一一对应，改一个字段后画布立即同步。
3. 点「复制这条给 AI」→ 粘贴到文本编辑器：内容含画面 id / 元素 id / label / hint。
4. 收起全部分组 → 页面高度明显缩短，元素头不再随长表单滚走。

**验收标准**：以上 1~4 通过；`pnpm check` 全绿；host 探针断言数不变；字段集合与改动前逐项相等（探针断言，不靠肉眼）。

## 9. 需要你拍板

- [x] **实现路径**：A（重排 + 折叠）
- [x] **默认展开态**：全收起
- [x] **分组粒度**：内容 / 布局 / 数据 / 状态 / 动作 五组
- [x] **复制内容格式**：`<画面id>/<元素id> · <label> · <hint>`
- [x] **hint 输入高度**：4 行
- [x] **版本号**：v0.34.2

## 10. 实施记录

2026-11-11 实施 **v0.34.2**（路径 A + §9 六项默认值）：

- **主入口** `view/sketch-inspector.js`：选中元素态改为「头部 → hint 块 → 尺寸 / 弹性 → 五个折叠组 → 顺序操作」。
  hint 块 = 小标题 + 4 行多行输入 + 「这段话会随压缩树一起给 AI」+「复制这条给 AI」按钮；
  复制失败（剪贴板不可用）退化为 toast 提示，不写盘、不抛。
- **单实现源** `model/sketch-contract.js`：新增 `sketchElementBrief(screenId, el)`，固定输出
  `画面/元素 · 文案 · hint`（空文案 / 空 hint 各有兜底文案）；检查器只调它，不自己拼字符串。
- **折叠分组**：新增 `sketchFoldNode(id, title, count, children)`，用原生 `<details>` / `<summary>`——
  默认收起、标题常驻 + 字段数徽标、浏览器自带展开状态与键盘可达性（不引入组件状态）。
  组：内容（id / type / variant / role / screen / label / emphasis / selected）、布局（容器才有：gap / justify / align / wrap）、
  数据（data 元素才有）、状态、动作；顺序操作（上移 / 下移 / 删除）常驻不折叠。
- **样式** `view/theme.js`：`.vibe-sk-hint-block*`（主入口卡片）/ `.vibe-sk-fold*`（summary 去 marker、▸/▾、字段数徽标、
  组内间距），沿用 DSH 令牌。
- **探针**：hint 是第一个可编辑字段且在 sizing 之前、输入框 4 行、复制按钮与简报格式 / 空值兜底 /
  剪贴板不可用时的降级提示、折叠组默认收起且字段仍挂在组里、容器多一组「布局」、顺序操作常驻。
- **与提案的偏差**：折叠用原生 `<details>` 而不是组件内 state（探针的假 React 无状态，`<details>` 更好测且免费拿到
  keyboard / aria 语义）；因此「记住本会话展开态」不做——浏览器在同一挂载内自己保持。
- **遗留**：跨重新挂载（切换选中元素）后折叠状态会回到全收起；若需要「按元素记住」再单独评估。

