---
status: done            # 用户当轮指定「更改这个标题，显示为 Vibe Studio」→ 视为已批准并直接实施，路径 A 记录在案
created: 2026-11-04
approved: 2026-11-04
scope: src/client, scripts, package.json, docs
requires: R-18
issue: 主页页标题仍是「项目看板」，与产品名 / 副标题（"由 Vibe Studio 管理"）不一致；用户要求显示为 Vibe Studio
---

# 0011 主页页标题改为 Vibe Studio（R-18）

> 关联需求：[R-18](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 相关提案：[0003](0003-home-dashboard.md)（主页看板，页标题文案的最初出处）、
> [0010](0010-dsh-ui-style.md)（DSH 风格样式，`vibe-title` 类名在此定稿）。

## 1. 背景与问题

主页看板的页头（`src/client/view/dashboard-panel.js` 的 `h('h2', { className: 'vibe-title' }, '项目看板')`）
在 v0.5.0 落地时叫「项目看板」。v0.11.0 统一 DSH 风格后，页头规格与「插件」页对齐，但标题文案仍是内部叫法：
同一屏里副标题写着"看见、创建、纳管由 **Vibe Studio** 管理的 DSH 插件 / Obsidian 插件项目"，
标题却是「项目看板」，读起来像两个产品。

用户当轮把主页页头圈出来要求：「更改这个标题，显示为 **Vibe Studio**」。属
[AGENTS.md](../../AGENTS.md) §2 第 9 条「用户当轮已明确指定具体项」的豁免情形，直接实施并在此记录路径。

## 2. 目标与非目标

**目标**

1. 主页页头 `<h2 class="vibe-title">` 的文案由「项目看板」改为「Vibe Studio」；
2. 探针把标题断言从"渲染文本里包含"改为按 `.vibe-title` **精确断言**（避免副标题里也含 "Vibe Studio" 造成假通过）；
3. 重新拼装 `lib/client.js`（产物随源码提交），文档 / 版本同步（v0.11.1）。

**非目标**

- 不改左栏入口 label「工作台」（`sidebar.panellist`，那是**入口**名，不是页标题）；
- 不改副标题、创建子页（「新建项目」）与纳管子页（「纳管已有项目」）的页标题；
- 不改 slot / 路由 / 数据形状 / 交互流程，不动 host 半身；
- 不做 locale 双语（R-14 未开工），文案仍写死中文 / 品牌名。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 纯展示文案，不新增校验 / 推导。 |
| INV-2 双半身单向契约 | 否 | 只改 client 的一个字符串，不新增通信。 |
| INV-3 永不 crash boot | 否 | 不改注册 / 降级路径。 |
| INV-4 零外部运行时依赖 | 否 | 无新增依赖，`lib/client.js` 仍自包含。 |
| INV-5 副作用只在用户点击后 | 否 | 纯渲染文案。 |
| INV-6 长任务不阻塞 | 否 | 不涉及任务。 |
| INV-7 面板与工具共用 operation 层 | 否 | 不涉及 operation。 |
| INV-8 文档与代码同变更 | 是 | README（横幅 / 用法 / 版本历史）、roadmap（R-18）、changes 索引、mainline 版本基线、AGENTS.md、`cordis.patch.yml` 注释一并更新。 |
| INV-9 先提案后代码 | 是（豁免） | 用户当轮明确指定具体项，属 AGENTS.md §2 第 9 条豁免；本文件为提案记录。 |
| 红线 R-A ~ R-K | 无 | 未复制规则 / 未在 client 读写文件 / 未引依赖 / 未改写盘口径 / 未换框架 / 未重启 DSH。 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A：**只改主页 h2 文案** | `src/client/view/dashboard-panel.js` 一处字符串「项目看板」→「Vibe Studio」；探针改精确断言；重建产物 | 1 行源码 + 探针 + 文档 | 最小；左栏仍叫「工作台」，入口名与页名不完全一致（但入口是"工作台"这一容器名，页名是产品名，语义可接受） | **采纳** |
| B：标题 + 左栏入口一起改名 | 同时改 `model/constants.js` 的 `panelLabel`「工作台」→「Vibe Studio」 | 源码 2 处 + 探针 + 文档 | 左栏与「插件」页的既有叫法全变，用户只圈了页头；入口名「工作台」是定位（容器），改名反而丢信息 | 不推荐 |
| C：复合标题「Vibe Studio 工作台」 | 主页 h2 写成品牌 + 容器名 | 1 处字符串 | 用户指定文案就是「Vibe Studio」，加词属改需求；且页头已有副标题解释用途 | 不推荐 |

> 选路说明：用户当轮指定的就是页头这一个标题，A 最贴合；B / C 会把改动扩到入口命名与产品口径，属"顺手一起做"。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/view/dashboard-panel.js` | 主页 `h2.vibe-title` 文案「项目看板」→「Vibe Studio」 |
| `scripts/probe-client.mjs` | 新增 `titleOf(nodes)` 辅助；3 处标题断言（主页渲染 / 回到看板 ×2）改为按 `.vibe-title` 精确断言 |
| `lib/client.js` | 重新拼装（产物随源码提交） |
| `package.json` | v0.11.1；描述补一条 |
| `README.md` | 状态横幅、用法（页标题）、版本历史 |
| `docs/roadmap.md` | 当前状态 v0.11.1、需求池 R-18、维护注记 |
| `docs/mainline.md` | 版本基线与状态注记 |
| `docs/changes/README.md` | 当前状态、本提案索引行 |
| `AGENTS.md` | 版本横幅 |
| `cordis.patch.yml` | 注释里的当前状态与面板说明 |

## 6. 行为变化

- 主页页头显示「Vibe Studio」（原「项目看板」）；
- 其余不变：左栏入口仍「工作台」；创建 / 纳管子页标题、按钮、卡片、空态、错误态、路由、数据形状全部不变；
- 版本 0.11.1；client 产物变化，需用户重启该 profile 的 GUI 才看到新标题（红线 R-J，不自行重启）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 标题与左栏「工作台」叫法不一致 | 用户可能疑惑两个名字 | 入口是容器名、页名是产品名；如要统一，按路径 B 另开需求 |
| 探针断言依赖 `.vibe-title` 类名 | 将来改类名会连带改探针 | 类名是 view 层约定（0010 定稿），同变更一起改即可 |
| 忘了重建 `lib/client.js` | GUI 仍显示旧标题 | `pnpm check` 里 `build-client.mjs` 会重建，`--check` 校验一致 |

## 8. 验证

自动化：

```bash
pnpm check                       # 语法 + 拼装 + host 48 项 + client 78 项 + 文档闸门
node scripts/build-client.mjs --check    # 产物与源码一致
```

- 期望输出：`✔ client probe 通过：78 项断言`（标题改为 `.vibe-title` 精确断言）、`✔ 文档校验通过`。

实机（需用户重启该 profile 的 GUI，本机不自行重启，红线 R-J）：

1. 重启 GUI → 左栏「工作台」→ 主页页头应显示 **「Vibe Studio」**，副标题与按钮不变；
2. 点「新建项目」/ 「纳管已有项目」→ 子页标题仍是「新建项目」/「纳管已有项目」；回到主页标题仍为「Vibe Studio」。

验收标准（可判定）：主页 `.vibe-title` 文本 === `Vibe Studio`，左栏入口 label 仍为「工作台」。

## 9. 需要你拍板

- [x] 实现路径：**A（只改主页 h2 文案）**；若要连左栏入口一起改名，请说（路径 B）。
- [ ] 左栏入口是否也要改成「Vibe Studio」（本轮按"只改页头"处理，未改）。

## 10. 实施记录

（2026-11-04，用户当轮指定「更改这个标题，显示为 Vibe Studio」，按 AGENTS.md §2 第 9 条豁免项直接实施；路径 A）

- **client**：`src/client/view/dashboard-panel.js` 的 `h2.vibe-title` 文案改为「Vibe Studio」；
  左栏入口 `panelLabel`、副标题、创建 / 纳管子页标题均未动。
- **探针**：`scripts/probe-client.mjs` 新增 `titleOf(nodes)`（取 `.vibe-title` 节点的文本），
  3 处标题断言由 `text.includes('项目看板')` 改为 `assert.equal(titleOf(nodes), 'Vibe Studio')`；
  断言总数仍 78 项。
- **产物**：`node scripts/build-client.mjs` 重建 `lib/client.js`（随源码提交）。
- **验证**：`pnpm check` 全绿（host 48 / client 78 项 + 文档闸门）。
  **实机验收待用户重启该 profile 的 GUI 后按 §8 看主页标题**。
- **与提案的偏差**：无。
