---
status: done           # draft | approved | done | rejected
created: 2026-11-11
approved: 2026-11-11    # 用户「开始实现吧」
scope: src/assets/skills/project-diagnose, src/assets/skills/catalog.json, .agents/skills/project-diagnose, scripts/probe-host.mjs, docs
requires: R-53
issue: 给 dsh-plugin 项目一份「只读诊断」技能：结构 / 源码与文档一致性 / 功能耦合，耦合过高时产出解耦提案
---

# 0048 项目诊断技能（`project-diagnose`，内容资产）

> 关联需求：[R-53](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 设计稿：[project-diagnose.md](../project-diagnose.md)（检查项 / 阈值 / 分批落地，本文只写取舍与验收）

## 1. 背景与问题

用户 2026-11-11：「我想为当前项目做一个用来诊断项目的 skills，调研项目结构，源码与文档一致性，
功能的耦合会不会太高，如果耦合太高，会写提案尽量将功能解耦，减少牵一发动全身的情况。」

三路只读审计（文档一致性 / 耦合度 / 技能契约）结论，详见设计稿 §1：

1. **诊断能力在本仓已有骨架，但服务不了本项目**：[`src/assets/skills/project-review/`](../src/assets/skills/README.md)
   已实现「只读体检 → 分级报告 → 用户拍板 → 分批提案重构」，含 `SKILL.md` + `references/checks.md` +
   `references/report-template.md` + 1718 行零依赖扫描器 `scripts/audit.mjs`；但 `catalog.json` 只挂
   `obsidian-plugin`，且硬绑 Obsidian 形状（`src/main.ts` 组合根、根白名单 `main.js`、结构文档只认
   `architecture.md`、验收 `npm run build`）。本仓 `vibe-studio.json` 的 `template` 是 `dsh-plugin`，
   拿它体检会大面积误报 / 漏报。
2. **现有闸门挡「没碰文档」不挡「写错了文档」**：`check-docs.mjs` 的配对是 `mode: 'any'`，易变计数禁令
   只覆盖固定词形；实测已腐化 5 处（`ui-sketch/v2` 四处、mainline 版本基线、structure 的 `.vibe-studio/`
   可写口径、dev-loop-skills 状态词），`pnpm check` 仍全绿（清单见设计稿 §1.2）。
3. **耦合本身不算失控，但度量缺失**：host 侧跨能力 import 0、kernel → 能力 0（§3 未被违反）；真热点是
   host / client 两侧 kernel 各自持有三家能力的错误码文案、`src/client/app.js` 持有 `sketches` 的会话内状态、
   路由 path / 状态枚举 / 上限常量在 host 描述符与 client 常量双写且多数无双侧同值断言。涟漪半径实测
   一次 client 行为改动 5–25 文件，其中大半是**仓库纪律要求的政策耦合**，与「设计坏了」必须分开记账。
4. **落位受限**：工作技能已满 4 个（[dev-loop-skills.md](../dev-loop-skills.md) §3 P3；mainline D38 明确
   「不新开技能，守 P3」）；内容资产技能（[`src/assets/skills/`](../src/assets/skills/README.md) + catalog）
   不受此限，且本仓自己就是 `template: dsh-plugin` 的被管理项目（`vibe-studio.json`）。

## 2. 目标与非目标

- **目标**：
  1. 一份能装进任何 `dsh-plugin` 项目的内容资产技能：只读体检结构 / 源码与文档一致性 / 功能耦合三件事；
  2. 结论**可判定**：报告逐条 `pass|fail|n-a` + `path:line` 证据，总评按阈值给「结构健康 / 耦合偏高」；
  3. 耦合偏高时**必须**产出解耦提案（≥ 2 条路径，走项目自己的提案模板），把「牵一发动全身」变成可排期的改动；
  4. 机器取证**只补闸门盲区**（依赖 / 契约双写 / 文档事实对账 / 涟漪半径），既有闸门只引用输出、不重写。
- **非目标**：
  - 不覆盖 `obsidian-plugin` 模板（首期与 `project-review` 按模板分工）；不合并 / 重写 `project-review`；
  - 不新增 host / client 运行代码、路由、存储、面板与左栏座位（纯内容资产 + 本仓副本）；
  - 不自动修复、不顺手重构、不跑构建 / 不提交（诊断阶段零写源码）；
  - 不做「项目健康度打分」的门面指标（分数不可判定，只给逐条结论与总评档）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 规则单一实现源 | 是（须守住） | checks 只在 `src/assets/skills/project-diagnose/references/checks.md` 一份；本仓副本是同源拷贝（与 `project-status` 等三份同规则）。**不重写** `check-docs` / `build-modules` / `build-client` 已覆盖的检查，报告只引用其输出 |
| INV-2 双半身单向契约 | 否 | 纯内容资产，无 host / client 代码 |
| INV-3 永不 crash boot | 否（对齐精神） | 非运行代码；但脚本按同一精神设计：缺 `docs/` / 缺 git / 只读失败 → 该检查标 `n-a`，不抛未捕获错误 |
| INV-4 零外部运行时依赖 | 否 | 脚本只用 `node:` 内置（与 `audit.mjs` 同口径） |
| INV-5 副作用只在用户点击后 | 否 | 诊断全程只读；报告落 `docs/changes/`（本仓）或对话内（无 docs 的项目），不写源码、不写配置文件 |
| INV-6 长任务不阻塞 | 否 | 脚本为短扫描，有文件数上限与目录跳过；不建 job |
| INV-7 面板与工具共用 operation 层 | 否 | 无面板、无工具 |
| INV-8 文档与代码同变更 | 是 | 实施时同变更更新 README（版本历史 / 结构树 / 文档索引）、AGENTS §0、`docs/README.md`、`src/assets/skills/README.md` |
| INV-9 先提案后代码 | 是 | 本提案即其产物；当前 `draft`，用户「开始实现」后再置 `approved` |
| 红线 R-A ~ R-K | 无触及 | 尤其 R-K（不在技能里再写一份校验规则）：技能只写流程与判定，规则一律链接 mainline / structure / 既有闸门 |
| P2 / P3（dev-loop-skills §3） | 是（须守） | `SKILL.md` ≤ 100 行；不新增工作技能计数（本技能是内容资产，不占 P3 的 4 个名额，符合 D38） |

## 4. 实现路径调研

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐；用户 2026-11-11 已初选）** | 新建内容资产技能 `src/assets/skills/project-diagnose/`（`SKILL.md` + `references/checks.md` + `references/report-template.md` + `scripts/diagnose.mjs`），catalog 加一行挂 `dsh-plugin`，本仓复制到 `.agents/skills/project-diagnose/`；脚本只做 4 类闸门盲区的机械取证 | 新增 5 个文件 + catalog 1 行 + probe-host 断言 + 本仓副本 + 文档索引 / 结构树 | 中：多一份 checks 维护成本；风险是与 `project-review` 边界模糊（用模板分工 + 两份 SKILL.md 互链 + 「不互相 import」压住） | **推荐**：不破 P3 / D38，不碰 vendor 扫描器，本仓与被管理项目两头可用 |
| B | 改为本仓第 5 个工作技能 `.agents/skills/vibe-studio-audit/`，只服务本仓开发循环 | 新增 SKILL.md（+ references）+ 改 `dev-loop-skills.md` §3 P3「≤ 4」+ mainline D31 / D38 | 高：动硬约束与已定稿的决策，且被管理项目拿不到 | 不推荐：触发时刻未必需要一个常驻技能，代价与收益不匹配 |
| C | 扩展 `project-review`：加 `dsh-plugin` 形状分支 + 补耦合 / 文档一致性检查 | 改 1718 行 vendor 扫描器 + checks + 破坏「上游更新按同一规则重拷」纪律 | 高：分叉后上游更新无法整体重拷；Obsidian 侧回归风险 | 不推荐：单技能收益抵不上分叉代价（但若将来两模板要统一诊断口径，这是唯一正路，另开需求） |
| D | 只写提示词清单（`references/checks.md`），不加脚本 | 新增 2–3 个 md + catalog + 副本 | 低改动、低风险，但结论不可判定（违背 dev-loop-skills P4 / P5），等于给建议书 | 不推荐单独采用：可作为 A 的降级备胎（脚本失败时退回人工复核） |

> 用户已在计划模式问答中选定 **A + 只带只读扫描器补盲区**；本提案保留其余三条路径备查，供将来重新评估。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/assets/skills/project-diagnose/SKILL.md` | 新建（≤ 100 行）：frontmatter（`name` / `description` / `whenToUse`）+ 五步流程 + 出口 + 硬边界 + 链接 |
| `src/assets/skills/project-diagnose/references/checks.md` | 新建：设计稿 §3 的八类检查逐条展开（怎么查 / 什么算问题 / 取证 / 误报 / 严重度 / 处理方式） |
| `src/assets/skills/project-diagnose/references/report-template.md` | 新建：报告模板，章节与扫描器输出同名同序 |
| `src/assets/skills/project-diagnose/scripts/diagnose.mjs` | 新建：只读扫描器（零依赖、确定性输出、有上限、`n-a` 降级） |
| `src/assets/skills/catalog.json` | 加 `{ "id": "project-diagnose", "templates": ["dsh-plugin"] }`（漏加 = 静默不可见） |
| `src/assets/skills/README.md` | 内置技能清单补一条（事实源说明） |
| `scripts/probe-host.mjs` | 补断言：catalog 含该 id、frontmatter 三字段非空、复制计划含 4 个文件 |
| `.agents/skills/project-diagnose/**` | 本仓同源副本（与 `project-status` / `project-modules` / `project-sketch` 同规则） |
| `README.md` | 版本历史 + 结构树 `assets/skills` 段 + 文档索引 |
| `AGENTS.md` | §0 `src/assets/` 行与 `.agents/skills/` 行的技能清单（技能个数以目录为准，不写死计数） |
| `docs/README.md` · `docs/structure.md` | 文档索引行 / 结构说明同步（若结构文档的 assets 段列了内置技能清单） |
| `docs/project-diagnose.md` | 设计稿（本轮已写；实施后状态行改为「已落地」） |

## 6. 行为变化

- **新增内容资产**：创建 / 纳管 `dsh-plugin` 项目时技能多选里出现「项目诊断」（**默认不勾选**，默认勾选仍只有 `project-status`）。
- **host / client 运行代码零改动**：无新路由、无新存储、无新面板、无左栏座位；`lib/client.js` 不变。
- **对已有项目的可见影响**：技能目录每次请求实时读取（与现有技能同机制），已纳管项目不会自动获得该技能（需在纳管子页勾选补齐或手工复制）。
- **对闸门的影响**：`pnpm check` 新增几条 probe-host 断言；`check-docs` 语义不变。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 误报消耗信任（启发式把正常结构判成问题） | 报告被忽略，技能形同虚设 | 脚本只出**候选**并在 findings 标 `confidence`；报告模板要求逐条复核、写「误报排除」；措辞类判定一律人工 |
| 与 `project-review` 边界模糊，两份 checks 漂移 | 同一问题两套结论，破坏 INV-1 | 模板分工（obsidian / dsh-plugin）+ catalog 声明 + 两份 `SKILL.md` 互相点名且**互不 import**；将来要统一口径另开需求 |
| 被管理项目没有 `docs/` / 无 git / 无台账 | 脚本报错或给出空结论 | 每类检查独立降级为 `n-a` 并说明原因；报告落点缺 `docs/` 时只给对话内报告（§7 未决问题 3） |
| 扫描性能（大仓 / 生成物目录） | 体检变慢 | 目录跳过（`.git` / `node_modules` / `dist` / 产物）+ 文件数上限 + 只读一次遍历；超限在报告标「已截断」 |
| 阈值拍脑袋，总评判错 | 该出提案的没出 / 不该出的出了 | 阈值先按设计稿 §4 建议值落地，用本仓近 20 提交反向校准；校准结果回写设计稿；总评规则只由 M1/M2/M3/M4/M5 决定 |
| 回滚 | —— | 删技能目录 + catalog 一行 + probe-host 断言 + 本仓副本 + 文档索引行；无运行代码影响，一次提交可完整回退 |

## 8. 验证

**自动化（可判定）**

1. `node src/assets/skills/project-diagnose/scripts/diagnose.mjs --json` 在本仓跑通、`exit 0`、连跑两次输出一致（除时间戳）；
   - `dep-direction`：跨能力 import = 0、kernel → 能力 = 0；
   - `contract-duplication`：至少命中设计稿 §1.3 点名的两类（路由 path 双写、状态枚举 / 上限双写）中的两类，每条带 `path:line` 与「探针里有无双侧同值断言」；
   - `doc-claim`：**复现**设计稿 §1.2 的 5 处人工清单中至少 4 处（本轮校准用例；腐化修掉后该用例改为「历史快照」记录）；
   - `ripple`：给出近 20 提交的文件数 / 目录数分布与中位数。
2. `pnpm check` 全绿（含新增 probe-host 断言：catalog 含 `project-diagnose`、frontmatter 三字段非空、复制计划含 4 个文件）。
3. `node scripts/build-modules.mjs --check` 全绿（脚本在 `src/assets/**` 下，不参与台账覆盖；若参与则补条目）。

**手动（可判定）**

4. 面板「新建项目」→ 选 `dsh-plugin` 模板 → 技能多选出现「项目诊断」，勾选 → 计划文件树含
   `.agents/skills/project-diagnose/{SKILL.md,references/checks.md,references/report-template.md,scripts/diagnose.mjs}` → 执行后落盘一致。
5. 本仓 `.agents/skills/project-diagnose/SKILL.md` 与会话技能表一致（同源副本，diff 为空）。
6. 实机**无需重启该 profile 的 GUI**（无 host / client 代码与产物变化，技能目录按请求实时读取）；刷新页面即可。

**验收标准**：上面 1–5 全过 + 报告能对设计稿 §1.2 的腐化清单给出可复核的证据行号。

## 9. 需要你拍板

- [x] ~~选哪条实现路径~~：用户 2026-11-11 已选 **A**（内容资产技能 + 本仓副本）+「只带只读扫描器、只补闸门盲区」；同日「开始实现吧」→ 按路径 A 落地为 v0.38.0。
- [x] 技能 id 用 `project-diagnose`（与 `project-review` 区分）。
- [x] 首期只挂 `dsh-plugin` 模板（不覆盖 Obsidian；要覆盖另开需求）。
- [x] 阈值按设计稿 §4 建议值先落地，并用本仓近 20 提交校准（结果回写设计稿 §4 / §8）。
- [x] 无 `docs/` 的项目降级为「对话内完整报告 + 建议先建 docs/」，不擅自建目录。
- [x] 诊断技能默认不勾选（默认勾选仍只有 `project-status`；catalog 里只有 id + templates，不写默认勾选）。

## 10. 实施记录

**2026-11-11 · v0.38.0 · 路径 A（内容资产技能 + 只读扫描器）**

实际改动：

| 文件 | 结果 |
|---|---|
| `src/assets/skills/project-diagnose/SKILL.md` | 新建，85 行（≤ 100）：五步流程 / 出口 / 边界 / 与 `project-review` 的分工 |
| `src/assets/skills/project-diagnose/references/checks.md` | 新建：八类检查的检测方法 / 误报排除 / 严重度，§9 计分表，§10 降级表 |
| `src/assets/skills/project-diagnose/references/report-template.md` | 新建：12 节报告模板（章节与扫描器同名同序）+ 填充规则 |
| `src/assets/skills/project-diagnose/scripts/diagnose.mjs` | 新建，零依赖只读扫描器：6 类候选 + 2 类「只引用闸门」；`--json` / `--root` / `--top` / `--since` / `--only` |
| `src/assets/skills/catalog.json` | 加 `{ "id": "project-diagnose", "templates": ["dsh-plugin"] }` |
| `src/assets/skills/README.md` | 内置技能清单补一条（事实源说明 + 与 `project-review` 的分工） |
| `scripts/probe-host.mjs` | 补 2 组断言：catalog 含该技能（frontmatter 三字段非空、只挂 dsh-plugin）、复制计划含 4 个文件 |
| `.agents/skills/project-diagnose/**` | 本仓同源副本（`diff -r` 与资产一致） |
| `README.md` / `AGENTS.md` / `docs/README.md` / `docs/roadmap.md` / `docs/mainline.md` / `docs/structure.md` / `docs/project-diagnose.md` | 版本历史 / 结构树 / 索引 / R-53 状态 / 版本基线 / D41 / 迁移路线第 17 步 / 设计稿状态与校准 |

与提案的偏差：

1. **设计稿 §4 由「二元阈值」改为「计分制」**（M1/M2 各 3 分、M3 每条 1、M4 2 分，≥ 3 分强制提案）——
   校准发现二元阈值会把「单文件体量大」直接判成耦合，与「体量大 ≠ 耦合」的设计意图冲突；改为计分后
   `file-layer` / `doc-claim` / `ripple` 不计分，只进拆分批次 / 单点修正 / 记录。
2. **扫描器加了第 4 个 `contract-duplication` 子类 `kernel 词表`**（能力专属错误码进 kernel）：这是审计里
   排名前三的真实热点，原设计稿只写了「契约双写」，实施时补上并有本仓实测（两侧 kernel 各 4 个 `TASK_` 码）。
3. **`doc-claim` 加了「历史 / 快照」排除**：版本历史、迁移路线、需求账本行、记录类文档（调研稿 / 规划稿 /
   设计稿 / 快照）里的带版本号记录是当时的快照，不参与对账（否则会报几十条误报，违背「误报消耗信任」的教训）。

首跑校准（本仓，2026-11-11）：

- 依赖方向：跨能力 import 0、kernel → 能力 0、client Model 层 0 处 React / 上层引用 → `pass`；
- 契约双写：1 条 medium（两侧 kernel 各 4 个 `TASK_` 专属错误码）+ 5 条 low（路由字面量 / 状态枚举，已有探针覆盖）；
- 组合根：`src/client/app.js` 870 行 / 近 20 次提交改 8 次 → M4 +2；
- 文档一致性：7 条 medium = 格式常量 `ui-sketch/v2` ×4 + 「11 个原语」（源码 12）+ mainline 版本基线；
  info 级措辞 / 状态词候选若干（含 structure 的 `.vibe-studio/` 可写口径、dev-loop-skills 的「B 阶段待提案」）——
  **本轮按用户 2026-11-11 拍板「腐化另记」只登记不修**，作为下一轮诊断的第一个真实用例；
- 涟漪半径：近 20 提交文件数中位数 10 / 最大 29，必备同改类别 = 文档 / 生成物 / 台账 / 探针 / 版本号（政策耦合，不计分）；
- 总评：**4 分 → 解耦热点**（kernel 词表 2 + 组合根 2）；按本提案口径，下一步该出解耦提案（不在本轮范围）。

补充修正（同日收尾）：缺 `docs/` / 组合根的极简项目里，`doc-claim` / `entry-fat` / `file-layer` 原先返回 `pass`，
与 `references/checks.md` §10「降级为 n-a」不一致；已改为 `n-a` 并在 `--root` 极简项目上验证 exit 0、不抛错。

验证：`pnpm check` 全绿（拼装 + 语法 + host 155 / client 219 项断言 + 文档闸门 + 台账 + 检索自测）；
`node src/assets/skills/project-diagnose/scripts/diagnose.mjs --json` 连跑两次除 `generatedAt` 外一致；
本仓副本与资产 `diff -r` 为空；**实机无需重启该 profile 的 GUI**（纯内容资产，技能目录按请求实时读取，刷新页面即可）。
