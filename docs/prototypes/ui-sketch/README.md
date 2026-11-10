# ui-sketch/v0 验证原型（一次性验证物，不是插件实现）

> 目的：验证「给 AI 一份比截图更准确的前端样式参考」这件事**数据形态上可不可行**。
> 数据是主体（一份结构化 JSON + 一个压缩树文本），渲染只是其中一种只读视图；**不生成 CSS / 前端代码**。
>
> 本目录是计划模式（[`vibe-studio-plan`](../../../.agents/skills/vibe-studio-plan/SKILL.md)）下的一次性验证物：
> 没有改动 `src/` / `lib/` / 装配面。验收通过后再登记 `R-<n>` + 提案，决定是否落成插件能力；
> 未通过就直接删掉本目录。

## 1. 文件清单

| 文件 | 作用 |
|---|---|
| [`workbench.sketch.json`](workbench.sketch.json) | 手写样例：工作台 + 下拉菜单，覆盖 6 种画面类型（window / popover / panel / modal / page / state） |
| [`workbench.sketch.tree.txt`](workbench.sketch.tree.txt) | 同一份数据的**压缩树**（贴给任意前端 AI 的文本版，由校验器 `--tree` 生成） |
| [`validate.mjs`](validate.mjs) | 校验器：受控词表 / 嵌套 / kebab id / 动作目标 / 孤立画面报警 + 压缩树输出 + `--self-test` 自测 |
| [`render.html`](render.html) | 只读渲染器：把布局意图换算成坐标，支持点击弹层 / 跳转 / 状态变体 / 元素说明 |
| [`screens/`](screens/) | 渲染结果截图（工作台 / 下拉浮层 / 设置面板 / 确认框 / 空态 / 创建页 / 压缩树视图） |
| [`cold-read/`](cold-read/) | **冷读实验**：把 JSON + 压缩树交给一个不了解本项目的 AI，让它自己写页面；`index.html` 是它的产物（一次性快照，生成于样例最后两处数据修正前，只作证据用，不是数据源） |

## 2. 怎么跑

```bash
cd docs/prototypes/ui-sketch

# 1) 校验 + 统计（默认读同目录的 workbench.sketch.json）
node validate.mjs

# 2) 打印压缩树（贴给 AI 的版本）
node validate.mjs --tree

# 3) 自测：对 baseline 做定向破坏，确认「孤立画面 / 平铺元素 / 非 kebab id / 未知 role /
#    动作目标不存在 / state 缺 target / popover 锚点不存在 / 元素缺 hint」都会报警
node validate.mjs --self-test

# 4) 只读视图（file:// 下也可用文件选择框载入 JSON；建议起静态服务）
python3 -m http.server 8731
# http://127.0.0.1:8731/render.html
```

渲染器只有「示意图 / 压缩树 / JSON」三个视图，没有任何写操作；左上角是画面列表，右上角是风格锚点，
悬停任一元素会在右栏显示它的 `id` / `role` / `label` / `hint` / 布局意图 / 数据 / 状态 / 动作。

## 3. 格式契约（v0）

### 3.1 顶层

```jsonc
{
  "format": "ui-sketch/v0",
  "name": "vibe-studio-workbench",     // kebab-case
  "title": "Vibe Studio · 工作台",      // 人读名字
  "entry": "workbench",                // 起始画面 id
  "style": {
    "density": "comfortable",          // compact | comfortable | spacious
    "radius": "soft",                  // sharp | soft | round
    "accent": { "hue": "blue", "usage": "主按钮、选中项、计数徽标" },
    "reference": "参考 VS Code 侧栏：窄行高、低饱和、单色主色；用 1px 分隔线而不是阴影来分层"
  },
  "screens": [ /* 画面列表，见下 */ ]
}
```

### 3.2 画面（6 种类型）

| type | 含义 | 额外字段 |
|---|---|---|
| `window` | 桌面应用窗口（有标题栏） | — |
| `page` | 整页（网页路由级） | — |
| `panel` | 侧栏 / 设置面板（叠在主画面上） | — |
| `modal` | 居中对话框（叠层） | — |
| `popover` | 锚定某元素的浮层（下拉菜单） | `anchor`（`"画面id/元素id"`）、`placement`（`bottom-start` 等） |
| `state` | 某画面的状态变体 | `target`（被变体的画面）、`state`（`default/empty/loading/error/disabled`）、`applyTo`（作用在 target 的哪些元素上，元素 id 数组） |

公共字段：`id`（kebab-case）、`title`、`size`（画布档位）、`intent`（一句人话）、`root`（元素树根；
`state` 画面可省略，表示继承 `target` 的 root）。

### 3.3 元素

```jsonc
{
  "id": "btn-filter",                  // 画面内唯一，kebab-case
  "role": "dropdown",                  // 受控词表，见 3.4
  "label": "全部项目",                  // 真实文案；结构名类 role 用区域名（不渲染成文字）
  "hint": "点开按状态筛选项目，浮层锚定在这个按钮下方",
  "emphasis": "primary",               // primary | normal | muted（缺省 normal）
  "selected": true,                    // 可选：列表 / 菜单的“当前项”标记
  "layout": {                          // 可选：位置意图，不写像素
    "flow": "row",                     // row | column（缺省 column）
    "align": "between",                // start | center | end | between（主轴对齐，等价 CSS justify-content）
    "size": "md",                      // xs | sm | md | lg | xl | fit | grow（尺寸档位）
    "place": "left"                    // 大致方位注记：header/footer/left/right/main/aside/center/overlay
  },
  "data": {                            // 数据型元素（列表/表格/卡片/键值/树/图表）
    "kind": "table",                   // list | table | cards | form | kv | tree | chart | text
    "fields": ["任务", "状态", "来源"],  // 列名 / 字段名
    "sample": [                        // 或者给 1~2 条真实示例数据（键必须与 fields 一致）
      { "任务": "修工作台待办编辑", "状态": "进行中", "来源": "任务库" }
    ]
  },
  "states": {                          // 预留五态：default / empty / loading / error / disabled
    "empty": { "label": "这个项目还没有待办", "hint": "去任务看板新建" }
  },
  "actions": [                         // 任何元素都能挂（trigger 必填）
    { "trigger": "click", "do": "open", "target": "project-filter", "note": "浮层贴着按钮右下角弹出" }
  ],
  "children": [ /* 元素树：层级必须用嵌套表达，禁止平铺数组 */ ]
}
```

**语义约定（v0，写进压缩树图例）**

- `label`：屏幕上**可见的真实文案**；`frame/header/sidebar/main/toolbar/section/menu/list/table/kv/tree/...`
  这类**结构名**不渲染成文字，压缩树里写成 `name="…"` 以示区分。表单控件的 `label` 是**占位示例值**
  （字段名在父级 `field` 上）。
- `layout.align` 是**主轴对齐**（等价 `justify-content`），不是 CSS `align-items`；交叉轴默认拉伸。
- `layout.size` 是**相对档位**，不是像素：渲染层可以各自映射（视图允许有误差）。
- `place` 是给 AI 读的方位注记，渲染层目前只当提示，不参与排布。
- `actions.trigger`：`click | hover | submit | change | escape | auto`；`do`：
  - `open`：叠加一个弹层（modal / panel / popover），底层画面继续留在下面；
  - `navigate`：切主画面（可返回）；
  - `replace`：替换主画面（不留返回）；`target` 是 state 画面时表示切到该画面的该状态；
  - `close`：关闭当前弹层，`target` 表示**关闭后落到哪一屏**（可省略 = 回到下一层）。
- 浮层默认「Esc / 点空白关闭」是渲染层约定，不在数据里重复声明。

### 3.4 role 受控词表（v0，见 `validate.mjs` 顶部）

| 组 | 角色 |
|---|---|
| layout | frame, sidebar, main, header, footer, toolbar, section, divider |
| nav | nav, nav-item, tabs, tab, breadcrumb |
| text | heading, text, caption, code, link, icon, badge, avatar, stat, progress, image |
| data | list, table, card, cards, tree, kv, chart |
| form | form, field, input, textarea, select, checkbox, radio, switch, search, slider |
| action | button, icon-button, menu, menu-item, dropdown |
| feedback | empty-state, alert, toast, tooltip, skeleton |

词表是**封闭**的：未知 role = 错误。样例只用了其中一个最小集，正式工具冻结词表前需要收敛
（见 §6）。注意 `caption` 是「小标题 / 字段名文本」，不要和元素的 `label` 字段混淆。

### 3.5 压缩树怎么读

```
# read: 2 空格缩进 = 父子嵌套；"文案" = 屏幕上可见的真实文案，name="…" = 结构名（不渲染成文字）；
flow=row|column；align=start|center|end|between（主轴对齐）；size=…（尺寸档位）；emphasis=primary|muted；
hint=一句人话；act=触发→动作(目标画面，close 的目标 = 关闭后落到哪一屏)
```

每行 = 一个元素；画面行 = `[type] id "title" size=…`（popover 带 `anchor/placement`，state 带
`target/state/applyTo`）；`data=…` 带字段名与一条样例；`states={…}` 列出该元素预留的状态文案。

## 4. 校验规则（`validate.mjs`）

- 顶层：`format` 必须是 `ui-sketch/v0`；`name` kebab-case；`entry` 必填且存在；`style` 四件套齐全（reference 缺省报警）。
- 画面：id kebab-case 且唯一；type 六选一；`title` 必填；`intent` 建议填写；
  state 必须有 `target` + 合法 `state` + 非空 `applyTo`，且 applyTo 的元素**真的声明了**对应 `states.<state>`；
  popover 必须有 `anchor` 且锚点真实存在、`placement` 合法。
- 元素：id 画面内唯一且 kebab-case；`role` 在词表内；`label` 是字符串（结构名类允许空串）；
  **每个元素都要有 `hint`**；`emphasis` / `selected` / `layout` / `data.kind` 取值合法；
  `data.sample` 的键必须在 `fields` 里；`states` 键必须是预留五态；
  出现 `elements` 平铺数组 = 直接报错；`root` 不需要 `layout.size`（画布档位由画面 `size` 声明）。
- 动作：`trigger` / `do` 合法；除 `close` 外必须给 `target` 且画面存在。
- 孤立画面：从 `entry` 沿 `actions.target` 走不到的、且不是可达画面 state 变体的画面 → **警告（不阻断）**。
  只被 `close(target)` 指向的画面也算可达（它确实会出现在关闭后的位置）。

自测 `--self-test` 会在 baseline 上定向破坏上述规则，逐条确认告警真的触发（8 项全绿）。

## 5. 验收对照

| 验收项 | 怎么验 | 结果 |
|---|---|---|
| 多画面 6 型 | 左栏画面列表覆盖 window / popover / panel / modal / page / state | 通过 |
| 元素语义 | 悬停任一元素看右栏 `id / role / label / hint / emphasis` | 通过 |
| 位置用意图 | JSON 里没有像素；渲染器按 `flow/align/size/place` 换算（py 见 `render.html` 的 `applyFlow` / `applySelfSize` / `placePopover`） | 通过 |
| 交互跳转 | 点「全部项目 ▾」→ 浮层贴着按钮右下角弹出；点菜单项 → 关闭；点「设置」→ 右侧面板；点「删除项目…」→ 确认框；确认 → 空态变体；「新建项目」→ 创建页；「生成计划」（`trigger:submit`）→ 计划弹窗 | 通过（`render.html` 与 `cold-read/index.html` 均可复现） |
| 数据形状 | 列表 / 表格 / 键值 / 树都有 `fields` + `sample`，渲染出真实样例文案 | 通过 |
| 状态 | 元素级五态 `states` + 画面级 `state` 变体（`applyTo` 只替换数据区，页头保持可用） | 通过 |
| 风格锚点 | 顶部 chips 显示 `density / radius / accent / reference`，渲染器实际消费（字号、行高、圆角、主色） | 通过 |
| 约束：不做像素级还原 | 档位 ≠ 像素；相同 JSON 用两套渲染实现也能得到结构一致的页面 | 通过 |
| 约束：嵌套 / kebab / 孤立报警 | `node validate.mjs --self-test` | 8/8 通过 |
| 「贴给任意前端 AI」 | 冷读实验：只给 `workbench.sketch.json` + `workbench.sketch.tree.txt`，让独立 AI 写单文件页面 → [`cold-read/index.html`](cold-read/index.html)（截图 [`cold-read/cold-read-render.png`](cold-read/cold-read-render.png)） | 结构基本一致 |

### 冷读实验结论（最有价值的部分）

独立 AI 只读数据复现出了同样的结构：页头（标题 + 刷新 / 新建项目 / 设置）、左栏（共 3 个 + 筛选下拉 +
3 个项目行 + 删除项目…）、右栏（待办 + 计数 + 三列表格 + 只读说明），点击行为也一致（浮层开合、外点关闭、
Esc 关闭、设置面板、删除确认）。它同时暴露了这些**真实歧义**，已据此回写格式：

1. 容器 `label` 会被当成可见文字 → 压缩树改用 `name="…"`，并在图例里写明「结构名不渲染」；
2. `state` 画面只说「应用 loading 变体」等于零信息 → 增加 `applyTo` 元素清单，校验器要求元素真的声明了该状态；
3. `align` 与 CSS 直觉相反 → 图例写明「主轴对齐，等价 justify-content」；
4. 样例自身有两处不一致（「按来源分组」但数据没分组、计数 3 但样例 2 行）→ 已修正，避免把自相矛盾的数据交给 AI；
5. `selected` 标记仍可能被 AI 误读成「每项都打勾」→ 保留字段，正式版考虑在压缩树里显式打印 `selected`。

它自己提出的两点（`style.sizes` 像素映射、`align` 改名 `justify`）**没有采纳**：前者违背「不做像素级还原」，
后者是命名口味问题，图例已足够消除歧义。

## 6. 已知取舍 / 待决问题（交给验收拍板）

1. **词表收敛**：51 个 role 里样例只用了 26 个；正式版建议区分「v0 必用最小集」与「扩展集」。
2. **角色化 caption 与 label**：`caption` 词条与 `label` 字段仍然容易混，是否改名为 `field-label` 待定。
3. **元素局部组合态**：v0 只支持整屏 state + 元素五态，不支持「某个元素 hover / 展开」的局部态；
   是否进 v1 取决于真实需求。
4. **默认值表达**：开关默认开/关、输入框默认值、当前项高亮的数据来源（`list` 首行默认高亮）还没有字段。
5. **分组 / 栅格**：`flow` 只有 row / column，`between` 之外没有网格；三栏以上布局会退化成嵌套 row。
6. **压缩树的信息量**：`note`（动作的人话说明）与 `states.hint` 只在 JSON 里，树不打印；要不要补，看 AI 复现质量。
7. **渲染器 vs 正式工具**：本目录的 `render.html` 只是验证「意图→坐标」可行，不是交付物；正式落地必须走
   `R-<n>` + 提案（至少 2 条路径），不能把本原型直接搬进 `src/`。
