---
status: done           # draft | approved | done | rejected（2026-11-25 实施并重写 3 屏）
created: 2026-11-25
approved: 2026-11-25   # 用户批准后填写
scope: src/host/capabilities/sketches, src/client/capabilities/sketches, src/assets/skills/project-ui, docs
requires: R-100
summary: UI 页面稿改为「一屏一文件」：变体用 data-vs-variant 条件区域，覆盖层用原生 dialog，画布加场景栏
issue: 弹窗 / 状态 / 视角稿各自成页，关系靠 -- 后缀，改宿主要同步多份，页数与旁注随状态线性增长
---

# 0099 UI 页面稿单文件多场景：屏幕 + 变体 + 覆盖层

> 并行分支纪律（v0.68.0）：分支只写本提案与分片，不改 `README` / `package.json` / `roadmap` / 索引 / 台账 index；
> 版本条目写成 `docs/changelog/pending-<slug>.md`，由合并点的 `node scripts/integrate.mjs` 分配版本号。

> 关联需求：[R-100](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 调研稿：[ui-artifact-model.md](../ui-artifact-model.md) · 现有契约：[sketches.md](../sketches.md)
> 相关决策：D46（数据形态）/ D58（删除）/ D79（目录分级）/ D84（自适应排版）/ D87（双运行时）

**选路记录（2026-11-25）**：用户在 A（清单元数据）/ B（命名约定）/ C（单文件多场景）中选 **C**，
并明确「直接 C」；随后批准 **C1 + O1** 并按 §7.3 波次迁移（先格式 / 查看器 + 工作台弹层，`uiux-home` 与零散状态下一轮）。
场景栏位置按推荐：页态头一行 + 沉浸态底部状态条各一个入口。

## 1. 背景与问题

调研稿 [ui-artifact-model.md](../ui-artifact-model.md) 已确认：现在的乱不是页面数量，而是**一条 `--` 后缀与
一棵 `parents` 树同时承担了屏幕、变体、覆盖层、机制稿四种关系**；「状态」一词又同时指落地状态、界面状态与查看方式。
具体表现：

- **弹层是整页稿**：`vibe-studio-workbench--new.html` 自己画遮罩与假宿主背景，文件头写明「背景页是 workbench」；
  宿主顶栏 / 背景被复制，改一次宿主就要改所有弹层。
- **状态各写一份**：`--empty`、`--conflict`、`--status-filter` 都是独立文件，各自的旁注 / digest / 删除协议也独立；
  `--status` 在三个页面里表达三种不同东西。
- **机制稿混在产品树**：`canvas-focus`、`canvas-immersive-workspace` 等是画布说明，却和产品屏并列。
- **查看方式像内容**：聚焦 / 沉浸 / 交互 / 演示是查看器状态，却各自有说明稿与入口，用户自然觉得「视图也混在一起」。

外部工具（Figma / Penpot / Sketch / Storybook）的共同做法是：**屏幕留在画板上，状态进属性 / 条件，
覆盖层是交互层，查看器只切视图**。本项目选 C 就是把这个模型落到 `ui-html/v1`：
**一屏一份 HTML，状态是同一份 HTML 里的条件区域，弹层是同一份 HTML 里的原生 `<dialog>`**。

影响面：client `sketches` 的模型 / 视图 / ViewModel、host 清单读面、`project-ui` 技能与文档；
不改页面 id、旁注 `page`、`data-vs-nav` 语义、保存 / 删除协议。

## 2. 目标与非目标

### 2.1 目标

1. **一屏一文件**：新建 / 改版不再为「空态 / 错误态 / 弹窗」各建一份 HTML；变体与覆盖层都写在屏幕文件里。
2. **变体 = 条件区域**：用 `data-vs-variant="state=empty"` 标注同一屏的不同呈现；画布切换场景时只改运行时 DOM，
   不重载页面、不写文件。
3. **覆盖层 = 原生 `<dialog>`**：用 `data-vs-overlay` 声明、`data-vs-opens` 标触发元素；画布调用 `showModal()`
   盖在当前屏上，不再复制宿主背景。
4. **场景栏**：页态头（沉浸态在状态条）多一行「屏幕 / 变体 / 覆盖层」控制；切换只改内存，切页 / 重开 tab 清空。
5. **旁注仍一屏一份**：`<screen>.annotations.json` 覆盖该屏全部变体与覆盖层；目标在隐藏场景时，
   标注面板显示「所在场景」并可一键切过去。
6. **旧页面零破坏**：没有 `data-vs-variant` / `data-vs-overlay` 的页面行为完全不变；旧的分状态文件继续可读，
   由迁移分批吸收，插件不自动改 HTML、不自动合并旁注。
7. **主页读得出规模**：清单额外回变体数 / 覆盖层数，主页卡片显示「N 态 · M 层」；不新增路由、不改 `parents` / `statuses`。

### 2.2 非目标

- **不做自由画布 / 图层 / 坐标设计器**：仍是真实 HTML + CSS。
- **不做自动迁移**：不把旧 `--empty` / `--new` 文件自动合并进屏幕，也不自动搬旁注；迁移由项目内 AI / 用户按清单做。
- **不做多级覆盖层 / 覆盖层返回栈**：v1 一次只开一个覆盖层，关闭回屏幕；嵌套 `dialog` 不支持。
- **不做按变体的旁注 digest**：仍是一页一个 `baseHtmlDigest`；任何变体改动都会让该页旁注显示「可能过期」。
- **不把查看方式做成新页面 / 新视图**：场景栏是内容控制，不是第四种画布视图。
- **不迁移 `canvas-*` 机制稿**：它们是画布说明，不是产品屏幕；仍按普通页面存在。
- **不改** `parents` / `statuses` / `data-vs-nav` / 保存 / 删除 / 发送协议；不改 `ui-html/v1` 的既有硬规则（单文件、内联样式、CSP）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是 | 场景解析 / 匹配 / 校验只在 client `model/scene.js` 一处；host 只做计数；文档与技能只做投影。 |
| INV-2 双半身单向契约 | 是 | client 只经既有 `GET /sketches` 读清单与页面；host 只读文件、只加计数字段，不碰 DOM。 |
| INV-3 永不 crash boot | 是 | 缺场景属性 = 普通页；坏变体 / 坏覆盖层只给页面问题码，页面照常可读可标注；`showModal` 缺失时降级提示。 |
| INV-4 零外部运行时依赖 | 否 | 只用原生 `<dialog>` / DOM API；不新增依赖。 |
| INV-5 副作用只在用户点击后 | 否（不新增写面） | 场景切换 / 打开覆盖层只改 iframe 运行时 DOM；保存仍只写旁注，HTML 永不写。 |
| INV-6 长任务不阻塞 | 否 | 只多解析同一个 HTML 里的属性，不开 job。 |
| INV-7 面板与工具共用 operation 层 | 否 | 不新增 operation / 路由；清单只是多两个计数字段。 |
| INV-8 文档与代码同变更 | 是 | 同步 `docs/sketches.md`、`project-ui` 技能、`structure.md`、探针、README 与决策表。 |
| INV-9 先提案后代码 | 是 | 本提案即产物；status = draft，等你批准。 |
| 红线 R-A ~ R-J | 无 | 不新增依赖、不自行重启、不把需求状态写进 README。 |
| D46 / D58 id 稳定 | 是 | 屏幕文件名不变；变体 / 覆盖层不产生新页面 id，旁注 `page` 不变。 |
| D79 `parents` 只读 | 是 | 仍由 `index.json` 表达屏幕层级；C 不新增清单字段。 |
| D87 双运行时 | 是 | 场景切换只在标注运行时由父页面做；演示运行时由页面脚本自己管，父页面不注入。 |

## 4. 实现路径调研（C 内部的两个子选择）

### 4.1 变体怎么表达

| 路径 | 做法 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **C1 条件区域（推荐）** | 屏幕基础结构只写一份；用 `<section data-vs-variant="state=empty">` 标出某个场景才显示的区域；画布按当前场景加 `data-vibe-ui-scene-hidden` 隐藏不匹配的区域。 | client `scene.js` + 预览 DOM + 场景栏；页面作者只写差异区域。 | 作者要理解「基础 + 条件区域」；一个区域可挂多个轴，组合要克制。 | **推荐**：不复制宿主 chrome，文件最小，最贴近 Figma 的「同一屏换状态」。 |
| C2 整页变体 | 每个变体是一整段 `<section data-vs-variant="state=empty">`，包含自己的顶栏 / 内容；画布一次只显示一段。 | 同上；渲染更简单。 | 宿主 chrome 在每个变体重复，文件大、改宿主全改；与旧的多份稿问题相同，只是装进一个文件。 | 备选：只适合「整屏重画」的极端状态。 |
| C3 `<template>` 克隆 | 变体放 `<template data-vs-variant>`，画布克隆到容器。 | 同上 + 模板克隆 / 事件清理。 | 隐藏内容的 `data-vs-id` 不在活 DOM；旁注目标解析、树、聚焦都要两套；模板里的 id 可重复但旁注无法区分。 | 不推荐。 |

### 4.2 覆盖层怎么表达

| 路径 | 做法 | 代价与风险 | 结论 |
|---|---|---|---|
| **O1 原生 `<dialog>`（推荐）** | `<dialog data-vs-overlay="new-project">`；画布 `showModal()` / `close()`，`::backdrop` 由页面 CSS 控制；ESC / 点遮罩可关。 | 需要浏览器支持 `<dialog>`（目标 Web GUI 均支持）；`showModal` 在 iframe 里要验证滚动 / 焦点。 | **推荐**：真正的顶层、焦点陷阱、遮罩与关闭语义都是原生的。 |
| O2 绝对定位 `<section>` | 自己画 z-index / 遮罩 / 焦点。 | 要重造焦点与滚动锁；遮罩容易盖住画布 chrome；与「不写绝对定位 hack」冲突。 | 不推荐。 |
| O3 覆盖层另存页面 | 保持现状。 | 宿主背景重复、触发关系丢失；就是本次要解决的问题。 | 拒绝。 |

### 4.3 推荐组合

**C1 + O1**：一屏一份 HTML；变体是条件区域；覆盖层是 `<dialog>`；画布加场景栏。
C2 只作为个别「整屏重画」页面的写法保留（同一个属性，不需要第二套实现）。

## 5. 格式契约（`ui-html/v1` 的可选扩展）

### 5.1 页面骨架

```html
<!doctype html>
<html lang="zh-CN" data-vs-ratio="16:9">
<head>
  <meta charset="utf-8">
  <title>Vibe Studio · 工作台</title>
  <style>/* 真实布局；覆盖层遮罩写 dialog::backdrop */</style>
</head>
<body>
  <main data-vs-id="workbench">
    <button data-vs-id="btn-new" data-vs-opens="new-project">新建项目</button>
    <section data-vs-id="list" data-vs-variant="state=default">…列表…</section>
    <section data-vs-id="empty" data-vs-variant="state=empty">…空态…</section>
    <section data-vs-id="error" data-vs-variant="state=error">…错误态…</section>
  </main>
  <dialog data-vs-overlay="new-project" data-vs-overlay-title="新建项目">…弹层内容…</dialog>
</body>
</html>
```

- 一屏一份 HTML；基础结构（顶栏 / 导航 / 页面框）只写一份。
- 变体区域只写「这个场景与默认不同的部分」；默认内容标 `state=default`，切到空态时隐藏。
- 覆盖层写在 `<body>` 下，推荐直接子元素；不写 `open` 属性，由画布打开。
- `data-vs-id` 在**整份文件内**唯一（含所有变体与覆盖层）；这是旁注能定位的唯一坐标。

### 5.2 新增可选属性

| 属性 | 放在哪 | 含义 |
|---|---|---|
| `data-vs-variant="state=empty"` | 任意元素 | 该元素只在场景匹配时显示；多个轴用空格分隔，如 `state=empty layout=narrow`。轴 / 值都是 kebab-case；`default` 保留。 |
| `data-vs-variant-label="空态"` | 与 `data-vs-variant` 同一元素，可选 | 场景栏的显示名；同一个 `轴=值` 取第一处声明。 |
| `data-vs-overlay="new-project"` | 必须是 `<dialog>` | 覆盖层 id（页面内唯一，kebab-case）；画布据此打开。 |
| `data-vs-overlay-title="新建项目"` | 同上，可选 | 场景栏 / 面包屑标题；缺省回退 `aria-label` → 第一个标题 → id。 |
| `data-vs-opens="new-project"` | 触发元素（按钮 / 链接 / 卡片） | 点它应打开哪个覆盖层；标注态只选中并在选中卡给「打开覆盖层」，交互态直接打开。 |
| `data-vs-overlay-dismiss="scrim esc"` | `<dialog>`，可选 | 允许的关闭方式；缺省 `scrim esc`。`explicit` 表示只能点关闭按钮。 |

不新增 `data-vs-screen`：**一份文件就是一块屏幕**，文件名仍是页面 id。

### 5.3 场景语义

- **轴与默认值**：每个轴隐含 `default`；页面初始场景 = 所有轴取 `default`。没有声明 `default` 区域时，未标变体的基础内容照常显示。
- **匹配规则**：元素上的每一对 `轴=值` 都要与当前场景一致才显示；不一致的加 `data-vibe-ui-scene-hidden`（运行时属性，不写文件），
  画布注入 `[data-vibe-ui-scene-hidden]{display:none!important}`。
- **多轴**：v1 最多 3 个轴、每轴最多 12 个值；超过只报页面问题码，按已识别部分工作。轴建议只用 `state` / `layout` / `view`。
- **推荐状态值**：`default` / `loading` / `empty` / `partial` / `error`；项目特有值如 `no-results` / `conflict` 也可，但不要为每个组合新建页面。
- **根属性**：画布同时在 iframe 的 `<html>` 上写 `data-vibe-ui-scene-state="empty"` 等，页面 CSS 可选用它做整屏微调；
  不写也不影响切换。
- **不写脚本**：场景切换必须只靠属性 + CSS；页面脚本只能在演示运行时做额外交互。

### 5.4 覆盖层语义

- **打开**：画布在标注 / 交互运行时对目标 `<dialog>` 调 `showModal()`；不依赖页面脚本。
- **关闭**：`close()`；`Esc` 与点遮罩按 `data-vs-overlay-dismiss` 处理；关闭后回到屏幕，场景不变。
- **一次一层**：v1 只允许一个覆盖层打开；覆盖层里的 `data-vs-opens` 不生效（页面问题码 `NESTED_OVERLAY`）。
- **触发关系**：`data-vs-opens` 必须指向本页存在的覆盖层；缺失给 `ORPHAN_OPENS`，不阻断页面。
- **演示运行时**：覆盖层交给页面脚本自己管；画布不调用 `showModal`、不显示场景栏的覆盖层入口，避免和页面脚本抢控制。
- **导航**：覆盖层里的 `data-vs-nav` 仍可跳页；跳转前先关闭覆盖层，不保留覆盖层历史。

### 5.5 页面问题码（不阻断保存）

| code | 级别 | 含义 |
|---|---|---|
| `BAD_VARIANT` | 提示 | `data-vs-variant` 不是 `轴=值`、kebab-case 不合法、轴 / 值超限 |
| `DUP_OVERLAY` | 错误 | 同一页里覆盖层 id 重复 |
| `OVERLAY_NOT_DIALOG` | 错误 | `data-vs-overlay` 写在非 `<dialog>` 上，画布不会打开 |
| `ORPHAN_OPENS` | 提示 | `data-vs-opens` 指向不存在的覆盖层 |
| `NESTED_OVERLAY` | 提示 | 覆盖层里又写了 `data-vs-opens`，v1 不支持 |

### 5.6 旁注

- 仍是一屏一份 `<screen>.annotations.json`；`page` = 屏幕 id，`items[].target` 仍是 `data-vs-id`，**不加变体字段**。
- 目标在隐藏变体 / 未打开的覆盖层里也算存在（悬空判定扫整份 HTML）；画布在标注面板标「所在场景：空态 / 覆盖层：新建项目」，
  点一下切过去并选中。
- `baseHtmlDigest` 仍是整页摘要：任一变体改动都会让该页旁注提示「可能过期」，这是 C 的已知代价（见 §10）。
- 保存 / 冲突 / 删除协议一字不改。

## 6. 查看器行为

### 6.1 场景栏

- 页态头多一行 `场景`：`默认 / 空态 / 错误`（每个轴一组）+ `屏幕 / 覆盖层：新建项目`；沉浸态收进底部状态条。
- 只有存在变体或覆盖层时才出现；普通页零变化。
- 切换只改内存：`pageId -> { axes, overlay }`；切页 / 重开 tab / 换项目清空。
- 切换场景不重载 iframe；页面高度、预览框、聚焦范围重新量一次。

### 6.2 元素树与选中

- 元素树只显示**当前场景 + 当前打开的覆盖层**；隐藏区域不出现（避免树上出现看不见的节点）。
- 切场景时：选中元素若仍可见就保留，否则清空；聚焦自动退出（与 R-73「切页 / 重载退出聚焦」同口径）。
- 标注面板里的条目若目标在当前隐藏场景：标「空态 / 错误 / 覆盖层」场景徽标，点击切场景并选中。

### 6.3 覆盖层

- 场景栏选覆盖层 = 打开；选「屏幕」= 关闭。
- 标注态点 `data-vs-opens` 元素只选中，选中卡多一行「打开覆盖层：新建项目」。
- 交互态点 `data-vs-opens` 直接打开；覆盖层里的 `data-vs-nav` 可跳转；`Esc` 先关覆盖层，再退交互。
- 覆盖层打开时，元素树 / 选中 / 聚焦都作用在覆盖层内；关闭后回到屏幕，原选中若仍可见则恢复。

### 6.4 与其他查看方式的关系

- **不做第四种视图**：场景栏是内容控制，与四态摆放 / 沉浸 / 交互 / 演示并列但不互斥。
- **聚焦**：场景切换或覆盖层开关时退出聚焦，避免裁剪窗口对着已隐藏的元素。
- **交互**：场景栏仍可用；`data-vs-opens` 优先于 `data-vs-nav`；没有覆盖层目标时按普通元素处理。
- **演示**：场景栏禁用并给一句「演示运行时由页面脚本控制」；画布不注入隐藏属性、不调 `showModal`。
- **Esc 分层**：演示 → 覆盖层 → 工具面板 → 沉浸 → 交互 → 排版菜单 → 浮动标注框 → 聚焦（覆盖层插在演示之后）。

## 7. 迁移

### 7.1 兼容

- 没有新属性的页面 = 普通页，行为与 v0.92.0 完全一致；旧 `--empty` / `--new` 文件继续可读、可标注、可保存。
- 新页面先用 C1；旧页面按家族分批迁移，不要求一次改完。

### 7.2 迁移配方（AI / 用户手工，插件不做）

1. 先处理这一族旧页的 `open` 旁注；`done` 条目可随旧页删除。
2. 选宿主屏文件，把旧状态页的差异部分改成 `data-vs-variant` 条件区域；旧弹层内容改成 `<dialog>`，触发元素补 `data-vs-opens`。
3. 检查 `data-vs-id` 全文件唯一；冲突的 id 重命名（旧旁注会悬空，先处理完再改）。
4. 在画布里逐场景验收；把旧页 `statuses` 改成 `obsolete`，确认不再需要后由用户删除。

### 7.3 建议的迁移波次

| 波次 | 范围 | 理由 |
|---|---|---|
| 1 | 工作台的创建 / 纳管 / 项目详情 / 设置 / 任务等弹层 | 收益最大：一次去掉重复宿主背景，触发关系显式化 |
| 2 | `vibe-studio-uiux-home` 的空态 / 状态视图 | 把 `--status` 多义词收敛成 `view=status` 等轴 |
| 3 | 任务详情 `--conflict` 等零散状态 | 量小，按需合并 |
| 不迁移 | `canvas-*` / `rightbar-ui` 机制稿 | 它们是画布说明，不是产品屏；继续独立存在 |

### 7.4 旁注

- **不自动合并**：插件没有「把 A 页旁注搬到 B 页」的写面；C1 迁移前先清 `open` 条目，旧 `done` 条目随旧页删除。
- 迁移后新屏的旁注文件从零开始；如果旧页还有未处理提示词，先处理再迁，避免丢失。

## 8. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/model/scene.js`（新） | 纯函数：解析 `data-vs-variant` / `data-vs-overlay` / `data-vs-opens`，场景匹配、轴 / 值归集、`id -> 场景` 反查、校验码。 |
| `src/client/capabilities/sketches/model/ui-html.js` | 元素树跳过隐藏场景与未打开 dialog；新增问题码；`data-vs-id` 唯一性仍扫全文件。 |
| `src/client/capabilities/sketches/view/ui-preview.js` | 应用场景（根属性 + 隐藏属性）、`showModal` / `close`、遮罩 / Esc、量测与重载；演示态不注入。 |
| `src/client/capabilities/sketches/viewmodel/use-ui-canvas.js` | 场景内存（页面 id → 轴 / 覆盖层）、切换 / 清理、聚焦退出、Esc 层次。 |
| `src/client/capabilities/sketches/viewmodel/use-ui-panel.js` | 选中与隐藏场景的协调、旁注「所在场景」反查、发送给会话带当前场景。 |
| `src/client/capabilities/sketches/view/ui-canvas.js` | 场景栏、覆盖层面包屑、「打开覆盖层」动作、沉浸状态条入口。 |
| `src/client/capabilities/sketches/view/ui-home.js` | 卡片显示「N 态 · M 层」（清单有计数字段时）。 |
| `src/client/capabilities/sketches/view/theme.js` | 场景栏 / 覆盖层徽标 / 遮罩提示的样式，只用宿主令牌。 |
| `src/client/capabilities/sketches/constants.js` | 场景 / 覆盖层文案、问题码提示、演示禁用说明。 |
| `src/client/capabilities/sketches/model/session-message.js` | 发送给会话的摘要带「当前场景 / 覆盖层」。 |
| `src/host/capabilities/sketches/model/sketch.js` | `listPages` 从 HTML 统计变体 / 覆盖层数量，清单条目加 `scene`；不改路由、不改 index。 |
| `scripts/build-client.mjs` | `SOURCES` 登记 `scene.js`；重拼 `lib/client.js`。 |
| `scripts/probe-host.mjs` | 断言：有 / 无变体与覆盖层时的计数；坏 HTML 返回 0；旧页面零变化。 |
| `scripts/probe-client.mjs` | 断言：场景解析 / 匹配 / 默认值 / 多轴 / 校验码；树跳过隐藏；旁注场景反查；演示态不注入。 |
| `src/assets/skills/project-ui/SKILL.md` + `references/format.md` | 改「一页一个文件，状态各写一份」为「一屏一份文件，变体条件区域，覆盖层 dialog」；补迁移配方。 |
| `docs/sketches.md` | §3 格式表、§5 手势、§6 协作回路、§8 非目标同步；明确旧文件仍兼容。 |
| `docs/structure.md` | client sketches model 增加 `scene.js`；host 清单多计数字段。 |
| `docs/decisions.md` | 批准后追加一条：单文件多场景（C1 + O1）与「屏幕 / 变体 / 覆盖层」口径。 |
| `docs/modules/units/*.json` | 新文件登记、`whenToUse` / `exports` / `keywords` 更新。 |
| `README.md` / `docs/roadmap.md` / `docs/changes/README.md` / `docs/changelog/pending-*.md` | 版本历史、需求状态、提案索引按合并点纪律更新。 |

## 9. 行为变化

- 新建页面默认写一屏一份；`--empty` / `--new` 不再是新代码的推荐命名。
- 有变体 / 覆盖层的页面多一行场景栏；普通页零变化。
- 标注面板可显示「所在场景」，点击切场景；元素树只显示当前场景。
- 覆盖层打开不再换页；`Esc` 先关覆盖层。
- 主页卡片可显示变体 / 覆盖层数量。
- 旁注仍一屏一份，但页面任意变体改动都会让整页旁注「可能过期」。

## 10. 风险与回滚

| 风险 | 影响 | 回滚 / 缓解 |
|---|---|---|
| 整页 digest 粒度变粗 | 改一个变体就让全页旁注过期，用户可能要重新载入 | 文档写明；迁移前先清 open；后续可评估按场景摘要 |
| 单文件变大 | 变体 / 覆盖层多时接近 512 KB 上限 | 超限就按「不同用户目的」拆屏，不按状态拆；页面问题码提示 |
| AI 改一个变体时误改另一个 | 结构互相影响 | 条件区域边界 + 唯一 id + 迁移配方；改前先读整份文件 |
| 旧旁注无法自动搬 | 迁移后旧提示词留在旧文件 | 迁移前先处理 open；旧页标 obsolete 不立即删 |
| `<dialog>` / `showModal` 在 iframe 内的焦点 / 滚动差异 | 覆盖层体验不一致 | 目标 Web GUI 均支持；探针 + 实机验收；缺 API 时降级为页面内提示 |
| 场景栏成为第三套导航 | 用户又觉得多了个东西 | 只在有变体 / 覆盖层时出现；文案用「场景」不用「视图」；不新增 Esc 层 |
| host 计数与真实 DOM 漂移 | 主页数字不准 | 只做展示；以画布实际解析为准；坏 HTML 返回 0 |

回滚：新属性全是可选的，移除场景栏与预览注入即可回到 v0.92.0 行为；旧文件与旁注格式未变。

## 11. 验证

**自动化**：

- `pnpm check`：build-client + 语法 + 双探针 + 文档闸门 + 台账。
- host 探针：清单计数（有 / 无 / 坏 HTML / 旧页）；页面读取不受影响。
- client 探针：场景解析与匹配（单轴 / 多轴 / default / 坏值超限）、覆盖层 id / opens / dismiss 校验、
  树跳过隐藏与关闭 dialog、旁注场景反查、演示态不注入、旧页无场景栏。

**手动**：

1. 把 `vibe-studio-workbench` 改成含 1 个变体 + 1 个覆盖层的页面；打开画布，切空态 / 打开新建项目 / `Esc` 关闭 / 再切回默认。
2. 在空态里选中元素写提示词并保存；切回默认，确认标注面板显示「空态」并可点回。
3. 交互态点 `data-vs-opens` 打开覆盖层；覆盖层里点 `data-vs-nav` 跳页；确认先关覆盖层再跳。
4. 演示态确认场景栏禁用、页面脚本仍能自己开关 `<dialog>`。
5. 打开一张旧页面，确认无场景栏、元素树 / 旁注 / 保存与 v0.92.0 一致。
6. 在窄栏（P 态）与沉浸态各走一遍，确认场景栏不挤压页面、`Esc` 顺序正确。

**验收标准**：新格式页面能在一个文件里切换至少 2 个变体、打开 / 关闭至少 1 个覆盖层；
旧页面零回归；旁注保存 / 悬空 / 冲突 / 删除协议不变；`pnpm check` 全绿。

## 12. 需要你拍板

- [x] **按 C1 + O1 批准**（条件区域 + 原生 dialog）；C2 只作为个别页面的写法保留。
- [x] **迁移节奏**：先实现格式 / 查看器，再按 §7.3 波次迁移（先格式 + 工作台波次，`uiux-home` 与零散状态下一轮）。
- [x] **场景栏位置**：页态头一行 + 沉浸状态条两处都有入口。

## 13. 实施记录

**2026-11-25（核心格式 + 查看器）**

- 已落地：`model/scene.js`（解析 / 匹配 / 归一 / 反查 / 问题码）、`ui-html.js`（树按场景投影、问题码并入）、
  `ui-preview.js`（隐藏属性 / 根属性 / `showModal` / 关闭同步 / 覆盖层触发）、`use-ui-canvas.js`（场景内存 + Esc 层）、
  `use-ui-panel.js`（`sceneInfo` + 发送带场景）、`ui-canvas.js`（场景栏 / 沉浸状态条 / 覆盖层入口）、
  `ui-inspector.js`（「打开覆盖层」/「所在场景」徽标）、`ui-home.js`（「N 态 · M 层」）、`theme.js` / `constants.js`、
  `session-message.js`；host `sketch.js` 的 `sceneOfHtml` + 清单 `scene` 字段；双探针、台账、技能、文档同步。
- 验证：`pnpm check` 全绿（client 264 / host 236 项断言）；旧页面零回归；场景切换不写文件。
- 偏差：**工作台弹层与 `uiux-home` 变体的实际合并尚未开始**（本次只落格式 / 查看器）。它们各自带一套样式与
  `data-vs-id`，合并要先做样式作用域与 id 重命名，单独一轮更安全；配方已写进 `docs/sketches.md` §9 与
  `project-ui` 的 §7。旧页保持可读，不自动迁移、不自动搬旁注。
- 遗留：按 §7.3 波次 1 合并 `vibe-studio-workbench--new` / `--adopt` / `--project*` / `--taskboard` 等弹层；
  合并后把旧页 `statuses` 改 `obsolete`，确认后由用户删除。

**2026-11-25 晚（旧页清除 + 三屏重写）**

- 用户指令：「直接清除旧页面，依据现有前端按新规则重写」。删除 49 个旧文件（旧 HTML + 同名 `annotations` / `notes`），
  重写 3 屏：`vibe-studio-workbench`（主页 + 空态 + 9 个 `<dialog>` 弹层，6 个场景值）、
  `vibe-studio-uiux-home`（目录 / 状态 / 待实现 / 已失效 / 空态，1 个待处理弹层）、
  `rightbar-ui`（标注 / 演示 / 聚焦 / 沉浸 / 说明 / 排版 6 种模式）。
- `index.json`：`parents` 只留 `rightbar-ui → vibe-studio-uiux-home`，3 页 `aligned`；旧 v3 JSON 两份保留。
- 三份 `notes.json` 重写（承旧稿的数据口径 / 聚焦 / 排版 / 双运行时等结论）。
- 验证：`uiSceneOf` 解析三份稿 0 issue；`data-vs-id` 492 / 120 / 292 全唯一；`data-vs-opens` 目标全存在；
  chromium 逐场景截图（工作台默认 / 空态 / 新建 / 任务冲突 / 设置技能、主页目录 / 状态 / 待实现、画布默认 / 聚焦 / 演示）。
- 偏差：① 项目设置 Tab 从实现的四档收成 基本 / 技能 / MCP（稿面代表）；② v1 只允许一层弹层，
  功能图 / 设置 / 纳管的入口画在「全部项目」区头（真实入口在项目详情内）；③ 演示运行时场景栏按实现改为只读禁用；
  ④ 拖动态与插件配置页不再单独成页。
