---
name: project-diagnose
version: 1.0.0
description: 只读诊断 dsh-plugin 项目：结构（依赖方向 / 分层 / 文件体量）/ 源码与文档一致性（格式常量、版本基线、枚举计数、绝对化措辞、状态词）/ 功能耦合（契约双写、kernel 词表、组合根、涟漪半径）三维体检，出分级报告；耦合偏高时产出解耦提案（≥ 2 条路径）。只读、不自动改代码、不重跑既有闸门。
whenToUse: 用户说「体检 / 诊断 / 结构乱不乱 / 文档准不准 / 耦合高不高 / 牵一发动全身 / 大改前评估结构债」时；或准备大规模改动、怀疑文档与代码已漂移时。不要用它替代 project-modules 的复用判断，也不要替代 project-status 的状态维护。
---

# 项目诊断（dsh-plugin）

一句话：**只读体检 → 分级报告 → 用户拍板 →（耦合偏高）解耦提案 → 按项目自己的提案流程分批实施**。
诊断阶段**不改任何代码**；重构阶段**不改任何功能**。

## 0. 边界

| 做 | 不做 |
|---|---|
| 只读取证、出可判定的报告 | 不写 `src/`、不改运行行为、不跑构建、不自动修复 |
| 复用既有闸门的结果（`pnpm check` / `build-modules --check` / `build-client --check`） | **不重写**它们的检查（否则就是第二份实现源） |
| 耦合偏高时产出解耦提案（≥ 2 条路径 + 验证 + 回滚） | 不替用户选路、不跳过确认直接改码 |
| 把结论落进项目自己的文档 / 提案 / 需求账本 | 不新建 `docs/` 子目录、不把临时报告留在仓库 |

**与其它技能的分工**（边界互斥）：`project-review` 管 Obsidian 插件项目（两份技能互不 import；
`.dsh/skills/project-review` 与 `.dsh/skills/project-diagnose` 同时存在时按项目 `template` 选一个）；
`project-modules` 管「该不该复用 / 新建」，`project-status` 管状态库——本技能只**建议**，不动它们的数据。

本技能的文件：

| 文件 | 作用 |
|---|---|
| 本技能目录下的 `SKILL.md` | 流程、边界、出口 |
| 本技能目录下的 `scripts/diagnose.mjs` | 只读扫描器：机械产出候选 findings（用法见 §2） |
| 本技能目录下的 `references/checks.md` | 八类检查：怎么查、什么算问题、误报排除、严重度、处理方式；**计分与阈值**在 §4 |
| 本技能目录下的 `references/report-template.md` | 报告模板：章节与扫描器同名同序，可复制 |

## 1. 入口（先读文档，不通读源码）

按顺序读，**不要先翻 `src/`**（先读源码容易被现状带跑，把漂移当成设计）：

1. `AGENTS.md`：硬规则、目录约定、验收命令；
2. `docs/README.md`：文档索引（决定下面哪几份真的存在）；
3. `docs/roadmap.md`：§1 当前阶段 + §2 活跃窗口 + §3 未开工（哪些已落地、哪些没开工；
   **已交付的老需求在 `docs/roadmap-archive.md`，只在需要回查某条 `R-<n>` 时翻**——状态词过期是常见腐化）；
4. `docs/mainline.md`：不变量（INV）与推进顺序；已拍板决策在 `docs/decisions.md`（按 `Dn` grep 一条，别整份读）；
5. `docs/structure.md`：目录 / 分层 / 依赖方向（诊断结构时以它为准）；
6. `docs/changes/`：最近 `approved` / `done` 的提案（有没有落了代码没回写文档的）。

## 2. 机械扫描（只读、零依赖、不联网）

```bash
node <技能目录>/scripts/diagnose.mjs            # Markdown 报告（人读）
node <技能目录>/scripts/diagnose.mjs --json     # 单个 JSON（机器读 / 连跑两次比对确定性）
node <技能目录>/scripts/diagnose.mjs --root <项目根> --top 20 --since 20
```

扫描器只给**候选**：规则与误报排除在 `references/checks.md`，你必须逐条复核。它覆盖
`dep-direction` / `contract-duplication` / `entry-fat` / `file-layer` / `doc-claim` / `ripple` 六类；
`doc-gate` 与 `inventory` 两类**故意不实现**——由第 3 步把既有闸门的输出录进报告。

## 3. 跑既有闸门（别重跑构建，别改文件）

```bash
pnpm check                                    # 全量：语法 + 拼装 + 双探针 + 文档闸门 + 台账
node scripts/check-docs.mjs                   # 只文档闸门（没有 pnpm 时）
node scripts/build-modules.mjs --check        # 台账覆盖（项目有台账时）
node scripts/build-client.mjs --check         # 产物与源码一致（有构建产物时）
```

退出码与摘要**原样**写进报告「既有闸门状态」「文件归属」两节。闸门红 = 先修闸门，再谈耦合。

## 4. 分级报告（第 1 份产出）

按 `references/report-template.md` 的章节写，落到：

1. 项目有 `docs/changes/`（有提案流程）→ `docs/changes/NNNN-<slug>-audit.md`；
2. 否则有 `docs/` → `docs/audit/YYYY-MM-DD-<slug>.md`；
3. 都没有 → **对话内给完整报告**，并建议先建 `docs/`（不擅自创建目录）。

报告必须逐条给 `pass` / `fail` / `n-a` + `path:line` 证据，并写「误报排除」（哪些候选被判定为误报、为什么）。

## 5. 出口：耦合偏高时必须出解耦提案（第 2 份产出）

按扫描器的计分（`references/checks.md` §4）：

| 总评 | 条件 | 下一步 |
|---|---|---|
| 结构健康 | 0 分 | 只出报告 |
| 有解耦候选 | 1–2 分 | 只出报告 + 建议批次（提案可选） |
| **解耦热点** | **≥ 3 分** | **必须**产出解耦提案（≥ 2 条路径、验证、回滚），再走项目自己的提案流程 |

提案里只解决**热点**（例如「kernel 词表外置」「组合根业务下沉」「契约常量单源化」），不做全面重构；
每个热点一条路径对比，标明改动面、代价、回滚。体量类问题（`file-layer`）不进耦合提案，单独进「拆分批次」。

完成判定：报告文件存在且逐条结论齐全 + 计分与总评一致 + 耦合偏高时有提案（或明确的「项目无提案机制 → 给出提案草案章节」）
+ `git status` 证明没有动过源码。
