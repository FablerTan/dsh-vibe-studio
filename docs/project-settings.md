# 项目设置弹层（项目详情 → 设置）

> 当前口径（v0.85.0 起改为 Tab 分栏）。本文只写**现在怎么工作**；逐版本变化看 [changelog](changelog.md)，
> 当初为什么收进弹层看 [提案 0071](changes/0071-settings-entry-into-project-detail.md) 与 [D57](decisions.md)。

低频、项目级的内容都住在项目详情的「设置」弹层里：一次只渲染一个分区，避免四个模块纵向堆成一条长页。

## 1. 入口与状态归属

- 项目详情动作区「设置」→ 打开设置弹层，默认停在「插件事实」。
- 项目详情状态块「去「设置 → 技能」安装」→ 打开设置并直达「技能（本项目）」。
- 当前 tab 由组合根持有（`src/client/app.js` 的 `settingsTab`）：关闭再打开重置回「插件事实」；
  设置视图本身不持状态（`props.tab` / `props.onTab`），探针可以纯函数渲染。
- 它不是全局入口：没有项目就没有这个弹层，因此没有「先打开项目」的空态分支；
  复用项目详情的同一份 detail，不额外请求。

## 2. 四个分区

| id | 标题 | 内容 | 写盘边界 |
| --- | --- | --- | --- |
| `facts` | 插件事实 | manifest 元信息（v0.24.1 起从主页移入） | 只读 |
| `mcp` | MCP（本项目） | 全局 MCP 行按项目白名单收窄 | 用户点保存才写 `.vibe-studio/mcp.json`（D39 / D57） |
| `skills` | 技能（本项目） | 安装 / 更新 / 重置 / 删除 / 标记定制 | 由 host `skill-ops` 写项目 `.agents/skills` |
| `diff` | 补齐差异 | 统计 / 文件树 / manifest 与 git 动作 / 警告 | 只读；补齐仍在纳管子页确认 |

底部「去纳管子页补齐」是页面级动作，不属于任何 tab。

## 3. 结构与可及性

- 页头下是一条 Tab 轨道（`role=tablist`），每个 tab 是 `button[role=tab]`，`aria-selected` 与 `data-active` 同步；
  当前面板是 `role=tabpanel`，`aria-labelledby` 指回对应的 `#vibe-settings-tab-<id>`。
- 面板 `id` 固定为 `vibe-settings-panel-<id>`；同一时刻只有一个面板在 DOM 里。
- 样式走宿主令牌（`.vibe-ws-tabs` / `.vibe-ws-tab` / `.vibe-ws-panel`），不写死主题色。

## 4. 实现位置

| 层 | 位置 |
| --- | --- |
| 视图 | `src/client/capabilities/projects/view/workspace-panel.js`（`SETTINGS_TABS` / `WorkspaceSettingsPanel`） |
| 组合根 | `src/client/app.js`（`settingsTab`、`openSettings(tab)`） |
| 样式 | `src/client/capabilities/projects/view/theme.js` |
| 断言 | `scripts/probe-client.mjs` 的设置 tab 用例 |
| 设计稿 | [`.vibe-studio/sketch/vibe-studio-workbench.html`](../.vibe-studio/sketch/vibe-studio-workbench.html)（设置弹层；场景 `settings-skills` / `settings-mcp`） |
