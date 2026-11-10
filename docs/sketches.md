# 界面示意图（ui-sketch/v1）

> 需求：R-37 · 提案：[0037](changes/0037-ui-sketch-editor.md)（approved，路径 A）· 约束：mainline D40 / INV-5 例外
> 实现：`src/host/capabilities/sketches/**` + `src/client/capabilities/sketches/**`
> 示例数据：本仓 `.vibe-studio/sketch/vibe-studio-workbench.json`（自身工作台的草图，可直接在 GUI 里打开）
> 技能：`project-sketch`（`src/assets/skills/project-sketch/`，创建 / 纳管时按勾选随项目复制；本仓副本在 `.agents/skills/project-sketch/`）——把本契约与协作回路讲给项目内 AI（R-38 / 提案 0038）

**一句话**：界面示意图是「给 AI 的前端意图文档」——用户 / AI 写同一份 JSON，插件把它渲染成可读的示意图，
并提供一个**意图受限画布**让用户拖动修正；**不生成 CSS、不生成前端代码**，数据才是主体，渲染只是其中一种视图。

## 1. 这份文档解决什么

截图只能表达「现在长这样」，不能表达「这里是什么、点了会怎样、数据长什么样」。ui-sketch 用结构化字段把这些写清楚：

- 每个元素有 `role`（受控词表，51 项）、`label`（屏幕上的真实文案）、`hint`（一句人话：这个元素干什么）；
- 布局只记**意图**（所属容器 / 顺序 / 尺寸档位 / 主轴对齐 / 大致方位），**不记像素与坐标**；
- 动作记 `trigger → do → target`（点按钮发生什么、关掉弹层回到哪一屏）；
- 数据只给字段名 + 1~2 条真实示例行（不写假数据表）；
- 状态（空 / 加载中 / 错误 / 禁用）用 `state` 画面 + 元素 `states` 声明，不靠文字描述；
- 风格用锚点（密度 / 圆角 / 主色语义 / 一句人话参考），不写具体色值。

给 AI 时贴**压缩树**（`sketchTreeText`，编辑器「复制压缩树」按钮）就够：2 空格缩进表达层级，
`"文案"` 是真实可见文案，`name="…"` 是结构名（不渲染成文字），`hint` 一句话。

## 2. 文档形状（v1）

```jsonc
{
  "format": "ui-sketch/v1",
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
  "role": "button",                     // 受控词表（见 §5）
  "label": "新建项目",                   // 屏幕上看到的真实文案（结构名容器可为空串）
  "hint": "点了进创建子页，填表后生成计划",  // 一句人话，必填
  "emphasis": "primary",                // primary | normal | muted（可选）
  "selected": true,                     // 列表 / 页签的当前项（可选）
  "layout": {                           // 只写意图，不写像素
    "flow": "row",                      // row | column（容器子元素的排列方向）
    "align": "between",                 // start | center | end | between（主轴对齐）
    "size": "grow",                     // xs | sm | md | lg | xl | fit | grow
    "place": "header"                   // 大致方位注记：header/footer/left/right/main/aside/center/overlay
  },
  "data": { "kind": "list", "fields": ["项目", "状态"], "sample": [{ "项目": "dsh-vibe-studio", "状态": "正常" }] },
  "states": { "empty": { "label": "还没有项目", "hint": "给「新建项目」按钮" } },
  "actions": [{ "trigger": "click", "do": "open", "target": "create-project", "note": "打开创建页" }],
  "children": [ /* 下一层元素；层级只能用 children 嵌套，禁止平铺数组 */ ]
}
```

规则要点：

- `layout.size` 只给**父容器里的自身**；`root` 不写 `size`（画布档位由画面 `size` 决定）。
- `data.sample` 的键必须命中 `data.fields`（拼错列名 = 错误）。
- `state` 画面的 `applyTo` 必须指向 target 里真实存在、且声明了 `states.<state>` 的元素。
- `popover` 的 `anchor` 必须指向真实存在的 `<画面>/<元素>`。
- 没有入口的画面会给「孤立画面」警告（`entry` + 所有动作可达集合之外，且不是 state 变体）。

### 2.3 动作与预览

`trigger`：`click` / `hover` / `submit` / `change` / `escape` / `auto`；
`do`：`open`（压一层）/ `navigate`（换栈）/ `replace`（换掉当前层）/ `close`（退一层；`target` = 关闭后落到哪一屏）。
编辑器「预览」按这个语义点按钮：能弹层、能跳屏、Esc / 点遮罩退栈。

## 3. 存放与保存

- 位置：`<项目根>/.vibe-studio/sketch/<name>.json`（每份一个文件；随项目走、可进 git、可 diff）。
- **只有用户在编辑器里点「保存」才写盘**（INV-5 / D40 例外；只覆盖这个子目录）。
- 写入是原子的（临时文件 + rename），拒绝符号链接，先校验再写；坏文件读面返回 `invalid` 而不是整页失败。
- 上限：单文件 512 KB、项目内 50 份、单图 500 元素（超出报 `SKETCH_TOO_LARGE`，不静默截断）。
- 冲突：保存带 `baseDigest`（打开时读到的内容 sha256）。磁盘已变 → 409 `SKETCH_STALE`：
  编辑器提示「AI 已更新」，给「只读差异 / 重新载入 / 保留本地 / 用我的覆盖」，**不自动覆盖**。
- 导出：`导出 JSON`（下载）与 `复制压缩树`（贴进会话给 AI）；两者都不写盘。

## 4. 编辑器手势（只允许「意图」）

| 手势 | 落库的意图 | 明确不做 |
|---|---|---|
| 同容器内拖到兄弟之间 | `children` 顺序变化 | 不记录 x / y |
| 拖进另一个容器 | 改父元素（reparent） | 不产生绝对定位 |
| 拖选中元素右边缘 | `layout.size` 档位（xs→xl 吸附） | 不产生像素宽高 |
| 右栏下拉 | `layout.align` / `flow` / `place` | 不产生 CSS |
| 右栏字段 | `label` / `hint` / `emphasis` / `data` / `states` / `actions` | 不改画面类型与文档格式 |

编辑过程只改 DOM 预览（插入线 / 高亮），**drop 才落库**；每次落库进撤销栈（快照栈，上限 60 步），
并跑一次契约校验（问题面板 + 行内标红，不阻断保存——草稿可以先存）。

## 5. 受控 role 词表（51 项 / 7 组）

| 组 | role |
|---|---|
| layout | frame · sidebar · main · header · footer · toolbar · section · divider |
| nav | nav · nav-item · tabs · tab · breadcrumb |
| text | heading · text · caption · code · link · icon · badge · avatar · stat · progress · image |
| data | list · table · card · cards · tree · kv · chart |
| form | form · field · input · textarea · select · checkbox · radio · switch · search · slider |
| action | button · icon-button · menu · menu-item · dropdown |
| feedback | empty-state · alert · toast · tooltip · skeleton |

新增 role 必须同时改 `model/sketch-contract.js` 的词表与 `view/sketch-canvas.js` 的渲染映射（单一实现源，INV-1）。

> v0.31.0 起，示意图页右上角有「帮助」：弹窗按上面 7 组列出 51 个 role 的中文名与一句用处（只读展示）。
> 帮助文案在 `view/sketch-help.js`，role 词表仍以 `model/sketch-contract.js` 为唯一实现源（INV-1）。

## 6. 错误码（编辑器提示 / 探针断言）

| code | 含义 | 用户下一步 |
|---|---|---|
| `SKETCH_INVALID` | 文档结构不合法 / 文件不是合法 JSON | 按问题面板指出的字段修；或从清单里删掉重来 |
| `SKETCH_STALE` | 磁盘内容在你打开后被改过 | 看差异 → 重新载入，或显式「用我的覆盖」 |
| `SKETCH_TOO_LARGE` | 超过单文件 / 条数 / 元素上限 | 拆小或删掉不用的草图 |
| `NOT_A_PROJECT` / `NOT_FOUND` | 项目目录不存在 / 不是目录 | 回工作台确认项目路径 |

## 7. 非目标

- 不做像素级设计工具 / Figma 替代：没有自由坐标、绝对定位、图层、组件实例、变量、自动布局引擎。
- 不生成 CSS / JSX / 前端代码；导出物只有 JSON + 压缩树（+ 人读摘要）。
- 不做多人协作 / 版本历史 / 云同步；v1 的差异只读，逐条接受后置。
- 不改 `status.json` / `modules.json` 的只读口径，不动 MCP 分配（D39）与任务库（D27）。

## 8. 与 AI 协作（`project-sketch` 技能）

契约在插件里，但写 / 读草图的 AI 运行在被管理项目里，看不见本文件。所以 v0.30.0 起随项目分发内容资产技能
[`project-sketch`](../src/assets/skills/project-sketch/SKILL.md)（`SKILL.md` 讲协作与硬规则 + `references/format.md` 讲完整契约），
创建 / 纳管时按勾选复制进项目；本仓的副本在 [`.agents/skills/project-sketch/`](../.agents/skills/project-sketch/SKILL.md)。

协作回路固定为：

```
AI 改 JSON 文件 --> 用户回「界面示意图」点「检查更新」 --> 只看差异 --> 重新载入（或用户显式「用我的覆盖」）
```

- AI 直接写文件是普通文件写（不经插件）；写完要告诉用户「回哪一页、点检查更新、看差异」。
- 用户正在编辑器里编辑时，AI 先别写盘：让用户保存或重新载入，否则用户保存会撞 `SKETCH_STALE`。
- 改契约（§2 / §3 / §5）时必须同变更同步技能的 `references/format.md`——单一实现源仍是
  `sketch-contract.js`，技能文本只是它的项目内投影。
