---
status: done               # draft | approved | done | rejected
created: 2026-11-15
approved: 2026-11-15       # 用户「按提案 72 开工」：路径 A / 物理删除 / 零下拉
scope: src/client/capabilities/sketches, src/host/capabilities/sketches, src/client/app.js, scripts/probe-*.mjs, docs
requires: R-76
issue: UI/UX 右栏 tab 顶栏有两个下拉（项目 / 页面），把「打开当前项目的前端页面」变成切换控件；用户要求取消项目选择（跟随会话 cwd）、把「全部页面」升为该 tab 的主页面，并在主页提供删除
---

# 0072 UI/UX 项目主页：跟随会话 cwd、全部页面升为落点、主页删除

> 关联需求：[R-76](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 前序：[0055](0055-html-ui-canvas.md)（HTML 真源 + 旁注，D46）· [0056](0056-rightbar-ui-canvas.md)（右栏 tab，D47）·
> [0057](0057-canvas-full-preview.md) / [0058](0058-canvas-adaptive-layout.md)（预览与自适应摆放）·
> [0065](0065-canvas-notices-in-panel.md)（状态提示住面板）· [0069](0069-canvas-focus-mode.md)（聚焦）

## 1. 背景与问题

用户原话：「现在顶栏设计了两个下拉菜单……仓库选择取消，直接根据当前会话的地址显示对应的项目仓库的内容就行；
然后把全部页面改造成 UI/UX 页面的主页面，在该页面显示当前项目的所有前端设计页面；在主页面添加删除功能。」

现状（有据可查）：

- 顶栏两个下拉：**项目**（仅当 `/projects` 清单非空才渲染，默认跟随 `cwd`，可手选）、**页面**（第一项是「全部页面」）
  ——[ui-canvas.js:128](../../src/client/capabilities/sketches/view/ui-canvas.js#L128-L156)、
  [:154](../../src/client/capabilities/sketches/view/ui-canvas.js#L154)。
- 「全部页面」视图**已经存在**（`UiCanvasList`：文本卡片 + 待处理数 + 结构问题徽标 + 空态 + 复制新建指令），
  但它是「没选页面时的兜底态」而不是落点：没有返回入口，退出页态只能靠页面下拉选「全部页面」
  ——[ui-canvas.js:83](../../src/client/capabilities/sketches/view/ui-canvas.js#L83-L113)。
- 项目解析 = `cwd` 默认 + `manualProject` 覆盖 + `/projects` 清单判 `managed`（未纳管给拦截式空态），
  另有「上次打开页」自动进入——[use-ui-canvas.js:251](../../src/client/capabilities/sketches/viewmodel/use-ui-canvas.js#L251-L308)、
  [:240](../../src/client/capabilities/sketches/viewmodel/use-ui-canvas.js#L240-L245)、
  [:315](../../src/client/capabilities/sketches/viewmodel/use-ui-canvas.js#L315-L337)。
- **没有删除能力**：host 只有 3 条 canonical 路由（list / item / saveAnnotations）
  ——[sketches/index.js:50](../../src/host/capabilities/sketches/index.js#L50-L54)；
  写面明文只覆盖 `.annotations.json`，`<id>.html` 永不写——[sketch.js:478](../../src/host/capabilities/sketches/model/sketch.js#L478)、
  [mainline.md:68](../mainline.md) INV-5 例外段（R-59 / D46）。

问题不是「少了两个控件」，而是**入口语义**错了：UI/UX tab 的默认问题永远是「这个项目现在有哪些前端页面」，
而不是「我刚才在哪个页面、要去哪个项目」。落点错了，每次开卡都要先做一次选择。

## 2. 目标与非目标

- 目标：
  1. 项目**只**由当前会话 `cwd` 决定：不再手选、不再用 `/projects` 清单拦截，`managed` 判定退役；
  2. `tab` 打开即项目**主页**：标题栏（项目名 + 页面数 / 待处理数）+ 全部前端设计页面卡片；
  3. 卡片点开进入页态（既有画布），页态有「← 主页」返回，**两个下拉全部退役**；
  4. 主页可**删除**页面：物理删除 `<id>.html` + 同名 `<id>.annotations.json`，带 `htmlDigest` 乐观并发校验 + 卡内二次确认；
  5. 「新建页面」入口从空态提为主页常驻动作（仍只复制指令，不建文件）。
- 非目标（明确不做）：
  - 不做缩略图 / iframe 预览卡（右栏常 <520px，50 页 × iframe 会卡；见路径 B）；
  - 不做回收站 / 软删除 / 撤销（删除即物理删除，git 可回滚；项目内不新增状态文件）；
  - 不动页面 HTML 的「AI 写、插件只读」方向（唯一新增写面就是删除，见 §6）；
  - 不改右栏 tab 座位与预览 / 元素树 / 标注 / 组件库的任何交互（选座不变，依据
    [../../docs/dsh-ui-render-tree.md](../../docs/dsh-ui-render-tree.md) 的 `sidebar.right.pane.tab` 口径）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 规则单一实现源 | 否 | 删除只做路径安全与 digest 校验，规范语义（ui-html/v1、悬空判定）仍只在 client `ui-html.js` |
| INV-2 双半身单向契约 | 是 | client 只经 canonical 路由（新增 1 条）；host 只用 `node:` 内置（`fs/promises` 已在用） |
| INV-3 永不 crash boot | 是 | 缺 `sessions` / 缺 `cwd` → 主页给空态，不注册失败也不抛；删除失败只 toast，画布其余功能照常 |
| INV-4 零外部运行时依赖 | 否 | 零新增依赖；`lib/` 仍自包含 |
| INV-5 副作用只在用户点击后 | **是（扩一格）** | 新增 R-76 例外：**仅在用户点「删除」并确认后**删 `.vibe-studio/sketch/<id>.html` 与同名 `.annotations.json`；读面仍零写入，不做批量 / 自动清理 |
| INV-6 长任务不阻塞 | 否 | 删除是单文件同步操作，不进 job 队列 |
| INV-7 面板与工具共用 operation 层 | 是 | 删除逻辑只落 host `operations`（面板经路由调用，未来工具可复用同一份） |
| INV-8 文档与代码同变更 | 是 | mainline INV-5 例外 + decisions D58 + structure + sketches.md + README 版本历史 + 台账 |
| INV-9 先提案后代码 | 是 | 本提案即产物 |
| 红线 R-D（后台静默写 / 删用户目录） | 触及边界 | 删除是**用户点击 + 二次确认**后的一次性动作，不做自动清理；取消即不发请求 |

## 4. 实现路径对比

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（采用）主从式单页 + 物理删除** | 新增 `view/ui-home.js`（主页头 + 卡片 + 删除确认）；`ui-canvas.js` 顶栏按态拆 `UiHomeHead` / `UiPageHead`；`use-ui-canvas.js` 精简为 `useUiCanvasCwd`（只读 cwd，删 projects 拉取 / manual / managed / 上次页记忆）；host 新增 `POST /sketches/operations/pages/delete`（`deletePage`，digest 校验） | client 新增 1 文件 / 改 5 文件；host 改 3 文件；探针两端 | 删除扩 INV-5 一格（需登记例外）；`/projects` 依赖退役后「未纳管」提示消失（符合「只看会话目录」的新口径） | 与用户拍板的「取消仓库选择 + 全部页面升主页」逐条对应；**采用** |
| B 缩略图主页 + 回收目录 | 卡片里渲 `srcdoc` iframe 做真实缩略；删除改 `rename` 到 `.vibe-studio/sketch/.trash/<id>-<ts>.html` | client 每页一次 HTML 读取或列表返回摘录；host 多一个目录语义 | 右栏窄，N 页 = N 个 iframe + N 份 HTML 读取；回收目录无清理入口 = 垃圾堆积；还要再写一份「回收目录不参与清单」的约定 | 视觉更直观但成本与残留风险高；**不采用** |
| C 最小改动 | 只去掉项目下拉 + 主页加删除按钮；页面下拉保留；删除退化为「只删旁注」 | 1–2 文件 | 顶栏仍是一排控件、「主页」只是另一套空态；「删除」不改真源，用户预期落空 | 没解决诉求；**不采用** |

## 5. 主页与顶栏设计

页面稿（ui-html/v1，已在画布可看可标注，改这里再改代码）：
[`vibe-studio-uiux-home.html`](../../.vibe-studio/sketch/vibe-studio-uiux-home.html)（主页 · 含卡片与就地二次确认）·
[`vibe-studio-uiux-home--empty.html`](../../.vibe-studio/sketch/vibe-studio-uiux-home--empty.html)（空态）。

主页（`data-vibe-ui-view="home"`，取代原 `list`）：

```
┌─ UI/UX ─────────────────────────────────┐
│ vibe-studio            [刷新] [＋ 新建页面] │
│ 6 个页面 · 3 条待处理 · .vibe-studio/sketch │
├─────────────────────────────────────────┤
│ ┌─────────────────────────────────────┐ │
│ │ 工作台主页                  [删除]  │ │
│ │ vibe-studio-workbench.html          │ │
│ │ 2 条待处理 · 11-15 14:02            │ │
│ └─────────────────────────────────────┘ │
│ ┌─────────────────────────────────────┐ │
│ │ 项目详情                    [删除]  │ │
│ └─────────────────────────────────────┘ │
└─────────────────────────────────────────┘
```

二次确认就地展开（不弹层：右栏窄，弹层会遮住「我刚点的是哪张卡」）：

```
│ 工作台主页          确认删除？        │
│                    [删除] [取消]      │
```

- 卡片字段沿用清单既有四项（标题 / `<id>.html` / 待处理数 / 结构问题徽标），补 `updatedAt`；
  `[删除]` 始终可见（hover 才出现 = 触屏与发现性双输），`aria-label` 带文件名。
- 页态顶栏：`[← 主页] <页面标题>` + 既有的刷新 / 检查更新 / 重新载入 / 发送 / 保存，**零下拉**。
- 空态：沿用「还没有页面」+ 复制新建指令；加载 / 读失败沿用 `ErrorBox`。
- 未纳管 / 无 `cwd`：无 `cwd` 给「这个会话没有工作目录」；有 `cwd` 就直接查（不再读 `vibe-studio.json`）。

## 6. host 契约：删除页面

```
POST <base>/sketches/operations/pages/delete
body: { projectPath, id, htmlDigest }
200 : { id, deleted: { html: true, annotations: boolean } }   // annotations=false = 本来就没有
404 : NOT_FOUND          页面不存在（删前已不在）
409 : SKETCH_STALE       htmlDigest 与磁盘不一致（清单是旧的）→ 主页刷新后重试
400 : INVALID_INPUT      id 非法 / 路径穿越 / 目录或文件是符号链接
```

语义与顺序（`deletePage` 落在 `model/sketch.js`，与既有写面同一处，共用 `pagePathOf` / `assertPageId` /
`inspectWritableDir`）：

1. `assertPageId` + `pagePathOf`（穿越在这里被挡）；目录链 `lstat`：`.vibe-studio` / `sketch` 是符号链接 → 拒绝；
2. `lstat` 页面文件：不存在 → `NOT_FOUND`；符号链接 / 非普通文件 → `INVALID_INPUT`（与读侧口径一致）；
3. 读字节算 digest，与入参不一致 → `SKETCH_STALE`（防止删掉 AI 刚写的新版本）；
4. `rm` 页面文件；再 `rm` 旁注文件（`ENOENT` 视为已没有，不报错；旁注是符号链接 → 跳过并回报 `annotations:false`）；
5. 不做递归删除、不碰 `.vibe-studio/sketch/` 以外的任何路径。

INV-5 例外文本（批准后写进 mainline）：

> **R-76 例外（2026-11-15，D58）**：用户在 UI/UX 主页点「删除」并确认后，插件可删项目内
> `.vibe-studio/sketch/<id>.html` 与同名 `.annotations.json`（仅这两个文件，不收目录、不跟随符号链接，
> 带 `htmlDigest` 乐观并发校验）；其余页面真源仍「永不写」。

## 7. 变更清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/view/ui-home.js` | **新增**：主页视图（项目头 / 计数 / 卡片 / 就地二次确认 / 空态 / 加载 / 错误） |
| `src/client/capabilities/sketches/view/ui-canvas.js` | 删 `UiCanvasList` 与项目下拉；顶栏拆 `UiHomeHead`（用主页自带）与 `UiPageHead`（`← 主页`）；`view: 'home' \| 'page'` |
| `src/client/capabilities/sketches/viewmodel/use-ui-canvas.js` | `useUiCanvasProject` → `useUiCanvasCwd`（只读会话 cwd；删 `projects` 拉取 / `manualProject` / `managed` / `useUiCanvasPageMemory`） |
| `src/client/capabilities/sketches/viewmodel/use-ui-panel.js` | 新增 `deletePage(id)` / `deletingId` / `deleteError`：调 `deleteUiPage` → 成功后刷新清单（在主页无需回页） |
| `src/client/capabilities/sketches/model/ui-api.js` | 新增 `deleteUiPage({ projectPath, id, htmlDigest })` |
| `src/client/capabilities/sketches/constants.js` | `UI_API_SUFFIX.deletePage`；主页 / 删除 / 确认文案；退役 `emptyUnmanaged` |
| `src/client/capabilities/sketches/view/theme.js` | 主页样式（`.vibe-ui-home*`、卡片动作行、确认态、危险按钮色走 `--dsw-alias-state-error-*`） |
| `src/client/capabilities/sketches/seats.js` | `registerUiCanvas(ctx)` 不再收 `fetchProjects` |
| `src/client/app.js` | 座位注册去掉 `fetchProjects` 注入 |
| `src/host/capabilities/sketches/model/sketch.js` | 新增 `deletePage(projectRoot, id, htmlDigest)` |
| `src/host/capabilities/sketches/controller/operations.js` · `handlers.js` · `index.js` | 新 operation + handler + 路由 `POST /operations/pages/delete`（descriptor.version 2 → 3） |
| `scripts/probe-host.mjs` | 删除成功 / digest 不一致 409 / 缺页 404 / 符号链接拒绝 / 路径穿越 400 / 旁注一并删 |
| `scripts/probe-client.mjs` | 主页卡片与删除二次确认 / 页态返回 / 无下拉断言 / 未纳管空态退役 / 类名与样式仍对齐 |
| `scripts/build-client.mjs` | `SOURCES` 加 `capabilities/sketches/view/ui-home.js` |
| `docs/structure.md` · `docs/sketches.md` · `docs/mainline.md` · `docs/decisions.md` · `README.md` · `docs/modules/index.json` · `docs/roadmap.md` · `docs/changes/README.md` | 结构 / 交互 / INV-5 例外 / D58 / 版本历史 / 台账 / 需求状态 |

## 8. 行为变化

- tab 打开即主页（不再自动进入上次打开的页面）；顶栏零下拉；跨页切换 = 回主页点卡片。
- 项目跟随会话 `cwd`，不可手选；非纳管目录也能直接看 `.vibe-studio/sketch`。
- 主页可删除页面（HTML + 旁注）；删除后清单即时刷新，页态若正开在该页（理论不可达）回主页。
- 读面口径不变：清单 / 单页 / 旁注仍只读；保存旁注协议（两个 digest）不变。

## 9. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 误删（用户点了确认但其实不想删） | 页面消失 | 物理删除 + git 可回滚；README / 提案写明「删除不进回收站」 |
| digest 竞态：校验通过后、`rm` 前 AI 又写了新版本 | 新版本被删 | 窗口极小；清单卡片显示 `updatedAt`，用户点删除前看到的版本即校验版本；接受并记录 |
| `/projects` 依赖退役 | 「未纳管」提示消失；`fetchProjects` 注入点减少 | 单点删除，恢复即回滚（`registerUiCanvas` 重新收注入） |
| 主页卡片与页态样式互相影响（同一份 CSS 块） | 画面串味 | 主页类名前缀独立 `.vibe-ui-home*`；探针断言类名-样式一一对应（既有规则） |

## 10. 验证（可判定）

1. `node scripts/build-client.mjs` + `node --check lib/client.js` 通过；
2. `node scripts/probe-host.mjs`：新增删除用例全绿（成功 / 409 / 404 / 符号链接 / 穿越 / 旁注一并删）；
3. `node scripts/probe-client.mjs`：`data-vibe-ui-project-select` / `data-vibe-ui-page-select` / `unmanaged` 空态**不再出现**；
   主页卡片点开进页态、页态「← 主页」可回、删除需两次点击且第二次发请求；
4. `pnpm check` 全绿（含 `check-docs` 的提案状态与体量棘轮）；
5. 实机（重启该 profile 的 GUI 后）：在本仓任一子目录开会话 → 右栏 UI/UX 直接显示主页与 6 个页面卡片 →
   点开一页 → 「← 主页」返回 → 删掉一页（二次确认）→ 文件与旁注在磁盘上消失、清单同步。

## 11. 需要你拍板（已拍板）

- 实现路径：**A 主从式单页**（2026-11-15 用户选定）。
- 删除语义：**物理删除 HTML + 同名旁注**，带 digest 校验与就地二次确认（2026-11-15 用户选定）。
- 顶栏：**两个下拉全部退役**，页态用「← 主页」返回（2026-11-15 用户选定）。
- 默认取舍（未反对即生效）：未纳管目录不再拦截（退役 `/projects` 依赖）；「上次打开页」记忆退役（主页才是落点）。

## 12. 实施记录

**实际改动（与 §7 清单一致，无范围外改动）**

- host：`model/sketch.js` 增 `deletePage(projectRoot, id, htmlDigest)`；`controller/operations.js` / `handlers.js` 各加一条；
  `index.js` 注册 `POST /operations/pages/delete`，`descriptor.version` 2 → 3。
- client：新增 `view/ui-home.js`（项目头 + 卡片 + 两步确认，**零 hooks**）；`view/ui-canvas.js` 删 `UiCanvasList` / `UiCanvasPageCard`
  与旧 head，页态顶栏改 `UiPageHead`（`← 主页`），`data-vibe-ui-view` = `home | page`；`viewmodel/use-ui-canvas.js`
  改为 `useUiCanvasCwd`（只读 cwd，删 projects 拉取 / manual / managed / 上次页记忆）；`viewmodel/use-ui-panel.js`
  加 `confirmingId` / `askDelete` / `cancelDelete` / `deletePage`；`model/ui-api.js` 加 `deleteUiPage`；`constants.js`
  加 `UI_API_SUFFIX.deletePage` 与主页 / 删除文案（退役 `emptyUnmanaged`）；`view/theme.js` 换主页样式块；
  `seats.js` / `app.js` 不再注入 `fetchProjects`。
- 探针：client 27.9 / 27.9.1 / 27.10 / 27.11 / 27.12 / toast 节随新结构改写；host 第 1 节路由 24 → 25、第 19 节新增删除用例。
- 文档：`mainline.md` INV-5 例外（R-76）、`decisions.md` D58、`structure.md`、`sketches.md`、`README.md` 横幅 + 版本历史、
  `docs/changelog.md`、`docs/modules/index.json` + 本仓 `.vibe-studio/modules.json`、roadmap / 存档 / 本索引。

**验证**

- `node scripts/probe-client.mjs` → 通过（含主页两步删除、← 主页返回、删除走 POST 并刷新清单、未纳管不再拦截）；
- `node scripts/probe-host.mjs` → 通过（含 409 / 400 / 404、旁注一并删、不动同目录其它文件、符号链接与链接目录拒绝）；
- `node scripts/build-client.mjs` + `node --check lib/client.js`、`pnpm check` 全绿；
- 实机：**待用户重启该 profile 的 GUI 后确认**（本机未重启 DSH）。

**偏差与遗留**

- 确认态原打算放 View 的 `useState`，实测探针的假 runtime 里两个视图的 hooks 数量不同会串槽（UiPreview 读不到自己的 state），
  改为放 ViewModel（`confirmingId`）——主页 View 因此零 hooks，顺带更符合 MVVM。
- 删除时旁注若为符号链接 / 非普通文件：跳过并回报 `annotations: false`（页面已删，不把结果变失败）；旁注删除失败同理。
  这是提案 §6 的既定口径，不是新偏差。
- 删掉页面后若正好停在那一页（理论不可达，删除入口只在主页）：`deletePage` 顺手 `setPageId('')` 回主页。
