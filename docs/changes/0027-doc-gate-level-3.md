---
status: done
created: 2026-11-05
approved: 2026-11-05    # 用户「接着做级3」= 显式指定本项（0026 §10 遗留项「级 3」），按豁免项写提案并实施
scope: scripts/check-docs.mjs, scripts/build-modules.mjs, scripts/eval-modules.mjs, package.json, docs/modules/{index.json,retrieval.json}, .agents/skills/vibe-studio-modules/SKILL.md, AGENTS.md, docs/{structure.md,mainline.md,roadmap.md,README.md,dev-loop-skills.md}, docs/changes/**, README.md
requires: 无 R 编号（工程底座，不占需求号）
issue: 级 2 之后还剩三个"只能靠自觉"的点：--allow 用了没人知道、台账的 whenToUse 写得好不好没人测、详解 md 覆盖率靠记忆。级 3 把它们各自变成一个数字。
---

# 0027 文档闸门级 3：豁免留痕、台账检索自测、详解覆盖棘轮（v0.22.0）

> 前序：[0025](0025-module-ledger-and-doc-gates.md)（级 1）· [0026](0026-doc-gate-level-2.md)（级 2）
> 约束基线：[mainline.md](../mainline.md)（INV-8 / INV-9）· 设计基线：[dev-loop-skills.md](../dev-loop-skills.md) §5 / §10
> 触发：用户 2026-11-05「接着做级3」

## 1. 背景与问题

级 2 把「说明该说明的事」变成了机器检查，但还剩三处**只能靠自觉**：

| 洞 | 现状 |
|---|---|
| `--allow` 不可查 | 豁免只打印一行「已豁免 N 条」，谁用的、为什么、以后还该不该有，全无记录（审计时也发现它**从未被使用**——没被用不等于可以被乱用） |
| 台账检索质量无测 | `whenToUse` 写得好不好，只有"真去用一次"才知道。0026 的审计留了个明说的遗憾：**「agent 到底会不会先查台账」没法证明** |
| 详解覆盖靠记忆 | `detail` 字段只出现 3 次（session-bridge / task-store / page-registry），删掉也没人发现 |

## 2. 目标与非目标

**目标**：三件事各自有一个可判定、可回归、会失败的机制。

**非目标**：不追求「台账全覆盖详解」（12 条 full 全写详解 = 12 份薄文档，违背"按需加载"）；
不引入向量检索 / 分词库（零依赖是硬约束，INV-4）。

## 3. 约束自检（对照 mainline）

| 约束 | 结论 |
|---|---|
| INV-4 零外部依赖 | 通过：自测脚本纯 `node:` 内置，中文用二元组近似分词 |
| INV-8 文档与代码同变更 | 强化：检索基线降了就红，逼着改台账或改用例，而不是改完就算 |
| INV-9 先提案后代码 | 通过：本提案先写、再实施（用户当轮显式指定本项） |

## 4. 实现路径（用户选路）

| 路径 | 做法 | 判断 |
|---|---|---|
| **A（选中）** | 三件事三个**独立机制**：`--allow=<理由>` + 提交回溯审计；`retrieval.json` 用例集 + 命中率棘轮；`detail` 存在性 + 条数棘轮 | 每件都能独立负向验证；互不耦合 |
| B | 只做「`--allow` 必须带理由」，其余两件留待有真实需求 | 最省事，但 0026 审计里那条「没法证明」的遗憾继续悬着 |
| C | 引入向量 / BM25 做检索评估 | 违反 INV-4（要么装依赖，要么自己实现 BM25——为 32 条数据造搜索引擎），且换不来可解释性 |

**关键取舍：为什么检索质量用「用例 + 命中率」而不是「让 AI 读一遍说好不好」。**
后者每次结论不同、无法回归。用例集是**资产**：真跑一次实现任务时，把"我实际是怎么找到模块的"记成一条用例，
这份资产就会越用越准（这也是 `retrieval.json` 里 `howToAdd` 写的话）。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `scripts/check-docs.mjs` | `--allow` 必须带理由（裸 `--allow` 直接失败）；新增 `checkAllowAudit()`：自举基线（首次包含本提案文件的提交）以来，凡「改了 `src/**` / 装配面却没同步任何文档」的提交，message 必须含 `allow=<理由>` |
| `scripts/eval-modules.mjs` | **新增**（零依赖）：`retrieval.json` 用例 → 按 `whenToUse`(×1.6) / `keywords`(×1) / `exports`(×0.6) / `id`(×0.8) 加权 + 角色 / 层级权重打分排序，输出 hit@1 / hit@3；低于基线即失败；`--verbose` 打印每条 top3，`--json` 供工具消费 |
| `docs/modules/retrieval.json` | **新增**：24 条用例（`query` = 一句真实的活，`expect` = 查到就算对的条目，多个都列） |
| `scripts/build-modules.mjs` | 新增 `detail` 校验：必须在 `docs/modules/` 下且文件存在；详解条数不得低于基线（`DETAIL_BASELINE = 3`，只许升） |
| `package.json` | `check` / `check:docs` 追加 `eval-modules.mjs`；新增 `check:ledger` |
| `.agents/skills/vibe-studio-modules/SKILL.md` | 补「新增 / 改动条目后跑 `eval-modules`，真跑过任务就补一条用例」 |

## 6. 行为变化

- `pnpm check` 增加第 8 环 `eval-modules`；`check-docs` 增加第 9 件事（allow 留痕）。
- **运行行为零变化**：无 `src/**`、`lib/**` 改动；**不需要重启 GUI**。

## 7. 风险与回滚

| 风险 | 处理 |
|---|---|
| **用例由台账作者自己写 → 会向现有措辞靠（过拟合）** | 明说在提案与 `retrieval.json` 里：用例要来自**真实任务**（`howToAdd`）；措辞改动必须语义上更准才能顺手过，本提案里两处改动（`store-paths` 补"数据目录"、`tasks-client-views` 补"派单进度条 / 暂停按钮"）都是真实缺口，不是为了过测而编的词 |
| 命中率棘轮到 24/24 后没有余量，任何措辞改动必红 | 这是有意的：改 `whenToUse` 就是要复核检索质量。真降了要么改回来，要么补 / 改用例并写明理由 |
| allow 回溯审计扫 git log 变慢 | 上限 200 个提交、只扫基线之后；实测 < 50 ms |
| 回滚 | `git revert` 本轮提交；机制集中在三个脚本的独立函数里，删掉即回到级 2 |

## 8. 验证（可判定）

```bash
pnpm check                                    # 全绿（含 eval-modules）
node scripts/eval-modules.mjs                 # hit@1 24/24、hit@3 24/24
node scripts/eval-modules.mjs --verbose       # 逐条 top3，诊断为什么没命中
node scripts/build-modules.mjs --check        # 详解 md 3 条 / 基线 3
```

**负向验证（逐条实测变红）**：

| # | 手法 | 期望 |
|---|---|---|
| 1 | `check-docs.mjs --allow`（不给理由） | `--allow 必须带理由` |
| 2 | 在一次性克隆里提交「只改 `src/**`、无文档、message 无 `allow=`」 | `提交 <sha> 改了源码却没同步任何文档，且 message 里没有 allow=<理由>` |
| 3 | 同一提交 message 补 `allow=<理由>` | 不再报（豁免可留痕） |
| 4 | 把 `dispatch-scheduler.whenToUse` 改成模糊表述并砍 keywords | `hit@1 21/24 < 基线 22`（当时基线） |
| 5 | 把某条 `detail` 指向不存在的 md | `detail 指向的文件不存在` |
| 6 | 用例 `expect` 引用不存在的条目 id | `expect 引用了台账里不存在的条目`（本次实施时真的踩到：我把 `adopt-form` 当条目写了，立刻被拦住） |

## 9. 需要你拍板

无（用户当轮「接着做级3」已指定本项）。若认为 24/24 的棘轮太紧，可以临时把 `BASELINE` 下调并在提交说明里写理由——
机制本身允许，只是要求留痕。

## 10. 实施记录

**实施日期**：2026-11-05 · 版本 **v0.22.0** · 零运行行为变更

### 实际改动

- `scripts/eval-modules.mjs` 新增（约 190 行）；`docs/modules/retrieval.json` 新增 24 条用例。
- `scripts/check-docs.mjs`：`--allow` 改为 `--allow=<理由>`（九件事）；新增 `checkAllowAudit()`（自举基线 + 200 提交上限）。
- `scripts/build-modules.mjs`：`detail` 存在性 + 条数棘轮（基线 3）。
- `package.json`：`check` / `check:docs` 接入 `eval-modules`；新增 `check:ledger`。
- 台账两处措辞按自测结果补强（见 §7 风险 1）。

### 实测数字

| 指标 | 值 |
|---|---|
| 检索 hit@1 | **24/24**（初次测量 22/24，补两处措辞后 24/24，基线已抬到 24） |
| 检索 hit@3 | 24/24 |
| 用例数 | 24（覆盖 32 条单元中的 12 条 full 全部 + 主要 stub） |
| 详解 md | 3 条 / 基线 3（full 12 条中 3 条有详解，按需写） |
| allow 历史 | **从未使用**；回溯审计在真实历史上零报错（基线上线前的历史不追溯） |

### 与提案的偏差

无。§8 六条负向验证逐条实测通过；第 6 条是实施过程中被自己的闸门抓到的真实错误（`adopt-form` 不是台账条目）。

### 遗留项

- 检索用例的**过拟合**只能靠时间治：每次真实实现任务补一条"当时怎么找到的"用例；用例数到 40+ 后可以把 `hit3` 基线抬到"全部"。
- 详解 md 覆盖：后续高频条目（`projects-wizard` / `projects-workspace` / `dispatch-scheduler` / `kernel-contract`）值得各写一份，但**不设覆盖率目标**。
- R-29（B 阶段，未立项）：项目级台账 `.vibe-studio/modules.json` + 工作台渲染，需单独提案。
