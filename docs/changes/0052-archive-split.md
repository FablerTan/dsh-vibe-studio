---
status: done
created: 2026-11-12
approved: 2026-11-12
scope: docs/, scripts/check-docs.mjs, scripts/build-modules.mjs, .agents/skills/, src/assets/skills/
requires: R-56
issue: README 130KB 里 84KB 是版本历史、mainline 50KB 里 29KB 是决策表——两份「查表用」的历史记录混在「任何任务第一步要读」的活文档里
---

# 0052 档案外移：版本历史 → `docs/changelog.md`、决策表 → `docs/decisions.md`

> 关联需求：[R-56](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)

## 1. 背景与问题

[提案 0051](0051-doc-structure.md)（v0.40.0）把需求池移档后，仍有两处「活文档装着档案」：

| 文件 | 体积 | 其中是档案的部分 | 后果 |
|---|---|---|---|
| `README.md` | 130.3KB | 「版本历史」69 条 = 84KB（65%） | AGENTS 说它是「任何任务第一步」，实际每次要读 13 万字节，而真正需要的只有开头的用法与结构 |
| `docs/mainline.md` | 50.1KB | §4 决策登记 D1…D43 = 29KB（58%） | 「立项 / 评审前」要读，但决策是**按编号查**的（一次只用一条），整份读是纯浪费 |

两处都已在 v0.40.0 末尾撞到体量棘轮的 90% 告警线：**下一轮再往任一文件加内容，闸门直接红**。
拆开还顺手解决三个既有小毛病：

1. `check-docs` 的知识点「易变计数只许出现在 README 版本历史」在 0051 后已有两份活账本要管，
   而真正的完整流水将来会越来越长——必须有独立归属地；
2. `build-modules --check` 的 `constraints` 解析只读 `mainline.md`（`INV-n` 与 `Dn` 混在一个文件里解析），
   决策表外移正好顺手把它拆成「INV 查 mainline、D 查 decisions」；
3. `docs/dev-loop-skills.md` §4.1 的事实归属表还写着「版本历史流水 → README 一处」，与本轮结构脱节。

## 2. 目标与非目标

- 目标：
  1. `README.md` 的版本历史只留**最近十条**，其余 59 条进 `docs/changelog.md`（只追加档案）。
  2. `mainline.md` §4 只留「决策表在哪 + 怎么查 / 怎么加」的指针，43 条决策进 `docs/decisions.md`（只追加档案）。
  3. 闸门随结构走：体量预算只锁**活文档**（档案不设预算）；链接检查覆盖两份档案；
     `build-modules` 的 `constraints` 改为「`INV-n` 查 mainline、`Dn` 查 decisions」。
  4. 把「mainline D38」这类旧引用改成 `decisions.md D38`（数量可控，逐条改）。
- 非目标：不拆 `mainline` §3 推进顺序（约 3KB，属活内容）；不拆 `docs/modules/index.json`（台账是机器读的）；
  不动 `structure.md`（27KB，结构树本身有用）；**零 `src/` 行为改动**。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（强化） | 版本历史只有一个家（changelog + README 最近十条的镜像说明），决策只有一个家（decisions.md）；`INV` 仍只在 mainline §2 |
| INV-2 / INV-3 / INV-4 / INV-5 / INV-6 / INV-7 | 否 | 不碰 host / client / 契约 / 写盘 / 任务 |
| INV-8 文档与代码同变更 | 是 | 索引 / 结构树 / AGENTS / skills / 归属表同变更更新 |
| INV-9 先提案后代码 | 是 | 本提案即产物；用户 2026-11-12「这两项你立个项一起解决了吧」= 立项 + 批准 |
| 红线 R-A ~ R-J | 无 | 不新增依赖、不重启 DSH、不改 profile |

## 4. 实现路径调研

| 路径 | 做法 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A 只拆 README | 版本历史搬到 changelog，mainline 不动 | README + 索引 + 闸门判据 | 省 72KB；但 mainline 仍 50KB 且贴着预算，下一轮还得再来一次 | 不推荐：治一半 |
| B 推荐（已选） | README 与 mainline 一起拆 + 档案不设预算 + `build-modules` 分离解析 + 旧引用改正 | 两份档案新建、6 份活文档、2 个闸门脚本、4 份 skills、1 份归属表 | 一轮工作量（约 20 个文件）；风险集中在「旧文档里的 `mainline Dxx` 引用变半悬空」——用「编号唯一 + decisions.md 明确接收旧写法」兜底，并逐条改活跃文档里的引用 | **已选** |
| C 窗口式保留 | README 留最近 20 条、mainline 留最近 10 条决策 | 同 B 但两处都保留窗口 | 多一层「哪条在哪」的判断成本，且决策窗口会让「最近 10 条之外的决策在哪」变成常问问题 | 不推荐：决策是查表不是浏览 |

> 选路：用户 2026-11-12「这两项你立个项一起解决了吧」→ 按推荐 B 直接实施（当轮指定项）。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `docs/changelog.md` | **新建**：v0.34.0 … v0.1.0 共 59 条完整版本记录（只追加档案，头部声明为历史快照、不参与「描述现在」的对账） |
| `README.md` | 「版本历史」只留最近十条 + 指向 changelog；文档索引与结构树补两份档案；横幅与版本历史记 v0.41.0 |
| `docs/decisions.md` | **新建**：D1…D43 全表 + 本轮新增 D44（一条一行，编号唯一、只追加） |
| `docs/mainline.md` | §4 改为指针（表在哪 / 怎么查 / 怎么加 / 改约束仍改 §2）；版本基线 0.41.0 |
| `docs/roadmap.md` | §2 登记 R-56（R-50 随窗口滑入存档） |
| `docs/roadmap-archive.md` | 追加 R-50 一行 |
| `docs/changes/README.md` | 索引登记 0052；当前档位 v0.41.0 |
| `docs/README.md` · `docs/structure.md` | 索引 / 目录树 / 目录职责补两份档案；mainline 行的描述改为「§4 只留指针」 |
| `AGENTS.md` | §0 / §1 补 changelog 与 decisions 两行，mainline 行说明「决策表在 decisions.md」 |
| `docs/dev-loop-skills.md` | §4.1 事实归属表按新结构改写（版本历史 / 决策 / 当前版本三行）；§4.2 退役规则 1 改口径；§8 补「级 5」 |
| `scripts/check-docs.mjs` | `DOC_SIZE_BUDGET` 只锁活文档（README 62KB / mainline 26KB，档案移出预算表）；新增 `APPEND_ONLY_ARCHIVES` 说明；`LINK_CHECK_FILES` 加两份档案；计数禁令注释指明两处例外 |
| `scripts/build-modules.mjs` | `mainlineConstraintIds()` 改为「`INV-n` 读 mainline、`Dn` 读 decisions」（缺 decisions 时向后兼容） |
| `.agents/skills/vibe-studio-docs/SKILL.md` | 事实归属表：版本历史 → README 最近十条 + changelog；决策 → decisions.md；退役规则 1 同改 |
| `.agents/skills/vibe-studio-plan/SKILL.md` | 读顺序里的「mainline §4」改为 decisions.md（按编号查，不整份读） |
| `.agents/skills/project-diagnose/**` + `src/assets/skills/project-diagnose/**` | 读顺序同步；两份副本逐字节一致 |
| `docs/{product-vision,capability-architecture,sketches,project-diagnose}.md` | `mainline Dxx` 引用改为 `decisions.md Dxx`（只改活跃文档，历史提案正文不动） |
| `package.json` / `.vibe-studio/status.json` | 版本 0.41.0；状态库更新 |

## 6. 行为变化

**运行行为零变化**（不碰 `src/host/**`、`src/client/**`、`lib/client.js`）。变化只有文档结构与闸门：

- 活文档体积：`README.md` 130.3KB → 60.7KB（−53%）、`docs/mainline.md` 50.1KB → 20.9KB（−58%）。
- 「必读集合」（README / AGENTS / roadmap / changes 索引 / mainline / structure）从 243.5KB 降到约 **145KB**（相对 v0.39.0 的 355KB 累计 −59%）。
- 闸门：体量预算不再覆盖三份只追加档案；`constraints` 的 `Dn` 改从 `decisions.md` 解析（旧仓库缺该文件时行为不变）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 旧文献里的「mainline D38」变半悬空 | 读者按字面去 mainline 找不到 | decisions.md 头部明确「旧写法指的就是这里」；活跃文档（README / AGENTS / roadmap / capability-architecture / sketches / product-vision / project-diagnose / skills）逐条改成 `decisions.md Dxx` |
| 拆错过界 | 漏搬条目 / 重复条目 | 迁移后核对条数：changelog 59 条 + README 10 条；decisions.md 43 条 + 本轮 D44；`git diff` 可逐行比对 |
| `diagnose` 把新档案当活文档扫描 | 产生格式 / 计数类误报 | changelog 头部写明「历史快照」→ 记录类文档整份跳过；decisions 跑完诊断后按结果处理 |
| 预算改小后日常写文档被拦 | 正常补文档失败 | 预算按拆完的实际体积向上取整；提示语直接给出「该搬去哪」 |

## 8. 验证

```bash
pnpm check                        # 全绿：双探针 / 产物一致 / 文档闸门（含体量棘轮、技能副本）/ 台账 + 检索自测
node scripts/build-modules.mjs --check   # constraints 里的 Dn 仍能从 decisions.md 解析
node .agents/skills/project-diagnose/scripts/diagnose.mjs --json   # 复跑 0 分；无新增 medium / high 候选
git grep -n "mainline D[0-9]" -- README.md AGENTS.md docs/*.md      # 活跃文档应为空（历史提案正文除外）
```

人工验收（可判定）：

1. `README.md` 的「版本历史」只有十条 + 一句指向 changelog；`docs/changelog.md` 能按版本号查到 v0.1.0。
2. `docs/mainline.md` §4 只有指针；`grep '^| D38' docs/decisions.md` 能查到那条决策。
3. 故意把 `docs/mainline.md` 写到 27KB → `check-docs` 必须报体量棘轮（写完即还原）。
4. **无需重启该 profile 的 GUI**（纯文档 + 闸门脚本）。

## 9. 需要你拍板

- [x] 立项并一次做完两项 → 用户 2026-11-12「这两项你立个项一起解决了吧」
- [x] 路径 → B（档案全量外移，不做窗口式保留）
- [x] 版本号 → v0.41.0（文档结构变更，无运行行为变化）

## 10. 实施记录

按路径 B 实施，2026-11-12，v0.41.0。

- **完成**：`docs/changelog.md` 新建（59 条，70.6KB）；`README.md` 60.7KB（−53%）；
  `docs/decisions.md` 新建（D1…D44，31.2KB）；`docs/mainline.md` 20.9KB（−58%）；
  `check-docs` 的体量预算改为只锁活文档 + `APPEND_ONLY_ARCHIVES`、链接检查覆盖两份档案；
  `build-modules` 的 `constraints` 改为「INV 查 mainline / D 查 decisions」；
  `dev-loop-skills` §4.1 归属表与 §8 级 5 同步；skills（docs / plan / diagnose ×2）按新归属改正；
  活跃文档里的 `mainline Dxx` 引用逐条改成 `decisions.md Dxx`。
- **验证**：`pnpm check` 全绿；`build-modules --check` 与 `eval-modules` 全绿；
  `diagnose.mjs --json` 复跑 0 分（`docMismatch 0`）；负向自测：把 mainline 写到超预算、把副本改一行，闸门均按预期报红（写完即还原）。
- **偏差**：`mainline` §3《推进顺序》未拆（约 3KB 活内容，属「现在到哪一步」，不算档案）。
- **遗留**：`docs/modules/index.json`（58KB）仍偏大，但它是机器读的台账、按 `whenToUse` 检索，
  不属于「整份通读」成本，不立项；迁移路线批次 3（`sketches` 纯体量拆分）继续独立进行。
