---
status: approved
created: 2026-11-06
approved: 2026-11-06
scope: src/host/capabilities/projects/controller, src/client/capabilities/projects/{model,viewmodel}, scripts/probe-{host,client}.mjs, docs
requires: R-30
issue: 纳管页填了「显示名称」就必然执行失败（PLAN_STALE）：预览请求不带 displayName、apply 带，两次计划摘要永远对不上。
---

# 0030 纳管预览带上显示名称（v0.23.8 / R-30）

> 关联需求：[roadmap R-30](../roadmap.md) · 约束基线：[mainline.md](../mainline.md)（INV-1 / INV-5 / INV-7）
> · 结构基线：[structure.md](../structure.md) · 前序提案：[0005](0005-adopt-page.md)（纳管子页）、
> [0008](0008-skills-catalog.md)（D20 预览参数化）

## 1. 背景与问题

**现象**（用户截图，2026-11-06）：在纳管子页对已有的 Obsidian 插件项目点「确认补齐」，
失败态显示「目标目录或模板已变化，计划已过期；请重新生成计划。」，日志区 `(暂无日志)`。

**根因**：`apply` 会用同一份入参重算计划并比对 `planDigest`，不一致即 `PLAN_STALE`
（[operations.js](../../src/host/capabilities/projects/controller/operations.js) 同步预检）。
而预览与执行的入参**本来就不同**：

| 请求 | 带的字段 |
|---|---|
| 预览 `GET /projects/item?path=`（client `fetchProjectDetail`） | `path` / `template` / `skills` / `mergeManifest` |
| 执行 `apply`（client `adoptApplyInputOf`） | 上面四项 + **`displayName`** + `planDigest` + `createdAt` |

目标目录**没有 `vibe-studio.json`** 时（纳管的大部分对象，自建的 Obsidian 插件仓都没有），
`displayName` 会参与模板渲染，并写进 manifest 的内容哈希 → 计入摘要
（[plan.js](../../src/host/capabilities/projects/model/plan.js) `digestOfPlan`）。
于是只要用户在纳管页填了显示名称：预览的摘要（显示名称 = 目录名）与执行重算的摘要（显示名称 = 用户填的）
**必不相同**，`PLAN_STALE` 100% 复现；不填显示名称则一切正常——这也解释了为什么探针一直没抓到。

**复现**（直接调用 host 引擎，按 client 两条路径的真实入参）：

| 场景 | 结果 |
|---|---|
| 显示名称留空（默认模板 / obsidian 模板 / 带技能） | 摘要一致 |
| 填显示名称（同上三种组合） | 摘要不一致（三个真实 obsidian 插件仓全部复现） |

**影响范围**：只影响纳管子页「确认补齐」；创建子页的 plan / apply 入参本就对称，不受影响；
纳管已带 manifest 的项目时 `displayName` 被 manifest 覆盖，也不受影响（但用户仍会看到预览里
显示名称与表单不一致）。

## 2. 目标与非目标

**目标**

1. `GET /projects/item` 增加只读查询参数 `displayName`，与 `template` / `skills` / `mergeManifest` 同口径（D20 补漏）。
2. client 纳管预览把表单里的显示名称传下去——预览与 apply 用同一份输入，摘要可复现。
3. 预览摘要里的「显示名称」终于等于用户填的内容（此前恒为目录名，是同一 bug 的观感面）。
4. 探针补上这条回归：预览带 / 不带 `displayName` 的摘要差异、带同一份输入可直接 apply。

**非目标**

- 不改摘要算法（不弱化「预览即执行」的保证）；不放宽 `PLAN_STALE`。
- 不改创建子页（入参已对称）、不改工作台 / 详情读面的默认行为（不传 `displayName` 时行为与现在完全一致）。
- 不新增路由（仍是 5 条）、不新增字段到响应。

## 3. 约束自检（对照 mainline）

| 约束 | 结论 |
|---|---|
| INV-1 单一实现源 | `displayName` 的取用（有 manifest 以 manifest 为准、没有则用入参、再退目录名）仍只在 host `buildPlan` 一处；client 只透传表单值 |
| INV-2 双半身单向契约 | client 只经既有只读路由 + 查询参数；host 不感知面板 |
| INV-3 永不 crash boot | 参数缺省 = 现状（不传即不生效）；非法值仍走既有 `INVALID_INPUT` 校验 |
| INV-4 零外部依赖 | 无新依赖 |
| INV-5 副作用只在点击后 | 预览仍只读；本改动不改变写盘时机 |
| INV-7 面板与工具共用 operation 层 | 只是把已有 operation 的一个入参从「仅执行」补到「预览 + 执行」两侧，仍是同一份 operation |
| INV-8 文档与代码同变更 | README / roadmap / mainline / 台账 / 提案索引同变更 |
| INV-9 先提案后代码 | 本提案；用户 2026-11-06 已选路径 A |
| D16 / D20 / D24 | 不新增路由；预览参数继续走查询串 |

## 4. 实现路径（≥ 2 条，用户已选 A）

| 路径 | 做法 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐 / 已选）** | 预览与执行同口径：`GET /projects/item` 增加 `displayName` 查询参数，client `fetchProjectDetail` 带上表单值 | host handlers + operations、client project-detail + use-adopt-wizard、探针 | 改 4 个源文件；完全符合 D20「预览与执行同一份输入」；旧 host 不认该参数时预览摘要与现在一致（只是仍会 PLAN_STALE） | **采用** |
| B | apply 忽略 `displayName`（无 manifest 时一律用目录名） | client adopt-form + host buildPlan | 改动最小；但用户填的名字静默失效，且配置面板仍显示一个不生效的字段 | 否（治标） |
| C | 摘要不再覆盖 manifest 内容哈希 | host plan.js | 能绕过本 bug，但破坏「预览即执行」的核心保证，其它漂移也会被放过 | 否（不安全） |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/projects/controller/handlers.js` | `ITEM`：读取 `displayName` 查询参数并并入 options |
| `src/host/capabilities/projects/controller/operations.js` | `project()`：`extra.displayName` 非空时写入 plan 入参（`trim` 后） |
| `src/client/capabilities/projects/model/project-detail.js` | `fetchProjectDetail`：`displayName` 非空时拼进查询串（与 apply 同口径） |
| `src/client/capabilities/projects/viewmodel/use-adopt-wizard.js` | `runScan` 把表单的 `displayName` 传给预览 |
| `scripts/probe-host.mjs` | 新增断言：预览带 `displayName` → 计划显示名称 / 摘要变化；同参数可 apply（不再 `PLAN_STALE`）；预览不带而执行带 → 仍 `PLAN_STALE`（护栏还在） |
| `scripts/probe-client.mjs` | 新增断言：填显示名称 → 预览请求 URL 带 `displayName`；确认补齐的 apply 入参带同一个值 + 预览的摘要 / `createdAt` |
| `docs/modules/index.json` | `projects-controller` / `projects-wizard` / `projects-workspace` 的 `updatedIn` → 0.23.8 |
| `docs/` / `README.md` / `package.json` | 提案索引、roadmap、D20 补注、版本历史、版本号 0.23.8 |

## 6. 行为变化

- 纳管子页：填了显示名称 → 预览的「显示名称」显示填写值、摘要按填写值计算 → 确认补齐可以正常执行
  （不再 `PLAN_STALE`）；manifest 写入所选显示名称。
- `GET /projects/item` 多一个**可选**查询参数 `displayName`（不传 = 与现在逐字一致）。
- 生产方其它调用方（工作台 / 设置页）不传该参数，行为不变。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 预览与执行仍可能因目录变化 `PLAN_STALE` | 这是护栏本意 | 保留；面板提示「重新生成计划」 |
| 旧 host（不认 `displayName`）+ 新 client | 预览摘要退回旧口径 → 填了显示名称仍 `PLAN_STALE` | 版本同源分发（插件 host / client 同一包），回滚本提交即恢复原状 |
| displayName 含特殊字符 | URL 编码由 client `encodeURIComponent` 处理 | 无需额外处理 |

## 8. 验证

- `node scripts/probe-host.mjs`：新增「纳管预览带显示名称」断言——
  带参数 → `plan.displayName` 为用户值且摘要变化；同参数 + 预览摘要 apply → `done` 且 manifest 写入该名称；
  预览不带、执行带 → 仍 409 `PLAN_STALE`（护栏保留）。
- `node scripts/probe-client.mjs`：新增渲染断言——填显示名称 → 预览 URL 含 `displayName=`，
  确认补齐 → apply 入参的 `displayName` / `planDigest` / `createdAt` 与预览一致。
- `pnpm check` 全绿（拼装 / 语法 / 两个探针 / 文档九件事 / 台账 / 检索）。
- 实机：重启该 profile 的 GUI → 纳管子页选一个已有 Obsidian 插件仓 → 填显示名称 → 生成差异预览
  （显示名称应为填写值）→ 确认补齐 → 完成，`vibe-studio.json` 的 `displayName` 为填写的名字。
  **验收标准**：不再出现 `PLAN_STALE`，且日志逐行出现、`vibe-studio.json` 落盘。

## 9. 需要你拍板

- [x] 实现路径 A（2026-11-06 用户「按A修复吧」）
- [x] 预览与执行必须用同一份输入（不放宽摘要校验）

## 10. 实施记录

**2026-11-06 实施（v0.23.8）**：按 §4 路径 A 落地。

- host：`handlers.js` 的 `ITEM` 读取 `displayName` 查询参数；`operations.project()` 非空时并入 plan 入参
  （`trim`；有 manifest 时仍以 manifest 为准，逻辑全部留在 `buildPlan`）。
- client：`fetchProjectDetail` 在 `displayName` 非空时拼查询串；纳管 `runScan` 传表单值——
  预览与 apply 的入参从此逐项对齐。
- 探针：host 新增「纳管预览带显示名称」三条断言（显示名称进计划与摘要 / 同参数可执行 /
  预览不带而执行带仍 `PLAN_STALE`）；client 新增「预览 URL 带 displayName、apply 带同一份」断言。
- 偏差：无（路径 A）。
- 遗留：目录 / 模板在预览后真的变化时仍会 `PLAN_STALE`（护栏本意）；实机待用户重启该 profile 的 GUI 后按 §8 验收。
