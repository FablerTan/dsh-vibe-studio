# 界面页面（ui-html/v1 + ui-html-annotations/v1）

> 需求：`R-59`（HTML 真源 + 元素树标注）+ `R-60`（搬进右栏 tab，v0.45.0）· 提案：[0055](changes/0055-html-ui-canvas.md) /
> [0056](changes/0056-rightbar-ui-canvas.md) · 约束：[mainline.md](mainline.md)（INV-5 收窄例外）·
> 决策：[decisions.md](decisions.md) D46（数据形态）/ D47（座位：宿主右栏 tab，不占左栏）
> 实现：`src/host/capabilities/sketches/**` + `src/client/capabilities/sketches/**`
> 技能：`project-ui`（`src/assets/skills/project-ui/`；本仓副本 `.agents/skills/project-ui/`）
> 示例数据：本仓 `.vibe-studio/sketch/vibe-studio-workbench.html` + `.annotations.json`（自身工作台的页面）

**一句话**：AI 直接写**单文件 HTML 页面**（真实 CSS，按 `ui-html/v1` 规范），插件用只读 iframe 直出，
把 DOM 显示成元素树；用户选中元素写提示词、从组件库拖入占位，插件只把提示词 / 占位写进同名
`.annotations.json`——**页面 HTML 永不写**，与真实前端开发零翻译损失。

## 1. 这份文档解决什么

旧模型（`ui-sketch/v3`，v0.29.0 ~ v0.43.0）是「12 原语 + 布局意图」，插件自己画示意图，AI 再翻译成前端。
两层翻译的误差让「画出来的」和「实际开发」差很远。v0.44.0 起反转：

- **前端真实渲染**：预览就是浏览器渲染 AI 写的 HTML/CSS，不存在插件自绘的第二套视觉；
- **元素树 = DOM**：选中就是选中真实元素，用 `data-vs-id` 作稳定坐标；
- **用户只表达「这里要什么」**：提示词与占位是唯一写入物；不需要学组件 DSL；
- **AI 的输入是真实前端工件**：AI 会写 HTML/CSS，比学一套私有 JSON 契约更直接。

## 2. 存储

```
<项目根>/.vibe-studio/sketch/
  <kebab>.html                  页面真源（AI / 用户写；插件只读、永不写）
  <kebab>.annotations.json      旁注（插件只在用户点「保存」时写）
  <kebab>.json                  旧 ui-sketch/v3：不读不删，需要时由 AI 转成 HTML
```

- 页面 id = 文件名 kebab-case（`^[a-z0-9][a-z0-9-]*$`，最长 64）；标题取 `<title>`，缺失回退 id。
- 上限：单页 HTML ≤ 512 KB；项目内页面 ≤ 50；单页旁注 ≤ 500 条；单条提示词 ≤ 2000 字符；旁注文件 ≤ 256 KB。
- 写面（INV-5 收窄例外）：只有用户点保存时写 `<kebab>.annotations.json`；临时文件 + `rename` 原子写，
  目录 / 目标文件是符号链接一律拒绝。读面（清单 / 单页 / 旁注）零写入。
- 旧 JSON 不参与清单；混在同一目录里互不干扰（按扩展名区分）。
- 状态页 / 弹层不建模成结构：各写一份 HTML（`<name>--empty.html` / `<name>--modal.html` 等），
  跨页用 `data-vs-nav="<页面 id>"` 说明跳转；面板只按文件列。

## 3. 规范 `ui-html/v1`

| 规则 | 说明 |
|---|---|
| 单文件 | 内联 `<style>`；禁止外部 CSS / JS / 字体；图片用 `data:` URI（预览不联网） |
| 不执行脚本 | 禁止 `<script>`；也不允许 `<base>` / `<iframe>` / `<object>` / `<embed>` |
| 根元素 | `<!doctype html>` + `<html lang>` + `<head>`（`<meta charset>` / `<title>`）+ `<body>` |
| 真实布局 | flex / grid / `:root` 设计令牌等真实 CSS；插件不解释、不重排、不注入设计令牌 |
| 可标注 | `data-vs-id="kebab"`，全页唯一（建议所有 block / 控件 / 容器都写） |
| 语义（可选） | `data-vs-hint="一句人话"`：这块是什么、点了会怎样 |
| 跨页（可选） | `data-vs-nav="<页面 id>"`：点击应跳到哪一页 |
| 不写 | 密钥 / token / 真实用户数据；为面板服务的绝对定位 hack |

预览加固：`srcdoc` + `sandbox="allow-same-origin"`（**不给 `allow-scripts`**），渲染前在 `<head>` 注入最严 CSP
（`default-src 'none'`；只放行内联样式与 `data:` 图 / 字体）、移除 `<script>` / `<base>`。
同源是为了父页面能遍历 DOM 出元素树、做点选 / 高亮 / 占位；检查器视觉只改 iframe 运行时 DOM，不写回文件。

## 4. 旁注 `ui-html-annotations/v1`

```jsonc
{
  "format": "ui-html-annotations/v1",
  "page": "workbench",                 // 必须等于页面 id（= 文件名）
  "baseHtmlDigest": "sha256…",         // 保存时页面的摘要；页面变了要重新载入
  "updatedAt": "2026-11-13T…",
  "items": [
    // 选中元素写提示词：target 必须指向页面里的 data-vs-id
    { "id": "a-1", "kind": "prompt", "target": "btn-new", "prompt": "主按钮，保存后 toast", "status": "open", "createdAt": "…" },
    // 组件库拖入的占位：parent 必须存在；index = 父元素内第 index 个元素之前（0 基，越界按追加）
    { "id": "a-2", "kind": "insert", "parent": "bar", "index": 2, "component": "card", "prompt": "搜索框", "status": "open", "createdAt": "…" }
  ]
}
```

- `kind`：`prompt` | `insert`；`status`：`open` | `done`；`id`：kebab-case、文件内唯一（插件生成 `a-1`…）。
- `insert.parent: "body"` 表示文档 body（body 本身可没有 `data-vs-id`）。
- 插件保存时把 `baseHtmlDigest` / `updatedAt` 改成服务端值；AI 不需要手写。
- **悬空**：`target` / `parent` 在页面里找不到 → 画布标「悬空」并保留原提示词，**不静默删除**；
  用户决定重挂或删除。
- **并发**：页面被外部改过 → 409 `SKETCH_STALE`；旁注被别的窗口 / AI 改过 → 409 `SKETCH_ANNOTATIONS_STALE`；
  面板给「看差异 / 重新载入」，不自动覆盖。「检查更新」只把新版本放 `pending`，不覆盖本地草稿。

## 5. 面板与交互

入口：宿主**右栏 tab**（v0.45.0 / R-60 起；此前是左栏「UI/UX」独立面板）。两处进：

- 右栏空面板的引导页里点「**UI/UX**」卡（`sidebarRightTabs.register` 的 `guide`）；
- 会话头部动作条的「UI/UX」按钮（一键在当前会话右栏打开）。

**项目默认跟随当前会话的工作目录（`cwd`）**，不需要先选项目；顶栏可手选其他被纳管项目。
会话没有工作目录 → 空态提示；目录未被纳管 → 另一种空态提示（不会误报成「没有页面」）。

```
+----------------------------------------------------------------------+
| UI/UX        [项目 ▾] [页面 ▾] [刷新清单]                             |
+----------------------------------------------------------------------+
| 清单：<kebab>.html 卡片（标题 / 待处理标注 / 结构问题）                 |
| 单页：标题 N/M 待处理 未保存 [检查更新][重新载入][保存]                |
+----------------------------------------------------------------------+
| 窄（< 560px，单列）                       宽（>= 560px，上预览 + 下两列） |
| +-----------------------------------+   +--------------------------------+ |
| | iframe 预览（点选 = 选中）         |   | iframe 预览（通栏 ≈55% 高）     | |
| +-----------------------------------+   +----------------+---------------+ |
| | 元素 / 标注 / 组件  ← 分段          |   | 元素树（常驻）  | 标注 / 组件   | |
| +-----------------------------------+   | <body>         | 选中元素卡    | |
| | 元素树 / 标注列表 / 组件库          |   |  <main> shell  | 提示词 / 完成 | |
| +-----------------------------------+   +----------------+---------------+ |
| | 选中元素卡（常驻底部）              |                                     |
| +-----------------------------------+                                     |
+----------------------------------------------------------------------+
| 问题：缺 id / 重复 id / 脚本 / 外链；悬空提示；差异（检查更新后）        |
+----------------------------------------------------------------------+
```

宽度用**容器查询**按画布自身宽度切换（不是窗口宽度、也不是 `fullscreen` 标志——宿主那个标志只看视口 <768）。
两态共用同一份状态：选中元素始终「预览高亮 + 树定位 + 检查器内容」三处同源。

**看整版**（v0.46.0 / `R-61` / [提案 0057](changes/0057-canvas-full-preview.md)）：右栏窄（停靠典型 360~500px）时按栏宽渲染会把页面压成
窄断点、纵向也只能看到一角，所以预览右上角有比例控件——「自适应 / 1280 / 1440」按档位宽度布局 iframe（页面因此走桌面断点）
再等比缩进预览舱；「整页」再把实测整页高度缩进来（一眼看全，不滚动）。默认「自适应 + 整页关」= v0.45.1 的行为
（比例为 1 时不加 `transform`，文字不发虚）。缩放只改渲染比例：选中 / 高亮 / 占位 / 保存语义都不变。

不想动比例时还有两条更彻底的路：把 tab **拖出右栏变成浮窗**（宿主 dockkit 原生，浮窗可拖动 / 可缩放，与右栏共享同一份状态），
或直接用浏览器打开 `.vibe-studio/sketch/<kebab>.html`（单文件、不执行脚本，适合用 devtools / 设备模拟看）。

| 手势 | 落库的意图 | 明确不做 |
|---|---|---|
| 元素树点一行 / 页面里点元素 | 选中该 `data-vs-id` | 不改页面 |
| 检查器写提示词 | `kind: prompt` 一条（同元素唯一；清空 = 删条） | 不写 HTML |
| 组件库拖到树行 / 页面元素上 | `kind: insert`（父元素 + 序号 + 组件 id） | 不伪造 HTML、不写页面 |
| 组件库点一下 | 插入到当前选中元素末尾（无选中 = body） | 不改页面 |
| 顶栏「[项目 ▾]」 | 改绑定项目（默认 = 会话 `cwd`） | 不写任何文件 |
| 预览右上角「自适应 / 1280 / 1440」 | 换渲染宽度档（页面按该宽度走断点后整体缩放） | 不改页面、不落盘（只在 GUI 内存） |
| 预览右上角「整页」 | 整页高度缩进预览框 / 回到滚动模式 | 同上 |
| 顶栏「浮窗 / 回右栏」 | 宿主 `sidebarRight.float(tabId, rect)` / `dock(paneId)` | 不写任何文件、不动标注 |
| 「保存」 | 写 `<id>.annotations.json`（原子写 + 两个 baseDigest） | 不写 `.html` |
| 「检查更新」 | 读磁盘新版本 → 差异（行级 diff）+ `pending` | 不自动覆盖草稿 |
| 「重新载入」 | 应用 `pending`（丢弃本地草稿，用户显式动作） | 不改磁盘 |
| 「标记完成 / 重新打开 / 删除」 | 改条 `status` / 删除条 | 不改页面 |
| 「复制路径 / 复制标注清单」 | 剪贴板（贴给 AI） | 不读盘、不写盘 |

画布还记「每个项目上次打开的页面」（模块级内存、只在 GUI 会话内有效；重开 tab 回到上次那页）。
问题面板不阻断保存：草稿可以先存；悬空与冲突都显式提示。

## 6. 与 AI 协作（`project-ui` 技能）

契约在插件里，但写页面的 AI 运行在被管理项目里，看不见本文件。所以内容资产技能
[`project-ui`](../src/assets/skills/project-ui/SKILL.md)（`SKILL.md` 讲页面规范与协作 + `references/format.md` 讲完整契约）
随项目分发；本仓副本在 [`.agents/skills/project-ui/`](../.agents/skills/project-ui/SKILL.md)。

固定回路：

```
AI 写 / 改 sketch/<kebab>.html
  --> 用户在右栏打开「UI/UX」tab（或点会话头部按钮）→ 刷新 → 选页面 → 选中元素写提示词 / 拖入占位 → 保存（只写旁注）
  --> AI 读旁注：只处理 status=open；悬空先问用户；改完把条目标 done
  --> 用户「检查更新」→ 看差异 → 「重新载入」
```

- 保持 `data-vs-id` 稳定是协作能持续的前提；整页重写 = 所有标注悬空。
- 用户正在标注时 AI 先别写盘，否则用户保存会撞 `SKETCH_STALE`。
- 改契约（§3 / §4 / §5）时必须同变更同步技能文本——单一实现源仍是
  `src/host/capabilities/sketches/model/sketch.js` + `src/client/capabilities/sketches/model/ui-html.js`，
  技能文本只是项目内投影（INV-1）。

## 7. 错误码

| code | 含义 | 用户下一步 |
|---|---|---|
| `SKETCH_INVALID` | 页面不是 HTML / 旁注结构不合法 / 坏 JSON | 按问题面板 / 横幅提示让 AI 修；旁注坏文件不会整页失败 |
| `SKETCH_STALE` | 页面在打开后被外部改过 | 「检查更新」看差异 → 「重新载入」，或先保留本地草稿 |
| `SKETCH_ANNOTATIONS_STALE` | 旁注文件在打开后被别的窗口 / AI 改过 | 重新载入后再保存，不自动覆盖 |
| `SKETCH_TOO_LARGE` | 页面 / 旁注超上限 | 拆小页面、精简提示词或清理不用的标注 |
| `NOT_FOUND` / `NOT_A_PROJECT` | 页面不存在 / 项目目录不是目录 | 回清单刷新，或回工作台确认项目路径 |

host 的错误码用 `SKETCH_ERROR_STATUS` 自述（D42），client 在 `constants.js` 用 `registerErrorHints('sketches', …)`
注册用户提示；两侧码集由探针断言对齐。

## 8. 非目标

- 不做像素级设计工具 / Figma 替代：没有自由坐标与图层；布局就是真实 CSS。
- 不做「插件写 HTML」：新建页面、插入真实结构、补 `data-vs-id` 都由 AI / 用户改文件完成；面板只写旁注。
- v1 不执行 `<script>`、不跑 dev server、不接真实项目的活页面；交互预览（脚本、多步跳转）后置为二期。
- 不做多页流程图 / 状态机：一页一个文件，状态页另存文件。
- 不做多人协作 / 版本历史 / 云同步；草图的差异只读，逐条接受后置。
- 不改 `status.json` / `modules.json` 的只读口径，不动 MCP 分配（D39）与任务库（D27）。

## 9. 旧格式与迁移

- `.vibe-studio/sketch/*.json`（`ui-sketch/v3`）**不读不删**，面板不列出；本仓两份演示 JSON 留在原地。
- 需要迁移时，让项目内 AI 按 `project-ui` 技能把旧 JSON 的意图（原语 / 文案 / 层级 / 布局）翻成一页 HTML：
  旧 `role` → 语义标签 / ARIA，旧 `actions` → 真实链接或 `data-vs-nav`，旧 `data` → 真实表格 / 列表，
  旧 `states` → 单独的状态页。插件不提供自动迁移（两套模型之间没有一一映射）。
