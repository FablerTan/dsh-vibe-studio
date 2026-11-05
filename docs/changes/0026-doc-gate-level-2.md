---
status: done
created: 2026-11-05
approved: 2026-11-05    # 用户「你按顺序开始吧」= 显式指定本项（0025 §10 遗留项 C / 段二级 2），按豁免项写提案并实施
scope: scripts/check-docs.mjs, scripts/build-modules.mjs, AGENTS.md, docs/mainline.md, docs/structure.md, docs/roadmap.md, docs/dev-loop-skills.md, docs/changes/**, package.json, README.md
requires: 无 R 编号（工程底座，不占需求号）
issue: 0025 只做到「闸门级 1」——改任意一份 docs 就算同步、头部流水只锁不迁、提案状态与台账语义全靠人眼。级 2 把这三类"闸门挡漏不挡错"的洞补上。
---

# 0026 文档闸门级 2 + 头部流水迁移（v0.21.0）

> 关联设计：[dev-loop-skills.md](../dev-loop-skills.md) §4 / §8 · 前序：[0025](0025-module-ledger-and-doc-gates.md)（级 1）
> 约束基线：[mainline.md](../mainline.md)（INV-8 / INV-9 / INV-7）· 结构基线：[structure.md](../structure.md)
> 触发：2026-11-05 按开发循环三技能回放审计本仓库，逐条见 §1

## 1. 背景与问题

0025 落地后 `pnpm check` 已有 7 环，但审计发现它**挡漏不挡错**：

| 洞 | 现象（实测） |
|---|---|
| 配对太松 | `MAP` 的 `src/**` 规则是 `mode: 'any'`：改 `tasks` 的代码，顺手碰一下 README 就算通过——哪怕那个能力的事一个字没写 |
| 状态两处漂 | 提案 frontmatter 的 `status` 与 `docs/changes/README.md` 索引行是两份手抄，只有人眼比对（本次审计是手工查的 25 条） |
| 计数复述 | 断言条数 / 台账条数散在 12 处结构性文档里，改一次要追一遍（详见提交 `12cc6d1`） |
| 流水只锁未迁 | 棘轮预算 14 / 21 / 38 行，目标 5——只锁住增长，没开始退役；`AGENTS.md` 头部 26 行诵读**根本没进预算表** |
| 台账语义假绿 | `constraints` 写了个不存在的 `INV-99` 也绿；`level: full` 缺 `exports` 也绿；`entry` 不在 `owns` 内也绿 |

## 2. 目标与非目标

**目标**：让闸门能证明「这次变更**说明了该说明的事**」，而不是「碰了某个文件」。

**非目标**：不做语义评审（"写对了"仍靠交付说明 + 人审）；不引入 AST / 类型检查；不加 CI。

## 3. 约束自检（对照 mainline）

| 约束 | 结论 |
|---|---|
| INV-7 单一实现源 | 通过：能力 → 台账的映射只用**路径解析 + 台账 JSON diff**，不复制 `build-modules` 的展开逻辑 |
| INV-8 文档与代码同变更 | 强化：本提案就是靠新闸门逼出完整同步的 |
| INV-9 先提案后代码 | 通过：本提案先写、再实施（用户当轮显式指定本项） |
| 零外部依赖（INV-4） | 通过：只用 `node:` 内置 + `git`，与 0025 同形态 |

## 4. 实现路径（用户选路）

| 路径 | 做法 | 判断 |
|---|---|---|
| **A（选中）** | 三个**针对性**检查各管一件事：提案状态一致、能力精确配对、易变计数禁令；台账侧补三条不变量 | 每条都能独立负向验证、误报面可枚举 |
| B | 一个通用「文档一致性引擎」：显式声明"事实 → 归属文件 + 校验器"，一把梭 | 抽象过度：现在只有 4 类事实，先上引擎等于提前造框架（违反"不要为复用造框架"） |
| C | 只做最便宜的（提案状态 + 台账三不变量），精确配对与计数禁令继续缓 | 留最大两个洞不补；"碰一下 README 就绿"正是审计点名的失效模式 |

**缓存说明（路径 A 的取舍记录）**：`能力精确配对` 有两种强度——「必须碰台账」（选中）vs「必须碰该能力的详解 md」。
后者会用 `--allow` 淹没（多数改动不值得写能力文档），而前者只要求 bump `updatedIn`，成本一行 JSON，
同时给「台账条目到底有没有被真实用过」留下可查证据（这正是审计里唯一无法机械验证的假设）。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `scripts/check-docs.mjs` | 新增 `checkProposalStatus()` / `checkCapabilityLedger()` / `checkVolatileCounts()`（三件都是结构性错误，不接受 `--allow`）；`HEADER_FLOW_BUDGET` 加 `AGENTS.md` 并把四份预算统一下调到目标 5 |
| `scripts/build-modules.mjs` | 新增：`entry` 必须在 `owns` 内；`constraints` 只许引用 mainline 里真实存在的 `INV-n` / `Dn`；`level: full` 必须带 `exports` + `keywords≥2` + `updatedIn` |
| `AGENTS.md` | §2.3 闸门说明「五件事 → 八件事」；头部 26 行版本诵读退役（版本状态改指 README / roadmap） |
| `docs/mainline.md` / `docs/structure.md` / `docs/roadmap.md` | 版本流水迁出（D 项：14 / 21 / 38 → 1 / 1 / 3），内容归口 README 版本历史与各提案 |
| `docs/dev-loop-skills.md` | §8 闸门清单逐条标态；§4.2 退役规则补「历史 ≠ 重复」 |
| `README.md` | 版本历史新增本版本条目 |

## 6. 行为变化

- **`pnpm check` 变严**：四类情形从「绿」变「红」——提案状态两处不一致 / 改了能力代码但台账没动 / 结构性文档复述易变计数 / 台账引用了不存在的硬约束编号。
- **运行行为零变化**：`git diff` 不含 `src/**`、`lib/**`；**不需要重启 GUI**。

## 7. 风险与回滚

| 风险 | 处理 |
|---|---|
| 精确配对误伤「无语义变化的纯重构」 | 报错文案直接给出出路：确实无语义变化就 bump `updatedIn`（一行 JSON） |
| 计数禁令误伤历史记录 | 只扫「描述现在」的位置；README 的「版本历史」整段豁免（历史是当时快照） |
| 迁移丢失版本信息 | 已核对：README 版本历史覆盖 v0.1.0 → v0.20.0 全部 29 个版本，决策登记 D21–D31 一行未少 |
| 回滚 | `git revert` 本提案的两个提交；闸门改动集中在 `check-docs.mjs` 三个新函数 + `build-modules.mjs` 一个校验块，删掉即回到级 1 |

## 8. 验证（可判定）

```bash
pnpm check                        # 全绿
node scripts/check-docs.mjs       # 八件事：四份流水 ≤5、提案 26 条状态一致、能力配对静默、计数干净
node scripts/build-modules.mjs --check   # 32 条单元 / 80 文件全覆盖；entry / constraints / full 完备
```

**负向验证（每条都必须变红）**：

| # | 手法 | 期望 |
|---|---|---|
| 1 | 把 `0023` 的 `status: done` 改成 `draft` | `提案 0023… frontmatter 写 draft，索引行写 done` |
| 2 | 给 `tasks/model/task.js` 加一个空行（台账不动） | `改了 tasks 能力的代码，却没动台账里该能力的条目` |
| 3 | 往 `AGENTS.md` 塞一行「自动化 96 项断言」 | `AGENTS.md:159 复述了易变计数` |
| 4 | 台账把 `projects-board.entry` 指到别的文件 | `entry 不在 owns 覆盖范围内` |
| 5 | 台账给 `projects-board.constraints` 塞 `INV-99` | `引用了 mainline 里不存在的编号：INV-99` |
| 6 | 删掉 `projects-board.exports`（仍标 full） | `是 full，必须列 exports` |
| 7 | 在 `projects/model/` 新建未登记文件 | `源码文件未被任何单元覆盖`（B 项已从通配改为显式清单后生效） |
| 8 | mainline 头部加 2 行流水 | `头部版本流水 N 行 > 预算 5` |

## 9. 需要你拍板

无（用户当轮「你按顺序开始吧」已指定本项为顺序里的 C；0025 也把级 2 记为遗留项）。
若认为「能力精确配对」对纯重构太严，可降级为只 warn——但当前 `check-docs` 的 warn 也会失败，
所以真要放宽就得改失败语义，本提案不动它。

## 10. 实施记录

**实施日期**：2026-11-05 · 版本 **v0.21.0** · 零运行行为变更

### 实际改动

- `scripts/check-docs.mjs`：+3 个检查函数（约 130 行），头注释改为「八件事」，`HEADER_FLOW_BUDGET` =
  `AGENTS.md / mainline / structure / roadmap` 各 5。
- `scripts/build-modules.mjs`：+3 条不变量（`entry` 归属、`constraints` 可解析、`full` 完备性）。
- 迁移：`AGENTS.md` 26 → 0 行流水；`mainline.md` 14 → 1；`structure.md` 21 → 1；`roadmap.md` 38 → 3（**净 -205 行**）。

### 与提案的偏差

1. **D 项（流水迁移）先于 C 项（闸门）执行**：易变计数禁令一旦覆盖 `mainline.md`，头部残留的历史计数会让
   `pnpm check` 立刻变红。所以先迁流水（提交 1），再上闸门（提交 2）——是依赖顺序，不是随意调换。
2. **`AGENTS.md` 一并纳入棘轮**：提案初稿只写三份文档。实施时发现 AGENTS 头部 26 行版本诵读是同一病症，
   且没被预算表管住；一并退役并纳入预算，否则"版本历史唯一归属 README"这条规则在 AGENTS 上有明面缺口。

### 验证结果

- `pnpm check` 全绿；`check-docs` 输出：`AGENTS 0/5 · mainline 1/5 · structure 1/5 · roadmap 3/5`；
  `build-modules`：32 条单元 / 80 个源码文件全覆盖，full 12 / stub 20。
- §8 的 8 条负向验证**逐条实测变红**（含 B 项的通配→显式清单改造：新建未登记文件现在会红，此前会被 `model/*.js` 静默吸收）。

### 遗留项

- 级 3（未提案）：`--allow` 使用审计（豁免要留痕）、台账 `whenToUse` 检索质量、`docs/modules/*.md` 详解覆盖率。
- 20 条 stub 在第一次被真实用到时升 full。
- R-29（B 阶段，未立项）：项目级台账 `.vibe-studio/modules.json` + 工作台渲染，需单独提案。
