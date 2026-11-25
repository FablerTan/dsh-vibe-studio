# ui-html/v1 + ui-html-annotations/v1 契约（技能投影）

> 事实源：插件 `sketches` 能力的实现（`src/host/capabilities/sketches/model/sketch.js`、
> `src/client/capabilities/sketches/model/ui-html.js`）。本文只是把它讲给项目内 AI 的**投影**；
> 两者冲突时以插件实现为准，不要在这里另造字段或校验规则。
>
> **只管结构**：字号 / 间距 / 颜色角色 / 状态 / 可及性 / 评审等「设计与样子」问题看 `hci-design`
> （它的 `references/visual-baseline.md` 与 `review.md`）——那边与本文冲突时，以本文与插件实现为准。

## 1. 存储

```
<项目根>/.vibe-studio/sketch/
  index.json                    目录清单（入口 → 子页；AI 写、插件只读）
  <kebab>.html                  页面真源（AI / 用户写；插件只读、永不写）
  <kebab>.annotations.json      旁注（插件只在用户点保存时写）
  <kebab>.notes.json            设计说明（AI / 用户写；插件只读渲染，永不写）
  <kebab>.size.json             页面尺寸（插件只在用户点应用 / 恢复默认时写；AI / 用户只读）
  <kebab>.json                  旧 ui-sketch/v3：已退役，不读不删
```

- 页面 id = 文件名 kebab-case（`^[a-z0-9][a-z0-9-]*$`，最长 64）。
- **产出形态**：前端界面（页面 / 弹层 / 状态 / 空态）一律用 `ui-html/v1` 页面表达；不要用 ASCII / 文字线框代替页面。ASCII 只用于非界面的结构 / 流程说明。
- 上限：单页 HTML ≤ 512 KB；项目内页面 ≤ 50；单页旁注 ≤ 500 条；单条提示词 ≤ 2000 字符；
  单页说明 ≤ 64 KB / 50 块；单页尺寸 ≤ 4 KB。
- 状态页 / 弹层不建模成结构：各写一份 HTML（`<name>--empty.html` / `<name>--modal.html` 等），
  在 `index.json` 里登记到所属页面（父 id = 所属页）。跨页用 `data-vs-nav="<页面 id>"`：**它真的可点**——
  交互预览里点击就换页；目标必须是本项目里真实存在的页面 id，写错 / 删页会在交互态显示「目标缺失」。

### 1.1 目录清单 `ui-html-index/v1`（R-92 / R-93）

```jsonc
{
  "format": "ui-html-index/v1",
  "parents": {
    "workbench--todos": "workbench",
    "workbench--project": "workbench",
    "workbench--todos--empty": "workbench--todos"
  },
  "statuses": {
    "workbench": "aligned",
    "workbench--todos": "upgrade",
    "workbench--project": "new",
    "workbench--todos--empty": "draft"
  }
}
```

- `parents`：key = 子页 id，value = 父页 id；**没登记的页面 = 一级页（入口）**。
- 入口页命名 `<entry>.html`；子页 / 状态页命名 `<entry>--<sub>.html`，并登记父母。
- 父 id 必须是项目里已有的页面；不写自环 / 环；文件 ≤ 64 KB。
- `statuses`（可选）：key = 页面 id，value ∈ `aligned` / `upgrade` / `new` / `draft` / `obsolete`；
  **没有键 = 未标注**，不写 `unset`；状态 key 指向不存在的页面由客户端忽略。
- 插件只读：缺文件 / 坏 JSON / 超限都退回平铺，页面不消失；坏状态只丢该条并给 `indexError`；
  删页后悬空条目由 AI 下次清理。
- 目录只影响主页排序与页态面包屑；状态只影响徽标 / 筛选，都不改变页面 id / 旁注 / 保存 / 删除 / 发送协议。

### 1.2 设计说明 `ui-html-notes/v1`（R-99）

页面 HTML 只放界面；病象 / 做法 / 口径 / 取舍写在同目录的 `<kebab>.notes.json`，由画布只读渲染成「说明」面板，
**不进入页面 DOM**。

```jsonc
{
  "format": "ui-html-notes/v1",
  "page": "canvas-focus",              // 必须等于文件名
  "baseHtmlDigest": "sha256…",         // 可选；与当前页面摘要不一致 → 面板标「可能过期」
  "summary": "一句话：这一页在讲什么",
  "blocks": [
    { "id": "problem", "heading": "病象", "body": "…" },
    { "id": "approach", "heading": "做法", "body": "…" }
  ]
}
```

- 纯文本；`body` 的换行保留。不写 HTML / Markdown 语法。
- 上限：文件 ≤ 64 KB；块 ≤ 50；摘要 ≤ 300 字符；标题 ≤ 120；正文 ≤ 8000；块 `id` 可选、kebab-case、文件内唯一。
- `page` 必须与文件名一致；坏 JSON / 错 format / 超限 / 符号链接**只给 `notesError`**，页面与旁注照常。
- 插件只读，永不写；用户删除页面时随页面删。界面文案（按钮 / 标题 / 示例数据）留在 HTML，不要塞进 notes。
- `GET /sketches/item` 多回 `notes` / `notesDigest` / `notesUpdatedAt` / `notesStale` / `notesError`；
  `GET /sketches` 的页面条目多回 `notes: { count, digest, stale }`。没有 notes 的页面行为完全不变。
### 1.3 页面尺寸 `ui-html-size/v1`（R-101）

每页 `<kebab>.size.json` 由插件在用户点「应用 / 恢复默认」时写，AI / 用户**不要手改**；它只存视口像素，不写页面。

```jsonc
{
  "format": "ui-html-size/v1",
  "page": "canvas-size",              // 必须等于文件名
  "width": 1024,                      // 280–1920 的整数
  "height": 768                       // 240–1440 的整数
}
```

- 声明比例页（`<html data-vs-ratio="16:9">`）只认 `height`，宽按当前比例推导；`auto` 页宽高都用。
- 读失败 / 超限 / 符号链接只给 `sizeError`，页面照开并回落到声明 / 量测视口；写入带 `baseSizeDigest`，冲突 409 `SKETCH_SIZE_STALE`。
- 删除页面连带删；AI 改 `data-vs-ratio` 后，声明页的宽按新比例重算、高度保留。

## 2. 页面规范

| 规则 | 说明 |
|---|---|
| 单文件 | 内联 `<style>`；禁止外部 CSS / JS / 字体；图片用 `data:` URI（预览不联网） |
| 脚本只做本地交互 | `<script>` 允许（v1.6.0 / R-98）：只在画布的**演示运行时**执行，标注运行时剥离。不联网 / 不写盘 / 不用 `localStorage` / `cookie` / `eval` |
| 仍不允许 | `<base>` / `<iframe>` / `<object>` / `<embed>`（预览拦截） |
| 演示占位（可选） | `data-vs-demo="placeholder"`：这个控件在演示里只是能点的占位，不接真数据 |
| 根元素 | `<!doctype html>` + `<html lang>` + `<head>`（`<meta charset>` / `<title>`）+ `<body>` |
| 布局 | 真实 CSS（flex / grid / 变量）；插件不解释、不重排、不注入设计令牌 |
| 可标注 | `data-vs-id="kebab"`，全页唯一；建议所有 block / 控件 / 容器都写 |
| 语义（可选） | `data-vs-hint="一句人话"`：这块是什么、点了会怎样 |
| 跨页（可选） | `data-vs-nav="<页面 id>"`：点了跳到哪一页；交互预览里真的能点（目标必须在页面清单里） |
| 比例（可选） | `<html data-vs-ratio="16:9">`：声明页面形状（只认 `<html>`，`宽:高` 或 `auto`）；不写 = 按实测内容外框 |
| 不写 | 密钥 / token / 真实用户数据；为画布服务的绝对定位 hack |

### 2.1 最小结构骨架（只保证能被画布接受；视觉按 `hci-design`）

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>页面名</title>
  <style>/* 布局与视觉按 hci-design；这里只保证单文件内联 */</style>
</head>
<body>
  <main data-vs-id="page">…</main>
</body>
</html>
```

- 骨架只演示工具契约：doctype / `lang` / `meta charset` / `title` / 内联 `<style>` / 根 `data-vs-id`。
- **画布怎么摆**由页面比例决定（右栏宽 ≥ 660 时：竖页 → 页面在左、面板在右；宽页 → 页面上、面板下；右栏窄时：宽页三段堆叠、竖页整屏 + 底部三 tab）。页面只写真实 CSS，不写「适配画布」的 hack。
- 字号、间距、颜色、五态、焦点环、动效降级等**不在本文件**，按 `hci-design` 的 `visual-baseline.md` 写。

### 2.2 双运行时：标注 / 演示（v1.6.0 / R-98）

同一份 HTML 在画布里两种跑法，**互斥**：

| | 标注（缺省） | 演示（画布底部状态条 `▶ 演示`） |
|---|---|---|
| iframe sandbox | `allow-same-origin`（不给脚本） | `allow-scripts`（不透明源，不给同源） |
| `<script>` | 渲染前剥离 | 保留并执行 |
| 画布工具 | 元素树 / 点选 / 标注 / 保存都可用 | 不可用（父页面读不到页面 DOM） |
| 可用的交互 | 原生控件（`<details>` / `<input>`）+ `data-vs-nav` 跳转 | 页面脚本能做的本地交互：tab、菜单、弹层、校验 |
| 联网 / 写盘 / 存储 | 全都不能 | 仍然全都不能（CSP `connect-src 'none'` + 不透明源） |

所以：**交互写在页面自己的脚本里，交互效果靠演示运行时验收**；标注运行时负责「哪里要改」，
演示运行时负责「点起来对不对」。演示帧每次切换都重载，滚动与输入状态不保留。

## 3. 旁注文档

```jsonc
{
  "format": "ui-html-annotations/v1",
  "page": "workbench",                 // 必须等于页面 id（= 文件名）
  "baseHtmlDigest": "sha256…",         // 保存时页面摘要；页面变了要重新载入
  "updatedAt": "2026-11-13T…",
  "items": [
    // 选中元素写提示词：target 必须指向页面里的 data-vs-id
    { "id": "a-1", "kind": "prompt", "target": "btn-new", "prompt": "主按钮", "status": "open", "createdAt": "…" },
    // 从组件库拖入的占位：parent 必须存在；index = 父元素内第 index 个元素之前（0 基，越界按追加）
    { "id": "a-2", "kind": "insert", "parent": "bar", "index": 2, "component": "search", "prompt": "搜索框", "status": "open", "createdAt": "…" }
  ]
}
```

- `kind`：`prompt` | `insert`；`status`：`open` | `done`；`id`：kebab-case、文件内唯一（插件自动生成 `a-1`…）。
- `insert.parent: "body"` 表示文档 body（body 本身可没有 `data-vs-id`）。
- 插件保存时会把 `baseHtmlDigest` / `updatedAt` 改成服务端值；AI 不需要手写它们。
- **悬空**：`target` / `parent` 在页面里找不到 → 画布标「悬空」并保留原提示词，不静默删除。
- **冲突**：页面被外部改过 → 保存 409 `SKETCH_STALE`；旁注被别的窗口 / AI 改过 → 409 `SKETCH_ANNOTATIONS_STALE`；
  都不会自动覆盖。AI 改页面时如果用户正在标注，先让用户保存 / 重新载入再写。

## 4. 组件库（占位语义）

| id | 语义 | 默认提示词（示意） |
|---|---|---|
| `card` | 卡片 | 标题 / 一句摘要 / 关键状态 |
| `list` | 列表 | 每行主信息 + 右侧状态徽标 |
| `table` | 表格 | thead 列名 + 1~2 行真实示例数据 |
| `form` | 表单 | 字段 + 主按钮 + 取消 |
| `nav` | 导航 | 3~5 项，标出当前项 |
| `toolbar` | 工具条 | 搜索 / 筛选 + 主操作 |
| `empty` | 空态 | 一句说明 + 一个主操作 |
| `modal` | 弹层 | 标题 + 内容 / 表单 + 底部按钮 |

## 5. 画布会报的问题（写页面时避开）

| code | 级别 | 含义 |
|---|---|---|
| `NO_HTML` / `NO_DOCTYPE` / `NO_HEAD` / `NO_TITLE` | 错误 / 提示 | 页面骨架不完整（title 缺失只影响清单显示） |
| `HAS_BASE` / `HAS_IFRAME` / `HAS_OBJECT` / `HAS_EMBED` | 错误 | 预览会拦截 |
| `HAS_SCRIPT` | 提示 | 标了 `<script>`：只在演示运行时执行；标注运行时剥离它，所以标注态看到的是「没有脚本的页面」 |
| `HAS_EXTERNAL` / `HAS_RELATIVE` | 提示 | 预览不联网：外链 / 相对资源不会加载 |
| `BAD_ID` / `DUPLICATE_ID` | 错误 | `data-vs-id` 必须 kebab-case 且全页唯一 |
| `NO_IDS` | 提示 | 页面里没有任何 `data-vs-id`，全部元素无法标注 |
| `BAD_RATIO` | 提示 | `data-vs-ratio` 不是合法比例（如写成 `16/9`）：按未声明处理，页面照常可读可标注 |
| `TOO_LARGE` / `EMPTY` | 错误 | 超过 512 KB / 空文件 |

## 6. 协作回路（固定）

```
AI 写 / 改 sketch/<kebab>.html（新增 / 改名 / 删除子页时同步 index.json 的 parents / statuses）
用户在宿主右栏打开「UI/UX」tab（或点会话头部按钮）→ 刷新 → 选页面 → 选中元素写提示词 / 拖入占位 → 保存（只写旁注）
AI 读旁注：只处理 status=open；悬空先问用户；改完把条目标 done
用户「检查更新」→ 看差异 → 「重新载入」
```

- 保持 `data-vs-id` 稳定是协作能持续的前提；整页重写 = 所有标注悬空。
- 交付时说清：改了哪一页（id + title）、哪些元素（`data-vs-id`）、用户下一步点哪里。
