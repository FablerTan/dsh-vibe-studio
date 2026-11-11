---
status: done
created: 2026-11-10
approved: 2026-11-10     # 用户「A」→ 路径 A；同日追加「直接升级、旧版本不做兼容」；随后「按默认，开工」→ §9 五项默认值确认
scope: src/client/capabilities/sketches/model, src/client/capabilities/sketches/view, src/client/capabilities/sketches/viewmodel, src/assets/skills/project-sketch, docs/sketches.md, scripts/build-client.mjs, scripts/probe-client.mjs
requires: R-40
issue: 示意图元素模型把一个 role 同时当布局 / 容器 / 内容 / 控件 / 业务语义用（51 项、7 组），加一个组件要同步 6 处，调色板与检查器不可读、布局表达力又不够（没有 gap / 交叉轴 / 填充语义）；需要收敛为「少量原语 + 变体 + 语义标签 + 布局意图」的可扩展注册表
---

# 0039 界面示意图元素模型重构（原语 + 变体 + 布局意图）

> 关联需求：[R-40](../roadmap.md) · 前置能力：[0037](0037-ui-sketch-editor.md)（done，v0.29.0）、[0038](0038-project-sketch-skill.md)（done，v0.30.0）、R-39（组件帮助，v0.31.0）· 格式文档：[sketches.md](../sketches.md) · 约束基线：[mainline.md](../mainline.md)（INV-1 / INV-5 / INV-8 / INV-9）· 结构基线：[structure.md](../structure.md) §3 · 落位判断：mainline **D38**（功能级：属 `sketches` 能力，不新增能力 / 路由 / 服务）
>
> 用户原话（2026-11-10）：「重新优化一下示意图图功能的编辑功能。当前的操作逻辑太繁杂了……现在的组件太多太繁杂了；有什么好的方法好识别元素是干啥用的，还不用像当前这么复杂吗；要不做成可拓展的形式吧，我们先做几个最基本的元素组件……我记得有一个是让元素自动占据填充全部空位……感觉可以参考 SwiftUI 做一个 HStack、VStack 等」
>
> 选路：2026-11-10 用户「A」→ 路径 A（双轴重构）。同日追加决定（用户原话）：「直接升级，旧版本不做兼容」——格式升 `ui-sketch/v2`，运行时只认 v2，不写 v1 归一化（见 §11 变更记录）。本轮只落文档，**未动 `src/`**。

## 1. 背景与问题

现状不是「组件名字起得不好」，是**一个 `role` 字段承担了 5 件事**：

| 承担的语义 | 例子 |
|---|---|
| 布局位置 | `header` / `footer` / `sidebar` / `main` |
| 布局容器 | `frame` / `section` / `form` / `nav` / `tabs` / `menu` / `cards` |
| 内容类型 | `heading` / `text` / `caption` / `code` / `link` / `icon` / `image` |
| 交互控件 | `button` / `input` / `select` / `checkbox` / `switch` / `slider` |
| 业务语义 / 数据形状 | `nav-item` / `tab` / `menu-item` / `breadcrumb` / `empty-state` / `list` / `table` / `kv` / `tree` / `chart` |

后果是三个用户直接感受到的问题，外加一个扩展成本问题：

**P1 组件太多太杂（扩展成本高）**。51 个受控 role / 7 组（`model/sketch-contract.js:21-29`），加一个 role 要同步：

| # | 要同步的位置 | 出处 |
|---|---|---|
| 1 | `SKETCH_ROLES` 词表 | `model/sketch-contract.js:21` |
| 2 | 三个语义集合（structural / data / empty-label） | `model/sketch-contract.js:33-46` |
| 3 | 调色板默认文案 `defaultElement` | `model/sketch-contract.js:113-150` |
| 4 | 渲染 `switch`（38 支） | `view/sketch-canvas.js:286-329` |
| 5 | role 脸部样式的 `.vibe-sk-face-*` CSS（38 类） | `view/theme.js` |
| 6 | 帮助弹窗文案 | `view/sketch-help.js:16` |
| 7 | 人读文档 / 项目内技能 | `docs/sketches.md` §5、`src/assets/skills/project-sketch/references/format.md` |

**P2 认不出元素是干什么的**。调色板是 51 个英文 chip（`view/sketch-palette.js:95`），检查器里 role 是 51 项下拉（`view/sketch-inspector.js:284-291`）；v0.31.0 新增的 51 行帮助弹窗本身就是「词表太大」的症状。旗舰示例 `vibe-studio-workbench.json` 的 68 个元素只用到 **27 个 role**，另外 24 个从未出现。

**P3 布局表达力不够，role 只好兼任位置语义**。`layout` 只有 `flow` / `align` / `size` / `place` 四个字段（`model/projection.js:24-39`）：

- `align` 名为对齐、实际映射 `justify-content`（主轴），交叉轴在 `sketchFlowStyle` 里写死 `stretch`；
- 没有 `gap` / `wrap` / `zstack` / 填充语义；
- `layout.place` 只被校验与展示，画布**完全不消费**（`model/sketch-contract.js:408`、`view/sketch-inspector.js:359`，`sketch-canvas.js` 无引用）；
- 填充语义已经重叠：`xl` = `width:100%`、`grow` = `flex:1 1 auto`、`fit` = `flex:0 0 auto`（`model/projection.js:26-31`）；示例草图里 `size:"xl"` 用了 10 次——用户在拿 `xl` 当「撑满」。

**P4 可扩展性**。上述 7 处同步是**手工复制**，没有单一描述符；加组件 = 改 7 个文件，这正是用户说的「做成可拓展的形式」要解决的问题。

## 2. 目标与非目标

**目标**

1. **元素模型分层**：`type`（布局 / 内容原语，首版 11 个）+ `variant`（原语内变体）+ `role`（语义标签，保留给 AI 与识别）+ `layout`（布局意图）。
2. **调色板收敛**：从 51 个 chip 收敛到 11 个原语 + 折叠的「常用组合」预设；检查器按原语只显示相关字段（`text` 不显示 `data`，`data` 不显示 `states`），高级字段折叠。
3. **识别**：画布选中 / hover 显示「原语 + 变体 + 语义标签」角标与 `hint` 首行；左栏图层树显示中文类型名；帮助弹窗由注册表生成，不再手写 7 组 51 行。
4. **布局意图补齐**：容器 `justify`（主轴）/ `align`（交叉轴）/ `gap` / `wrap`；元素 `fill`（`none|main|cross|both`）；`spacer` 作为显式原语；`flow` 由 `type` 取代，`place` 退役，`size` 收敛为固定档位。
5. **可扩展注册表**：一个组件 = 一条描述符（词表 / 变体 / 默认文案 / 渲染 / 校验 / 检查器字段 / 帮助 / 是否可装子元素），上述 7 处全部派生。
6. **升级而非兼容（2026-11-10 用户拍板）**：格式升到 `ui-sketch/v2`，运行时只认 v2——不写 v1→v2 的读时归一化，不做旧文档自动迁移；仓库演示草图在实现段一次性改成 v2；旧 v1 文件打开给明确错误（不自动改写，遵守 INV-5）。未知 `type` 仍降级为占位 + warning（这是「向前兼容未知新原语」，与「兼容旧格式」是两件事）。

**非目标**

- 不做像素 / 自由坐标 / 绝对定位 / 响应式布局引擎（`GeometryReader` / `ViewThatFits` / `AnyLayout` 不映射）；示意图仍是「意图文档」。
- 不开放「项目内自定义组件」：`type` 与 `role` 仍是受控词表，AI 契约与校验口径不变。
- **不做旧格式兼容**：不维护 v1 双读、不做 v1→v2 自动升级、不保留 `flow`/`place` 兜底；旧文件按错误处理（见 §6），仓库演示草图一次性迁移。
- 不动 host：存储路径 / 原子写 / digest / 上限 / 3 条路由 / `SKETCH_STALE` 全部零改动。
- 不重画六型画面外壳、不改保存时机与 INV-5 例外。
- 不顺手做主题 / 密度 / 视觉风格大改；不做 `grid`（留二期，正好用来验证注册表扩展成本）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | **是** | 契约仍只在 `sketches/model/sketch-contract.js`；新增注册表 `model/sketch-elements.js` 成为「类型 / 变体 / 默认文案 / 是否可装子元素」的单一来源，帮助、调色板、检查器、校验只派生、不复制 |
| INV-2 双半身单向契约 | 否 | 只动 client 与文档；host 零改动，不新增路由，不走文件系统 |
| INV-3 永不 crash boot | 是（低） | 未知 `type` / 未知 `variant` / 坏 `layout` 一律 warning + 占位渲染；归一化与投影是纯函数，异常不外抛 |
| INV-4 零外部运行时依赖 | 否 | 不新增依赖；`lib/client.js` 仍由 `build-client.mjs` 从 `src/client/**` 拼装 |
| INV-5 副作用只在用户点击后 | 否 | 保存路径与时机不变；本次不新增任何写盘入口；旧 v1 文件**不自动改写**（只报错），v1 → v2 迁移只针对仓库演示草图（随实现提交，不是运行时行为） |
| INV-6 长任务不阻塞 | 否 | 无异步任务 / 轮询变化 |
| INV-7 面板与工具共用 operation 层 | 否 | 无 agent 工具，不涉 operation 层 |
| INV-8 文档与代码同变更 | **是** | 实现段同变更更新 `docs/sketches.md` §2.2 / §5、`src/assets/skills/project-sketch/references/format.md`、`.agents/skills/project-sketch/` 副本、`README.md` 版本历史、探针；本提案先落文档 |
| INV-9 先提案后代码 | 是 | 本提案即产物；用户选路 A 后才开工 |
| 红线 R-I（跳过提案做大重构） | **是（已被本提案覆盖）** | 本次是数据形状 + 渲染分发的大重构，必须先有 approved 提案；本提案即其载体 |
| 其余红线 R-A ~ R-J | 否 | 不复制脚手架规则、不在 client 跑子进程、不引依赖、不静默写盘、不堆入口、不双套校验、不绕过闸门、不 kill DSH |

## 4. 实现路径调研（已选 A）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐，已选）** | 双轴模型：新增 `model/sketch-elements.js` 注册表（11 原语 + 变体）；`type`/`variant` 进契约与校验；渲染改为「按 `type` 分发 + 变体表」；`layout` 补 `justify/align/gap/fill`；调色板 / 检查器 / 帮助 / 图层树全部从注册表派生；**格式升 `ui-sketch/v2`、删除 v1 归一化**；仓库演示草图一次性迁移 | client `sketches` 能力 + 技能文档 + 探针 + 文档；host 零改动 | 中：契约、渲染、检查器、帮助、探针一次改到位；旧 v1 文件不再可读（按错误处理）；仓库演示草图需一次性迁移 | **选它**：既解决 P1/P2/P4，也补 P3；一次性把「组件数」与「布局表达力」两个问题收敛到同一个模型；用户 2026-11-10 追加「直接升级、不做兼容」，正好去掉双读层 |
| B 只改 UI | 调色板折叠 / 中文名 / 搜索 / 最近使用，检查器 role 下拉分组；模型与渲染不动 | 只动 `sketch-palette.js` / `sketch-inspector.js` / `sketch-help.js` | 低：1 个版本可上 | 治标：仍 51 个 role、7 处同步、`place` 死字段、填充语义重叠；用户说的「太繁杂」只缓解一半，故不选 |
| C 全面 v2 | 废弃 `role` 词表，纯 SwiftUI 原语重写文档；技能 / 示例 / 探针全量迁移 | 契约 + 渲染 + 技能 + 示例 + 文档全部重写 | 高：破坏 AI 已写文档与既有示例，且丢失「给 AI 的意图粒度」；需要一次大迁移与长兼容期 | 不选：收益与 A 接近，代价与风险远高；「语义标签」恰恰是示意图相对截图的价值 |
| D A+B 组合 | 先 B 再 A | 同 A | 中 | 若想分两次发布可选；当前用户已按 A 选路，直接按 A 分三段实施 |

### 4.1 SwiftUI 调研对照（映射依据）

| SwiftUI | 语义（父提议尺寸 → 子返回尺寸） | 本模型映射 |
|---|---|---|
| `VStack` / `HStack` / `ZStack` | 纵 / 横 / 层叠容器，参数 `alignment` + `spacing` | 原语 `vstack` / `hstack` / `zstack`；`gap` = `spacing`，`justify` + `align` = 容器分配与摆位 |
| `Spacer(minLength:)` | 一个**无内容的弹性兄弟**吃剩余空间，把相邻视图推开；元素自身不变 | 原语 `spacer`（显式插入），或容器 `justify: between`（无需节点） |
| `.frame(maxWidth: .infinity)` | 元素**自己的框变贪婪**，真的吃掉父提议；内容按 `alignment` 摆 | 元素 `fill: main / cross / both` |
| `layoutPriority` | 空间不足时谁先缩，是分配顺序、不创造空间 | 不映射（示意图不做空间争抢） |
| `fixedSize` / 容器 `alignment` | 保持理想尺寸 / 剩余空间里靠哪边 | 默认 `fill: none`；容器 `align` |
| `Group` | 只做逻辑分组、不参与布局 | 用 `role` 语义标签表达，不生成容器 |
| `Grid` / `Section` / `Divider` | 二维网格 / 分组 / 分隔 | `Divider` 直接映射；`Grid` 二期；`Section` 用 `vstack` + `role` |
| 语义字号（`.largeTitle/.body/.caption`） | 字号是语义角色，不是数值 | `text.variant` = `title / body / caption / code / link / badge / stat` |
| 语义色（`.primary/.secondary/.tint`） | 颜色是角色，不是 hex | 沿用 `emphasis` + `doc.style.accent`，不新增色值 |
| `modifier` 链 | 每个 modifier 包一层新 View，能力正交、组合爆炸靠组合解决 | 注册表：原语 × 变体 × 布局意图，不为组合起类型名 |
| `GeometryReader` / `offset` / `alignmentGuide` / `Lazy*` / `ViewThatFits` / `AnyLayout` | 读坐标、画偏移、自定义对齐、按需创建、响应式降级、运行时换布局 | 不映射（像素禁令 / 示意图不做布局引擎） |

出处：`developer.apple.com/documentation/swiftui/` 下 [Spacer](https://developer.apple.com/documentation/swiftui/spacer)、[VStack](https://developer.apple.com/documentation/swiftui/vstack)、[HStack](https://developer.apple.com/documentation/swiftui/hstack)、[ZStack](https://developer.apple.com/documentation/swiftui/zstack)、[frame(width:height:alignment:)](https://developer.apple.com/documentation/swiftui/view/frame%28width%3Aheight%3Aalignment%3A%29)、[frame(minWidth…maxWidth…)](https://developer.apple.com/documentation/swiftui/view/frame%28minwidth%3Amaxwidth%3Aminheight%3Amaxheight%3Aalignment%3A%29)、[Group](https://developer.apple.com/documentation/swiftui/group)、[Grid](https://developer.apple.com/documentation/swiftui/grid)。

**关键结论（写进契约文档时保留）**：SwiftUI 没有 `flex-grow` 数值、也没有百分比宽度，多个贪婪兄弟无法按权重分配；所以示意图只给**档位**（`fill` / `gap` / `size`），不给数值。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/model/sketch-elements.js`（**新增**） | 原语注册表：`type` / 中文名 / 分组 / 图标 / 变体表 / `canContain` / 默认文案 / 检查器字段 / 渲染函数引用 / 帮助文案 / 旧 role 映射 |
| `src/client/capabilities/sketches/model/sketch-contract.js` | 格式标识升 `ui-sketch/v2`（只认 v2）；`type` / `variant` 校验；`layout` 新字段（`justify/align/gap/fill`）；**删除 v1 归一化**；旧 v1 文件 → `SKETCH_INVALID`（带「旧格式不再支持」提示）；压缩树输出新形状；`SKETCH_ROLES` 保留为语义标签词表（大小见 §9） |
| `.vibe-studio/sketch/vibe-studio-workbench.json` | 一次性迁移为 v2（仓库演示草图按附录 A 重写；不是运行时兼容；随实现提交） |
| `src/client/capabilities/sketches/model/projection.js` | `stack` / `gap` / `justify` / `align` / `fill` → flex 样式；`size` 收敛到 `xs..lg|fit`；`place` 投影删除 |
| `src/client/capabilities/sketches/model/sketch-edit.js` | `sketchCanContain` 改读注册表；插入默认元素由注册表给 `type`/`variant`/`label`/`hint` |
| `src/client/capabilities/sketches/view/sketch-canvas.js` | 渲染分发从 38 支 role `switch` 改为「按 `type` 分发 + 变体表」；选中 / hover 角标（原语 + 变体 + role + `hint` 首行）；容器虚线框 |
| `src/client/capabilities/sketches/view/sketch-palette.js` | 11 个原语 chip + 折叠「常用组合」预设；拖拽 / 单击兜底行为不变 |
| `src/client/capabilities/sketches/view/sketch-inspector.js` | 顶部「原语 · 变体 · 用途（role）」；字段按注册表过滤 + 高级字段折叠；`place` 移除；`size` 选项收敛 |
| `src/client/capabilities/sketches/view/sketch-help.js` | 由注册表生成（分组从 7 → 3：布局 / 内容 / 交互），不再手写 51 行 |
| `src/client/capabilities/sketches/view/theme.js` | 脸部样式按原语 + 变体重整（容器 / 内容 / 控件 / 数据 / 占位五类），删除按 role 的 38 类 |
| `src/client/capabilities/sketches/viewmodel/use-sketch-editor.js` | 布局字段写入（`setAlign` → `setJustify` / `setAlign` / `setGap` / `setFill`）；插入元素走注册表默认值 |
| `src/client/capabilities/sketches/view/sketch-panel.js` | 图层树中文类型名（若有）；帮助入口文案不变 |
| `src/host/capabilities/sketches/model/sketch.js` | **v0.32.1 补**：信封常量 `SKETCH_FORMAT` 升 `ui-sketch/v2`（v0.32.0 只升了 client，见 §10 修补记录） |
| `scripts/build-client.mjs` | `SOURCES` 登记新文件（顺序在契约之前） |
| `scripts/probe-client.mjs` | 新增断言：11 原语注册表 / v2 演示草图 0 error / 旧 v1 文件报 `SKETCH_INVALID` / 未知 type 降级 / `fill` 投影 / 预设插入 / 检查器字段过滤 / 帮助派生 |
| `src/assets/skills/project-sketch/references/format.md` + `.agents/skills/project-sketch/` 副本 | 按 v2 契约重写（原语 / 变体 / 布局意图；删掉 v1 的 role 词表与 flow/place 说明，改为语义标签 + 11 原语） |
| `docs/sketches.md` | 升 `ui-sketch/v2`：§2.2 元素、§4 手势表、§5 词表（51 role → 语义标签 + 11 原语）；§3 增加「旧 v1 不再支持」口径 |
| `docs/roadmap.md` | R-40 状态从「已选路」推进到「已完成」 |
| `README.md` | 版本历史（实现段） |

**host 语义零改动**：`src/host/capabilities/sketches/**` 不解释文档语义（role / 布局 / 动作契约都在 client）；唯一的例外是**信封常量** `SKETCH_FORMAT` —— 它必须与 client 契约同值，v0.32.0 漏改导致保存全 400，已在 v0.32.1 修补（§10）。`lib/client.js` 随源码重新拼装。

## 6. 行为变化

**用户可见**

- 调色板：51 个英文 chip → 11 个原语（HStack / VStack / ZStack / Spacer / Text / Icon / Image / Control / Data / Block / Divider）+ 折叠的「常用组合」（如按钮组、表单行、卡片、空态）。
- 检查器：顶部显示「原语 · 变体 · 用途」，只显示该原语相关字段；`place` 字段消失；`size` 少两个档位（`xl`/`grow` 由 `fill` 表达）。
- 画布：选中 / hover 出现原语角标 + `hint` 首行；容器用虚线框；元素仍不出现像素坐标。
- 布局：能表达「撑满剩余空间」（`fill`）、「一组贴两端」（`justify:between`）、「显式空白」（`spacer`）、交叉轴对齐（`align`）、间距档位（`gap`）。
- 帮助弹窗：从 51 行表格变为按原语 + 变体的三层说明（部件少、每条更短）。
- 旧 v1 文件：打开时问题面板给 `SKETCH_INVALID`（「旧格式已不再支持」）+ 下一步提示（让 AI 按 v2 重写 / 新建空白草图），**不自动改写文件**。

**AI 可见（契约）**

- 格式标识变为 `ui-sketch/v2`；元素 `type`（必填）+ `variant`（可选）+ `role`（语义标签，词表大小见 §9）。
- `layout` 新增 `justify` / `align`（语义改为交叉轴）/ `gap` / `fill`；`flow` 与 `place` 不再存在；压缩树行格式随之变化。
- **v1 文档不再可读**：AI 必须按 v2 重写（技能文档给完整新契约与一个 v2 样例）；仓库演示草图已迁移为 v2，可作参照。

**数据**

- 保存仍是「用户点保存才写盘」，`baseDigest` / 409 `SKETCH_STALE` / 上限 / 符号链接拒绝全部不变（INV-5 / D40）。
- 不做读时迁移：旧 v1 文件不会被自动转换、也不会在保存时被悄悄改写。

**明确无变化**

- 六型画面、`style` 锚点、`data` / `states` / `actions` 语义、预览动作、导出 JSON / 压缩树、错误码（新增一个「格式版本不支持」的说明文案，复用 `SKETCH_INVALID`）。

**明确无变化**

- 六型画面、`style` 锚点、`data` / `states` / `actions` 语义、预览动作、导出 JSON / 压缩树、错误码。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 旧 v1 文件不再可读（硬切） | 用户项目里已有的 v1 草图打不开 | 错误文案给「让 AI 按 v2 重写 / 新建空白草图」；仓库演示草图一次性迁移为 v2；交付说明写明 v2 口径；不接受就只能选回兼容方案（需重新选路） |
| 仓库演示草图迁移后视觉漂移 | 示例看起来和以前不一样 | 迁移按附录 A 重写并在实机走查；漂移项记录在实施记录 |
| 探针大面积重写导致回归 | 闸门红或断言失真 | 分两段提交（契约 + 渲染 + UI 必须同时切；文档/技能一段），每段 `pnpm check` |
| 技能文档与契约漂移（技能是项目内副本） | 项目内 AI 按 v1 或旧口径写文档 | 同一变更同步 `references/format.md` 与本仓副本；技能只写 v2，并给一个 v2 完整样例 |
| `role` 与 `type` 双轨（若保留 51 项词表） | 认知负担回升 | 按 §9 决定词表大小；若收缩，`role` 变为「可选、可推导」的标签 |
| 旧插件版本打开 v2 文档 | 老 GUI 报格式不符 | 明确报错优于静默错渲染；交付说明标注「需重启该 profile 的 GUI 并用新版本」 |

**回滚**：实现按段提交，任一段出问题 `git revert` 对应 commit。注意硬切没有双读层——回滚时 v2 文件对旧代码不可读，因此回滚必须连同 `vibe-studio-workbench.json` 的迁移一起 revert（`git checkout <旧提交> -- .vibe-studio/sketch/vibe-studio-workbench.json`），否则示例草图会打不开。

## 8. 验证

**自动化（`pnpm check`，全绿为通过）**

1. `node scripts/build-client.mjs --check`：产物与源码一致（新增文件已登记 `SOURCES`）。
2. `node scripts/probe-client.mjs`，至少覆盖：
   - 注册表 11 原语、变体表、`canContain`、默认文案齐全；
   - 迁移后的演示草图 `.vibe-studio/sketch/vibe-studio-workbench.json`（`ui-sketch/v2`）`validateSketch` 0 error（warning 允许）；
   - 旧 v1 文档（内联构造的 fixture）→ `SKETCH_INVALID`，错误文案含「旧格式不再支持」；文件不被改写；
   - 未知 `type` → 占位渲染 + warning，不抛错、不丢字段；
   - `fill: main/cross/both` 与 `justify/align/gap` 的投影样式正确；
   - 调色板只出 11 个原语 + 预设；检查器只挂该原语字段；帮助条目与注册表一一对应。
3. `node scripts/check-docs.mjs`、`node scripts/build-modules.mjs --check`：文档配对 / 索引 / 链接 / 状态一致 / 台账全覆盖（`sketch-elements.js` 必须在台账登记）。
4. `node --check lib/client.js`。
5. **跨半身一致性（v0.32.1 补）**：client 探针直接 import `src/host/capabilities/sketches/model/sketch.js` 的
   `SKETCH_FORMAT`，断言它等于 client 契约的值（漂移 = 保存全 400）；host 探针断言旧 `ui-sketch/v1` 文档写面
   返回 400 `SKETCH_INVALID`。这类「两侧各有一套夹具、谁也不看谁」的盲区只靠跨半身断言能堵住。

**手动（需重启该 profile 的 GUI）**

1. 打开工作台 →「界面示意图」→ 打开已迁移的 `vibe-studio-workbench`：正常打开、问题面板 0 error，画布结构与改前基本一致（漂移项记录在实施记录）；另用一份旧 v1 文件验证：报 `SKETCH_INVALID`（旧格式不再支持）且磁盘内容未被改写。
2. 调色板只看到 11 个原语 + 预设；拖 `Spacer` 到两个按钮之间，保存后 JSON 出现 `spacer` 元素，无坐标 / 像素。
3. 选中 Text：检查器只有文案 / 样式 / 布局字段，不出现 `data`；选中 Data：只出现数据形状字段。
4. 把某元素 `fill` 设为 `main`：画布上该元素撑满主轴剩余空间；改容器 `justify: between`：子元素贴两端。
5. 帮助弹窗分层显示原语与变体，条数与注册表一致。
6. 保存 → 差异面板显示新形状；「检查更新」与 409 `SKETCH_STALE` 行为不变。

**验收标准**：以上 1~6 全部通过；`pnpm check` 全绿；迁移后的演示草图 0 error、旧 v1 fixture 稳定报错且零改写；注册表新增一个「实验原语」只需改 1 个文件 + 1 条探针（用最小改动验证可扩展性，验证后删除）。

## 9. 需要你拍板

- [x] **选哪条实现路径**：已选 **A**（2026-11-10 用户「A」）。
- [x] **兼容策略**：**直接升级、旧版本不做兼容**（2026-11-10 用户拍板）→ 格式升 `ui-sketch/v2`、删除 v1 归一化、旧 v1 文件打开报错、仓库演示草图一次性迁移。
- [ ] **语义标签词表**（旧称「第六点 a」）：兼容压力消失后 51 项词表唯一的理由（1:1 映射旧文档）也没了。三个选项：**收缩到 ~20 项可选标签（推荐）** / 保留 51 项 / 彻底删 `role` 只靠 `type`+`label`+`hint`。
- [ ] **首版原语清单**：HStack / VStack / ZStack / Spacer / Text / Icon / Image / Control / Data / Block / Divider（11 个，推荐）；`Grid` 二期。
- [ ] **填充字段形状**：`fill: none|main|cross|both`（推荐，按父容器轴向表达）vs 拆 `width/height: hug|fill`（更贴 SwiftUI，但字段翻倍）。
- [ ] **识别方案**：图层树中文名 + 选中角标 + `hint` 浮层（推荐，画布保持干净）vs 画布常驻类型标签。
- [ ] **`place` 字段**：退役（推荐，当前是死字段）vs 保留为纯注释。
- [ ] **实施方式**：直接改 client 并按探针 + 实机验收（推荐）vs 先做 A1 式 standalone 原型验手感再落。
- [ ] **发布**（旧称「第六点 b」）：**两段（推荐）**= ①契约 + 渲染 + UI 同时切（硬切必须原子）②技能 + 文档 + 演示草图迁移；备选：一段全做（快但 diff 大）/ 三段（硬切下中间态不可用，不推荐）。

## 10. 实施记录

2026-11-10 实施 **v0.32.0**（路径 A + §9 五项默认值，`ui-sketch/v2` 硬切）：

- **新增注册表** `model/sketch-elements.js`：11 原语 / 变体 / 24 个语义标签 / 默认文案 / 常用组合（6 个）/
  默认数据样例 / 视觉脸映射；契约、调色板、检查器、帮助、图层树、编辑插入全部从它派生（INV-1）。
- **契约** `sketch-contract.js` 重写为 v2：`type` 必填、`variant`/`role` 可选、`layout` = size/fill/gap/justify/align/wrap、
  `data` 只给 data 原语、v1 文档单条错误「旧格式不再支持」、未知 type → warning + 占位渲染、压缩树改 `[type/variant#id]`。
- **投影** `projection.js`：`sketchStackStyle`（hstack/vstack flex、zstack grid、gap/justify/align）、
  `sketchSelfSizeStyle`（size 档位 + fill 的 main/cross/both + spacer + zstack 落格）；`place` 投影删除。
- **编辑** `sketch-edit.js`：canContain 读原语、插入原语（type/variant/role + 默认文案）、插入常用组合（整棵小树分配唯一 id）、
  尺寸档位收敛为 xs…lg/fit；删除 `setSketchAlign`。
- **视图**：画布按 face 分发（新增 placeholder / spacer / zstack 叠放），hover / 选中显示 type·variant·标签角标；
  调色板 11 原语 + 6 组合；检查器 type/variant/role + size/fill（容器再给 gap/justify/align/wrap），data 只在 data 原语出现；
  帮助弹窗由注册表派生（原语与变体 + 语义标签两张表）；图层树显示 type/variant。
- **演示草图**：`.vibe-studio/sketch/vibe-studio-workbench.json` 一次性迁移为 v2（0 error；1 warning = 用户先前编辑
  遗留的孤立画面 `screen-1`）。
- **技能与文档**：`project-sketch` 的 `SKILL.md` + `references/format.md` 重写为 v2（两个模板同源副本已同步）；
  `docs/sketches.md` 升 v2；README 版本历史 / 版本号 0.32.0；功能台账新增 `sketch-elements` 单元并 bump sketches 各单元。
- **验证**：`pnpm check` 全绿；client 探针扩到 v2 契约 / 未知 type 降级 / 布局投影 / 组合插入 / 帮助派生 / 检查器按原语；
  host 零改动（探针数量不变）。
- **与提案的偏差**：帮助弹窗分组从「7 → 3 组」落成 **5 个原语组 + 5 个标签组**（按注册表实际分组，信息更清楚）；
  其余按 §9 默认值执行。
- **v0.32.1 修补（2026-11-11，实机反馈）**：用户报「一直显示保存失败，我创建新的也是这样」，报错原文
  「草图 format 必须是 ui-sketch/v1。」。根因：host 写面信封 `serializeSavableDocument` 的 `SKETCH_FORMAT`
  仍是 `ui-sketch/v1`，而 v0.32.0 的 client 已产出 v2 → **每次保存（含新建草图）都 400 `SKETCH_INVALID`**。
  v0.32.0 的「host 零改动」判断漏掉了这处**跨半身常量**；两侧探针各自用本地夹具（client 假 HTTP / host 用 v1 夹具），
  没有一条断言「两个 `format` 常量相等」，所以全绿却不能用。
  修：host 常量升 `ui-sketch/v2`（只改常量与注释，不变量守恒）；host 探针夹具改 v2 并新增「旧 v1 文档写面 →
  400 `SKETCH_INVALID`」用例；client 探针直接 import host 常量断言 `HOST_SKETCH_FORMAT === internals.SKETCH_FORMAT`，
  以后任一侧改格式忘了另一侧即红。验证：host 153 项、client 207 项断言均通过，`pnpm check` 全绿。
- **遗留**：演示草图的 `page-title` 在用户先前未提交的编辑里从 `heading` 变成了 `control/select`（迁移按原样保留，
  现在可在检查器里一键改回 `text/title`）；`screen-1` 是孤立画面，可由用户删除或补入口。

## 11. 变更记录

| 日期 | 变更 | 触发 | 影响 |
|---|---|---|---|
| 2026-11-10 | 从「`ui-sketch/v1` 增量兼容（读时归一化）」改为「升 `ui-sketch/v2`、硬切、不做旧格式兼容」 | 用户原话「直接升级，旧版本不做兼容」 | §2 目标 6 / 非目标、§4 路径 A、§5 改动清单（新增演示草图迁移）、§6 行为变化、§7 风险与回滚、§8 验证、§9 拍板项、附录 A/B 口径；状态仍 `approved`（路径 A 未变，变的是兼容子决策） |
| 2026-11-11 | v0.32.1 修补：host 信封 `format` 未随契约升级，保存全被 400 拒 | 用户实机报「一直显示保存失败」 | §5 改动清单（新增 host 文件行）、§8 验证（跨半身一致性断言）、§10 实施记录；行为变化只有「保存恢复可用」，存储 / 路由 / 错误码不变 |

## 附录 A：旧 role → 原语 / 变体映射（仅作 v1 → v2 一次性迁移参考；运行时不再读取）

| 组 | 旧 role | `type` | `variant` | 备注 |
|---|---|---|---|---|
| layout | `frame` | `vstack` | — | 画面根 / 分组；`role` 保留 `frame` |
| layout | `sidebar` | `vstack` | — | 侧栏区域；宽度用 `size` / `fill` |
| layout | `main` | `vstack` | — | 主区 |
| layout | `header` | `hstack` | — | 页头 |
| layout | `footer` | `hstack` | — | 页脚 |
| layout | `toolbar` | `hstack` | — | 一排操作 |
| layout | `section` | `vstack` | — | 带小标题的区块 |
| layout | `divider` | `divider` | — | 分隔线 |
| nav | `nav` | `vstack` | — | 装导航项的容器 |
| nav | `nav-item` | `text` | `body` | 旧文档无子元素；`selected` 保留 |
| nav | `tabs` | `hstack` | — | 页签容器 |
| nav | `tab` | `text` | `caption` | `selected` 保留 |
| nav | `breadcrumb` | `text` | `caption` | 一行路径文字 |
| text | `heading` | `text` | `title` | |
| text | `text` | `text` | `body` | |
| text | `caption` | `text` | `caption` | |
| text | `code` | `text` | `code` | 等宽 |
| text | `link` | `text` | `link` | |
| text | `icon` | `icon` | — | `label` 是字形 / 图标名 |
| text | `badge` | `text` | `badge` | 数字 / 状态小标签 |
| text | `avatar` | `image` | `avatar` | 圆形占位 |
| text | `stat` | `text` | `stat` | 关键数字 + 说明 |
| text | `progress` | `block` | `progress` | 进度条占位 |
| text | `image` | `image` | `image` | 图片占位 |
| data | `list` | `data` | — | `data.kind: list` |
| data | `table` | `data` | — | `data.kind: table` |
| data | `card` | `vstack` | — | 旧文档无子元素时渲染为占位容器；`role` 保留 `card` |
| data | `cards` | `hstack` | — | 卡片组容器（二期可换 `grid`） |
| data | `tree` | `data` | — | `data.kind: tree` |
| data | `kv` | `data` | — | `data.kind: kv` |
| data | `chart` | `data` | — | `data.kind: chart` |
| form | `form` | `vstack` | — | 字段容器 |
| form | `field` | `text` | `caption` | 纯标签；组合「标签 + 控件」走预设 |
| form | `input` | `control` | `input` | |
| form | `textarea` | `control` | `textarea` | |
| form | `select` | `control` | `select` | |
| form | `checkbox` | `control` | `checkbox` | |
| form | `radio` | `control` | `radio` | |
| form | `switch` | `control` | `switch` | |
| form | `search` | `control` | `search` | |
| form | `slider` | `control` | `slider` | |
| action | `button` | `control` | `button` | |
| action | `icon-button` | `control` | `icon-button` | |
| action | `menu` | `vstack` | — | 菜单容器 |
| action | `menu-item` | `text` | `body` | `role` 保留 `menu-item` |
| action | `dropdown` | `control` | `dropdown` | |
| feedback | `empty-state` | `block` | `empty` | 空态说明（`label` + `hint`） |
| feedback | `alert` | `block` | `alert` | 警示 / 说明条 |
| feedback | `toast` | `block` | `toast` | 轻提示 |
| feedback | `tooltip` | `block` | `toast` | 复用 toast 视觉；`role` 保留 `tooltip` |
| feedback | `skeleton` | `block` | `skeleton` | 骨架占位 |

## 附录 B：新契约形状（示例，非最终字段名）

```jsonc
{
  "id": "btn-save",
  "type": "control",          // 11 原语之一
  "variant": "button",        // 原语内变体；缺省按注册表默认
  "role": "button",           // 语义标签（受控词表，保留）
  "label": "保存",
  "hint": "点一下写盘并退出编辑",
  "emphasis": "primary",
  "layout": {
    "size": "fit",            // xs|sm|md|lg|fit（xl/grow 退役）
    "fill": "none"            // none|main|cross|both（元素自身诉求）
  },
  "actions": [{ "trigger": "click", "do": "close", "target": "workbench" }]
}
```

```jsonc
// 容器：布局意图长在容器自己身上
{
  "id": "row-actions",
  "type": "hstack",
  "role": "toolbar",
  "label": "",
  "hint": "页头右侧的一排操作",
  "layout": {
    "gap": "sm",              // none|xs|sm|md|lg
    "justify": "between",     // start|center|end|between|around（主轴）
    "align": "center",        // start|center|end|stretch（交叉轴）
    "fill": "main"
  },
  "children": [ /* … */ ]
}
```

**迁移规则（一次性，仅用于把仓库演示草图改成 v2；运行时不读取 v1）**

1. 元素有 `type` → 按 v2 校验；无 `type`（v1）→ 直接报 `SKETCH_INVALID`，**不做运行时推导**。
2. 迁移脚本 / 手工重写时按附录 A：容器 `flow` → `type`（`row` → `hstack`，`column` → `vstack`）；旧 `align` → `justify`；旧 `size: xl` → `fill: both`，`grow` → `fill: main`，`fit` 保留；`place` 删除。
3. 未知 `type` / 未知 `variant` → 保留字段、占位渲染、warning，不阻断保存（向前兼容，不涉及旧格式）。
