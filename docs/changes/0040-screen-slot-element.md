---
status: done
created: 2026-11-11
approved: 2026-11-11  # 用户「就A1吧」选路径 A1，随后「按默认，开工」确认 §9 默认值
scope: src/client/capabilities/sketches/**, src/assets/skills/project-sketch/**
requires: R-41
issue: 示意图只能整窗跳屏，没有「一块区域显示另一屏、由别的组件切换」的表达；新增第 12 个原语 `screen`（画面插槽）+ `do: "switch"` 动作，A1 = 只读内嵌、最多 2 层、预览可切换
---

# 0040 界面示意图画面插槽（`screen` 原语 + `switch` 动作）

> 关联需求：[R-41](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 契约文档：[sketches.md](../sketches.md) · 前序提案：[0039](0039-sketch-element-model.md)（v2 原语模型）

## 1. 背景与问题

**现象。** 画示意图时无法表达最常见的一种界面结构：窗口左右分栏，左边一串导航项，右边主内容区随导航切换。

**现状（证据）。**

- 换画面只有一种粒度：整窗跳屏。动作 `do` 只有 `open` / `navigate` / `replace` / `close`
  （[sketch-contract.js:23](../../src/client/capabilities/sketches/model/sketch-contract.js#L23)），预览是**画面层栈**
  （[use-sketch-editor.js:252](../../src/client/capabilities/sketches/viewmodel/use-sketch-editor.js#L252)）——`open` 弹一层、
  `navigate` 换栈，都会把整个窗口换掉。
- 元素只能装子元素，不能引用另一屏：画布只递归 `el.children`
  （[sketch-canvas.js:345](../../src/client/capabilities/sketches/view/sketch-canvas.js#L345)）。
- 「引用另一个对象」已有两处先例：`state` 画面用 `target` 指向被变体的画面（[:252](../../src/client/capabilities/sketches/model/sketch-contract.js#L252)）、
  `popover` 用 `anchor: "<画面>/<元素>"`（[:266](../../src/client/capabilities/sketches/model/sketch-contract.js#L266)）。
  本需求是同一族的第三条：**元素级画面引用**。
- 现在只能「一张屏画一遍」：分栏左边导航、右边主区，只好把主区内容复制进同一屏，或造一张假页面；
  一旦要表达「点任务页签，右区换成任务列表」，就只能靠 `hint` 文字描述 —— 而这正是 AI 最读不懂的部分。
- 孤立画面判定只走动作边（`entry` + 动作 `target` BFS，[:444](../../src/client/capabilities/sketches/model/sketch-contract.js#L444)），
  加插槽后必须把「插槽引用」并入可达集，否则会误报孤立。

**目标用户。** 写示意图的用户（拖 GUI）与被管理项目里的 AI（读 JSON / 压缩树）；两边都靠这份文档理解「哪块区域显示哪一屏」。

**D38 落位。** 这是 `sketches` 能力内的**新元素原语**，功能级、不占左栏座位、不新增路由、host 语义零改动
（信封只校验 `format/name/screens`）、契约仍只有 client 一处（INV-1）→ 不需要新 capability。

## 2. 目标与非目标

**目标。**

1. 新增第 12 个原语 `screen`（中文名「画面插槽」），元素字段 `screen` 指向另一屏；画布把它**只读内嵌**渲染出来。
2. 动作新增 `do: "switch"`（`target` = 要显示的屏，`into` = 当前画面里的插槽元素 id）：任何带该动作的组件
   （页签 / 导航项 / 按钮）点击后切换插槽内容。
3. **A1 范围（2026-11-11 用户「就A1吧」）**：只读内嵌、**最多 2 层**（插槽里再插槽只画占位卡）；
   预览里切换真的生效，但内嵌内容**不可交互**。
4. 契约补：悬空 / 非法目标 / 缺失引用 / 环与超深都给出稳定错误或警告；压缩树、检查器、帮助、技能同步。
5. 保持「组件少」：**1 个原语 + 3 个变体**（`outlet` / `tabs` / `card`），不新增能力、不新增路由。

**非目标。**

- 不做布局引擎 / 真路由：不解析路径、不记 URL、不做状态恢复；切换只在预览的运行时状态里。
- 不做跨画面 `into`（`<画面>/<元素>` 语法）：v1 只允许「同画面内的插槽」，跨画面切换留后续候选。
- 不做插槽内交互（A1 明确不做）：插槽里子画面的按钮点不动、`open` 动作不生效。
- 不允许插槽装 `modal` / `popover`（浮层定位另行用 `open` 动作）或 `state` 画面（没有 `root`）。
- 不把插槽内容写进文档副本：文档只存「默认显示哪屏 + 谁能切到哪屏」，导出 JSON 不展开。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | **是（合规）** | 原语描述符仍只在 `model/sketch-elements.js`；校验仍只在 `model/sketch-contract.js`；画布 / 调色板 / 检查器 / 帮助 / 图层树全部派生，不新增第二套词表 |
| INV-2 双半身单向契约 | 否 | 纯 client model / view 改动；不新增路由、不改入参形状；host 只存不解释（插槽语义不进 host） |
| INV-3 永不 crash boot | **是** | 悬空引用 / 环 / 超深一律降级为占位卡 + 问题面板提示，绝不递归爆栈、不白屏 |
| INV-4 零外部运行时依赖 | 否 | 无新依赖；`lib/client.js` 仍自包含 |
| INV-5 副作用只在用户点击后 | 否 | 插槽只是元素字段，仍只随「保存」写盘；预览切换只改内存态，不写文件 |
| INV-6 长任务不阻塞 | 否 | 同步纯渲染 |
| INV-7 面板与工具共用 operation 层 | 否 | 不涉及 host operation |
| INV-8 文档与代码同变更 | 是 | 实施时同变更更新 `docs/sketches.md` / `project-sketch` 技能 / README 版本历史 / AGENTS.md / roadmap / 台账 |
| INV-9 先提案后代码 | 是 | 本提案即产物；用户选路（A1）后才实现 |
| 红线 R-A ~ R-J | 无 | 不碰 DSH 运行时、不装依赖、不自起服务 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（已选，A1 范围）** | 新原语 `screen`（字段 `screen`）+ 动作 `do:"switch"`（`target` 画面 + `into` 插槽元素）+ 画布**只读内嵌**子画面 `root`（≤ 2 层，不带窗栏、忽略子画面 `size`）+ 预览 `previewSlots` 映射实现切换 | 注册表 / 契约 / 投影 / 画布 / 主题 / 检查器 / 动作编辑器 / 压缩树 / 帮助 / 预设 / 探针 / 技能 / 文档 | 中。核心风险是**引用图**（自引用、环、超深）——用「深度上限 + 占位卡 + warning」兜住，不需要通用图算法 | **选它**：唯一同时满足「用其他组件切换」和「看得出那块区域长什么样」；1 原语 + 3 变体，组件数只 +1 |
| B | 插槽自带页签头（`screens: [{label, screen}]` 写在插槽里，TabView 式） | 注册表 / 契约 / 画布 / 检查器 | 低 | 不选：选择器被关在插槽内，表达不了「左侧导航切右侧主区」（用户原话是「通过**其他组件**切换」）。保留为 A 的 `tabs` 变体形态 |
| C | 不内嵌：插槽只画一张「→ 画面 B」的卡片，点它整窗跳过去 | 注册表 / 契约 / 调色板 | 最低 | 不选：看不出目标区域布局，退化成一条注释，丢掉本能力核心价值。保留为**降级形态**（悬空 / 环 / 超深时画它） |

**A1 具体含义（用户 2026-11-11 拍板）：**

- 内嵌**只读**：内嵌子树的元素不可选中、不可拖拽、不带角标、`data-vibe-sk-path` 不生成。
- **最多 2 层**：第 2 层的插槽只画占位卡（「画面 X · 第 2 层」），不再递归。
- 预览里 `switch` **生效**（点页签换插槽内容），但插槽内子画面的动作**不生效**（点不动）。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/model/sketch-elements.js` | 新增原语描述符 `screen`（中文名「画面插槽」、group `layout`、icon `⧉`、`canContain:false`、`labelOptional:true`、变体 `outlet`/`tabs`/`card` 各带 face / 默认 hint / 默认 tag `region`）；`SKETCH_PRESETS` 加 1 条「应用外壳」（左导航 + 右插槽，插槽 `screen` 留空）；导出 `sketchSlotScreensOf(doc)`（可被插槽引用的画面：`window` / `panel` / `page`）供检查器与校验共用 |
| `src/client/capabilities/sketches/model/sketch-contract.js` | `SKETCH_DOINGS` 加 `switch`；校验：①`type:'screen'` 元素缺 `screen` → **warning**「插槽未选择画面」，`screen` 悬空 / 指向 `state`/`modal`/`popover` → **error**；②`do:'switch'` 必须同时有 `target`（画面）与 `into`（同画面元素 id），`into` 必须指向 `type:'screen'` 的元素，否则 error；③引用边：`el.screen` 与 `switch.target` 一并进可达 BFS；④`stats.slots` 计数；⑤压缩树元素行加 `screen="<id>"`、动作文本 `switch→(画面, into=元素)` |
| `src/client/capabilities/sketches/model/sketch-edit.js` | 字段白名单注释加 `screen`；插入原语时 `screen` 留空（`:''` 不写，等用户选）；`setSketchNodeFields` 无需改逻辑（任意字段名已支持） |
| `src/client/capabilities/sketches/model/projection.js` | 新增 `sketchSlotLabelOf(doc, el)`（「▷ 主内容区 · 显示 任务列表」式的角标文案）与 `sketchSlotPlaceholderOf(doc, el, depth)`（悬空 / 超深 / 环时的卡片文案）；`sketchActionText` 支持 `switch` 的 `into` |
| `src/client/capabilities/sketches/view/sketch-canvas.js` | `sketchElementVNode` 增 `ctx.screens` / `ctx.slotDepth`（默认 0）；`face === 'screen-outlet' / 'screen-tabs' / 'screen-card'` 时渲染 `.vibe-sk-slot` 外壳（`data-vibe-sk-slot="<screenId>"`、`data-vibe-sk-nested="1"`）+ 内嵌子树（`sketchElementVNode` 传 `slotDepth+1`、内嵌节点不生成 path / onSelect / badge / handle）；`slotDepth >= 1` 时只画占位卡 |
| `src/client/capabilities/sketches/view/sketch-canvas.js`（预览） | `ctx.slotOverrides` 映射 `slotElId → screenId`（预览态由会话层给）；插槽渲染优先取 override，其次元素 `screen` |
| `src/client/capabilities/sketches/view/theme.js` | `.vibe-sk-slot` 虚线外框 + 左上角类型角标（`::before` content 走 `data-vibe-sk-slot-label`）+ `.vibe-sk-slot--nested` 淡底；插槽内嵌根的 `--nested` 不做 hover 高亮 |
| `src/client/capabilities/sketches/viewmodel/use-sketch-editor.js` | 新增 `previewSlots` 状态（`Map<screenId, Map<slotElId, screenId>>`）；`runPreviewAction` 加 `switch` 分支（只改映射 + `flash`，不 push layer）；`enterPreviewScreen` / `switchMode` 退出预览 / 重新载入时清空；`previewSlotsOf(screenId)` 暴露给画布 |
| `src/client/capabilities/sketches/view/sketch-inspector.js` | `screen` 原语：`screen` 下拉（候选 = `sketchSlotScreensOf(doc)`，含「（未选择）」）+ label（可选标题条）+ hint；动作编辑器：`do === 'switch'` 时追加 `into` 下拉（候选 = 当前画面里 `type:'screen'` 的元素） |
| `src/client/capabilities/sketches/view/sketch-palette.js` | 布局组多一个「画面插槽」chip（`data-vibe-sk-chip` / `data-vibe-sk-type="screen"`，默认变体 `outlet`） |
| `src/client/capabilities/sketches/view/sketch-help.js` | 无逻辑改动：帮助由注册表派生，自动多出「画面插槽 + 3 变体」一行 |
| `src/client/capabilities/sketches/view/sketch-screens.js` | 图层树：插槽行尾追加「 → 画面 <id>」（`data-vibe-sk-tree-slot`），悬空时显示「 → ？」 |
| `scripts/probe-client.mjs` | 新增断言见 §8；原 11 原语断言改为 12 |
| `src/assets/skills/project-sketch/SKILL.md` + `references/format.md` + `.agents/skills/` 三份同源副本 | 加「画面插槽与 `switch` 动作」小节：字段、动作形状、A1 的两层上限、什么时候该用插槽 / 什么时候该用 `open` |
| `docs/sketches.md` | §2.1 画面表（哪类画面能被插槽引用）、§2.2 元素字段（`screen`）、§2.3 动作（`switch` + `into`）、§5 原语表加第 12 行、§7 错误码 |
| `docs/roadmap.md` / `docs/mainline.md`（D40 一句）/ `docs/structure.md`（§16）/ `README.md` / `AGENTS.md` / `docs/modules/index.json`（bump `updatedIn`） | 版本历史 v0.33.0 + 结构说明 + 台账 |
| host `src/host/capabilities/sketches/**` | **零改动**（信封只看 `format/name/screens`，插槽语义不进 host；v0.32.1 的跨半身格式断言不受影响） |

## 6. 行为变化

- 调色板布局组多 1 个「画面插槽」；常用组合多 1 个「应用外壳」。
- 元素多一个字段 `screen`（只有 `type:'screen'` 有）；检查器多一个画面下拉；动作多一个 `do: switch` 选项与 `into` 下拉。
- 画布：插槽位置会显示目标画面的真实布局（只读、带类型角标），最多两层；悬空 / 非法 / 超深给占位卡与问题提示。
- 预览：点带 `switch` 动作的组件 → 插槽内容切换（弹一条「切换到 任务列表」的提示），窗口不变、层栈不变。
- 压缩树多 `screen="<id>"` 与 `switch→(画面, into=元素)`，AI 能读到「这块区域显示哪屏、谁负责切」。
- 文档格式仍是 `ui-sketch/v2`：新增元素原语与动作值，不升 v3（旧编辑器读到 `screen` 元素会降级为未知原语占位；读到 `switch` 动作会报 `do` 不合法——旧版本不保证能编辑新文档，与 v0.32.0「硬切不做兼容」口径一致）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 引用环 / 超深导致渲染递归失控 | 白屏 / 栈溢出 | 深度上限 1（编辑）/ 2（显示），超限只画占位卡 + warning；不写通用环检测算法 |
| 内嵌渲染带来 React key / path 冲突（内层元素 id 与外层重复） | 选中错元素 / 渲染复用错乱 | 内嵌节点不生成 `data-vibe-sk-path`、不绑交互，key 用 `nested/<screenId>/<path>` 前缀 |
| 旧版本编辑器打开含 `switch` 的文档报错 | 老版本无法编辑新文档 | 与 v0.32.0 硬切口径一致（单用户、随源码升级）；README 版本历史写明 |
| 插槽让「孤立画面」判定变宽松，掩盖真正孤立的画面 | 警告噪声 / 漏报 | 可达集包含插槽引用，但 `stats.slots` 单列，问题面板文案区分「只被插槽引用」与「完全没有入口」 |
| 用户把插槽当「复制一屏」用（文档膨胀） | 文档变大、AI 读到重复 | 插槽只存引用不展开；`docs/sketches.md` 写明「同一个屏被多处引用只写一处」 |
| 回滚 | — | 单一提交可逆：删原语描述符 + 契约分支 + 画布 face 即可；已写入 `screen` 的文档在回滚后按未知原语占位（不崩） |

## 8. 验证

**自动化（`pnpm check`，全绿为通过）**

1. `node scripts/probe-client.mjs` 至少覆盖：
   - 注册表 12 原语 / `screen` 变体 3 个 / `canContain:false` / 调色板与帮助都含插槽；
   - 校验：缺 `screen` → warning；`screen` 悬空 → error；指向 `state` / `modal` / `popover` → error；
   - 动作：`switch` 缺 `target` / 缺 `into` / `into` 不是插槽元素 / `into` 不在当前画面 → 各自稳定 where；
   - 可达性：只被插槽引用的画面**不**报孤立；换回无插槽引用时仍报孤立；
   - 渲染：插槽位置出现内嵌子树（`data-vibe-sk-nested="1"` + `data-vibe-sk-slot`），内嵌元素无 path / 无角标；第 2 层只画占位卡；悬空 / 环给占位卡文案；
   - 预览：点带 `switch` 的页签 → 插槽内容换成目标屏、画面层栈长度不变；退出预览后映射清空；
   - 检查器：插槽只出 `screen` 下拉 + label + hint（不出现 container 的 gap/justify/align）；`do=switch` 时出现 `into` 下拉且候选只含插槽元素；
   - 压缩树含 `screen="…"` 与 `switch→(…, into=…)`。
2. `node scripts/probe-host.mjs`：**预期零变化**（信封不看语义）。
3. `node scripts/check-docs.mjs` / `build-modules.mjs --check`：文档配对与台账（`sketch-elements` / `sketch-contract` / `sketch-editor-*` 等单元 bump `updatedIn`）。
4. `node scripts/build-client.mjs --check`：产物与源码一致。

**手动（需重启该 profile 的 GUI）**

1. 打开演示草图：右区插入「画面插槽」→ 检查器选「任务」（另一屏）→ 画布上右区出现任务页的布局（只读，点不选）。
2. 给左侧导航项加动作 `do=switch`、`into=右区插槽`、`target=任务` → 切到「预览」点该导航项：右区内容换成任务页，头部提示一条切换说明，窗口与层栈不变。
3. 把插槽 `screen` 指向自己所在的这一屏（自引用）→ 画布只画一层 + 占位卡，问题面板给出提示、不白屏。
4. 插槽里再放一个插槽 → 第二个只显示「第 2 层」占位卡。
5. 保存 → 导出的 JSON 里只有 `"screen": "tasks"` 与 `switch` 动作，没有展开的子画面内容；`检查更新` / 409 `SKETCH_STALE` 行为不变。

**验收标准**：以上 1~5 全部通过；`pnpm check` 全绿；host 探针断言数不变；同一份文档在「两处插槽引用同一屏」时只写一处引用。

## 9. 需要你拍板

**已拍板（2026-11-11）**

- [x] **实现路径**：A（新原语 `screen` + `switch` 动作），范围 = **A1**：只读内嵌、最多 2 层、预览可切换、内嵌内容不可交互。

**待确认（建议默认值，实施前可一次性回「按默认」）**

- [x] **字段名**：元素 `screen` 单值（默认显示哪屏）+ 动作 `target` / `into`（默认 ✓，用户「按默认，开工」）
- [x] **原语与变体**：`type:'screen'`，中文名「画面插槽」，变体 `outlet`（默认）/ `tabs`（页签区）/ `card`（卡片区）（默认 ✓）
- [x] **可被插槽引用的画面类型**：`window` / `panel` / `page`；`modal` / `popover` / `state` 报错并提示改用 `open` 动作（默认 ✓）
- [x] **缺失引用**：插槽没选画面 = **warning**（不是 error），画布画「未选择画面」占位（默认 ✓）
- [x] **可达性口径**：被插槽引用的画面算可达（不报孤立），`stats` 单列 `slots`（默认 ✓）
- [x] **常用组合**：新增「应用外壳（左导航 + 右插槽）」，插槽 `screen` 留空待选（默认 ✓）
- [x] **版本与格式**：`v0.33.0`，格式仍 `ui-sketch/v2`（新增原语 / 动作值不升 v3）（默认 ✓）

## 10. 实施记录

2026-11-11 实施 **v0.33.0**（路径 A + A1 + §9 七项默认值）：

- **注册表** `model/sketch-elements.js`：新增第 12 个原语 `screen`（中文名「画面插槽」，group `layout`，icon `⧉`，
  `canContain:false`，变体 `outlet` / `tabs` / `card`，默认 tag `region`）；新增 `SKETCH_SLOT_SCREEN_TYPES`
  = `['window','panel','page']`、`sketchSlotScreenAllowed`、`sketchSlotScreensOf(doc)`；常用组合新增
  `app-shell`（左导航 + 右插槽，插槽 `screen` 留空待选）。
- **契约** `model/sketch-contract.js`：`SKETCH_DOINGS` 加 `switch`；元素级 `screen` 校验（缺失 → warning；
  悬空 / 浮层目标 → error）；`switch` 动作要求 `target` + `into`，`into` 延迟复查（必须指向同画面的 `screen` 元素）；
  非 `switch` 的 `into` 只给 warning；可达 BFS 把插槽引用当一条边；`stats.slots`；压缩树加 `screen="…"` 与
  `switch(…, into=…)`；`type` 缺失文案去掉硬编码数量（改「可用原语：…」）。
- **投影** `model/projection.js`：`sketchScreenTitleOf` / `sketchSlotLabelOf`（角标文案）、
  `sketchSlotStateOf`（唯一插槽解析口径：`ok / missing / dangling / unsupported / cycle / deep`）、
  `applySketchSlotSwitch`（预览切换的纯函数折叠）；`sketchActionText` 支持 `into`。
- **视图**：画布 `sketchSlotVNode` 渲染插槽外壳 + 只读内嵌子树（内嵌 ctx 打 `nested`，不生成 path / 角标 /
  拖拽柄 / 点击；`slotChain` 从当前画面起始，自引用第一层即成环）；主题新增 `.vibe-sk-slot*` 与
  `.vibe-sk-el--nested`；检查器加 `screen` 下拉与动作 `into` 下拉（`commitAction` 在 `do≠switch` 时清 `into`）；
  图层树行尾标「→ 画面 id / ？」。
- **会话** `viewmodel/use-sketch-editor.js`：新增 `previewSlots`（内存态）+ 暴露 `slotOverrides`；
  `runPreviewAction(action, screenId)` 的 `switch` 分支只走 `applySketchSlotSwitch`，不动层栈；
  打开 / 关闭 / 进出预览均清空。
- **探针**：client 补 8.9 七组断言（注册表 / 插槽校验 / `switch` 校验 / 压缩树与孤立口径 / 内嵌渲染降级 /
  切换纯函数与画布连线 / 检查器与 `into` 候选）；host 探针无变化（信封不看语义）。
- **与提案的偏差**：①「只被插槽引用」的独立提示未做——插槽引用直接并入可达集，不产生额外警告（少一类噪声）；
  ②成环判定排在「第 2 层」之前，并把 `slotChain` 从当前画面 id 起始，自引用在第一层即报成环（信息更具体）。
- **遗留**：`into` 仍限同画面元素（跨画面 `<画面>/<元素>` 属非目标）；插槽内交互（A2）未做；演示草图未加插槽示例
  （实机按 §8 手动验收）。
