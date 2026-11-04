---
status: done            # 用户当轮指定「把下面的 DSH 插件 / Obsidian 插件项目 这些字改成 vibe coding 项目」→ 视为已批准并直接实施，路径 A 记录在案
created: 2026-11-04
approved: 2026-11-04
scope: src/client, package.json, docs
requires: R-19
issue: 主页副标题仍写"DSH 插件 / Obsidian 插件项目"（把能力窄化成两类模板），用户要求改成"vibe coding 项目"
---

# 0012 主页副标题改为 vibe coding 项目（R-19）

> 关联需求：[R-19](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 相关提案：[0003](0003-home-dashboard.md)（主页看板，副标题文案出处）、[0011](0011-vibe-studio-title.md)（同页标题改名）。

## 1. 背景与问题

主页页头副标题（`src/client/view/dashboard-panel.js` 的 `p.vibe-subtitle`）写着
「看见、创建、纳管由 Vibe Studio 管理的 **DSH 插件 / Obsidian 插件项目**。」。这句把工作台的能力窄化成了
两类模板，而模板只是**落点**——工作台定位是 vibe coding 项目管理，后续还有详情 / 会话交接等能力。

用户在同一个页头上继续指定：「把下面的 DSH 插件 / Obsidian 插件项目 这些字改成 vibe coding 项目」。
属 [AGENTS.md](../../AGENTS.md) §2 第 9 条「用户当轮已明确指定具体项」的豁免情形，直接实施并记录路径。

## 2. 目标与非目标

**目标**

1. 主页副标题改为「看见、创建、纳管由 Vibe Studio 管理的 **vibe coding 项目**。」；
2. 重新拼装 `lib/client.js`，文档 / 版本同步（v0.11.2）。

**非目标**

- 不改模板清单 / 模板下拉（仍 DSH 插件 / Obsidian 插件两种，属真实能力，不是文案）；
- 不改卡片 / 空态 / 创建 / 纳管子页文案，不改 README / 产品愿景里对产品范围的客观描述
  （"首批是 DSH 插件与 Obsidian 插件"是能力事实，不是页头文案）；
- 不改 slot / 路由 / 数据形状 / 交互。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 ~ INV-7 | 否 | 纯展示文案，不新增校验 / 通信 / 依赖 / 写盘 / 任务。 |
| INV-8 文档与代码同变更 | 是 | README（横幅 / 版本历史）、roadmap（R-19）、changes 索引、mainline、AGENTS.md、`cordis.patch.yml` 注释同步。 |
| INV-9 先提案后代码 | 是（豁免） | 用户当轮明确指定具体项；本文件为提案记录。 |
| 红线 R-A ~ R-K | 无 | 未复制规则 / 未在 client 读写文件 / 未引依赖 / 未换框架 / 未重启 DSH。 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A：**只改主页副标题** | `dashboard-panel.js` 一处字符串 →「…管理的 vibe coding 项目。」 | 1 行源码 + 构建产物 + 文档 | 最小、贴合用户圈选范围；模板能力仍在模板下拉里如实呈现 | **采纳** |
| B：连 README / 产品愿景 / 空态一起改 | 把文档与各处引导里的"DSH 插件 / Obsidian 插件"统一改成"vibe coding 项目" | 多处文案 + 文档 | 会把"实际只支持两类模板"的事实写糊；用户只圈了页头副标题 | 不推荐 |
| C：保留技术说明「项目（DSH 插件 / Obsidian 插件等）」 | 副标题写品牌 + 举例 | 1 处 | 用户指定文案就是"vibe coding 项目"，加举例属改需求 | 不推荐 |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/view/dashboard-panel.js` | `p.vibe-subtitle` 文案 →「看见、创建、纳管由 Vibe Studio 管理的 vibe coding 项目。」 |
| `lib/client.js` | 重新拼装（产物随源码提交） |
| `package.json` | v0.11.2；描述补一条 |
| `README.md` / `docs/roadmap.md` / `docs/mainline.md` / `docs/changes/README.md` / `AGENTS.md` / `cordis.patch.yml` | 版本横幅、状态与索引同步 |

## 6. 行为变化

- 主页副标题显示「看见、创建、纳管由 Vibe Studio 管理的 vibe coding 项目。」（原"DSH 插件 / Obsidian 插件项目"）；
- 其余不变：标题「Vibe Studio」、按钮、卡片、空态、创建 / 纳管子页、模板下拉、路由与数据形状均不变；
- 版本 0.11.2；client 产物变化，需用户重启该 profile 的 GUI 才看到（红线 R-J）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 文案与模板能力看起来不匹配 | 用户以为支持任意项目类型 | 模板下拉仍如实列出两种模板（页面内可见）；需要时再补说明文案 |
| 忘记重建产物 | GUI 仍显示旧副标题 | `pnpm check` 会重建并校验一致 |

## 8. 验证

自动化：`pnpm check` 全绿（host 48 / client 78 项断言不变——副标题不是断言对象，断言数不变；文档闸门通过）；
`node scripts/build-client.mjs --check` 产物一致。

实机（需用户重启该 profile 的 GUI，红线 R-J）：左栏「工作台」→ 主页页头应为
**「Vibe Studio」** + 副标题「看见、创建、纳管由 Vibe Studio 管理的 **vibe coding 项目**。」，
右上角三个按钮与卡片不变。

验收标准（可判定）：主页 `.vibe-subtitle` 文本 === `看见、创建、纳管由 Vibe Studio 管理的 vibe coding 项目。`

## 9. 需要你拍板

- [x] 实现路径：**A（只改主页副标题）**；若要连文档 / 空态一起统一措辞，请说（路径 B）。
- [ ] 是否要在副标题后补一句"（模板支持 DSH 插件 / Obsidian 插件）"以免误解（本轮未加）。

## 10. 实施记录

（2026-11-04，用户当轮指定「把下面的 DSH 插件 / Obsidian 插件项目 这些字改成 vibe coding 项目」，
按 AGENTS.md §2 第 9 条豁免项直接实施；路径 A）

- **client**：`src/client/view/dashboard-panel.js` 的 `p.vibe-subtitle` 文案改为
  「看见、创建、纳管由 Vibe Studio 管理的 vibe coding 项目。」；标题、按钮、卡片、子页文案均未动。
- **产物**：`node scripts/build-client.mjs` 重建 `lib/client.js`（随源码提交）。
- **验证**：`pnpm check` 全绿（host 48 / client 78 项断言不变 + 文档闸门）。
  **实机验收待用户重启该 profile 的 GUI 后按 §8 看副标题**。
- **与提案的偏差**：无。
