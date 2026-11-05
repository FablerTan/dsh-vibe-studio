---
status: done            # draft | approved | done | rejected
created: 2026-11-05
approved: 2026-11-05    # 用户当轮截图指定，按豁免项直接实施
scope: src/client/capabilities/tasks/view, scripts/probe-client.mjs
requires: R-22
issue: 任务卡右下角的状态下拉框占空间且与看板语义重复；用户要求去掉下拉，改成直接拖动卡片到其他列修改状态。
---

# 0019 任务卡拖拽改状态（R-22 / v0.16.2）

> 关联需求：[R-22](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 前序提案：[0017](0017-task-board-p1.md)（P1 明确不做拖拽）· [0018](0018-task-board-fill-height.md)（看板拉满高度）

## 1. 背景与问题

v0.16.1 的任务卡右下角有一个原生 `.vibe-task-move` 状态下拉（截图中红框）：占掉整行宽度、
与「拖到别的列」的看板直觉重复，卡片也显得拥挤。用户 2026-11-05 截图指定：**去掉下拉框，改成直接拖动修改状态**。

这是 tasks 能力的交互增强：不改数据契约、host 侧与存储零改动；P1 曾把「拖拽」列为非目标（原生 DnD 无法在假 React 探针里
真实模拟），本轮按用户明确要求补上，并在探针里用「事件处理器 + 状态断言」覆盖拖拽流程。

## 2. 目标与非目标

- **目标**：整卡可拖拽（原生 HTML5 DnD，无第三方库）；拖到任意列即调用既有 `.move` 流程（带 `.revision`，
  409 自动重拉）；拖拽悬停时目标列高亮；拖拽中卡片半透明；去掉卡片内状态下拉。
- **非目标**：不做触摸端拖拽（HTML5 DnD 桌面限定，GUI 为桌面 web）、不做列内手工排序 `.position`、
  不改抽屉里的「状态」下拉（保留为键盘 / 无障碍的移动入口）、不改 host 契约与看板列语义。

## 3. 约束自检

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-2 双半身契约 | 否 | 仅 client View / ViewModel 事件接线，仍走 `.POST /tasks/operations/move` |
| INV-4 零外部依赖 | 否 | 原生 `.draggable` / `.dragstart` / `.dragover` / `.drop`，无新依赖 |
| INV-5 副作用只在用户动作后 | 否 | 只有 drop 才发写请求；拖拽中不发请求 |
| INV-6 长任务不阻塞 | 否 | 仍走既有同步 CRUD 与 409 重拉 |
| INV-8 文档同变更 | 是 | README / 本提案 / changes 索引 / roadmap / 探针计数同变更 |
| INV-9 先提案后代码 | 是（豁免项） | 用户当轮截图指定；补本提案留档 |
| D22 设计令牌 | 否 | 高亮只用 `.vibe-` 类 + 既有令牌（`.--dsw-alias-state-business-primary` 等），无写死颜色 |
| R-B client 读写文件 | 无 | 仍只经 HTTP / ViewModel |

## 4. 实现路径

| 路径 | 做法 | 代价 / 风险 | 结论 |
|---|---|---|---|
| **A（采用）** | 原生 HTML5 DnD：卡片 `.draggable` + `.onDragStart/DragEnd`；列 `.onDragOver/onDrop/onDragLeave`；板级持有 `.draggingId` / `.dragOverColumn`，drop 时调既有 `.move` | 小；桌面限定；假 React 只能模拟事件处理器，真实拖拽靠实机走查 | **采用**：零依赖、与现有 move 流程完全复用 |
| B | Pointer Events 自绘拖拽（ghost 跟随、触摸可用） | 大；要自己算命中列、处理滚动与指针捕获，探针更难覆盖 | 不采用（P1 不需要触摸端） |
| C | 保留状态下拉 + 同时支持拖拽 | 小；但用户明确要求「去掉红框下拉框」 | 不采用（违背用户指定） |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/tasks/view/task-card.js` | 删除卡片内 `.vibe-task-move` 下拉；卡片加 `.draggable` / `.onDragStart` / `.onDragEnd`，拖拽中 `.data-dragging` |
| `src/client/capabilities/tasks/view/task-column.js` | 列加 `.onDragOver` / `.onDragLeave` / `.onDrop`，`.data-drag-over` 高亮；卡片透传拖拽 props |
| `src/client/capabilities/tasks/view/task-board-panel.js` | 新增 `.draggingId` / `.dragOverColumn` 状态与 `.startDrag` / `.endDrag` / `.dropOnColumn`（复用 `.moveTaskTo`） |
| `src/client/capabilities/tasks/view/theme.js` | 删除 `.vibe-task-move` 样式；新增拖拽光标 / 半透明 / 悬停列高亮样式（仅既有类名与令牌） |
| `scripts/probe-client.mjs` | 拖拽流程断言：整卡可拖、无下拉、悬停高亮、drop 调 move、409 与写失败回归；123 → 124 项 |
| 文档 | README 用法 / 版本历史 0.16.2、changes 索引、roadmap 记录、探针计数同步 |

## 6. 行为变化

- 任务卡不再显示状态下拉；**按住卡片拖到另一列松开**即改状态（带 revision，409 自动刷新）。
- 拖拽悬停时目标列描边高亮；拖拽中卡片半透明。
- 详情抽屉里的「状态」下拉保留（键盘 / 无障碍入口）；其它页面与接口不变。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 触摸 / 触控板长按拖拽在 HTML5 DnD 下不生效 | 移动端不可用（本 GUI 为桌面） | 抽屉「状态」下拉仍可移动；需要触摸端时另开路径 B |
| 拖出看板 / 拖到空白处不会发请求 | 无副作用，拖拽状态在 dragend 清空 | `endDrag` 兜底；实机走查 |
| 假 React 探针无法验证真实拖拽手感 | 只能验证事件接线与状态机 | 实机步骤写进 §8；样式走查 |
| 误拖导致状态变化 | 每次变更都有 revision + 活动审计 | 抽屉可改回；活动时间线可追溯 |

## 8. 验证

- 自动化：`.pnpm check` 全绿；`.probe-client` 123 → **124** 项（新增「整卡可拖、无状态下拉」；move / 409 / 写失败三条断言改为拖拽触发）。
- 实机（重启该 profile 的 GUI 后）：
  1. 卡片右下角不再有下拉框；
  2. 拖动「待办」卡片到「进行中」列 → 卡片换列、列计数变化，刷新后仍在；
  3. 拖动悬停时目标列描边高亮，拖拽中卡片半透明；
  4. 两个窗口先后拖同一任务 → 后拖出现「该任务已被修改，已刷新」；
  5. 停 host 服务后拖拽 → 错误条提示，卡片留在原列；
  6. 抽屉里「状态」下拉仍可移动（键盘 / 无障碍）。

## 9. 需要你拍板

- [x] 用户已截图指定「去掉下拉框，改成直接拖动修改状态」；按路径 A 实施。

## 10. 实施记录

**2026-11-05 实施（v0.16.2）**：按路径 A 落地。

- 卡片去掉 `.vibe-task-move` 下拉，整卡 `.draggable`；列作为放置目标，板级 `.draggingId` / `.dragOverColumn`
  驱动高亮与 `.dropOnColumn`（复用 `.moveTaskTo` → `.source.move`）。抽屉状态下拉保留。
- 探针新增拖拽事件模拟（dragstart → dragover → drop），move / 409 / 写失败三条用例改为拖拽触发；
  `.probe-client` 123 → **124**，`.pnpm check` 全绿。
- 纯 client 交互变更：host / 存储 / 路由 / 数据结构零改动；实机需用户重启 GUI 后验证拖拽手感与高亮。
