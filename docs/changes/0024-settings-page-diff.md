---
status: done            # draft | approved | done | rejected
created: 2026-11-05
approved: 2026-11-05    # 用户当轮截图指定，按豁免项直接实施
scope: src/client/kernel/ui.js, src/client/app.js, src/client/capabilities/projects/{constants,pages}.js, src/client/capabilities/projects/view/workspace-panel.js, scripts/probe-client.mjs, docs
requires: R-28
issue: 工作台主页底部的「补齐差异」模块占一整块版面、多数时候没有缺失文件；用户要求把它移进「设置」按钮打开的页面，主页不再展示。
---

# 0024 补齐差异移入设置页（R-28 修正 2 / v0.19.2）

> 关联需求：[R-28](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 前序提案：[0022](0022-project-workspace.md)（项目工作台）· [0023](0023-workspace-single-page.md)（去掉页内 tab，差异改为按钮子页）

## 1. 背景与问题

v0.19.1 的工作台主页底部还有一块「补齐差异」模块（截图红框）：一行摘要 + 「查看差异」按钮。
用户 2026-11-05 截图指定：

> 「将补齐差异这个模块移到设置按钮点开的页面里面，不要在外面展示。」

问题：

1. 大多数项目「当前没有缺失文件」，这块模块常年只占版面、不提供信息；
2. 「补齐差异」是**低频项目级工具**，和工作台主页的「状态 / 事实 / 待办」不是同一层信息；
3. 面板左下角「设置」按钮从 v0.14.0 起一直是**占位空操作**——正好可以成为这类低频内容的容器。

## 2. 目标与非目标

**目标**：

- 「设置」按钮从占位变成**真入口**：点击切到工作台的**设置页**（面板内页面，不新增座位）。
- **补齐差异整个模块搬进设置页**：只读统计 / 文件树 / manifest 与 git 动作 / 警告 + 「去纳管子页补齐」。
- **工作台主页不再展示任何差异内容**（没有摘要、没有按钮），只留状态 / 插件事实 / 待办。
- 设置页是全局入口：还没打开过项目时给「先在项目卡打开项目」的提示，且**不发详情请求**；
  打开过项目时显示**最近选中项目**的差异（复用工作台同一份 detail，切页不重复请求）。
- host / 路由 / 差异计划 / 状态库 / 待办口径 / 任务契约零改动。

**非目标**：

- 不做其他设置项（`projectParent` 仍走「插件」页的配置卡片；不做工作台偏好 / 主题等新设置）；
- 不改差异的数据来源与「去纳管子页补齐」的写盘路径（仍在纳管子页确认后）；
- 不做设置页状态持久化 / 深链；
- 不把差异塞回折叠面板（用户要的是「点开另一个页面」，不是就地展开）。

## 3. 约束自检

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 否 | 只搬展示位置；差异结论仍由 host 计划给出 |
| INV-2 双半身契约 | 否 | 仍只读 `GET /projects/item`，无新请求 / 新路由 |
| INV-3 永不 crash boot | 是（小） | 设置按钮缺 `onClick` 时用空实现（静默不抛）；设置页无项目时只给提示，不请求 |
| INV-4 零外部依赖 | 否 | 纯 client 组件接线 |
| INV-5 只在用户动作后写盘 | 否 | 设置页只读；写盘仍只在纳管子页确认后 |
| INV-8 文档同变更 | 是 | README / 本提案 / changes 索引 / roadmap / mainline / product-vision / structure / AGENTS 同变更 |
| INV-9 先提案后代码 | 是（豁免项） | 用户当轮截图指定；补本提案留档 |
| D22 设计令牌 | 否 | 沿用既有 `vibe-ws-*` / `vibe-section` 样式，无新颜色 |
| D29 / D30 | 否 | 不新增面板；状态库 / 待办口径不变 |

## 4. 实现路径

| 路径 | 做法 | 代价 / 风险 | 结论 |
|---|---|---|---|
| **A（采用）** | 「设置」按钮打开面板内**设置页**（页面 id `settings`）；补齐差异整体移入；主页删掉差异摘要与按钮；设置页无项目时给提示 | 小；多一个全局页面入口；设置页与工作台共用 detail | **采用**：符合「低频内容收进设置」的直觉，也把 v0.14.0 的占位按钮兑现成真入口 |
| B | 设置页同时放「补齐差异」+ 一批设置表单（父目录 / 默认模板…） | 中；超出用户本轮要求，且父目录配置已有原生「插件」页卡片 | 不采用（范围膨胀） |
| C | 主页把差异折进 details 折叠块 / 「展开」按钮 | 小；仍是「在外面展示」，且折叠状态不持久 | 不采用（违背用户指定） |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/kernel/ui.js` | `PanelSettingsButton` 接 `onClick`（缺省空实现，按钮始终可点）；title 改「打开设置」 |
| `src/client/app.js` | `PanelShell` 透传 `onSettings`；`StudioFrame` 透传；`StudioPanel` 新增 `goSettings` / `backToWorkspace`；pageProps 去掉 `onOpenDiff`；`__internals` 换导出 |
| `src/client/capabilities/projects/constants.js` | `PAGE_WORKSPACE_DIFF` → `PAGE_SETTINGS = 'settings'` |
| `src/client/capabilities/projects/view/workspace-panel.js` | 主页删掉「补齐差异」区块与 `diffSummaryTextOf`；`WorkspaceDiffPanel` → `WorkspaceSettingsPanel`（标题「设置」；无项目时提示；有项目时只读差异 + 去纳管） |
| `src/client/capabilities/projects/pages.js` | 注册 `settings` 页（替换 `workspace-diff`）；能力 `pages` 列表同步 |
| `scripts/probe-client.mjs` | 设置按钮可点断言；主页无差异模块断言；「设置」→ 设置页（差异预览 / 刷新 / 返回工作台 / 转纳管 / 无项目提示且不发请求）；`pageIds` 改 `settings`；计数更新 |
| 文档 | README 用法 / 版本历史 v0.19.2、changes 索引、roadmap、mainline / product-vision / structure / AGENTS 同步 |

## 6. 行为变化

- 工作台主页只剩：项目状态（AI 维护）、插件事实（manifest）、待办清单——不再有差异模块与「查看差异」按钮。
- 左下角「**设置**」按钮点击打开**设置页**：项目级只读补齐差异（统计 / 文件树 / manifest 与 git 动作 / 警告）
  + 「去纳管子页补齐」；可刷新、可「返回工作台」（没打开项目时是「返回看板」）。
- 没打开过项目时设置页给「先在项目卡打开项目」的提示，不发详情请求；打开过项目则显示最近选中项目的差异，
  切页不重复请求。
- host / 数据 / 写盘路径不变。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 差异入口变得不显眼 | 需要点设置才找到 | 用户明确要求；设置页副标题说明「项目级工具」；后续可加空态引导 |
| 设置页依赖「最近选中项目」 | 从主页点设置会看到旧项目的差异 | 副标题显示项目名；无项目时给提示；接受（与工作台同一 detail） |
| 设置按钮缺回调 | 点了没反应 | 缺省空实现（静默），组合根总会注入；探针覆盖 |

回滚 = 还原单个提交；无数据 / 路由 / 契约变化。

## 8. 验证

- 自动化：`pnpm check` 全绿（host 探针 **96** 项不变；client 探针 **145 → 146** 项）。
  client 探针新增 / 改写：设置按钮可点回调、主页无差异模块、「设置」→ 设置页（差异预览 / 刷新 / 返回工作台 /
  转纳管 / 无项目提示且不发请求）、`pageIds` 含 `settings`。
- 实机（重启该 profile 的 GUI 后）：
  1. 打开项目 → 工作台主页：**看不到**「补齐差异」模块（红框那块没了）；
  2. 点左下角「设置」→ 设置页：显示该项目只读补齐差异 + 「去纳管子页补齐」；
  3. 「刷新」重新只读拉取；「返回工作台」回单页主页；
  4. 没打开过项目就点「设置」→ 提示先在项目卡打开项目，且不发详情请求；「返回看板」回主页；
  5. 差异写盘仍只在纳管子页确认后发生。

## 9. 需要你拍板

- [x] 用户已截图指定「补齐差异移进设置按钮打开的页面，不要在外面展示」；按路径 A 实施。
- [x] 默认值：设置页标题「设置」、按钮 title「打开设置」、有项目时返回「返回工作台」、无项目「返回看板」。

## 10. 实施记录

**2026-11-05 实施（v0.19.2）**：按路径 A 落地。

- `PanelSettingsButton` 接 `onClick`（缺省空实现）；`PanelShell` / `StudioFrame` 透传 `onSettings`；
  `StudioPanel` 新增 `goSettings` 与 `backToWorkspace` 并注入 pageProps。
- `workspace-panel.js`：主页删掉「补齐差异」区块（含摘要 / 按钮）与 `diffSummaryTextOf`；
  `WorkspaceDiffPanel` → `WorkspaceSettingsPanel`（标题「设置」、无项目提示、有项目时只读差异 + 去纳管，
  返回工作台 / 看板由是否有选中项目决定）。
- `constants.js` / `pages.js`：页面 id `workspace-diff` → `settings`（能力内第五页）。
- 探针：设置按钮可点（含缺回调不抛）、主页无差异模块、「设置」→ 设置页全流程、无项目提示且不发请求、
  `pageIds` 改 `settings`；client 探针 145 → **146**，host 探针 96 项不变，`pnpm check` 全绿。
- 偏差：无。实机待用户重启该 profile 的 GUI 后按 §8 验收。

