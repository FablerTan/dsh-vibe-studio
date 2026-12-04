---
status: done
created: 2026-12-05
approved: 2026-12-05
scope: src/assets/skills, src/assets/templates, scripts/probe-host.mjs, scripts/probe-client.mjs, docs, AGENTS.md, README.md
requires: R-118
summary: 把 plan 重切成「通用调研技能 + 成文技能」：research 只读、零项目耦合、结论只落对话；proposal 承接落文档，落位判据随它分发
issue: plan 同时做调研、项目约定与文档产出，既没法拿到别的项目用，又与 proposal 的成文职责重叠
---

# 0117 调研技能与成文技能拆分（plan → research + proposal）

> 关联需求：[R-118](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)

## 1. 背景与问题

v0.81.0 / [提案 0089](0089-plan-skill-split.md) 已把 `vibe-studio-plan` 拆成「模式壳 + `vibe-studio-proposal`」。
但最近两轮反馈说明切口仍不对：**调研要在对话里给结论与选项，成文才落文档；调研技能不要绑项目内容，因为要在各个地方用**。

| # | 问题 | 证据 |
|---|---|---|
| 1 | 「调研」与「落文档」仍在同一份技能里：plan 一边管姿态，一边允许写提案 / 需求登记 / 笔记 / 页面稿 | `src/assets/skills/vibe-studio-plan/SKILL.md:12`、`:25-26` |
| 2 | 真正的调研步骤缺位：决策写明「阶段 1（调研 / 选型）不在技能内」 | `docs/decisions.md:62`（D49）、`vibe-studio-plan/SKILL.md:43-50` 的读法路由里没有「怎么调研」 |
| 3 | plan 与本项目强耦合：先读项目 `AGENTS.md`、写 `docs/**`、规模判定 + 四段收尾、`references/placement.md` 的 D38 落位口径 | `vibe-studio-plan/SKILL.md:18`、`:29`、`:38-41`、`:48`；`references/placement.md` 全文 |
| 4 | plan 与 proposal 重复：规模判定同一张表两处各写一遍 | `vibe-studio-plan/SKILL.md:38-40` vs `vibe-studio-proposal/SKILL.md:18-26` |

结论：按「**调研 = 通用提示词、只读、只输出到对话**」与「**成文 = 按项目约定落文档**」重切；
第二个技能**复用现有 `vibe-studio-proposal`**（它已经负责提案 / 计划稿），不新造第三个。

## 2. 目标与非目标

- **目标 1**：调研技能（`research`）只读、不改任何文件，只保留通用调研提示词——澄清目标 → 检索与证据 → 汇总 →
  对话输出「调研总结 / 方案选项（≥2，含代价与推荐）/ 待决问题」；零项目耦合（不出现项目路径、账本、决策编号、模板名）。
- **目标 2**：成文技能（复用 `vibe-studio-proposal`）入口改为「调研已有结论、要落文档」；`placement.md` 的落位判据随它走。
- **目标 4**：**种子与中央库一同更新**——`src/assets/skills/` 是只读种子，`<DSH_HOME>/vibe-studio/skills/` 是用户中央库；改名必须两边同时落地，
  否则本仓链接与各项目副本仍指向旧技能。中央库改动走版本快照（`vibe_skill_write`），旧 id 内容随目录改名保留。
- **目标 3**：边界互斥——research 的出口 = 用户选定方案；proposal 的入口 = 已选路要成文；同一时刻最多「主 research + 从 proposal」。
- **非目标**：不改 host / client 代码、不改 catalog schema、不改技能注入机制；不自动迁移已安装副本；
  不新增第三个技能（会与 proposal 重叠，违反 INV-1 与 P3）；不把 research 绑进项目账本或提交流程。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 只改技能文案与 id 引用，不新增校验 / 推导 / 模板 |
| INV-2 双半身单向契约 | 否 | 无 host / client 代码改动 |
| INV-3 永不 crash boot | 否 | 无运行时代码 |
| INV-4 零外部运行时依赖 | 否 | 不加依赖 |
| INV-5 副作用只在用户点击后 | 否 | 技能不写盘 |
| INV-6 长任务不阻塞 | 否 | — |
| INV-7 面板与工具共用 operation 层 | 否 | — |
| INV-8 文档与代码同变更 | 是 | README / docs / AGENTS / 模板 AGENTS / 技能 README 同变更改 |
| INV-9 先提案后代码 | 是 | 本提案即为其产物 |
| 红线 R-K（技能复述规则） | 是 | research 只写调研步骤，不复述任何项目规则；落位判据移出，不留在通用技能里 |
| 红线 R-H（只跑语法检查） | 是 | 技能 id 被两个探针断言，实施后必须 `pnpm check` |
| P2 主文件 ≤ 100 行 | 是 | research 目标 ≤ 40 行；proposal 保持 ≤ 100 行 |
| P3 ≤ 5 主题互斥 | 是 | 仍 5 个主题技能（research / proposal / modules / ship / docs），主从组合改为 research → proposal |

## 4. 实现路径调研（先选路）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | `vibe-studio-plan/` → `research/`；正文重写为纯调研（≤ 40 行，无 references）；`placement.md` 迁到 proposal；proposal 改入口与 2.1；catalog 挂三模板 | 技能目录、catalog、双探针 id 清单、模板 AGENTS、AGENTS / README / docs 约 20 处引用 | 一次性机械替换；旧副本成孤儿，需在技能页删旧装新；历史档案里的旧 id 不改（只追加档案） | 名字 = 行为，任意项目里 `/research` 一看就懂 |
| **B** | id 不改，只把 `vibe-studio-plan` 正文重写为调研；其余同 A | 探针 id 清单不动、模板文案基本不动 | 迁移成本最低；但「plan」在别的项目里不出计划文档，与通用调研语义冲突，长期困惑 | 省一次性成本，换长期名不副实 |
| C（否决） | 新增 `research`，plan 留作计划模式壳，再加一个成文技能 | 三个技能重叠 | 职责重叠、P3 超限、同一事实两份（INV-1 / P1） | 不可取 |

推荐 **A**：用户明确要「调研 skill 在各个地方使用」，而名字是它在别的项目里唯一可见的语义；
B 省下的迁移成本会被「为什么 plan 不产出计划」抵掉。选 B 也成立，但需要接受这个命名债。

> **选路（2026-12-05）**：用户选定 **A（改名 `research`）**；B / C 不采用。下文改动清单按 A 执行，B 列仅作备查。

## 5. 改动清单（按 A；B 的差异见末列）

| 文件 | 改动 | A / B 差异 |
|---|---|---|
| `src/assets/skills/research/SKILL.md` | 新增：纯调研提示词，≤ 40 行，frontmatter `version: 1.0.0`，无 references | B：原地重写 `vibe-studio-plan/SKILL.md`，`version: 2.0.0` |
| `src/assets/skills/vibe-studio-proposal/SKILL.md` | `description` / `whenToUse` 改为「把调研结论落成文档」；§3 的 2.1 改为「记录已选路，缺才补 ≥2 路径并停下」；指路 `references/placement.md`；`version: 1.2.0` | 同 |
| `src/assets/skills/vibe-studio-proposal/references/placement.md` | 由 plan `git mv` 迁入，内容不变（落位决策发生在成文前，归成文技能） | 同 |
| `src/assets/skills/catalog.json` | 删 `vibe-studio-plan`、加 `research`（`templates` 三模板：`dsh-plugin` / `obsidian-plugin` / `xcode-app`） | B：只改 plan 的 `templates` |
| `scripts/probe-host.mjs` | id 清单（`:685` / `:997` / `:1103` / `:1238` / `:3561`）、`devTemplates`、plan 的 ≤ 60 行与内容断言改为 research 的「零项目耦合 + 四段输出」、proposal 增加 `placement.md` 指路断言 | B：只改断言内容，id 不动 |
| `scripts/probe-client.mjs` | 假技能清单里的 id（`:2117` / `:2129` / `:2169` / `:3817` / `:3820` / `:3831` / `:7512` / `:7527` / `:7657` / `:7712`） | B：不动 |
| `src/assets/templates/xcode-app/AGENTS.md.tpl`、`src/assets/templates/dsh-plugin/AGENTS.md.tpl`、两模板 README | 技能名与「调研 → 成文」表述 | 同 |
| `AGENTS.md`（文档地图 / 参考两行）、`README.md`（技能索引 + 版本历史） | 技能名与一句话职责 | 同 |
| `docs/README.md`（两条）、`docs/dev-loop-skills.md`（§2 表、P2 / P3、边界互斥与主从）、`docs/project-diagnose.md`（「不做提案流程」一行） | 同上 | 同 |
| `docs/roadmap.md`（R-118）、`docs/changes/README.md`（索引 + 活跃提案）、`docs/decisions.md`（追加 D105）、`docs/changelog/`（实施时） | 账本登记 | 同 |
| 中央技能库 `~/.dsh/vibe-studio/skills/` | **本次一并更新**：`vibe-studio-plan/` 改名 `research/`（`.history/` 同步改名，版本链不断）；proposal 的 `SKILL.md` 与 `references/placement.md` 用 `vibe_skill_write` 版本化写入；用户 `catalog.json` 条目 `vibe-studio-plan` → `research` | 同 |

> 体量提醒：`AGENTS.md` 20440 / 20480 B、`docs/changes/README.md` 25921 / 26214 B，实施必须**替换旧说法**而非纯追加；
> 撞线前先把「已发生的事」移进提案 / 档案。

### 5.1 调研技能正文骨架（供评审）

```md
---
name: research
version: 1.0.0
description: 只读调研：先查证再给结论，在对话里输出调研总结 + 方案选项（≥2，含代价与推荐）+ 待决问题；不写文件、不改运行行为。
whenToUse: 要弄清事实、对比方案、评估影响面时（「先调研 / 查一下 / 对比几个做法 / 别急着写」）。调研有结论、要落成文档时转 vibe-studio-proposal。
---

# 调研

## 0. 边界
只读：不写任何文件（文档 / 页面稿 / 配置都不写），不改运行行为；产出只到对话里。

## 1. 澄清
先问清要回答的问题与用途（给谁看、要决定什么），一次只问一个关键问题；能查证的事实不去问。

## 2. 检索
由近到远：任务上下文 → 相关文档 / 规格 → 源码与配置 → 外部资料。
每条结论带证据：仓库内文件写 `路径:行号`，外部资料给链接；查不到就写「未确认」，不猜。

## 3. 输出（固定四段）
1. **调研总结**：已确认事实（带证据）/ 推断（标推断）/ 未知。
2. **方案选项**：≥ 2 条，每条写做法、代价、风险、适用条件。
3. **推荐与理由**：推荐哪条、为什么；另一条在什么条件下更好。
4. **待决问题**：每条给选项 + 建议默认值，标出需要用户拍板的那一个。

## 4. 收尾
停在这里等用户选定方案；选定后才转 `vibe-studio-proposal` 落文档。不替用户拍板、不顺手写文件。
```

## 6. 行为变化

- **技能列表**：画布 `/` 下拉、任务正文下拉、项目设置页技能列表——`vibe-studio-plan` 消失、`research` 出现（A）；B 只改文案。
- **项目创建默认勾选**：research 挂三模板（A / B 同），obsidian 项目也能默认带上。
- **触发时刻**：调研类请求（查 / 对比 / 选型 / 影响面）命中 research；要成文命中 proposal；两者不再都允许写文档。
- **探针**：id 清单、行数上限与「零项目耦合」断言更新；`pnpm check` 仍是唯一闸门。

## 7. 风险与回滚

| 风险 | 影响 | 应对 / 回滚 |
|---|---|---|
| 旧副本成孤儿 | 技能页仍列 plan，看起来「没更新」 | 实机步骤：技能页删除旧副本 → 安装 / 链接 research；回滚 = `git revert` + 恢复旧副本 |
| 历史档案夹带旧 id | grep 校验红 | 断言只扫 `src/`、`scripts/` 与活文档；`docs/changes` / `changelog` / `roadmap-archive` / `decisions` 是只追加档案，豁免 |
| research 触发过泛，与 proposal / modules 双命中 | 同一时刻加载两个技能 | `description` 写死「不写文件、只输出结论」；research 显式指路 proposal；`dev-loop-skills.md` 记主从 |
| 活文档体量撞线（AGENTS 只剩 40 B） | `pnpm check` 红 | 只做等价替换、删旧说法；超线先移档再写 |
| 项目自定义副本 / 中央库不同步 | 老内容继续触发 | 交付说明写清「需在项目设置 → 技能更新 / 重新链接」 |

## 8. 验证

**自动化**：

- `pnpm check` 全绿（含两个探针：host 断言技能目录 / catalog / 模板发放 / 主文件行数 / 内容耦合；client 断言技能清单 id）。
- `wc -l src/assets/skills/research/SKILL.md` ≤ 40；`vibe-studio-proposal/SKILL.md` ≤ 100。
- `grep -rn "vibe-studio-plan" src scripts AGENTS.md README.md docs/README.md docs/dev-loop-skills.md`：A 路径应为空（历史档案除外）。
- `grep -nE "docs/|AGENTS\.md|references/" src/assets/skills/research/SKILL.md`：应为空（零项目耦合）。

**实机**：

- 新会话 `/research` 出现；让它调研一个陌生目录，输出固定四段且**不落任何文件**。
- 技能页确认 research 可安装 / 链接到任意目录；旧 plan 副本可按页内操作删除。

## 9. 需要你拍板

- [x] 路径 **A**：改名 `research`（用户 2026-12-05 选定；B / C 不采用）。
- [x] 第二个技能复用现有 `vibe-studio-proposal`、不新增。
- [x] `templates` 扩到 `obsidian-plugin`、三模板全挂。
- [x] research 输出固定四段。
- [x] 保留一句通用前置「项目已有约定时以项目为准」——不点名任何项目，写进 research 的边界段。

## 10. 实施记录

**落地（v0.110.0，2026-12-05）**：路径 A，id 定为 `research`（用户要求去掉 `vibe-studio-` 前缀）。

- `git mv`：`vibe-studio-plan/` → `research/`；`references/placement.md` 迁到 `vibe-studio-proposal/references/`。
- `research/SKILL.md` 35 行（≤ 40）、零 references；`vibe-studio-proposal/SKILL.md` 62 行、`version: 1.2.0`。
- `catalog.json`：删 `vibe-studio-plan`、加 `research`（三模板）。
- 双探针 id 清单与断言更新；host 断言 research ≤ 40 行 / 零 references / 无 `docs/` 与项目特指内容，proposal 指路三份 references。
- 项目软链接：`.agents/skills/vibe-studio-plan` → `research`（指向中央库）。
- 中央库：`vibe-studio-plan/` 改名 `research/`（`.history/` 同名迁移），proposal 两文件经 `vibe_skill_write` 版本化写入，用户 `catalog.json` 条目改名。
- 版本：`0.109.3` → `0.110.0`；changelog `v0.110.0-research-skill-split.md`；D105。

**偏差**：无（中央库同步从「实施后由技能页操作」改为本会话直接完成，是用户当轮的追加要求）。

**遗留**：其他项目里指向 `vibe-studio-plan` 的链接会变 broken，需在技能页移除 / 重装 `research`；历史提案与 changelog 里的旧 id 不改。
