---
status: done
created: 2026-11-13
approved: 2026-11-13     # 用户「批准 0055 开始实现」→ 路径 A
scope: src/host/capabilities/sketches, src/client/capabilities/sketches, src/assets/skills, .agents/skills, scripts, docs
requires: R-59
issue: 界面示意图的私有原语 DSL 保真度低于真实前端；反转为「AI 写单文件 HTML → 插件直出 + 元素树 → 用户写提示词 / 拖入占位 → AI 按旁注改 HTML」
---

# 0055 界面示意图反转：HTML 真源 + 元素树标注（ui-html/v1）

> 关联需求：[R-59](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 能力架构：[capability-architecture.md](../capability-architecture.md) · 现行契约（将被替代）：[sketches.md](../sketches.md)
>
> 用户原话（2026-11-13）：「感觉当前的 UI/UX 逻辑有点反了，不应该限制前端绘制工具，而是应该先让 AI 绘制一个 html 页面
> （按照一定的规范进行前端开发，只前端）；然后通过程序显示绘制的元素树，可以选中不同的元素进行书写提示词，还可以选择做一个
> 简单的组件库，拖动到页面或者元素树上插入，表明这个位置需要添加内容。当前这个工具绘制的和实际开发的区别太大了。」
>
> 同日选路：**路径 A（HTML 真源 + 旁注）**；旧 `ui-sketch/v3` 的 `.vibe-studio/sketch/*.json` **不读不删**。
> 同日批准实施并在 v0.44.0 落地（实现记录见 §10）。

## 1. 背景与问题

现行链路是 **插件私有 DSL → 插件自绘 → AI 再翻译成前端**：

```
用户 / AI --> ui-sketch/v3 JSON（12 原语 + 变体 + 布局意图）
          --> 插件自己的 React 渲染脸 + 插件 CSS（"示意图"）
          --> AI 再把意图翻译成项目真实前端
```

[sketches.md](../sketches.md) 把「不生成 CSS / 不生成前端代码」写成硬规则（[sketches.md:9](../sketches.md#L9)、
[sketches.md:228](../sketches.md#L228)），手势表只允许落「意图」（[sketches.md:158-171](../sketches.md#L158-L171)），
画布由原语注册表与意图→flex 映射驱动（`src/client/capabilities/sketches/model/sketch-elements.js`、
`.../model/projection.js`）。**保真度上限由插件的渲染器决定，而不是由真实前端决定**——这正是用户说的
「绘制的和实际开发区别太大」，不是手感问题。

三个具体问题：

- **P1 保真**：插件自绘永远不是浏览器渲染真实 HTML/CSS；布局档位、组件形态、密度都与项目实际栈无关，
  AI 只能把它当参考再翻译一次，误差在两次翻译中叠加。
- **P2 维护成本**：为让「意图」可读可校，插件养了一套原语注册表 + 契约校验 + 六型画面 + 动作/数据/状态模型；
  每加一种形态要同步注册表、渲染脸、调色板、检查器、帮助、文档、技能（[提案 0039](0039-sketch-element-model.md) §1 已记录过一次同类问题）。
- **P3 角色错位**：AI 最擅长写 HTML/CSS，用户最擅长「指哪儿说哪儿」；现行模型却要求用户先学会插件 DSL，
  再用拖拽把意图翻译成 DSL。反转后用户只需要：**选中、说话、拖一个占位**。

## 2. 目标与非目标

**目标**

1. **真源反转**：项目内 `<项目>/.vibe-studio/sketch/<kebab>.html` 是唯一真源，由 AI / 用户直接写；
   插件**只读 HTML**，不再有自己的 UI DSL、不再自绘页面。
2. **元素树 = DOM**：插件在只读 iframe 里渲染 HTML，遍历 `contentDocument` 得到元素树；选中元素即选中真实 DOM。
   元素用 `data-vs-id` 作为可标注的唯一坐标。
3. **提示词与占位**：选中元素写一段自由提示词；组件库给的是**占位模板**（card / table / form / nav / toolbar /
   empty / modal 等），拖到预览或元素树上只产生一条「这里要加什么」的旁注，不伪造 HTML、不限制页面写法。
4. **写面收窄**：插件只在用户点「保存」时写 `<kebab>.annotations.json`（旁注），**永不写 `.html`**；
   INV-5 例外从「写整份文档」收窄为「写旁注」。
5. **协作回路**：AI 读 HTML + 旁注 → 按 `open` 的标注改 HTML → 用户点「检查更新」看差异 → 标注可标记完成。
6. **旧数据零迁移、零破坏**：`.vibe-studio/sketch/*.json` 保持原样、面板不再读取；需要时由项目内 AI 按新技能一次性转成 HTML。

**非目标**

- 不做像素级画布：没有自由坐标 / 绝对定位字段；布局就是真实 CSS，插件不解释、不重排。
- 不做「插件写 HTML」：新建页面、插入真实组件、补 `data-vs-id` 都由 AI / 用户改文件完成；面板只给路径与提示。
  这排除了「面板直接插真实组件」的形态（见 §4 路径 B 的取舍）。
- v1 不执行 `<script>`、不跑 dev server、不接真实项目的活页面；交互预览（脚本、多步跳转）后置为二期。
- 不做多页流程图 / 状态机：一页一个 HTML；空态 / 加载态 / 错误态就是另一份页面文件，由命名约定表达
  （`<name>--empty.html` 等，面板只按文件列，不建模关系）。
- 不替代 Figma、不做多人协作 / 云同步；不改 `status.json` / `modules.json` 的只读口径、不动 MCP 分配（D39）与任务库（D27）。
- 不改左栏入口：仍是「UI/UX」独立面板（[提案 0046](0046-sketch-panel-seat.md) / D38 模式级不变）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（守住） | HTML 规范（`ui-html/v1`）、旁注 schema、元素树投影、问题判定只在 `sketches` 能力里各一份；面板 / 技能 / 文档只调它、只作投影（技能文本不得另写第二套字段规则，同 [sketches.md](../sketches.md) §9 的既有口径） |
| INV-2 双半身单向契约 | 是 | client 只经注入服务 + canonical 路由取 HTML 文本 / 旁注；文件枚举与读写全在 host（`node:fs`）；client 不碰文件系统 |
| INV-3 永不 crash boot | 是（降级） | 缺 webServer / 缺项目 / 目录不存在 / 坏 HTML / 坏旁注 / 超限都走错误信封或空态；iframe 加载失败给占位与「复制路径」，不白屏 |
| INV-4 零外部运行时依赖 | 是（守住） | 零新增依赖：HTML 解析用浏览器 `DOMParser`、渲染用原生 `iframe`、差异用自写行 diff；不引解析库 / diff 库 / 拖拽库 |
| **INV-5 副作用只在用户点击后** | **是（收窄例外）** | 读面（清单 / 单页 / HTML / 旁注）零写入；只有用户点「保存」时写 `.vibe-studio/sketch/<kebab>.annotations.json`（仅此文件），`.html` 永不写；取消 / 关闭不落盘 |
| INV-6 长任务不阻塞 | 否 | 旁注保存是同步短写（与 D39 / 原草图保存同档），不进 job 表 |
| INV-7 面板与工具共用 operation 层 | 是 | 本轮无 agent 工具；读 / 存操作先只服务面板，将来 `sketch_*` 工具复用同一 operation 层 |
| INV-8 文档与代码同变更 | 是 | 实施时同变更更新 [sketches.md](../sketches.md)（整篇重写为 ui-html/v1）、README 版本历史、roadmap / 存档、技能副本、探针断言 |
| INV-9 先提案后代码 | 是 | 本提案即其产物；**用户批准前不动 `src/`** |
| INV-10 项目清单唯一锚点 | 否 | 不改「被管理项目」判定；页面仍按 `vibe-studio.json` 所在项目路径读写 |
| 红线 R-A ~ R-K | 有（R-K 相关） | 技能必须讲规范，但只作投影：字段与错误码以 `sketches` 能力的实现为准，技能不写第二份校验规则；其余红线不触及 |

## 4. 实现路径（≥ 2 条，用户已于 2026-11-13 选定 A）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（已选）HTML 真源 + 旁注** | `.vibe-studio/sketch/<kebab>.html`（AI / 人写，插件只读）+ `<kebab>.annotations.json`（插件按点击写）；`data-vs-id` 作元素坐标；iframe `srcdoc` 同源只读渲染，遍历 `contentDocument` 出树；高亮 / 占位注入 iframe 运行时，不改文件 | host 换存储与读 / 存操作；client 换整套视图（预览 / 树 / 检查器 / 组件库 / 标注模型）；技能 `project-sketch` → `project-ui`；探针同变更 | AI 要读两份文件；HTML 大改后标注可能失配（用「悬空」显式提示兜住）；需要约定 `data-vs-id` | **推荐 / 已选**：diff 干净、写面最小、保真 = 浏览器真实渲染 |
| B HTML 真源 + 标注内嵌 | 提示词 / 占位直接写进 HTML（`data-vs-prompt`、注记元素），单文件自洽，AI 打开即见 | 同 A，但保存要整份重写 HTML | `DOMParser` 序列化会丢注释 / doctype / 原格式，diff 噪声大；与 AI 并发写同一文件冲突面大；源码级「插到第 N 个兄弟之间」需要位置映射，v1 做不干净；INV-5 例外扩到 `.html` | 不推荐：单文件自洽的收益小于 diff / 冲突 / 写面代价 |
| C JSON 结构层 + HTML 视觉层双轨 | 保留 `ui-sketch/v3` 作结构 / 流程层，新增 HTML 作视觉层，`data-vs-id` 关联 | 两套真源、两套校验、两个编辑器、映射维护 | 用户抱怨的「画≠开发」只解决一半；长期必然漂移；维护成本翻倍 | 不推荐：只在必须保留 `actions / data / states` 流程语义时才考虑 |
| D 真机预览（后续） | iframe 项目真实 dev server 的活页面，在活页面上标注 | 需要项目可运行、依赖装好；跨域 / HMR / 认证 / 端口管理 | 保真最高，但把「画未来界面」变成「只能标注已存在界面」 | 二期再评估，不混本轮 |

### 4.1 路径 A 的存储与真源

```
<项目根>/.vibe-studio/sketch/
  workbench.html                 # 真源（AI / 用户写，插件只读）
  workbench.annotations.json     # 旁注（用户点保存才写）
  tasks.html
  tasks.annotations.json
  vibe-studio-workbench.json     # 旧 ui-sketch/v3：不读不删，留在原地
```

- 目录沿用 `.vibe-studio/sketch/`（旧 JSON 与新 HTML 按扩展名区分，互不干扰；INV-5 例外的路径范围不变，
  只是允许写的文件从「整份文档」变成「旁注」）。
- 页面 id = 文件名 kebab；标题取 `<title>`，缺失时回退文件名。
- 上限：单页 HTML ≤ 512 KB；项目内页面 ≤ 50；单页可标注元素 ≤ 500；旁注 ≤ 500 条。
- 写入：临时文件 + `rename` 原子写；先 `lstat` 拒绝符号链接；目录不存在时**读面不创建**，写面才 `mkdir -p`。

### 4.2 规范 `ui-html/v1`（AI 写页面的最小约定）

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>Vibe Studio · 工作台</title>
  <style>
    :root { --bg: #0f1115; --fg: #e6e8ee; --accent: #4c8dff; --radius: 10px; }
    /* 真 CSS：布局 / 间距 / 密度都写在这里，插件不解释 */
  </style>
</head>
<body>
  <main class="shell" data-vs-id="shell" data-vs-hint="工作台主区：左项目列表 + 右内容">
    <nav class="side" data-vs-id="side">
      <button class="item" data-vs-id="nav-workbench" data-vs-nav="workbench">工作台</button>
      <button class="item" data-vs-id="nav-tasks" data-vs-nav="tasks">任务</button>
    </nav>
    <section class="main" data-vs-id="main">
      <header class="bar" data-vs-id="bar">
        <h1 data-vs-id="title">项目</h1>
        <button class="primary" data-vs-id="btn-new">新建项目</button>
      </header>
      <!-- 这里就是一张真实的项目卡片；AI 可自由写任意 HTML -->
      <article class="card" data-vs-id="project-card-1">
        <h2 data-vs-id="project-name">dsh-vibe-studio</h2>
        <p data-vs-id="project-path">/home/fabler/dsh/dsh-plugin/self-made/dsh-vibe-studio</p>
      </article>
    </section>
  </main>
</body>
</html>
```

规则（实现时由 `sketches` 能力的校验器判定，技能只作投影）：

- **单文件**：内联 `<style>`；无外部样式 / 脚本 / 字体；图片用 `data:` URI（远程图见 §9 开关）。
- **不执行脚本**：规范禁止 `<script>`，预览也不执行；`<base>`、`<iframe>`、`<object>`、`<embed>` 一律视为问题。
- **可标注元素**：`data-vs-id` 为小写 kebab，文件内唯一（建议所有 block / control 元素都带）；
  可选 `data-vs-hint`（一句人话：这块是什么）、`data-vs-nav="<页面 id>"`（点击应跳到哪一页，替代原 `actions` 的最小语义）。
- **不写坐标**：布局由 CSS 决定；插件不做 absolute 定位、不重排、不注入设计令牌。
- 语义标签 / ARIA 优先；`data-vs-role` 不引入词表（避免再造一套 24 项枚举），`role` 交给 ARIA 与 `data-vs-hint`。
- **状态页**：空态 / 加载态 / 错误态各写一份文件（`<name>--empty.html` 等），不在同一份文件里建模状态机。

### 4.3 旁注 `ui-html-annotations/v1`

```jsonc
{
  "format": "ui-html-annotations/v1",
  "page": "workbench",                 // 与文件名一致
  "baseHtmlDigest": "sha256:…",        // 保存时玩家看到的 HTML 版本
  "updatedAt": "2026-11-13T…",
  "items": [
    // 选中元素写提示词
    { "id": "a-1", "kind": "prompt", "target": "btn-new",
      "prompt": "主按钮；点了打开创建面板，不要跳页", "status": "open", "createdAt": "…" },
    // 从组件库拖入占位（不写进 HTML，AI 负责落成真实结构）
    { "id": "a-2", "kind": "insert", "parent": "bar", "index": 2,
      "component": "search", "prompt": "这里放搜索框，按项目名过滤", "status": "open", "createdAt": "…" }
  ]
}
```

- `kind: prompt`：`target` 必须是页面里存在的 `data-vs-id`；`insert`：`parent` 必须存在，`index` 为父元素内的元素序号
  （越界按追加处理），`component` 取自组件库注册表。
- `status: open | done`：AI 按标注改完后把对应条目改 `done`（或用户点「标记完成」）；`done` 仍在，可回看。
- **悬空**：页面更新后 `target` / `parent` 找不到 → 面板标「悬空」并给出原提示词，**不静默删除**；
  失配原因（AI 改了 id / 整个子树被重写）在检查器里写清，让用户决定重挂或删掉。
- **冲突**：保存带 `baseHtmlDigest` 与旁注文件自身 digest；HTML 已变 → 409 `SKETCH_STALE`，
  旁注已变 → 409 `SKETCH_ANNOTATIONS_STALE`；面板给「看差异 / 重新载入 / 用我的覆盖」，不自动覆盖。
  `baseHtmlDigest` 不一致时，**旁注条目不合并**（对齐 PLAN_STALE / SKETCH_STALE 的既有口径）。

### 4.4 面板与交互

```
+----------------------------------------------------------------------+
| 项目 · 页面 [▾]        [检查更新] [差异] [保存 3] [复制路径] [全屏]    |
+----------------+--------------------------------+--------------------+
| 元素树          | iframe（srcdoc，真实 HTML/CSS） | 检查器 / 组件库     |
| > main          |                                | id / 标签 / hint    |
|   > nav         |   +------------------------+   | 提示词 textarea     |
|     nav-workbench|  | 项目  [新建项目]         |   | 状态 open/done      |
|   > section     |  |  [卡片]                |   | [复制给 AI]         |
|     > header    |  +------------------------+   | 组件库（拖 / 点）    |
+----------------+--------------------------------+--------------------+
| 问题：3 个元素缺 data-vs-id · 1 条标注悬空 · 0 个外链                  |
+----------------------------------------------------------------------+
```

- **左栏元素树**：从 `contentDocument.body` 递归；显示标签名 + `data-vs-id` + 首个 class + 文本片段；
  点选 ↔ 画布互相高亮（高亮样式注入 iframe 运行时，不写文件）。
- **中栏 iframe**：`srcdoc` + `sandbox="allow-same-origin"`（**不给 `allow-scripts` / `allow-forms` / `allow-top-navigation`）；
  渲染前在文档头注入最严 CSP（`default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'`），并移除 `<script>` 作为纵深防御。
- **右栏检查器**：元素信息 + 提示词输入 + 状态 + 「复制给 AI」（复制 `selector + 提示词 + 旁注 JSON` 片段）；
  组件库是**占位模板**：拖到树行或页面元素上 → 在该父节点下插入一条 `insert` 旁注；也支持「先选目标，再点组件」的点击模式。
  组件库只是便利清单（card / list / table / form / nav / toolbar / empty / modal），**任何 HTML 都能打开**，不是限制。
- **顶栏**：项目 / 页面两级选中器沿用现有实现；「检查更新」比较 digest → 只读差异（HTML 行级 diff + 旁注逐条）；
  保存只在用户点击时发生，按钮显示未保存条数。
- **空态**：项目里没有 `.html` 时给「让 AI 按规范新建一页」+ 可复制的路径与规范摘要（不自动创建文件）。

### 4.5 路由

沿用 `sketches` 能力的 canonical 路由（能力 id / 前缀不改，减少台账与探针的机械噪声），只换返回内容：

| id | 方法 / 路径 | 说明 |
|---|---|---|
| `list` | `GET /dsh-vibe-studio/sketches?projectPath=` | 只列 `.html`（忽略 `*.annotations.json` 与旧 `.json`）；返回 `{ pages: [{ id, title, updatedAt, htmlDigest, annotations: { count, openCount, digest } }] }`，不返回全文 |
| `item` | `GET /dsh-vibe-studio/sketches/item?projectPath=&id=` | 返回 `{ page: { id, title, html, digest }, annotations, annotationsDigest, annotationsError? }`；坏旁注只给 `annotationsError`，不整页失败 |
| `saveAnnotations` | `POST /dsh-vibe-studio/sketches/operations/annotations/save` | `{ projectPath, id, annotations, baseHtmlDigest, baseAnnotationsDigest }`；成功返回新 digest / updatedAt；**只写旁注文件** |

host 只做信封校验（`format`、`page` 与文件名一致、`items` 是数组、上限、HTML 是文本且含 `<!doctype html>` 与 `<html`），
不解析、不解释元素语义（INV-1 的 host 半边）；语义与问题面板在 client。

### 4.6 与 AI 的协作（技能）

内容资产技能 `project-sketch` → 重写为 `project-ui`（`src/assets/skills/project-ui/**` + catalog + 模板 + `.agents/skills` 逐字节副本），固定回路：

```
AI 读 sketch/<kebab>.html + <kebab>.annotations.json
  --> 只处理 status=open 的条目（target / parent 必须存在；悬空条目先问用户）
  --> 改 HTML：保持 data-vs-id 稳定；新增元素补 data-vs-id
  --> 把已完成的条目 status 改 done（或删掉，用户偏好见技能）
  --> 告诉用户「回 UI/UX 面板 → 检查更新 → 看差异」
```

- 用户正在标注时 AI 不要写盘（否则保存撞 `SKETCH_STALE`）；写完要提醒用户重新载入。
- 技能只写步骤与判断点，字段 / 校验 / 错误码以插件实现为准（同 R-K；现有 `sketches.md` §9 的口径继续成立）。

## 5. 改动清单

| 文件 / 目录 | 改动 |
|---|---|
| `src/host/capabilities/sketches/model/sketch.js` | 替换为页面 + 旁注存储：目录 / 路径 / 上限 / 原子写 / 符号链接拒绝 / digest；readList / readPage / saveAnnotations |
| `src/host/capabilities/sketches/controller/*` | operations 换成 list / item / saveAnnotations；信封与错误码同步 |
| `src/host/capabilities/sketches/index.js` | 路由描述符同步（仍是 canonical 三条，无 alias） |
| `src/client/capabilities/sketches/model/sketch-contract.js` | 退役，换成 `ui-html.js`（规范常量 / 问题判定 / 树投影 / 旁注模型 / 悬空检测） |
| `src/client/capabilities/sketches/model/{sketch-elements,sketch-edit,projection}.js` | 退役（原语注册表、编辑事务、意图→flex 映射不再需要） |
| `src/client/capabilities/sketches/model/sketch-api.js` | 换成 `ui-api.js`（list / item / saveAnnotations） |
| `src/client/capabilities/sketches/model/sketch-diff.js` | 换成 `text-diff.js`（HTML 行级只读差异） |
| `src/client/capabilities/sketches/view/*` | 编辑器 / 画布 / 原语脸 / 帮助退役；新增 `ui-preview.js`（iframe）、`ui-tree.js`（元素树）、`ui-inspector.js`（提示词 / 状态）、`ui-palette.js`（组件库）；`sketch-panel*.js` 外壳与两级选中器保留并适配 |
| `src/client/capabilities/sketches/viewmodel/use-sketch-editor.js` | 换成 `use-ui-panel.js`（页面 / 旁注 / 选中 / 未保存 / 冲突 / 检查更新） |
| `scripts/build-client.mjs` | SOURCES 同步（新增文件登记、退役文件移除） |
| `scripts/probe-host.mjs` / `scripts/probe-client.mjs` | 读面 / 写面 / 上限 / 冲突 / 悬空 / 空态断言同步；iframe 行为留实机验收 |
| `src/assets/skills/project-ui/**` + `catalog.json` + `.agents/skills/project-ui/**` | 新技能与逐字节副本；`project-sketch` 退役（旧技能文本不再分发） |
| `docs/sketches.md` | 整篇重写为 `ui-html/v1` + 旁注 + 面板交互（契约唯一人读入口） |
| `README.md` / `docs/roadmap.md` / `docs/roadmap-archive.md` / `docs/modules/index.json` | 版本历史、需求状态、功能台账同步（实施时） |
| `.vibe-studio/sketch/*.json` | **不动**；可另加一份 HTML 演示页（可选，验收用） |

## 6. 行为变化

- 面板不再有「画面 / 元素树 / 组件库」三页签与自绘画布：改成「页面」（树 + iframe + 检查器 / 组件库）+「清单」。
- 打开的是 `.html` 页面；旧 `.json` 不列、不读、不迁移（文件留在项目里）。
- 用户不再编辑 DSL 字段（type / variant / sizing / actions / data / states）；元素信息来自真实 DOM。
  提示词与占位是唯一由面板写入的内容。
- 预览是真实浏览器渲染：保真度与页面 HTML/CSS 一致；但 v1 不执行脚本，按钮不会真的跳转（交互预览二期）。
- 「复制压缩树」退役，换成「复制给 AI」（选中元素的 selector + 提示词 + 旁注片段）与「复制标注清单」（全部 open 条目）。
- 错误码：沿用 `SKETCH_INVALID` / `SKETCH_STALE` / `SKETCH_TOO_LARGE` / `NOT_FOUND` / `NOT_A_PROJECT`，
  新增 `SKETCH_ANNOTATIONS_STALE`（旁注文件被并发修改）。
- INV-5 例外描述更新：`.vibe-studio/sketch/**` 只允许写 `*.annotations.json`，`.html` 永不写。

## 7. 风险与回滚

| 风险 | 影响 | 回滚 / 缓解 |
|---|---|---|
| iframe 同源 + AI 生成 HTML 的安全面 | 恶意 / 意外 HTML 可能尝试外链、表单、脚本 | 不给 `allow-scripts` / `allow-forms` / top-navigation；渲染前注入最严 CSP；移除 `<script>`；不把 iframe 指向项目文件路径（用 `srcdoc`，不经 HTTP 暴露项目目录） |
| `data-vs-id` 漂移 | 旁注悬空、用户白写 | 悬空显式提示 + 原提示词可见；技能硬规则「保持 id 稳定」；面板可复制补 id 的指令 |
| 跨文档拖放（拖到 iframe 内）在部分浏览器不可靠 | 组件库拖放体验不一致 | 元素树行上的 drop 作为可靠路径；页面内拖放失败时提示「拖到左侧树」；实机验收项 |
| 失去交互预览与 `actions / data / states` 语义 | 无法点开弹层、看不到数据样例 | v1 接受静态保真；交互模式（允许脚本、opaque iframe、无 DOM 标注）列为二期；数据样例由 AI 写进真实表格 / 列表 |
| 大页面元素树卡顿 | 打开慢 | 元素上限 + 默认折叠 + 仅渲染展开层；必要时后续做虚拟列表 |
| 写面 / 路由变化引发回归 | 保存、清单、选中器失效 | 旧 JSON 未删、未迁移；回滚 = revert 本次提交即可恢复旧面板；旁注文件可手工删除，HTML 不受影响 |

## 8. 验证

**自动化**

- `pnpm check` 全绿（含 `build-client --check`、`probe-host`、`probe-client`、`check-docs`、`build-modules --check`）。
- host 探针：清单只列 `.html`；旧 `.json` 不被读；缺目录 = 空清单且零写入；`item` 返回 HTML 与旁注、坏旁注只给 `annotationsError`；
  保存只写旁注（HTML 字节前后一致）；`baseHtmlDigest` 过期 409 `SKETCH_STALE`；旁注 digest 过期 409 `SKETCH_ANNOTATIONS_STALE`；
  符号链接拒绝；超限 `SKETCH_TOO_LARGE`；`format` / `page` 不合法 `SKETCH_INVALID`。
- client 探针：能力 / 页面注册不变；`ui-html` 的问题判定（重复 id / 缺 id / script / 外链 / 超限）与树投影（纯函数）断言；
  旁注模型（新增 / 悬空 / 序号归一 / 计数）断言；清单空态与冲突提示的渲染断言（假 React 环境，不碰真实 iframe）。
- 结构抽查：`grep -rn "react" src/client/capabilities/sketches/model/` 应为空；`build-client --check` 产物与源码一致。

**实机（需要用户重启该 profile 的 GUI）**

1. 在演示项目里放一份 `sketch/demo.html`，打开 UI/UX 面板：清单出现该页，iframe 直出且样式与浏览器打开一致。
2. 元素树点选 ↔ iframe 高亮联动；缺 `data-vs-id` 的元素显示不可标注提示。
3. 选中元素写提示词 → 保存 → `demo.annotations.json` 落盘且 `demo.html` 字节不变；刷新后旁注仍在。
4. 组件库拖到树行 / 拖到 iframe 内的元素上：插入旁注；刷新后仍在。
5. 外部改 `demo.html`（AI 模拟）→ 面板「检查更新」出现差异；保存 → 409 `SKETCH_STALE`，不覆盖。
6. 页面里写 `<script>` 与外链：预览不执行、外链不加载，问题面板列出。
7. 安全抽查：iframe 内点击链接 / 提交表单 / `window.top` 访问被拦；面板本身不受页面 CSS 影响。
8. 旧 `.vibe-studio/sketch/*.json` 不出现在清单，文件未被修改。

**验收标准**：以上 8 条全部通过，且 `pnpm check` 全绿；构建产物与源码一致；旧 JSON 零改动。

## 9. 需要你拍板

- [x] 实现路径：**A（HTML 真源 + 旁注）**（2026-11-13）
- [x] 旧数据：**不读不删**（2026-11-13）
- [ ] 是否允许**远程图片 / 字体**（默认禁，只允许 `data:`；允许则放宽 CSP 的 `img-src` / `font-src`）
- [ ] 组件库清单：默认 `card / list / table / form / nav / toolbar / empty / modal`（可增删，只是占位模板）
- [ ] 插入占位的落位语义：默认「父元素 + 序号」；是否也要「替换目标元素」（`kind: replace`）
- [ ] 实施范围：一次替换（含技能 / 探针 / 文档），还是先落「只读预览 + 树 + 提示词」，组件库后置
- [ ] 目标版本：默认 v0.44.0（行为反转，非破坏旧数据）

## 10. 实施记录

**实施（2026-11-13，v0.44.0）**

- **host**：`model/sketch.js` 整体重写（页面 HTML 只读 + 旁注原子写 / 两个 digest / 上限 / 符号链接拒绝 / 坏旁注降级）；
  `controller/{handlers,operations}.js` 换成 list / item / saveAnnotations；路由仍是 3 条 exact，写面变成
  `POST /sketches/operations/annotations/save`；错误码用 `SKETCH_ERROR_STATUS` 自述（D42）。
- **client**：删除原契约 / 投影 / 历史 / 编辑 / 差异 / 画布 / 检查器 / 面板 / 帮助（约 6.7k 行），新增
  `model/ui-html.js`（规范 / 预览加固 / 元素树 / 旁注模型）、`model/text-diff.js`、`model/ui-api.js`、
  `viewmodel/use-ui-panel.js`（页面会话 + pending 检查更新）、`view/{ui-panel,ui-preview,ui-tree,ui-inspector,ui-palette}.js`。
  iframe 用 `srcdoc` + `sandbox="allow-same-origin"`（不给 `allow-scripts`）+ 最严 CSP，高亮 / 占位只改运行时 DOM。
- **内容资产**：`project-sketch` → `project-ui`（catalog + 模板适用 + `.agents/` 逐字节副本）；旧技能目录移除。
- **探针**：host §19 与 client §27 按新数据面重写；新增两个 digest 的 409、坏旁注 / 坏 HTML 降级、悬空、树投影、
  预览加固、面板两态与装配断言。
- **文档**：README / roadmap / mainline（INV-5 例外收窄）/ decisions（D46）/ structure / sketches.md /
  changes 索引 / changelog / 台账同变更更新。

**验证**：`pnpm check` 全绿（host 166 / client 205 条断言，条数以脚本输出为准）；`build-modules --check` 全覆盖。

**偏差**：页面目录沿用 `.vibe-studio/sketch/`（提案 §4.1 原写 `.vibe-studio/ui/`）——旧 JSON 与新 HTML 按扩展名
区分、互不干扰，且 INV-5 例外的路径范围不必扩；侧栏选中器用原生 `<select>`（原自定义两级下拉退役），
交互等价、代码量更小。

**遗留（二期候选）**：交互预览（允许脚本的 opaque iframe，无 DOM 标注）、面板内直接插真实结构、
多页导航图（`data-vs-nav` 目前只作为 AI 语义提示）、跨文档拖放的真机兼容性抽查。
