---
name: project-sketch
description: 维护项目内 .vibe-studio/sketch/<kebab>.json（ui-sketch/v3 界面示意图）：把界面意图写成结构化 JSON（12 个原语 type + variant、语义标签 role、层级、真实文案、一句用途、布局意图、动作、数据样例、状态），并与用 GUI 拖拽修正的用户协作——AI 改文件、用户点「检查更新」看差异；只写意图，不写坐标 / 像素 / 颜色 / CSS，也不生成前端代码。
whenToUse: 用户说「画个界面示意图 / 照截图生成草图 / 改一下这个界面 / 这里长什么样 / 把这屏交给 AI 实现」，或需要先读懂项目里既有 .vibe-studio/sketch/*.json 再做前端实现时。
---

# 界面示意图（ui-sketch/v3）

项目里的 `.vibe-studio/sketch/*.json` 是一份「给 AI 的前端意图文档」：用户和你在同一份 JSON 上协作，
插件（dsh-vibe-studio 工作台 →「界面示意图」）把它渲染成可读的示意图，并提供一个只允许「意图」的编辑器。
**数据是主体，渲染只是其中一种视图**；不产出 CSS / 组件代码，也不替代 Figma。

```
用户意图 --> sketch JSON（本技能维护） --> 只读示意图 / 拖拽编辑器 --> 压缩树贴进会话 --> 前端实现
```

> **v3 硬切**：`format` 是 `ui-sketch/v3`，元素用 `type`（12 个原语）+ `variant`，元素布局只有单值
> **`layout.sizing`**（`auto | xs | sm | md | lg | grow | stretch | fill`）；v2 的 `layout.size` / `layout.fill` 已不存在。
> v1 / v2 文档都不再被读取（编辑器直接报「旧格式不再支持」），迁移表见 [references/format.md](references/format.md) §6.1。

## 1. 先找、再读、再动手

1. 先列：`ls .vibe-studio/sketch/`（目录不存在 = 项目还没有草图，不是错误）。
2. 有就先读整份 JSON，确认用户要改的是**哪一屏**（`screens[].id` / `screens[].title`）。
3. 没有就新建：文件名 = 文档 `name`（kebab-case），路径 `.vibe-studio/sketch/<name>.json`；
   最小骨架见 §5，完整字段见 [references/format.md](references/format.md)。

## 2. 与用户协作：改文件 → 检查更新 → 重新载入

- **小改直接改文件**：只动必要字段；`id` 一律保持稳定（用户可能正在编辑器里选中它）。
- **大改先报要点**：增删画面 / 换根容器 / 结构调整超过三处，先列清单让用户确认，再落盘。
- **写完必须告诉用户怎么接上**：回工作台 →「界面示意图」→（必要时点「刷新」）打开这份草图 →
  点「检查更新」→ 看只读差异 → 点「重新载入」。
- **用户正在编辑器里编辑时不要直接写盘**：先问「编辑器里有没保存的改动吗」；让用户先保存或重新载入，
  你再写。否则用户保存时会撞 `SKETCH_STALE`（编辑器不会自动覆盖，但用户会白改一遍）。
- **「用我的覆盖」是用户的动作，不是你的**：它把磁盘版本换成用户本地版本，会丢掉你刚写的改动；
  用户选了它之后若还想要你的版本，按差异重新应用一遍。
- **用户说「保存」**：GUI 里点保存才写盘；你直接写文件是另一条路（普通文件写，不需要插件权限），写完同样提醒用户点「检查更新」。
- **交付时说清位置**：哪份草图、哪一屏（id + title）、改了哪些元素（id 或 label）、用户该看哪里。
- **用户给截图 / 口头需求时**：先把意图落成 JSON，再用一两句话复述「我按这样理解的：…」让用户纠偏。

## 3. 硬规则（破一条，编辑器就会报错）

- `format` 必须是 `ui-sketch/v3`；`name` 是 kebab-case 且等于文件名；`entry` 必须指向真实画面。
- 画面 `type` 只能是 `window | panel | modal | popover | page | state`；画面 id 全文档唯一，元素 id 画面内唯一。
- 元素必须写 **`type`**（12 个原语之一，见 §4）；`variant` 可选但必须是该原语的变体；未知 `type` 只给警告并按占位块渲染。
- `role` 是**可选的语义标签**（24 项，见 §5），只回答「这个元素是干什么的」；不参与渲染，写错词表外会报错。
- 层级只能用 `children` 嵌套；只有 `hstack / vstack / zstack` 能装 children（叶子写了 children = 错误）。
- **不写 x / y / 宽高 / 颜色 / 样式**（这些字段不存在）。
- `layout` 的尺寸意图只写 `sizing` 一个字段（`auto | xs | sm | md | lg | grow | stretch | fill` 八档：`auto` 按内容、
  `xs~lg` 固定宽度档位、`grow` 沿父容器主轴占满、`stretch` 沿交叉轴占满、`fill` 两轴都占满），
  容器再加 `gap`（none / xs / sm / md / lg）、`justify`（主轴：start / center / end / between / around）、
  `align`（交叉轴：start / center / end / stretch）、`wrap`（仅 hstack）；**画面 root 不写 `sizing`**；
  `spacer` 忽略 `sizing`，`zstack` 子元素写 `grow / stretch / fill` 不生效（会 warning，改用 zstack 的 justify / align）。
- 每个元素都要 `hint`（一句人话：它是干什么的）；有文字的元素 `label` 写**用户看到的真实文案**，
  纯容器 / 空白 / 占位（hstack / vstack / zstack / spacer / divider / icon / image / block）的 `label` 可以是空串。
- `data` 只给 `type: "data"` 用；`data.fields` 是列名数组，`data.sample` 的键必须出现在 `fields` 里
  （不要写 `data.kind`：数据形状由 `variant` 表达：list / table / kv / tree / chart）。
- `states` 的键只能是 `default | empty | loading | error | disabled`；`state` 画面必须写
  `target` + `state` + `applyTo[]`，且 `applyTo` 指向的元素声明了 `states.<state>`。
- `popover` 画面的 `anchor` 必须形如 `<画面 id>/<元素 id>` 且真实存在；`placement` 取六个枚举之一。
- `open` / `navigate` / `replace` 动作必须给存在的 `target` 画面（`close` 的 `target` 可省略）。
- `switch` 动作必须同时给 `target`（要显示的画面）与 `into`（**同一画面里**的 `type: "screen"` 插槽元素 id）；
  `into` 指向别的画面或非插槽元素都会报错。

## 4. 12 个原语（type）

| type | 用途 | 变体（variant） |
|---|---|---|
| `hstack` | 横着排（HStack） | — |
| `vstack` | 竖着排（VStack），画面根 / 侧栏 / 卡片容器 | — |
| `zstack` | 叠在同一格（ZStack），角标 / 遮罩 | — |
| `spacer` | 弹性空白，把相邻元素推开（Spacer） | — |
| `text` | 文字 | title / body / caption / code / link / badge |
| `icon` | 单个图标（label 写图标名或字形） | — |
| `image` | 图片 / 头像占位 | image / avatar |
| `control` | 可交互控件 | button / icon-button / input / textarea / select / search / checkbox / radio / switch / slider / dropdown |
| `data` | 数据结构 | list / table / kv / tree / chart |
| `block` | 占位 / 反馈块 | placeholder / skeleton / progress / alert / toast / empty |
| `screen` | 画面插槽：这块区域显示另一屏（最多内嵌一层） | outlet / tabs / card |
| `divider` | 分隔线 | — |

需要新形态时：先看有没有现成变体；都没有才考虑请求插件加原语（不要自造 `type`，会变成占位块）。

**画面插槽（`screen`）怎么写**：一个窗口里「左边导航、右边主区」时，右区放一个插槽指向另一屏，
导航项用 `switch` 切换它 —— 不要把那屏的内容复制一遍：

```jsonc
// 主窗口里
{ "id": "slot-main", "type": "screen", "variant": "outlet", "role": "region",
  "label": "主内容区", "hint": "右区显示当前导航对应的页", "screen": "tasks" },
{ "id": "nav-tasks", "type": "control", "variant": "button", "role": "button",
  "label": "任务", "hint": "点了把右区换成任务页",
  "actions": [{ "trigger": "click", "do": "switch", "target": "tasks", "into": "slot-main" }] }
```

- 插槽只能显示 `window` / `panel` / `page` 画面；浮层用 `open` 动作，`state` 变体没有自己的树。
- 被插槽引用的画面**不会**被报「孤立画面」（它被看到了，只是没有独立入口）。
- 引用成环（A 里嵌 A）、插槽里再放插槽、指向不存在的画面：画布画占位卡 + 问题面板提示，文档别这么写。

## 5. 语义标签（role，可空）

| 组 | role |
|---|---|
| 布局 | `region` · `sidebar` · `header` · `footer` · `toolbar` · `section` · `card` · `form` |
| 导航 | `nav` · `nav-item` · `tab` · `breadcrumb` |
| 文字 | `heading` · `text` · `caption` · `link` · `code` · `badge` |
| 操作 | `button` · `field` · `menu` · `menu-item` |
| 反馈 | `empty` · `alert` |

`role` 只给 AI 和识别角标用；不确定语义时可以省略，但「导航项 / 页签 / 卡片 / 工具条」这类信息最好写上。

## 6. 写完自检（30 秒）

1. `JSON.parse` 能过；`format` / `name` / `entry` / `style` / `screens` 都在。
2. 每个元素：`type` 在原语表、`variant` 属于该原语、`hint` 非空、非容器 label 非空、id 本屏唯一、叶子没有 children。
3. 每个 `sample` 的键都在 `fields` 里；state 画面与元素 `states` 对得上；`anchor` / 动作 `target` 都指向真实对象。
4. 用户打开后问题面板 **0 error**（warning 可以留：没写 title / intent / reference / 未知 type 之类）。

## 7. 最小骨架

```json
{
  "format": "ui-sketch/v3",
  "name": "settings-panel",
  "title": "设置面板",
  "entry": "settings",
  "style": { "density": "compact", "radius": "soft", "accent": { "hue": "蓝", "usage": "主按钮" }, "reference": "参考 VS Code 设置页" },
  "screens": [
    {
      "id": "settings",
      "type": "window",
      "title": "设置",
      "size": "md",
      "intent": "用户改一处设置并保存",
      "root": {
        "id": "root", "type": "vstack", "role": "region", "label": "", "hint": "纵向排布：表单 + 底部按钮",
        "layout": { "gap": "sm", "justify": "start", "align": "stretch" },
        "children": [
          {
            "id": "form-main", "type": "vstack", "role": "form", "label": "", "hint": "设置项列表",
            "layout": { "gap": "sm" },
            "children": [
              { "id": "field-theme", "type": "control", "variant": "select", "role": "field", "label": "主题", "hint": "下拉选亮色 / 暗色" }
            ]
          },
          { "id": "btn-save", "type": "control", "variant": "button", "role": "button", "label": "保存", "hint": "写入设置并提示成功", "emphasis": "primary", "layout": { "sizing": "grow" }, "actions": [{ "trigger": "click", "do": "close" }] }
        ]
      }
    }
  ]
}
```

## 8. 不写什么

- 不写 CSS / 组件名 / 框架细节 / 像素值（要的是意图）；不写密钥 / token / 真实用户数据（随项目进 git）。
- 不手写 `digest` / `baseDigest`；它们由编辑器在打开 / 保存时计算。
- 不用截图替代草图；截图只用来对齐「用户看到的」，落盘仍用 JSON。

## 9. 完整契约

字段表、六型画面、12 个原语与变体、24 个语义标签、布局意图（`layout.sizing` 八档 + root / spacer / zstack 例外）、
数据 / 状态 / 动作语义、校验清单、**旧 v2 → v3 迁移表**与完整样例：[references/format.md](references/format.md)。
