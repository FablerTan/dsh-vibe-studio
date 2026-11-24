---
status: done
created: 2026-11-24
approved: 2026-11-24
scope: src/client/capabilities/sketches, src/assets/skills/project-ui, docs
requires: R-94
summary: UI/UX 画布内跨页跳转：页面里的 data-vs-nav 点一下就打开目标页（交互预览 / 返回栈 / 草稿保护）
issue: 页面里的跨页跳转只写在属性里当说明，画布不能点着走完一条流程
---

# 0093 UI/UX 画布内跨页跳转

> 关联需求：[R-94](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 现有契约：[sketches.md](../sketches.md) · 相关决策：[D46](../decisions.md) / [D58](../decisions.md) / [D79](../decisions.md) / [D81](../decisions.md)

> 进度：**等你选路**。§1 ~ §4 是现有事实与路线对比；§5 起的改动清单 / 行为 / 风险 / 验证要等选定路径再填，
> 前端页面稿（`.vibe-studio/sketch/`）也在选路后按 `project-ui` 落盘。

## 1. 背景与问题

**用户原话**：「我想为插件的 UI/UX 工具添加一个功能，就是让父页面预览点击可以跳转到子页面上，
这样就可以完整复刻前端的交互体验了，也更利于页面编辑。」

**属性已经写了，插件只是没读。** `ui-html/v1` 的契约里本来就有跨页记号
（[sketches.md:72](../sketches.md)：`data-vs-nav="<页面 id>"` 表示「点击应跳到哪一页」；
技能侧见 [format.md:64](../../src/assets/skills/project-ui/references/format.md)）。本仓页面里已经写了 **31 处**
（`vibe-studio-uiux-home--status-filter` 5 处、`vibe-studio-workbench` 4 处……），指向的 **13 个目标页全部真实存在**。

**预览把点击全部吃掉。** 预览 iframe 在捕获阶段拦下所有点击、`preventDefault` 后只做「选中元素」
（`src/client/capabilities/sketches/view/ui-preview.js:423-429`），于是 `data-vs-nav` 只是给读页面的人看的一句话：
点击不会跳，也不会提示「这里本该跳」。

**现在的跨页只有一条重路。** 页态能点的只有「← 主页」与父级面包屑（`ui-canvas.js:58-78`），
要顺着页面自己的按钮走完「工作台 → 待办 → 任务详情 → 冲突」这种流程，得每次回主页再找卡片，
「完整复刻前端交互」做不到，「边看边改」也被打断。

**这是「二期 · 交互预览」里可落地的窄半边。** 现有非目标写明 v1 不执行脚本、交互预览（脚本 / 多步跳转）
后置为二期（[sketches.md:278](../sketches.md)、[roadmap.md:52](../roadmap.md)）。本提案只做其中**不需要脚本**的部分：
页面之间的跳转仍然只是「换一页读」，不跑 `<script>`、不接真实前端、不联网。

**加速会放大一个既有隐患。** 切页会重读旁注并 `dirty=false`（`use-ui-panel.js:144-177`），
`openPage` 也不做任何保护（`use-ui-panel.js:194-198`）——今天从主页点另一张卡就已经静默丢掉未保存草稿，
只是动作重、发生得少。跳转把它变成一次点击，所以**保护草稿必须是同一件事的一部分**，不能只加快捷入口。

## 2. 目标与非目标

### 2.1 目标

1. **点击即跳**：页面里带 `data-vs-nav` 的元素被点击后，画布打开目标页（仍是既有 `GET /sketches/item` 读面）。
2. **路径可见可退**：跳转后能一键回到上一页（访问栈，只在内存，不落盘、不跨 tab 记忆）。
3. **目标缺失有说法**：`data-vs-nav` 指向的页面不在本项目清单里 → 不跳、给明确提示，元素自身也标出「目标缺失」。
4. **不静默丢草稿**：跳转 / 切页遇到未保存旁注时，必须让用户知道并选择，不允许无声覆盖。
5. **标注链路不被削弱**：选中元素写提示词是画布的主职责；无论选哪条路，每个可标注元素（含带跳转的元素）都必须仍有至少一条单点击的选中入口。
6. **零写入面**：不写页面 `.html`、不写旁注、不写新文件、不改两个 digest、不新增 host 路由与字段。
7. **降级**：缺页 / 坏页 / 目标被删 / 清单读不到时，跳转失败只提示，画布其余功能照常（INV-3）。
8. **不记忆**：交互态与访问栈都随当前 tab 会话存在，重开 tab 回默认。

### 2.2 非目标

- **不执行 `<script>`、不跑 dev server、不接真实前端页面**：脚本仍留给二期（opaque iframe 另案）。
- **不跟随 `<a href>` / 表单提交 / 外链**：只认契约里的 `data-vs-nav`，避免把设计稿变成浏览器。
- **不做浏览器式前进 / 后退 / 多标签 / URL 同步**：只有一条回退栈。
- **不做跨项目跳转**：目标必须在当前项目清单里。
- **不做「点了状态就变」的真交互**：页面自己的 CSS / 原生控件（`<details>` 等）能不能动，见 §4 待拍板项。
- **不改页面 id / 旁注 / 删除协议 / 发送给会话**（R-76 / D58 / R-72）。
- **不做流程图 / 自动推父子**：层级仍只认 `index.json` 的 `parents`（R-92 / D79）。
- **不写「跳转运行记录」进任何文件**：不进页面、不进旁注、不进 `index.json`。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（弱） | `data-vs-nav` 的含义与解析只在既有契约（`docs/sketches.md` §3）与客户端一个纯函数里；host 零改动。 |
| INV-2 双半身单向契约 | 否 | 跳转只是换 `pageId` 再走既有读面，不新增路由 / 字段。 |
| INV-3 永不 crash boot | 是 | 目标缺失 / 页面读失败只 toast + 保持当前页，不抛穿。 |
| INV-4 零外部运行时依赖 | 否 | 不用新依赖，`lib/` 仍自包含。 |
| INV-5 副作用只在用户点击后 | 是（口径） | 跳转本身零写入；是否允许「跳转前自动保存旁注」见 §4 待拍板（默认**不自动写**）。 |
| INV-6 长任务不阻塞 | 否 | 只多一次读单页请求，数量级与今天点卡片相同。 |
| INV-7 面板与工具共用 operation 层 | 否 | 不新增 operation / 路由。 |
| INV-8 文档与代码同变更 | 是 | 同变更更新 `docs/sketches.md`、`project-ui` 技能、台账、探针与版本记录。 |
| INV-9 先提案后代码 | 是 | 本提案即产物；`R-94` 已登记，等你选路。 |
| 红线 R-A ~ R-J | 无 | 不新增依赖、不自行重启、不把需求状态写进 README。 |

## 4. 实现路径调研（先选路，再写改动清单）

四条路的**共用底座**一样：识别 `[data-vs-nav]`、目标存在性校验、访问栈、草稿保护、缺失目标提示。
差别只在「用什么手势触发跳转」以及「要不要一个独立的交互态」。

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A 交互预览模式**（已选） | 页态加一颗「交互」开关；进入后预览铺满、隐藏元素树 / 标注 / 组件 / 选中卡与本模式无关的按钮，顶部一条交互条：`← 返回` + `父级 › 当前页` + `退出（Esc）`。模式内点击只做两件事：`data-vs-nav` 跳转，其余不响应。 | client `view/ui-canvas.js`（模式壳 + 条）、`view/ui-preview.js`（模式内点击分支、隐藏选中描边 / 占位框）、`viewmodel/use-ui-panel.js`（访问栈 + 目标校验 + 草稿保护）、`view/theme.js`、`constants.js`、新纯函数（如 `model/page-nav.js`） | 概念多一层：用户要先点一次「交互」；实现要处理 Esc 优先级（先退交互、再收抽屉、再退聚焦）、进入时退聚焦、退出后落在当前页（可直接标注刚到达的子页）。**换来**：单点击选中语义一字不改，标注零回归；交互态画面最接近真前端。 | **已选**（2026-11-24） |
| **B 点击即跳（无模式）** | 预览里点 `[data-vs-nav]` → 跳转；点其它元素仍选中。带跳转的元素改从元素树选中（或 `⌥ / Ctrl` + 点击选中）。 | `ui-preview.js` 点击分支 + `use-ui-panel` 栈 / 校验 + 页态头常驻「← 返回」 | 最少概念、最贴用户原话；但**改变了记在 §5 手势表的「预览点元素 = 选中」契约**：带跳转的按钮 / 卡片无法在预览里直接选中，误跳会打断标注。 | 备选 |
| **C 二次点击 / 双击跳转（无模式）** | 第一次点击照旧选中；再点一次同一元素（或双击）才跳。选中卡在元素带跳转时显示「再点一次：去「待办」」。 | 同 B，加「同元素二次点击」判定与提示文案 | 零模式、零修饰键、选中语义保住；代价是每步两下，且「点两下」要有一句解释（本仓删除也是两步，用户不陌生）。 | 备选（最省事的折中） |
| **D 只在选中卡给「打开目标页」按钮** | 预览点击语义完全不动；选中带跳转的元素时，选中卡多一行「跳转目标：待办 → 打开」。 | `view/ui-inspector.js` + 一个 `id → 目标` 纯函数 | 改动最小、风险最低；**不是**「点着走完流程」，只是让跳转可用。 | 可作为 A / B / C 的补充，单独做不算交付 |

### 4.1 选路时一并拍板的子取舍（都给建议默认值）

| 取舍 | 建议默认值 | 理由 |
|---|---|---|
| 跳转源 | 只认 `data-vs-nav`；`<a href>` 一律拦截不跟随 | 契约内可控，不把设计稿变成浏览器（§2.2）。 |
| 目标存在判定 | 目标必须在当前 `GET /sketches` 清单里；不在 → 不跳 + toast「目标页面不存在：<id>」 | 清单是画布唯一知道的页面事实，磁盘上不存在就打不开。 |
| 自跳（目标 = 当前页） | 静默忽略 | 弹提示只会变成噪音。 |
| 返回栈 | 内存栈（最近 20 页），显示上一页标题；回主页 / 换项目 / 重开 tab 清空 | 与聚焦同样「不记忆」，不给新文件加状态。 |
| 未保存草稿 | **阻断跳转** + toast「有未保存的标注：先保存再跳转」（不自动写盘） | 隐式写盘比多一次点击更意外；要「保存并跳转」以后可加成显式按钮。 |
| 交互态里的原生控件 | 放行（`<details>` / 勾选框可用，只拦 `data-vs-nav` 与 `<a>`） | 更像真前端，且只改运行时 DOM、不写盘。 |
| 内存 / 持久化 | 不持久化（同聚焦、同折叠） | 重开回标注模式，避免「上次停在交互态」的困惑。 |
| 目标页标题 | 取清单 `title`，空则回退 id | 与主页卡片同源，不做第二套取名规则。 |

### 4.2 路径 A 的界面稿（前端对齐产物，等你画布确认）

页面稿（`ui-html/v1`，已在画布登记为 `draft`，父页都是 `rightbar-ui`）：

- `.vibe-studio/sketch/rightbar-ui--interactive.html` — 交互预览态（`rightbar-ui--interactive`）；
- `.vibe-studio/sketch/rightbar-ui--nav.html` — 标注模式的入口与选中卡（`rightbar-ui--nav`）。

口径（以页面稿为准，这里只列判据）：

- **入口**：页态头多一颗 `▶ 交互`（与「刷新 / 检查更新 / 重新载入」同级）。有未保存标注时只提示「先保存再进入」，不自动写盘。
- **交互态画面**：整条右栏只剩交互条 + 铺满的页面；元素树 / 标注 / 组件 / 选中卡 / 悬浮球收起。
- **交互条四块**：`← 返回「上一页标题」`（访问栈非空才出现）/ 当前位置面包屑（父级可点，与页态同一份 `parents`）/ 宽度档 `1280 · 1440` + 缩放读数 / `退出`。
- **可跳元素**：悬停描品牌色边 + 目标标签（`→ 任务详情 · 冲突`），指针变手型；点一下换页，画面自己变，**不弹 toast**。
- **目标缺失**：红色虚线 + 禁止光标，点了不跳，只提示「目标页面不存在」（清单是唯一判据）。
- **不可跳元素**：点了不选中、不跳转、不弹东西；`<details>` / 勾选框等原生控件照常可用。
- **退出**（Esc /「退出」）：回到**当前这一页**的标注模式（刚跳到的子页可直接标注），访问栈丢弃；交互态与栈都不记忆。
- **标注模式补充**（不改变 `点预览 = 选中`）：元素树行尾 `↗ 目标标题`；选中卡多一行 `↗ 跳转目标 · 打开该页`（目标缺失时置灰）；与交互模式共用访问栈与草稿保护。

> 等你在画布给这两页写标注 / 确认后，再补数据形状、影响面与 §5 ~ §8；批准前不动源码。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/model/page-nav.js`（新） | 纯函数：`UI_NAV_STACK_LIMIT`、`uiNavOf`（DOM / 纯对象读 `data-vs-nav`）、`uiNavTargetOf`（清单里有没有、标题回退 id）、`uiNavStackPush` / `uiNavStackTopOf`（去空 / 去重顶部 / 上限 20）、`uiNavGuardOf`（自跳 / 加载中 / 未保存草稿 / 目标缺失 → 码）。 |
| `src/client/capabilities/sketches/model/ui-html.js` | 元素树行多一个 `nav` 字段（DOM 读 `data-vs-nav`），供树行标记与选中卡取目标；其它字段与导出不变。 |
| `src/client/capabilities/sketches/viewmodel/use-ui-panel.js` | `navStack` / `pageTitles` / `selectedNav`；`navigateTo`（守卫 + 压栈 + 换页）、`goBack`、`clearNavStack`；`openPage` 与切项目清栈；守卫失败统一走 `notify`。 |
| `src/client/capabilities/sketches/view/ui-preview.js` | 交互态点击分支：只认 `data-vs-nav`，`<a>` 一律拦截，其余放行原生控件；交互态给可跳元素注入目标 `title` 与 `data-vibe-ui-nav=ok/missing`（退出时还原）；交互态不画选中描边 / 占位框、不画档位控件。 |
| `src/client/capabilities/sketches/view/ui-canvas.js` | 交互态开关（`▶ 交互` / `Esc` / `退出`）、进入前退聚焦与清选中、`UiNavBar`（返回 / 面包屑 / 宽度档 / 缩放读数 / 退出）、交互态只渲染预览；`UiPageHead` 多一颗入口 chip；进入时若有未保存标注只提示、不写盘。 |
| `src/client/capabilities/sketches/view/ui-tree.js` | 带跳转的行尾加 `↗ 目标标题`（只读，点行仍只选中）。 |
| `src/client/capabilities/sketches/view/ui-inspector.js` | 选中卡多一行 `↗ 跳转目标 · 打开该页`；目标缺失时危险色 + 按钮置灰。 |
| `src/client/capabilities/sketches/view/theme.js` | 交互条、交互态隐藏下方区 / 悬浮球、树行与选中卡的跳转标记；只用 `vibe-ui-*` + 宿主令牌。 |
| `src/client/capabilities/sketches/constants.js` | `UI_TEXT.nav.*`（入口 / 退出 / 守卫文案 / 目标缺失）与 `UI_NAV_WIDTH_LIST`（1280 / 1440）。 |
| `src/client/app-probe.js` | 导出新纯函数与 `UiNavBar`，供 client 探针。 |
| `scripts/build-client.mjs` | `SOURCES` 登记 `page-nav.js`；重拼 `lib/client.js`。 |
| `scripts/probe-client.mjs` | 断言：目标解析 / 访问栈 / 守卫四码 / 树行 `nav` / 交互条渲染 / 入口 chip / 选中卡跳转行 / 交互态属性。 |
| `src/assets/skills/project-ui/SKILL.md` + `references/format.md` | `data-vs-nav` 从「说明」升级为「可点的跳转」：目标必须是项目里真实存在的页面 id；写错 / 删页会在交互态显示缺失。版本 1.4.0。 |
| `.agents/skills/project-ui/**` | 同步项目副本。 |
| `docs/sketches.md` | 存储 / 规范 / 手势表 / 错误与降级 / 非目标补交互预览口径（脚本仍后置）。 |
| `docs/structure.md` | client sketches model 增 `page-nav`（纯函数）。 |
| `docs/decisions.md` | 追加决策：跨页跳转 = 只认 `data-vs-nav` + 交互态 + 访问栈 + 草稿保护，不执行脚本。 |
| `docs/modules/units/ui-page-nav.json`（新）+ 相关单元 | 新单元；`ui-canvas-views` / `ui-panel-session` / `ui-html-spec` 的 `exports` / `keywords` / `updatedIn` 同步；`--emit-index` / `--emit-project`。 |
| `.vibe-studio/sketch/index.json` | 新页 `rightbar-ui--interactive` / `rightbar-ui--nav` 转 `aligned`。 |
| `.vibe-studio/sketch/rightbar-ui.html` · `--wide` · `--status` | 页态头补 `▶ 交互` chip，与实现对齐。 |
| `README.md` / `docs/changelog/v0.86.0-ui-canvas-nav.md` / `package.json` | 版本历史与版本号（0.86.0）。 |
| `docs/roadmap.md` / `docs/roadmap-archive.md` / `docs/changes/README.md` | `R-94` 进最近窗口、`R-88` 移档；提案状态 `approved → done`。 |

不改：host 任何代码 / 路由 / 读面字段、页面 `.html` 内容（除三份页稿补 chip）、旁注协议、两个 digest、删除协议、发送给会话。

## 6. 行为变化

- 页态头顶多一颗 `▶ 交互`：进入后预览铺满，只保留交互条；`Esc` / `退出` 回到当前页的标注模式。
- 交互态里点带 `data-vs-nav` 的元素 → 换页（画面自己变，不弹 toast）；目标不在清单 → 不跳 + 一条失败提示；其它元素点击不选中、不跳转，原生控件照常可用。
- 交互条：`← 返回「上一页标题」`（访问栈非空才出现）/ 面包屑父级可点 / 宽度档 1280 · 1440 + 缩放读数 / 退出；栈与交互态都不落盘、不记忆。
- 标注模式点击语义**不变**：点预览仍是选中。多两处只读提示：元素树行尾 `↗ 目标标题`、选中卡 `↗ 跳转目标 · 打开该页`。
- 有未保存旁注时：进入交互 / 跳转 / 返回都被挡住并提示先保存（不自动写盘）。
- host 读面、页面文件、旁注文件、`index.json` 均无新增写入。

## 7. 风险与回滚

| 风险 | 影响 | 回滚 / 缓解 |
|---|---|---|
| 用户把跳转当成「选中」的替代，标不到带跳转的元素 | 标注遗漏 | 标注模式语义一字未改；选中仍可点预览或元素树；选中卡有明确「打开该页」入口 |
| 交互态误跳打断思路 | 来回切页 | 访问栈「← 返回」+ `Esc` 退出；跳转不弹 toast，只有失败才提示 |
| AI 写了不存在的 `data-vs-nav` | 点了不跳 | 元素标「目标缺失」+ toast；技能与页脚写明「目标必须是清单里的页面 id」 |
| 栈与交互态被当成持久记忆 | 重开以为「上次停在哪」 | 明确不持久化；回主页 / 换项目 / 关 tab 即清空 |
| 交互态里页面含 `<a href>` / 外部链接 | 试图跳出预览 | 一律 `preventDefault`，不跟随；仍受 CSP 与 sandbox 约束 |
| 预览 iframe 内原生控件（`<details>`）改变渲染高度 | 缩放读数跳变 | 读数每帧按舞台尺寸换算，不缓存不落盘；`ResizeObserver` 已覆盖高度变化 |

**回滚**：删掉 `▶ 交互` 入口与 `page-nav.js` 即回到 v0.85.3 行为；页面 / 旁注 / 目录数据一个字节都不受影响（跳转从不写盘）。

## 8. 验证

**自动化**

- `node scripts/probe-client.mjs`：目标解析（存在 / 缺失 / 标题回退 / 非法 id）、栈（去空 / 去重 / 上限 / 顶部）、守卫（`self` / `loading` / `dirty` / `missing` / `ok`）、树行 `nav`、`UiNavBar` 渲染、入口 chip、选中卡跳转行、交互态属性。
- `node scripts/probe-host.mjs`：本轮 host 零改动，跑一遍确认既有断言不变。
- `pnpm check` 全绿（含 `build-client` 清单覆盖、文档配对、台账、检索自测、版本一致）。

**实机（重启该 profile 的 GUI 后）**

1. 打开右栏「UI/UX」→ 进「工作台」→ 点头顶 `▶ 交互`：下方面板收起、预览铺满、出现交互条。
2. 点页面里的「＋ 新建项目」：跳到 `vibe-studio-workbench--new`；点「取消」：跳回工作台；交互条「← 返回」也能退回上一页。
3. 有未保存标注时点 `▶ 交互`：只提示先保存，页面不切、文件不写。
4. 把某页的 `data-vs-nav` 改成不存在的 id：交互态悬停显示红色虚线，点了提示「目标页面不存在」，当前页不变。
5. 标注模式点一个带跳转的按钮：仍然只是选中（描边 + 树定位 + 选中卡），选中卡显示「↗ 跳转目标 · 打开该页」，点它才换页。

**验收标准**：上述 5 条实机符合；`pnpm check` 全绿；交互态与标注态下保存 / 检查更新 / 重新载入 / 删除 / 发送给会话行为逐项不变；`.html` / `.annotations.json` / `index.json` 在跳转过程中零写入。

## 9. 需要你拍板

- [x] **选哪条实现路径**：**A 交互预览模式**（2026-11-24 用户确认）。
- [x] **草稿保护**：阻断跳转 + 提示先保存（不自动写盘）。
- [x] **返回栈**：做（内存，最多 20 页，不记忆）。
- [x] **原生控件**：交互态放行（只拦 `data-vs-nav` 与 `<a>`）。
- [x] **选中卡「跳转目标 · 打开该页」**：一起做。

## 10. 实施记录

- **路径**：A（交互预览模式）；用户 2026-11-24 确认两版页面稿后开工。
- **数据面**：host 零改动——不新增路由 / 字段，跳转只是换 `pageId` 再走既有 `GET /sketches/item`；交互态与访问栈都只在内存。
- **client**：`model/page-nav.js`（目标解析 / 访问栈上限 20 / 守卫 NO_TARGET · SELF · LOADING · MISSING · DIRTY · OK）；
  `ui-html` 元素树行带 `nav`；`use-ui-panel` 加 `navStack` / `pageTitles` / `selectedNav` / `navigateTo` / `goBack` / `clearNavStack`；
  `ui-preview` 交互态只认 `data-vs-nav`（悬停描边 + 目标标题，退出还原原 title）并放行原生控件；
  `ui-canvas` 加 `▶ 交互` 入口与 `UiNavBar`（返回 / 面包屑 / 宽度档 1280 · 1440 + 缩放读数 / 退出），Esc 先退交互再收抽屉再退聚焦；
  `ui-tree` 行尾 `↗ 目标标题`、`ui-inspector` 选中卡「跳转目标 · 打开该页」（缺失置灰）；theme / constants / app-probe / SOURCES 同步。
- **页面稿**：`rightbar-ui--interactive` / `rightbar-ui--nav` 转 `aligned`；`rightbar-ui` / `--wide` / `--status` 补「▶ 交互」chip。
- **内容资产**：`project-ui` 升 1.4.0（`data-vs-nav` 从说明升级为可执行的跳转，目标必须存在于项目页面清单），项目副本同步。
- **验证**：client 探针新增「画布跨页跳转」一节（目标解析 / 树行 nav / 访问栈 / 守卫六码 / 运行时提示与还原 / 交互条 / 入口 / 选中卡 / 树标记 / 交互态进出与草稿保护）；
  `pnpm check` 除一条既有历史提交配对红外全绿（那条红与本提案无关，见交付说明）。
- **偏差**：无（按路径 A；交互态宽度档只留 1280 / 1440，未复用「自适应 / 整页」）。
