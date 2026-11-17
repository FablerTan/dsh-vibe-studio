---
status: approved
created: 2026-11-17
approved: 2026-11-17
scope: src/assets/skills, src/assets/templates, scripts/probe-host.mjs, docs
requires: R-90
summary: 把 vibe-studio-plan 拆成「计划模式壳 + 提案流程」两个主题技能，落位判据下沉 references/placement.md，P3 工作技能上限放宽到 5
issue: plan 主文件 100 行顶格且混装 5 类职责，与 modules 触发双命中、与 docs 重复文档落点
---

# 0089 计划模式按主题拆分（R-90）

> 并行分支纪律（v0.68.0）：分支只写本提案与分片，不要改 `README` / `package.json` / `roadmap` / 索引 / 台账 index；
> 版本条目写成 `docs/changelog/pending-<slug>.md`，由合并点的 `node scripts/integrate.mjs` 分配版本号。

> 关联需求：[R-90](../roadmap.md)（由合并点补行） · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 选路记录：用户 2026-11-17「按你推荐的来吧」＝ 选定路径 A（主题轴 5 技能）。

## 1. 背景与问题

### 1.1 现象

用户反馈「plan skills 有点臃肿」，希望**每个技能只负责一类问题**（启动计划模式的只管启动、UI/UX 工具的只管工具）。
对照现状，工作循环四件套里 `modules` / `ship` / `docs` 已基本单主题，**唯一跨多类的是 `vibe-studio-plan`**：
它同时承担「模式姿态 + 需求对齐 + 提案成文 + 能力落位 + 文档落点」五件事。

### 1.2 证据（2026-11-17 快照）

| 项 | 事实 |
|---|---|
| 主文件体积 | [vibe-studio-plan/SKILL.md](../../src/assets/skills/vibe-studio-plan/SKILL.md) = **100 行 / 3668 字 / 7.4 KB**，正好等于 [probe-host.mjs](../../scripts/probe-host.mjs) 的 `≤ 100` 断言（`scripts/probe-host.mjs:926`），**再加一行就红** |
| 整包体积 | 主文件 + `references/alignment.md`（2187 字）+ `references/change-brief.md`（1856 字）≈ 7711 字 |
| 内容分层 | 每轮必读的「姿态 / 边界 / 进入 / 收尾 / 退出」= 38 行；仅特定时刻用的「三阶段（16）、文档产出（11）、落位（6）」= 33 行；「项目约定 + 相关」= 18 行 |
| 重复① | `§1 项目工作流约定`（15 行）与 [ship §1](../../src/assets/skills/vibe-studio-ship/SKILL.md)、[docs §2](../../src/assets/skills/vibe-studio-docs/SKILL.md) 三份同义 |
| 重复② | `§2` 的 2.1–2.4 与 [alignment.md](../../src/assets/skills/vibe-studio-proposal/references/alignment.md) 逐条重复（主文件前半句写「细则见 references」，后半句又把细则抄了一遍） |
| 重复③ | `§6 文档产出`（11 行）与 [docs 的事实归属表](../../src/assets/skills/vibe-studio-docs/SKILL.md) 重复 |
| 触发双命中 | plan 的 description 写「准备新增工具 / 能力 / 入口时」，modules 的 whenToUse 写「新增文件 / 新增能力 / 拆目录前」——同一时刻两个技能同时适用，违反 [dev-loop-skills.md](../dev-loop-skills.md) §3 的边界互斥原则 |
| 指针漂移 | 落位判据在 plan 的 `§9`，但三处仍写「§7」：[AGENTS.md](../../AGENTS.md) 索引行、[modules §4](../../src/assets/skills/vibe-studio-modules/SKILL.md)、[decisions D38](../decisions.md) |

### 1.3 根因

四件套按**开发阶段**切（plan → modules → ship → docs），而用户的诉求是**主题轴**（一类问题一个技能）。
两种切法混用时，plan 成了「本阶段的全部知识」的容器；阶段知识里又包含不属于本阶段的内容（落位、文档落点）。

## 2. 目标与非目标

- **目标 1**：`vibe-studio-plan` 只保留「进入 / 退出计划模式、能不能写代码、讨论姿态、每轮四段收尾、路由」，
  主文件 **≤ 50 行**；能力落位判据下沉 `references/placement.md`（仍由 plan 拥有）。
- **目标 2**：新增 `vibe-studio-proposal`，只负责「规模判定 → 2.1–2.4 对齐 → 提案成文（draft → approved）」，
  主文件 **≤ 60 行**，自带「本技能只写文档」一行；`alignment.md` / `change-brief.md` 随它走。
- **目标 3**：触发按时刻分工——plan = 讨论 / 决策时刻，proposal = 成文时刻，modules = 落代码前；
  plan 的路由表显式指向 proposal，把重叠变成**主从组合**。
- **目标 4**：P3 从「工作技能 ≤ 4」修订为「**≤ 5，主题互斥；同一时刻最多主从两个**」，
  并把两处可改的指针改成锚点名（D38 旧行属只追加档案，不改，另立决策条目承接）。
- **非目标**：不合并 `docs` 进 `ship`（路径 B 已否决）；不改 `modules` / `ship` / `docs` 的职责；
  不改任何运行代码 / 路由 / 数据形状 / 配置；不新增模板；不引第三方依赖。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 是（弱） | 技能清单仍只由 `catalog.json` + 各 `SKILL.md` 声明，不新增第二份；落位判据只保留在 plan 一处，modules 只留指针 |
| INV-2 双半身单向契约 | 否 | 纯内容资产，无 host / client 代码改动 |
| INV-3 永不 crash boot | 否 | 同上 |
| INV-4 零外部运行时依赖 | 否 | 不新增依赖 |
| INV-5 副作用只在用户点击后 | 否 | 技能是文本资产，无写盘行为 |
| INV-6 长任务不阻塞 | 否 | 同上 |
| INV-7 面板与工具共用 operation 层 | 否 | 同上 |
| INV-8 文档与代码同变更 | 是 | 技能 / catalog / 探针 / 模板 / 文档同一变更内同步；`README`、`roadmap`、索引、产物由合并点收尾 |
| INV-9 先提案后代码 | 是 | 本提案即其产物；实施前已获用户选路 |
| 红线 R-I（跳过提案做大重构） | 是 | 本提案覆盖，属于技能结构重组而非运行行为重构 |
| 红线 R-K（技能里再写一份规则） | 是（需守） | 拆分后仍不复述 INV / 目录树；**禁止**用「§编号」引别技能，一律锚点名 |

## 4. 实现路径调研（≥ 2 条，已选 A）

| 路径 | 做法 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐，已选）** | 主题轴 5 技能：`plan`（壳）+ `proposal`（新）+ `modules` + `ship` + `docs`；plan 的落位下沉 `references/placement.md`；P3 改 ≤5 + 主从 | 1 个新技能目录、2 份 references 迁移、catalog +1、探针 2 段、4 个模板文件、6 处文档、1 条决策 | 中；常驻描述 +1（约 80 token）；进入计划模式后需再加载 proposal，漏加载会断流程（靠路由表 + whenToUse 收敛）；P3 需修订 | 采纳 |
| B | 守 4 技能：plan 拆开 + `docs` 并入 `ship`（归属表进 `ship/references/`） | 更大：重写 ship、删 docs 条目、改写所有引用 | 高；`ship` 变成「验收 + 文档」两主题，与本次目标相反；归属表是每次提交的高频内容，下沉 references 后漏读风险高 | 不推荐 |
| C | 不拆技能，只做技能内分层（删重复 + 落位移 references + 触发收口） | 只动 plan 一个文件 + 少量文档 | 低；但技能粒度不变，不满足「一类问题一个技能」的目标 | 作为 A 的**第一步**分期执行（A1），A2 再拆 proposal |

### 4.1 分期（每步可独立回滚、独立验证）

- **A1 瘦身与收口**：删三处重复、落位移 `references/placement.md`、plan 主文件 100 → ≤ 50 行、触发词按时刻分工。
- **A2 拆出 proposal**：新建技能目录、迁两份 references、catalog +1、探针 / 模板 / 文档 / 决策同步。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/assets/skills/vibe-studio-plan/SKILL.md` | 重写为模式壳：frontmatter（触发收窄）、进入 / 退出、硬边界、讨论姿态、每轮四段收尾、读法路由表、相关（≤ 50 行） |
| `src/assets/skills/vibe-studio-plan/references/placement.md` | 新增：由现 §9 展开（模式级 vs 功能级判据 + D38 口径），约 25 行 |
| `src/assets/skills/vibe-studio-proposal/SKILL.md` | 新增：规模判定、2.1–2.4、成文与状态机、出口、相关（≤ 60 行，含「只写文档」） |
| `src/assets/skills/vibe-studio-proposal/references/alignment.md` | 由 `vibe-studio-plan/references/` 迁入（`git mv`，内容不变） |
| `src/assets/skills/vibe-studio-proposal/references/change-brief.md` | 同上 |
| `src/assets/skills/catalog.json` | 新增 `vibe-studio-proposal`，`templates: [dsh-plugin, xcode-app]` |
| `scripts/probe-host.mjs` | `devTemplates` 加 proposal；plan 断言改为「≤ 100 行 + 指路 placement」；新增 proposal 断言（≤ 100 行、指路两份 references、正文无本项目特指内容） |
| `src/assets/templates/dsh-plugin/AGENTS.md.tpl` · `README.md` | 「四件套」→「计划壳 + 提案 + 复用 + 收尾 + 文档」五件，更新技能名 |
| `src/assets/templates/xcode-app/AGENTS.md.tpl` · `README.md` | 计划 / 提案两处技能名 |
| `AGENTS.md` | 头部技能句、§0 地图行、§1 索引行的 plan 描述与 D38 指针（改锚点名） |
| `docs/dev-loop-skills.md` | §1 状态行、§2 技能表与模板发放行、§3 P2 / P3（≤4 → ≤5 + 主从）、新增 proposal 小节、§7 分工表 |
| `docs/structure.md` | §2 目录树技能清单行、§? 文档索引说明行 |
| `src/assets/skills/README.md` | 内置技能清单加 proposal，四件套表述改五件 |
| `docs/decisions.md` | 追加 1 条：拆分理由、P3 修订、D38 指针改锚点（**不改 D38 旧行**） |
| `docs/changelog/pending-plan-skill-split.md` | 实现完成后写版本条目（由合并点分配版本号） |
| **不动**（合并点收尾） | `docs/roadmap.md`（补 R-90 行）、`docs/changes/README.md`（补索引行）、`README.md`（横幅 / 版本历史）、`package.json`、`lib/`、`docs/modules/` |

## 6. 行为变化

- **用户可见**：技能目录多一项 `vibe-studio-proposal`——UI/UX 画布的 `/` 下拉、任务正文下拉、项目设置页技能列表各多一条。
- **模型可见**：进入计划模式载入的主文件从约 3668 字降到约 2000 字；写提案 / 做需求对齐时改载 proposal（约 +2400 字，含 references 另计）。
- **无变化**：路由、数据形状、配置 schema、client 产物、任务 / 项目读面全部不变。

## 7. 风险与回滚

| 风险 | 影响 | 缓解 |
|---|---|---|
| 进入计划模式后不加载 proposal，对齐流程中断 | 提案写得草率 / 跳过 2.1–2.4 | plan 路由表第一条写「要成文 → 加载 `vibe-studio-proposal`」；proposal 的 `whenToUse` 写「要把方案写成提案时」；主从规则写进 P3 |
| 主文件削过头，丢了每轮必读项 | 边界失守（写实现代码）、收尾格式丢失 | 固定「主文件 = 每轮必读」清单；probe 断言主文件仍含「允许 / 禁止」「每轮收尾」两个小节 |
| 跨技能引用再漂 | 读到的判据不存在 | 一律锚点名，禁止 `§N`；probe 断言 AGENTS / modules 不含 `vibe-studio-plan` 的数字节引用 |
| P3 修订被误读为「技能可以无限加」 | 后续随意新增 | 新 P3 写死「≤ 5 + 主题互斥 + 同一时刻最多主从两个」，并在 proposal 的 whenToUse 里写明与 plan 的主从关系 |

回滚：技能是纯文本资产，`git revert` 实施提交即回到 9 项目录；无数据迁移、无配置兼容问题。

## 8. 验证

- **分支态闸门**：`pnpm check:branch` 全绿；`git status --short` 不出现共享账本 / 产物。
- **技能契约**：`node scripts/probe-host.mjs` 中技能节全绿（目录 ↔ catalog 一致、plan ≤ 100 行且指路 placement、proposal ≤ 100 行且指路两份 references、正文无本项目特指内容）。
- **人工可判定**：
  1. 画布 `/` 下拉出现 `vibe-studio-proposal`；
  2. 进入计划模式，载入的主文件不含「2.1–2.4」细则，且明确指路 proposal；
  3. 单独说「把方案写成提案」，只加载 proposal 也能走完 draft → approved；
  4. `AGENTS.md` / `modules` 中不再出现「plan §7」。
- **合并后**：`pnpm integrate` 补索引 / R-90 行 → `pnpm check` 全绿。

## 9. 需要你拍板

- 路线：**A（已选）**。
- P3 修订为「≤ 5 + 主从」：默认接受；若坚持 ≤ 4，改走路径 B。
- proposal 挂载模板：默认与 plan 一致（`dsh-plugin` + `xcode-app`）。
- `docs/changes/README.md`、`docs/roadmap.md`、`README.md` 版本历史：默认由合并点收尾，不在任务分支里写。

## 10. 实施记录

### A1 · 瘦身与收口

- `vibe-studio-plan/SKILL.md`：100 → **50 行**（姿态 / 门禁 / 讨论姿态 / 规模判定 + 四段收尾 / 读法路由）。
- 新增 `references/placement.md`（32 行）：由原 §9 展开（三问 + 模式级 / 功能级判据 + 契约先行 + 反模式）。
- `vibe-studio-modules`：whenToUse 限定为「方案已定、开始落代码前」；§4 的「plan §7」改为「`vibe-studio-plan` 的『能力落位』判据」。
- `AGENTS.md` §1 的「技能 §7 给通用判据」改为指 `references/placement.md`。
- `docs/dev-loop-skills.md` §2 与 §3 P2 同步。

### A2 · 拆出 proposal

- 新增 `vibe-studio-proposal/SKILL.md`（59 行）+ `git mv` 迁入 `references/alignment.md` / `change-brief.md`（保留历史）。
- `vibe-studio-plan` 的读法路由把「对齐 + 成文」指向 `vibe-studio-proposal`。
- `catalog.json` 增 `vibe-studio-proposal`（`dsh-plugin` / `xcode-app`）。
- host 探针：`plan` 断言改为 ≤ 60 行 + 指路 `placement.md` / `proposal`；新增 `proposal` 断言（≤ 100 行、指路两份 references、正文无本项目特指内容）；技能目录 / 发放清单补一项。
- 模板：`dsh-plugin`（AGENTS.tpl / README）与 `xcode-app`（AGENTS.tpl / README）改「四件套」为五件并点名 `proposal`。
- 文档：`AGENTS.md` 头部技能句、`docs/dev-loop-skills.md`（技能表 / 发放 / 边界互斥 / P3）、`docs/structure.md` 技能清单行、`README.md` 目录树与两处文档索引、`src/assets/skills/README.md`。
- 决策：追加 `D77`（拆分 + P3 修订 + D38 指针按锚点读）；版本条目 `docs/changelog/pending-plan-skill-split.md`。

### 偏差与待办

1. **`AGENTS.md` / `docs/structure.md` 已顶到体量预算**（实测各余 17 / 9 字节）：AGENTS 用「五件」等长改写（净增 0）；structure 的技能枚举收成 `vibe-studio-*`（净减）。两处都未扩容预算。
2. **合并点待办**：`docs/roadmap.md` 补 `R-90` 行、`docs/changes/README.md` 补 0089 索引、`README.md` 版本横幅与版本历史由 `pnpm integrate` 生成。
3. **未做**：host / client 运行代码、路由、数据形状、配置均未动；`D38` 旧行未改（只追加档案），指针由 `D77` 承接。
4. **历史快照不追改**：`docs/changes/0061-plan-mode-phases.md` 里的旧 `references/` 路径是当时的记录，不参与链接闸门，保留原样。
5. **实机核对**：用 `createSkillsProvider` 以本仓为 cwd 列出 10 个技能，`vibe-studio-proposal` 已出现；`plan` 正文 43 行、`proposal` 53 行（strip frontmatter 后），`plan` 指向 `proposal`、`proposal` 指向两份 references。
