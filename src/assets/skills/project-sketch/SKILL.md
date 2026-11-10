---
name: project-sketch
description: 维护项目内 .vibe-studio/sketch/<kebab>.json（ui-sketch/v1 界面示意图）：把界面意图写成结构化 JSON（受控角色 / 层级 / 真实文案 / 一句用途 / 动作 / 数据样例 / 状态），并与用 GUI 拖拽修正的用户协作——AI 改文件、用户点「检查更新」看差异；只写意图，不写坐标 / 像素 / 颜色 / CSS，也不生成前端代码。
whenToUse: 用户说「画个界面示意图 / 照截图生成草图 / 改一下这个界面 / 这里长什么样 / 把这屏交给 AI 实现」，或需要先读懂项目里既有 .vibe-studio/sketch/*.json 再做前端实现时。
---

# 界面示意图（ui-sketch/v1）

项目里的 `.vibe-studio/sketch/*.json` 是一份「给 AI 的前端意图文档」：用户和你在同一份 JSON 上协作，
插件（dsh-vibe-studio 工作台 →「界面示意图」）把它渲染成可读的示意图，并提供一个只允许「意图」的编辑器。
**数据是主体，渲染只是其中一种视图**；不产出 CSS / 组件代码，也不替代 Figma。

```
用户意图 --> sketch JSON（本技能维护） --> 只读示意图 / 拖拽编辑器 --> 压缩树贴进会话 --> 前端实现
```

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

- `format` 必须是 `ui-sketch/v1`；`name` 是 kebab-case 且等于文件名；`entry` 必须指向真实画面。
- 画面 `type` 只能是 `window | panel | modal | popover | page | state`；画面 id 全文档唯一，元素 id 画面内唯一。
- `role` 只能取受控词表（7 组 51 项，见 format.md §4）；词表外一律报错。
- 层级只能用 `children` 嵌套；**不写 x / y / 宽高 / 颜色 / 样式**（这些字段不存在）。
- `layout` 只写 `flow`（row | column）、`align`（start | center | end | between）、`size`（档位：xs…xl / fit / grow）、`place`（header / footer / left / right / main / aside / center / overlay）；**画面 root 不写 `size`**。
- 每个元素都要 `hint`（一句人话：它是干什么的）；有文字的元素 `label` 写**用户看到的真实文案**，
  纯容器（frame / sidebar / main / header / footer / toolbar / section / divider / menu / nav / tabs / form / cards）
  的 `label` 可以是空串。
- `data.sample` 的键必须出现在 `data.fields` 里；`data.kind` 取 list | table | cards | form | kv | tree | chart | text。
- `states` 的键只能是 `default | empty | loading | error | disabled`；`state` 画面必须写
  `target` + `state` + `applyTo[]`，且 `applyTo` 指向的元素声明了 `states.<state>`。
- `popover` 画面的 `anchor` 必须形如 `<画面 id>/<元素 id>` 且真实存在；`placement` 取六个枚举之一。
- `open` / `navigate` / `replace` 动作必须给存在的 `target` 画面（`close` 的 `target` 可省略）。

## 4. 写完自检（30 秒）

1. `JSON.parse` 能过；`format` / `name` / `entry` / `style` / `screens` 都在。
2. 每个元素：role 在词表、hint 非空、非容器 label 非空、id 本屏唯一。
3. 所有 `sample` 的键都在 `fields` 里；state 画面与元素 `states` 对得上；`anchor` / 动作 `target` 都指向真实对象。
4. 用户打开后问题面板 **0 error**（warning 可以留：没写 title / intent / reference 之类）。

## 5. 最小骨架

```json
{
  "format": "ui-sketch/v1",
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
        "id": "root", "role": "frame", "label": "", "hint": "纵向排布：表单 + 底部按钮",
        "layout": { "flow": "column" },
        "children": [
          { "id": "form-main", "role": "form", "label": "", "hint": "设置项列表", "layout": { "flow": "column" }, "children": [
            { "id": "field-theme", "role": "select", "label": "主题", "hint": "下拉选亮色 / 暗色", "data": { "kind": "form", "fields": ["主题"], "sample": [{ "主题": "暗色" }] } }
          ] },
          { "id": "btn-save", "role": "button", "label": "保存", "hint": "写入设置并提示成功", "emphasis": "primary", "actions": [{ "trigger": "click", "do": "close" }] }
        ]
      }
    }
  ]
}
```

## 6. 不写什么

- 不写 CSS / 组件名 / 框架细节 / 像素值（要的是意图）；不写密钥 / token / 真实用户数据（随项目进 git）。
- 不手写 `digest` / `baseDigest`；它们由编辑器在打开 / 保存时计算。
- 不用截图替代草图；截图只用来对齐「用户看到的」，落盘仍用 JSON。

## 7. 完整契约

字段表、六型画面、51 个 role、动作与状态语义、校验清单与完整样例：[references/format.md](references/format.md)。
