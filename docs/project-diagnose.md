# 项目诊断技能（`project-diagnose`）— 设计稿

> 本文是**讨论结论与设计**，不是技能本身，也不是规则的新出处：
> 硬约束见 [mainline.md](mainline.md)，技能边界与设计原则见 [dev-loop-skills.md](dev-loop-skills.md) §3，
> 内容资产机制见 [`src/assets/skills/README.md`](../src/assets/skills/README.md)。
> 本文只回答：诊断技能查什么、怎么判、和既有闸门 / 既有技能怎么分工。
>
> - 状态：**已落地 v0.38.0**（`R-53` / [提案 0048](changes/0048-project-diagnose-skill.md) `done`；实施记录与首跑校准见提案 §10）
> - 日期：2026-11-11（计划模式：三路只读审计 → 本文 + 提案）
> - 变的范围：纯文档，**零运行行为变更**（不动 `src/`、`lib/`、装配面、闸门）

## 1. 为什么需要（本轮实测证据）

结论先行：**本仓缺的不是更多闸门，而是「把文档、源码、耦合三件事放在一起对账」的一次性体检**。
现有闸门证明「文档被碰过」，不证明「写对了」；也不度量「改一个功能要牵动多少地方」。
以下三张表都是 2026-11-11 的实测快照，不是长期数字。

### 1.1 已有闸门的盲区（`pnpm check` 全绿也拦不住）

| # | 盲区 | 证据 |
|---|---|---|
| 1 | 配对规则是 `mode: 'any'`：改 `src/**` 只要碰 `README.md` 或 `docs/**` 任一文件就过 | `scripts/check-docs.mjs` 的 `MAP`（源码 → 文档配对） |
| 2 | 易变计数禁令只覆盖固定几份文件 + 固定词形（「项断言 / 条单元 / 个源码文件」），「N 个原语 / N 个技能 / N 条路由」不在网内 | `scripts/check-docs.mjs` 的 `VOLATILE_COUNT` 与其文件清单 |
| 3 | ~~不校 mainline 版本基线~~（**v0.105.0 / 0113 起已接管**：mainline + roadmap 头部版本基线纳入闸门）；仍不校结构文档「最后一步」与格式常量 | `scripts/check-docs.mjs` 的 `checkLiveFacts` |
| 4 | 索引 / 链接只验**存在性**，索引行描述与正文冲突仍全绿 | `docs/README.md` 的 `sketches.md` 行（说 `ui-sketch/v2`）vs [`docs/sketches.md`](sketches.md)（v3） |
| 5 | ~~无「结构树 ↔ 真实目录」检查~~（**v0.105.0 / 0113 起 `capabilities/{...}` 枚举已与源码目录对账**）；仍不校 README 结构树全量与「状态词 ↔ roadmap」 | `scripts/check-docs.mjs` 的 `checkLiveFacts` |

### 1.2 已腐化的样本（本轮人工查出，闸门全绿）

| # | 位置 | 文档说 | 真值 |
|---|---|---|---|
| 1 | `README.md` 正文（界面示意图段）与文档索引行、`project-sketch` 技能索引行 | `ui-sketch/v2` / 11 个原语 | `ui-sketch/v3`（[`sketch-contract.js`](../src/client/capabilities/sketches/model/sketch-contract.js) 常量）/ 12 个原语（含 `screen`） |
| 2 | [`docs/README.md`](README.md) 的 `sketches.md` 索引行 | 同一行内「v2」+「12 个原语」+「口径以提案 0039 为准」 | v3 由提案 0042 落地，0039 只到 v2 模型 |
| 3 | [`docs/mainline.md`](mainline.md) 版本基线 | `v0.33.4` | `package.json` 现版本 |
| 4 | [`docs/structure.md`](structure.md) `.vibe-studio/` 说明 | `mcp.json` 唯一可写 / 插件只读 | D39 + D40 + D90 后有三处可写（`mcp.json`、`sketch/*.annotations.json`、`sketch/*.size.json`） |
| 5 | [`docs/dev-loop-skills.md`](dev-loop-skills.md) 状态行 | 「B 阶段待提案」 | `R-29` 已落地（v0.23.0 起） |

> 这 5 处**不在本轮修**（用户 2026-11-11 拍板「腐化另记」），它们同时是诊断技能第一个真实校准用例：
> 脚本要能**自动复现**这批不一致，否则不算做完（见提案 §8）。

### 1.3 耦合实测（哪些是真问题，哪些是政策耦合）

- **依赖方向是健康的**：host 侧跨能力 import **0**、kernel → 能力 **0**，`docs/structure.md` §3 未被违反。
- **真热点集中在两处词表与一个组合根**：host / client 两侧 kernel 各自持有三家能力的错误码与文案；
  `src/client/app.js` 持有一段本属 `sketches` 的会话内状态；路由 path / 状态枚举 / 上限常量在 host 描述符与
  client 常量里双写，多数没有「两侧同值」断言（历史上有过一次真事故：格式常量漂移导致保存全 400）。
- **涟漪半径大，但大半是政策耦合**：一次 client 行为改动通常要同改「源码 + `lib/client.js` + 探针 + 台账 +
  派生台账 + README + docs + 版本号」，这是仓库纪律**故意**要求的，不算设计缺陷。
  诊断技能的价值在于把两者分开：**必要契约耦合**（保留并补断言）vs **偶然耦合**（可解耦，写提案）。

## 2. 技能契约

```
触发语：体检 / 诊断 / 结构乱不乱 / 文档准不准 / 耦合高不高 / 牵一发动全身 / 大改前评估
        (also: 审阅 / 重构前评估 —— 与 project-review 的触发重叠处按模板分流)

      +--------------+     +--------------+     +--------------+     +--------------+
      | 1 机械扫描   | --> | 2 分级报告   | --> | 3 用户拍板   | --> | 4 解耦提案   |
      | 只读脚本取证 |     | 四维总评     |     | 改 / 不改 /  |     | 仅耦合偏高时 |
      | 候选 findings|     | + 证据行号   |     | 先修闸门     |     | >=2 条路径   |
      +--------------+     +--------------+     +--------------+     +--------------+
                                  |                                        |
                                  +--> 落 docs/ 或对话；默认不改任何代码 <--+
```

| 项 | 内容 |
|---|---|
| 唯一触发时刻 | 决定「要不要大改 / 先修什么」之前的一次性体检（区别于提交前的 ship，和落功能前的 modules） |
| 输入 | 仓库现状（文档 + 源码 + git 历史）；无外部数据 |
| 产出 | 诊断报告（必出）+ 解耦提案（耦合偏高时必出） |
| 出口（可判定） | ① 报告含 §3 全部检查项的逐条结论（`pass` / `fail` / `n-a` + 证据 `path:line`）；② 每个 `fail` 有严重度与处理方式；③ 总评「耦合偏高」时**必须**产出提案（≥ 2 条路径）；④ 全程零写源码 |
| 兜底 | 机器：只读脚本（候选）+ 既有闸门；人工：报告逐条复核，措辞类判定不接受纯脚本结论 |

**硬边界**（与 [mainline.md](mainline.md) §5 红线一致）：

- **只读**：不写 `src/`、不改运行行为、不跑构建产物更新；脚本本身也只读。
- **不代替既有闸门**：`check-docs` / `build-modules --check` / `build-client --check` / `eval-modules` 的结果**只引用不重写**（INV-1）。
- **不代替既有技能**：不做复用判断（`vibe-studio-modules`）、不做提交收尾（`vibe-studio-ship` / `docs`）、不做提案流程本身（`vibe-studio-proposal`）。
- **不自动修**：报告里可以给处理方式，但不能「顺手改掉」；要改先走项目自己的提案流程。

## 3. 三个维度、八类检查

维度即报告章节；类别名与扫描器输出同名同序（报告模板可直接复制）。

| # | 类别 | 查什么 | 取证 | 什么算问题 | 兜底 |
|---|---|---|---|---|---|
| 1 | `dep-direction` | 跨能力 import、kernel → 能力、client `model/` 碰 React 或 import 上层 | 脚本：提取 import + 目录规则 | 任一 > 0 | 机器 + 人工确认是否真依赖 |
| 2 | `contract-duplication` | 同一契约字面量（路由 path / 状态枚举 / 上限 / 格式常量）在 host 与 client 各写一份且探针里没有「两侧同值」断言；**能力专属错误码 / 文案进了 kernel**（kernel 只该放跨能力机制） | 脚本：跨目录字面量重复 + 扫探针断言 + kernel 里的 `TASK_* / SKETCH_* / MCP_* / PROJECT_*` | 重复且无断言；kernel 里出现 ≥ 3 个能力专属码 | 脚本候选 + 人判必要 / 偶然 |
| 3 | `entry-fat` | `src/index.js`、`src/client/app.js`、`kernel/**` 的体量、业务判断占比、近 N 次提交被改频次 | 脚本：行数 + `git log --numstat` | 见 §4 阈值 | 脚本 + 人判「装配 vs 业务」 |
| 4 | `file-layer` | 单文件过大且混职责；能力目录里出现跨层引用（如 `model` 引用 `view`） | 脚本：行数 + import 规则 | 见 §4 阈值 | 脚本候选 + 人判职责数 |
| 5 | `doc-claim` | 版本号 / 格式常量 / 枚举计数（原语、技能、路由、标签）/ 绝对化措辞（「唯一可写」「全部只读」「只有」）/ 文档树 ↔ 真实目录 / 状态词滞后 | 脚本：读常量与注册表长度 + 扫文档声明；措辞类人工复核 | 与源码事实不一致 | 脚本候选 + 人确认 |
| 6 | `doc-gate` | 既有闸门状态 | **不重跑、不重写**：AI 运行 `pnpm check` 等，把退出码与摘要登进报告 | 任一红 → 先修闸门，再谈耦合 | 机器（既有闸门） |
| 7 | `ripple` | 近 N 提交的涟漪半径：文件数 / 目录数 / 是否必须同改生成物·台账·探针·文档；区分政策耦合与设计耦合 | 脚本：`git log --numstat` | 中位数 / 单次超阈值 | 脚本 + 人分辨两类 |
| 8 | `inventory` | 文件是否有台账归属、能力目录是否登记在结构文档 | 复用 `build-modules --check` 输出 | 未归属 | 既有闸门 |

> 第 6 / 8 类**没有独立实现**：它们的存在是为了让报告「一眼看到闸门状态与台账覆盖」，避免诊断技能另写一套校验（那正是红线 R-K）。
>
> `doc-claim` 的需求账本有**两份**（v0.40.0 起 / 提案 0051）：活跃 `docs/roadmap.md` 与历史快照
> `docs/roadmap-archive.md`。「状态词滞后」必须**两份都读**——R 号会随滚动窗口搬家，只读活跃账本会静默漏判；
> 快照文档整份按历史处理（不做格式 / 计数 / 版本基线对账）。

## 4. 指标与阈值（建议默认值，实现时校准）

**计分制**（2026-11-11 用本仓校准后定稿：二元阈值会把「单文件体量大」直接判成耦合，与「体量大 ≠ 耦合」冲突，
故改为只对真正的耦合信号计分）：

| 指标 | 定义 | 计分 |
|---|---|---|
| M1 | 跨能力 import 条数 | > 0 → **+3** |
| M2 | kernel → 能力 import 条数 | > 0 → **+3** |
| M3 | 契约双写中 `medium` 条数（含 kernel 词表；已有探针覆盖的 `low` 不算） | 每条 **+1**，上限 **+3** |
| M4 | 组合根体量 ≥ 600 行 **且** 近 20 次提交被改 ≥ 6 次 | **+2** |
| — | 单文件体量（`file-layer`） | **不计分**：体量大 ≠ 耦合，进「拆分批次」 |
| — | 文档事实不一致（`doc-claim`） | **不计分**：单点修正，不进耦合提案 |
| — | 涟漪半径（`ripple`） | **不计分**：命中必备同改类别的是政策耦合 |

**总评规则**（出口可判定的关键）：

| 总分 | 总评 | 必须做什么 |
|---|---|---|
| 0 | 结构健康 | 只出报告 |
| 1–2 | 有解耦候选 | 只出报告 + 建议批次（提案可选） |
| **≥ 3** | **解耦热点** | **必须**产出解耦提案（≥ 2 条路径，针对热点，不做全面重构） |

扫描器的 `summary.verdict` / `mustPropose` 就是这张表的机器实现，报告总评必须与它一致。

> 首跑校准（本仓 2026-11-11）：上台那版二元阈值会把 5 个 >800 行文件判成「耦合偏高」；改计分制后
> 本仓得 **4 分**（kernel 词表 2 + 组合根 2），仍高于 3 分阈值 → 「解耦热点」，与人工审计结论一致。
> 详细数字见提案 [0048](changes/0048-project-diagnose-skill.md) §10。
> **2026-11-12 解耦后复跑**：按 [0050](changes/0050-decoupling.md) 路径 A1 + B1 解掉两个热点后，本仓 `diagnose.mjs --json` 得 **0 分（结构健康）**（M3 / M4 归零）；依赖方向仍 0 违规，文档腐化（不计分）见 [0049](changes/0049-project-audit.md) §5。

## 5. 与既有闸门、既有技能的关系（不造第二实现源）

| 对象 | 关系 |
|---|---|
| `pnpm check` / `build-modules --check` / `build-client --check` / `eval-modules` | **只引用输出**，不重写检查；报告里登退出码与摘要 |
| `project-review`（内容资产，`obsidian-plugin` 模板） | **按模板分工**：Obsidian 项目用它，DSH 插件项目用本技能；两者**互不 import**，各自维护 checks，避免一份清单漂成两份 |
| `src/assets/skills/vibe-studio-*`（开发循环技能，v0.82.0 起复制进项目副本） | 本技能是**内容资产**，不占工作技能名额（守 [dev-loop-skills.md](dev-loop-skills.md) §3 P3 与 decisions.md D38）；不接它们的触发时刻 |
| `project-status` / `project-modules` | 报告可以**建议**更新状态库 / 台账，但**不写**（AI 判断与台账维护仍是各自技能的职责） |
| 本仓的「严格模式」（`docs/modules/`、闸门十件事、提案流程） | 本仓是 dsh-plugin 项目，可直接用本技能体检；被管理项目若无这些机制，对应检查标 `n-a` 而不报错 |

## 6. 落位与分发

```
src/assets/skills/project-diagnose/
├── SKILL.md                        # <=100 行（P2）：触发语 / 五步流程 / 出口 / 硬边界 / 链接
├── references/
│   ├── checks.md                   # 八类检查：怎么查、什么算问题、取证、误报、严重度、处理方式
│   └── report-template.md          # 报告模板：章节与扫描器同名同序，可复制
└── scripts/
    └── diagnose.mjs                # 只读扫描器：零依赖、只用 node: 内置、确定性输出、无 findings 也 exit 0
```

- `catalog.json` 加一行 `{ "id": "project-diagnose", "templates": ["dsh-plugin"] }`；名称 / 说明仍从 `SKILL.md` frontmatter 读（不抄第二份）。
- v0.82.0 起技能复制进项目 `.agents/skills/`（副本即发放事实），由工作台「设置 → 技能」安装 / 更新 / 删除；基础库仍只改 `src/assets/skills/`。
- 三个模板统一 `skills.dir = .agents/skills`、`mode = copy`（D78）；旧 `.dsh/skills` 链接只读提示清理。
- **默认不勾选**：诊断是「想体检时才用」的技能，不进创建 / 纳管的默认勾选集（默认勾选只有 `project-status`）。

## 7. 已决与遗留

| # | 问题 | 结论 |
|---|---|---|
| 1 | 阈值校准 | **已校准**：§4 改为计分制（M1/M2 各 3、M3 每条 1 上限 3、M4 2；体量 / 文档 / 涟漪不计分），本仓得 4 分 |
| 2 | 是否覆盖 `obsidian-plugin` | **首期不覆盖**：只挂 `dsh-plugin`，与 vendor 的 `project-review` 按模板分工、互不 import；要统一口径另开需求 |
| 3 | 无 `docs/` 的项目怎么落报告 | **降级为对话内完整报告 + 建议先建 `docs/`**，不擅自创建目录（写盘边界） |
| 4 | 遗留 | 本仓 §1.2 的腐化 **本轮只登记未修**（用户 2026-11-11 拍板「腐化另记」），留作下一轮诊断的第一个真实用例；其中「mainline 版本基线」已随 v0.38.0 版本升级强制修正（版本同变更纪律），其余（`ui-sketch/v2` ×4、11 个原语 ×3、structure 可写口径、dev-loop 状态词）**截至本轮体检时仍在**——后续版本已陆续修掉，最近一轮清账见 [0112](changes/0112-project-audit-round2.md)。另出 2 个解耦热点（kernel 词表、组合根业务）；**2026-11-11 首次实跑**：[0049](changes/0049-project-audit.md)（4 分不变、腐化全部复现、`pnpm check` 全绿）已出，解耦提案 [0050](changes/0050-decoupling.md)（**done** / v0.39.0，复跑 0 分） |

## 8. 落地物（v0.38.0）

```
src/assets/skills/project-diagnose/
├── SKILL.md                        # 五步流程 / 出口 / 边界（<=100 行）
├── references/checks.md            # 八类检查 + §9 计分表 + §10 降级表
├── references/report-template.md   # 12 节报告模板 + 填充规则
└── scripts/diagnose.mjs            # 零依赖只读扫描器（--json / --root / --top / --since / --only）
```

`catalog.json` 挂 `dsh-plugin`；v0.82.0 起复制进项目副本；host 探针断言
catalog 元数据与复制计划（4 个文件）。

> 维护：本文只记设计与取舍，不记实现细节；规则变化先改 [mainline.md](mainline.md)，
> 实现完成后把「已落地」写进提案的实施记录与本文件状态行。
