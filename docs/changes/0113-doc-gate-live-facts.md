---
status: done           # draft | approved | done | rejected（2026-12-01 用户选路径 A，当日实施并反向自测）
created: 2026-12-01
approved: 2026-12-01   # 用户「A」
scope: scripts/check-docs.mjs, AGENTS.md, docs/structure.md, docs/project-diagnose.md
requires: R-114
summary: 文档闸门补两条「活文档事实」检查：mainline / roadmap 头部版本基线必须等于 `package.json`，活文档里的 `capabilities/{...}` 能力枚举必须等于 `src/{host,client}/capabilities/` 实际目录（并互相对齐）
issue: 0112 体检发现 11 处活文档腐化，闸门 0 处拦住——版本只校 README 横幅，结构枚举 / 可写口径完全没人管
---

# 0113 文档闸门补两条活文档事实检查（版本基线 / 能力枚举）

> 并行分支纪律（v0.68.0）：分支只写本提案与分片，不要改 `README` / `package.json` / `roadmap` / 索引 / 台账 index；
> 版本条目写成 `docs/changelog/pending-<slug>.md`，由合并点的 `node scripts/integrate.mjs` 分配版本号。

> 关联需求：[R-114](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 诊断来源：[0112](0112-project-audit-round2.md)

## 1. 背景与问题

[docs/changes/0112](0112-project-audit-round2.md)（2026-12-01 第二轮体检）人查出 **11 处**「描述现在」的活文档腐化，
其中只有 1 处被 `diagnose.mjs` 报出、`pnpm check` **0 处拦住**——因为这些事实不在闸门判据里：

- **版本基线漂移**：`docs/mainline.md:8` 还写 `v0.43.0`（实际 0.104.2），跨了 60 多个版本没人发现。
  `check-docs` 的第 4 条只校 `README.md` 顶部横幅，[docs/project-diagnose.md:24](../project-diagnose.md) 早就把这个缺口登记成「已知盲区」。
- **能力枚举漂移**：`mainline.md:17` 与 `roadmap.md:24` 把工程形态写成 3 个能力（`{projects,tasks,sketches}`），
  实际已是 5 个（多 `remote` / `skills`）；[structure.md:6](../structure.md) 是对的——**同一事实两处对不上，闸门无感**。

影响：这类漂移不报错、不崩，但会让「读文档判断现状」的 agent 与人在错误前提上做决策（本轮体检就是一个直接例子：
我一开始按 mainline 的 3 个能力理解工程形态）。修复成本又会随时间放大（每多一个版本，回查越难）。

## 2. 目标与非目标

**目标**：把**两条可机器判定、误报率极低**的事实纳入 `scripts/check-docs.mjs`，进入 `pnpm check`。

- **F1 版本基线**：`docs/mainline.md` 的 `> 版本基线：vX.Y.Z`、`docs/roadmap.md` 的 `> 当前版本 X.Y.Z` 必须等于
  `package.json` 的 `version`（README 横幅已由现有第 4 条守住，三条一起构成「版本只在一处维护」）。
- **F2 能力枚举**：活文档（`AGENTS.md` / `README.md` / `docs/mainline.md` / `docs/structure.md` / `docs/roadmap.md`）里
  出现的 `capabilities/{a,b,c}` 字面量，其集合必须等于 `src/host/capabilities/` 的目录集合，
  且该集合还必须等于 `src/client/capabilities/` 的目录集合（两半身不能各说各的）。

**非目标**：

- 不做语义对账：「N 条路由」「N 处可写」「闸门几件事」这类**叙述型计数**仍然只能靠人工体检（0112 的 11 处里有 6 处属于这一类），
  本提案不承诺解决；这类留给 `project-diagnose` 的必查清单。
- 不检查提案正文 / `docs/changelog/` / `docs/roadmap-archive.md` / `docs/decisions.md`（只追加档案 = 当时的快照，不参与退役）。
- 不自动改写文档（发现即红，人来改；避免脚本猜文案）。
- 不动 `diagnose.mjs`（诊断技能只报候选，闸门才是拦截层）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 检查读的是 `package.json` 与源码目录，不复制任何脚手架规则 |
| INV-2 双半身单向契约 | 否 | 只读文件系统与 `package.json` |
| INV-3 永不 crash boot | 否 | 只加脚本内检查；`check-docs` 已是 `pnpm check` 一环，与插件 boot 无关 |
| INV-4 零外部运行时依赖 | 否 | 只用 `node:fs` / `node:path` / `node:process` |
| INV-5 副作用只在用户点击后 | 否 | 纯只读检查，零写盘 |
| INV-6 长任务不阻塞 | 否 | 两次 `readdirSync` + 几个正则，毫秒级 |
| INV-7 面板与工具共用 operation 层 | 否 | 不涉面板 / 工具 |
| INV-8 文档与代码同变更 | 是 | 同变更要改 `docs/structure.md` 的脚本行、`AGENTS.md` §2 闸门清单、`docs/project-diagnose.md` 的盲区表 |
| INV-9 先提案后代码 | 是 | 本提案即产物；`R-114` 已在 roadmap 登记 |
| 红线 R-A ~ R-L | 无 | 不改运行行为、不加依赖、不碰 UI |

## 4. 实现路径调研（≥ 2 条，等你选）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）在 `check-docs.mjs` 加第 11、12 条** | 新增 `checkLiveFacts()`：① 正则取 mainline / roadmap 头部版本行与 `package.json` 比对；② 在活文档白名单里扫 `/capabilities\{([a-z,\s]+)\}/g`，集合与 `readdirSync('src/{host,client}/capabilities')` 比对。命中即 `problems.push(...)`（沿用现有机制，不需要 `--allow` 豁免） | `scripts/check-docs.mjs`（约 +70 行 + 头注释「十件事 → 十二件事」）、`docs/structure.md:69`、`AGENTS.md` §2 闸门描述、`docs/project-diagnose.md` §1.2 盲区表 | **低**。实测当前活文档里该字面量只有 5 行（`AGENTS.md:25,26`、`structure.md:6`、`roadmap.md:24`、`mainline.md:17`），全是「描述现在」，零误报；风险是未来有人写「历史上是 `capabilities/{a,b}`」这类句子 → 用行内豁免标记（见 §7）兜底 | 推荐：判据单一、可自测、进 `pnpm check` 后永久生效 |
| **B 让文档从源码派生** | 新增 `scripts/build-doc-facts.mjs`：在活文档里用 `<!-- gate:facts:capabilities -->` 包裹的块由脚本重写（`--check` 比对），能力枚举与版本基线不再手写 | 新脚本 + 三份活文档加标记块 + `AGENTS.md` / `structure.md` 说明 + `pnpm check` 增一步 | **中高**。彻底消除漂移，但把「文档」变成半生成物：标记块与正文风格冲突、`grep` 会看到两套写法、`check-docs` 的体量棘轮口径也要跟着改（生成块算不算预算？），且本项目迄今**没有**任何文档生成物（`modules/index.json` 是唯一例外，还是台账） | 不推荐（本提案内）：收益与 A 相同，代价大得多 |
| **C 只写进诊断技能的必查清单** | `project-diagnose` 的 `references/checks.md` §5 加两条「必须手工对账」，`diagnose.mjs` 不加代码 | `project-diagnose` 技能（中央库，非本仓源码） | **零**代价 | 挡不住两次体检之间的漂移——本轮就是漂移累积了 3~5 个版本才被发现；但**应作为 A 的补充**（A 管两条机器可判定的，C 管叙述型计数） | 补充，不单独成案 |

> 选 A 之后仍然推荐顺手做 C 的后半句：把「路由数 / 可写位置数 / 闸门件数」列进诊断技能的必查清单。

## 5. 改动清单（按 A）

| 文件 | 改动 |
|---|---|
| `scripts/check-docs.mjs` | 新增 `checkLiveFacts()` 与两条 problem 文案；头注释「十件事」→「十二件事」并写判据 |
| `docs/structure.md` | `:69` 脚本行「十件事」→「十二件事」，补「活文档事实（版本基线 / 能力枚举）」 |
| `AGENTS.md` | §2 闸门清单补两条判据（一句话，不展开实现） |
| `docs/project-diagnose.md` | §1.2「现有闸门的缺口」表：把「版本基线 / 结构枚举」标为**已被闸门接管**，只留叙述型计数 |
| `docs/changes/0113-*.md` | 实施记录 |
| （可选）`docs/changes/README.md` | 索引状态 `draft → done` |

## 6. 行为变化

- **用户可见**：无（面板 / 路由 / 工具零变化，不需要重启 GUI）。
- **开发可见**：`pnpm check` 会在两种情况下变红并指名文件与期望值：① 改版本号忘了同步 mainline / roadmap 头部；② 加 / 删能力目录忘了改活文档枚举。
- 行为**不变**：`--allow` 豁免机制不受影响（这两条不参与豁免；事实错了只能改文档）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚 / 缓解 |
|---|---|---|
| 误报：活文档里出现「历史枚举」的叙述句（如「v0.15.0 时是 `capabilities/{projects}`」） | 闸门红，挡提交 | 约定豁免写法：该行加 `<!-- gate:skip-live-facts -->` 注释（检查跳过该行），并在 `check-docs` 头注释写明；绝不会静默放行 |
| 误报：能力目录里出现非能力文件（如 `.DS_Store`、临时目录） | 集合比对多一项 | 只取目录（`withFileTypes` + `isDirectory()`），并排除以 `.` 开头的名字 |
| 版本基线行被改写格式（例如改成「版本：vX.Y.Z」） | 正则取不到 → 若静默跳过等于失去保护 | 取不到即 **报错**（要求活文档保留该行格式），而不是静默通过 |
| 判断成本 | 每次 `pnpm check` 多读 5 个文件 + 2 次 `readdirSync` | 可忽略（毫秒级） |
| 整体回滚 | — | 单文件（`check-docs.mjs`）改动，`git revert` 一条即可；文档描述同步回退 |

## 8. 验证

自动化：

```bash
pnpm check                        # 预期：退出码 0，且文档校验尾部出现「活文档事实」通过项
node scripts/check-docs.mjs       # 单独跑，预期 0
```

反向自测（**必须做**，否则等于没判据）：

1. 把 `docs/mainline.md` 的 `v0.104.2` 改成 `v0.99.0` → `node scripts/check-docs.mjs` **必须红**，文案指名 `docs/mainline.md` 与期望值；
2. 把 `docs/roadmap.md:24` 的枚举删掉 `skills` → **必须红**，文案说明 client / host / 文档三方集合不一致；
3. 在 `src/client/capabilities/` 下临时建一个空目录（不进 `build-client.mjs` 清单）→ **必须红**（两半身集合不一致）；
4. 三处改动全部改回 → **必须绿**；
5. 在活文档某行加 `<!-- gate:skip-live-facts -->` 并写一个旧枚举 → 该行**不**报（验证豁免可用）。

验收标准（可判定）：上述 5 步结果与预期一致；`pnpm check` 全绿；`git status` 只有本提案清单里的文件。

## 9. 需要你拍板

- [ ] 选哪条实现路径（推荐 A；B 会把文档变成半生成物，C 只能兜底）
- [ ] 判据范围是否同意「只做 F1 + F2」——叙述型计数（路由数 / 可写位置数）留在体检，不进闸门
- [ ] 新增两条检查要不要参与 `--allow` 豁免（推荐**不参与**：事实错了就该改文档）

## 10. 实施记录

**2026-12-01 按路径 A 实施（v0.105.0）**，与提案一致，无偏差。

- `scripts/check-docs.mjs`：头注释「十件事 → 十二件事」并写清第 11 / 12 条判据；新增 `checkLiveFacts()`
  （`VERSION_BASELINE` 两处正则 + `capabilityDirsOf()` 两次目录读取 + 活文档枚举扫描），在 `main()` 里与体量棘轮并列
  push 进 `hardErrors`、`notes` 一并打印。判据细节：F1 取不到版本行**报错**；F2 只认 `capabilities/{...}` 字面量、
  跳过 README「版本历史」段与代码围栏、支持 `<!-- gate:skip-live-facts -->` 行级豁免；两条都不进 `--allow` 通道。
- 文档同变更：`AGENTS.md` §2 闸门清单、`docs/structure.md:69`（十件事 → 十二件事）、`docs/project-diagnose.md` §1.1
  盲区表第 3 / 5 条标「部分关闭」、`docs/decisions.md` D100、`docs/roadmap.md`（R-114 落地 + 窗口滚动，R-108 移档）、
  `docs/roadmap-archive.md`（R-108 行）、`README.md` 版本历史、`docs/changelog/v0.105.0-*.md`。
- 反向自测（§8 五步，全部实测通过）：
  1. `mainline` 版本基线改 `v0.99.0` → ✖「版本基线 v0.99.0 ≠ package.json 0.104.2（活文档只写现在）」；
  2. `roadmap:24` 枚举删 `skills` → ✖ 指名 `docs/roadmap.md:24` 并给出两个集合；
  3. `src/client/capabilities/` 加临时目录 → ✖「能力目录两半身不一致：host [...] vs client [..., zz-temp]」；
  4. 三处改回 → 绿（`node scripts/check-docs.mjs` 退出码 0）；
  5. 带 `<!-- gate:skip-live-facts -->` 的历史行 → 不计入（仍报「活文档能力枚举 5 处一致」）。
- 正向：当前活文档 5 处 `capabilities/{...}` 全绿（`AGENTS.md:25,26`、`structure.md:6`、`roadmap.md:24`、`mainline.md:17`），
  两处版本基线都等于 `package.json`。
- `pnpm check` 全绿；**不需要重启该 profile 的 GUI**（只动仓库工具链与文档）。
**实施后补的一处口径**（直觉之外但必须做）：第 12 条在**分支态（`--branch`）跳过**——并行分支只写自己的分片、
不碰 `roadmap` / `mainline` 等共享账本（INV-8 / 提案 0077），分支新增能力目录时活文档仍写旧枚举是正常的；
能力目录与活文档的同步由合并点做。实测：临时加 `src/host/capabilities/zz-temp` 后，`--branch` 不报枚举错，集成态照报。

- 遗留：叙述型计数（路由数 / 可写位置数 / 闸门件数）仍未进闸门 → 已写进 `project-diagnose` 的必查清单；
  `README` 结构树全量核对与「状态词 ↔ roadmap」检查仍未接管（`project-diagnose.md` §1.1 保留为盲区）。
