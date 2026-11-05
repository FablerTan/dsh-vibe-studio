---
status: done            # draft | approved | done | rejected
created: 2026-11-05
approved: 2026-11-05    # 用户当轮截图指定，按豁免项直接实施
scope: src/client/capabilities/projects/view, src/client/capabilities/projects/{constants,pages}.js, src/client/app.js, scripts/probe-client.mjs, docs
requires: R-28
issue: 项目工作台用页内 tab（概览 / 待办 / 差异）分区，信息被折叠、待办要点一次才看见；用户要求去掉 tab：工作台只有一个主页，其它内容由按钮跳转，待办直接显示在主页。
---

# 0023 工作台去掉 tab（单页 + 差异子页，R-28 / v0.19.1）

> 关联需求：[R-28](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 前序提案：[0022](0022-project-workspace.md)（项目工作台，v0.19.0 的三 tab 形态）

## 1. 背景与问题

v0.19.0 的项目工作台把内容分成三个 tab（截图红框：概览 / 待办 / 差异）。用户 2026-11-05 截图指定：

> 「工作台不要用这个tab分，只有一个主页，然后其他的内容由按钮点击跳转，待办直接显示在主页。」

现状问题：

1. **待办被折叠**：R-28 的核心诉求是「统一待办清单」，但在 tab 里要点一下才看见，主页看不到「还剩什么」；
2. **tab 计数在标题里**：计数挤在 tab 标签上，阅读成本高，也不像 DSH 的页面结构（DSH 页面是标题 + 内容区块，
   不把一级内容藏在页内 tab 里）；
3. **差异本来就有独立入口语义**：差异是「只读预览 + 转纳管」，适合做成由按钮进入的子页（与创建 / 纳管子页同级），
   而不是与概览并列的 tab。

## 2. 目标与非目标

**目标**：

- 工作台**只有一个主页**（无页内 tab）：从上到下依次是
  页头 → 项目状态（AI 维护）/ 插件事实（manifest）两栏 → **待办清单（直接显示）** → 差异摘要 + 「查看差异」按钮。
- 页内页：**差异子页**（`workspace-diff`）由「查看差异」按钮进入，只读补齐预览 + 「去纳管子页补齐」+「返回工作台」。
- 数据与契约零变化：仍是一次 `GET /projects/item`（含 `status` / `todos` / `plan`），子页复用同一份 detail 状态，不重复请求。

**非目标**：

- 不改 host / 路由 / 状态库 / 待办口径 / 任务契约；
- 不改创建 / 纳管子页、任务面板、左栏入口；
- 不加新的页内 tab、不做折叠面板（`<details>`）、不做差异「全部展开」的第三种形态（见 §4 路径 C）；
- 不做页面状态持久化（刷新 / 重进仍回到工作台主页）。

## 3. 约束自检

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 否 | 只改展示层；待办与差异结论仍由 host 给出，client 只画 |
| INV-2 双半身契约 | 否 | 仍只读 `GET /projects/item`，不新增请求 / 路由 |
| INV-3 永不 crash boot | 否 | 降级路径（状态库空 / 坏、plan=null、读失败）沿用 0022 的实现 |
| INV-4 零外部依赖 | 否 | 纯 client 组件重组，无新依赖 |
| INV-5 只在用户动作后写盘 | 否 | 差异子页仍只读；写盘仍只在纳管子页确认后 |
| INV-8 文档同变更 | 是 | README / 本提案 / changes 索引 / roadmap / mainline / product-vision / structure / AGENTS 同变更 |
| INV-9 先提案后代码 | 是（豁免项） | 用户当轮截图指定；补本提案留档 |
| D22 设计令牌 | 是 | 删除 tab 样式，新增区块标题 / 摘要行样式，仍只用 `vibe-*` + `--dsw-*` 令牌 |
| D29 / D30 | 否 | 不新增面板；状态库只读与待办聚合口径不变 |

## 4. 实现路径

| 路径 | 做法 | 代价 / 风险 | 结论 |
|---|---|---|---|
| **A（采用）** | 单页工作台：状态 + 事实两栏、待办直接铺在下面、差异只留一行摘要 + 「查看差异」按钮 → 跳 `workspace-diff` 子页（复用同一份 detail，含刷新 / 返回 / 去纳管） | 小；多一个页面 id，探针需改；页面变长（状态 + 待办同屏） | **采用**：符合「主页看全、细节点进去」的诉求，差异与创建 / 纳管子页同级 |
| B | 单页 + 差异折叠（`<details>` 或「展开」按钮就地展开文件树） | 中；长文件树会把主页撑长，折叠状态不持久，语义介于「子页」与「tab」之间 | 不采用（用户要「点击跳转」，不是就地展开） |
| C | 单页内联全部差异（文件树直接铺在主页底部） | 小；主页被一屏文件列表拖长，待办被挤到上面看不见 | 不采用（正是 0022 想把差异从正文收走的原因） |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/projects/constants.js` | 新增 `PAGE_WORKSPACE_DIFF = 'workspace-diff'`（工作台内的只读差异子页） |
| `src/client/capabilities/projects/view/workspace-panel.js` | 去掉 `WORKSPACE_TABS` / `WorkspaceTabs`；`WorkspacePanel` 改成单页（状态 + 事实两栏 → 待办 → 差异摘要 + 「查看差异」按钮）；新增 `WorkspaceDiffPanel`（页头 + 返回工作台 / 刷新 + 差异区 + 去纳管子页补齐） |
| `src/client/capabilities/projects/view/theme.js` | 删除 `.vibe-tabs` / `.vibe-tab` / `.vibe-tab-count` 样式；新增区块标题行 / 差异摘要行 / 按钮行样式 |
| `src/client/capabilities/projects/pages.js` | 注册 `workspace-diff` 页；能力 `pages` 列表加一项 |
| `src/client/app.js` | 新增 `goWorkspaceDiff` / `backToWorkspace` 回调并注入 pageProps；`__internals` 换导出（`PAGE_WORKSPACE_DIFF` / `WorkspaceDiffPanel`，去掉 `WORKSPACE_TABS`） |
| `scripts/probe-client.mjs` | 工作台断言改为单页（无 tab、待办直接可见）＋「查看差异」进子页 / 返回 / 刷新 / 转纳管；`pageIds` 增 `workspace-diff`；断言计数更新 |
| 文档 | README 用法 / 版本历史 v0.19.1、changes 索引、roadmap、mainline / product-vision / structure / AGENTS 描述与探针计数同步 |

## 6. 行为变化

- 点项目卡进入工作台：**一眼看到项目状态、插件事实与待办清单**（不再需要点 tab）；
- 差异仍是只读预览，但改为「查看差异」按钮进入的子页；子页可刷新、可回工作台、可带路径去纳管子页补齐；
- 数据请求、host 契约、状态库、待办口径、任务面板全部不变；差异子页复用同一份 detail，不额外发请求。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 主页变长（状态 + 待办同屏） | 需要滚动才能看到差异按钮 | 差异摘要放在待办下方、按钮显式；接受（比折叠 / tab 更直观） |
| 差异子页与工作台的 detail 状态不同步 | 子页展示旧数据 | 两页共用同一个 `useProjectDetail` 状态；子页「刷新」调同一 reload |
| 探针改写引入漏断言 | 回归覆盖变薄 | 逐条对照 0022 §8 的断言清单改写，计数与用例标题同步 |

回滚 = 还原单个提交；无数据 / 路由 / 契约变化。

## 8. 验证

- 自动化：`pnpm check` 全绿（host 探针 96 项不变；client 探针按新结构改写后计数更新）。
- 实机（重启该 profile 的 GUI 后）：
  1. 点项目卡 → 工作台主页：**没有**页内 tab；上排是项目状态 / 插件事实两栏；下面是待办清单（空时给说明）；
  2. 待办里能看到任务待复核 / 待就绪 / 未决决策 / 差异待补（有就显示，顺序固定）；
  3. 点「查看差异」→ 差异子页：文件树 / 统计 / 摘要 / 警告；「刷新」重新只读拉取；「返回工作台」回主页；
  4. 差异子页点「去纳管子页补齐」→ 纳管页预填路径；
  5. 状态库缺失 / 损坏：主页状态块给未初始化 / 错误提示，待办与插件事实照常；plan 不可用时差异子页展示 host 的 warning；
  6. 换项目后回到工作台主页；读失败仍是错误态 + 重试。

## 9. 需要你拍板

- [x] 用户已截图指定「不要 tab、只有一个主页、待办直接显示、其它内容按钮跳转」；按路径 A 实施。
- [x] 默认值：差异子页标题「补齐差异」、入口按钮「查看差异」、返回按钮「返回工作台」。

## 10. 实施记录

**2026-11-05 实施（v0.19.1）**：按路径 A 落地。

- `workspace-panel.js`：删掉 `WORKSPACE_TABS` / `WorkspaceTabs`；`WorkspacePanel` 改为单页
  （页头 → 状态 / 事实两栏 → 待办 → 差异摘要 + 「查看差异」），新增 `WorkspaceDiffPanel`
  （页头「补齐差异」+ 返回工作台 / 刷新 → 差异区 → 去纳管子页补齐）；两页共用同一个 `useProjectDetail` 状态。
- `constants.js` 新增 `PAGE_WORKSPACE_DIFF`；`pages.js` 注册该页；`app.js` 加 `goWorkspaceDiff` / `backToWorkspace`
  注入 pageProps，`__internals` 换导出。
- `theme.js`：删除 tab 相关样式，新增区块标题行 / 差异摘要行样式（仍只用 `vibe-*` + 令牌）。
- `theme.js` / 探针：client 探针第 21 节改写为单页 + 差异子页流程，`pageIds` 增 `workspace-diff`；
  host 探针 96 项不变，`pnpm check` 全绿。
- 偏差：无。实机待用户重启该 profile 的 GUI 后按 §8 验收。

> 后续修正：v0.19.2 按 [0024](0024-settings-page-diff.md) 把「补齐差异」从主页移入「设置」按钮打开的设置页
> （页面 id `workspace-diff` → `settings`），本文的「差异摘要 + 查看差异按钮」形态已被取代。
