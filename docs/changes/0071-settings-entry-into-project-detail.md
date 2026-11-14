---
status: done              # draft | approved | done | rejected
created: 2026-11-15
approved: 2026-11-15      # 用户选路径 A：删外壳浮动按钮，设置入口搬进项目详情动作区，host 后端保留
scope: src/client/kernel, src/client/app.js, src/client/app-probe.js, src/client/capabilities/projects/view, scripts/probe-client.mjs, docs/modules
requires: R-75
issue: 画布标注 a-5 要求「去掉这个按钮，并且去掉对应的后端代码」；该按钮是设置弹层（插件事实 / 只读补齐差异 / 本项目 MCP 分配）的唯一入口，直接删会把三块功能变成无入口的死代码
---

# 0071 面板左下角「设置」浮动按钮退役，入口搬进项目详情动作区

> 关联需求：[R-75](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 前序：[0015](0015-merged-entry-and-settings-placeholder.md)（v0.14.0 设占位）· [0024](0024-settings-page-diff.md)（v0.19.2 设置页成真入口）·
> [0034](0034-project-mcp-assignment.md)（设置页「MCP（本项目）」区块）· [0066](0066-workbench-aggregate-home.md)（工作台合成单页）·
> [0064](0064-vibe-studio-ui-redraw.md)（页面稿改真源，`--project` 稿已画「设置」在弹层底部）

## 1. 背景与问题

画布标注 `a-5`（`target: btn-settings`）：「去掉这个按钮，并且去掉对应的后端代码」。该按钮是面板外壳
`.vibe-shell` 里**滚动层之外的兄弟节点**（v0.14.0 占位 → v0.19.2 起真入口，D37 限定只在看板页），
点开是设置弹层，里面三块内容：**插件事实**（manifest 元信息）、**只读补齐差异**（adopt 计划预览）、
**本项目 MCP 分配**（R-34 / D39，插件唯一可写的项目内文件 `.vibe-studio/mcp.json`）。

「按钮」好办；「对应的后端代码」不成立——v0.14.0 的按钮本身无后端，真正挂在它后面的是上面三块
（其中 MCP 写路由 `POST /projects/operations/mcp` 与 `item.mcp` 读面是 D39 的落地）。直接连功能删会让
MCP 分配彻底失去入口。同时用户在 2026-11-14 画的 [项目详情弹层稿](../../.vibe-studio/sketch/vibe-studio-workbench--project.html)
底部已经有一颗「设置」按钮，说明入口本来的去向是**项目详情动作区**。

## 2. 实现路径对比

| 路径 | 做法 | 影响 | 取舍 |
|---|---|---|---|
| **A（采用）** | 删 `PanelSettingsButton` + `.vibe-settings-dock` / `.vibe-settings-btn` 样式 + `PanelShell` / `StudioFrame` 的 `settings` / `onSettings` 透传；入口改为 `WorkspacePanel`（项目详情弹层）动作区「设置」按钮（与「功能图」同排），组合根注入 `openSettings` | client 壳减一层布局手段；设置弹层数据面零改动；关闭 / 「返回项目详情」都回详情 | 与 `--project` 稿一致；MCP / 补齐差异 / 插件事实都还在；**采用** |
| B | 连功能带后端一起删：再删 `WorkspaceSettingsPanel` 与 `McpSection` / `WorkspaceFacts` / `DetailDiffSection`、host `POST /operations/mcp`、`model/mcp.js` 读面、`mcp.json` 写能力 | D39 作废、`.vibe-studio/mcp.json` 变成只读残档；三块功能净损失 | 字面最贴标注，但把「去一个按钮」放大成「砍三块功能」；**不采用** |
| C | 只删按钮、设置页与后端原样留着 | 无入口的死代码，探针还得为它造假入口 | 不留死代码原则直接否掉；**不采用** |

## 3. 约束自检（mainline INV / 红线）

- **INV-1（单一事实源）**：只搬入口，不动任何读面口径；设置弹层继续复用 `GET /projects/item` 的同一份 detail。
- **INV-2 / INV-5（写面唯一）**：设置弹层仍不写盘（`mcp.json` 由用户点保存，D39 不变）。
- **INV-3（永不 crash boot）**：`onSettings` 缺注入时**不渲染**按钮，不保留空实现兜底；`PanelShell` 结构变简单。
- **INV-4 / D22 / D27（令牌）**：新按钮复用 `.vibe-btn--secondary` 与 `Icon`，零新增颜色值。
- **D37（设置入口只在看板页）**：被本提案取代——入口不再随页面变化，而是跟着项目详情弹层走（见 D57）。
- **D38（功能级工具进所属面板的弹层）**：仍然成立，设置本来就是功能级弹层。

## 4. 变更文件

| 文件 | 变更 |
|---|---|
| `src/client/kernel/ui.js` | 删 `PanelSettingsButton`；头部组件清单同步 |
| `src/client/kernel/theme.js` | 删 `.vibe-settings-dock` / `.vibe-settings-btn`（含 focus-visible 选择器里的一项） |
| `src/client/app.js` | `PanelShell` 只渲染 children；`StudioFrame` 不再透传；`PAGE_WORKSPACE` 注入 `onSettings`；设置弹层 `onClose` / 返回都回项目详情 |
| `src/client/capabilities/projects/view/workspace-panel.js` | 动作区加「设置」（`data-vibe-open-settings`）；`WorkspaceSettingsPanel` 删「没选中项目」空态分支，返回文案改「返回项目详情」 |
| `src/client/app-probe.js` | 移除 `PanelSettingsButton` 导出 |
| `scripts/probe-client.mjs` | 2.5 节改为「外壳不挂浮动入口 + 产物无 dock 样式」；21 节全部改走「详情 → 设置」；新增「没打开项目时无设置入口」 |
| `docs/modules/index.json` | `ui-components` / `projects-workspace` / `project-mcp-ui` 的口径词同步（设置页 → 设置弹层） |

## 5. 验证（可判定）

1. `node scripts/build-client.mjs` + `node --check lib/client.js` 通过；
2. `node scripts/probe-client.mjs`：2.5 断言 `internals.PanelSettingsButton === undefined` 且产物里 `vibe-settings-dock` /
   `vibe-settings-btn` / `data-vibe-settings-dock` 均不出现；21 节「项目详情 → 设置」链路、刷新、返回、去纳管全部绿；
3. `node scripts/probe-host.mjs` 不变（路由零改动）；
4. `pnpm check` 全绿；
5. 实机：工作台主页左下角不再有「设置」；点项目卡进详情 → 动作区「功能图 · N」右侧出现「设置」→ 打开设置弹层，
   ✕ 与「返回项目详情」都回到项目详情；MCP 区块勾选保存仍写 `.vibe-studio/mcp.json`。

## 6. 需要你拍板（已拍板）

- 入口去向：**A 搬进项目详情动作区**（不删功能）——2026-11-15 用户选定。
- 后端是否一起删：**不删**（B 被否，同上）。

## 7. 实施记录

- 2026-11-15 实施完成：按路径 A 落地，`lib/client.js` 重新拼装；client 探针全绿（条数以脚本输出为准），
  host 探针零改动照常通过；`pnpm check` 全绿。实机验证需用户刷新 / 重启该 profile 的 GUI（client 与产物都变了）。
