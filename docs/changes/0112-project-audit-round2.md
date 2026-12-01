---
status: done
created: 2026-12-01
scope: docs
requires: R-53
issue: 第二轮 `project-diagnose` 只读体检记录：结构 / 源码与文档一致性 / 功能耦合三维分级报告（零源码改动）
---

# 0112 项目诊断报告：dsh-vibe-studio（2026-12-01）

> 关联技能：`project-diagnose`（`R-53` / v0.38.0；上一轮报告 [0049](0049-project-audit.md)）·
> 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) · 台账：[modules/](../modules/index.json)
> 诊断范围：`package.json` v0.104.2 / HEAD `f81e8ad`（工作区干净）
> 诊断方式：`diagnose.mjs`（Markdown + `--json` 连跑两次比对确定性）+ 人工逐条复核 + `pnpm check`（原样引用）

- 总评：**结构健康（0 分）**（M1 / M2 / M3 / M4 均为 0）。按 `checks.md` §9 **不需要**解耦提案。
- 一句话结论：**依赖方向与耦合面都干净**（跨能力 / kernel → 能力 / client Model 碰 React 均为 0；13 条契约双写候选全部有探针行为覆盖）；
  真正的问题是**活文档腐化**：`structure.md` 与 `roadmap.md` 里 4 处「描述现在」的事实已经落后于源码 3 ~ 5 个版本，
  另有提案状态机与需求账本的**状态词口径**不一致（共 11 处，全部不计分，进单点修正批次）。

## 0. 摘要

| # | 结论 | 证据 |
|---|---|---|
| 1 | 依赖方向零违规：跨能力 import 0、kernel → 能力 0、client Model 碰 React 0 | `diagnose.mjs --json` 的 `crossCapabilityImports` / `kernelToCapabilityImports` |
| 2 | kernel 里没有能力专属错误码（上一轮热点 A 未复发） | `grep -rnE "TASK_\|SKETCH_\|MCP_\|PROJECT_\|SKILL_" src/host/kernel/` 无输出 |
| 3 | 13 条契约双写全部是 `low`：格式常量有跨半身同值断言，字面量 / 枚举有行为覆盖 | `scripts/probe-client.mjs:5112-5113`、`scripts/probe-client.mjs:1470` |
| 4 | 组合根偏胖但**不计分**：`app.js` 635 行却近 20 次提交 0 次改动；`src/index.js` 372 行 / 5 次改动（均未到 600 行 × 6 次阈值） | `src/client/app.js:1`、`src/index.js:1`、`git log -20 --name-only` |
| 5 | 体量大头在 `sketches` 的样式与画布（2062 / 1869 / 998 行），属拆分批次而非耦合 | `src/client/capabilities/sketches/view/theme.js:1` 等 |
| 6 | 文档腐化 11 处（`structure.md` 6 处、`roadmap.md` 2 处、`mainline.md` 2 处、`changes/README.md` 1 处） | 见 §5 |
| 7 | 既有闸门全绿（`pnpm check` 退出码 0），腐化都是闸门口径**故意不查**的区域 | `scripts/check-docs.mjs:23-26`、[project-diagnose.md:24](../project-diagnose.md) |
| 8 | 诊断噪声：残留工作树 `.agents/worktrees/dsh-36fdf0d0-a2f2` 仍在 `git worktree list` 里 | `git worktree list` |

## 1. 依赖方向（`dep-direction`）— **pass**

- 结论：141 条相对 `import` / `export … from` 中，**跨能力 0 条、kernel → 能力 0 条**；
  `src/client/capabilities/*/model/` 无 React / `view` / `viewmodel` 引用。`kernel` 两半身都只有能力无关机制
  （`src/host/kernel/` 14 个文件、`src/client/kernel/` 12 个文件），与 [structure.md](../structure.md) §3 的依赖方向一致。
- 候选与复核：（扫描器无候选）

| 严重度 | 位置 | 现象 | 复核结论 |
|---|---|---|---|
| — | — | 无候选 | — |

## 2. 契约双写（`contract-duplication`）

- 结论：**13 条候选，全部 `low`**，需要计分（medium / high）的 **0 条**。
  分四类：路由字面量双写 9 条（`/projects`、`/operations/annotations/save`、`/skills` 等）、
  枚举双写 3 条（`STATUS_GROUPS` / `PRIORITIES` / `WORKBENCH_GROUPS`）、格式常量 1 类（`ANNOTATIONS_FORMAT` / `SIZE_FORMAT` / `INDEX_FORMAT`，值与断言都对得上）。
- 候选与复核：

| 严重度 | 位置 | 现象 | 复核结论 |
|---|---|---|---|
| low | `src/host/capabilities/projects/index.js:52` · `src/host/capabilities/remote/model/protocol.js:70-73` · `src/host/capabilities/sketches/index.js:60-62` · `src/host/capabilities/tasks/index.js:134` | canonical 路径在 host 描述符与 client 常量各写一份 | **真候选，低风险**：`scripts/probe-host.mjs` / `scripts/probe-client.mjs` 对该路径有路由命中与回执断言，单侧改名会红 |
| low | `src/host/capabilities/tasks/model/task.js:19,22` ↔ `src/client/capabilities/tasks/constants.js:110,123` | `STATUS_GROUPS`（6 项）/ `PRIORITIES`（5 项）与 client 同名族常量同值 | **真候选，低风险**：有行为覆盖（看板 5 列分组 `scripts/probe-client.mjs:1470`、状态 / 优先级校验与选项渲染），但**没有跨半身同值断言**——记入 §10 的「顺手补 3 行断言」 |
| low | `src/host/capabilities/projects/model/workbench.js:25` ↔ `src/client/capabilities/projects/model/workbench.js:9` | `WORKBENCH_GROUPS`（6 项）两侧同值 | 同上；顺序也是同值，当前无漂移 |
| low | `src/host/capabilities/sketches/model/sketch.js:50,62,80,83` ↔ `src/client/capabilities/sketches/constants.js:46,108,111,117` | 4 个 `*_FORMAT` 两侧同值 | **已守住**：`scripts/probe-client.mjs:5112-5113` 有同值断言（漂移即红），只记录 |

- 需要计分的条数与理由：**M3 = 0**。字面量双写有行为覆盖（low）；枚举双写有人工复核确认的行为覆盖、当前零漂移（low）；
  若下一轮想把它从「行为兜底」收紧成「契约兜底」，建议各补一条同值断言（参照格式常量那两条）。

## 3. 入口与组合根（`entry-fat`）

- 结论：扫描器报 `fail`（medium），**人工复核改判为 pass / 不计分**。`checks.md` §3 的判据是
  「体量大 **且** 改动频繁——两者同时命中才说明装配层在长业务」：
  - `src/index.js`：372 行，近 20 次提交被改 5 次 → 体量未到 400，属正常装配增长（skills 能力的工具 / 提示词段注册）；
  - `src/client/app.js`：635 行，近 20 次提交被改 **0 次** → 只体量大、没有在长业务，未命中 M4 的「≥ 600 行 且 ≥ 6 次」。
- 候选与复核：

| 严重度 | 位置 | 现象 | 复核结论 |
|---|---|---|---|
| medium → 不计分 | `src/client/app.js:1` | 635 行；近 20 次提交改 0 次 | **不计入耦合**（未同时命中「体量大 + 改动频繁」）。但 `StudioPanel`（`src/client/app.js:97-398`，约 300 行）里堆了弹层 / 页面 / 通知 / 向导编排，属 `file-layer` 的 medium，进 §4 拆分批次（抽 `app-shell` / overlay 分派） |

## 4. 文件体量（`file-layer`）— 不参与耦合总评

- 结论：171 个源码文件；`> 500` 行扫描器口径 18 个（`wc -l` 复核 19 个，差的 1 个是统计口径差异，不影响排序），`> 800` 行 **7 个**。
  最需要拆的 3 个：

| 文件 | 行数 | 为什么该拆 |
|---|---|---|
| `src/client/capabilities/sketches/view/theme.js:1` | 2062 | 单个 `registerStyleBlock` 集合装下了主页 / 画布 / 检查器 / 弹层全套样式；按面板区块分段已能零风险切文件 |
| `src/client/capabilities/sketches/view/ui-canvas.js:1` | 1869 | 画布壳 + 页态摆放 + 元素树交互 + 场景栏挤在一个组件文件；view 拆分不影响 Model |
| `src/host/capabilities/sketches/model/sketch.js:1` | 1171 | 页面读写 + 旁注 / 尺寸 / 删除 + 两个 digest + 上限与符号链接拒绝同处一文件；host Model 纯函数可平移到 `sketch-io` / `sketch-digest` |

- 其余 > 800：`src/client/capabilities/sketches/view/ui-preview.js:1`（998）、`src/client/capabilities/projects/view/theme.js:1`（963）、
  `src/host/capabilities/tasks/controller/operations.js:1`（950）、`src/host/capabilities/skills/model/library.js:1`（806）。
- 建议拆分批次：**纯搬运，不改逻辑、不动行为**（`checks.md` §4：体量大 ≠ 耦合，不进耦合提案）。

## 5. 源码与文档一致性（`doc-claim`）

> **处置（2026-12-01）**：本清单已按 §10 批次 2 逐条修复（只改文档，未动源码），逐条结果见 §13。

- 结论：**11 处不一致（medium）**，另有 19 条扫描器 info 候选经复核为误报（见 §9）。
  腐化集中在两份**活文档**：`structure.md`（结构单一来源）与 `roadmap.md`（状态账本）。
  共同成因：v0.93.0（单文件页面稿）、v0.99.0 ~ v0.104.0（技能库 / 任意目录）几次大改只更新了 README 版本历史与
  `skills-library.md`，**没有回头改「描述现在」的结构段与账本行**；闸门按设计只校 README 横幅版本
  （[project-diagnose.md:24](../project-diagnose.md) 已登记这个口径缺口）。

| # | 位置 | 文档说 | 真值 | 判定 |
|---|---|---|---|---|
| 1 | `docs/mainline.md:8` | 版本基线 `v0.43.0` | `package.json` = 0.104.2；同文件 §1 已在讲 v0.78.0 的事 | **腐化**（头部版本基线没人跟） |
| 2 | `docs/mainline.md:17` | 工程形态 = `kernel` + `capabilities/{projects,tasks,sketches}` | 实际 5 个能力（多 `remote` / `skills`），`structure.md:6` 已是 5 个 | **腐化**（枚举计数） |
| 3 | `docs/roadmap.md:24` | 当前形态 = `capabilities/{projects,tasks,sketches}` | 同上 | **腐化**（枚举计数） |
| 4 | `docs/structure.md:122` | `.vibe-studio/`「`mcp.json` / `sketch/*.annotations.json` **两处可写**」 | 三处：另有 `sketch/*.size.json`（R-101 / D90，`src/host/capabilities/sketches/model/sketch.js:8,44`；仓库里 `.vibe-studio/sketch/rightbar-ui.size.json` 就是证据）；`AGENTS.md` 已写「可写三处」 | **腐化**（与历史上「structure 可写口径」同一型复发） |
| 5 | `docs/structure.md:24` | 目录树 `.vibe-studio/` 行只列 status / modules / mcp / html / annotations | 同 #4，缺 `sketch/*.size.json` 与「删除页面时连删」 | **腐化** |
| 6 | `docs/structure.md:125` | `.agents/skills/` = 「**项目技能副本**（v0.82.0 / R-91 / D78）：创建 / 纳管时复制」 | v0.99.0 起优先**相对软链接**中央库（四态 `linked / copy / missing / broken` + 批量转换），`AGENTS.md:41` 已更新 | **腐化**（缺 3 个版本的信息） |
| 7 | `docs/structure.md:40` | `skills/index.js`「读 6 + **写 11** 条 canonical 路由」 | 实际 6 读 + **12** 写（`migrate` 见 `src/host/capabilities/skills/index.js:88`）；`README.md:406` 已写「写 12」 | **腐化**（枚举计数） |
| 8 | `docs/structure.md:69` | 「文档闸门**九件事**」并列出 9 项 | `scripts/check-docs.mjs:5` 已是**十件事**（第 10 项文档体量棘轮） | **腐化**（枚举计数） |
| 9 | `docs/roadmap.md:68` | R-32 放在 **§3「未开工」**表里，状态却写「**已交付 v0.63.0**」 | 表头语义与行内容自相矛盾；`roadmap-archive.md` 才是已交付落点 | **腐化**（表归属） |
| 10 | `docs/roadmap-archive.md:96` | 「R-13 / R-14 / R-23 / R-24 / R-25 / **R-32** / R-67 仍未开工，不在这里」 | R-32 已交付 v0.63.0（`roadmap.md:68`、README 版本历史） | **腐化**（状态词） |
| 11 | `docs/changes/README.md:24` | 「活跃提案」段把 **0099** 列为 `approved`，并把 0104 ~ 0107（均 `done`）混列其中 | 索引表 `docs/changes/README.md:133` 写 0099 `done`（v0.93.0 实施）；段与表漂 | **腐化**（同文件内两处状态不一致） |

- 另有一条**口径性**问题（不计入上表，属决策待定而非笔误）：提案状态机 `docs/changes/README.md:149-152` 定义
  `approved（已批准，执行中）→ done（已实施并验证）`，但当前有 **10 份**提案 frontmatter 仍是 `approved` 却已有明确落地版本：
  0032（v0.63.0）、0082、0084（v0.76.0）、0085（v0.77.0）、0089、0103（v0.97.0）、0108（v0.104.0）、
  0109（v0.103.0）、0110（v0.104.1）、0111（v0.104.2）。若口径是「实机验收后才 `done`」，需要在状态机里写明；
  否则这 10 份应改 `done`。**这是 §10 批次 2 的第一件事**（先定口径，再批量改，免得下次又漂）。

## 6. 涟漪半径（`ripple`）

- 结论：最近 20 次提交，改动文件数中位数 **8**、最大 **37**；必备同改类别（文档 / 探针 / 台账 / 版本号 / 生成物）全部命中。
- 政策耦合 vs 设计耦合：
  - **政策耦合（故意，不计分）**：`docs/roadmap.md`（9）、`docs/skills-library.md`（9）、`scripts/probe-host.mjs`（8）、
    `docs/modules/index.json`（8）、`docs/changes/README.md`（8）、`README.md`（7）、`package.json`（7）——
    都是 INV-8「行为变更同变更更新文档 + 探针 + 台账 + 版本号」要求的结果。
  - **设计耦合（几乎为零）**：源码侧只有 `src/index.js`（5）与 `src/host/capabilities/skills/controller/skill-guard.js`（4）被反复改，
    且都是**同一个能力线**（技能回写 / 目标目录）内部演进，没有「改 A 功能被迫动 B 功能」。

## 7. 既有闸门状态（`doc-gate`）

| 命令 | 退出码 | 摘要（尾部原样） |
|---|---|---|
| `pnpm check` | **0** | `✔ 文档校验通过（集成态，变更 0 个文件，版本 0.104.2）`；`✔ 台账校验通过（91 条单元 / 171 个源码文件全覆盖；full 47 / stub 44）`；`✔ 台账检索自测通过：hit@1 35/38、hit@3 38/38（基线 28/28）`；`✔ client probe 通过`；`✔ workflow probe 通过` |
| `node scripts/check-docs.mjs` | （含在上行，0） | 体量接近预算的提示：`AGENTS.md 19.9KB/20.0KB`、`README.md 61.3KB/62.0KB`、`docs/changes/README.md 25.4KB/26.0KB`（加入本报告索引行之后；体检时为 25.2KB）、`docs/mainline.md 25.5KB/26.0KB`（均 97%+，**下次加内容前先移档**） |
| `node scripts/build-modules.mjs --check` | （含在上行，0） | 全覆盖，无未归属文件 |
| `node scripts/build-client.mjs --check` | （含在上行，0） | 产物与源码一致 |

> 闸门全绿 = §5 的腐化确实**不在**闸门判据内（版本只校 README 横幅、结构段与账本行不校）。**先修闸门口径还是先修文档**见 §10 备注。

## 8. 文件归属（`inventory`）

- 结论：台账全覆盖，无未归属文件；`build-modules --check` 退出码 0（171 个源码文件全部落进单元）。
- 说明：`file-layer` 的 7 个 > 800 行文件都已被台账收录，所以拆分时**只需在单元内更新 `owns`**，不用新增单元。

## 9. 误报排除

| 候选（category:path:line） | 为什么是误报 |
|---|---|
| `doc-claim:AGENTS.md:30`（绝对化：`.vibe-studio/` 可写） | 该行写的是「可写三处（mcp / annotations / size）」，与源码一致；真正腐化的是 `structure.md:122`（见 §5 #4） |
| `doc-claim:README.md:49` / `README.md:71`（「插件只读」） | 状态库 / 功能台账 / 页面 HTML 确实仍只读（INV-5 例外只在 size / annotations / mcp / 技能落点），措辞合法 |
| `doc-claim:docs/changelog/*.md`（7 条） | 版本历史是**当时的快照**，不参与退役（`checks.md` §5 明确排除） |
| `doc-claim:docs/decisions.md:13,22,42` | 决策表是**只追加档案**，行内 `R-n` 状态词不参与退役；且 D1 / D30 结论仍成立 |
| `doc-claim:docs/dev-loop-skills.md:288,290` | 引用的是「D30 同一模式」结论，句内没有「现在时」事实断言 |
| `doc-claim:docs/product-vision.md:54,103` | 产品愿景是初步设想稿，`project-vision` 的「插件只读」与实现一致 |
| `doc-claim:docs/sketches.md:40,41` | `index.json` / `<kebab>.html` 确实插件只读（只在主页删除页面时删 HTML + 旁注），措辞合法 |
| `doc-claim:docs/mainline.md:167`（状态词） | 同行称 R-23 / R-24「待提案」，与 `roadmap.md` §3 一致；扫描器把同段别的 `R-n` 一并算进来 |
| `doc-claim:docs/project-diagnose.md:166`（「mainline 版本基线已修正、其余仍在」） | 该文件是**技能设计 + 首跑校准记录**（记录类文档），整份按历史处理；但它在用现在时描述 2026-11-11 的快照，**下一轮修 #1 时顺手把它改成分档时陈述**（info，不改事实） |
| `entry-fat:src/client/app.js:1` | 未同时命中「体量大 + 改动频繁」（近 20 次提交 0 次改动），不计 M4；体量部分已转 §4 拆分批次 |
| `contract-duplication` 13 条（低） | 均有探针行为覆盖或同值断言，当前零漂移（详见 §2） |

## 10. 建议批次

| # | 批次 | 内容 | 前置条件 | 是否需提案 |
|---|---|---|---|---|
| 1 | 闸门 | 无需修（`pnpm check` 全绿）。**可选**：给 `check-docs` 加一条「活文档版本基线 = `package.json`」检查，把 §5 #1 这类腐化从「靠体检发现」变成「靠闸门挡住」 | — | 是（改闸门判据 = 改运行行为，按 INV-9） |
| 2 | 文档 | 先定提案状态口径（`approved` 是否等于「已实施待实机验收」），再逐条修 §5 的 #1 ~ #11；顺手把 `project-diagnose.md:166` 改成分档时陈述 | 口径确认 | 否（纯文档） |
| 3 | 拆分 | `sketches/view/theme.js`（2062）→ 按面板区块切；`sketches/view/ui-canvas.js`（1869）→ 壳 / 摆放 / 树交互；`host/.../sketch.js`（1171）→ io / digest；`app.js` 的 `StudioPanel`（97-398）→ `app-shell` / overlay 分派。**纯搬运，零行为变化**，每步跑 `pnpm check` | — | 否（结构迁移，参照 [0053](0053-sketches-view-split.md) 先例） |
| 4 | 解耦 | **本轮无**（0 分）。唯一可做的小动作：给 `STATUS_GROUPS` / `PRIORITIES` / `WORKBENCH_GROUPS` 各补一条跨半身同值断言（3 行 × 3），把契约双写从「行为兜底」升到「契约兜底」 | — | 否（只加断言） |

备注：批次 1 与 2 的先后取决于用户口径——若坚持「先修闸门再修文档」，批次 1 走提案；否则批次 2 先清腐化，
闸门升级单独立项（[project-diagnose.md:24](../project-diagnose.md) 已把「只校 README 横幅」记为已知缺口）。

## 11. 解耦提案（仅总评「解耦热点」时）

**不适用**：M1 = 0、M2 = 0、M3 = 0、M4 = 0，总评 0 分 = 结构健康；按 `checks.md` §9 只出报告。
上一轮的两个热点（kernel 词表、组合根业务）由 [0050](0050-decoupling.md)（done / v0.39.0）解决，本轮复跑**未复发**：
`src/host/kernel/` 内没有任何 `TASK_*` / `SKETCH_*` / `MCP_*` / `PROJECT_*` / `SKILL_*` 能力码，`app.js` 也停止增长。

## 12. 本次诊断的自证

- **未改动源码**：`git status --short` 只出现本报告与 `docs/changes/README.md` 的索引行（纯文档）。
- **扫描器可复现**：`node .agents/skills/project-diagnose/scripts/diagnose.mjs --json` 连跑两次，
  除 `generatedAt` 时间戳外输出**字节一致**；其 `summary` 与本报告一致：
  `verdict: healthy`、`points: 0`、`crossCapabilityImports: 0`、`kernelToCapabilityImports: 0`、
  `unassertedContract: 0`、`entryHigh: 0`、`docMismatch: 1`（扫描器只认 #1 那一条，其余由人工复核补出）。
- **闸门原样引用**：`pnpm check` 退出码 0（见 §7），本报告没有重跑或重写任何闸门检查。

## 13. 处置记录（2026-12-01，按 §10 批次 2 执行）

用户当日拍板：①「已验收」→ 已实施批次的提案一律 `done`；②「先修文档」→ 先清腐化，闸门升级留到后面单独立项。

| 本报告条目 | 处置 |
|---|---|
| §5 #1 版本基线 | `docs/mainline.md:8` 改为 `v0.104.2` |
| §5 #2 / #3 能力枚举 | `docs/mainline.md:17`、`docs/roadmap.md:24` 改为 5 个能力 |
| §5 #4 / #5 `.vibe-studio/` 可写口径 | `docs/structure.md:24,122` 补 `sketch/*.size.json`（三处可写） |
| §5 #6 `.agents/skills/` 口径 | `docs/structure.md:125` 改成四态 + 中央库软链接 + 任意目录 |
| §5 #7 skills 路由计数 | `docs/structure.md:40` 改为「写 12」 |
| §5 #8 闸门件数 | `docs/structure.md:69` 改为「十件事」并补「体量棘轮」 |
| §5 #9 R-32 表归属 | 从 `docs/roadmap.md` §3「未开工」移除 |
| §5 #10 R-32 状态词 | `docs/roadmap-archive.md` 补 R-32 已交付行，并从「仍未开工」注里删掉 |
| §5 #11 活跃提案段 | `docs/changes/README.md:24` 只留真正的活跃项（0064 / 0083 / 0102） |
| §5 口径问题（提案状态机） | 用户确认已验收 → 0032 / 0082 / 0084 / 0085 / 0089 / 0097 / 0103 / 0108 / 0109 / 0110 / 0111 共 11 份 frontmatter 与索引行改 `done`；**0083 保持 `approved`**（R-25 仍在实施中，M4 iOS 在独立仓） |
| 顺手同步 | `docs/project-diagnose.md` 的校准表与严格模式描述（可写口径改三处、闸门件数改十件、首跑遗留改过去时） |

**账本补记（同日，用户授权「看着补就好」）**：`0082` 的 `requires: R-85` 不是撞号——`0085` 正文与 `0082` 正文都写明
`R-85` 是同一需求号下 0081 / 0082 两个并行分支共用；缺的是**合并点没补 archive 行**。已补 `R-84`（v0.72.0 两段式合并）、
`R-85`（v0.74.0 / v0.75.0 两个提案）、`R-99`（v0.92.0 设计说明外置），archive 的 R 号不再有空洞。

后续批次（同轮已全部落地，见 [v0.106.0](../changelog/v0.106.0-file-split-and-cross-half-enums.md)）：

1. **闸门升级**（§10 批次 1）：[0113](0113-doc-gate-live-facts.md) 已实施并随 **v0.105.0** 发版（`R-114` / D100；提案置 `done`）。
2. **文件拆分**（§10 批次 3）：7 个 >800 行文件全部按职责拆分，纯搬运、探针条数不变，最大文件 771 行（`src/**` 已无 >800 行）。
3. **三条枚举同值断言**（§10 批次 4）：状态组 / 优先级 / 工作台状态组的跨半身同值 + 同序断言已补（client probe 283 → 284），
   三处反向自测都变红。
