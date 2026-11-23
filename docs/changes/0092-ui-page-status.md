---
status: done
created: 2026-11-23
approved: 2026-11-23
scope: src/host/capabilities/sketches, src/client/capabilities/sketches, src/assets/skills/project-ui, docs
requires: R-93
summary: UI/UX 目录给每页标「已对齐 / 待实现 / 待新增 / 草稿 / 已失效」，index.json 的 statuses 声明，主页徽标 + 状态筛选
issue: 目录只表达层级与更新时间，看不出哪些页面已跟上前端、哪些是待做升级 / 新页、哪些已作废
---

# 0092 UI/UX 页面状态分类与筛选

> 关联需求：[R-93](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 现有契约：[sketches.md](../sketches.md) · 前置提案：[0091](0091-ui-page-hierarchy.md) · 相关决策：[D46](../decisions.md) / [D79](../decisions.md)

## 1. 背景与问题

**用户原话**：「我需要为示意图做出状态分类，比如和当前项目前端一致的、已失效的、待实现的（当前项目前端的升级）、
待增加的页面示意图等，你帮我整理一下有哪些状态、怎么显示在UI/UX目录内。」

**现状。** 主页现在只有两层信息：目录树（`index.json` 的 `parents`，R-92）与零散元数据
（`updatedAt` / `annotations.open` / `invalid`）。清单条目没有「这一页与真实前端是什么关系」的字段
（`src/host/capabilities/sketches/model/sketch.js:429-437`）。

**四个诉求目前都无处安放：**

- 「和当前前端一致」：只能靠用户记忆；`updatedAt` 是文件修改时间，不是代码落地时间；
- 「已失效」：页面仍平铺在目录里，和仍在用的稿子长得一样；
- 「待实现（升级）」：设计稿已经改了，但代码还没跟上，主页看不出来；
- 「待新增页面」：前端根本没有这一页，和「已有页面待改」混在一起。

**旁注的 `open` 不是状态。** `annotations.open` 是用户还没处理的提示词 / 占位条数
（[sketches.md:90](../sketches.md)），表示「这一轮协作还有几条待办」，不表示「这页设计是否已落地」。
两者混用会让「待实现」和「待处理」互相冒充。

**状态与层级正交。** 层级回答「这页属于哪个入口」，状态回答「这页和前端是什么关系」；
同一入口下可以同时有已对齐、待实现、已失效的子页。因此状态不能塞进 `parents`，也不应靠文件名前缀表达。

## 2. 目标与非目标

### 2.1 目标

1. **五个闭合状态 + 未标注**：`aligned`（已对齐）/ `upgrade`（待实现）/ `new`（待新增）/ `draft`（草稿）/ `obsolete`（已失效）；
   没有登记 = `unset`（未标注），不写进文件。
2. **项目自己声明状态**：在 `.vibe-studio/sketch/index.json` 增加可选 `statuses` 映射（页面 id → 状态），
   AI / 用户写，插件**只读**；不改页面 HTML、旁注、两个 digest。
3. **读面增量、不新增路由**：`GET /sketches` 在原清单上多返回 `statuses`，坏状态只降级成 `indexError`，
   页面照常列出。
4. **目录里看得见**：主页卡片标题旁显示状态徽标；主页头部给状态计数与筛选；
   页态标题旁也显示当前页状态。
5. **筛选不破坏目录**：「全部」仍是目录树；选某个状态时切成按状态平铺的状态视图，
   每张卡带「父级 › 当前页」位置，点「全部」回树。
6. **缺省零迁移**：旧 `index.json`（只有 `parents`）照常工作，全部页面显示为未标注；
   页面一个都不隐藏、不报错。
7. **技能把生命周期写清楚**：`project-ui` 要求新建 / 改稿 / 代码落地 / 放弃时同步 `statuses`；
   不要求 AI 猜，拿不准就留空。
8. **状态只描述单页**：不向上汇总、不自动从代码 / 任务 / git 推断、不做「进行中」这类任务态。

### 2.2 非目标

- **不做面板内改状态**：v1 不新增写入口，状态由 AI / 用户改 `index.json`；
- **不把状态写进页面 `<meta>`**：那会让改状态重写 HTML，撞 `htmlDigest` 与所有旁注的 `baseHtmlDigest`；
- **不做状态历史 / 时间线**：只存当前值，不记「何时从待实现变成已对齐」；
- **不做父页汇总徽标**：入口页的状态只描述入口页自己，子页状态各自显示；
- **不按状态重排目录**：同级仍按标题 + id 稳定排序，避免状态变化导致卡片跳动；
- **不做看板 / 按状态分组的工作流**：状态视图是只读清单，不是任务板；
- **不自动迁移 / 不自动推断**：插件不根据 `SKETCH_STALE`、任务状态、git diff 猜状态；
- **不改保存 / 检查更新 / 删除 / 发送协议**：状态只是清单上的展示数据。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（弱） | 状态 id 集合在 host `sketch.js` 与 client `constants.js` 各一份，探针断言同值；状态含义 / 文案只在 client 一份；建树仍只在 `page-tree.js`，状态投影只在 `page-status.js`。 |
| INV-2 双半身单向契约 | 是 | client 只经既有 `GET /sketches` 读 `statuses`；host 只读项目文件，不碰 DOM / React。 |
| INV-3 永不 crash boot | 是 | 缺 `statuses` = 全部未标注；坏状态只丢该条 + `indexError`；页面清单与目录树照常返回。 |
| INV-4 零外部运行时依赖 | 否 | 只用既有 client / `node:` 内置；`lib/` 仍自包含。 |
| INV-5 副作用只在用户点击后 | 否（不新增写面） | `index.json` 由项目内 AI / 用户写，插件只读；保存旁注与删除页面协议不变。 |
| INV-6 长任务不阻塞 | 否 | 只多解析一个 ≤64KB 文件里的一个小对象，不开 job。 |
| INV-7 面板与工具共用 operation 层 | 否 | 只改读面字段，不新增写 operation / 路由。 |
| INV-8 文档与代码同变更 | 是 | 同变更更新 `docs/sketches.md`、`structure.md`、`AGENTS.md`、`decisions.md`、技能文本、探针与版本记录。 |
| INV-9 先提案后代码 | 是 | 本提案即产物；`R-93` 已登记，等你选路。 |
| 红线 R-A ~ R-J | 无 | 不新增依赖、不自行重启、不把需求状态写进 README。 |

## 4. 状态模型

### 4.1 五个状态

| id | 显示 | 含义 | 典型场景 | 通常下一步 |
|---|---|---|---|---|
| `aligned` | **已对齐** | 设计稿与当前前端一致，不需要再改代码 | 页面已实现且未过时；刚按稿改完并核对过 | 新设计出现时改 `upgrade` |
| `upgrade` | **待实现** | 现有页面要按这稿升级，代码还没跟上 | 当前前端是旧版，稿子是新版；用户已确认方向 | 代码落地并核对后改 `aligned` |
| `new` | **待新增** | 当前前端还没有这一页 / 入口 / 状态页，代码还没跟上 | 新页面、新弹层、新空态；用户已确认方向 | 代码落地后改 `aligned` |
| `draft` | **草稿** | 方向未定，仍在讨论；先别排期 | AI 刚画出来、用户还没确认；备选方案 | 确认后改 `upgrade` / `new`，放弃改 `obsolete` |
| `obsolete` | **已失效** | 已被取代或放弃，不再实现；保留是为了对照历史 | 旧方案被新稿替代；需求取消 | 不实现；需要时删除页面，或重新画一页 |
| （缺省） | **未标注** | 还没分类；旧页面迁移前默认 | 只有 `parents` 的旧 `index.json` | 由 AI / 用户补 `statuses` |

> 命名取舍：用 `aligned` 而不是 `current`，避免和「当前页 / 当前版本」混淆；用 `obsolete` 而不是 `stale`，
> 避免和并发错误码 `SKETCH_STALE`（文件在打开后被外部改过）混成同一个词。

### 4.2 生命周期

```
           ┌────────────── 放弃 / 被取代 ──────────────┐
           v                                          │
   draft ──确认方向──> upgrade（前端已有）──代码落地──> aligned
     │                    │                              │
     │                    └────── 新设计出现 ────────────┘
     └──确认方向──> new（前端没有）──代码落地──> aligned

   aligned ──新设计出现──> upgrade ──代码落地──> aligned
   任意状态 ──放弃 / 被取代──> obsolete
```

- `draft` 不是「未标注」：未标注是**还没人分类**，草稿是**明确知道方向未定**。
- `upgrade` 与 `new` 都不是「进行中」：它们表示**设计已确认、代码未落地**；代码正在改仍算 `upgrade` / `new`。
- 不设 `implementing` / `partial` / `review`：那是任务与评审状态，应该由任务库 / 旁注表达，不塞进设计目录。
- `obsolete` 不自动删除页面：删页仍走主页的删除协议（R-76 / D58）；保留页面可以解释「为什么没做」。

### 4.3 判定规则

1. **一页一个状态**，不做多标签（例如「待实现 + 高优先级」）；优先级属于任务，不属于目录。
2. **状态只描述这一页**，不向上汇总：入口页可以是 `aligned`，同时它的子页是 `upgrade`。
3. **拿不准就留空**（未标注）；不要为了「看起来完整」猜一个状态。
4. **状态跟着设计意图走，不跟着文件修改时间走**；改错别字不改变状态。
5. **代码落地后必须回写 `aligned`**；否则「待实现」会永久堆积，失去筛选价值。

## 5. 存储与读面

### 5.1 `index.json` 追加可选 `statuses`

```jsonc
{
  "format": "ui-html-index/v1",
  "parents": {
    "workbench--todos": "workbench"
  },
  "statuses": {
    "workbench": "aligned",
    "workbench--todos": "upgrade",
    "workbench--settings": "new",
    "workbench--legacy": "obsolete",
    "workbench--idea": "draft"
  }
}
```

- key = 页面 id（kebab-case）；value ∈ `aligned` / `upgrade` / `new` / `draft` / `obsolete`；
- **不写 `unset`**：没有这个键就是未标注；要清掉状态就删键；
- 页面不存在 / 已被删除的键由客户端忽略（与 `parents` 悬空条目同口径），AI 下次顺手清；
- 文件仍 ≤ 64 KB；50 页上限不变，状态映射通常只有几百字节。

### 5.2 为什么仍叫 `ui-html-index/v1`

`statuses` 是**可选追加字段**：旧插件只读 `parents`，会忽略它；新插件读旧文件时按 `{}` 处理。
若把 format 升到 `v2`，旧插件会因 `format` 不等于 `v1` 而判定整份目录清单非法 → 目录树退回平铺，
为了一个可选字段付出「升级即丢层级」的代价，不值得。因此 v1 兼容扩展，文档写明「v1 允许追加可选字段」。

### 5.3 校验与降级

| 情况 | 结果 |
|---|---|
| 没有 `statuses` | `statuses: {}`，无 `indexError`（旧文件正常） |
| `statuses` 不是对象 | 忽略状态，`indexError` 说明「statuses 必须是对象」；`parents` 照常解析 |
| 某个 key 不是 kebab / value 不在枚举 | 只丢这一条；计数进 `indexError`；其余状态照常 |
| 状态 key 指向不存在的页面 | host 保留形状合法的键；client 按页面清单过滤，不显示、不报错 |
| `parents` 坏、`statuses` 好 | 两边独立解析：目录退平铺，状态仍可用；`indexError` 汇总两类问题 |

`GET /sketches` 的响应从 `{ pages, parents, indexError }` 变成
`{ pages, parents, statuses, indexError }`；空清单为 `{ pages: [], parents: {}, statuses: {}, indexError: null }`。
不新增路由（D16 / D20 / D30 读面增量口径）。状态变化**不碰** `htmlDigest` / `baseHtmlDigest`。

## 6. 实现路径调研（≥ 2 条，先问用户选哪条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A 项目级 `index.json` 追加 `statuses`**（推荐） | 与 `parents` 同一份清单；host `readPageIndex` 独立解析状态，`listPages` 增量返回；client `page-status.js` 投影 + 主页徽标 / 筛选。 | host model + client model / viewmodel / view / constants + 技能 / 文档 / 探针 / 台账；不动页面与旁注。 | 状态与目录同文件，AI 改目录时顺手改状态；改状态不碰 HTML digest；代价是 AI 可能忘记回写（用「未标注」和筛选暴露）。 | **推荐** |
| B 每页 `<meta name="vibe-ui-status">` | 状态跟着页面走；host 像读 `<title>` 一样读 meta。 | host model + client；无 `index.json` 变更。 | 改状态 = 改 HTML → `htmlDigest` 变，已有旁注的 `baseHtmlDigest` 全部变旧，用户要逐页「检查更新 → 重新载入」（可能丢草稿）；状态不再只是清单数据。 | 不推荐 |
| C 独立 `.vibe-studio/sketch/status.json` | 目录与状态分文件；host 多读一个文件，`GET` 返回 `statuses`。 | host model + client + 技能 / 文档；`index.json` 不变。 | 两个按页面 id 索引的元数据文件，要同时维护、同时处理悬空 / 坏文件；收益只是「文件分开」，没有减少一致性成本。 | 备选 |
| D 文件名前缀 / 后缀 | 例如 `--wip` / `--old`，从 id 推导状态。 | client model / view；无新字段。 | 改名会改页面 id，撞旁注 `page`、digest、删除与发送协议；一个页面只能有一个后缀，表达不了生命周期。 | 不推荐 |

**推荐 A 的理由**：状态是目录元数据，和 `parents` 同源最自然；改状态只动一个 JSON，零 digest 风险；
缺字段时完全退回今天的行为。B 的「跟页面走」是唯一优点，但代价是每次改状态都像改页面；
C 把同一批 key 拆成两份，错误面更大；D 直接破坏 id 稳定性。

## 7. 显示设计

> 页面稿已用 UI/UX 工具落盘，可在画布直接打开：`vibe-studio-uiux-home--status.html`（状态目录）、
> `vibe-studio-uiux-home--status-filter.html`（状态视图：待实现）、
> `vibe-studio-uiux-home--status-obsolete.html`（状态视图：已失效）、`rightbar-ui--status.html`（页态状态徽标）。
> 本节只定信息层级，评审以这四张真实页面为准。

### 7.1 主页头部：计数 + 筛选

主页从上到下：项目头（名称 / 「N 个页面 · M 条待处理标注」/ 刷新 / 新建页面）→ 状态 chip 行（全部 + 5 状态 + 未标注，带数量）→ 主目录树卡片（入口卡带折叠箭头与子页数，子页按 `depth` 缩进；标题行右侧状态徽标）。已失效不常驻主页，点 chip 切状态视图。

- 头部计数保留「N 个页面 · M 条待处理标注」：**把「待处理」改成「待处理标注」**，避免和页面状态「待实现」混淆。
- 筛选是 7 个 chip：`全部` + 5 个状态 + `未标注`，每个带数量；`aria-pressed` 标当前项。
- 默认 `全部` = 主目录树（**不含已失效**）；已失效不占主树的缩进，也不在主页常驻列表。
- 「已失效」chip 切成该状态的平铺视图（画布稿用子页 `vibe-studio-uiux-home--status-obsolete` 表达；实现不新增页面 id / 路由）。
- 0 页的状态 chip 仍显示（灰化但仍可点）：状态表本身是说明，不让入口随数据消失；点进去给空态「这个状态还没有页面」。
- 筛选只在当前 tab 内存，切项目 / 重开 tab 回 `全部`。

### 7.2 卡片：状态徽标

- 标题行右侧放状态徽标；形态为「文字 + 色点 / 边框」，**不靠颜色单打**（色盲可读）；`title` 写全句定义。
- 未标注的卡片**不显示徽标**（避免旧页面一进来全是灰标签）；页脚写明「没有徽标 = 未标注」。
- `obsolete` 卡片只出现在「已失效」状态视图；整体淡化（约 70% 不透明度），但标题不加删除线：仍要能读、能点开对照。
- 徽标落在卡片主按钮内，点徽标仍然打开页面；不单独做状态按钮（v1 只读）。
- 卡片加 `data-vibe-ui-status="<id>"`；未标注加 `data-vibe-ui-status="unset"`，供探针断言。

### 7.3 状态视图：点 chip 后平铺

选某个状态后，目录树切成**该状态的平铺清单**，每张卡带位置面包屑：

状态视图顶部一行「按状态查看：<状态> · N 页」+「回目录」；下面是平铺卡片，每张卡在标题行标状态徽标、在文件名下方标「父级 › 当前页」。

- 平铺而不是「树内过滤」：筛选时用户问的是「这个状态有哪些页」，不是「它们在哪个入口下」；
  位置用面包屑保留，比留下一堆灰掉的祖先卡更省窄栏空间。
- 排序：按标题（`localeCompare(zh)`）→ id，与目录树同级排序同一套；不按更新时间。
- 状态视图不显示折叠箭头 / 子页数；删除仍可两步删；点卡片仍进页态。
- 空态：这个状态还没有页面；给「回目录」按钮。
- 「回目录」与 chip「全部」等价；页态「← 主页」回来时保留当前筛选（不重置），除非切了项目。

### 7.4 页态：标题旁的状态

- 页态标题「父级 / 当前页」右侧加同一个状态徽标；未标注不显示。
- 不新增状态编辑控件；`title` 说明「状态由 index.json 的 statuses 维护，插件只读」。

### 7.5 页脚：状态说明

页脚拆两行：

1. **状态**：已对齐（与当前前端一致）/ 待实现（现有页面升级）/ 待新增（前端还没有）/ 草稿（方向未定）/ 已失效（不再实现，点 chip 进子页）；
   没有徽标 = 未标注；状态只描述这一页，不向上汇总。
2. **目录**：现有 `parents` 说明 + 删除会连同旁注一起删 + 页面真源在 git 里。

### 7.6 窄栏与可及性

- chip `flex-wrap`，窄到 320px 也能换成两行；不横向滚动、不截断计数。
- 徽标 / chip 都有文本，颜色只是辅助；焦点环沿用宿主 `:focus-visible`。
- 卡片淡化只降透明度，不影响键盘焦点与点击目标大小。

## 8. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/sketches/model/sketch.js` | 新增 `PAGE_STATUS_VALUES`；`readPageIndex` 独立解析 `statuses`（可选、坏条目计数、与 `parents` 错误汇总）；`listPages` 响应加 `statuses`。 |
| `src/host/capabilities/sketches/controller/handlers.js` / `operations.js` | 清单 handler 原样透传 `statuses`；路由与错误码表不变。 |
| `src/client/capabilities/sketches/model/page-status.js`（新） | 状态枚举校验、`uiPageStatusOf`、`uiPageStatusCountsOf`、`uiPageStatusPagesOf`（按状态筛选 + 标题排序）；纯函数，不碰 React / 上层。 |
| `src/client/capabilities/sketches/model/ui-api.js` | `normalizeUiPageList` 归一 `statuses`（坏字段回落 `{}`，未知状态 / 非法 key 丢弃，不抛）。 |
| `src/client/capabilities/sketches/viewmodel/use-ui-panel.js` | 清单状态携带 `statuses`；派生 `statusCounts`、`statusFilter`、`statusPages`；`obsolete` 从主树剔除；切项目重置筛选；`selectStatusFilter`。 |
| `src/client/capabilities/sketches/view/ui-status.js`（新） | `UiStatusBadge` / `UiStatusFilter` / 状态空态；只画，不取数。 |
| `src/client/capabilities/sketches/view/ui-home.js` | 头部计数改「待处理标注」；筛选行；树卡标题行徽标；主树过滤 `obsolete`；状态平铺视图 + 面包屑；页脚说明。 |
| `src/client/capabilities/sketches/view/ui-canvas.js` | 页态标题旁状态徽标。 |
| `src/client/capabilities/sketches/view/theme.js` | `.vibe-ui-status` 五色（`aligned` 成功 / `upgrade` 警告 / `new` 业务色 / `draft` 弱化 / `obsolete` 危险色低饱和）+ chip + 状态视图面包屑；只用宿主令牌 + fallback。 |
| `src/client/capabilities/sketches/constants.js` | `UI_PAGE_STATUS_LIST`（id / 中文 / 定义）、`UI_PAGE_STATUS_VALUES`、筛选 / 空态 / 页脚文案；新建页面指令加 `statuses` 步骤。 |
| `scripts/build-client.mjs` | `SOURCES` 登记 `page-status.js`、`ui-status.js`；重拼 `lib/client.js`。 |
| `src/client/app-probe.js` | 导出状态纯函数与常量，供 client 探针。 |
| `scripts/probe-host.mjs` | 断言：合法状态 / 非法值 / 非对象 / 与 parents 坏项并存 / 缺 statuses / 未知页面 id / 空清单形状；页面清单不受影响。 |
| `scripts/probe-client.mjs` | 断言：状态归一 / 计数 / 筛选 / 排序 / 树默认视图 / `obsolete` 不进主树、状态视图可进入 / 状态平铺面包屑 / 徽标与淡化 / 页态徽标 / 跨半身状态 id 同值。 |
| `src/assets/skills/project-ui/SKILL.md` + `references/format.md` | 登记 `statuses` 契约与生命周期；新建页默认 `draft`；改稿 / 落地 / 放弃时同步；版本 1.3.0。 |
| `.vibe-studio/sketch/vibe-studio-uiux-home--status.html` · `...--status-filter.html` · `...--status-obsolete.html` · `rightbar-ui--status.html` | 已用 UI/UX 工具画好（`ui-html/v1`）：状态目录 / 待实现视图 / 已失效视图 / 页态徽标；不再用 ASCII 线框。 |
| `.agents/skills/project-ui/**` | 同步项目副本。 |
| `docs/sketches.md` | 存储 / 主页 / 页态 / 协作回路 / 错误降级 / 非目标补状态口径。 |
| `docs/structure.md` · `AGENTS.md` · `README.md` · `docs/decisions.md` | 新文件、`statuses` 只读口径、功能说明、D81；README 版本历史随 v0.84.0 补。 |
| `docs/modules/units/*.json` · `docs/modules/index.json` · `.vibe-studio/modules.json` | 新单元 + 相关单元更新；`--emit-index` / `--emit-project`。 |
| `docs/changelog/v0.84.0-ui-page-status.md` | 版本记录（直接落主线，版本号 0.84.0）。 |
| `.vibe-studio/sketch/index.json` | 实施时逐页对照当前代码标首批状态；拿不准的页面留空，不猜。 |

## 9. 行为变化

- 主页多一行状态筛选与卡片徽标；默认主目录树不含已失效；点「已失效」chip 进入平铺状态视图，点其他状态 chip 同样进入平铺状态视图。
- 页态标题多一个状态徽标；保存 / 检查更新 / 重新载入 / 删除 / 发送全不变。
- `GET /sketches` 多 `statuses` 字段；空清单形状变化；旧客户端忽略新字段，仍能读 `parents`。
- `index.json` 可多写 `statuses`；旧文件不写也完全正常。
- 新建页面指令多一步「登记状态」；`project-ui` 技能版本升到 1.3.0。

## 10. 风险与回滚

| 风险 | 影响 | 回滚 / 缓解 |
|---|---|---|
| 状态维护腐烂：代码落地后忘记改 `aligned` | 「待实现」永久堆积，筛选取信度下降 | 技能强制回写；主页显示未标注数；后续可加「最后核对时间」但不进 v1 |
| `upgrade` / `new` / `draft` 边界被误用 | 筛选结果不可信 | 徽标 `title` + 页脚定义 + 技能例子；拿不准留空；不做自动推断 |
| 窄栏 7 个 chip 太挤 | 主页头部变高 | `flex-wrap` + 紧凑字号；0 页 chip 灰化；必要时后续改下拉（不改契约） |
| 状态平铺丢失层级感 | 用户不知道页在哪 | 每卡带「父级 › 当前页」面包屑；「全部」随时回树 |
| 面板只读，用户不能直接改 | 想手动标失效要改 JSON / 找 AI | v1 明确只读；若需要，下一提案加写 operation + digest 并发校验 |
| `statuses` 写坏导致整份清单不可读 | 目录与状态一起丢 | 独立解析；坏状态不拖累 `parents`；坏 JSON 仍按既有降级 |

**回滚**：删掉 `index.json` 的 `statuses` → 全部未标注，目录与页面不受影响；回滚代码则旧逻辑只读 `parents`，
新文件里的 `statuses` 被忽略。两边都不需要迁移数据。

## 11. 验证

**自动化**

- `node scripts/probe-host.mjs`：合法 5 状态；非法值 / 非法 key 只丢该条并计数；`statuses` 非对象 → `indexError` 但 `parents` 可用；缺 `statuses` → `{}` 且无错；空清单含 `statuses: {}`。
- `node scripts/probe-client.mjs`：状态归一 / 计数 / 筛选排序 / 树默认 / 平铺面包屑 / 未标注无徽标 / `obsolete` 淡化 / 页态徽标；host 与 client 的状态 id 集合同值。
- `pnpm check` 全绿（含文档闸门、台账、检索自测）。

**手动（重启该 profile 的 GUI 后）**

0. 先打开四张页面稿（`vibe-studio-uiux-home--status` / `--status-filter` / `--status-obsolete` / `rightbar-ui--status`），确认信息层级；它们只画设计，不改运行行为。
1. 在 `index.json` 给「工作台」写 `aligned`、给「待办」写 `upgrade`、给一个子页写 `new`、给一个旧页写 `obsolete`，刷新主页。
2. 主页卡片标题旁出现对应徽标；`obsolete` 不出现在主树，点「已失效」chip 进入平铺状态视图并淡化；头部 chip 计数正确。
3. 点「待实现」chip → 平铺出待实现页，卡片显示「工作台 › 待办」；点「已失效」chip → 状态视图只列已失效页，面包屑显示「工作台 › 项目详情」；点「回目录」回树。
4. 点「未标注」chip → 列出旧页面；未标注卡片没有徽标。
5. 进「待办」页态 → 标题旁徽标为「待实现」；保存 / 发送 / 删除行为不变。
6. 把 `statuses` 改成非对象 / 写一个 `"bad"` 值 → 页面仍全部列出，只多一条目录提示；目录树不丢。

**验收标准**：上述 6 条手测符合；`pnpm check` 全绿；旧 `index.json`（无 `statuses`）行为逐条不变；
状态变化不产生 `SKETCH_STALE` / `SKETCH_ANNOTATIONS_STALE`。

## 12. 需要你拍板

- [x] **路径**：A（`index.json` 的 `statuses`，推荐）
- [x] **状态集**：`aligned` / `upgrade` / `new` / `draft` / `obsolete` 五个 + 未标注
- [x] **显示**：默认目录树 + 点状态平铺（已按 2026-11-23 画布标注改为「已失效进独立状态视图」）
- [x] **写面**：v1 只读，AI / 用户改 `index.json`
- [x] 其他取舍：`obsolete` 不进主树、点 chip 进状态视图并淡化；不按状态重排

## 13. 实施记录

- **路径**：A（`index.json` 的 `statuses`，host 独立解析，client `page-status.js` 投影）。
- **数据面**：`readPageIndex` 增量返回 `statuses`；缺省 = `{}`；坏对象 / 坏 key / 坏值只降级并汇总进 `indexError`；
  `listPages` 空清单与正常清单都带 `statuses`。
- **client**：`model/page-status.js`（五状态 + 未标注 / 计数 / 筛选 / 主树剔除 obsolete / 页态状态）；
  `ui-api.js` 归一 `statuses` 并挂到页面；`use-ui-panel` 派生 `statusCounts` / `statusPages` / `pageStatus`。
- **界面**：`view/ui-status.js`（徽标 / chip / 空态）；`ui-home.js` 状态筛选 + 平铺视图 + 卡片面包屑；
  `ui-canvas.js` 页态标题旁徽标；`theme.js` 五色徽标 + chip + 状态视图样式；全部走宿主令牌。
- **偏差**：画布标注要求「已失效不常驻主页，点 chip 才显示」；实现为同面板平铺状态视图（与「待实现」同一套），
  不新增页面 id / 路由，也不在主页常驻「已失效」列表。页面稿 `--status-obsolete` 作为该视图的设计真源保留。
- **首批状态**：本仓只给已核对的 UI/UX 画布页面标 `aligned`（10 页）；工作台 / 任务 / 项目详情等 10 页
  没有逐页对照当前前端，按「拿不准留空」保持未标注，避免把仍在用的页面误标成已失效。
- **验证**：host 233 项、client 239 项断言全绿；`pnpm check` 全绿。
