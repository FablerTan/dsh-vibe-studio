---
status: done
created: 2026-11-12
approved: 2026-11-12
scope: docs/, scripts/check-docs.mjs, .agents/skills/, src/assets/skills/
requires: R-55
issue: 三份高频文档各自混装四种内容（活规则 + 逐版本流水 + 需求池 + 提案叙事），每次都要整份读；需求状态与提案索引已不可扫读
---

# 0051 文档结构重整：需求池移档 + 混合文件瘦身 + 文档体量棘轮

> 关联需求：[R-55](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)

## 1. 背景与问题

用户提出「把需求池这类内容剥离出 roadmap，roadmap 只保留最近几项，避免每次都读全量上下文」，并要求顺带审查
文件结构与 skills。审查结果不是「需求池太大」，而是**三份高频文档各自装了好几种生命周期的内容**：

| 文件 | 审查时体积 | 混装的内容 | 后果 |
|---|---|---|---|
| `docs/roadmap.md` | 70.0KB | ① 逐版本叙事（22KB，与 README 版本历史重复）② 54 行需求池（42KB，每行塞落地路径 / 用户原话 / 断言数 / 实机提示）③ 非目标 + 维护规则（3KB） | 接需求要整份读；且**违反它自己写的规则**「逐版本变化只写 README 版本历史，本表只保留到哪一步」 |
| `docs/changes/README.md` | 51.2KB | ① 「当前状态」逐提案叙事（21KB，与提案正文 + README 版本历史重复）② 索引表（行内塞实施记录，且有乱序与粘连行）③ 状态机 / 写作要求 | 写提案前要读 171 行历史叙事，而真正需要的只有索引 |
| `AGENTS.md` | 26.2KB（**每轮自动注入**） | 目录地图单元格里塞整段版本流水（两行各约 2KB）、§2.3 复述两个探针的逐节覆盖清单 | 每轮对话都付一遍；表格只会越长越厚 |

四个连带缺陷（都是这次审查发现的，不是猜的）：

1. **文档闸门的盲区**：`check-docs.mjs` 的「易变计数禁令」覆盖了 AGENTS / structure / mainline /
   dev-loop-skills / docs 索引 / 台账详解 / 技能，**恰好漏掉 roadmap 与提案索引**——所以 roadmap 里躺着
   三十多处「N 项断言」而闸门一声不响。
2. **提案索引已经腐化**：索引行把「实施经过了什么」写进了状态列；0025~0029 五行顺序错乱；0043 那行末尾
   粘连了一句「> 索引只登记提案，不登记模板」。
3. **技能副本无闸门**：`src/assets/skills/**`（事实源）与 `.agents/skills/**`（本仓副本）只靠一句「改资产要同步
   这几份」的口头约定，没有任何机器校验——INV-1 的典型漂移面（v0.32.1 的 `SKETCH_FORMAT` 事故同源）。
4. **技能里有过期判据**：`vibe-studio-docs` 说 `check-docs` 验「四件事」（实际早已是九件），
   `vibe-studio-plan` 还写着「编号连续、不删旧行」（与移档冲突），`project-diagnose` 的读法仍指向「roadmap 前 60 行 + 需求池」。

## 2. 目标与非目标

- 目标：
  1. `docs/roadmap.md` 变成**只装「现在」**的活文档（滚动窗口），历史行搬进新的 `docs/roadmap-archive.md`。
  2. `docs/changes/README.md` 只做索引（删叙事、压缩行、修乱序与粘连）。
  3. `AGENTS.md` 去掉版本流水与探针清单复述（细节归还脚本与 `dev-loop-skills.md`）。
  4. 给闸门补两条**防复发**机制：文档体量棘轮、技能副本逐字节一致；并把易变计数禁令扩到两份账本与提案索引。
  5. skills 里过期的判据按新结构改正。
- 非目标（明确不做，留待 Batch 3）：`README.md` 版本历史外移成 `docs/changelog.md`；
  `mainline.md` §4 决策登记外移成 `docs/decisions.md`（要改 `build-modules.mjs` 的 `constraints` 解析）；
  任何 `src/` 行为改动（本提案**零源码语义改动**，只动文档与闸门脚本）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | **是（强化）** | 需求状态仍只在账本（活跃 + 存档）一处；新增「技能副本逐字节一致」把内容资产的单一源变成机器可验 |
| INV-2 双半身单向契约 | 否 | 不碰 host / client |
| INV-3 永不 crash boot | 否 | 不碰运行时代码 |
| INV-4 零外部依赖 | 否 | `check-docs.mjs` 仍只用 `node:` 内置 |
| INV-5 副作用只在用户点击后 | 否 | 不碰写盘路径 |
| INV-6 长任务不阻塞 | 否 | 无新增任务 |
| INV-7 共享 operation 层 | 否 | 不碰契约 |
| INV-8 文档与代码同变更 | **是** | 本轮所有连带文件同一次变更内更新（见 §5） |
| INV-9 先提案后代码 | 是 | 本提案即为其产物；闸门改动属「验收方式变更」，按纪律先提案 |
| 红线 R-A ~ R-J | 无 | 不 kill / 重启 DSH，不改 profile，不新增依赖 |

## 4. 实现路径调研

| 路径 | 做法 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A 最小 | 只拆 roadmap：新建存档 + 重写活文档 + 三处索引 | `docs/roadmap*`、`docs/README.md`、`README.md`、`structure.md`、`AGENTS.md` | 一轮完成；但 `changes/README` 与 AGENTS 的混装仍在，且闸门盲区照旧——半年后同样问题会以另一份文件重现 | 不推荐：只治症状 |
| B 推荐 | A + `changes/README` 瘦身 + AGENTS 瘦身 + 闸门三条加固（体量棘轮 / 计数禁令扩容 / 技能副本一致）+ skills 判据改正 | 上述 + `scripts/check-docs.mjs`、`.agents/skills/**`、`src/assets/skills/**`、`dev-loop-skills.md` | 一轮的工作量（约 20 个文件）；闸门新规则可能误伤历史文档，需先清干净再开闸 | **已选** |
| C 全套 | B + `mainline` 决策外移 + `README` 版本历史外移 | 再加 `docs/decisions.md`、`docs/changelog.md`，并改 `build-modules.mjs`（`constraints` 只认 mainline）与 `check-docs` 的计数例外 | 收益最大但需改两处闸门脚本的逻辑并重新校准；一次到位风险高 | 留作 Batch 3 |

> 选路：用户 2026-11-12「顺便审查一下 skills」+ 对推荐档位（B）与「最近六项」窗口的确认，
> 即 B + 「最近六项已完成 + 全部未开工」。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `docs/roadmap.md` | 重写为活文档：§0 读法 / §1 当前阶段 / §2 最近六项滚动窗口（R-50…R-55）/ §3 未开工 + 候选 / §4 非目标 / §5 维护规则（新增「新登记时最老一行移档」与体量口径） |
| `docs/roadmap-archive.md` | **新建**：已交付 `R-1`…`R-49` 一行一条（名称 / 落地版本 / 提案链接），声明为历史快照、不参与「描述现在」对账 |
| `docs/changes/README.md` | 删掉「当前状态」叙事，改为「本文件的分工（只做索引）」+ 当前档位；索引行压成「编号 / 提案 / 状态（版本）」；修 0025~0029 乱序与 0043 粘连行；写作要求补「不写易变计数」 |
| `AGENTS.md` | §0 目录地图重写（去版本流水、去长枚举、加两份账本行、加技能副本一致性规则）；§1 文档表 + 存档行；§2.2 活文档 / 存档口径；§2.3 闸门说明压缩为「探针 / check-docs / build-modules 各管什么」+ 指向脚本头部注释与 `dev-loop-skills.md` §8 |
| `docs/README.md` | 索引补 `roadmap-archive.md` 行、改 `roadmap.md` 行；维护约定补「活文档 vs 存档」 |
| `README.md` | 文档索引补存档行；结构树补存档行；顶部横幅与版本历史记 v0.40.0 |
| `docs/structure.md` | §2 目录树 + §4 职责表：两份账本的边界与棘轮约束 |
| `docs/dev-loop-skills.md` | §8 闸门升级清单补「级 4」三条（体量棘轮 / 技能副本一致 / 计数禁令扩容） |
| `scripts/check-docs.mjs` | 新增 `DOC_SIZE_BUDGET` 体量棘轮、`checkSkillCopies()` 逐字节比对；`VOLATILE_COUNT_FILES` 扩容到 roadmap / 存档 / 提案索引；`LINK_CHECK_FILES` 加存档；头部注释 9 → 11 件事 |
| `.agents/skills/vibe-studio-plan/SKILL.md` | 「编号连续、不删旧行」→ 「编号连续、不删号；行随窗口移入存档」 |
| `.agents/skills/vibe-studio-docs/SKILL.md` | §3 归属表改正（当前版本归 README 横幅 / 阶段归 roadmap §1；需求状态含存档）；§5「四件事」→ 按脚本清单表述；修 §4 重复编号 |
| `.agents/skills/vibe-studio-ship/SKILL.md` | §3 闸门说明与实际检查项对齐（含体量棘轮），指向脚本 |
| `.agents/skills/project-diagnose/**` + `src/assets/skills/project-diagnose/**` | 读法改为「活跃窗口 + 存档」；`diagnose.mjs` 的 `roadmapDoneIds()` 同时读存档（否则 R 号搬家后「状态词滞后」检查会静默变弱） |
| `docs/project-diagnose.md` | 扫描范围同步（账本两份、存档按快照跳过） |
| `package.json` / `.vibe-studio/status.json` | 版本 0.40.0；状态库阶段与下一步 |

## 6. 行为变化

**运行行为零变化**：不碰 `src/host/**`、`src/client/**`、`lib/client.js`、路由、存储、信封、页面文案。
变化只在**文档结构与验收闸门**：

- 新增两条闸门：活文档体量超预算即红；内容资产技能副本与事实源不一致即红。
- 易变计数禁令扩到两份账本与提案索引（历史文档已先清干净再开闸）。
- `docs/roadmap.md` 由 70.0KB 降到 7.0KB（−90%）；`docs/changes/README.md` 51.2KB → 9.9KB（−81%）；
  `AGENTS.md` 26.2KB → 18.5KB（−29%，每轮注入成本同比例下降）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 移档丢信息 | 某个老需求的落地路径查不到 | 已核对：路径 / 原话 / 断言数在提案正文与 README 版本历史里各有；存档保留编号 + 名称 + 版本 + 提案链接，可逐条回溯 |
| 体量棘轮误伤合法新增 | 正常补文档被拦 | 预算 = 当前体积向上取整，只锁增长；提示语直接给出「该搬去哪」；确需扩容可改 `DOC_SIZE_BUDGET`（只许改小，改大要写理由） |
| 技能副本校验把「有意不同」判红 | 本仓副本需要本地化时 | 当前四份副本本就逐字节一致；确需差异时按提案改判据（并说明为什么），不允许静默跳过 |
| 诊断脚本 `roadmapDoneIds` 漏读存档 | 状态词滞后检查变弱（静默） | 同变更内改为「活跃账本 + 存档」两份都读 |

## 8. 验证

自动化：

```bash
pnpm check                        # 全绿：双探针 / 产物一致 / 文档闸门（含新增两条）/ 台账 + 检索自测
node scripts/check-docs.mjs       # 应打印「技能副本 N 个文件逐字节一致」与各文档体量
node .agents/skills/project-diagnose/scripts/diagnose.mjs --json   # 复跑应为 0 分（结构健康）
```

人工验收（可判定）：

1. `docs/roadmap.md` 通读一遍不超过一屏半，§2 只有最近六行；`docs/roadmap-archive.md` 能按 `R-<n>` 查到提案。
2. 故意在 `docs/roadmap.md` 里加一行「host 12 项断言」→ `check-docs` 必须报易变计数禁令。
3. 故意改一行 `.agents/skills/project-diagnose/SKILL.md` → `check-docs` 必须报技能副本不一致。
4. **无需重启该 profile 的 GUI**（纯文档 + 闸门脚本，不碰运行时）。

## 9. 需要你拍板

- [x] 选哪条实现路径 → **B**
- [x] roadmap 保留窗口 → **最近六项已完成 + 全部未开工**
- [x] 是否顺带改 skills → **是**（用户 2026-11-12 追加要求）

## 10. 实施记录

按路径 B 实施，2026-11-12，v0.40.0。

- **完成**：`docs/roadmap.md` 7.0KB（70.0KB → −90%）；`docs/roadmap-archive.md` 7.0KB 新建（R-1…R-49）；
  `docs/changes/README.md` 9.9KB（51.2KB → −81%）；`AGENTS.md` 18.5KB（26.2KB → −29%）；
  `check-docs.mjs` 新增 `DOC_SIZE_BUDGET`（7 份活文档）与 `checkSkillCopies()`，
  `VOLATILE_COUNT_FILES` 扩容到两份账本 + 提案索引，`LINK_CHECK_FILES` 加存档；
  技能判据改正（plan / docs / ship / diagnose ×2）；`dev-loop-skills.md` §8 补「级 4」三条。
- **验证**：`pnpm check` 全绿（含新增两条闸门）；`diagnose.mjs --json` 复跑 0 分；
  负向自测：故意写入易变计数与副本漂移各一次，闸门均按预期报红（写完即还原）。
- **偏差**：无。`src/` 零改动，`lib/client.js` 未变，**无需重启 GUI**。
- **遗留（Batch 3，未立项）**：`README.md` 版本历史外移 `docs/changelog.md`（需改易变计数例外判据）；
  `mainline.md` §4 决策登记外移 `docs/decisions.md`（需改 `build-modules.mjs` 的 `constraints` 解析）；
  迁移路线批次 3 的 `sketches` 纯体量拆分（与文档无关，见 structure.md §7）。
