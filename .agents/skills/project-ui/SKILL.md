---
name: project-ui
description: 维护项目内 .vibe-studio/sketch/<kebab>.html（ui-html/v1 单文件 HTML 页面）与 <kebab>.annotations.json（用户提示词 / 占位标注）：页面是给 AI 的前端设计真源，用户在 dsh-vibe-studio 的「UI/UX」画布（宿主右栏 tab）里选中元素写提示词、拖入占位，你按标注改页面。只做前端页面，不写 CSS 框架 / 构建配置 / 后端。
whenToUse: 用户说「画个界面 / 新建一页 / 照这个截图做一版 HTML / 改了这页 / 按面板里的标注改页面」，或需要先读项目 .vibe-studio/sketch/*.html 再实现前端时。
---

# 界面页面（ui-html/v1）

项目里的 `.vibe-studio/sketch/<kebab>.html` 是一份**给 AI 的前端设计真源**：AI 直接写真实 HTML + CSS，
用户在 dsh-vibe-studio 的「UI/UX」画布（宿主右栏 tab，与会话同屏）里看真实渲染、选中元素写提示词、从组件库拖入「这里要加什么」的占位；
插件只读 HTML，**只写同名的 `.annotations.json`**（用户点保存时）。

```
需求 --> 写 sketch/<kebab>.html（本技能） --> 用户在画布里标注 --> 改 HTML、把标注标 done --> 前端实现
```

## 1. 先找、再读、再动手

1. 先列：`ls .vibe-studio/sketch/`（目录不存在 = 项目还没有页面，不是错误）。
2. 有 `.html` 就先读它和同名 `.annotations.json`；确认用户要改哪一页、哪些 `data-vs-id`。
3. 新建页面：文件名 = kebab-case id，路径 `.vibe-studio/sketch/<id>.html`；**一页一个文件**，
   空态 / 加载态 / 错误态各写一份（`<name>--empty.html` 等），不要把状态机塞进同一页。

## 2. 硬规则（破一条，画布就会报问题或标注失效）

- **单文件**：内联 `<style>`；不引外部 CSS / JS / 字体；图片用 `data:` URI。
- **不写 `<script>`**：画布预览不执行脚本；页面是静态设计稿。
- **可标注元素必须写 `data-vs-id`**：小写 kebab-case，全页唯一；建议所有 block / 控件 / 容器都写。
  可选 `data-vs-hint="一句人话"`；跨页跳转可选 `data-vs-nav="<页面 id>"`。
- **真 CSS 布局**：用 flex / grid / 变量（`:root` 里放设计令牌），不要给元素写「为了让画布好看」的绝对定位 hack。
- 不写密钥 / token / 真实用户数据（页面随项目进 git）。
- `data-vs-id` 是用户标注的锚点：**改页面时尽量保持稳定**，重构别整页重写 id；删元素就接受对应标注会「悬空」。

## 3. 与用户协作：按旁注改页面

1. 读 `<id>.annotations.json`，只看 `status: "open"` 的条目：
   - `kind: "prompt"`：`target` 指向 `data-vs-id`，`prompt` 是用户的修改要求。
   - `kind: "insert"`：在 `parent` 这个 `data-vs-id` 的第 `index` 个元素**之前**插入 `component` 占位对应的真实结构
     （`index` 越界按追加；`parent: "body"` 表示文档 body）。
   - `status: "done"` 的条目已完成，不要重复做。
2. 先判断条目是否还能对上：
   - `target` / `parent` 在页面里找不到 = **悬空**（用户可能在画布里已看到警告）→ 先问用户想挂到哪 / 是否删掉，
     不要猜一个位置硬塞。
3. 改 HTML：
   - 新增元素补 `data-vs-id`；保持既有 id 稳定；不要动用户没提到的区域。
   - 页面结构大改（换根容器 / 删掉整块）前先列要点让用户确认。
4. 把做过的条目标 `status: "done"`（保留条目，别删；用户可能在画布里回看）。
5. **写完必须告诉用户怎么接上**：右栏「UI/UX」tab（或会话头部「UI/UX」按钮）→「检查更新」→ 看差异 →「重新载入」。
   你直接改文件是普通文件写（不经插件）；用户正在标注时先别写盘，避免保存撞 `SKETCH_STALE`。

## 4. 最小骨架

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>设置面板</title>
  <style>
    :root { --bg: #0f1115; --panel: #171a21; --fg: #e6e8ee; --muted: #9aa1ad; --accent: #4c8dff; --radius: 10px; }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--bg); color: var(--fg); font: 14px/20px system-ui, sans-serif; }
    .shell { display: grid; grid-template-columns: 220px 1fr; min-height: 100vh; }
    .side { padding: 16px; border-right: 1px solid #ffffff1a; }
    .main { padding: 24px; }
    .form { display: grid; gap: 12px; max-width: 480px; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .primary { padding: 8px 14px; border: 0; border-radius: var(--radius); background: var(--accent); color: #fff; }
  </style>
</head>
<body>
  <div class="shell" data-vs-id="shell" data-vs-hint="设置页：左导航 + 右表单">
    <nav class="side" data-vs-id="side">
      <a href="#" data-vs-id="nav-general" data-vs-nav="settings">通用</a>
      <a href="#" data-vs-id="nav-about" data-vs-nav="settings-about">关于</a>
    </nav>
    <main class="main" data-vs-id="main">
      <h1 data-vs-id="title">设置</h1>
      <form class="form" data-vs-id="form-main">
        <label class="row" data-vs-id="field-theme">主题 <select data-vs-id="select-theme"><option>暗色</option><option>亮色</option></select></label>
        <button class="primary" type="submit" data-vs-id="btn-save">保存</button>
      </form>
    </main>
  </div>
</body>
</html>
```

同名旁注（插件写、你只读 + 标 done）：

```jsonc
{
  "format": "ui-html-annotations/v1",
  "page": "settings",
  "baseHtmlDigest": "sha256:…",
  "updatedAt": "2026-11-13T…",
  "items": [
    { "id": "a-1", "kind": "prompt", "target": "btn-save", "prompt": "主按钮，保存后 toast", "status": "open", "createdAt": "…" },
    { "id": "a-2", "kind": "insert", "parent": "form-main", "index": 1, "component": "empty", "prompt": "没有设置项时的空态", "status": "open", "createdAt": "…" }
  ]
}
```

## 5. 组件库（插入占位时用到）

`card` 卡片 · `list` 列表 · `table` 表格 · `form` 表单 · `nav` 导航 · `toolbar` 工具条 · `empty` 空态 · `modal` 弹层。
组件只是占位语义：落到真实页面时按项目自己的样式写，**不要照抄插件样式**。

## 6. 写完自检

1. 文件能直接在浏览器打开：`<!doctype html>` / `<html>` / `<head><title>` / 内联 `<style>` 都在。
2. 没有 `<script>`、外链资源、`<base>`、`<iframe>`；图片都是 `data:`。
3. 每个 `data-vs-id` 是 kebab-case 且全页唯一；用户提到的目标元素都保留了 id。
4. 仍为 `open` 的标注要么已完成、要么原样保留（悬空条目单独告诉用户）。

## 7. 完整契约

页面规范（`data-vs-hint` / `data-vs-nav` / 上限 / 问题码）、旁注字段、悬空与冲突口径、
画布交互与协作回路：[references/format.md](references/format.md)。
