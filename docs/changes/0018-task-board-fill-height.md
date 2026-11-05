---
status: done            # draft | approved | done | rejected
created: 2026-11-05
approved: 2026-11-05    # 用户当轮截图指定，按豁免项直接实施
scope: src/client/capabilities/tasks/view, scripts/probe-client.mjs
requires: R-22
issue: 任务看板列区只有内容高度，下方留大块空白；用户截图要求把看板（红框）拉长到面板可用区域（蓝框）。
---

# 0018 任务看板拉满可用高度（R-22 / v0.16.1）

> 关联需求：[R-22](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 前序提案：[0017](0017-task-board-p1.md)

## 1. 背景与问题

v0.16.0 的任务看板只按「列内容高度」渲染（`.vibe-board-col` 的 `min-height: 120px`），
即使窗口很高，列区下方也留出大块空白；用户 2026-11-05 用截图圈出看板（红框）与目标高度（蓝框），
要求「将红框部分直接拉长，大概蓝框位置」。

这是纯布局修正，不改数据、接口、路由与交互语义；属于 AGENTS.md §2 第 9 条的「用户当轮明确指定具体项」豁免，
仍按惯例补一份短提案与版本记录（v0.16.1）。

## 2. 目标与非目标

- **目标**：任务页在面板内**占满可用高度**——页头 / 筛选栏固定，看板吃掉剩余空间；
  列等高拉伸；列内卡片区独立纵向滚动；横向滚动仍由看板负责。
- **非目标**：不改 projects 四页布局、不改抽屉、不改看板宽度 / 列数 / 卡片样式、不引入拖拽，
  也不改任何 host / 数据契约。

## 3. 约束自检

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-4 零外部依赖 | 否 | 纯 CSS + 一个容器 div，无新依赖 |
| INV-8 文档与代码同变更 | 是 | README 版本历史 / 本提案 / changes 索引 / 探针计数同变更 |
| INV-9 先提案后代码 | 是（豁免项） | 用户当轮截图指定；补本提案留档 |
| D22 样式走设计令牌 | 否 | 新增类只用既有的 `vibe-*` 类名与布局属性，不含颜色值 |
| R-E 业务逻辑堆进组合根 | 无 | 只改 tasks 能力的 view 与样式块 |

## 4. 实现路径

| 路径 | 做法 | 代价 / 风险 | 结论 |
|---|---|---|---|
| **A（采用）** | 用 flex 高度链填满：`.vibe-root[data-vibe-studio-tasks]` → `.vibe-page` → `.vibe-body` → `.vibe-board` 全部 `.flex:1 1 auto + min-height:0`；列 `.align-self: stretch`；列内新增 `.vibe-board-col-body` 独立滚动 | 小；仅 CSS + 列内包一层 div，探针可断言结构 | **采用**：随窗口自适应，符合「拉长到可用区域」 |
| B | 给看板写死更大的 `.min-height`（如 520px） | 小；但窗口变大时仍有空白，窗口变小时出现整页滚动 | 不采用（不随窗口自适应） |
| C | 保留现结构，把看板放进固定高度的 `.calc(100vh - Npx)` | 中；N 依赖页头 / 筛选实际高度，换行时会算错 | 不采用（脆弱） |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/tasks/view/task-column.js` | 列头之下新增 `.vibe-board-col-body` 容器（空列提示 / 卡片 / 列内草稿都放进去） |
| `src/client/capabilities/tasks/view/theme.js` | 新增「填满可用高度」布局块：根 / 页 / body / 看板 flex 链、列等高、列内容区独立滚动 |
| `scripts/probe-client.mjs` | 新增 1 条断言：每列都有内容区、任务页根带布局锚点 |
| `README.md` / `docs/changes/README.md` / `docs/roadmap.md` / `docs/mainline.md` / `docs/structure.md` / `docs/capability-architecture.md` / `AGENTS.md` / `package.json` | 版本 0.16.1、版本历史、索引、探针计数 122 → 123 |

## 6. 行为变化

- 任务页看板在面板内拉满可用高度，列等高；卡片多时在列内滚动，页头 / 筛选栏固定。
- 其它页面、host 路由、数据结构、抽屉行为均不变。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 窗口极矮时看板被压到 `.min-height: 200px` 以下裁剪 | 出现整页内容溢出被隐藏 | 看板保留 200px 下限；窗口恢复后正常；必要时回滚本提交 |
| 列内滚动条与看板横向滚动条挤压 | 视觉略窄 2px | `.vibe-board-col-body` 已留 `.padding-right: 2px`；可再调 |
| projects 页面样式受影响 | 无 | 所有新规则都限定在 `.vibe-root[data-vibe-studio-tasks]` 作用域 |

## 8. 验证

- 自动化：`.pnpm check` 全绿；`probe-client` 122 → **123** 项（新增列内容区 / 布局锚点断言）。
- 实机：用户重启该 profile 的 GUI 后 →「任务」页：看板列等高、纵向下缘贴近面板内容区底部（设置按钮上方），
  横向滚动条仍在看板底部；卡片多时列内滚动；切回「项目」四页布局无变化。

## 9. 需要你拍板

- [x] 用户已用截图指定「把红框拉长到蓝框位置」；按路径 A 实施。

## 10. 实施记录

**2026-11-05 实施（v0.16.1）**：按路径 A 落地。

- `.vibe-root[data-vibe-studio-tasks]` 改为 flex 列、`.vibe-page` / `.vibe-body` / `.vibe-board` 逐层 `.flex:1 1 auto + min-height:0`，
  列 `.align-self: stretch` 且内容区 `.vibe-board-col-body` 独立滚动；列表撑满到面板内容区底部（设置按钮上方）。
- `.scripts/probe-client.mjs` 新增 1 条断言（列内容区 / 布局锚点），client 探针 122 → **123**；`.pnpm check` 全绿。
- 纯布局变更：host 零改动、projects 四页零改动、数据与接口不变；实机需用户重启 GUI 后确认观感。
