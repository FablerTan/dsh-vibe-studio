---
status: done
created: 2026-11-05
approved: 2026-11-05    # 用户当轮截图指出「技能已经安装了」但工作台仍报缺失 → 按推荐路径 A 直接修复（AGENTS §2.9 豁免）
scope: src/host/capabilities/projects/{model/skills.js,controller/operations.js}, src/client/capabilities/projects/{model/project-detail.js,model/project-status.js,view/workspace-panel.js,app.js}, scripts/probe-{host,client}.mjs, docs, vibe-studio.json
requires: R-28
issue: 工作台把「manifest.skills 里没声明」当成「项目里没有技能副本」，对「副本已安装、manifest 未声明」的项目（本仓自己即是）误报「项目里还没有 project-status 技能」。
---

# 0029 项目工作台的技能安装判定（v0.23.7 / R-28 修正）

> 关联需求：[roadmap R-28](../roadmap.md) · 约束基线：[mainline.md](../mainline.md)（INV-1 / INV-3 / INV-5 / INV-10）
> · 结构基线：[structure.md](../structure.md) · 前序提案：[0022](0022-project-workspace.md)

## 1. 背景与问题

**现象**（用户截图，2026-11-05）：项目工作台的红框提示写着
「项目里还没有 project-status 技能（内容资产），状态库暂时没人维护」，但项目里
`.agents/skills/project-status/SKILL.md` 已经存在（同一提交 8b80dd5 补齐了副本，DSH 会话也已加载该技能），
状态库 `.vibe-studio/status.json` 也一直由该技能维护。

**根因**：v0.19.0（[提案 0022](0022-project-workspace.md) §10 偏差 1）把「技能是否未声明」
实现为 `manifest.skills.includes('project-status')`。manifest 的 `skills` 只是**声明**（创建 / 纳管时选了哪些），
副本却可能由纳管子页复制、被手工补齐或由其它流程安装——声明与文件是两件事。
本仓演示项目正是「副本已装、manifest 为空」，于是提示既说技能缺失、又说状态库没人维护，两条都与事实相反。

**影响范围**：只影响工作台状态块的提示与补齐入口；状态库解析、待办、差异预览、任务均不受影响。
提示的存在还会把用户引向「去纳管子页补齐技能」——但副本已在，补齐是空操作。

## 2. 目标与非目标

**目标**

1. 技能「装没装」以**项目技能落点目录里的副本**为准：host 只读扫描模板 `skills.dir`，
   有 `SKILL.md` 的子目录即安装（与插件资产目录的发现规则一致）。
2. `GET /projects/item` **增量返回** `skillsState: { dir, installed, error }`（不新增路由，沿用 D16 / D20 / D24 / D30）。
3. client 只在**确实没有副本**时提示补齐；扫描缺失 / 失败 / 未纳管时按「未知」降级，不显示「未安装」结论。
4. 顺带把本仓演示项目的 `vibe-studio.json` 声明与实际对齐（`skills` 补上两个内容资产技能）。

**非目标**

- 不自动写 manifest / 不自动复制技能（写盘仍只在纳管子页确认后发生，INV-5）。
- 不把技能副本当成「是否被管理」的判定依据（锚点仍只有 `vibe-studio.json`，INV-10）。
- 不改成扫描整个项目找技能（只认模板声明的落点，避免猜）；不扩展技能目录上限以外的行为。

## 3. 约束自检（对照 mainline）

| 约束 | 结论 |
|---|---|
| INV-1 单一实现源 | 技能落点（`skills.dir`）仍由**模板元数据 + host 引擎**给出；扫描规则写在 host `model/skills.js` 一处，client 只展示 host 结论 |
| INV-2 双半身单向契约 | client 只经 `GET /projects/item` 取 `skillsState`，不直读项目文件 |
| INV-3 永不 crash boot | 目录不存在 = 未装（不是错误）；读失败只给 `error`，client 按「未知」不提示；未纳管 / 缺字段同样不猜 |
| INV-4 零外部依赖 | 只用 `node:fs/promises` / `node:path` |
| INV-5 副作用只在点击后 | 详情读面只读；扫描不写盘、不缓存 |
| INV-8 文档与代码同变更 | README / roadmap / mainline / 台账同变更 |
| INV-9 先提案后代码 | 本提案；用户当轮报告缺陷属「明确指定具体项」，按推荐路径 A 直接实施 |
| INV-10 单一锚点 | `skillsState` 不参与 `managed` 判定（探针断言） |
| D16 / D20 / D24 / D30 读面增量 | 只加字段，不新增路由 |

## 4. 实现路径

| 路径 | 做法 | 代价与风险 | 结论 |
|---|---|---|---|
| **A（推荐 / 已选）** | host 用模板 `skills.dir` 解析项目落点并扫描 `SKILL.md`；`GET /projects/item` 增量返回 `skillsState`；client 只按扫描结论提示 | 改 3 个 host/client Model + 1 个 View + 探针；多一次 readdir（项目详情本来就读状态库 / 台账） | **采用** |
| B | client 侧启发式：状态库可读就认为技能已装 / 不提示 | 零 host 改动；但「装了技能还没写状态库」仍会误报，且把两条事实混成一条 | 否 |
| C | 只改本仓 `vibe-studio.json` 声明（数据修复） | 最小；但插件对其它项目仍会误报，问题只是被演示数据掩盖 | 否 |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/projects/model/skills.js` | 新增 `detectInstalledSkills(dir)`：按 `SKILL.md` 发现项目内已安装副本（目录不存在 = 没装、读失败给 error、上限 100） |
| `src/host/capabilities/projects/controller/operations.js` | `project()` 增量返回 `skillsState`：模板 `skills.dir` + `assertSafeRelPath` 解析落点后扫描；越界 / 模板异常 = null |
| `src/client/capabilities/projects/model/project-detail.js` | 白名单挑出 `skillsState`（`normalizeSkillsState`） |
| `src/client/capabilities/projects/model/project-status.js` | `statusSkillMissingOf(manifest)` → `statusSkillStateOf(detail)`（`installed` / `missing` / `unknown`） |
| `src/client/capabilities/projects/view/workspace-panel.js` | 状态块只在 `skillState === 'missing'` 时显示补齐提示 |
| `src/client/app.js` | `__internals` 导出改名（探针用） |
| `scripts/probe-host.mjs` | 第 16 节补技能副本状态断言（无副本 / 有副本 / 无 `SKILL.md` 目录不算 / 不影响 managed） |
| `scripts/probe-client.mjs` | Model 断言改 `statusSkillStateOf`；渲染补「已安装但 manifest 未声明 → 不提示」回归 |
| `vibe-studio.json` | 演示项目声明与副本对齐：`skills: ["project-modules","project-status"]` |
| `docs/` / `README.md` / `package.json` | 版本历史、roadmap、D36、台账 `updatedIn` / guard、版本 0.23.7 |

## 6. 行为变化

- 工作台状态块：项目里已有 `project-status` 副本 → 不再显示「还没有技能 / 状态库没人维护」与补齐按钮；
  只有确实没有副本时才提示，按钮行为不变（仍只预填、不写盘）。
- `GET /projects/item` 响应多一个 `skillsState` 字段（旧 client 不读即忽略，前后兼容）。
- 本仓 manifest 的 `skills` 从空数组变为两个技能（声明与副本一致）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 模板 `skills.dir` 写错 / 越界 | 扫描落点为空或不执行 | `assertSafeRelPath` 拒绝 → `skillsState` 为 null → client 不提示（不会误报缺失） |
| 落点目录不可读 | 无法判断是否安装 | 返回 `error`，client 按「未知」不提示 |
| 旧 host / 新 client（或反之） | 字段缺失 | `skillsState` 缺省为 null → 不提示；无崩溃 |

## 8. 验证

- `node scripts/probe-host.mjs`：第 16 节新增「技能副本状态」断言（无副本 → `installed: []`；
  有 `SKILL.md` → 列出；无 `SKILL.md` 的目录不算；`managed` 不受影响）。
- `node scripts/probe-client.mjs`：Model 三态（已安装 / 缺失 / 未知）+ 白名单归一化 +
  「manifest 未声明但副本已安装 → 不显示提示与补齐按钮」的渲染回归。
- `pnpm check` 全绿（含文档配对 / 台账 / 检索）。
- 实机：重启该 profile 的 GUI 后打开本仓的项目工作台 → 状态块不再出现红框提示；
  删掉 `.agents/skills/project-status`（仅测试）再刷新 → 提示重新出现 → 恢复目录。

## 9. 需要你拍板

- [x] 实现路径 A（按推荐；用户当轮报告缺陷，直接修复）
- [x] 扫描结论未知时不提示（宁可少提示，也不误报「未安装」）

## 10. 实施记录

**2026-11-05 实施（v0.23.7）**：用户截图指出「技能已经安装了」但工作台仍报缺失 → 按 §4 路径 A 直接修复（AGENTS §2.9 豁免）。

- host：`model/skills.js` 新增 `detectInstalledSkills(dir)`（按 `SKILL.md` 发现、目录缺失 = 没装、读失败给 error、上限 100）；
  `controller/operations.js` 新增 `skillsStateOf()`（模板 `skills.dir` + `assertSafeRelPath` 解析落点），
  `project()` 增量返回 `skillsState`。
- client：`model/project-detail.js` 白名单挑出 `skillsState`；`model/project-status.js` 的
  `statusSkillMissingOf(manifest)` 改为 `statusSkillStateOf(detail)`；`view/workspace-panel.js`
  只在 `skillState === 'missing'` 时显示补齐提示；`app.js` 的 `__internals` 同步改名。
- 数据：本仓 `vibe-studio.json` 的 `skills` 与副本对齐（`project-modules` / `project-status`）。
- 探针：host 105 → **106**、client 160 → **161**；`pnpm check` 全绿（含文档九件事 / 台账 / 检索）。
- 偏差：无（路径 A）。遗留：扫描失败 / 未纳管按「未知」不提示，宁可少提示也不误报；
  实机待用户重启该 profile 的 GUI 后按 §8 验收。
