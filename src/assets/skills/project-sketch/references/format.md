# ui-sketch/v3 完整契约（project-sketch 细则）

> 本文件是技能 `project-sketch` 的按需加载细则：只描述「你能写什么、什么会被判错」。
> 格式的唯一实现源是插件 `src/client/capabilities/sketches/model/sketch-elements.js`（原语 / 变体 / 标签注册表）
> 与 `model/sketch-contract.js`（校验 / 压缩树）；两边冲突以代码为准。
> 编辑器打开 / 保存时会跑同一份校验，问题面板把错误定位到字段路径（如 `screens[0].root.children[2].type`）。
>
> **v3 硬切**：`format` 固定 `ui-sketch/v3`；v1 / v2 文档都不再被读取（直接报「旧格式不再支持」）。
> 元素 = `type`（12 原语）+ `variant`（原语内变体）+ `role`（可选语义标签）；元素布局只有单值 `layout.sizing`（§6），
> v2 的 `layout.size` / `layout.fill` 已不存在（迁移表见 §6.1）；没有 `flow` / `place` / `data.kind`。

## 1. 顶层文档

```jsonc
{
  "format": "ui-sketch/v3",   // 必填，固定值
  "name": "settings-panel",   // 必填，kebab-case，同时是文件名（.vibe-studio/sketch/<name>.json）
  "title": "设置面板",         // 人读标题（建议写）
  "entry": "settings",        // 必填，从哪一屏开始（动作可达集合也由它起算）
  "style": {                  // 必填，风格锚点：只写语义，不写色值
    "density": "compact",     // compact | comfortable | spacious
    "radius": "soft",         // sharp | soft | round
    "accent": { "hue": "蓝", "usage": "主按钮 / 选中的导航项 / 关键数字" },
    "reference": "参考 VS Code 的文件树 + Linear 的看板"   // 一句人话
  },
  "screens": [ /* 一到多个画面，见 §2 */ ]
}
```

- `style.accent` 至少要 `hue`；`usage`、`reference`、`title` 缺了是**警告**不是错误。
- `name` 与文件名不一致时，保存会按 `name` 落盘（编辑器侧强制一致）。

## 2. 画面（六型）

| type | 用途 | 额外字段 |
|---|---|---|
| `window` | 主窗口（带窗栏） | —— |
| `panel` | 侧栏 / 抽屉面板（窄，约 340） | —— |
| `modal` | 对话框（居中、带遮罩） | `size` 档位 |
| `popover` | 锚定在某个元素上的浮层 | `anchor`（必填）、`placement`（可选） |
| `page` | 整页（带 page 条） | —— |
| `state` | 某个画面的状态变体（继承 target 的树） | `target`、`state`、`applyTo[]`（三者必填） |

公共字段：

| 字段 | 必填 | 约定 |
|---|---|---|
| `id` | 是 | kebab-case，全文档唯一 |
| `type` | 是 | 六型之一 |
| `title` | 是 | 非空；画面上显示的名字 |
| `intent` | 建议 | 一句人话：这一屏解决什么 |
| `size` | 否 | `xs / sm / md / lg / xl / fit / grow`（画面级档位；`state` 不写） |
| `root` | 非 state 屏必填 | 元素树根（一个元素对象） |

`state` 画面：

- `target` 必须指向真实存在的画面；`state` 取 `default / empty / loading / error / disabled`；
- `applyTo` 是元素 id 数组，每个 id 必须存在于 `target` 画面，且该元素声明了 `states.<state>`；
- `state` 画面可写 `root`（覆盖 / 补充部分元素），不写就从 target 继承。

`popover` 画面：

- `anchor` 形如 `<画面 id>/<元素 id>`，画面与元素都必须真实存在；
- `placement`：`bottom-start | bottom-end | top-start | top-end | right-start | left-start`。

**孤立画面**：不在 `entry`、也不被任何动作指向、又不是 state 变体、也**没有被任何插槽引用**的画面会给警告。
想让一屏可达，从某处给它一个动作、把它设为 `entry`，或用插槽（§4.1）把它嵌进某屏。

## 3. 元素字段

| 字段 | 必填 | 约定 |
|---|---|---|
| `id` | 是 | kebab-case，**同一画面内唯一** |
| `type` | 是 | 12 个原语之一（§4）；缺失报错，未知值只给警告并按占位块渲染 |
| `variant` | 否 | 该原语的变体（§4）；缺省用原语默认变体；不在该原语变体里给警告 |
| `role` | 否 | 语义标签（§5，24 项）；只回答「干什么用」，不参与渲染；词表外报错 |
| `label` | 是 | 字符串：**用户看到的真实文案**；纯容器 / 空白 / 占位可为空串（§4 标注） |
| `hint` | 是 | 一句人话：这个元素干什么（给 AI 的语义，不渲染） |
| `emphasis` | 否 | `primary / normal / muted`（缺省 normal） |
| `selected` | 否 | 布尔：列表 / 页签的当前项 |
| `layout` | 否 | 只写意图（§6）；root 不写 `sizing` |
| `screen` | 否 | 仅 `type: "screen"`：要显示的画面 id（§4.1）；缺省只给警告，指向不存在 / 浮层画面报错 |
| `data` | 否 | 仅 `type: "data"`：字段名 + 示例（§7）；其它 type 写了会被忽略并给警告 |
| `states` | 否 | 状态声明（§8） |
| `actions` | 否 | 动作（§9） |
| `children` | 否 | 下一层元素数组；**只有 hstack / vstack / zstack 能装**；层级只能这样嵌套，禁止 `elements` 平铺 |

## 4. 12 个原语与变体

| type | 中文名 | 能装 children | label 可空 | 变体（variant） |
|---|---|---|---|---|
| `hstack` | 横向排列 | 是 | 是 | —— |
| `vstack` | 纵向排列 | 是 | 是 | —— |
| `zstack` | 层叠 | 是 | 是 | —— |
| `spacer` | 弹性空白 | 否 | 是 | —— |
| `text` | 文字 | 否 | 否 | `title` / `body` / `caption` / `code` / `link` / `badge` |
| `icon` | 图标 | 否 | 是 | —— |
| `image` | 图片 | 否 | 是 | `image` / `avatar` |
| `control` | 控件 | 否 | 否 | `button` / `icon-button` / `input` / `textarea` / `select` / `search` / `checkbox` / `radio` / `switch` / `slider` / `dropdown` |
| `data` | 数据块 | 否 | 否 | `list` / `table` / `kv` / `tree` / `chart` |
| `block` | 占位块 | 否 | 是 | `placeholder` / `skeleton` / `progress` / `alert` / `toast` / `empty` |
| `screen` | 画面插槽 | 否 | 是 | `outlet` / `tabs` / `card` |
| `divider` | 分隔线 | 否 | 是 | —— |

- 缺省变体：`text → body`、`image → image`、`control → button`、`data → list`、`block → placeholder`。
- `data` 的形状由 `variant` 决定（列表 / 表格 / 键值 / 树 / 图表），**不要再写 `data.kind`**。

### 4.1 画面插槽（`type: "screen"`）

「一个窗口里左边导航、右边主区」这种结构**不要把主区内容复制一遍**：主区放一个插槽指向另一屏，
导航项用 `switch` 动作切换它。

```jsonc
// 主窗口 main-window 里
{ "id": "slot-main", "type": "screen", "variant": "outlet", "role": "region",
  "label": "主内容区", "hint": "右区显示当前导航对应的页", "screen": "tasks" },
{ "id": "nav-tasks", "type": "control", "variant": "button", "role": "button",
  "label": "任务", "hint": "点了把右区换成任务页",
  "actions": [{ "trigger": "click", "do": "switch", "target": "tasks", "into": "slot-main" }] }
```

| 规则 | 说明 |
|---|---|
| 可显示的画面 | 只有 `window` / `panel` / `page`；`modal` / `popover` 用 `open` 动作，`state` 变体没有自己的树 |
| 内嵌深度 | 编辑器最多内嵌一层（插槽里再放插槽只画占位卡）；引用成环同样画占位卡 |
| 引用写法 | 文档只存 `screen`（默认显示哪屏）+ `switch`（点谁换成哪屏），**不展开**被引用画面 |
| 孤立画面 | 被插槽引用的画面不算孤立（它被看到了）；`stats.slots` 单列插槽数 |
| 语义 | 插槽只是「这块区域显示哪一屏」，不写像素、不写路由、不做状态恢复 |

## 5. 语义标签（role，可空）

| 组 | role（中文名） |
|---|---|
| layout | `region` 区域 · `sidebar` 侧栏 · `header` 页头 · `footer` 页脚 · `toolbar` 工具条 · `section` 区块 · `card` 卡片 · `form` 表单 |
| nav | `nav` 导航 · `nav-item` 导航项 · `tab` 页签 · `breadcrumb` 面包屑 |
| text | `heading` 标题 · `text` 正文 · `caption` 小字 · `link` 链接 · `code` 代码 · `badge` 徽标 |
| action | `button` 按钮 · `field` 字段 · `menu` 菜单 · `menu-item` 菜单项 |
| feedback | `empty` 空态 · `alert` 提示 |

`role` 可省略；需要让 AI 分清「这是一项导航 / 一个页签 / 一张卡片」时写上。

## 6. 布局意图（不写像素）

| 字段 | 取值 | 含义 |
|---|---|---|
| `sizing` | `auto / xs / sm / md / lg / grow / stretch / fill` | 本元素的**尺寸 / 弹性**（单值）：`auto` 按内容、`xs~lg` 固定宽度、`grow` 沿主轴占满、`stretch` 沿交叉轴占满、`fill` 两轴占满（见下） |
| `gap` | `none / xs / sm / md / lg` | 容器子元素间距档位（容器才写） |
| `justify` | `start / center / end / between / around` | 容器**主轴**对齐（等价 CSS justify-content） |
| `align` | `start / center / end / stretch` | 容器**交叉轴**对齐（等价 CSS align-items） |
| `wrap` | 布尔 | 仅 `hstack`：放不下是否换行 |

`layout.sizing` 是**单值八档**，一个元素只能写一个：

| 值 | 含义 |
|---|---|
| `auto` | 宽度按内容（默认值；不写 `sizing` 等价 `auto`） |
| `xs` / `sm` / `md` / `lg` | 固定宽度档位（小 → 大） |
| `grow` | 沿父容器**主轴**占满（旧 `fill: main`） |
| `stretch` | 沿**交叉轴**占满（旧 `fill: cross`） |
| `fill` | 两轴都占满（旧 `fill: both`，等价 SwiftUI `frame(maxWidth/maxHeight: .infinity)`） |

- 检查器的下拉文案按**父容器方向**解释：父容器 `vstack` → 主轴是纵向、交叉轴是横向；父容器 `hstack` 反过来。
- 容器元素本身也是元素：它作为**子元素**时同样写 `sizing`（例如侧栏 `sm`、主区 `fill`）；`gap` / `justify` /
  `align` / `wrap` 是它**作为容器**时的字段，两者不冲突。
- **三个例外**：`root` 不写 `sizing`（错误；画面宽度由 `screens[].size` 决定）；`spacer` 忽略 `sizing`
  （它两轴都吃剩余空间）；`zstack` 子元素写 `grow / stretch / fill` 不生效（契约给 warning，
  改用 zstack 的 `justify` / `align`）。
- 想让容器把剩余空间分给弹性空白时，另一条路是容器 `justify: "between"`（一组贴两端，不用插节点）
  或插一个 `type: "spacer"` 元素（两组内容以上、需要多个空白时）；别和 `sizing` 混着表达同一件事。
- 尺寸是档位不是像素；像素只存在于渲染器内部，**文档里永远不出现**。
- 没有 `x / y / width / height / color / style` 字段；写了也没人读，属于无效信息，别写。

### 6.1 从 v2 迁移（v2 文档不再被读）

`ui-sketch/v2` 文档里的 `layout.size` / `layout.fill` 在 v3 已不存在：旧 v2 文件打开即报旧格式，
插件**不做读时迁移**。拿到 v2 文件时按这张表逐元素改写（两字段同时存在时按 v0.33.4 / R-45 口径取 `fill` 的映射）：

| 旧 v2 写法 | v3 写法 |
|---|---|
| `layout.size: xs / sm / md / lg` | `layout.sizing: xs / sm / md / lg` |
| `layout.size: fit` 或未写 | `layout.sizing: auto`（或省略，默认 `auto`） |
| `layout.fill: main` | `layout.sizing: grow` |
| `layout.fill: cross` | `layout.sizing: stretch` |
| `layout.fill: both` | `layout.sizing: fill` |
| `layout.fill: none` | 去掉（等同 `auto`） |

改完把 `format` 一并改为 `ui-sketch/v3`；压缩树的布局段也随之从 `size=… fill=…` 变为 `sizing=…`。

## 7. 数据形状（只给 type=data）

```jsonc
{
  "type": "data",
  "variant": "list",                     // list | table | kv | tree | chart
  "label": "项目清单",
  "hint": "每个项目一行，点行进工作台",
  "data": {
    "fields": ["项目", "状态"],           // 列名 / 字段名，非空字符串数组
    "sample": [                          // 1~2 条真实示例行（>3 条会稀释意图，给警告）
      { "项目": "dsh-vibe-studio", "状态": "正常" }
    ],
    "rows": 8                            // 可选：预期行数（正整数）
  }
}
```

- `sample` 每一行的键必须出现在 `fields` 里；多一个或少一个都报错。
- 示例用**真实感的文案**，不要 `foo / bar / item1`。

## 8. 元素状态与 state 画面

元素可声明：

```jsonc
"states": {
  "empty":   { "label": "还没有项目", "hint": "给「新建项目」按钮" },
  "loading": { "label": "正在读取…" },
  "error":   { "label": "读取失败", "hint": "给「重试」按钮" },
  "disabled": { "label": "不可用" }
}
```

- 键只能是 `default / empty / loading / error / disabled`；除 `default` 外值必须是 `{ label, hint? }`。
- 想要「状态变体画面」时：`type: "state"` + `target`（被变体的画面）+ `state` + `applyTo`（哪些元素变）。
  被 `applyTo` 指到的元素必须已经声明了同名 `states.<state>`，否则报错。

## 9. 动作（交互意图）

```jsonc
"actions": [
  { "trigger": "click", "do": "open", "target": "create-modal", "note": "打开创建弹窗" }
]
```

| 字段 | 取值 | 含义 |
|---|---|---|
| `trigger` | `click` / `hover` / `submit` / `change` / `escape` / `auto` | 什么触发 |
| `do` | `open` / `navigate` / `close` / `replace` / `switch` | 压一层 / 换栈 / 退一层 / 换掉当前层 / **只换插槽内容** |
| `into` | 元素 id | 仅 `do: "switch"`：同一画面里 `type: "screen"` 的插槽元素；指向别处报错 |
| `target` | 画面 id | `open` / `navigate` / `replace` / `switch` 必填且必须存在；`close` 可省略（省略 = 回上一层） |
| `note` | 字符串 | 可选，一句人话补充 |

编辑器「预览」按这个语义走：能弹层、能跳屏、Esc / 点遮罩退栈。

## 10. 校验清单（编辑器问题面板）

**错误（不修好打开就报红）**

1. `format` 不是 `ui-sketch/v3`（v1 / v2 直接报「旧格式不再支持」，v2 按 §6.1 迁移）；`name` 不是 kebab-case；`entry` 缺失或指向不存在的画面。
2. `style` 缺失；`density` / `radius` 不在枚举；`accent.hue` 缺失。
3. `screens` 为空；画面 `id` 非 kebab / 重复；`type` 不在六型；`title` 为空。
4. 非 state 画面缺 `root`；`state` 画面缺 `target` / `state` / `applyTo`，或 `applyTo` 元素不存在 / 未声明对应 `states`。
5. `popover` 缺 `anchor`、格式不对或指向不存在；`placement` 不在枚举。
6. 元素 `id` 非 kebab / 本屏重复；缺 `type`；`type` 是叶子却写了 children；`role` 不在词表；
   `label` 非字符串或该非空却为空；`hint` 为空。
7. `layout.sizing` 取值不在枚举；`root` 带 `layout.sizing`；用了 `elements` 平铺。
8. `data.fields` 不是非空字符串数组；`sample` 键不在 `fields` 里。
9. `states` 键不在枚举；状态值不是 `{label}` 对象。
10. `actions` 不是数组；`trigger` / `do` 不在枚举；`open` / `navigate` / `replace` 缺 `target` 或目标不存在。

**警告（可以留，但尽量消掉）**

- 缺 `title` / 画面缺 `intent` / `accent.usage` / `style.reference`。
- 未知 `type`（按占位块渲染）；`variant` 不属于该原语；叶子写了 `data` / `flow` / `place` / `data.kind`。
- `zstack` 子元素写 `grow / stretch / fill`（不生效：渲染按 `auto`，改用 zstack 的 `justify` / `align`）。
- `sample` 超过 3 条；`data` 元素没写 `data`；`selected` 不是布尔。
- 孤立画面（没有入口、没有动作指向、也不是 state 变体）。

## 11. 存储、保存与错误码

- 位置：`<项目根>/.vibe-studio/sketch/<name>.json`，每份一个文件，随项目走、可 diff。
- **只有用户在编辑器里点「保存」才由插件写盘**；你直接写文件也行（普通文件写），写完提醒用户点「检查更新」。
- 写入是原子的（临时文件 + rename），拒绝符号链接；保存带 `baseDigest`（打开时的内容摘要），磁盘变了 →
  409 `SKETCH_STALE`，编辑器给「只读差异 / 重新载入 / 保留本地 / 用我的覆盖」，**不自动覆盖**。
- 上限：单文件 512 KB、项目内 50 份、单图 500 元素；超出报 `SKETCH_TOO_LARGE`，不静默截断。
- 其他错误码：`SKETCH_INVALID`（结构不合法 / 不是合法 JSON / v1、v2 旧格式；v2 按 §6.1 迁移）、`NOT_FOUND` / `NOT_A_PROJECT`（项目路径不对）。
- 导出面：编辑器「导出 JSON」（下载）与「复制压缩树」（贴进会话），都不写盘。

## 12. 完整样例（window + modal + state）

```jsonc
{
  "format": "ui-sketch/v3",
  "name": "projects-home",
  "title": "项目主页",
  "entry": "home",
  "style": {
    "density": "comfortable",
    "radius": "soft",
    "accent": { "hue": "蓝", "usage": "主按钮 / 选中的导航项" },
    "reference": "参考 VS Code 欢迎页 + Linear 的项目列表"
  },
  "screens": [
    {
      "id": "home",
      "type": "window",
      "title": "项目",
      "size": "lg",
      "intent": "看项目清单，从这里新建或进入某个项目",
      "root": {
        "id": "root", "type": "vstack", "role": "region", "label": "", "hint": "纵向：页头 + 项目列表",
        "layout": { "gap": "sm", "justify": "start", "align": "stretch" },
        "children": [
          {
            "id": "header", "type": "hstack", "role": "header", "label": "", "hint": "标题 + 新建按钮",
            "layout": { "gap": "sm", "justify": "between", "align": "center" },
            "children": [
              { "id": "title", "type": "text", "variant": "title", "role": "heading", "label": "项目", "hint": "页面标题" },
              { "id": "btn-new", "type": "control", "variant": "button", "role": "button", "label": "新建项目", "hint": "打开创建弹窗", "emphasis": "primary",
                "actions": [{ "trigger": "click", "do": "open", "target": "create-modal" }] }
            ]
          },
          {
            "id": "project-list", "type": "data", "variant": "list", "label": "项目清单",
            "hint": "每个项目一行，点行进工作台",
            "layout": { "sizing": "grow" },
            "states": { "empty": { "label": "还没有项目", "hint": "给「新建项目」按钮" } },
            "data": {
              "fields": ["项目", "状态"],
              "sample": [
                { "项目": "dsh-vibe-studio", "状态": "正常" },
                { "项目": "obsidian-sample", "状态": "正常" }
              ]
            }
          }
        ]
      }
    },
    {
      "id": "create-modal",
      "type": "modal",
      "title": "新建项目",
      "size": "md",
      "intent": "填项目名并生成计划",
      "root": {
        "id": "modal-root", "type": "vstack", "label": "", "hint": "标题 + 表单 + 底部按钮",
        "layout": { "gap": "sm" },
        "children": [
          { "id": "modal-title", "type": "text", "variant": "title", "role": "heading", "label": "新建项目", "hint": "弹窗标题" },
          {
            "id": "form", "type": "vstack", "role": "form", "label": "", "hint": "项目基础信息", "layout": { "gap": "sm" },
            "children": [
              { "id": "field-name", "type": "control", "variant": "input", "role": "field", "label": "项目名称", "hint": "kebab-case，同时是目录名" }
            ]
          },
          { "id": "btn-create", "type": "control", "variant": "button", "role": "button", "label": "生成计划", "hint": "只读计划，确认后才写盘", "emphasis": "primary" }
        ]
      }
    },
    {
      "id": "home-empty",
      "type": "state",
      "target": "home",
      "state": "empty",
      "title": "项目 · 空态",
      "applyTo": ["project-list"],
      "root": {
        "id": "empty-root", "type": "block", "variant": "empty", "role": "empty",
        "label": "还没有项目", "hint": "给「新建项目」按钮"
      }
    }
  ]
}
```
