# 界面示意图（ui-sketch/v3）

> 需求：R-37（能力）/ R-40（元素模型重构）/ R-41（画面插槽）/ R-47（尺寸与弹性合并）/ R-51（独立左栏入口 + 面板级选中器）· 提案：[0037](changes/0037-ui-sketch-editor.md)（能力）、[0039](changes/0039-sketch-element-model.md)（v2 原语模型）、[0040](changes/0040-screen-slot-element.md)（插槽）、[0042](changes/0042-merge-size-and-fill.md)（v3 单字段 `sizing`）、[0046](changes/0046-sketch-panel-seat.md)（独立入口）· 约束：decisions.md D40 / INV-5 例外
> 实现：`src/host/capabilities/sketches/**` + `src/client/capabilities/sketches/**`
> 示例数据：本仓 `.vibe-studio/sketch/vibe-studio-workbench.json`（自身工作台的草图，可直接在 GUI 里打开）
> 技能：`project-sketch`（`src/assets/skills/project-sketch/`，创建 / 纳管时按勾选随项目复制；本仓副本在 `.agents/skills/project-sketch/`）——把本契约与协作回路讲给项目内 AI

**一句话**：界面示意图是「给 AI 的前端意图文档」——用户 / AI 写同一份 JSON，插件把它渲染成可读的示意图，
并提供一个**意图受限画布**让用户拖动修正；**不生成 CSS、不生成前端代码**，数据才是主体，渲染只是其中一种视图。

## 1. 这份文档解决什么

截图只能表达「现在长这样」，不能表达「这里是什么、点了会怎样、数据长什么样」。ui-sketch 用结构化字段把这些写清楚：

- 每个元素有 `type`（12 个原语之一）+ `variant`（形态）+ `role`（可选语义标签）、`label`（屏幕上的真实文案）、`hint`（一句人话：这个元素干什么）；
- 布局只记**意图**（容器 / 顺序 / 尺寸与弹性 / 间距 / 主轴与交叉轴对齐），**不记像素与坐标**；
- 动作记 `trigger → do → target`（点按钮发生什么、关掉弹层回到哪一屏）；
- 数据只给字段名 + 1~2 条真实示例行（不写假数据表）；
- 状态（空 / 加载中 / 错误 / 禁用）用 `state` 画面 + 元素 `states` 声明，不靠文字描述；
- 风格用锚点（密度 / 圆角 / 主色语义 / 一句人话参考），不写具体色值。

给 AI 时贴**压缩树**（`sketchTreeText`，编辑器「复制压缩树」按钮）就够：2 空格缩进表达层级，
`[type/variant#id]` 是原语与变体，`"文案"` 是真实可见文案，`name="…"` 是容器名（不渲染成文字），`hint` 一句话。

## 2. 文档形状（v3）

```jsonc
{
  "format": "ui-sketch/v3",
  "name": "vibe-studio-workbench",      // kebab-case，同时是文件名（.vibe-studio/sketch/<name>.json）
  "title": "Vibe Studio · 工作台",      // 人读标题
  "entry": "workbench",                 // 从哪个画面开始（孤立画面会给警告）
  "style": {
    "density": "compact",               // compact | comfortable | spacious
    "radius": "soft",                   // sharp | soft | round
    "accent": { "hue": "蓝", "usage": "主按钮 / 选中的导航项 / 关键数字" },
    "reference": "参考 VS Code 的文件树 + Linear 的看板"
  },
  "screens": [ /* 六型画面 */ ]
}
```

### 2.1 六型画面

| type | 用途 | 额外字段 |
|---|---|---|
| `window` | 主窗口（带窗栏） | — |
| `panel` | 侧栏 / 抽屉面板（窄，340） | — |
| `modal` | 对话框（居中、带遮罩） | `size` 档位 |
| `popover` | 锚定在某个元素上的浮层 | `anchor: "<画面id>/<元素id>"`、`placement` |
| `page` | 整页（带 page 条） | — |
| `state` | 某个画面的状态变体（继承 target 的树） | `target`、`state`、`applyTo[]` |

每屏还要 `id`（kebab）、`title`、`intent`（一句人话）、`size`（`xs/sm/md/lg/xl/fit/grow`）与 `root`（元素树根；`state` 不写）。

### 2.2 元素

```jsonc
{
  "id": "btn-new-project",              // 画面内唯一 kebab
  "type": "control",                    // 12 个原语之一（见 §5）
  "variant": "button",                  // 原语内形态（缺省用默认变体）
  "role": "button",                     // 可选语义标签（见 §6）
  "label": "新建项目",                   // 屏幕上看到的真实文案（容器 / 占位可为空串）
  "hint": "点了进创建子页，填表后生成计划",  // 一句人话，必填
  "emphasis": "primary",                // primary | normal | muted（可选）
  "selected": true,                     // 列表 / 页签的当前项（可选）
  "layout": {                           // 只写意图，不写像素
    // sizing 单值八档：auto=按内容；xs/sm/md/lg=固定宽度档位；grow=沿主轴占满；stretch=沿交叉轴占满；fill=两轴占满
    "sizing": "auto"
  },
  "screen": "tasks",                    // 仅 type=screen（画面插槽）：这块区域显示哪一屏
  "data": { "fields": ["项目", "状态"], "sample": [{ "项目": "dsh-vibe-studio", "状态": "正常" }] },  // 仅 type=data
  "states": { "empty": { "label": "还没有项目", "hint": "给「新建项目」按钮" } },
  "actions": [{ "trigger": "click", "do": "open", "target": "create-project", "note": "打开创建页" }],
  "children": [ /* 下一层元素；只有 hstack / vstack / zstack 能装 */ ]
}
```

规则要点：

- 容器（`hstack` / `vstack` / `zstack`）另有 `layout.gap`（none/xs/sm/md/lg）、`justify`（主轴：start/center/end/between/around）、`align`（交叉轴：start/center/end/stretch）、`wrap`（仅 hstack）。
- `layout.sizing` 是**单值八档**：`auto`（按内容）、`xs / sm / md / lg`（固定宽度档位）、`grow`（沿父容器**主轴**占满）、`stretch`（沿**交叉轴**占满）、`fill`（两轴都占满）；一个元素只写一个值（容器作为**子元素**时同样写 `sizing`，它作为容器另有 `gap` / `justify` / `align`），检查器只有一个下拉，选项文案按父容器方向解释（`vstack` → 主轴纵向、交叉轴横向；`hstack` 反过来）。三个例外：`root` 不写 `sizing`（画布档位由画面 `size` 决定）、`spacer` 忽略 `sizing`（两轴都吃剩余空间）、`zstack` 子元素写 `grow / stretch / fill` 不生效（契约给 warning，用 zstack 的 `justify` / `align`）。「让元素占满空位」的另一条路仍是容器 `justify: between` 或显式 `spacer`。旧 **v2** 文档不再兼容（打开即报旧格式），映射表见 §2.4。
- `data.sample` 的键必须命中 `data.fields`（拼错列名 = 错误）。
- `type: "screen"`（画面插槽）用 `screen` 指向另一屏：**画布把它只读内嵌进来**（最多一层，内嵌内容点不动），
  用 `do: "switch"` 动作让页签 / 导航项 / 按钮切换它。被插槽引用的画面不会被报「孤立画面」。
- `state` 画面的 `applyTo` 必须指向 target 里真实存在、且声明了 `states.<state>` 的元素。
- `popover` 的 `anchor` 必须指向真实存在的 `<画面>/<元素>`。
- 没有入口的画面会给「孤立画面」警告（`entry` + 所有动作可达集合之外，且不是 state 变体）。

### 2.3 动作与预览

`trigger`：`click` / `hover` / `submit` / `change` / `escape` / `auto`；
`do`：`open`（压一层）/ `navigate`（换栈）/ `replace`（换掉当前层）/ `close`（退一层；`target` = 关闭后落到哪一屏）/
`switch`（**只换插槽内容**：`target` = 要显示的画面，`into` = 同一画面里的 `type: "screen"` 元素 id）。
编辑器「预览」按这个语义点按钮：能弹层、能跳屏、Esc / 点遮罩退栈、`switch` 换区域内容（窗口本身不变）。

```jsonc
// 「左导航 + 右主区」的标准写法：导航项负责切，插槽负责显示
{ "id": "slot-main", "type": "screen", "variant": "outlet", "role": "region",
  "label": "主内容区", "hint": "右区显示当前导航对应的页", "screen": "tasks" },
{ "id": "nav-tasks", "type": "control", "variant": "button", "role": "button",
  "label": "任务", "hint": "点了把右区换成任务页",
  "actions": [{ "trigger": "click", "do": "switch", "target": "tasks", "into": "slot-main" }] }
```

插槽能显示的只有 `window` / `panel` / `page`（浮层用 `open` 动作，`state` 变体没有自己的树）。
引用成环、第 2 层插槽、悬空引用、没选画面 → 画布一律画占位卡 + 问题面板提示，绝不递归爆栈。

### 2.4 从 v2 迁移（格式 v3）

`ui-sketch/v3` 把 v2 的 `layout.size` 与 `layout.fill` 合并为单值 `layout.sizing`。**v2 文档不再兼容**：
打开即报 `SKETCH_INVALID`（旧格式），插件不做读时迁移，需要按下面这张表逐元素手工改写。

| 旧 v2 写法 | v3 写法 |
|---|---|
| `layout.size: xs / sm / md / lg` | `layout.sizing: xs / sm / md / lg` |
| `layout.size: fit` 或未写 | `layout.sizing: auto`（或省略，默认 `auto`） |
| `layout.fill: main` | `layout.sizing: grow` |
| `layout.fill: cross` | `layout.sizing: stretch` |
| `layout.fill: both` | `layout.sizing: fill` |
| `layout.fill: none` | 去掉（等同 `auto`） |
| 两字段同时存在 | 按 v0.33.4 / R-45 口径取 `fill` 的映射（`fill` 覆盖 `size`） |

仓内两份演示草图（`.vibe-studio/sketch/vibe-studio-workbench.json` / `sketch-1.json`）已随格式升级一次性迁移；
项目里的旧草图要由用户 / AI 按上表改写后重新载入。压缩树的布局段也随之从 `size=… fill=…` 变为 `sizing=…`。

## 3. 存放与保存

**入口与文件选中器（v0.37.0 / R-51 / [提案 0046](changes/0046-sketch-panel-seat.md)）**

- 入口是左栏独立面板「**UI/UX**」（`sidebar.panellist` id / `main` key = `vibe-studio-ux`，order 32），
  不再挂在工作台的面板导航里；项目工作台里的「界面示意图 · N 份」按钮已移除（面板之间没有跳转服务）。
- 面板自己记「**当前项目 + 上次打开的那份草图**」：模块级内存、只在 GUI 会话内有效（不落浏览器存储）；
  首次进入落到「最近」项目 / 清单第一个（记住的项目已被移走 / 删掉时同样回落），清单 ready 后自动打开上次那份。
- 顶栏与清单页头共用「**项目 · 草图 ▾**」两级选中器：上半「项目」、下半「本项目 · 示意图」，
  底部「＋ 新建示意图 / 全部示意图（回清单）」；**打开下拉即重读清单**（AI 刚写进 `.vibe-studio/sketch/` 的文件立刻可见）。
- 未保存保护：换草图 / 换项目前若编辑器有改动，下拉里先出就地确认块；确认后才丢草稿。
  面板被卸载（切去别的左栏入口）时把当前草稿按「项目 + 草图 id」暂存进内存缓存，
  下次打开同一份时恢复并标脏（撤销栈重置 + 提示）；保存成功或明确放弃即清掉缓存。换项目时清上一项目的编辑会话。

- 桌面端窗口顶带（v0.37.1 / R-52）：macOS 桌面端（`html[data-platform='darwin']`）主面板顶部按 DSH 发布的
  `--dsh-frame-top-clearance`（48px）整体下移一条窗口顶带——左栏收起时红绿灯与「重新打开 / 新建会话」原生按钮就在这条带里，
  面板标题行 / 顶栏不再压上去；Web 与 Windows 行为不变（Windows 的 caption 由框架让位）。

- 位置：`<项目根>/.vibe-studio/sketch/<name>.json`（每份一个文件；随项目走、可进 git、可 diff）。
- **只有用户在编辑器里点「保存」才写盘**（INV-5 / D40 例外；只覆盖这个子目录）。
- 写入是原子的（临时文件 + rename），拒绝符号链接，先校验再写；坏文件读面返回 `invalid` 而不是整页失败。
- 写面分两段校验：**host 只看信封**（`format` 必须 `ui-sketch/v3`、`name` 与文件名一致、`screens` 非空），
  **client 看语义**（元素 / 布局 / 动作，编辑器实时跑问题面板）。两侧的 `format` 常量是
  **跨半身不变量**（host `model/sketch.js` ↔ client `model/sketch-contract.js`），由 client 探针断言相等；
  只升一侧 = 每次保存都 400（v0.32.1 修过一次，就是这个问题）。
- 上限：单文件 512 KB、项目内 50 份、单图 500 元素（超出报 `SKETCH_TOO_LARGE`，不静默截断）。
- 冲突：保存带 `baseDigest`（打开时读到的内容 sha256）。磁盘已变 → 409 `SKETCH_STALE`：
  编辑器提示「AI 已更新」，给「只读差异 / 重新载入 / 保留本地 / 用我的覆盖」，**不自动覆盖**。
- 导出：`导出 JSON`（下载）与 `复制压缩树`（贴进会话给 AI）；两者都不写盘。

## 4. 编辑器手势（只允许「意图」）

| 手势 | 落库的意图 | 明确不做 |
|---|---|---|
| 同容器内拖到兄弟之间 | `children` 顺序变化 | 不记录 x / y |
| 拖进另一个容器 | 改父元素（reparent） | 不产生绝对定位 |
| 拖选中元素右边缘 | `layout.sizing` 档位（xs→lg 吸附） | 不产生像素宽高 |
| 右栏下拉 | `layout.sizing`、容器的 `gap/justify/align/wrap` | 不产生 CSS |
| 右栏字段 | `type/variant/role`、`label` / `hint` / `emphasis` / `data` / `states` / `actions` | 不改画面类型与文档格式 |
| 左栏页签 | 画面 / 元素树 / 组件库三选一（同一时刻只显示一组，带计数徽标） | 不改三栏宽度、不改数据 |
| 右栏主入口 | hint 放第一块（4 行 + 「复制这条给 AI」）；尺寸紧随；其余字段在默认收起的五个分组里 | 不改字段集合与校验 |
| 顶栏切换器 | 换项目 / 换本项目草图 / ＋新建 / 全部示意图（回清单）；打开即重读清单；有未保存修改时先确认 | 不移动文件、不改草稿内容；确认前不切 |
| 画布适配 | 画布比设计宽度窄时整张图等比缩小（`scale ≤ 1`，宽了不放大）；拖拽 / 尺寸吸附按缩放系数换算 | 不改文档里的宽度档位、不写像素 |
| 顶栏「复制」 | 把 `.vibe-studio/sketch/<id>.json` 的绝对路径复制到剪贴板（贴进会话 AI 直接打开） | 不读盘、不写盘 |

编辑过程只改 DOM 预览（插入线 / 高亮），**drop 才落库**；每次落库进撤销栈（快照栈，上限 60 步），
并跑一次契约校验（问题面板 + 行内标红，不阻断保存——草稿可以先存）。

操作反馈（保存结果 / 拖动与插入结果 / 校验原因）是**编辑器底部居中的浮动 toast**（2.6s 自动消失，
绝对定位 + `pointer-events:none`，不参与三栏排版、不挡拖拽）；需要停留的反馈（保存失败 / 保存冲突 /
AI 外部更新 / 坏文件）仍是顶部横幅，必须手动处理（v0.33.1 / R-42）。

## 5. 12 个原语与变体

| type | 中文名 | 能装 children | label 可空 | 变体 |
|---|---|---|---|---|
| `hstack` | 横向排列 | 是 | 是 | — |
| `vstack` | 纵向排列 | 是 | 是 | — |
| `zstack` | 层叠 | 是 | 是 | — |
| `spacer` | 弹性空白 | 否 | 是 | — |
| `text` | 文字 | 否 | 否 | title / body / caption / code / link / badge |
| `icon` | 图标 | 否 | 是 | — |
| `image` | 图片 | 否 | 是 | image / avatar |
| `control` | 控件 | 否 | 否 | button / icon-button / input / textarea / select / search / checkbox / radio / switch / slider / dropdown |
| `data` | 数据块 | 否 | 否 | list / table / kv / tree / chart |
| `block` | 占位块 | 否 | 是 | placeholder / skeleton / progress / alert / toast / empty |
| `screen` | 画面插槽 | 否 | 是 | outlet / tabs / card |
| `divider` | 分隔线 | 否 | 是 | — |

新增原语 / 变体只改 `model/sketch-elements.js` 注册表 + 一个渲染脸（契约 / 调色板 / 检查器 / 帮助自动派生，INV-1）。
未知 `type` 按占位块渲染并给 warning（不阻断打开，不丢字段）。

## 6. 语义标签词表（role，24 项 / 5 组）

| 组 | role |
|---|---|
| layout | region · sidebar · header · footer · toolbar · section · card · form |
| nav | nav · nav-item · tab · breadcrumb |
| text | heading · text · caption · link · code · badge |
| action | button · field · menu · menu-item |
| feedback | empty · alert |

`role` 是**可选**的：它只回答「这个元素是干什么的」，给 AI 与识别角标用，不参与渲染；省略不影响打开。
新增 `role` 只改注册表的 `SKETCH_TAG_GROUPS`。

> v0.31.0 起，示意图页右上角有「帮助」：弹窗由原语注册表派生——上半是 12 个原语 + 变体，下半是 24 个语义标签。
> 帮助文案不再手写第二份词表（INV-1）。

## 7. 错误码（编辑器提示 / 探针断言）

| code | 含义 | 用户下一步 |
|---|---|---|
| `SKETCH_INVALID` | 文档结构不合法 / 文件不是合法 JSON / **v1、v2 旧格式** | 按问题面板指出的字段修；v1 / v2 文档都按 v3 重写（v3 = 单字段 `layout.sizing`，映射表见 §2.4）或新建空白草图 |
| `SKETCH_STALE` | 磁盘内容在你打开后被改过 | 看差异 → 重新载入，或显式「用我的覆盖」 |
| `SKETCH_TOO_LARGE` | 超过单文件 / 条数 / 元素上限 | 拆小或删掉不用的草图 |
| `NOT_A_PROJECT` / `NOT_FOUND` | 项目目录不存在 / 不是目录 | 回工作台确认项目路径 |

## 8. 非目标

- 不做像素级设计工具 / Figma 替代：没有自由坐标、绝对定位、图层、组件实例、变量、自动布局引擎。
- 不生成 CSS / JSX / 前端代码；导出物只有 JSON + 压缩树（+ 人读摘要）。
- 不做多人协作 / 版本历史 / 云同步；草图的差异只读，逐条接受后置。
- 不改 `status.json` / `modules.json` 的只读口径，不动 MCP 分配（D39）与任务库（D27）。

## 9. 与 AI 协作（`project-sketch` 技能）

契约在插件里，但写 / 读草图的 AI 运行在被管理项目里，看不见本文件。所以 v0.30.0 起随项目分发内容资产技能
[`project-sketch`](../src/assets/skills/project-sketch/SKILL.md)（`SKILL.md` 讲协作与硬规则 + `references/format.md` 讲完整契约），
创建 / 纳管时按勾选复制进项目；本仓的副本在 [`.agents/skills/project-sketch/`](../.agents/skills/project-sketch/SKILL.md)。

协作回路固定为：

```
AI 改 JSON 文件 --> 用户回「界面示意图」点「检查更新」 --> 只看差异 --> 重新载入（或用户显式「用我的覆盖」）
```

- AI 直接写文件是普通文件写（不经插件）；写完要告诉用户「回哪一页、点检查更新、看差异」。
- 用户正在编辑器里编辑时，AI 先别写盘：让用户保存或重新载入，否则用户保存会撞 `SKETCH_STALE`。
- 改契约（§2 / §3 / §5 / §6）时必须同变更同步技能的 `references/format.md`——单一实现源仍是
  `sketch-elements.js` + `sketch-contract.js`，技能文本只是它的项目内投影。
