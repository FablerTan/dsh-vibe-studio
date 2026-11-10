# ui-sketch/v1 完整契约（project-sketch 细则）

> 本文件是技能 `project-sketch` 的按需加载细则：只描述「你能写什么、什么会被判错」。
> 格式的唯一实现源是插件 `src/client/capabilities/sketches/model/sketch-contract.js`；两边冲突以代码为准。
> 编辑器打开 / 保存时会跑同一份校验，问题面板把错误定位到字段路径（如 `screens[0].root.children[2].role`）。

## 1. 顶层文档

```jsonc
{
  "format": "ui-sketch/v1",   // 必填，固定值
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

**孤立画面**：不在 `entry`、也不被任何动作指向、又不是 state 变体的画面会给警告。想让一屏可达，
从某处给它一个动作，或把它设为 `entry`。

## 3. 元素字段

| 字段 | 必填 | 约定 |
|---|---|---|
| `id` | 是 | kebab-case，**同一画面内唯一** |
| `role` | 是 | 受控词表（§4），词表外报错 |
| `label` | 是 | 字符串：**用户看到的真实文案**；纯容器可为空串（§4 标注） |
| `hint` | 是 | 一句人话：这个元素干什么（给 AI 的语义，不渲染） |
| `emphasis` | 否 | `primary / normal / muted`（缺省 normal） |
| `selected` | 否 | 布尔：列表 / 页签的当前项 |
| `layout` | 否 | 只写意图（§5）；root 不写 `size` |
| `data` | 否 | 数据形状（§6） |
| `states` | 否 | 状态声明（§7） |
| `actions` | 否 | 动作（§8） |
| `children` | 否 | 下一层元素数组；**层级只能这样嵌套**，禁止 `elements` 平铺 |

- 数据型 role（list / table / cards / kv / tree / chart）不带 `data` 会给警告。
- 每个元素都会被校验，包括深层 children。

## 4. role 受控词表（7 组 51 项）

| 组 | role | 说明 |
|---|---|---|
| layout | `frame` · `sidebar` · `main` · `header` · `footer` · `toolbar` · `section` · `divider` | 容器 / 分区；label 只作结构名 |
| nav | `nav` · `nav-item` · `tabs` · `tab` · `breadcrumb` | 导航；`nav` / `tabs` 可为容器 |
| text | `heading` · `text` · `caption` · `code` · `link` · `icon` · `badge` · `avatar` · `stat` · `progress` · `image` | 文字与展示；`progress` / `icon` 可作容器 |
| data | `list` · `table` · `card` · `cards` · `tree` · `kv` · `chart` | 数据型；建议配 `data` |
| form | `form` · `field` · `input` · `textarea` · `select` · `checkbox` · `radio` · `switch` · `search` · `slider` | 表单 |
| action | `button` · `icon-button` · `menu` · `menu-item` · `dropdown` | 动作；`menu` 可作容器 |
| feedback | `empty-state` · `alert` · `toast` · `tooltip` · `skeleton` | 反馈 |

**label 允许空串的纯容器**：`frame` `sidebar` `main` `header` `footer` `toolbar` `section` `divider`
`menu` `nav` `tabs` `form` `cards`。其余 role 的 `label` 必须写用户看到的真实文案。

## 5. 布局意图（不写像素）

| 字段 | 取值 | 含义 |
|---|---|---|
| `flow` | `row` / `column` | 子元素排列方向（主轴） |
| `align` | `start` / `center` / `end` / `between` | 主轴对齐 |
| `size` | `xs / sm / md / lg / xl / fit / grow` | 本元素在父容器里的尺寸**档位** |
| `place` | `header / footer / left / right / main / aside / center / overlay` | 大致方位注记（只帮助理解，不产生定位） |

- 尺寸是档位不是像素；像素只存在于渲染器内部，**文档里永远不出现**。
- `root` 不带 `layout.size`（错误）：画面宽度由 `screens[].size` 决定。
- 没有 `x / y / width / height / color / style` 字段；写了也没人读，属于无效信息，别写。

## 6. 数据形状

```jsonc
{
  "kind": "list",                         // list | table | cards | form | kv | tree | chart | text
  "fields": ["项目", "状态"],              // 列名 / 字段名，非空字符串数组
  "sample": [                             // 1~2 条真实示例行（>3 条会稀释意图，给警告）
    { "项目": "dsh-vibe-studio", "状态": "正常" }
  ],
  "rows": 8                               // 可选：预期行数（正整数）
}
```

- `sample` 每一行的键必须出现在 `fields` 里；多一个或少一个都报错。
- 示例用**真实感的文案**，不要 `foo / bar / item1`。

## 7. 元素状态与 state 画面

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

## 8. 动作（交互意图）

```jsonc
"actions": [
  { "trigger": "click", "do": "open", "target": "create-modal", "note": "打开创建弹窗" }
]
```

| 字段 | 取值 | 含义 |
|---|---|---|
| `trigger` | `click` / `hover` / `submit` / `change` / `escape` / `auto` | 什么触发 |
| `do` | `open` / `navigate` / `close` / `replace` | 压一层 / 换栈 / 退一层 / 换掉当前层 |
| `target` | 画面 id | `open` / `navigate` / `replace` 必填且必须存在；`close` 可省略（省略 = 回上一层） |
| `note` | 字符串 | 可选，一句人话补充 |

编辑器「预览」按这个语义走：能弹层、能跳屏、Esc / 点遮罩退栈。

## 9. 校验清单（编辑器问题面板）

**错误（不修好打开就报红）**

1. `format` 不是 `ui-sketch/v1`；`name` 不是 kebab-case；`entry` 缺失或指向不存在的画面。
2. `style` 缺失；`density` / `radius` 不在枚举；`accent.hue` 缺失。
3. `screens` 为空；画面 `id` 非 kebab / 重复；`type` 不在六型；`title` 为空。
4. 非 state 画面缺 `root`；`state` 画面缺 `target` / `state` / `applyTo`，或 `applyTo` 元素不存在 / 未声明对应 `states`。
5. `popover` 缺 `anchor`、格式不对或指向不存在；`placement` 不在枚举。
6. 元素 `id` 非 kebab / 本屏重复；`role` 不在词表；`label` 非字符串或该非空却为空；`hint` 为空。
7. `layout` 字段取值不在枚举；`root` 带 `layout.size`；用了 `elements` 平铺。
8. `data.kind` 不在枚举；`fields` 不是非空字符串数组；`sample` 键不在 `fields` 里。
9. `states` 键不在枚举；状态值不是 `{label}` 对象。
10. `actions` 不是数组；`trigger` / `do` 不在枚举；`open` / `navigate` / `replace` 缺 `target` 或目标不存在。

**警告（可以留，但尽量消掉）**

- 缺 `title` / 画面缺 `intent` / `accent.usage` / `style.reference`。
- `sample` 超过 3 条；数据型 role 没写 `data`；`selected` 不是布尔。
- 孤立画面（没有入口、没有动作指向、也不是 state 变体）。

## 10. 存储、保存与错误码

- 位置：`<项目根>/.vibe-studio/sketch/<name>.json`，每份一个文件，随项目走、可 diff。
- **只有用户在编辑器里点「保存」才由插件写盘**；你直接写文件也行（普通文件写），写完提醒用户点「检查更新」。
- 写入是原子的（临时文件 + rename），拒绝符号链接；保存带 `baseDigest`（打开时的内容摘要），磁盘变了 →
  409 `SKETCH_STALE`，编辑器给「只读差异 / 重新载入 / 保留本地 / 用我的覆盖」，**不自动覆盖**。
- 上限：单文件 512 KB、项目内 50 份、单图 500 元素；超出报 `SKETCH_TOO_LARGE`，不静默截断。
- 其他错误码：`SKETCH_INVALID`（结构不合法 / 不是合法 JSON）、`NOT_FOUND` / `NOT_A_PROJECT`（项目路径不对）。
- 导出面：编辑器「导出 JSON」（下载）与「复制压缩树」（贴进会话），都不写盘。

## 11. 完整样例（window + modal + state）

```jsonc
{
  "format": "ui-sketch/v1",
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
        "id": "root",
        "role": "frame",
        "label": "",
        "hint": "纵向：页头 + 项目列表",
        "layout": { "flow": "column" },
        "children": [
          {
            "id": "header",
            "role": "header",
            "label": "",
            "hint": "标题 + 新建按钮",
            "layout": { "flow": "row", "align": "between" },
            "children": [
              { "id": "title", "role": "heading", "label": "项目", "hint": "页面标题" },
              { "id": "btn-new", "role": "button", "label": "新建项目", "hint": "打开创建弹窗", "emphasis": "primary",
                "actions": [{ "trigger": "click", "do": "open", "target": "create-modal" }] }
            ]
          },
          {
            "id": "project-list",
            "role": "list",
            "label": "项目清单",
            "hint": "每个项目一张卡，点卡进工作台",
            "states": { "empty": { "label": "还没有项目", "hint": "给「新建项目」按钮" } },
            "data": {
              "kind": "list",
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
        "id": "modal-root",
        "role": "frame",
        "label": "",
        "hint": "标题 + 表单 + 底部按钮",
        "layout": { "flow": "column" },
        "children": [
          { "id": "modal-title", "role": "heading", "label": "新建项目", "hint": "弹窗标题" },
          { "id": "form", "role": "form", "label": "", "hint": "项目基础信息", "layout": { "flow": "column" },
            "children": [
              { "id": "field-name", "role": "input", "label": "项目名称", "hint": "kebab-case，同时是目录名" }
            ] },
          { "id": "btn-create", "role": "button", "label": "生成计划", "hint": "只读计划，确认后才写盘", "emphasis": "primary" }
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
        "id": "empty-root",
        "role": "empty-state",
        "label": "还没有项目",
        "hint": "给「新建项目」按钮"
      }
    }
  ]
}
```
